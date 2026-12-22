/* BIG LWA · inline Instagram connection preview + lightweight desktop scrolling */
(()=>{
'use strict';
if(window.__biglwaInstagramConnectInline20261212)return;
window.__biglwaInstagramConnectInline20261212=true;

const openOrbit=()=>{
  document.querySelectorAll('[data-biglwa-popup="connections"]').forEach(node=>node.remove());
  if(typeof window.openBIGLWAModule==='function')window.openBIGLWAModule('orbit');
  else window.location.assign('/studio/orbit');
};
document.addEventListener('click',event=>{
  const manage=event.target.closest?.('#archiveConnections');
  if(!manage)return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  openOrbit();
},true);

const previewMarkup=()=>{
  const row=document.querySelector('#moduleWorkspace[data-module-key="orbit"] #orbit-card-instagram');
  if(!row||row.querySelector('.biglwa-instagram-connect-preview'))return;
  const actions=row.querySelector('.module-actions');
  const preview=document.createElement('section');
  preview.className='biglwa-instagram-connect-preview';
  preview.setAttribute('aria-label','Instagram interface preview');
  preview.innerHTML='<header><span><strong>Instagram</strong><small>Saved interface reference · Messages</small></span><span class="biglwa-instagram-reference-mark">instagram</span></header><iframe title="Instagram interface reference supplied for BIG LWA" src="/www-instagram-com/index.html" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-forms allow-popups"></iframe><p class="biglwa-instagram-connect-note">This is the local interface capture supplied to the BIG LWA repository. Account linking and permissions still use Instagram’s official authorization flow.</p>';
  if(actions?.parentNode)actions.after(preview);else row.append(preview);
};
const addPreviewStyle=()=>{
  if(document.getElementById('biglwa-instagram-connect-inline-style'))return;
  const style=document.createElement('style');style.id='biglwa-instagram-connect-inline-style';
  style.textContent=`
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview{display:grid;gap:9px;margin:14px 0 4px;padding:10px;border:1px solid rgba(40,35,35,.18);border-radius:8px;background:#f6f4f1;color:#222;min-width:0}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview>header{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview>header span:first-child{display:grid;gap:2px}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview>header strong{font:700 13px/1.2 system-ui,sans-serif}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview>header small{font:500 10px/1.3 system-ui,sans-serif;color:#777}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-reference-mark{font:700 10px/1 system-ui,sans-serif;letter-spacing:.02em;color:#8c3d54}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview iframe{display:block;width:100%;height:720px;max-height:78vh;min-height:460px;border:1px solid #d5d5d5;border-radius:5px;background:#fff}
  #moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-note{margin:0;color:#777;font:500 10px/1.45 system-ui,sans-serif}
  @media(max-width:700px){#moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview{padding:7px}#moduleWorkspace[data-module-key="orbit"] .biglwa-instagram-connect-preview iframe{height:620px;min-height:420px}}
  `;
  document.head.append(style);
};
const installObserver=()=>{
  addPreviewStyle();previewMarkup();
  const observer=new MutationObserver(()=>previewMarkup());
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-module-key','hidden']});
  document.addEventListener('biglwa:module-open',event=>{
    if(event.detail?.key==='orbit'){addPreviewStyle();previewMarkup()}
  });
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installObserver,{once:true});else installObserver();

/* Desktop-only scroll paint relief: expensive glass, shadows and animated filters
   are paused only while the user is actively scrolling, then restored. */
if(matchMedia('(min-width: 900px)').matches){
  let release=0,active=false;
  const finish=()=>{
    active=false;
    document.documentElement.removeAttribute('data-biglwa-scrolling');
  };
  window.addEventListener('scroll',()=>{
    if(!active){active=true;document.documentElement.setAttribute('data-biglwa-scrolling','')}
    clearTimeout(release);release=setTimeout(finish,150);
  },{passive:true});
  const style=document.createElement('style');style.id='biglwa-desktop-scroll-paint-relief';
  style.textContent=`@media(min-width:900px){
    html[data-biglwa-scrolling] #studioApp#studioApp :is(.card,.module-card,.profile-card,.customizable-widget,.module-orbit-row,.orbit-planet,.orbit-platform-badge,.widget-window,.hero-widget-rail>*,.profile-card:not(.profile-is-editing),.aura-card,.guest-check-card,.masonry .card:not(.manifesto-card):not(#orbit),#bl-studio-search-results .bl-widget-result),
    html[data-biglwa-scrolling] #studioApp#studioApp[data-widget-finish] :is(.card,.module-card,.profile-card,.customizable-widget,.module-orbit-row,.orbit-planet,.orbit-platform-badge,.widget-window,.hero-widget-rail>*,.profile-card:not(.profile-is-editing),.aura-card,.guest-check-card,.masonry .card:not(.manifesto-card):not(#orbit),#bl-studio-search-results .bl-widget-result),
    html[data-biglwa-scrolling] #studioApp#studioApp[data-widget-depth]:not([data-widget-depth="0"]) :is(.card,.module-card,.profile-card,.customizable-widget,.module-orbit-row,.orbit-planet,.orbit-platform-badge,.widget-window,.hero-widget-rail>*,.profile-card:not(.profile-is-editing),.aura-card,.guest-check-card,.masonry .card:not(.manifesto-card):not(#orbit),#bl-studio-search-results .bl-widget-result) {
      -webkit-backdrop-filter:none!important;
      backdrop-filter:none!important;
      box-shadow:none!important;
      filter:none!important;
      transition:none!important;
      animation-play-state:paused!important;
    }
    html[data-biglwa-scrolling] #pageWallpaper#pageWallpaper {
      transition:none!important;
    }
  }`;
  document.head.append(style);
}
})();