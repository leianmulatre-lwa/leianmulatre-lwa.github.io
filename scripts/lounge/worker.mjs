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
async function inbox(env,uid,body={}){
 const thread=typeof body.thread==='string'?body.thread:'';
 const kv=env.OAUTH_SESSIONS;
 if(!kv)deny('Instagram inbox is not configured yet. Try again later.',503);
 const sid=await kv.get('firebase:'+uid);
 const session=sid&&await kv.get('session:'+sid,'json');
 if(session?.firebaseUid!==uid||!(session.expiresAt>Date.now())||!session.accessToken)deny('Instagram access expired. Reconnect Instagram in Orbit.',403);
 async function graph(route,{method='GET',payload=null}={}){
  let r;
  try{
   r=await fetch('https://graph.instagram.com/'+route,{
    method,
    headers:{Authorization:'Bearer '+session.accessToken,...(payload?{'Content-Type':'application/json'}:{})},
    ...(payload?{body:JSON.stringify(payload)}:{}),
    redirect:'manual',
    signal:AbortSignal.timeout(8000)
   });
  }catch{deny('Instagram is not responding. Try again in a moment.',503)}
  if(r.status>=300&&r.status<400)deny('Instagram needs you to reconnect in Orbit.',403);
  if(!r.ok){
   const detail=await r.json().catch(()=>({}));
   const metaError=detail?.error||{};
   if(metaError.error_subcode===2534037)deny('Meta Business Agent currently controls this conversation. Wait for the thread to be handed back before replying.',403);
   if(metaError.code===10||metaError.code===200)deny('Instagram denied message access. Confirm messaging permission and Meta app access in Orbit.',403);
   if(/24.?hour|messaging window|recipient.*not.*available/i.test(metaError.message||''))deny('Instagram cannot send this reply because the conversation is outside its allowed reply window.',403);
   deny('Instagram could not complete this request. Check the professional account, recipient eligibility and messaging access in Orbit.',403);
  }
  try{return await r.json()}
  catch{deny('Instagram sent an unreadable response. Try again.',502)}
 }
 const me=await graph('me?fields=id,username');
 if(!me.id)deny('Reconnect Instagram in Orbit.',403);
 const list=await graph(encodeURIComponent(me.id)+'/conversations?platform=instagram&fields=id,participants,updated_time&limit=25');
 const records=list.data||[];
 const threads=records.map(item=>{
  const others=(item.participants?.data||[]).filter(p=>p.id!==me.id&&p.username!==me.username);
  const person=others[0];
  return {id:item.id,name:person?.username||'Conversation',username:person?.username||'',time:item.updated_time};
 });
 if(body.message!==undefined){
  if(!thread||thread.length>500)deny('Choose an Instagram conversation first.');
  const selected=records.find(item=>item.id===thread);
  if(!selected)deny('Conversation unavailable.',404);
  const others=(selected.participants?.data||[]).filter(p=>p.id!==me.id&&p.username!==me.username);
  if(others.length!==1)deny('Instagram replies are available for one-to-one conversations only.',400);
  const recipient=others[0];
  if(!recipient.id)deny('Instagram did not return the recipient ID needed to reply. Open the conversation in Instagram and try again.',403);
  const text=typeof body.message==='string'?body.message.normalize('NFKC').trim():'';
  if(!text)deny('Write a message first.');
  if(new TextEncoder().encode(text).length>1000)deny('Instagram text replies must be 1,000 UTF-8 bytes or fewer.');
  const sent=await graph(encodeURIComponent(me.id)+'/messages',{
   method:'POST',
   payload:{recipient:{id:recipient.id},message:{text}}
  });
  return {sent:true,account:{username:me.username||''},recipient:{id:recipient.id,username:recipient.username||''},messageId:sent.message_id||null};
 }
 if(!thread)return {threads,account:{username:me.username||''}};
 const selected=records.find(item=>item.id===thread);
 if(!selected)deny('Conversation unavailable.',404);
 const recipient=(selected.participants?.data||[]).find(p=>p.id!==me.id&&p.username!==me.username);
 const details=await graph(encodeURIComponent(thread)+'?fields=messages.limit(20){id,message,from,created_time}');
 return {
  account:{username:me.username||''},
  recipient:{id:recipient?.id||'',username:recipient?.username||''},
  messages:(details.messages?.data||[]).map(m=>({id:m.id,name:m.from?.username||'Instagram',mine:m.from?.username===me.username,body:m.message||'Media · open Instagram to view',time:m.created_time})).reverse()
 };
}
async function member(request,uid){
 const url='https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/users/'+encodeURIComponent(uid)+'?mask.fieldPaths=communityProfile&mask.fieldPaths=username';
 const r=await fetch(url,{headers:{Authorization:request.headers.get('Authorization')}});
 const fields=r.ok&&(await r.json()).fields,p=fields?.communityProfile?.mapValue?.fields;
 if(!p?.roles?.arrayValue?.values?.some(v=>v.stringValue?.trim())||!['18–24','25–34','35–44','45+'].includes(p.age?.stringValue)||!(p.location?.stringValue?.trim().length>=2))deny('Complete your adult community profile to enter Lounge.',403);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Lounge:'+uid));
 const author=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('').slice(0,24);
 const username=fields.username?.stringValue;
 return {author,name:/^[a-z0-9_.-]{1,40}$/i.test(username||'')?'@'+username:'Member '+author.slice(0,6)};
}
export async function chat(db,{author,name},path,b){
 const channel=b.channel;
 if(typeof channel!=='string'||! /^(lounge|music|culture|stream|topic-[a-z0-9-]{1,70}|live-[\w-]{1,32})$/.test(channel))deny('Choose a channel.');
 if(path==='/send'){
  const body=typeof b.body==='string'?b.body.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,' ').trim():'';
  if(!body||body.length>400||typeof b.aura!=='string'||!/^#[0-9a-f]{6}$/i.test(b.aura))deny('Use 1–400 characters and a valid color.');
  if(/https?:|www\.|\bn[i1!]gg(?:er|a)s?\b|\bf[a4]gg[o0]t[s]?\b|\bkill yourself\b/i.test(body))deny('Keep links and abusive language out of public chat.');
  const now=Date.now();
  const result=await db.prepare('INSERT INTO posts(channel,author,name,aura,body,created) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM posts WHERE author=? AND created>?)').bind(channel,author,name,b.aura,body,now,author,now-4000).run();
  if(!result.meta.changes)deny('Wait a few seconds before posting again.',429);
 }
 if(path==='/report'||path==='/remove'){
  if(!Number.isSafeInteger(b.id))deny('Select a message.');
  await db.prepare(path==='/remove'?'DELETE FROM posts WHERE id=? AND channel=? AND author=?':'UPDATE posts SET reported=1 WHERE id=? AND channel=?').bind(b.id,channel,...(path==='/remove'?[author]:[])).run();
 }
 const rows=await db.prepare('SELECT id,name,author,aura,body,created FROM posts WHERE channel=? AND created>? ORDER BY id DESC LIMIT 60').bind(channel,Date.now()-86400000).all();
 return {items:rows.results.reverse().map(m=>({...m,mine:m.author===author}))};
}
// Only official public broadcasts. No access to subscription video or private rooms.
export function broadcast(html,now=Date.now()){
 const raw=html.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var |<\/script>)/s)?.[1];
 if(!raw)return;
 const p=JSON.parse(raw),v=p.videoDetails,d=p.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
 if(v?.channelId!=='UC6pGDc4bFGD1_36IKv3FnYg'||!/^[-\w]{11}$/.test(v.videoId)||!d||d.endTimestamp||p.playabilityStatus?.playableInEmbed===false)return;
 const start=Date.parse(d.startTimestamp),live=d.isLiveNow===true;
 if(!live&&!(start>now&&start<=now+86400000))return;
 return {id:v.videoId,title:v.title,start,live};
}
async function events(){
 const key='https://biglwa.com/lounge/crunchyroll-feed',cache=caches.default,cached=await cache.match(key);
 if(cached)return cached.json();
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error();return r.text()};
 const feed=await get('https://www.youtube.com/feeds/videos.xml?channel_id=UC6pGDc4bFGD1_36IKv3FnYg');
 const ids=[...feed.matchAll(/<yt:videoId>([-\w]{11})</g)].slice(0,6).map(m=>m[1]);
 if(!ids.length)deny('Schedule unavailable.',503);
 const results=await Promise.allSettled(ids.map(async id=>broadcast(await get('https://www.youtube.com/watch?v='+id))));
 const data={events:results.map(r=>r.value).filter(Boolean)};
 await cache.put(key,Response.json(data,{headers:{'Cache-Control':'public,max-age=180'}}));
 return data;
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),path=new URL(request.url).pathname;
 if(!origins.includes(origin))return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'private, no-store','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'POST,OPTIONS'};
 const reply=(value,status=200)=>Response.json(value,{headers,status});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST'||!['/instagram','/events','/read','/send','/report','/remove','/reviews','/decision'].includes(path))return reply({error:'Unavailable'},404);
 try{
  if(Number(request.headers.get('content-length'))>4096)deny('Invalid request.');
  const uid=await identity(request,['/reviews','/decision'].includes(path));
  const body=await request.json();
  if(path==='/instagram')return reply(await inbox(env,uid,body));
  if(path==='/reviews')return reply({items:(await env.DB.prepare('SELECT id,channel,name,body,created FROM posts WHERE reported=1 LIMIT 100').all()).results});
  if(path==='/decision'){
   if(!Number.isSafeInteger(body.id)||!['dismiss','delete'].includes(body.action))deny('Invalid review.');
   await env.DB.prepare(body.action==='delete'?'DELETE FROM posts WHERE id=? AND reported=1':'UPDATE posts SET reported=0 WHERE id=?').bind(body.id).run();
   return reply({ok:true});
  }
  const actor=await member(request,uid);
  if(path==='/events')return reply(await events());
  return reply(await chat(env.DB,actor,path,body));
 }catch(e){return reply({error:e.status?e.message:'Service unavailable. Try again.'},e.status||503)}
}};
