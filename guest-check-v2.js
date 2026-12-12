/* BIG LWA Guest Check: signed-in guestbook with enforced member access.
   Previous local-only visitor logs are NEVER silently made public. */
(()=>{
 'use strict';
 if(window.BigLWAGuestCheck)return;
 const $=(s,r=document)=>r?.querySelector(s);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const verified=v=>String(v||'').trim().replace(/^@/,'').toLowerCase();
 const dateOf=t=>{try{const d=t?.toDate?.()||new Date(t||0);return isNaN(+d)?'—':new Intl.DateTimeFormat('en-US',{month:'2-digit',day:'2-digit',year:'2-digit'}).format(d)}catch{return '—'}};
 const config={apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',appId:'1:83232670555:web:e04927b20458390b3b507e'};
 let sdkPromise=null,opening=false;
 async function sdk(){
  if(!sdkPromise)sdkPromise=Promise.all([
   import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),
   import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')
  ]).then(([appMod,authMod,fire])=>{
   const app=appMod.getApps()[0]||appMod.initializeApp(config);
   return {auth:authMod.getAuth(app),db:fire.getFirestore(app),...fire};
  }).catch(err=>{sdkPromise=null;throw err});
  const f=await sdkPromise;await f.auth.authStateReady();return f;
 }
 const viewed=()=>window.__biglwaViewedProfile||window.BigLWAStudioPreview?.state?.()?.profile||null;
 async function target(f){
  const shared=viewed(),isPreview=document.documentElement.classList.contains('biglwa-preview-mode');
  if(isPreview&&shared?.uid&&shared?.username){
   return {uid:String(shared.uid),username:verified(shared.username),display:String(shared.name||shared.username),isPreview:true};
  }
  const me=f.auth.currentUser;
  if(!me)return null;
  let account={};try{const doc=await f.getDoc(f.doc(f.db,'users',me.uid));account=doc.data()||{}}catch{if(window.BigLWAAccountStorage?.verifiedUid!==me.uid&&window.__biglwaIdentity?.uid!==me.uid)throw Error('Your account is not verified yet.');}
  const username=verified(account.usernameLower||account.username||window.__biglwaIdentity?.username);
  return {uid:me.uid,username,display:String(account.name||username||'Your Studio'),isPreview:false};
 }
 function permission(v){return v==='connects'?'connects':'anyone'}
 async function profileDoc(f,t){if(!t?.username)return null;const doc=await f.getDoc(f.doc(f.db,'usernames',t.username));if(!doc.exists()||doc.data()?.uid!==t.uid)return null;return doc}
 const timeOf=value=>value?.toMillis?.()||Number(value)||Date.parse(value)||0;
 async function entries(f,t){
  const cloud=fetch('https://api.biglwa.com/social/guest-check-public?owner='+encodeURIComponent(t.uid),{cache:'no-store',signal:AbortSignal.timeout(7000)}).then(async response=>{if(!response.ok)throw Error('Cloud Guest Check unavailable');const data=await response.json();if(!Array.isArray(data.items))throw Error('Invalid ledger');return data.items.filter(x=>x.visibility==='public')});
  const legacy=(async()=>{const ref=f.collection(f.db,'guestCheckEntries',t.uid,'entries');const snapshot=await f.getDocs(f.query(ref,f.where('visibility','==','public'),f.limit(80)));return snapshot.docs.map(x=>({id:x.id,...x.data()})).filter(x=>x.ownerUid===t.uid&&x.visibility==='public')})();
  let timer;const bounded=Promise.race([legacy,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Older entries unavailable')),3500)})]).finally(()=>clearTimeout(timer));
  const [a,b]=await Promise.allSettled([cloud,bounded]);
  if(a.status!=='fulfilled'&&b.status!=='fulfilled')throw Error('Guest Check is temporarily unavailable. Your note stays here.');
  const items=[...new Map([...(a.value||[]),...(b.value||[])].map(x=>[x.id,x])).values()].sort((a,b)=>timeOf(b.createdAt)-timeOf(a.createdAt)).slice(0,40);
  return {items,partial:a.status!=='fulfilled'||b.status!=='fulfilled'};
 }
 function rows(parent,items){
  parent.replaceChildren();
  const ticket=parent.classList.contains('biglwa-guest-v2-preview')||parent.classList.contains('biglwa-owner-guest-receipt');
  if(ticket){parent.append(el('div','guest-check-receipt-title','Guest Check'),el('div','guest-check-receipt-meta','BIG LWA · VISITOR COPY'));}
  const headings=el('div','biglwa-guest-v2-head');
  ['WHO WUZ HERE?','NOTE','DATE','EMOJI'].forEach(h=>headings.append(el('b','',h)));parent.append(headings);
  const ledger=ticket?el('div','biglwa-guest-v2-ledger'):parent;
  if(ticket)parent.append(ledger);
  if(!items.length){ledger.append(el('p','biglwa-guest-v2-empty','No check-ins yet.'));return}
  for(const item of items){
   const row=el('div','biglwa-guest-v2-row');
   row.append(el('strong','',String(item.name||'Member').slice(0,60)));
   row.append(el('span','',String(item.note||'').slice(0,450)));
   row.append(el('time','',dateOf(item.createdAt)));
   row.append(el('span','biglwa-guest-v2-emoji',String(item.emoji||'✿').slice(0,5)));
   ledger.append(row);
  }
 }
 function own(t,f){return !!f.auth.currentUser?.uid&&f.auth.currentUser.uid===t.uid&&!t.isPreview}
 async function savePermission(f,t,val){
  if(!own(t,f))throw Error('Only the owner may change who can check in.');
  const publicRef=f.doc(f.db,'usernames',t.username),ownerRef=f.doc(f.db,'users',t.uid);
  const before=await f.getDoc(publicRef);
  if(!before.exists()||before.data()?.uid!==t.uid)throw Error('Verify your username in Settings first.');
  const batch=f.writeBatch(f.db);
  batch.set(ownerRef,{guestCheckPermission:permission(val),updatedAt:f.serverTimestamp()},{merge:true});
  batch.update(publicRef,{guestCheckPermission:permission(val),updatedAt:f.serverTimestamp()});
  await batch.commit();
 }
 async function add(f,t,name,note,emoji,requestId){
  const user=f.auth.currentUser;
  if(!user?.uid)throw Error('Sign in to leave a Guest Check. Signed-out visitors can only read.');
  if(!t?.uid||!t?.username)throw Error('This Studio has no verified public username.');
  const message=String(note||'').trim();
  if(!message||message.length>450)throw Error('Write a note of 1–450 characters.');
  await guestRequest(f,t,{note:message,emoji:String(emoji||'✿').slice(0,5),requestId});
 }
 async function guestRequest(f,t,body){
  const user=f.auth.currentUser;if(!user)throw Error('Sign in to check in.');
  const response=await fetch('https://api.biglwa.com/social/guest-check'+(body?'':'?owner='+encodeURIComponent(t.uid)+'&username='+encodeURIComponent(t.username)),{method:body?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+await user.getIdToken(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({owner:t.uid,username:t.username,...body})}:{})});
  const result=await response.json();if(f.auth.currentUser?.uid!==user.uid)throw Error('Account changed. Reopen Guest Check.');
  if(!response.ok)throw Error(result.error||'Guest Check is temporarily unavailable.');
  return result;
 }
 function makeDialog(){
  let dialog=$('#biglwaGuestCheckV2');if(dialog)return dialog;
  dialog=el('dialog','biglwa-guest-v2');dialog.id='biglwaGuestCheckV2';
  dialog.innerHTML='<header class="biglwa-guest-v2-title"><h2>Guest Check</h2><button type="button" class="biglwa-guest-v2-close" aria-label="Close Guest Check">×</button></header><section class="biglwa-guest-v2-content"><div class="biglwa-guest-v2-permissions" hidden><label for="biglwaGuestPermission">Who can check in?</label><select id="biglwaGuestPermission"><option value="anyone">Any signed-in member</option><option value="connects">Boos &amp; Bookiniz only</option></select><small>Only accepted Boos and Bookiniz can check in when restricted. Everyone can read published entries.</small></div><p class="biglwa-guest-v2-status" role="status" aria-live="polite"></p><div class="biglwa-guest-v2-entries" aria-label="Published guest check-ins"></div><form class="biglwa-guest-v2-form" hidden><label>Note<textarea name="note" maxlength="450" rows="3" placeholder="Leave a note…" required></textarea></label><label>Emoji<select name="emoji"><option value="💐">💐</option><option value="❤️">❤️</option><option value="✨">✨</option><option value="🖤">🖤</option><option value="✿">✿</option></select></label><button type="submit">Add check-in</button></form></section>';
  dialog.querySelector('.biglwa-guest-v2-close').addEventListener('click',()=>dialog.close());
  document.body.append(dialog);return dialog;
 }
 async function open(explicit){
  if(opening)return;opening=true;
  const dialog=makeDialog(),status=$('.biglwa-guest-v2-status',dialog),controls=$('.biglwa-guest-v2-permissions',dialog),list=$('.biglwa-guest-v2-entries',dialog),form=$('.biglwa-guest-v2-form',dialog);
  status.textContent='Loading published check-ins…';form.hidden=true;form.onsubmit=null;controls.hidden=true;
  if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','')}
  try{
   const f=await sdk(),t=explicit||await target(f);if(!t?.uid)throw Error('This profile is not available.');
   const signedIn=!!f.auth.currentUser,visitor=f.auth.currentUser?.uid!==t.uid;
   let access=null,accessError='';
   if(signedIn){try{access=await guestRequest(f,t)}catch(error){accessError=error.message}}
   const role=permission(access?.mode);
   const owner=own(t,f);controls.hidden=!owner||!access?.modeVerified;
   const dropdown=$('#biglwaGuestPermission',dialog);dropdown.value=role;
   dropdown.onchange=async()=>{
    dropdown.disabled=true;status.textContent='Saving who can check in…';
    try{await savePermission(f,t,dropdown.value);status.textContent='Check-in access saved across your account.'}
    catch(error){dropdown.value=role;status.textContent=error.message||'Could not save access'}
    finally{dropdown.disabled=false}
   };
   const refresh=async()=>{const result=await entries(f,t);rows(list,result.items);return result};
   // Permission checks and ledger reads are separate: a legacy storage outage
   // must not block a verified member from writing to the new ledger.
   form.hidden=!signedIn||!access?.canWrite||(!visitor&&t.isPreview);
   let ledgerWarning='';try{const result=await refresh();if(result.partial)ledgerWarning=' Some older check-ins may be temporarily unavailable.'}catch(error){ledgerWarning=' '+error.message;rows(list,[]);list.querySelector('.biglwa-guest-v2-empty').textContent='Check-ins could not load.'}
   status.textContent=(accessError||(!signedIn?'Viewing only · sign in to check in.':
    !access?.canWrite?'Only accepted Boos and Bookiniz can check in here.':
    role==='connects'&&visitor?'You’re a Boo! Leave your mark.':
    owner?'These entries are visible on your public preview.':'Only published check-ins are shown.'))+ledgerWarning;
   let draft=null;
   form.onsubmit=async event=>{
    event.preventDefault();
    if(!f.auth.currentUser){status.textContent='Sign in to check in.';return}
    const submit=form.querySelector('button[type="submit"]');
    submit.disabled=true;status.textContent='Adding your check-in…';
    try{
     const note=form.elements.note.value,emoji=form.elements.emoji.value;
     if(!draft||draft.note!==note||draft.emoji!==emoji||draft.uid!==f.auth.currentUser.uid)draft={note,emoji,uid:f.auth.currentUser.uid,id:String(9999999999999-Date.now()).padStart(13,'0')+'_'+crypto.randomUUID()};
     await add(f,t,'',note,emoji,draft.id);
     draft=null;form.reset();status.textContent='Check-in added.';
     try{const result=await refresh();if(result.partial)status.textContent='Check-in added. Some older entries may be unavailable.'}catch{status.textContent='Check-in saved. The ledger could not refresh yet.'}
     for(const node of document.querySelectorAll('.biglwa-guest-v2-preview,.biglwa-owner-guest-receipt')){delete node.dataset.guestOwner;void summary(node,{uid:t.uid,username:t.username})}
    }catch(error){status.textContent=error.message||'Check-in unavailable'}
    finally{submit.disabled=false}
   };
  }catch(error){status.textContent=error?.message||'Guest Check unavailable.';rows(list,[])}
  finally{opening=false}
 }
 async function summary(node,profile){
  if(!node||!profile?.uid||!profile?.username)return;
  const version=String(profile.uid);
  if(node.dataset.guestOwner===version)return;
  node.dataset.guestOwner=version;
  node.textContent='Loading Guest Check…';
  try{
   const f=await sdk(),t={uid:profile.uid,username:verified(profile.username)};
   const latest=await entries(f,t);
   if(node.dataset.guestOwner!==version)return;
   rows(node,latest.items.slice(0,3));if(latest.partial&&!latest.items.length){const empty=node.querySelector('.biglwa-guest-v2-empty');if(empty)empty.textContent='Some check-ins are temporarily unavailable.';}
  }catch(error){if(node.dataset.guestOwner===version){
   rows(node,[]);const status=node.querySelector('.biglwa-guest-v2-empty');
   if(status)status.textContent=error.code==='resource-exhausted'?'Check-ins temporarily unavailable. Please try again later.':'Could not load check-ins. Open Guest Check to retry.';
  }}
 }
 // A Guest Check is a single interactive surface. The paper/summary and empty card
 // open the same account-backed ledger; widget controls keep their own actions.
 document.addEventListener('click',event=>{
  const card=event.target.closest?.('#studioApp .guest-check-card,#studioApp #guestCheckWidget');
  if(!card)return;
  const control=event.target.closest?.('.widget-window-controls,.widget-drag-handle,[data-widget-settings],[data-expand-widget],[data-open-widget-settings],[data-minimize-widget],[data-dock-widget],[data-rearrange-widget],[data-restore-widget],[data-studio-drag-handle],button:not([data-open-guest]),a,input,textarea,select,[contenteditable="true"]');
  if(control)return;
  event.preventDefault();event.stopImmediatePropagation();open();
 },true);
 function decorateGuestCardMarks(){
  for(const card of document.querySelectorAll('#studioApp .guest-check-card,#studioApp #guestCheckWidget')){
   if(card.querySelector(':scope > .biglwa-guest-check-mark'))continue;
   const mark=el('span','biglwa-guest-check-mark','✓');
   mark.setAttribute('aria-hidden','true');
   card.prepend(mark);
  }
 }
 const guestMarkObserver=new MutationObserver(decorateGuestCardMarks);
 function mountGuestCardMarks(){
  decorateGuestCardMarks();
  if(document.body)guestMarkObserver.observe(document.body,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountGuestCardMarks,{once:true});
 else mountGuestCardMarks();

 function retireLegacy(){
  const old=$('#guestCheckDialog');
  if(!old||old.dataset.guestCheckRedirect==='1')return;
  old.dataset.guestCheckRedirect='1';
  const redirect=()=>{
   if(!old.open)return;
   if(typeof old.close==='function')old.close();else old.removeAttribute('open');
   if(!$('#biglwaGuestCheckV2')?.open)void open();
  };
  new MutationObserver(redirect).observe(old,{attributes:true,attributeFilter:['open']});
  redirect();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{
  retireLegacy();
  new MutationObserver(retireLegacy).observe(document.body,{childList:true,subtree:true});
 },{once:true});
 else{
  retireLegacy();
  new MutationObserver(retireLegacy).observe(document.body,{childList:true,subtree:true});
 }
 window.BigLWAGuestCheck=Object.freeze({open,summary,permission});
})();
