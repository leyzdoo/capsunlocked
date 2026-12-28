'use strict';
const { put, get, list, head, issueSignedToken, presignUrl } = require('@vercel/blob');
const { randomUUID, createHash } = require('node:crypto');
const RECIPES = new Set(["rolls","biscuits","shortcake","popovers","cheese-popovers","lasagna","bacon-pie","tortilla-soup","kisses","chocolate-chip","turban-squash-curry","sopa-chochoyotes","oyakodon","chicken-red-lentil","ivar-seagull-bread","chopped-chickpea-salad","black-lentils","chicken-dumplings","herb-dumplings","avocado-chicken-salad","tahini-chicken-salad","mustardy-chicken-salad","picnic-potato-salad","oatmeal-cherry-cookies","mary-sausage-soup","pinto-ham-hock","terri-prawns","red-quinoa","milan-lasagna","cashew-milk","red-bean-mash","red-bean-cakes","thai-cabbage","sun-dried-pesto","pesto-pasta-salad","jo-pumpkin-bread","cranberry-cherry","broccoli-rice","pink-lady","pecan-pie","chicken-buriyani","buttermilk-rusks","green-tea-miso","chilaquiles","smoked-trout-hash","sri-lankan-fish-curry","cheddar-turkey-burger","southern-biscuits","sugar-cookies","fish-olive-butter","sopa-de-tortilla","meal-orange-chicken","meal-pizza","meal-salmon"]);
const TYPES = {'image/jpeg':['jpg',8*1024*1024],'image/png':['png',8*1024*1024],'image/webp':['webp',8*1024*1024],'video/mp4':['mp4',100*1024*1024],'video/webm':['webm',100*1024*1024],'video/quicktime':['mov',100*1024*1024]};
const ID=/^\d{13}-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ROOT='kitchen-journal/v1/';
const entryPath=(recipe,id)=>ROOT+recipe+'/entries/'+id+'.json';
const draftPath=(recipe,id)=>ROOT+recipe+'/pending/'+id+'.json';
const mediaPath=(recipe,id,type)=>ROOT+recipe+'/media/'+id+'.'+TYPES[type][0];
const goodRecipe=r=>typeof r==='string'&&RECIPES.has(r);
const bounded=(v,n)=>typeof v==='string'&&v.trim().length<=n?v.trim():null;
const publicEntry=e=>({id:e.id,recipe:e.recipe,author:e.author,note:e.note,created:e.created,type:e.type||null,media:e.type?'/api/kitchen-journal?recipe='+encodeURIComponent(e.recipe)+'&media='+encodeURIComponent(e.id):null});
async function readJson(path){const x=await get(path,{access:'private',useCache:false});if(!x||x.statusCode!==200)return null;return new Response(x.stream).json()}
async function saveJson(path,data){return put(path,JSON.stringify(data),{access:'private',allowOverwrite:false,contentType:'application/json',cacheControlMaxAge:60})}
async function reserve(prefix,max){
  const used=await list({prefix,limit:max+1});
  const seen=new Set(used.blobs.map(x=>x.pathname));
  for(let i=0;i<max;i++){
    const path=prefix+i+'.json';
    if(seen.has(path))continue;
    try{await saveJson(path,{created:new Date().toISOString()});return true}catch(err){try{await head(path);continue}catch{throw err}}
  }
  return false;
}
async function quota(req){
  const now=new Date().toISOString(), day=now.slice(0,10), hour=now.slice(0,13);
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown').split(',')[0].trim();
  const key=createHash('sha256').update(ip+'|'+day).digest('hex').slice(0,24);
  if(!await reserve(ROOT+'quota/ip/'+hour+'/'+key+'/',5))return false;
  return reserve(ROOT+'quota/day/'+day+'/',20);
}
async function listEntries(recipe,cursor){
  const options={prefix:ROOT+recipe+'/entries/',limit:25};if(cursor)options.cursor=cursor;
  const page=await list(options);
  const items=await Promise.all(page.blobs.map(x=>readJson(x.pathname).catch(()=>null)));
  return {entries:items.filter(e=>e&&goodRecipe(e.recipe)&&e.recipe===recipe&&ID.test(e.id)).map(publicEntry),cursor:page.hasMore?page.cursor:null};
}

