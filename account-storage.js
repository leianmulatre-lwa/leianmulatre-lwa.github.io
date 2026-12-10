/* Account-owned backups for formerly browser-only modules. Runs before Studio bootstrap. */
(()=>{'use strict';if(window.BigLWAAccountStorage)return;
const route=(new URLSearchParams(location.search).get('route')||location.pathname).replace(/^\/+|\/+$/g,'');
if(/^[a-z0-9._-]{5,24}$/i.test(route)&&!['studio','login','settings','privacy','terms','rights','about','data-deletion','map-app.html','index.html'].includes(route))window.__biglwaPublicStorageView=true;
const policy=window.BigLWAStoragePolicy,raw={get:Storage.prototype.getItem,set:Storage.prototype.setItem,remove:Storage.prototype.removeItem};
const disk=(key)=>raw.get.call(localStorage,key),put=(key,val)=>raw.set.call(localStorage,key,val),drop=key=>raw.remove.call(localStorage,key);
let uid='',fs,db,auth,ready=false,authConfirmed=false,remoteReady=false,epoch=0,timer=0,busy=false,unsubscribe=null,notice='',changed=false;
let pending={},versions={},nextAttempt=0,retryDelay=0;
const preview=()=>Boolean(window.parent!==window&&window.parent.__biglwaPublicStorageView)||document.documentElement.classList.contains('biglwa-preview-mode')||Boolean(window.__biglwaPublicStorageView);
const slot=(key)=>'biglwaAccountDataV1:'+uid+':'+key;
const pendingKey=()=> 'biglwaAccountPendingV1:'+uid;
const json=(s,fallback)=>{try{return JSON.parse(s)||fallback}catch{return fallback}};
function status(message){notice=message;window.dispatchEvent(new CustomEvent('biglwa:account-storage-status'));paint()}
function saveQueue(){put(pendingKey(),JSON.stringify(pending))}
function notifyChange(){changed=true;status('Account updates are available. Reload to show them.');}
Storage.prototype.getItem=function(key){
 if(this===localStorage&&preview()&&/^(biglwaDraft_|biglwaWritingCollection|biglwaSqwip|biglwaGuestChecks|biglwaVisitorNotes|biglwaRoomMessages)/.test(String(key)))return null;
 const name=this===localStorage?policy.canonical(key,uid):null;
 if(!name)return raw.get.call(this,key);
 if(preview())return null;
 return uid&&auth?.currentUser?.uid===uid?disk(slot(name)):null;
};
function write(key,value){
 const name=policy.canonical(key,uid);if(!name)return false;
 if(preview())throw Error('This profile is read-only. Open your own Studio to edit.');
 if(!uid||auth?.currentUser?.uid!==uid){throw Error('Sign in before saving this content to your account.');}
 if(!policy.validValue(value))throw Error('This collection is too large to sync or contains browser-only media. Export it before changing devices.');
 if(disk(slot(name))===value)return true;
 value===null?drop(slot(name)):put(slot(name),value);
 const previous=pending[name];
 pending[name]={value,base:previous?.base??versions[name]??0,editId:crypto.randomUUID()};
 saveQueue();status('Saving to your account…');clearTimeout(timer);timer=setTimeout(flush,600);return true;
}
Storage.prototype.setItem=function(key,value){if(this===localStorage&&write(key,String(value)))return;return raw.set.call(this,key,value)};
Storage.prototype.removeItem=function(key){if(this===localStorage&&write(key,null))return;return raw.remove.call(this,key)};
async function flush(){
 if(busy||!uid||!remoteReady||preview()||Date.now()<nextAttempt)return;
 busy=true;let retryNewer=false;const owner=uid,turn=epoch;
 try{
  for(const [key,edit] of Object.entries({...pending})){
   if(turn!==epoch||auth.currentUser?.uid!==owner)break;
   if(edit.conflict)continue;
   try{
    const revision=await fs.runTransaction(db,async tx=>{
     const ref=fs.doc(db,'users',owner,'studioState',key),snap=await tx.get(ref),prior=snap.data();
     const current=Number(prior?.revision)||0;
     if(prior?.editId===edit.editId)return current;
     if(current!==edit.base)throw Error('conflict');
     tx.set(ref,{value:edit.value,revision:current+1,editId:edit.editId,updatedAt:fs.serverTimestamp()});return current+1;
    });
    if(turn!==epoch)break;
    retryDelay=0;nextAttempt=0;versions[key]=revision;
    if(pending[key]?.editId===edit.editId)delete pending[key];
    else if(pending[key]){pending[key].base=revision;retryNewer=true;}
    saveQueue();
   }catch(error){
    if(turn!==epoch)break;
    if(error.message==='conflict'){if(pending[key])pending[key].conflict=true;saveQueue();status('Another device changed the same collection. Your local edits are preserved; resolve this in Settings.');}
    else{
     // Firestore quota failures must not become lost edits. The Worker-backed
     // outbox keeps the same revisioned write until the mirror catches up.
     const fallback=window.BigLWAAccountSync;
     if(fallback?.save){
      const result=await fallback.save({uid:owner,scope:'studioState',
        path:'studioState/'+key,value:edit.value,baseRevision:edit.base,editId:edit.editId});
      if(result.ok){
       versions[key]=Number(result.revision)||edit.base||0;
       if(!result.mirrored)status('Saved to your account backup. Firestore mirror is pending.');
       if(pending[key]?.editId===edit.editId)delete pending[key];
       else if(pending[key]){pending[key].base=versions[key];retryNewer=true;}
       saveQueue();continue;
      }
      if(result.queued){status('Saved on this device; cloud backup is not confirmed.');}
      if(result.code==='conflict'){
       if(pending[key])pending[key].conflict=true;saveQueue();
       status('A newer cloud revision exists. Your local edit is preserved; resolve this in Settings.');break;
      }
     }
     const quota=String(error.code||error.message).includes('resource-exhausted')||/quota exceeded/i.test(error.message);
     retryDelay=Math.min(1800000,Math.max(quota?60000:15000,retryDelay*2));
     nextAttempt=Date.now()+retryDelay+Math.random()*retryDelay*.15;
     status('Saved on this device; cloud sync needs retry. '+error.message);break;
    }
   }
  }
  if(!Object.keys(pending).length)status(changed?'Account updates are available. Reload to show them.':'Saved to your account');
 }finally{busy=false;if(retryNewer)setTimeout(flush,600)}
}
async function initialize(){
 try{
 const [app,a]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
 const instance=app.getApps()[0]||app.initializeApp({apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',appId:'1:83232670555:web:e04927b20458390b3b507e'});auth=a.getAuth(instance);await auth.authStateReady();uid=auth.currentUser?.uid||'';authConfirmed=true;
 a.onAuthStateChanged(auth,user=>{if((user?.uid||'')!==uid){epoch++;uid='';authConfirmed=false;remoteReady=false;unsubscribe?.();location.reload();}});
 if(preview()){ready=true;return true;}
 if(uid){
  pending=json(disk(pendingKey()),{});
  // Firestore is optional for first paint, but verified Firebase Auth is not.
  // Race only the cloud module, never authentication, and keep the UID cache private.
  const firestore=import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js').then(s=>({s}),error=>({error}));
  let cloudTimer;
  const cloud=await Promise.race([firestore,new Promise(resolve=>{cloudTimer=setTimeout(()=>resolve({error:Error('Cloud module timeout')}),2500)})]);
  clearTimeout(cloudTimer);
  if(!cloud.s){status('Cloud sync is unavailable; verified account data remains on this device. Reload to retry sync.');ready=true;return true;}
  const s=cloud.s;fs=s;db=s.getFirestore(instance);
  const ref=s.collection(db,'users',uid,'studioState');
  // Authentication is verified above. Cloud data may be slow or offline;
  // release the first paint using only this UID's cached data after 3 seconds.
  const owner=uid,turn=epoch;
  const cachePrefix='biglwaAccountDataV1:'+owner+':';
  let hasOwnerCache=false;
  for(let i=0;i<localStorage.length;i++){if(localStorage.key(i)?.startsWith(cachePrefix)){hasOwnerCache=true;break}}
  try{
   await new Promise((resolve,reject)=>{
    let first=true,late=false,settled=false;
    const finish=(error)=>{if(settled)return;settled=true;clearTimeout(deadline);error?reject(error):resolve()};
    const deadline=setTimeout(()=>{late=true;status(hasOwnerCache?'Cloud restore is taking longer. Using saved data on this device.':'Cloud restore is taking longer. Your account data is still syncing; new edits stay local until cloud revisions can be checked.');finish()},3000);
    unsubscribe=s.onSnapshot(ref,snap=>{
     if(turn!==epoch||uid!==owner||auth.currentUser?.uid!==owner){finish(Error('Account changed during restore'));return}
     try{
      let updated=false;
      for(const d of snap.docs){
       if(!policy.accepted(d.id))continue;
       const data=d.data();versions[d.id]=Number(data.revision)||0;
       if(pending[d.id]||!policy.validValue(data.value)||disk(slot(d.id))===data.value)continue;
       data.value===null?drop(slot(d.id)):put(slot(d.id),data.value);updated=true;
      }
      remoteReady=true;
      if(updated&&(!first||late))notifyChange();
      else if(first&&late)status('Account data restored');
      first=false;finish();
      if(ready&&Object.keys(pending).length)setTimeout(flush,0);
     }catch(error){finish(error);status('Cloud restore unavailable. Cached account data remains on this device. '+error.message)}
    },error=>{if(first&&!settled)finish(error);else status('Cloud updates unavailable: '+error.message)});
   });
  }catch(error){status('Cloud restore unavailable. Cached account data remains on this device. '+error.message);if(turn!==epoch||uid!==owner||auth.currentUser?.uid!==owner)throw error;}
  if(turn!==epoch||uid!==owner||auth.currentUser?.uid!==owner)throw Error('Account changed during restore');
 }
 // Import old Calendar entries only when the recorded device owner is verified.
 if(uid&&remoteReady&&!preview()&&disk('biglwaLegacyDataOwnerUid')===uid){const key='biglwaModule_calendar',rawLegacy=json(disk('biglwaCalendarEvents'),[]),current=json(disk(slot(key)),[]);if(Array.isArray(rawLegacy)&&rawLegacy.length&&Array.isArray(current)&&!current.some(r=>r?.recordType==='calendar-legacy-import')){const imported=rawLegacy.filter(r=>r&&typeof r.title==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')).map(r=>({...r,recordType:!r.url&&!r.source&&String(r.meta||'').startsWith(r.date)?'personal-calendar-event':'saved-calendar-link',source:!r.url&&!r.source&&String(r.meta||'').startsWith(r.date)?'member':r.source||'external'}));const next=JSON.stringify([...current,...imported,{recordType:'calendar-legacy-import'}]);if(policy.validValue(next))write(key,next);}}
 ready=true;

 if(uid&&Object.keys(pending).length)setTimeout(flush,0);
 else if(!notice)status(uid?(remoteReady?'Account data restored':'Cloud data is still syncing.'):'Sign in to sync your saved content.');
 return true;
 }catch(error){ready=true;status('Account sync could not start: '+error.message);return false;}
}
async function importLegacy(){
 if(!uid||preview()||!remoteReady)throw Error('Sign in and wait for account restore first.');
 // Device-wide legacy keys have no owner identity. Only import them if an older build
 // explicitly recorded the SAME Firebase owner; otherwise preserve but refuse them.
 const legacyOwner=String(disk('biglwaLegacyDataOwnerUid')||'').trim();
 const candidates=[...policy.prefixes.map(p=>p+uid),...(legacyOwner===uid?policy.keys:[])];let count=0,skipped=0;
 for(const source of candidates){const key=policy.canonical(source,uid),value=disk(source);if(value===null||disk(slot(key))!==null||versions[key])continue;if(!policy.validValue(value)){skipped++;continue;}write(source,value);count++;}
 await flush();status(count+' owner-verified legacy collections queued. '+(legacyOwner!==uid?'Unscoped old device data was not imported because account ownership could not be verified. ':'')+(skipped?skipped+' oversized or embedded-media collections skipped. ':'')+'Reload Studio after sync to show them.');return count;
}
async function resolve(useLocal){
 for(const [key,edit] of Object.entries(pending))if(edit.conflict){
  const snap=await fs.getDoc(fs.doc(db,'users',uid,'studioState',key));const data=snap.data();
  if(useLocal){pending[key]={...edit,base:Number(data?.revision)||0,editId:crypto.randomUUID(),conflict:false};}
  else{delete pending[key];const value=data?.value??null;value===null?drop(slot(key)):put(slot(key),value);}
 }
 saveQueue();await flush();status('Conflict choice saved. Reload to show the selected version.');
}
function exportLocal(){if(!uid||auth?.currentUser?.uid!==uid||preview())throw Error('Open your verified account before exporting private data.');const values={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key.startsWith('biglwaAccountDataV1:'+uid+':')||key===pendingKey()||(disk('biglwaLegacyDataOwnerUid')===uid&&policy.canonical(key,uid)))values[key]=disk(key);}const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(values,null,2)],{type:'application/json'}));a.href=url;a.download='biglwa-private-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function paint(){
 const el=document.getElementById('accountCloudStatus');if(el)el.textContent=notice;
}
function mount(){
 const host=document.getElementById('cache');if(!host||document.getElementById('accountCloudStatus'))return;
 const panel=document.createElement('div');panel.className='card';const title=document.createElement('h3');title.textContent='Account sync & browser migration';
 const info=document.createElement('p');info.textContent='Projects, library, map pins, saved collections and supported preferences are private account backups. Legacy data is imported only when its recorded owner matches your signed-in Firebase account; unowned browser collections remain untouched and cannot be claimed by another member. Existing cloud collections are preserved.';
 const label=document.createElement('p');label.id='accountCloudStatus';label.setAttribute('role','status');panel.append(title,info,label);
 const actions=document.createElement('div');
 actions.style.cssText='display:flex;flex-wrap:wrap;gap:10px 12px;margin-top:10px';
 panel.append(actions);
 for(const [text,fn] of [['Import my existing browser data',importLegacy],['Retry sync',()=>remoteReady?flush():location.reload()],['Download private backup',exportLocal],['Keep my local conflicting edits',()=>resolve(true)],['Use cloud conflicting edits',()=>resolve(false)],['Reload saved data',()=>location.reload()]]){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>Promise.resolve().then(fn).catch(e=>status(e.message));actions.append(b);}
 host.prepend(panel);paint();
}
const api={ready:initialize(),flush,importLegacy,exportLocal,get uid(){return uid},get status(){return notice},get isReady(){return ready},get verifiedUid(){return ready&&authConfirmed&&uid&&auth?.currentUser?.uid===uid?uid:''}};window.BigLWAAccountStorage=api;
setInterval(()=>{if(Object.keys(pending).length)flush()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
window.addEventListener('online',flush);window.addEventListener('pagehide',()=>{if(uid&&!preview())saveQueue()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
