/* Home-screen installation and opt-in notification setup. No account event delivery yet. */
(()=>{
 if(window.__biglwaPwaReady)return;window.__biglwaPwaReady=true;
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const mobile=()=>matchMedia('(pointer: coarse)').matches;
 const portrait=()=>matchMedia('(orientation: portrait)').matches;
 const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 document.documentElement.classList.toggle('biglwa-ios',ios());
 const settings=location.pathname.startsWith('/settings');
 const eligible=()=>settings||!!document.getElementById('studioApp')||location.pathname==='/'||/^\/studio\/?$/.test(location.pathname);
 if(!eligible())return;
 let registration=null,installPrompt=null,portraitAllowed=false;
 try{portraitAllowed=sessionStorage.getItem('biglwaAllowPortrait')==='1'}catch{}
 const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const setStatus=value=>{status.textContent=value;};
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;};
 const dockKey='biglwaIosBottomDockModeV1';
 const readDockMode=()=>{try{const value=localStorage.getItem(dockKey);return ['always','touch','side'].includes(value)?value:'side'}catch{return 'side'}};
 function dockPreference(){
  const wrap=document.createElement('label');wrap.className='biglwa-ios-dock-preference';
  const title=document.createElement('strong');title.textContent='Skeleton Key · bottom dock';
  const select=document.createElement('select');select.setAttribute('aria-label','Bottom dock visibility');
  for(const [value,label] of [['side','Left side toolbar'],['always','Always on bottom'],['touch','Reveal when bottom edge is touched']]){
   const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);
  }
  select.value=readDockMode();
  const hint=document.createElement('small');hint.textContent='Applies to this device in portrait and landscape. Tap the small handle just above the iOS home indicator to reveal a hidden dock.';
  select.addEventListener('change',()=>{try{localStorage.setItem(dockKey,select.value)}catch{}window.dispatchEvent(new Event('biglwa:ios-dock-mode'))});
  window.addEventListener('biglwa:ios-dock-mode',()=>{if(select.isConnected)select.value=readDockMode()});
  wrap.append(title,select,hint);return wrap;
 }
 function mountBottomDock(){
  if(!ios()||!document.getElementById('studioApp')||document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
  const root=document.documentElement;
  if(root.dataset.biglwaIosDockMounted==='1')return;
  root.dataset.biglwaIosDockMounted='1';
  const appOnly=standalone();root.classList.toggle('biglwa-ios-shortcuts-readonly',appOnly);
  const edge=button('Show bottom dock',()=>reveal());edge.id='biglwaIosDockEdge';edge.setAttribute('aria-controls','biglwaIosDockRail');edge.setAttribute('aria-expanded','false');
  edge.innerHTML='<span aria-hidden="true"></span><span class="biglwa-dock-sr">Show bottom dock</span>';
  document.body.append(edge);
  const pull=button('Expand or collapse Skeleton Key toolbar',()=>{if(document.body.classList.contains('biglwa-sidebar-hidden'))document.getElementById('biglwaSidebarShowTab')?.click();else document.getElementById('sidebarCollapse')?.click()});pull.id='biglwaIosRailPull';pull.setAttribute('aria-label','Expand or collapse Skeleton Key toolbar');pull.innerHTML='<span aria-hidden="true"></span>';pull.hidden=true;document.body.append(pull);
  let open=false,managing=false,pullFrame=0,wireFrame=0;
  const rail=()=>document.querySelector('#studioApp aside.sidebar');
  const touchMode=()=>readDockMode()==='touch';
  function viewportBottom(){
   const v=window.visualViewport;
   const h=document.documentElement.clientHeight||innerHeight;
   const bottom=v?Math.max(0,Math.round(h-v.height-v.offsetTop)):0;
   const value=bottom+'px';
   if(root.style.getPropertyValue('--ios-viewport-bottom')!==value)root.style.setProperty('--ios-viewport-bottom',value);
  }
  function positionPull(){
   if(pullFrame)return;
   pullFrame=requestAnimationFrame(()=>{
    pullFrame=0;
    const dock=rail(),toggle=document.getElementById('sidebarCollapse');
    const hiddenRail=document.body.classList.contains('biglwa-sidebar-hidden');
    const side=readDockMode()==='side'&&!managing&&!root.classList.contains('biglwa-preview-mode')&&!window.__biglwaPublicStorageView&&dock?.getClientRects().length;
    pull.hidden=!side;if(!side)return;
    const r=dock.getBoundingClientRect(),t=toggle?.getBoundingClientRect(),v=window.visualViewport;
    const w=v?.width||innerWidth,h=v?.height||innerHeight;
    const edge=hiddenRail?0:r.right;
    // Center on the real Hide button, rather than the quick-action row.
    const y=t?.height?t.top+t.height/2:r.top+95;
    pull.style.left=Math.max(0,Math.min(w-32,edge-16))+'px';
    pull.style.top=Math.max(0,Math.min(h-38,y-19))+'px';
    pull.setAttribute('aria-expanded',String(!document.body.classList.contains('sidebar-collapsed')&&!hiddenRail));
   });
  }
  function viewportChanged(){viewportBottom();positionPull()}
  function sync(){
   const mode=readDockMode();const bottom=mode!=='side'||managing;
   root.classList.toggle('biglwa-ios-bottom-dock',bottom);
   root.dataset.biglwaDockMode=mode;
   root.classList.toggle('biglwa-ios-dock-revealed',open||managing);
   root.classList.toggle('biglwa-ios-dock-managing',managing);
   const hidden=bottom&&touchMode()&&!open&&!managing;
   edge.hidden=!hidden;edge.setAttribute('aria-expanded',String(!hidden));
   const dock=rail();if(dock){dock.id='biglwaIosDockRail';dock.inert=hidden;dock.setAttribute('aria-hidden',String(hidden))}viewportChanged();
  }
  function reveal(){if(open&&!managing)return;open=true;sync()}
  function close(){open=false;managing=false;sync()}
  function manage(){managing=true;open=true;sync();const dock=rail();(appOnly?dock?.querySelector('[data-restore-widget], [data-avatar-restore], .sidebar-shortcut-action'):dock?.querySelector('.biglwa-ios-dock-close'))?.focus()}
  function wire(){
   const dock=rail();
   if(appOnly)dock?.querySelector('.biglwa-ios-dock-close')?.remove();
   else if(dock&&!dock.querySelector('.biglwa-ios-dock-close')){
    const done=button('Done editing shortcuts',close);done.className='biglwa-ios-dock-close';dock.prepend(done);
   }
   const hub=document.querySelector('#biglwaSkeletonHub');
   if(hub&&!hub.querySelector('.biglwa-ios-dock-preference')){
    const panel=document.createElement('div');panel.className='biglwa-ios-dock-options';
    panel.append(dockPreference());
    if(appOnly){
     const notice=document.createElement('small');notice.textContent='To add, remove, reorder or group shortcuts, open BIG LWA in your web browser. Saved changes appear here after account sync.';
     panel.append(notice,button('Restore closed widgets',manage));
    }else panel.append(button('Manage shortcuts & closed widgets',manage));
    hub.querySelector('.skeleton-quick-actions')?.after(panel);
   }
   if(dock&&dock.id!=='biglwaIosDockRail')sync();else positionPull();
  }
  wire();sync();
  const app=document.getElementById('studioApp');
  const watched='#biglwaSkeletonHub,#biglwaIosDockRail,#sidebarCollapse,.sidebar,.skeleton-quick-actions';
  const queueWire=()=>{if(!wireFrame)wireFrame=requestAnimationFrame(()=>{wireFrame=0;wire()})};
  new MutationObserver(records=>{
   if(records.some(r=>r.target.closest?.(watched)||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(watched)||n.querySelector?.(watched)))))queueWire();
  }).observe(app,{childList:true,subtree:true});
  new MutationObserver(positionPull).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('scroll',viewportChanged,{passive:true});
  // Reveal only from the trusted click; hiding the handle on pointerdown
  // discarded the pending click on iOS and could activate the page behind it.
  edge.addEventListener('pointerdown',event=>event.stopPropagation());
  document.addEventListener('pointerdown',event=>{
   if(event.target.closest?.('#biglwaIosDockEdge,#biglwaIosDockRail,#biglwaIosRailPull'))return;
   if(managing&&appOnly){close();return}
   if(touchMode()&&!managing&&open)close();
  },true);
  document.addEventListener('click',event=>{
   const key=event.target.closest?.('#skeletonKeyLauncher');
   if(key&&rail()?.contains(key)&&document.querySelector('#home.module-view'))document.getElementById('moduleBack')?.click();
  },true);
  window.addEventListener('click',event=>{
   if(appOnly&&managing&&event.target.closest?.('#biglwaIosDockRail :is([data-restore-widget],[data-avatar-restore],.is-minimized .sidebar-shortcut-action,.is-widget-removed .sidebar-shortcut-action)'))setTimeout(close,0);
   else if(touchMode()&&!managing&&event.target.closest?.('#biglwaIosDockRail :is([data-sidebar-route],#skeletonKeyLauncher,#skeletonVeveLauncher)'))setTimeout(close,0);
  },true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&(open||managing)){close();if(touchMode())edge.focus()}});
  window.addEventListener('biglwa:ios-dock-mode',close);
  window.addEventListener('storage',event=>{if(event.key===dockKey)close()});
  matchMedia('(orientation: portrait)').addEventListener('change',close);
  window.addEventListener('orientationchange',viewportChanged,{passive:true});
 }
 const cfg=async()=>{
  if(window.BIGLWA_PUSH_CONFIG)return window.BIGLWA_PUSH_CONFIG;
  await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/biglwa-push-config.js';s.onload=resolve;s.onerror=reject;document.head.append(s);});
  return window.BIGLWA_PUSH_CONFIG;
 };
 const keyBytes=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
 async function pilotAuth(config){
  const [appSdk,authSdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
  const app=appSdk.getApps().find(a=>a.name==='[DEFAULT]')||appSdk.initializeApp(config.firebase);
  const auth=authSdk.getAuth(app);await auth.authStateReady();
  if(!auth.currentUser)throw Error('Sign in to BIG LWA before testing remote delivery.');
  return auth.currentUser;
 }
 async function sendRemoteTest(endpoint,user,sub){
  const response=await fetch(new URL('/v1/test',endpoint),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+await user.getIdToken()},body:JSON.stringify({subscription:sub.toJSON()}),cache:'no-store',credentials:'omit',redirect:'error'});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||'Remote notification server unavailable.');
  return result;
 }
 const swReady='serviceWorker' in navigator&&window.isSecureContext?
  navigator.serviceWorker.register('/biglwa-sw.js',{scope:'/'}).then(()=>navigator.serviceWorker.ready).then(r=>{registration=r;return r;}).catch(()=>null):Promise.resolve(null);
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
 window.addEventListener('appinstalled',()=>{installPrompt=null;setStatus('BIG LWA is installed. Open it from your home screen.');});
 function mount(){
  if(settings){
   const host=document.getElementById('biglwaPwaControls');if(!host)return;
   host.append(status);
   if(ios())host.prepend(dockPreference());
   const install=button('Install BIG LWA',async()=>{
    if(standalone()){setStatus('You are already using the installed app.');return;}
    if(installPrompt){await installPrompt.prompt();installPrompt=null;return;}
    setStatus(ios()?'In Safari, tap Share → Add to Home Screen. If offered, turn on Open as Web App, then tap Add.':'Use your browser menu to install this app or add it to your home screen.');
   });
   const enable=button('Enable notifications / send a local test',async()=>{
    if(ios()&&!standalone()){setStatus('Install BIG LWA on your home screen and open it there before enabling notifications.');return;}
    if(!('Notification' in window)||!('serviceWorker' in navigator)){setStatus('Notifications are unavailable on this browser.');return;}
    if(!registration){setStatus('The app is still preparing. Try again once the notification service is ready.');return;}
    enable.disabled=true;
    try{
     const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
     if(permission!=='granted'){setStatus('Notifications are off. You can change them in device settings.');return;}
     await registration.showNotification('BIG LWA',{body:'Your test notification is working.',icon:'/apple-touch-icon.png',tag:'biglwa-local-test',data:{url:'/studio'}});
     setStatus('Local test sent.');
    }catch(error){setStatus('Notification setup failed: '+(error.message||'Try again.'));}finally{enable.disabled=false;}
   });
   let prepared=null;
   const remote=button('Enable remote push / send a remote test',async()=>{
    if(!prepared){setStatus('The private remote pilot is not ready.');return;}
    if(ios()&&!standalone()){setStatus('Open BIG LWA from its home-screen icon first.');return;}
    remote.disabled=true;
    const {endpoint,user,expected}=prepared;
    try{
     const sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:expected});
     await refreshSubscription();
     await sendRemoteTest(endpoint,user,sub);
     setStatus('The push gateway accepted your remote test. Check your device notifications. Account event alerts are not connected yet.');
    }catch(error){setStatus('Remote push test failed: '+(error.message||'Try again. Disable an old subscription before retrying if the key changed.'));}
    finally{remote.disabled=false;}
   });
   remote.disabled=true;remote.hidden=true;
   void (async()=>{
    try{
     const config=await cfg();
     if(!config?.vapidKey||!config?.apiOrigin||!('PushManager' in window)||!await swReady)return;
     if(ios()&&!standalone())return;
     const endpoint=new URL(config.apiOrigin);
     if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.pathname!=='/'||endpoint.search||endpoint.hash)throw Error('Invalid notification server configuration.');
     const user=await pilotAuth(config),expected=keyBytes(config.vapidKey);
     if(expected.length!==65||expected[0]!==4)throw Error('Invalid public VAPID key.');
     prepared={endpoint,user,expected};remote.hidden=false;remote.disabled=false;
    }catch(error){setStatus('Remote pilot is not ready: '+(error.message||'Sign in and retry.'));}
   })();
   const disable=button('Disable remote notifications on this device',async()=>{
    try{
     await swReady;
     const sub=await registration?.pushManager?.getSubscription();if(sub&&!await sub.unsubscribe())throw Error('Browser could not unsubscribe.');
     await refreshSubscription();
     setStatus('Remote subscription removed. To revoke local alerts too, turn off BIG LWA in device notification settings.');
    }catch(error){setStatus('Could not remove the subscription: '+(error.message||'Try again.'));}
   });
   disable.hidden=true;
   const refreshSubscription=async()=>{try{disable.hidden=!(await registration?.pushManager?.getSubscription());}catch{disable.hidden=true}};
   void swReady.then(refreshSubscription);
   host.prepend(install,enable,remote,disable);
   void swReady.then(r=>{if(!status.textContent)setStatus(r?'Notifications are opt-in. Tap to send a local test.':'Notification service unavailable.');});
   return;
  }
  mountBottomDock();
  if(!mobile())return;
  document.getElementById('biglwaPwaSettingsLink')?.remove();
  if(!standalone())return;
  const gate=document.createElement('dialog');gate.id='biglwaRotateGate';gate.setAttribute('role','dialog');gate.setAttribute('aria-label','Landscape Studio');gate.hidden=true;
  const img=document.createElement('img');img.src='/apple-touch-icon.png';img.alt='BIG LWA';const symbol=document.createElement('span');symbol.className='biglwa-pwa-rotate-symbol';symbol.setAttribute('aria-hidden','true');symbol.textContent='▯';
  const title=document.createElement('strong');title.textContent='Turn your screen for landscape Studio';
  const text=document.createElement('p');text.textContent='You can also use Studio in portrait.';
  const bypass=button('Continue in portrait',()=>{portraitAllowed=true;try{sessionStorage.setItem('biglwaAllowPortrait','1')}catch{}sync();});
  const preferences=document.createElement('a');preferences.href='/settings/#biglwaPwaSettings';preferences.textContent='App & notifications';
  gate.append(img,symbol,title,text,bypass,preferences);document.body.append(gate);
  const sync=()=>{
   const show=portrait()&&!portraitAllowed&&matchMedia('(max-width:700px)').matches;
   document.documentElement.classList.toggle('biglwa-pwa-rotate',show);
   gate.hidden=!show;
   if(show&&!gate.open)gate.showModal();
   else if(!show&&gate.open)gate.close();
  };
  gate.addEventListener('cancel',event=>{event.preventDefault();bypass.click()});
  matchMedia('(orientation: portrait)').addEventListener('change',sync);window.addEventListener('resize',sync);sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
