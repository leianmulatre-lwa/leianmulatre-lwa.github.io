(() => {
  if (window.__biglwaModulePagesReadyV3) return;
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const main = $('.main');
  if (!main) {
    // The Studio shell can mount after this script. Retry without marking the module ready.
    if (!window.__biglwaModulePagesWaitingForMain) {
      window.__biglwaModulePagesWaitingForMain = true;
      let attempts = 0;
      const wait = setInterval(() => {
        if (!document.querySelector('.main') && attempts++ < 90) return;
        clearInterval(wait);
        window.__biglwaModulePagesWaitingForMain = false;
        if (!document.querySelector('.main') || window.__biglwaModulePagesReadyV3) return;
        const script = document.createElement('script');
        script.src = '/module-pages.js?v=20261118-map-live-guide&widgets=20261110-2&previewfix=20261110-1&crushes=20261110-2&y8=20261112-1&polish=20261112-2&mapsplit=20261113-1&booth=20261114-1&rfont=20261114-mixed1&roomheader=20261114-1&orbitcanvas=20261114-2&calendar=20261116-events-news&studioTour=20261116-1&desk=20261116-2&faceicon=20261117-1&igpersonal=20261124-1&orbitsync=20261127-1&callback=20261124-2&threads=20261125-1&avatarload=20261125-1&linkmedia=20261125-1&myfeed=20261125-1&crushlayout=20261126-1&caldedupe=20261126-1&orbitex=20261127-3&orbitpolish=20261127-2&lounge=20261127-2&boothalign=20261128-1&dayreader=20261128-1&accountability=20261201-2&widgetcollectibles=20261202-1&release=20261202-4&orbitportrait=20261204-1&livingplanets=20261204-1&realm=20261206-2&realmgallery=20261208-1&realmHover=20261209-1&orbitHeader=20261209-1&shopSections=20261212-1&shopRecover=20261223-1&pageRecovery=20261223-1&mapBelow=20261223-1';
        document.head.appendChild(script);
      }, 250);
    }
    return;
  }
  window.__biglwaModulePagesReadyV3 = true;


  const REALM_ICON='/assets/realm-symbol.svg?v=20261206-1';
  const realmIcon=()=>'<img class="biglwa-realm-icon" src="'+REALM_ICON+'" alt="" width="48" height="48">';
  const realmOrbitRow=()=>'<button type="button" class="orbit-platform-badge biglwa-realm-planet" data-realm-hover data-realm-open aria-label="Minecraft Realm gallery" title="Minecraft Realm · hover to preview videos">'+realmIcon()+'</button>';
  const orbitHeaderDestinations=()=>'<div class="orbit-header-destinations" aria-label="Community destinations"><a class="orbit-discord-planet" href="https://discord.gg/TVByBPT94" target="_blank" rel="noopener noreferrer" aria-label="Join BIG LWA Discord" title="Join BIG LWA Discord"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.7 5.4a18 18 0 0 0-4.5-1.5l-.5 1a16 16 0 0 0-5.4 0l-.5-1a18 18 0 0 0-4.5 1.5C1.5 9.5.8 13.5 1.2 17.4a18 18 0 0 0 5.5 2.8l1.2-2a11 11 0 0 1-1.9-.9l.5-.4a13.5 13.5 0 0 0 11 0l.5.4a11 11 0 0 1-1.9.9l1.2 2a18 18 0 0 0 5.5-2.8c.5-4.5-.8-8.5-3.1-12zM8.4 14.9c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm7.2 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg></a>'+realmOrbitRow()+'</div>';
  const realmGameButton=()=>'<button type="button" class="biglwa-realm-game" data-realm-hover data-realm-open>'+realmIcon()+'<span><b>Realm</b><small>Minecraft · coming soon</small></span><span aria-hidden="true">→</span></button>';
  let realmDialog=null,realmManifestPromise=null;
  const realmMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const realmFolder=/^(?:minecraft[ _-]*)?realm(?:[ _-]*(?:info|media|files|preview|previews))?$/i;
  function realmMedia(){
    if(!realmManifestPromise)realmManifestPromise=fetch('/realm-media.json',{credentials:'same-origin',cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('No gallery');return r.json()}).then(m=>{
      const result=[];
      for(const entry of Array.isArray(m.media)?m.media:[]){
        try{
          const url=new URL(entry.url,location.origin),parts=url.pathname.split('/').slice(1).map(decodeURIComponent);
          const direct=parts.slice(0,-1).some(p=>realmFolder.test(p));
          const converted=entry.type==='video'&&/^\/assets\/realm-preview\/[a-f0-9]{16}\.mp4$/i.test(url.pathname);
          if(url.origin!==location.origin||(!direct&&!converted)||!['image','video'].includes(entry.type))continue;
          if(entry.type==='image'&&!/\.(jpe?g|png|webp|gif|avif)$/i.test(url.pathname))continue;
          if(entry.type==='video'&&!/\.(mp4|webm)$/i.test(url.pathname))continue;
          result.push({type:entry.type,url:url.href,name:String(entry.name||'Realm preview')});
        }catch{}
      }return result;
    }).catch(()=>{throw Error('Realm media inventory unavailable')}).finally(()=>{realmManifestPromise=null});
    return realmManifestPromise;
  }
  // The preview is a single, temporary video; never fetch all clips on startup.
  let realmHover=null,realmHoverIndex=0;
  function stopRealmHover(){
    const p=realmHover;realmHover=null;if(!p)return;
    clearTimeout(p.timer);clearTimeout(p.deadline);p.observer?.disconnect();
    if(p.video){p.video.pause();p.video.removeAttribute('src');p.video.load()}
    p.node?.remove();
    if(p.backdrop){workspace.removeAttribute('data-realm-backdrop');window.BigLWAOrbitSpace?.refresh?.()}
  }
  function positionRealmHover(p){
    if(!p.node||!p.anchor.isConnected||p.backdrop)return;
    const rect=p.anchor.getBoundingClientRect(),width=Math.min(320,window.innerWidth-24),height=width*9/16+28;
    const x=Math.max(12,Math.min(window.innerWidth-width-12,rect.left+(rect.width-width)/2));
    const y=rect.top>height+20?rect.top-height-8:Math.max(12,Math.min(window.innerHeight-height-12,rect.bottom+8));
    Object.assign(p.node.style,{left:x+'px',top:y+'px',width:width+'px'});
  }
  async function startRealmHover(anchor){
    if(realmHover?.anchor===anchor||realmMotion?.matches||document.hidden||realmDialog?.open)return;
    stopRealmHover();
    const p={anchor,timer:0,deadline:0,video:null,node:null,observer:null,backdrop:workspace.dataset.moduleKey==='orbit'&&workspace.contains(anchor)};realmHover=p;
    const valid=()=>realmHover===p&&anchor.isConnected&&!document.hidden&&!realmMotion?.matches;
    const media=await realmMedia().catch(()=>[]);
    if(!valid())return;
    const videos=media.filter(m=>m.type==='video');if(!videos.length){stopRealmHover();return}
    const node=document.createElement('div');node.className=p.backdrop?'biglwa-realm-backdrop':'biglwa-realm-hover-preview';node.setAttribute('aria-hidden','true');
    const video=document.createElement('video');video.muted=true;video.defaultMuted=true;video.playsInline=true;video.preload='metadata';
    const label=document.createElement('span');node.append(video,label);if(p.backdrop){label.hidden=true;workspace.prepend(node)}else document.body.append(node);p.node=node;p.video=video;
    positionRealmHover(p);

    p.observer=new MutationObserver(()=>{if(!anchor.isConnected)stopRealmHover()});p.observer.observe(document.body,{childList:true,subtree:true});
    let index=realmHoverIndex%videos.length,failed=0,serial=0;
    function next(){if(!valid())return;index=(index+1)%videos.length;realmHoverIndex=index;play()}
    function play(){
      if(!valid())return;
      clearTimeout(p.timer);clearTimeout(p.deadline);
      const turn=++serial,entry=videos[index];label.textContent='Realm · '+(index+1)+' / '+videos.length;
      const fail=()=>{if(!valid()||serial!==turn)return;clearTimeout(p.deadline);clearTimeout(p.timer);if(++failed>=videos.length){stopRealmHover();return}next()};
      video.onplaying=()=>{if(!valid()||serial!==turn)return;failed=0;clearTimeout(p.deadline);node.dataset.ready='true';if(p.backdrop)workspace.dataset.realmBackdrop='active';clearTimeout(p.timer);p.timer=setTimeout(next,5000)};
      video.onended=()=>{if(valid()&&serial===turn)next()};
      video.onerror=fail;
      p.deadline=setTimeout(fail,8000);
      video.src=entry.url;video.load();video.play().catch(fail);
    }
    play();
  }
  const hoverAnchor=e=>e.target.closest?.('[data-realm-hover]');
  document.addEventListener('pointerover',e=>{const a=hoverAnchor(e);if(a&&e.pointerType!=='touch'&&!a.contains(e.relatedTarget))void startRealmHover(a)});
  document.addEventListener('pointerout',e=>{const a=hoverAnchor(e);if(a&&realmHover?.anchor===a&&!a.contains(e.relatedTarget))stopRealmHover()});
  document.addEventListener('focusin',e=>{const a=hoverAnchor(e);if(a&&a.matches(':focus-visible'))void startRealmHover(a)});
  document.addEventListener('focusout',e=>{const a=hoverAnchor(e);if(a&&realmHover?.anchor===a&&!a.contains(e.relatedTarget))stopRealmHover()});
  document.addEventListener('pointercancel',stopRealmHover);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRealmHover()});
  document.addEventListener('biglwa:module-open',stopRealmHover);
  document.addEventListener('biglwa:module-close',stopRealmHover);
  realmMotion?.addEventListener?.('change',()=>{if(realmMotion.matches)stopRealmHover()});
  window.addEventListener('blur',stopRealmHover);
  window.addEventListener('resize',()=>{if(realmHover)positionRealmHover(realmHover)},{passive:true});
  window.addEventListener('scroll',()=>{if(realmHover)positionRealmHover(realmHover)},{capture:true,passive:true});
  function detachRealmBackdrop(){
    if(realmHover?.backdrop)stopRealmHover();
    for(const layer of workspace.querySelectorAll('.biglwa-realm-backdrop')){const video=layer.querySelector('video');if(video){video.pause();video.removeAttribute('src');video.load()}layer.remove()}
    workspace.removeAttribute('data-realm-backdrop');
  }
  async function openRealm(){
    if(realmDialog?.open)return;
    stopRealmHover();
    const previous=document.activeElement;
    const dialog=document.createElement('dialog');realmDialog=dialog;dialog.className='biglwa-realm-dialog';dialog.setAttribute('aria-labelledby','biglwaRealmTitle');
    dialog.innerHTML='<header>'+realmIcon()+'<div><h2 id="biglwaRealmTitle">realm</h2><small>coming soon · Minecraft</small></div><button type="button" data-realm-close aria-label="Close Realm">×</button></header><p>Explore the BIG LWA Minecraft world. Joining details are coming soon.</p><div class="biglwa-realm-media" aria-live="polite">Loading Realm images and videos…</div>';
    document.body.append(dialog);
    const gallery=dialog.querySelector('.biglwa-realm-media');
    dialog.querySelector('[data-realm-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{dialog.remove();if(realmDialog===dialog)realmDialog=null;if(previous?.isConnected)previous.focus({preventScroll:true});},{once:true});
    dialog.showModal();
    const status=document.createElement('p');status.className='biglwa-realm-gallery-status';status.setAttribute('role','status');gallery.before(status);
    async function renderGallery(){
      gallery.replaceChildren();status.textContent='Loading Realm media…';
      let media;try{media=await realmMedia()}catch{if(!dialog.isConnected)return;status.textContent='Realm media could not be loaded.';const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.onclick=renderGallery;gallery.append(retry);return}
      if(!dialog.isConnected)return;
      const images=media.filter(m=>m.type==='image').length,videos=media.filter(m=>m.type==='video').length;
      status.textContent=media.length?images+' images · '+videos+' videos':'No images or videos have been published from the Realm folder yet.';
      for(const entry of media){
        const tile=document.createElement('figure');tile.style.cssText='margin:0;min-width:0';
        const caption=document.createElement('figcaption');caption.textContent=entry.name;caption.style.cssText='font:600 11px/1.4 system-ui;overflow-wrap:anywhere;margin-top:4px';
        const link=document.createElement('a');link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';
        const node=document.createElement(entry.type==='image'?'img':'video');
        if(entry.type==='image'){node.loading='lazy';node.decoding='async';node.alt=entry.name;link.append(node);tile.append(link)}
        else{node.controls=true;node.playsInline=true;node.preload='metadata';node.setAttribute('aria-label',entry.name);tile.append(node);link.textContent='Open video';tile.append(link)}
        node.addEventListener('error',()=>{node.hidden=true;caption.textContent=entry.name+' · preview unavailable';if(entry.type==='image')link.textContent='Open original image'},{once:true});
        node.src=entry.url;tile.append(caption);gallery.append(tile);
      }
    }
    dialog.addEventListener('close',()=>gallery.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()}),{once:true});
    await renderGallery();
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest?.('[data-realm-open]');if(!button)return;
    e.preventDefault();e.stopPropagation();void openRealm();
  },true);
  document.addEventListener('biglwa:module-open',e=>{if(e.detail?.key!=='orbit')detachRealmBackdrop();});
  document.addEventListener('biglwa:module-close',detachRealmBackdrop);

  const style = document.createElement('style');
  style.id = 'biglwa-module-pages-style-v3';
  style.textContent = `
  /* Hover preview floats above the tile without changing its layout or intercepting clicks. */
  .biglwa-realm-hover-preview{position:fixed!important;z-index:2147482000!important;pointer-events:none!important;box-sizing:border-box;border:1px solid #b6b4a5;border-radius:5px;background:#15231b;color:#fff9e9;overflow:hidden;box-shadow:0 9px 24px #0008;opacity:0;transition:opacity .18s ease}
  .biglwa-realm-hover-preview[data-ready="true"]{opacity:1}
  .biglwa-realm-hover-preview video{display:block!important;width:100%!important;height:auto!important;aspect-ratio:16/9;object-fit:cover;background:#15231b}
  .biglwa-realm-hover-preview span{display:block;padding:6px 9px;font:600 11px/1.3 system-ui;color:#fff9e9}
  @media(prefers-reduced-motion:reduce){.biglwa-realm-hover-preview{display:none!important}}
  /* Community destinations in the header, separate from the constellation. */
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;margin:0 0 6px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview-head>div:first-child{flex:1;min-width:0}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview-head h2{margin:0 0 4px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview-head p{margin:0!important;line-height:1.35}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations{display:flex!important;align-items:center!important;gap:15px!important;flex:0 0 auto!important;padding:3px 12px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations>:is(a,button){position:static!important;inset:auto!important;display:grid!important;place-items:center!important;width:44px!important;height:44px!important;min-width:44px!important;max-width:44px!important;padding:8px!important;box-sizing:border-box!important;transform:none!important;animation:none!important;pointer-events:auto!important;margin:0!important;cursor:pointer!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations .orbit-discord-planet{border:1px solid #a9aaff!important;border-radius:50%!important;color:white!important;background:radial-gradient(circle at 32% 25%,#9398ff,#5865f2 50%,#252b62)!important;box-shadow:0 0 12px #5865f25c!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations .orbit-discord-planet svg{width:100%;height:100%}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations .biglwa-realm-planet{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:0!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations .biglwa-realm-icon{width:44px!important;height:44px!important;object-fit:contain}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview .orbit-quick{margin:8px 0!important;padding:9px 11px!important;border-radius:7px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview .orbit-quick p{margin:0 0 6px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview .orbit-quick-row{gap:6px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-overview .orbit-quick-link{min-width:110px!important;padding:7px 20px 7px 8px!important;border-radius:6px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-map-toolbar{margin:5px 0!important;gap:8px!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] #orbitPageStatus:empty{display:none!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] #facebookPersonalSync{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;text-align:left}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] #facebookPersonalSync[hidden]{display:none!important}
  html body #studioApp #moduleWorkspace[data-module-key="orbit"] #facebookPersonalSync p{flex:1 1 100%;font:11px/1.4 system-ui;margin:3px 0!important}
  @media(max-width:600px){html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations{padding:0!important;gap:6px!important}html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations>:is(a,button){width:36px!important;height:36px!important;min-width:36px!important;max-width:36px!important}html body #studioApp #moduleWorkspace[data-module-key="orbit"] .orbit-header-destinations .biglwa-realm-icon{width:36px!important;height:36px!important}}
  /* Shared Realm cube is artwork, not a provider login. */
  .biglwa-realm-icon{display:block;object-fit:contain;image-rendering:pixelated;flex:none}
  #studioApp #moduleWorkspace[data-module-key="orbit"] .biglwa-realm-orbit .biglwa-realm-planet{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:visible!important;pointer-events:auto!important;cursor:pointer!important;padding:0!important;z-index:4!important}
  #studioApp #moduleWorkspace[data-module-key="orbit"] .biglwa-realm-planet img{width:100%!important;height:100%!important;max-width:none!important;filter:none!important}
  #studioApp .biglwa-realm-game{display:flex;align-items:center;gap:10px;text-align:left;width:100%;box-sizing:border-box;padding:7px 10px;margin:8px 0;border:1px dashed rgba(var(--aura-rgb,216,95,109),.75);border-radius:8px;background:var(--widget-bg,rgba(255,255,255,.12));color:var(--widget-ink,currentColor);cursor:pointer}
  #studioApp .biglwa-realm-game .biglwa-realm-icon{width:38px;height:38px}
  #studioApp .biglwa-realm-game span:nth-child(2){display:grid;gap:2px;flex:1;min-width:0}
  #studioApp .biglwa-realm-game small{font:500 11px/1.3 system-ui}
  .biglwa-realm-dialog{box-sizing:border-box;width:min(680px,calc(100% - 28px));max-height:85vh;overflow:auto;padding:18px;border:1px solid #71905a;border-radius:13px;background:#f7f0df;color:#29271d;box-shadow:0 14px 50px #0007;font:14px/1.5 system-ui}
  body.night-mode .biglwa-realm-dialog{background:#252c23;color:#fff3dd}
  .biglwa-realm-dialog::backdrop{background:#0008}
  .biglwa-realm-dialog header{display:flex;align-items:center;gap:12px}
  .biglwa-realm-dialog header h2{font:400 29px/1.1 "CS Bergamot Stitched",Georgia,serif;margin:0}
  .biglwa-realm-dialog header button{margin-left:auto;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;font-size:22px;cursor:pointer;min-width:32px}
  .biglwa-realm-media{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:9px}
  .biglwa-realm-media :is(img,video){display:block;width:100%;aspect-ratio:16/10;object-fit:contain;background:#181d15;border-radius:6px}

  /* politc: user-supplied Nyame Baatanpa Studio symbol */
  #studioApp #politc .politc-studio-symbol{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex-shrink:0}
  #studioApp #politc .politc-studio-symbol img{display:block;width:34px;height:34px;object-fit:contain}
  #moduleWorkspace[data-module-key="politc"] .module-heading h1:before{
    content:"";display:inline-block;width:37px;height:37px;vertical-align:-8px;margin-right:12px;
    background:url("/assets/politc-nyame-baatanpa.svg?v=20261014-1") center/contain no-repeat
  }
  body.night-mode #moduleWorkspace[data-module-key="politc"] .module-heading h1:before{filter:invert(1)}

  body.night-mode #studioApp #politc .politc-studio-symbol img{filter:invert(1)}
  /* politc: monochrome wanted-board editorial styling */
  .politc-board{--poster:#efe3cd;--ink:#28231e;display:grid;gap:18px}
  .politc-board .politc-banner{background:#332a24;color:#f4e8d3;padding:24px;border:4px double #d3b992;letter-spacing:.09em;text-align:center}
  .politc-banner h2{font:400 clamp(38px,6vw,74px)/1 "Bergamot Stitched",Georgia,serif;text-transform:lowercase;margin:5px 0}
  .politc-banner p{margin:0;font:12px/1.5 system-ui;letter-spacing:.08em;text-transform:uppercase}
  .politc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .politc-panel{background:var(--poster);color:var(--ink);border:2px solid #534739;outline:1px solid #a8977e;outline-offset:-7px;padding:19px;min-width:0}
  .politc-panel h3{font:700 clamp(24px,3vw,40px)/1 Georgia,serif;letter-spacing:.085em;text-transform:uppercase;text-align:center;border-top:4px double #554637;border-bottom:4px double #554637;padding:10px 0;margin:0}
  .politc-panel .politc-sub{text-align:center;font:italic 13px/1.5 Georgia,serif}
  .politc-portraits{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px;margin:17px 0}
  .politc-person{border:1px solid #776554;background:#fbf5e8;padding:8px;text-align:center;min-width:0}
  .politc-person img{width:100%;height:150px;object-fit:cover;filter:grayscale(1) contrast(1.15);display:block;background:#d4cdc2}
  .politc-person strong{display:block;font:700 17px/1.2 Georgia,serif;overflow-wrap:anywhere;margin-top:8px}
  .politc-person small{display:block;font:12px/1.45 Georgia,serif;margin:4px 0}
  .politc-person button{border:1px solid #776554;background:transparent;color:inherit;padding:5px;cursor:pointer}
  .politc-form{display:grid;gap:8px}.politc-form input,.politc-form textarea,.politc-form select{min-width:0;width:100%;box-sizing:border-box;border:1px solid #776554;background:#fff9ec;color:#272321;padding:9px;font:13px system-ui}
  .politc-form button,.politc-source{display:inline-block;border:1px solid #493f33;padding:10px 12px;background:#342b25;color:#fff0d7;cursor:pointer;font:600 12px system-ui;text-decoration:none}
  .politc-form label{font:600 12px system-ui}
  .politc-resources{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:15px}
  .politc-source{display:flex;flex-direction:column;gap:5px}.politc-source small{font-weight:400;color:#e9d7b9}
  .politc-pendulum{width:100%;accent-color:#583e35}
  .politc-value{font:600 14px system-ui;text-align:center;padding:12px;border:1px dashed #8d7b69}
  .politc-note{font:12px/1.5 system-ui;opacity:.85}
  .calendar-crushes{margin-top:24px}
  .calendar-crush-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:12px}
  .calendar-crushes .politc-panel{background:var(--widget-bg,#f7f3eb);color:var(--widget-ink,#28231e);border:1px solid rgba(120,120,120,.26);outline:0;border-radius:12px}
  .calendar-crushes .politc-sub{text-align:left;margin:6px 0}
  .calendar-crushes .politc-season-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
  .calendar-crushes .politc-person{color:#28231e}
  .calendar-crushes .politc-person button{margin:4px}
  .calendar-crushes .politc-nomination-drawer[hidden]{display:none}
  .calendar-board > .calendar-crushes{margin-top:18px;min-width:0}
  .calendar-board > .calendar-crushes > h2{margin:0 0 12px}
  .calendar-board .calendar-crush-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;align-items:start}
  .calendar-board .calendar-crushes .politc-panel{padding:12px;min-width:0;overflow-wrap:anywhere}
  .calendar-board .calendar-crushes .politc-portraits{grid-template-columns:repeat(auto-fill,minmax(min(100%,130px),1fr));margin:10px 0 0}
  .calendar-board .calendar-crushes .politc-empty{grid-column:1/-1;margin:0}
  .calendar-board .calendar-crushes .politc-form{min-width:0}
  @media(max-width:720px){.politc-grid{grid-template-columns:1fr}}


    .module-textarea.diary-lined{font:16px/28px Georgia,serif;min-height:360px;padding:14px 20px;background-color:#f5ecdf;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 27px,#bcc3c5 27px,#bcc3c5 28px);background-origin:content-box;background-attachment:local;color:#302b28}.night-mode .module-textarea.diary-lined{background-color:#302c28;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 27px,#59544e 27px,#59544e 28px);color:#f5ecdf}
    .module-workspace[hidden]{display:none!important}
    #studioApp #boards .studio-pinterest-board-preview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:9px 0;overflow:hidden;border-radius:12px;min-height:128px}
    #studioApp #boards .studio-pinterest-board-preview button{display:block;min-width:0;height:94px;padding:0;border:0;border-radius:6px;overflow:hidden;background:#dfc9c2;box-shadow:1px 2px 0 #dc2344;cursor:pointer}
    #studioApp #boards .studio-pinterest-board-preview img{display:block;width:100%;height:100%;object-fit:cover}
    #studioApp #boards .studio-pinterest-empty{grid-column:1/-1;padding:21px 10px;font:600 12px/1.5 system-ui;color:#806d63;text-align:center}
    #studioApp #boards.has-live-pinterest-preview .studio-pinterest-board-preview{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,91px);gap:5px;max-height:187px;min-height:0;align-content:start}
    #studioApp #boards.has-live-pinterest-preview .studio-pinterest-board-preview button{height:91px!important;overflow:hidden!important}
    #studioApp #boards.has-live-pinterest-preview .studio-pinterest-board-preview button:nth-child(n+7){display:none!important}
    #studioApp #feed #biglwaFeedHero .biglwa-feed-hero-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-template-rows:minmax(0,1fr)!important;gap:7px!important;overflow:hidden!important}
    #studioApp #feed #biglwaFeedHero .biglwa-feed-hero-row{display:contents!important}
    #studioApp #feed #biglwaFeedHero .biglwa-feed-hero-grid>a,
    #studioApp #feed #biglwaFeedHero .biglwa-feed-hero-grid>.biglwa-feed-hero-empty{min-width:0;aspect-ratio:1/1;overflow:hidden}
    #studioApp #feed #biglwaFeedHero .biglwa-feed-hero-grid img{display:block;width:100%;height:100%;object-fit:cover}

    #studioApp #boards.has-live-pinterest-preview .studio-pinterest-board-preview img{width:100%!important;height:100%!important;object-fit:cover!important}
    #studioApp #boards.has-live-pinterest-preview .studio-pinterest-board-preview+.card-cta{margin-top:13px}


    #studioApp #map .studio-map-preview-slot{width:100%;min-width:0;overflow:hidden;padding:0;display:block}
    #studioApp #map .studio-map-preview-slot{position:relative!important;isolation:isolate;min-height:205px!important;border-radius:14px!important;overflow:hidden!important;background:#b2cad3!important}
    #studioApp #map .studio-map-preview-slot .studio-map-still{display:block!important;width:100%!important;height:205px!important;object-fit:cover!important;object-position:center!important;filter:saturate(1.12) contrast(1.02)!important}
    #studioApp #map .studio-map-scene{position:absolute;inset:0;z-index:2;pointer-events:none;color:#fff8e6;text-shadow:0 2px 5px #201220b8}
    #studioApp #map .studio-map-scene-title{position:absolute;top:12px;left:13px;font:700 17px/1.2 Georgia,serif;letter-spacing:.015em;padding:5px 9px;background:#44212abe;border:1px solid #ffdfc38c;border-radius:8px}
    #studioApp #map .studio-map-scene-sub{position:absolute;left:12px;bottom:13px;padding:7px 11px;border-radius:7px;background:#351b28d9;font:750 10px/1.2 system-ui,sans-serif;letter-spacing:.04em}
    #studioApp #map .studio-map-scene-pin{position:absolute;display:grid;place-items:center;width:32px;height:32px;border:2px solid #fff6dd;border-radius:9px 9px 9px 2px;background:#91314c;box-shadow:0 3px 0 #5b2037,0 4px 13px #25132377;font:750 19px/1 Georgia,serif;transform:rotate(-8deg)}
    #studioApp #map .studio-map-scene-pin--music{top:35%;left:25%}
    #studioApp #map .studio-map-scene-pin--film{top:53%;right:22%;background:#c87f36}

    #studioApp #map .studio-map-preview-slot .studio-map-still{display:block;width:100%;height:205px;max-height:205px;object-fit:cover;object-position:center;border:1px solid #a4b8ac;border-radius:14px;box-shadow:2px 3px 0 #9faf9d;pointer-events:none;user-select:none}

    #studioApp #map .studio-mini-map{display:block;width:100%;height:100%!important;min-height:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:hidden}
    #studioApp #map .studio-mini-map-caption{font:650 11px/1.4 system-ui,sans-serif;padding:5px 2px 1px;color:#6d736b}
    #studioApp #map .studio-mini-map-caption .studio-mini-map-open{display:inline-flex;padding:2px 5px;border:0;border-radius:5px;background:transparent;color:#8b3642;font:750 11px/1.3 system-ui,sans-serif;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
    #studioApp #map .studio-mini-map-caption .studio-mini-map-open:focus-visible{outline:2px solid #9f3546;outline-offset:2px}
    .studio-map-mini{position:relative;display:block;width:100%;height:143px;margin:0 0 8px;padding:0;border:1px solid #a4b6aa;border-radius:13px;overflow:hidden;cursor:pointer;background:repeating-linear-gradient(35deg,transparent 0 34px,#c8e5d5 35px 46px,transparent 47px 72px),repeating-linear-gradient(118deg,#ecf2db 0 31px,#b5d9d1 32px 39px,#eaf0dc 40px 87px);box-shadow:2px 3px 0 #9fae9b}
    .studio-map-mini:before{content:"";position:absolute;inset:-20px;background:repeating-linear-gradient(135deg,transparent 0 36px,#faf7e0d1 37px 44px,transparent 45px 89px);pointer-events:none}
    .studio-map-mini-title,.studio-map-mini-count{position:absolute;z-index:2;left:8px;padding:4px 8px;border-radius:7px;background:#f8faeadd;font:800 9px/1.2 ui-monospace,monospace;color:#295b52}
    .studio-map-mini-title{top:9px}.studio-map-mini-count{bottom:8px}
    .studio-map-preview-marker{position:absolute;z-index:3;display:grid;place-items:center;width:23px;height:23px;border:2px solid white;border-radius:50%;background:#c02f41;color:white;font:800 10px system-ui;box-shadow:0 2px 5px #283b3d66;transform:translate(-50%,-50%)}
    .studio-map-preview-empty{margin:6px 0;font:600 11px/1.3 system-ui;color:#6d7b67}


    .main.module-view>.hero,.main.module-view>.masonry,.main.module-view>.site-policy-footer{display:none!important}
    .module-workspace{position:relative;z-index:4;min-height:0;padding:30px clamp(18px,4vw,54px) 30px;background:linear-gradient(180deg,rgba(246,240,233,.94),rgba(239,231,223,.97));color:#272321}
    .module-shell{max-width:1720px;margin:0 auto}
/* A widget page used to stop at 1160px inside a much wider window, which left the Collective
   Feed reading as a narrow strip down the middle with dead space either side. The feed is the
   one page that is mostly pictures, so it is also the one that reaches closest to the edges. */
.module-workspace[data-module-key="feed"]{padding-left:clamp(10px,1.4vw,24px)!important;padding-right:clamp(10px,1.4vw,24px)!important}
.module-workspace[data-module-key="feed"] .module-shell{max-width:1920px}
    .module-top{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:26px}
    .module-back{border:1px solid #d8cec5;background:rgba(255,255,255,.68);border-radius:999px;padding:9px 14px;font:600 11px/1 system-ui;letter-spacing:.02em;color:#3a3430;cursor:pointer}
    .module-back:hover{background:#fff}
    .module-route{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#8b8179}
    .module-heading{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:end;padding-bottom:22px;border-bottom:1px solid #d9d0c8}
    .module-heading h1{margin:0;font:500 clamp(34px,6vw,66px)/.95 Georgia,serif;letter-spacing:-.04em}
    /* Calendar establishes the shared page-heading position. Feed keeps its
       wider masonry canvas, but its back button and header align precisely with
       Calendar's standard Studio gutter (including centered max-width shells). */
    .module-workspace[data-module-key="feed"]{
      --shared-heading-inset:clamp(18px,4vw,54px);
      --feed-canvas-inset:clamp(10px,1.4vw,24px);
      --feed-heading-offset:calc(var(--shared-heading-inset) - var(--feed-canvas-inset));
    }
    .module-workspace[data-module-key="feed"] :is(.module-top,.module-heading){
      width:calc(100% - var(--feed-heading-offset) - var(--feed-heading-offset));
      max-width:1720px;
      margin-left:auto;
      margin-right:auto;
      box-sizing:border-box;
    }
    .module-workspace[data-module-key="feed"] .module-heading h1{
      transform:none;
    }
    .module-heading p{max-width:700px;margin:12px 0 0;font-size:13px;line-height:1.6;color:#6e655f}
    .module-badge{align-self:start;border:1px solid #d8cec5;border-radius:999px;padding:8px 11px;font-size:9px;letter-spacing:.1em;text-transform:uppercase;background:rgba(255,255,255,.56);color:#746a64}
    .module-heading-actions{align-self:start;display:grid;justify-items:end;gap:9px;max-width:310px}
    /* Shared heading row: compact swatches inherit Archive's dimensional shadows. */
    .module-workspace:is([data-module-key="orbit"],[data-module-key="archive"],[data-module-key="feed"],[data-module-key="veve"]) .module-heading{
      grid-template-columns:minmax(180px,.76fr) minmax(0,2.5fr);gap:14px;align-items:center
    }
    .module-heading-right{display:flex;align-items:center;justify-content:flex-end;gap:9px;min-width:0}
    .module-heading-right>.module-update-preferences{flex:0 0 auto;max-width:148px}
    .module-heading-right .module-shadow-key{display:flex;flex:1 1 auto;min-width:0;max-width:100%;align-items:center;
      justify-content:flex-end;align-content:center;flex-wrap:wrap;gap:5px 10px;padding:8px 10px;
      border:1px solid rgba(105,75,82,.16);border-radius:11px;
      background:var(--widget-bg,rgba(255,250,242,.66));color:var(--widget-ink,#42363b);
      font:650 10px/1.3 system-ui}
    .module-heading-right .module-shadow-key>b{font:850 10px/1.2 ui-monospace,monospace;
      letter-spacing:.06em;white-space:nowrap;margin-right:3px}
    .module-heading-right .module-shadow-key-item{display:inline-flex;align-items:center;gap:5px;
      white-space:nowrap;font:650 10px/1.3 system-ui}
    .module-heading-right .module-shadow-key-item>i{display:inline-block;flex:none;width:11px;height:11px;
      border-radius:3px;border:1px solid rgba(92,70,76,.25);background:var(--key-color,#8f756e);
      box-shadow:3px 3px 0 var(--key-shadow,var(--key-color,#8f756e));margin-right:3px}
    .module-workspace[data-module-key="orbit"] .module-shadow-key{gap:4px 8px;padding:7px 9px}
    .module-workspace[data-module-key="orbit"] .module-shadow-key-item{font-size:9px;gap:4px}
    .module-workspace[data-module-key="orbit"] .module-shadow-key-item>i{width:9px;height:9px}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-title{display:flex;align-items:center;gap:10px}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-title h2{margin:0!important}
    .module-workspace[data-module-key="feed"] #feedComposerToggle{display:inline-grid;place-items:center;
      width:25px;height:25px;min-width:25px;border:1px solid rgba(101,69,80,.3);border-radius:50%;
      background:#fff9f2;color:#6e4050;font:750 18px/1 system-ui;cursor:pointer}
    .module-workspace[data-module-key="feed"] #feedComposerToggle:focus-visible{outline:2px solid #8c4862;outline-offset:3px}
    .module-workspace[data-module-key="feed"] #feedComposer[hidden]{display:none!important}
    .module-workspace[data-module-key="archive"] .archive-toolbar{justify-content:flex-end}
    @media(max-width:980px){
      .module-workspace:is([data-module-key="orbit"],[data-module-key="archive"],[data-module-key="feed"],[data-module-key="veve"]) .module-heading{grid-template-columns:minmax(0,1fr);align-items:start}
      .module-heading-right{justify-content:flex-start;flex-wrap:wrap}
      .module-heading-right .module-shadow-key{justify-content:flex-start}
    }

    .module-update-privacy{display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border:1px solid #d8cec5;border-radius:12px;background:rgba(255,255,255,.48);font:600 11px/1.35 system-ui;color:#625a55;cursor:pointer}
    .module-update-privacy input{flex:0 0 auto;width:15px;height:15px;margin:0;accent-color:rgb(var(--aura-rgb,216,95,109))}
    .module-heading:not(.module-heading--with-shadow){grid-template-columns:minmax(0,1fr)!important;gap:6px!important}
    .module-heading:not(.module-heading--with-shadow) .module-heading-bottom{
      display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 20px;min-width:0
    }
    .module-heading:not(.module-heading--with-shadow) .module-heading-bottom p{
      flex:1 1 380px;max-width:none;margin:0;min-width:0
    }
    .module-heading:not(.module-heading--with-shadow) .module-update-privacy{
      display:inline-flex;align-items:center;flex:0 0 auto;gap:6px;white-space:nowrap;
      padding:2px 0;background:transparent;border:0;box-shadow:none
    }

    .module-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(250px,.75fr);gap:14px;margin-top:20px}
    .module-card{border:1px solid #ddd3ca;background:rgba(255,255,255,.58);border-radius:18px;padding:18px;box-shadow:0 10px 30px rgba(55,42,34,.05)}
    .module-card.wide{grid-column:1/-1}.module-card h2{font:600 18px/1.1 Georgia,serif;margin:0 0 6px}.module-card>p{margin:0 0 14px;font-size:11px;line-height:1.55;color:#766c66}
    /* Feed composer: one readable workspace rather than a stack of import banners
       and full-width buttons. Buttons keep their intrinsic text width. */
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-card{padding:clamp(8px,1vw,12px);overflow:visible;min-height:0!important;height:auto!important}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-head{
      display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px;margin-bottom:0
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-head h2{margin:0}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-head p{
      font:500 11px/1.5 system-ui;margin:0;color:#736760;max-width:650px
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-form{display:grid;gap:12px;min-width:0}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-fields{
      display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;min-width:0
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-field{display:grid;gap:6px;min-width:0;font:700 11px/1.3 system-ui}
    .module-workspace[data-module-key="feed"] .biglwa-feed-field span{font:500 10px/1.3 system-ui;color:#80716d}
    .module-workspace[data-module-key="feed"] .biglwa-feed-field .module-input{
      width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin:0;
      font:500 12px/1.45 system-ui;padding:11px 12px;border-radius:10px;min-height:42px
    }
    .module-workspace[data-module-key="feed"] #feedComposerCaption{
      resize:vertical;min-height:62px;max-height:180px;overflow-y:auto;white-space:pre-wrap
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-actions{
      display:flex;flex-wrap:wrap;align-items:center;gap:10px;min-width:0
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-actions .module-action,
    .module-workspace[data-module-key="feed"] #feedStreamExplore{
      display:inline-flex;align-items:center;justify-content:center;
      width:auto!important;max-width:100%;min-width:0;min-height:38px;
      box-sizing:border-box;padding:10px 15px!important;line-height:1.3!important;
      text-align:center;white-space:normal;overflow-wrap:anywhere;flex:none
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-actions .biglwa-feed-publish-button{flex:0 1 auto}
    .module-workspace[data-module-key="feed"] .biglwa-feed-photo-picker{
      display:inline-flex;align-items:center;justify-content:center;gap:6px;
      min-height:38px;width:auto!important;max-width:100%;box-sizing:border-box;
      margin:0;padding:9px 14px;border:1px dashed #ac948a;border-radius:10px;
      cursor:pointer;font:700 11px/1.35 system-ui;white-space:normal
    }
    .module-workspace[data-module-key="feed"] .biglwa-feed-photo-picker>span{font-weight:500;color:#83726b}
    .module-workspace[data-module-key="feed"] .biglwa-feed-photo-picker>input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
    .module-workspace[data-module-key="feed"] .biglwa-feed-photo-picker:focus-within{outline:2px solid #a54d69;outline-offset:2px}
    .module-workspace[data-module-key="feed"] .biglwa-feed-compose-status:empty{display:none}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail{margin:0 0 12px;padding:0}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail[hidden]{display:none!important}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail .biglwa-instagram-import-status,
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail .instagram-import-status{
      margin:0!important;padding:9px 12px!important;border:1px solid #dacdc4!important;
      border-radius:10px!important;box-shadow:none!important;background:rgba(255,255,255,.36)!important
    }
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail small{font:500 11px/1.4 system-ui}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail b{font:700 11px/1.2 system-ui}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail .module-action{
      width:auto!important;max-width:100%;margin:6px 0 0;padding:8px 12px!important;min-height:32px
    }
    .module-workspace[data-module-key="feed"] #biglwaFeedThumbs{grid-column:1/-1;max-width:145px}
    @media(max-width:680px){
      .module-workspace[data-module-key="feed"] .biglwa-feed-compose-fields{grid-template-columns:1fr}
      .module-workspace[data-module-key="feed"] .biglwa-feed-compose-actions{align-items:stretch}
      .module-workspace[data-module-key="feed"] .biglwa-feed-compose-actions .module-action{flex:1 1 190px}
    }
        .module-form{display:grid;gap:8px}.module-form.two{grid-template-columns:1fr 1fr}.module-form.three{grid-template-columns:1.3fr 1fr .8fr}
    .module-input,.module-textarea,.module-select{width:100%;min-width:0;box-sizing:border-box;border:1px solid #d8cec5;background:rgba(255,255,255,.76);border-radius:11px;padding:10px 11px;font:11px/1.35 system-ui;color:#302b28;outline:none}
    .module-textarea{min-height:230px;resize:vertical;line-height:1.65}
    .module-input:focus,.module-textarea:focus,.module-select:focus{border-color:rgba(var(--aura-rgb,216,95,109),.7);box-shadow:0 0 0 3px rgba(var(--aura-rgb,216,95,109),.10)}
    .module-action{border:0;border-radius:11px;background:rgb(var(--aura-rgb,216,95,109));color:var(--aura-button-ink,#fff);padding:10px 13px;font:700 10px/1 system-ui;cursor:pointer}
    .module-action:disabled{opacity:.45;cursor:not-allowed}.module-action.secondary{background:#2a2725;color:#fff}.module-action.ghost{background:rgba(255,255,255,.65);color:#4f4742;border:1px solid #d8cec5}
    .module-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
    .module-list{display:grid;gap:8px;margin-top:12px}.module-list-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;border:1px solid #dfd6cd;background:rgba(255,255,255,.5);border-radius:13px;padding:11px 12px}.module-list-item b,.module-list-item small{display:block}.module-list-item b{font-size:11px}.module-list-item small{font-size:9px;color:#857b74;margin-top:3px}.module-list-item button{border:0;background:transparent;color:#8b7e76;font-size:10px;cursor:pointer}
    .module-status{min-height:16px;margin-top:7px;font-size:9px;color:#81766f}.module-status.ok{color:#477650}
    .module-orbit{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.module-orbit-row{position:relative;border:1px solid #ddd3ca;background:rgba(255,255,255,.52);border-radius:14px;padding:11px 11px 44px}.module-orbit-row header{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.module-orbit-row header b{font-size:11px}.module-orbit-row header span,.module-workspace .module-orbit-row header span{min-width:28px;height:26px;padding:0 7px;border-radius:999px;display:grid;place-items:center;background:#292523;color:#fff!important;font-size:8px;font-weight:800;-webkit-text-fill-color:#fff}
    /* Platform marker sits diagonally opposite the connection-status pill,
       away from titles, buttons, inputs, and profile information. */
    .module-orbit-row>.orbit-platform-badge,
    .module-workspace .module-orbit-row>.orbit-platform-badge{
      position:absolute;right:11px;bottom:10px;top:auto;left:auto;
      display:grid;place-items:center;min-width:27px;height:27px;
      width:auto;padding:0 7px;box-sizing:border-box;border-radius:999px;
      color:#fff!important;-webkit-text-fill-color:#fff!important;
      font:800 8px/1 system-ui;letter-spacing:.01em;
      pointer-events:none;z-index:1
    }
    .module-orbit-row header>.orbit-state{margin-left:auto}
    .orbit-field-label{display:block;font:700 8px/1.2 system-ui;letter-spacing:.08em;text-transform:uppercase;color:#8b8179;margin:8px 0 4px}
    /* Quick links: the same list the owner connects and a visitor clicks. Each source
       carries its own colour so a row of links is readable at a glance. */
    .orbit-quick{margin:14px 0 4px;padding:13px;border:1px solid #ddd3ca;border-radius:14px;background:rgba(255,255,255,.5)}
    .orbit-quick h3{margin:0 0 3px;font:700 11px/1.3 system-ui;letter-spacing:.04em;text-transform:uppercase;color:#6f645c}
    .orbit-quick p{margin:0 0 10px;font-size:10px;line-height:1.5;color:#8b8179}
    .orbit-quick-row{display:flex;flex-wrap:wrap;gap:9px}
    .orbit-quick-link{--accent:#8b8179;position:relative;display:flex;flex-direction:column;gap:1px;min-width:132px;padding:9px 26px 9px 11px;border-radius:12px;border:1px solid rgba(80,70,64,.16);background:#fffdf9;color:#2f2a27;text-decoration:none;box-shadow:0 2px 0 0 var(--accent),0 6px 14px -8px var(--accent);transition:transform .16s ease,box-shadow .16s ease}
    .orbit-quick-link:hover{transform:translateY(-1px);box-shadow:0 3px 0 0 var(--accent),0 10px 20px -8px var(--accent)}
    .orbit-quick-link:focus-visible{outline:3px solid #a53332;outline-offset:2px}
    .orbit-quick-link b{font:700 12px/1.3 system-ui}
    .orbit-quick-link small{font:600 10px/1.35 system-ui;color:#8b8179;overflow-wrap:anywhere}
    .orbit-quick-link i{position:absolute;right:9px;top:9px;font-style:normal;font-size:11px;color:var(--accent)}
    .orbit-quick-link.is-instagram{--accent:#f36b21}.orbit-quick-link.is-tiktok{--accent:#772dcc}.orbit-quick-link.is-pinterest{--accent:#e60023}.orbit-quick-link.is-facebook{--accent:#1877f2}.orbit-quick-link.is-youtube{--accent:#d0202f}.orbit-quick-link.is-soundcloud{--accent:#e2622a}
    .module-orbit-row.is-oauth{border-color:rgba(80,70,64,.24);background:rgba(255,255,255,.66)}
    .orbit-state{margin-left:auto;font:700 8px/1.6 system-ui;letter-spacing:.06em;text-transform:uppercase;color:#8b8179;padding:2px 7px;border-radius:999px;background:rgba(139,129,121,.14)}
    .module-orbit-row header .orbit-state+span{margin-left:6px}
    .orbit-state.is-on{color:#3f6b4a;background:rgba(63,107,74,.14)}
    .orbit-connected-card{display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;background:rgba(255,255,255,.7);border:1px solid rgba(80,70,64,.12)}
    .orbit-connected-card img{border-radius:50%;object-fit:cover;flex:0 0 auto;background:#e6dcd1}
    .orbit-connected-card span{min-width:0;flex:1}
    .orbit-connected-card b{display:block;font:700 12px/1.35 system-ui;overflow-wrap:anywhere}
    .orbit-connected-card small{display:block;font:600 10px/1.4 system-ui;color:#8b8179;overflow-wrap:anywhere}
    .orbit-hotlink{flex:0 0 auto;font:700 11px/1 system-ui;color:#a53332;text-decoration:none;padding:6px 9px;border-radius:9px;border:1px solid rgba(165,51,50,.28)}
    .orbit-hotlink:hover{background:rgba(165,51,50,.08)}
    .orbit-not-connected{margin:0;font-size:10px;color:#8b8179}
    .module-launchers{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.module-launcher{border:1px solid #ddd3ca;background:rgba(255,255,255,.58);border-radius:14px;padding:15px 12px;text-align:left;cursor:pointer}.module-launcher b{display:block;font-family:Georgia,serif;font-size:14px;margin-bottom:4px}.module-launcher small{font-size:9px;color:#81776f;line-height:1.35}
    /* Booth uses a single panel at a time, like the Sqwib editor switcher. */
    .booth-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 13px;padding:6px;border-radius:12px;background:rgba(var(--aura-rgb,216,95,109),.1);border:1px solid rgba(var(--aura-rgb,216,95,109),.21)}
    .booth-tab{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:37px;padding:7px 17px;border-radius:8px;border:1px solid rgba(104,38,59,.35);background:#fff4ec;color:#5b263c;font:700 12px/1.2 system-ui;cursor:pointer}
    .booth-tab[aria-selected="true"]{background:#68233e;color:#fff9f6;border-color:#68233e}
    .booth-tab:focus-visible{outline:3px solid #a04d71;outline-offset:2px}
    .booth-tab-soon{font:700 9px/1.1 system-ui;opacity:.83}
    .booth-content{grid-template-columns:minmax(0,1fr)!important}
    .booth-panel[hidden]{display:none!important}
    .booth-panel{min-width:0}
    @media(max-width:540px){.booth-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.booth-tab{min-width:0;padding:8px 6px;font-size:11px}}
    /* One actual camera-sized viewport for intro, camera, captures and files;
       the full-width module itself can remain spacious. */
    .photobooth-stage{position:relative;width:min(100%,700px);max-width:700px;min-height:0;max-height:460px;aspect-ratio:3/2;margin:12px auto 15px;border:1px solid #cfc3ba;border-radius:18px;overflow:hidden;background:#171514;display:grid;place-items:center}
    .video-booth-soon{position:relative;overflow:hidden}
    .video-booth-head{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    .video-booth-head h2{margin:0}
    .coming-soon-badge{border-radius:999px;padding:3px 9px;background:rgba(var(--aura-rgb,216,95,109),.14);color:#8d3a49;font:700 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap}
    body.night-mode .coming-soon-badge{color:#f0b7c1}
    /* Video Booth uses the same compact camera footprint, split into two
       equal participant windows rather than one giant full-width preview. */
    .video-booth-preview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px auto;width:min(100%,700px);max-width:700px;max-height:460px;aspect-ratio:3/2;}
    .video-booth-tile{display:grid;place-items:center;min-height:0;aspect-ratio:auto;border-radius:16px;border:1px solid #d8cec5;background:linear-gradient(160deg,#efe7e0,#ded3ca);color:#8a7f77;font:700 11px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
    body.night-mode .video-booth-tile{background:linear-gradient(160deg,#2b2724,#1d1a19);border-color:#4a423c;color:#a2968c}
    .video-booth-tile{padding:12px;min-width:0;box-sizing:border-box;gap:6px;text-align:center}
    .video-booth-profile-photo{display:grid;place-items:center;width:clamp(64px,14vw,104px);aspect-ratio:1;border-radius:50%;border:2px solid rgba(var(--aura-rgb,216,95,109),.35);background:radial-gradient(circle at 45% 40%,rgba(var(--aura-rgb,216,95,109),.35),transparent 75%);font:700 28px Georgia,serif}
     .video-booth-profile-photo{overflow:hidden}
     .video-booth-profile-photo img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}
     .video-booth-tile b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;font:700 17px/1.2 Georgia,serif;letter-spacing:normal;text-transform:none;color:inherit}
    .video-booth-tile small,.video-booth-card-note{display:block;font:700 10px/1.35 system-ui;text-transform:none;letter-spacing:normal;color:inherit;opacity:.8}
    .video-booth-card-note{font-size:9px;opacity:.66}
    @media(max-width:520px){.video-booth-preview{grid-template-columns:1fr 1fr;gap:6px}.video-booth-tile{padding:8px}}
    .video-booth-soon .module-action[disabled]{opacity:.5;cursor:not-allowed}
    .video-booth-status{font-size:9px;color:#81766f;margin:0 0 10px}
    .video-booth-checks{margin:0;padding:0;list-style:none;display:grid;gap:6px}
    .video-booth-checks li{position:relative;padding-left:22px;font-size:10px;line-height:1.5;color:#5c534c}
    .video-booth-checks li::before{content:"";position:absolute;left:0;top:2px;width:12px;height:12px;border-radius:4px;border:1px solid #c9bdb4;background:rgba(255,255,255,.6)}
    .video-booth-checks li[data-ready="1"]::before{background:#477650;border-color:#3d6444}
    .video-booth-checks li[data-ready="1"]::after{content:"";position:absolute;left:3px;top:5px;width:5px;height:2px;border-left:1.5px solid #fff;border-bottom:1.5px solid #fff;transform:rotate(-45deg)}

    /* The Studio thumbnail stays in Studio. The live Booth page is a lit mirror around
       the actual signed-in member's profile portrait, never the uploaded film thumbnail. */
    #moduleWorkspace[data-module-key="projects"] .module-heading h1,
    #studioApp #projects .card-head h2{font-family:"CS Bergamot Stitched","Bergamot Stitched",Georgia,serif!important}
    #moduleWorkspace[data-module-key="notes"] .diary-section-nav [data-diary-view] > span[aria-hidden]{display:inline-grid;place-items:center;min-width:1.1em;font-family:system-ui,sans-serif!important;font-weight:700}
    .booth-vanity{--vanity-light:.72;position:relative;isolation:isolate;width:min(100%,750px);margin:15px auto 8px;padding:18px 23px;box-sizing:border-box;background:#251719;border:2px solid #6f4e42;border-radius:22px;box-shadow:0 12px 27px rgba(36,18,25,.22)}
    .booth-vanity-lights{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden;border-radius:20px}
    .booth-vanity .vanity-bulb-column{position:absolute;top:3%;bottom:3%;width:var(--vanity-gutter,64px);display:flex;flex-direction:column;align-items:center;justify-content:space-around}
    .booth-vanity .vanity-bulb-column.left{left:0}.booth-vanity .vanity-bulb-column.right{right:0}
    .booth-vanity .vanity-bulb{display:block;flex:none;width:75%;max-width:108px;aspect-ratio:1;border-radius:50%;background:rgba(255,248,233,var(--vanity-light));box-shadow:0 0 35px rgba(255,237,205,var(--vanity-light));transition:background .16s,box-shadow .16s}
    .booth-vanity[data-lights="off"]{--vanity-light:0!important}
    .booth-vanity .photobooth-stage.has-intro{width:100%;max-width:700px;max-height:460px;aspect-ratio:3/2;margin:0 auto;border:0;border-radius:12px;background:radial-gradient(ellipse at center,#51373b 0,#261d24 75%);color:#fff7ee}
    .booth-avatar-prompt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;text-align:center;padding:18px;background:radial-gradient(circle,rgba(255,255,255,.09),transparent 69%)}
    #boothProfilePhoto{display:block!important;width:clamp(94px,19vw,172px)!important;height:clamp(94px,19vw,172px)!important;min-height:0!important;max-height:none!important;flex:none;object-fit:cover!important;border:3px solid #ebc9bd;border-radius:50%;box-shadow:0 0 0 6px rgba(255,233,215,.1)}
    #boothProfilePhoto[hidden]{display:none!important}
    #boothProfileFallback{display:grid;place-items:center;width:clamp(94px,19vw,172px);height:clamp(94px,19vw,172px);border-radius:50%;background:#523c44;border:3px solid #c8a5a0;font:56px Georgia,serif}
    .booth-avatar-prompt strong{font:600 clamp(16px,2.1vw,25px)/1.25 Georgia,serif;color:#fff6ee}
    .booth-avatar-prompt small{font:600 11px/1.5 system-ui,sans-serif;opacity:.85}
    .booth-light-controls{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;width:min(100%,750px);margin:10px auto 16px}
    .booth-light-controls label{display:flex;gap:7px;align-items:center;font:650 12px system-ui,sans-serif}
    .booth-light-controls input[type=range]{width:clamp(110px,25vw,250px);accent-color:#b83d61;cursor:pointer}
    .booth-light-controls .module-action{margin:0;min-height:31px}
    .booth-light-controls input:focus-visible,.booth-light-controls button:focus-visible{outline:3px solid #d75f78;outline-offset:2px}
    .video-booth-tile.you{position:relative;overflow:hidden}
    .video-booth-tile.you #videoBoothSelfPreview{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}
    #videoBoothSelfPreview[hidden]{display:none!important}
    .video-booth-tile.you:has(video:not([hidden])) b,.video-booth-tile.you:has(video:not([hidden])) small{position:relative;z-index:2;background:#251719bf;padding:3px 6px;border-radius:6px;color:#fff}
    .video-booth-tile.you:has(video:not([hidden])) .video-booth-profile-photo{display:none}
    @media(max-width:620px){.booth-vanity{--vanity-gutter:34px;padding:15px 34px}}

    .photobooth-stage.has-intro{min-height:0;aspect-ratio:3/2;background:#c9c0bd}
    .photobooth-stage .photobooth-intro{width:100%;height:100%;max-height:none;object-fit:cover;object-position:center;filter:contrast(1.02)}
    .photobooth-stage video,.photobooth-stage canvas,.photobooth-stage img{width:100%;height:100%;max-height:100%;object-fit:cover;display:block}
    .photobooth-stage .photo-empty{color:#ded7d0;text-align:center;font-size:12px;line-height:1.6;padding:24px}.photobooth-stage.flash:after{content:"";position:absolute;inset:0;background:white;animation:boothFlash .35s ease-out both;pointer-events:none}@keyframes boothFlash{0%{opacity:1}100%{opacity:0}}
    .photo-strip{display:grid;grid-template-columns:repeat(4,minmax(80px,1fr));gap:8px;margin-top:12px}.photo-strip figure{margin:0;position:relative;border-radius:12px;overflow:hidden;aspect-ratio:4/3;background:#ddd}.photo-strip img{width:100%;height:100%;object-fit:cover}.photo-strip a{position:absolute;right:6px;bottom:6px;border-radius:999px;background:rgba(20,18,17,.76);color:#fff;text-decoration:none;font:700 8px/1 system-ui;padding:6px 7px}
    /* Booth reference artwork and aperture-aligned photos are styled only in
       studio-uploaded-thumbnails-20261110.css, so the crop geometry has one source. */
    #studioApp .biglwa-instagram-feed-preview{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:10px 0 12px;padding:0;background:transparent;min-height:0}
    #studioApp .biglwa-instagram-preview-tile{display:block;min-width:0;padding:0;border:0;border-radius:10px;overflow:hidden;background:#f36b21;cursor:pointer;aspect-ratio:1/1}
    #studioApp .biglwa-instagram-preview-tile img{display:block;width:100%;height:100%;object-fit:cover;border-radius:10px}
    #studioApp .biglwa-instagram-preview-tile:hover{transform:translateY(-1px);filter:brightness(1.03)}
    .module-workspace[data-module-key="archive"] .instagram-archive-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:16px}
    /* The Tools page opens with the drop area rather than a grid of separate tool cards,
       because the file you bring decides which conversions get offered. */
    .tool-intake{margin:0 0 18px}
    .tool-drop{display:flex;flex-direction:column;align-items:center;gap:8px;padding:44px 24px;border:2px dashed rgba(var(--aura-rgb,216,95,109),.34);border-radius:var(--widget-radius,16px);background:var(--widget-bg,rgba(250,247,241,.84));text-align:center;cursor:pointer;transition:border-color .16s ease,background .16s ease,transform .16s ease}
    .tool-drop:hover,.tool-drop:focus-visible{border-color:rgba(var(--aura-rgb,216,95,109),.7)}
    .tool-drop.is-over{border-color:var(--aura,#d95f6d);background:rgba(var(--aura-rgb,216,95,109),.1);transform:scale(1.005)}
    .tool-drop strong{font-family:"CS Bergamot Stitched",Georgia,serif;font-size:26px;font-weight:400;text-transform:lowercase;color:var(--widget-ink,#272321)}
    .tool-drop span{font:600 12px/1.5 system-ui;color:#8a7a6c}
    .tool-drop em{font:500 11px/1.5 system-ui;font-style:normal;color:#a1958a;max-width:52ch}
    .tool-status{margin-top:10px;font:600 11px/1.5 system-ui;color:#6b5f57}
    .tool-progress{position:relative;margin-top:8px;height:8px;border-radius:999px;background:rgba(var(--aura-rgb,216,95,109),.16);overflow:hidden}
    .tool-progress span{position:absolute;inset:0 auto 0 0;width:0;border-radius:999px;background:var(--aura,#d95f6d);transition:width .25s ease}
    .tool-progress em{position:absolute;left:0;top:11px;font:600 10px/1.4 system-ui;font-style:normal;color:#8a7a6c}
    .tool-facts{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
    .tool-facts span{padding:3px 10px;border-radius:999px;background:rgba(var(--aura-rgb,216,95,109),.1);font:700 10px/1.6 system-ui;color:#6b5f57}
    .tool-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
    .tool-note{margin:8px 0 0;font:500 11px/1.6 system-ui;color:#8a7a6c}
    .tool-group h3{margin:18px 0 0}
    .tool-done{display:flex;flex-direction:column;gap:2px;margin:12px 0 0;padding:12px 14px;border-radius:var(--widget-radius,14px);background:rgba(var(--aura-rgb,216,95,109),.09);border:1px solid rgba(var(--aura-rgb,216,95,109),.2)}
    .tool-done b{font:700 12px/1.5 system-ui;color:#3a332f}
    .tool-done span{font:600 11px/1.5 system-ui;color:#8a7a6c}
    .tool-directory,.tool-links{margin-top:18px}
    .tool-directory-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}
    .tool-directory-item{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:var(--widget-radius,14px);background:rgba(var(--aura-rgb,216,95,109),.07);border:1px solid rgba(var(--aura-rgb,216,95,109),.16);text-decoration:none}
    .tool-directory-item b{font:700 12px/1.5 system-ui;color:#3a332f}
    .tool-directory-item span{font:500 11px/1.5 system-ui;color:#8a7a6c}
    .tool-directory-item:hover{border-color:rgba(var(--aura-rgb,216,95,109),.44)}
    @media(max-width:900px){.tool-directory-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:560px){.tool-directory-grid{grid-template-columns:1fr}.tool-drop{padding:32px 16px}}

    /* Archive uses the same visual language as Collective Feed: source-coloured rims,
       a Live switch that keeps its colour when the picture above it goes grey, and a wall
       that stays in columns. Cards from every source are kept in their own source block,
       so the Archive is not an Instagram-only shelf. */
.module-workspace[data-module-key="archive"] .archive-wall-shell{display:block!important;padding:0!important;margin-top:18px}
    .module-workspace[data-module-key="archive"] .archive-page-list{display:block!important;margin:0!important}
    /* A stale cached render used to paint the cards flat straight under the list, which the
       block display above forced into one long vertical column. If a card is ever a direct
       child again, it should sit in the same responsive wall as the grouped grid below. */
    .module-workspace[data-module-key="archive"] .archive-page-list:not(:has(.archive-source-group)){display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;align-items:start;min-width:0}
    @media(max-width:1180px){.module-workspace[data-module-key="archive"] .archive-page-list:not(:has(.archive-source-group)){grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:820px){.module-workspace[data-module-key="archive"] .archive-page-list:not(:has(.archive-source-group)){grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:520px){.module-workspace[data-module-key="archive"] .archive-page-list:not(:has(.archive-source-group)){grid-template-columns:1fr}}
    .module-workspace[data-module-key="archive"] .archive-source-group{margin:0 0 26px}
    .module-workspace[data-module-key="archive"] .archive-app-compartment{border:1px solid rgba(105,74,81,.22);border-radius:14px;padding:10px 12px;background:rgba(255,250,244,.4);margin:0 0 12px}
    .module-workspace[data-module-key="archive"] .archive-app-compartment>.archive-group-head{display:flex!important;align-items:center;gap:10px;cursor:pointer;padding:10px 8px;margin:0!important;list-style:none;border-radius:8px;font:700 16px/1.3 Georgia,serif}
    .module-workspace[data-module-key="archive"] .archive-app-compartment>.archive-group-head::-webkit-details-marker{display:none}
    .module-workspace[data-module-key="archive"] .archive-app-compartment .archive-group-head strong{flex:0 0 auto}
    .module-workspace[data-module-key="archive"] .archive-app-compartment .archive-group-count{font:650 11px system-ui;margin-left:auto}
    .module-workspace[data-module-key="archive"] .archive-app-compartment .archive-app-expand{font:900 20px system-ui;transition:transform .16s}
    .module-workspace[data-module-key="archive"] .archive-app-compartment[open] .archive-app-expand{transform:rotate(180deg)}
    .module-workspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{padding:10px 4px 12px}
    .module-workspace[data-module-key="archive"] .archive-app-compartment[data-archive-app="pinterest"]{border-color:#e6002350}
    .module-workspace[data-module-key="archive"] .archive-app-compartment[data-archive-app="instagram"]{border-color:#b54c9650}
    .module-workspace[data-module-key="archive"] .archive-app-compartment[data-archive-app="facebook"]{border-color:#276cb450}
    .module-workspace[data-module-key="archive"] .archive-app-compartment[data-archive-app="tiktok"]{border-color:#6b539650}
    @media(prefers-reduced-motion:reduce){.module-workspace[data-module-key="archive"] .archive-app-expand{transition:none}}

    .module-workspace[data-module-key="archive"] .archive-source-group{display:block;width:100%;min-width:0;grid-column:1/-1;clear:both}
    .module-workspace[data-module-key="archive"] .instagram-archive-grid{width:100%;min-width:0;max-width:none;grid-auto-flow:row;justify-content:stretch}
    .module-workspace[data-module-key="archive"] .instagram-archive-grid>.instagram-archive-card{width:100%;min-width:0;max-width:none}

    .module-workspace[data-module-key="archive"] .archive-group-head{display:flex;align-items:baseline;gap:10px;margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid rgba(80,70,64,.14);font:700 12px/1.3 system-ui;color:#3a332f}
    .module-workspace[data-module-key="archive"] .archive-group-head em{font:700 9px/1.4 system-ui;font-style:normal;letter-spacing:.06em;text-transform:uppercase;color:#8a7a6c}
    .module-workspace[data-module-key="archive"] .archive-group-head .archive-group-repeats{color:#a8410f;background:rgba(168,65,15,.12);padding:2px 8px;border-radius:999px}
    .module-workspace[data-module-key="archive"] .instagram-archive-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;align-items:start;min-width:0}
    @media(max-width:1180px){.module-workspace[data-module-key="archive"] .instagram-archive-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:820px){.module-workspace[data-module-key="archive"] .instagram-archive-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:520px){.module-workspace[data-module-key="archive"] .instagram-archive-grid{grid-template-columns:1fr}}
    /* Boards-density Archive: fixed columns instead of auto-fit. Two stored
       photos should remain two small tiles, not stretch into two huge panels. */
    #studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{
      display:grid!important;grid-template-columns:repeat(8,minmax(0,1fr))!important;
      gap:10px!important;align-items:start!important;justify-content:stretch!important
    }
    #studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid>.instagram-archive-card{
      width:100%!important;min-width:0!important;max-width:none!important
    }
    @media(max-width:1600px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(7,minmax(0,1fr))!important}}
    @media(max-width:1360px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(6,minmax(0,1fr))!important}}
    @media(max-width:1130px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important}}
    @media(max-width:920px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important}}
    @media(max-width:700px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important}}
    @media(max-width:465px){#studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment>.instagram-archive-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}}
    /* Preserve one-card/one-post interaction, and shrink overlays with the tiles. */
    #studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment .archive-media-meta{padding:5px 6px!important}
    #studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment .archive-media-meta small{
      max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap
    }
    #studioApp #moduleWorkspace[data-module-key="archive"] .archive-app-compartment .archive-live{
      gap:4px!important;padding:5px 6px!important
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-card{
      --feed-card-rim:#a52a0c;position:relative;min-width:0;overflow:hidden;
      border:1px solid rgba(var(--aura-rgb,216,95,109),.2);border-radius:11px;background:rgba(var(--aura-rgb,216,95,109),.09);
      box-shadow:3px 3px 0 var(--feed-card-rim,#a52a0c),0 12px 26px -18px rgba(var(--aura-rgb,216,95,109),.8);
      transition:filter .2s ease,background .2s ease,border-color .2s ease,box-shadow .2s ease;
      content-visibility:visible;contain-intrinsic-size:auto
    }
    /* Every stored card keeps the rim and colour of its own source whether it is on the
       Collective Feed or not, so a card is recognised as the same one that hangs on the wall.
       Only a card switched off is greyed, and then only its picture. */
.module-workspace[data-module-key="archive"] .instagram-archive-card.is-collective,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-live,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-archived{background:rgba(var(--aura-rgb,216,95,109),.09)!important;border-color:rgba(var(--aura-rgb,216,95,109),.2)!important;box-shadow:3px 3px 0 var(--feed-card-rim,#a52a0c)!important;filter:none;opacity:1}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-off .instagram-archive-media,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-archived .instagram-archive-media{filter:grayscale(1);opacity:.7}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-off .instagram-archive-piece,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-archived .instagram-archive-piece{background:#c7c7c7!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-off .instagram-archive-strip,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-archived .instagram-archive-strip{background:#c7c7c7;border-bottom-color:#b9b9b9}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-pending-delete{background:#d96c67!important;border-color:#bd3f47!important;box-shadow:3px 3px 0 #9e3636!important;filter:none!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip{height:15px;padding:1px 4px;display:flex;align-items:center;gap:3px;background:rgba(var(--aura-rgb,216,95,109),.17);border-bottom:1px solid rgba(var(--aura-rgb,216,95,109),.18);position:relative;z-index:8}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 7px/11px system-ui;color:rgba(75,45,20,.78)}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip i{width:8px;height:8px;flex:0 0 8px;border-radius:50%;display:block}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip i:nth-last-child(3){background:#bd3f47}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip i:nth-last-child(2){background:#d1ad2f}
    .module-workspace[data-module-key="archive"] .instagram-archive-strip i:nth-last-child(1){background:#4e8f61}
    .module-workspace[data-module-key="archive"] .archive-browser-actions{display:flex;align-items:center;gap:3px;margin-left:auto}
    .module-workspace[data-module-key="archive"] .archive-browser-actions button{
      width:19px!important;height:18px!important;min-width:19px!important;padding:0!important;
      display:grid!important;place-items:center!important;border:1px solid #b8a99d!important;
      border-radius:4px!important;background:#faf1e7!important;color:#593e35!important;
      font:800 13px/1 system-ui!important;cursor:pointer;box-shadow:none!important
    }
    .module-workspace[data-module-key="archive"] .archive-browser-actions button:hover,
    .module-workspace[data-module-key="archive"] .archive-browser-actions button:focus-visible{
      border-color:var(--feed-card-rim)!important;outline:1px solid var(--feed-card-rim)!important
    }
    .module-workspace[data-module-key="archive"] .archive-browser-actions button:disabled{opacity:.48;cursor:default}
    .module-workspace[data-module-key="archive"] .instagram-archive-media{display:grid;gap:1px;background:#c7c7c7}
    /* A four-piece carousel is laid out as a 2x2 tile instead of one tower, and every piece
       sits in a fixed frame, so a tall photo or a tall frame can never stretch one card into
       a whole page and swallow its row. Same bounding idea as the feed slides. */
    /* Match the Collective Feed: one media frame per card, never a stack of
       tall imported images that grows the wall down the page. */
    .module-workspace[data-module-key="archive"] .instagram-archive-media{position:relative;display:block!important;overflow:hidden;min-width:0}
    .module-workspace[data-module-key="archive"] .instagram-archive-piece{aspect-ratio:4/5;min-height:0!important;max-height:none!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-piece img,
    .module-workspace[data-module-key="archive"] .instagram-archive-piece video{object-fit:contain;background:#f3e9df}
    .module-workspace[data-module-key="archive"] .archive-carousel-actions{position:absolute;left:7px;right:7px;top:50%;transform:translateY(-50%);display:flex;justify-content:space-between;pointer-events:none;z-index:4}
    .module-workspace[data-module-key="archive"] .archive-carousel-actions button{pointer-events:auto;width:28px;min-width:28px;height:32px;background:rgba(33,25,22,.72);border:1px solid rgba(255,255,255,.8);border-radius:9px;color:white;cursor:pointer;font:900 21px/1 system-ui;display:grid;place-items:center;box-shadow:0 2px 9px rgba(0,0,0,.2)}
    .module-workspace[data-module-key="archive"] .archive-carousel-actions button:hover,
    .module-workspace[data-module-key="archive"] .archive-carousel-actions button:focus-visible{background:#a8372d;outline:2px solid #fff}
    .module-workspace[data-module-key="archive"] .instagram-archive-card{content-visibility:visible;contain-intrinsic-size:auto}
    .module-workspace[data-module-key="archive"] .instagram-archive-media.is-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
    .module-workspace[data-module-key="archive"] .instagram-archive-piece{position:relative;min-width:0;overflow:hidden;background:#f28c28;aspect-ratio:5/6;min-height:112px;max-height:430px}
    .module-workspace[data-module-key="archive"] .instagram-archive-media.is-tiles .instagram-archive-piece{aspect-ratio:1/1;max-height:390px}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-collective .instagram-archive-piece{background:#c7c7c7!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-pending-delete .instagram-archive-piece{background:#d96c67!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-piece img,.module-workspace[data-module-key="archive"] .instagram-archive-piece video{
      display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:inherit
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-piece>span{position:absolute;right:7px;bottom:7px;padding:3px 5px;border-radius:999px;background:rgba(30,20,15,.7);color:#fff;font:800 7px/1 system-ui}
    .module-workspace[data-module-key="archive"] .archive-media-meta{padding:7px 8px;background:#f1e9e1;border-top:1px solid rgba(80,70,64,.12)}
    .module-workspace[data-module-key="archive"] .archive-media-meta span{display:block;font:700 9px/1.35 system-ui;color:#3a332f}
    .module-workspace[data-module-key="archive"] .archive-media-meta small{display:block;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#8a7a6c;font:600 8px/1.35 system-ui}
    .module-workspace[data-module-key="archive"] .archive-state-line{display:block;margin-top:5px;font:800 7px/1.35 system-ui;letter-spacing:.03em;text-transform:uppercase;color:#3f6b4a}
    .module-workspace[data-module-key="archive"] .archive-delete-warning{color:#bd3f47}
    .module-workspace[data-module-key="archive"] .archive-pending-note{position:relative;z-index:3;padding:6px 8px;background:#d96c67;color:#fff;font:700 8px/1.4 system-ui}
    /* Every Manage button in the Archive opens this popup, so Instagram is not the only
       connection that can be reached from it. It reuses the Orbit page's row classes. */
    .biglwa-popup-backdrop{position:fixed;inset:0;z-index:900;display:grid;place-items:center;padding:18px;background:rgba(48,38,33,.44);backdrop-filter:blur(3px)}
    .biglwa-popup{width:min(600px,96vw);max-height:86vh;overflow:auto;border:1px solid #ddd4ca;border-radius:18px;background:#fffaf3;box-shadow:3px 3px 0 rgba(80,70,64,.28),0 20px 44px -22px rgba(0,0,0,.4);padding:18px 20px}
    .biglwa-popup>header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
    .biglwa-popup h2{margin:0;font:700 15px/1.2 system-ui;color:#2f2a27}
    .biglwa-popup p{margin:4px 0 0;font:500 10px/1.45 system-ui;color:#81766f}
    .biglwa-popup-close{width:26px;height:26px;flex:0 0 26px;border:0;border-radius:50%;background:#f1e9e1;color:#5a4f48;font:700 15px/1 system-ui;cursor:pointer}
    .biglwa-popup-rows{display:grid;gap:10px}
    /* The source filter chips sit under the toolbar and say which sources feed the cards. */
    .archive-filter-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px}
    .archive-filter-chip{border:1px solid #ddd3ca;background:rgba(255,255,255,.6);border-radius:999px;padding:5px 11px;font:700 9px/1 system-ui;color:#5c534c;cursor:pointer}
    .archive-filter-chip.is-on{background:rgba(var(--aura-rgb,216,95,109),.16);border-color:rgba(var(--aura-rgb,216,95,109),.5);color:#8d3a49}
    .archive-dupes{display:flex;align-items:center;gap:6px;margin-left:auto;font:700 9px/1.2 system-ui;color:#5c534c;cursor:pointer}
    .archive-dupes input{accent-color:#a52a0c;width:14px;height:14px}
    /* The Live switch sits at the bottom of the card and is the one thing that keeps its
       colour when the picture above it has gone grey, so it can be turned back on. */
    .module-workspace[data-module-key="archive"] .archive-live{position:relative;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 8px;background:#efe7df;border-top:1px solid rgba(var(--aura-rgb,216,95,109),.18);cursor:pointer}
    .module-workspace[data-module-key="archive"] .archive-live input{position:absolute;opacity:0;width:1px;height:1px}
    .module-workspace[data-module-key="archive"] .archive-live-track{position:relative;width:26px;height:15px;flex:0 0 26px;border-radius:999px;background:#c0b7ae;transition:background .18s ease}
    .module-workspace[data-module-key="archive"] .archive-live-track i{position:absolute;top:2px;left:2px;width:11px;height:11px;border-radius:50%;background:#fff;transition:transform .18s ease}
    .module-workspace[data-module-key="archive"] .archive-live input:checked+.archive-live-track{background:rgb(var(--aura-rgb,216,95,109))}
    .module-workspace[data-module-key="archive"] .archive-live input:checked+.archive-live-track i{transform:translateX(11px)}
    .module-workspace[data-module-key="archive"] .archive-live b{font:800 9px/1.3 system-ui;color:#3a332f;letter-spacing:.02em;text-transform:uppercase}
    .module-workspace[data-module-key="archive"] .archive-live em{flex:1 1 100%;font:600 9px/1.3 system-ui;font-style:normal;color:#8a7a6c}
    .module-workspace[data-module-key="archive"] .archive-live.is-locked{cursor:default}
    .module-workspace[data-module-key="archive"] .archive-live.is-locked .archive-live-track{background:#d3cbc4}
    .module-workspace[data-module-key="archive"] .archive-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 12px}
    .module-workspace[data-module-key="archive"] .archive-toolbar-copy{min-width:0}
    .module-workspace[data-module-key="archive"] .archive-toolbar-copy h2{margin:0 0 4px}
    .module-workspace[data-module-key="archive"] .archive-toolbar-copy p{margin:0;max-width:720px}
    .module-workspace[data-module-key="archive"] .archive-toolbar-actions{display:flex;gap:7px;flex-wrap:wrap}
    .module-workspace[data-module-key="archive"] .archive-legend{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0 0 14px;font:600 9px/1.4 system-ui;color:#6f645c}
    .module-workspace[data-module-key="archive"] .archive-legend i{width:13px;height:13px;border-radius:4px;display:inline-block;border:1px solid rgba(80,70,64,.18)}
    .module-workspace[data-module-key="archive"] .archive-legend i.is-live{background:#f28c28}
    .module-workspace[data-module-key="archive"] .archive-legend i.is-archived{background:#c7c7c7;margin-left:8px}
    
    /* Crop photos to the card (never letterbox), but size each frame from its
       photograph's aspect ratio to preserve composition where possible. */
    .module-workspace[data-module-key="archive"] .instagram-archive-piece{
      aspect-ratio:var(--archive-photo-ratio,4/5)!important;
      height:auto!important;min-height:0!important;max-height:none!important;
      background:transparent!important
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-media{
      background:transparent!important;overflow:hidden!important
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-piece img,
    .module-workspace[data-module-key="archive"] .instagram-archive-piece video{
      width:100%!important;height:100%!important;object-fit:cover!important;
      object-position:center!important;background:transparent!important
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-strip i{display:none!important}
    .module-workspace[data-module-key="archive"] .archive-color-guide{
      display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:6px 0 22px;
      padding:13px 16px;border:1px solid #d3bdb0;border-radius:12px;
      background:rgba(255,250,242,.66);font:650 11px/1.45 system-ui;color:#594b43
    }
    .module-workspace[data-module-key="archive"] .archive-color-guide>b{
      font:850 10px/1.3 ui-monospace,monospace;color:#443630;letter-spacing:.075em
    }
    .module-workspace[data-module-key="archive"] .archive-color-guide-item{
      display:inline-flex;align-items:center;gap:9px;white-space:nowrap
    }
    .module-workspace[data-module-key="archive"] .archive-color-guide-item>i{
      display:inline-block;flex:0 0 13px;width:13px;height:13px;border:1px solid #fff5ed;
      border-radius:4px;background:#d7c8b5;box-shadow:2px 3px 0 #9b8075
    }
    .module-workspace[data-module-key="archive"] .archive-key-instagram{
      background:#f36b21!important;box-shadow:2px 3px 0 #f36b21,4px 5px 0 #ffad52!important
    }
    .module-workspace[data-module-key="archive"] .archive-key-pinterest{
      background:#e60023!important;box-shadow:2px 3px 0 #e60023,4px 5px 0 #ae0026!important
    }
    .module-workspace[data-module-key="archive"] .archive-key-facebook{
      background:#1658be!important;box-shadow:2px 3px 0 #1658be!important
    }
    .module-workspace[data-module-key="archive"] .archive-key-tiktok{
      background:#772dcc!important;box-shadow:2px 3px 0 #772dcc,4px 5px 0 #b77cff!important
    }
    .module-workspace[data-module-key="archive"] .archive-key-youtube{background:#fff1ec!important;box-shadow:2px 3px 0 #fff1ec,4px 5px 0 #e66e7e!important;border:1px solid #e66e7e}
    .module-workspace[data-module-key="archive"] .archive-key-snapchat{background:#ffda00!important;box-shadow:2px 3px 0 #ffda00!important}
    .module-workspace[data-module-key="archive"] .archive-key-tumblr{background:#1b304b!important;box-shadow:2px 3px 0 #1b304b!important}
    .module-workspace[data-module-key="archive"] .archive-key-x{background:#0e0e0e!important;box-shadow:2px 3px 0 #0e0e0e!important}
    .module-workspace[data-module-key="veve"] .veve-origin-legend{display:flex;align-items:center;flex-wrap:wrap;gap:7px 10px;padding:8px 11px;margin:3px 0 10px;background:var(--widget-bg,#faf5f0);border:1px solid rgba(105,75,82,.16);border-radius:11px;color:var(--widget-ink,#42363b);font:650 10px/1.45 system-ui}
    .module-workspace[data-module-key="veve"] .veve-origin-legend>b{font-size:9px;letter-spacing:.07em}
    .module-workspace[data-module-key="veve"] .veve-origin-key-item{display:inline-flex;align-items:center;gap:5px}
    .module-workspace[data-module-key="veve"] .veve-origin-key-item>i{width:10px;height:10px;border:1px solid rgba(87,61,68,.4);border-radius:3px;box-shadow:1px 2px 0 rgba(88,62,68,.28)}
    /* Orbit starts the shared compact SHADOW KEY used by Veve: matching
       colors, labels and square color chips. No large second legend panel. */
    .module-workspace[data-module-key="orbit"] .orbit-shadow-legend{
      display:flex;align-items:center;flex-wrap:wrap;gap:7px 10px;
      padding:8px 11px;margin:3px 0 10px;
      background:var(--widget-bg,#faf5f0);
      border:1px solid rgba(105,75,82,.16);border-radius:11px;
      color:var(--widget-ink,#42363b);font:650 10px/1.45 system-ui;
    }
    .module-workspace[data-module-key="orbit"] .orbit-shadow-legend>b{
      font-size:9px;letter-spacing:.07em
    }
    .module-workspace[data-module-key="orbit"] .orbit-shadow-key-item{
      display:inline-flex;align-items:center;gap:5px;white-space:nowrap
    }
    .module-workspace[data-module-key="orbit"] .orbit-shadow-key-item>i{
      display:inline-block;flex:0 0 10px;width:10px;height:10px;
      border:1px solid rgba(87,61,68,.4);border-radius:3px;
      box-shadow:1px 2px 0 rgba(88,62,68,.28)
    }

    .module-workspace[data-module-key="archive"] .archive-key-other{
      background:#8f756e!important;box-shadow:2px 3px 0 #96736c!important
    }
    .module-workspace[data-module-key="archive"] .archive-color-guide small{
      flex-basis:100%;color:#816d63;font:600 10px/1.45 system-ui
    }
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-off .instagram-archive-piece,
    .module-workspace[data-module-key="archive"] .instagram-archive-card.is-archived .instagram-archive-piece{
      background:transparent!important
    }
    .module-workspace[data-module-key="archive"] .archive-empty{
      padding:42px 24px;border:1px dashed #d8cec5;border-radius:14px;text-align:center;color:#81766f
    }
    .module-workspace[data-module-key="archive"] .archive-visibility-card{display:grid;gap:10px}
    .module-workspace[data-module-key="archive"] .archive-visibility-row label{display:grid;gap:5px;font:700 9px/1.2 system-ui}
    .module-workspace[data-module-key="archive"] .archive-friend-add{display:flex;gap:7px}
    .module-workspace[data-module-key="archive"] .archive-friend-add .module-input{flex:1}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-instagram:not(.is-pending-delete){--feed-card-rim:#f36b21;box-shadow:3px 3px 0 #f36b21,7px 7px 0 -2px #ffad52,0 14px 28px -13px #bd430b!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-tiktok{--feed-card-rim:#772dcc}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-facebook{--feed-card-rim:#1877f2}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-pinterest:not(.is-pending-delete){--feed-card-rim:#e60023;box-shadow:3px 3px 0 #e60023,6px 6px 0 -2px #ff5269,0 14px 26px -14px #ae0026!important}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-youtube{--feed-card-rim:#fff1ec}
    .module-workspace[data-module-key="archive"] .instagram-archive-card.archive-src-soundcloud{--feed-card-rim:#e2622a}

    #studioApp #archive .archive-photo-preview{position:relative;display:block;width:100%;aspect-ratio:4/3;margin:10px 0 12px;padding:0;overflow:hidden;border:1px solid rgba(121,101,88,.22);border-radius:14px;background:#e9e1d9;box-shadow:0 6px 16px rgba(65,43,34,.10);cursor:pointer}
    /* Keep the landscape orientation of the reference polaroid. With a rotated
       image the CSS width must equal the frame height, and vice versa.
       Cover and a modest zoom remove excess empty mat without distortion. */
    #studioApp #archive .archive-photo-preview img{display:block;position:absolute;left:50%;top:50%;width:75%;height:133.334%;max-width:none;max-height:none;object-fit:cover;object-position:center;transform:translate(-50%,-50%) rotate(90deg) scale(1.28);transform-origin:center;filter:saturate(.96) contrast(1.01)}
    #studioApp #archive .archive-photo-preview::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.26)}
    #studioApp #archive .archive-photo-preview.archive-preview-load-failed::before{content:"Archive preview";position:absolute;inset:0;display:grid;place-items:center;color:#7d6f66;font:700 12px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.04em}
    #studioApp #notes .note-paper.has-saved-writing{display:flex!important;align-items:flex-start!important;justify-content:flex-start!important}
    #studioApp #notes .note-paper .studio-writing-preview-text{position:relative;z-index:2;display:-webkit-box!important;max-width:100%;margin:0!important;padding:0 0 22px!important;overflow:hidden!important;-webkit-box-orient:vertical;-webkit-line-clamp:4;color:#3c3021!important;font:600 17px/1.45 "Comic Sans MS","Bradley Hand","Segoe Print",cursive!important;white-space:pre-wrap;overflow-wrap:anywhere}
    #studioApp #notes .note-paper .studio-writing-preview-meta{position:absolute;right:22px;bottom:15px;z-index:3;margin:0!important;color:#765f35;font:800 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
    #studioApp #diary .diary-page{position:relative;isolation:isolate}
    #studioApp #notes .studio-private-writing,
    #studioApp #diary .studio-private-writing,
    #studioApp #diary .studio-public-journal-heading{display:block;position:relative;z-index:4;padding:15px;color:#5f4237;background:#f8eddfb5;font:800 12px/1.45 Georgia,serif}
    #studioApp #diary .studio-public-journal-excerpt{position:relative;z-index:4;text-align:left;padding:8px 20px;margin:0;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;font:600 12px/1.65 Georgia,serif;color:#3e342e}
    #studioApp #diary .studio-diary-preview small{display:block;margin:0 0 6px;font:800 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6d67}
    #studioApp #diary .studio-diary-preview p{display:-webkit-box;margin:0;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:5;white-space:pre-wrap;overflow-wrap:anywhere;font:600 14px/28px Georgia,"Times New Roman",serif}
    .calendar-shell{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(260px,.7fr);gap:14px;margin-top:20px}.calendar-board{border:1px solid #ddd3ca;background:rgba(255,255,255,.58);border-radius:18px;padding:16px}.calendar-toolbar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.calendar-toolbar h2{margin:0;font:600 20px Georgia,serif}.calendar-weekdays,.calendar-days{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.calendar-weekdays span{text-align:center;font:700 8px/1.2 system-ui;text-transform:uppercase;letter-spacing:.08em;color:#8b8179;padding:7px 2px}.calendar-day{position:relative;min-height:88px;border:1px solid #e0d7cf;border-radius:11px;background:rgba(255,255,255,.5);padding:7px;text-align:left;cursor:pointer;color:inherit}.calendar-day.other{opacity:.35}.calendar-day.today{box-shadow:inset 0 0 0 2px rgba(var(--aura-rgb,216,95,109),.55)}.calendar-day.selected{background:rgba(var(--aura-rgb,216,95,109),.12);border-color:rgba(var(--aura-rgb,216,95,109),.55)}.calendar-day-num{font:700 10px system-ui}.calendar-event-chip{display:block;margin-top:5px;padding:4px 5px;border-radius:7px;background:#eee1dc;font:700 8px/1.25 system-ui;white-space:normal;overflow-wrap:anywhere;line-height:1.25;max-height:2.6em;overflow:hidden}.calendar-event-chip-label{display:block}.calendar-mini{margin:11px 0 10px;padding:10px;border:1px solid rgba(117,92,79,.16);border-radius:12px;background:rgba(255,255,255,.26)}.calendar-mini-head{display:flex;justify-content:space-between;font:700 9px system-ui;margin-bottom:7px}.calendar-mini-weekdays,.calendar-mini-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.calendar-mini-weekdays span{padding:2px 0;text-align:center;color:#8b8179;font:800 7px/1 system-ui;text-transform:uppercase}.calendar-mini-grid span{display:grid;place-items:center;min-height:24px;border-radius:6px;font:8px system-ui;background:rgba(255,255,255,.45)}.calendar-mini-grid .today{background:rgba(var(--aura-rgb,216,95,109),.18);box-shadow:inset 0 0 0 1px rgba(var(--aura-rgb,216,95,109),.5);font-weight:800}
    .dyk-game{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:14px;margin-top:20px}.dyk-card{min-height:360px;border:1px solid #ddd3ca;background:rgba(255,255,255,.62);border-radius:24px;padding:28px;display:flex;flex-direction:column;justify-content:space-between}.dyk-kicker{font:700 9px system-ui;text-transform:uppercase;letter-spacing:.12em;color:#8b8179}.dyk-question{font:500 clamp(25px,4vw,42px)/1.08 Georgia,serif;margin:16px 0 24px}.dyk-options{display:grid;gap:8px}.dyk-option{border:1px solid #d9d0c7;background:rgba(255,255,255,.72);border-radius:12px;padding:12px 13px;text-align:left;font:600 11px system-ui;cursor:pointer}.dyk-option.correct{background:#edf6ee;border-color:#7ea787}.dyk-option.wrong{background:#f8eaea;border-color:#b98080}.dyk-option:disabled{cursor:default}.dyk-source{margin-top:13px;font-size:9px;line-height:1.5;color:#7b716a}.dyk-source a{color:inherit}.dyk-score{font:500 48px/1 Georgia,serif;margin:10px 0}.dyk-side small{font-size:9px;color:#847a73}
    .module-map{height:520px;border-radius:17px;overflow:hidden;border:1px solid #d6cbc2;background:#ddd}.map-coordinate{font:9px/1.5 ui-monospace,SFMono-Regular,monospace;color:#80756e;margin:7px 0}.map-pin-list{max-height:360px;overflow:auto}.studio-map-card{min-height:170px}.studio-map-preview-slot{margin:10px 0}.studio-map-visual{height:78px;border:1px solid #d8cec5;border-radius:12px;background:radial-gradient(circle at 30% 55%,rgba(var(--aura-rgb,216,95,109),.35) 0 4px,transparent 5px),radial-gradient(circle at 67% 32%,#202020 0 3px,transparent 4px),linear-gradient(35deg,transparent 48%,rgba(80,70,62,.14) 49% 51%,transparent 52%),linear-gradient(125deg,#e9e1d8,#f7f1ea);position:relative;overflow:hidden}.studio-map-visual:before,.studio-map-visual:after{content:"";position:absolute;border:1px solid rgba(90,79,70,.16);border-radius:50%;width:120px;height:90px}.studio-map-visual:before{left:-20px;top:25px}.studio-map-visual:after{right:-26px;top:-30px}.studio-map-pins-preview{overflow:hidden;border:1px solid rgba(112,96,84,.22);border-radius:12px;background:rgba(255,255,255,.38)}.studio-map-pins-tab{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-bottom:1px solid rgba(112,96,84,.16);background:rgba(var(--aura-rgb,216,95,109),.08)}.studio-map-pins-tab span{font:800 8px/1 system-ui;letter-spacing:.11em;text-transform:uppercase}.studio-map-pins-tab b{display:grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:rgba(var(--aura-rgb,216,95,109),.15);font:800 8px/1 system-ui}.studio-map-pins-list{display:grid;padding:3px 9px}.studio-map-pin-row{display:grid;grid-template-columns:9px minmax(0,1fr);gap:8px;align-items:center;padding:8px 1px;border-bottom:1px solid rgba(112,96,84,.1)}.studio-map-pin-row:last-child{border-bottom:0}.studio-map-pin-dot{width:7px;height:7px;border-radius:50%;background:rgb(var(--aura-rgb,216,95,109));box-shadow:0 0 0 3px rgba(var(--aura-rgb,216,95,109),.1)}.studio-map-pin-copy{min-width:0}.studio-map-pin-copy b,.studio-map-pin-copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.studio-map-pin-copy b{font:700 9px/1.2 system-ui}.studio-map-pin-copy small{margin-top:3px;color:#847a73;font:8px/1.25 system-ui}.studio-map-more{padding:6px 10px 9px;color:#847a73;font:700 8px/1.2 system-ui}.night-mode .studio-map-pins-preview{background:rgba(255,255,255,.045);border-color:rgba(255,255,255,.12)}.night-mode .studio-map-pins-tab{border-color:rgba(255,255,255,.1)}.night-mode .studio-map-pin-row{border-color:rgba(255,255,255,.08)}.night-mode .studio-map-pin-copy small,.night-mode .studio-map-more{color:#b9aea6}
    .closet-connect{display:flex;gap:8px;align-items:center}.closet-connect .module-input{flex:1}.depop-mark{width:40px;height:40px;border-radius:12px;background:#ff3f55;color:#fff;display:grid;place-items:center;font:900 9px system-ui;letter-spacing:.04em}
    #studioApp .trophies-card{min-height:260px;display:flex;flex-direction:column}#studioApp .trophies-card .card-cta{margin-top:auto}
    #studioApp .trophy-preview{display:grid;gap:7px;margin:14px 0 16px;min-height:84px}
    #studioApp .trophy-preview-empty{display:grid;grid-template-columns:38px minmax(0,1fr);grid-template-rows:auto auto;column-gap:10px;align-content:center;min-height:82px;padding:10px 12px;border:1px dashed rgba(103,91,82,.28);border-radius:13px;background:rgba(255,255,255,.28)}
    #studioApp .trophy-preview-mark{grid-row:1/3;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:rgba(var(--aura-rgb,216,95,109),.14);color:rgb(var(--aura-rgb,216,95,109));font-size:16px}
    #studioApp .trophy-preview-empty b{align-self:end;font:700 10px/1.2 system-ui}#studioApp .trophy-preview-empty small{align-self:start;margin-top:3px;color:#81776f;font:9px/1.35 system-ui}
    #studioApp .trophy-preview-count{font:700 8px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:#887d75}
    #studioApp .trophy-preview-item{display:grid;grid-template-columns:8px minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 9px;border:1px solid rgba(116,101,91,.18);border-radius:10px;background:rgba(255,255,255,.38)}
    #studioApp .trophy-preview-dot{width:7px;height:7px;border-radius:50%;background:var(--trophy-color,#b58a32)}#studioApp .trophy-preview-item b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 9px/1.2 system-ui}#studioApp .trophy-preview-item small{font:8px/1.2 system-ui;color:#887d75}
    .trophy-page-grid{grid-template-columns:minmax(280px,.72fr) minmax(0,1.28fr)}
    .trophy-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.trophy-field{display:grid;gap:5px}.trophy-field.full{grid-column:1/-1}.trophy-field>span{font:700 8px/1.2 system-ui;letter-spacing:.08em;text-transform:uppercase;color:#81766f}
    .trophy-list{display:grid;gap:9px;margin-top:14px}.trophy-entry{--trophy-color:#b58a32;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:13px 14px;border:1px solid #ddd3ca;border-left:3px solid var(--trophy-color);border-radius:13px;background:rgba(255,255,255,.48)}
    .trophy-entry.kind-achievement,.trophy-preview-item.kind-achievement,.trophy-entry.kind-milestone,.trophy-preview-item.kind-milestone{--trophy-color:#5b8a70}.trophy-entry.kind-race,.trophy-preview-item.kind-race,.trophy-entry.kind-record,.trophy-preview-item.kind-record{--trophy-color:#c66c4c}.trophy-entry.kind-athletic-result,.trophy-preview-item.kind-athletic-result,.trophy-entry.kind-license,.trophy-preview-item.kind-license,.trophy-entry.kind-certification,.trophy-preview-item.kind-certification{--trophy-color:#597ea8}.trophy-entry.kind-diploma,.trophy-preview-item.kind-diploma,.trophy-entry.kind-degree,.trophy-preview-item.kind-degree,.trophy-entry.kind-ged,.trophy-preview-item.kind-ged{--trophy-color:#765b9a}.trophy-entry.kind-honor,.trophy-preview-item.kind-honor,.trophy-entry.kind-scholarship,.trophy-preview-item.kind-scholarship{--trophy-color:#b85d76}
    .trophy-entry-head{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.trophy-entry h3{margin:0;font:600 15px/1.2 Georgia,serif}.trophy-kind{display:inline-flex;padding:4px 6px;border-radius:999px;background:color-mix(in srgb,var(--trophy-color) 14%,transparent);color:var(--trophy-color);font:800 7px/1 system-ui;letter-spacing:.07em;text-transform:uppercase}
    .trophy-meta,.trophy-result{margin:6px 0 0;font-size:9px;line-height:1.45;color:#7a7069}.trophy-result{color:#4d4642;font-weight:650}.trophy-proof{display:inline-block;margin-top:8px;color:#62564f;font:700 8px/1.3 system-ui;text-underline-offset:3px}.trophy-entry-actions{display:flex;gap:5px;align-items:start}.trophy-entry-actions button{border:1px solid #d8cec5;background:rgba(255,255,255,.58);border-radius:999px;padding:6px 8px;color:#6e625b;font:700 8px/1 system-ui;cursor:pointer}
    .trophy-empty{display:grid;place-items:center;text-align:center;min-height:190px;padding:22px;border:1px dashed #d8cec5;border-radius:14px;background:rgba(255,255,255,.25)}.trophy-empty-mark{width:54px;height:54px;display:grid;place-items:center;margin-bottom:10px;border-radius:50%;background:rgba(var(--aura-rgb,216,95,109),.12);color:rgb(var(--aura-rgb,216,95,109));font-size:22px}.trophy-empty b{font:600 17px/1.2 Georgia,serif}.trophy-empty p{max-width:300px;margin:6px 0 0;color:#7d736c;font-size:9px;line-height:1.5}
    .module-chat{height:300px;overflow:auto;display:grid;align-content:start;gap:7px;padding:8px;border:1px solid #ded5cd;border-radius:14px;background:rgba(255,255,255,.36)}.module-bubble{max-width:78%;padding:9px 11px;border-radius:13px;background:#fff;font-size:11px;line-height:1.45}.module-bubble.mine{margin-left:auto;background:#efdad3}
    .module-quiz button{width:100%;text-align:left;margin-top:7px;border:1px solid #d9d0c7;background:rgba(255,255,255,.62);border-radius:11px;padding:10px;font-size:10px;cursor:pointer}.module-quiz button.correct{border-color:#7ea787;background:#edf6ee}.module-quiz button.wrong{border-color:#b98080;background:#f8eaea}
    body.night-mode .module-workspace{background:linear-gradient(180deg,rgba(31,29,28,.97),rgba(25,23,22,.98));color:#f3eee8}.night-mode .module-card,.night-mode .module-list-item,.night-mode .module-orbit-row,.night-mode .module-launcher,.night-mode .module-input,.night-mode .module-textarea,.night-mode .module-select,.night-mode .module-chat,.night-mode .calendar-board,.night-mode .calendar-day,.night-mode .dyk-card,.night-mode .dyk-option,.night-mode .trophy-entry,.night-mode .trophy-empty,.night-mode .module-update-privacy{border-color:#504943;background:rgba(45,41,39,.78);color:#f4eee8}.night-mode .module-heading{background:transparent;border-color:rgba(244,238,232,.22);color:inherit}.night-mode .module-heading p,.night-mode .module-card>p,.night-mode .module-list-item small,.night-mode .module-route,.night-mode .module-status,.night-mode .module-launcher small,.night-mode .dyk-source,.night-mode .dyk-side small,.night-mode .trophy-meta,.night-mode .trophy-empty p,.night-mode .trophy-field>span{color:#b6aaa2}.night-mode .module-back,.night-mode .module-action.ghost,.night-mode .trophy-entry-actions button{background:#302c2a;border-color:#514a45;color:#eee7e0}.night-mode .trophy-result,.night-mode .trophy-proof{color:#e8dfd8}.night-mode .module-bubble{background:#3b3633}.night-mode .module-bubble.mine{background:#5a3d3e}.night-mode .calendar-event-chip{background:#594746}
    @media(max-width:850px){.module-grid,.calendar-shell,.dyk-game,.trophy-page-grid{grid-template-columns:1fr}.module-card.wide{grid-column:1}.module-launchers{grid-template-columns:repeat(2,minmax(0,1fr))}.module-form.two,.module-form.three{grid-template-columns:1fr}.module-orbit{grid-template-columns:1fr}.module-heading{grid-template-columns:1fr}.module-heading-actions{justify-items:start;max-width:none}.module-badge{justify-self:start}.calendar-day{min-height:68px}.photo-strip{grid-template-columns:repeat(2,1fr)}}
    @media(max-width:560px){.calendar-board{padding:9px}.calendar-days,.calendar-weekdays{gap:2px}.calendar-day{min-height:52px;padding:4px}.calendar-event-chip{font-size:0;width:7px;height:7px;border-radius:50%;padding:0;overflow:hidden}.calendar-event-chip-label{display:none}.module-map{height:420px}.trophy-form-grid{grid-template-columns:1fr}.trophy-field.full{grid-column:1}.trophy-entry{grid-template-columns:1fr}.trophy-entry-actions{justify-content:flex-start}}
    .calendar-days{grid-template-columns:repeat(7,minmax(0,1fr))}
    :is([data-calendar-crush="mcm"],.calendar-crushes [data-politc-season="mcm"]){--crush-ink:#174b68;--crush-tint:#d7eaf7;--crush-dark-ink:#b8e6ff;--crush-dark-tint:#254359}
    :is([data-calendar-crush="tct"],.calendar-crushes [data-politc-season="tct"]){--crush-ink:#285337;--crush-tint:#dfefce;--crush-dark-ink:#d0f2b2;--crush-dark-tint:#31492c}
    :is([data-calendar-crush="wcw"],.calendar-crushes [data-politc-season="wcw"]){--crush-ink:#702344;--crush-tint:#f8dbe9;--crush-dark-ink:#ffd2e6;--crush-dark-tint:#5a3045}
    :is([data-calendar-crush],.calendar-crushes [data-politc-season]){--crush-color:var(--crush-ink);--crush-bg:var(--crush-tint)}
    body.night-mode :is([data-calendar-crush],.calendar-crushes [data-politc-season]){--crush-color:var(--crush-dark-ink);--crush-bg:var(--crush-dark-tint)}
    .calendar-day[data-calendar-crush],.calendar-crushes [data-politc-season],.calendar-crush-agenda[data-calendar-crush],.calendar-mini-grid span[data-calendar-crush]{
      background:var(--crush-bg);color:var(--crush-color);border-color:color-mix(in srgb,var(--crush-color) 35%,var(--crush-bg))
    }
    .night-mode .calendar-day[data-calendar-crush],.night-mode .calendar-crush-agenda[data-calendar-crush],body.night-mode #studioApp .calendar-mini-grid span[data-calendar-crush]{background:var(--crush-bg)!important;color:var(--crush-color)!important}
    .calendar-day.selected[data-calendar-crush]{outline:2px solid currentColor;outline-offset:-2px}
    .calendar-crush-chip{display:block;margin-top:4px;font:800 clamp(9px,1.3vw,12px)/1.15 system-ui,sans-serif;letter-spacing:.025em}
    .calendar-mini-grid span[data-calendar-crush]{place-content:center;gap:1px;padding:1px!important}
    .calendar-mini-grid .calendar-crush-chip{margin:0;font:800 6px/1 system-ui,sans-serif;letter-spacing:0}
    .calendar-crushes>h2,.calendar-crushes .politc-panel h3{
      font:700 clamp(22px,2.7vw,34px)/1.05 Georgia,serif;text-align:left;letter-spacing:.065em;text-transform:uppercase;border-bottom:3px double currentColor;border-top:0;padding:0 0 8px
    }
    .calendar-crushes .politc-nominate-button{background:var(--crush-color);color:var(--crush-bg);border:0;border-radius:6px;padding:6px 10px;font-weight:700;cursor:pointer}
    .calendar-crush-agenda strong{font:700 20px/1.18 Georgia,serif;letter-spacing:.035em;text-transform:uppercase}


    .module-game-stage{grid-column:1/-1}
    .module-game-stage-head{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:12px}
    .module-game-stage-head h2{margin:0 0 5px;font:400 24px/1 "CS Bergamot Stitched",Georgia,serif;text-transform:lowercase}
    .module-game-stage-head p{margin:0!important}
    .module-game-stage-head span{font:700 9px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:#8b8179}
    .module-game-viewport{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;height:330px;overflow:hidden;position:relative;padding:3px 0;border-radius:16px;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 93%,transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 93%,transparent 100%)}
    .arcade-frame-keypad{display:flex;justify-content:center;align-items:center;gap:5px;margin:5px 0}
    .arcade-frame-keypad button{min-width:34px!important;height:30px;padding:2px 7px!important;font-size:19px}
    .module-game-track{display:flex;flex-direction:column;gap:9px;min-width:0;animation:biglwaModuleArcadeScroll 32s linear infinite}
    .module-game-track:nth-child(2){animation-duration:38s;animation-delay:-12s}
    .module-game-track:nth-child(3){animation-duration:35s;animation-delay:-21s}
    .module-game-tile{position:relative;display:block;flex:0 0 auto;height:94px;min-width:0;overflow:hidden;border:1px solid #ddd3ca;border-radius:13px;background:#eee5dc;box-shadow:0 7px 16px rgba(55,42,34,.1);text-decoration:none;color:#fff;transition:transform .18s ease,box-shadow .18s ease}
    .module-game-tile:hover{transform:translateY(-2px);box-shadow:0 10px 20px rgba(55,42,34,.16)}
    .module-game-tile img{display:block;width:100%;height:100%;object-fit:cover}
    .module-game-tile:after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,transparent 38%,rgba(22,17,16,.82))}
    .module-game-tile span{position:absolute;right:8px;bottom:8px;left:8px;z-index:1;overflow:hidden;font:700 11px/1.05 system-ui;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.55);white-space:nowrap;text-overflow:ellipsis}
    .module-game-tile small{position:absolute;right:8px;top:8px;z-index:1;padding:4px 6px;border-radius:999px;background:rgba(20,17,16,.62);font:700 8px/1 system-ui;color:#fff;opacity:0;transition:opacity .18s ease}
    .module-game-tile:hover small,.module-game-tile:focus-visible small{opacity:1}
    .module-game-stage .module-status{margin-top:10px}
    .module-game-submit{grid-column:1/-1}
    .module-game-submit h2{font:400 24px/1 "CS Bergamot Stitched",Georgia,serif;text-transform:lowercase}
    .module-game-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;align-items:end}
    .module-game-form label{display:block}
    .module-game-form label>span{display:block;margin:0 0 5px;font:700 8px/1.2 system-ui;letter-spacing:.08em;text-transform:uppercase;color:#8b8179}
    .module-game-form .module-action{min-height:36px}
    .module-game-submit-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px}
    .module-game-image-preview{display:block;width:52px;height:36px;object-fit:cover;border:1px solid #d8cec5;border-radius:7px;background:#eee5dc}
    .module-game-submit .module-status{margin:0}
    .night-mode .module-game-tile{border-color:#514a45;background:#302c2a}
    .night-mode .module-game-form label>span{color:#b6aaa2}
    @keyframes biglwaModuleArcadeScroll{from{transform:translateY(0)}to{transform:translateY(calc(-50% - 4.5px))}}
    @media (prefers-reduced-motion:reduce){.module-game-track,.module-arcade-folder-depth::after{animation:none!important}}
    @media(max-width:850px){.module-game-viewport{height:290px}.module-game-form{grid-template-columns:1fr}}
    @media(max-width:560px){.module-game-stage{padding:15px 14px 108px!important;border-width:8px!important}.module-game-viewport{grid-template-columns:repeat(2,minmax(0,1fr));height:310px}.module-game-track:nth-child(3){display:none}.module-game-stage-head{grid-template-columns:1fr;justify-items:center;gap:3px;margin-inline:4px!important;padding-inline:18px}.module-game-stage-head>span{font-size:8px}.module-arcade-marquee img:first-child{height:67px!important}.module-arcade-controls{left:17px!important;right:17px!important;gap:16px!important}.module-arcade-joystick{transform:scale(.86);transform-origin:50% 100%}}

    .module-game-action{width:100%;padding:0;appearance:none;font:inherit;text-align:left;cursor:pointer}
    .module-game-action:focus-visible{outline:3px solid rgba(var(--aura-rgb,216,95,109),.75);outline-offset:3px}
    .module-culture-quiz[hidden]{display:none!important}
    .culture-quiz-head{display:flex;align-items:start;justify-content:space-between;gap:16px;margin-bottom:18px}
    .culture-quiz-progress{font:700 9px/1 system-ui;letter-spacing:.1em;text-transform:uppercase;color:#8b8179}
    .culture-quiz-question{max-width:760px;margin:13px 0 18px;font:500 clamp(22px,3vw,34px)/1.12 Georgia,serif}
    .culture-quiz-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    .culture-quiz-options button{min-height:48px;border:1px solid #d9d0c7;background:rgba(255,255,255,.7);border-radius:12px;padding:11px 13px;text-align:left;font:600 11px/1.35 system-ui;color:inherit;cursor:pointer}
    .culture-quiz-options button:hover:not(:disabled){border-color:rgba(var(--aura-rgb,216,95,109),.6);transform:translateY(-1px)}
    .culture-quiz-options button.correct{background:#edf6ee;border-color:#7ea787}
    .culture-quiz-options button.wrong{background:#f8eaea;border-color:#b98080}
    .culture-quiz-options button:disabled{cursor:default}
    .culture-quiz-feedback{min-height:24px;margin-top:14px;font-size:11px;line-height:1.6;color:#6e655f}
    .culture-quiz-source{display:block;margin-top:6px;font-size:9px}
    .culture-quiz-source a{color:inherit;text-underline-offset:3px}
    .culture-quiz-feedback .module-action{display:block;margin-top:12px}
    .culture-quiz-result{padding:18px 0 8px}
    .culture-quiz-result>p:last-of-type{color:#766c66;font-size:12px}
    .culture-quiz-score{margin:14px 0 4px;font:500 clamp(44px,8vw,70px)/1 Georgia,serif}
    .module-game-form{grid-template-columns:1fr;align-items:stretch}
    .module-game-source-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    .module-game-source-grid label{min-width:0}
    .module-game-source-grid label>small{display:block;margin-top:5px;color:#8b8179;font-size:9px}
    .module-file-input{font-size:10px}
    .module-game-submit-row{align-items:center}
    .module-game-image-preview{width:72px;height:52px;flex:0 0 auto}
    .night-mode .culture-quiz-options button{border-color:#514a45;background:#302c2a;color:#f4eee8}
    .night-mode .culture-quiz-options button.correct{background:#294335;border-color:#648e6e}
    .night-mode .culture-quiz-options button.wrong{background:#4a3030;border-color:#a66c6c}
    .night-mode .culture-quiz-feedback,.night-mode .culture-quiz-result>p:last-of-type{color:#c3b8b0}
    .night-mode .culture-quiz-progress,.night-mode .module-game-source-grid label>small{color:#b6aaa2}
    @media(max-width:850px){.module-game-source-grid{grid-template-columns:1fr}}
    @media(max-width:560px){.culture-quiz-options{grid-template-columns:1fr}.culture-quiz-head{align-items:start}}
    
    .politc-live-track{display:flex;width:100%;height:19px;overflow:hidden;border-radius:12px;background:#ddd5c9;border:1px solid #aa9d90}
    .politc-live-track>span{display:block;height:100%;flex:none}
    .politc-live-chamber{display:grid;gap:8px;margin:13px 0;padding:8px 0}
    .politc-live-chamber>strong{font:700 17px Georgia,serif}
    .politc-live-chamber>small{font:600 12px/1.4 system-ui}
    .politc-live-progress{height:20px;width:100%;overflow:hidden;background:#ddd6ce;border-radius:13px;border:1px solid #ab9c8f;margin:12px 0}
    .politc-live-progress>span{display:block;height:100%;background:#6e5f7c;transition:width .3s ease}
    .politc-live-state{padding:10px 0;min-height:60px}
    /* Widget pages share the Studio customization and carry the blur through the page edge. */
    .module-workspace{position:relative;isolation:isolate;border-radius:0;min-height:0;padding-bottom:clamp(22px,2.4vw,36px);-webkit-backdrop-filter:blur(var(--widget-blur,18px));backdrop-filter:blur(var(--widget-blur,18px));background:linear-gradient(180deg,color-mix(in srgb,var(--widget-bg,rgba(246,240,233,.94)) 96%,transparent) 0%,color-mix(in srgb,var(--widget-bg,rgba(239,231,223,.96)) 92%,transparent) 100%);color:var(--widget-ink,#272321)}
    .module-workspace:before{content:none}
    .module-workspace>*{position:relative;z-index:1}
    .module-workspace:after{content:"";display:block;width:min(100%,1160px);height:1px;margin:14px auto 0;background:linear-gradient(90deg,transparent,rgba(117,92,79,.16) 7%,rgba(117,92,79,.16) 93%,transparent)}
    body.night-mode .module-workspace{background:linear-gradient(180deg,color-mix(in srgb,var(--widget-bg,rgba(31,29,28,.97)) 96%,#191716) 0%,color-mix(in srgb,var(--widget-bg,rgba(25,23,22,.96)) 92%,#191716) 100%)}
    .module-page-aura{display:none}
    .main.module-view{padding-bottom:0!important}
    .main.module-view>.module-page-aura{display:none!important;height:0!important;min-height:0!important;margin:0!important;padding:0!important}
    body.night-mode .module-workspace:after{background:linear-gradient(90deg,transparent,rgba(224,210,199,.17) 12%,rgba(224,210,199,.17) 88%,transparent)}
    body.night-mode #studioApp .calendar-mini{border-color:rgba(255,255,255,.12);background:rgba(255,255,255,.045)}
    body.night-mode #studioApp .calendar-mini-grid span{background:rgba(255,255,255,.075);color:var(--widget-ink,#f4eee8)}
    .module-workspace .module-card,.module-workspace .calendar-board,.module-workspace .dyk-card,.module-workspace .trophy-entry,.module-workspace .module-launcher,.module-workspace .module-orbit-row{background:var(--widget-bg,rgba(255,255,255,.58));color:var(--widget-ink,#272321);border-radius:var(--widget-radius,16px);border-color:rgba(var(--aura-rgb,216,95,109),.18);-webkit-backdrop-filter:blur(var(--widget-blur,18px));backdrop-filter:blur(var(--widget-blur,18px))}
    .module-workspace .module-heading h1,.module-workspace .module-card h2,.module-workspace .module-card h3,.module-workspace .module-launcher b,.module-workspace .calendar-toolbar h2,.module-workspace .trophy-entry h3,.module-workspace .culture-quiz-question{font-family:"CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;font-weight:400!important;letter-spacing:.01em!important;text-transform:lowercase!important}
    body.night-mode .module-workspace .module-heading h1,body.night-mode .module-workspace .module-card h2,body.night-mode .module-workspace .module-card h3,body.night-mode .module-workspace .module-qwiky-label strong{font-family:"CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;font-synthesis:none!important;letter-spacing:0!important;text-shadow:none!important}
    .module-workspace .module-action{background:rgb(var(--aura-rgb,216,95,109));color:var(--aura-button-ink,#fff)}
    .module-workspace .module-card:has(.diary-lined){border:9px solid #111113;border-left-width:18px;background-color:#0b0b0d;background-image:url("/assets/composition-texture.webp?v=20260917-composition-2");background-size:340px 227px;background-blend-mode:normal;box-shadow:inset 6px 0 0 rgba(255,255,255,.25),0 14px 30px rgba(0,0,0,.28)}
    .module-workspace .module-diary-cover-label{position:relative;display:grid;gap:7px;width:min(420px,calc(100% - 28px));margin:0 0 18px;padding:18px 22px 17px;border:4px double #171717;border-radius:4px 15px 15px 4px;background:#fff;color:#111;box-shadow:0 6px 0 rgba(0,0,0,.2);transform:rotate(-.35deg)}
    .module-workspace .module-diary-cover-label::before,.module-workspace .module-diary-cover-label::after{content:"";position:absolute;left:22px;right:22px;height:2px;background:#171717;opacity:.72}.module-workspace .module-diary-cover-label::before{top:58px}.module-workspace .module-diary-cover-label::after{top:91px}
    .module-workspace .module-diary-cover-label strong,.module-workspace .module-diary-cover-label span{position:relative;z-index:1;font-family:"Arial Rounded MT Bold","Comic Sans MS",Impact,sans-serif;font-weight:900;letter-spacing:-.035em}.module-workspace .module-diary-cover-label strong{font-size:31px;line-height:1}.module-workspace .module-diary-cover-label span{font-size:15px;line-height:1.1}
    .module-workspace .module-card:has(.diary-lined) .diary-lined{border:3px solid #171717;background-color:#fffdf4;color:#2f2a27;box-shadow:0 7px 0 rgba(0,0,0,.2)}
    .module-workspace[data-module-key="diary"] .module-status{display:inline-block;margin-top:12px;padding:6px 9px;border-radius:999px;background:rgba(10,10,12,.82);color:#fff}
    .module-workspace .module-game-stage{position:relative;padding:24px 24px 118px;border:11px solid #1b0e0c;border-radius:34px 34px 18px 18px;background:linear-gradient(90deg,#25120f,#65382a 13%,#784b38 50%,#603226 87%,#21100e);clip-path:none;box-shadow:inset 0 0 0 3px rgba(255,218,145,.14),inset 0 -88px 0 rgba(17,9,8,.58),inset 17px 0 20px rgba(0,0,0,.22),inset -17px 0 20px rgba(0,0,0,.22),0 24px 38px rgba(34,23,18,.27)}
    /* A real two-layer manila folder: raised back tab, recessed lip, and textured front. */
    .module-workspace .module-arcade-folder-depth{--folder-front:#f4cb5d;position:relative;isolation:isolate;overflow:hidden;margin:0 18px;padding:39px 12px 12px;border:5px solid #150d0b;border-radius:22px 22px 12px 12px;background:linear-gradient(140deg,#a97936,#835325 65%,#69421e);box-shadow:inset 0 0 0 3px rgba(255,255,255,.08),0 8px 0 #120b0a,0 14px 22px rgba(0,0,0,.25)}
    .module-workspace .module-arcade-folder-depth::before{content:"";position:absolute;z-index:1;top:9px;left:15px;width:44%;height:44px;border:1px solid #b48433;border-radius:9px 12px 0 0;clip-path:polygon(0 0,85% 0,100% 56%,100% 100%,0 100%);background:repeating-linear-gradient(115deg,rgba(105,59,11,.045) 0 1px,transparent 1px 8px),linear-gradient(150deg,#f9dd8c,#e6ad45);box-shadow:inset 0 2px 1px rgba(255,255,255,.42)}
    .module-workspace .module-arcade-folder-depth::after{content:"";position:absolute;z-index:1;top:34px;left:13px;right:13px;height:17px;pointer-events:none;border-radius:6px;background:linear-gradient(#eab85a,#bb8531);box-shadow:0 3px 7px rgba(69,35,10,.23)}
    .module-workspace .module-game-stage-head{position:relative;z-index:2;isolation:isolate;overflow:hidden;display:block;min-height:147px;margin:0;padding:0;border:2px solid #daae4c;border-radius:10px 14px 12px 12px;background:repeating-linear-gradient(115deg,rgba(115,70,20,.035) 0 1px,transparent 1px 7px),linear-gradient(155deg,#ffe28d 0%,#f5cf65 59%,#e9b44f 100%);color:#1c1410;box-shadow:inset 0 2px 1px rgba(255,255,229,.66),inset 0 -5px 8px rgba(137,79,15,.14),0 3px 0 #b98a38,0 7px 10px rgba(59,32,12,.26)}
    .module-workspace .module-game-stage-head::before{content:"";position:absolute;inset:8px;z-index:3;pointer-events:none;border:1px solid rgba(165,109,25,.20);border-radius:7px 10px 9px 9px}
    .module-workspace .module-game-stage-head::after{content:none}
    .module-workspace .module-arcade-marquee{position:absolute;inset:0;z-index:4;pointer-events:none}.module-workspace .module-arcade-marquee img{position:absolute;display:block;height:auto!important;max-height:94px!important;object-fit:contain;object-position:center;margin:0}.module-workspace .module-arcade-marquee img:first-child{left:50%;top:51%;right:auto!important;width:clamp(92px,15%,170px)!important;transform:translate(-50%,-50%)}.module-workspace .module-arcade-marquee img:nth-child(2){top:-28px;right:4%;width:min(34%,210px);transform:none;filter:drop-shadow(0 4px 3px rgba(28,12,8,.36))}
    .module-workspace .module-arcade-wordmark{position:absolute;top:6px;right:17px;z-index:5;color:#ffefc1;text-shadow:1px 2px 0 #8e2120,2px 3px 0 #391514;font:900 clamp(12px,1.8vw,23px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.075em;pointer-events:none}
    .module-workspace .module-game-stage-head>span{position:absolute;right:27px;bottom:14px;z-index:5;color:#564426!important}
    .module-workspace .module-game-stage-head p{color:#564426!important}
    .module-workspace .module-game-viewport{isolation:isolate;height:clamp(440px,50vw,560px);margin-top:19px;padding:14px;border:14px solid #141111;border-radius:17px;background:#020506;clip-path:none;outline:6px solid rgba(46,20,16,.7);outline-offset:0;box-shadow:inset 0 30px 35px rgba(0,0,0,.84),inset 25px 0 32px rgba(0,0,0,.72),inset -25px 0 32px rgba(0,0,0,.72),inset 0 -24px 30px rgba(0,0,0,.68),0 9px 0 #0c0807,0 17px 27px rgba(0,0,0,.3);-webkit-mask-image:none;mask-image:none}
    .module-workspace .module-game-viewport::after{content:"";position:absolute;inset:0;z-index:8;border-radius:2px;pointer-events:none;background:linear-gradient(to bottom,rgba(0,0,0,.65),transparent 12%,transparent 87%,rgba(0,0,0,.56)),linear-gradient(to right,rgba(0,0,0,.54),transparent 9%,transparent 91%,rgba(0,0,0,.54));box-shadow:inset 0 0 38px 15px rgba(0,0,0,.48),inset 0 0 4px 1px rgba(102,225,229,.18)}
    .module-workspace .module-game-stage::before{content:none}
    .module-workspace .module-game-stage::after{content:none}
    .module-workspace .module-arcade-controls{position:absolute;left:28px;right:28px;bottom:17px;display:flex;align-items:end;justify-content:center;gap:28px;height:75px;background:transparent;overflow:visible}
    .module-workspace .module-arcade-controls::before{content:"";position:absolute;inset:0;z-index:0;border-top:5px solid #170d0b;border-radius:17px 17px 12px 12px;background:linear-gradient(180deg,#85513d 0%,#744332 54%,#5d352b 100%);box-shadow:inset 0 6px 9px rgba(255,220,164,.11),inset 0 -6px 9px rgba(12,6,5,.2);filter:drop-shadow(0 -5px 0 #180d0b) drop-shadow(0 7px 4px rgba(0,0,0,.24));pointer-events:none}
    .module-workspace .module-arcade-joystick{--stick:#dd5c70;position:relative;bottom:20px;z-index:2;width:44px;height:68px;filter:drop-shadow(0 5px 2px rgba(0,0,0,.35))}.module-workspace .module-arcade-joystick::before{content:"";position:absolute;left:50%;top:23px;width:8px;height:34px;border-radius:5px;background:linear-gradient(90deg,#171313,#5b5b5b,#151111);transform:translateX(-50%)}.module-workspace .module-arcade-joystick::after{content:"";position:absolute;left:50%;top:0;width:31px;height:31px;border-radius:50%;background:radial-gradient(circle at 36% 27%,rgba(255,255,255,.58),transparent 24%),var(--stick);box-shadow:inset -5px -6px 8px rgba(0,0,0,.22),0 0 0 2px rgba(17,10,9,.58);transform:translateX(-50%)}.module-workspace .module-arcade-joystick>i{position:absolute;left:50%;bottom:5px;width:40px;height:14px;border:3px solid #140c0a;border-radius:50%;background:#281714;transform:translateX(-50%);box-shadow:inset 0 2px 0 rgba(255,255,255,.1)}
    .module-workspace .module-arcade-joystick.is-yellow{--stick:#efc548}.module-workspace .module-arcade-joystick.is-red{--stick:rgb(var(--aura-rgb,216,95,109))}.module-workspace .module-arcade-joystick.is-green{--stick:#5ca975}
    @media(max-width:560px){.module-workspace .module-arcade-folder-depth{margin-inline:4px;padding:31px 7px 9px}.module-workspace .module-arcade-folder-depth::before{top:7px;left:9px;width:48%;height:37px}.module-workspace .module-arcade-folder-depth::after{top:29px;left:8px;right:8px}.module-workspace .module-game-viewport{height:420px;padding:9px;border-width:10px}.module-workspace .module-game-stage-head{min-height:102px;margin:0!important}.module-workspace .module-game-stage-head>span{display:none}.module-workspace .module-arcade-marquee img:first-child{width:clamp(72px,23%,118px)!important;max-height:72px!important}.module-workspace .module-arcade-marquee img:nth-child(2){top:-19px;width:min(34%,150px)}}
    /* Games run inside the cabinet now, in the emulator screen, instead of sending the reader
       off to a whole other site. Play keeps them here; the Open ↗ link stays as the escape
       hatch, styled the same as the converter links on the Tools page. */
    .module-workspace .module-arcade-play{padding:24px!important}
    .module-workspace .module-arcade-screen{position:relative;isolation:isolate;height:clamp(340px,46vw,560px);margin-top:19px;border:10px solid #141111;border-radius:16px;background:#020506;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(102,225,229,.16),inset 0 24px 30px rgba(0,0,0,.8);resize:both;min-width:240px;min-height:200px;max-width:100%}
    .module-workspace .module-arcade-screen::after{content:"BIG LWA";position:absolute;right:0;bottom:0;left:0;z-index:1;padding:5px 10px;background:linear-gradient(to top,rgba(0,0,0,.72),transparent);color:#d9f7f8;font:800 7px/1 system-ui;letter-spacing:.18em;text-transform:uppercase;pointer-events:none;opacity:.7}
    .module-workspace .module-arcade-screen iframe{display:block;width:100%;height:100%;border:0;background:#fff;transform-origin:top left}
    .module-arcade-deck{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:16px}
    .module-arcade-play .module-game-stage-head>span{position:static;display:block;margin-top:10px;color:#564426!important}
    /* The animated carousel and selected game share the SAME cabinet screen. */
    .module-workspace .module-game-viewport.is-playing{display:flex!important;flex-direction:column;gap:0;padding:0!important;overflow:hidden!important;animation:none!important}
    .module-workspace .module-game-viewport.is-playing::after{pointer-events:none}
    .module-workspace .module-game-viewport.is-playing>.arcade-player-head{z-index:9;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#221b19;color:#fff2d8;padding:9px 12px;font:700 12px/1.3 system-ui}
    .module-workspace .module-game-viewport.is-playing>.arcade-player-head strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n    .module-workspace .arcade-unavailable{display:grid;place-content:center;gap:12px;height:100%;min-height:200px;background:#171313;color:#fff2d8;text-align:center;padding:24px}.module-workspace .arcade-unavailable p{max-width:480px;font:12px/1.5 system-ui}.module-workspace .arcade-unavailable a,.module-workspace .arcade-unavailable button{justify-self:center}
    .module-workspace .module-game-viewport.is-playing>iframe{z-index:2;display:block;border:0;background:#fff;width:100%;flex:1;min-height:0}
    .module-workspace .module-game-viewport.is-playing>.arcade-player-deck{z-index:9;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;background:#221b19;color:#fff2d8}
    .module-workspace .arcade-player-deck span{margin-right:auto;font:600 10px/1.4 system-ui;opacity:.85}
    .module-workspace .arcade-player-deck .arcade-browser-origin{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .module-workspace .module-game-viewport.is-embed>.arcade-browser-notice{z-index:9;flex:0 0 auto;max-height:68px;overflow:auto;background:#171311;color:#f4d8a0;padding:6px 12px;font:500 10px/1.35 system-ui}
    .module-workspace .module-game-viewport.is-embed>iframe{flex:1 1 auto!important;min-height:0!important;width:100%;height:auto!important;display:block;border:0;background:#fff}
    .module-workspace .module-game-viewport.is-embed>.arcade-player-head,.module-workspace .module-game-viewport.is-embed>.arcade-player-deck{flex-shrink:0}

    .module-workspace .module-game-viewport.is-quiz{display:block!important;overflow-y:auto!important;background:#efe8dd;padding:12px!important}
    .module-workspace .module-game-viewport.is-quiz .module-culture-quiz{display:block!important;margin:0!important;min-height:100%;background:transparent}
    .module-workspace .module-game-viewport.is-quiz .arcade-return{margin:0 0 12px}
    .module-workspace .module-game-viewport:fullscreen{width:100vw;height:100vh;max-height:none;border-radius:0}
    @media(max-width:560px){.module-workspace .arcade-player-deck span{flex-basis:100%}}
    /* Link launcher: never show a browser "refused to connect" frame by default. */
    .module-workspace .module-game-viewport.is-launcher{background:#160e0d;color:#fff1d7}
    .module-workspace .arcade-game-launcher{z-index:3;display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:clamp(12px,2.2vw,24px);gap:20px}
    .module-workspace .arcade-game-feature{display:grid;grid-template-columns:minmax(120px,.65fr) minmax(220px,1fr);align-items:center;gap:clamp(12px,2.8vw,32px);flex:1}
    .module-workspace .arcade-game-cover{width:100%;height:clamp(180px,23vw,285px);object-fit:cover;border:3px solid #edcf8a;border-radius:15px;background:#3b2820;box-shadow:5px 5px 0 #795f3c}
    .module-workspace .arcade-game-details{min-width:0}
    .module-workspace .arcade-game-provider{display:block;color:#efc76d;font:700 10px/1.3 system-ui;text-transform:uppercase;letter-spacing:.12em}
    .module-workspace .arcade-game-details h3{color:#fff5dd;font:400 clamp(24px,3.8vw,42px)/1.08 "CS Bergamot Stitched",Georgia,serif;margin:8px 0 13px;text-transform:lowercase}
    .module-workspace .arcade-game-details p{color:#e0d3c4;font:500 12px/1.65 system-ui;margin:0 0 14px;max-width:440px}
    .module-workspace .arcade-game-launch-actions{display:flex;flex-wrap:wrap;gap:8px}
    .module-workspace .arcade-game-launch-actions a,.module-workspace .arcade-game-launch-actions button,.module-workspace .arcade-game-links button{min-height:38px}
    .module-workspace .arcade-game-notice{display:block;margin:10px 0 0;color:#d9c2aa;font:500 10px/1.5 system-ui}
    .module-workspace .arcade-game-links{border-top:1px solid #795f3c;padding-top:12px}
    .module-workspace .arcade-game-links>span{font:700 10px/1.2 system-ui;text-transform:uppercase;letter-spacing:.12em;color:#efc76d}
    .module-workspace .arcade-game-quicklinks{display:flex;gap:10px;overflow-x:auto;padding:10px 1px 5px;scrollbar-width:thin}
    .module-workspace .arcade-quickgame{flex:0 0 110px;display:grid;gap:4px;min-height:0!important;padding:5px;border:1px solid #6e5a49;border-radius:10px;background:#30221e;color:#fff1d7;text-align:left;cursor:pointer}
    .module-workspace .arcade-quickgame.is-current{border-color:#efc76d;box-shadow:inset 0 0 0 1px #efc76d}
    .module-workspace .arcade-quickgame img{display:block;width:100%;height:50px;border-radius:6px;object-fit:cover}
    .module-workspace .arcade-quickgame span{font:600 10px/1.3 system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .module-workspace .arcade-quickgame:focus-visible{outline:3px solid #efc76d;outline-offset:2px}
    @media(max-width:690px){.module-workspace .arcade-game-feature{grid-template-columns:1fr}.module-workspace .arcade-game-cover{height:170px;object-position:center}.module-workspace .arcade-game-launcher{gap:14px}.module-workspace .arcade-game-details h3{font-size:25px}}

    /* Collapsible directory: native details/summary handles keyboard, pointer and touch. */
    .module-game-directory details{width:100%}
    .module-game-directory .arcade-directory-toggle{display:flex;gap:12px;align-items:center;cursor:pointer;list-style:none;padding:4px 2px 8px;user-select:none}
    .module-game-directory .arcade-directory-toggle::-webkit-details-marker{display:none}
    .module-game-directory .arcade-directory-toggle>span:first-child{font:400 24px/1.2 "CS Bergamot Stitched",Georgia,serif;text-transform:lowercase}
    .module-game-directory .arcade-directory-toggle small{font:600 11px/1.35 system-ui;color:#74675e;margin-left:auto}
    .module-game-directory .arcade-directory-chevron{font:700 24px/1 system-ui;transition:transform .2s ease;transform:rotate(0deg)}
    .module-game-directory details[open] .arcade-directory-chevron{transform:rotate(180deg)}
    .module-game-directory .arcade-directory-toggle:focus-visible{outline:3px solid #a53332;outline-offset:4px;border-radius:5px}
    .module-game-directory details>p{margin:2px 0 12px}
    .night-mode .module-game-directory .arcade-directory-toggle small{color:#ddd0c1}
    .module-game-directory h2{font:400 24px/1 "CS Bergamot Stitched",Georgia,serif;text-transform:lowercase}
    .module-game-directory-list{display:grid;gap:6px;margin-top:12px}
    .module-game-directory-row{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid #e5dccf;background:rgba(255,255,255,.55);border-radius:11px;padding:8px 10px}
    .module-game-directory-row b{display:flex;align-items:center;gap:9px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 11px/1.3 system-ui;color:#3a332f}
    .module-game-directory-row b img{width:34px;height:20px;flex:0 0 auto;object-fit:cover;border-radius:4px;background:#eee5dc}
    .module-game-directory-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto}
    .night-mode .module-game-directory-row{border-color:#514a45;background:#302c2a}
    .night-mode .module-game-directory-row b{color:#e9e2da}
    @media(max-width:560px){.module-workspace .module-arcade-screen{height:420px;border-width:8px}.module-game-directory-row{align-items:flex-start;flex-direction:column}.module-game-directory-actions{flex-wrap:wrap}}
    .module-station-preview{position:relative;isolation:isolate;height:clamp(250px,40vw,510px);margin:20px 0 0;overflow:hidden;border:9px solid #181313;border-radius:22px;background:#120d10;box-shadow:inset 0 0 0 2px rgba(255,255,255,.06),0 17px 34px rgba(25,15,17,.22)}
    .module-station-preview::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,8,12,.04),rgba(8,8,12,.12) 50%,rgba(8,8,12,.85));pointer-events:none}
    .module-station-preview img{display:block;width:100%;height:100%;object-fit:cover;object-position:center;filter:saturate(.98) contrast(1.06)}
    .module-station-preview figcaption{position:absolute;right:24px;bottom:22px;left:24px;z-index:2;display:flex;align-items:end;justify-content:space-between;gap:16px;color:#fff}
    .module-station-preview figcaption span{display:inline-flex;align-items:center;gap:7px;padding:7px 10px;border:1px solid rgba(255,255,255,.18);border-radius:999px;background:rgba(14,10,13,.66);font:800 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.13em;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
    .module-station-preview figcaption span i{width:7px;height:7px;border-radius:50%;background:#ef5d72;box-shadow:0 0 10px rgba(239,93,114,.82)}
    .module-station-preview figcaption strong{font:400 clamp(28px,5vw,54px)/.9 "CS Bergamot Stitched",Georgia,"Times New Roman",serif;text-shadow:0 3px 18px rgba(0,0,0,.92)}
    .module-workspace[data-module-key="notes"] .module-card:has(.qwiky-note-input){position:relative;overflow:hidden;border-radius:4px 4px 24px 4px;background:linear-gradient(145deg,#fff6a5,#f0d660);color:#3b3020;box-shadow:0 18px 35px rgba(70,52,22,.18);transform:rotate(-.25deg)}
    .module-workspace[data-module-key="notes"] .module-card:has(.qwiky-note-input)::after{content:"";position:absolute;right:0;bottom:0;width:52px;height:52px;background:linear-gradient(135deg,rgba(159,125,44,.30) 0 49%,#fff5a1 50%);filter:drop-shadow(-3px -3px 3px rgba(79,57,22,.10));pointer-events:none}
    .module-qwiky-label{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:14px;padding-bottom:11px;border-bottom:1px solid rgba(93,68,28,.2)}
    .module-qwiky-label strong{font:400 clamp(26px,4vw,43px)/.9 "CS Bergamot Stitched",Georgia,"Times New Roman",serif;text-transform:lowercase}
    .module-qwiky-label span{color:#715c36;font:800 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.11em;text-transform:uppercase}
    .module-workspace .qwiky-note-input{min-height:380px;border:0;border-radius:0;background:repeating-linear-gradient(to bottom,transparent 0,transparent 31px,rgba(111,82,33,.16) 32px);color:#3b3020;font:19px/32px "Comic Sans MS","Bradley Hand","Segoe Print",cursive;padding:8px 14px;box-shadow:none;resize:vertical}
    .module-workspace .qwiky-note-input:focus{border:0;box-shadow:inset 0 0 0 2px rgba(109,79,29,.16)}
    .module-workspace[data-module-key="notes"] .module-status{color:#705b36}
    body.night-mode .module-workspace[data-module-key="notes"] .module-card:has(.qwiky-note-input){filter:saturate(.82) brightness(.82)}
    @media(max-width:620px){.module-station-preview{height:260px;border-width:6px}.module-station-preview figcaption{right:14px;bottom:14px;left:14px}.module-qwiky-label{align-items:start;flex-direction:column}.module-workspace .qwiky-note-input{min-height:310px;font-size:17px}}
    @keyframes biglwaModuleArcadeStatic{0%{transform:translate(0,0)}25%{transform:translate(4%,-3%)}50%{transform:translate(-3%,4%)}75%{transform:translate(2%,3%)}100%{transform:translate(-2%,-2%)}}
  `;

  style.textContent += `
    /* Compact preservation pass: keep user settings but hide operational chrome. */
    .module-heading-actions.module-update-preferences{align-self:end;max-width:190px;position:relative;font:650 10px/1.2 system-ui;color:#665450}
    .module-update-preferences summary{cursor:pointer;text-align:right;list-style:none;opacity:.72}
    .module-update-preferences summary::-webkit-details-marker{display:none}
    .module-update-preferences[open] .module-update-privacy{position:absolute;z-index:8;top:26px;right:0;min-width:200px;padding:10px 12px;background:#fff8ee;border:1px solid #c9b0a8;border-radius:10px;box-shadow:0 6px 18px #291b1b22}
    .module-workspace[data-module-key="feed"] #biglwaFeedImportStatusRail{display:none!important}
    .module-workspace[data-module-key="feed"] .biglwa-feed-heading-tools{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
    .module-workspace[data-module-key="feed"] .biglwa-feed-heading-tools label{display:flex;align-items:center;gap:5px}
    .module-workspace[data-module-key="feed"] .biglwa-feed-heading-tools select{max-width:125px}
    .module-workspace[data-module-key="calendar"] .calendar-toolbar>.module-actions{display:flex;align-items:center;flex-wrap:wrap;gap:5px}
    .module-workspace[data-module-key="calendar"] #calOrbit{font-size:11px}
    .module-workspace[data-module-key="closet"] .closet-connect{flex-wrap:wrap}
    @media(min-width:1130px){
      .module-workspace[data-module-key="stream"] .module-heading p,
      .module-workspace[data-module-key="politc"] .module-heading p,
      .module-workspace[data-module-key="tools"] .module-heading p,
      .module-workspace[data-module-key="closet"] .module-heading p{
        max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.35
      }
    }
  `;
  document.head.appendChild(style);

  const workspace = document.createElement('section');
  workspace.id = 'moduleWorkspace';
  workspace.className = 'module-workspace';
  workspace.hidden = true;
  workspace.innerHTML = `<div class="module-shell"><div class="module-top"><button class="module-back" id="moduleBack" type="button">← Studio</button><span class="module-route">Studio / <b id="moduleRouteName">Module</b></span></div><div id="moduleWorkspaceBody"></div></div>`;
  const footer = $('.site-policy-footer', main);
  if (footer) main.insertBefore(workspace, footer); else main.appendChild(workspace);
  const pageAura = document.createElement('div');
  pageAura.className = 'module-page-aura';
  pageAura.setAttribute('aria-hidden','true');
  if (footer) main.insertBefore(pageAura, footer); else main.appendChild(pageAura);

  const body = $('#moduleWorkspaceBody');
  const routeName = $('#moduleRouteName');
  const moduleBack = $('#moduleBack');
  // Renderers replace the heading on mode changes. Preserve the original
  // navigation nodes and their listeners, including on custom pages.
  const navigation = moduleBack.parentElement;
  const shell = body.parentElement;
  function placeNavigation(){
    if (navigation.parentElement?.isConnected && navigation.parentElement!==shell) return;
    const heading = body.querySelector('.module-heading:has(> .module-heading-copy)');
    if (heading) heading.prepend(navigation);
    else if (navigation.parentElement!==shell) shell.insertBefore(navigation,body);
  }
  new MutationObserver(placeNavigation).observe(body,{childList:true,subtree:true});
const known = new Set(['create','veve','calendar','orbit','feed','connect','camera','diary','stream','library','archive','closet','trophies','rooms','room','boards','notes','projects','project','visualz','games','learn','didyouknow','map','tools','reviews','politc']);
const labels = {create:'Create',veve:'veve',calendar:'Calendar',orbit:'Orbit',feed:'myfeed',connect:'Connect',camera:'booth',diary:'Journal',stream:'Stream',library:'Library',archive:'Archive',closet:'Shop',trophies:'Trophies',rooms:'The Lounge',room:'The Lounge',boards:'Boards',notes:'sqwibbl/r',projects:'visualize/r',project:'visualize/r',visualz:'visualize/r',games:'Games',learn:'Did You Know?',didyouknow:'Did You Know?',map:'Map',tools:"l'wazi",reviews:'Wallpaper Reviews',politc:'Politque'};
  const desc = {create:'Start something and send it to the right part of BIGLWA.',veve:'Public discovery, user-selected sections and shared culture, shaped by real posts.',calendar:'Your events and deadlines, with Google Calendar managed through Orbit.',orbit:'Connect Instagram, TikTok, and Pinterest, and keep every other profile link in one place as a shareable link list.',feed:'All parts of your social body in one place, controlled by you.',connect:'Invite boo·kiniz to join Big LWA.',camera:'Use our booth to feel yourself or chat with other bookiniz using Big LWA.',diary:'A private writing page that autosaves in this browser.',stream:'LWA Radio, TV, live channels and independent broadcasts.',library:'Build a returnable shelf of texts, PDFs, links, cases, and research.',archive:'Record materials worth preserving with enough context to find them again.',closet:'Style your Studio, revisit unlocks and manage your listings.',trophies:'Keep awards, achievements, athletic results, race finishes, and the links that verify them in one personal trophy case.',rooms:'A shared-space prototype for conversation and working together.',boards:'Create visual/reference boards with names and context.',notes:'Sqwibs, conversations, long reads and streams. Your private writing stays below.',projects:'A creative home for visualeyez boards and visualslidez presentations.',visualz:'A creative home for visualeyez boards and visualslidez presentations.',games:'Small culture games and learning interactions.',learn:'A playable Did You Know? deck with answers, score, context, and sources.',map:'Pin places, memories, and projects. Your saved map stays in this browser.',tools:'Meet the blocks of the R/Lwazi seriez · create, edit, save and share.',politc:'Politics, elections, the pendulum, public records and reporting.'};

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const readJSON = (k, fallback=[]) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fallback)); } catch { return fallback; } };
  const writeJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  // Unscoped device flags cannot prove which member opted in.
  const quietUpdateKey = key => {
    const uid=window.BigLWAAccountStorage?.verifiedUid;
    if(!uid||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return null;
    return 'biglwaQuietUpdateV2:'+encodeURIComponent(uid)+':'+key;
  };
  function savedQuietUpdate(key){
    const slot=quietUpdateKey(key);
    try{return !!slot&&localStorage.getItem(slot)==='1'}catch{return false}
  }
  // Source-specific one-shadow face preview: shared with Skeleton Key.
  const shadowPalette=[
    ["instagram","Instagram","#f36b21","#ffad52"],
    ["deviantart","DeviantArt","#45ad47","#8bd48d"],
    ["tiktok","TikTok","#772dcc","#b77cff"],
    ["pinterest","Pinterest","#e60023","#ae0026"],
    ["facebook","Facebook","#1658be","#528ee7"],
    ["youtube","YouTube","#fff1ec","#e66e7e"],
    ["snapchat","Snapchat","#ffda00","#dfb800"],
    ["tumblr","Tumblr","#1b304b","#445c7b"],
    ["x","X","#0e0e0e","#535353"],
    ["soundcloud","SoundCloud","#ff7700","#ffc47b"],
    ["spotify","Spotify","#1db954","#72d99c"],
    ["drive","Google Drive","#e7be31","#4285f4"],
    ["calendar","Calendar","#4285f4","#6dbf9b"],
    ["goodreads","Goodreads","#7a5c3e","#bb9b6b"],
    ["letterboxd","Letterboxd","#2c3440","#f5b951"],
    ["imdb","IMDb","#e6a800","#f6d87c"],
    ["vsco","VSCO","#b51668","#da81af"],
    ["bereal","BeReal","#777b83","#b2b4b7"],
    ["substack","Substack","#da521b","#f6a372"],
    ["xbox","Xbox","#a3d65e","#479941"],
    ["other","Other source","#8f756e","#b7a19b"]
  ];
  function shadowKey(key){
    if(!['orbit','archive','feed','veve'].includes(key))return '';
    if(window.BigLWAShadowKey?.render)return window.BigLWAShadowKey.render(key).replace('<div ','<div tabindex="0" ');
    const ids=key==='orbit'?shadowPalette.filter(row=>row[0]!=='other'):
      shadowPalette.filter(row=>['instagram','tiktok','pinterest','facebook','youtube','snapchat','tumblr','x','other'].includes(row[0]));
    const face=key==='archive'?'#d9c6ee':'#f7cddd';
    return '<div class="module-shadow-key" tabindex="0" data-shadow-key="'+key+'" role="group" aria-label="Platform shadow key: widget face and one source shadow"><b>SHADOW KEY</b>'+
      ids.map(([id,label,color])=>'<span class="module-shadow-key-item" data-key-source="'+id+'"><i class="shadow-preview" aria-hidden="true" style="--key-face:'+face+';--key-shadow:'+color+'"></i>'+label+'</span>').join('')+'</div>';
  }
  // H1 title row + accessible key, followed by FULL-WIDTH description and a
  // directly clickable privacy checkbox. No hidden dropdown; preserve semantics
  // and readable, indexable text for SEO and assistive technology.
  const heading = (key, extra='') => {
    const hasKey=['orbit','archive','feed','veve'].includes(key);
    return `<div class="module-heading${hasKey?' module-heading--with-shadow':''}"><div class="module-heading-copy"><h1>${esc(labels[key] || key)}</h1></div>${hasKey?'<div class="module-heading-right">'+shadowKey(key)+'</div>':''}${key==='closet'?'<div class="module-heading-right" data-shop-section-slot></div>':''}<div class="module-heading-bottom"><p>${esc(desc[key] || 'A working BIGLWA space.')}${extra?` <strong>${esc(extra)}</strong>`:''}</p><label class="module-update-privacy" title="Publishing preferences: whether Studio updates stay private"><input type="checkbox" data-silent-update="${esc(key)}" ${savedQuietUpdate(key)?'checked':''}><span>Keep this update private</span></label></div></div>`;
  };
  const recordStudioUpdate = (key, title, detail='') => {
    const silent=$(`[data-silent-update="${CSS.escape(key)}"]`,body)?.checked||false;
    window.dispatchEvent(new CustomEvent('biglwa:studio-update',{detail:{title,source:labels[key]||key,detail,notified:!silent}}));
  };
  const listHtml = (items, type='item') => items.length ? items.map((x,i)=>`<div class="module-list-item"><div><b>${esc(x.title || x.name || x.text || type)}</b><small>${esc(x.meta || x.detail || x.date || '')}</small></div><button type="button" data-remove-item="${i}" aria-label="Remove">remove</button></div>`).join('') : `<div class="module-status">Nothing saved yet.</div>`;
  const calendarSourceLinkHtml = e => {
   const url=String(e?.url||'').trim();
   if(!/^https?:\/\//i.test(url))return e?.pop?'<small>Source date and attribution recorded; original link unavailable.</small>':'';
   const host=(()=>{try{return new URL(url).hostname.replace(/^www\./,'')}catch{return 'source'}})();
   const label=e.google?'Open in Google Calendar':e.un?'Read United Nations source':e.pop?'Read original article':'Open original source';
   return '<small>Source: '+esc(host)+'</small><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
  };
  const calendarHasExternalLink = e => /^https?:\/\//i.test(String(e?.url||'').trim());
  // Linked UN observances already appear in External overview. Keep unlinked
  // observances in the agenda so removing duplicates never hides an event.
  const calendarAgendaRows = rows => rows.filter(e=>!e.pop && !(e.un && calendarHasExternalLink(e)));
  const calendarExternalOverviewHtml = rows => {
   const sources=rows.filter(calendarHasExternalLink);
   if(!sources.length)return '<section class="calendar-external-overview" aria-label="External source overview"><h3>External overview</h3><p class="calendar-editorial-note">No external source links are available for the selected date.</p></section>';
   const counts=sources.reduce((map,e)=>{const host=(()=>{try{return new URL(String(e.url)).hostname.replace(/^www\./,'')}catch{return 'source'}})();map.set(host,(map.get(host)||0)+1);return map},new Map());
   return '<section class="calendar-external-overview" aria-label="External source overview"><h3>External overview</h3>'+
    '<p class="calendar-editorial-note">Read-only source links already present in first-party calendar data. BIG LWA does not fetch or summarize third-party pages here.</p>'+
    '<div class="calendar-external-summary">'+[...counts].map(([host,n])=>'<span>'+esc(host)+' · '+n+'</span>').join('')+'</div>'+
    '<div class="calendar-external-list">'+sources.map(e=>'<a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer"><b>'+esc(e.title)+'</b><small>'+esc(e.meta||'External source')+' ↗</small></a>').join('')+'</div></section>';
  };
  const safeOpen = url => { if(!url) return; const target=/^https?:\/\//i.test(url)?url:`https://${url}`; window.open(target,'_blank','noopener'); };
  const TROPHY_STORAGE = 'biglwaTrophiesV1';
  const trophyKinds = {'award':'Award','honor':'Honor / distinction','scholarship':'Scholarship / fellowship','achievement':'Achievement','milestone':'Personal milestone','record':'Record / personal best','race':'Race / marathon','athletic-result':'Athletic result','license':'License','certification':'Certification','diploma':'Diploma','degree':'Degree','ged':'GED / equivalency'};
  const trophyKindValue = value => Object.prototype.hasOwnProperty.call(trophyKinds,String(value||'')) ? String(value) : 'achievement';
  const trophyMonthValue = value => {const match=String(value||'').trim().match(/^(\d{4})-(0[1-9]|1[0-2])/);return match?`${match[1]}-${match[2]}`:''};
  const readTrophies = () => {
    const value=readJSON(TROPHY_STORAGE,[]);
    if(!Array.isArray(value))return [];
    return value.filter(item=>item&&typeof item==='object'&&String(item.title||'').trim()).map(item=>({title:String(item.title||'').trim(),kind:trophyKindValue(item.kind),organization:String(item.organization||'').trim(),date:trophyMonthValue(item.date),result:String(item.result||'').trim(),url:String(item.url||'').trim(),widget:String(item.widget||'').trim().slice(0,80)}));
  };
  const normalizeExternalUrl = raw => {
    const value=String(raw||'').trim();if(!value)return '';
    if(/^[a-z][a-z0-9+.-]*:/i.test(value)&&!/^https?:\/\//i.test(value))return null;
    try{const parsed=new URL(/^https?:\/\//i.test(value)?value:`https://${value}`);return parsed.protocol==='http:'||parsed.protocol==='https:'?parsed.href:null}catch{return null}
  };
  const formatTrophyDate = value => {
    const month=trophyMonthValue(value);if(!month)return '';
    const [year,index]=month.split('-').map(Number),date=new Date(Date.UTC(year,index-1,1));
    return date.toLocaleDateString(undefined,{year:'numeric',month:'long',timeZone:'UTC'});
  };
  const trophyProofLabel = url => {
    try{const host=new URL(url).hostname.toLowerCase().replace(/^www\./,'');return host==='athletic.net'||host.endsWith('.athletic.net')?'View on Athletic.net ↗':'View result or proof ↗'}catch{return 'View result or proof ↗'}
  };
  const trophyEntriesMarkup = items => items.length ? items.map((item,index)=>{
    const kind=trophyKindValue(item.kind),meta=[item.widget&&(trophyWidgetCatalog.find(([id])=>id===item.widget)?.[1]||item.widget),item.organization,formatTrophyDate(item.date)].filter(Boolean).join(' · '),url=normalizeExternalUrl(item.url);
    return `<article class="trophy-entry kind-${kind}"><div><div class="trophy-entry-head"><span class="trophy-kind">${esc(trophyKinds[kind])}</span><h3>${esc(item.title)}</h3></div>${meta?`<p class="trophy-meta">${esc(meta)}</p>`:''}${item.result?`<p class="trophy-result">${esc(item.result)}</p>`:''}${url?`<a class="trophy-proof" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(trophyProofLabel(url))}</a>`:''}</div><div class="trophy-entry-actions"><button type="button" data-trophy-sticker aria-label="Save trophy as sticker">sticker</button><button type="button" data-trophy-edit="${index}" aria-label="Edit ${esc(item.title)}">edit</button><button type="button" data-trophy-remove="${index}" aria-label="Remove ${esc(item.title)}">remove</button></div></article>`;
  }).join('') : `<div class="trophy-empty"><div><span class="trophy-empty-mark" aria-hidden="true">★</span><b>Your trophy case is ready.</b><p>Add an award, personal milestone, athletic result, or completed marathon when you have one to celebrate.</p></div></div>`;
  function syncTrophyCard(){
    const preview=$('#trophyPreview'),card=$('#trophies');if(!preview||!card)return;
    const items=readTrophies();
    // Preserve the Minecraft achievement thumbnail: only redraw optional saved entries.
    // Empty account state intentionally has no "No trophies yet" box under the image.
    preview.querySelectorAll('.trophy-preview-count,.trophy-preview-item,.trophy-preview-empty').forEach(el=>el.remove());
    if(items.length){
      const holder=document.createElement('div');
      holder.innerHTML=`<div class="trophy-preview-count">${items.length} ${items.length===1?'entry':'entries'} saved</div>${items.slice(0,3).map(item=>{const kind=trophyKindValue(item.kind);return `<div class="trophy-preview-item kind-${kind}"><span class="trophy-preview-dot" aria-hidden="true"></span><b>${esc(item.title)}</b><small>${esc(trophyKinds[kind])}</small></div>`}).join('')}`;
      preview.append(...holder.children);
    }
  }

  function renderCollection(key, fields, sample=[]){
    const storage=`biglwaModule_${key}`;
    const items=readJSON(storage,sample);
    const fieldMarkup=fields.map(f=>`<input class="module-input" name="${f.name}" placeholder="${esc(f.placeholder)}" ${f.type?`type="${f.type}"`:''}>`).join('');
    const feature=key==='stream'?`<figure class="module-station-preview"><img src="/assets/station-radio-room.webp?v=20260916-station-1" alt="Sticker-covered radio booth lit in red and blue with a host at a microphone" width="1920" height="1080" loading="lazy" decoding="async"><figcaption><span><i></i> ON AIR</span><strong>the station</strong></figcaption></figure>`:'';
    body.innerHTML = heading(key) + feature + `<div class="module-grid"><section class="module-card"><h2>Add</h2><p>Saved privately to your account. Check Settings for sync status.</p><form class="module-form" id="moduleCollectionForm">${fieldMarkup}<div class="module-actions"><button class="module-action" type="submit">Save</button>${key==='projects'?'<button class="module-action secondary" id="projectFeedUpload" type="button">Upload to Collective Feed</button>':''}</div></form><div class="module-status" id="moduleStatus"></div></section><section class="module-card"><h2>Saved</h2><div class="module-list" id="moduleCollectionList">${listHtml(items,key)}</div></section></div>`;
    if(key==='library'){
     const grid=$('.module-grid',body),fold=document.createElement('details');fold.className='library-notebook';
     const summary=document.createElement('summary');summary.textContent='Saved links & resources';grid.before(fold);fold.append(summary,grid);
    }
    const form=$('#moduleCollectionForm',body), list=$('#moduleCollectionList',body), status=$('#moduleStatus',body);
    const render=()=>{const cur=readJSON(storage,[]);list.innerHTML=listHtml(cur,key)};
    const syncWidget=()=>{if(key==='stream')document.dispatchEvent(new CustomEvent('biglwa:stream-updated'))};
    form.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(form);const vals=Object.fromEntries(fd.entries());const title=(vals.title||vals.name||'').trim();if(!title){status.textContent='Give it a name first.';return;}const meta=fields.slice(1).map(f=>vals[f.name]).filter(Boolean).join(' · ');const cur=readJSON(storage,[]);cur.unshift({title,meta,date:new Date().toLocaleDateString()});writeJSON(storage,cur);form.reset();status.textContent='Saved.';status.classList.add('ok');render();syncWidget();});
    const projectFeedUpload=$('#projectFeedUpload',body);if(projectFeedUpload)projectFeedUpload.onclick=async()=>{const fd=new FormData(form),title=String(fd.get('title')||'').trim(),meta=fields.slice(1).map(f=>String(fd.get(f.name)||'').trim()).filter(Boolean).join(' · ');if(!title){status.textContent='Give the project a name first.';return}projectFeedUpload.disabled=true;status.textContent='Uploading draft…';try{await window.__biglwaCollectivePublish?.createStudioDraft({source:'projects',title,caption:[title,meta].filter(Boolean).join(' · ')});status.textContent='Project saved to your account as a private feed draft. Open Collective Feed to choose whether to post it.';status.classList.add('ok')}catch(err){console.error(err);status.textContent=err?.message||'Could not upload the project.';status.classList.remove('ok')}finally{projectFeedUpload.disabled=false}};
    list.addEventListener('click',e=>{const b=e.target.closest('[data-remove-item]');if(!b)return;const cur=readJSON(storage,[]);cur.splice(Number(b.dataset.removeItem),1);writeJSON(storage,cur);render();syncWidget();});
  }

  function monthKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`}
  function dayKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
  function calendarGridDate(year,month,index){const first=new Date(year,month,1);return new Date(year,month,1-first.getDay()+index)}
  function miniCalendarMarkup(){
    const now=new Date(), start=new Date(now);start.setDate(now.getDate()-now.getDay());
    const dates=Array.from({length:14},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d});
    const geez=window.BigLWAGeezCalendar;
    const alt=geez?.supported&&localStorage.getItem('biglwaCalendarSystemV1')==='geez';
    const end=dates[13],monthLabel=alt?(geez.parts(start).name===geez.parts(end).name?geez.parts(start).name:geez.parts(start).name+' – '+geez.parts(end).name):start.getMonth()===end.getMonth()?start.toLocaleString(undefined,{month:'long'}):`${start.toLocaleString(undefined,{month:'short'})} – ${end.toLocaleString(undefined,{month:'short'})}`;
    const cells=dates.map(d=>{
      const key=dayKey(d),crush=calendarCrushOnDay(key);
      const classes=[...([0,6].includes(d.getDay())?['weekend']:[]),...(key===dayKey(now)?['today']:[])];
      const label=d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
      return `<span class="${classes.join(' ')}"${crush?' data-calendar-crush="'+crush.id+'" title="'+esc(crush.title)+'"':''} aria-label="${alt?geez.display(d)+' · ':''}${label}${crush?' · '+esc(crush.title):''}">${alt?geez.parts(d).day:d.getDate()}${crush?'<small class="calendar-crush-chip">'+crush.short+'</small>':''}</span>`;
    }).join('');
    return `<div class="calendar-mini" aria-label="Two week ${alt?'Ge’ez':'Gregorian'} calendar preview"><div class="calendar-mini-head"><span>${monthLabel}</span><span>${alt?'Ge’ez · ':''}2 weeks</span></div><div class="calendar-mini-weekdays">${['S','M','T','W','T','F','S'].map((day,i)=>`<span class="${i===0||i===6?'weekend':''}">${day}</span>`).join('')}</div><div class="calendar-mini-grid">${cells}</div></div>`;
  }

  let calendarGeneration=0;
  const calendarCrushes=[
    {id:'mcm',day:1,short:'MCM',name:'MCM',title:'Man Crush Monday'},
    {id:'tct',day:2,short:'TCT',name:'Tea Crush Tuesday',title:'Tea Crush Tuesday'},
    {id:'wcw',day:3,short:'WCW',name:'WCW',title:'Woman Crush Wednesday'}
  ];
  const nominationOwner=()=>String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'').trim();
  // Both pages use the original account-scoped keys so saved nominations follow their category.
  function nominationStore(){
    const ownerUid=nominationOwner();
    const suffix=ownerUid||'unowned-readonly';
    const key='biglwaPolitcNominationsV2:'+suffix;
    const hiddenKey='biglwaPolitcHiddenCuratedV2:'+suffix;
    const array=storageKey=>{const data=readJSON(storageKey,[]);return Array.isArray(data)?data:[]};
    return {ownerUid,key,hiddenKey,read:()=>ownerUid?array(key):[],hidden:()=>new Set(ownerUid?array(hiddenKey):[])};
  }
  function calendarCrushOnDay(key){
    const day=new Date(key+'T12:00:00').getDay();
    return calendarCrushes.find(crush=>crush.day===day);
  }
  function renderCalendarCrushes(container){
    const store=nominationStore();
    const portrait=item=>'<article class="politc-person">'+
      (item.photo?'<img src="'+esc(item.photo)+'" alt="Portrait of '+esc(item.name)+'" loading="lazy">':'')+
      '<strong>'+esc(item.name)+'</strong>'+
      (item.note?'<small>'+esc(item.note)+'</small>':'')+
      (/^https?:\/\//i.test(item.source||'')?'<a href="'+esc(item.source)+'" target="_blank" rel="noopener noreferrer">Profile ↗</a>':'')+
      '<button type="button" data-politc-delete="'+esc(item.id)+'" aria-label="Remove '+esc(item.name)+'">×</button></article>';
    const nominations=store.read();
    container.innerHTML='<h2>Weekly crushes</h2><div class="calendar-crush-grid">'+calendarCrushes.map(crush=>
      nominationPanel({...crush,subtitle:crush.id==='tct'?'Every Tuesday':crush.title},nominations,portrait)).join('')+'</div>';
    bindNominationPanels(container,store,()=>renderCalendarCrushes(container));
  }
  function nominationPanel(cat,nominations,portrait){
    const isPoster=cat.id==='hunting'||cat.id==='cunting';
    const people=nominations.filter(x=>x.category===cat.id);
    const firstPage=isPoster?24:people.length;
    return '<section class="politc-panel politc-collection-panel'+(isPoster?' politc-vintage-panel':'')+'" data-politc-season="'+cat.id+'">'+
      '<div class="politc-season-head"><div><h3>'+esc(cat.name)+'</h3><p class="politc-sub">'+esc(cat.subtitle)+'</p></div>'+
      '<div class="politc-season-tools"><span class="politc-record-count">'+people.length+' entries</span>'+
      '<button class="politc-nominate-button" type="button" data-politc-nominate="'+cat.id+'" aria-controls="politc-nominate-'+cat.id+'" aria-expanded="false">✦ Nominate</button></div></div>'+
      '<div class="politc-portraits">'+(people.length?people.map((person,i)=>{
        const html=portrait(person);
        return isPoster&&i>=firstPage?html.replace('<article class="politc-person',
          '<article hidden data-politc-paged="true" class="politc-person'):html;
       }).join(''):'<p class="politc-note politc-empty">No entries yet. Nominate someone to begin.</p>')+'</div>'+
      (isPoster&&people.length>firstPage?'<button type="button" class="politc-poster-load-more" data-politc-show-more="'+cat.id+'">Show 24 more · '+firstPage+' of '+people.length+' shown</button>':'')+
      '<div class="politc-nomination-drawer" id="politc-nominate-'+cat.id+'" hidden>'+
      '<form class="politc-form" data-politc-form="'+cat.id+'"><label>Nominee<input required name="name" maxlength="70" placeholder="Name"></label><label>Photo<input name="photo" type="file" accept="image/*"></label>'+
      (isPoster?'<label>Portrait style<select name="life"><option value="unknown">Status unknown · neutral</option><option value="living">Living · color</option><option value="deceased">Deceased · black & white</option></select></label>':'')+
      '<label>Caption / context<textarea name="note" maxlength="280" rows="2" placeholder="'+(isPoster?'Provide grounded context':'Add a caption or context')+'"></textarea></label><label>'+(isPoster?'Evidence':'Source')+' / profile link (optional)<input name="source" type="url" placeholder="https://"></label><button type="submit">Add nomination</button><small>Saved privately on this device. No threats, addresses, personal contact details, or harassment.'+(isPoster?' Distinguish allegations from findings.':'')+'</small></form></div></section>';
  }
  function bindNominationPanels(container,store,refresh){
    container.querySelectorAll('[data-politc-nominate]').forEach(button=>button.addEventListener('click',()=>{
      const drawer=container.querySelector('#politc-nominate-'+button.dataset.politcNominate);
      if(!drawer)return;
      const opening=drawer.hidden;
      drawer.hidden=!opening;
      button.setAttribute('aria-expanded',String(opening));
      if(opening)drawer.querySelector('input[name="name"]')?.focus();
    }));
    container.querySelectorAll('[data-politc-delete]').forEach(button=>button.addEventListener('click',()=>{
      const target=String(button.dataset.politcDelete||'');
      try{
        if(!store.ownerUid||store.ownerUid!==nominationOwner())throw Error();
        if(target.startsWith('curated-')){
          const curatedHidden=store.hidden();
          curatedHidden.add(target);
          writeJSON(store.hiddenKey,[...curatedHidden]);
        }else{
          writeJSON(store.key,store.read().filter(x=>String(x.id)!==target));
        }
        refresh();
      }catch(e){alert('Unable to save changes on this device.')}
    }));
    container.querySelectorAll('[data-politc-form]').forEach(form=>form.addEventListener('submit',async(e)=>{
      e.preventDefault();const fd=new FormData(form),name=String(fd.get('name')||'').trim(),note=String(fd.get('note')||'').trim(),source=String(fd.get('source')||'').trim();
      const selectedLife=String(fd.get('life')||'unknown');
      const life=['living','deceased','unknown'].includes(selectedLife)?selectedLife:'unknown';
      if(!name)return;
      const file=fd.get('photo');let photo='';
      if(file instanceof File&&file.size){
        if(file.size>2*1024*1024){alert('Please use an image smaller than 2 MB.');return;}
        photo=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>resolve('');reader.readAsDataURL(file);});
      }
      try{if(!store.ownerUid||store.ownerUid!==nominationOwner())throw Error('Sign in before saving nominations.');
        writeJSON(store.key,[...store.read(),{id:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),category:form.dataset.politcForm,name,note,source,photo,life}]);if(form.isConnected)refresh()}
      catch(err){alert('This browser could not save the nomination. Try a smaller photo.');}
    }));
  }

  // Local-clock positioning: provider instants are converted to the browser timezone.
  function calendarHourlyItems(key,local,remote){
    const day=new Date(key+'T00:00:00'),next=new Date(day);next.setDate(next.getDate()+1);
    const timed=[],allDay=[];
    const minute=d=>d<=day?0:d>=next?1440:d.getHours()*60+d.getMinutes()+d.getSeconds()/60;
    for(const e of local.filter(x=>x.date===key)){
      if(!/^\d{2}:\d{2}$/.test(e.time||'')){allDay.push({title:e.title});continue}
      const [h,m]=e.time.split(':').map(Number),start=h*60+m;
      const end=/^\d{2}:\d{2}$/.test(e.endTime||'')?e.endTime.split(':').map(Number).reduce((a,b)=>a*60+b):start+60;
      timed.push({title:e.title,start,end:Math.min(1440,Math.max(start+15,end)),google:false});
    }
    for(const e of remote){
      if(e.start?.date){if(key>=e.start.date&&key<(e.end?.date||e.start.date+'x'))allDay.push({title:e.summary||'Untitled Google event',google:true});continue}
      const start=new Date(e.start?.dateTime),end=new Date(e.end?.dateTime||e.start?.dateTime);
      if(!Number.isFinite(+start)||!Number.isFinite(+end)||start>=next||end<day||(+end===+day&&+start!==+end))continue;
      const a=minute(start),b=Math.min(1440,Math.max(a+15,minute(end)));
      timed.push({title:e.summary||'Untitled Google event',start:a,end:b,google:true});
    }
    // Allocate overlapping events to independent columns, including transitive groups.
    timed.sort((a,b)=>a.start-b.start||a.end-b.end);
    let group=[],groupEnd=-1,lanes=[];
    const finish=()=>{for(const item of group)item.lanes=lanes.length||1;group=[];lanes=[];groupEnd=-1};
    for(const item of timed){if(item.start>=groupEnd)finish();let lane=lanes.findIndex(end=>end<=item.start);if(lane<0)lane=lanes.length;lanes[lane]=item.end;item.lane=lane;group.push(item);groupEnd=Math.max(groupEnd,item.end)}
    finish();return {timed,allDay};
  }
  function renderCalendar(){
    const instance=++calendarGeneration;
    const calendarContent=document.createElement('div');
    const crushSection=document.createElement('section');
    crushSection.className='calendar-crushes';
    body.replaceChildren(calendarContent);
    renderCalendarCrushes(crushSection);
    const storage='biglwaModule_calendar';
    let view=readJSON('biglwaCalendarView',null);if(!view||!Number.isInteger(view.year)||!Number.isInteger(view.month))view={year:new Date().getFullYear(),month:new Date().getMonth()};
    let selected=localStorage.getItem('biglwaCalendarSelected')||dayKey(new Date()),remote=[],syncMessage='',loaded='',requestId=0;
    let layout=['day','week','month'].includes(localStorage.getItem('biglwaCalendarLayoutV1'))?localStorage.getItem('biglwaCalendarLayoutV1'):'month',popState=window.BigLWAPopCultureCalendar?.state?.(selected)||'idle';
    const geez=window.BigLWAGeezCalendar;
    const geezSupported=Boolean(geez?.supported);
    let calendarMode=geezSupported&&localStorage.getItem('biglwaCalendarSystemV1')==='geez'?'geez':'gregorian';
    let geezAnchor=new Date(selected+'T12:00:00');
    workspace.dataset.calendarMode=calendarMode;
    const records=()=>{const data=readJSON(storage,[]);return Array.isArray(data)?data:[]};
    const isCalendarEvent=r=>r?.recordType==='personal-calendar-event'||r?.recordType==='saved-calendar-link';
    const events=()=>records().filter(isCalendarEvent);
    const saveEvents=items=>writeJSON(storage,[...records().filter(r=>!isCalendarEvent(r)),...items]);
    const active=()=>instance===calendarGeneration&&routeName.textContent==='Calendar'&&!workspace.hidden;
    const onDay=(e,key)=>{if(e.start?.date)return key>=e.start.date&&key<(e.end?.date||e.start.date+'x');const s=new Date(e.start?.dateTime),end=new Date(e.end?.dateTime||e.start?.dateTime),day=new Date(key+'T00:00:00'),next=new Date(day);next.setDate(next.getDate()+1);return s<next&&end>=day&&(end>day||s.getTime()===end.getTime())};
    const googleRows=key=>remote.filter(e=>onDay(e,key)).map(e=>({title:e.summary||'Untitled Google event',meta:'Google · '+(e.start?.date?'All day':new Date(e.start.dateTime).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})),google:true,url:e.htmlLink||''}));
    const calendarGrid=()=>{
      if(calendarMode==='geez'&&geezSupported){
        const grid=geez.grid(geezAnchor);
        if(grid)return {geez:true,grid,dates:grid.dates};
      }
      return {geez:false,grid:null,dates:Array.from({length:42},(_,i)=>calendarGridDate(view.year,view.month,i))};
    };
    const hourlyDates=()=>{const start=new Date(selected+'T12:00:00');if(layout==='week')start.setDate(start.getDate()-start.getDay());return Array.from({length:layout==='week'?7:1},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d})};
    let hourScroll=null,formDraft={title:'',time:'',endTime:''};
    const draw=()=>{
      const previousScroll=calendarContent.querySelector('.calendar-hour-scroll');if(previousScroll)hourScroll={top:previousScroll.scrollTop,left:previousScroll.scrollLeft};
      const previousForm=calendarContent.querySelector('#calendarEventForm');if(previousForm){const data=new FormData(previousForm);formDraft={title:String(data.get('title')||''),time:String(data.get('time')||''),endTime:String(data.get('endTime')||'')}}
      const all=events(),connected=window.__biglwaGoogleOrbit?.state.connected;const unRows=key=>window.BigLWAObservances?.onDay(key)||[];const popRows=key=>window.BigLWAPopCultureCalendar?.onDay(key)||[];
      const monthGrid=calendarGrid(),isGeez=monthGrid.geez;
      workspace.dataset.calendarMode=isGeez?'geez':'gregorian';
      const gMonth=monthGrid.grid?.month;
      const days=monthGrid.dates.map(d=>{
        const key=dayKey(d),gPart=isGeez?geez.parts(d):null;
        const inMonth=isGeez?(gPart?.month===gMonth?.month&&gPart?.year===gMonth?.year):d.getMonth()===view.month;
        const dateLabel=isGeez?geez.display(d)+' · '+d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
        const crush=calendarCrushOnDay(key),items=[...all.filter(x=>x.date===key),...googleRows(key)];
        const limit=crush?2:3;
        return '<button class="calendar-day '+([0,6].includes(d.getDay())?'weekend ':'')+(!inMonth?'other ':'')+(selected===key?'selected ':'')+(key===dayKey(new Date())?'today':'')+'" data-cal-date="'+key+'" type="button" aria-label="'+esc(dateLabel)+'"'+(crush?' data-calendar-crush="'+crush.id+'"':'')+'>'+
          '<span class="calendar-day-num">'+(isGeez?gPart.day:d.getDate())+'</span>'+
          (crush?'<span class="calendar-crush-chip" title="'+esc(crush.title)+'" aria-label="'+esc(crush.title)+'">'+crush.short+'</span>':'')+
          items.slice(0,limit).map(e=>{const label=e.google?'G · '+e.title:e.title;return '<span class="calendar-event-chip" title="'+esc(label)+'" aria-label="'+esc(label)+'"><span class="calendar-event-chip-label">'+esc(label)+'</span></span>'}).join('')+
          (items.length>limit?'<small>+'+(items.length-limit)+' more</small>':'')+'</button>';
      }).join('');
      const local=all.filter(x=>x.date===selected),readOnlyRows=[...googleRows(selected),...unRows(selected),...popRows(selected)];
      const selectedCrush=calendarCrushOnDay(selected);
      const historyRows=readOnlyRows.filter(e=>e.pop);
      const popHistoryHtml='<section class="calendar-pop-history-shelf" aria-label="Pop culture history for this date">'+
        '<h3>Pop culture history</h3>'+
        (historyRows.length?'<p class="calendar-editorial-note">Metadata pulled from Writer of Pop Culture · read-only</p>'+
          historyRows.map(e=>'<article class="module-list-item" data-calendar-pop-history="1">'+
            (e.image?'<img class="calendar-pop-image" src="'+esc(e.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'')+
            '<div><b>'+esc(e.title)+'</b><small>'+esc(e.meta)+'</small><small>'+esc(e.description)+'</small>'+
            '<a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">'+(e.writerOfPop?'Read the Writer of Pop Culture story ↗':'Read original article ↗')+'</a></div></article>').join(''):
          (popState==='loading'?'<p class="calendar-editorial-note" role="status">Checking Writer of Pop Culture for this date…</p>':
            popState==='error'?'<p class="calendar-editorial-note" role="status">Writer of Pop Culture could not be reached; showing the reviewed fallback when available.</p>':
            '<p class="calendar-editorial-note">No Writer of Pop Culture entry is available for this date yet.</p>'))+
        '<a class="calendar-editorial-note" href="https://writerofpop.com/this-day-in-pop-culture-history/" target="_blank" rel="noopener noreferrer">Browse This Day in Pop Culture History ↗</a></section>';
      // Source access is always available, but headlines are not presented as
      // dated calendar events unless a verified historical date is recorded.
      const newsHtml='<section class="calendar-news-shelf" aria-label="News and reporting sources">'+
        '<h3>Articles & reporting</h3>'+
        '<p class="calendar-editorial-note">Compare reporting from named publishers. These are links to their sites, not a claim of political neutrality or a live news feed.</p>'+
        '<div class="calendar-news-links">'+
          '<a href="https://www.aljazeera.com/news/2026/11/15/al-jazeera-english-marks-20-years-stories-that-shaped-the-journey" target="_blank" rel="noopener noreferrer">Al Jazeera · 20 years of English news <small>Article · 15 Nov 2026</small></a>'+
          '<a href="https://www.aljazeera.com/news/" target="_blank" rel="noopener noreferrer">Al Jazeera <small>Latest reporting</small></a>'+
          '<a href="https://apnews.com/" target="_blank" rel="noopener noreferrer">Associated Press <small>News wire</small></a>'+
          '<a href="https://www.reuters.com/world/" target="_blank" rel="noopener noreferrer">Reuters <small>World reporting</small></a>'+
        '</div></section>';
      const crushAgenda=selectedCrush?'<div class="module-list-item calendar-crush-agenda" data-calendar-crush="'+selectedCrush.id+'"><div><strong>'+esc(selectedCrush.title)+'</strong><small>Weekly · BIG LWA</small></div></div>':'';
      const monthLabel=isGeez?geez.label(monthGrid.grid.start):new Date(view.year,view.month,1).toLocaleString(undefined,{month:'long',year:'numeric'});
      const chosenDate=new Date(selected+'T12:00:00');
      const selectedLabel=isGeez?geez.display(chosenDate):chosenDate.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
      const hourDates=hourlyDates();
      const hourlyLabel=d=>(isGeez?geez.display(d)+' · ':'')+d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
      const clock=m=>{const date=new Date(2000,0,1,0,Math.min(1439,Math.floor(m)));return date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})};
      const hourlyColumns=hourDates.map(d=>{const key=dayKey(d),items=calendarHourlyItems(key,all,remote),crush=calendarCrushOnDay(key);return {key,d,items,crush}});
      const weekLabel=hourlyLabel(hourDates[0])+' – '+hourlyLabel(hourDates[hourDates.length-1]);
      const dayReaderHtml='<div class="calendar-day-reader calendar-hour-reader" data-calendar-reader="1" role="region" aria-label="Hourly personal calendar">'+
        '<div class="calendar-reader-head"><span class="calendar-reader-kicker">'+(layout==='week'?'Week schedule':'Full day view')+'</span><span class="calendar-reader-date">'+esc(layout==='week'?weekLabel:selectedLabel)+'</span></div>'+
        '<div class="calendar-hour-scroll" tabindex="0" aria-label="Scrollable hourly calendar"><div class="calendar-hour-grid" style="--calendar-column-count:'+hourlyColumns.length+'">'+
        '<div class="calendar-hour-corner">All day</div>'+hourlyColumns.map(({key,d,items,crush})=>'<div class="calendar-hour-heading"><button type="button" data-hour-date="'+key+'" aria-pressed="'+(key===selected)+'">'+esc(hourlyLabel(d))+'</button><div class="calendar-hour-allday">'+(crush?'<span class="calendar-hour-crush" data-calendar-crush="'+crush.id+'">'+esc(crush.short)+'</span>':'')+items.allDay.map(e=>'<span class="calendar-hour-all-event" title="'+esc(e.title)+'">'+esc(e.title)+'</span>').join('')+'</div></div>').join('')+
        '<div class="calendar-hour-labels">'+Array.from({length:24},(_,h)=>'<span>'+esc(clock(h*60))+'</span>').join('')+'</div>'+
        hourlyColumns.map(({key,items})=>'<div class="calendar-hour-column">'+Array.from({length:48},(_,i)=>'<button type="button" class="calendar-hour-slot" data-hour-date="'+key+'" data-hour-time="'+String(Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00')+'" aria-label="Add event '+esc(key+' '+clock(i*30))+'"></button>').join('')+
          items.timed.map(e=>'<button type="button" class="calendar-hour-event'+(e.google?' is-google':'')+'" data-hour-date="'+key+'" title="'+esc(e.title+' · '+clock(e.start)+' – '+clock(e.end))+'" style="--event-top:'+e.start+';--event-length:'+Math.max(15,e.end-e.start)+';--event-lane:'+e.lane+';--event-lanes:'+e.lanes+'"><strong>'+esc(e.title)+'</strong><small>'+esc(clock(e.start)+' – '+clock(e.end))+'</small></button>').join('')+
          (key===dayKey(new Date())?'<span class="calendar-now-line" style="--now-minute:'+(new Date().getHours()*60+new Date().getMinutes())+'"></span>':'')+'</div>').join('')+'</div></div></div>';
      const calendarWeekdays=isGeez?['እሑ','ሰኞ','ማክ','ረቡ','ሐሙ','ዓር','ቅዳ']:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      const modeTabs='<nav class="calendar-modes" role="tablist" aria-label="Calendar systems">'+
        '<button type="button" role="tab" data-calendar-mode="gregorian" aria-selected="'+(!isGeez)+'">Gregorian</button>'+
        '<button type="button" role="tab" data-calendar-mode="geez" aria-selected="'+isGeez+'"'+(geezSupported?'':' disabled title="Ge’ez calendar is not supported in this browser"')+'>Pre-colonial</button></nav>';
      const viewTabs='<nav class="calendar-view-tabs" role="tablist" aria-label="Calendar layout">'+
        '<button type="button" role="tab" data-calendar-view="month" aria-selected="'+(layout==='month')+'">Month</button>'+
        '<button type="button" role="tab" data-calendar-view="week" aria-selected="'+(layout==='week')+'">Week</button>'+ 
        '<button type="button" role="tab" data-calendar-view="day" aria-selected="'+(layout==='day')+'">Day</button></nav>';
      const conversionNote=isGeez?'<p class="calendar-geez-note">Ge’ez Calendar · 13 months · '+esc(chosenDate.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))+' Gregorian equivalent. Your events and Google sync keep their original dates.</p>':'';
      calendarContent.innerHTML=heading('calendar')+modeTabs+viewTabs+'<p class="module-status" role="status">'+esc(syncMessage||(connected?'Google Calendar connected through Orbit.':'Connect Google Calendar in Orbit to see your events here.'))+'</p><div class="calendar-shell" data-calendar-layout="'+layout+'"><section class="calendar-board"><div class="calendar-toolbar"><div class="module-actions"><button class="module-action ghost" id="calPrev" aria-label="'+(layout==='day'?'Previous day':layout==='week'?'Previous week':'Previous month')+'">←</button><button class="module-action ghost" id="calToday">Today</button><button class="module-action ghost" id="calOrbit" type="button">Manage in Orbit</button></div><h2>'+esc(layout==='day'?selectedLabel:layout==='week'?weekLabel:monthLabel)+'</h2><div class="module-actions"><button class="module-action ghost" id="calNext" aria-label="'+(layout==='day'?'Next day':layout==='week'?'Next week':'Next month')+'">→</button>'+(connected?'<button class="module-action ghost" id="calRefresh" type="button">Refresh</button>':'')+'</div></div>'+(layout!=='month'?dayReaderHtml:'<div class="calendar-weekdays">'+calendarWeekdays.map((x,i)=>'<span class="'+(i===0||i===6?'weekend':'')+'">'+x+'</span>').join('')+'</div><div class="calendar-days">'+days+'</div>')+'</section><aside class="module-card"><h2>'+esc(selectedLabel)+'</h2>'+conversionNote+'<p>Your schedule contains personal and imported events. Cultural history and UN observances stay in this sidebar. Google events are read-only; new local events are saved in this browser.</p><form class="module-form" id="calendarEventForm"><input class="module-input" name="title" placeholder="Event title" required><label>Start <input class="module-input" type="time" name="time"></label><label>End (optional) <input class="module-input" type="time" name="endTime"></label><button class="module-action" type="submit">Add local event</button></form><div class="module-list" id="calendarSelectedEvents">'+crushAgenda+listHtml(local,'event')+calendarAgendaRows(readOnlyRows).map(e=>'<div class="module-list-item"><div><b>'+esc(e.title)+'</b><small>'+esc(e.meta)+'</small>'+calendarSourceLinkHtml(e)+'</div></div>').join('')+'</div>'+calendarExternalOverviewHtml(readOnlyRows)+popHistoryHtml+newsHtml+'</aside></div>';
      const currentForm=calendarContent.querySelector('#calendarEventForm');for(const [key,value] of Object.entries(formDraft))if(currentForm?.elements[key])currentForm.elements[key].value=value;
      const scroller=calendarContent.querySelector('.calendar-hour-scroll');if(scroller){scroller.scrollTop=hourScroll?.top??(7*52);scroller.scrollLeft=hourScroll?.left??0}
      // Keep the existing nomination section in the left calendar panel on every redraw.
      calendarContent.querySelector('.calendar-board').append(crushSection);
      if(historyRows.length)window.BigLWASourceBrief?.mount(calendarContent,historyRows.map(e=>({title:e.title,url:e.url,snippet:e.description})), 'Summarize these cultural anniversaries, preserving each event date and original context.');
      const actualHeading=calendarContent.querySelector('.module-heading h1');
      if(actualHeading)actualHeading.textContent=isGeez?'Ge’ez Calendar':'Calendar';
      const loadPop=()=>{
        const api=window.BigLWAPopCultureCalendar;if(!api?.load)return;
        const key=selected;popState=api.state?.(key)||'loading';draw();
        api.load(key).then(()=>{
          if(!active()||selected!==key)return;
          popState=api.state?.(key)||'ready';draw();
        }).catch(()=>{if(active()&&selected===key){popState='error';draw()}});
      };
      $$('.calendar-modes [data-calendar-mode]',calendarContent).forEach(button=>{
        button.onclick=()=>{
          const requested=button.dataset.calendarMode;
          if(requested==='geez'&&!geezSupported||requested===calendarMode)return;
          calendarMode=requested;
          workspace.dataset.calendarMode=calendarMode;
          if(calendarMode==='geez')geezAnchor=new Date(selected+'T12:00:00');
          else{
            const d=new Date(selected+'T12:00:00');
            view={year:d.getFullYear(),month:d.getMonth()};
            writeJSON('biglwaCalendarView',view);
          }
          try{localStorage.setItem('biglwaCalendarSystemV1',calendarMode);}catch{}
          remote=[];loaded='';++requestId;draw();load();loadPop();
        };
      });
      $$('.calendar-view-tabs [data-calendar-view]',calendarContent).forEach(button=>{
        button.onclick=()=>{
          const requested=button.dataset.calendarView;
          if(requested===layout||!['month','week','day'].includes(requested))return;
          layout=requested;
          try{localStorage.setItem('biglwaCalendarLayoutV1',layout)}catch{}
          hourScroll=null;draw();load();if(layout!=='month')loadPop();
        };
      });
      const change=n=>{
        if(layout!=='month'){
          const d=new Date(selected+'T12:00:00');d.setDate(d.getDate()+n*(layout==='week'?7:1));selected=dayKey(d);
          view={year:d.getFullYear(),month:d.getMonth()};writeJSON('biglwaCalendarView',view);
          localStorage.setItem('biglwaCalendarSelected',selected);
          if(calendarMode==='geez'&&geezSupported)geezAnchor=new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);
          remote=[];loaded='';++requestId;draw();load();loadPop();return;
        }
        if(calendarMode==='geez'&&geezSupported){
          const next=geez.shift(geezAnchor,n);if(!next)return;
          geezAnchor=next;
        }else{
          const d=new Date(view.year,view.month+n,1);view={year:d.getFullYear(),month:d.getMonth()};
          writeJSON('biglwaCalendarView',view);
        }
        remote=[];loaded='';++requestId;draw();load();
      };
      $('#calPrev',body).onclick=()=>change(-1);$('#calNext',body).onclick=()=>change(1);
      $('#calToday',body).onclick=()=>{const n=new Date();view={year:n.getFullYear(),month:n.getMonth()};selected=dayKey(n);geezAnchor=new Date(n.getFullYear(),n.getMonth(),n.getDate(),12);writeJSON('biglwaCalendarView',view);localStorage.setItem('biglwaCalendarSelected',selected);remote=[];loaded='';++requestId;draw();load();loadPop()};
      $('#calOrbit',body).onclick=()=>openModule('orbit');
      const refresh=$('#calRefresh',body);if(refresh)refresh.onclick=()=>{loaded='';load();loadPop()};
      $$('.calendar-day',body).forEach(btn=>btn.onclick=()=>{selected=btn.dataset.calDate;localStorage.setItem('biglwaCalendarSelected',selected);draw();loadPop()});
      $$('[data-hour-date]',calendarContent).forEach(btn=>btn.onclick=()=>{const date=btn.dataset.hourDate,time=btn.dataset.hourTime;selected=date;localStorage.setItem('biglwaCalendarSelected',selected);if(time){const f=$('#calendarEventForm',body);f.elements.time.value=time;f.elements.endTime.value=''}draw();loadPop();if(time)$('#calendarEventForm',body)?.elements.title.focus({preventScroll:true})});
      $('#calendarEventForm',body).onsubmit=e=>{e.preventDefault();const fd=new FormData(e.currentTarget),title=String(fd.get('title')||'').trim(),time=fd.get('time')||'',endTime=fd.get('endTime')||'';if(!title)return;if(endTime&&(!time||endTime<=time)){e.currentTarget.elements.endTime.setCustomValidity('End must be after start.');e.currentTarget.elements.endTime.reportValidity();e.currentTarget.elements.endTime.oninput=()=>e.currentTarget.elements.endTime.setCustomValidity('');return}const cur=events();cur.push({id:crypto.randomUUID(),recordType:'personal-calendar-event',source:'member',title,date:selected,time,endTime,meta:[selected,time+(endTime?' – '+endTime:'')].filter(Boolean).join(' · ')});saveEvents(cur);window.dispatchEvent(new Event('biglwa:personal-calendar-changed'));e.currentTarget.reset();formDraft={title:'',time:'',endTime:''};draw()};
      $('#calendarSelectedEvents',body).onclick=e=>{const b=e.target.closest('[data-remove-item]');if(!b)return;const cur=events(),indexes=cur.map((x,i)=>x.date===selected?i:-1).filter(i=>i>=0),idx=indexes[Number(b.dataset.removeItem)];if(idx!==undefined){cur.splice(idx,1);saveEvents(cur);window.dispatchEvent(new Event('biglwa:personal-calendar-changed'));draw()}};
    };
    async function load(){
      const orbit=window.__biglwaGoogleOrbit;if(!orbit?.state.connected||!orbit.calendarEvents)return;
      const range=calendarGrid();
      if(layout!=='month')range.dates=hourlyDates().map(d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()));
      const key=calendarMode+':'+dayKey(range.dates[0])+':'+range.dates.length;
      if(loaded===key)return;loaded=key;const id=++requestId;
      syncMessage='Loading Google events…';draw();
      try{
        const start=range.dates[0],end=new Date(range.dates[range.dates.length-1]);
        end.setDate(end.getDate()+1);
        const items=await orbit.calendarEvents(start.toISOString(),end.toISOString());if(id!==requestId||!active())return;remote=items;syncMessage='Google events refreshed from Orbit.'}
      catch(e){if(id!==requestId||!active())return;remote=[];loaded='';syncMessage=e.message}
      if(active())draw();
    }
    draw();load();
    const popApi=window.BigLWAPopCultureCalendar;
    if(popApi?.load){
      popState=popApi.state?.(selected)||'loading';draw();
      popApi.load(selected).then(()=>{if(active()){popState=popApi.state?.(selected)||'ready';draw()}})
        .catch(()=>{if(active()){popState='error';draw()}});
    }
    window.BigLWAObservances?.load().then(()=>{if(active())draw()}).catch(()=>{});
  }

  /* Primary Orbit contains API-backed accounts. Link-only destinations live in Planetary. */
  const ORBIT_APPS=[
    ['instagram','IG','Instagram','#ffab63'],['threads','@','Threads','#171717'],['facebook','FB','Facebook','#1658be'],
    ['tiktok','TT','TikTok','#772dcc'],['pinterest','P','Pinterest','#e60023'],
    ['x','𝕏','X','#080808'],['snapchat','SC','Snapchat','#ffeb00'],
    ['tumblr','T','Tumblr','#1b304b'],['youtube','YT','YouTube','#d0202f'],['twitch','TW','Twitch','#9146ff'],['discord','DC','Discord','#5865f2']
  ];
  // Planned provider logins only. No OAuth, no fares, no secrets, no callbacks.
  const ORBIT_PLANNED=[
    ['uber','UB','Uber','#111111'],
    ['lyft','LF','Lyft','#ea0b8c']
  ];
  const PLANETARY_APPS=[
    ['soundcloud','SC','SoundCloud','#e2622a'],['spotify','SP','Spotify','#1db954'],
    ['drive','GD','Google Drive','#e7be31'],['calendar','GC','Google Calendar','#4285f4'],
    ['goodreads','GR','Goodreads','#7a5c3e'],['letterboxd','LB','Letterboxd','#2c3440'],
    ['imdb','IMDb','IMDb','#e6a800'],['deviantart','DA','DeviantArt','#45ad47'],
     ['vsco','VS','VSCO','#b51668'],['bereal','BR','BeReal','#777b83'],
     ['substack','S','Substack','#da521b'],['xbox','XB','Xbox','#a3d65e'],
    ['website','WWW','My website','rgb(var(--aura-rgb,216,95,109))'],
    ['whatsapp','WA','WhatsApp','#25d366']
  ];
  const ORBIT_OAUTH_PROVIDERS=['x','snapchat','tumblr','threads','twitch','discord','deviantart'];
  async function unlinkOrbitProvider(k){
    const clients={instagram:window.__biglwaInstagramOrbit,tiktok:window.__biglwaTikTokOrbit,pinterest:window.__biglwaPinterest,youtube:window.__biglwaGoogleOrbit,calendar:window.__biglwaGoogleOrbit};
    if(ORBIT_OAUTH_PROVIDERS.includes(k)){if(!window.BigLWAOrbitOAuth?.disconnect)throw Error('Orbit provider is still loading.');await window.BigLWAOrbitOAuth.disconnect(k)}
    else if(k==='facebook'){if(window.BigLWAFacebookPersonal?.state?.connected)await window.BigLWAFacebookPersonal.disconnect();if(window.__biglwaFacebookOrbit?.state?.connected)await window.__biglwaFacebookOrbit.disconnect()}
    else if(clients[k]?.disconnect)await clients[k].disconnect();
    if(!window.__biglwaConnections?.forget)throw Error('Account connection manager is still loading.');
    await window.__biglwaConnections?.forget?.(k);
    if(window.BigLWAOrbitAccountLinks?.get?.()?.[k])await window.BigLWAOrbitAccountLinks.save(k,'');
  }
  // Drive is deliberately link-only. Google Identity now requests only the
  // read-only YouTube and Calendar scopes that back these two live rows.
  const ORBIT_CONNECTED=new Set(['instagram','tiktok','pinterest','facebook','youtube','calendar']);
  const ORBIT_LIVE=new Set(['instagram','tiktok','pinterest','facebook','youtube','calendar']);
  // Preserve the established full planetary directory; planned providers are
  // surfaced after it instead of reordering the existing uniform cards.
  const ORBIT_DIRECTORY_APPS=[...ORBIT_APPS,...PLANETARY_APPS];
  const ORBIT_PLANNED_IDS=new Set(ORBIT_PLANNED.map(([k])=>k));
  const ORBIT_PLANNED_NOTE='Planned provider login; server OAuth is not enabled yet. This provider is not configured for sign-in yet. A public app ID or saved profile link does not mean a connected OAuth session. No estimated fares or saved music data are requested here.';
  const ORBIT_TWITCH_NOTE='TWITCH · stream availability is determined by the creator. No affiliation or live-broadcast status is implied by the creator directory.';
  const ORBIT_APP_NAMES=Object.fromEntries([...ORBIT_DIRECTORY_APPS,...ORBIT_PLANNED].map(([k,,n])=>[k,n]));
  /* Each API's chip wears that API's own colour. They were all one black pill, which read as
     a row of dead black dots with unreadable lettering rather than as a list of services.
     The lettering is pinned white on top so it survives the widget colour rules above. */
  const orbitBadge=(g,tint)=>'<span class="orbit-platform-badge" aria-hidden="true" style="background:'+tint+'">'+esc(g)+'</span>';
  const orbitLinks=()=>window.BigLWAOrbitAccountLinks?.get?.() ?? readJSON('biglwaOrbitLinks',{});
  const orbitConnected=()=>{
    const rows=[];
    for(const id of ORBIT_OAUTH_PROVIDERS){const item=window.BigLWAOrbitOAuth?.get?.(id);if(item)rows.push(item)}
    try{rows.push(...Object.values(window.__biglwaConnections?.connections?.()||{}).filter(row=>row&&row.id&&row.link).map(row=>({...row})))}catch{}
    // Google Identity Services returns a short-lived in-memory access token;
    // it is not an account-level token nor a public profile link. Reflect it in
    // the two Google-backed Orbit rows only for the signed-in member who authorized it.
    try{
      const google=window.__biglwaGoogleOrbit;
      const uid=String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'').trim();
      const active=google?.state?.connected&&google?.state?.uid===uid&&
        google.hasActiveToken?.()===true&&uid&&
        !document.documentElement.classList.contains('biglwa-preview-mode');
      if(active){
        for(const id of ['youtube','calendar']){
          rows.push({id,label:id==='calendar'?'Google Calendar':'YouTube',
            name:id==='youtube'?google.state.youtube?.snippet?.title||'YouTube authorized':'Google Calendar authorized',
            verifiedFromProvider:true,googleSession:true,link:''});
        }
      }
    }catch{}
    // The account mirror is asynchronous. If the Pinterest API has actually
    // verified a signed-in user's profile, show that verified connection right
    // away rather than falsely showing NOT CONNECTED until Firestore finishes.
    // Never infer connectivity from a stale local session string alone.
    try{
      const pn=window.__biglwaPinterest?.state;
      const viewerUid=String(window.__biglwaIdentity?.uid||'');
      if(pn?.connected&&pn.uid&&(!viewerUid||pn.uid===viewerUid)&&pn.profile?.username){
        const name=String(pn.profile.username).trim();
        if(name)rows.push({id:'pinterest',label:'Pinterest',
          username:name,name:pn.profile.business_name||name,
          avatarUrl:pn.profile.profile_image||'',
          link:'https://www.pinterest.com/'+encodeURIComponent(name)+'/',
          verifiedFromProvider:true});
      }
    }catch{}
    // Display verified TikTok authorization immediately, even while the public
    // account mirror is catching up. Basic Login Kit does not expose @username,
    // so do not invent a profile URL from the display name.
    try{
      const tt=window.__biglwaTikTokOrbit?.state;
      const uid=String(window.__biglwaIdentity?.uid||'');
      if(tt?.connected&&tt.uid&&(!uid||tt.uid===uid)&&tt.profile?.open_id){
        rows.push({id:'tiktok',label:'TikTok',name:tt.profile.display_name||'TikTok account',
          username:'',avatarUrl:tt.profile.avatar_url||'',
          link:tt.profile.profile_deep_link||window.BigLWAOrbitAccountLinks?.get?.().tiktok||'',verifiedFromProvider:true});
      }
    }catch{}
    /* Instagram verifies the live session on the Worker. Show that verified state
       immediately, even when a Firestore quota rejection delayed the account record;
       the row can say "Account sync pending" without pretending the grant failed. */
    try{
      const ig=window.__biglwaInstagramOrbit?.state;
      const viewerUid=String(window.__biglwaIdentity?.uid||'');
      if(!ig?.connected||!viewerUid||ig.uid!==viewerUid){
        for(const row of rows)if(row.id==='instagram'){
          row.verifiedFromProvider=false;row.needsReauth=ig?.authorizationStatus==='reconnect'||!!row.needsReauth;
          row.authorizationPending=!row.needsReauth;
        }
      }
      if(ig?.connected&&ig.uid&&ig.uid===viewerUid){
        const handle=String(ig.profile?.username||'').trim();
        rows.push({id:'instagram',label:'Instagram',name:ig.profile?.name||handle||'Instagram',
          username:handle,avatarUrl:ig.profile?.profile_picture_url||'',
          link:handle?'https://www.instagram.com/'+encodeURIComponent(handle)+'/':
            (window.BigLWAOrbitAccountLinks?.get?.().instagram||''),
          stats:{followers:ig.profile?.followers_count,mediaCount:ig.profile?.media_count},
          verifiedFromProvider:true,accountSaveFailed:!!ig.accountSaveFailed});
      }
    }catch{}
    /* Facebook authorises in the browser through its own SDK, so its state lives on the
       client, not in the shared connections hub. It is merged here so the Orbit page's row
       says Connected when that login has completed. */
    try{
      const fb=window.__biglwaFacebookOrbit?.state;
      if(fb?.connected)rows.push({id:'facebook',name:fb.profile?.name||'Facebook',username:fb.profile?.name,link:fb.profile?.link||window.BigLWAOrbitAccountLinks?.get?.().facebook||'',avatarUrl:fb.profile?.picture?.data?.url||''});
    }catch{}
    // New personal Facebook OAuth is independent of the legacy Business Login.
    try{const personal=window.BigLWAFacebookPersonal?.get?.();if(personal)rows.push(personal)}catch{}
    return rows;
  };
  function orbitCount(key,value){
   if(value==null)return '';
   const n=Number(value);
   if(!Number.isFinite(n))return '';
   if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,'')+'M';
   if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,'')+'K';
   return String(n);
  }
  /* A source that is not connected has no record at all, so the row itself is missing.
     Reading it as empty is the whole answer here: the card says "not connected" and there
     are simply no counts to show. */
  function orbitStat(label,key,row){
   const n=orbitCount(key,row?.stats?.[key]);
   return n?n+' '+label:'';
  }
  /* The quick links sit above everything: what a visitor can reach, and what the owner can
     connect. Both sides read from the same list so the two never disagree. */
  // De-duplicate by canonical destination, not source: Pinterest can arrive twice
  // from the account mirror and a locally confirmed provider.
  function orbitLinkKey(raw){
    try {
      const url=new URL(String(raw||'').trim());
      if(!['http:','https:'].includes(url.protocol))return '';
      const host=url.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./,'').replace(/^twitter\.com$/,'x.com');
      const path=decodeURIComponent(url.pathname).replace(/\/+$/,'').toLowerCase();
      const identity=new URLSearchParams();
      for(const key of ['id','v','user','username','page_id','channel']){
        if(url.searchParams.has(key))identity.set(key,url.searchParams.get(key)||'');
      }
      return host+path+(identity.size?'?'+identity.toString():'');
    }catch{return ''}
  }
  let orbitQuickCollapsed=false;
  function orbitQuickLinks(){
    // One visible quick link per platform, and one per normalized destination.
    // Provider-verified links win over old manually saved links; neither entry is
    // deleted from Firestore or the provider account when its duplicate is hidden.
    const seenDestinations=new Set(),seenProviders=new Set(),chips=[];
    const add=(provider,href,label,handle,cls)=>{
      const key=orbitLinkKey(href),id=String(provider||'').toLowerCase();
      if(!key||seenDestinations.has(key)||seenProviders.has(id))return;
      const parsed=new URL(href);
      const isProviderHome=parsed.pathname==='/' || !parsed.pathname;
      if(isProviderHome&&['facebook','instagram','tiktok','pinterest','youtube'].includes(id))return;
      seenDestinations.add(key);seenProviders.add(id);
      chips.push({href,label,handle,cls});
    };
    orbitConnected().forEach(row=>{
      if(row?.link)add(row.id,row.link,row.label||ORBIT_APP_NAMES[row.id]||row.id,
        row.username?'@'+row.username:(row.name||''),'is-connected is-'+row.id);
    });
    Object.entries(orbitLinks()).forEach(([k,url])=>{
      if(url)add(k,url,ORBIT_APP_NAMES[k]||k,'Saved link','is-saved is-'+k);
    });
    if(!chips.length)return '';
    return '<section class="orbit-quick" aria-label="Star links"><h3><button type="button" class="orbit-quick-toggle" data-orbit-quick-toggle aria-expanded="'+String(!orbitQuickCollapsed)+'" aria-controls="orbitQuickContent">Star links <span aria-hidden="true">'+(orbitQuickCollapsed?'▸':'▾')+'</span><small>'+chips.length+'</small></button></h3><div id="orbitQuickContent"'+(orbitQuickCollapsed?' hidden':'')+'><p>Public links on your profile.</p><div class="orbit-quick-row">'+
      chips.map(({href,label,handle,cls})=>'<a class="orbit-quick-link '+esc(cls||'')+'" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer"><b>'+esc(label)+'</b>'+(handle?'<small>'+esc(handle)+'</small>':'')+'<i aria-hidden="true">↗</i></a>').join('')+
      '</div></div></section>';
  }
  /* The source clients each own their own connect button, so the Orbit page hands the click
     over rather than reimplementing the OAuth start. */
  const ORBIT_HANDS=key=>{if(ORBIT_OAUTH_PROVIDERS.includes(key))return Boolean(window.BigLWAOrbitOAuth?.connect);const map={instagram:window.__biglwaInstagramOrbit,tiktok:window.__biglwaTikTokOrbit,pinterest:window.__biglwaPinterest,facebook:window.BigLWAFacebookPersonal,youtube:window.__biglwaGoogleOrbit,calendar:window.__biglwaGoogleOrbit};return Boolean(map[key])};
   // Planet card dimensions are applied directly by the Orbit renderer.
   // Earlier standalone CSS patches lost to later module/provider styles and
   // left X/YouTube stretched while Facebook's link editor grew taller.
   // Inline !important wins those competing styles without changing OAuth.
   let orbitLayoutObserver,orbitLayoutFrame=0,orbitMotionFrame=0;
   function orbitSpreadEntries(entries,connected,width){
     // Spread verified and commonly connected apps across estimated masonry columns.
     const common=['instagram','facebook','tiktok','pinterest','tumblr','youtube','snapchat','threads','x','whatsapp','spotify'];
     const verified=id=>!!(connected[id]?.verifiedFromProvider&&!connected[id]?.needsReauth&&!connected[id]?.authorizationPending&&!connected[id]?.accountSaveFailed);
     const rank=id=>common.includes(id)?common.indexOf(id):common.length;
     const priority=entries.filter(e=>verified(e[0])||common.includes(e[0])).sort((a,b)=>Number(verified(b[0]))-Number(verified(a[0]))||rank(a[0])-rank(b[0]));
     const cols=Math.max(1,width<=320?1:width<=540?2:Math.floor((width+14)/204)),rows=Math.ceil(entries.length/cols);
     const slots=entries.map((_,i)=>({i,x:Math.floor(i/rows)*1.25,y:i%rows}));
     const chosen=[],result=new Array(entries.length).fill(null);
     for(const entry of priority){
       const free=slots.filter(p=>!result[p.i]);
       const score=p=>chosen.length?Math.min(...chosen.map(q=>Math.hypot(p.x-q.x,p.y-q.y))):-Math.hypot(p.x-(cols-1)*.4,p.y-(rows-1)*.45);
       free.sort((a,b)=>score(b)-score(a)||a.i-b.i);
       const pick=free[0];if(!pick)break;result[pick.i]=entry;chosen.push(pick);
     }
     const filler=entries.filter(e=>!priority.includes(e));return result.map(e=>e||filler.shift());
   }
   function queueOrbitConstellation(){
     if(orbitLayoutFrame)return;
     orbitLayoutFrame=requestAnimationFrame(()=>{orbitLayoutFrame=0;paintOrbitConstellation()});
   }
   function enforceOrbitCardGeometry(){
     if(workspace.dataset.moduleKey!=='orbit'||workspace.hidden)return;
     const grid=body.querySelector('.module-orbit');if(!grid)return;
     grid.dataset.orbitSized='portrait';
     const set=(el,props)=>{if(el)for(const [key,value] of Object.entries(props))el.style.setProperty(key,value,'important')};
     set(grid,{display:'block','column-width':window.innerWidth<=540?'auto':'190px'});
     const cards=Array.from(grid.querySelectorAll(':scope > .module-orbit-row'));
     const connections=Object.fromEntries(orbitConnected().map(r=>[r.id,r]));
     const entries=[...ORBIT_APPS,...PLANETARY_APPS].map(([id])=>[id,cards.find(row=>row.dataset.orbitRow===id)]).filter(e=>e[1]);
     const arranged=orbitSpreadEntries(entries,connections,grid.clientWidth||window.innerWidth);
     if(!grid.contains(document.activeElement)&&!grid.querySelector('.orbit-expanded')&&arranged.some((entry,i)=>entry[1]!==cards[i]))for(const [,row] of arranged)grid.append(row);
     const actual=Array.from(grid.querySelectorAll(':scope > .module-orbit-row'));
     for(const row of actual){
       const i=actual.indexOf(row),id=row.dataset.orbitRow,account=connections[id];
       const verified=!!(account?.verifiedFromProvider&&!account.needsReauth&&!account.authorizationPending&&!account.accountSaveFailed);
       const linked=!!row.querySelector('.orbit-state.is-on');
       const size=verified?50+(i%3)*3:linked?43:34+(i%4)*3;
       row.dataset.orbitWeight=verified?'anchor':linked?'linked':'satellite';
       row.style.setProperty('--orbit-card-width',(verified?100:linked?94:78+(i%4)*6)+'%');
       row.style.setProperty('--orbit-card-offset',(i%5===0?20:i%3===0?10:2)+'px');
       set(row,{display:'flex','flex-direction':'column','align-items':'stretch','justify-content':'flex-start','height':'auto','min-height':'0','max-height':'none','overflow':'visible','padding':(size+16)+'px 10px 9px',gap:'6px','box-sizing':'border-box',position:'relative','break-inside':'avoid'});
       row.style.removeProperty('background');
       set(row.querySelector(':scope > header'),{display:'flex','flex-direction':'column','align-items':'center','justify-content':'center','height':'auto','max-height':'none','overflow':'visible'});
       const main=row.querySelector(':scope > .orbit-main');main?.style.removeProperty('display');
       set(main,{'flex-direction':'column','align-items':'stretch',height:'auto','max-height':'none','min-height':'0',overflow:'visible',gap:'5px'});
       for(const card of main?.querySelectorAll(':scope > .orbit-connected-card,:scope > .orbit-not-connected,:scope > .orbit-link-summary')||[]){
         card.style.removeProperty('display');set(card,{'flex-direction':'column','align-items':'center','justify-content':'center','text-align':'center',height:'auto','min-height':'0','max-height':'none',overflow:'visible',gap:'4px'});
         set(card.querySelector(':scope > span'),{width:'100%',flex:'0 1 auto',overflow:'visible'});
         for(const text of card.querySelectorAll('b,small'))set(text,{'white-space':'normal','overflow-wrap':'anywhere',overflow:'visible'});
       }
       const actions=row.querySelector(':scope > .module-actions');
       set(actions,{display:'flex','flex-direction':'column','align-items':'stretch',height:'auto','max-height':'none','min-height':'0',overflow:'visible',padding:'0',gap:'5px','margin-top':'0',position:'static'});
       for(const button of actions?.querySelectorAll(':scope > button')||[])set(button,{flex:'0 0 auto',width:'100%','min-width':'0','max-width':'100%',height:'auto','white-space':'normal','overflow-wrap':'anywhere'});
       const badge=actions?.querySelector('.orbit-platform-badge');
       set(badge,{position:'absolute',inset:'10px auto auto 50%',transform:'translateX(-50%)',width:size+'px',height:size+'px','min-width':size+'px'});
       if(badge){badge.style.removeProperty('animation');badge.style.setProperty('--orbit-float-duration',(6.8+(i%7)*.63)+'s');badge.style.setProperty('--orbit-float-delay',(-i*1.37)+'s');badge.style.setProperty('--orbit-drift-x',((i%2?-1:1)*(2+i%4))+'px');}
       if(id!=='realm'&&!row.querySelector(':scope > [data-orbit-disclosure]')){
         const toggle=document.createElement('button');toggle.type='button';toggle.className='orbit-disclosure';toggle.dataset.orbitDisclosure=row.dataset.orbitRow;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Manage '+(row.querySelector('header b')?.textContent||row.dataset.orbitRow));toggle.textContent='Manage ▾';row.insertBefore(toggle,actions||null);
       }
     }
     orbitLayoutObserver?.disconnect();
     if(typeof ResizeObserver==='function'){
       orbitLayoutObserver=new ResizeObserver(()=>{if(!grid.isConnected||workspace.dataset.moduleKey!=='orbit'){orbitLayoutObserver?.disconnect();return}queueOrbitConstellation()});
       orbitLayoutObserver.observe(grid);for(const row of grid.querySelectorAll(':scope > .module-orbit-row'))orbitLayoutObserver.observe(row);
     }
     queueOrbitConstellation();
   }
   function orbitLine(a,b){
     return 'M'+a.x+' '+a.y+' L'+b.x+' '+b.y;
   }
   // Use padded planet rectangles as obstacles, including every unconnected
   // satellite. A route must never imply that passing through one is a link.
   function orbitSegmentClear(a,b,obstacles,padding=14){
     for(const p of obstacles){
       const rx=p.rx+padding,ry=p.ry+padding;
       let lo=0,hi=1;
       for(const [v,d,min,max] of [[a.x,b.x-a.x,p.x-rx,p.x+rx],[a.y,b.y-a.y,p.y-ry,p.y+ry]]){
         if(Math.abs(d)<1e-8){if(v<min||v>max){lo=2;break}}
         else{const t1=(min-v)/d,t2=(max-v)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)break}
       }
       if(lo<=hi&&hi>=0&&lo<=1)return false;
     }
     return true;
   }
   function orbitRoute(a,b,obstacles,w,h){
     if(orbitSegmentClear(a,b,obstacles,20))return [];
     const nodes=[a,b],inside=p=>p.x>=3&&p.y>=3&&p.x<=w-3&&p.y<=h-3;
     // Corner waypoints sit outside the larger clearance rectangle. This
     // produces straight, angled segments, with decorative stars at turns.
     for(const p of obstacles)for(const sx of [-1,1])for(const sy of [-1,1]){
       const n={x:p.x+sx*(p.rx+24),y:p.y+sy*(p.ry+24)};
       if(inside(n)&&orbitSegmentClear(n,n,obstacles,20))nodes.push(n);
     }
     const distances=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set();distances[0]=0;
     for(let count=0;count<nodes.length;count++){
       let u=-1;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(u<0||distances[i]<distances[u]))u=i;
       if(u<0||!Number.isFinite(distances[u]))break;
       if(u===1){const route=[];for(let i=prev[1];i>0;i=prev[i])route.unshift(nodes[i]);return route}
       done.add(u);
       for(let v=1;v<nodes.length;v++){
         if(done.has(v)||u===v)continue;
         const length=Math.hypot(nodes[u].x-nodes[v].x,nodes[u].y-nodes[v].y),next=distances[u]+length+8;
         if(next<distances[v]&&orbitSegmentClear(nodes[u],nodes[v],obstacles,20)){distances[v]=next;prev[v]=u}
       }
     }
     return null;
   }
   function orbitRoutedChain(a,b,waypoints,obstacles){
     if(!waypoints)return null;
     const chain=[a,...waypoints,b];
     if(chain.slice(1).some((p,i)=>!orbitSegmentClear(chain[i],p,obstacles,12)))return null;
     // End at the outside of each planet, not behind its lettering.
     const trim=(p,t)=>{const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy);if(!d)return p;const radius=Math.min(d/2,Math.max(p.rx||0,p.ry||0)+3);return {x:p.x+dx/d*radius,y:p.y+dy/d*radius}};
     chain[0]=trim(a,chain[1]);chain[chain.length-1]=trim(b,chain[chain.length-2]);
     return chain;
   }
   function orbitRoutedPath(a,b,waypoints,obstacles){
     const chain=orbitRoutedChain(a,b,waypoints,obstacles);
     if(!chain)return '';
     if(chain.length===2)return orbitLine(chain[0],chain[1]);
     return 'M'+chain.map(p=>p.x+' '+p.y).join(' L');
   }
   // Deterministic stellar beads: vary radius, brightness and spacing, but
   // keep every bead exactly on its safe straight segment. Never randomize
   // on animation frames, which would cause flickering or crawling dots.
   function orbitStarlight(chain,seed=0){
     const dots=['','',''],junctions=[],sparkles=[];
     if(!chain)return {dots,junctions:'',sparkles:''};
     const n=v=>Math.round(v*10)/10;
     const dot=(x,y)=>'M'+n(x)+' '+n(y)+'h.01';
     const rand=k=>{const x=Math.sin((k+1)*127.1+(seed+1)*311.7)*43758.5453;return x-Math.floor(x)};
     for(let i=1;i<chain.length;i++){
       const a=chain[i-1],b=chain[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
       if(len<12)continue;
       const count=Math.min(140,Math.max(1,Math.floor(len/12)));
       for(let j=0;j<count;j++){
         const key=i*1009+j,t=(j+.5+(rand(key)-.5)*.48)/count;
         if(t*len<7||(1-t)*len<7)continue;
         const size=rand(key+503),bucket=size<.55?0:size<.88?1:2;
         dots[bucket]+=dot(a.x+dx*t,a.y+dy*t);
       }
     }
     for(let i=1;i<chain.length-1;i++){
       const p=chain[i],a=chain[i-1],b=chain[i+1],u=Math.hypot(p.x-a.x,p.y-a.y),v=Math.hypot(b.x-p.x,b.y-p.y);
       if(u<.01||v<.01)continue;
       const cross=Math.abs((p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x))/(u*v);
       const forward=((p.x-a.x)*(b.x-p.x)+(p.y-a.y)*(b.y-p.y))/(u*v);
       if(cross<.035&&forward>0)continue;
       junctions.push(dot(p.x,p.y));
       const x=n(p.x),y=n(p.y);
       sparkles.push('M'+x+' '+n(y-5)+'Q'+n(x+.65)+' '+n(y-.65)+' '+n(x+4.5)+' '+y+'Q'+n(x+.65)+' '+n(y+.65)+' '+x+' '+n(y+5)+'Q'+n(x-.65)+' '+n(y+.65)+' '+n(x-4.5)+' '+y+'Q'+n(x-.65)+' '+n(y-.65)+' '+x+' '+n(y-5)+'Z');
     }
     return {dots,junctions:junctions.join(''),sparkles:sparkles.join('')};
   }
   function orbitPaintStarlight(group,edge,index){
     const art=orbitStarlight(orbitRoutedChain(edge.a,edge.b,edge.route,edge.obstacles),index+13);
     const values=[...art.dots,art.junctions,art.junctions,art.junctions,art.sparkles];
     for(let i=0;i<values.length;i++){const node=group.children[i];if(node&&node.getAttribute('d')!==values[i])node.setAttribute('d',values[i])}
   }
   function paintOrbitConstellation(){
     if(orbitMotionFrame){cancelAnimationFrame(orbitMotionFrame);orbitMotionFrame=0;}
     const host=body.querySelector('[data-orbit-constellation]'),grid=body.querySelector('.module-orbit');if(!host||!grid||workspace.dataset.moduleKey!=='orbit'||workspace.hidden)return;
     const bounds=grid.getBoundingClientRect(),w=bounds.width,h=bounds.height;if(!w||!h)return;
     const connected=Object.fromEntries(orbitConnected().map(r=>[r.id,r]));
     const points=[],planets=[];
     for(const row of grid.querySelectorAll(':scope > .module-orbit-row')){
       const id=row.dataset.orbitRow,account=connected[id],badge=row.querySelector('.orbit-platform-badge');
       if(!badge)continue;
       const r=badge.getBoundingClientRect();if(!r.width||!r.height)continue;
       const p={id,badge,x:r.left-bounds.left+r.width/2,y:r.top-bounds.top+r.height/2,rx:r.width/2,ry:r.height/2};planets.push(p);
       if(!account||account.needsReauth||account.authorizationPending||account.accountSaveFailed||!account.verifiedFromProvider)continue;
       points.push(p);
     }
     const edges=[],visited=points.slice(0,1),remaining=points.slice(1);
     while(remaining.length){
       const candidates=[];for(const a of visited)for(let i=0;i<remaining.length;i++){const b=remaining[i];candidates.push({a,b,i,distance:Math.hypot(a.x-b.x,a.y-b.y)})}
       candidates.sort((a,b)=>a.distance-b.distance);
       let best=null;
       for(const edge of candidates){const obstacles=planets.filter(p=>p!==edge.a&&p!==edge.b);const route=orbitRoute(edge.a,edge.b,obstacles,w,h);if(route!==null){best={...edge,obstacles,route};break}}
       if(!best)break;
       edges.push(best);visited.push(best.b);remaining.splice(best.i,1);
     }
     const night=document.body.classList.contains('night-mode');
     const tone=night?'#e5d9ff':'#624778',glow=night?'#f4dcff':'#75478e',core=night?'#fff9df':'#fff8e8';
     const beads='<path stroke="'+tone+'" stroke-width="1.6" stroke-opacity=".42"/><path stroke="'+tone+'" stroke-width="2.5" stroke-opacity=".66"/><path stroke="'+tone+'" stroke-width="3.6" stroke-opacity=".85"/>';
     const stars='<path stroke="'+glow+'" stroke-width="15" stroke-opacity=".10"/><path stroke="'+glow+'" stroke-width="9" stroke-opacity=".28"/><path stroke="'+glow+'" stroke-width="5" stroke-opacity=".9"/><path fill="'+core+'" stroke="none"/>';
     host.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" aria-hidden="true"><g class="orbit-living-edges" fill="none" stroke-linecap="round">'+edges.map(()=>'<g class="orbit-starlit-edge">'+beads+stars+'</g>').join('')+'</g></svg>';
     if(!edges.length)return;
     const groups=Array.from(host.querySelectorAll('.orbit-starlit-edge')),motion=window.matchMedia('(prefers-reduced-motion: reduce)');
     edges.forEach((edge,i)=>orbitPaintStarlight(groups[i],edge,i));
     let last=0,lastReroute=0;
     function tick(now){
       orbitMotionFrame=0;
       if(!host.isConnected||!grid.isConnected||workspace.hidden||workspace.dataset.moduleKey!=='orbit'||motion.matches)return;
       // Track all animated planets, not just connected endpoints. Reuse safe
       // waypoints, and hide a blocked edge until a new safe route is found.
       if(!document.hidden&&now-last>=32){
         last=now;const frame=grid.getBoundingClientRect();
         if(frame.bottom>0&&frame.top<window.innerHeight){
           for(const p of planets){const r=p.badge.getBoundingClientRect();p.x=r.left-frame.left+r.width/2;p.y=r.top-frame.top+r.height/2;p.rx=r.width/2;p.ry=r.height/2;}
           const canReroute=now-lastReroute>=250;let rerouted=false;
           edges.forEach((edge,i)=>{const {a,b,obstacles}=edge;let d=orbitRoutedPath(a,b,edge.route,obstacles);if(!d&&canReroute){edge.route=orbitRoute(a,b,obstacles,frame.width,frame.height);d=orbitRoutedPath(a,b,edge.route,obstacles);rerouted=true}orbitPaintStarlight(groups[i],edge,i)});
           if(rerouted)lastReroute=now;
         }
       }
       orbitMotionFrame=requestAnimationFrame(tick);
     }
     if(!motion.matches)orbitMotionFrame=requestAnimationFrame(tick);
   }
   window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',queueOrbitConstellation);
   window.addEventListener('resize',()=>{if(workspace.dataset.moduleKey==='orbit')enforceOrbitCardGeometry()});
   // Public links are edited in a compact modal, never a separate card row.
   // Keeping inputs in the dialog also preserves account-linked save validation.
   function orbitLinkEditor(k,name,url){
     const id='orbit-link-input-'+k;
     return '<dialog class="orbit-link-dialog" data-orbit-link-dialog="'+esc(k)+'" aria-label="Edit '+esc(name)+' public link">'+
       '<div class="orbit-link-dialog-head"><b>'+esc(name)+' link</b><button type="button" class="orbit-link-dialog-close" data-orbit-close-link="'+esc(k)+'" aria-label="Close link editor">×</button></div>'+
       (k==='instagram'?'<p>Keep your personal or private Instagram account. Save your profile link without changing your account type. This shortcut can appear on your BIG LWA profile; Instagram controls who can view your posts. It does not verify ownership or sync media.</p><p>For a copy of your photos and videos, use <a href="https://help.instagram.com/181231772500920" target="_blank" rel="noopener noreferrer">Instagram’s official export instructions</a>. Exported files can be added manually to BIG LWA; automatic ZIP import is not available.</p>':'')+
       (k==='tiktok'?'<p>TikTok video imports need Display API video.list permission. If that permission is unavailable, add your public TikTok profile URL here. BIG LWA will look for publicly accessible posts and save them to your MyFeed drafts for review. Private, deleted or unavailable videos cannot be imported this way.</p>':'')+
       '<label for="'+id+'">'+(k==='instagram'||k==='threads'?esc(name)+' profile URL':'Public profile or Page URL')+'</label>'+
       '<input id="'+id+'" class="module-input" data-orbit-path="'+esc(k)+'" type="url" inputmode="url" value="'+esc(url||'')+'" placeholder="https://…">'+
       '<p class="module-status" data-orbit-link-status role="status"></p>'+
       '<div class="orbit-link-dialog-actions"><button type="button" class="module-action" data-orbit-save="'+esc(k)+'">Save link</button>'+
       '<button type="button" class="module-action ghost" data-orbit-close-link="'+esc(k)+'">Cancel</button></div></dialog>';
   }
   function renderOrbitPage(){
    const openEditor=$('dialog[data-orbit-link-dialog][open]',body);
    if(openEditor){
      openEditor.onclose=()=>{
        if(openEditor.isConnected&&workspace.dataset.moduleKey==='orbit'&&!workspace.hidden)renderOrbitPage();
      };
      return;
    }
    for(const id of ORBIT_OAUTH_PROVIDERS){
      const live=window.BigLWAOrbitOAuth?.configured?.(id)?.configured===true;
      // Always expose the OAuth connection action. Missing public IDs show a
      // precise setup message instead of replacing the provider with a URL-only
      // field and hiding its Connect control altogether.
      ORBIT_CONNECTED.add(id);
      if(live)ORBIT_LIVE.add(id);
      else ORBIT_LIVE.delete(id)
    }
    const expandedOrbitRows=new Set(Array.from(body.querySelectorAll('.module-orbit-row.orbit-expanded')).map(row=>row.dataset.orbitRow));
    const showOrbitDetails=body.querySelector('[data-orbit-show-details]')?.getAttribute('aria-pressed')==='true';
    const links=orbitLinks();
    const connected=Object.fromEntries(orbitConnected().map(r=>[r.id,r]));
    const igState=window.__biglwaInstagramOrbit?.state;
    const secondary=igState?.uid===String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')?igState?.secondary:null;
    const secondInstagram=()=>`<div class="orbit-main" data-instagram-secondary><div class="orbit-connected-card"><span><b>Second Instagram account</b><small>${secondary?.status==='verified'?'@'+esc(secondary.profile.username)+' · verified':secondary?.status==='reconnect'?'Reconnect required':secondary?.status==='unavailable'?'Authorization not verified':'Add another account without replacing your first.'}</small></span></div><div class="module-actions"><button class="module-action ghost" type="button" data-orbit-instagram-second>${secondary?.status==='verified'||secondary?.status==='reconnect'?'Reconnect second account':'Connect another Instagram account'}</button>${secondary?.status==='verified'?'<button class="module-action ghost" type="button" data-orbit-instagram-second-unlink>Unlink second account</button>':''}</div></div>`;
    const legacyCount=window.BigLWAOrbitAccountLinks?.localPending?.()?.length||0;
    body.innerHTML=heading('orbit')+`<div class="module-grid"><section class="module-card wide orbit-overview"><div class="orbit-overview-head"><div><h2>Your orbit</h2><p>Connect your apps or save a public profile link.</p></div>${orbitHeaderDestinations()}</div><div class="module-status" id="orbitPageStatus" role="status"></div>${legacyCount?'<button type="button" class="module-action ghost" id="orbitImportLocalLinks">Move '+legacyCount+' saved browser link(s) to my account</button>':''}${orbitQuickLinks()}<div class="orbit-map-toolbar"><p>Hover a planet to reveal its app. Connected planets form your constellation.</p><button type="button" data-orbit-show-details aria-pressed="false">Show all details</button></div><div class="orbit-masonry-shell"><div data-orbit-constellation aria-hidden="true"></div><div class="module-orbit">${[...ORBIT_DIRECTORY_APPS,...ORBIT_PLANNED].map(([k,g,n,t])=>{
     if(ORBIT_PLANNED_IDS.has(k)){
       return `<div class="module-orbit-row is-planned" data-orbit-row="${k}" data-orbit-planned="${k}"><header><b>${esc(n)}</b><em class="orbit-state">Planned</em></header><div class="orbit-main"><div class="orbit-link-summary">${esc(ORBIT_PLANNED_NOTE)}</div></div><div class="module-actions"><button class="module-action" type="button" data-orbit-planned-button="${k}" disabled aria-disabled="true" title="${esc(ORBIT_PLANNED_NOTE)}">Planned · ${esc(n)}</button>${orbitBadge(g,t)}</div></div>`;
     }
     if(ORBIT_CONNECTED.has(k)){
      const row=connected[k],pending=!ORBIT_LIVE.has(k);
      const connectLabel=k==='instagram'?(row?'Reconnect sync':'Live sync · pro'):
        k==='facebook'?(row?'Reconnect Facebook':'Facebook Login'):
        (row?'Reconnect ':'Connect ')+n;
      const urlLabel=links[k]?'Edit URL':'Link via URL';
      const stats=[orbitStat('followers','followers',row),orbitStat('posts','mediaCount',row),orbitStat('boards','boards',row),orbitStat('likes','likes',row)].filter(Boolean).join(' · ');
      return `<div class="module-orbit-row is-oauth" id="orbit-card-${k}" data-orbit-row="${k}"><header><b>${n}</b>${row?(row.authorizationPending?'<em class="orbit-state">Authorization not verified</em>':row.accountSaveFailed?'<em class="orbit-state">Account sync pending</em>':row.needsReauth?'<em class="orbit-state">Reconnect required</em>':row.verifiedFromProvider?'<em class="orbit-state is-on">Connected · verified</em>':'<em class="orbit-state is-on">Connected</em>'):(links[k]?'<em class="orbit-state">Profile linked</em>':'<em class="orbit-state">Not connected</em>')}</header><div class="orbit-main">`+
       (row?`<div class="orbit-connected-card">${row.avatarUrl?'<img src="'+esc(row.avatarUrl)+'" alt="" width="46" height="46">':''}<span><b>${esc(row.name||row.username||'Connected')}</b>${row.username?'<small>@'+esc(row.username)+'</small>':''}${stats?'<small>'+stats+'</small>':''}${row.verifiedFromProvider?'<small>Authenticated with '+esc(n)+' · verified just now</small>':''}</span>${row.link?'<a class="orbit-hotlink" href="'+esc(row.link)+'" target="_blank" rel="noopener noreferrer">Open ↗</a>':k==='snapchat'&&!links[k]?'<small>Snapchat connected. Add your public profile URL using Link via URL to share a quick link.</small>':k==='tumblr'&&!links[k]?'<small>Connected, but no public blog URL returned. Add your Tumblr blog link below.</small>':''}${k==='snapchat'?'<small>Spotlight imports require Snapchat Public Profile API access; Login Kit alone only shares account identity and optional Bitmoji.</small>':''}</div>`
        :(k==='instagram'?'<div class="orbit-not-connected">'+(links[k]?'Profile link saved · no automatic sync.':'Personal account? Add your profile link. Live sync requires a creator or business account.')+'</div>':'<div class="orbit-not-connected">'+(links[k]?'Profile link saved.':k==='threads'&&pending?'Save your Threads profile URL below.':'Connect to show your account preview.')+'</div>'))+'</div>'+
       `<div class="module-actions">${row&&ORBIT_OAUTH_PROVIDERS.includes(k)?'<button class="module-action ghost" type="button" data-orbit-verify="'+k+'">Verify status</button>':''}${k==='instagram'?'<button class="module-action" type="button" data-orbit-edit-link="instagram">'+urlLabel+'</button>':''}<button class="module-action${k==='instagram'?' ghost':''}" type="button" data-orbit-connect="${k}" ${(!ORBIT_HANDS(k)&&k!=='instagram')||k==='threads'&&pending?'disabled':''}>${connectLabel}</button>${k==='tiktok'?'<button class="module-action ghost" type="button" data-orbit-tiktok-sync="1" title="Refresh TikTok profile and sync authorized posts without reopening Login Kit">Sync now</button>':''}${k==='x'?'<button class="module-action ghost" type="button" data-orbit-x-basic="1" title="Diagnostic: request only X profile access, without Tweet or offline permissions">Test basic X login</button>':''}${k==='facebook'?'<button class="module-action ghost" type="button" data-facebook-legacy-connect="1">Meta Business</button>':''}${row?`<button class="module-action ghost" type="button" data-orbit-unlink="${k}">Unlink</button>`:''}${k==='instagram'?'':`<button class="module-action ghost orbit-inline-link" type="button" data-orbit-edit-link="${k}">${urlLabel}</button>`}${orbitBadge(g,t)}</div>`+
       (k==='instagram'&&secondary?.status==='verified'?secondInstagram():'')+(k==='tiktok'?'<section class="tiktok-secondary-slot" data-tiktok-secondary><strong>TikTok · second account</strong><button type="button" class="module-action ghost" data-orbit-tiktok-second>Connect another TikTok account</button></section>':'')+orbitLinkEditor(k,n,links[k]||'')+'</div>';
     }
     const linkNote=k==='bereal'?'BeReal supports profile links and user-owned Memories downloads. Automatic account sync is not available.':links[k]?'Your profile link is saved.':(k==='twitch'?ORBIT_TWITCH_NOTE:'Save your profile URL.');
     return `<div class="module-orbit-row is-profile-link" id="orbit-card-${k}" data-orbit-row="${k}"><header><b>${n}</b><em class="orbit-state${links[k]?' is-on':''}">${links[k]?'Linked':'Not linked'}</em></header><div class="orbit-main"><div class="orbit-link-summary">${esc(linkNote)}</div></div><div class="module-actions"><button class="module-action" type="button" data-orbit-edit-link="${k}">${links[k]?'Edit URL':'Link via URL'}</button><button class="module-action ghost" type="button" data-orbit-open="${k}" ${links[k]?'':'disabled'}>Open</button>${orbitBadge(g,t)}</div>`+orbitLinkEditor(k,n,links[k]||'')+'</div>';
     }).join('')}</div></div></section><section class="module-card wide" id="biglwaMessengerPackages" aria-label="Messenger packages"></section></div>`;
    enforceOrbitCardGeometry();
    detachRealmBackdrop();window.BigLWAOrbitSpace?.refresh?.();window.BigLWAFacebookPersonal?.renderSync?.();
    renderOrbitAccountManagement();
    for(const row of body.querySelectorAll('.module-orbit-row[data-orbit-row]'))if(expandedOrbitRows.has(row.dataset.orbitRow)){row.classList.add('orbit-expanded');const toggle=row.querySelector('[data-orbit-disclosure]');if(toggle){toggle.setAttribute('aria-expanded','true');toggle.textContent='Close ▴'}}
    if(showOrbitDetails){body.querySelector('.orbit-masonry-shell')?.classList.add('orbit-show-details');const toggle=body.querySelector('[data-orbit-show-details]');if(toggle){toggle.setAttribute('aria-pressed','true');toggle.textContent='Show constellation only'}}
    /* Looked up after the markup exists, so the status line is the node that is actually
       on the page rather than one from a previous render. */
    const say=text=>{const status=$('#orbitPageStatus',body);if(status)status.textContent=text;};
    // Replay the OAuth return acknowledgement on every repaint. Provider
    // refreshes can rebuild this markup and would otherwise erase the notice.
    const instagramNotice=String(window.__biglwaInstagramOrbit?.notice?.()||'');
    if(instagramNotice)say(instagramNotice);
    body.onclick=async e=>{
     const quick=e.target.closest('[data-orbit-quick-toggle]');
     if(quick){orbitQuickCollapsed=quick.getAttribute('aria-expanded')==='true';quick.setAttribute('aria-expanded',String(!orbitQuickCollapsed));quick.querySelector('span').textContent=orbitQuickCollapsed?'▸':'▾';const content=body.querySelector('#orbitQuickContent');if(content)content.hidden=orbitQuickCollapsed;queueOrbitConstellation();return}
     const reveal=e.target.closest('[data-orbit-show-details]');
     if(reveal){const shell=body.querySelector('.orbit-masonry-shell'),show=reveal.getAttribute('aria-pressed')!=='true';shell?.classList.toggle('orbit-show-details',show);reveal.setAttribute('aria-pressed',String(show));reveal.textContent=show?'Show constellation only':'Show all details';return}
     const disclosure=e.target.closest('[data-orbit-disclosure]');
     if(disclosure){const row=disclosure.closest('.module-orbit-row'),open=disclosure.getAttribute('aria-expanded')!=='true';row.classList.toggle('orbit-expanded',open);disclosure.setAttribute('aria-expanded',String(open));disclosure.textContent=open?'Close ▴':'Manage ▾';queueOrbitConstellation();return}
     const planet=e.target.closest('[data-orbit-planet]');
     if(planet){e.preventDefault();const card=body.querySelector('#orbit-card-'+planet.dataset.orbitPlanet);card?.scrollIntoView({block:'center',behavior:'auto'});card?.querySelector('button')?.focus({preventScroll:true});return;}
     const tikSecond=e.target.closest('[data-orbit-tiktok-second]');
     if(tikSecond){tikSecond.disabled=true;const client=window.__biglwaTikTokOrbit;try{if(!client?.connect)throw Error('TikTok is still loading. Try again.');await client.connect(2);}catch(error){say(error.message);}finally{if(tikSecond.isConnected)tikSecond.disabled=false}return;}
     const second=e.target.closest('[data-orbit-instagram-second],[data-orbit-instagram-second-unlink]');
     if(second){
       second.disabled=true;
       try{const client=window.__biglwaInstagramOrbit;if(!client)throw Error('Instagram is still loading. Please retry.');
         if(second.hasAttribute('data-orbit-instagram-second-unlink')){await client.disconnectSecondary();say('Second Instagram account disconnected.');}
         else await client.connect({professional:true,slot:2});
       }catch(error){say(error?.message||'Instagram authorization could not start.');if(second.isConnected)second.disabled=false;}
       return;
     }
     const editLink=e.target.closest('[data-orbit-edit-link]');
     if(editLink){
       const dialog=body.querySelector('[data-orbit-link-dialog="'+editLink.dataset.orbitEditLink+'"]');
       if(dialog?.showModal)dialog.showModal();
       else say('The profile link editor is unavailable in this browser.');
       return;
     }
     const closeLink=e.target.closest('[data-orbit-close-link]');
     if(closeLink){
       body.querySelector('[data-orbit-link-dialog="'+closeLink.dataset.orbitCloseLink+'"]')?.close?.();
       return;
     }
     const importLinks=e.target.closest('#orbitImportLocalLinks');
     if(importLinks){
       importLinks.disabled=true;say('Importing saved browser links…');
       try{
         const count=await window.BigLWAOrbitAccountLinks?.importLocalLinks?.();
         say((count||0)+' profile link(s) saved to your account.');renderOrbitPage();
       }catch(error){say(error?.message||'Could not import browser links.');importLinks.disabled=false}
       return;
     }
const legacyFb=e.target.closest('[data-facebook-legacy-connect]');
     if(legacyFb){
       if(window.__biglwaFacebookOrbit?.connect)window.__biglwaFacebookOrbit.connect();
       else say('Original Facebook Login is still loading. Try again.');
       return;
     }
     const check=e.target.closest('[data-orbit-verify]');
     if(check){
       const id=check.dataset.orbitVerify;
       if(!ORBIT_OAUTH_PROVIDERS.includes(id))return;
       check.disabled=true;
       try{
         await window.BigLWAOrbitOAuth?.load?.();
         const item=window.BigLWAOrbitOAuth?.get?.(id);
         const message=item?.verifiedFromProvider&&!item.needsReauth
           ?(ORBIT_APP_NAMES[id]||id)+' authorized · profile '+(item.link?'linked at '+item.link:'identity verified but no public profile URL provided.')
           :(ORBIT_APP_NAMES[id]||id)+' has no active authorization for this BigLWA account. Reconnect in Orbit.';
         renderOrbitPage();const status=body.querySelector('#orbitPageStatus');if(status)status.textContent=message;
       }catch(error){say('Could not verify provider session: '+(error?.message||'Please retry.'))}
       finally{if(check.isConnected)check.disabled=false}
       return;
     }
     const tikTokSync=e.target.closest('[data-orbit-tiktok-sync]');
     if(tikTokSync){
       tikTokSync.disabled=true;
       const client=window.__biglwaTikTokOrbit;
       if(!client?.state?.connected){say('Connect your TikTok account first, then select Sync now.');tikTokSync.disabled=false;return;}
       say('Refreshing TikTok account and checking authorized post imports…');
       try{
         if(typeof client.restore!=='function')throw Error('TikTok sync is still loading.');
         await client.restore({force:true});
         const state=client.state;
         const status=body.querySelector('#orbitPageStatus');
         const summary=!state.connected?'TikTok connection could not be restored: '+(state.lastError||'Reconnect in Orbit.')
           :state.videoLoadError?'TikTok connected, but video sync could not complete: '+state.videoLoadError
           :state.videoPermissionPending?'TikTok profile connected, but video.list access has not been approved. '+(state.lastCollectiveSync||'Add your public TikTok profile with Link via URL to import publicly available videos into MyFeed drafts for review.')
           :(state.lastCollectiveSync||('TikTok connected; '+state.videoCount+' authorized video(s) returned.'));
         if(status)status.textContent=summary;
       }catch(error){const status=body.querySelector('#orbitPageStatus');if(status)status.textContent='TikTok sync failed: '+(error?.message||'Please reconnect.');}
       finally{if(tikTokSync.isConnected)tikTokSync.disabled=false}
       return;
     }
     const basicX=e.target.closest('[data-orbit-x-basic]');
     if(basicX){
       basicX.disabled=true;
       say('Testing X authorization with only users.read, without Tweet or offline permissions…');
       try{await window.BigLWAOrbitOAuth.connect('x','profile-only')}
       catch(error){say('X profile-only test failed: '+(error?.message||'Unable to start authorization.'));basicX.disabled=false}
       return;
     }
     const planned=e.target.closest('[data-orbit-planned]');
     if(planned){say(ORBIT_PLANNED_NOTE);return;}
     const connect=e.target.closest('[data-orbit-connect]');
     if(connect){
       const k=connect.dataset.orbitConnect;
       if(ORBIT_OAUTH_PROVIDERS.includes(k)){
         connect.disabled=true;say('Checking '+ORBIT_APP_NAMES[k]+' authorization…');
         try{await window.BigLWAOrbitOAuth.connect(k)}
         catch(error){say(error?.message||'Authorization is not ready yet.');connect.disabled=false}
         return;
       }
       if(!ORBIT_LIVE.has(k)){say('This provider is not configured for sign-in yet.');return;}
       const client={instagram:window.__biglwaInstagramOrbit,tiktok:window.__biglwaTikTokOrbit,pinterest:window.__biglwaPinterest,facebook:window.BigLWAFacebookPersonal,youtube:window.__biglwaGoogleOrbit,calendar:window.__biglwaGoogleOrbit}[k];
       if(!client?.connect){
// The Instagram link must stay live even before its provider script paints; iOS has no refresh control to recover a disabled row.
if(k==='instagram'){say('Instagram is still loading. Please retry so we can securely link your account.');return}
say('That connection is still loading. Try again in a moment.');return;}
       connect.disabled=true;

       try{
         if(k==='instagram')await client.connect({professional:true});
         else await client.connect();
       }catch(error){say(error?.message||'Authorization could not start. Try again from Orbit.');}
       finally{if(connect.isConnected)connect.disabled=false;}
       return;
     }
     const unlink=e.target.closest('[data-orbit-unlink]');
     if(unlink){
       const k=unlink.dataset.orbitUnlink;unlink.disabled=true;say('Unlinking…');
       try{
         await unlinkOrbitProvider(k);
         if(workspace.dataset.moduleKey==='orbit'){renderOrbitPage();say(ORBIT_APP_NAMES[k]+' unlinked.');}
       }catch(error){say(error?.message||'Unable to unlink this connection.');unlink.disabled=false}
       return;
     }
     const save=e.target.closest('[data-orbit-save]');
     if(save){
       const k=save.dataset.orbitSave,url=$('[data-orbit-path="'+k+'"]',body).value.trim();
       const manager=window.BigLWAOrbitAccountLinks;
       const dialog=save.closest('dialog');
       const linkStatus=$('[data-orbit-link-status]',dialog);
       save.disabled=true;linkStatus.textContent='Saving to your account…';
       try{
         if(!manager?.save)throw Error('Account link storage is still loading.');
         if(k==='instagram'&&url){
           const candidate=new URL(url);
           if(candidate.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(candidate.hostname.toLowerCase())||candidate.username||candidate.password||candidate.port||!/^\/[a-z0-9._]{1,30}\/?$/i.test(candidate.pathname)||/^\/(?:p|reel|reels|stories|accounts|explore|direct)\/?$/i.test(candidate.pathname))
             throw Error('Enter your Instagram profile URL, for example https://www.instagram.com/yourname/.');
         }
         if(k==='facebook'&&url){
           const candidate=new URL(url);
           const host=candidate.hostname.toLowerCase();
           if(candidate.protocol!=='https:'||!['facebook.com','www.facebook.com','m.facebook.com','fb.com','www.fb.com'].includes(host))
             throw Error('Please enter your real public Facebook profile or Page HTTPS link.');
         }
         if(k==='twitch'&&url){
           const candidate=new URL(url);
           const host=candidate.hostname.toLowerCase();
           if(candidate.protocol!=='https:'||!['twitch.tv','www.twitch.tv'].includes(host)||candidate.pathname.length<=1)
             throw Error('Please enter a real public Twitch channel HTTPS link.');
         }
         const linkKey=orbitLinkKey(url);
         if(linkKey&&Object.entries(orbitLinks()).some(([other,saved])=>other!==k&&orbitLinkKey(saved)===linkKey))
           throw Error('This quick link is already saved under another Orbit source.');
         if(linkKey&&orbitConnected().some(row=>row&&row.id!==k&&orbitLinkKey(row.link)===linkKey))
           throw Error('This destination is already connected in Orbit; it cannot be added twice.');
         await manager.save(k,url);
         if(dialog.isConnected&&workspace.dataset.moduleKey==='orbit'){
           dialog.close();
           renderOrbitPage();
           const status=$('#orbitPageStatus',body);
           if(status)status.textContent=ORBIT_APP_NAMES[k]+(url?' link saved to your BIG LWA account.':' link removed.');
         }
       }catch(error){linkStatus.textContent=error?.message||'Could not save this Orbit link.'}
       finally{save.disabled=false}
       return;
     }
     const open=e.target.closest('[data-orbit-open]');
     if(open){safeOpen(orbitLinks()[open.dataset.orbitOpen])}
    };
     /* A connection that finishes elsewhere, or after an unlink, repaints the page.
        The subscription is registered once for the whole page, not once per render: the
        page is redrawn on every connection change, and a listener added each time would
        call back once per past render and repaint in a loop. */
     orbitWatch();
   }
   /* The viewer is repainted by the connections watcher, not by the markup, so the current
      route is checked at fire time. Registering here also means the guard is genuinely once
      even if the module is opened and closed repeatedly. */
   let lastOrbitTikTokIdentity='';
   document.addEventListener('biglwa:tiktok-status',event=>{
     const state=event.detail||{},p=state.profile||{};
     const signature=JSON.stringify([state.uid,state.connected,p.open_id,p.display_name,p.username,p.avatar_url,p.profile_deep_link]);
     if(signature===lastOrbitTikTokIdentity)return;lastOrbitTikTokIdentity=signature;
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   document.addEventListener('biglwa:pinterest-status',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   document.addEventListener('biglwa:new-orbit-status',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   document.addEventListener('biglwa:instagram-status',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   document.addEventListener('biglwa:instagram-restored',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   document.addEventListener('biglwa:facebook-personal-status',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });

   window.addEventListener('biglwa:orbit-links-synced',()=>{
     if(routeName.textContent==='Orbit'&&!workspace.hidden)renderOrbitPage();
   });
   let orbitWatched=false;
   function orbitWatch(){
     if(orbitWatched)return;
     const hub=window.__biglwaConnections;
     if(!hub?.onConnectionsChange)return;
     orbitWatched=true;
     hub.onConnectionsChange(()=>{if(routeName.textContent==='Orbit'&&!body.hidden)renderOrbitPage()});
   }

  function profileUsername(){
    try{const saved=JSON.parse(localStorage.getItem((window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid)?'biglwaOwnProfileV1:'+(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid):'biglwaOwnProfileV1:unowned')||'null');if(saved?.username)return '@'+String(saved.username).replace(/^@/,'')}catch{}
    return $('.profile-name-line h1')?.textContent?.trim()||'@username';
  }

  function renderWriting(key){
    // Visitors can read an explicitly shared Journal snapshot, but NEVER
    // the owner's unshared local drafts, Sqwib notes or Sqwip screenplays.
    if(document.documentElement.classList.contains('biglwa-preview-mode')){
      body.innerHTML=heading(key)+'<div class="module-grid"><section class="module-card wide" id="publicWritingReader"><h2>'+ (key==='diary'?'Journal':'Sqwib') +'</h2><p>Checking access…</p></section></div>';
      const host=$('#publicWritingReader',body);
      if(key!=='diary'){
        host.innerHTML='<h2>🔒 Sqwib</h2><p>This note is private to its owner.</p>';
        return;
      }
      const username=(()=>{try{return decodeURIComponent(location.pathname.split('/').filter(Boolean)[0]||'')}catch{return ''}})();
      const reader=window.BigLWAUserDirectory?.loadPublicProfile?.(username);
      if(!reader){host.innerHTML='<h2>Journal</h2><p>Journal reading is unavailable.</p>';return;}
      Promise.resolve(reader).then(profile=>{
        if(!host.isConnected)return;
        if(profile?.journalVisibility!=='public'||!profile.publicJournal){
          host.innerHTML='<h2>Journal</h2><p>This Journal has not been shared publicly.</p>';return;
        }
        host.innerHTML='<h2>Journal</h2><p class="journal-reader-intro">An entry from '+esc(profile.name||profile.username||'this member')+'</p>'+
          '<article class="journal-reading-sheet">'+esc(profile.publicJournal).split(String.fromCharCode(10)).join('<br>')+'</article>';
      }).catch(()=>{if(host.isConnected)host.innerHTML='<h2>Journal</h2><p>Could not load Journal.</p>'});
      return;
    }
    const storage=`biglwaDraft_${key}`;
    const title=key==='diary'
      ? `<div class="module-diary-cover-label is-compact"><span>Journal · ${esc(profileUsername())}</span></div>`
      : '<div class="sqwib-private-kicker">🔒 private · pin it before it floats away</div>'+
        '<nav class="diary-section-nav" role="tablist" aria-label="Sqwib writing tools"><button type="button" data-diary-view="notes" role="tab" aria-controls="diaryWritingSection" aria-selected="true"><span aria-hidden="true">▤</span> Sqwib</button><button type="button" data-diary-view="sqwip" role="tab" aria-controls="sqwipWritingSection" aria-selected="false"><span aria-hidden="true">♢</span> Sqwip <small>screenplay</small></button></nav>';
    body.innerHTML=heading(key)+`<div class="module-grid"><section class="module-card wide">${title}<div id="diaryWritingSection" role="tabpanel" aria-label="${key==='diary'?'Journal writing':'Sqwib writing'}"><form id="moduleWritingForm" class="module-form"><textarea class="module-textarea ${key==='diary'?'diary-lined':'qwiky-note-input'}" id="moduleWritingArea" name="writing" placeholder="Write here…">${esc(localStorage.getItem(storage)||'')}</textarea><div class="module-actions"><button class="module-action" id="moduleWritingSave" type="submit">Save</button>${key==='diary'?'<button class="module-action secondary" id="moduleWritingFeed" type="button">Send to Collective Feed drafts</button><button class="module-action ghost" id="journalViewButton" type="button">View journal</button>':''}</div><div class="module-status" id="moduleWritingStatus">${key==='diary'?'Private draft · choose to make a snapshot viewable':'🔒 Locked note · only you can read this'}</div></form></div>${key==='diary'?'<section class="journal-owner-share" id="journalShareControls"><div><b>Journal visibility</b><p>Private by default. Publishing shares only the current Journal text. Sqwib and Sqwip remain private.</p></div><div class="journal-owner-share-actions"><button type="button" class="module-action" id="journalPublish">Make journal viewable</button><button type="button" class="module-action ghost" id="journalUnpublish">Hide shared journal</button></div><p id="journalShareStatus" role="status">Only you can see this draft until you publish it.</p></section><section id="journalReaderPanel" class="journal-reader-panel" hidden><div class="journal-reader-controls"><b>Journal · reading mode</b><button type="button" class="module-action ghost" id="journalReturnEdit">✎ Edit journal</button></div><article class="journal-reading-sheet" id="journalReaderText"></article></section>':''}${key==='notes'?'<div id="sqwipWritingSection" role="tabpanel" aria-label="Private Sqwip screenplay maker" hidden></div>':''}</section></div>`;
    const form=$('#moduleWritingForm',body),area=$('#moduleWritingArea',body),status=$('#moduleWritingStatus',body);let t;
    let collection=null;
    const save=(explicit=false)=>{
      try{
        collection?.saveCurrent();
        localStorage.setItem(storage,area.value);
        status.textContent=explicit?'Saved. Studio preview updated.':'Saved locally.';
        status.classList.add('ok');
        document.dispatchEvent(new CustomEvent('biglwa:writing-saved',{detail:{key,value:area.value}}));
      }catch(error){
        status.textContent='Could not save on this device: '+String(error?.message||error);
        status.classList.remove('ok');
      }
    };
    area.addEventListener('input',()=>{status.textContent='Saving…';status.classList.remove('ok');clearTimeout(t);t=setTimeout(()=>save(false),350)});
    form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(t);save(true)});
    // The collection migrates the original single draft in place. Switching entries
    // mirrors the current text to the legacy key for Studio preview and public publishing.
    if(window.BigLWAWritingCollections?.mount){
      collection=window.BigLWAWritingCollections.mount({
        kind:key,form,area,status,
        onSelection:()=>{clearTimeout(t)},
      });
      if(key==='diary'&&collection?.createVoiceEntry)form.biglwaCreateVoiceEntry=collection.createVoiceEntry;
    }
    if(key==='diary'){
      // Journal's page list may be taller than the writing form. Keep the
      // visibility controls INSIDE the writing column, immediately after
      // "Private draft", so they never wait for the sidebar's full height.
      // Moving the existing node preserves its buttons, IDs and permissions.
      const visibility=$('#journalShareControls',body);
      if(visibility)form.append(visibility);
    }
    if(key==='notes'){
      const publisher=$('#diaryWritingSection',body);
      if(publisher){
        const areaSection=document.createElement('section');
        areaSection.id='sqwibPublishArea';
        areaSection.className='sqwib-publish-inline';
        areaSection.setAttribute('aria-label','Veve publishing options');
        areaSection.innerHTML=
          '<button type="button" data-sqwib-control="publish" title="Publish a public copy to Veve; your private working note stays private">Publish to Veve ↗</button>'+
          '<label class="sqwib-permission" title="Allow others to resqwib a published copy"><input type="checkbox" id="sqwibAllowResqwib"><span>Allow resqwibs</span></label>'+
          '<span id="sqwibPublishStatus" class="sqwib-publish-status" role="status">private draft</span>'+
          '<details class="sqwib-published-history"><summary>Published notes</summary><p>Published copies can be unpublished here. Your working draft stays private.</p><div id="sqwibPublishedList" aria-label="Your published Sqwibs"></div></details>';
        // Keep publishing beside Save, not as a second full-size panel below the note.
        form.querySelector('.module-actions').append(areaSection);
        const publicApi=()=>window.BigLWASqwibs;
        const announce=m=>{const node=$('#sqwibPublishStatus',areaSection);if(node)node.textContent=m};
        const list=$('#sqwibPublishedList',areaSection);
        const refreshSqwibs=async()=>{
          if(!publicApi())return;
          try{
            const published=await publicApi().mySqwibs();
            if(!list.isConnected)return;
            list.innerHTML=published.length?published.map(item=>
              '<article class="sqwib-published-item" data-sqwib-id="'+esc(item.id)+'"><p>'+esc(String(item.text||'').slice(0,240))+'</p>'+
              '<div class="sqwib-published-actions"><span>'+(item.visibility==='public'?'Public':'Unpublished')+'</span>'+
              (item.visibility==='public'
                ?'<label class="sqwib-permission"><input type="checkbox" data-sqwib-allow="'+esc(item.id)+'" '+(item.allowResqwib===true?'checked':'')+'> resqwibs allowed</label>'+
                 '<button type="button" data-sqwib-control="unpublish" data-sqwib-id="'+esc(item.id)+'">Unpublish</button>'
                :'')+'</div></article>').join(''):'<p>No published Sqwibs yet.</p>';
          }catch(error){announce('Could not read published Sqwibs: '+(error?.message||'Check account permissions'))}
        };
        const pub=$('[data-sqwib-control="publish"]',areaSection);
        pub.onclick=async()=>{
          const raw=area.value.trim();
          if(!raw){announce('Write something above before publishing.');return}
          if(raw.length>1200){announce('Public Sqwibs must be 1,200 characters or fewer. Your private draft remains unchanged.');return}
          if(!publicApi()){announce('Account publishing is still loading. Try again shortly.');return}
          pub.disabled=true;announce('Publishing your Sqwib publicly…');
          try{
            await publicApi().publish(raw,$('#sqwibAllowResqwib',areaSection).checked);
            announce('Published to Veve. Your private working draft remains on this device.');
            await refreshSqwibs();
          }catch(error){announce(error?.message||'Could not publish. Your note remains private.')}
          finally{pub.disabled=false}
        };
        areaSection.addEventListener('click',async event=>{
          const btn=event.target.closest('[data-sqwib-control="unpublish"]');
          if(!btn)return;
          btn.disabled=true;
          try{await publicApi().unpublish(btn.dataset.sqwibId);announce('Sqwib unpublished. Its resqwib copies are no longer displayed.');await refreshSqwibs()}
          catch(error){announce(error?.message||'Could not change visibility.');btn.disabled=false}
        });
        areaSection.addEventListener('change',async event=>{
          const input=event.target.closest('[data-sqwib-allow]');
          if(!input)return;
          input.disabled=true;
          try{await publicApi().permission(input.dataset.sqwibAllow,input.checked);
            announce(input.checked?'Author permission enabled for resqwibs.':'Resqwib permission withdrawn. Existing reshares are hidden from Veve.');
            await refreshSqwibs()
          }catch(error){announce(error?.message||'Could not update permission.');input.checked=!input.checked}
          finally{input.disabled=false}
        });
        refreshSqwibs();
      }
    }
    if(key==='notes'){
      // Imported provider writing is kept on the signed-in account, NEVER sent
      // straight to Veve. A member chooses which post becomes a private note.
      const section=document.createElement('section');
      section.id='sqwibzOrbitImports';
      section.className='module-card sqwibz-orbit-imports';
      section.innerHTML='<h3>Imported writing from Orbit</h3>'+
        '<p>Review your own Tumblr text and quotes or X posts. Imported writing stays private until you choose to publish a Sqwib copy.</p>'+
        '<div class="module-actions"><button class="module-action ghost" type="button" data-sqwibz-import="tumblr">Check Tumblr writing</button>'+
        '<button class="module-action ghost" type="button" data-sqwibz-import="x">Check X posts</button></div>'+
        '<p>Or import an individual public X post by its URL without X OAuth. The original author remains credited, and nothing is published automatically.</p>'+
        '<label for="sqwibzPublicXUrl">Public X post URL</label>'+
        '<input id="sqwibzPublicXUrl" class="module-input" type="url" inputmode="url" placeholder="https://x.com/creator/status/..." data-sqwibz-public-x-url>'+
        '<button class="module-action ghost" type="button" data-sqwibz-public-x>Save X post privately</button>'+
        '<p id="sqwibzImportStatus" role="status">Connect in Orbit for full account imports, or paste an individual public X post above.</p>'+
        '<div id="sqwibzImportedItems" aria-label="Private imported posts"></div>';
      form.closest('.module-card')?.append(section);
      const list=$('#sqwibzImportedItems',section),notice=$('#sqwibzImportStatus',section);
      let imported=[];
      const authClient=async()=>{
        const [apps,auth,fire]=await Promise.all([
          import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),
          import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')
        ]);
        const app=apps.getApps()[0];if(!app)throw Error('Sign in to BIGLWA.');
        const account=auth.getAuth(app);await account.authStateReady();
        const uid=account.currentUser?.uid;if(!uid)throw Error('Sign in to import your posts.');
        return {account,uid,fire,db:fire.getFirestore(app)};
      };
      const draw=()=>{
        if(!list?.isConnected)return;
        list.replaceChildren();
        if(!imported.length){
          const text=document.createElement('p');text.textContent='No imported text or quotes yet.';list.append(text);return;
        }
        for(const row of imported){
          const article=document.createElement('article');article.className='sqwibz-import-item';
          const text=document.createElement('p');text.textContent=String(row.text||'').slice(0,1200);
          const meta=document.createElement('small');meta.textContent=(row.provider==='x'?'X post':'Tumblr text/quote')+' · private import';
          const button=document.createElement('button');button.type='button';button.className='module-action ghost';
          button.textContent='Make private Sqwib note';button.addEventListener('click',()=>{
            // Use the existing collection's '+ New note' control so cloud
            // persistence and the Studio preview keep working.
            const newNote=section.parentElement?.querySelector('.writing-collection-new');
            if(newNote)newNote.click();else {notice.textContent='Private notes collection is still loading. Retry in a moment.';return}
            area.value=String(row.text||'').slice(0,1200);
            area.dispatchEvent(new Event('input',{bubbles:true}));
            notice.textContent='Created a private Sqwib draft. Review before publishing.';
          });
          article.append(meta,text,button);
          if(row.url){
            try{const url=new URL(row.url);if(url.protocol==='https:'){
              const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
              link.textContent='Original post ↗';article.append(link);
            }}catch{}
          }
          list.append(article);
        }
      };
      const loadSaved=async()=>{
        try{
          const {uid,fire,db}=await authClient();
          const snapshot=await fire.getDoc(fire.doc(db,'users',uid));
          imported=Array.isArray(snapshot.data()?.sqwibzOrbitImports)?
            snapshot.data().sqwibzOrbitImports.slice(0,80):[];
          draw();
        }catch(error){notice.textContent=error?.message||'Sign in to see your imports.'}
      };
      section.addEventListener('click',async event=>{
        const control=event.target.closest('[data-sqwibz-import]');if(!control)return;
        const provider=control.dataset.sqwibzImport;
        if(!['tumblr','x'].includes(provider))return;
        control.disabled=true;notice.textContent='Checking '+provider+' authorized posts…';
        try{
          const {account,uid,fire,db}=await authClient();
          const jwt=await account.currentUser.getIdToken();
          const response=await fetch('https://api.biglwa.com/'+provider+'/imports',{
            headers:{Authorization:'Bearer '+jwt},cache:'no-store'
          });
          const data=await response.json().catch(()=>({}));
          if(!response.ok)throw Error(response.status===404
            ?'The provider import endpoint is not deployed yet.'
            :(data.error||'Provider denied reading posts.'));
          if(account.currentUser?.uid!==uid)throw Error('The account changed during import.');
          const additions=(Array.isArray(data.items)?data.items:[]).filter(p=>p.id&&p.text)
            .map(p=>({id:String(p.id).slice(0,100),provider,
              text:String(p.text).slice(0,1200),url:String(p.url||'').slice(0,350),
              createdAt:String(p.createdAt||'').slice(0,80)}));
          const merged=new Map(imported.map(x=>[x.provider+':'+x.id,x]));
          for(const post of additions)merged.set(post.provider+':'+post.id,post);
          imported=[...merged.values()].slice(-80).reverse();
          await fire.setDoc(fire.doc(db,'users',uid),
            {sqwibzOrbitImports:imported,sqwibzImportsUpdatedAt:fire.serverTimestamp()},
            {mergeFields:['sqwibzOrbitImports','sqwibzImportsUpdatedAt']});
          draw();
          notice.textContent=additions.length
            ?additions.length+' '+provider+' posts reviewed and saved privately. Choose which to open.'
            :'No text or quote posts returned for this account. Nothing was fabricated.';
        }catch(error){notice.textContent=error?.message||'Import unavailable.'}
        finally{control.disabled=false}
      });
      section.addEventListener('click',async event=>{
        const control=event.target.closest('[data-sqwibz-public-x]');if(!control)return;
        control.disabled=true;notice.textContent='Looking up this public X post…';
        try{
          const {account,uid,fire,db}=await authClient();
          const input=section.querySelector('[data-sqwibz-public-x-url]');
          const jwt=await account.currentUser.getIdToken();
          const response=await fetch('https://api.biglwa.com/x/public-post?url='+
            encodeURIComponent(String(input?.value||'').trim()),{
            headers:{Authorization:'Bearer '+jwt},cache:'no-store'
          });
          const data=await response.json().catch(()=>({}));
          if(!response.ok)throw Error(data.error||'X could not return public post metadata.');
          if(account.currentUser?.uid!==uid)throw Error('Account changed; post not imported.');
          const posts=Array.isArray(data.items)?data.items:[];
          const merged=new Map(imported.map(x=>[x.provider+':'+x.id,x]));
          for(const p of posts.filter(x=>x.id&&x.text)){
            const post={id:String(p.id).slice(0,100),provider:'x',
              text:String(p.text).slice(0,1200),url:String(p.url||'').slice(0,350),
              authorName:String(p.authorName||'').slice(0,100),createdAt:''};
            merged.set('x:'+post.id,post);
          }
          imported=[...merged.values()].slice(-80).reverse();
          await fire.setDoc(fire.doc(db,'users',uid),
            {sqwibzOrbitImports:imported,sqwibzImportsUpdatedAt:fire.serverTimestamp()},
            {mergeFields:['sqwibzOrbitImports','sqwibzImportsUpdatedAt']});
          draw();
          notice.textContent='Public X post saved to your private Sqwidz imports. Open it as a Sqwib note when ready.';
        }catch(error){notice.textContent=error?.message||'Public post import unavailable.'}
        finally{control.disabled=false}
      });
      loadSaved();
    }
    if(key==='notes'){
      // Sqwib owns Sqwip. Existing screenplay documents retain their original
      // account-scoped and cloud storage keys; Journal no longer mounts the editor.
      const tabs=Array.from(body.querySelectorAll('[data-diary-view]'));
      const notebook=$('#diaryWritingSection',body),screenplay=$('#sqwipWritingSection',body);
      tabs.forEach(tab=>tab.addEventListener('click',()=>{
        const showSqwip=tab.dataset.diaryView==='sqwip';
        notebook.hidden=showSqwip;
        screenplay.hidden=!showSqwip;
        tabs.forEach(btn=>btn.setAttribute('aria-selected',String(btn===tab)));
        if(showSqwip&&!screenplay.dataset.sqwipMounted){
          if(window.BigLWASqwip?.mount){
            window.BigLWASqwip.mount(screenplay);
            screenplay.dataset.sqwipMounted='true';
          }else screenplay.textContent='Sqwip is loading. Refresh to open the screenplay editor.';
        }
      }));
    }
    if(key==='diary'){
      const reader=$('#journalReaderPanel',body),readerText=$('#journalReaderText',body);
      const journalSection=$('#diaryWritingSection',body),share=$('#journalShareControls',body);
      const view=$('#journalViewButton',body),back=$('#journalReturnEdit',body);
      const syncReader=()=>{readerText.textContent=area.value.trim()||'Your journal has no entries yet.';};
      view.onclick=()=>{
        syncReader();journalSection.hidden=true;share.hidden=true;
        reader.hidden=false;reader.scrollIntoView({behavior:'smooth',block:'start'});
      };
      back.onclick=()=>{reader.hidden=true;journalSection.hidden=false;share.hidden=false;area.focus()};
      const publish=$('#journalPublish',body),unpublish=$('#journalUnpublish',body),shareStatus=$('#journalShareStatus',body);
      const setVisibility=async viewable=>{
        const api=window.BigLWAUserDirectory?.publishJournal;
        if(typeof api!=='function'){shareStatus.textContent='The public Journal service is still loading. Refresh and retry.';return}
        if(viewable&&!area.value.trim()){shareStatus.textContent='Write an entry before making the Journal viewable.';return}
        publish.disabled=true;unpublish.disabled=true;
        shareStatus.textContent=viewable?'Publishing read-only Journal…':'Hiding shared Journal…';
        try{
          const result=await api(area.value,viewable);
          shareStatus.textContent=result.viewable?'Journal viewable on your public profile as a read-only snapshot.':'Journal hidden from public view. Your private draft remains saved.';
        }catch(err){
          shareStatus.textContent=err?.message||'The Journal visibility change was not saved.';
        }finally{publish.disabled=false;unpublish.disabled=false}
      };
      publish.onclick=()=>setVisibility(true);
      unpublish.onclick=()=>setVisibility(false);
      const currentUser=profileUsername().replace(/^@/,'');
      window.BigLWAUserDirectory?.loadPublicProfile?.(currentUser).then(profile=>{
        if(!shareStatus.isConnected)return;
        shareStatus.textContent=profile?.journalVisibility==='public'
          ?'A Journal snapshot is viewable on your profile. Changes remain private until you publish again.'
          :'Private · only you can see this draft.';
      }).catch(()=>{});
    }
    if($('#moduleWritingFeed',body))$('#moduleWritingFeed',body).onclick=async()=>{const value=area.value.trim(),status=$('#moduleWritingStatus',body);if(!value){status.textContent='Write something first.';status.classList.remove('ok');return}const button=$('#moduleWritingFeed',body);button.disabled=true;status.textContent='Uploading draft…';try{await window.__biglwaCollectivePublish?.createStudioDraft({source:key,title:key==='diary'?'Journal entry':'Sqwib',caption:value});status.textContent='Saved to your account as a private feed draft. Open Collective Feed to choose whether to post it.';status.classList.add('ok')}catch(err){console.error(err);status.textContent=err?.message||'Could not upload this draft.';status.classList.remove('ok')}finally{button.disabled=false}};
  }

  function renderFeed(){
    /* The feed is rendered by feed-view.js: posts live in Firestore under their author
       and may carry a picture, so the old per-device text-only prototype is gone rather
       than left to overwrite the real feed on its next render. The shell stays here so
       the route still has a heading, a composer to upgrade, and the shared list the
       connected sources pour into. */
    body.innerHTML=heading('feed')+`<div class="module-grid biglwa-feed-module-grid">
       <section class="module-card wide biglwa-feed-compose-card" aria-labelledby="biglwaFeedComposeHeading">
        <div class="biglwa-feed-compose-head">
         <div class="biglwa-feed-compose-title"><h2 id="biglwaFeedComposeHeading">post to the feed</h2><button id="feedComposerToggle" type="button" aria-expanded="false" aria-controls="feedComposer" aria-label="Expand post to the feed form" title="Expand form">+</button></div>
         <div class="biglwa-feed-heading-tools">
          <button class="module-action ghost" type="button" id="feedStreamExplore">Explore Veve ↗</button>
          <button class="module-action ghost" type="button" id="feedOrbitDraftToggle" aria-controls="biglwaOrbitDrafts" aria-expanded="false">View imports ready to post</button>
          <label for="biglwaFeedAppFilter">App <select id="biglwaFeedAppFilter" class="module-input" aria-label="Filter by connected app"><option value="all">All apps</option><option value="instagram">Instagram</option><option value="pinterest">Pinterest</option><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="youtube">YouTube</option><option value="snapchat">Snapchat</option><option value="tumblr">Tumblr</option><option value="x">X</option><option value="biglwa">BIG LWA</option></select></label><label for="biglwaFeedSort">Sort <select id="biglwaFeedSort" class="module-input" aria-label="Sort Collective Feed"><option value="latest">Latest</option><option value="popular">Popular</option><option value="daily">Daily shuffle</option><option value="oldest">Oldest</option></select></label>
         </div>
        </div>
        <div id="biglwaFeedImportStatusRail" class="biglwa-feed-import-rail" aria-label="Connected account import status" hidden></div>
        <div id="biglwaOrbitDrafts" hidden></div>
        <form class="module-form biglwa-feed-compose-form" id="feedComposer" hidden>
         <div class="biglwa-feed-compose-fields">
          <label class="biglwa-feed-field" for="feedComposerUrl">Link<input class="module-input" id="feedComposerUrl" name="url" type="url" inputmode="url" placeholder="Paste any Instagram, TikTok, Snapchat or other site link"></label>
          <label class="biglwa-feed-field" for="feedComposerCaption">Caption<textarea class="module-input" id="feedComposerCaption" name="caption" maxlength="500" rows="2" placeholder="Add a caption or context…"></textarea></label>
         </div>
         <div class="biglwa-feed-compose-actions">
          <label class="biglwa-pick biglwa-feed-photo-picker"><input type="file" id="biglwaFeedPicker" accept="image/jpeg,image/png,image/webp,image/gif">＋ Add photo <span>(optional)</span></label>
          <button class="module-action biglwa-feed-publish-button" type="submit">Save to MyFeed</button>
         </div>
         <output class="module-status biglwa-feed-compose-status" id="biglwaFeedStatus" role="status" aria-live="polite"></output>
        </form>
       </section>
       <section class="module-card wide biglwa-feed-wall-card" aria-label="MyFeed posts"><div class="module-list" id="feedPageList"></div></section>
      </div>`;
    const streamExplore=$('#feedStreamExplore',body);
    if(streamExplore)streamExplore.onclick=()=>window.BigLWAOpenModule?.('veve');
    const feedToggle=$('#feedComposerToggle',body),feedForm=$('#feedComposer',body);
    if(!feedToggle||!feedForm)return;
    const setComposerOpen=open=>{
      feedToggle.setAttribute('aria-expanded',String(open));
      feedToggle.setAttribute('aria-label',open?'Collapse post to the feed form':'Expand post to the feed form');
      feedToggle.title=open?'Collapse form':'Expand form';
      feedToggle.textContent=open?'−':'+';
      feedForm.hidden=!open;feedForm.inert=!open;
    };
    setComposerOpen(false);
    feedToggle.onclick=()=>setComposerOpen(feedForm.hidden);
  }

  // Profile links and authorized provider identities are managed in Orbit, never Connect.
  function renderOrbitAccountManagement(){
    // Multiple public profiles live on the member's account, but are never
    // mislabeled as multiple authenticated OAuth sessions.
    const profilesPanel=document.createElement('section');
    profilesPanel.className='module-card wide';
    profilesPanel.style.marginTop='10px';
    profilesPanel.innerHTML='<h2>Additional social profiles</h2>'+
      '<p>Manage additional public links for your Orbit apps. These are account-saved links, not verified OAuth connections.</p>'+
      '<div class="module-actions" style="display:flex;gap:8px;flex-wrap:wrap">'+
      '<select id="extraProfileProvider" class="module-input" style="width:auto"><option value="tiktok">TikTok</option><option value="instagram">Instagram</option><option value="threads">Threads</option><option value="x">X</option><option value="snapchat">Snapchat</option><option value="facebook">Facebook</option><option value="pinterest">Pinterest</option><option value="tumblr">Tumblr</option><option value="deviantart">DeviantArt</option><option value="youtube">YouTube</option></select>'+
      '<input id="extraProfileUrl" class="module-input" style="flex:1 1 240px" type="url" placeholder="https://www.tiktok.com/@username">'+
      '<button class="module-action" type="button" id="saveExtraProfile">Add profile</button></div>'+
      '<div id="extraProfileList" class="module-list"></div><p id="extraProfileStatus" class="module-status" role="status"></p>';
    body.append(profilesPanel);
    const api=()=>window.BigLWAOrbitAccountLinks;
    const extraStatus=profilesPanel.querySelector('#extraProfileStatus');
    function showExtra(){
      const destination=profilesPanel.querySelector('#extraProfileList');
      destination.replaceChildren();
      for(const item of api()?.getExtra?.()||[]){
        const row=document.createElement('div');row.className='module-list-item';
        const info=document.createElement('div');
        const title=document.createElement('b');title.textContent=item.provider;
        const link=document.createElement('a');link.textContent=item.url;
        link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
        info.append(title,link);
        const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';
        remove.onclick=async()=>{try{await api().removeExtra(item.id);showExtra()}catch(e){extraStatus.textContent=e.message}};
        row.append(info,remove);destination.append(row);
      }
      if(!destination.childElementCount)destination.textContent='No additional profiles saved yet.';
    }
    profilesPanel.querySelector('#saveExtraProfile').onclick=async()=>{
      try{
        const provider=profilesPanel.querySelector('#extraProfileProvider').value;
        const input=profilesPanel.querySelector('#extraProfileUrl');
        await api()?.addExtra(provider,input.value);
        input.value='';extraStatus.textContent='Additional profile saved privately to your BIG LWA account.';
        showExtra();
      }catch(e){extraStatus.textContent=e.message||'Could not save profile.'}
    };
    // OAuth identities are kept separate from manually added public links.
    const authorized=document.createElement('section');
    authorized.className='module-card wide';
    authorized.style.marginTop='10px';
    const authorizedHeading=document.createElement('h2');authorizedHeading.textContent='Authorized accounts';
    const intro=document.createElement('p');intro.textContent='Connect additional X, Snapchat or Tumblr accounts; choose which authorized account is active in Orbit. Tokens stay with BIG LWA server.';
    const list=document.createElement('div');list.className='module-list';
    authorized.append(authorizedHeading,intro,list);body.append(authorized);
    async function showAuthorized(){
      list.replaceChildren();
      const oauth=window.BigLWAOrbitOAuth;
      if(!oauth){list.textContent='Orbit account connections are not ready.';return}
      try{await oauth.load()}catch{}
      for(const provider of ['x','snapchat','tumblr']){
        const active=oauth.get(provider);
        const accounts=Array.isArray(active?.accounts)?active.accounts:[];
        for(const account of accounts){
          const row=document.createElement('div');row.className='module-list-item';
          const label=document.createElement('span');
          label.textContent=(provider==='x'?'X':provider==='snapchat'?'Snapchat':'Tumblr')+' · '+(account.username||account.name||'Account');
          const button=document.createElement('button');button.type='button';
          const selected=account.sourceUserId===active?.activeSourceUserId;
          button.textContent=selected?'Active':'Use account';
          button.disabled=selected;
          button.onclick=async()=>{
            button.disabled=true;
            try{await oauth.selectAccount(provider,account.sourceUserId);await showAuthorized()}
            catch(e){button.disabled=false;list.setAttribute('aria-label','Could not switch account: '+(e.message||'Unknown error'))}
          };
          row.append(label,button);list.append(row);
        }
      }
      if(!list.childElementCount)list.textContent='No multi-account OAuth profiles yet. Connect another account through Orbit.';
    }
    void showAuthorized();
    showExtra();
  }

  function renderConnect(){
    const invite='https://biglwa.com/login';
    body.innerHTML=heading('connect')+'<section class="module-card wide" style="margin-top:20px"><h2>Invite boo·kiniz.</h2><p>Send a friend this link to join BIGLWA. They can choose Create account on the welcome page.</p><label for="biglwaInvite">Join BIGLWA link</label><input class="module-input" id="biglwaInvite" readonly value="'+invite+'"><div class="module-actions"><button type="button" class="module-action" id="copyBiglwaInvite">Copy invite link</button><button type="button" class="module-action ghost" id="shareBiglwaInvite">Share invitation</button></div><p class="module-status" id="inviteStatus" role="status"></p></section>';
    const status=$('#inviteStatus',body);
    async function copy(){try{await navigator.clipboard.writeText(invite);status.textContent='Invite link copied.'}catch{const input=$('#biglwaInvite',body);input.focus();input.select();status.textContent='Select and copy the link above to share it.'}}
    // User-controlled invitations: contacts are never bulk-uploaded, harvested,
    // or sent to friends without choosing an address and explicitly sending.
    const inviteActions='<div class="module-actions" style="margin-top:12px;flex-wrap:wrap">'+
      '<label for="inviteFriendEmail">Invite by email</label>'+
      '<input class="module-input" id="inviteFriendEmail" type="email" autocomplete="off" placeholder="friend@example.com" style="min-width:190px;max-width:310px" />'+
      '<button type="button" class="module-action ghost" id="sendManualInvite">Compose invitation</button>'+
      '</div><p class="module-status">You choose the recipient and approve the message in your email app. BIG LWA does not upload your address book.</p>';
    $('#inviteStatus',body).insertAdjacentHTML('afterend',inviteActions);
    $('#sendManualInvite',body).onclick=()=>{
      const field=$('#inviteFriendEmail',body),address=field.value.trim();
      if(!field.checkValidity()||!address){status.textContent='Enter a valid email address first.';field.focus();return}
      const subject='Join me on BIG LWA';
      const text='I would love to connect with you on BIG LWA! You can join here: '+invite;
      location.href='mailto:'+encodeURIComponent(address)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(text);
      status.textContent='Your email app opened a draft. Send only if you want to invite this friend.';
    };
    const contactFile=document.createElement('input');
    contactFile.type='file';contactFile.accept='.csv,text/csv';contactFile.setAttribute('aria-label','Choose CSV contacts locally');
    contactFile.style.maxWidth='240px';
    const contactPanel=document.createElement('section');contactPanel.className='module-card wide';
    contactPanel.style.marginTop='10px';
    const contactHeading=document.createElement('h2');contactHeading.textContent='Choose friends from a contacts file';
    const info=document.createElement('p');info.textContent='Optional CSV with email addresses. Only this browser reads the file; nothing is uploaded. Pick each recipient before opening an email draft.';
    const localResults=document.createElement('div');localResults.className='module-list';localResults.setAttribute('aria-live','polite');
    contactPanel.append(contactHeading,info,contactFile,localResults);
    body.append(contactPanel);
    contactFile.addEventListener('change',async()=>{
      localResults.replaceChildren();const file=contactFile.files?.[0];if(!file)return;
      if(file.size>256*1024){localResults.textContent='Choose a contacts CSV smaller than 256 KB.';return}
      try{
        const raw=await file.text();
        // Read only email-like tokens, never names, phone numbers or unrelated fields.
        const emails=[...new Set((raw.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[]).map(s=>s.trim().toLowerCase()))].slice(0,100);
        if(!emails.length){localResults.textContent='No valid email addresses found in this CSV.';return}
        for(const address of emails){
          const row=document.createElement('div');row.className='module-list-item';
          const label=document.createElement('span');label.textContent=address;
          const choose=document.createElement('button');choose.type='button';choose.textContent='Invite';
          choose.onclick=()=>{
            const email=body.querySelector('#inviteFriendEmail');
            email.value=address;body.querySelector('#sendManualInvite').click();
          };
          row.append(label,choose);localResults.append(row);
        }
      }catch{localResults.textContent='This contacts file could not be read locally.'}
    });
    $('#copyBiglwaInvite',body).onclick=copy;
    $('#shareBiglwaInvite',body).onclick=async()=>{if(!navigator.share){await copy();return}try{await navigator.share({title:'Join BIGLWA',text:'Join me on BIGLWA — a space for creativity, culture, and connection.',url:invite});status.textContent='Invitation shared.'}catch(e){if(e.name!=='AbortError')await copy()}};
  }

  let activeCameraStream=null,activeVideoTestStream=null,activeVideoTestMicStream=null,activeVideoTestMicContext=null,activeVideoTestMicFrame=0,activeBoothLifecycle=null,activeBoothObserver=null;
  function stopVideoTest(){
    const stream=activeVideoTestStream;activeVideoTestStream=null;
    if(stream)stream.getTracks().forEach(track=>track.stop());
    const preview=$('#videoBoothSelfPreview',body);if(preview){preview.pause();preview.srcObject=null;preview.hidden=true;}
    const button=$('#videoBoothTestCamera',body);if(button){button.textContent='Test camera locally';button.disabled=false;}
  }
  function stopVideoMicTest(){
    if(activeVideoTestMicFrame){cancelAnimationFrame(activeVideoTestMicFrame);activeVideoTestMicFrame=0;}
    const stream=activeVideoTestMicStream;activeVideoTestMicStream=null;
    if(stream)stream.getTracks().forEach(track=>track.stop());
    const context=activeVideoTestMicContext;activeVideoTestMicContext=null;
    if(context&&context.state!=='closed')context.close().catch(()=>{});
    const meter=$('#videoBoothMicMeter',body),level=$('#videoBoothMicLevel',body),button=$('#videoBoothTestMic',body);
    if(meter)meter.value=0;if(level)level.textContent='Idle';if(button){button.textContent='Check microphone';button.disabled=false;}
  }
  function stopCamera(){
    if(activeCameraStream){activeCameraStream.getTracks().forEach(t=>t.stop());activeCameraStream=null;}
    stopVideoTest();stopVideoMicTest();
  }
  function boothMediaError(error,device){
    const name=error?.name||'';
    if(name==='NotAllowedError'||name==='PermissionDeniedError')return `Allow this site's ${device} in your browser permissions, then try again.`;
    if(name==='NotFoundError'||name==='DevicesNotFoundError')return `No ${device} was found. Connect one or choose another device.`;
    if(name==='NotReadableError'||name==='TrackStartError')return `The ${device} is busy in another app or browser tab. Close it there and retry.`;
    if(name==='OverconstrainedError'||name==='ConstraintNotSatisfiedError')return `That ${device} is unavailable. Choose Default and retry.`;
    if(name==='SecurityError'||!window.isSecureContext)return 'Device access requires a secure HTTPS page. Reopen BIG LWA at biglwa.com.';
    return error?.message||`Could not start the ${device}. Check browser permissions and try again.`;
  }
  async function refreshVideoBoothDevices(){
    const camera=$('#videoBoothCameraDevice',body),microphone=$('#videoBoothMicDevice',body),media=navigator.mediaDevices;
    if(!camera||!microphone||!media?.enumerateDevices)return;
    const devices=await media.enumerateDevices();
    const fill=(select,items,label)=>{
      const prior=select.value,options=[];
      const fallback=document.createElement('option');fallback.value='';fallback.textContent='Default '+label.toLowerCase();options.push(fallback);
      items.forEach((item,index)=>{const option=document.createElement('option');option.value=item.deviceId;option.textContent=item.label||`${label} ${index+1}`;options.push(option);});
      select.replaceChildren(...options);
      if(prior&&items.some(item=>item.deviceId===prior))select.value=prior;
    };
    fill(camera,devices.filter(item=>item.kind==='videoinput'),'Camera');
    fill(microphone,devices.filter(item=>item.kind==='audioinput'),'Microphone');
  }
  function renderCamera(){
    stopCamera();
    activeBoothObserver?.disconnect();activeBoothObserver=null;
    activeBoothLifecycle?.abort();activeBoothLifecycle=new AbortController();
    body.innerHTML=heading('camera')+`<div class="booth-tabs" role="tablist" aria-label="Choose booth mode"><button type="button" class="booth-tab" id="boothPhotoTab" role="tab" aria-selected="true" aria-controls="boothPhotoPanel" tabindex="0">photo·booth</button><button type="button" class="booth-tab" id="boothVideoTab" role="tab" aria-selected="false" aria-controls="boothVideoPanel" tabindex="-1">video·booth</button></div><div class="module-grid booth-content"><section class="module-card wide booth-panel" id="boothPhotoPanel" role="tabpanel" aria-labelledby="boothPhotoTab"><h2>photo·booth</h2><p>Your camera feed stays in the browser. Nothing is uploaded by starting the booth or taking a frame.</p><div class="booth-vanity" id="boothVanity" data-lights="on" style="--vanity-light:.72;--vanity-energy:.72"><div class="booth-vanity-lights" aria-hidden="true"><div class="vanity-bulb-column left"><span class="vanity-bulb"></span><span class="vanity-bulb"></span><span class="vanity-bulb"></span></div><div class="vanity-bulb-column right"><span class="vanity-bulb"></span><span class="vanity-bulb"></span><span class="vanity-bulb"></span></div></div><div class="photobooth-stage has-intro" id="photoStage"><div class="booth-avatar-prompt"><img id="boothProfilePhoto" alt="Your profile picture" hidden><span id="boothProfileFallback" aria-hidden="true">◉</span><strong id="boothProfileName">Your profile</strong><small>Look good, feel good, bookini.</small></div></div></div><div class="booth-light-controls"><label for="boothLightLevel">Vanity lighting <output id="boothLightValue" for="boothLightLevel">72%</output></label><input id="boothLightLevel" type="range" min="0" max="100" value="72" step="1" aria-label="Vanity screen light brightness"><button type="button" class="module-action secondary" id="boothLightToggle" aria-pressed="true">Lights on</button></div><div class="module-actions"><button class="module-action" id="photoStart" type="button">Start camera</button><button class="module-action secondary" id="photoCapture" type="button" disabled>Capture</button><button class="module-action ghost" id="photoFlip" type="button" disabled>Flip camera</button><label class="module-action ghost">Use existing photo<input id="cameraFile" type="file" accept="image/*" hidden></label></div><div class="photo-strip" id="photoStrip"></div><div class="module-status" id="photoStatus">Signed-in captures save privately to your account. Camera permission is requested only when you press Start camera.</div></section>${renderVideoBooth()}</div>`;
    const photoTab=$('#boothPhotoTab',body),videoTab=$('#boothVideoTab',body);
    const photoPanel=$('#boothPhotoPanel',body),videoPanel=$('#boothVideoPanel',body);
    const boothLifecycle=activeBoothLifecycle;
    const boothObserver=new MutationObserver(()=>{
      if(!videoPanel.isConnected){
        boothObserver.disconnect();if(activeBoothObserver===boothObserver)activeBoothObserver=null;
        stopCamera();boothLifecycle?.abort();if(activeBoothLifecycle===boothLifecycle)activeBoothLifecycle=null;
      }
    });
    activeBoothObserver=boothObserver;boothObserver.observe(body,{childList:true,subtree:true});
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)return;
      const hadMedia=!!(activeCameraStream||activeVideoTestStream||activeVideoTestMicStream);
      stopCamera();
      if(hadMedia){
        const message=$('#videoBoothPanel .video-booth-status',body);
        if(message)message.textContent='Local media stopped while this tab was hidden. Start a test again when you return.';
        const photoStatus=$('#photoStatus',body);
        if(photoStatus&&photoPanel.isConnected)photoStatus.textContent='Camera paused while this tab was hidden. Press Start camera to resume.';
      }
    },{signal:boothLifecycle.signal});
    window.addEventListener('pagehide',stopCamera,{signal:boothLifecycle.signal});
    const refreshDevicesOnChange=()=>refreshVideoBoothDevices().catch(()=>{});
    navigator.mediaDevices?.addEventListener?.('devicechange',refreshDevicesOnChange);
    boothLifecycle.signal.addEventListener('abort',()=>navigator.mediaDevices?.removeEventListener?.('devicechange',refreshDevicesOnChange),{once:true});
    // UID-scoped owner portrait. Never fall back to an unrelated signed-in account,
    // a public-profile visitor, or the Studio Booth thumbnail.
    const ownBoothProfile=()=>{
      if(document.documentElement.classList.contains('biglwa-preview-mode'))return {name:'Your profile',url:''};
      const who=window.__biglwaIdentity;
      const uid=String(who?.uid||'').trim();
      if(!uid)return {name:'Your profile',url:''};
      let saved={};
      try{saved=JSON.parse(localStorage.getItem('biglwaOwnProfileV1:'+uid)||'null')||{}}catch{}
      const name=String(who.name||saved.name||who.username||'Your profile').slice(0,90);
      const source=String(who.avatarUrl||saved.profilePhoto?.url||saved.profilePhotoUrl||saved.avatarUrl||'').trim();
      const url=(source.startsWith('https://')||(source.startsWith('/')&&!source.startsWith('//')))?source:'';
      return {name,url};
    };
    function refreshBoothProfile(){
      const profile=ownBoothProfile();
      const avatar=$('#boothProfilePhoto',body),fallback=$('#boothProfileFallback',body),name=$('#boothProfileName',body);
      if(name)name.textContent=profile.name;
      if(avatar){
        avatar.onerror=()=>{avatar.hidden=true;if(fallback)fallback.hidden=false;};
        if(profile.url){if(avatar.getAttribute('src')!==profile.url)avatar.src=profile.url;avatar.hidden=false;if(fallback)fallback.hidden=true;}
        else {avatar.removeAttribute('src');avatar.hidden=true;if(fallback)fallback.hidden=false;}
      }
      if(fallback)fallback.textContent=profile.name==='Your profile'?'◉':Array.from(profile.name)[0]?.toLocaleUpperCase()||'◉';
      const videoAvatar=$('#videoBoothOwnPhoto',body),videoName=$('.video-booth-tile.you b',body);
      if(videoName)videoName.textContent=profile.name;
      if(videoAvatar){
        videoAvatar.replaceChildren();
        if(profile.url){
          const photo=document.createElement('img');photo.alt='';photo.src=profile.url;
          photo.addEventListener('error',()=>{photo.remove();videoAvatar.textContent='◉';},{once:true});
          videoAvatar.append(photo);
        }else videoAvatar.textContent=profile.name==='Your profile'?'◉':Array.from(profile.name)[0]?.toLocaleUpperCase()||'◉';
      }
      const rank=$('#studioApp .real-rank strong')?.textContent?.trim();
      const rankLine=$('.video-booth-tile.you small',body);
      if(rankLine&&rank)rankLine.textContent=rank;
    }
    const vanity=$('#boothVanity',body),level=$('#boothLightLevel',body),lightValue=$('#boothLightValue',body),lightToggle=$('#boothLightToggle',body);
    let lightsOn=true;
    const refreshLights=()=>{
      const percent=Math.max(0,Math.min(100,Number(level.value)||0));
      const power=lightsOn?percent/100:0;
      // Drive the exterior vanity bulbs, room spill and preview fill separately.
      // This adjusts page lighting, not the physical device's display brightness.
      vanity.style.setProperty('--vanity-light',power.toFixed(2));
      vanity.style.setProperty('--vanity-energy',power.toFixed(3));
      vanity.style.setProperty('--vanity-spill',(power*power).toFixed(3));
      vanity.style.setProperty('--vanity-radius',(12+power*105).toFixed(1)+'px');
      vanity.style.setProperty('--vanity-exposure',(1+power*.65).toFixed(2));
      vanity.dataset.lights=lightsOn?'on':'off';
      lightValue.textContent=percent+'%';
      lightToggle.textContent=lightsOn?'Lights on':'Lights off';
      lightToggle.setAttribute('aria-pressed',String(lightsOn));
    };
    level.addEventListener('input',refreshLights);
    lightToggle.addEventListener('click',()=>{lightsOn=!lightsOn;refreshLights();});
    // Slider works immediately with keyboard, touch and pointer input.
    level.addEventListener('change',refreshLights);
    refreshLights();refreshBoothProfile();
    // The account photo may finish hydrating after the module is first painted.
    setTimeout(()=>{if(photoPanel.isConnected)refreshBoothProfile();},550);
    const selectBooth=mode=>{
      const video=mode==='video';
      photoTab.setAttribute('aria-selected',String(!video));
      videoTab.setAttribute('aria-selected',String(video));
      photoTab.tabIndex=video?-1:0;videoTab.tabIndex=video?0:-1;
      photoPanel.hidden=video;videoPanel.hidden=!video;
      if(video){
        refreshVideoBoothDevices().catch(()=>{});
        import('/booth-safety-20261203.js?v=20261212-localvideo-1').then(m=>{if(!videoPanel.hidden)m.rehearsal(videoPanel)}).catch(()=>{});
      }
      if(!video){stopVideoTest();stopVideoMicTest();}
      if(video&&activeCameraStream){
        stopCamera();
        const cameraStage=$('#photoStage',body);
        if(cameraStage?.querySelector('#boothVideo')){
          cameraStage.classList.add('has-intro');
          cameraStage.innerHTML='<div class="booth-avatar-prompt"><img id="boothProfilePhoto" alt="Your profile picture" hidden><span id="boothProfileFallback" aria-hidden="true">◉</span><strong id="boothProfileName">Your profile</strong><small>Look good, feel good, bookini.</small></div>';refreshBoothProfile();
          $('#photoCapture',body).disabled=true;$('#photoFlip',body).disabled=true;
          $('#photoStatus',body).textContent='Camera stopped when switching to Video Booth. Start camera again to take photos.';
        }
      }
    };
    photoTab.addEventListener('click',()=>selectBooth('photo'));
    videoTab.addEventListener('click',()=>selectBooth('video'));
    for(const [tab,mode,other] of [[photoTab,'photo',videoTab],[videoTab,'video',photoTab]]){
      tab.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const target=event.key==='Home'?photoTab:event.key==='End'?videoTab:other;
        selectBooth(target===videoTab?'video':'photo');target.focus();
      });
    }
    selectBooth('photo');
    const videoTestStatus=$('#boothVideoPanel .video-booth-status',body);
    $('#videoBoothTestCamera',body).onclick=async()=>{
      if(activeVideoTestStream){stopVideoTest();videoTestStatus.textContent='Local camera preview stopped. No footage was sent or saved.';return;}
      const button=$('#videoBoothTestCamera',body),device=$('#videoBoothCameraDevice',body)?.value;button.disabled=true;
      try{
        if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Camera access requires a modern browser on HTTPS.');
        const video={width:{ideal:1280},height:{ideal:720}};
        if(device)video.deviceId={exact:device};else video.facingMode={ideal:'user'};
        const stream=await navigator.mediaDevices.getUserMedia({video,audio:false});
        if(!videoPanel.isConnected||videoPanel.hidden){stream.getTracks().forEach(track=>track.stop());return;}
        activeVideoTestStream=stream;
        const preview=$('#videoBoothSelfPreview',body);preview.srcObject=stream;preview.hidden=false;
        try{await preview.play();}catch{}
        stream.getVideoTracks()[0]?.addEventListener('ended',()=>{
          if(activeVideoTestStream!==stream)return;
          stopVideoTest();videoTestStatus.textContent='Camera disconnected. Choose a device and start the local preview again.';
        },{once:true});
        button.textContent='Stop local preview';
        videoTestStatus.textContent='Camera preview is live on this device only. It is not being recorded, uploaded or shared.';
        await refreshVideoBoothDevices().catch(()=>{});
      }catch(error){stopVideoTest();videoTestStatus.textContent=boothMediaError(error,'camera');}
      finally{button.disabled=false;}
    };
    $('#videoBoothTestMic',body).onclick=async()=>{
      const button=$('#videoBoothTestMic',body);
      if(activeVideoTestMicStream){stopVideoMicTest();videoTestStatus.textContent='Microphone test stopped. No audio was recorded or sent.';return;}
      button.disabled=true;
      try{
        if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Microphone access requires a modern browser on HTTPS.');
        const device=$('#videoBoothMicDevice',body)?.value,audioConstraint=device?{deviceId:{exact:device}}:true;
        const stream=await navigator.mediaDevices.getUserMedia({audio:audioConstraint,video:false});
        if(!videoPanel.isConnected||videoPanel.hidden){stream.getTracks().forEach(track=>track.stop());return;}
        activeVideoTestMicStream=stream;
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw Error('This browser does not support a live microphone level meter.');
        const context=new Audio(),analyser=context.createAnalyser();activeVideoTestMicContext=context;
        analyser.fftSize=512;await context.resume();
        const source=context.createMediaStreamSource(stream);source.connect(analyser);
        const data=new Uint8Array(analyser.fftSize),meter=$('#videoBoothMicMeter',body),level=$('#videoBoothMicLevel',body);
        button.textContent='Stop microphone test';
        videoTestStatus.textContent='Microphone is on for this local test. Speak to see the input meter; no audio is recorded or shared.';
        const draw=()=>{
          if(activeVideoTestMicStream!==stream||!videoPanel.isConnected||videoPanel.hidden)return;
          analyser.getByteTimeDomainData(data);let sum=0;
          for(const value of data){const sample=(value-128)/128;sum+=sample*sample;}
          const power=Math.min(1,Math.sqrt(sum/data.length)*3);
          if(meter)meter.value=power;if(level)level.textContent=power>.035?'Input detected':'Speak to test input';
          activeVideoTestMicFrame=requestAnimationFrame(draw);
        };
        draw();
        stream.getAudioTracks()[0]?.addEventListener('ended',()=>{
          if(activeVideoTestMicStream!==stream)return;
          stopVideoMicTest();videoTestStatus.textContent='Microphone disconnected. Check your selected device and retry.';
        },{once:true});
        await refreshVideoBoothDevices().catch(()=>{});
      }catch(error){stopVideoMicTest();videoTestStatus.textContent=boothMediaError(error,'microphone');}
      finally{button.disabled=false;}
    };
    const stage=$('#photoStage',body),cap=$('#photoCapture',body),flip=$('#photoFlip',body),status=$('#photoStatus',body),strip=$('#photoStrip',body);let facing='user',latestPhotoBlob=null;
    const start=async()=>{try{stopCamera();activeCameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing},audio:false});stage.classList.remove('has-intro');stage.innerHTML='<video id="boothVideo" autoplay playsinline muted></video>';$('#boothVideo',body).srcObject=activeCameraStream;cap.disabled=false;flip.disabled=false;status.textContent='Photobooth ready.';status.classList.add('ok')}catch(err){status.textContent='Camera could not start. Check browser camera permission or use an existing photo.'}};
    $('#photoStart',body).onclick=start; $('#photoFlip',body).onclick=async()=>{facing=facing==='user'?'environment':'user';await start()};
    cap.onclick=()=>{const v=$('#boothVideo',body);if(!v||!v.videoWidth)return;stage.classList.add('flash');setTimeout(()=>stage.classList.remove('flash'),380);const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0,c.width,c.height);const url=c.toDataURL('image/jpeg',.9);const captureBlob=new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.9));window.BigLWABoothPreview?.capture(c);const captureOwner=window.StudioVault?.owner();const fig=document.createElement('figure');fig.innerHTML=`<img src="${url}" alt="Photobooth capture"><a href="${url}" download="biglwa-photobooth-${Date.now()}.jpg">Download</a><button type="button" class="module-action secondary photo-feed-upload" style="margin-top:5px;width:100%">Upload to Collective Feed</button>`;strip.prepend(fig);const receipt=document.createElement('small');receipt.setAttribute('role','status');fig.append(receipt);status.textContent='Captured. Your private save status appears below the photo.';captureBlob.then(blob=>{if(window.StudioVault)window.StudioVault.save(captureOwner,'booth',blob,'Booth-'+Date.now()+'.jpg',receipt);else receipt.textContent='Account storage unavailable. Download to keep this photo.'});fig.querySelector('.photo-feed-upload').onclick=async()=>{const button=fig.querySelector('.photo-feed-upload');button.disabled=true;status.textContent='Uploading photo draft…';try{await window.__biglwaCollectivePublish.createStudioDraft({source:'photobooth',title:'Photobooth',caption:'Photobooth capture',blob:await captureBlob});window.BigLWABoothPreview?.refresh();status.textContent='Photo saved to your account as a private feed draft. Open Collective Feed to choose whether to post it.';status.classList.add('ok')}catch(err){console.error(err);status.textContent=err?.message||'Could not upload the photo.';status.classList.remove('ok')}finally{button.disabled=false}}};
    $('#cameraFile',body).onchange=e=>{const f=e.target.files?.[0];if(!f)return;stopCamera();flip.disabled=true;latestPhotoBlob=f;const url=URL.createObjectURL(f);stage.classList.remove('has-intro');stage.innerHTML=`<img src="${url}" alt="Selected photo">`;cap.disabled=true;status.textContent='Local photo preview — choose Upload to Collective Feed when you want to save it.';let old=$('#photoStatus + .photo-feed-upload',body);if(old)old.remove();const button=document.createElement('button');button.type='button';button.className='module-action secondary photo-feed-upload';button.textContent='Upload to Collective Feed';button.style.marginTop='8px';button.onclick=async()=>{button.disabled=true;status.textContent='Uploading photo draft…';try{await window.__biglwaCollectivePublish.createStudioDraft({source:'photobooth',title:'Photobooth',caption:'Photobooth photo',blob:latestPhotoBlob});window.BigLWABoothPreview?.refresh();status.textContent='Photo saved to your account as a private feed draft. Open Collective Feed to choose whether to post it.';status.classList.add('ok')}catch(err){console.error(err);status.textContent=err?.message||'Could not upload the photo.';status.classList.remove('ok')}finally{button.disabled=false}};status.insertAdjacentElement('afterend',button)};
  }

  /* Video Booth: a random one-to-1 video chat booth, held back until the safety work
     below it is finished. Nothing here starts a camera or a call. */
  function renderVideoBooth(){
    return `<section class="module-card wide video-booth-soon booth-panel" id="boothVideoPanel" role="tabpanel" aria-labelledby="boothVideoTab" hidden>
      <div class="video-booth-head">
        <div><h2 id="videoBoothTitle">video·booth</h2><p class="video-booth-intro">Local setup is ready. Camera and microphone tests stay on this device.</p></div>
        <span class="video-booth-local-badge">LOCAL PREVIEW</span>
      </div>
      <div class="video-booth-preview" aria-label="Your local camera preview and the waiting area for a future verified match">
        <div class="video-booth-tile you">
          <span class="video-booth-profile-photo" id="videoBoothOwnPhoto" aria-hidden="true">◉</span><video id="videoBoothSelfPreview" autoplay playsinline muted hidden aria-label="Local camera preview only"></video>
          <b>Your profile</b><small>Your rank appears here</small><span class="video-booth-local-caption">Only you can see this preview</span>
        </div>
        <div class="video-booth-tile them" id="videoBoothCandidateCard" aria-label="No stranger connected. Matching is paused.">
          <span class="video-booth-profile-photo" id="videoBoothCandidatePhoto" aria-hidden="true">⌁</span>
          <b id="videoBoothCandidateName">Waiting area</b>
          <small class="video-booth-profile-rank" id="videoBoothCandidateRank">No match connected</small>
          <span class="video-booth-card-note">No strangers are shown or connected while matching is paused.</span>
        </div>
      </div>
      <div class="video-booth-device-controls">
        <label for="videoBoothCameraDevice">Camera<select id="videoBoothCameraDevice" aria-label="Choose camera"><option value="">Default camera</option></select></label>
        <label for="videoBoothMicDevice">Microphone<select id="videoBoothMicDevice" aria-label="Choose microphone"><option value="">Default microphone</option></select></label>
      </div>
      <div class="video-booth-mic-meter" aria-live="polite"><span>Microphone input</span><meter id="videoBoothMicMeter" min="0" max="1" value="0">0</meter><output id="videoBoothMicLevel">Idle</output></div>
      <div class="module-actions video-booth-actions">
        <button class="module-action secondary" id="videoBoothTestCamera" type="button">Test camera locally</button>
        <button class="module-action ghost" id="videoBoothTestMic" type="button">Check microphone</button>
        <button class="module-action" id="videoBoothRequestConnect" type="button" disabled aria-disabled="true" title="Matching requires independent adult verification and a live moderated call service">Matching paused</button>
      </div>
      <p class="video-booth-status" role="status">Camera and microphone tests are local only. No recording, upload, queue or stranger call is active.</p>
      <div class="video-booth-matching-note"><strong>Why matching is paused</strong><p>A saved birthday is not independent age proof. BIG LWA still needs a real 18+ verification provider and a moderated, consent-based calling service before stranger matching can open.</p></div>
      <ul class="video-booth-checks">
        <li data-ready="0">Independent 18+ age verification and opt-in visibility before a queue opens</li>
        <li data-ready="0">Authenticated, privacy-limited profile preview and no public @handle</li>
        <li data-ready="0">Both participants accept before either camera or microphone is shared</li>
        <li data-ready="0">Working skip, block, report, fast disconnect and moderation tools</li>
      </ul>
    </section>`;
  }

  const TRENDING_ROOMS=[['lounge','The Lounge','Your private browser conversation']];
  const ownerRoomUid=()=>!document.documentElement.classList.contains('biglwa-preview-mode')&&
    !window.__biglwaPublicStorageView?String(window.__biglwaIdentity?.uid||'').trim():'';
  const roomStorageKey=slug=>'biglwaRoomMessagesV2:'+ownerRoomUid()+':'+slug;
  const customRoomSlug = name => 'custom-'+name.toLowerCase().replace(/^#/,'').replace(/[^a-z0-9-]/g,'');
  const readCustomRooms = () => { const uid=ownerRoomUid();if(!uid)return [];const v=readJSON('biglwaCustomRoomsV2:'+uid,[]); return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x):[]; };
  const writeCustomRooms = list => {const uid=ownerRoomUid();if(uid)writeJSON('biglwaCustomRoomsV2:'+uid,list);};
  const roomList = () => TRENDING_ROOMS.map(([slug,name,desc])=>({slug,name,desc})).concat(readCustomRooms().map(name=>({slug:customRoomSlug(name),name:normalizeRoomName(name),desc:'Custom room'})));
  function normalizeRoomName(raw){
    let name=String(raw||'').trim().replace(/\s+/g,'-');
    if(name&&name[0]!=='#')name='#'+name;
    return name;
  }

  function renderPolitc(){
    const categories=[
      {id:'hunting',name:'Hunting Season',subtitle:'Anti-Blackness as a lens, not a limit · human rights, economic justice, public power and documented accountability · no harassment'},
      {id:'cunting',name:'Cunting Season',subtitle:'Baddies · icons, creators & cultural standouts'}
    ];
    const store=nominationStore();
    const nominations=store.read();
    const curatedHidden=store.hidden();
    // Curated introductory records are examples for browsing, not verdicts on
    // anyone's character or invitations to target them.
    const curated=[{"id":"curated-1","category":"cunting","name":"Zendaya","note":"Actor and producer; screen and fashion figure.","source":"https://www.britannica.com/biography/Zendaya","photo":"","curated":true},{"id":"curated-2","category":"cunting","name":"Beyoncé","note":"Singer, songwriter and cultural innovator.","source":"https://www.britannica.com/biography/Beyonce","photo":"","curated":true},{"id":"curated-3","category":"cunting","name":"Rihanna","note":"Singer, entrepreneur and beauty industry founder.","source":"https://www.britannica.com/biography/Rihanna","photo":"","curated":true},{"id":"curated-4","category":"cunting","name":"Jennifer Lawrence","note":"Academy Award-winning actor.","source":"https://www.britannica.com/biography/Jennifer-Lawrence","photo":"","curated":true},{"id":"curated-5","category":"cunting","name":"Anne Hathaway","note":"Academy Award-winning actor.","source":"https://www.britannica.com/biography/Anne-Hathaway-American-actress","photo":"","curated":true},{"id":"curated-6","category":"cunting","name":"Ida B. Wells","note":"Journalist and anti-lynching civil rights organizer.","source":"https://www.nps.gov/people/ida-b-wells-barnett.htm","photo":"","curated":true},{"id":"curated-7","category":"cunting","name":"Malcolm X","note":"Black liberation leader and human-rights advocate.","source":"https://www.britannica.com/biography/Malcolm-X","photo":"","curated":true},{"id":"curated-8","category":"cunting","name":"Martin Luther King Jr.","note":"Civil rights organizer and Nobel Peace Prize laureate.","source":"https://www.nps.gov/malu/index.htm","photo":"","curated":true},{"id":"curated-9","category":"cunting","name":"Elaine Brown","note":"Former chair of the Black Panther Party.","source":"https://www.britannica.com/biography/Elaine-Brown","photo":"","curated":true},{"id":"curated-10","category":"cunting","name":"Kathleen Cleaver","note":"Black Panther Party leader and legal scholar.","source":"https://en.wikipedia.org/wiki/Kathleen_Cleaver","photo":"","curated":true},{"id":"curated-11","category":"cunting","name":"Ericka Huggins","note":"Black Panther Party organizer and educator.","source":"https://en.wikipedia.org/wiki/Ericka_Huggins","photo":"","curated":true},{"id":"curated-12","category":"cunting","name":"Fred Hampton","note":"Black Panther Party organizer and community leader.","source":"https://en.wikipedia.org/wiki/Fred_Hampton","photo":"","curated":true},{"id":"curated-13","category":"cunting","name":"Bobby Seale","note":"Co-founder of the Black Panther Party.","source":"https://www.britannica.com/biography/Bobby-Seale","photo":"","curated":true},{"id":"curated-14","category":"cunting","name":"Huey P. Newton","note":"Co-founder of the Black Panther Party.","source":"https://www.britannica.com/biography/Huey-P-Newton","photo":"","curated":true},{"id":"curated-15","category":"hunting","name":"Derek Chauvin","note":"George Floyd was a human being entitled to live. Chauvin murdered him while exercising police authority, a devastating example of the violence Black communities have long demanded an end to.","source":"https://www.justice.gov/archives/opa/pr/former-minneapolis-police-officer-derek-chauvin-sentenced-more-20-years-prison-depriving","photo":"","curated":true,"kind":"convicted","detail":"A Minnesota jury convicted Chauvin of murder and manslaughter in 2021. He separately pleaded guilty to federal civil-rights violations against Floyd and a child. The particular history of anti-Black policing must not be erased. Equally, the principle reaches every person: public officers must protect life, exercise proportionate force, and intervene when colleagues abuse authority. Medical vulnerability, disability, poverty or a person's alleged conduct do not cancel bodily autonomy or due process. The question for institutions is whether oversight, training, reporting and accountability prevent abuse rather than only responding after a life is lost.","moreSources":[["Federal guilty plea","https://www.justice.gov/archives/opa/pr/former-minneapolis-police-officer-derek-chauvin-pleads-guilty-federal-court-depriving-george"]]},{"id":"curated-16","category":"hunting","name":"Jeffrey Epstein","note":"Epstein sexually exploited children. His wealth and access to powerful institutions did not make their suffering any less real; survivors deserved protection and justice long before his final arrest.","source":"https://www.justice.gov/usao-sdny/pr/jeffrey-epstein-charged-manhattan-federal-court-sex-trafficking-minors","photo":"","curated":true,"kind":"convicted","detail":"Epstein pleaded guilty to Florida offenses in 2008 and faced federal child sex-trafficking charges in 2019; he died before trial on those charges. A 2020 DOJ review criticized the handling of the earlier non-prosecution agreement and failures to notify victims. This is about sexual exploitation, inequality before the law, institutional gatekeeping and children's right to safety. When wealth buys access and influence, those without resources can struggle to be believed or obtain counsel and protection. Accountability requires survivor-centered remedies, transparent prosecutorial decisions and safeguarding that does not depend on status. Association alone is not evidence of wrongdoing.","moreSources":[["DOJ review of institutional failures","https://www.justice.gov/archives/opa/pr/statement-doj-office-professional-responsibility-report-jeffrey-epstein-2006-2008"]]},{"id":"curated-17","category":"hunting","name":"Elon Musk","note":"Musk's record raises questions about racial and gender dignity, investor trust, affordable technology, concentrated wealth and the private influence of billionaires over public institutions.","source":"https://www.eeoc.gov/newsroom/eeoc-sues-tesla-racial-harassment-and-retaliation","photo":"","curated":true,"kind":"scrutiny","detail":"Anti-Blackness is a starting point, not the limit of this inquiry. In 2023 the EEOC sued Tesla over alleged racial harassment and retaliation; those are claims against Tesla, not a personal criminal conviction of Musk. In 2018 the SEC accused Musk of misleading investors about financing a take-private deal; he and Tesla settled without admitting or denying the allegations. In 2019 he forecast a million self-driving vehicles by 2020, a deadline Tesla missed. In 2024 he dismissed a conventional $25,000 EV after previously promoting affordable electric cars. Missed targets are not automatically fraud, but consumers, employees and investors deserve reliable claims. His public remarks about his transgender daughter in 2024, which she challenged, exemplify rhetoric that can stigmatize trans people beyond his family. During his 2025 DOGE involvement, Reuters documented disruptions from federal staff and funding cuts, including longer public waits and higher costs in some agencies. The common issue is accountability: when wealth and publicity confer influence over markets, technology and government, who benefits, who bears the risk, and who can challenge the decisions? Climate progress should be measured in affordable mobility and environmental outcomes, not solely market valuation or futuristic products.","moreSources":[["SEC settlement, 2018","https://www.sec.gov/newsroom/press-releases/2018-226"],["2019 robotaxi forecast","https://finance.yahoo.com/news/tesla-shows-off-self-driving-180531424.html"],["Missed deadlines and affordable EV","https://techcrunch.com/2024/12/31/elon-musks-promises-for-tesla-in-2024-from-robotaxis-to-optimus-bots/"],["Reuters: affordable EV reversal","https://www.reuters.com/business/autos-transportation/musk-now-says-its-pointless-build-25000-tesla-human-drivers-2024-11-05/"],["2024 public remarks and response","https://www.washingtonpost.com/business/2024/07/26/musk-transgender-vivian-grimes/"],["Reuters: impact of DOGE cuts","https://www.reuters.com/world/us/100-days-doge-lots-chaos-not-so-much-efficiency-2025-04-24/"]]},{"id":"curated-18","category":"hunting","name":"Jeff Bezos","note":"Amazon's rise under Bezos raises questions about worker safety, concentrated market power, consumer dependence and the bargaining power of small businesses.","source":"https://www.osha.gov/news/newsreleases/osha-national-news-release/20241219","photo":"","curated":true,"kind":"scrutiny","detail":"In December 2024 OSHA announced an Amazon settlement requiring ergonomic safeguards; Bezos had stepped down as CEO in 2021. In 2023 the FTC and states sued Amazon alleging that it unlawfully maintained monopoly power. These are corporate matters, not personal criminal findings against Bezos, and the antitrust claims must be distinguished from a judgment. The public interest extends beyond warehouse injuries: when a marketplace becomes essential infrastructure, independent sellers may have little leverage, consumers may have fewer alternatives, and workers may bear the cost of speed. Convenience is a benefit, but its price should not be paid in injuries or diminished economic freedom. Examine the distribution of wealth and decision-making power, rather than equating company growth with shared prosperity.","moreSources":[["FTC antitrust case","https://www.ftc.gov/legal-library/browse/cases-proceedings/1910129-1910130-amazoncom-inc-amazon-ecommerce"],["Founder biography","https://www.britannica.com/money/Jeff-Bezos"]]},{"id":"curated-19","category":"hunting","name":"Peter Thiel","note":"Thiel's role in building Palantir invites scrutiny of surveillance, the public-private boundary, migration enforcement, data rights and democratic oversight.","source":"https://www.wired.com/story/ice-palantir-immigrationos/","photo":"","curated":true,"kind":"scrutiny","detail":"In 2025 Palantir received a $30 million ICE contract for immigration-enforcement software. Its work raises questions about the concentration and combination of government data, the ability to correct errors, and meaningful due process. Migrants can face particularly severe consequences, but everyone whose data is collected has a stake in clear limits on surveillance and independent oversight. Palantir says its technology supports government operations and risk mitigation. Corporate contracts are not proof that Thiel personally committed an unlawful act. The broader question is whether decisions affecting liberty and public services can be delegated to private infrastructure without adequate transparency, remedies, and public control.","moreSources":[["Palantir's description of its contracts","https://blog.palantir.com/about-palantir-ddddb78aec29"],["WIRED: technology and immigration enforcement","https://www.wired.com/story/how-big-tech-is-powering-trumps-immigration-crackdown/"]]},{"id":"curated-20","category":"hunting","name":"Cornell University · Chi Phi case","note":"A former Cornell student alleges drugging and sexual assault at Chi Phi in 2024. Her claims raise questions about consent, campus safety, institutional response and equal access to justice.","source":"https://www.investing.com/news/world-news/prosecutors-reopen-investigation-into-alleged-2024-gang-rape-at-cornell-university-4920908","photo":"","curated":true,"kind":"allegations","detail":"The civil complaint filed September 16, 2026 names seven current or former fraternity members and institutional defendants. Prosecutors reopened their investigation September 28. The allegations are disputed; a civil complaint is not a criminal conviction, and the roles and evidence for each defendant must be considered individually. Cornell said it imposed discipline and reviewed Greek life. Beyond one case, students of every background deserve bodily autonomy, safe reporting, meaningful support, transparent processes and protection from retaliation. Prestige or fraternity affiliation should never substitute for accountability; fair procedures and survivor support can coexist.","moreSources":[["Cornell Daily Sun: investigation and response","https://www.cornellsun.com/article/2026/09/tompkins-county-da-reopens-criminal-investigation-into-alleged-chi-phi-gang-rape"],["Civil docket and named defendants","https://trellis.law/doc/292076573/affirmation-affidavit-service-motion-001-johnathan-newell"]],"caseNames":["Matthew Ingalls","Johnathan Newell","Winston Lee","Gillio Lopes","Diego Sarabia","Scott Norris","Scott Kretzschmar"]},{"id":"curated-21","category":"cunting","name":"Angela Davis","note":"Scholar and organizer for prison abolition, civil rights, and liberation.","source":"https://www.britannica.com/biography/Angela-Davis","photo":"","curated":true},{"id":"curated-22","category":"cunting","name":"Fannie Lou Hamer","note":"Voting-rights organizer and Mississippi Freedom Democratic Party leader.","source":"https://www.nps.gov/people/fannie-lou-hamer.htm","photo":"","curated":true},{"id":"curated-23","category":"cunting","name":"Shirley Chisholm","note":"First Black woman elected to the U.S. Congress.","source":"https://history.house.gov/People/Listing/C/CHISHOLM,-Shirley-Anita-(C000371)/","photo":"","curated":true},{"id":"curated-24","category":"cunting","name":"Audre Lorde","note":"Poet and activist whose writing shaped Black feminist thought.","source":"https://www.poetryfoundation.org/poets/audre-lorde","photo":"","curated":true},{"id":"curated-25","category":"cunting","name":"bell hooks","note":"Feminist theorist and writer on race, love, education, and power.","source":"https://www.britannica.com/biography/bell-hooks","photo":"","curated":true},{"id":"curated-26","category":"cunting","name":"Toni Morrison","note":"Nobel Prize–winning novelist and editor.","source":"https://www.nobelprize.org/prizes/literature/1993/morrison/facts/","photo":"","curated":true},{"id":"curated-27","category":"cunting","name":"Nina Simone","note":"Singer, pianist, and civil-rights voice.","source":"https://www.britannica.com/biography/Nina-Simone","photo":"","curated":true},{"id":"curated-28","category":"cunting","name":"Tarana Burke","note":"Organizer who founded the Me Too movement.","source":"https://metoomvmt.org/get-to-know-us/tarana-burke-founder/","photo":"","curated":true}];
    // Preserve the original 28 entries and their source URLs, then add the
    // specifically curated, exact-title historical/icon catalogs. Entries are
    // editorial public-record references, never a crowd conviction or ranking.
    const catalog=window.BigLWAPolitcPosterCatalog;
    if(catalog&&Array.isArray(catalog.hunting)&&Array.isArray(catalog.cunting))
      curated.push(...catalog.hunting,...catalog.cunting);
    // Historical source archive: 78 recovered graphics, not a current accusation or ranking.
    const archive=[{"district":"NY-16","name":"George Latimer"},{"district":"MO-01","name":"Wesley Bell"},{"district":"MD-04","name":"Glenn Ivey"},{"district":"MI-11","name":"Haley Stevens"},{"district":"NC-01","name":"Don Davis"},{"district":"NY-15","name":"Ritchie Torres"},{"district":"NV-SEN","name":"Jacky Rosen"},{"district":"NJ-05","name":"Josh Gottheimer"},{"district":"MD-05","name":"Steny Hoyer"},{"district":"NY-08","name":"Hakeem Jeffries"},{"district":"IN-08","name":"Mark Messmer"},{"district":"IL-10","name":"Brad Schneider"},{"district":"CA-33","name":"Pete Aguilar"},{"district":"CA-41","name":"Ken Calvert"},{"district":"LA-01","name":"Steve Scalise"},{"district":"LA-04","name":"Mike Johnson"},{"district":"ME-02","name":"Jared Golden"},{"district":"FL-25","name":"Debbie Wasserman Schultz"},{"district":"TX-10","name":"Michael McCaul"},{"district":"AZ-06","name":"Juan Ciscomani"},{"district":"NY-05","name":"Gregory Meeks"},{"district":"NY-06","name":"Grace Meng"},{"district":"MA-04","name":"Jake Auchincloss"},{"district":"FL-26","name":"Mario Diaz-Balart"},{"district":"NH-01","name":"Chris Pappas"},{"district":"NY-17","name":"Mike Lawler"},{"district":"FL-21","name":"Brian Mast"},{"district":"FL-23","name":"Jared Moskowitz"},{"district":"MS-SEN","name":"Roger Wicker"},{"district":"FL-22","name":"Lois Frankel"},{"district":"OH-01","name":"Greg Landsman"},{"district":"MA-05","name":"Katherine Clark"},{"district":"OK-04","name":"Tom Cole"},{"district":"NE-SEN","name":"Deb Fischer"},{"district":"NJ-07","name":"Tom Kean"},{"district":"TN-SEN","name":"Marsha Blackburn"},{"district":"MN-06","name":"Tom Emmer"},{"district":"CA-40","name":"Young Kim"},{"district":"NY-10","name":"Dan Goldman"},{"district":"PA-02","name":"Brendan Boyle"},{"district":"NJ-08","name":"Rob Menendez"},{"district":"WA-03","name":"Marie Gluesenkamp Perez"},{"district":"CT-SEN","name":"Richard Blumenthal"},{"district":"ND-SEN","name":"Kevin Cramer"},{"district":"NY-18","name":"Pat Ryan"},{"district":"PA-14","name":"Guy Reschenthaler"},{"district":"SC-02","name":"Joe Wilson"},{"district":"CO-02","name":"Joe Neguse"},{"district":"NY-13","name":"Adriano Espaillat"},{"district":"WA-10","name":"Marilyn Strickland"},{"district":"CA-52","name":"Juan Vargas"},{"district":"ND-SEN","name":"John Hoeven"},{"district":"NE-SEN","name":"Pete Ricketts"},{"district":"FL-09","name":"Darren Soto"},{"district":"FL-20","name":"Sheila Cherfilus-McCormick"},{"district":"NY-25","name":"Joe Morelle"},{"district":"MI-13","name":"Shri Thanedar"},{"district":"NC-09","name":"Richard Hudson"},{"district":"GA-03","name":"Brian Jack"},{"district":"WA-04","name":"Dan Newhouse"},{"district":"TX-06","name":"Jake Ellzey"},{"district":"GA-05","name":"Nikema Williams"},{"district":"TX-15","name":"Monica De La Cruz"},{"district":"LA-05","name":"Julie Letlow"},{"district":"RI-01","name":"Gabe Amo"},{"district":"VA-04","name":"Jennifer McClellan"},{"district":"SC-04","name":"William Timmons"},{"district":"UT-04","name":"Burgess Owens"},{"district":"SC-07","name":"Russell Fry"},{"district":"UT-02","name":"Celeste Maloy"},{"district":"FL-18","name":"Scott Franklin"},{"district":"NC-11","name":"Chuck Edwards"},{"district":"TX-32","name":"Julie Johnson"},{"district":"NY-26","name":"Tim Kennedy"},{"district":"OH-02","name":"David Taylor"},{"district":"FL-07","name":"Cory Mills"},{"district":"MD-06","name":"April McClain Delaney"},{"district":"NC-08","name":"Mark Harris"}];
    const personKey=name=>String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
    for(const row of archive){
      const source='https://www.trackaipac.com/tracker/shame';
      const note='Track AIPAC historical Hall of Shame archive · '+row.district+'. The publisher stopped updating this list in 2026.';
      const details='This is a record of inclusion in an advocacy organization’s historical campaign-finance collection, not a finding of illegality or proof of a person’s motives. Its reported totals may combine PAC and bundler spending; consult current disclosures for dates and categories.';
      const existing=curated.find(item=>item.category==='hunting'&&personKey(item.name)===personKey(row.name))||nominations.find(item=>item.category==='hunting'&&personKey(item.name)===personKey(row.name));
      const more=[['Historical tracker record · '+row.district,source],['Current tracker','https://www.trackaipac.com/tracker'],['Original campaign filings','https://www.fec.gov/data/']];
      if(existing){existing.moreSources=[...new Map([...(existing.moreSources||[]),...more].map(x=>[x[1],x])).values()];existing.trackerDistrict=row.district;continue;}
      curated.push({id:'trackaipac-'+row.district.toLowerCase()+'-'+personKey(row.name),category:'hunting',name:row.name,note,detail:details,kind:'campaign-record',source,moreSources:more,trackerDistrict:row.district,curated:true,photo:''});
    }
    const visibleNominations=[...curated.filter(item=>!curatedHidden.has(item.id)),...nominations];

    // Never attach an automatically sourced image by approximate name search.
    // Existing curated records resolve their exact Wikipedia title; otherwise initials remain.
    const states='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|').map(s=>[s.slice(0,2),s.slice(3)]);
    const savedState=localStorage.getItem('biglwaPolitcVotingState')||'';
    const savedZip=localStorage.getItem('biglwaPolitcVotingZip')||'';

    const resources=[
      ['Vote.gov','Federal registration and voter information','https://vote.gov/'],
      ['US Election Assistance Commission','How elections work and official state election offices','https://www.eac.gov/voters'],
      ['USA.gov election results','Find election results and voting information','https://www.usa.gov/voting-and-elections'],
      ['Ground News · Blindspot','Compare stories receiving lopsided left/right coverage; an independent comparison tool, not a primary source','https://ground.news/blindspot/'],
      ['AllSides · Media Bias Ratings','Compare outlet bias ratings and perspectives alongside original reporting','https://www.allsides.com/media-bias/ratings'],
      ['Epstein files · U.S. DOJ','Official public records and case documents; mention alone is not evidence of wrongdoing','https://www.justice.gov/epstein'],
      ['Al Jazeera','International reporting and live coverage','https://www.aljazeera.com/'],
      ['Genocide Watch','Country alerts and genocide-prevention research','https://www.genocidewatch.com/'],
      ['United Nations','UN news, humanitarian reporting and resolutions','https://news.un.org/en/'],
      ['UN Human Rights','Independent reporting, statements and investigations','https://www.ohchr.org/en']
    ];
    // Verified Wikimedia page titles, never free-form searches that can attach
    // an unrelated person's photo to a case or nomination.
    const wikiPortraits={
      'curated-1':'Zendaya','curated-2':'Beyoncé','curated-3':'Rihanna',
      'curated-4':'Jennifer Lawrence','curated-5':'Anne Hathaway',
      'curated-6':'Ida B. Wells','curated-7':'Malcolm X','curated-8':'Martin Luther King Jr.',
      'curated-9':'Elaine Brown','curated-10':'Kathleen Cleaver','curated-11':'Ericka Huggins',
      'curated-12':'Fred Hampton','curated-13':'Bobby Seale','curated-14':'Huey P. Newton',
      'curated-15':'Derek Chauvin','curated-16':'Jeffrey Epstein',
      'curated-17':'Elon Musk','curated-18':'Jeff Bezos','curated-19':'Peter Thiel',
      'curated-21':'Angela Davis','curated-22':'Fannie Lou Hamer',
      'curated-23':'Shirley Chisholm','curated-24':'Audre Lorde',
      'curated-25':'bell hooks','curated-26':'Toni Morrison',
      'curated-27':'Nina Simone','curated-28':'Tarana Burke'
    };
    // Wikimedia Commons files checked by title; these portraits remain usable
    // even if the Wikipedia API request is blocked on the visitor's browser.
    const verifiedPosterPhotos={
      'curated-1':'https://commons.wikimedia.org/wiki/Special:FilePath/Zendaya_2024.jpg?width=480',
      'curated-2':'https://commons.wikimedia.org/wiki/Special:FilePath/Beyonc%C3%A9_accepts_the_Innovator_award_at_iHeart_Awards_2024.jpg?width=480',
      'curated-3':'https://commons.wikimedia.org/wiki/Special:FilePath/Rihanna_Fenty_2018.png?width=480'
    };
    const portrait=item=>{
      const monogram=String(item.name||'').split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toLocaleUpperCase();
      const record=item.category==='hunting';
      const wiki=item.name==='Jack the Ripper'?'':(wikiPortraits[item.id]||item.wiki||'');
      // Disambiguated, explicitly matched article titles prevent a portrait
      // being assigned by fuzzy name matching.
      const life=item.life||({
        'curated-1':'living','curated-2':'living','curated-3':'living',
        'curated-4':'living','curated-5':'living','curated-6':'deceased',
        'curated-7':'deceased','curated-8':'deceased',
        'curated-9':'living','curated-10':'unknown','curated-11':'living',
        'curated-12':'deceased','curated-13':'unknown','curated-14':'deceased',
        'curated-15':'living','curated-16':'deceased',
        'curated-17':'living','curated-18':'living','curated-19':'living',
        'curated-21':'living','curated-22':'deceased','curated-23':'deceased',
        'curated-24':'deceased','curated-25':'deceased','curated-26':'deceased',
        'curated-27':'deceased','curated-28':'living'
      })[item.id]||'unknown';
      const recordLabel={
        convicted:'COURT CONVICTION',indicted:'INDICTED · NO FINAL VERDICT',
        historical:'HISTORICAL RECORD','campaign-record':'CAMPAIGN FINANCE · ARCHIVE',scrutiny:'PUBLIC POLICY SCRUTINY',allegations:'ALLEGATIONS · NO VERDICT'
      }[item.kind]||'ACCOUNTABILITY CONTEXT';
      const iconCaption={
        arts:'Wanted for stealing the whole scene.',
        music:'Wanted for having the world on repeat.',
        writing:'Wanted for rewriting the narrative.',
        civil:'Wanted for changing what justice looks like.',
        style:'Wanted for raising the fashion stakes.'
      }[item.kind]||'Wanted for being too good for us.';
      return '<article class="politc-person politc-poster'+(record?' is-record':' is-icon')+' is-'+life+'">'+
        '<div class="politc-poster-eyebrow">'+(record?recordLabel:'WANTED · FOR ICON STATUS')+'</div>'+
        '<div class="politc-poster-photo"'+(wiki?' data-politc-wiki="'+esc(wiki)+'"':'')+(verifiedPosterPhotos[item.id]?' data-politc-verified="'+esc(verifiedPosterPhotos[item.id])+'"':'')+'>'+
         (item.photo?'<img src="'+esc(item.photo)+'" alt="Portrait of '+esc(item.name)+'" loading="lazy" decoding="async">':
          '<span class="politc-poster-monogram" aria-hidden="true">'+esc(monogram)+'</span>')+
        '</div>'+
        '<strong'+(item.trackerDistrict?' data-tracker-district="'+esc(item.trackerDistrict)+'"':'')+'>'+esc(item.name)+'</strong>'+
        (!record?'<p class="politc-poster-wanted">'+esc(iconCaption)+'</p>':'')+
        '<details class="politc-poster-context"><summary>'+(record?'What the records document':'Achievements & source')+' ↗</summary>'+
         (item.note?'<p>'+esc(item.note)+'</p>':'')+
         (record&&item.detail?'<details class="politc-record-more"><summary>Read more · human impact</summary><p>'+esc(item.detail)+'</p></details>':'')+
         (record&&Array.isArray(item.caseNames)?'<section class="politc-case-roster" aria-label="Named civil defendants"><h4>Individual defendants · civil case</h4><p>Names as filed. Allegations are disputed; no individual finding is implied.</p>'+item.caseNames.map(name=>'<div class="politc-case-person"><strong>'+esc(name)+'</strong><small>Chi Phi civil complaint · named defendant, not a conviction</small></div>').join('')+'</section>':'')+
         (item.source?'<a href="'+esc(item.source)+'" target="_blank" rel="noopener noreferrer">Read source ↗</a>':'<span>Personal nomination · not verified</span>')+
         (record&&Array.isArray(item.moreSources)?item.moreSources.map(([label,url])=>'<a class="politc-extra-source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join(''):'')+
        '</details>'+
        '<button type="button" class="politc-poster-remove" data-politc-delete="'+esc(item.id)+'" aria-label="Remove '+esc(item.name)+'">×</button>'+
      '</article>';
    };
    const val=Math.min(100,Math.max(0,Number(localStorage.getItem('biglwaPolitcPendulum')||50)));
    const electionDate=new Date('2026-11-03T00:00:00-08:00');
    const caNominees=[['Xavier Becerra','Democratic'],['Steve Hilton','Republican']];
    const stateOptions=states.map(([code,name])=>'<option value="'+code+'" '+(savedState===code?'selected':'')+'>'+esc(name)+'</option>').join('');
    const nomineeCards=()=>savedState==='CA'?'<div class="politc-portraits">'+caNominees.map(([name,party])=>'<article class="politc-person"><div style="height:100px;display:grid;place-items:center;background:#ddd4c7;font:28px Georgia,serif" aria-hidden="true">'+esc(name.split(' ').map(x=>x[0]).join(''))+'</div><strong>'+esc(name)+'</strong><small>'+esc(party)+' · Governor</small></article>').join('')+'</div><p class="politc-note">Historical 2026 California governor candidate roster. This is not a result or endorsement; district and local candidates vary by residential address.</p>': '<p class="politc-note">Candidates vary by state, county and voting district. Use “See my ballot & nominees” to view the applicable roster; no names are guessed from a ZIP code.</p>';
    const electionPanel='<section class="politc-panel politc-election-zone" style="grid-column:1/-1;background:var(--widget-bg,#f7f3eb);color:var(--widget-ink,#28231e);border:1px solid rgba(120,120,120,.22);outline:0;border-radius:var(--widget-radius,16px)"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><span style="font:600 11px system-ui;letter-spacing:.12em;text-transform:uppercase">Election desk · United States</span><h3 style="text-align:left;border:0;padding:5px 0;font:400 30px Georgia,serif;letter-spacing:0;text-transform:none">2026 General Election · Results & records</h3></div><div id="politcCountdown" style="font:700 clamp(22px,4vw,44px)/1.2 Georgia,serif" aria-live="off"></div></div><p class="politc-note">Election Day was November 3, 2026. This desk now serves as a reference for historical ballot records and official results. Local special elections may have separate schedules.</p><div class="politc-form" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));align-items:end"><label>Voting state<select id="politcState"><option value="">Choose state</option>'+stateOptions+'</select></label><label>ZIP code (optional)<input id="politcZip" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" placeholder="Your voting ZIP" value="'+esc(savedZip)+'"></label><a class="politc-source" href="https://www.vote411.org/ballot" target="_blank" rel="noopener noreferrer">Open official ballot & results resources ↗</a></div><p class="politc-note">Select your voting residence, not your current physical location. ZIP alone cannot identify every voting district. Your selection is stored only on this device.</p><h3 style="font:400 25px Georgia,serif;text-align:left;border:0;padding:8px 0;letter-spacing:0;text-transform:none">2026 candidates & ballot records <span id="politcStateLabel" style="font:13px system-ui"></span></h3><div id="politcNominees">'+nomineeCards()+'</div><div class="politc-resources" id="politcElectionLinks"></div></section>';
    body.innerHTML=heading('politc')+'<div class="politc-board"><div class="politc-grid">'+electionPanel+categories.map(cat=>nominationPanel(cat,visibleNominations,portrait)).join('')+'</div>'+
      '<section class="politc-panel"><h3>Political Pendulum · Live</h3><p class="politc-sub">Current congressional seat balance, updated from published membership data. This is not a measure of public opinion or ideology.</p><div id="politcLiveBalance" aria-live="polite" class="politc-live-state">Checking House and Senate membership…</div><p class="politc-note"><a href="https://github.com/unitedstates/congress-legislators" target="_blank" rel="noopener noreferrer">Congress Legislators data ↗</a> · Independents shown separately.</p></section>'+
      '<section class="politc-panel"><h3>Project 2025 Tracker · Live</h3><p class="politc-sub">Community-reported policy implementation status, not an endorsement.</p><div id="politcProject2025" aria-live="polite" class="politc-live-state">Checking tracked objectives…</div><p class="politc-note"><a href="https://www.project2025.observer/en" target="_blank" rel="noopener noreferrer">View Project 2025 Tracker and its underlying evidence ↗</a></p></section>'+
      '<section class="politc-panel" id="politcEpsteinObserver"><h3>Epstein Observer · Fallout Tracker</h3>'+
 '<p class="politc-sub">A public, independent tracker of documents and reported institutional consequences related to Jeffrey Epstein. Investigate claims through the cited records rather than relying on a name or a status alone.</p>'+
 '<div class="politc-resources">'+
 '<a class="politc-source" href="https://epstein.observer/" target="_blank" rel="noopener noreferrer">Open Epstein Observer ↗<small>Search the independent fallout tracker, profiles and document references</small></a>'+
 '<a class="politc-source" href="https://www.justice.gov/epstein" target="_blank" rel="noopener noreferrer">DOJ Epstein Library ↗<small>Search official disclosures, redacted releases and source materials</small></a>'+
 '<a class="politc-source" href="https://oversight.house.gov/release/oversight-committee-releases-epstein-records-provided-by-the-department-of-justice/" target="_blank" rel="noopener noreferrer">House Oversight releases ↗<small>Committee notices and records with publication context</small></a>'+
 '<a class="politc-source" href="https://vault.fbi.gov/jeffrey-epstein/" target="_blank" rel="noopener noreferrer">FBI Vault ↗<small>Publicly released records and FOIA files</small></a></div>'+
 '<section aria-labelledby="politcJmailTitle"><h4 id="politcJmailTitle">Jmail archive</h4><form id="politcJmailSearch" class="politc-form"><label>Search released emails<input name="q" type="search" minlength="2" maxlength="160" required></label><button type="submit">Search Jmail</button></form><p role="status" id="politcJmailStatus"></p><div id="politcJmailResults"></div><a href="https://jmail.world/" target="_blank" rel="noopener noreferrer">Open full Jmail archive ↗</a></section>'+
 '<p class="politc-note">Epstein Observer is a third-party research project, not an official agency source. Inclusion or mention in records is not evidence of criminal wrongdoing. Respect survivors and do not republish sensitive personal information. Open source links for current updates; Big LWA does not independently validate its counts or statuses.</p></section>'+
       '<div style="display:flex;justify-content:flex-end;grid-column:1/-1"><button type="button" class="politc-source" id="politcLiveRefresh" style="cursor:pointer">↻ Refresh live data</button></div>'+
      '<section class="politc-panel"><h3>Vote · Data · Resources</h3><p class="politc-sub">Research, register, read critically, and follow humanitarian developments directly from their sources.</p><div class="politc-resources">'+resources.map(r=>'<a class="politc-source" target="_blank" rel="noopener noreferrer" href="'+esc(r[2])+'">'+esc(r[0])+'<small>'+esc(r[1])+'</small></a>').join('')+'</div><p class="politc-note">External sources open in a new tab. These are resource links, not an invented live news or election-data feed. Political news and estimates should be checked against primary sources.</p></section></div>';
    const jmailForm=body.querySelector('#politcJmailSearch');
    const jmailStatus=body.querySelector('#politcJmailStatus');
    const jmailResults=body.querySelector('#politcJmailResults');
    let searchRequest;
    jmailForm.addEventListener('submit',async event=>{
      event.preventDefault();
      searchRequest?.abort();
      const controller=new AbortController();
      searchRequest=controller;
      const query=jmailForm.elements.q.value.trim();
      jmailResults.replaceChildren();
      if(query.length<2){jmailStatus.textContent='Enter at least two characters.';return;}
      jmailStatus.textContent='Searching Jmail…';
      try{
        const endpoint=new URL('https://biglwa-jmail-reader.leianmulatre-284.workers.dev/search');
        endpoint.searchParams.set('q',query);
        const response=await fetch(endpoint,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if(!response.ok)throw Error();
        const records=await response.json();
        if(controller.signal.aborted)return;
        for(const record of records){
          const item=document.createElement('details');
          const title=document.createElement('summary');
          title.textContent=[record.subject,record.date].filter(Boolean).join(' · ');
          const message=document.createElement('p');
          message.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:26rem;overflow:auto';
          message.textContent=record.text || 'Message text is available in the source thread.';
          const source=document.createElement('a');
          source.href=record.link;source.target='_blank';source.rel='noopener noreferrer';source.textContent='Read full thread on Jmail ↗';
          item.append(title,message,source);jmailResults.append(item);
        }
        jmailStatus.textContent=records.length?'Showing '+records.length+' matching emails. Select a subject to read.':'No matching emails.';
      }catch{if(!controller.signal.aborted)jmailStatus.textContent='Jmail search is unavailable. Try again or open the full archive below.';}
    });
    // Progressive disclosure and priority order: live verification, quick
    // resources, election desk, then cultural and accountability collections.
    const board=body.querySelector('.politc-board');
    if(board){board.id='politc-board';board.setAttribute('role','tabpanel');board.setAttribute('aria-label','Politique research and accountability desk');}
    const grid=board?.querySelector('.politc-grid');
    if(board&&grid){
      const seasonNav=document.createElement('nav');
      seasonNav.className='politc-season-jump';
      seasonNav.setAttribute('aria-label','Jump to Politique seasons');
      for(const cat of categories.filter(cat=>cat.id==='hunting'||cat.id==='cunting')){
        const target=grid.querySelector('[data-politc-season="'+cat.id+'"]');
        if(!target)continue;
        target.id='politc-season-'+cat.id;
        target.tabIndex=-1;
        const button=document.createElement('button');
        button.type='button';button.textContent=cat.name;button.setAttribute('aria-controls',target.id);
        button.addEventListener('click',()=>{
          target.scrollIntoView({block:'start',behavior:'instant'});
          target.focus({preventScroll:true});
        });
        seasonNav.append(button);
      }
      board.prepend(seasonNav);
      const standalone=[...board.children].filter(node=>node.matches('section.politc-panel'));
      const trackers=standalone.slice(0,3);
      const election=grid.querySelector('.politc-election-zone');
      const resourcePanel=standalone.find(node=>/Vote · Data · Resources/i.test(node.querySelector('h3')?.textContent||''));
      const refreshBlock=[...board.children].find(node=>node.querySelector('#politcLiveRefresh'));
      const liveZone=document.createElement('section');
      liveZone.className='politc-live-zone';
      liveZone.setAttribute('aria-label','Live political trackers');
      const liveTitle=document.createElement('h2');
      liveTitle.textContent='Live trackers';
      liveZone.append(liveTitle,...trackers);
      if(refreshBlock)liveZone.append(refreshBlock);
      if(election)board.insertBefore(election,grid);
      board.insertBefore(liveZone,grid);
      if(resourcePanel){
        resourcePanel.classList.add('politc-resource-zone');
        board.insertBefore(resourcePanel,grid);
      }
    }
    const stateSelect=$('#politcState',body),zipField=$('#politcZip',body),nomineeArea=$('#politcNominees',body),stateLabel=$('#politcStateLabel',body),links=$('#politcElectionLinks',body),clock=$('#politcCountdown',body);
    const updateClock=()=>{
      const ms=electionDate-Date.now();
      const future=ms>0;
      clock.textContent=future?Math.ceil(ms/86400000)+' days left':'Results & records';
      clock.setAttribute('aria-label',future?'Days remaining until November 3, 2026 general election':'The November 3, 2026 general election has passed; review results and official records.');
    };
    updateClock();const ticker=setInterval(()=>{if(!body.contains(clock)){clearInterval(ticker);return;}updateClock();},60000);
    const syncElection=()=>{
      const code=stateSelect.value;try{localStorage.setItem('biglwaPolitcVotingState',code);localStorage.setItem('biglwaPolitcVotingZip',zipField.value.trim())}catch{}
      stateLabel.textContent=code?'· '+states.find(x=>x[0]===code)?.[1]:'· Select a state';
      nomineeArea.innerHTML=code==='CA'?'<div class="politc-portraits">'+caNominees.map(([name,party])=>'<article class="politc-person"><div style="height:100px;display:grid;place-items:center;background:#ddd4c7;font:28px Georgia,serif" aria-hidden="true">'+esc(name.split(' ').map(x=>x[0]).join(''))+'</div><strong>'+esc(name)+'</strong><small>'+esc(party)+' · Governor</small></article>').join('')+'</div><p class="politc-note">These are the 2026 statewide governor candidates from the historical ballot roster, not an election result. District and local candidates depend on residence.</p>':'<p class="politc-note">This is a historical 2026 ballot reference. For certified outcomes and current local elections, verify the record with the official election office for your address.</p>';
      const urls=code==='CA'?[['Certified California candidates','https://elections.cdn.sos.ca.gov/statewide-elections/2026-general/cert-list-candidates.pdf'],['California ballot lookup','https://www.sos.ca.gov/elections/polling-place'],['California voter guide','https://www.sos.ca.gov/elections/upcoming-elections/general-election-november-3-2026']]:[['Find state election office','https://www.usa.gov/state-election-office'],['Look up candidates by address','https://www.vote411.org/ballot']];
      links.innerHTML=urls.map(([label,url])=>'<a class="politc-source" href="'+url+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join('');
    };
    stateSelect.addEventListener('change',syncElection);zipField.addEventListener('change',syncElection);syncElection();
    const balance=$('#politcLiveBalance',body),project=$('#politcProject2025',body),refresh=$('#politcLiveRefresh',body);
    const liveEndpoint='https://biglwa-politc-live.leianmulatre-284.workers.dev/politc';
    const percent=(n,total)=>total>0?Math.max(0,Math.min(100,(Number(n)||0)*100/total)):0;
    const number=n=>Number(n||0).toLocaleString();
    const chamber=(title,data)=>{
      const total=Number(data?.occupied)||0;if(total<=0)return '';
      const d=Number(data.Democrat)||0,r=Number(data.Republican)||0,i=Number(data.Independent)||0,o=Number(data.Other)||0;
      return '<div class="politc-live-chamber"><strong>'+esc(title)+'</strong><div class="politc-live-track" role="img" aria-label="'+esc(title)+': '+number(d)+' Democratic, '+number(r)+' Republican, '+number(i+o)+' other seats">'+
        '<span style="width:'+percent(d,total)+'%;background:#3d76b7"></span>'+
        '<span style="width:'+percent(i+o,total)+'%;background:#8b8b8b"></span>'+
        '<span style="width:'+percent(r,total)+'%;background:#b44b50"></span></div>'+
        '<small>Democratic '+number(d)+' · Republican '+number(r)+' · Independent / other '+number(i+o)+' · '+number(total)+' occupied</small></div>';
    };
    const timestamp=iso=>{const date=new Date(iso);return Number.isNaN(date.getTime())?'Date unavailable':date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})};
    const showPolitcData=(data,isCached=false)=>{
      const checked='<p class="politc-note">'+(isCached?'Previously checked':'Checked')+' '+esc(timestamp(data.checkedAt))+(isCached?' · cached, not current':' · refreshes about every 15 minutes')+'</p>';
      if(data.congress?.state==='ok'&&data.congress.house?.occupied&&data.congress.senate?.occupied){
        balance.innerHTML=chamber('House of Representatives',data.congress.house)+chamber('Senate',data.congress.senate)+checked;
      }else{
        balance.innerHTML='<p class="politc-note">Live membership data unavailable. <a href="https://clerk.house.gov/" target="_blank" rel="noopener noreferrer">House Clerk</a> · <a href="https://www.senate.gov/senators/" target="_blank" rel="noopener noreferrer">Senate</a>.</p>';
      }
      const p=data.project2025;
      if(p?.state==='ok'&&p.total>0){
        const weighted=Math.min(100,Math.max(0,Number(p.weightedPct)||0));
        project.innerHTML='<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><strong style="font:600 28px Georgia,serif">'+number(weighted)+'%</strong><small>'+number(p.total)+' tracked objectives</small></div>'+
          '<div class="politc-live-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+weighted+'" aria-label="Project 2025 Tracker weighted progress"><span style="width:'+weighted+'%"></span></div>'+
          '<p style="font:600 12px/1.6 system-ui">'+number(p.done)+' completed · '+number(p.inProgress)+' in progress · '+number(p.notStarted)+' remaining</p>'+
          '<p class="politc-note">Tracker method: completed counts fully; in progress counts half. Not a percentage of laws passed or effects on people. <a href="https://www.project2025.observer/en" target="_blank" rel="noopener noreferrer">Verify source ↗</a></p>'+checked;
      }else{
        project.innerHTML='<p class="politc-note">Live tracker data unavailable. Open the source to see its latest published statuses.</p>';
      }
    };
    let lastVerified=readJSON('biglwaPolitcLastVerified',null);if(lastVerified&&lastVerified.checkedAt)showPolitcData(lastVerified,true);
    const refreshPolitc=async()=>{
      refresh.disabled=true;refresh.textContent='Checking sources…';
      try{
        const response=await fetch(liveEndpoint,{cache:'no-store'});
        if(!response.ok)throw Error('Live endpoint unavailable');
        const data=await response.json();if(!data||data.version!==1)throw Error('Invalid live data');
        if(!balance.isConnected||!project.isConnected)return;
        if(data.congress?.state==='ok'||data.project2025?.state==='ok'){
          writeJSON('biglwaPolitcLastVerified',data);lastVerified=data;showPolitcData(data);
        }else if(!lastVerified){balance.textContent='Could not verify live Congress data.';project.textContent='Could not verify tracker data.'}
      }catch(error){
        if(!lastVerified){balance.textContent='Live balance unavailable — see source link.';project.textContent='Live tracker unavailable — see source link.'}
        console.warn('BIGLWA politc live refresh:',error);
      }finally{if(refresh.isConnected){refresh.disabled=false;refresh.textContent='↻ Refresh live data'}}
    };
    refresh.addEventListener('click',refreshPolitc);
    if(window.__biglwaPolitcLiveTimer)clearInterval(window.__biglwaPolitcLiveTimer);
    window.__biglwaPolitcLiveTimer=setInterval(()=>{if(!balance.isConnected){clearInterval(window.__biglwaPolitcLiveTimer);return;}refreshPolitc();},900000);
    refreshPolitc();
    // Wikimedia only supplies images for explicitly named, existing public
    // figures. Empty / blocked results retain the intentional monogram.
    // Use explicit Wikipedia article identities rather than a person's
    // search-result name. PageImages supplies free-license thumbnails only.
    // Fetch only the visible page of posters; additional sets load on demand.
    const portraits=[...body.querySelectorAll('.politc-poster-photo[data-politc-wiki]')];
    const cache=window.__biglwaPolitcWikimediaCache||(window.__biglwaPolitcWikimediaCache=new Map());
    const creditCache=window.__biglwaPolitcImageCredits||(window.__biglwaPolitcImageCredits=new Map());
    const credit=(host)=>{
      if(!host?.isConnected||host.querySelector('.politc-poster-credit'))return;
      const wiki=String(host.dataset.politcWiki||'');
      const href=creditCache.get(wiki)||'https://en.wikipedia.org/wiki/'+encodeURIComponent(wiki.replaceAll(' ','_'));
      if(!/^https:\/\/(?:commons\.wikimedia\.org|en\.wikipedia\.org)\//.test(href))return;
      const link=document.createElement('a');
      link.className='politc-poster-credit';link.href=href;
      link.textContent='Photo source ↗';
      link.setAttribute('aria-label','View image attribution and license for '+wiki);
      link.target='_blank';link.rel='noopener noreferrer';
      host.append(link);
    };
    const hydrateImage=(host,url)=>{
      if(!host?.isConnected||!url||host.querySelector('img')||host.closest('.politc-person[hidden]'))return;
      try{
        const parsed=new URL(url);
        if(parsed.protocol!=='https:'||!/(^|\.)wikimedia\.org$/.test(parsed.hostname))return;
      }catch{return}
      if(host.dataset.politcImageLoading===url)return;
      host.dataset.politcImageLoading=url;
      const image=new Image();
      image.alt='Portrait or historical depiction of '+host.closest('.politc-person')?.querySelector('strong')?.textContent;
      image.loading='lazy';image.decoding='async';
      image.onload=()=>{
        delete host.dataset.politcImageLoading;
        if(!host.isConnected)return;
        host.querySelector('.politc-poster-monogram')?.remove();
        credit(host);
      };
      image.onerror=()=>{
        delete host.dataset.politcImageLoading;
        image.remove();
        // A missing or blocked photo stays an initials card. No fuzzy
        // image search, borrowed namesake photos or unrelated thumbnails.
        const fallback=cache.get(host.dataset.politcWiki);
        if(fallback&&fallback!==url)hydrateImage(host,fallback);
      };
      host.append(image);
      image.src=url;
    };
    // User-uploaded, locally saved photos preserve their own error fallback.
    body.querySelectorAll('.politc-poster-photo>img').forEach(img=>img.addEventListener('error',()=>{
      const host=img.closest('.politc-poster-photo');if(!host)return;
      const name=host.closest('.politc-person')?.querySelector('strong')?.textContent||'';
      img.remove();
      if(!host.querySelector('.politc-poster-monogram')){
        const initials=document.createElement('span');
        initials.className='politc-poster-monogram';initials.setAttribute('aria-hidden','true');
        initials.textContent=name.split(/\s+/).slice(0,2).map(word=>word[0]||'').join('').toUpperCase();
        host.append(initials);
      }
    },{once:true}));
    const requestPortraits=async(hosts)=>{
      const active=hosts.filter(host=>host?.isConnected&&!host.closest('.politc-person[hidden]'));
      active.forEach(host=>hydrateImage(host,host.dataset.politcVerified||cache.get(host.dataset.politcWiki)));
      const missing=[...new Set(active.filter(host=>!cache.has(host.dataset.politcWiki)).map(host=>host.dataset.politcWiki))];
      if(!missing.length)return;
      const batches=[];
      for(let i=0;i<missing.length;i+=15)batches.push(missing.slice(i,i+15));
      // Limit to small public API batches to avoid overlong title queries.
      for(const titles of batches){
        const uri='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({
          action:'query',format:'json',redirects:'1',prop:'pageimages',
          piprop:'thumbnail|name',pilicense:'free',pilimit:'15',
          pithumbsize:'380',titles:titles.join('|'),origin:'*'
        });
        try{
          const response=await fetch(uri,{mode:'cors'});
          if(!response.ok)throw Error('Wikipedia article thumbnail API unavailable');
          const data=await response.json();
          const pages=Object.values(data?.query?.pages||{});
          const found=new Map(pages.map(page=>[String(page.title||''),page]));
          const redirects=new Map((data?.query?.redirects||[]).map(row=>[String(row.from||''),String(row.to||'')]));
          for(const title of titles){
            const page=found.get(redirects.get(title)||title);
            const url=String(page?.thumbnail?.source||'');
            cache.set(title,url);
            const file=String(page?.pageimage||'');
            if(file)creditCache.set(title,'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replaceAll(' ','_')));
          }
        }catch{
          // A blocked API is not an invitation to scrape people by name.
          titles.forEach(title=>cache.set(title,''));
        }
        for(const host of active){
          if(titles.includes(host.dataset.politcWiki))
            hydrateImage(host,host.dataset.politcVerified||cache.get(host.dataset.politcWiki));
        }
      }
    };
    // Independently measured masonry cards: native details only change their own height.
    const masonryStyle=document.createElement('style');
    masonryStyle.textContent='#studioApp #moduleWorkspace[data-module-key="politc"] .politc-vintage-panel .politc-portraits.politc-masonry{grid-auto-rows:4px!important;grid-auto-flow:row dense!important;row-gap:0!important;column-gap:13px!important;align-items:start!important}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-vintage-panel .politc-portraits.politc-masonry>.politc-person{align-self:start!important;height:auto!important;min-height:0!important;margin:0!important}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-case-roster{margin:10px 0;border-top:1px solid currentColor;padding-top:8px}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-case-roster h4{font:700 13px/1.3 system-ui;margin:0 0 6px}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-case-person{padding:7px 0;border-top:1px solid #a5787055}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-case-person strong,#studioApp #moduleWorkspace[data-module-key="politc"] .politc-case-person small{display:block!important;text-align:left!important;overflow-wrap:anywhere}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-poster-context>summary::after{content:" ▾"}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-poster-context[open]>summary::after{content:" ▴"}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-record-more>summary::after{content:" ▾"!important}#studioApp #moduleWorkspace[data-module-key="politc"] .politc-record-more[open]>summary::after{content:" ▴"!important}';
    body.appendChild(masonryStyle);
    if(typeof ResizeObserver==='function'){
      const grids=[...body.querySelectorAll('.politc-vintage-panel .politc-portraits')];
      const measure=card=>{
        if(card.hidden||!card.isConnected)return;
        const span=Math.max(1,Math.ceil((card.getBoundingClientRect().height+13)/4));
        if(card.style.gridRowEnd!=='span '+span)card.style.gridRowEnd='span '+span;
      };
      const observer=new ResizeObserver(entries=>entries.forEach(({target})=>measure(target)));
      const cleanup=new MutationObserver(()=>{
        if(!masonryStyle.isConnected){observer.disconnect();cleanup.disconnect();}
      });
      cleanup.observe(body,{childList:true});
      grids.forEach(grid=>{
        const cards=[...grid.querySelectorAll(':scope > .politc-person')];
        cards.forEach(card=>{measure(card);observer.observe(card);});
        grid.classList.add('politc-masonry');
        cards.forEach(measure);
        grid.addEventListener('toggle',event=>{const card=event.target.closest('.politc-person');if(card)measure(card);},true);
      });
    }
    requestPortraits(portraits);
    body.querySelectorAll('[data-politc-show-more]').forEach(button=>button.addEventListener('click',()=>{
      const panel=button.closest('.politc-collection-panel');
      if(!panel)return;
      const hidden=[...panel.querySelectorAll('.politc-person[hidden][data-politc-paged]')];
      const revealed=hidden.slice(0,24);
      revealed.forEach(card=>card.hidden=false);
      const left=hidden.length-revealed.length;
      if(!left)button.remove();
      else{
        const total=panel.querySelectorAll('.politc-person').length;
        button.textContent='Show '+Math.min(24,left)+' more · '+(total-left)+' of '+total+' shown';
      }
      requestPortraits(revealed.map(card=>card.querySelector('.politc-poster-photo[data-politc-wiki]')).filter(Boolean));
    }));
    bindNominationPanels(body,store,renderPolitc);
    window.BigLWABoycotts?.decorate(body);
  }

  function renderRoom(){
    const uid=String(window.__biglwaIdentity?.uid||'').trim();
    const privateMode=!document.documentElement.classList.contains('biglwa-preview-mode')&&!window.__biglwaPublicStorageView;
    const keyBase=uid&&privateMode?uid:'guest';
    // A direct Room navigation can happen before the profile card/editor mounts.
    // Trigger the account read independently; the completed read re-renders
    // the gate through biglwa:community-profile-updated.
    if(uid&&privateMode&&window.BigLWACommunityProfile?.syncStatus==='loading')
      window.BigLWACommunityProfile.load();
    const modeKey='biglwaRoomTabV1:'+keyBase;
    const requestedTopic=new URLSearchParams(location.search).get('topic')||'';
    if(uid&&privateMode&&/^[a-z0-9-]{1,70}$/.test(requestedTopic)){
      localStorage.setItem(modeKey,'lounge');
      localStorage.setItem('biglwaActiveRoomV2:'+keyBase,'lounge');
    }
    let mode=localStorage.getItem(modeKey)==='lounge'?'lounge':'room';
    if(!uid||!privateMode)mode='room';
    // Community roles now belong to Edit Profile, not the Room/Lounge page.
    // Self-declared age and broad region stay private; never trust them as
    // verified credentials or as authorization for real-time chat.
    const profileReady=Boolean(uid&&privateMode&&window.BigLWACommunityProfile?.isReady?.());
    const loungeReady=profileReady&&Boolean(window.BigLWACommunityProfile?.canUseLounge?.());
    const allRooms=roomList();
    let slug=String(localStorage.getItem('biglwaActiveRoomV2:'+keyBase)||'lounge');
    if(!allRooms.some(r=>r.slug===slug))slug='lounge';
    const room=allRooms.find(r=>r.slug===slug)||allRooms[0],storage=roomStorageKey(room.slug);
    const messages=readJSON(storage,[]);
    const draftOptions=allRooms.map((r,i)=>'<option value="'+i+'">'+esc(r.name)+'</option>').join('');
    const tabs='<nav class="room-mode-tabs" role="tablist" aria-label="Room sections">'+
     '<button type="button" role="tab" aria-selected="'+(mode==='room')+'" data-room-mode="room">Room</button>'+
     '<button type="button" role="tab" aria-selected="'+(mode==='lounge')+'" data-room-mode="lounge">Lounge</button></nav>';
    const roomView='<div class="module-grid room-pixel-mode">'+
       '<section class="module-card wide"><div class="room-pixel-scene" aria-hidden="true"><strong>Room</strong><small>People · ideas · sounds · self</small></div>'+
       '<h2>Welcome to the Room</h2>'+
       '<p>Your shared community entryway. Head to <strong>Lounge</strong> for source-linked trending searches, saved rooms, and conversation drafts. Real-time member chat is not enabled yet.</p></section></div>';
    const loungeView='<div class="module-grid room-lounge-mode">'+
       '<section class="module-card wide room-lounge-searches"><header class="lounge-topic-title"><h2>Trending searches &amp; topics</h2></header>'+
       '<nav class="lounge-topic-menu" aria-label="News desks"><button type="button" data-lounge-desk="all" aria-pressed="true">All</button><button type="button" data-lounge-desk="world" aria-pressed="false">World</button><button type="button" data-lounge-desk="science" aria-pressed="false">Science</button><button type="button" data-lounge-desk="sports" aria-pressed="false">Sports</button><button type="button" data-lounge-desk="art" aria-pressed="false">Art</button><button type="button" data-lounge-desk="music" aria-pressed="false">Music</button><button type="button" data-lounge-desk="culture" aria-pressed="false">Culture</button><button type="button" data-lounge-desk="screen" aria-pressed="false">Screen</button></nav><div class="lounge-topic-dates" id="loungeTopicDates"></div><p class="lounge-topic-note">Recent source-linked reporting, culture and your own tags · <strong>not verified global trending rankings</strong>.</p>'+
       '<div class="room-trend-grid" id="roomTrendSources" role="list"><p>Looking for source-linked topics…</p></div>'+
       '<p class="module-status" id="roomTrendStatus" role="status">Source-linked discovery</p><aside class="lounge-ad-space" aria-label="Reserved advertising space"><small>Advertisement</small><span>Reserved space</span></aside></section>'+

       '<section class="module-card wide lounge-im" aria-label="Lounge chat window" data-initial-draft="'+(slug!=='lounge')+'">'+
       '<header class="lounge-im-title"><h2>'+esc(room.name)+' · Instant Message</h2></header>'+
       '<div class="lounge-im-menubar"><span>File　 Edit　 People</span><span>Private draft</span></div>'+
       '<div class="lounge-im-pane"><span class="lounge-im-avatar lounge-im-room" aria-label="Room"><span class="lounge-rail-club" aria-hidden="true">♣</span></span><div class="module-chat" id="roomChat" aria-label="Draft messages">'+
       (messages.length?messages.map(m=>'<div class="module-bubble"><b>'+ (m.mine?'Me':'Draft') +':</b> '+esc(m.text)+'</div>').join(''):'<p>No messages yet.</p>')+'</div></div>'+
       '<form class="lounge-im-form" id="roomForm"><div class="lounge-im-pane"><span class="lounge-im-avatar lounge-im-self" aria-label="Your Avatar"><img class="lounge-avatar-symbol" src="/sesa-wo-suban-medium.png" alt=""><span class="lounge-avatar-preview" id="loungeAvatarPreview" hidden></span></span>'+
       '<textarea class="module-input" name="text" aria-label="Message draft" placeholder="Write in '+esc(room.name)+'…" maxlength="1200" required></textarea></div>'+
       '<footer class="lounge-im-actions"><small>Saved in this browser</small><div class="lounge-draft-controls" role="group" aria-label="Lounge and private drafts">'+
       '<button type="button" id="loungeReturn">The Lounge</button><select id="trendingRooms" aria-label="Open a private draft"><option value="">Private drafts ▾</option>'+draftOptions+'</select>'+
       '<button type="button" id="loungeCreateDraft">+ Create private draft</button></div><button class="module-action" type="submit">➤ Save draft</button></footer></form>'+
       '<dialog class="lounge-draft-dialog" id="loungeDraftDialog" aria-labelledby="loungeDraftTitle"><h2 id="loungeDraftTitle">Create a private draft</h2><p>Choose a # name for a conversation saved only on this device.</p>'+
       '<form id="createRoomForm"><input class="module-input" name="room" aria-label="Private draft name" placeholder="#new-room" maxlength="32" autocomplete="off" required>'+
       '<div class="lounge-draft-dialog-actions"><button type="button" id="loungeDraftCancel">Cancel</button><button class="module-action" type="submit">Create</button></div></form><p class="module-status" id="createRoomStatus" role="status">Not discoverable by other members.</p></dialog></section></div>';
    // Keep both section choices in the page header, beside the title; never as a second toolbar row.
    const roomHeading=heading('rooms').replace('<div class="module-heading-bottom">',
      '<div class="room-heading-tabs">'+tabs+'</div><div class="module-heading-bottom">');
    const gateTitle=!uid||!privateMode?'Sign in for community spaces':
      profileReady?'Community safety setting':'Complete your community profile';
    const gateCopy=profileReady?
      'Lounge drafts are limited to adults until moderated, age-appropriate community access is available. Self-reported age is not verification.':
      (window.BigLWACommunityProfile?.missing?.()||'Add your roles, age range and broad location from Edit Profile first.');
    const gateView='<section class="biglwa-room-profile-gate" role="status"><h2>'+esc(gateTitle)+'</h2>'+
      '<p>'+esc(gateCopy)+'</p>'+
      (uid&&privateMode?'<button type="button" data-open-community-profile>Edit roles in my profile</button>':'')+
      '</section>';
    body.innerHTML=roomHeading+(profileReady&&(mode==='room'||loungeReady)?
      (mode==='room'?roomView:loungeView):gateView);
    body.querySelector('[data-open-community-profile]')?.addEventListener('click',()=>{
      window.BigLWACommunityProfile?.openEditor?.();
    });
    body.querySelectorAll('[data-room-mode]').forEach(button=>button.addEventListener('click',()=>{
      const target=button.dataset.roomMode;
      if(target===mode)return;
      if(target==='lounge'&&!loungeReady){
        button.setAttribute('aria-label','Complete your adult community profile before entering the Lounge');
        window.BigLWACommunityProfile?.openEditor?.();return;
      }
      localStorage.setItem(modeKey,target);
      openModule('rooms','',false);
    }));
    // The trending topic feed lives under Lounge, never Room. Gate access
    // before resolving signals or binding controls on a blocked workspace.
    if(!profileReady||(mode==='lounge'&&!loungeReady))return;
    if(mode==='room')return;
    // Render the signed-in member's saved Studio character, not their profile photo.
    // The Avatar glyph remains visible even if a character is not configured.
    const avatarHost=$('#loungeAvatarPreview',body);
    if(avatarHost)void (async()=>{
      try{
        const sdk='https://www.gstatic.com/firebasejs/12.18.0/';
        const [appSdk,authSdk,fs]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js'),import(sdk+'firebase-firestore.js')]);
        const app=appSdk.getApps()[0];if(!app)return;
        const auth=authSdk.getAuth(app);await auth.authStateReady();
        if(auth.currentUser?.uid!==uid||!avatarHost.isConnected)return;
        const record=(await fs.getDoc(fs.doc(fs.getFirestore(app),'users',uid))).data()?.studioAvatar;
        if(auth.currentUser?.uid!==uid||window.__biglwaIdentity?.uid!==uid||!avatarHost.isConnected||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return;
        if(!record?.url)return;
        const display=window.BigLWAAvatarDisplay;
        if(record.type==='sona360'){
          const url=display?.url(record.url);
          if(url&&display.render(avatarHost,url,true,{publicView:true,onState:state=>{
            if(state==='unsupported'||state==='error'||state==='timeout')avatarHost.hidden=true;
          }}))avatarHost.hidden=false;
          return;
        }
        let url;try{url=new URL(record.url)}catch{return}
        const trusted=['biglwa-instagram-api.leianmulatre-284.workers.dev','api.biglwa.com'].includes(url.hostname)&&/^\/media\/(?:profile-photo|feed-image)\//.test(url.pathname);
        const bitmoji=record.type==='bitmoji'&&['sdk.bitmoji.com','render.bitstrips.com','images.bitmoji.com','avatar.bitmoji.com'].includes(url.hostname);
        if(url.protocol!=='https:'||url.username||url.password||url.port||(!trusted&&!bitmoji)||!['minecraft','bitmoji','mii','imvu'].includes(record.type))return;
        const img=new Image();img.alt='Your saved Avatar';img.referrerPolicy='no-referrer';
        img.onload=()=>{
          if(auth.currentUser?.uid!==uid||window.__biglwaIdentity?.uid!==uid||!avatarHost.isConnected)return;
          if(record.type==='minecraft'&&img.naturalWidth>=64&&img.naturalWidth%64===0){
            const scale=img.naturalWidth/64,canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Your Minecraft character');
            const ctx=canvas.getContext('2d');if(ctx){ctx.imageSmoothingEnabled=false;ctx.drawImage(img,8*scale,8*scale,8*scale,8*scale,0,0,32,32);ctx.drawImage(img,40*scale,8*scale,8*scale,8*scale,0,0,32,32);avatarHost.replaceChildren(canvas);avatarHost.hidden=false;return;}
          }
          avatarHost.replaceChildren(img);avatarHost.hidden=false;
        };
        img.onerror=()=>{avatarHost.hidden=true};img.src=url.href;
      }catch(error){console.info('[BIG LWA Lounge] Avatar preview unavailable:',error?.message||error)}
    })();
    const dates=$('#loungeTopicDates',body);if(dates){const now=new Date(),next=new Date(now);next.setDate(now.getDate()+1);const fmt=d=>d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});dates.textContent='Today · '+fmt(now)+'　|　Tomorrow · '+fmt(next)}
    const gen=body;
    Promise.resolve().then(()=>window.BigLWARoomSignals?.load?.()||[]).then(items=>{
        const slot=$('#roomTrendSources',gen),note=$('#roomTrendStatus',gen);
        if(!slot||!slot.isConnected)return;
        const desks=gen.querySelector('.lounge-topic-menu');let selected='all';
        function drawDesk(){if(!slot.isConnected)return;slot.replaceChildren();const visible=selected==='all'?items:items.filter(x=>x.desk===selected);
        if(!visible.length){
          const p=document.createElement('p');p.textContent='No recent stories available in this desk.';slot.append(p);
          if(note)note.textContent='No live ranking feed is connected.';return;
        }
        visible.forEach(item=>{
          const card=document.createElement('article');card.className='room-trend-item';card.dataset.newsDesk=item.desk||'culture';card.setAttribute('role','listitem');
          const name=document.createElement('strong');name.textContent=item.title;
          const desc=document.createElement('small');desc.textContent=item.kind+' · '+item.detail;
          const links=document.createElement('div');links.className='room-trend-links';
          const addLink=(label,url)=>{
            try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port||!['x.com','www.x.com','instagram.com','www.instagram.com','writerofpop.com','www.writerofpop.com','nmaahc.si.edu','www.sundance.org','sundance.org','www.metmuseum.org','folkways.si.edu','family.20thcenturystudios.com','catalog.afi.com','www.aljazeera.com','aljazeera.com','www.bbc.com','bbc.com','www.bbc.co.uk','bbc.co.uk','www.nasa.gov','nasa.gov','science.nasa.gov','awis.org','www.awis.org','aises.org','www.aises.org','ncwit.org','www.ncwit.org','www.npr.org','npr.org','hyperallergic.com','www.hyperallergic.com'].includes(u.hostname))return;}catch{return;}
            const a=document.createElement('a');a.textContent=label;a.href=url;
            a.target='_blank';a.rel='noopener noreferrer';links.append(a);
          };
          if(item.kind!=='Connected Instagram')addLink('Source',item.url);
          addLink('X search',item.links?.x);
          addLink('Instagram search',item.links?.instagram);
          const tag=document.createElement('span');tag.className='lounge-desk-label';tag.textContent=item.desk==='world'?'International':item.desk||'Culture';card.append(tag,name,desc,links);if(item.desk==='sports'){const watch=document.createElement('button');watch.type='button';watch.className='lounge-sports-watch';watch.textContent='Sports on LWA TV →';watch.onclick=()=>{openModule('stream');window.BigLWAStreamGuide?.openSportsDesk?.(item.kind==='Recent story'?item.title:'')};card.append(watch)}slot.append(card);
        });
        if(note)note.textContent=visible.length+' source-linked topics · not a verified trend ranking.';
        }
        desks?.addEventListener('click',event=>{const b=event.target.closest('[data-lounge-desk]');if(!b)return;selected=b.dataset.loungeDesk;desks.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));drawDesk();slot.scrollTop=0});drawDesk();
      }).catch(()=>{const p=$('#roomTrendStatus',gen);if(p)p.textContent='No verified source topics available right now.';});
    const goTo=index=>{
      const target=allRooms[Number(index)];if(!target)return;
      localStorage.setItem('biglwaActiveRoomV2:'+keyBase,target.slug);openModule('rooms','',false);body.querySelector('.lounge-im')?.setAttribute('data-initial-draft','true');
    };
    const draftPicker=$('#trendingRooms',body),draftDialog=$('#loungeDraftDialog',body);
    draftPicker.onchange=()=>{if(draftPicker.value!=='')goTo(draftPicker.value);};
    $('#loungeCreateDraft',body).onclick=()=>{draftDialog.showModal();$('#createRoomForm input',body)?.focus();};
    $('#loungeDraftCancel',body).onclick=()=>draftDialog.close();
    $('#loungeReturn',body).onclick=()=>{localStorage.setItem('biglwaActiveRoomV2:'+keyBase,'lounge');const box=$('.lounge-im',body);box.dataset.initialDraft='false';if(box.dataset.loungeUnified==='true')box.dispatchEvent(new Event('biglwa:open-public-lounge'));else openModule('rooms','',false);};
    $('#createRoomForm',body).onsubmit=e=>{
      e.preventDefault();const status=$('#createRoomStatus',body);
      const raw=new FormData(e.currentTarget).get('room')||'';
      const name=normalizeRoomName(raw);
      if(!name||name.length>32){status.textContent='Enter a valid room name, up to 32 characters.';return;}
      if(readCustomRooms().some(x=>normalizeRoomName(x).toLowerCase()===name.toLowerCase())){status.textContent='This lounge already exists in your list.';return;}
      const list=readCustomRooms();list.push(name);writeCustomRooms(list);
      localStorage.setItem('biglwaActiveRoomV2:'+keyBase,customRoomSlug(name));draftDialog.close();openModule('rooms','',false);
    };
    $('#roomForm',body).onsubmit=e=>{
      e.preventDefault();const text=String(new FormData(e.currentTarget).get('text')||'').trim().slice(0,1200);
      if(!text)return;
      const cur=readJSON(storage,[]);cur.push({text,mine:true});
      writeJSON(storage,cur.slice(-100));const log=$('#roomChat',body);if(log){if(cur.length===1)log.replaceChildren();const row=document.createElement('div');row.className='module-bubble';const who=document.createElement('b');who.textContent='Me: ';row.append(who,document.createTextNode(text));log.append(row);while(log.children.length>100)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;}e.currentTarget.reset();
    };
  }

  function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},0)}
  function renderTools(){
    body.innerHTML=heading('tools')+'<div class="tool-studio" id="toolStudio"></div>';
    /* The intake page is its own module so the file work stays away from the module router. */
    import('/tools-studio.js?v=20261116-image-adjust-file-drop-1&privatefiles=1&sections=20261117-1&faceicon=20261117-1&linkmedia=20261125-1&transfer=20261128-2&deviantart=20261128-1&intake=20261128-3&quickconvert=20261201-2&toolsearch=20261202-1&compactfix=20261202-3&universal=20261203-1')
      .then(mod=>mod.mountToolsStudio($('#toolStudio',body),{downloadBlob}))
      .catch(error=>{
        $('#toolStudio',body).innerHTML='<section class="module-card wide"><h2>lwazi could not start</h2><p>Give the page a refresh and it will load again.</p></section>';
        console.error('BIGLWA Tools:',error);
      });
  }


  function arcadeGameCatalog(){
    const gameLibrary=[
      {title:'Flash player',image:'/assets/arcade/flash.svg',href:location.origin+'/arcade/player.html'},
      {title:'snake',image:'/assets/arcade/snake.svg',href:location.origin+'/arcade/local.html?game=snake'},
      {title:'number grid',image:'/assets/arcade/number-grid.svg',href:location.origin+'/arcade/local.html?game=sudoku'},
      {title:'culture quiz',image:'/assets/culture-quiz-cubes.png',internal:'cultureQuiz'},
      {title:'2048',image:'/assets/arcade/2048.svg',href:location.origin+'/arcade-puzzles.html?game=2048'},
      {title:'mini crossword',image:'/assets/arcade/crossword.svg',href:location.origin+'/arcade-puzzles.html?game=crossword'},
      {title:'8 Ball Pool',image:'https://static-prod-web.miniclip.com/assets/games/8bp/05_StoreScreenshots/8BP_Screens_AB_PH01-No-Copy-iPhone6plus-005.jpg',href:'https://8ballpool.com/en/game',launch:'external',provider:'Miniclip'},
      {title:'Agar.io',image:'https://static-prod-web.miniclip.com/assets/games/MN_Website_WebGames_Agario_PageThumbnail.png',href:'https://agar.io/',launch:'external',provider:'Miniclip'},
      {title:'fireboy & watergirl 5',image:'/assets/arcade/fireboy-watergirl.png',href:'https://www.coolmathgames.com/0-fireboy-watergirl-5-elements'},
      {title:'sugar, sugar',image:'/assets/arcade/sugar-sugar.png',href:'https://poki.com/en/g/sugar-sugar-html5'},
      {title:'slither.io',image:'/assets/arcade/slither-io.jpg',href:'https://slither.io/'},
      {title:'raft wars',image:'/assets/arcade/rat-wars.png',href:'https://raft-wars.com/raftwars'},
      {title:'sudoku',image:'/assets/arcade/sudoku.jpg',href:'https://www.coolmathgames.com/0-sudoku'},
      {title:'wordle',image:'/assets/arcade/wordle.png',href:'https://www.nytimes.com/games/wordle/index.html'},
      {title:'worldguessr',image:'/assets/arcade/worldguessr.jpg',href:'https://worldguessr.com/'},
      {title:'cookie clicker',image:'/assets/arcade/cookie-clicker.jpg',href:'https://orteil.dashnet.org/cookieclicker/'},
      {title:'chess',image:'/assets/arcade/chess.jpg',href:'https://www.chess.com/play/online'},
      {title:'fancy pants',image:'/assets/arcade/fancy-man.webp',href:'https://poki.com/en/g/fancy-pants'},
      {title:'n (classic)',image:'/assets/arcade/nplus.webp',href:'https://www.silvergames.com/en/n-game'},
      {title:'run 3',image:'/assets/arcade/run-3.png',href:'https://www.coolmathgames.com/0-run-3'},
      {title:'five nights at freddy’s',image:'/assets/arcade/five-nights-at-freddys.jpg',href:'https://store.steampowered.com/app/319510/Five_Nights_at_Freddys/'},
      {title:'swords & sandals ii',image:'/assets/arcade/swords-and-sandals.jpg',href:'https://www.y8.com/games/swords_and_sandals_2'}
    ];
    // Only Y8's explicit "Games for your website" catalog is loaded in-frame.
    // Other external providers retain the existing safe original-site launcher.
    const y8Games=Array.isArray(window.BigLWAY8EmbedCatalog)?window.BigLWAY8EmbedCatalog:[];
    gameLibrary.push(...y8Games.map(item=>({
      title:item.title,href:item.href,original:item.original,image:item.image,
      provider:'Y8',launch:'embed',rank:item.rank,category:item.category,
      multiplayerMode:item.multiplayerMode,maybeMultiplayer:item.maybeMultiplayer,aspectRatio:item.aspectRatio
    })));
    // Categories are part of the Arcade's own directory, not extra copies of a game.
    const arcadeCategories=['BIG LWA & Classics','Arcade & Skill','Action & Adventure','Driving & Racing','Sports','Puzzles & Strategy','Life & Creative'];
    const categorizeOther=game=>{
      if(game.provider==='Y8')return game.category||'Arcade & Skill';
      if(/8 Ball Pool/i.test(game.title))return 'Sports';
      if(/chess|sudoku|wordle/i.test(game.title))return 'Puzzles & Strategy';
      if(/fancy pants|run 3|fireboy/i.test(game.title)||game.title==='n (classic)')return 'Action & Adventure';
      if(/raft wars|slither|five nights/i.test(game.title))return 'Action & Adventure';
      return 'BIG LWA & Classics';
    };
    gameLibrary.forEach(game=>{game.category=categorizeOther(game)});
    return gameLibrary;
  }
  window.BigLWAArcadeCatalog=()=>arcadeGameCatalog().map(game=>({...game}));
  function renderGames(){
    const gameLibrary=arcadeGameCatalog();
    const arcadeCategories=['BIG LWA & Classics','Arcade & Skill','Action & Adventure','Driving & Racing','Sports','Puzzles & Strategy','Life & Creative'];
    const tile=(game,index)=>game.internal==='cultureQuiz'
      ?'<button class="module-game-tile module-game-action" type="button" data-play-culture-quiz aria-label="Play Culture Quiz"><img src="'+esc(game.image)+'" alt="" width="320" height="180" loading="lazy" decoding="async"><span>'+esc(game.title)+'</span><small>play ▶</small></button>'
      :'<button class="module-game-tile module-game-action" type="button" data-play-external="'+index+'" aria-label="'+(game.launch==='external'?'Open ':'Play ')+esc(game.title)+'"><img src="'+esc(game.image)+'" alt="" width="320" height="180" loading="lazy" decoding="async"><span>'+esc(game.title)+'</span><small>'+(game.launch==='external'?'official site ↗':'play ▶')+'</small></button>';
    // 27 distinct featured titles, evenly spread across three columns.
    // Each column repeats its nine tiles exactly once for a gap-free animation;
    // the complete 200-title directory stays below, not inside a giant carousel.
    const featured=gameLibrary.slice(0,14).concat(gameLibrary.slice(22,35));
    const featuredColumns=Array.from({length:3},(_,i)=>featured.filter((_,j)=>j%3===i));
    const track=items=>items.concat(items).map(game=>tile(game,gameLibrary.indexOf(game))).join('');
    const seeAlso=game=>{
      const original=esc(game.original||game.href||'');
      const category=esc(game.category||'Arcade & Skill');
      const isOutside=!!game.href&&!game.internal&&game.launch!=='embed'&&!game.href.startsWith(location.origin+'/');
      const action=game.internal==='cultureQuiz'
        ?'<button class="module-action ghost" type="button" data-directory-culture>Play</button>'
        :isOutside
          ?'<a class="module-action ghost" href="'+original+'" target="_blank" rel="noopener noreferrer">'+(game.href?.includes('steampowered.com')?'View PC game ↗':'Play on site ↗')+'</a>'
          :'<button class="module-action ghost" type="button" data-directory-play>Play ▶</button>';
      return '<div class="module-game-directory-row" data-directory-index="'+gameLibrary.indexOf(game)+'" data-arcade-category="'+category+'"><b><img src="'+esc(game.image)+'" alt="" width="68" height="52" loading="lazy" decoding="async">'+esc(game.title)+(game.provider==='Y8'?'<small class="arcade-y8-rank">#'+game.rank+' · Y8</small>':'')+'</b><div class="module-game-directory-actions">'+action+'</div></div>';
    };
    const directoryMarkup=arcadeCategories.map(category=>{
      const games=gameLibrary.filter(game=>game.category===category);
      return games.length
        ?'<section class="arcade-category-group" data-arcade-group="'+esc(category)+'"><h3>'+esc(category)+' <small>'+games.length+'</small></h3><div class="arcade-category-items">'+games.map(seeAlso).join('')+'</div></section>'
        :'';
    }).join('');
    body.innerHTML=heading('games')+
      '<div class="module-grid module-games-grid">'+
        '<section class="module-card module-game-stage wide"><div class="biglwa-arcade-player" id="biglwaArcadePlayer" aria-live="polite"><span class="biglwa-arcade-portrait" aria-hidden="true">◉</span><span><strong>playing as guest</strong><small>your avatar joins the arcade · set it in Studio</small></span></div>'+realmGameButton()+'<span id="arcadeEmulatorTitle" hidden>choose a game</span><div class="module-game-viewport" id="arcadeScreen" aria-label="Arcade game selection and player"><div class="module-game-track">'+track(featuredColumns[0])+'</div><div class="module-game-track">'+track(featuredColumns[1])+'</div><div class="module-game-track">'+track(featuredColumns[2])+'</div></div><div class="module-arcade-controls" aria-hidden="true"><span class="module-arcade-joystick is-yellow"><i></i></span><span class="module-arcade-joystick is-red"><i></i></span><span class="module-arcade-joystick is-green"><i></i></span></div><div class="module-status">Play local games or load a saved Flash file inside this cabinet. Featured games and originals · choose a cover to play.</div></section>'+
        '<section class="module-card module-game-directory wide"><details id="arcadeDirectoryDetails"><summary class="arcade-directory-toggle"><span>all games</span><small>'+gameLibrary.length+' titles · expand or collapse</small><span class="arcade-directory-chevron" aria-hidden="true">⌄</span></summary><p>Local games and the Flash player run here. Y8 entries use their publisher-provided embed URLs inside this Arcade. Provider permissions and availability may change; the original game page always stays available.</p><div class="arcade-y8-heading"><div><strong>Y8 · popular picks</strong><small>200 publisher-listed games · sorted by Y8 popularity</small></div><small>Hosted by Y8 · no BIG LWA copies</small></div><div class="arcade-y8-search"><label>Find a game<input type="search" id="arcadeY8Search" maxlength="80" placeholder="Search titles…" autocomplete="off"></label><label>Category<select id="arcadeY8Category"><option value="all">All categories</option>'+arcadeCategories.map(cat=>'<option value="'+esc(cat)+'">'+esc(cat)+'</option>').join('')+'</select></label><label>Mode<select id="arcadeY8Filter"><option value="all">All games</option><option value="y8">Y8 games</option><option value="online">Online multiplayer candidates</option><option value="local-multi">Two-player candidates</option><option value="other">Other providers</option></select></label></div><div class="arcade-y8-count" id="arcadeY8Count" role="status">'+gameLibrary.length+' games</div><div class="module-game-directory-list" id="arcadeDirectory">'+directoryMarkup+'</div><p class="arcade-y8-attribution">Games remain hosted and controlled by <a href="https://www.y8.com/games_for_your_website?order=popularity" target="_blank" rel="noopener noreferrer">Y8 Games ↗</a>. "Possible multiplayer" means review the individual game’s actual mode; online servers and Y8 accounts are operated by Y8, not BIG LWA.</p></details></section>'+
        '<section class="module-card module-culture-quiz wide" id="cultureQuizPanel" hidden><div class="culture-quiz-head"><div><h2>culture quiz</h2><p>Four quick questions about culture, history, and keeping its context.</p></div><button class="module-action ghost" type="button" data-close-culture-quiz>Close</button></div><div id="cultureQuizContent" aria-live="polite"></div></section>'+
        '<section class="module-card module-game-submit"><h2>want to add a game?</h2><p>Suggest a game with a link or game file and an image link or image file. Saved in this browser for review; uploads are not automatically hosted.</p><form class="module-game-form" id="gameSuggestForm">'+
          '<label><span>Game name</span><input class="module-input" name="title" required maxlength="80" placeholder="Game title"></label>'+
          '<div class="module-game-source-grid"><label><span>Game link (optional)</span><input class="module-input" name="gameLink" type="text" inputmode="url" placeholder="https://…"></label><label><span>Or upload game file</span><input class="module-input module-file-input" name="gameFile" type="file" accept=".html,.htm,.zip,.swf,text/html,application/zip,application/x-shockwave-flash"><small>HTML, ZIP, or SWF file</small></label></div>'+
          '<div class="module-game-source-grid"><label><span>Image link (optional)</span><input class="module-input" name="imageLink" type="text" inputmode="url" placeholder="https://…"></label><label><span>Or upload image file</span><input class="module-input module-file-input" name="imageFile" type="file" accept="image/*"><small>PNG, JPG, GIF, or WebP</small></label></div>'+
          '<div class="module-game-submit-row"><button class="module-action" type="submit">Save suggestion</button><img class="module-game-image-preview" id="gameSuggestImagePreview" alt="Game cover preview" hidden><div class="module-status" id="gameSuggestStatus" aria-live="polite"></div></div>'+
        '</form></section>'+
      '</div>';

    // Filter the existing directory without rebuilding live iframe/widget state.
    const directorySearch=$('#arcadeY8Search',body);
    const directoryFilter=$('#arcadeY8Filter',body);
    const directoryCategory=$('#arcadeY8Category',body);
    const directoryCount=$('#arcadeY8Count',body);
    const refreshDirectory=()=>{
      const query=String(directorySearch?.value||'').trim().toLowerCase();
      const mode=directoryFilter?.value||'all';
      const category=directoryCategory?.value||'all';
      let visible=0;
      $$('.module-game-directory-row[data-directory-index]',body).forEach(row=>{
        const game=gameLibrary[Number(row.dataset.directoryIndex)];
        const isY8=game?.provider==='Y8';
        const passesMode=mode==='all'||(mode==='y8'&&isY8)||
          (mode==='online'&&isY8&&game.multiplayerMode==='online')||
          (mode==='local-multi'&&isY8&&game.multiplayerMode==='local')||
          (mode==='other'&&!isY8);
        const passesCategory=category==='all'||game?.category===category;
        const passesText=!query||String(game?.title||'').toLowerCase().includes(query);
        row.hidden=!(passesMode&&passesCategory&&passesText);
        if(!row.hidden)visible++;
      });
      $$('.arcade-category-group',body).forEach(group=>{
        group.hidden=![...group.querySelectorAll('.module-game-directory-row')].some(row=>!row.hidden);
      });
      if(directoryCount)directoryCount.textContent=visible+' of '+gameLibrary.length+' games shown';
    };
    directorySearch?.addEventListener('input',refreshDirectory);
    directoryFilter?.addEventListener('change',refreshDirectory);
    directoryCategory?.addEventListener('change',refreshDirectory);
    // The avatar belongs to a second connected Windows-style pane beside
    // the playable cabinet, not a thin banner that hides the character.
    const gameStage=$('.module-game-stage',body);
    if(gameStage){
      const companion=document.createElement('aside');
      companion.className='biglwa-game-avatar-sidecar';
      companion.setAttribute('aria-label','Your interactive Arcade character and Aura');
      companion.innerHTML='<div class="biglwa-game-avatar-titlebar"><span>Your character</span><span class="biglwa-sidecar-window-buttons" aria-hidden="true"><i class="retro-window-min">_</i><i class="retro-window-max">□</i><i class="retro-window-close-mark">×</i></span></div>'+
        '<div class="biglwa-game-aura-stage"><div class="biglwa-game-aura-wiggle" aria-hidden="true"></div><div class="biglwa-game-avatar-live" id="biglwaGameAvatarLive" aria-label="Your Arcade avatar preview"><span class="biglwa-game-avatar-placeholder" aria-hidden="true">◉</span></div></div>'+
        '<div class="biglwa-game-avatar-actions"><button type="button" data-game-avatar-edit>Edit in Studio Avatar ↗</button><button type="button" data-game-avatar-rotate aria-label="Rotate avatar preview">↻ rotate</button></div>';
      const identity=$('#biglwaArcadePlayer',gameStage);
      if(identity)companion.insertBefore(identity,companion.querySelector('.biglwa-game-aura-stage'));
      gameStage.after(companion);
      companion.querySelector('[data-game-avatar-edit]')?.addEventListener('click',()=>{
        $('#moduleBack')?.click();
        const avatarWidget=$('#studioAvatarCard');
        const enlarge=avatarWidget?.querySelector('[data-avatar-widget-action="enlarge"]');
        if(enlarge)enlarge.click();
        else $('#editProfileBtn')?.click();
      });
      companion.querySelector('[data-game-avatar-rotate]')?.addEventListener('click',()=>{
        const live=$('#biglwaGameAvatarLive',companion);
        if(!live)return;
        live.classList.toggle('is-reversed');
        const frame=live.querySelector('iframe');
        if(frame)frame.focus({preventScroll:true});
      });
    }
    const showArcadeIdentity=async()=>{
      const badge=$('#biglwaArcadePlayer',body);
      if(!badge)return;
      try{
        const root='https://www.gstatic.com/firebasejs/12.18.0/';
        const [appModule,authModule,store]=await Promise.all([
          import(root+'firebase-app.js'),import(root+'firebase-auth.js'),import(root+'firebase-firestore.js')
        ]);
        const app=appModule.getApps()[0];if(!app)return;
        const auth=authModule.getAuth(app);await auth.authStateReady();
        const user=auth.currentUser;
        if(!user||!badge.isConnected)return;
        const record=(await store.getDoc(store.doc(store.getFirestore(app),'users',user.uid))).data()?.studioAvatar||null;
        if(auth.currentUser?.uid!==user.uid||!badge.isConnected)return;
        const trusted='https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-photo/';
        const raw=String(record?.url||'');
        const url=raw.startsWith(trusted)?raw:'';
        const display=window.BigLWAAvatarDisplay;
        const sona=record?.type==='sona360'?display?.url(raw):'';
        const label=record?.type==='mii'?String(record?.preset?.name||'your Mii').slice(0,32):
          record?.type==='minecraft'?'minecraft character':record?.type==='sona360'?'360sona':'your character';
        badge.querySelector('strong').textContent='playing as '+(record?.type?label:'yourself');
        badge.querySelector('small').textContent=url||sona?'account character synced · ready to play':'set a character in Studio Avatar';
        const holder=badge.querySelector('.biglwa-arcade-portrait');
        const live=$('#biglwaGameAvatarLive',body);
        if(url){
          const img=document.createElement('img');img.src=url;img.alt='';
          img.onerror=()=>img.replaceWith(document.createTextNode('◉'));
          holder.replaceChildren(img);
          if(live){const art=document.createElement('img');art.src=url;art.alt='Your saved avatar';
            art.className='biglwa-game-avatar-photo';art.onerror=()=>art.replaceWith(document.createTextNode('◉'));
            live.replaceChildren(art);}
        }else if(sona&&live){
          if(display.render(live,sona,true))live.firstElementChild.classList.add('biglwa-game-sona-frame');
        }
      }catch(error){console.warn('[BIGLWA Arcade] Avatar preview unavailable:',error)}
    };
    showArcadeIdentity();
    const cultureQuestions=dykQuestions;
    const culturePanel=$('#cultureQuizPanel',body);
    const cultureContent=$('#cultureQuizContent',body);
    let cultureIndex=0,cultureScore=0,cultureAnswered=false;
    const drawCultureQuestion=()=>{
      cultureAnswered=false;
      if(cultureIndex>=cultureQuestions.length){
        cultureContent.innerHTML='<div class="culture-quiz-result"><span class="culture-quiz-progress">quiz complete</span><p class="culture-quiz-score">'+cultureScore+' / '+cultureQuestions.length+'</p><p>You finished the culture quiz.</p><button class="module-action" type="button" data-culture-replay>Play again</button></div>';
        return;
      }
      const item=cultureQuestions[cultureIndex];
      cultureContent.innerHTML='<span class="culture-quiz-progress">question '+(cultureIndex+1)+' of '+cultureQuestions.length+'</span><h3 class="culture-quiz-question">'+esc(item.q)+'</h3><div class="culture-quiz-options">'+item.a.map((answer,index)=>'<button type="button" data-culture-answer="'+index+'">'+esc(answer)+'</button>').join('')+'</div><div class="culture-quiz-feedback" id="cultureQuizFeedback">Choose an answer to reveal the context.</div>';
    };
    drawCultureQuestion();
    const emulatorScreen=$('#arcadeScreen',body);
    const emulatorTitle=$('#arcadeEmulatorTitle',body);
    const previewMarkup=emulatorScreen.innerHTML;
    body.addEventListener('error',event=>{
      const img=event.target;
      if(!(img instanceof HTMLImageElement)||!img.closest('#arcadeScreen,#arcadeDirectory'))return;
      if(img.dataset.arcadeImageFallback)return;
      img.dataset.arcadeImageFallback='1';
      img.src='/assets/arcade/y8-game-placeholder-20261112.svg';
    },true);
    const cultureOriginalParent=culturePanel.parentElement;
    const restoreArcade=()=>{
      if(document.fullscreenElement===emulatorScreen)document.exitFullscreen().catch(()=>{});
      if(culturePanel.parentElement===emulatorScreen){culturePanel.hidden=true;cultureOriginalParent.append(culturePanel)}
      emulatorScreen.classList.remove('is-playing','is-quiz','is-launcher','is-embed');
      emulatorScreen.removeAttribute('data-game-ratio');
      emulatorScreen.innerHTML=previewMarkup;
      emulatorTitle.textContent='choose a game';
    };
    const openCultureQuiz=()=>{
      restoreArcade();
      cultureIndex=0;cultureScore=0;drawCultureQuestion();
      emulatorScreen.classList.add('is-playing','is-quiz');
      emulatorTitle.textContent='now playing · culture quiz';
      emulatorScreen.replaceChildren();
      culturePanel.hidden=false;
      emulatorScreen.append(culturePanel);
      culturePanel.querySelectorAll('[data-arcade-return]').forEach(button=>button.remove());
      culturePanel.insertAdjacentHTML('afterbegin','<button type="button" class="module-action ghost arcade-return" data-arcade-return>← back to games</button>');
      emulatorScreen.scrollIntoView({behavior:'smooth',block:'center'});
    };
    $$('[data-directory-culture]',body).forEach(button=>button.addEventListener('click',openCultureQuiz));
    // A remote game's site can forbid frames via CSP frame-ancestors or X-Frame-Options.
    // Neither a different iframe URL nor a client-side "proxy" removes that restriction.
    // Keep blocked originals as references and offer local play without opening windows.
    const restrictsEmbed=uri=>/(^|\\.)coolmathgames\\.com$|(^|\\.)nytimes\\.com$|(^|\\.)chess\\.com$|(^|\\.)steampowered\\.com$/.test(uri.hostname.toLowerCase());
    // Used only for explaining possible iframe refusal, never to skip
    // the initial attempt. Providers' CSP/X-Frame-Options remain respected.
    const providerName=uri=>{
      const host=uri.hostname.replace(/^www\./,'');
      if(host==='8ballpool.com'||host.endsWith('.8ballpool.com')||host==='agar.io')return 'Miniclip';
      if(host.endsWith('coolmathgames.com'))return 'Coolmath Games';
      if(host==='poki.com'||host.endsWith('.poki.com'))return 'Poki';
      if(host.endsWith('nytimes.com'))return 'The New York Times Games';
      if(host.endsWith('chess.com'))return 'Chess.com';
      if(host.endsWith('steampowered.com'))return 'Steam';
      return host;
    };
    let selectedGame=null;
    const makeAction=(text,action,extraClass)=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='module-action'+(extraClass?' '+extraClass:'');
      button.dataset[action]='';
      button.textContent=text;
      return button;
    };
    const createPlayerHead=game=>{
      const head=document.createElement('div');
      head.className='arcade-player-head';
      const name=document.createElement('strong');
      name.textContent=game.title;
      head.append(name,makeAction('← games','arcadeReturn','ghost'));
      return head;
    };
    const createOpenLink=(uri,text,extraClass)=>{
      const link=document.createElement('a');
      link.className='module-action'+(extraClass?' '+extraClass:'');
      link.href=uri.href;
      link.target=uri.origin===location.origin?'_self':'_blank';
      link.rel='noopener noreferrer';
      link.textContent=text;
      return link;
    };
    const showGameLinks=game=>{
      if(!game?.href)return;
      let uri;
      try{uri=new URL(game.href)}catch{return}
      if(uri.protocol!=='https:'&&uri.origin!==location.origin)return;
      restoreArcade();
      selectedGame=game;
      emulatorTitle.textContent='select a game · '+game.title;
      emulatorScreen.classList.add('is-playing','is-launcher');
      const main=document.createElement('div');
      main.className='arcade-game-launcher';
      const cover=document.createElement('img');
      cover.className='arcade-game-cover';
      cover.src=game.image;
      cover.addEventListener('error',()=>{cover.src='/assets/arcade/y8-game-placeholder-20261112.svg'},{once:true});
      cover.alt='';
      cover.loading='eager';
      const details=document.createElement('div');
      details.className='arcade-game-details';
      const label=document.createElement('span');
      label.className='arcade-game-provider';
      label.textContent='Hosted by '+providerName(uri);
      const heading=document.createElement('h3');
      heading.textContent=game.title;
      const description=document.createElement('p');
      const steam=uri.hostname==='store.steampowered.com';
      const officialExternal=game.launch==='external';
      const blocked=restrictsEmbed(uri)||officialExternal;
      description.textContent=steam
        ? 'PC release · open the official store listing.'
        :game.provider==='Miniclip'
          ? 'Play on Miniclip’s official web game. Your progress and multiplayer stay with Miniclip.'
          : 'Play on the original provider. This Arcade keeps the game, cover and source together.';
      const actions=document.createElement('div');
      actions.className='arcade-game-launch-actions';
      const gameUrl=game.original?new URL(game.original):uri;
      actions.append(createOpenLink(gameUrl,steam?'View on Steam ↗':game.provider==='Miniclip'?'Play on Miniclip ↗':'Play on official site ↗',''));
      const note=document.createElement('small');
      note.className='arcade-game-notice';
      note.textContent=game.provider||providerName(uri);
      details.append(label,heading,description,actions,note);
      const feature=document.createElement('div');
      feature.className='arcade-game-feature';
      feature.append(cover,details);
      const directory=document.createElement('div');
      directory.className='arcade-game-links';
      const directoryTitle=document.createElement('span');
      directoryTitle.textContent='Choose another game';
      directory.append(directoryTitle);
      const quick=document.createElement('div');
      quick.className='arcade-game-quicklinks';
      gameLibrary.filter(entry=>entry!==game&&entry.category===game.category).slice(0,8).forEach(entry=>{
        const index=gameLibrary.indexOf(entry);
        const button=document.createElement('button');
        button.type='button';
        button.className='arcade-quickgame'+(entry===game?' is-current':'');
        button.dataset.arcadeSelectGame=String(index);
        button.setAttribute('aria-label','Select '+entry.title);
        const img=document.createElement('img');
        img.src=entry.image;
        img.alt='';
        img.loading='lazy';
        const title=document.createElement('span');
        title.textContent=entry.title;
        button.append(img,title);
        quick.append(button);
      });
      directory.append(quick);
      main.append(feature,directory);
      emulatorScreen.replaceChildren(createPlayerHead(game),main);
      emulatorScreen.scrollIntoView({behavior:'smooth',block:'center'});
    };
    const tryEmbedded=()=>{
      if(!selectedGame?.href)return;
      const uri=new URL(selectedGame.href);
      if(uri.protocol!=='https:'&&uri.origin!==location.origin)return showGameLinks(selectedGame);
      const game=selectedGame;
      emulatorScreen.classList.remove('is-launcher');
      emulatorScreen.classList.add('is-embed');
      emulatorScreen.dataset.gameRatio=game.provider==='Y8'?'4:3':'wide';
      emulatorScreen.style.setProperty('--game-ratio',game.ratio||'4 / 3');
      emulatorScreen.style.setProperty('--game-max-width',game.provider==='Y8'?'800px':'100%');
      emulatorScreen.classList.add('is-playing');
      emulatorTitle.textContent=(uri.origin===location.origin?'now playing · ':'web view · ')+game.title;
      const head=createPlayerHead(game);
      const frame=document.createElement('iframe');
      // Keep BIG LWA's own puzzles in compact in-cabinet mode, rather than
      // cropping their full standalone page inside a short external frame.
      const framed=new URL(uri.href);
      if(framed.origin===location.origin){
        if(['/arcade-puzzles.html','/arcade/local.html'].includes(framed.pathname))
          framed.searchParams.set('embed','1');
        framed.searchParams.set('release','20261029-arcade-selector-5');
      }
      frame.src=framed.href;
      frame.tabIndex=0;
      frame.title='Play '+game.title+' in BIG LWA Arcade, hosted by '+providerName(uri);
      frame.loading='eager';
      frame.setAttribute('allow','autoplay; fullscreen; gamepad');
      frame.setAttribute('allowfullscreen','');
      frame.setAttribute('sandbox',game.provider==='Y8'
        ?'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-popups-to-escape-sandbox'
        :'allow-scripts allow-same-origin allow-pointer-lock allow-downloads allow-forms');
      frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
      const deck=document.createElement('div');
      deck.className='arcade-player-deck';
      // The cabinet itself owns a directional pad: pointer buttons always
      // reach same-origin game frames even when iframe focus is unreliable.
      if(framed.origin===location.origin &&
         ['/arcade/local.html','/arcade-puzzles.html'].includes(framed.pathname) &&
         !framed.searchParams.has('external')){
        const pad=document.createElement('div');
        pad.className='arcade-frame-keypad';
        pad.setAttribute('role','group');pad.setAttribute('aria-label','Game movement controls');
        for(const [key,mark] of [['ArrowUp','↑'],['ArrowLeft','←'],['ArrowDown','↓'],['ArrowRight','→']]){
          const control=document.createElement('button');control.type='button';
          control.className='module-action ghost';
          control.textContent=mark;control.setAttribute('aria-label','Move '+key.slice(5).toLowerCase());
          control.addEventListener('click',()=>{
            frame.contentWindow?.postMessage({type:'biglwa-arcade-key',key},location.origin);
            try{frame.focus({preventScroll:true})}catch{}
          });
          pad.append(control);
        }
        deck.append(pad);
      }
      const help=document.createElement('span');
      help.className='arcade-browser-origin';
      help.textContent=uri.origin===location.origin?'BIG LWA · local game':providerName(uri)+' · original website';
      // One clear return control is in the title bar, not duplicated below.
      // The original link remains available without an intrusive warning box.
      deck.append(help,makeAction('↻ Reload','arcadeReload','ghost'),
        createOpenLink(game.original?new URL(game.original):uri,'Open on '+providerName(uri)+' ↗','ghost'),
        makeAction('Fullscreen','arcadeFullscreen','ghost'));
      emulatorScreen.replaceChildren(head,frame,deck);
      frame.addEventListener('error',()=>{
        if(frame.isConnected&&selectedGame===game)showGameLinks(game);
      });
      // Cross-origin frames can fire load on a refusal: don't claim success
      // from the load event or copy the provider's site without permission.
      if(framed.origin===location.origin){
        frame.addEventListener('load',()=>{
          // Arrow keys should control the selected game, not scroll the page.
          try{
            // The focusable board receives keys in the game's own document,
            // including the first arrow after opening the Arcade cabinet.
            const inside=frame.contentWindow?.document;
            const board=inside?.getElementById('grid2048')||inside?.querySelector('canvas[tabindex]');
            if(board)board.focus({preventScroll:true});
            else frame.focus({preventScroll:true});
          }catch{try{frame.focus({preventScroll:true})}catch{}}
        },{once:true});
      }
    };
    // If the Arcade cabinet has focus while its frame is not focused, arrow
    // keys must still reach 2048/Snake instead of scrolling the page.
    // No key forwarding to third-party frames or while typing elsewhere.
    window.addEventListener('keydown',ev=>{
      if(!emulatorScreen.isConnected||!emulatorScreen.classList.contains('is-embed')
         ||workspace.dataset.moduleKey!=='games'
         ||ev.target?.closest?.('input,textarea,[contenteditable="true"]'))return;
      if(ev.ctrlKey||ev.altKey||ev.metaKey)return;
      const key=ev.key,playing=emulatorScreen.querySelector('iframe');
      if(!playing||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d','W','A','S','D'].includes(key))return;
      let origin;
      try{origin=new URL(playing.src).origin}catch{return}
      if(origin!==location.origin)return;
      ev.preventDefault();
      playing.contentWindow?.postMessage({type:'biglwa-arcade-key',key},location.origin);
    },true);
    // First click tries the original page INSIDE the cabinet, even for known
    // restrictive hosts. The browser itself enforces CSP/frame restrictions.
    const playGame=game=>{
      if(!game?.href)return;
      selectedGame=game;
      try{
        const target=new URL(game.href,location.href);
        // Explicitly publisher-listed Y8 games may use the Y8 embed endpoint.
        // Do not turn this into a generic proxy/iframe allowance for other hosts.
        if(game.launch==='embed'){
          if(target.protocol==='https:'&&target.hostname==='www.y8.com'&&
            /^\/embed\/[a-z0-9_-]+$/.test(target.pathname)){
            tryEmbedded();return;
          }
          showGameLinks(game);return;
        }
        if(target.origin!==location.origin || game.launch==='external'){
          showGameLinks(game); // Third-party websites use the honest original-site launcher, not a blank iframe.
          return;
        }
        if(target.protocol==='https:'||target.origin===location.origin){
          tryEmbedded();
          return;
        }
      }catch{}
      showGameLinks(game);
    };
    emulatorScreen.addEventListener('click',async event=>{
      const target=event.target.closest('button');
      if(!target)return;
      if(target.matches('[data-arcade-return]')){selectedGame=null;restoreArcade();return}
      if(target.matches('[data-arcade-reload]')){
        const current=emulatorScreen.querySelector('iframe');
        if(current)current.src=current.src;
        return;
      }
      if(target.matches('[data-arcade-preview]')){if(selectedGame)showGameLinks(selectedGame);return}
      if(target.matches('[data-arcade-local]')){playGame(gameLibrary.find(g=>g.title==='snake'));return}
      if(target.matches('[data-arcade-flash]')){playGame(gameLibrary.find(g=>g.title==='Flash player'));return}
      if(target.matches('[data-arcade-try-embed]')){tryEmbedded();return}
      if(target.matches('[data-arcade-copy]')){
        try{
          await navigator.clipboard.writeText(selectedGame?.href||'');
          const notice=emulatorScreen.querySelector('.arcade-game-notice');
          if(notice)notice.textContent='Game link copied.';
        }catch{
          const notice=emulatorScreen.querySelector('.arcade-game-notice');
          if(notice)notice.textContent='Copy unavailable. Use Open game page ↗ to retrieve the link.';
        }
        return;
      }
      if(target.matches('[data-arcade-select-game]')){
        const game=gameLibrary[Number(target.dataset.arcadeSelectGame)];
        if(game?.internal==='cultureQuiz'){selectedGame=null;openCultureQuiz()}
        else playGame(game);
        return;
      }
      if(target.matches('[data-arcade-fullscreen]')){
        if(document.fullscreenElement===emulatorScreen)document.exitFullscreen().catch(()=>{});
        else emulatorScreen.requestFullscreen().catch(()=>{});
        return;
      }
      if(target.matches('[data-play-culture-quiz]')){selectedGame=null;openCultureQuiz();return}
      if(target.matches('[data-play-external]')){playGame(gameLibrary[Number(target.dataset.playExternal)]);return}
    });
    $$('[data-directory-play]',body).forEach(button=>button.addEventListener('click',()=>playGame(gameLibrary[Number(button.closest('[data-directory-index]').dataset.directoryIndex)])));
    $('[data-close-culture-quiz]',culturePanel).onclick=restoreArcade;
    cultureContent.onclick=event=>{
      const answerButton=event.target.closest('[data-culture-answer]');
      if(answerButton&&!cultureAnswered){
        cultureAnswered=true;
        const item=cultureQuestions[cultureIndex];
        const picked=Number(answerButton.dataset.cultureAnswer);
        const buttons=$$('[data-culture-answer]',cultureContent);
        buttons.forEach((button,index)=>{
          button.disabled=true;
          if(index===item.correct)button.classList.add('correct');
          else if(index===picked)button.classList.add('wrong');
        });
        if(picked===item.correct)cultureScore++;
        const feedback=$('#cultureQuizFeedback',cultureContent);
        feedback.innerHTML=(picked===item.correct?'<strong>Correct.</strong> ':'<strong>Not quite.</strong> ')+esc(item.context)+'<span class="culture-quiz-source">Source: <a href="'+esc(item.url)+'">'+esc(item.source)+' ↗</a></span><button class="module-action" type="button" data-culture-next>'+(cultureIndex+1<cultureQuestions.length?'Next question →':'See score →')+'</button>';
      }
      if(event.target.closest('[data-culture-next]')){cultureIndex++;drawCultureQuestion()}
      if(event.target.closest('[data-culture-replay]')){cultureIndex=0;cultureScore=0;drawCultureQuestion()}
    };

    // Veve directs its game cards to this SAME in-cabinet player, never a separate iframe.
    if(window.__biglwaArcadeRequestListener)window.removeEventListener('biglwa:arcade-request-game',window.__biglwaArcadeRequestListener);
    const handleArcadeRequest=event=>{
      const kind=String(event?.detail?.kind||'').toLowerCase();
      if(!body.contains(emulatorScreen))return;
      if(window.__biglwaArcadeRequestedGame===kind)delete window.__biglwaArcadeRequestedGame;
      if(kind==='culture'){selectedGame=null;openCultureQuiz();return}
      const selected=kind.startsWith('title:')?gameLibrary.find(game=>game.title.toLowerCase()===kind.slice(6)):gameLibrary.find(game=>game.href&&new URL(game.href).searchParams.get('game')===kind);
      if(selected?.internal==='cultureQuiz'){selectedGame=null;openCultureQuiz();return}
      if(selected)playGame(selected);
    };
    window.__biglwaArcadeRequestListener=handleArcadeRequest;
    window.addEventListener('biglwa:arcade-request-game',handleArcadeRequest);
    if(window.__biglwaArcadeRequestedGame){
      const pending=window.__biglwaArcadeRequestedGame;
      delete window.__biglwaArcadeRequestedGame;
      handleArcadeRequest({detail:{kind:pending}});
    }
    const form=$('#gameSuggestForm',body);
    const gameLinkInput=$('[name="gameLink"]',form);
    const imageLinkInput=$('[name="imageLink"]',form);
    const gameFileInput=$('[name="gameFile"]',form);
    const imageFileInput=$('[name="imageFile"]',form);
    const imagePreview=$('#gameSuggestImagePreview',body);
    const status=$('#gameSuggestStatus',body);
    let previewObjectUrl='';
    const clearPreviewObjectUrl=()=>{if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=''}};
    const updateImagePreview=()=>{
      clearPreviewObjectUrl();
      const file=imageFileInput.files&&imageFileInput.files[0];
      const value=imageLinkInput.value.trim();
      if(file){previewObjectUrl=URL.createObjectURL(file);imagePreview.src=previewObjectUrl;imagePreview.hidden=false}
      else if(/^https?:\/\//i.test(value)){imagePreview.src=value;imagePreview.hidden=false}
      else{imagePreview.hidden=true;imagePreview.removeAttribute('src')}
    };
    imageFileInput.onchange=updateImagePreview;
    imageLinkInput.oninput=updateImagePreview;
    imagePreview.onerror=()=>{imagePreview.hidden=true;imagePreview.removeAttribute('src');status.textContent='Cover preview unavailable. The image link or upload can still be saved.'};
    const isWebUrl=value=>{try{return ['http:','https:'].includes(new URL(value).protocol)}catch(_){return false}};
    const openSuggestionsDatabase=()=>new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('Browser storage is unavailable'));return}
      const request=indexedDB.open('biglwaGameSuggestionsDB',1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('suggestions'))db.createObjectStore('suggestions',{keyPath:'id',autoIncrement:true})};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('Could not open browser storage'));
      request.onblocked=()=>reject(new Error('Browser storage is busy; try again in a moment'));
    });
    form.onsubmit=async event=>{
      event.preventDefault();
      const data=new FormData(form);
      const title=String(data.get('title')||'').trim();
      const gameLink=String(data.get('gameLink')||'').trim();
      const imageLink=String(data.get('imageLink')||'').trim();
      const gameFile=gameFileInput.files&&gameFileInput.files[0]||null;
      const imageFile=imageFileInput.files&&imageFileInput.files[0]||null;
      const allowedGameFile=gameFile&&/\.(html?|zip|swf)$/i.test(gameFile.name);
      if(gameLink&&!isWebUrl(gameLink)){status.textContent='Use a complete http or https game link.';return}
      if(!gameLink&&!gameFile){status.textContent='Add a game link or choose a game file.';return}
      if(gameFile&&!allowedGameFile){status.textContent='Choose an HTML, ZIP, or SWF game file.';return}
      if(imageLink&&!isWebUrl(imageLink)){status.textContent='Use a complete http or https image link.';return}
      if(!imageLink&&!imageFile){status.textContent='Add an image link or choose an image file.';return}
      if(imageFile&&!imageFile.type.startsWith('image/')){status.textContent='Choose a supported image file.';return}
      status.className='module-status';status.textContent='Saving in this browser…';
      const submitButton=$('button[type="submit"]',form);submitButton.disabled=true;
      let db;
      try{
        db=await openSuggestionsDatabase();
        await new Promise((resolve,reject)=>{
          const transaction=db.transaction('suggestions','readwrite');
          transaction.objectStore('suggestions').add({title,gameLink,imageLink,gameFile,imageFile,createdAt:new Date().toISOString()});
          transaction.oncomplete=resolve;
          transaction.onerror=()=>reject(transaction.error||new Error('Could not save suggestion'));
          transaction.onabort=()=>reject(transaction.error||new Error('Could not save suggestion'));
        });
        status.className='module-status ok';
        status.textContent='Saved on this browser for review.';
        form.reset();updateImagePreview();
      }catch(error){
        status.className='module-status';
        status.textContent=error&&error.name==='QuotaExceededError'?'Browser storage is full. Remove some saved site data and try again.':'Could not save here. Check browser storage settings and try again.';
      }finally{
        if(db)db.close();
        submitButton.disabled=false;
      }
    };
  }

  const dykQuestions=[
    {q:'Which borough is widely recognized as the birthplace of hip-hop culture in the 1970s?',a:['The Bronx','Queens','Brooklyn','Manhattan'],correct:0,context:'Hip-hop developed through block parties, DJs, MCs, breaking, and graffiti culture in the Bronx during the 1970s.',source:'Smithsonian — Hip-Hop History',url:'https://nmaahc.si.edu/explore/stories/hip-hop-history'},
    {q:'The Haitian Revolution began in which year?',a:['1776','1789','1791','1804'],correct:2,context:'The uprising that began in 1791 became the Haitian Revolution; Haiti declared independence in 1804.',source:'Encyclopaedia Britannica — Haitian Revolution',url:'https://www.britannica.com/topic/Haitian-Revolution'},
    {q:'In ballroom culture, what is a “house” best understood as?',a:['Only a venue','A chosen-family and competitive collective','A record label','A dance step'],correct:1,context:'Houses have functioned as chosen families, support systems, and competitive units within ballroom communities.',source:'National Museum of African American History and Culture — Ballroom',url:'https://nmaahc.si.edu/'},
    {q:'Which practice best helps an archive preserve meaning rather than just objects?',a:['Removing dates','Keeping provenance and context','Sorting only by popularity','Deleting conflicting accounts'],correct:1,context:'Provenance, source information, dates, and surrounding context help future readers understand what an object meant and where it came from.',source:'Society of American Archivists — archival principles',url:'https://www2.archivists.org/'}
  ];
  function renderLearn(){
    let index=Number(localStorage.getItem('biglwaDYKIndex')||0)%dykQuestions.length;let score=Number(localStorage.getItem('biglwaDYKScore')||0);let answered=false;
    const draw=()=>{const item=dykQuestions[index];body.innerHTML=heading('learn')+`<div class="dyk-game"><section class="dyk-card"><div><span class="dyk-kicker">Card ${index+1} of ${dykQuestions.length}</span><div class="dyk-question">${esc(item.q)}</div><div class="dyk-options">${item.a.map((x,i)=>`<button class="dyk-option" type="button" data-dyk-answer="${i}">${esc(x)}</button>`).join('')}</div><div class="dyk-source" id="dykContext">Choose an answer to reveal the context and source.</div></div><div class="module-actions"><button class="module-action" id="dykNext" type="button" disabled>Next card →</button><button class="module-action ghost" id="dykReset" type="button">Reset score</button></div></section><aside class="module-card dyk-side"><h2>Score</h2><div class="dyk-score">${score}</div><small>Correct answers in this run. This is meant to teach, not punish a wrong guess.</small></aside></div>`;
      $$('.dyk-option',body).forEach(btn=>btn.onclick=()=>{if(answered)return;answered=true;const choice=Number(btn.dataset.dykAnswer),ok=choice===item.correct;$$('.dyk-option',body).forEach((b,i)=>{b.disabled=true;if(i===item.correct)b.classList.add('correct')});if(!ok)btn.classList.add('wrong');if(ok){score++;localStorage.setItem('biglwaDYKScore',score)}$('#dykContext',body).innerHTML=`${esc(item.context)} <a href="${item.url}" target="_blank" rel="noopener">${esc(item.source)} ↗</a>`;$('#dykNext',body).disabled=false;$('.dyk-score',body).textContent=score});
      $('#dykNext',body).onclick=()=>{index=(index+1)%dykQuestions.length;localStorage.setItem('biglwaDYKIndex',index);answered=false;draw()}; $('#dykReset',body).onclick=()=>{score=0;localStorage.setItem('biglwaDYKScore','0');answered=false;draw()};
    };draw();
  }

  function archiveStateFor(item){
    const raw=String(item?.archiveState||"").toLowerCase();
    if(raw==="pending_delete" || String(item?.state||"").toLowerCase()==="pending_delete") return "pending_delete";
    if(raw==="archived" || String(item?.state||"").toLowerCase()==="archived") return "archived";
    if(raw==="collective" || String(item?.state||"").toLowerCase()==="saved" || String(item?.state||"").toLowerCase()==="approved") return "collective";
    return raw || "saved";
  }
  function deletionCountdownText(value){
    const ms=typeof value?.toMillis==="function" ? value.toMillis() : (value instanceof Date ? value.getTime() : Date.parse(value||""));
    if(!Number.isFinite(ms)) return "30 days until deletion";
    const days=Math.max(0,Math.ceil((ms-Date.now())/86400000));
    return days+" day"+(days===1?"":"s")+" until deletion";
  }
  function archiveSourceTheme(source){
    return ({
      instagram:{rim:"#f36b21",glow:"#ffad52",hot:"#bd430b"},
      tiktok:{rim:"#772dcc",glow:"#b77cff",hot:"#4a187f"},
      facebook:{rim:"#1658be",glow:"#5aa0ff"},
      pinterest:{rim:"#e60023",glow:"#ff5269",hot:"#ae0026"},
      youtube:{rim:"#fff1ec",glow:"#e66e7e",hot:"#d44b67"},
      snapchat:{rim:"#ffda00",glow:"#ffe780",hot:"#b39700"},
      tumblr:{rim:"#1b304b",glow:"#5a7897",hot:"#0c172c"},
      x:{rim:"#0e0e0e",glow:"#666666",hot:"#161616"},
      twitter:{rim:"#0e0e0e",glow:"#666666",hot:"#161616"},
      soundcloud:{rim:"#ff5500",glow:"#ffb13b",hot:"#c93f00"}
    })[String(source||"").toLowerCase()]||{rim:"#a52a0c",glow:"#d95f6d"};
  }
  /* A saved card should sit under the app it actually came from. Orbit imports already
     carry a source, but links pasted into Studio, older records, and hand-added embeds can
     arrive with a blank or generic source. The link itself still names the app, so the host
     is the fallback that keeps an Instagram embed in Instagram instead of leaving it on the
     All shelf only. */
  const ARCHIVE_GENERIC_SOURCES=new Set(['','unknown','other','link','links','import','imported']);
  const ARCHIVE_SOURCE_LABELS={instagram:'Instagram',tiktok:'TikTok',snapchat:'Snapchat',
    pinterest:'Pinterest',facebook:'Facebook',youtube:'YouTube',tumblr:'Tumblr',x:'X',
    twitter:'X',soundcloud:'SoundCloud',google:'Google',biglwa:'Big LWA',studio:'Studio'};
  function archiveSourceFromHost(value){
    let host='';
    try{host=new URL(String(value||''),location.origin).hostname.replace(/^www\./i,'').toLowerCase()}catch{return ''}
    if(/^(?:[a-z0-9-]+\.)*instagram\.com$/.test(host))return 'instagram';
    if(/^(?:[a-z0-9-]+\.)*tiktok\.com$/.test(host))return 'tiktok';
    if(host==='pin.it'||/^(?:[a-z0-9-]+\.)*pinterest\.[a-z.]+$/.test(host))return 'pinterest';
    if(/^(?:[a-z0-9-]+\.)*snapchat\.com$/.test(host))return 'snapchat';
    if(/^(?:[a-z0-9-]+\.)*facebook\.com$/.test(host)||host==='fb.com'||host==='fb.watch')return 'facebook';
    if(/^(?:[a-z0-9-]+\.)*youtube\.com$/.test(host)||host==='youtu.be')return 'youtube';
    if(/^(?:[a-z0-9-]+\.)*tumblr\.com$/.test(host))return 'tumblr';
    if(/^(?:[a-z0-9-]+\.)*(?:x|twitter)\.com$/.test(host))return 'x';
    if(/^(?:[a-z0-9-]+\.)*soundcloud\.com$/.test(host))return 'soundcloud';
    if(/^(?:[a-z0-9-]+\.)*google\.[a-z.]+$/.test(host))return 'google';
    return '';
  }
  function archiveItemSource(item){
    const raw=String(item?.source||'').trim().toLowerCase();
    const value=raw==='twitter'?'x':raw;
    if(value&&!ARCHIVE_GENERIC_SOURCES.has(value))return value;
    const links=[item?.sourceUrl,item?.url,item?.permalink,item?.link,item?.originalUrl,item?.postUrl];
    for(const link of links){
      const detected=archiveSourceFromHost(link);
      if(detected)return detected;
    }
    return 'instagram';
  }
  function archiveSourceLabel(source){
    const key=String(source||'').toLowerCase();
    return ARCHIVE_SOURCE_LABELS[key]||key;
  }
  function archiveSourceRim(source){return archiveSourceTheme(source).rim}
  function archiveSourceShadow(source){
    const key=String(source||"").toLowerCase(),t=archiveSourceTheme(key);
    if(key==="youtube") return "0 0 0 2px "+t.rim+",3px 3px 0 "+t.glow+",0 13px 28px -16px "+t.rim;
    if(key==="instagram") return "3px 3px 0 "+t.rim+",-2px 9px 22px -15px "+t.glow+",8px 14px 26px -18px "+t.hot;
    if(key==="tiktok") return "3px 3px 0 "+t.rim+",-2px 8px 20px -14px "+t.glow+",8px 13px 24px -16px "+t.hot;
    if(t.hot) return "3px 3px 0 "+t.rim+",0 12px 25px -16px "+t.glow+",0 0 18px -12px "+t.hot;
    return "3px 3px 0 "+t.rim+",0 12px 25px -16px "+t.glow;
  }
  function archiveMediaPieces(item){
    const validImage=url=>{
      if(typeof url!=='string'||!url.trim())return false;
      try{
        const parsed=new URL(url,location.origin);
        if(!['http:','https:'].includes(parsed.protocol))return false;
        if(/(^|\.)pinterest\.com$/.test(parsed.hostname)&&/^\/(pin|ideas|search)\b/.test(parsed.pathname))return false;
        return true;
      }catch{return false}
    };
    const fromPieces=Array.isArray(item.mediaItems)?item.mediaItems
      .filter(piece=>piece&&(validImage(piece.url)||validImage(piece.thumbnailUrl)))
      .map(piece=>({...piece,url:validImage(piece.url)?piece.url:piece.thumbnailUrl,
        thumbnailUrl:validImage(piece.thumbnailUrl)?piece.thumbnailUrl:''})):[];
    if(fromPieces.length)return fromPieces;
    const fromUrls=Array.isArray(item.imageUrls)?item.imageUrls.filter(validImage):[];
    if(fromUrls.length)return fromUrls.map((url,i)=>({
      index:i,url,thumbnailUrl:url,mediaType:item.mediaType||"IMAGE"
    }));
    if(validImage(item.imageUrl))return [{index:0,url:item.imageUrl,thumbnailUrl:item.imageUrl,mediaType:item.mediaType||"IMAGE"}];
    const img=item?.media?.images||item?.images||{};
    const candidates=[img['600x'],img.originals,img['237x'],item?.image_url,item?.thumbnail_url];
    for(const entry of candidates){
      const src=typeof entry==='string'?entry:entry?.url;
      if(validImage(src))return [{index:0,url:src,thumbnailUrl:src,mediaType:'IMAGE'}];
    }
    return [];
  }
  function archivePieceMarkup(piece,index,total,cardIndex){
    const link=piece.url;
    const isVideo=String(piece.mediaType||'').toUpperCase()==='VIDEO'||/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(link);
    const visual=isVideo
      ? '<video src="'+esc(link)+'" poster="'+esc(piece.thumbnailUrl||'')+'" muted playsinline preload="none" controls></video>'
      : '<img src="'+esc(link)+'"'+(piece.thumbnailUrl&&piece.thumbnailUrl!==link?' data-archive-fallback="'+esc(piece.thumbnailUrl)+'"':'')+' alt="Archive item '+cardIndex+(total>1?' '+(index+1):'')+'" loading="lazy" decoding="async">';
    return '<div class="instagram-archive-piece">'+visual+'</div>';
  }

  function archiveOpenImage(url){
    if(!url)return;
    try{window.open(url,"_blank","noopener,noreferrer");}catch{}
  }

  const PIECES_PER_CARD=4;
  /* Two cards can be the same picture reached twice: the same photo saved to the wall and
   also held in the Archive, or one carousel that arrived on two days. Sorting them together
   and saying how many are involved makes the repeats visible straight away, instead of a
   reader spotting them by eye across a wall of near-identical cards. */
  function archiveFingerprint(item){
    const pieces=Array.isArray(item.mediaItems)&&item.mediaItems.length
      ? item.mediaItems.map(piece=>String(piece?.url||''))
      : (Array.isArray(item.imageUrls)?item.imageUrls:[]);
    const first=(pieces.find(Boolean)||String(item.imageUrl||'')).split('?')[0];
    const caption=String(item.caption||'').trim().toLowerCase().slice(0,80);
    return (caption?'c:'+caption:'|')+'|'+(first?first.split('/').pop():String(item.sourcePostId||item.id));
  }
  function archiveGroups(items){
    const order=[];
    const groups=new Map();
    /* Sorted by source so the wall reads as source blocks rather than a mixed shelf. */
    [...items.keys()].sort((a,b)=>{
      const sa=archiveItemSource(items[a]), sb=archiveItemSource(items[b]);
      if(sa!==sb)return sa<sb?-1:1;
      return (items[b].sourceCreatedAtMs||0)-(items[a].sourceCreatedAtMs||0);
    }).forEach(index=>{
      const key=archiveFingerprint(items[index]);
      if(!groups.has(key)){groups.set(key,[]);order.push(key)}
      groups.get(key).push(index);
    });
    return {order,groups,sorted:order.flatMap(key=>groups.get(key))};
  }
    function groupCards(cardList,items,grouped,hideDupes){
    // Platform chips already filter the wall; a second layer of collapsible
    // source groups hides cards and wastes horizontal space. Keep the original
    // source-aware sorting and fingerprint-based duplicate control, but render
    // one flat, responsive gallery with each card's own platform rim.
    const visible=grouped.order.flatMap(fingerprint=>{
      const indexes=grouped.groups.get(fingerprint)||[];
      return hideDupes?indexes.slice(0,1):indexes;
    });
    return visible.map(index=>cardList[index]).join('');
  }

  function renderArchive(){
    const orbit=window.__biglwaInstagramOrbit;
    const postsApi=window.__biglwaOrbitPosts;
    const previewMode=document.documentElement.classList.contains('biglwa-preview-mode');
    const previewUsername=(()=>{try{return decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g,''))}catch{return ''}})();
    let archiveMedia=[];
    let archiveOwnerUid='';
    let archiveCursor=null;
    let archiveHasMore=false;
    let archiveInitialized=false;
    let archiveLoading=false;
    const FILTER_KEY='biglwaArchiveFilters';
    const sourceNameOf=item=>archiveItemSource(item);
    const readFilters=()=>{let f={sources:[],hideDupes:false};try{f={sources:[],hideDupes:false,...JSON.parse(localStorage.getItem(FILTER_KEY)||'null')}}catch{}if(!Array.isArray(f.sources))f.sources=[];if(f.sources.length>1)f.sources=[];f.sources=f.sources.filter(k=>k&&k!=='all');return f};
    const saveFilters=f=>{try{localStorage.setItem(FILTER_KEY,JSON.stringify(f))}catch{}};

    const loadInitial=async()=>{
      archiveOwnerUid=previewMode?'':String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
      const rows=previewMode
        ? await window.BigLWAUserDirectory?.loadArchiveForUsername?.(previewUsername)||[]
        : await postsApi?.loadArchive?.();
      archiveMedia=Array.isArray(rows)?rows:[];
      archiveCursor=rows?.nextCursor||null;
      archiveHasMore=Boolean(rows?.hasMore);
      archiveInitialized=true;
    };

    const loadMore=async()=>{
      if(previewMode||archiveLoading||!archiveHasMore||!archiveCursor)return;
      archiveLoading=true;
      const button=$('#archiveLoadMore',body),status=$('#archiveInstagramStatus',body);
      if(button)button.disabled=true;
      if(status)status.textContent='Loading older Archive photos…';
      try{
        const rows=await postsApi?.loadArchive?.(undefined,48,archiveCursor);
        const next=Array.isArray(rows)?rows:[];
        archiveMedia=archiveMedia.concat(next);
        archiveCursor=rows?.nextCursor||null;
        archiveHasMore=Boolean(rows?.hasMore);
        await draw();
      }catch(error){
        if(status)status.textContent=error?.message||'Older Archive photos could not be loaded.';
      }finally{
        archiveLoading=false;
      }
    };

    const draw=async()=>{
      const owner=!previewMode;
      // Do not capture archiveMedia before loadInitial() resolves. The first
      // render previously kept the pre-fetch [] and falsely showed an empty wall.
      let settings={visibility:'private',friends:[]},profile=orbit?.state?.profile||{},status='';
      try{
            if(owner){
          settings=await postsApi?.getArchiveSettings?.()||settings;
          if(!archiveInitialized) await loadInitial();
          profile=orbit?.state?.profile||profile;
        }else{
          const publicProfile=await window.BigLWAUserDirectory?.loadPublicProfile?.(previewUsername);
          settings={visibility:publicProfile?.archiveVisibility||'private',friends:[]};
          profile=publicProfile||profile;
          if(settings.visibility!=='friends'){
            body.innerHTML=heading('archive')+'<div class="module-grid"><section class="module-card wide"><h2>Archive</h2><p>This Archive is private. The owner has not made it viewable to friends.</p></section></div>';
            return;
          }
          if(!archiveInitialized) await loadInitial();
          if(!archiveMedia.length)status='This friend has not shared any archived content yet.';
        }
      }catch(error){
        console.error('BIGLWA Archive:',error);
        status=error?.message||'The Archive could not be loaded.';
      }

    const media=archiveMedia;
    const username=profile.username||profile.name||previewUsername||'BIGLWA member';
      const filters=readFilters();
      const seenSources=[...new Set(media.map(sourceNameOf))];
      /* Snapchat is a first-class source even before the first Spotlight lands, so the row
         always offers it next to All. Every other app appears on its own as soon as a card
         from that app is saved. */
      const pinnedSources=['instagram','tiktok','snapchat'];
      const union=[...new Set([...pinnedSources,...seenSources,...filters.sources])].sort((a,b)=>{
        const order=['instagram','tiktok','snapchat','pinterest','facebook','youtube','tumblr','x','soundcloud','google','biglwa','studio'];
        const ai=order.indexOf(a),bi=order.indexOf(b);
        return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b);
      });
      const allowed=new Set(filters.sources);
      const filtering=filters.sources.length>0;
      const mediaShown=filtering?media.filter(item=>allowed.has(sourceNameOf(item))):media;
      const hideDupes=filters.hideDupes;
      const cardList=mediaShown.map((item,index)=>{
        const pieces=archiveMediaPieces(item);
        const first=pieces[0]?.url||'';
        const caption=String(item.caption||'').trim();
        const date=item.sourceCreatedAt?new Date(item.sourceCreatedAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Archive';
        const state=archiveStateFor(item);
        const posted=state==='collective';
        const pending=state==='pending_delete';
        const archived=state==='archived';
        /* Every source is kept in the Archive, and each card keeps its own rim so a TikTok
           card or a Facebook card can be told from an Instagram one at a glance. A card that
           is live keeps its colour and appears on the Collective Feed; one switched off greys
           its picture and stays here only. */
        const source=sourceNameOf(item);
        const themes={
          instagram:{rim:'#f36b21',shadow:'3px 3px 0 #f36b21,7px 7px 0 -2px #ffad52,0 14px 28px -13px #bd430b'},
          pinterest:{rim:'#e60023',shadow:'3px 3px 0 #e60023,6px 6px 0 -2px #ff5269,0 14px 26px -14px #ae0026'},
          tiktok:{rim:'#772dcc',shadow:'3px 3px 0 #772dcc,7px 7px 0 -2px #b77cff,0 14px 28px -13px #4a187f'},
          facebook:{rim:'#1658be',shadow:'3px 3px 0 #1658be,0 12px 25px -16px #5aa0ff'},
          youtube:{rim:'#fff1ec',shadow:'0 0 0 2px #e66e7e,3px 3px 0 #fff1ec,0 13px 28px -16px #d44b67'},
          snapchat:{rim:'#ffda00',shadow:'3px 3px 0 #ffda00,6px 6px 0 -2px #ffe780'},
          tumblr:{rim:'#1b304b',shadow:'3px 3px 0 #1b304b,6px 6px 0 -2px #5a7897'},
          x:{rim:'#0e0e0e',shadow:'3px 3px 0 #0e0e0e,6px 6px 0 -2px #666'},
          twitter:{rim:'#0e0e0e',shadow:'3px 3px 0 #0e0e0e,6px 6px 0 -2px #666'},
          soundcloud:{rim:'#ff5500',shadow:'3px 3px 0 #ff5500,0 12px 25px -16px #ffb13b'},
          google:{rim:'#4285f4',shadow:'3px 3px 0 #4285f4,0 12px 25px -16px #34a853'}
        };
        const visualTheme=themes[source]||{rim:'#a52a0c',shadow:'3px 3px 0 #a52a0c'};
        const rim=visualTheme.rim;
        // Like Collective Feed, show ONE media frame per post—not a long tower.
        // Carousel buttons cycle through every item without growing the card.
        const visualPieces=pieces.length?archivePieceMarkup(pieces[0],0,pieces.length,index+1):'';
        const carouselControls=pieces.length>1
          ? '<div class="archive-carousel-actions"><button type="button" data-archive-step="-1" aria-label="Previous photo">‹</button><button type="button" data-archive-step="1" aria-label="Next photo">›</button></div>'+
            '<div class="archive-carousel-dots" role="group" aria-label="Carousel positions">'+
             pieces.slice(0,12).map((_,n)=>'<button type="button" data-archive-index="'+n+'" class="archive-carousel-dot'+(n===0?' is-active':'')+'" aria-current="'+(n===0?'true':'false')+'" aria-label="Show photo '+(n+1)+' of '+pieces.length+'"></button>').join('')+
            '</div>'
          : '';
        const liveSwitch=pending
          ? '<div class="archive-live is-locked"><span class="archive-live-track" aria-hidden="true"><i></i></span><b>Deleting soon</b></div>'
          : owner
            ? '<label class="archive-live" data-archive-live="'+esc(item.id)+'">'
              +'<input type="checkbox" data-archive-live-input="'+esc(item.id)+'"'+(posted?' checked':'')+'>'
              +'<span class="archive-live-track" aria-hidden="true"><i></i></span>'
              +'<b>'+(posted?'Live':'Off')+'</b>'
              
              +'</label>'
            : '<div class="archive-live is-locked"><span class="archive-live-track" aria-hidden="true"><i></i></span><b>'+(posted?'Live':'Not live')+'</b></div>';
        const statusLine=posted
          ? '<small class="archive-state-line">Live · on the Collective Feed</small>'
          : archived
            ? '<small class="archive-state-line">Not live · kept here only</small>'
            : '';
        const actions=owner
          ? '<div class="archive-browser-actions biglwa-feed-lights" aria-label="Archive window controls">'+
             '<button type="button" data-archive-delete data-archive-light="delete" aria-label="Remove this post" title="Remove post (30-day recovery)"></button>'+
             '<button type="button" data-archive-light="archive" aria-label="'+(posted?'Take off Collective Feed':'Publish to Collective Feed')+'" title="'+(posted?'Archive post':'Publish post')+'"></button>'+
             '<button type="button" data-archive-enlarge data-archive-light="enlarge" aria-label="Enlarge image" title="Enlarge image"></button>'+
            '</div>'
          : '';
        const pendingMeta=pending
          ? '<div class="archive-pending-note">⚠ '+esc(deletionCountdownText(item.deletionAt))+
            (owner?' <button type="button" class="archive-restore-post" data-archive-restore="'+esc(item.id)+'" aria-label="Restore this deleted post">Restore post</button>':'')+
            '</div>'
          : '';
        // The card is ONE clipped photograph, with tiny controls and metadata
        // inside its bounds. There is no separate blank title bar or white footer.
        return '<article class="instagram-archive-card '+(posted?'is-live':'is-off')+' is-'+esc(state.replace(/_/g,'-'))+' archive-src-'+esc(source)+'" style="--feed-card-rim:'+rim+';--feed-card-shadow:'+visualTheme.shadow+'" data-archive-id="'+esc(item.id)+'" data-post-id="'+esc(item.id)+'" data-archive-url="'+esc(first)+'">'+
          '<div class="instagram-archive-media">'+
            (visualPieces||'<div class="biglwa-pin-empty"><small>Image unavailable · original link may have expired</small></div>')+
            carouselControls+actions+
            '<div class="archive-card-overlay">'+
              '<div class="archive-media-meta"><span>'+esc(date)+'</span><small>'+esc(caption||'@'+username)+'</small>'+statusLine+'</div>'+
              liveSwitch+
            '</div>'+
            pendingMeta+
          '</div>'+
        '</article>';
      });
    const grouped=archiveGroups(mediaShown);
      const cards=groupCards(cardList,mediaShown,grouped,hideDupes);

      const count=mediaShown.length;
      const visibility=owner
        ? '<section class="module-card wide archive-visibility-card"><h2>Archive visibility</h2><p>Your Archive is private to you by default. Friends can only see it when you turn this on and add their BIGLWA username.</p>'+
          '<div class="archive-visibility-row"><label><span>Who can view this Archive?</span><select class="module-select" id="archiveVisibility"><option value="private" '+(settings.visibility==='private'?'selected':'')+'>Only me</option><option value="friends" '+(settings.visibility==='friends'?'selected':'')+'>Friends</option></select></label></div>'+
          '<div class="archive-friend-add"><input class="module-input" id="archiveFriendUsername" placeholder="@username"><button class="module-action" id="archiveAddFriend" type="button">Add friend</button><button class="module-action ghost" id="archiveRemoveFriend" type="button">Remove</button></div>'+
          '<div class="module-status" id="archiveFriendStatus">'+(settings.visibility==='friends'?(settings.friends?.length||0)+' friend access slot(s) enabled.':'Archive is private.')+'</div></section>'
        : '';

      body.innerHTML=heading('archive',count?count+' card'+(count===1?'':'s')+' stored':'')+
        '<div class="module-grid">'+
        '<section class="module-card wide archive-wall-shell">'+
          '<div class="archive-toolbar" role="group" aria-label="Archive management and platform filters">'+
    (owner?'<div class="archive-toolbar-actions"><button class="module-action ghost" id="archiveConnections" type="button">Manage connections</button><button class="module-action" id="archiveRefreshInstagram" type="button">Import / refresh</button></div>'+
          '<div class="archive-filter-bar" id="archiveFilterBar" role="group" aria-label="Choose platform">'+
            '<button type="button" class="archive-filter-chip '+(!filtering?'is-on':'')+'" data-archive-source-filter="all" aria-pressed="'+(!filtering?'true':'false')+'">All</button>'+
            union.map(k=>'<button type="button" class="archive-filter-chip '+(allowed.has(k)?'is-on':'')+'" data-archive-source-filter="'+esc(k)+'" aria-pressed="'+(allowed.has(k)?'true':'false')+'">'+esc(archiveSourceLabel(k))+'</button>').join('')+
            '<label class="archive-dupes"><input type="checkbox" id="archiveHideDupes"'+(hideDupes?' checked':'')+'><span>Hide duplicates</span></label></div>'+
          '':'')+
          '</div>'+
          '<div class="module-status" id="archiveInstagramStatus">'+esc(status||(owner?(media.length?'Imported cards are saved to your account.':'Connect Instagram or Pinterest in Orbit, then refresh imports.'):'Shared with friends.'))+'</div>'+
          (cards?'<div class="archive-page-list">'+cards+'</div>':'<div class="archive-empty">'+(media.length&&!mediaShown.length?'No cards match the filters you chose.':'No media has been imported yet.')+'</div>')+
          (owner&&archiveHasMore?'<div class="module-actions" style="justify-content:center;margin-top:18px"><button class="module-action ghost" id="archiveLoadMore" type="button">Load older photos</button></div>':'')+
        '</section>'+visibility+'</div>';
      if(owner&&window.BigLWAViews?.archivedGroups){
        const shelf=document.createElement('section');shelf.className='module-card wide studio-archive-shelf';
        const titleNode=document.createElement('h2');titleNode.textContent='Studio Archive';shelf.append(titleNode);
        const intro=document.createElement('p');intro.textContent='Folders and portfolios moved out of Studio stay here until you restore or permanently delete them.';shelf.append(intro);
        const statusNode=document.createElement('small');statusNode.className='studio-archive-status';statusNode.setAttribute('role','status');shelf.append(statusNode);
        const list=document.createElement('div');list.className='studio-archive-list';
        const archived=window.BigLWAViews.archivedGroups();
        if(!archived.length){const empty=document.createElement('p');empty.className='studio-archive-empty';empty.textContent='Nothing in Studio Archive yet.';list.append(empty);}
        for(const record of archived){
          const row=document.createElement('article');row.className='studio-archive-row';
          const copy=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small');
          name.textContent=record.name;meta.textContent=(record.kind==='portfolio'?'Portfolio':'Folder')+' · '+record.items+' saved item(s)'+(record.pages?' · '+record.pages+' page(s)':'');copy.append(name,meta);
          const actions=document.createElement('div');actions.className='studio-archive-actions';
          const restore=document.createElement('button');restore.type='button';restore.className='module-action';restore.textContent='Restore to Studio';
          restore.addEventListener('click',async()=>{restore.disabled=true;try{if(!window.BigLWAViews.restoreArchived(record.id))throw Error('This item could not be restored.');await draw();}catch(error){statusNode.textContent=error?.message||'Restore failed.';restore.disabled=false}});
          const remove=document.createElement('button');remove.type='button';remove.className='module-action ghost';remove.textContent='Delete permanently';
          remove.addEventListener('click',async()=>{if(!window.confirm('Permanently delete '+record.name+' and its saved media? This cannot be undone.'))return;remove.disabled=true;try{await window.BigLWAViews.deleteArchived(record.id);await draw();}catch(error){statusNode.textContent=error?.message||'Permanent deletion failed.';remove.disabled=false}});
          actions.append(restore,remove);row.append(copy,actions);list.append(row);
        }
        shelf.append(list);body.querySelector('.module-grid')?.append(shelf);
      }

    // Both owners and approved friends can browse carousel cards. Old media
    // URLs get a second chance via their saved thumbnail when an image fails.
    const wall=$('.archive-page-list',body);
    // Derive the image's natural proportions on load, clamped to avoid a
    // panoramic thumbnail swallowing the whole grid. Carousel slides update too.
    const fitArchivePhoto=media=>{
      if(!(media instanceof HTMLElement))return;
      const w=media.naturalWidth||media.videoWidth||0,h=media.naturalHeight||media.videoHeight||0;
      if(!w||!h)return;
      const ratio=Math.max(.65,Math.min(1.55,w/h));
      media.closest('.instagram-archive-piece')?.style.setProperty('--archive-photo-ratio',String(ratio));
    };
    wall?.addEventListener('load',event=>{
      if(event.target.matches?.('.instagram-archive-piece img'))fitArchivePhoto(event.target);
    },true);
    wall?.addEventListener('loadedmetadata',event=>{
      if(event.target.matches?.('.instagram-archive-piece video'))fitArchivePhoto(event.target);
    },true);
    wall?.querySelectorAll('.instagram-archive-piece img').forEach(img=>{if(img.complete)fitArchivePhoto(img)});
    wall?.addEventListener('error',event=>{
      const image=event.target.closest?.('img[data-archive-fallback]');
      if(!image)return;
      const fallback=image.dataset.archiveFallback;
      image.removeAttribute('data-archive-fallback');
      if(fallback)image.src=fallback;
    },true);
    wall?.addEventListener('click',event=>{
      const arrow=event.target.closest('[data-archive-step]');
      const dot=event.target.closest('[data-archive-index]');
      if(!arrow&&!dot)return;
      event.preventDefault();event.stopPropagation();
      const card=(arrow||dot).closest('[data-archive-id]');
      if(!card)return;
      const item=mediaShown.find(row=>String(row.id)===String(card.dataset.archiveId));
      if(!item)return;
      const pieces=archiveMediaPieces(item);
      if(pieces.length<2)return;
      const index=dot?Number(dot.dataset.archiveIndex)
        :(Number(card.dataset.archiveSlide||0)+Number(arrow.dataset.archiveStep)+pieces.length)%pieces.length;
      card.dataset.archiveSlide=String(index);
      card.querySelectorAll('[data-archive-index]').forEach(button=>{
        const active=Number(button.dataset.archiveIndex)===index;
        button.classList.toggle('is-active',active);
        button.setAttribute('aria-current',active?'true':'false');
      });
      card.dataset.archiveUrl=pieces[index].url;
      const frame=card.querySelector('.instagram-archive-piece');
      if(frame)frame.outerHTML=archivePieceMarkup(pieces[index],index,pieces.length,1);
    });
    if(owner){
        $('#archiveConnections',body)?.addEventListener('click',()=>openConnectionsPopup());
        const filterBar=$('#archiveFilterBar',body);
        filterBar?.addEventListener('click',async(event)=>{
          const chip=event.target.closest('[data-archive-source-filter]');
          if(!chip)return;
          const k=chip.dataset.archiveSourceFilter;
          const f=readFilters();
          f.sources=k==='all'?[]:[k];
          saveFilters(f);await draw();
        });
        $('#archiveHideDupes',body)?.addEventListener('change',async(event)=>{
          const f=readFilters();f.hideDupes=event.target.checked;saveFilters(f);await draw();
        });
        $('#archiveRefreshInstagram',body)?.addEventListener('click',async()=>{
          const button=$('#archiveRefreshInstagram',body),st=$('#archiveInstagramStatus',body);
          const selection=readFilters().sources[0]||'all';
          const wants=platform=>selection==='all'||selection===platform;
          button.disabled=true;
          if(st)st.textContent='Refreshing '+(selection==='all'?'connected Orbit sources':archiveSourceLabel(selection))+'…';
          try{
            const jobs=[];
            const add=(label,fn)=>{if(typeof fn==='function')jobs.push({label,run:fn})};
            if(wants('instagram'))add('Instagram',orbit?.restore?.bind(orbit));
            if(wants('pinterest')){
              const pins=window.__biglwaPinterest;
              if(pins) add('Pinterest',async()=>{
                await pins.restore?.();
                await pins.syncAllBoards?.();
              });
            }
            if(wants('tiktok'))add('TikTok',window.__biglwaTikTokOrbit?.restore?.bind(window.__biglwaTikTokOrbit));
            if(wants('facebook')){
              const personal=window.BigLWAFacebookPersonal;
              if(personal) add('Facebook Personal',async()=>{
                const session=await personal.load();
                if(!session?.connected)return 'not connected';
                if(session.needsReauth)throw Error('Reconnect Facebook Personal to refresh your permissions.');
                await personal.sync();
                return personal.state?.syncMessage||'Import attempted';
              });
              const business=window.__biglwaFacebookOrbit;
              if(business?.state?.connected)add('Facebook Business',business.refresh?.bind(business));
            }
            const results=await Promise.allSettled(jobs.map(async job=>({label:job.label,result:await job.run()})));
            const failed=results.flatMap((result,i)=>result.status==='rejected'
              ?[jobs[i].label+': '+String(result.reason?.message||'could not refresh')]:[]);
            const facebookPersonalResult=results.find((result,i)=>jobs[i].label==='Facebook Personal'&&result.status==='fulfilled');
            const fbNote=facebookPersonalResult?.value?.result;
            const fbBusinessResult=results.find((result,i)=>
              jobs[i].label==='Facebook Business'&&result.status==='fulfilled');
            const fbBusiness=fbBusinessResult?.value?.result;
            archiveInitialized=false;archiveMedia=[];archiveCursor=null;archiveHasMore=false;
            await draw();
            const nextStatus=$('#archiveInstagramStatus',body);
            if(nextStatus){
              const refreshed=results.filter(result=>result.status==='fulfilled').length;
              const notices=[refreshed?refreshed+' source refresh(es) completed.':'No active source refresh was available.'];
              if(typeof fbNote==='string')notices.push('Facebook: '+fbNote);
              if(fbBusiness&&typeof fbBusiness==='object'){
                notices.push('Facebook Business: '+fbBusiness.photos+' photos, '+fbBusiness.videos+' videos returned.');
                if(fbBusiness.missing?.length)notices.push('Grant '+fbBusiness.missing.join(' and ')+' in Meta and reconnect Facebook.');
                if(fbBusiness.saveError)notices.push(fbBusiness.saveError);
              }
              if(failed.length)notices.push(failed.join(' · '));
              if(selection==='facebook'&&!jobs.length)notices.push('Connect Facebook in Orbit, then try again.');
              nextStatus.textContent=notices.join(' ');
            }
          }catch(error){
            const latest=$('#archiveInstagramStatus',body);
            if(latest)latest.textContent=error?.message||'The Archive could not refresh its connected Orbit imports.';
          }finally{const latest=$('#archiveRefreshInstagram',body);if(latest)latest.disabled=false}
        });
        $('#archiveLoadMore',body)?.addEventListener('click',loadMore);
        $('#archiveVisibility',body)?.addEventListener('change',async(event)=>{
          const st=$('#archiveFriendStatus',body);event.target.disabled=true;
          try{const value=await postsApi?.setArchiveVisibility?.(event.target.value);if(st)st.textContent=value==='friends'?'Archive is viewable to the friends you add below.':'Archive is private to you.';await draw()}catch(error){if(st)st.textContent=error?.message||'Visibility could not be saved.'}finally{event.target.disabled=false}
        });
        $('#archiveRemoveFriend',body)?.addEventListener('click',async()=>{
          const input=$('#archiveFriendUsername',body),st=$('#archiveFriendStatus',body),button=$('#archiveRemoveFriend',body);
          button.disabled=true;
          try{await postsApi?.removeArchiveFriend?.(input.value);input.value='';if(st)st.textContent='Friend removed from Archive access.';await draw()}catch(error){if(st)st.textContent=error?.message||'Friend could not be removed.'}finally{button.disabled=false}
        });
        $('#archiveAddFriend',body)?.addEventListener('click',async()=>{
          const input=$('#archiveFriendUsername',body),st=$('#archiveFriendStatus',body),button=$('#archiveAddFriend',body);
          button.disabled=true;
          try{await postsApi?.addArchiveFriend?.(input.value);input.value='';if(st)st.textContent='Friend added to Archive access.';await draw()}catch(error){if(st)st.textContent=error?.message||'Friend could not be added.'}finally{button.disabled=false}
        });
        Array.from(body.querySelectorAll('[data-archive-live-input]')).forEach(control=>control.addEventListener('change',async()=>{
          const id=control.dataset.archiveLiveInput,st=$('#archiveInstagramStatus',body);
          control.disabled=true;
          try{
            if(control.checked)await postsApi?.publishOrbitPost?.(id);
            else await postsApi?.setOrbitState?.(id,'archived');
            await draw();
          }catch(error){
            control.disabled=false;control.checked=!control.checked;
            if(st)st.textContent=error?.message||'That card could not be updated.';
          }
        }));
        $('.archive-page-list',body)?.addEventListener('click',async(event)=>{
          const restoreButton=event.target.closest('[data-archive-restore]');
          const deleteButton=event.target.closest('[data-archive-delete]');
          const archiveLight=event.target.closest('[data-archive-light="archive"]');
          const enlargeButton=event.target.closest('[data-archive-enlarge]');
          const card=event.target.closest('[data-archive-id]');
          if(!card)return;
          const id=card.dataset.archiveId;
          if(restoreButton){
            restoreButton.disabled=true;
            try{
              await postsApi?.setOrbitState?.(id,'archived');
              const row=archiveMedia.find(item=>String(item.id)===String(id));
              if(row){row.archiveState='archived';row.state='archived';row.deletionAt=null}
              await draw();
            }catch(error){
              restoreButton.disabled=false;
              const st=$('#archiveInstagramStatus',body);
              if(st)st.textContent=error?.message||'This post could not be restored.';
            }
            return;
          }
          if(enlargeButton){archiveOpenImage(card.dataset.archiveUrl||'');return}
          if(archiveLight){const checkbox=card.querySelector('[data-archive-live-input]');if(checkbox&&!checkbox.disabled)checkbox.click();return}
          if(deleteButton){
            if(!window.confirm('Remove this post from the Collective Feed? It will stay in your Archive for 30 days before deletion.')) return;
            deleteButton.disabled=true;
            try{
              await postsApi?.removeOrbitPost?.(id);
              const row=archiveMedia.find(item=>String(item.id)===String(id));
              if(row){row.archiveState='pending_delete';row.deletionAt=new Date(Date.now()+30*86400000)}
              await draw();
            }catch(error){
              deleteButton.disabled=false;
              const st=$('#archiveInstagramStatus',body);
              if(st)st.textContent=error?.message||'That post could not be scheduled for deletion.';
            }
          }
        });
      }
      /* The Highlights panel lives above the wall and is rebuilt with it. Tell the profile
         editor the draw is finished so it can mount the panel on the new toolbar instead of
         waiting for a mutation that may already have happened. */
      try{
        window.dispatchEvent(new CustomEvent('biglwa:archive-rendered',{detail:{
          sources:filters.sources.slice(),count:mediaShown.length,owner,
          highlightOwner:owner&&archiveOwnerUid===String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')?archiveOwnerUid:'',
          highlightPhotos:owner&&archiveOwnerUid&&archiveOwnerUid===String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')?media.slice(0,240).flatMap(item=>archiveMediaPieces(item).filter(piece=>!/(VIDEO|REEL)/i.test(String(piece.mediaType||item.mediaType||''))).map(piece=>({platform:sourceNameOf(item),kind:'image',mediaUrl:piece.url}))).slice(0,240):[]
        }}));
      }catch{}
};
    draw();
  }

  /* The Archive's Manage button covers every Orbit connection at once: the same rows as the
     Orbit page, so Instagram is not the only source that can be reached from here. OAuth ones
     connect, reconnect, and unlink in place; the plain-link ones hand over to the Orbit page,
     which already owns their paste-a-link fields. */
  function openConnectionsPopup(){
    // A second Manage click must replace the first dialog, not stack another
    // copy of every provider button on top of it.
    for(const stale of document.querySelectorAll('[data-biglwa-popup="connections"]'))stale.remove();
    // The Archive popup uses the same personal Facebook OAuth client as the Orbit
    // row. The legacy Meta Business client is archive-only and UID-bound; it must
    // not be started from the general connection manager.
    const clients={instagram:window.__biglwaInstagramOrbit,tiktok:window.__biglwaTikTokOrbit,pinterest:window.__biglwaPinterest,facebook:window.BigLWAFacebookPersonal,youtube:window.__biglwaGoogleOrbit};
    const connected=Object.fromEntries(orbitConnected().map(r=>[r.id,r]));
    const rows=[...ORBIT_DIRECTORY_APPS,...ORBIT_PLANNED].map(([k,g,n,t])=>{
      if(ORBIT_PLANNED_IDS.has(k)){
        return '<div class="module-orbit-row is-planned" data-orbit-row="'+esc(k)+'" data-orbit-planned="'+esc(k)+'"><header><b>'+esc(n)+'</b><em class="orbit-state">Planned</em></header>'+orbitBadge(g,t)+
          '<p class="orbit-not-connected">'+esc(ORBIT_PLANNED_NOTE)+'</p><div class="module-actions"><button class="module-action" type="button" data-orbit-planned-button="'+esc(k)+'" disabled aria-disabled="true" title="'+esc(ORBIT_PLANNED_NOTE)+'">Planned · '+esc(n)+'</button></div></div>';
      }
      if(ORBIT_CONNECTED.has(k)&&!ORBIT_OAUTH_PROVIDERS.includes(k)){
        const row=connected[k];
        return '<div class="module-orbit-row is-oauth" data-orbit-row="'+esc(k)+'"><header><b>'+esc(n)+'</b>'+(row?'<em class="orbit-state is-on">Connected</em>':'<em class="orbit-state">Not connected</em>')+'</header>'+orbitBadge(g,t)+
          (row?'<div class="orbit-connected-card">'+(row.avatarUrl?'<img src="'+esc(row.avatarUrl)+'" alt="" width="46" height="46">':'')+'<span><b>'+esc(row.name||row.username||'Connected')+'</b>'+(row.username?'<small>@'+esc(row.username)+'</small>':'')+'</span><a class="orbit-hotlink" href="'+esc(row.link)+'" target="_blank" rel="noopener noreferrer">Open ↗</a></div>':'<p class="orbit-not-connected">'+(k==='instagram'?'Personal accounts can save a profile link in Orbit. Live sync needs a creator or business account.':'Connect to fill this in and add your public link.')+'</p>')+
          '<div class="module-actions"><button class="module-action" type="button" data-orbit-connect="'+esc(k)+'" '+(!ORBIT_LIVE.has(k)?'disabled':'')+'>'+(!ORBIT_LIVE.has(k)?'Coming soon':(k==='instagram'?(row?'Reconnect sync':'Live sync · pro'):(row?'Reconnect':'Connect')))+' '+esc(n)+'</button>'+(row?'<button class="module-action ghost" type="button" data-orbit-unlink="'+esc(k)+'">Unlink</button>':'')+'</div></div>';
      }
      const plainNote=orbitLinks()[k]?'A public link is saved for this source.':(k==='twitch'?ORBIT_TWITCH_NOTE:'Kept as a plain profile link.');
      return '<div class="module-orbit-row"><header><b>'+esc(n)+'</b>'+'</header>'+orbitBadge(g,t)+'<p class="orbit-not-connected">'+esc(plainNote)+'</p><div class="module-actions"><button class="module-action ghost" type="button" data-orbit-manage="'+esc(k)+'">Manage in Orbit</button></div></div>';
    }).join('');
    const root=document.createElement('div');
    root.className='biglwa-popup-backdrop';
    root.dataset.biglwaPopup='connections';
    root.innerHTML='<div class="biglwa-popup" role="dialog" aria-modal="true" aria-label="Manage connections">'+
      '<header><div><h2>Manage connections</h2><p>Connect, reconnect, or unlink every Orbit source from one place.</p></div><button class="biglwa-popup-close" type="button" aria-label="Close">×</button></header>'+
      '<div class="biglwa-popup-rows">'+rows+'</div></div>';
    document.body.appendChild(root);
    const dismiss=()=>{root.remove();document.removeEventListener('keydown',onKey)};
    const onKey=event=>{if(event.key==='Escape')dismiss()};
    document.addEventListener('keydown',onKey);
    root.addEventListener('click',event=>{
      if(event.target.closest('.biglwa-popup-close')||event.target===root){dismiss();return}
      if(event.target.closest('[data-orbit-planned]'))return;
      const connect=event.target.closest('[data-orbit-connect]');
      if(connect){const k=connect.dataset.orbitConnect;
        // The Archive popup used to hand Instagram back to Orbit with connect(),
        // which is deliberately only a profile-link action. On iOS that dead end
        // had no refresh control, so start the explicit live-sync OAuth here.
        if(k==='instagram'){if(clients.instagram?.connect){dismiss();clients.instagram.connect({professional:true})}else {dismiss();openModule('orbit')}return}
        if(clients[k]?.connect)clients[k].connect();else {dismiss();openModule('orbit')}return}
      const unlink=event.target.closest('[data-orbit-unlink]');
      if(unlink){const k=unlink.dataset.orbitUnlink;unlink.disabled=true;unlinkOrbitProvider(k).then(()=>{dismiss();openConnectionsPopup()}).catch(error=>{unlink.disabled=false;unlink.textContent='Retry unlink';unlink.title=error.message||'Unable to unlink';});return}
      const manage=event.target.closest('[data-orbit-manage]');
      if(manage){dismiss();openModule('orbit');return}
    });
  }

  function renderCloset(){
    const closetDetails=fd=>['sale','brand','price','size','condition','description','delivery','bid','ends','link'].map(k=>fd.get(k)?({bid:'Opening bid ',ends:'Ends '}[k]||'')+fd.get(k):'').filter(Boolean).join(' · ');
    const storage='biglwaModule_closet',depopKey='biglwaDepopPath';const items=readJSON(storage,[]),depop=localStorage.getItem(depopKey)||'';
    body.innerHTML=heading('closet')+`<div class="module-grid"><section class="module-card wide"><h2>Facebook Marketplace</h2><p>Import a public listing link into your private closet. Facebook does not provide general Marketplace listing imports through Facebook Login.</p><div class="closet-connect"><input class="module-input" id="marketplaceUrl" type="url" placeholder="https://www.facebook.com/marketplace/item/..."><button class="module-action" id="marketplaceSave" type="button">Add listing</button></div><p id="marketplaceStatus" class="module-status" role="status"></p></section><section class="module-card"><h2>Depop connection</h2><p>Keep a store/profile path here now; we can wire a real connection/import flow later.</p><div class="closet-connect"><span class="depop-mark">DEPOP</span><input class="module-input" id="depopPath" value="${esc(depop)}" placeholder="https://depop.com/yourshop"></div><div class="module-actions"><button class="module-action" id="saveDepop" type="button">Save path</button><button class="module-action ghost" id="openDepop" type="button" ${depop?'':'disabled'}>Open Depop</button></div><div class="module-status" id="depopStatus"></div></section><section class="module-card"><h2>Create a listing</h2><form class="module-form" id="closetForm"><label>Sale format<select class="module-input" name="sale"><option>Fixed price</option><option>Offers welcome</option><option>External auction</option></select></label><input class="module-input" name="title" placeholder="Item name" required><div class="module-form two"><input class="module-input" name="price" placeholder="Price"><input class="module-input" name="size" placeholder="Size"></div><input class="module-input" name="condition" placeholder="Condition / notes"><input class="module-input" name="brand" placeholder="Brand and category"><textarea class="module-input" name="description" maxlength="1200" placeholder="Description, materials, measurements and flaws"></textarea><input class="module-input" name="delivery" placeholder="Shipping or local pickup area"><label>Opening bid, if listed elsewhere<input class="module-input" name="bid" type="number" min="0" step="0.01"></label><label>Auction ends (local time)<input class="module-input" name="ends" type="datetime-local"></label><input class="module-input" name="link" type="url" pattern="https://.+" placeholder="https://… Facebook Marketplace, eBay or Depop"><button class="module-action" type="submit">Save item</button><button class="module-action secondary" id="closetFeedUpload" type="button">Make a feed draft</button></form></section><section class="module-card wide"><h2>Your closet</h2><div class="module-list" id="closetList">${listHtml(items,'item')}</div></section></div>`;
    mountClosetShopUI(body);
    let editingListing='';
    const render=()=>{
     const list=$('#closetList',body),rows=readJSON(storage,[]);list.innerHTML=listHtml(rows,'item');
     [...list.querySelectorAll('.module-list-item')].forEach((row,i)=>{
      const item=rows[i];
      if(item.source==='myfeed'){
       const gallery=document.createElement('div');gallery.style.cssText='display:flex;gap:5px;flex-wrap:wrap;margin:6px 0';
       for(const photo of (item.photos||[item.photo]).filter(p=>/^https:\/\//i.test(p||'')).slice(0,12)){const image=document.createElement('img');image.src=photo;image.alt=item.title||'Listing photo';image.loading='lazy';image.style.cssText='width:76px;height:76px;object-fit:cover;border-radius:5px';gallery.append(image)}row.firstElementChild.prepend(gallery);
       const edit=document.createElement('button');edit.type='button';edit.className='module-action secondary';edit.textContent='Edit sale details';edit.onclick=()=>{editingListing=item.id;const form=$('#closetForm',body);for(const [k,v] of Object.entries(item.listing||{}))if(form.elements[k])form.elements[k].value=v;form.elements.title.value=item.title;form.scrollIntoView({block:'center',behavior:'smooth'});form.elements.price.focus()};row.firstElementChild.append(edit);
      }
      const url=item.url;if(!/^https:\/\//i.test(url||''))return;
      const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='View listing ↗';row.firstElementChild.append(link);
     });
    };render();window.addEventListener('biglwa:shop-listings-updated',()=>{if($('#closetList',body))render()},{once:true});$('#marketplaceSave',body).onclick=()=>{const raw=$('#marketplaceUrl',body).value.trim(),status=$('#marketplaceStatus',body);let url;try{url=new URL(raw);if(url.protocol!=='https:'||!['facebook.com','www.facebook.com','m.facebook.com'].includes(url.hostname)||!/^\/marketplace\/item\/[0-9]+\/?$/.test(url.pathname))throw Error();}catch{status.textContent='Paste a public Facebook Marketplace item URL.';return;}const cur=readJSON(storage,[]);if(cur.some(i=>i.url===url.href)){status.textContent='Listing already added.';return;}cur.unshift({title:'Facebook Marketplace listing',meta:url.href,url:url.href,source:'facebook-marketplace'});writeJSON(storage,cur);status.textContent='Public listing link saved privately; no Facebook data was scraped.';$('#marketplaceUrl',body).value='';render()};$('#saveDepop',body).onclick=()=>{const v=$('#depopPath',body).value.trim();localStorage.setItem(depopKey,v);$('#depopStatus',body).textContent=v?'Depop path saved.':'Depop path cleared.';$('#openDepop',body).disabled=!v};$('#openDepop',body).onclick=()=>safeOpen(localStorage.getItem(depopKey)||'');const saleForm=$('#closetForm',body);
    const help=document.createElement('small');help.textContent='Save privately or make a feed draft. Checkout and bids stay on the seller’s site.';saleForm.append(help);
    const importItem=document.createElement('button'),info=document.createElement('p');info.setAttribute('role','status');
    importItem.type='button';importItem.className='module-action secondary';importItem.textContent='Get eBay details';
    const itemId=()=>saleForm.elements.link.value.trim().match(/^https:\/\/(?:www\.|m\.)?ebay\.com\/itm\/(?:[^/?#]+\/)?(\d{9,15})(?:[/?#]|$)/i)?.[1];
    importItem.hidden=true;saleForm.elements.link.addEventListener('input',()=>{importItem.hidden=!itemId();info.textContent=''});
    importItem.onclick=async()=>{
     const id=itemId();if(!id)return;importItem.disabled=true;info.textContent='Checking listing…';
     try{const data=await window.StudioVault.api(window.StudioVault.owner(),'/ebay?id='+id);
      if(itemId()!==id)return;
      for(const k of ['title','price','brand','condition','description'])if(data[k]&&!saleForm.elements[k].value)saleForm.elements[k].value=data[k];
      if(data.auction)saleForm.elements.sale.value='External auction';info.textContent='Check the imported details before saving.';
     }catch(err){info.textContent=err.message}finally{importItem.disabled=false}
    };saleForm.append(importItem,info);
    const compare=document.createElement('button');compare.type='button';compare.className='module-action secondary';compare.textContent='Compare on eBay ↗';compare.onclick=()=>{const title=saleForm.elements.title;if(!title.value.trim()){title.focus();return}window.open('https://www.ebay.com/sch/i.html?_nkw='+encodeURIComponent(title.value),'_blank','noopener,noreferrer')};saleForm.append(compare);
    $('#closetForm',body).onsubmit=e=>{e.preventDefault();const fd=new FormData(e.currentTarget),title=(fd.get('title')||'').trim();if(!title)return;const listing=Object.fromEntries(fd),meta=closetDetails(fd);if(listing.sale==='External auction'&&!listing.link){$('#depopStatus',body).textContent='Add the auction URL. Bids are handled on the original listing.';return}const cur=readJSON(storage,[]),i=editingListing?cur.findIndex(row=>row.id===editingListing):-1;if(i>=0)cur[i]={...cur[i],title,meta,listing,url:listing.link,state:'ready'};else cur.unshift({title,meta,listing,url:listing.link});writeJSON(storage,cur);editingListing='';e.currentTarget.reset();render()};$('#closetFeedUpload',body).onclick=async()=>{const fd=new FormData($('#closetForm',body)),title=String(fd.get('title')||'').trim(),url=String(fd.get('link')||'').trim();const status=$('#depopStatus',body);const button=$('#closetFeedUpload',body);if(!title){status.textContent='Add the closet item details first.';return}if(!saleForm.reportValidity())return;if(fd.get('sale')==='External auction'&&!url){info.textContent='Enter the external auction link.';return}if(url&&!/^https:\/\//i.test(url)){status.textContent='Use a secure listing URL.';return}button.disabled=true;status.textContent='Uploading feed draft…';try{await window.__biglwaCollectivePublish.createStudioDraft({source:'closet',title,caption:title+' · '+closetDetails(fd),sourceUrl:url,...(()=>{const item=readJSON(storage,[]).find(row=>row.id===editingListing);return item?.postId?{sourcePostId:item.postId}:{}})()});status.textContent='Closet item saved to your account as a private feed draft. Open Collective Feed to choose whether to post it.';status.classList.add('ok')}catch(err){console.error(err);status.textContent=err?.message||'Could not upload the closet item.';status.classList.remove('ok')}finally{button.disabled=false}};$('#closetList',body).onclick=e=>{const b=e.target.closest('[data-remove-item]');if(!b)return;const cur=readJSON(storage,[]);cur.splice(Number(b.dataset.removeItem),1);writeJSON(storage,cur);render()};
  }


  // Collection progress is separate from editable trophies and the Real Rank score.
  const trophyWidgetCatalog=[
    ['profile','Profile'],['scoreboard','Real Rankings'],['aura','Aura'],['avatar','Avatar'],['music','Music Box'],['guest-check','Guest Check'],
    ['calendar','Calendar'],['orbit','Orbit'],['feed','MyFeed'],['connect','Connect'],['camera','Booth'],['diary','Journal'],['stream','Stream'],
    ['library','Library'],['archive','Archive'],['projects','Visualizr'],['boards','Boards'],['notes','Sqwidz'],['closet','Shop'],['games','Games'],
    ['rooms','The Lounge'],['learn','Did You Know?'],['map','Map'],['tools',"L’wazi"],['politc','Politique / Werk'],['trophies','Trophies'],['desk','Desk'],['veve','Veve'],['create','Create'],['reviews','Wallpaper'],['market','Market / Closet'],['reading','Reading Room / Lawbrary']
  ];
  function widgetProgressKey(widget){
    const uid=window.BigLWAAccountStorage?.uid;
    return uid&&widget?'biglwaWidgetMilestonesV1:'+encodeURIComponent(uid)+':'+encodeURIComponent(widget):'';
  }
  function widgetProgress(widget){
    const key=widgetProgressKey(widget);
    if(!key)return 0;
    try{return Math.min(3,Math.max(0,parseInt(localStorage.getItem(key),10)||0))}
    catch{return 0}
  }
  function recordWidgetMilestone(widget){
    const key=widgetProgressKey(widget);
    if(key)localStorage.setItem(key,String(Math.min(3,widgetProgress(widget)+1)));
  }
  function trophyWidgetCollection(){
    const catalog=new Map(trophyWidgetCatalog);
    const aliases={'music-card':'music','aura-card':'aura','profile-card':'profile','real-rank':'scoreboard','real-rankings':'scoreboard','rank':'scoreboard','room':'rooms','project':'projects','visualz':'projects','visualizr':'projects','didyouknow':'learn','guestCheckWidget':'guest-check','studioAvatarCard':'avatar'};
    // Include later registered Studio widgets even if minimized or docked.
    document.querySelectorAll('#studioApp [data-widget-id]').forEach(node=>{
      if(node.closest('#moduleWorkspace')||node.matches('button,[role="button"],.biglwa-aura-avatar-pair,.manifesto-card'))return;
      const raw=String(node.dataset.widgetId||'').trim(),id=aliases[raw]||raw;
      if(!id||id==='aura-avatar-pair'||catalog.has(id))return;
      if(!node.matches('.card,.customizable-widget,.profile-card,.music-card,.aura-card,.guest-check-card,[data-widget-route]'))return;
      catalog.set(id,node.dataset.widgetLabel||labels[node.dataset.widgetRoute]||id.replace(/[-_]/g,' '));
    });
    for(const id of known){const canonical=aliases[id]||id;if(!catalog.has(canonical))catalog.set(canonical,labels[id]||id)}
    const trophies=readTrophies();
    return '<section class="module-card trophy-widget-collection" aria-label="Studio widget collectibles"><h2>Widget market</h2><p>Save widget milestones while signed in to earn collectibles on this browser.</p><label>Find a widget <input type="search" class="module-input" data-trophy-widget-filter placeholder="Search widgets"></label><div class="trophy-widget-grid">'+[...catalog].map(([id,label])=>{
      const progress=widgetProgress(id),achievements=trophies.filter(t=>t.widget===id);
      const designs=[[label+' first star','',1],[label+' triple star','',3]];
      const cards=designs.map(([name,image,goal])=>{
        const earned=progress>=goal;
        const art=image?'<img src="'+image+'" alt="" loading="lazy" decoding="async">':'<span aria-hidden="true">'+(goal===1?'★':'★★★')+'</span>';
        return '<article class="trophy-frame-collectible" '+(earned?'data-unlocked="true"':'data-unlocked="false"')+'><div class="trophy-frame-preview">'+art+'</div><strong>'+esc(name)+'</strong><span class="trophy-frame-state">'+(earned?'Unlocked':'Locked · '+progress+'/'+goal+' milestones')+'</span></article>';
      }).join('');
      return '<details class="trophy-widget-entry" data-trophy-widget="'+esc(id)+'"'+'><summary><span class="trophy-widget-mark" aria-hidden="true"></span><strong>'+esc(label)+'</strong><small>'+designs.filter(([, , goal])=>progress>=goal).length+'/2 unlocked</small></summary><div class="trophy-widget-body"><div class="trophy-frame-grid">'+cards+'</div><div class="trophy-widget-achievements">'+achievements.map(t=>'<p>★ '+esc(t.title)+'</p>').join('')+'</div><button class="module-action" type="button" data-trophy-for-widget="'+esc(id)+'">Add widget milestone</button></div></details>';
    }).join('')+'</div></section>';
  }

  function renderTrophies(){
    body.innerHTML=heading('trophies')+`<section class="trophy-version-pane" id="trophyRankVersion" data-trophy-version-pane="rank" role="tabpanel" aria-labelledby="trophyRankVersionButton"><section class="module-card trophy-rank-panel"><h2>Real Rank</h2><p>Explore your BIG LWA rank journey. Locked ranks are shown as goals, not earned achievements.</p><div id="trophyAchievementMap"></div></section></section><div class="module-grid trophy-page-grid trophy-case-version trophy-version-pane" id="trophyCaseVersion" data-trophy-version-pane="case" role="tabpanel" aria-labelledby="trophyCaseVersionButton" hidden><section class="module-card"><h2 id="trophyFormTitle">Add to your trophy case</h2><p>Everything is optional except the title. Add an Athletic.net page or another public result link when you want proof attached.</p><form class="module-form" id="trophyForm"><input type="hidden" name="editIndex" id="trophyEditIndex"><div class="trophy-form-grid"><label class="trophy-field full"><span>Title</span><input class="module-input" name="title" placeholder="Award, credential, race, achievement, or milestone" required></label><label class="trophy-field"><span>Type</span><select class="module-select" name="kind"><optgroup label="Recognition"><option value="award">Award</option><option value="honor">Honor / distinction</option><option value="scholarship">Scholarship / fellowship</option></optgroup><optgroup label="Education &amp; credentials"><option value="license">License</option><option value="certification">Certification</option><option value="diploma">Diploma</option><option value="degree">Degree</option><option value="ged">GED / equivalency</option></optgroup><optgroup label="Milestones &amp; athletics"><option value="achievement">Achievement</option><option value="milestone">Personal milestone</option><option value="record">Record / personal best</option><option value="race">Race / marathon</option><option value="athletic-result">Athletic result</option></optgroup></select></label><label class="trophy-field"><span>Related widget (optional)</span><select class="module-select" name="widget"><option value="">General trophy</option>${trophyWidgetCatalog.map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('')}</select></label><label class="trophy-field"><span>Month &amp; year</span><input class="module-input" name="date" type="month" placeholder="YYYY-MM"></label><label class="trophy-field full"><span>Organization or event</span><input class="module-input" name="organization" placeholder="School, licensing body, race, league, workplace, or presenter"></label><label class="trophy-field full"><span>Result or details</span><input class="module-input" name="result" placeholder="Credential, finish time, placement, distinction, or note"></label><label class="trophy-field full"><span>Result or proof link</span><input class="module-input" name="url" inputmode="url" placeholder="https://www.athletic.net/… or another public page"></label></div><div class="module-actions"><button class="module-action" id="trophySave" type="submit">Save trophy</button><button class="module-action ghost" id="trophyCancel" type="button" hidden>Cancel edit</button></div><div class="module-status" id="trophyStatus" role="status" aria-live="polite"></div></form></section><section class="module-card trophy-display-case"><h2>Trophy Case</h2><p>Keep your awards, finishes, and milestones here. Saved trophies remain separate from your Real Rank.</p><div class="trophy-list" id="trophyList">${trophyEntriesMarkup(readTrophies())}</div></section></div><section class="trophy-version-pane" id="trophyMarketVersion" data-trophy-version-pane="market" hidden>${trophyWidgetCollection()}</section>`;
    const form=$('#trophyForm',body),list=$('#trophyList',body),status=$('#trophyStatus',body),editField=$('#trophyEditIndex',body),saveButton=$('#trophySave',body),cancelButton=$('#trophyCancel',body),formTitle=$('#trophyFormTitle',body);
    const rankPane=$('#trophyRankVersion',body),casePane=$('#trophyCaseVersion',body),marketPane=$('#trophyMarketVersion',body),headingRoot=$('.module-heading',body);
    let versionRight=$('.module-heading-right',headingRoot);
    if(!versionRight){
      versionRight=document.createElement('div');versionRight.className='module-heading-right module-version-right';
      const bottom=$('.module-heading-bottom',headingRoot);
      if(bottom)headingRoot.insertBefore(versionRight,bottom);else headingRoot.append(versionRight);
    }
    window.BigLWAStore?.refreshMarks?.(marketPane);
    const versionTabs=document.createElement('nav');
    versionTabs.className='module-heading-versions trophy-heading-versions';
    versionTabs.setAttribute('aria-label','Trophies page versions');
    const tabs=[['rank','Real Rank','trophyRankVersionButton'],['case','Trophy Case','trophyCaseVersionButton'],['market','Widget market','trophyMarketVersionButton']];
    for(const [mode,label,id] of tabs){
      const button=document.createElement('button');button.id=id;button.type='button';button.textContent=label;
      button.dataset.trophyVersion=mode;button.setAttribute('aria-controls',mode==='rank'?'trophyRankVersion':mode==='market'?'trophyMarketVersion':'trophyCaseVersion');
      versionTabs.append(button);
    }
    const visitShop=document.createElement('button');
    visitShop.type='button';visitShop.className='module-action';visitShop.textContent='Go to Shop →';
    visitShop.onclick=()=>openModule('closet');
    versionRight.prepend(versionTabs,visitShop);
    headingRoot.classList.add('module-heading--with-versions','module-heading--single-line');
    const draw=()=>{
      const items=readTrophies();list.innerHTML=trophyEntriesMarkup(items);
      if(!rankPane.hidden)window.BigLWATrophyMap?.mount($('#trophyAchievementMap',body),items,{mode:'rank'});
    };
    const setVersion=mode=>{
      const rank=mode==='rank';
      rankPane.hidden=!rank;casePane.hidden=mode!=='case';marketPane.hidden=mode!=='market';if(mode==='market'){marketPane.innerHTML=trophyWidgetCollection();window.BigLWAStore?.refreshMarks?.(marketPane)}
      versionTabs.querySelectorAll('[data-trophy-version]').forEach(button=>{
        const active=button.dataset.trophyVersion===mode;
        button.setAttribute('aria-pressed',String(active));button.classList.toggle('is-active',active);
      });
      if(rank)window.BigLWATrophyMap?.mount($('#trophyAchievementMap',body),readTrophies(),{mode:'rank'});
    };
    versionTabs.addEventListener('click',event=>{
      const button=event.target.closest('[data-trophy-version]');if(button)setVersion(button.dataset.trophyVersion);
    });
    marketPane.addEventListener('input',event=>{if(!event.target.matches('[data-trophy-widget-filter]'))return;const q=event.target.value.trim().toLowerCase();marketPane.querySelectorAll('[data-trophy-widget]').forEach(row=>row.hidden=!!q&&!row.querySelector('summary').textContent.toLowerCase().includes(q))});marketPane.addEventListener('click',event=>{const button=event.target.closest('[data-trophy-for-widget]');if(!button)return;setVersion('case');leaveEdit();const id=button.dataset.trophyForWidget;if(![...form.elements.widget.options].some(o=>o.value===id))form.elements.widget.add(new Option(id,id));form.elements.widget.value=id;form.elements.title.focus()});draw();setVersion('rank');
    const leaveEdit=()=>{form.reset();editField.value='';saveButton.textContent='Save trophy';cancelButton.hidden=true;formTitle.textContent='Add to your trophy case'};
    form.addEventListener('submit',event=>{
      event.preventDefault();const fd=new FormData(form),title=String(fd.get('title')||'').trim();
      if(!title){status.textContent='Give this trophy or achievement a title first.';status.classList.remove('ok');return}
      const url=normalizeExternalUrl(fd.get('url'));if(url===null){status.textContent='Use a valid public web link beginning with http:// or https://.';status.classList.remove('ok');return}
      const item={title,kind:trophyKindValue(fd.get('kind')),organization:String(fd.get('organization')||'').trim(),date:trophyMonthValue(fd.get('date')),result:String(fd.get('result')||'').trim(),url,widget:String(fd.get('widget')||'').slice(0,80)};
      const items=readTrophies(),rawIndex=String(fd.get('editIndex')||''),index=rawIndex===''?-1:Number(rawIndex),editing=Number.isInteger(index)&&index>=0&&index<items.length;
      if(editing)items[index]=item;else items.unshift(item);writeJSON(TROPHY_STORAGE,items);if(!editing&&item.widget)recordWidgetMilestone(item.widget);leaveEdit();draw();syncTrophyCard();status.textContent=editing?'Changes saved.':'Added to your trophy case.';status.classList.add('ok');
    });
    cancelButton.addEventListener('click',()=>{leaveEdit();status.textContent='Edit cancelled.';status.classList.remove('ok')});
    list.addEventListener('click',event=>{
      const editButton=event.target.closest('[data-trophy-edit]'),removeButton=event.target.closest('[data-trophy-remove]');if(!editButton&&!removeButton)return;
      const index=Number((editButton||removeButton).dataset[editButton?'trophyEdit':'trophyRemove']),items=readTrophies(),item=items[index];if(!item)return;
      if(removeButton){items.splice(index,1);writeJSON(TROPHY_STORAGE,items);leaveEdit();draw();syncTrophyCard();status.textContent='Removed from your trophy case.';status.classList.remove('ok');return}
      form.elements.title.value=item.title;if(item.widget&&![...form.elements.widget.options].some(o=>o.value===item.widget))form.elements.widget.add(new Option(item.widget,item.widget));form.elements.widget.value=item.widget||'';form.elements.kind.value=trophyKindValue(item.kind);form.elements.organization.value=item.organization;form.elements.date.value=trophyMonthValue(item.date);form.elements.result.value=item.result;form.elements.url.value=item.url;editField.value=String(index);saveButton.textContent='Save changes';cancelButton.hidden=false;formTitle.textContent='Edit trophy';status.textContent='Editing '+item.title+'.';status.classList.remove('ok');form.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }

  const mapAppUrl='/map-app.html?embed=1&v=20261118-map-live-guide&discovery=20261117-1&photomemory=20261204-1&landscape=20261208-1&compactmap=20261208-2';
  let disposeMap=null;
  function renderMap(){
    // The map is an isolated embedded app. If its data/API fails it must never
    // redirect the signed-in Studio or trigger a sign-out/navigation fallback.
    body.innerHTML=heading('map')+`<style>#biglwaMapApp{display:block;width:100%;height:1250px;border:0;border-radius:0;background:transparent;overflow:hidden}#biglwaMapStatus{margin:0 0 9px;font:600 12px/1.45 system-ui;color:#6b5448}#biglwaMapStatus[hidden],#biglwaMapRetry[hidden]{display:none!important}@media(max-width:760px){#biglwaMapApp{height:1550px}}</style>
      <section aria-label="BIG LWA map">
      <p id="biglwaMapStatus" role="status">Loading your map inside Studio…</p>
      <iframe id="biglwaMapApp" loading="eager" referrerpolicy="same-origin"
       title="BIG LWA interactive map and saved pins" allow="geolocation 'self'; microphone 'self'; fullscreen" allowfullscreen></iframe>
      <button type="button" class="module-action ghost" id="biglwaMapRetry">Reload map only</button>
      </section>`;
    const frame=$('#biglwaMapApp',body),status=$('#biglwaMapStatus',body);
    if(!frame||!status)return;
    const retry=$('#biglwaMapRetry',body);
    let timer;
    const loadMap=()=>{
      clearTimeout(timer);
      status.hidden=false;
      retry.hidden=true;
      status.textContent='Loading your map inside Studio…';
      timer=setTimeout(()=>{
        status.textContent='Map is taking longer than expected. You can retry without leaving Studio.';
        retry.hidden=false;
      },12000);
      frame.src=mapAppUrl;
    };

    // Keep the map on this Studio page; its own document reports a natural
    // height so the pin editor doesn't become a nested scrolling website.
    const message=event=>{
      if(!frame.isConnected||event.origin!==location.origin||event.source!==frame.contentWindow)return;
      const data=event.data||{};
      if(data.type==='biglwa:map-height'){
        const height=Number(data.height);
        if(Number.isFinite(height)&&height>=420&&height<=4200&&
            Math.abs(frame.getBoundingClientRect().height-height)>8)frame.style.height=Math.ceil(height)+'px';
      }else if(data.type==='biglwa:map-ready'){
        clearTimeout(timer);status.hidden=true;retry.hidden=true;
        const focus=window.__biglwaPhotoMapFocus;
        if(focus){delete window.__biglwaPhotoMapFocus;if(focus.uid===window.BigLWAAccountStorage?.uid)frame.contentWindow?.postMessage({type:'biglwa:map-focus-photo',id:focus.id,uid:focus.uid},location.origin)}
      }else if(data.type==='biglwa:map-failed'){
        clearTimeout(timer);status.hidden=false;status.textContent='Map could not start. Reload just the map to retry.';
        if(retry)retry.hidden=false;
      }
    };
    window.addEventListener('message',message);
    frame.addEventListener('error',()=>{
      clearTimeout(timer);status.hidden=false;
      status.textContent='The map could not load. Retry without leaving Studio.';
      if(retry)retry.hidden=false;
    });
    retry.addEventListener('click',loadMap);
    disposeMap=()=>{
      clearTimeout(timer);
      window.removeEventListener('message',message);
    };
    loadMap();
  }

  /* Wallpaper moderation. Reachable only from the member's own profile, and only the
     member and accounts listed in moderationAdmins ever see a decision button. */
  const reviewCard=(item,canDecide)=>{
    const when=item.createdAt&&item.createdAt.toDate?item.createdAt.toDate().toLocaleString():'';
    const media=item.mediaUrl?`<div class="review-media">${item.kind==='video'?`<video src="${esc(item.mediaUrl)}" controls muted playsinline></video>`:`<img src="${esc(item.mediaUrl)}" alt="Wallpaper awaiting review" loading="lazy">`}</div>`:'<p class="review-missing">The stored file is no longer available.</p>';
    const scores=Object.entries(item.scores||{}).slice(0,4).map(([k,v])=>`<span>${esc(k)} ${(Number(v)*100||0).toFixed(0)}%</span>`).join('');
    const actions=canDecide?`<div class="review-actions"><button type="button" class="review-approve" data-review-approve="${item.id}">Approve for profile</button><button type="button" class="review-reject" data-review-reject="${item.id}">Reject and delete</button></div>`:'<p class="review-note">A moderator decides this one.</p>';
    return `<article class="review-card" data-review-id="${item.id}"><header><b>@${esc(item.username||'member')}</b><span>${esc(item.verdict||'uncertain')} · ${esc(item.context||'mixed')}${when?' · '+esc(when):''}</span></header>${media}${scores?`<div class="review-scores">${scores}</div>`:''}${actions}<p class="review-status" data-review-status="${item.id}"></p></article>`;
  };

  async function renderReviews(){
    const cloud=window.BIGLWAWallpaperCloud;
    body.innerHTML=heading('reviews')+'<div class="module-grid"><section class="module-card wide"><h2>Wallpaper reviews</h2><p id="reviewStatus">Loading…</p><div id="reviewList" class="review-list"></div></section></div>';
    if(!cloud){$('#reviewStatus',body).textContent='Account media is unavailable right now.';return}
    const admin=await cloud.isAdmin();
    if(admin){const grid=$('.module-grid',body);import('/booth-safety-20261203.js?v=3').then(m=>m.reviews(grid)).catch(()=>{});}
    const items=await cloud.reviews({pendingOnly:true});
    const status=$('#reviewStatus',body);
    status.textContent=admin
      ? (items.length?`${items.length} wallpaper${items.length===1?'':'s'} waiting on you.`:'Nothing is waiting for review.')
      : (items.length?`${items.length} of your wallpapers are waiting on a moderator.`:'You have no wallpapers waiting on review.');
    $('#reviewList',body).innerHTML=items.length?items.map(item=>reviewCard(item,admin)).join(''):'<p class="review-empty">No pending media.</p>';
    body.onclick=async e=>{
      const approve=e.target.closest('[data-review-approve]'),reject=e.target.closest('[data-review-reject]');
      if(!approve&&!reject)return;
      const id=(approve||reject).dataset.reviewApprove||(approve||reject).dataset.reviewReject;
      const say=$('[data-review-status="'+id+'"]',body);say.textContent='Saving…';
      try{await cloud.decide(id,approve?'approve':'reject');say.textContent=approve?'Approved and published to the profile.':'Rejected and deleted.';setTimeout(()=>renderReviews(),900)}
      catch(err){say.textContent=err?.message||'That decision could not be saved.'}
    };
  }

  function renderVeve(){
    body.innerHTML=heading('veve')+'<div id="biglwaVeve" class="veve-root"><p role="status">Loading public discovery…</p></div>';
    const root=$('#biglwaVeve',body);
    if(window.BigLWAVeve?.mount)window.BigLWAVeve.mount(root);
    else root.innerHTML='<p role="alert">Veve is loading. Please refresh and try again.</p>';
  }
  function renderCreate(){const mods=['calendar','feed','projects','trophies','camera','diary','boards','closet','archive','stream','map','orbit'];body.innerHTML=heading('create')+`<div class="module-grid"><section class="module-card wide"><h2>Choose where this belongs</h2><div class="module-launchers">${mods.map(k=>`<button class="module-launcher" type="button" data-module-launch="${k}"><b>${labels[k]}</b><small>${desc[k]}</small></button>`).join('')}</div></section></div>`;body.onclick=e=>{const b=e.target.closest('[data-module-launch]');if(b)openModule(b.dataset.moduleLaunch)}};

  let activeModuleKey='',moduleRenderGeneration=0;
  let shopStoreLoadPromise=null;
  function ensureShopStore(){
    if(window.BigLWAStore?.mount)return Promise.resolve(window.BigLWAStore);
    if(shopStoreLoadPromise)return shopStoreLoadPromise;
    shopStoreLoadPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.async=true;
      script.src='/studio-shop.js?v=20261223-shop-recovery-2&remount=20261222-1&shopMount=20261225-1&shopBody=20261228-1&shopPreview=20261230-1';
      let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=script.onerror=null;if(error)reject(error);else resolve(window.BigLWAStore)};
      const timer=setTimeout(()=>finish(Error('Shop controls did not finish loading.')),12000);
      script.onload=()=>window.BigLWAStore?.mount?finish():finish(Error('Shop controls loaded without their mount interface.'));
      script.onerror=()=>finish(Error('Shop controls could not be downloaded.'));
      document.head.appendChild(script);
    }).finally(()=>{shopStoreLoadPromise=null});
    return shopStoreLoadPromise;
  }
  function mountClosetShopUI(host){
    // #moduleWorkspaceBody persists while its inner HTML is replaced between
    // modules. A previous "mounted" flag is valid only while the Shop panel
    // itself is still present in the current DOM.
    if(host.dataset.biglwaShopMounted==='true'&&host.querySelector('.shop-panel'))return;
    delete host.dataset.biglwaShopMounted;
    const status=document.createElement('section');status.className='module-card wide shop-mount-recovery';
    const message=document.createElement('p');message.setAttribute('role','status');message.textContent='Loading Shop controls…';
    const retry=document.createElement('button');retry.type='button';retry.className='module-action';retry.textContent='Retry Shop loading';retry.hidden=true;
    status.append(message,retry);
    const mount=store=>{
      if(activeModuleKey!=='closet'||!host.isConnected||host!==body){status.remove();return;}
      if(workspace.hidden)throw Error('The Closet page was not ready. Please try again.');
      if(host.dataset.biglwaShopMounted==='true'&&host.querySelector('.shop-panel')){status.remove();return;}
      if(!store?.mount)throw Error('The Shop controls are unavailable.');
      store.mount(host,trophyWidgetCatalog,widgetProgress);
      if(!host.querySelector('.shop-panel'))throw Error('Shop controls did not create the Shop panel.');
      host.dataset.biglwaShopMounted='true';status.remove();
    };
    const attempt=async()=>{
      retry.disabled=true;retry.hidden=true;message.textContent='Loading Shop controls…';
      try{mount(window.BigLWAStore?.mount?window.BigLWAStore:await ensureShopStore())}
      catch(error){console.error('[BIGLWA] Shop page mount failed:',error);message.textContent='Shop controls could not load. Your Closet items remain saved.';retry.hidden=false;retry.disabled=false;}
    };
    const grid=host.querySelector('.module-grid');if(grid)grid.before(status);else host.append(status);
    retry.addEventListener('click',()=>void attempt());
    if(window.BigLWAStore?.mount){try{mount(window.BigLWAStore)}catch(error){console.error('[BIGLWA] Shop page mount failed:',error);message.textContent='Shop controls could not finish mounting. Your Closet items remain saved.';retry.hidden=false}}
    else void attempt();
  }
  function showModuleRenderFailure(key,error,generation){
    if(generation!==moduleRenderGeneration||activeModuleKey!==key||workspace.hidden)return;
    console.error('[BIGLWA] Module page failed to render:',key,error);
    body.innerHTML=heading(key);
    const card=document.createElement('section');card.className='module-card wide module-load-recovery';
    const title=document.createElement('h2');title.textContent=(labels[key]||'This page')+' could not finish loading';
    const message=document.createElement('p');message.setAttribute('role','alert');message.textContent='Your saved content has not been cleared. You can retry this page or return to Studio.';
    const actions=document.createElement('div');actions.className='module-actions';
    const retry=document.createElement('button');retry.type='button';retry.className='module-action';retry.textContent='Try again';retry.addEventListener('click',()=>openModule(key,'',false));
    const home=document.createElement('button');home.type='button';home.className='module-action ghost';home.textContent='Return to Studio';home.addEventListener('click',()=>closeModule());
    actions.append(retry,home);card.append(title,message,actions);body.append(card);
  }
  function openModule(rawKey, context='', push=true){
    if(disposeMap){disposeMap();disposeMap=null}
    stopCamera();let key=(rawKey||'').toLowerCase();if(key==='politic'||key==='politics'||key==='politque')key='politc';
    if(activeModuleKey==='stream'&&key!=='stream')window.BigLWAStreamGuide?.parkInStudio?.();
    if(key==='room')key='rooms';if(key==='project'||key==='visualz'||key==='visualizr')key='projects';if(key==='lwazi')key='tools';if(key==='didyouknow')key='learn';
    if(!known.has(key))key='create';
    if(activeModuleKey==='orbit'&&key!=='orbit'){detachRealmBackdrop();window.BigLWAOrbitSpace?.detachPage?.();}
    activeModuleKey=key;const generation=++moduleRenderGeneration;workspace.dataset.moduleKey=key;main.classList.add('module-view');workspace.hidden=false;routeName.textContent=labels[key]||key;
    const publicView=Boolean(window.__biglwaPublicStorageView)||document.documentElement.classList.contains("biglwa-preview-mode");
    let renderTask=null;
    try{
      const publicRendered=window.BigLWAProfileModules?.render(key,body);
      if(publicRendered&&typeof publicRendered.then==='function')renderTask=publicRendered;
      if(publicView&&!publicRendered&&!["games","learn","tools"].includes(key)){
        body.innerHTML=heading(key)+'<section class="module-card"><p>Public widget content is unavailable. Please return to this profile and retry.</p></section>';
      }else if(!publicRendered){
        if(key==='calendar')renderCalendar();
        else if(key==='orbit')renderOrbitPage();
        else if(key==='diary'||key==='notes')renderWriting(key);
        else if(key==='feed')renderFeed();
        else if(key==='connect')renderConnect();
        else if(key==='camera')renderCamera();
        else if(key==='rooms')renderRoom();
        else if(key==='politc')renderPolitc();
        else if(key==='tools')renderTools();
        else if(key==='games')renderGames();
        else if(key==='learn')renderLearn();
        else if(key==='closet')renderCloset();
        else if(key==='archive')renderArchive();
        else if(key==='trophies')renderTrophies();
        else if(key==='map')renderMap();
        else if(key==='reviews')renderTask=renderReviews();
        else if(key==='create')renderCreate();
        else if(key==='veve')renderVeve();
        else if(key==='library')renderCollection('library',[{name:'title',placeholder:'Resource title'},{name:'detail',placeholder:'URL, author, or collection'}],[]);
        else if(key==='boards')body.innerHTML=heading('boards');
        else if(key==='projects')renderCollection('projects',[{name:'title',placeholder:'Project name'},{name:'detail',placeholder:'Status · collaborators · next step'}],[]);
        else if(key==='stream'){body.innerHTML=heading('stream')+'<div id="biglwaStreamGuide"></div>';
          if(window.BigLWAStreamGuide?.mount)renderTask=window.BigLWAStreamGuide.mount($('#biglwaStreamGuide',body));
          else body.innerHTML=heading('stream')+'<section class="module-card"><h2>Stream is loading</h2><p>Refresh to try again.</p></section>';
        }
      }
    }catch(error){showModuleRenderFailure(key,error,generation);return}
    if(renderTask&&typeof renderTask.then==='function'){
      const watchdog=setTimeout(()=>showModuleRenderFailure(key,Error('The page took too long to finish loading.'),generation),25000);
      Promise.resolve(renderTask).catch(error=>showModuleRenderFailure(key,error,generation)).finally(()=>clearTimeout(watchdog));
    }
    document.dispatchEvent(new CustomEvent('biglwa:module-open',{detail:{key}}));
    const openedKey=key;
    requestAnimationFrame(()=>{
      if(workspace.hidden||activeModuleKey!==openedKey||generation!==moduleRenderGeneration)return;
      const target=$('.sv-module-crossbar',workspace)||$('.module-heading',workspace)||$('#moduleWorkspaceBody',workspace)||workspace;
      const dock=$('#studioApp .topbar')?.getBoundingClientRect().bottom;
      const top=Math.max(0,dock>0?target.getBoundingClientRect().top+window.scrollY-dock-8:target.getBoundingClientRect().top+window.scrollY-88);
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      window.scrollTo({top,behavior:reduced?'instant':'smooth'});
    });
    if(push&&!publicView){try{history.pushState({biglwaModule:key},'',(key==='map'||key==='politc')?'/studio?panel='+encodeURIComponent(key):(key==='orbit'?'/studio?view=orbit':'/studio/'+encodeURIComponent(key==='projects'?'visualz':key)))}catch{}}
  }
  window.openBIGLWAModule=openModule;
  // Authenticated Community Roles hydrate asynchronously from Firestore.
  // Refresh a Room/Lounge access gate after confirmed account restore/save,
  // without re-opening the module, changing history or scrolling the page.
  document.addEventListener('biglwa:community-profile-updated',()=>{
    if(activeModuleKey==='rooms'&&!workspace.hidden)renderRoom();
  });
  document.addEventListener('biglwa:google-state',()=>{
    if(workspace.hidden)return;
    if(activeModuleKey==='calendar')renderCalendar();
    if(activeModuleKey==='orbit')renderOrbitPage();
  });
  window.addEventListener('biglwa:orbit-imported',()=>{
    if(activeModuleKey==='archive') renderArchive();
    if(activeModuleKey==='feed'){
      if(window.__biglwaFeed&&typeof window.__biglwaFeed.refresh==='function') window.__biglwaFeed.refresh();
    }
  });
  window.addEventListener('biglwa:orbit-state-changed',()=>{
    if(activeModuleKey==='archive') renderArchive();
    if(activeModuleKey==='feed'){
      if(window.__biglwaFeed&&typeof window.__biglwaFeed.refresh==='function') window.__biglwaFeed.refresh();
    }
  });

  window.BigLWAOpenModule = (key) => openModule(key);
  const syncVeveLogoLabel=()=>{
    const logo=document.querySelector('#studioApp .studio-brand-row > a.brand.biglwa-block-brand');
    if(!logo)return;
    const title=activeModuleKey?'Return to Studio':'Studio home';
    logo.setAttribute('aria-label',title);
    logo.setAttribute('title',title);
  };
  document.addEventListener('biglwa:module-open',syncVeveLogoLabel);
  document.addEventListener('biglwa:module-close',syncVeveLogoLabel);
  // The Studio mark is always a return-home control. Veve has its own
  // permanent button; clicking the Studio symbol must never force Veve.
  document.addEventListener('click',event=>{
    const logo=event.target?.closest?.('#studioApp .studio-brand-row > a.brand.biglwa-block-brand');
    if(!logo||document.documentElement.classList.contains('biglwa-preview-mode'))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(activeModuleKey)closeModule();
    else window.BigLWAStudioMark?.refreshHome?.();
    // A home click refreshes the existing view; never open Orbit or Veve.
  },true);
  function closeModule(push=true){moduleRenderGeneration++;if(activeModuleKey==='stream')window.BigLWAStreamGuide?.parkInStudio?.();if(activeModuleKey==='orbit')window.BigLWAOrbitSpace?.detachPage?.();stopCamera();if(disposeMap){disposeMap();disposeMap=null}activeModuleKey='';delete workspace.dataset.moduleKey;main.classList.remove('module-view');workspace.hidden=true;body.innerHTML='';routeName.textContent='Module';document.dispatchEvent(new CustomEvent('biglwa:module-close'));if(push&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')){try{history.pushState({},'', '/studio')}catch{}}}
  moduleBack.addEventListener('click',()=>closeModule());
  workspace.addEventListener('change',event=>{
    const control=event.target.closest('[data-silent-update]');if(!control)return;
    const slot=quietUpdateKey(control.dataset.silentUpdate);
    if(slot)try{localStorage.setItem(slot,control.checked?'1':'0')}catch{console.warn('Could not save the update preference on this device.')}
  });
  workspace.addEventListener('submit',event=>{
    if(!activeModuleKey||activeModuleKey==='create')return;
    const values=[...new FormData(event.target).values()].some(value=>String(value||'').trim());if(!values)return;
    setTimeout(()=>recordStudioUpdate(activeModuleKey,`${labels[activeModuleKey]||'Studio'} updated`,'Saved from its widget page'),0);
  });
  workspace.addEventListener('click',event=>{
    const control=event.target.closest('[data-orbit-save],#saveDepop');if(!control||!activeModuleKey)return;
    setTimeout(()=>recordStudioUpdate(activeModuleKey,`${labels[activeModuleKey]||'Studio'} settings updated`,'Saved from its widget page'),0);
  });

  function latestOwnedWriting(key){
    // Account-owned Journal/Sqwib pages are authoritative, not the old
    // cross-account biglwaDraft_* browser mirror.
    const uid=String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'').trim();
    if(!uid)return null;
    try{
      const collection=JSON.parse(localStorage.getItem('biglwaWritingCollectionV1:'+uid+':'+key)||'null');
      const pages=Array.isArray(collection?.entries)?collection.entries.filter(item=>item&&String(item.content||'').trim()):[];
      return pages.sort((a,b)=>Date.parse(b.updatedAt||b.createdAt||0)-Date.parse(a.updatedAt||a.createdAt||0))[0]||null;
    }catch{return null}
  }
  function writingPreviewValue(key){
    return String(latestOwnedWriting(key)?.content||'').trim();
  }
  function writingPreviewDate(key){
    const entry=latestOwnedWriting(key);
    const d=new Date(entry?.updatedAt||entry?.createdAt||'');
    return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
  }
  function syncWritingPreviews(){
    // A signed-out visitor must never inherit the device owner's locally
    // stored writing. Journal shares only an explicit public snapshot.
    if(document.documentElement.classList.contains('biglwa-preview-mode')){
      const note=$('#studioApp #notes .note-paper');
      if(note){
        note.innerHTML='<span class="studio-private-writing">🔒 Sqwib · private</span>';
        note.setAttribute('aria-label','Sqwib is private');
      }
      // The public-profile presenter owns the immutable composition-book cover.
      // Do not replace this tile with asynchronous text on focus/module close:
      // that destroys the owner's cover and races the visitor's profile data.
      // Only the explicitly published Journal snapshot is read on its full page.
      const page=$('#studioApp #diary .diary-page');
      if(page)page.dataset.publicJournalViewer='1';
      return;
    }
    // The R-series title controller owns Sqwibbl/r markup and font spans.
    // Never revert it to the old Sqwidz label during writing-preview hydration.
    const journalLabel=$('#studioApp #diary .card-head h2');
    if(journalLabel&&journalLabel.textContent.trim()!=='Journal')journalLabel.textContent='Journal';
    const noteCard=$('#notes'),notePaper=noteCard&&$('.note-paper',noteCard),note=writingPreviewValue('notes');
    if(notePaper){
      if(notePaper._biglwaPlaceholderHTML===undefined)notePaper._biglwaPlaceholderHTML=notePaper.innerHTML;
      notePaper.classList.toggle('has-saved-writing',!!note);
      if(note){
        const savedAt=writingPreviewDate('notes')||new Date().toLocaleDateString(undefined,{month:'short',day:'numeric'});
        notePaper.innerHTML='<p class="studio-writing-preview-text">'+esc(note)+'</p><span class="studio-writing-preview-meta">saved '+esc(savedAt)+'</span>';
        notePaper.setAttribute('aria-label','Private Sqwib preview');
      }else{
        notePaper.innerHTML=notePaper._biglwaPlaceholderHTML||'';
        notePaper.setAttribute('aria-label','Open private Sqwib');
      }
    }
    const diaryCard=$('#diary'),diaryPage=diaryCard&&$('.diary-page',diaryCard);
    if(diaryPage){
      // The composition notebook is the permanent Studio thumbnail.
      if(diaryPage._biglwaPlaceholderHTML===undefined)diaryPage._biglwaPlaceholderHTML=diaryPage.innerHTML;
      diaryPage.classList.remove('has-saved-writing');
      if($('.studio-diary-preview',diaryPage))diaryPage.innerHTML=diaryPage._biglwaPlaceholderHTML||'';
      diaryPage.dataset.hasSavedEntries=String(Boolean(latestOwnedWriting('diary')));
      diaryPage.setAttribute('aria-label','Open Journal composition notebook');
    }
  }

  function readMapPreviewPins(){
    try{
      const value=JSON.parse(localStorage.getItem('biglwaMapPins')||'[]');
      return Array.isArray(value)?value.filter(pin=>pin&&typeof pin==='object'):[];
    }catch{return []}
  }
  function syncMapCardPreview(){
    const mapCard=$('#map');if(!mapCard)return;
    let slot=$('.studio-map-preview-slot',mapCard);
    if(!slot){
      slot=document.createElement('div');slot.className='studio-map-preview-slot';
      slot.setAttribute('aria-label','Map thumbnail. Open Map for interactive navigation.');
      const oldVisual=$('.studio-map-visual',mapCard),cta=$('.card-cta',mapCard);
      if(oldVisual)oldVisual.replaceWith(slot);else if(cta)cta.before(slot);else mapCard.appendChild(slot);
    }
    slot.setAttribute('aria-label','Interactive map preview');slot.dataset.mapPreviewOwner='module-pages';slot.style.position='relative';
    let actions=mapCard.querySelector(':scope > .studio-map-preview-actions');
    if(!actions){actions=document.createElement('div');actions.className='studio-map-preview-actions';actions.setAttribute('aria-label','Map preview controls')}
    if(!slot.querySelector('#biglwaStudioMiniMap')){
      slot.replaceChildren();
      const image=document.createElement('img');image.className='studio-map-still';
      image.src='/assets/studio-defaults/map-bikini-bottom-fallback.webp';image.alt='Bikini Bottom map';
      image.width=720;image.height=405;image.loading='lazy';image.decoding='async';
      const mini=document.createElement('iframe');mini.id='biglwaStudioMiniMap';
      mini.title='Interactive map — drag to explore, plus and minus to zoom';
      mini.className='studio-mini-map';mini.referrerPolicy='same-origin';
      mini.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden';
      const failure=document.createElement('div');failure.className='studio-map-preview-error';failure.hidden=true;
      const note=document.createElement('span');note.textContent='Map could not open. Your saved pins are safe.';
      failure.append(note);slot.append(image,mini,failure);
      let timeout,ready=false;
      const explore=document.createElement('button');explore.type='button';explore.className='studio-map-explore-action';explore.textContent='Explore map';
      const retry=document.createElement('button');retry.type='button';retry.className='studio-map-preview-retry';retry.textContent='Retry map ↻';retry.hidden=true;
      const fail=()=>{
        if(ready||!slot.isConnected)return;
        clearTimeout(timeout);slot.dataset.mapPreviewState='failed';mini.style.visibility='hidden';
        failure.hidden=false;actions.hidden=false;explore.hidden=true;retry.hidden=false;
      };
      const load=()=>{
        ready=false;slot.dataset.mapPreviewState='loading';failure.hidden=true;
        actions.hidden=true;explore.hidden=true;retry.hidden=true;mini.classList.remove('biglwa-map-unavailable');mini.style.visibility='hidden';clearTimeout(timeout);
        mini.src='/map-app.html?embed=1&preview=1&v=20261118-preview-guide&discovery=20261117-1&retry='+Date.now();
        timeout=setTimeout(fail,18000);
      };
      const listener=event=>{
        if(!slot.isConnected){clearTimeout(timeout);window.removeEventListener('message',listener);return}
        if(event.origin!==location.origin||event.source!==mini.contentWindow||!['biglwa:map-ready','biglwa:map-failed'].includes(event.data?.type))return;
        if(event.data.type==='biglwa:map-failed'){ready=false;fail();return}
        ready=true;clearTimeout(timeout);slot.dataset.mapPreviewState='ready';mini.classList.remove('biglwa-map-unavailable');
        mini.style.visibility='visible';failure.hidden=true;actions.hidden=true;explore.hidden=true;retry.hidden=true;
      };
      window.addEventListener('message',listener);mini.addEventListener('error',fail);
      explore.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();load()});
      retry.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();load()});
      actions.replaceChildren(explore,retry);slot.dataset.mapPreviewState='idle';
    }
    const mini=slot.querySelector('#biglwaStudioMiniMap'),pins=readMapPreviewPins();
    if(mini&&mini.dataset.pinCount!==String(pins.length)){mini.dataset.pinCount=String(pins.length);mini.contentWindow?.postMessage({type:'biglwa:map-preview-refresh'},location.origin)}
    if(actions.parentElement!==mapCard||actions.previousElementSibling!==slot)slot.after(actions);
    const openMap=mapCard.querySelector('.card-cta');
    if(openMap){if(actions.nextElementSibling!==openMap)actions.after(openMap);openMap.style.cssText=''}
    mapCard.querySelectorAll('.studio-mini-map-open').forEach(el=>el.remove());
  }

  function enhanceStudioCards(){
    // Update legacy Studio dock/navigation copy as well as the Journal widget.
    // Preserve the existing route IDs ("diary", "notes") and their saved data.
    document.querySelectorAll('#studioApp [data-open="diary"],#studioApp a[href="#diary"]').forEach(control=>{
      const leaf=[...control.querySelectorAll('b,span,small')].filter(node=>!node.children.length);
      if(!leaf.length&&!control.children.length)leaf.push(control);
      leaf.forEach(node=>{if(/^diary$/i.test(node.textContent.trim()))node.textContent='Journal'});
    });
    document.querySelectorAll('#studioApp [data-open="notes"],#studioApp a[href="#notes"]').forEach(control=>{
      const leaf=[...control.querySelectorAll('b,span,small')].filter(node=>!node.children.length);
      if(!leaf.length&&!control.children.length)leaf.push(control);
      leaf.forEach(node=>{if(/^(qwiky|quick|sqwib)\s*note$/i.test(node.textContent.trim()))node.textContent='Sqwib'});
    });
    const toolsCard=$('#tools');
     if(toolsCard){
       const sub=$('.sub',toolsCard);
       if(sub&&sub.textContent!=="every tool you'll ever need is here. we promise.")sub.textContent="every tool you'll ever need is here. we promise.";
       const cta=$('.card-cta',toolsCard);
       if(cta){cta.textContent='open tools';cta.dataset.open='tools';cta.setAttribute('aria-label','Open tools')}
     }
     const connectCard=$('#connect');
     if(connectCard){
       connectCard.querySelectorAll('button,a').forEach(control=>{
         for(const leaf of [control,...control.querySelectorAll('span,small,b,strong')]){
           if(leaf.children.length)continue;
           if(/^invite friends$/i.test(leaf.textContent.trim()))leaf.textContent='invite boo·kiniz';
         }
       });
     }
     const cameraCard=$('#camera'),cameraPreview=cameraCard&&$('.contact-sheet',cameraCard);
    if(cameraPreview){
      cameraPreview.classList.add('photobooth-reference-preview');
      cameraPreview.setAttribute('aria-label','Photo booth curtain preview');
      // Card enhancement runs again after navigation/imports. Preserve the
      // capture/sample strip owned by studio-booth-preview.js on every pass.
      if(!cameraPreview.querySelector(':scope > img')){
        const artwork=document.createElement('img');
        artwork.src='/assets/biglwa-booth-light-20261110.webp';
        artwork.alt='Red curtain for photo booth';
        artwork.width=1200;artwork.height=903;artwork.loading='lazy';
        cameraPreview.prepend(artwork);
      }
    }
    const archiveCard=$('#archive');
    if(archiveCard){
      archiveCard.dataset.widgetRoute='archive';

      // Deterministic Archive body: keep only the header/window controls,
      // then build exactly one temporary preview from the approved upload.
      [...archiveCard.children].forEach(el=>{
        if(el.matches('.card-head,.widget-window-controls,.window-controls,.widget-drag-handle'))return;
        el.remove();
      });

      const head=$('.card-head',archiveCard);
      const arrow=head&&$('.arrow-btn',head);
      if(arrow){arrow.dataset.open='archive';arrow.setAttribute('aria-label','Open Archive')}

      const copy=document.createElement('p');
      copy.className='sub';
      copy.textContent='Keep memories, media, references, and works in progress close.';

      const preview=document.createElement('button');
      preview.type='button';
      preview.className='archive-photo-preview';
      preview.dataset.open='archive';
      preview.setAttribute('aria-label','Open Archive');
      // The user's Windows wallpaper is the sole default Archive thumbnail.
      // Do not rebuild the former inline base64 portrait or race another loader:
      // it could overwrite the new default after the Studio had already painted.
      preview.classList.add('biglwa-archive-default-windows');
      preview.dataset.biglwaDefault20261029='1';
      preview.innerHTML='<img class="biglwa-windows-archive-photo" src="/assets/studio-defaults/archive-windows-hill.webp?v=20261029-win-default-2" alt="Green hills and a blue sky from the classic Windows desktop wallpaper" width="800" height="600" loading="eager" decoding="async">';
      preview.querySelector('img')?.addEventListener('error',()=>preview.classList.add('archive-preview-load-failed'));

      const cta=document.createElement('button');
      cta.className='card-cta';
      cta.type='button';
      cta.dataset.open='archive';
      cta.textContent='Open Archive →';

      archiveCard.append(copy,preview,cta);
    }
    for(const [id,title,copy,key] of [['calendar','Calendar','Your schedule, connected through Orbit.','calendar'],['connect','Connect','Invite friends to your creative community.','connect']]){
      const card=$('#'+id);if(!card)continue;
      [...card.children].forEach(el=>{if(!el.matches('.card-head,.widget-window-controls,.window-controls'))el.remove()});
      const content=document.createElement('div');content.innerHTML=(id==='calendar'?miniCalendarMarkup():'')+'<p>'+copy+'</p><button class="module-action" type="button" data-open="'+key+'">'+(key==='calendar'?'Open Calendar':'Invite friends')+'</button>';card.append(content);
    }
    function syncCollectiveFeedPreview(feedCard){
      if(!feedCard)return;
      const hero=$('#biglwaFeedHero',feedCard);
      if(!hero)return;
      // The Studio preview is owner-only; the full Collective Feed and Veve
      // separately query published community posts. feed-view.js enforces ownership.
      const feed=window.__biglwaFeed;
      if(feed?.refresh){
        Promise.resolve(feed.refresh()).catch(error=>
          console.warn('Studio Collective Feed thumbnail refresh:',error));
      }else if(feed?.renderHero){
        feed.renderHero(true);
      }
    }
    // One thumbnail renderer owns Boards. Do not recreate the legacy six-tile
    // grid over Pinterest's one-portrait + four-squares gallery.
    function syncStudioBoardsPreview(){
      const card=$('#boards');if(!card)return;
      card.dataset.widgetRoute='boards';
      const publicView=document.documentElement.classList.contains('biglwa-preview-mode')||
        Boolean(window.__biglwaPublicStorageView);
      if(publicView)return; // Never substitute this member's photos into a guest view.
      card.querySelectorAll('.board-collage,#biglwaStudioBoardsPreview').forEach(el=>el.remove());
      window.__biglwaRefreshBoardsThumbnail?.();
    }
    const feedCard=$('#feed');
    if(feedCard){
      feedCard.dataset.widgetRoute='feed';
      let hero=$('#biglwaFeedHero',feedCard);
      if(!hero){
        hero=document.createElement('div');hero.id='biglwaFeedHero';hero.className='biglwa-feed-hero';
        const cta=$('.card-cta',feedCard);
        if(cta)cta.before(hero);else feedCard.appendChild(hero);
      }
      syncCollectiveFeedPreview(feedCard);
      const refresh=()=>syncCollectiveFeedPreview(feedCard);
      if(!feedCard.dataset.previewBound){
        feedCard.dataset.previewBound='1';
        document.addEventListener('biglwa:feed-ready',refresh);

        window.addEventListener('biglwa:orbit-imported',refresh);
        window.addEventListener('biglwa:orbit-state-changed',refresh);
        document.addEventListener('biglwa:pinterest-status',refresh);
      }
    }
    syncStudioBoardsPreview();
    const boardsCard=$('#boards');
    if(boardsCard&&!boardsCard.dataset.pinPreviewBound){
      boardsCard.dataset.pinPreviewBound='1';
      document.addEventListener('biglwa:pinterest-preview-updated',syncStudioBoardsPreview);
      document.addEventListener('biglwa:pinterest-status',syncStudioBoardsPreview);
    }
    let mapCard=$('#map');
    if(!mapCard){
      const masonry=$('#studioApp .masonry');
      if(masonry){
        mapCard=document.createElement('article');
        mapCard.id='map';
        mapCard.className='card studio-map-card';
        mapCard.dataset.search='map places pins memories projects locations geography';
        mapCard.dataset.widgetRoute='map';
        mapCard.innerHTML='<div class="card-head"><div><span class="card-icon" aria-hidden="true">⌖</span><h2>Map</h2></div><button class="arrow-btn" type="button" data-open="map" aria-label="Open Map">→</button></div><p class="sub">Pin places, memories, and projects.</p><div class="studio-map-preview-slot" aria-live="polite"></div><button class="card-cta" type="button" data-open="map">Open Map →</button>';
        const calendar=$('#calendar');
        if(calendar&&calendar.parentElement===masonry)calendar.insertAdjacentElement('afterend',mapCard);else masonry.appendChild(mapCard);
      }
    }
    if(mapCard){
      mapCard.classList.add('studio-map-card');
      mapCard.dataset.widgetRoute='map';
      mapCard.dataset.search=(mapCard.dataset.search||'')+' map places pins memories projects locations geography';
      const arrow=$('.arrow-btn',mapCard);if(arrow){arrow.dataset.open='map';arrow.setAttribute('aria-label','Open Map')}
      mapCard.querySelectorAll('.card-cta').forEach(button=>{button.dataset.open='map'});
      syncMapCardPreview();
    }
    if(!$('#politc')){
      const masonry=$('#studioApp .masonry');
      if(masonry){
        const card=document.createElement('article');
        card.id='politc';card.className='card studio-politc-card';
        card.dataset.widgetRoute='politc';
        card.dataset.search='politc politics political pendulum votes election voting united nations un al jazeera genocide watch hunting season cunting season';
        card.innerHTML='<div class="card-head"><div><span class="card-icon politc-studio-symbol" aria-hidden="true"><img src="/assets/politc-nyame-baatanpa.svg?v=20261014-1" alt="" width="34" height="34"></span><h2>Politque</h2></div><button class="arrow-btn" type="button" data-open="politc" aria-label="Open Politque">→</button></div><p class="sub">Wanted posters, Hunting Season, Cunting Season, the political pendulum, and world civic resources.</p><button class="card-cta" type="button" data-open="politc">Open Politque →</button>';
        const roomsCard=$('#rooms');if(roomsCard&&roomsCard.parentElement===masonry)roomsCard.insertAdjacentElement('afterend',card);else masonry.appendChild(card);
      }
    }
    const calendarCard=$('#studioApp #calendar');
    if(calendarCard&&!calendarCard.dataset.search?.includes('tea crush tuesday')){
      calendarCard.dataset.search=[calendarCard.dataset.search,'wcw wcm woman crush wednesday mcm man crush monday tea crush tuesday'].filter(Boolean).join(' ');
    }
    // Recovered Studio cards must receive the same symbol and route as newly created cards.
    const politcCard=$('#studioApp #politc');
    if(politcCard){
      politcCard.dataset.widgetRoute='politc';
      const badge=$('.card-icon',politcCard);
      if(badge&&!badge.querySelector('img[src*="politc-nyame-baatanpa"]')){
        badge.classList.add('politc-studio-symbol');
        badge.innerHTML='<img src="/assets/politc-nyame-baatanpa.svg?v=20261014-1" alt="" width="34" height="34">';
      }
      politcCard.querySelectorAll('.card-cta,.arrow-btn').forEach(button=>{button.dataset.open='politc';button.setAttribute('aria-label','Open Politque');});
    }
    if(!$('#tools')){
      const masonry=$('#studioApp .masonry');
      if(masonry){
        const toolsCard=document.createElement('article');
        toolsCard.id='tools';
        toolsCard.className='card studio-tools-card';
        toolsCard.dataset.search='tools pdf compression youtube mp3 mp4 download converter file image audio video convert';
        toolsCard.dataset.widgetRoute='tools';
        toolsCard.innerHTML='<div class="card-head"><div><span class="card-icon" aria-hidden="true">🛠</span><h2>l&#39;wazi</h2></div><button class="arrow-btn" type="button" data-open="tools" aria-label="Open l&#39;wazi">→</button></div><p class="sub">every tool you\'ll ever need is here. we promise.</p><button class="card-cta" type="button" data-open="tools">open tools</button>';
        const mapRef=$('#map');
        if(mapRef&&mapRef.parentElement===masonry)mapRef.insertAdjacentElement('afterend',toolsCard);else masonry.appendChild(toolsCard);
      }
    }
  }
  setTimeout(()=>{enhanceStudioCards();syncTrophyCard();syncWritingPreviews()},80);
  window.addEventListener('storage',event=>{if(event.key==='biglwaMapPins')syncMapCardPreview();if(event.key?.startsWith('biglwaWritingCollectionV1:')||event.key==='biglwaDraft_notes'||event.key==='biglwaDraft_diary')syncWritingPreviews()});
  window.addEventListener('focus',()=>{syncMapCardPreview();syncWritingPreviews()});
  document.addEventListener('biglwa:writing-saved',syncWritingPreviews);
  document.addEventListener('biglwa:module-close',()=>{syncMapCardPreview();syncWritingPreviews()});

  document.addEventListener('click',e=>{if(e.target.closest('#moduleWorkspace'))return;const directory=e.target.closest('.hero-action-bar a[href^="#"]');const mobile=e.target.closest('#mobileCreate');const trigger=e.target.closest('[data-open],.arrow-btn');if(!directory&&!mobile&&!trigger)return;let key=mobile?'veve':directory?(directory.getAttribute('href')||'').replace(/^#/,''):trigger.dataset.open;if(key==='home'){e.preventDefault();e.stopImmediatePropagation();closeModule();window.scrollTo({top:0,behavior:'smooth'});return}if(key==='desk')key='create';const card=trigger?.closest('.card');const cardKey=card?.id;if(!known.has(String(key||'').toLowerCase())&&cardKey)key=cardKey;if(!key&&cardKey)key=cardKey;if(!key||!known.has(String(key).toLowerCase()))return;e.preventDefault();e.stopImmediatePropagation();openModule(key,trigger?.dataset.open||'')},true);
  const cleanStudioModulePath=()=>{try{const parts=location.pathname.replace(/^\/+|\/+$/g,'').split('/').filter(Boolean).map(x=>decodeURIComponent(x).toLowerCase());if(parts[0]!=='studio'||parts.length!==2)return '';return known.has(parts[1])?parts[1]:''}catch{return ''}};
  // Every OAuth worker returns with a one-use handoff or a status flag. The
  // client scripts read those flags while they load, before this router runs;
  // without listing all of them here, canonicalizeLegacyView() rewrites the
  // URL to /studio and the member lands back on a plain Studio with no
  // acknowledgement and no Orbit panel showing the new connection.
  const ORBIT_CALLBACK_PARAMS=['instagram_handoff','instagram_error',
    'pinterest_handoff','pinterest_error','tiktok_handoff','tiktok_error',
    'orbit_provider','orbit_status','orbit_error',
    'facebook_login','facebook_login_error'];
  // Provider clients consume their one-time handoff params before this module
  // runs. They leave a short-lived marker so a real OAuth return is not treated
  // as a stale ?view=orbit tab. Consume it once: both the canonicalizer and the
  // initial view resolver below need to see the same answer.
  let recentOrbitCallback=false;
  try{
    const raw=sessionStorage.getItem('biglwa:orbit-callback-return');
    const age=Date.now()-Number(raw||0);
    if(raw&&Number.isFinite(age)&&age>=0&&age<15000)recentOrbitCallback=true;
    sessionStorage.removeItem('biglwa:orbit-callback-return');
  }catch(error){}
  const explicitOrbitReturn=params=>params.get('orbit_return')==='1'||
    params.get('nav')==='1'||recentOrbitCallback||
    ORBIT_CALLBACK_PARAMS.some(key=>params.has(key));
  const routeViewFromUrl=()=>{
    const params=new URLSearchParams(location.search);
    if(location.pathname.replace(/\/+$/,'')==='/studio'&&['map','politc'].includes(params.get('panel')))return params.get('panel');
    const legacy=(params.get('view')||'').toLowerCase();
    if(legacy==='orbit'&&!explicitOrbitReturn(params))return cleanStudioModulePath();
    return legacy&&known.has(legacy)?legacy:cleanStudioModulePath();
  };
  const canonicalizeLegacyView=()=>{
    const params=new URLSearchParams(location.search),legacy=(params.get('view')||'').toLowerCase();
    if(!legacy||!known.has(legacy))return;
    if(legacy==='orbit'){
      // A stale ?view=orbit from a previous tab is not an OAuth request.
      // Keep authentic handoff parameters intact until the provider reads them.
      if(!explicitOrbitReturn(params))try{history.replaceState({},'','/studio')}catch{}
      return;
    }
    try{history.replaceState({biglwaModule:legacy},'',
      ['map','politc'].includes(legacy)?`/studio?panel=${encodeURIComponent(legacy)}`:
       `/studio/${encodeURIComponent(legacy)}`)}catch{}
  };
  window.addEventListener('popstate',()=>{const v=routeViewFromUrl();if(v)openModule(v,'',false);else closeModule(false)});
  // A bfcache return restores the DOM exactly as it was when OAuth navigated away,
  // including a disabled connect button. Re-arm it; there is no iOS refresh button.
  window.addEventListener('pageshow',event=>{if(event.persisted)body.querySelectorAll('[data-orbit-connect]').forEach(button=>{button.disabled=false})});
  // Map stays on the authenticated Studio route, even when an older deep link is opened.
  const deepPanel=location.pathname.match(/^\/studio\/(map|politc)\/?$/i);
  if(deepPanel){const panel=deepPanel[1].toLowerCase();try{history.replaceState({biglwaModule:panel},'','/studio?panel='+panel)}catch{}}
  canonicalizeLegacyView();
  const initialView=routeViewFromUrl();if(initialView)setTimeout(()=>openModule(initialView,'',false),80);
})();

/* Trophy Case → personal sticker shelf (explicit member action). */
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-trophy-sticker]');if(!b)return;const row=b.closest('.trophy-entry');b.disabled=true;try{await import('/creative-sticker-shelf-20261129.js');await window.BigLWAStickerShelf.trophy(row.querySelector('h3').textContent,row.querySelector('.trophy-kind').textContent);b.textContent='saved'}catch(error){b.textContent='retry sticker';b.title=error.message}finally{b.disabled=false}});

/* BIG LWA Messenger readiness panel. Read-only inventory of OAuth/link packages already available in Orbit; starts no login and sends no message. */
(()=>{
'use strict';
if(window.BigLWAMessenger)return;
const css='#biglwaMessengerPackages{margin-top:16px}#biglwaMessengerPackages .messenger-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:10px}#biglwaMessengerPackages .messenger-head h2{margin:0}#biglwaMessengerPackages .messenger-head p{margin:0;flex:1 1 320px;min-width:0}#biglwaMessengerPackages .messenger-totals{padding:4px 9px;border:1px solid #694a8140;border-radius:999px;background:#fffaf5b8;font:700 10px/1.4 system-ui;color:#513f45;white-space:nowrap}#biglwaMessengerPackages .messenger-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:10px}#biglwaMessengerPackages .messenger-card{display:grid;gap:7px;min-width:0;padding:11px 12px;border:1px solid #69548133;border-radius:12px;background:#fffaf59e}#biglwaMessengerPackages .messenger-card header{display:flex;align-items:center;gap:7px;min-width:0}#biglwaMessengerPackages .messenger-dot{width:11px;height:11px;flex:0 0 11px;border-radius:50%;box-shadow:1px 2px 0 #462d5033}#biglwaMessengerPackages .messenger-card h3{margin:0;font:700 13px/1.3 system-ui}#biglwaMessengerPackages .messenger-state{margin-left:auto;padding:2px 6px;border-radius:999px;background:#ece4dc;color:#5d4c52;font:800 8px/1.5 system-ui;text-transform:uppercase;letter-spacing:.05em;white-space:nowrap}#biglwaMessengerPackages .messenger-state[data-state=ready]{background:#dcecdf;color:#315c3c}#biglwaMessengerPackages .messenger-state[data-state=partial]{background:#f7e7c8;color:#6b511c}#biglwaMessengerPackages .messenger-state[data-state=setup]{background:#eadfe5;color:#6d4055}#biglwaMessengerPackages .messenger-items{display:flex;flex-wrap:wrap;gap:4px;margin:0;padding:0;list-style:none}#biglwaMessengerPackages .messenger-items li{padding:2px 6px;border:1px solid #69548129;border-radius:6px;background:#fffa;font:600 9px/1.5 system-ui;color:#59484d;overflow-wrap:anywhere}#biglwaMessengerPackages .messenger-note{margin:0;font:500 10px/1.45 system-ui;color:#75665f}#biglwaMessengerPackages .messenger-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}#biglwaMessengerPackages .messenger-actions button{padding:5px 9px;border:1px solid #b99fa5;border-radius:7px;background:#fffaf5;color:#543e47;cursor:pointer;font:700 9px/1.3 system-ui}@media(max-width:520px){#biglwaMessengerPackages .messenger-grid{grid-template-columns:1fr}}';
document.head.append(Object.assign(document.createElement('style'),{id:'biglwa-messenger-style',textContent:css}));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=[
{id:'instagram',name:'Instagram',tint:'#ffab63',items:['instagram_business_basic','instagram_business_manage_messages','instagram_business_manage_insights'],note:'Messaging access is requested only by Live sync · pro on a creator or business account. It still needs a real phone connect before it is a live channel.'},
{id:'tiktok',name:'TikTok',tint:'#772dcc',items:['user.info.basic','authorized public videos','secondary account when approved'],note:'Current TikTok packages cover profile and public media discovery. TikTok does not expose a direct chat package here.'},
{id:'snapchat',name:'Snapchat',tint:'#ffeb00',items:['Login Kit external ID','display name','Bitmoji avatar'],note:'Login Kit identity is configured. Public Profile/Spotlight and messaging require separate approvals and are not claimed here.'},
{id:'whatsapp',name:'WhatsApp',tint:'#25d366',items:['WABA app access pending','Cloud API phone pending','approved templates pending'],note:'Meta Developer is not signed in here, so no Cloud API app, token, or phone number was created. You can save a WhatsApp link in Orbit now.'}
];
function status(p){
 if(p.id==='instagram'){const s=window.__biglwaInstagramOrbit?.state||{};return s.connected&&!s.needsReauth?['Connected','ready']:(s.needsReauth||s.error||s.sessionLookupError?['Reconnect','partial']:['Not connected','idle'])}
 if(p.id==='tiktok'){const s=window.__biglwaTikTokOrbit?.state||{};return s.connected&&!s.videoPermissionPending?['Connected','ready']:(s.connected||s.lastError||s.videoLoadError?['Profile only','partial']:['Not connected','idle'])}
 if(p.id==='snapchat'){const row=window.BigLWAOrbitOAuth?.get?.('snapchat'),h=window.BigLWAOrbitOAuth?.configured?.('snapchat')||{};return row?.verifiedFromProvider&&!row.needsReauth?['Connected','ready']:(row?['Reconnect','partial']:(h.configured?['Configured','partial']:['Setup needed','setup']))}
 const links=window.BigLWAOrbitAccountLinks?.get?.()||{};return links.whatsapp?['Link saved','ready']:['Meta pending','setup'];
}
function render(root){
 const ready=P.filter(p=>status(p)[1]==='ready').length;
 root.innerHTML='<div class="messenger-head"><h2>Messenger readiness</h2><p>Packages already granted or saved by your Orbit connections. This is a read-only inventory; it starts no login and sends no message.</p><span class="messenger-totals">'+ready+' connected · '+P.length+' tracked</span></div><div class="messenger-grid">'+P.map(p=>{const s=status(p);return '<article class="messenger-card" data-messenger-card="'+esc(p.id)+'"><header><i class="messenger-dot" style="background:'+esc(p.tint)+'" aria-hidden="true"></i><h3>'+esc(p.name)+'</h3><span class="messenger-state" data-state="'+esc(s[1])+'">'+esc(s[0])+'</span></header><ul class="messenger-items">'+p.items.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul><p class="messenger-note">'+esc(p.note)+'</p><div class="messenger-actions"><button type="button" data-messenger-open="'+esc(p.id)+'">Manage in Orbit</button></div></article>'}).join('')+'</div>';
}
function ensure(){const root=document.getElementById('biglwaMessengerPackages');if(!root||root.dataset.messengerReady==='1')return;root.dataset.messengerReady='1';if(root.dataset.messengerBound!=='1'){root.dataset.messengerBound='1';root.addEventListener('click',e=>{const b=e.target.closest('[data-messenger-open]');if(!b)return;e.preventDefault();e.stopPropagation();window.openBIGLWAModule?.('orbit');document.querySelector('#moduleWorkspace[data-module-key="orbit"] [data-orbit-row="'+b.dataset.messengerOpen+'"]')?.scrollIntoView?.({block:'center',behavior:'smooth'})})}render(root)}
const refresh=()=>{const root=document.getElementById('biglwaMessengerPackages');if(root?.isConnected)render(root)};
document.addEventListener('biglwa:module-open',e=>{if(e.detail?.key==='orbit')ensure()});
document.addEventListener('biglwa:new-orbit-status',refresh);document.addEventListener('biglwa:tiktok-status',refresh);
new MutationObserver(()=>ensure()).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState!=='loading')ensure();else document.addEventListener('DOMContentLoaded',ensure,{once:true});
window.BigLWAMessenger=Object.freeze({ensure,refresh,snapshot:()=>P.map(p=>({...p,status:status(p)}))});
})();

/* Politque live coverage desk: bundled into the existing module-pages request. */
(()=>{
'use strict';
if(window.__biglwaPolitcLiveNews20261228)return;
window.__biglwaPolitcLiveNews20261228=true;
const dataUrl='/assets/discovery/politque-rss-latest.json';
let cached=null,loading=null;
const safeUrl=value=>{try{const url=new URL(String(value||''),location.origin);return (url.protocol==='https:'&&url.origin!==location.origin)||(url.origin===location.origin&&url.pathname.startsWith('/'))?url.href:''}catch{return ''}};
const text=(value,max=1400)=>String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const el=(tag,cls,copy)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(copy)node.textContent=copy;return node};
async function load(force=false){
 if(cached&&!force)return cached;
 if(loading&&!force)return loading;
 loading=(async()=>{
  const response=await fetch(dataUrl+(force?'?refresh='+Date.now():''),{cache:force?'no-store':'default',credentials:'omit'});
  if(!response.ok)throw Error('News feed unavailable');
  const data=await response.json();cached=data&&typeof data==='object'?data:{editorial:[],stories:[]};return cached;
 })().finally(()=>{loading=null});
 return loading;
}
function dateLabel(value){
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
 return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(date);
}
function listOfStories(data){
 const editorial=Array.isArray(data?.editorial)?data.editorial:[];
 const live=Array.isArray(data?.stories)?data.stories:[];
 const seen=new Set(),rows=[];
 for(const row of [...editorial,...live]){
  const key=text(row.id||row.title,200).toLowerCase();if(!key||seen.has(key))continue;seen.add(key);
  const editorialSource=editorial.includes(row),stamp=new Date(row.updatedAt||row.publishedAt||row.scrapedAt||0).getTime();
  const breaking=(editorialSource&&Number.isFinite(stamp)&&Date.now()-stamp>=0&&Date.now()-stamp<72*60*60*1000)||/\b(breaking|developing|live updates?)\b/i.test(String(row.title||''));
  rows.push({...row,_editorial:editorialSource,_breaking:breaking});
 }
 rows.sort((a,b)=>Number(b._breaking)-Number(a._breaking)||new Date(b.updatedAt||b.publishedAt||b.scrapedAt||0)-new Date(a.updatedAt||a.publishedAt||a.scrapedAt||0));
 return rows.slice(0,12);
}
function coverage(row){
 const values=[row.leftPercent,row.centerPercent,row.rightPercent];
 if(!values.every(v=>Number.isFinite(Number(v))))return null;
 const sum=values.reduce((a,b)=>a+Number(b),0);if(sum<=0||sum>115)return null;
 return values.map(v=>Math.max(0,Math.min(100,Number(v))));
}
function makeStoryCard(row){
 const card=el('article','politc-news-story');
 if(row._breaking)card.classList.add('is-breaking');
 card.append(el('div','politc-news-kicker',row._breaking?'BREAKING · MULTI-SOURCE ROUNDUP':row._editorial?'EDITORIAL SOURCE ROUNDUP':'COVERAGE CHECK · MONITORED FEEDS'));
 card.append(el('h4','',text(row.title,230)));
 card.append(el('p','politc-news-summary',text(row.summary||'Open the source links for current reporting.',1200)));
 const imageUrl=safeUrl(row.imageUrl);
 if(imageUrl){const image=el('img','politc-news-image');image.src=imageUrl;image.alt=text(row.title,180);image.loading='lazy';image.decoding='async';card.append(image);if(row.imageAttribution)card.append(el('small','politc-news-date',text(row.imageAttribution,160)))}
 const breadth=row.coverageBreadth;
 if(breadth&&Number.isFinite(Number(breadth.outletCount))){
  const panel=el('div','politc-coverage-breadth');
  panel.append(el('strong','',Number(breadth.outletCount)+' distinct publisher'+(Number(breadth.outletCount)===1?'':'s')+' · '+(Array.isArray(breadth.regions)?breadth.regions.length:0)+' regions'));
  if(Array.isArray(breadth.outlets)&&breadth.outlets.length)panel.append(el('small','', 'Outlets: '+breadth.outlets.slice(0,7).map(name=>text(name,45)).join(' · ')));
  if(Number.isFinite(Number(row.articleCount))&&Number(row.articleCount)>1)panel.append(el('small','',Number(row.articleCount)+' similar headlines grouped by BIG LWA'));
  if(Array.isArray(breadth.regions)&&breadth.regions.length)panel.append(el('small','', 'Publisher origins: '+breadth.regions.slice(0,5).map(name=>text(name,40)).join(' · ')));
  if(Array.isArray(breadth.languages)&&breadth.languages.length)panel.append(el('small','', 'Languages: '+breadth.languages.slice(0,5).join(' · ')));
  if(Number.isFinite(Number(breadth.feedCount))&&Number(breadth.feedCount)>1)panel.append(el('small','', 'Across '+breadth.feedCount+' monitored feeds'));
  if(Number(breadth.outletCount)<=1||breadth.status==='limited-in-monitored-feeds')panel.append(el('small','politc-news-gap','Limited coverage in BIG LWA’s monitored feeds. This is a feed-sample gap, not proof that other outlets ignored the story.'));
  panel.append(el('small','politc-news-disclaimer','Coverage breadth counts distinct publishers in our selected feeds. It is not a political-bias, ownership, or factuality rating.'));
  card.append(panel);
 }
 const reportSources=Array.isArray(row.sources)?row.sources.slice(0,12):[];
 if(reportSources.length>1){
  const compare=el('details','politc-news-compare');
  const toggle=el('summary','', 'Compare '+reportSources.length+' publisher reports');
  const list=el('ul','politc-news-report-list');
  for(const source of reportSources){
   const url=safeUrl(source.url||source.articleUrl||source.link);if(!url)continue;
   const item=el('li','politc-news-report-item');
   const link=el('a','',text(source.title||row.title,190));link.href=url;link.target='_blank';link.rel='noopener noreferrer';item.append(link);
   const meta=[source.outlet||source.source||'Publisher',source.region,source.language,dateLabel(source.publishedAt)].filter(Boolean);
   item.append(el('small','',meta.join(' · ')));
   if(source.summary)item.append(el('p','',text(source.summary,320)));
   list.append(item);
  }
  compare.append(toggle,list);card.append(compare);
 }
 const date=text(row.updatedAt||row.publishedAt||row.scrapedAt,80);
 if(date)card.append(el('small','politc-news-date',(row.updatedAt?'Updated ':'Published ')+dateLabel(date)));
 const tags=[...(Array.isArray(row.topics)?row.topics:[]),...(Array.isArray(row.interests)?row.interests:[]),...(Array.isArray(row.places)?row.places:[])].map(v=>text(v,60)).filter(Boolean).slice(0,7);
 if(tags.length)card.append(el('small','politc-news-disclaimer',tags.join(' · ')));
 const actions=el('div','politc-news-actions'),primary=safeUrl(row.storyUrl||row.url);
 if(primary){const a=el('a','politc-news-link','Open article ↗');a.href=primary;a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}
 if(actions.childElementCount)card.append(actions);
 if(row._editorial)card.append(el('small','politc-news-disclaimer','BIG LWA editorial source roundup. Statements from governments remain attributed; this page does not independently verify claims.'));
 return card;
}
function createGovMap(){
 const section=el('section','politc-gov-map'),head=el('div','politc-gov-map-heading');
 head.append(el('div','politc-news-kicker','HOW TO FOLLOW PUBLIC POWER'),el('h3','','Government information map'),el('p','','Start with the institution that creates, carries out, reviews or publishes the action. These are navigation routes, not endorsements.'));
 const grid=el('div','politc-gov-branches');
 const branches=[
  {title:'Executive',copy:'President, departments and agencies',links:[['White House','https://www.whitehouse.gov/'],['USA.gov agencies','https://www.usa.gov/agency-index']]},
  {title:'Legislative',copy:'Congress, bills, hearings and oversight',links:[['Congress.gov','https://www.congress.gov/'],['Committee hearings','https://www.congress.gov/committees']]},
  {title:'Judicial',copy:'Courts, opinions and case records',links:[['Supreme Court','https://www.supremecourt.gov/'],['Federal courts','https://www.uscourts.gov/']]},
  {title:'Public records',copy:'Published rules, reports and documents',links:[['GovInfo','https://www.govinfo.gov/'],['Federal Register','https://www.federalregister.gov/']]}
 ];
 for(const branch of branches){
  const item=el('article','politc-gov-branch');item.append(el('h4','',branch.title),el('p','',branch.copy));
  const links=el('div','politc-gov-links');
  for(const [label,url] of branch.links){const a=el('a','',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}
  item.append(links);grid.append(item);
 }
 const footer=el('div','politc-gov-map-footer'),columbia=el('a','','Columbia Journalism School · GovInfo 101 ↗');
 columbia.href='https://blogs.library.columbia.edu/journalism/2014/02/govinfo101/';columbia.target='_blank';columbia.rel='noopener noreferrer';
 footer.append(columbia,el('small','','An original BIG LWA navigation guide. It does not reproduce the referenced print map.'));
 section.append(head,grid,footer);return section;
}
function renderDesk(board){
 if(board.querySelector('.politc-news-desk'))return;
 const desk=el('section','politc-news-desk');desk.setAttribute('aria-label','Breaking news and coverage');
 const head=el('header','politc-news-head'),intro=el('div','');
 intro.append(el('div','politc-news-kicker','POLITQUE · NEWS DESK'),el('h2','','Breaking news & coverage'),el('p','','Compare which publishers and regions report the same event, see where our monitored feed sample is thin, and trace policy back to public records. Coverage groups are BIG LWA comparisons, not political-bias or truth ratings.'));
 const status=el('p','politc-news-status','Loading source-linked reporting…');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const refresh=el('button','politc-news-refresh','Refresh news ↻');refresh.type='button';
 head.append(intro,status,refresh);
 const cards=el('div','politc-news-grid'),gov=createGovMap();desk.append(head,cards,gov);
 const anchor=board.querySelector('.politc-grid');if(anchor)board.insertBefore(desk,anchor);else board.prepend(desk);
 async function draw(force=false){
  status.textContent='Checking the latest source-linked coverage…';refresh.disabled=true;
  try{
   const data=await load(force),rows=listOfStories(data);cards.replaceChildren();
   rows.forEach(row=>cards.append(makeStoryCard(row)));
   if(!rows.length)cards.append(el('p','politc-news-status','No story clusters are available yet. Check the linked reporting desks below.'));
   const time=data.generatedAt?dateLabel(data.generatedAt):'';
   const healthy=Array.isArray(data.feedHealth)?data.feedHealth.filter(feed=>feed.ok).length:0;
   const total=Array.isArray(data.feedHealth)?data.feedHealth.length:Number(data.feedCount||0);
   status.textContent=(data.status==='live'?'BIG LWA public feeds · '+healthy+'/'+total+' healthy':'Editorial/source snapshot · waiting for first successful feed refresh')+(time?' · refreshed '+time:'');
   updateStudioThumbnail(data);
  }catch{
   cards.replaceChildren(el('p','politc-news-status','The news snapshot could not be refreshed. Use the public reporting links and try again.'));
   status.textContent='News snapshot unavailable · source links remain available below.';
  }finally{refresh.disabled=false}
 }
 refresh.addEventListener('click',()=>draw(true));void draw();
}
function updateStudioThumbnail(data){
 const card=document.querySelector('#studioApp .masonry #politc, #studioApp .masonry [data-widget-id="politc"], #studioApp .masonry [data-widget-id="politique"], #studioApp .masonry [data-widget-label="Politque"], #studioApp .masonry [data-widget-label="Politique"]');
 if(!card)return;
 const rows=listOfStories(data),row=rows.find(item=>item._breaking)||rows[0];if(!row)return;
 const fresh=Boolean(row._breaking),key=text(row.id||row.title,200);
 const title=text(row.title,110),stamp=dateLabel(row.updatedAt||row.publishedAt||row.scrapedAt);
 const label=fresh?'BREAKING · NEWS DESK':'NEWS DESK · LATEST';
 const previous=card.querySelector('.politc-breaking-thumbnail');
 // Studio's shared DOM observer can refresh this module frequently. Do not
 // mutate the widget unless the source story or its displayed state changed.
 if(previous&&previous.dataset.storyKey===key&&previous.dataset.breaking===String(fresh)&&
    previous.querySelector('strong')?.textContent===title&&
    previous.querySelector('.politc-breaking-thumbnail-label')?.textContent===label&&
    previous.querySelector('small')?.textContent==='Source-linked · '+stamp)return;
 const link=el('a','politc-breaking-thumbnail');
 link.href='#politc';link.dataset.storyKey=key;link.dataset.breaking=String(fresh);
 link.setAttribute('aria-label','Open Politque: '+title);
 link.append(el('span','politc-breaking-thumbnail-label',label));
 link.append(el('strong','',title));
 link.append(el('small','','Source-linked · '+stamp));
 link.addEventListener('click',event=>{
  event.preventDefault();
  const route=document.querySelector('#studioApp [data-open="politc"],#studioApp [data-widget-route="politc"],#studioApp [data-sidebar-route="politc"],#studioApp [data-open="politique"]');
  if(route)route.click();else{location.hash='politc';window.__biglwaOpenSearchRoute?.('politc')}
 });
 if(previous)previous.replaceWith(link);
 else{
  const anchor=card.querySelector('.sub')||card.querySelector('.card-body')||card;
  anchor.insertAdjacentElement('afterend',link);
 }
}
function refresh(){
 const workspace=document.querySelector('#studioApp #moduleWorkspace[data-module-key="politc"]');
 const body=workspace?.querySelector('#moduleWorkspaceBody'),board=body?.querySelector('.politc-board');
 if(board)renderDesk(board);
 load().then(updateStudioThumbnail).catch(()=>{});
}
const observer=new MutationObserver(refresh);
function boot(){
 const root=document.querySelector('#studioApp')||document.body;
 observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-module-key','hidden']});
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();