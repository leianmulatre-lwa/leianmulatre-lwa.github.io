/* BIG LWA shortcut selection + member Aura accent.
   Tracks the live Studio route; never reads or stores private profile data. */
(()=> {
 'use strict';
 if(window.BigLWAStudioShortcutAura)return;
 const ALIASES={camera:'booth',sqwib:'notes',sqwidz:'notes',notes:'notes',room:'rooms',myfeed:'feed',journal:'diary',visualz:'projects',project:'projects',politique:'politc',lwazi:'tools'};
 const norm=value=>{const key=String(value||'').trim().replace(/^#|\/$/g,'').toLowerCase();return ALIASES[key]||key};
 let app=null,bar=null,lastRoute='',queued=false,appObserver=null,appStyleObserver=null,auraObserver=null;
 const style=document.createElement('style');style.id='biglwa-shortcut-aura-style';
 style.textContent=`
#studioApp .hero-action-bar [data-shortcut-route]{box-sizing:border-box!important;position:relative!important}
#studioApp .hero-action-bar .studio-veve-launcher{border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.16)!important}
#studioApp .hero-action-bar [data-shortcut-route].is-current:not(.studio-veve-launcher){border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;background:rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.15)!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.12)!important}
#studioApp .hero-action-bar .studio-veve-launcher.is-current{border-width:2px!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.22),0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.18)!important}
/* Active Neck shortcuts borrow the full Aura light, not just a selected outline. */
#studioApp .hero-action-bar [data-shortcut-route].is-current:not(.studio-veve-launcher){
 background-image:radial-gradient(ellipse at 50% 48%,rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.34),rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.12) 58%,transparent 100%)!important;
 border-color:rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;
 box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.28),inset 0 0 16px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.24),0 0 14px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.3)!important;
 filter:drop-shadow(0 0 5px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.28))!important;
}
#studioApp .hero-action-bar .studio-veve-launcher.is-current{
 box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.32),inset 0 0 15px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.24),0 0 12px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.28)!important;
 background-image:radial-gradient(ellipse at center,rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.2),transparent 75%)!important;
}`;
 function toRgb(value){
  const raw=String(value||'').trim();
  if(/^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(raw))return raw;
  const hex=raw.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
  if(hex){const h=hex[1].length===3?hex[1].split('').map(x=>x+x).join(''):hex[1];return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(',')}
  const rgb=raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return rgb?[rgb[1],rgb[2],rgb[3]].join(','):'';
 }
 function auraRgb(){
  if(!app)return '216,95,109';const aura=app.querySelector('.aura-card');
  for(const el of [aura,app,document.documentElement]){if(!el)continue;const cs=getComputedStyle(el),value=toRgb(cs.getPropertyValue('--aura-rgb'))||toRgb(cs.getPropertyValue('--aura-color'));if(value)return value}
  return toRgb(aura?getComputedStyle(aura).borderTopColor:'')||'216,95,109';
 }
 function activeModuleRoute(){
  if(lastRoute)return lastRoute;
  const workspace=app?.querySelector('#moduleWorkspace'),main=workspace?.closest('.main.module-view');
  if(workspace&&!workspace.hidden&&main&&!main.hidden){const key=norm(workspace.dataset.moduleKey);if(key)return key}
  return norm(location.hash);
 }
 function paint(){
  queued=false;if(!app?.isConnected){bind();return}bar=app.querySelector('.hero-action-bar');if(!bar)return;
  const rgb=auraRgb(),active=activeModuleRoute();
  if(bar.style.getPropertyValue('--studio-shortcut-aura-rgb')!==rgb)bar.style.setProperty('--studio-shortcut-aura-rgb',rgb);
  for(const control of bar.querySelectorAll('[data-shortcut-route]')){
   const key=norm(control.dataset.shortcutRoute||control.dataset.open||control.getAttribute('href')),selected=!!active&&key===active;
   control.classList.toggle('is-current',selected);
   if(selected){control.setAttribute('aria-current','page');if(control.style.getPropertyValue('--studio-shortcut-aura-rgb')!==rgb)control.style.setProperty('--studio-shortcut-aura-rgb',rgb)}
   else{control.removeAttribute('aria-current');if(control.style.getPropertyValue('--studio-shortcut-aura-rgb'))control.style.removeProperty('--studio-shortcut-aura-rgb')}
  }
  watchAura();
 }
 function queue(){if(queued)return;queued=true;requestAnimationFrame(paint)}
 function watchAura(){
  const aura=app?.querySelector('.aura-card');if(aura&&aura!==watchAura.node){auraObserver?.disconnect();watchAura.node=aura;auraObserver=new MutationObserver(queue);auraObserver.observe(aura,{attributes:true,attributeFilter:['class','style','data-aura-color']})}
 }
 function bind(){
  const next=document.querySelector('#studioApp');if(!next)return;
  if(app!==next){
   appObserver?.disconnect();appStyleObserver?.disconnect();auraObserver?.disconnect();app=next;
   appObserver=new MutationObserver(records=>{
    for(const record of records){
     if(record.type==='attributes'&&record.attributeName==='data-module-key'){
      const key=norm(app.querySelector('#moduleWorkspace')?.dataset.moduleKey);if(key)lastRoute=key;
     }
     if(record.type==='childList'||record.attributeName==='data-module-key'||record.attributeName==='hidden')queue();
    }
    watchAura();
   });
   appObserver.observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['data-module-key','hidden']});
   appStyleObserver=new MutationObserver(queue);appStyleObserver.observe(app,{attributes:true,attributeFilter:['style','class']});
  }
  if(!document.getElementById(style.id))document.head.append(style);
  watchAura();queue();
 }
 document.addEventListener('click',event=>{const control=event.target.closest?.('#studioApp .hero-action-bar [data-shortcut-route]');if(!control)return;lastRoute=norm(control.dataset.shortcutRoute||control.dataset.open||control.getAttribute('href'));queue()},true);
 document.addEventListener('biglwa:module-open',queue);
 document.addEventListener('biglwa:module-close',()=>{lastRoute='';queue()});
 window.addEventListener('hashchange',()=>{lastRoute=norm(location.hash);queue()});
 window.addEventListener('popstate',queue);
 window.addEventListener('pageshow',queue);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 const rootObserver=new MutationObserver(()=>{if(!app?.isConnected||!document.getElementById(style.id))bind();else queue()});
 rootObserver.observe(document.documentElement,{childList:true,subtree:true});
 window.BigLWAStudioShortcutAura=Object.freeze({refresh:queue,active:activeModuleRoute});
})();