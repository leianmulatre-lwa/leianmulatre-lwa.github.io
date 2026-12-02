
(()=>{
if(window.__biglwaSuper8Installed)return;
window.__biglwaSuper8Installed=true;
const SELECTOR='#biglwaStartupScreen';
const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),data=window.matchMedia('(prefers-reduced-data: reduce)');
const curtains=['/Animated%20Vintage%20Red%20Curtain%20Grid.gif','/Vintage%20Velvet%20Curtain%20Loop.gif'];
const curtain=window.__biglwaCurtainChoice||(window.__biglwaCurtainChoice=curtains[Math.floor(Math.random()*curtains.length)]);
const records=new Map();let pending=0,observer,disposed=false;
if(!document.getElementById('biglwaSuper8Styles')){
const link=document.createElement('link');link.id='biglwaSuper8Styles';link.rel='stylesheet';link.href='/studio-loading-super8-20261128.css?v=8';document.head.append(link);
}
const allowed=()=>!document.hidden&&!motion.matches&&!data.matches&&!navigator.connection?.saveData;
function visible(node){
if(!node.isConnected||node.hidden||node.getAttribute('aria-hidden')==='true')return false;
const s=getComputedStyle(node);return s.display!=='none'&&s.visibility!=='hidden'&&s.opacity!=='0'&&node.getClientRects().length>0;
}
function sync(){
pending=0;if(disposed)return;
for(const stray of document.querySelectorAll('.biglwa-super8-overlay')){stray.pause?.();stray.removeAttribute('src');stray.remove();stray.load?.()}
for(const node of records.keys())if(!node.isConnected)records.delete(node);
for(const node of document.querySelectorAll(SELECTOR)){
records.set(node,true);
if(visible(node)&&allowed()){if(!node.style.getPropertyValue('--biglwa-curtain-gif'))node.style.setProperty('--biglwa-curtain-gif','url("'+curtain+'")')}
else node.style.removeProperty('--biglwa-curtain-gif');
}
}
function schedule(){if(!disposed&&!pending)pending=requestAnimationFrame(sync)}
function relevant(m){return m.type==='attributes'?m.target.matches?.(SELECTOR)||m.target.id==='studioApp'||m.target.classList?.contains('module-shell'):[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(SELECTOR+',.biglwa-super8-overlay')||n.querySelector?.(SELECTOR+',.biglwa-super8-overlay')))}
function start(){if(disposed)return;observer=new MutationObserver(ms=>{if(ms.some(relevant))schedule()});observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','aria-hidden','class','style']});sync()}
function stop(){disposed=true;delete window.__biglwaSuper8Installed;observer?.disconnect();if(pending)cancelAnimationFrame(pending);for(const node of records.keys())node.style.removeProperty('--biglwa-curtain-gif');records.clear();document.removeEventListener('visibilitychange',schedule);window.removeEventListener('biglwa:startup-revealed',schedule);motion.removeEventListener?.('change',schedule);data.removeEventListener?.('change',schedule);navigator.connection?.removeEventListener?.('change',schedule);window.removeEventListener('pagehide',stop)}
window.__biglwaSuper8Cleanup?.();window.__biglwaSuper8Cleanup=stop;
document.addEventListener('visibilitychange',schedule);window.addEventListener('biglwa:startup-revealed',schedule);motion.addEventListener?.('change',schedule);data.addEventListener?.('change',schedule);navigator.connection?.addEventListener?.('change',schedule);window.addEventListener('pagehide',e=>{if(!e.persisted)stop()});
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',start,{once:true});sync()}else start();
})();
