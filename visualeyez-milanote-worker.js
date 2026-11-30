/* Visual·eyez: public Milanote metadata only. No cookies, private API, or board data stored. */
const ORIGINS=new Set(['https://biglwa.com','https://www.biglwa.com','https://leianmulatre-lwa.github.io']);
function shareUrl(input){
 const u=new URL(input);
 if(u.protocol!=='https:'||u.hostname!=='app.milanote.com'||u.username||u.password||u.port||!/^\/[A-Za-z0-9]{6,}(?:\/[^\\s]*)?$/.test(u.pathname)||u.href.length>2048)throw Error('Use a valid Milanote read-only board link.');
 u.hash='';return u;
}
const clean=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
export default {async fetch(request){
 const origin=request.headers.get('Origin')||'';
 const cors=ORIGINS.has(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin'}:{};
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(!ORIGINS.has(origin))return reply({error:'Use BIG LWA Studio.'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(request.method!=='POST'||new URL(request.url).pathname!=='/preview')return reply({error:'Not found'},404);
 try{
  const token=(request.headers.get('Authorization')||'').match(/^Bearer ([A-Za-z0-9._-]{20,8000})$/)?.[1];
  if(!token)return reply({error:'Sign in to BIG LWA.'},401);
  const auth=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(8000)});
  if(!auth.ok)return reply({error:'Session expired. Sign in again.'},401);
  const identity=await auth.json();if(!identity.users?.[0]?.localId)return reply({error:'Sign in to BIG LWA.'},401);
  const raw=await request.text();if(raw.length>4096)return reply({error:'Link is too long.'},400);
  let u;try{u=shareUrl(JSON.parse(raw).url)}catch(e){return reply({error:e.message},400)}
  let response=await fetch(u.href,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(10000)});
  // A redirect may be followed only to another valid board URL on the same host.
  for(let n=0;n<2&&response.status>=300&&response.status<400;n++){
   const location=response.headers.get('Location');if(!location)break;
   await response.body?.cancel();try{u=shareUrl(new URL(location,u).href)}catch{return reply({error:'Milanote redirected outside a shared board. Use a read-only link or export.'},422)}
   response=await fetch(u.href,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(10000)});
  }
  if(!response.ok||!String(response.headers.get('Content-Type')).includes('text/html'))return reply({error:'Milanote did not provide an accessible board page. Try a read-only link or export.'},422);
  const reader=response.body.getReader();let bytes=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1500000){await reader.cancel();return reply({error:'Board page is too large for metadata preview. Use an export.'},422)}chunks.push(value);}
  const metadata={title:'',description:''};let title='';
  const body=new Response(new Blob(chunks),{headers:{'Content-Type':'text/html; charset=utf-8'}});
  await new HTMLRewriter().on('title',{text(t){if(title.length<500)title+=t.text}}).on('meta',{element(el){const k=(el.getAttribute('property')||el.getAttribute('name')||'').toLowerCase(),v=el.getAttribute('content');if(k==='og:title')metadata.title=clean(v,120);if(k==='og:description'||k==='description'&&!metadata.description)metadata.description=clean(v,1200)}}).transform(body).text();
  metadata.title=metadata.title||clean(title,120);
  return reply({url:u.href,title:metadata.title,description:metadata.description,kind:'metadata-only'});
 }catch{return reply({error:'Could not read public board metadata. Use a Milanote export instead.'},502)}
}};
