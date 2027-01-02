(() => {
const cfg=window.ELEMENT_FEEDBACK_CONFIG, key='element.feedback.outbox.v1';
let queue={};try{queue=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(queue))}catch{}};
const active=new Map();
async function send(p){
 const id=p.session_id+':'+p.event_kind;
 if(active.has(id))return active.get(id);
 const task=(async()=>{
   try{
     const r=await fetch(cfg.url+'/rest/v1/element_feedback',{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(p)});
     let ok=r.ok;if(r.status===409){try{ok=(await r.json()).code==='23505'}catch{}}
     if(ok){delete queue[id];save();return true}
   }catch{}return false;
 })();
 active.set(id,task);try{return await task}finally{active.delete(id)}
}
window.ElementFeedback={
 uuid(){try{return crypto.randomUUID()}catch{return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})}},
 submit(p){queue[p.session_id+':'+p.event_kind]=p;save();return send(p)},
 flush(){for(const p of Object.values(queue))send(p)}
};
if(typeof window.addEventListener==='function')window.addEventListener('online',()=>window.ElementFeedback.flush());
window.ElementFeedback.flush();
})();