// Shared, append-only attention markers. A single fixed reason per recipe is
// idempotent, bounded, and contains no public free-text or visitor identity.
const ATTENTION_REASONS=Object.freeze({"missing-source":"Missing or incomplete source","ingredients":"Unclear ingredients or quantities","directions":"Directions need verification","image":"Wrong or unreadable image","other":"Other issue"});
const FLAG_ROOT=ROOT+'attention/flags/';
const flagPath=(recipe,reason)=>FLAG_ROOT+recipe+'/'+reason+'.json';
const goodFlagRecipe=r=>goodRecipe(r)&&r!=='cashew-milk';
async function listFlags(){
  const flags=Object.create(null);let cursor;
  do{
    const page=await list({prefix:FLAG_ROOT,limit:1000,...(cursor?{cursor}:{})});
    for(const blob of page.blobs){
      const match=blob.pathname.slice(FLAG_ROOT.length).match(/^([a-z0-9-]+)\/([a-z0-9-]+)\.json$/);
      if(!match||!goodFlagRecipe(match[1])||!Object.hasOwn(ATTENTION_REASONS,match[2]))continue;
      (flags[match[1]] ||= []).push(match[2]);
    }
    cursor=page.hasMore?page.cursor:null;
  }while(cursor);
  return flags;
}
async function flagQuota(req){
  const hour=new Date().toISOString().slice(0,13);
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown').split(',')[0].trim();
  const key=createHash('sha256').update(ip+'|'+hour).digest('hex').slice(0,24);
  return reserve(ROOT+'attention/quota/'+hour+'/'+key+'/',12);
}
async function addFlag(req,res,recipe,reason){
  if(!goodFlagRecipe(recipe)||typeof reason!=='string'||!Object.hasOwn(ATTENTION_REASONS,reason))return fail(res,400,'Choose a recipe and a flag reason.');
  const path=flagPath(recipe,reason);
  try{if(await head(path))return res.status(200).json({recipe,reason,alreadyFlagged:true});}catch{}
  if(!await flagQuota(req))return fail(res,429,'Too many flags from this connection. Try again later.');
  try{await saveJson(path,{recipe,reason,created:new Date().toISOString()});}
  catch(error){try{if(await head(path))return res.status(200).json({recipe,reason,alreadyFlagged:true});}catch{}throw error;}
  return res.status(201).json({recipe,reason,alreadyFlagged:false});
}
function fail(res,status,error){return res.status(status).json({error})}
module.exports=async function(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  if(process.env.VERCEL_ENV!=='production'||!process.env.BLOB_STORE_ID)return fail(res,503,'Recipe journal storage is temporarily unavailable.');
  try{
    const url=new URL(req.url||'/api/kitchen-journal','https://www.capsunlocked.com');
    if(req.method==='GET'){
      if(url.searchParams.get('attention')==='1')return res.status(200).json({flags:await listFlags()});
      const recipe=url.searchParams.get('recipe');
      if(!goodRecipe(recipe))return fail(res,400,'Choose a recipe.');
      const media=url.searchParams.get('media');
      if(media){
        if(!ID.test(media))return fail(res,404,'Media not found.');
        const e=await readJson(entryPath(recipe,media));if(!e||!Object.hasOwn(TYPES,e.type))return fail(res,404,'Media not found.');
        const pathname=mediaPath(recipe,media,e.type),validUntil=Date.now()+60*60*1000;
        const token=await issueSignedToken({pathname,operations:['get'],validUntil});
        const {presignedUrl}=await presignUrl(token,{operation:'get',pathname,access:'private',validUntil});
        res.setHeader('Location',presignedUrl);return res.status(302).end();
      }
      const cursor=url.searchParams.get('cursor');if(cursor&&cursor.length>512)return fail(res,400,'Invalid page.');
      return res.status(200).json(await listEntries(recipe,cursor));
    }
    if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return fail(res,405,'Method not allowed.')}
    if(!['https://capsunlocked.com','https://www.capsunlocked.com'].includes(req.headers.origin))return fail(res,403,'Open the recipe box on capsunlocked.com.');
    if(Number(req.headers['content-length'])>12500)return fail(res,413,'The journal request is too large.');
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!b||!goodRecipe(b.recipe))return fail(res,400,'Choose a recipe.');
    const recipe=b.recipe;
    if(b.action==='flag')return await addFlag(req,res,recipe,b.reason);
    if(b.action==='prepare'){
      const author=bounded(b.author??'',60),note=bounded(b.note??'',1800);
      const type=b.type||null,size=b.size||0;
      if(author===null||note===null||(!note&&!type))return fail(res,400,'Write a note or choose a photo/video (notes max 1,800 characters).');
      if(type&&!Object.hasOwn(TYPES,type))return fail(res,400,'Unsupported file format. Use JPEG, PNG, WebP, MP4, MOV or WebM.');
      if(type&&(!Number.isInteger(size)||size<1))return fail(res,400,'The selected file is empty or invalid.');
      if(type&&size>TYPES[type][1])return fail(res,413,`This file is too large. The limit is ${TYPES[type][1]/1024/1024} MB.`);
      if(!await quota(req))return fail(res,429,'The public contribution limit was reached. Please try again later.');
      const id=String(9999999999999-Date.now()).padStart(13,'0')+'-'+randomUUID(), created=new Date().toISOString();
      const e={id,recipe,author,note,created,type,size};
      if(!type){await saveJson(entryPath(recipe,id),e);return res.status(201).json({entry:publicEntry(e)})}
      await saveJson(draftPath(recipe,id),e);
      const pathname=mediaPath(recipe,id,type),validUntil=Date.now()+60*60*1000;
      const token=await issueSignedToken({pathname,operations:['put'],validUntil,allowedContentTypes:[type],maximumSizeInBytes:size});
      const {presignedUrl}=await presignUrl(token,{operation:'put',pathname,access:'private',validUntil,allowedContentTypes:[type],maximumSizeInBytes:size,allowOverwrite:false,addRandomSuffix:false});
      return res.status(200).json({id,url:presignedUrl});
    }
    if(b.action==='complete'){
      const id=b.id;if(typeof id!=='string'||!ID.test(id))return fail(res,400,'Invalid contribution.');
      const existing=await readJson(entryPath(recipe,id));if(existing)return res.status(200).json({entry:publicEntry(existing)});
      const draft=await readJson(draftPath(recipe,id));if(!draft||!Object.hasOwn(TYPES,draft.type)||Date.now()-Date.parse(draft.created)>2*60*60*1000)return fail(res,404,'Upload session expired. Try again.');
      let blob;try{blob=await head(mediaPath(recipe,id,draft.type))}catch{return fail(res,409,'The file has not finished uploading.')}
      if(!blob||blob.size!==draft.size||blob.contentType!==draft.type)return fail(res,400,'The uploaded file did not match the expected size/type.');
      try{await saveJson(entryPath(recipe,id),draft)}catch(err){if(!await readJson(entryPath(recipe,id)))throw err}
      return res.status(201).json({entry:publicEntry(draft)});
    }
    return fail(res,400,'Unknown action.');
  }catch(error){console.error('Kitchen journal operation failed:',error?.name||'Error');return fail(res,503,'The recipe journal is temporarily unavailable. Please try again.')}
}
