(() => {
'use strict';
const catalog=window.ATLAS_CATALOG, settings=catalog.settings, byId=Object.fromEntries(settings.map(s=>[s.id,s]));
const params=new URLSearchParams(location.search||'');
const inviteChoice=params.get('invite')==='winter-desert'&&['harbor','desert'].includes(params.get('choice'))?params.get('choice'):null;
const opening=inviteChoice?{left:'arctic-fjord-village',right:'red-rock-canyon'}:null;
const rounds=window.ElementStudy.TOTAL, key='element.study.v3'+(inviteChoice?'.invite.winter-desert.'+inviteChoice:''), canonical='https://www.capsunlocked.com/element';
const challenge=new URLSearchParams(location.hash.slice(1)).get('challenge');
const el=id=>document.getElementById(id);
const image=(s,n=0)=>'./images/'+(s.views?.[n%s.views.length]||s.id+'.jpg');
function comparisonImage(p,side){const id=p[side];if(opening&&p.kind==='repeat'&&[p.left,p.right].includes(opening.left)&&[p.left,p.right].includes(opening.right))return './invite/'+(id===opening.left?'winter-harbor.jpg':'southwestern-desert.jpg');const prior=p.kind==='repeat'?study.votes.findIndex(v=>v.left===p.right&&v.right===p.left):study.votes.length;const n=study.votes.slice(0,prior<0?study.votes.length:prior).filter(v=>v.left===id||v.right===id).length;return image(byId[id],n);}
const freshSeed=()=>{try{return crypto.getRandomValues(new Uint32Array(1))[0];}catch{return Math.floor(Math.random()*4294967296);}};
let study=new window.ElementStudy(catalog,freshSeed(),opening),pair=null,busy=false,playerName='',primerSeen=false,revealShown=false,cinematicActive=false;
let sessionId=window.ElementFeedback.uuid(),feedback=null;
function persist(){try{localStorage.setItem(key,JSON.stringify({seed:study.seed,votes:study.votes,playerName,primerSeen,revealShown,sessionId,feedback}));}catch{}}
function recordFeedback(kind,response,selected,summary,predicted,status){
 const sid=sessionId,p={session_id:sid,event_kind:kind,predicted_setting_id:predicted.id,response,selected_setting_id:selected||null,model_version:window.ELEMENT_FEEDBACK_CONFIG.modelVersion+(inviteChoice?'-invite':''),scene_count:study.settings.length,observed_count:summary.observed,training_count:summary.training,repeat_matches:summary.repeatMatches,holdout_matches:summary.holdoutMatches,close_call:summary.close,side_pattern:summary.sidePattern};
 status.textContent='Saving anonymous feedback…';
 window.ElementFeedback.submit(p).then(ok=>{if(sessionId===sid)status.textContent=ok?'Thank you. Your anonymous feedback was recorded.':'Feedback saved on this device; we’ll retry when connected.'});
}
function showIntro(){
 document.body.classList.remove('primer-mode');pair=null;el('app').classList.add('intro-mode');el('app').classList.remove('revealed');el('pair').classList.remove('game-enter');
 el('intro').classList.remove('hidden','fade-out');el('primer').classList.add('hidden');el('primer').classList.remove('visible');el('result').classList.add('hidden');
 el('player-name').value='';el('begin').disabled=true;
 const info=el('invite-note');if(info&&inviteChoice){info.textContent='Your first choice: '+(inviteChoice==='harbor'?'winter harbor':'Southwestern desert')+'.';info.classList.remove('hidden');}
}
function showPrimer(){
 document.body.classList.add('primer-mode');pair=null;el('app').classList.add('intro-mode');el('intro').classList.add('hidden');el('result').classList.add('hidden');
 const primer=el('primer');const copy=el('primer-copy');if(copy&&inviteChoice)copy.textContent="You’ve already made your first choice. Element is an exploration of the environments that feel most naturally right to you. In the remaining 29 comparisons, imagine yourself in each place and choose where you would rather be—not simply the prettier photograph. There are no right or wrong answers.";primer.classList.remove('hidden','visible');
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
 for(const side of ['left','right']){const img=el(side).querySelector('img');img.src=comparisonImage(pair,side);}
}
function pick(side){if(busy||cinematicActive||!playerName||!pair||study.votes.length>=rounds)return;busy=true;if(study.record(pair,side)){persist();render();}else busy=false;}
function showResultLayout(){
 el('app').classList.add('revealed');
 for(const id of ['pair','question','progress'])el(id).classList.add('hidden');
 el('count').textContent='30 / 30';el('result').classList.remove('hidden');
}
function reveal(){
 const summary=study.summary(),[predicted,...rest]=summary.ranked,result=el('result');pair=null;
 const top=(feedback?.selectedId&&byId[feedback.selectedId])||predicted;
 if(revealShown)showResultLayout();else result.classList.add('hidden');
 result.replaceChildren();
 const hero=document.createElement('img');hero.className='hero';hero.src=image(top);hero.alt=top.name;result.append(hero);
 const story=document.createElement('div');story.className='story';result.append(story);
 const add=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;story.append(e);return e;};
 const button=(parent,label,fn,primary=false)=>{const b=document.createElement('button');b.textContent=label;if(primary)b.className='primary';b.onclick=fn;parent.append(b);return b;};
 add('p','eyebrow',feedback?.response==='disagree'&&feedback.selectedId?'YOUR CHOSEN ELEMENT':playerName+', your element is');
 add('h1','',top.name);add('p','affirmation',window.elementAffirmation(top));
 const status=add('p','notice','');
 if(!feedback){
  add('p','confirmation','Does this feel like your element?');
  const actions=add('div','actions','');
  for(const [response,label] of [['concur','I concur'],['disagree','I disagree']])button(actions,label,()=>{if(feedback)return;feedback={response,predictionId:predicted.id,selectedId:response==='concur'?predicted.id:null,decided:response==='concur'};persist();reveal();recordFeedback('verdict',response,feedback.selectedId,summary,predicted,el('result').children[1].children[3]);},response==='concur');
  add('p','notice','Your anonymous response helps improve Element. Your name stays on this device.');
 }else if(feedback.response==='disagree'&&!feedback.decided){
  add('p','confirmation','Which feels closer to home?');
  const options=add('div','alternate-options','');
  for(const s of rest.slice(0,3)){
   const b=button(options,s.name,()=>revise(s.id));const img=document.createElement('img');img.src=image(s);img.alt='';b.append(img);
  }
  const browse=add('details','browse','');const browseTitle=document.createElement('summary');browseTitle.textContent='Explore all environments';browse.append(browseTitle);const all=document.createElement('div');all.className='alternate-options all-options';browse.append(all);for(const s of settings.filter(s=>s.id!==predicted.id).sort((a,b)=>a.family_id.localeCompare(b.family_id)||a.name.localeCompare(b.name))){const b=button(all,s.name,()=>revise(s.id));const img=document.createElement('img');img.src=image(s);img.alt='';img.loading='lazy';b.append(img)}
  const actions=add('div','actions','');button(actions,'None of these',()=>revise(null));
 }else{
  add('p','confirmation',feedback.selectedId?'Thank you for finding your element.':'Thank you for telling us. Only you can know your element.');
 }
 function revise(id){if(!feedback||feedback.decided)return;feedback.selectedId=id;feedback.decided=true;persist();reveal();recordFeedback('revision',id?'alternate':'none',id,summary,predicted,el('result').children[1].children[3]);}
 if(challenge&&byId[challenge])add('p','friend',challenge===top.id?'You and your friend share the same element.':'Your friend’s element: '+byId[challenge].name+'.');
 const actions=add('div','actions','');
 if(feedback?.selectedId)button(actions,'Share my element',async()=>{const url=canonical+'#challenge='+encodeURIComponent(top.id),text='My element is '+top.name+'. What’s yours? Find your element and share it with me.';try{if(navigator.share)await navigator.share({title:'My element',text,url});else if(navigator.clipboard){await navigator.clipboard.writeText(text+' '+url);status.textContent='Copied your element and challenge link.';}else window.prompt('Copy your element and challenge link',text+' '+url);}catch(e){if(e.name!=='AbortError')status.textContent='Sharing was unavailable.';}},true);
 button(actions,'Play again',()=>{if(inviteChoice){location.href=canonical;return;}study=new window.ElementStudy(catalog,freshSeed());playerName='';primerSeen=false;revealShown=false;feedback=null;sessionId=window.ElementFeedback.uuid();persist();render();});
 const detail=add('details','notice','');const title=document.createElement('summary');title.textContent='About this result';detail.append(title,document.createTextNode(summary.observed+' settings compared · '+summary.training+' learning choices. Stability: '+summary.repeatMatches+'/'+summary.repeats+' repeated choices agreed; '+summary.holdoutMatches+'/'+summary.holdouts+' unseen pair predictions matched.'+(summary.close?' Leading settings remain close.':'')+(summary.sidePattern?' Choices leaned to one side; the result is particularly tentative.':'')+' This is an exploratory match, not a validated psychological assessment. AI-generated scenes may influence choices.'));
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
 setTimeout(()=>{primerSeen=true;if(opening&&study.votes.length===0){const first=study.nextPair();study.record(first,inviteChoice==='harbor'?'left':'right');}el('start-choices').disabled=false;persist();render();el('pair').classList.add('game-enter');},motionTime(860));
});
for(const side of ['left','right'])el(side).addEventListener('click',()=>pick(side));
document.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')pick('left');if(e.key==='ArrowRight')pick('right');});
try{
 const saved=JSON.parse(localStorage.getItem(key)||'null');
 if(saved&&Number.isInteger(saved.seed)&&Array.isArray(saved.votes)&&typeof saved.playerName==='string'&&saved.playerName.trim()){
   const restored=new window.ElementStudy(catalog,saved.seed,opening);
   for(const v of saved.votes.slice(0,rounds)){
     const candidate=restored.nextPair();
     if(!candidate||candidate.left!==v.left||candidate.right!==v.right||candidate.kind!==v.kind)break;
     restored.record(candidate,v.choice);
   }
   study=restored;playerName=saved.playerName.trim().slice(0,40);primerSeen=!!saved.primerSeen||study.votes.length>0;revealShown=!!saved.revealShown&&study.votes.length===rounds;sessionId=saved.sessionId||sessionId;feedback=study.votes.length===rounds?saved.feedback||null:null;
 }
}catch{}
render();
})();
