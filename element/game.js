(() => {
'use strict';
const {settings,features}=window.ATLAS_CATALOG, byId=Object.fromEntries(settings.map(s=>[s.id,s]));
const rounds=30, key='atlas.v1.votes', canonical='https://www.capsunlocked.com/element';
const challenge=new URLSearchParams(location.hash.slice(1)).get('challenge');
const el=id=>document.getElementById(id);
const image=s=>'./images/'+s.id+'.jpg';
const pairKey=(a,b)=>[a,b].sort().join('|');
const sigmoid=x=>1/(1+Math.exp(-x));
function similarity(a,b){return Math.exp(-features.reduce((sum,f)=>sum+(a.attributes[f]-b.attributes[f])**2,0)/features.length/(2*.38**2));}
let votes=[],coeff={},exposures={},seen=new Set(),pair=null,busy=false;
const score=s=>settings.reduce((sum,t)=>sum+(coeff[t.id]||0)*similarity(s,t),0);
const rank=()=>settings.slice().sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
function record(p,choice){
 if(!p||!byId[p.left]||!byId[p.right]||p.left===p.right||!['left','right'].includes(choice)||seen.has(pairKey(p.left,p.right)))return false;
 const a=byId[p.left],b=byId[p.right],grad=(choice==='left'?1:0)-sigmoid(score(a)-score(b));
 seen.add(pairKey(a.id,b.id)); votes.push({pair:p,choice});
 for(const s of [a,b]) exposures[s.id]=(exposures[s.id]||0)+1;
 for(const id of Object.keys(coeff))coeff[id]*=.98;
 coeff[a.id]=(coeff[a.id]||0)+1.5*grad;coeff[b.id]=(coeff[b.id]||0)-1.5*grad;return true;
}
function nextPair(){
 let best=null,high=-Infinity,exploring=settings.some(s=>!exposures[s.id]);
 for(let i=0;i<settings.length;i++)for(let j=i+1;j<settings.length;j++){
 const a=settings[i],b=settings[j];if(seen.has(pairKey(a.id,b.id)))continue;
 const ea=exposures[a.id]||0,eb=exposures[b.id]||0,p=sigmoid(score(a)-score(b)),diversity=1-similarity(a,b);
 const value=exploring?10*((ea===0?1:0)+(eb===0?1:0))+diversity:8*p*(1-p)+.5*diversity+1/Math.sqrt(ea+1)+1/Math.sqrt(eb+1);
 if(value>high){high=value;best={left:a.id,right:b.id};}
 }
 return votes.length%2&&best?{left:best.right,right:best.left}:best;
}
function fortune(s){const a=s.attributes;return (a.density>.6?'Your spirit finds possibility in the rhythm of human life.':'Your spirit finds room to breathe where the world opens around you.')+' '+(a.water>.65?'The presence of water steadies you, carrying your thoughts toward quieter horizons.':a.vegetation>.65?'You are drawn to places where green things grow and time moves gently.':'You seek the character of a place more than the comforts of a familiar routine.')+' Your element is not a destination, but a reminder of where you feel most like yourself.';}
function persist(){try{localStorage.setItem(key,JSON.stringify(votes));}catch{}}
function render(){
 busy=false;
 if(votes.length>=rounds||!(pair=nextPair())){reveal();return;}
 el('app').classList.remove('revealed');el('result').classList.add('hidden');for(const id of ['pair','question','progress'])el(id).classList.remove('hidden');
 el('count').textContent=(votes.length+1)+' / '+rounds;el('bar').style.width=(votes.length/rounds*100)+'%';
 for(const side of ['left','right']){const img=el(side).querySelector('img');img.src=image(byId[pair[side]]);}
}
function pick(side){if(busy||!pair||votes.length>=rounds)return;busy=true;if(record(pair,side)){persist();render();}else busy=false;}
function reveal(){
 const [top,...rest]=rank(),result=el('result');pair=null;el('app').classList.add('revealed');
 for(const id of ['pair','question','progress'])el(id).classList.add('hidden');el('count').textContent='30 / 30';result.classList.remove('hidden');
 result.replaceChildren();
 const hero=document.createElement('img');hero.className='hero';hero.src=image(top);hero.alt=top.name;result.append(hero);
 const story=document.createElement('div');story.className='story';result.append(story);
 const add=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;story.append(e);return e;};
 add('p','eyebrow','MY ELEMENT');add('h1','',top.name);add('p','fortune',fortune(top));
 const alternates=add('div','alternates','');for(const s of rest.slice(0,2)){const a=document.createElement('div');a.className='alt';let img=document.createElement('img');img.src=image(s);img.alt='';a.append(img,document.createTextNode(s.name));alternates.append(a);}
 if(challenge&&byId[challenge])add('p','friend',challenge===top.id?'You and your friend share the same element.':'Your friend’s element: '+byId[challenge].name+'.');
 const actions=add('div','actions',''), share=document.createElement('button');share.className='primary';share.textContent='Share my element';actions.append(share);
 const again=document.createElement('button');again.textContent='Play again';actions.append(again);
 const notice=add('p','notice','Illustrative AI-generated environments. Your ranking reflects this prototype’s 16 scenes.');
 share.onclick=async()=>{const url=canonical+'#challenge='+encodeURIComponent(top.id),text='My element is '+top.name+'. What’s yours? Find your element and share it with me.';try{if(navigator.share)await navigator.share({title:'My element',text,url});else if(navigator.clipboard){await navigator.clipboard.writeText(text+' '+url);notice.textContent='Copied your element and challenge link.';}else window.prompt('Copy your element and challenge link',text+' '+url);}catch(e){if(e.name!=='AbortError')notice.textContent='Sharing was unavailable.';}};
 again.onclick=()=>{votes=[];coeff={};exposures={};seen=new Set();persist();render();};
}
for(const side of ['left','right'])el(side).addEventListener('click',()=>pick(side));
document.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')pick('left');if(e.key==='ArrowRight')pick('right');});
try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))for(const v of saved.slice(0,rounds))record(v.pair,v.choice);}catch{}
render();
})();
