/* Element — staged adaptive preference experiment.
   Pair selection is deliberate; seeded side randomization controls presentation bias.
   A ridge-regularized Bradley–Terry model estimates scene utility. Laplace curvature
   supplies an uncertainty proxy, not calibrated confidence.
*/
(function (root) {
'use strict';
const TOTAL=30, FIT_ROUNDS=26, LAMBDA=1.5;
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const pairKey=(a,b)=>[a,b].sort().join('|');
const hash=(seed,text)=>{let h=seed>>>0;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const sqDist=(a,b)=>a.reduce((v,x,i)=>v+(x-b[i])**2,0)/a.length;
function cholesky(matrix){
 const n=matrix.length,L=Array.from({length:n},()=>Array(n).fill(0));
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let x=matrix[i][j];for(let k=0;k<j;k++)x-=L[i][k]*L[j][k];
  L[i][j]=i===j?Math.sqrt(Math.max(x,1e-10)):x/L[j][j];
 }return L;
}
function solve(L,b){
 const n=b.length,y=Array(n).fill(0),x=Array(n).fill(0);
 for(let i=0;i<n;i++){let v=b[i];for(let j=0;j<i;j++)v-=L[i][j]*y[j];y[i]=v/L[i][i];}
 for(let i=n-1;i>=0;i--){let v=y[i];for(let j=i+1;j<n;j++)v-=L[j][i]*x[j];x[i]=v/L[i][i];}return x;
}
class ElementStudy {
 constructor(catalog,seed=1){
  this.settings=catalog.settings;this.features=catalog.features;this.byId=Object.fromEntries(this.settings.map(s=>[s.id,s]));
  this.seed=seed>>>0;this.votes=[];this.training=[];this.checks=[];this.seen=new Set();this.repeated=new Set();
  this.exposure={};this.leftCount={};this.rightCount={};
  this.raw=Object.fromEntries(this.settings.map(s=>[s.id,this.features.map(f=>s.attributes[f])]));
  this.anchors=this.settings.filter(s=>s.representative).slice(0,16);
  if(this.anchors.length<2)this.anchors=this.settings.slice(0,16);
  this.vectors={};
  this.settings.forEach((s,i)=>{
   const a=this.raw[s.id],linear=a.map(v=>1.2*(v-.5)),nonlinear=this.anchors.map(t=>.65*Math.exp(-sqDist(a,this.raw[t.id])/(2*.32**2)));
   const residual=Array(this.settings.length).fill(0);residual[i]=.65;
   this.vectors[s.id]=[...linear,...nonlinear,...residual,0];
  });
  this.n=this.vectors[this.settings[0].id].length;this.weights=Array(this.n).fill(0);
  this.fit();
 }
 design(a,b,sideBias=1){const x=sub(this.vectors[a],this.vectors[b]);x[x.length-1]=sideBias;return x;}
 objective(w){
  let loss=LAMBDA*dot(w,w)/2;
  for(const v of this.training){const z=dot(w,v.x);loss+=Math.max(z,0)+Math.log1p(Math.exp(-Math.abs(z)))-v.y*z;}
  return loss;
 }
 derivatives(w){
  const n=this.n,g=w.map(v=>LAMBDA*v),H=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?LAMBDA:0));
  for(const v of this.training){
   const p=sigmoid(dot(w,v.x)),q=p*(1-p);
   for(let i=0;i<n;i++){g[i]+=(p-v.y)*v.x[i];for(let j=0;j<=i;j++)H[i][j]+=q*v.x[i]*v.x[j];}
  }
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)H[j][i]=H[i][j];
  return {g,H};
 }
 fit(){
  // Batch refit avoids dependence on order of gradient steps. Regularization prevents
  // separation from producing infinite utilities in short, deterministic sessions.
  let w=this.weights.slice();
  for(let t=0;t<10;t++){
   const {g,H}=this.derivatives(w),step=solve(cholesky(H),g);
   if(dot(step,step)<1e-12)break;
   let scale=1,old=this.objective(w),candidate;
   do{candidate=w.map((x,i)=>x-scale*step[i]);scale*=.5;}while(this.objective(candidate)>old&&scale>1e-5);
   w=candidate;
  }
  this.weights=w;this.L=cholesky(this.derivatives(w).H);
  this.solved={};
  for(const s of this.settings)this.solved[s.id]=solve(this.L,this.vectors[s.id]);
 }
 score(id){return dot(this.weights,this.vectors[id]);}
 variance(a,b){return Math.max(0,dot(sub(this.vectors[a],this.vectors[b]),sub(this.solved[a],this.solved[b])));}
 information(a,b){
  const p=sigmoid(this.score(a)-this.score(b));
  return Math.log1p(p*(1-p)*this.variance(a,b)); // local Fisher-information proxy
 }
 rank(observedOnly=false){return this.settings.filter(s=>!observedOnly||this.exposure[s.id]).slice().sort((a,b)=>this.score(b.id)-this.score(a.id)||a.id.localeCompare(b.id));}
 orient(a,b,kind,expected=null){
  const bias=id=>(this.leftCount[id]||0)-(this.rightCount[id]||0);
  const direct=Math.abs(bias(a)+1)+Math.abs(bias(b)-1),reverse=Math.abs(bias(a)-1)+Math.abs(bias(b)+1);
  const flip=reverse<direct||(reverse===direct&&(hash(this.seed,pairKey(a,b)+':'+this.votes.length)&1)===1);
  return {left:flip?b:a,right:flip?a:b,kind,expected};
 }
 nextPair(){
  const r=this.votes.length;if(r>=TOTAL)return null;
  if(r>=FIT_ROUNDS)return this.validation(r);
  const phase=r<8?'explore':r<18?'diagnose':'challenge';
  // Two deliberately spaced texture/maintenance comparisons, not attention traps.
  // The anchor is scored on comparable non-texture attributes; either answer is valid.
  const textureProbe=phase==='diagnose'&&(r===12||r===16)&&this.settings.some(s=>s.diagnostic_texture);
  const candidates=phase==='explore'?this.anchors:this.settings;
  const ranked=this.rank(),ranks=Object.fromEntries(ranked.map((s,i)=>[s.id,i]));
  let best=null,high=-Infinity;
  for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
   const a=candidates[i].id,b=candidates[j].id,k=pairKey(a,b);if(this.seen.has(k))continue;
   const ta=!!this.byId[a].diagnostic_texture,tb=!!this.byId[b].diagnostic_texture;
   if(textureProbe&&ta===tb)continue;
   const ea=this.exposure[a]||0,eb=this.exposure[b]||0,newCount=Number(ea===0)+Number(eb===0);
   const diffs=this.raw[a].map((v,i)=>Math.abs(v-this.raw[b][i])),distance=Math.sqrt(sqDist(this.raw[a],this.raw[b]));
   const isolation=Math.max(...diffs)/(diffs.reduce((x,y)=>x+y,0)||1);
   const info=this.information(a,b),coverage=1/Math.sqrt(ea+1)+1/Math.sqrt(eb+1);
   const plausibility=id=>1/(1+ranks[id]/5);
   let value;
   if(textureProbe){
    const ordinary=this.features.map((f,i)=>f==='industrial_character'||f==='visible_neglect'?0:diffs[i]);
    const matchedDistance=Math.sqrt(ordinary.reduce((z,v)=>z+v*v,0)/Math.max(1,this.features.length-2));
    const gritty=ta?a:b,anchor=ta?b:a;
    value=3*(1-matchedDistance)+.5*info+.25*Number(!this.exposure[gritty])+.15*Number(!!this.exposure[anchor]);
   }
   else if(phase==='explore')value=10*newCount+distance;
   else if(phase==='diagnose'){
    // Closely matched attribute profiles are useful but not perfectly controlled image pairs.
    // Require a reasonable contrast; avoid only comparing very similar or extremely different scenes.
    const anchorBonus=(ea>0)!==(eb>0)?0.22:0;
    value=info*(1+1.15*isolation)+.35*coverage+.24*newCount+anchorBonus+.22*Math.max(plausibility(a),plausibility(b));
   }else{
    // Compare likely leaders, but reserve a path for less-tested plausible alternatives.
    const lead=Math.max(plausibility(a),plausibility(b));
    const both=Math.min(plausibility(a),plausibility(b));
    const unexplored=newCount===1?.16*lead:0;
    const directLeaders=(ranks[a]<5&&ranks[b]<5)?.35:0;
    value=info*(.6+1.6*lead+.55*both)+.22*coverage+unexplored+directLeaders;
   }
   value+=(hash(this.seed,k+':'+r)%1000)*1e-7;
   if(value>high){high=value;best=[a,b];}
  }
  if(!best)return null;const pair=this.orient(...best,phase);return textureProbe?{...pair,probe:'texture'}:pair;
 }
 validation(round){
  if(round===26||round===28){
   // One delayed, side-reversed exploration pair; one later comparison.
   const pool=this.votes.slice(round===26?0:8,round===26?8:23).filter(v=>!this.repeated.has(pairKey(v.left,v.right)));
   const ranked=this.rank(true),top=new Set(ranked.slice(0,5).map(s=>s.id));
   pool.sort((a,b)=>{
    const score=v=> (Number(top.has(v.left)||top.has(v.right))*.4)+ (round===26?Math.abs(this.score(v.left)-this.score(v.right)):-Math.abs(this.score(v.left)-this.score(v.right)));
    return score(b)-score(a);
   });
   const v=pool[0];if(v)return {left:v.right,right:v.left,kind:'repeat',expected:v.chosen};
  }
  // Fresh, untrained pair among observed settings. The prediction is recorded
  // before the user responds. It is diagnostic, not independent population validation.
  const observed=this.rank(true);let best=null,high=-Infinity;
  for(let i=0;i<observed.length;i++)for(let j=i+1;j<observed.length;j++){
   const a=observed[i].id,b=observed[j].id;if(this.seen.has(pairKey(a,b)))continue;
   const margin=Math.abs(this.score(a)-this.score(b));
   const diagnostic=(i<5?.5:0)+(.8-Math.abs(.8-margin))+.3*this.information(a,b);
   if(diagnostic>high){high=diagnostic;best=[a,b];}
  }
  if(!best)return null;
  const [a,b]=best;return this.orient(a,b,'holdout',this.score(a)>=this.score(b)?a:b);
 }
 record(pair,choice){
  if(!pair||!['left','right'].includes(choice)||!this.byId[pair.left]||!this.byId[pair.right]||pair.left===pair.right||this.votes.length>=TOTAL)return false;
  const chosen=pair[choice],k=pairKey(pair.left,pair.right);
  if(pair.kind==='repeat'){if(!this.seen.has(k)||this.repeated.has(k))return false;this.repeated.add(k);}
  else{if(this.seen.has(k))return false;this.seen.add(k);}
  const vote={...pair,choice,chosen};this.votes.push(vote);
  this.leftCount[pair.left]=(this.leftCount[pair.left]||0)+1;
  this.rightCount[pair.right]=(this.rightCount[pair.right]||0)+1;
  if(pair.kind==='repeat'||pair.kind==='holdout'){
   this.checks.push({...vote,matched:chosen===pair.expected});return true;
  }
  for(const id of [pair.left,pair.right])this.exposure[id]=(this.exposure[id]||0)+1;
  this.training.push({x:this.design(pair.left,pair.right),y:choice==='left'?1:0});this.fit();return true;
 }
 summary(){
  const ranked=this.rank(true),first=ranked[0],second=ranked[1];
  const repeated=this.checks.filter(c=>c.kind==='repeat'),held=this.checks.filter(c=>c.kind==='holdout');
  const margin=first&&second?this.score(first.id)-this.score(second.id):0;
  const uncertainty=first&&second?Math.sqrt(this.variance(first.id,second.id)):Infinity;
  const allFit=this.votes.filter(v=>!['repeat','holdout'].includes(v.kind)),leftSelections=allFit.filter(v=>v.choice==='left').length;
  const sidePattern=allFit.length>=26&&Math.min(leftSelections,allFit.length-leftSelections)<=2&&repeated.length===2&&repeated.every(v=>!v.matched);
  return {ranked,observed:ranked.length,training:this.training.length,sidePattern,repeatMatches:repeated.filter(x=>x.matched).length,repeats:repeated.length,holdoutMatches:held.filter(x=>x.matched).length,holdouts:held.length,close:margin<uncertainty};
 }
}
ElementStudy.TOTAL=TOTAL;
root.ElementStudy=ElementStudy;
})(typeof window!=='undefined'?window:globalThis);
