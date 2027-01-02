(() => {
'use strict';
const catalog=window.ATLAS_CATALOG, settings=catalog.settings, byId=Object.fromEntries(settings.map(s=>[s.id,s]));
const rounds=window.ElementStudy.TOTAL, key='element.study.v2', canonical='https://www.capsunlocked.com/element';
const challenge=new URLSearchParams(location.hash.slice(1)).get('challenge');
const el=id=>document.getElementById(id);
const image=s=>'./images/'+s.id+'.jpg';
const freshSeed=()=>{try{return crypto.getRandomValues(new Uint32Array(1))[0];}catch{return Math.floor(Math.random()*4294967296);}};
let study=new window.ElementStudy(catalog,freshSeed()),pair=null,busy=false,playerName='',primerSeen=false,revealShown=false,cinematicActive=false;
function fortune(s){const a=s.attributes;if(a.visible_neglect>.5||a.industrial_character>.7)return 'You are drawn to places with character that has not been polished away. The marks of industry, age and everyday life speak to your sense of possibility. Your element is a place where texture and authenticity matter more than perfection.';return (a.density>.6?'Your spirit finds possibility in the rhythm of human life.':'Your spirit finds room to breathe where the world opens around you.')+' '+(a.water>.65?'The presence of water steadies you, carrying your thoughts toward quieter horizons.':a.vegetation>.65?'You are drawn to places where green things grow and time moves gently.':'You seek the character of a place more than the comforts of a familiar routine.')+' Your element is not a destination, but a reminder of where you feel most like yourself.';}
function persist(){try{localStorage.setItem(key,JSON.stringify({seed:study.seed,votes:study.votes,playerName,primerSeen,revealShown}));}catch{}}
function showIntro(){
 document.body.classList.remove('primer-mode');pair=null;el('app').classList.add('intro-mode');el('app').classList.remove('revealed');el('pair').classList.remove('game-enter');
 el('intro').classList.remove('hidden','fade-out');el('primer').classList.add('hidden');el('primer').classList.remove('visible');el('result').classList.add('hidden');
 el('player-name').value='';el('begin').disabled=true;
}
function showPrimer(){
 document.body.classList.add('primer-mode');pair=null;el('app').classList.add('intro-mode');el('intro').classList.add('hidden');el('result').classList.add('hidden');
 const primer=el('primer');primer.classList.remove('hidden','visible');
 requestAnimationFrame(()=>requestAnimationFrame(()=>primer.classList.add('visible')));
}
const motionTime=ms=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms;
function render(){
 busy=false;
 if(!playerName){showIntro();return;}
 if(!primerSeen){showPrimer();return;}
 document.body.classList.remove('primer-mode');el('primer').classList.add('hidden');
 el('app').classList.remove('intro-mode');el('intro').classList.add('hidden');
 if(study.votes.length>=rounds||!(pair=study.nextPair())){reveal();return;}
 el('app').classList.remove('revealed');el('result').classList.add('hidden');for(const id of ['pair','question','progress'])el(id).classList.remove('hidden');
 el('count').textContent=(study.votes.length+1)+' / '+rounds;el('bar').style.width=(study.votes.length/rounds*100)+'%';el('progress').setAttribute('aria-valuenow',String(study.votes.length));
 for(const side of ['left','right']){const img=el(side).querySelector('img');img.src=image(byId[pair[side]]);}
}
function pick(side){if(busy||cinematicActive||!playerName||!pair||study.votes.length>=rounds)return;busy=true;if(study.record(pair,side)){persist();render();}else busy=false;}
function showResultLayout(){
 el('app').classList.add('revealed');
 for(const id of ['pair','question','progress'])el(id).classList.add('hidden');
 el('count').textContent='30 / 30';el('result').classList.remove('hidden');
}
function reveal(){
 const summary=study.summary(),[top,...rest]=summary.ranked,result=el('result');pair=null;
 if(revealShown)showResultLayout();else result.classList.add('hidden');
 result.replaceChildren();
 const hero=document.createElement('img');hero.className='hero';hero.src=image(top);hero.alt=top.name;result.append(hero);
 const story=document.createElement('div');story.className='story';result.append(story);
 const add=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;story.append(e);return e;};
 add('p','eyebrow',summary.close?'MY ELEMENT · EXPLORATORY MATCH':'MY ELEMENT · STRONGEST OBSERVED MATCH');add('h1','',top.name);add('p','fortune',fortune(top));
 const alternates=add('div','alternates','');for(const s of rest.slice(0,2)){const a=document.createElement('div');a.className='alt';let img=document.createElement('img');img.src=image(s);img.alt='';a.append(img,document.createTextNode(s.name));alternates.append(a);}
 if(challenge&&byId[challenge])add('p','friend',challenge===top.id?'You and your friend share the same element.':'Your friend’s element: '+byId[challenge].name+'.');
 const actions=add('div','actions',''), share=document.createElement('button');share.className='primary';share.textContent='Share my element';actions.append(share);
 const again=document.createElement('button');again.textContent='Play again';actions.append(again);
 const evidence=add('p','notice',summary.observed+' settings compared · '+summary.training+' learning choices. Stability: '+summary.repeatMatches+'/'+summary.repeats+' repeated choices agreed; '+summary.holdoutMatches+'/'+summary.holdouts+' unseen pair predictions matched.'+(summary.close?' Your leading settings remain close.':'')+(summary.sidePattern?' Your choices leaned almost entirely to one side and reversed repeats disagreed; this result is particularly tentative.':''));
 const notice=add('p','notice','This is an exploratory result among the scenes you compared, not a validated psychological assessment. AI-generated scenes may influence choices.');
 share.onclick=async()=>{const url=canonical+'#challenge='+encodeURIComponent(top.id),text='My element is '+top.name+'. What’s yours? Find your element and share it with me.';try{if(navigator.share)await navigator.share({title:'My element',text,url});else if(navigator.clipboard){await navigator.clipboard.writeText(text+' '+url);notice.textContent='Copied your element and challenge link.';}else window.prompt('Copy your element and challenge link',text+' '+url);}catch(e){if(e.name!=='AbortError')notice.textContent='Sharing was unavailable.';}};
 again.onclick=()=>{study=new window.ElementStudy(catalog,freshSeed());playerName='';primerSeen=false;revealShown=false;persist();render();};
 if(!revealShown)runCinematic(top);
}
function runCinematic(top){
 if(cinematicActive)return;cinematicActive=true;
 const screen=el('reveal-screen'),message=el('reveal-message'),photo=el('reveal-photo'),controls=el('reveal-controls');
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 el('app').inert=true;screen.classList.remove('hidden','white','visible');message.classList.remove('show');photo.classList.remove('show');controls.classList.remove('show');
 photo.src=image(top);photo.alt='Your preferred setting: '+top.name;message.textContent='';
 const later=(ms,fn)=>setTimeout(fn,reduced?Math.max(180,Math.round(ms*.42)):ms);
 const end=()=>{screen.classList.add('hidden');el('app').inert=false;cinematicActive=false;revealShown=true;persist();};
 controls.onclick=end;
 requestAnimationFrame(()=>requestAnimationFrame(()=>screen.classList.add('visible')));
 later(950,()=>{showResultLayout();screen.classList.add('white');});
 later(2250,()=>{message.textContent='Take a deep breath, '+playerName;message.classList.add('show');});
 later(5200,()=>message.classList.remove('show'));
 later(6450,()=>{message.textContent='You are in your element.';message.classList.add('show');});
 later(9400,()=>message.classList.remove('show'));
 later(10650,()=>photo.classList.add('show'));
 later(13000,()=>{controls.classList.add('show');revealShown=true;persist();controls.focus();});
}
const nameInput=el('player-name');
for(const event of ['input','change'])nameInput.addEventListener(event,()=>{el('begin').disabled=!nameInput.value.trim();});
el('name-form').addEventListener('submit',event=>{
 event.preventDefault();const name=nameInput.value.trim().slice(0,40);
 if(!name||playerName)return;playerName=name;primerSeen=false;revealShown=false;persist();el('intro').classList.add('fade-out');setTimeout(showPrimer,motionTime(660));
});
el('start-choices').addEventListener('click',()=>{
 if(primerSeen||!playerName)return;el('start-choices').disabled=true;el('primer').classList.remove('visible');
 setTimeout(()=>{primerSeen=true;el('start-choices').disabled=false;persist();render();el('pair').classList.add('game-enter');},motionTime(860));
});
for(const side of ['left','right'])el(side).addEventListener('click',()=>pick(side));
document.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')pick('left');if(e.key==='ArrowRight')pick('right');});
try{
 const saved=JSON.parse(localStorage.getItem(key)||'null');
 if(saved&&Number.isInteger(saved.seed)&&Array.isArray(saved.votes)&&typeof saved.playerName==='string'&&saved.playerName.trim()){
   const restored=new window.ElementStudy(catalog,saved.seed);
   for(const v of saved.votes.slice(0,rounds)){
     const candidate=restored.nextPair();
     if(!candidate||candidate.left!==v.left||candidate.right!==v.right||candidate.kind!==v.kind)break;
     restored.record(candidate,v.choice);
   }
   study=restored;playerName=saved.playerName.trim().slice(0,40);primerSeen=!!saved.primerSeen||study.votes.length>0;revealShown=!!saved.revealShown&&study.votes.length===rounds;
 }
}catch{}
render();
})();
