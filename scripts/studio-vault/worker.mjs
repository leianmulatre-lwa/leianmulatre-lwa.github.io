const origins=['https://biglwa.com','https://www.biglwa.com'];
const deny=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
async function identity(request,admin){
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer '))deny('Sign in first.',401);
 const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})});
 if(!res.ok)deny('Sign in again.',401);
 const user=(await res.json()).users?.[0];
 if(!user?.localId||user.disabled||!user.emailVerified)deny('Verify your account email first.',403);
 if(admin){
  const doc=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/moderationAdmins/'+encodeURIComponent(user.localId),{headers:{Authorization:auth}});
  if(!doc.ok||(await doc.json()).fields?.active?.booleanValue!==true)deny('Administrator access required.',403);
 }
 return user.localId;
}
const validId=/^\d{13}-[a-f\d-]{36}$/;
const MAX=32*1024*1024;
export function objectKey(uid,area,id){
 if(!['booth','tools'].includes(area)||!validId.test(id))deny('Invalid file.');
 return area+'/'+encodeURIComponent(uid)+'/'+id;
}
async function file(request,env,uid,url,headers){
 const area=url.searchParams.get('area'),id=url.searchParams.get('id'),bucket=env.FILES;
 const key=objectKey(uid,area,id||'0000000000000-'+'0'.repeat(36));
 if(!id&&request.method==='GET'){
  const page=await bucket.list({prefix:key.slice(0,key.lastIndexOf('/')+1),limit:48,include:['customMetadata'],cursor:url.searchParams.get('cursor')||undefined});
  return {files:page.objects.map(o=>({id:o.key.split('/').pop(),size:o.size,name:decodeURIComponent(o.customMetadata?.name||'File')})),cursor:page.truncated?page.cursor:null};
 }
 if(!id)deny('Missing file ID.');
 if(request.method==='PUT'){
  const length=Number(request.headers.get('content-length'));
  if(!(length>0&&length<=MAX))deny('Choose a file up to 32 MB.',413);
  const name=encodeURIComponent((url.searchParams.get('name')||'File').replace(/[\p{Cc}\/\\]/gu,'').slice(0,100));
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength!==length)deny('Incomplete upload.');
  const signature=new Uint8Array(bytes);
  if(area==='booth'&&(signature[0]!==255||signature[1]!==216||signature[2]!==255))deny('Booth accepts JPEG photos only.');
  const saved=await bucket.put(key,bytes,{customMetadata:{name},onlyIf:{etagDoesNotMatch:'*'}});
  const check=await bucket.head(key);
  if(!check||check.size!==length||saved&&saved.etag!==check.etag)deny('Could not verify file.',503);
  if(!saved){
   const prior=await bucket.get(key);
   // Verify idempotent retries against the original bytes.
    const old=prior&&new Uint8Array(await prior.arrayBuffer());
    if(!old||!old.every((v,i)=>v===signature[i]))deny('File ID already taken.',409);
  }
  return {saved:true,id,size:check.size};
 }
 if(request.method==='DELETE'){await bucket.delete(key);return {removed:true}}
 if(request.method!=='GET')deny('Unavailable.',405);
 const data=await bucket.get(key);if(!data)deny('File unavailable.',404);
 return new Response(data.body,{headers:{...headers,'Content-Type':area==='booth'?'image/jpeg':'application/octet-stream','Content-Disposition':area==='booth'?'inline':'attachment'}});
}
export function isLive(html,id){
 const raw=html.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var |<\/script>)/s)?.[1];
 if(!raw)return false;
 const p=JSON.parse(raw),info=p.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
 return p.videoDetails?.videoId===id&&p.playabilityStatus?.status==='OK'&&p.playabilityStatus.playableInEmbed!==false&&info?.isLiveNow===true&&!info.endTimestamp;
}
async function live(){
 const cache=caches.default,key='https://biglwa.com/internal/approved-live';
 const cached=await cache.match(key);if(cached)return cached.json();
 const r=await fetch('https://api.biglwa.com/stream/programming',{headers:{Origin:origins[0]},signal:AbortSignal.timeout(5000)});
 if(!r.ok)deny('Stream unavailable.',503);
 const items=(await r.json()).items||[];
 const pool=items.filter(v=>/^[-\w]{11}$/.test(v.videoId)&&Math.abs(Date.parse(v.scheduledAt)-Date.now())<86400000).sort((a,b)=>Math.abs(Date.parse(a.scheduledAt)-Date.now())-Math.abs(Date.parse(b.scheduledAt)-Date.now())).slice(0,12);
 const results=await Promise.allSettled(pool.map(async v=>{
  const res=await fetch('https://www.youtube.com/watch?v='+v.videoId,{signal:AbortSignal.timeout(5000)});
  if(res.ok&&isLive(await res.text(),v.videoId))return {id:v.videoId,title:v.title,creator:v.creditedCreator,live:true};
 }));
 const data={events:results.map(x=>x.value).filter(Boolean),expires:Date.now()+60000};
 await cache.put(key,Response.json(data,{headers:{'Cache-Control':'public,max-age=45'}}));
 return data;
}
let ebayToken;
async function ebay(env,id){
 if(!/^\d{9,15}$/.test(id||''))deny('Enter a valid eBay listing URL.');
 if(!env.EBAY_CLIENT_ID||!env.EBAY_CLIENT_SECRET)deny('eBay is not connected. You can still save the link manually.',503);
 if(!ebayToken||ebayToken.expires<Date.now()){
  const r=await fetch('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+btoa(env.EBAY_CLIENT_ID+':'+env.EBAY_CLIENT_SECRET),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'}),signal:AbortSignal.timeout(7000)});
  if(!r.ok)deny('eBay authorization unavailable.',503);
  const data=await r.json();
  ebayToken={value:data.access_token,expires:Date.now()+Math.max(0,data.expires_in-120)*1000};
 }
 const r=await fetch('https://api.ebay.com/buy/browse/v1/item/get_item_by_legacy_id?legacy_item_id='+id,{headers:{Authorization:'Bearer '+ebayToken.value,'X-EBAY-C-MARKETPLACE-ID':'EBAY_US'},signal:AbortSignal.timeout(7000)});
 if(!r.ok)deny('Listing unavailable. Check the link or add details manually.',404);
 const item=await r.json(),price=item.price||item.currentBidPrice;
 return {title:item.title,condition:item.condition,price:price?price.currency+' '+price.value:'',auction:item.buyingOptions?.includes('AUCTION')===true,brand:item.brand||'',description:item.shortDescription||''};
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),url=new URL(request.url);
 if(!origins.includes(origin))return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'GET,PUT,POST,DELETE,OPTIONS'};
 const reply=(value,status=200)=>Response.json(value,{headers,status});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 try{
  if(url.pathname==='/live'&&request.method==='GET')return reply(await live());
  const uid=await identity(request,url.pathname==='/reviews');
  if(url.pathname==='/ebay'&&request.method==='GET')return reply(await ebay(env,url.searchParams.get('id')));
  if(url.pathname==='/preferences'){
   const key='preferences/'+encodeURIComponent(uid)+'/booth.json';
   if(request.method==='GET'){
    const row=await env.FILES.get(key);
    return reply(row?await row.json():{interests:[],reconnect:false});
   }
   if(request.method!=='PUT'||!(Number(request.headers.get('content-length'))<=1024))deny('Invalid preferences.');
   const data=await request.json(),topics=['Animation','Art','Books','Fashion','Film','Games','Music','Sports','Technology','Travel'];
   if(!Array.isArray(data.interests)||typeof data.reconnect!=='boolean')deny('Select valid preferences.');
   const saved={interests:topics.filter(x=>data.interests.includes(x)),reconnect:data.reconnect};
   await env.FILES.put(key,JSON.stringify(saved));return reply(saved);
  }
  if(url.pathname==='/file'){
   const result=await file(request,env,uid,url,headers);
   return result instanceof Response?result:reply(result);
  }
  if(url.pathname==='/report'&&request.method==='POST'){
   if(!(Number(request.headers.get('content-length'))<=5000))deny('Report too long.');
   const b=await request.json(),note=String(b.note||'').trim().slice(0,800);
   if(!note||!['Hate speech','Privacy','Harassment','Other'].includes(b.reason))deny('Add a reason and details.');
   const key='reports/'+(9999999999-Math.floor(Date.now()/60000))+'-'+encodeURIComponent(uid);
   const saved=await env.FILES.put(key,JSON.stringify({uid,reason:b.reason,note,time:Date.now()}),{onlyIf:{etagDoesNotMatch:'*'}});
   if(!saved)deny('Please wait a minute between reports.',429);
   return reply({received:true});
  }
  if(url.pathname==='/reviews'&&request.method==='GET'){
   const page=await env.FILES.list({prefix:'reports/',limit:20,cursor:url.searchParams.get('cursor')||undefined});
   return reply({reports:await Promise.all(page.objects.map(async o=>(await env.FILES.get(o.key)).json())),cursor:page.cursor});
  }
  deny('Unavailable.',404);
 }catch(e){return reply({error:e.status?e.message:'Account service unavailable. Please retry.'},e.status||503)}
}};
