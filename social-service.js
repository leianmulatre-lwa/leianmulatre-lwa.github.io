/* First-party Sqwidz, presence and private DMs. All private paths are derived
   from a verified Firebase UID. R2 records are independent to avoid lost appends. */
import {firestoreGet} from './public-record.js';
const ROOT='social-v1/';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{publicMessage:message,status})};
const clean=(v,n=2000)=>String(v||'').trim().slice(0,n);
const segment=v=>encodeURIComponent(String(v));
const reverse=()=>String(9999999999999-Date.now()).padStart(13,'0')+'_'+crypto.randomUUID();
const put=(b,k,v)=>b.put(ROOT+k,JSON.stringify(v),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
const get=async(b,k)=>(await b.get(ROOT+k))?.json()||null;
async function list(b,prefix,limit=60,cursor){const page=await b.list({prefix:ROOT+prefix,limit,cursor});return {items:(await Promise.all(page.objects.map(o=>b.get(o.key).then(x=>x?.json())))).filter(Boolean),cursor:page.truncated?page.cursor:null}}
// One canonical server-side pair record. Member indexes are only discovery
// pointers; neither a legacy one-sided map nor an index grants access.
const friendKey=(a,b)=>'friend-pairs/'+[a,b].sort().map(segment).join('/')+'.json';
const friendIndex=(a,b)=>'members/'+segment(a)+'/friend-index/'+segment(b)+'.json';
const validMember=id=>/^[A-Za-z0-9_-]{1,128}$/.test(String(id||''));
const friendPerson=(p)=>({uid:p.uid,username:clean(p.username,30),name:clean(p.name,100)});
function pairState(pair,uid){return !pair?'none':pair.status==='accepted'?'accepted':pair.status==='pending'?(pair.from.uid===uid?'outgoing':'incoming'):'none'}
async function sendFriend(b,from,to,{legacy=false}={}){
 if(!validMember(from.uid)||!validMember(to.uid)||from.uid===to.uid)fail('Choose another member.');
 const key=friendKey(from.uid,to.uid);
 const prior=await b.get(ROOT+key),existing=prior?await prior.json():null;
 if(existing&&existing.status!=='rejected')return existing;
 if(legacy&&existing)return existing;
 // Write discovery pointers first; readers ignore pointers without a pair.
 await Promise.all([put(b,friendIndex(from.uid,to.uid),{uid:to.uid}),put(b,friendIndex(to.uid,from.uid),{uid:from.uid})]);
 const pair={from:friendPerson(from),to:friendPerson(to),status:'pending',createdAt:Date.now()};
 const saved=await b.put(ROOT+key,JSON.stringify(pair),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
 return saved?pair:await get(b,key);
}
async function answerFriend(b,uid,target,action){
 if(!validMember(target)||target===uid||!['accept','reject'].includes(action))fail('Invalid friend request.');
 const key=friendKey(uid,target),prior=await b.get(ROOT+key),pair=prior?await prior.json():null;
 if(!pair||pair.to.uid!==uid||pair.from.uid!==target||pair.status!=='pending')fail('Only the recipient can answer a pending friend request.',403);
 const next={...pair,status:action==='accept'?'accepted':'rejected',answeredAt:Date.now()};
 const saved=await b.put(ROOT+key,JSON.stringify(next),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},onlyIf:{etagMatches:prior.etag}});
 if(!saved)fail('Friend request changed. Refresh and try again.',409);
 return next;
}
async function friendRoster(b,uid,profile){
 const me={uid,username:profile?.username?.stringValue||'',name:profile?.name?.stringValue||''};
 // Existing automatic additions were never proof of consent. Convert them to
 // outgoing requests once; do not resurrect rejected or accepted pairs.
 if(me.username&&!profile.backupIdentity&&!await get(b,'members/'+segment(uid)+'/friend-migration-v1.json')){
  const legacy=profile?.peopleConnections?.mapValue?.fields||{};
  for(const [other,record] of Object.entries(legacy).slice(0,200)){
   const f=record?.mapValue?.fields||{};if(!validMember(other)||other===uid||!f.username?.stringValue)continue;
   await sendFriend(b,me,{uid:other,username:f.username.stringValue,name:f.name?.stringValue||''},{legacy:true});
  }
  await put(b,'members/'+segment(uid)+'/friend-migration-v1.json',{at:Date.now()});
 }
 const links=await list(b,'members/'+segment(uid)+'/friend-index/',1000);
 const pairs=await Promise.all(links.items.filter(x=>validMember(x.uid)&&x.uid!==uid).map(x=>get(b,friendKey(uid,x.uid))));
 const people=[],incoming=[],outgoing=[];
 for(const pair of pairs){if(!pair||![pair.from.uid,pair.to.uid].includes(uid))continue;const other=pair.from.uid===uid?pair.to:pair.from,state=pairState(pair,uid);if(state==='accepted')people.push(other);else if(state==='incoming')incoming.push(other);else if(state==='outgoing')outgoing.push(other)}
 return {people,incoming,outgoing};
}
async function bytes(request,max=70000){
 const reader=request.body?.getReader();if(!reader)return new Uint8Array();
 let bytes=0,chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>max){await reader.cancel();fail('This update is too large.',413)}chunks.push(value)}
 const all=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length}
 return all;
}
async function body(request){const all=await bytes(request);
 try{return JSON.parse(new TextDecoder().decode(all))}catch{fail('Invalid update.')}
}
// Firestore is the live identity authority. Durable D1 account mirrors and
// short-lived server-verified R2 identities keep social functions operational
// during transient failures, never accepting a browser-provided UID or name.
const identityTTL=24*60*60*1000;
const validHandle=name=>/^[a-z0-9._-]{1,30}$/.test(name);
const identityFields=p=>({username:{stringValue:p.username},name:{stringValue:p.name||p.username}});
const transient=status=>status===429||status===408||status>=500;
const normalizeHandle=v=>clean(v,30).replace(/^@/,'').toLowerCase();
async function verifiedCache(env,b,person,{directory=false}={}){
 const name=normalizeHandle(person.username);if(!validMember(person.uid)||!validHandle(name))return;
 const row={uid:person.uid,username:name,name:clean(person.name,100)||name,verifiedAt:Date.now()};
 // The public handle index can ONLY be written from a successful authoritative
 // usernames document/query, never a mutable user profile or backup patch.
 try{const old=await get(b,'identity/by-uid/'+segment(row.uid)+'.json');if(!old||old.username!==name||row.verifiedAt-old.verifiedAt>600000||directory&&!old.directory){await put(b,'identity/by-uid/'+segment(row.uid)+'.json',{...row,directory:directory||old?.directory===true&&old.username===name})}}catch{}
 if(!directory)return;
 try{const old=await get(b,'identity/by-name/'+segment(name)+'.json');if(!old||old.uid!==row.uid||row.verifiedAt-old.verifiedAt>600000)await put(b,'identity/by-name/'+segment(name)+'.json',row)}catch{}
 try{const db=env.BIGLWA_ACCOUNT_DB;if(db)await db.prepare('INSERT OR REPLACE INTO social_verified_directory(uid,username,name,verified_at) VALUES(?,?,?,?)').bind(row.uid,name,row.name,row.verifiedAt).run()}catch{}
}
async function durableIdentity(env,field,value){
 const db=env.BIGLWA_ACCOUNT_DB;if(!db)return null;
 try{const row=await db.prepare('SELECT uid,username,name,verified_at FROM social_verified_directory WHERE '+(field==='uid'?'uid':'username')+'=? AND verified_at>? LIMIT 1').bind(value,Date.now()-identityTTL).first();return row&&validMember(row.uid)&&validHandle(row.username)?{uid:row.uid,username:row.username,name:row.name}:null}catch{return null}
}
async function cachedIdentity(b,key){try{const p=await get(b,'identity/'+key+'.json');return p&&validMember(p.uid)&&validHandle(p.username)&&Date.now()-p.verifiedAt>=0&&Date.now()-p.verifiedAt<identityTTL?p:null}catch{return null}}
async function directory(request,username,env,b){
 const name=normalizeHandle(username);if(!validHandle(name))fail('Choose a BIG LWA username.');
 const r=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/usernames/'+encodeURIComponent(name),{headers:{Authorization:request.headers.get('Authorization')||''}}).catch(()=>null);
 if(r?.ok){const d=(await r.json()).fields||{};const person={uid:d.uid?.stringValue,username:d.username?.stringValue||name,name:d.name?.stringValue||name};if(!validMember(person.uid))fail('That member could not be found.',404);await verifiedCache(env,b,person,{directory:true});return person}
 if(r&&!transient(r.status))fail(r.status===404?'That member could not be found.':'Member lookup is unavailable.',r.status===404?404:503);
 const durable=await durableIdentity(env,'username',name);if(durable)return durable;
 const cached=await cachedIdentity(b,'by-name/'+segment(name));if(cached){const own=await cachedIdentity(b,'by-uid/'+segment(cached.uid));const durableOwn=await durableIdentity(env,'uid',cached.uid);if(own?.username===name&&(!durableOwn||durableOwn.username===name))return cached}
 throw Object.assign(Error('Member identity is not yet available in the backup directory. Try again when account lookup recovers.'),{publicMessage:'Member identity is not yet available in the backup directory. Try again when account lookup recovers.',status:503,identityFallback:true});
}
async function meProfile(request,uid,env,b,{optional=false,connectionIdentity=null}={}){
 const r=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/users/'+segment(uid),{headers:{Authorization:request.headers.get('Authorization')||''}}).catch(()=>null);
 if(r?.ok){const fields=(await r.json()).fields||{};await verifiedCache(env,b,{uid,username:fields.username?.stringValue,name:fields.name?.stringValue});return fields}
 if(!r||transient(r.status)){const person=await durableIdentity(env,'uid',uid)||await cachedIdentity(b,'by-uid/'+segment(uid));if(person&&person.uid===uid)return {...identityFields(person),backupIdentity:true};if(connectionIdentity?.uid===uid&&validHandle(normalizeHandle(connectionIdentity.username)))return {...identityFields(connectionIdentity),backupIdentity:true};if(optional)return {}}
 if(optional)return {};
 fail('Your verified profile is not yet available in account backup. Try again when account lookup recovers.',503);
}
// During a transient directory outage, recover an established DM from server-owned
// connection records. A supplied UID is only a lookup key, not authorization.
async function dmIdentity(request,uid,username,selectedUid,env,b){
 const name=normalizeHandle(username);
 if(!validHandle(name))fail('Choose a BIG LWA username.');
 if(selectedUid!=null&&selectedUid!==''&&(!validMember(selectedUid)||selectedUid===uid))fail('Choose another member.');
 let live;
 try{live=await directory(request,name,env,b)}catch(error){if(!error.identityFallback)throw error}
 if(live){
  if(selectedUid&&live.uid!==selectedUid)fail('This username has changed. Refresh your connections before messaging.',409);
  return {target:live};
 }
 const ids=selectedUid?[selectedUid]:[...new Set([
  ...(await list(b,'members/'+segment(uid)+'/friend-index/',1000)).items.map(x=>x.uid),
  ...(await list(b,'members/'+segment(uid)+'/inbox/',100)).items.filter(x=>normalizeHandle(x.username)===name).map(x=>x.uid)
 ])];
 const candidates=await Promise.all(ids.filter(id=>validMember(id)&&id!==uid).map(async id=>{
  const pair=await get(b,friendKey(uid,id));
  if(pair?.status==='accepted'&&pair.from&&pair.to&&[pair.from.uid,pair.to.uid].includes(uid)&&[pair.from.uid,pair.to.uid].includes(id)){
   const target=pair.from.uid===id?pair.from:pair.to,sender=pair.from.uid===uid?pair.from:pair.to;
   if(normalizeHandle(target.username)===name)return {target:friendPerson(target),sender:friendPerson(sender)};
  }
  const entry=await get(b,'members/'+segment(uid)+'/inbox/'+segment(id)+'.json');
  const reverseEntry=await get(b,'members/'+segment(id)+'/inbox/'+segment(uid)+'.json');
  if(entry?.uid===id&&reverseEntry?.uid===uid&&normalizeHandle(entry.username)===name)return {target:friendPerson(entry),sender:friendPerson(reverseEntry)};
  return null;
 }));
 const matches=candidates.filter(Boolean);
 if(matches.length===1)return matches[0];
 fail(matches.length?'Several connections share this handle. Select the member again.':'Member lookup is temporarily unavailable. Choose an existing connection or try again shortly.',503);
}
function mediaURL(v){if(!v)return '';try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<1800)return u.href}catch{}fail('Use an HTTPS media link.')}
async function sourcePost(b,id,request){
 const post=await get(b,'posts/'+id+'.json');if(post)return post;
 if(id.startsWith('sz_'))return null;
 const response=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/sqwibs/'+segment(id),{headers:{Authorization:request.headers.get('Authorization')||''}});
 if(!response.ok)return null;const f=(await response.json()).fields||{};
 return {id,uid:f.uid?.stringValue,text:f.text?.stringValue||'',visibility:f.visibility?.stringValue,allowResqwib:f.allowResqwib?.booleanValue===true,createdAt:Date.parse(f.createdAt?.timestampValue||'')||0};
}
export async function socialRoute(request,env,{user,json,preflight,allowed}){
 if(request.method==='OPTIONS')return preflight(request,env);
 const publicMedia=/^\/social\/post\/(sz_[A-Za-z0-9_-]{2,120})\/media$/.exec(new URL(request.url).pathname);
 if(publicMedia&&request.method==='GET'){
  const bucket=env.WALLPAPER_BUCKET,post=await get(bucket,'posts/'+publicMedia[1]+'.json');if(post?.visibility!=='public'||!post.asset)fail('Media unavailable.',404);
  const key=ROOT+'members/'+segment(post.uid)+'/uploads/'+post.asset;
  const asset=await bucket.get(key,{range:request.headers});if(!asset)fail('Media unavailable.',404);
  const headers=new Headers({'Content-Type':asset.httpMetadata?.contentType||'application/octet-stream','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Cache-Control':'private, no-store'});
  let status=200;if(asset.range){status=206;headers.set('Content-Range','bytes '+asset.range.offset+'-'+(asset.range.offset+asset.range.length-1)+'/'+asset.size);headers.set('Content-Length',String(asset.range.length))}else headers.set('Content-Length',String(asset.size));
  const origin=allowed(request,env);if(origin){headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin')}return new Response(asset.body,{status,headers});
 }
 if(!allowed(request,env))fail('Origin not allowed.',403);
 const url=new URL(request.url),path=url.pathname.replace(/^\/social\//,''),b=env.WALLPAPER_BUCKET;
 if(!b)fail('Account storage is unavailable.',503);
 if(!['GET','POST'].includes(request.method))fail('Unsupported request.',405);
 // Guest Check entries are intentionally public, just like the legacy
 // Firestore ledger. Only return the public fields, never author account IDs.
 if(path==='guest-check-public'&&request.method==='GET'){
  const owner=String(url.searchParams.get('owner')||'');
  if(!validMember(owner))fail('Choose a verified Studio.');
  const page=await list(b,'guest-check/'+segment(owner)+'/',80);
  const items=page.items.filter(row=>row.ownerUid===owner&&row.visibility==='public').sort((a,z)=>z.createdAt-a.createdAt).slice(0,40).map(({id,name,note,emoji,createdAt})=>({id,name,note,emoji,createdAt,visibility:'public'}));
  return json({ok:true,items},200,request,env);
 }
 const member=await user(request,env),uid=member.uid,own='members/'+segment(uid)+'/';
 if(path==='upload'&&request.method==='POST'){
  const data=await bytes(request,25*1024*1024),type=(request.headers.get('Content-Type')||'').split(';')[0];
  const ascii=(a,z)=>new TextDecoder().decode(data.slice(a,z));
  const signatures={'image/jpeg':data[0]===255&&data[1]===216&&data[2]===255,'image/png':data[0]===137&&ascii(1,4)==='PNG','image/webp':ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP','video/quicktime':ascii(4,8)==='ftyp','video/mp4':ascii(4,8)==='ftyp','video/webm':data[0]===26&&data[1]===69&&data[2]===223&&data[3]===163,'audio/webm':data[0]===26&&data[1]===69&&data[2]===223&&data[3]===163,'audio/mpeg':ascii(0,3)==='ID3'||(data[0]===255&&(data[1]&224)===224),'audio/wav':ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE','audio/ogg':ascii(0,4)==='OggS','audio/mp4':ascii(4,8)==='ftyp'};
  if(!signatures[type])fail('Choose a JPEG, PNG, WebP, MP4, MOV, WebM, MP3, WAV or Ogg file.');
  const id=crypto.randomUUID();await b.put(ROOT+own+'uploads/'+id,data,{httpMetadata:{contentType:type,cacheControl:'private, no-store'}});return json({ok:true,asset:id,type},200,request,env);
 }
 const input=request.method==='POST'?await body(request):{};
 const reply=v=>json({ok:true,...v},200,request,env);
 const requirePost=()=>{if(request.method!=='POST')fail('Use POST.',405)};
 // Viewer comments: public discovery threads and account-only private media stay separate.
 if(path==='viewer-comments'){
   const kind=clean(request.method==='POST'?input.kind:url.searchParams.get('kind'),20);
   const id=clean(request.method==='POST'?input.id:url.searchParams.get('id'),160);
   let prefix,visibility='public';
   if(kind==='book'&&/^(?:OL[0-9]+[WM]|gutenberg:[0-9]{1,9})$/.test(id)){
     prefix='viewer-comments/books/'+segment(id)+'/';
   }else if(kind==='post'&&/^[A-Za-z0-9_-]{1,160}$/.test(id)){
     const headers={Authorization:request.headers.get('Authorization')||''};
     const base='https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/';
     let response=await fetch(base+'posts/'+segment(id),{headers});
     const canonical=response.ok;
     if(response.status===403||response.status===404)response=await fetch(base+'users/'+segment(uid)+'/posts/'+segment(id),{headers});
     if(!response.ok)fail('This post is unavailable for comments.',response.status===429?503:404);
     const fields=(await response.json()).fields||{};
     const owner=fields.uid?.stringValue;
     const shared=canonical&&!!owner&&fields.state?.stringValue==='approved'&&fields.visibility?.stringValue!=='private'&&fields.veveFeatured?.booleanValue===true&&fields.veveOptOut?.booleanValue===false;
     if(!shared&&owner!==uid)fail('This post is private.',403);
     visibility=shared?'public':'private';
     prefix=shared?'viewer-comments/posts/'+segment(owner)+'/'+segment(id)+'/':own+'viewer-comments/'+segment(id)+'/';
   }else fail('This item has no supported discussion identifier.',400);
   if(request.method==='GET'){
     const page=await list(b,prefix,50,url.searchParams.get('cursor')||undefined);
     return reply({items:page.items, cursor:page.cursor,visibility,viewerUid:uid});
   }
   if(input.action==='delete'){
     const commentId=clean(input.commentId,100);
     if(!/^\d{13}_[0-9a-f-]{36}$/.test(commentId))fail('Invalid comment.');
     const key=prefix+commentId+'.json',comment=await get(b,key);
     if(!comment||comment.uid!==uid)fail('Only the author can remove this comment.',403);
     await b.delete(ROOT+key);return reply({});
   }
   const text=clean(input.text,1000);if(!text)fail('Write a comment first.');
   const replyTo=clean(input.replyTo,100);
   if(replyTo){if(!/^\\d{13}_[0-9a-f-]{36}$/.test(replyTo))fail('Invalid reply target.');const parent=await get(b,prefix+replyTo+'.json');if(!parent||parent.replyTo)fail('Replies must attach to an existing top-level comment.',404)}
   const profile=await meProfile(request,uid,env,b),username=profile.username?.stringValue||'';
   if(!username)fail('Set your BIG LWA username before commenting.');
   const commentId=reverse(),comment={id:commentId,uid,username,text,createdAt:Date.now(),...(replyTo?{replyTo}:{})};
   await put(b,prefix+commentId+'.json',comment);return reply({comment,visibility});
 }
 if(path==='presence'){
  requirePost();await put(b,own+'presence.json',{at:Date.now(),online:input.online!==false});
  const profile=await meProfile(request,uid,env,b,{optional:true}),roster=await friendRoster(b,uid,profile),ids=roster.people.map(p=>p.uid),online=[];
  await put(b,own+'boos.json',{uids:ids,updatedAt:Date.now()});
  await Promise.all(ids.map(async id=>{const p=await get(b,'members/'+segment(id)+'/presence.json');if(p?.online&&Date.now()-p.at<100000)online.push(id)}));
  return reply({...roster,online});
 }

 // Bookiniz: account-owned private membership, chosen only from existing Boos.
 if(path==='bookiniz'){
  const profile=await meProfile(request,uid,env,b,{optional:true}),roster=await friendRoster(b,uid,profile),eligible=roster.people.map(p=>p.uid);
  const key=own+'bookiniz.json',existing=await get(b,key)||{uids:[]};
  if(request.method==='GET')return reply({uids:(existing.uids||[]).filter(id=>eligible.includes(id))});
  requirePost();const target=clean(input.uid,128);
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(target)||!eligible.includes(target))fail('Add this member to Boos first.',403);
  if(typeof input.enabled!=='boolean')fail('Choose Bookini on or off.');
  for(let attempt=0;attempt<4;attempt++){
   const prior=await b.get(ROOT+key),savedList=prior?await prior.json():{uids:[]};
   const ids=new Set((savedList.uids||[]).filter(id=>eligible.includes(id)));
   if(input.enabled)ids.add(target);else ids.delete(target);
   const next={uids:[...ids].slice(0,200),updatedAt:Date.now()};
   const saved=await b.put(ROOT+key,JSON.stringify(next),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}});
   if(saved)return reply(next);
  }
  fail('Bookiniz changed on another device. Try again.',409);
 }
 // Audience checks are derived from authenticated UIDs, never client claims.
 const permitted=async owner=>{
  if(owner===uid)return {boo:true,bookini:true};
  const [pair,kin]=await Promise.all([get(b,friendKey(owner,uid)),get(b,'members/'+segment(owner)+'/bookiniz.json')]);
  const boo=pair?.status==='accepted'&&[pair.from.uid,pair.to.uid].includes(uid)&&[pair.from.uid,pair.to.uid].includes(owner);
  return {boo,bookini:boo&&Array.isArray(kin?.uids)&&kin.uids.includes(uid)};
 };
 if(path==='guest-check'){
  const owner=String(request.method==='POST'?input.owner:url.searchParams.get('owner')||''),handle=normalizeHandle(request.method==='POST'?input.username:url.searchParams.get('username'));
  if(!validMember(owner)||!validHandle(handle))fail('Choose a verified Studio.');
  const grant=await permitted(owner);
  const pair=owner!==uid&&grant.boo?await get(b,friendKey(owner,uid)):null;
  const ownerIdentity=pair?(pair.from.uid===owner?pair.from:pair.to):null;
  const senderIdentity=pair?(pair.from.uid===uid?pair.from:pair.to):null;
  // Both existing permission modes allow accepted Boos. The pair is written
  // by the server only after consent. It cannot grant access to a stranger.
  // Prefer a live username lookup and reject a changed/reassigned handle.
  const live=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/usernames/'+segment(handle),{headers:{Authorization:request.headers.get('Authorization')||''}}).catch(()=>null);
  let mode='connects',modeVerified=false;
  if(live?.ok){
   const fields=(await live.json()).fields||{};
   if(fields.uid?.stringValue!==owner)fail('Studio identity changed. Reopen Guest Check.',409);
   if(owner===uid||!grant.boo){
    // Outsiders need the authoritative owner preference, not a cached
    // permissive default. Owner can still check in if this read fails.
    try{const doc=await firestoreGet(env,'users/'+owner);if(!doc)fail('Studio could not be verified.',404);mode=doc.guestCheckPermission==='connects'?'connects':'anyone';modeVerified=true}catch(error){if(owner!==uid||error.status!==503)throw error}
   }else if(['anyone','connects'].includes(fields.guestCheckPermission?.stringValue)){mode=fields.guestCheckPermission.stringValue;modeVerified=true}
  }else{
   if(live&&!transient(live.status))fail(live.status===404?'Studio could not be verified.':'Studio lookup is unavailable.',live.status===404?404:503);
   if(owner===uid){const person=await meProfile(request,uid,env,b);if(normalizeHandle(person.username?.stringValue)!==handle)fail('Studio could not be verified.',503)}
   else if(!grant.boo||normalizeHandle(ownerIdentity?.username)!==handle)fail('Guest Check access cannot be verified right now. Try again when account lookup recovers.',503);
  }
  const canWrite=owner===uid||grant.boo||(modeVerified&&mode==='anyone');
  if(request.method==='GET')return reply({canWrite,mode,modeVerified});
  requirePost();if(!canWrite)fail('Only accepted Boos and Bookiniz can check in here.',403);
  const note=String(input.note||'').trim(),emoji=String(input.emoji||'✿');
  if(!note||note.length>450||emoji.length>10)fail('Write a note of 1–450 characters and choose an emoji.');
  const author=await meProfile(request,uid,env,b,{connectionIdentity:senderIdentity});
  const name=clean(author.name?.stringValue||author.username?.stringValue,60);
  if(!name)fail('Complete your BIG LWA profile before checking in.');
  const id=input.requestId===undefined?reverse():String(input.requestId);
  if(!/^\d{13}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))fail('Invalid check-in identifier.');
  const key='guest-check/'+segment(owner)+'/'+id+'.json';
  const entry={id,ownerUid:owner,authorUid:uid,name,note,emoji,visibility:'public',createdAt:Date.now()};
  const prior=await get(b,key);
  if(prior){if(prior.authorUid!==uid||prior.note!==note||prior.emoji!==emoji)fail('Check-in identifier already used.',409);return reply({id})}
  if(Math.abs(9999999999999-Number(id.slice(0,13))-Date.now())>86400000)fail('This draft is too old to submit. Reopen Guest Check.',409);
  const saved=await b.put(ROOT+key,JSON.stringify(entry),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},onlyIf:{etagDoesNotMatch:'*'}});
  if(!saved){const row=await get(b,key);if(row?.authorUid!==uid||row?.note!==note||row?.emoji!==emoji)fail('Check-in identifier already used.',409)}
  return reply({id});
 }
 if(path==='audience'){
  const owner=clean(url.searchParams.get('owner'),128);
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(owner))fail('Choose a valid profile.');
  return reply(await permitted(owner));
 }
 if(path==='kin-sqwibs/remove'){
  requirePost();const id=clean(input.id,130);
  if(!/^kin_[A-Za-z0-9_-]{10,120}$/.test(id))fail('Invalid Kin Sqwib.');
  const key=own+'kin-sqwibs/'+id+'.json',post=await get(b,key);
  if(!post||post.uid!==uid)fail('You can only remove your own Kin Sqwibs.',404);
  await b.delete(ROOT+key);return reply({});
 }
 if(path==='kin-sqwibs'){
  if(request.method==='POST'){
   const raw=String(input.text||'').trim(),audience=input.audience;
   if(!raw||raw.length>3500)fail('Write a Kin Sqwib up to 3,500 characters.');
   if(!['boos','bookiniz'].includes(audience))fail('Choose Boos or Bookiniz.');
   const post={id:'kin_'+reverse(),uid,text:raw,audience,createdAt:Date.now()};
   await put(b,own+'kin-sqwibs/'+post.id+'.json',post);return reply({post});
  }
  const owner=clean(url.searchParams.get('owner'),128)||uid;
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(owner))fail('Choose a valid profile.');
  const grant=await permitted(owner);if(!grant.boo)return reply({items:[]});
  const page=await list(b,'members/'+segment(owner)+'/kin-sqwibs/',60);
  return reply({items:page.items.filter(p=>p.uid===owner&&(p.audience==='boos'||(p.audience==='bookiniz'&&grant.bookini))).sort((a,z)=>z.createdAt-a.createdAt),cursor:page.cursor});
 }

 if(path==='find'){
  const term=clean(url.searchParams.get('q'),30).replace(/^@/,'').toLowerCase();if(!/^[a-z0-9._-]{2,30}$/.test(term))return reply({items:[]});
  const response=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents:runQuery',{method:'POST',headers:{Authorization:request.headers.get('Authorization')||'','Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'usernames'}],orderBy:[{field:{fieldPath:'usernameLower'},direction:'ASCENDING'}],startAt:{values:[{stringValue:term}],before:true},endAt:{values:[{stringValue:term+'\uf8ff'}],before:false},limit:8}})});
  if(!response.ok){
   if(!transient(response.status))fail('Member search is unavailable.',503);
   let items=[];try{const db=env.BIGLWA_ACCOUNT_DB;if(db){const q=await db.prepare('SELECT uid,username,name FROM social_verified_directory WHERE username>=? AND username<? AND verified_at>? ORDER BY username LIMIT 8').bind(term,term+'\uffff',Date.now()-identityTTL).all();items=(q.results||[]).filter(p=>validMember(p.uid)&&validHandle(p.username)&&p.username.startsWith(term))}}catch{}
   if(!items.length){const exact=await directory(request,term,env,b).catch(()=>null);if(exact)items=[exact]}
   return reply({items,backup:true});
  }
  const results=await response.json();const items=results.map(x=>x.document?.fields).filter(Boolean).map(f=>({uid:f.uid?.stringValue||'',username:normalizeHandle(f.username?.stringValue),name:f.name?.stringValue||''})).filter(p=>validMember(p.uid)&&validHandle(p.username));await Promise.all(items.map(p=>verifiedCache(env,b,p,{directory:true})));return reply({items});
 }
 if(path==='friends'){
  const profile=await meProfile(request,uid,env,b,{optional:request.method==='GET'});
  if(request.method==='GET')return reply(await friendRoster(b,uid,profile));
  requirePost();const person=await directory(request,input.username,env,b);if(person.uid===uid)fail('This is your own account.');
  const from={uid,username:profile.username?.stringValue||'',name:profile.name?.stringValue||''};if(!from.username)fail('Set your BIG LWA username first.');
  const pair=await sendFriend(b,from,person);return reply({person,status:pairState(pair,uid)});
 }
 if(path==='friends/respond'){
  requirePost();const pair=await answerFriend(b,uid,clean(input.uid,128),input.action);return reply({status:pair.status});
 }
 // Group IM: canonical membership is checked for every read and send.
 if(path==='groups'){
  if(request.method==='GET'){
   const refs=await list(b,own+'group-index/',100);
   const groups=await Promise.all(refs.items.filter(x=>/^[a-f0-9-]{36}$/.test(x.id||'')).map(x=>get(b,'groups/'+x.id+'/meta.json')));
   return reply({items:groups.filter(g=>g?.members?.some(p=>p.uid===uid)).sort((a,z)=>z.createdAt-a.createdAt)});
  }
  const name=clean(input.name,60),ids=[...new Set(Array.isArray(input.members)?input.members:[])];
  if(!name||ids.length<2||ids.length>15||ids.some(x=>!validMember(x)||x===uid))fail('Choose a name and 2–15 accepted Boos.');
  const profile=await meProfile(request,uid,env,b),roster=await friendRoster(b,uid,profile),peers=ids.map(id=>roster.people.find(p=>p.uid===id));
  if(peers.some(p=>!p))fail('Only accepted Boos can be invited.',403);
  const sender={uid,username:profile.username?.stringValue||'',name:profile.name?.stringValue||''};
  if(!sender.username)fail('Set your BIG LWA username first.');
  const id=crypto.randomUUID(),group={id,name,owner:uid,members:[friendPerson(sender),...peers.map(friendPerson)],createdAt:Date.now()};
  await Promise.all(group.members.map(p=>put(b,'members/'+segment(p.uid)+'/group-index/'+id+'.json',{id})));
  await put(b,'groups/'+id+'/meta.json',group);return reply({group});
 }
 const groupRoute=/^groups\/([a-f0-9-]{36})\/(messages|leave)$/.exec(path);
 if(groupRoute){
  const [,id,action]=groupRoute,key='groups/'+id+'/meta.json',record=await b.get(ROOT+key),group=record?await record.json():null;
  const sender=group?.members?.find(p=>p.uid===uid);if(!sender)fail('This group is private.',403);
  if(action==='leave'){
   requirePost();const next={...group,members:group.members.filter(p=>p.uid!==uid)};
   const saved=await b.put(ROOT+key,JSON.stringify(next),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},onlyIf:{etagMatches:record.etag}});
   if(!saved)fail('Membership changed. Try again.',409);await b.delete(ROOT+own+'group-index/'+id+'.json');return reply({});
  }
  const prefix='groups/'+id+'/messages/';
  if(request.method==='GET')return reply({group,...await list(b,prefix,60,url.searchParams.get('cursor')||undefined)});
  const text=clean(input.text);if(!text)fail('Write a message first.');
  const message={id:reverse(),uid,username:sender.username,text,createdAt:Date.now()};
  await put(b,prefix+message.id+'.json',message);return reply({message});
 }
 if(path==='inbox')return reply(await list(b,own+'inbox/',100));
 if(path==='messages'){
  const resolved=await dmIdentity(request,uid,request.method==='POST'?input.to:url.searchParams.get('to'),request.method==='POST'?input.toUid:url.searchParams.get('toUid'),env,b),target=resolved.target;if(target.uid===uid)fail('Choose another member.');
  const thread=[uid,target.uid].sort().map(segment).join('/'),prefix='dm/'+thread+'/';
  if(request.method==='GET')return reply({...await list(b,prefix,60,url.searchParams.get('cursor')||undefined),person:target});
  const text=clean(input.text);if(!text)fail('Write a message first.');
  const profile=await meProfile(request,uid,env,b,{connectionIdentity:resolved.sender}),sender={uid,username:profile.username?.stringValue||'',name:profile.name?.stringValue||''};
  if(!sender.username)fail('Set your BIG LWA username before sending.');
  const id=reverse(),message={id,uid,text,createdAt:Date.now()};await put(b,prefix+id+'.json',message);
  await Promise.all([put(b,own+'inbox/'+segment(target.uid)+'.json',{...target,updatedAt:message.createdAt}),put(b,'members/'+segment(target.uid)+'/inbox/'+segment(uid)+'.json',{...sender,updatedAt:message.createdAt})]);return reply({message});
 }
 if(path==='posts'){
  if(request.method==='GET'){const page=await list(b,'posts/',40,url.searchParams.get('cursor')||undefined);return reply({...page,items:page.items.filter(p=>p.visibility==='public')})}
  if(String(input.text||'').length>30000)fail('Long form supports up to 30,000 characters.');
  const text=clean(input.text,30000),kind=['sqwib','essay','photo','video','audio','live'].includes(input.kind)?input.kind:'sqwib';
  if(!text)fail('Write a caption or Sqwib first.');if(kind==='sqwib'&&text.length>1200)fail('Choose Long form for more than 1,200 characters.');
  let media=mediaURL(input.media),asset='';if(input.asset){asset=clean(input.asset,80);if(!/^[a-f0-9-]{36}$/.test(asset))fail('Invalid uploaded file.');const uploaded=await b.get(ROOT+own+'uploads/'+asset);if(!uploaded)fail('Upload the file with this account first.');const expected=kind==='photo'?'image/':kind==='audio'?'audio/':'video/';if(!uploaded.httpMetadata?.contentType?.startsWith(expected))fail('Choose the format that matches your file.');if(!['photo','video','audio'].includes(kind))fail('Choose Photo, Video or Audio for this file.')}if(['photo','video','audio','live'].includes(kind)&&!media&&!asset)fail('Add a media link.');
  const profile=await meProfile(request,uid,env,b),id='sz_'+reverse();
  if(asset)media=new URL('/social/post/'+id+'/media',request.url).href;
  const post={id,uid,asset,username:profile.username?.stringValue||'',name:profile.name?.stringValue||'',text,kind,media,portrait:input.portrait!==false,allowResqwib:input.allowResqwib===true,veve:input.veve===true,createdAt:Date.now(),visibility:'public'};
  if(!post.username)fail('Set your username before publishing.');await put(b,'posts/'+id+'.json',post);return reply({post});
 }
 if(path==='reshares')return reply(await list(b,'reshares/',100));
 if(path==='fish'){const saved=await list(b,own+'fish/',100);const items=(await Promise.all(saved.items.map(x=>sourcePost(b,x.id,request)))).filter(p=>p?.visibility==='public');return reply({items})}
 const match=/^post\/([A-Za-z0-9_-]{2,120})(?:\/(reply|float|ink|fish|resqwib|remove))?$/.exec(path);
 if(match){
  const id=match[1],action=match[2],p=await sourcePost(b,id,request);
  if(!p||p.visibility!=='public')fail('This Sqwib is unavailable.',404);
  if(!action){const [replies,reactions,mine,fish]=await Promise.all([list(b,'replies/'+id+'/',60),list(b,'reactions/'+id+'/',1000),get(b,'reactions/'+id+'/'+segment(uid)+'.json'),get(b,own+'fish/'+id+'.json')]);return reply({post:p,replies:replies.items,counts:{float:reactions.items.filter(x=>x.vote==='float').length,ink:reactions.items.filter(x=>x.vote==='ink').length,resqwib:reactions.items.filter(x=>x.resqwib).length},mine:{...mine,fish:!!fish}})}
  requirePost();
  if(action==='remove'){if(p.uid!==uid||!id.startsWith('sz_'))fail('Use the original author controls to withdraw this Sqwib.',403);await put(b,'posts/'+id+'.json',{...p,visibility:'private'});return reply({})}
  if(action==='reply'){const text=clean(input.text);if(!text)fail('Write your reply first.');const profile=await meProfile(request,uid,env,b),replyId=reverse();await put(b,'replies/'+id+'/'+replyId+'.json',{id:replyId,uid,username:profile.username?.stringValue||'',text,createdAt:Date.now()});return reply({})}
  if(action==='fish'){if(input.enabled===false)await b.delete(ROOT+own+'fish/'+id+'.json');else await put(b,own+'fish/'+id+'.json',{id,at:Date.now()});return reply({})}
  const key='reactions/'+id+'/'+segment(uid)+'.json',before=await b.get(ROOT+key),previous=before?await before.json():{};
  if(action==='resqwib'&&input.enabled!==false&&!p.allowResqwib)fail('The author disabled resqwibs.',403);
  const next={uid,vote:previous.vote||'',resqwib:previous.resqwib===true,at:Date.now()};if(action==='resqwib')next.resqwib=input.enabled!==false;else next.vote=input.enabled===false?'':action;
  const saved=await b.put(ROOT+key,JSON.stringify(next),{onlyIf:before?{etagMatches:before.etag}:{etagDoesNotMatch:'*'}});if(!saved)fail('Your reaction changed on another device. Try again.',409);
  if(action==='resqwib'){const index='reshares/'+segment(uid)+'_'+id+'.json';if(next.resqwib)await put(b,index,{uid,sourceId:id,createdAt:Date.now()});else await b.delete(ROOT+index)}
  return reply({mine:next});
 }
 fail('Not found.',404);
}
