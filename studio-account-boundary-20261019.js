/* BIGLWA startup privacy gate: never expose embedded prototype/profile data while auth restores. */
(()=>{'use strict';
 const doc=document,html=doc.documentElement;
 if(window.__biglwaAccountBoundaryRoot===html)return;
 window.__biglwaAccountBoundaryRoot=html;
 window.__biglwaAccountBoundaryStarted=true;
 const owner=()=>String(window.BigLWAAccountStorage?.uid||'').trim();
 const verifiedOwner=()=>String(window.BigLWAAccountStorage?.verifiedUid||'').trim();
 const isPrivateEntry=()=>/^\/(?:studio\/?|index\.html)?$/.test(location.pathname)&&!new URLSearchParams(location.search).has('route')&&!new URLSearchParams(location.search).has('preview');
 const isPublicProfile=()=>Boolean(window.__biglwaPublicEntryHandle)||/^[a-z0-9._-]{5,24}$/i.test((new URLSearchParams(location.search).get('route')||location.pathname).replace(/^\/+|\/+$/g,''))&&!/^\/(?:studio|login|settings|privacy|about|terms|rights|archive)/i.test(location.pathname);
 let sanitized=false,revealed=false;
 const began=Date.now();
 let identityRequest=null,lastIdentityAttempt=0;
 // The account-boot module also imports photos, feeds and Orbit. A delayed
 // or failed optional dependency must not prevent the core identity gate.
 function ensureIdentity(uid){
   if(!uid||uid!==verifiedOwner()||identityRequest||Date.now()-lastIdentityAttempt<2500)return;
   lastIdentityAttempt=Date.now();
   identityRequest=import('/account-identity.js').then(mod=>mod.refreshIdentity()).catch(error=>console.warn('[BIGLWA] Core identity restore delayed:',error)).finally(()=>{identityRequest=null;check()});
 }
 function markRouteReady(){
   if(window.__biglwaInitialRouteReady)return;
   window.__biglwaInitialRouteReady=true;
   window.dispatchEvent(new Event('biglwa:initial-route-ready'));
 }
 function text(selector,value){
   doc.querySelectorAll('#studioApp '+selector).forEach(node=>{node.textContent=value});
 }
 function clearSeed(){
   if(sanitized || !owner() || isPublicProfile() || html.classList.contains('biglwa-preview-mode'))return;
   const app=doc.getElementById('studioApp');if(!app)return;
   sanitized=true;
   app.dataset.biglwaPendingOwner=owner();
   const own=window.__biglwaIdentity?.uid===owner()?window.__biglwaIdentity:null;
   text('.profile-display-name',own?.name||'Your Studio');
   text('.profile-name-line h1',own?.username?'@'+own.username:'@yourname');
   text('.profile-card .bio','Tell your story. This space belongs to you.');
   text('.profile-card .meta-row span','');
   text('.profile-card .meta-row a','');
   text('.profile-rail-location','');
   text('.aura-card p','Add your own Aura.');
   text('.weekly-mood-value','#keepitcute');
   doc.querySelectorAll('#studioApp .profile-card .stats').forEach(node=>node.replaceChildren());
   doc.querySelectorAll('#studioApp .profile-avatar,#studioApp .mini-avatar').forEach(node=>{
     node.style.backgroundImage='linear-gradient(rgba(10,7,13,.12),rgba(10,7,13,.4)),url("/assets/tv-no-signal.svg")';
     node.style.backgroundSize='cover';node.style.backgroundPosition='center';
     node.classList.remove('has-photo');node.classList.add('lwa-default-tv-avatar');
     node.style.fontFamily='"CS Bergamot Stitched",Georgia,serif';
     const chosen=String(own?.name||'').trim();
     const handle=String(own?.username||'').trim().replace(/^@/,'');
     node.textContent=chosen&&chosen.toLowerCase()!==handle.toLowerCase()?Array.from(chosen)[0].toLocaleUpperCase():'';
   });
   // A fresh account's initial cards are placeholders; only owner data may populate them.
   app.dataset.biglwaSeedCleared='1';
 }
 function reveal(){
   if(revealed)return;
   revealed=true;
   // Only the startup controller may remove the shared mask. Mark the verified
   // privacy boundary ready separately, even while auth routing is still painting.
   window.__biglwaBoundaryReady=true;
   if(!window.__biglwaStartupController){html.classList.remove('biglwa-startup-protected');}
   html.classList.add('biglwa-startup-ready');
   if(typeof window.dispatchEvent==='function')window.dispatchEvent(new Event('biglwa:boundary-ready'));
   if(!window.__biglwaExpectInitialRoute||window.__biglwaInitialRouteReady)clearInterval(ticker);
 }
 function recoverVerifiedRoute(){
   if(!window.__biglwaExpectInitialRoute||window.__biglwaInitialRouteReady||!isPrivateEntry()||html.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
   const uid=window.BigLWAAccountStorage?.verifiedUid;
   if(!uid||window.__biglwaIdentity?.uid!==uid||!sanitized||Date.now()-began<7000)return;
   const app=doc.getElementById('studioApp'),login=doc.getElementById('loginPage');
   if(!app?.querySelector('.main')||!app.querySelector('.topbar .search-wrap'))return;
   if(login)login.classList.remove('is-active');
   app.classList.add('is-active');
   markRouteReady();
 }
 function check(){
   if(window.__biglwaAccountBoundaryRoot!==html){clearInterval(ticker);return;}
   if(revealed){recoverVerifiedRoute();if(!window.__biglwaExpectInitialRoute||window.__biglwaInitialRouteReady||Date.now()-began>30000)clearInterval(ticker);return;}
   const app=doc.getElementById('studioApp');
   if(!app)return;
   if(isPublicProfile()){
     // A published directory record, not the visitor's auth/backup state, authorizes this view.
     const profile=window.__biglwaPublicProfileBootReady;
     const expected=window.__biglwaPublicEntryHandle||String(new URLSearchParams(location.search).get('route')||location.pathname).replace(/^\/+|\/+$/g,'').toLowerCase();
     if(profile?.uid&&String(profile.username||'').toLowerCase()===expected&&html.classList.contains('biglwa-preview-mode')&&app.classList.contains('is-active')){markRouteReady();reveal();return;}
     if(Date.now()-began>28000&&window.__biglwaRecoverPublicProfile){clearInterval(ticker);window.__biglwaRecoverPublicProfile();return;}
     if(Date.now()-began>20000){
       const label=doc.querySelector('#biglwaStartupScreen .biglwa-startup-heading');
       if(label)label.textContent='Profile is taking longer to load. Retry this profile.';
     }
     return;
   }
   if(!window.BigLWAAccountStorage?.isReady)return;
   const uid=owner();
   if(!uid){reveal();return;}
   if(verifiedOwner()!==uid)return;
   clearSeed();
   if(window.__biglwaIdentity?.uid!==uid){ensureIdentity(uid);return;}
   // A verified session can already have activated Studio without firing the
   // legacy route callback (for example after session restoration).
   if(isPrivateEntry()&&app.classList.contains('is-active')&&!html.classList.contains('biglwa-preview-mode')&&!window.__biglwaPublicStorageView)markRouteReady();
   // Firebase has proved the account; wait for its own data before showing any cards.
   if(window.__biglwaAccountHydrated===true || Date.now()-began>7000)reveal();
   // The legacy route module can be delayed by unrelated scripts. A verified
   // member on the private Studio route may activate the sanitized shell,
   // never a public profile, policy route, or unverified identity.
   if(revealed)recoverVerifiedRoute();
 }
 const ticker=setInterval(check,80);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',check,{once:true});
 window.addEventListener('biglwa:session-verified',check);
 window.addEventListener('biglwa:customization-remote',check);
 window.addEventListener('biglwa:public-profile-ready',check);
 window.addEventListener('biglwa:user-directory-ready',check);
 check();
})();