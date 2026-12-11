/* Account-owned portfolio assets. Never expose bucket keys or authorize reads by obscurity. */
import { firestoreGet } from './public-record.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const uidPattern=/^[A-Za-z0-9_-]{1,128}$/;
const userPattern=/^[a-z0-9._-]{5,24}$/;
const types=/^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|wav|x-wav|ogg|webm|aac))$/i;
const limit=40*1024*1024,totalLimit=240*1024*1024;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{publicMessage:message,status})};
const prefix=(uid,id)=>'portfolio/'+uid+'/'+id+'/';
const manifestKey=(uid,id)=>prefix(uid,id)+'manifest.json';
const mediaKey=(uid,id,file)=>prefix(uid,id)+'media/'+file;
const string=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
async function manifest(bucket,uid,id){const object=await bucket.get(manifestKey(uid,id));return object?object.json():null}
async function inventory(bucket,uid){
 const root='portfolio/'+uid+'/';let cursor,rows=[];
 do{const result=await bucket.list({prefix:root,cursor,limit:1000});rows.push(...result.objects);cursor=result.truncated?result.cursor:undefined;if(rows.length>1500)fail('Portfolio account quota reached.',413)}while(cursor);
 return rows;
}
async function listManifests(bucket,uid){
 const rows=await inventory(bucket,uid);
 const result=await Promise.all(rows.filter(x=>/^portfolio\/[^/]+\/[^/]+\/manifest\.json$/.test(x.key)).slice(0,24).map(async x=>(await bucket.get(x.key))?.json()));
 return result.filter(Boolean);
}
async function publicProfile(env,username){
 if(!userPattern.test(username))fail('Portfolio not found.',404);
 const p=await firestoreGet(env,'usernames/'+username);
 if(!p||p.accountVisibility!=='public'||!uidPattern.test(p.uid||''))fail('Portfolio not found.',404);
 return p;
}
function cleanCrop(value){if(!value||typeof value!=='object')return undefined;const number=(v,f,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;const result={x:number(value.x,50,0,100),y:number(value.y,50,0,100),zoom:number(value.zoom,1,1,2.5),fit:value.fit==='contain'?'contain':'cover'};const r=value.rect;if(r&&[r.x,r.y,r.w,r.h,r.ratio].every(v=>Number.isFinite(Number(v)))){const x=number(r.x,0,0,.98),y=number(r.y,0,0,.98);result.rect={x,y,w:number(r.w,1,.02,1-x),h:number(r.h,1,.02,1-y),ratio:number(r.ratio,1,.02,50)}}return result}
function publicManifest(m){return {id:m.id,name:m.name,color:m.color,pages:m.pages,media:m.media.map(({id,type,page,crop})=>({id,type,page,...(crop?{crop:cleanCrop(crop)}:{})})),activePage:0,public:true}}
async function sendFile(bucket,uid,id,file,request,env,h){
 const object=await bucket.get(mediaKey(uid,id,file));
 if(!object||!types.test(object.httpMetadata?.contentType||''))fail('Media not found.',404);
 const headers=new Headers({'Content-Type':object.httpMetadata.contentType,'Content-Length':String(object.size),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline','Referrer-Policy':'no-referrer'});
 const origin=h.allowed(request,env);if(origin){headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin')}
 return new Response(object.body,{headers});
}
export async function portfolioRoute(request,env,h){
 if(request.method==='OPTIONS')return h.preflight(request,env);
 const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean).slice(2),bucket=env.WALLPAPER_BUCKET||env.MEDIA_BUCKET||env.R2_BUCKET;
 if(!bucket)fail('Portfolio cloud storage is not configured.',503);
 const send=(data,status=200)=>h.json(data,status,request,env);
 if(parts[0]==='public'&&request.method==='GET'){
  const [,username,id,file]=parts;
  const profile=await publicProfile(env,username);
  if(parts.length===2)return send({portfolios:(await listManifests(bucket,profile.uid)).filter(m=>m.public===true&&m.username===username).map(publicManifest)});
  if(parts.length!==4||!uuid.test(id||'')||!uuid.test(file||''))fail('Media not found.',404);
  const m=await manifest(bucket,profile.uid,id);
  if(!m||m.public!==true||m.username!==username||!m.media.some(x=>x.id===file))fail('Media not found.',404);
  return sendFile(bucket,profile.uid,id,file,request,env,h);
 }
 if(parts[0]!=='owner')fail('Not found.',404);
 const user=await h.user(request,env),uid=user.uid;
 if(!uidPattern.test(uid||''))fail('Invalid account.',403);
 const [,id,file]=parts;
 if(parts.length===1&&request.method==='GET')return send({portfolios:await listManifests(bucket,uid)});
 if(!uuid.test(id||'')||parts.length>3||(file&&!uuid.test(file)))fail('Invalid portfolio identifier.');
 if(file){
  if(request.method==='GET')return sendFile(bucket,uid,id,file,request,env,h);
  if(request.method!=='POST')fail('Method not allowed.',405);
  const type=String(request.headers.get('content-type')||'').toLowerCase().split(';')[0];
  if(!types.test(type))fail('Unsupported media type.',415);
  if(Number(request.headers.get('content-length'))>limit)fail('Media exceeds 40 MB.',413);
  const rows=await inventory(bucket,uid),key=mediaKey(uid,id,file);
  if(rows.filter(x=>x.key.startsWith(prefix(uid,id)+'media/')).length>=60&&!rows.some(x=>x.key===key))fail('Maximum 60 files per portfolio.',413);
  if(new Set(rows.map(x=>x.key.split('/')[2])).size>=24&&!rows.some(x=>x.key.startsWith(prefix(uid,id))))fail('Maximum 24 portfolios.',413);
  const existing=await bucket.head(key);
  if(existing)return send({ok:true,id:file,size:existing.size,type:existing.httpMetadata?.contentType});
  // Read in bounded chunks, rejecting oversize bodies before assembling a buffer.
  const reader=request.body?.getReader();if(!reader)fail('Empty media.');
  const chunks=[];let size=0;try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>limit){await reader.cancel();fail('Media exceeds 40 MB.',413)}chunks.push(r.value)}}finally{reader.releaseLock()}
  if(!size||rows.reduce((n,x)=>n+x.size,0)+size>totalLimit)fail('Empty media or account portfolio quota reached.',413);
  const body=new Uint8Array(size);let offset=0;for(const c of chunks){body.set(c,offset);offset+=c.byteLength}
  await bucket.put(key,body,{httpMetadata:{contentType:type,cacheControl:'no-store'},onlyIf:{etagDoesNotMatch:'*'}});
  return send({ok:true,id:file,size,type});
 }
 if(request.method==='GET')return send({portfolio:await manifest(bucket,uid,id)});
 if(request.method==='DELETE'){
  // Remove the manifest first so public access is revoked before files are cleaned up.
  await bucket.delete(manifestKey(uid,id));const rows=await inventory(bucket,uid);
  const keys=rows.filter(x=>x.key.startsWith(prefix(uid,id))).map(x=>x.key);if(keys.length)await bucket.delete(keys);
  return send({ok:true});
 }
 if(request.method!=='POST')fail('Method not allowed.',405);
 if(Number(request.headers.get('content-length'))>65536)fail('Portfolio metadata too large.',413);
 const raw=await request.text();if(raw.length>65536)fail('Portfolio metadata too large.',413);
 let input;try{input=JSON.parse(raw)}catch{fail('Invalid portfolio metadata.')}
 const pages=(Array.isArray(input.pages)?input.pages:[]).slice(0,5).map((p,i)=>({title:string(p?.title,48)||'Page '+(i+1)}));if(!pages.length)pages.push({title:'Page 1'});
 const media=[],seen=new Set();
 if(!Array.isArray(input.media)||input.media.length>60)fail('Choose at most 60 media files.');
 for(const m of input.media){if(!uuid.test(m?.id||'')||seen.has(m.id))fail('Invalid media identifier.');seen.add(m.id);
  const obj=await bucket.head(mediaKey(uid,id,m.id));if(!obj||!types.test(obj.httpMetadata?.contentType||''))fail('Upload every file before saving the portfolio.',409);
  media.push({id:m.id,name:string(m.name,120)||'Media',type:obj.httpMetadata.contentType,size:obj.size,page:Math.min(pages.length-1,Math.max(0,Number.isInteger(m.page)?m.page:0)),...(m.crop?{crop:cleanCrop(m.crop)}:{})});
 }
 const shared=input.public===true,username=string(input.username,24).toLowerCase();
 if(shared){const profile=await publicProfile(env,username);if(profile.uid!==uid)fail('Publish only to your own public profile.',403)}
 const previous=await bucket.get(manifestKey(uid,id)),old=previous?await previous.json():null;
 if((input.revision||'')!==(old?.revision||''))fail('Portfolio changed on another device. Reopen it before saving.',409);
 const row={id,name:string(input.name,48)||'Portfolio',color:/^#[a-f0-9]{6}$/i.test(input.color||'')?input.color:'auto',pages,media,public:shared,username:shared?username:'',revision:crypto.randomUUID(),updatedAt:Date.now()};
 const condition=previous?{etagMatches:previous.etag}:{etagDoesNotMatch:'*'};
 const stored=await bucket.put(manifestKey(uid,id),JSON.stringify(row),{httpMetadata:{contentType:'application/json',cacheControl:'no-store'},onlyIf:condition});
 if(!stored)fail('Portfolio changed on another device. Reopen it before saving.',409);
 return send({portfolio:row});
}
