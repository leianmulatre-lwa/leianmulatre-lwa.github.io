
(()=>{
// The legacy bootstrap replaces the document via document.open/write/close.
// A window-level installed flag alone survives that replacement and strands the loader.
const root=document.documentElement;
if(window.__biglwaSuper8Installed&&window.__biglwaSuper8Root===root)return;
window.__biglwaSuper8Cleanup?.();
window.__biglwaSuper8Installed=true;window.__biglwaSuper8Root=root;
const SELECTOR='#biglwaStartupScreen,.lwa-curtain[data-lwa-curtain="module"]';
const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),data=window.matchMedia('(prefers-reduced-data: reduce)');
const curtains=['/Animated%20Vintage%20Red%20Curtain%20Grid.gif','/Vintage%20Velvet%20Curtain%20Loop.gif'];
let curtain=window.__biglwaCurtainChoice||(window.__biglwaCurtainChoice=curtains[Math.floor(Math.random()*curtains.length)]);
const records=new Set();let pending=0,observer,disposed=false,probe=null,retry=0,failed=0,loaded='';
let decorativeReady=false,horseReady=false,horseProbe=null,warmTimer=0,parallaxFrame=0,parallaxNode=null,px=0,py=0,tx=0,ty=0,tiltOrigin=null,permissionPending=false;
const coarse=window.matchMedia('(pointer: coarse)');
if(!document.getElementById('biglwaSuper8Styles')){
 const link=document.createElement('link');link.id='biglwaSuper8Styles';link.rel='stylesheet';link.href='/studio-loading-super8-20261128.css?v=14';document.head.append(link);
}
const allowed=()=>!document.hidden&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&!window.matchMedia('(prefers-reduced-data: reduce)').matches&&!navigator.connection?.saveData;
function visible(node){
 if(!node.isConnected||node.hidden||node.getAttribute('aria-hidden')==='true')return false;
 const s=getComputedStyle(node);return s.display!=='none'&&s.visibility!=='hidden'&&node.getClientRects().length>0;
}
function ensureImage(){
 if(probe||retry||loaded===curtain||disposed)return;
 const requested=curtain;
 const img=new Image();probe=img;
 img.onload=()=>{if(disposed||probe!==img)return;loaded=requested;probe=null;failed=0;schedule()};
 img.onerror=()=>{if(disposed||probe!==img)return;probe=null;if(requested!==curtain){schedule();return}loaded='';failed++;curtain=curtains.find(x=>x!==curtain)||curtains[0];retry=setTimeout(()=>{retry=0;schedule()},Math.min(8000,500*2**Math.min(failed,4)));schedule()};
 img.src=requested;
}
function warmDecorations(){
 if(disposed||!allowed()||!Array.from(document.querySelectorAll('#biglwaStartupScreen[data-biglwa-static-boot]')).some(visible))return;
 decorativeReady=true;
 if(!horseReady&&!horseProbe){const img=new Image();horseProbe=img;img.onload=()=>{if(disposed)return;horseReady=true;horseProbe=null;schedule()};img.onerror=()=>{horseProbe=null};img.src='/horse_transparent.gif?v=20261205-1';}
 schedule();
}
function parallaxTick(){
 parallaxFrame=0;
 if(!parallaxNode?.isConnected||!allowed()||!visible(parallaxNode.parentElement)){parallaxNode=null;return}
 px+=(tx-px)*.12;py+=(ty-py)*.12;
 parallaxNode.style.transform='translate3d('+px.toFixed(2)+'px,'+py.toFixed(2)+'px,0) scale(1.035)';
 if(Math.abs(tx-px)+Math.abs(ty-py)>.12)parallaxFrame=requestAnimationFrame(parallaxTick);
}
function pointerMotion(event){
 if(event.pointerType==='touch'||(coarse.matches&&event.pointerType!=='mouse')||!allowed())return;
 const screen=document.getElementById('biglwaStartupScreen');if(!screen||!visible(screen))return;
 const plane=screen.querySelector('.biglwa-boot-motion-plane');if(!plane)return;
 parallaxNode=plane;tx=Math.max(-1,Math.min(1,event.clientX/Math.max(1,innerWidth)*2-1))*9;ty=Math.max(-1,Math.min(1,event.clientY/Math.max(1,innerHeight)*2-1))*6;
 if(!parallaxFrame)parallaxFrame=requestAnimationFrame(parallaxTick);
}
function tiltMotion(event){
 if(!coarse.matches||!allowed()||!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
 const screen=document.getElementById('biglwaStartupScreen');if(!screen||!visible(screen))return;
 const plane=screen.querySelector('.biglwa-boot-motion-plane');if(!plane)return;
 const angle=screenOrientation(),rad=angle*Math.PI/180;
 if(!tiltOrigin||tiltOrigin.angle!==angle)tiltOrigin={beta:event.beta,gamma:event.gamma,angle};
 const x=event.gamma-tiltOrigin.gamma,y=((event.beta-tiltOrigin.beta+540)%360)-180;
 const clamp=v=>Math.max(-1,Math.min(1,v/25));
 parallaxNode=plane;tx=clamp(x*Math.cos(rad)+y*Math.sin(rad))*9;ty=clamp(y*Math.cos(rad)-x*Math.sin(rad))*6;
 if(!parallaxFrame)parallaxFrame=requestAnimationFrame(parallaxTick);
}
function screenOrientation(){return window.screen?.orientation?.angle??window.orientation??0;}
function resetTilt(){tiltOrigin=null;centerMotion();}
function requestTilt(){
 const screen=document.getElementById('biglwaStartupScreen');
 if(!coarse.matches||!allowed()||!screen||!visible(screen)||permissionPending||typeof window.DeviceOrientationEvent?.requestPermission!=='function')return;
 permissionPending=true;
 try{Promise.resolve(window.DeviceOrientationEvent.requestPermission()).catch(()=>{}).finally(()=>{permissionPending=false;window.removeEventListener('click',requestTilt,true);});}catch{permissionPending=false;}
}
function centerMotion(){tx=ty=0;if(parallaxNode&&!parallaxFrame)parallaxFrame=requestAnimationFrame(parallaxTick)}
function sync(){
 pending=0;if(disposed)return;
 for(const stray of document.querySelectorAll('.biglwa-super8-overlay')){stray.pause?.();stray.removeAttribute('src');stray.remove();stray.load?.()}
 for(const node of records)if(!node.isConnected)records.delete(node);
 let active=false;
 for(const node of document.querySelectorAll(SELECTOR)){
  if(!records.has(node)&&node.dataset.lwaCurtain==='module'&&!failed){
   // Reopen with the other loop, even when the previous GIF is cached.
   curtain=curtains.find(src=>src!==curtain)||curtains[0];
  }
  records.add(node);
  const staticBoot=node.hasAttribute('data-biglwa-static-boot');
  if(staticBoot){
   let plane=node.querySelector('.biglwa-boot-motion-plane');
   if(!plane){plane=document.createElement('div');plane.className='biglwa-boot-motion-plane';plane.setAttribute('aria-hidden','true');node.prepend(plane)}
   if(visible(node)&&allowed()&&!decorativeReady&&!warmTimer)warmTimer=setTimeout(()=>{warmTimer=0;warmDecorations()},0);
   const horse=horseReady&&allowed(),film=decorativeReady&&allowed()&&loaded===curtain;
   if(node.hasAttribute('data-biglwa-horse-ready')!==horse)node.toggleAttribute('data-biglwa-horse-ready',horse);
   if(node.hasAttribute('data-biglwa-film-ready')!==film)node.toggleAttribute('data-biglwa-film-ready',film);
   if(visible(node)&&allowed()){active=true;const value='url("'+curtain+'")';if(node.style.getPropertyValue('--biglwa-curtain-gif')!==value)node.style.setProperty('--biglwa-curtain-gif',value)}
   else node.style.removeProperty('--biglwa-curtain-gif');
   continue;
  }
  if(visible(node)&&allowed()){
   active=true;const value='url("'+curtain+'")';
   if(node.style.getPropertyValue('--biglwa-curtain-gif')!==value)node.style.setProperty('--biglwa-curtain-gif',value);
  }else if(node.style.getPropertyValue('--biglwa-curtain-gif'))node.style.removeProperty('--biglwa-curtain-gif');
 }
 if(active)ensureImage();
}
function schedule(){if(!disposed&&!pending)pending=requestAnimationFrame(sync)}
function preferenceChanged(){if(disposed)return;if(pending){cancelAnimationFrame(pending);pending=0}if(!allowed()){if(parallaxFrame)cancelAnimationFrame(parallaxFrame);parallaxFrame=0;parallaxNode=null;px=py=tx=ty=0;}sync()}
function relevant(m){return m.type==='attributes'?m.target.matches?.(SELECTOR)||m.target.id==='studioApp'||m.target===document.documentElement||m.target===document.body||m.target.classList?.contains('module-shell'):[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(SELECTOR+',.biglwa-super8-overlay')||n.querySelector?.(SELECTOR+',.biglwa-super8-overlay')))}
function start(){if(disposed)return;observer?.disconnect();observer=new MutationObserver(ms=>{if(ms.some(relevant))schedule()});observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','aria-hidden','class','style','data-biglwa-static-boot']});sync()}
function resume(){if(!disposed){start();schedule()}}
function hide(e){if(!e.persisted)stop()}
function stop(){disposed=true;clearTimeout(warmTimer);if(parallaxFrame)cancelAnimationFrame(parallaxFrame);if(horseProbe){horseProbe.onload=horseProbe.onerror=null;horseProbe=null}window.removeEventListener('deviceorientation',tiltMotion);window.removeEventListener('orientationchange',resetTilt);window.removeEventListener('click',requestTilt,true);window.removeEventListener('pointermove',pointerMotion);window.removeEventListener('pointerleave',centerMotion);window.removeEventListener('blur',centerMotion);if(window.__biglwaSuper8Root===root){delete window.__biglwaSuper8Installed;delete window.__biglwaSuper8Root}observer?.disconnect();if(pending)cancelAnimationFrame(pending);clearTimeout(retry);if(probe){probe.onload=probe.onerror=null;probe=null}for(const node of records)node.style.removeProperty('--biglwa-curtain-gif');records.clear();document.removeEventListener('DOMContentLoaded',start);document.removeEventListener('visibilitychange',schedule);window.removeEventListener('biglwa:startup-revealed',schedule);window.removeEventListener('pageshow',resume);window.removeEventListener('focus',schedule);window.removeEventListener('online',resume);motion.removeEventListener?.('change',preferenceChanged);data.removeEventListener?.('change',preferenceChanged);navigator.connection?.removeEventListener?.('change',preferenceChanged);window.removeEventListener('pagehide',hide)}
window.__biglwaSuper8Cleanup=stop;
document.addEventListener('visibilitychange',schedule);window.addEventListener('biglwa:startup-revealed',schedule);window.addEventListener('pageshow',resume);window.addEventListener('focus',schedule);window.addEventListener('online',resume);motion.addEventListener?.('change',preferenceChanged);data.addEventListener?.('change',preferenceChanged);navigator.connection?.addEventListener?.('change',preferenceChanged);window.addEventListener('pagehide',hide);
window.addEventListener('deviceorientation',tiltMotion,{passive:true});window.addEventListener('orientationchange',resetTilt,{passive:true});window.addEventListener('click',requestTilt,{capture:true,passive:true});window.addEventListener('pointermove',pointerMotion,{passive:true});window.addEventListener('pointerleave',centerMotion,{passive:true});window.addEventListener('blur',centerMotion);start();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
})();
