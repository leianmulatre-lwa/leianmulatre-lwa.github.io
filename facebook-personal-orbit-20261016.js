/* BIG LWA personal Facebook Login, using a distinct Meta app and
   server-side authorization-code callback (no conflict with legacy FB SDK). */
(()=>{
 'use strict';
 if(window.BigLWAFacebookPersonal)return;
 const origin='https://api.biglwa.com',id='facebook-personal';
 // callbackNotice() waits for DOMContentLoaded, after module-pages.js has
 // already canonicalized the Studio URL. Mark the return at script evaluation
 // time so the router keeps the Orbit panel open for the acknowledgement.
 const markCallbackReturn=()=>{
   try{
     const result=new URL(location.href).searchParams.get('facebook_login')||'';
     if(['connected','failed'].includes(result))sessionStorage.setItem('biglwa:orbit-callback-return',String(Date.now()));
   }catch(error){}
 };
 markCallbackReturn();
 const state={connected:false,profile:null,needsReauth:false,configured:false,missing:[]};
 let authPromise=null,refreshing=null,syncing=null;
 const notice=text=>{
   const el=document.querySelector('#orbitPageStatus');
   if(el)el.textContent=text;
   else if(text)console.info('BIG LWA Facebook:',text);
 };
 function fbFirebase(){
   if(!authPromise)authPromise=Promise.all([
     import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
     import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')
   ]).then(([app,auth])=>{
     const a=app.getApps()[0]||app.initializeApp({
       apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
       authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',
       appId:'1:83232670555:web:e04927b20458390b3b507e'
     });
     return auth.getAuth(a);
   }).catch(error=>{authPromise=null;throw error});
   return authPromise;
 }
 async function authUser(){
   const auth=await fbFirebase();
   await auth.authStateReady();
   if(!auth.currentUser)throw Error('Sign in to BIG LWA before connecting Facebook.');
   return auth.currentUser;
 }
 async function authToken(){return (await authUser()).getIdToken()}
 async function api(action,method='GET',token=''){
   const response=await fetch(origin+'/'+id+'/'+action,{
     method,headers:token?{Authorization:'Bearer '+token}:{},cache:'no-store'
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(data.error||(response.status===404?'Facebook OAuth route has not been deployed.':'Facebook request failed.'));
   return data;
 }
 function renderSync(){
   const status=document.querySelector('#orbitPageStatus');
   const card=document.querySelector('#orbit-card-facebook .orbit-main');
   if(!status||!card)return;
   let panel=document.getElementById('facebookPersonalSync');
   if(!panel){
     panel=document.createElement('div');panel.id='facebookPersonalSync';
     const button=document.createElement('button');button.type='button';button.className='module-action';
     button.textContent='Import Facebook posts & photos';button.onclick=()=>sync().catch(error=>{state.syncMessage=error.message;renderSync()});
     const access=document.createElement('button');access.type='button';access.className='module-action ghost';
     access.textContent='Review Facebook permissions';access.title='Reconnect with Facebook to review permissions for posts, photos, profile link and hometown.';access.onclick=()=>connect().catch(error=>notice(error.message));
     const text=document.createElement('p');text.setAttribute('role','status');
     panel.append(button,access,text);card.append(panel);
   }
   if(panel.parentElement!==card)card.append(panel);
   panel.hidden=!state.connected;
   panel.querySelector('button').disabled=!!syncing;
   panel.querySelector('p').textContent=state.syncMessage||'Import recent posts and photos. Review Facebook permissions to choose access to posts, photos, profile link and hometown. Meta may require app approval.';
   if(state.connected&&!get()?.link)panel.querySelector('p').textContent+=' Facebook did not share a profile link. Reconnect to grant profile-link access, or use Facebook’s Link via URL button to save your profile URL.';
 }
 async function syncHometown(uid){
   const data=await api('hometown','GET',await authToken());
   if(!data.hometown)return data.message;
   const auth=await fbFirebase();
   const fs=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js');
   if(auth.currentUser?.uid!==uid)throw Error('Account changed before saving hometown.');
   const home=data.hometown;
   await fs.setDoc(fs.doc(fs.getFirestore(auth.app),'mapPins','facebook-hometown-'+uid),{
     uid,title:'Hometown',detail:home.name,city:home.name,category:'Place',
     lat:home.lat,lng:home.lng,isPublic:false,source:'facebook-hometown',updatedAt:fs.serverTimestamp()
   });
   return 'Hometown added to your private map: '+home.name+'.';
 }
 async function sync({publishToCollective=true,includeHometown=true}={}){
   if(syncing)return syncing;
   syncing=(async()=>{
     const auth=await fbFirebase();await auth.authStateReady();
     const uid=auth.currentUser?.uid;
     if(!uid)throw Error('Sign in to BIG LWA before syncing Facebook.');
     state.syncMessage='Syncing Facebook Personal…';renderSync();
     const data=await api('media','GET',await authToken());
     const writer=(await import('/orbit-posts.js?v=20261017-personal-first-import-3&widgets=20261110-2')).saveExternalOrbitDraft;
     if(typeof writer!=='function')throw Error('Feed importer is still loading. Press Sync Facebook Personal to retry.');
     let imported=0,existing=0,refreshed=0,failed=0,firstError='';
     for(const item of data.items||[]){
       if(auth.currentUser?.uid!==uid)throw Error('Account changed. Sign in again before syncing.');
       try{const result=await writer('facebook',{...item,expectedUid:uid},{publishToCollective});(result.created||result.published)?imported++:result.refreshed?refreshed++:existing++}
       catch(error){failed++;if(!firstError)firstError=error.message||'Save failed.'}
     }
     const parts=[imported+(publishToCollective?' added to the Collective Feed; ':' saved privately; ')+refreshed+' refreshed; '+existing+' already saved.'];
     await window.__biglwaFeed?.refresh?.();
     if(includeHometown){try{parts.push(await syncHometown(uid))}catch(error){parts.push(error.message)}}
     if(failed)parts.push(failed+' could not be saved. '+firstError+' Retry sync.');
     if(data.missing?.length)parts.push('Review Facebook permissions to allow imports of '+data.missing.map(x=>x==='user_posts'?'posts':'photos').join(' and ')+'. Meta app approval may be required.');
     if(data.warnings?.length)parts.push(...data.warnings);
     if(!data.items?.length&&!data.missing?.length&&!data.warnings?.length)parts.push('Facebook returned no recent content.');
     state.syncMessage=parts.join(' ');
   })();
   try{return await syncing}finally{syncing=null;renderSync()}
 }
 let pendingAccountRecord=null;
 function connectionRecord(uid,profile,needsReauth){
   return {id:'facebook',label:'Facebook',
     link:String(profile?.link||'').slice(0,2048),
     username:String(profile?.username||profile?.handle||'').slice(0,80),
     name:String(profile?.name||'Facebook').slice(0,100),
     avatarUrl:String(profile?.avatarUrl||'').slice(0,2048),
     sourceUserId:String(profile?.sourceUserId||profile?.id||'').slice(0,120),
     verifiedFromProvider:true,needsReauth:!!needsReauth,lastVerifiedAt:Date.now()};
 }
 async function persistAccount(uid,profile,needsReauth){
   const record=connectionRecord(uid,profile,needsReauth);
   const hub=window.__biglwaConnections;
   if(!hub?.recordProvider){pendingAccountRecord={uid,profile,needsReauth};return false}
   pendingAccountRecord=null;
   const saved=await hub.recordProvider(uid,'facebook',record);
   state.accountSaveFailed=saved===false;
   return saved;
 }
 window.addEventListener('biglwa:orbit-connections-ready',()=>{
   if(!pendingAccountRecord)return;
   const pending=pendingAccountRecord;pendingAccountRecord=null;
   persistAccount(pending.uid,pending.profile,pending.needsReauth).catch(error=>{
     state.accountSaveFailed=true;
     console.warn('Facebook account sync:',error.message);
     publish();
   });
 });
 function publish(){
   document.dispatchEvent(new CustomEvent('biglwa:facebook-personal-status'));
   renderSync();
 }
 async function load(){
   if(refreshing)return refreshing;
   refreshing=(async()=>{
     try{
       const health=await api('health');
       state.configured=Boolean(health.configured);
       state.missing=Array.isArray(health.missing)?health.missing:[];
     }catch(error){state.configured=false;state.missing=[];state.configurationError=error.message}
     try{
       const user=await authUser();
       const account=await api('session','GET',await user.getIdToken());
       state.connected=!!account.connected;
       state.profile=account.profile||null;
       state.needsReauth=!!account.needsReauth;
       const links=window.BigLWAOrbitAccountLinks;
       if(state.profile?.link&&links?.save&&!links.get?.().facebook){
         try{await links.save('facebook',state.profile.link)}catch(error){console.warn('Facebook profile link could not be saved:',error.message)}
       }
       if(state.connected&&state.profile){
         try{await persistAccount(user.uid,state.profile,state.needsReauth)}
         catch(error){state.accountSaveFailed=true;console.warn('Facebook account sync:',error.message)}
       }else pendingAccountRecord=null;
     }catch{state.connected=false;state.profile=null;state.needsReauth=false}
     publish();
     return state;
   })();
   try{return await refreshing}finally{refreshing=null}
 }
 async function connect(){
   await load();
   if(!state.configured){
     throw Error(state.missing.length
       ?'To enable your new Facebook app, set '+state.missing.join(' and ')+' in your Cloudflare Worker secrets, then reconnect.'
       :'The new Facebook OAuth API is not ready. Check the API deployment.');
   }
   const token=await authToken();
   const response=await api('start','POST',token);
   const uri=new URL(String(response.authorizeUrl||''));
   if(uri.protocol!=='https:'||uri.hostname!=='www.facebook.com')
     throw Error('Facebook returned an untrusted login address.');
   location.assign(uri.toString());
 }
 async function disconnect(){
   const token=await authToken();
   await api('disconnect','POST',token);
   pendingAccountRecord=null;
   try{await window.__biglwaConnections?.forget?.('facebook')}catch(error){console.warn('Facebook account unlink:',error.message)}
   state.connected=false;state.profile=null;state.needsReauth=false;state.accountSaveFailed=false;publish();
 }
 function get(){return state.connected&&state.profile?{
   ...state.profile,link:state.profile.link||window.BigLWAOrbitAccountLinks?.get?.().facebook||'',id:'facebook',needsReauth:state.needsReauth,verifiedFromProvider:true,accountSaveFailed:!!state.accountSaveFailed
 }:null}
 function callbackNotice(){
   const url=new URL(location.href);
   const result=url.searchParams.get('facebook_login')||'';
   if(!['connected','failed'].includes(result))return;
   const error=url.searchParams.get('facebook_login_error')||'';
   markCallbackReturn();
   url.searchParams.delete('facebook_login');
   url.searchParams.delete('facebook_login_error');
   history.replaceState(history.state,'',url.toString());
   const message=result==='connected'?'Personal Facebook account connected.':
     'Facebook connection failed: '+(error||'Please try again.');
   if(result==='connected')load().then(()=>sync()).catch(error=>{state.syncMessage=error.message;renderSync()});
   else setTimeout(()=>notice(message),1000);
 }
 window.BigLWAFacebookPersonal=Object.freeze({load,connect,disconnect,sync,get,state,renderSync});
 let syncedOwner='';
 async function restoreAndSync(){
   await load();
   if(!state.connected||state.needsReauth||document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
   const auth=await fbFirebase(),uid=auth.currentUser?.uid;
   if(!uid||syncedOwner===uid)return;
   syncedOwner=uid;
   try{await sync({publishToCollective:false,includeHometown:false})}catch(error){syncedOwner='';state.syncMessage=error.message;renderSync()}
 }
 function boot(){
   callbackNotice();
   restoreAndSync().catch(error=>console.warn('New Facebook connection check:',error));
 }
 window.addEventListener('biglwa:session-verified',()=>restoreAndSync().catch(()=>{}));
 window.addEventListener('biglwa:public-profile-ended',()=>restoreAndSync().catch(()=>{}));

 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
 else boot();
 document.addEventListener('biglwa:module-open',()=>{
   if(document.querySelector('#moduleWorkspace[data-module-key="orbit"]'))restoreAndSync().catch(()=>{});
 });
})();