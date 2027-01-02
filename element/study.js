/* Element v2: adaptive ideal-point search plus direct finalist confirmation.
   Editorial attributes are hypothesis features, not validated psychological measures.
   Every hypothesis retains nonzero probability. Never substitute an inferred
   winner for the winner of the direct confirmation round. */
(function(root){
'use strict';
const TOTAL=30,FIT_ROUNDS=26;
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
const key=(a,b)=>[a,b].sort().join('|');
const hash=(seed,text)=>{let h=seed>>>0;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const entropy=p=>p<=0||p>=1?0:-p*Math.log(p)-(1-p)*Math.log(1-p);
class ElementStudy{
 constructor(catalog,seed=1,opening=null){
  this.settings=catalog.settings;this.features=catalog.features;this.seed=seed>>>0;this.byId=Object.fromEntries(this.settings.map(s=>[s.id,s]));
  this.index=Object.fromEntries(this.settings.map((s,i)=>[s.id,i]));this.anchors=this.settings.filter(s=>s.representative);this.opening=opening&&this.byId[opening.left]?.representative&&this.byId[opening.right]?.representative&&opening.left!==opening.right?opening:null;
  this.votes=[];this.training=[];this.checks=[];this.seen=new Set();this.repeated=new Set();this.exposure={};this.wins={};this.losses={};this.leftCount={};this.rightCount={};this.logWeights=this.settings.map(()=>0);this.posterior=this.settings.map(()=>1/this.settings.length);this.champion=null;this.finalists=[];this.confirmed=[];
  this.dist=this.settings.map((a,i)=>this.settings.map((b,j)=>{
   const d=this.features.reduce((n,f)=>n+((a.attributes[f]??0)-(b.attributes[f]??0))**2,0)/this.features.length;
   return d+(a.family_id===b.family_id?0:.025)+(i===j?0:.004);
  }));
 }
 score(id){return this.posterior[this.index[id]];}
 rank(observedOnly=false){return this.settings.filter(s=>!observedOnly||this.exposure[s.id]).slice().sort((a,b)=>this.score(b.id)-this.score(a.id)||((this.wins[b.id]||0)-(this.wins[a.id]||0))||a.id.localeCompare(b.id));}
 likelihood(h,a,b){return .08+.84*sigmoid(22*(this.dist[h][this.index[b]]-this.dist[h][this.index[a]]));}
 info(a,b){
  let p=0,conditional=0;
  for(let h=0;h<this.settings.length;h++){const w=this.posterior[h],q=this.likelihood(h,a,b);p+=w*q;conditional+=w*entropy(q);}
  return entropy(p)-conditional;
 }
 orient(a,b,kind,expected=null){
  const bias=id=>(this.leftCount[id]||0)-(this.rightCount[id]||0);
  const direct=Math.abs(bias(a)+1)+Math.abs(bias(b)-1),reverse=Math.abs(bias(a)-1)+Math.abs(bias(b)+1);
  const flip=reverse<direct||(reverse===direct&&(hash(this.seed,key(a,b)+':'+this.votes.length)&1)===1);
  return {left:flip?b:a,right:flip?a:b,kind,expected};
 }
 nextPair(){
  const r=this.votes.length;if(r>=TOTAL)return null;if(r>=FIT_ROUNDS)return this.validation(r);
  if(r===0&&this.opening)return {left:this.opening.left,right:this.opening.right,kind:"explore",expected:null};
  if(r<8){
   const unshown=this.anchors.filter(s=>!this.exposure[s.id]);let best=null,high=-Infinity;
   for(let i=0;i<unshown.length;i++)for(let j=i+1;j<unshown.length;j++){const a=unshown[i].id,b=unshown[j].id,score=this.dist[this.index[a]][this.index[b]]+hash(this.seed,key(a,b))*1e-14;if(score>high){high=score;best=[a,b]}}
   if(best)return this.orient(...best,'explore');
  }
  if(r>=20)return this.confirmation(r);
  const ranked=this.rank(),top=ranked.slice(0,24),familyLeader=[];
  for(const s of ranked)if(!familyLeader.some(t=>t.family_id===s.family_id))familyLeader.push(s);
  // Broad coverage followed by informative refinement. A little coverage bonus
  // keeps strong unseen alternatives alive, including siblings of losing anchors.
  const texture=r===12||r===16;const shortlist=[...new Map([...top,...familyLeader,...this.anchors,...(texture?this.settings.filter(s=>s.diagnostic_texture):[])].map(s=>[s.id,s])).values()];
  let best=null,high=-Infinity;
  for(let i=0;i<shortlist.length;i++)for(let j=i+1;j<shortlist.length;j++){
   const a=shortlist[i].id,b=shortlist[j].id;if(this.seen.has(key(a,b)))continue;
   const ta=!!this.byId[a].diagnostic_texture,tb=!!this.byId[b].diagnostic_texture;if(texture&&ta===tb)continue;
   const ea=this.exposure[a]||0,eb=this.exposure[b]||0;
   const info=this.info(a,b),d=this.dist[this.index[a]][this.index[b]];
   const plausible=(this.score(a)+this.score(b)),novel=(ea===0?1:0)+(eb===0?1:0);
   const score=texture?info+.10*(1-d)+.03*novel:info+.24*plausible+.025*novel+.009*((ea===0)!==(eb===0)?1:0);
   if(score>high){high=score;best=[a,b]}
  }
  if(!best){const a=ranked[0].id,b=ranked.find(s=>s.id!==a&&!this.seen.has(key(a,s.id)))?.id;if(!b)return null;best=[a,b];}
  const p=this.orient(...best,'diagnose');return texture?{...p,probe:'texture'}:p;
 }
 confirmation(r){
  const ranked=this.rank();
  if(!this.champion){
   // Always give evidence-supported unbeaten candidates a place in the final;
   // reserve the rest for plausible hypotheses (including unshown scenes).
   const unbeaten=ranked.filter(s=>(this.wins[s.id]||0)>0&&!(this.losses[s.id]||0));
   const nominees=[...new Map([...unbeaten,...ranked.slice(0,12)].map(s=>[s.id,s])).values()];
   const lead=unbeaten[0]||ranked[0];
   this.champion=lead.id;this.finalists=nominees.filter(s=>s.id!==lead.id).map(s=>s.id);
  }
  const a=this.champion;
  // Retain the direct winner; use updated evidence to select next challenger.
  const possible=ranked.filter(s=>s.id!==a&&!this.confirmed.includes(s.id));
  const priority=s=>this.score(s.id)+((this.wins[s.id]||0)>0&&!(this.losses[s.id]||0)?.08:0)+(this.finalists.includes(s.id)?.025:0);
  let available=possible.filter(s=>!this.seen.has(key(a,s.id)));
  if(!available.length)available=ranked.filter(s=>s.id!==a&&!this.seen.has(key(a,s.id)));
  if(!available.length)return null;
  if(r===25){const unseen=available.find(s=>!this.exposure[s.id]);if(unseen)return this.orient(a,unseen.id,'challenge');}
  if(r===24){
   // A final local-neighborhood challenger catches a plausible sibling that
   // has not yet been shown, rather than recycling the same broad alternatives.
   const siblings=available.filter(s=>!this.exposure[s.id]&&s.family_id===this.byId[a].family_id);
   if(siblings.length){siblings.sort((x,y)=>(this.dist[this.index[a]][this.index[x.id]]-this.dist[this.index[a]][this.index[y.id]])||priority(y)-priority(x));return this.orient(a,siblings[0].id,'challenge');}
  }
  available.sort((x,y)=>priority(y)-priority(x)||x.id.localeCompare(y.id));
  const b=available[0].id;return this.orient(a,b,'challenge');
 }
 validation(r){
  if(r===26||r===28){
   const pool=this.votes.slice(r===26?0:8,r===26?8:26).filter(v=>!this.repeated.has(key(v.left,v.right)));
   const v=pool.sort((a,b)=>Math.abs(this.score(b.left)-this.score(b.right))-Math.abs(this.score(a.left)-this.score(a.right)))[0];
   if(v)return {left:v.right,right:v.left,kind:'repeat',expected:v.chosen};
  }
  const ranked=this.rank(true);let best=null,high=-Infinity;
  for(let i=0;i<Math.min(ranked.length,12);i++)for(let j=i+1;j<ranked.length;j++){const a=ranked[i].id,b=ranked[j].id;if(this.seen.has(key(a,b)))continue;const value=this.info(a,b)+.08*(a===this.champion||b===this.champion?1:0);if(value>high){high=value;best=[a,b]}}
  if(!best)return null;return this.orient(...best,'holdout',this.score(best[0])>=this.score(best[1])?best[0]:best[1]);
 }
 record(pair,choice){
  if(!pair||!['left','right'].includes(choice)||!this.byId[pair.left]||!this.byId[pair.right]||pair.left===pair.right||this.votes.length>=TOTAL)return false;
  const chosen=pair[choice],loser=pair[choice==='left'?'right':'left'],k=key(pair.left,pair.right);
  if(pair.kind==='repeat'){if(!this.seen.has(k)||this.repeated.has(k))return false;this.repeated.add(k);}else{if(this.seen.has(k))return false;this.seen.add(k)}
  const vote={...pair,choice,chosen};this.votes.push(vote);this.leftCount[pair.left]=(this.leftCount[pair.left]||0)+1;this.rightCount[pair.right]=(this.rightCount[pair.right]||0)+1;
  if(pair.kind==='repeat'||pair.kind==='holdout'){this.checks.push({...vote,matched:chosen===pair.expected});return true;}
  for(const id of [pair.left,pair.right])this.exposure[id]=(this.exposure[id]||0)+1;
  this.wins[chosen]=(this.wins[chosen]||0)+1;this.losses[loser]=(this.losses[loser]||0)+1;this.training.push(vote);
  for(let h=0;h<this.settings.length;h++)this.logWeights[h]+=Math.log(this.likelihood(h,chosen,loser));
  const max=Math.max(...this.logWeights),w=this.logWeights.map(x=>Math.exp(x-max)),sum=w.reduce((a,b)=>a+b,0);this.posterior=w.map(x=>x/sum);
  if(pair.kind==='challenge'){if(!this.confirmed.includes(loser))this.confirmed.push(loser);this.champion=chosen;}
  return true;
 }
 summary(){
  const ranked=this.rank(true);const idx=ranked.findIndex(s=>s.id===this.champion);if(idx>0)ranked.unshift(...ranked.splice(idx,1));
  const first=ranked[0],second=ranked[1],repeated=this.checks.filter(c=>c.kind==='repeat'),held=this.checks.filter(c=>c.kind==='holdout');
  const left=this.training.filter(v=>v.choice==='left').length,sidePattern=this.training.length>=26&&Math.min(left,this.training.length-left)<=2&&repeated.length===2&&repeated.every(v=>!v.matched);
  return {ranked,observed:ranked.length,training:this.training.length,sidePattern,repeatMatches:repeated.filter(x=>x.matched).length,repeats:repeated.length,holdoutMatches:held.filter(x=>x.matched).length,holdouts:held.length,close:!first||!second||this.score(first.id)<this.score(second.id)*1.5,champion:this.champion};
 }
}
ElementStudy.TOTAL=TOTAL;root.ElementStudy=ElementStudy;
})(typeof window!=='undefined'?window:globalThis);
