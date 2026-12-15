/* Account-scoped Orbit profile URLs; credentials never enter Firestore. */
import { identity, onIdentityChange, startIdentity } from './account-identity.js';

const OPTIONS=new Set(['spotify','soundcloud','youtube','drive','calendar','google','goodreads','letterboxd','twitch','depop','facebook','instagram','threads','tiktok','tiktok2','pinterest','x','snapchat','tumblr','imdb','vsco','bereal','substack','xbox','website']);
const clean=(links)=>{
  const output={};
  for(const [k,v] of Object.entries(links&&typeof links==='object'?links:{})){
    if(!OPTIONS.has(k))continue;
    try{
      const url=new URL(String(v||'').trim());
      const domain=url.hostname.toLowerCase();
      const providers={twitch:['twitch.tv','www.twitch.tv'],vsco:['vsco.co','vsco.com'],bereal:['bere.al','bereal.com'],substack:['substack.com'],xbox:['xbox.com','xboxlive.com']};
      if(['tiktok','tiktok2'].includes(k)&&(!['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(domain)||!/^\/@[a-z0-9._]{2,40}\/?$/i.test(url.pathname)))continue;
      if(k==='threads'&&(!['threads.com','www.threads.com','threads.net','www.threads.net'].includes(domain)||
          !/^\/@[a-z0-9._]{1,30}\/?$/i.test(url.pathname)))continue;
      const allowed=providers[k];
      if(allowed&&!allowed.some(host=>domain===host||domain.endsWith('.'+host)))continue;
      // Twitch is a manual public-channel link only. No OAuth, live status, or
      // third-party host is accepted here.
      if(k==='twitch'&&(!['twitch.tv','www.twitch.tv'].includes(domain)||url.pathname.length<=1))continue;
      // Own websites may use any public HTTPS host; Orbit links are never credentials.
      if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&url.href.length<=1500&&
         !/^(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])$/i.test(domain))output[k]=url.href;
    }catch{}
  }
  return output;
};
// Device-wide quick links may belong to a different member. Never import or show them.
let localLegacy={};
let refs,uid='',links={},extraLinks=[],ready=false,generation=0;
const broadcast=()=>{
  // Account links are held in owner-only Firestore; do not write a shared browser slot.
  window.dispatchEvent(new CustomEvent('biglwa:orbit-links-synced',{detail:{uid,links:{...links}}}));
  const note=document.querySelector('#studioApp #orbit .orbit-note');
  if(note)note.textContent='Profile links are saved to your BIGLWA account. Imported media is stored separately in your archive.';
  document.querySelectorAll('#studioApp [data-orbit-app]').forEach(el=>{
    const id=el.dataset.orbitApp;
    if(id==='instagram'){const state=window.__biglwaInstagramOrbit?.state,badge=el.querySelector('small');const verified=!!state?.connected&&state.uid===uid;if(badge)badge.textContent=verified?'Connected':links[id]?'Linked':'Link';el.classList.toggle('orbit-connected',verified);el.classList.toggle('is-linked',!!links[id]||verified);return;}
    const live=window.BigLWAOrbitOAuth?.get?.(id)||window.__biglwaConnections?.connections?.()?.[id];
    if(live){const badge=el.querySelector('small');if(badge)badge.textContent=live.needsReauth?'Reconnect':'Connected';el.classList.add('is-linked');return}
    if(['instagram','pinterest','tiktok','facebook'].includes(id))return;
    const text=el.querySelector('small');
    if(text)text.textContent=links[id]?'Linked':'Link';
    el.classList.toggle('is-linked',!!links[id]);
  });
};
async function firebase(){
  if(!refs){
    const [appMod,authMod,store]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')
    ]);
    const app=appMod.getApps()[0]||appMod.initializeApp({
      apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
      authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',
      appId:'1:83232670555:web:e04927b20458390b3b507e'
    });
    refs={auth:authMod.getAuth(app),db:store.getFirestore(app),...store};
  }
  return refs;
}
async function load(nextUid){
  const g=++generation;
  const member=nextUid||'';if(member!==uid){links={};extraLinks=[];ready=false}uid=member;
  if(!uid){broadcast();return;}
  try{
    const f=await firebase();await f.auth.authStateReady();
    if(f.auth.currentUser?.uid!==uid||g!==generation)return;
    const snapshot=await f.getDoc(f.doc(f.db,'users',uid));
    if(g!==generation)return;
    links=clean(snapshot.exists()?snapshot.data()?.orbitLinks:{});
    extraLinks=(Array.isArray(snapshot.data()?.orbitExtraLinks)?snapshot.data().orbitExtraLinks:[])
      .filter(x=>OPTIONS.has(x.provider)&&typeof x.url==='string'&&typeof x.id==='string')
      .slice(0,25);
    ready=true;broadcast();
  }catch(err){
    if(g===generation){console.warn('Orbit account links:',err)}
  }
}
const normalizedDestination=(value)=>{
  try{
    const u=new URL(String(value||'').trim());
    const host=u.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./,'').replace(/^twitter\.com$/,'x.com');
    const path=decodeURIComponent(u.pathname).replace(/\/+$/,'').toLowerCase();
    const identity=new URLSearchParams();
    for(const key of ['id','v','user','username','page_id','channel']){
      if(u.searchParams.has(key))identity.set(key,u.searchParams.get(key)||'');
    }
    return host+path+(identity.size?'?'+identity.toString():'');
  }catch{return ''}
};
async function save(id,value){
  if(!OPTIONS.has(id))throw Error('Unknown Orbit link destination.');
  if(!uid||!ready)throw Error('Your account links are loading. Sign in and retry.');
  const next={...links};if(String(value||'').trim()){
    const parsed=clean({[id]:value});
    if(!parsed[id])throw Error(id==='threads'?'Enter a Threads profile URL, such as https://www.threads.com/@yourname.':'Use a complete https:// profile URL.');
    const destination=normalizedDestination(parsed[id]);
    if(Object.entries(links).some(([other,existing])=>other!==id&&normalizedDestination(existing)===destination))
      throw Error('You already saved that destination under another Orbit planet.');
    // Do not create a manually saved duplicate of a live provider's URL.
    // Existing Firestore links stay untouched, even when their display is hidden.
    const connected=Object.entries(window.__biglwaConnections?.connections?.()||{});
    // A provider may mirror its own verified canonical URL, but cannot duplicate another provider.
    if(connected.some(([provider,row])=>provider!==id&&row?.link&&normalizedDestination(row.link)===destination))
      throw Error('This destination is already connected in Orbit.');
    next[id]=parsed[id];
  }else delete next[id];
  const f=await firebase();await f.auth.authStateReady();
  if(f.auth.currentUser?.uid!==uid)throw Error('Account changed; link not saved.');
  const checkUid=uid;
  await f.setDoc(f.doc(f.db,'users',uid),{
    orbitLinks:next,orbitLinksUpdatedAt:f.serverTimestamp()
  },{mergeFields:['orbitLinks','orbitLinksUpdatedAt']});
  if(uid!==checkUid)return;
  links=next;broadcast();
  return true;
}
// Additional public profile shortcuts are NOT OAuth sessions or proof of ownership.
async function addExtra(provider,value){
  if(!OPTIONS.has(provider))throw Error('Choose an available Orbit platform.');
  if(!uid||!ready)throw Error('Sign in before adding another profile.');
  const url=clean({[provider]:value})[provider];
  if(!url)throw Error('Use a complete https:// public profile URL.');
  const normalized=normalizedDestination(url);
  if(!normalized||normalized===normalizedDestination(links[provider])||
     extraLinks.some(x=>normalizedDestination(x.url)===normalized))
    throw Error('This profile has already been added.');
  if(extraLinks.length>=25)throw Error('Maximum 25 additional profile links.');
  const member=uid,f=await firebase();await f.auth.authStateReady();
  if(f.auth.currentUser?.uid!==member)throw Error('Account changed; try again.');
  const next=[...extraLinks,{id:crypto.randomUUID(),provider,url,addedAt:Date.now()}];
  await f.setDoc(f.doc(f.db,'users',member),{orbitExtraLinks:next,orbitExtraLinksUpdatedAt:f.serverTimestamp()},
     {mergeFields:['orbitExtraLinks','orbitExtraLinksUpdatedAt']});
  if(uid!==member)return;
  extraLinks=next;broadcast();return next[next.length-1];
}
async function removeExtra(id){
  if(!uid||!ready)throw Error('Sign in before editing profiles.');
  const member=uid,f=await firebase();await f.auth.authStateReady();
  if(f.auth.currentUser?.uid!==member)throw Error('Account changed; retry.');
  const next=extraLinks.filter(x=>x.id!==id);
  await f.setDoc(f.doc(f.db,'users',member),{orbitExtraLinks:next,orbitExtraLinksUpdatedAt:f.serverTimestamp()},
     {mergeFields:['orbitExtraLinks','orbitExtraLinksUpdatedAt']});
  if(uid!==member)return;
  extraLinks=next;broadcast();
}
async function importLocalLinks(){
  if(!ready||!uid)throw Error('Sign in before importing local profile links.');
  if(!Object.keys(localLegacy).length)throw Error('Unscoped legacy links cannot be attributed to a verified account. Re-add your own links individually.');
  const candidate={...localLegacy};
  let imported=0;
  for(const [id,url] of Object.entries(candidate)){
    if(!links[id]){await save(id,url);imported++}
  }
  localLegacy={};
  try{localStorage.removeItem('biglwaOrbitLinksLegacyBackupV1')}catch{}
  return imported;
}
export function startOrbitAccountLinks(){
  if(window.BigLWAOrbitAccountLinks)return;
  const api={get:()=>({...links}),getExtra:()=>extraLinks.map(x=>({...x})),addExtra,removeExtra,save,ready:()=>ready,owner:()=>uid,refresh:()=>load(identity()?.uid||''),localPending:()=>Object.keys(localLegacy).filter(k=>!links[k]),importLocalLinks};
  window.BigLWAOrbitAccountLinks=api;
  startIdentity();onIdentityChange(who=>load(who?.uid||''));
  load(identity()?.uid||'');
  window.addEventListener('biglwa:session-verified',()=>api.refresh());
  window.addEventListener('pageshow',event=>{if(event.persisted)api.refresh()});
  return api;
}
startOrbitAccountLinks();
