(()=>{
'use strict';
if(window.BigLWAStudioAssetRecovery)return;
const scope='#studioApp :is(.hero,.masonry)',cardSelector='.profile-card,.customizable-widget,.masonry>.card';
const retries=new WeakMap();let queued=false,app=null,observer=null;
function near(el,margin=360){if(!el?.isConnected||el.closest('[hidden],.widget-is-minimized,.widget-is-docked,.studio-header-only')||!el.getClientRects().length)return false;const r=el.getBoundingClientRect(),v=window.visualViewport;return r.width>0&&r.height>0&&r.bottom>=-margin&&r.top<=(v?.height||innerHeight)+margin&&r.right>=-margin&&r.left<=(v?.width||innerWidth)+margin}
function visibleImage(img){return near(img)||(!img.closest('[hidden],.widget-is-minimized,.widget-is-docked,.studio-header-only')&&near(img.parentElement))}
function retryImage(img){const raw=img.getAttribute('src');if(!raw||!img.complete||img.naturalWidth||img.hasAttribute('srcset')||!visibleImage(img)||retries.get(img)===raw)return;let u;try{u=new URL(raw,location.href)}catch{return}if(u.origin!==location.origin||!u.pathname.startsWith('/assets/')||!/^https?:$/.test(u.protocol)||u.searchParams.has('lwa_asset_retry'))return;retries.set(img,raw);u.searchParams.set('lwa_asset_retry','1');img.src=u.href}
function scan(){queued=false;const next=document.querySelector('#studioApp');if(next!==app){observer?.disconnect();app=next;if(app){observer=new MutationObserver(schedule);observer.observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['src','srcset','loading','hidden','class']})}}if(!app||document.visibilityState==='hidden'||app.querySelector('#home.module-view'))return;
 for(const img of document.querySelectorAll(scope+' img')){if(visibleImage(img)){if(img.loading==='lazy')img.loading='eager';retryImage(img)}}
 if(document.documentElement.classList.contains('biglwa-ios'))for(const card of app.querySelectorAll(cardSelector)){const value=card.closest('.hero')||near(card,360)?'0':'1';if(card.dataset.lwaPaintOffscreen!==value)card.dataset.lwaPaintOffscreen=value}
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(scan)}
new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='studioApp'||n.querySelector?.('#studioApp')))))schedule()}).observe(document.documentElement,{childList:true,subtree:true});
for(const event of ['pageshow','resize','orientationchange','online','biglwa:identity-updated','biglwa:session-verified','biglwa:customization-remote','biglwa:account-storage-status'])window.addEventListener(event,schedule);
window.addEventListener('scroll',schedule,{passive:true,capture:true});
window.visualViewport?.addEventListener('resize',schedule);
document.addEventListener('visibilitychange',schedule);
document.addEventListener('biglwa:module-close',schedule);
document.addEventListener('biglwa:widget-symbols-ready',schedule);
document.addEventListener('error',event=>{if(event.target?.matches?.(scope+' img'))schedule()},true);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
window.BigLWAStudioAssetRecovery={schedule};
})();