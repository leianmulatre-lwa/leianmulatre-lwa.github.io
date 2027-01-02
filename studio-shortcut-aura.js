/* BIG LWA shortcut selection + member Aura accent.
   Tracks the live Studio route; never reads or stores private profile data. */
(()=> {
 'use strict';
 if(window.BigLWAStudioShortcutAura)return;
 const ALIASES={camera:'booth',sqwib:'notes',sqwidz:'notes',notes:'notes',room:'rooms',myfeed:'feed',journal:'diary',visualz:'projects',project:'projects',politique:'politc',lwazi:'tools'};
 const norm=value=>{const key=String(value||'').trim().replace(/^#|\/$/g,'').toLowerCase();return ALIASES[key]||key};
 let app=null,bar=null,lastRoute='',queued=false,appObserver=null,appStyleObserver=null,auraObserver=null,neckAnchor=null,dockFrame=0;
 const DOCK_THEME_VARS=['--widget-bg','--widget-ink','--widget-radius','--widget-shadow','--widget-blur','--widget-glare-light','--widget-opacity','--aura-rgb'];
 const dockThemeOriginals=new Map();
 const style=document.createElement('style');style.id='biglwa-shortcut-aura-style';
 const mobileStyle=document.createElement('style');mobileStyle.id='biglwa-neck-dock-style';
 const highApp='#studioApp'.repeat(36);
 mobileStyle.textContent=[
  '@media(max-width:700px) and (orientation:portrait){',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar{display:grid!important;grid-template-columns:42px minmax(0,1fr) 32px 38px!important;grid-template-rows:44px!important;gap:5px!important;align-items:center!important;justify-items:stretch!important;align-content:center!important;box-sizing:border-box!important;width:100%!important;height:calc(54px + env(safe-area-inset-top,0px))!important;min-height:calc(54px + env(safe-area-inset-top,0px))!important;max-height:calc(54px + env(safe-area-inset-top,0px))!important;padding:env(safe-area-inset-top,0px) 8px 2px!important;overflow:visible!important;transform:none!important;translate:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.studio-brand-row{grid-column:1!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;width:42px!important;min-width:42px!important;max-width:42px!important;height:42px!important;max-height:42px!important;margin:0!important;position:relative!important;inset:auto!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.studio-brand-row>a.brand{display:flex!important;align-items:center!important;justify-content:center!important;width:42px!important;height:42px!important;min-width:42px!important;max-width:42px!important;margin:0!important;overflow:visible!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.studio-brand-row>a.brand :is(img,svg){max-width:40px!important;max-height:40px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap{position:relative!important;inset:auto!important;top:auto!important;right:auto!important;bottom:auto!important;left:auto!important;grid-column:2!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-width:0!important;max-width:none!important;height:38px!important;min-height:38px!important;max-height:38px!important;margin:0!important;padding:3px 8px!important;box-sizing:border-box!important;border-radius:999px!important;transform:none!important;translate:none!important;z-index:12!important;overflow:visible!important;isolation:isolate!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap #globalSearch{display:block!important;flex:1 1 0!important;width:0!important;min-width:0!important;max-width:none!important;height:32px!important;min-height:32px!important;max-height:32px!important;margin:0!important;padding:0 3px!important;box-sizing:border-box!important;font-size:16px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-button{flex:0 0 30px!important;width:30px!important;min-width:30px!important;max-width:30px!important;height:34px!important;min-height:34px!important;max-height:34px!important;padding:0!important;overflow:visible!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-stitch{position:relative!important;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;max-width:30px!important;max-height:30px!important;overflow:visible!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-ring{inset:0!important;width:30px!important;height:30px!important;max-width:30px!important;max-height:30px!important;overflow:visible!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-glyph{width:17px!important;height:23px!important;max-width:17px!important;max-height:23px!important;object-fit:contain!important}',
  '@media(max-width:560px){html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-button{flex-basis:26px!important;width:26px!important;min-width:26px!important;max-width:26px!important;height:30px!important;min-height:30px!important;max-height:30px!important}html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-stitch{width:26px!important;height:26px!important;min-width:26px!important;min-height:26px!important;max-width:26px!important;max-height:26px!important}html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-ring{width:26px!important;height:26px!important;max-width:26px!important;max-height:26px!important}html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.search-wrap.bl-search-ready .bl-lwazi-glyph{width:15px!important;height:20px!important;max-width:15px!important;max-height:20px!important}}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>#studioWeather{position:relative!important;inset:auto!important;grid-column:3!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:center!important;width:30px!important;min-width:30px!important;max-width:30px!important;height:38px!important;max-height:38px!important;margin:0!important;padding:0!important;overflow:hidden!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>:is(#studioBugButton,#studioAudioMixer,#lwaProfileLoading){display:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.top-actions{position:relative!important;inset:auto!important;grid-column:4!important;grid-row:1!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;width:38px!important;min-width:38px!important;max-width:38px!important;height:40px!important;max-height:40px!important;margin:0!important;padding:0!important;gap:0!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar>.top-actions>.icon-btn{display:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar #profileMenuBtn{display:grid!important;place-items:center!important;position:relative!important;inset:auto!important;width:36px!important;min-width:36px!important;max-width:36px!important;height:38px!important;min-height:38px!important;max-height:38px!important;margin:0!important;padding:0!important;transform:none!important;translate:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar #profileMenuBtn>:not(.mini-avatar){display:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .topbar #profileMenuBtn .mini-avatar{display:grid!important;position:relative!important;inset:auto!important;width:32px!important;height:32px!important;min-width:32px!important;min-height:32px!important;max-width:32px!important;max-height:32px!important;margin:0!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' #home.main:not(.module-view){box-sizing:border-box!important;padding-left:8px!important;padding-right:8px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' #home.main:not(.module-view)>.hero{box-sizing:border-box!important;padding-left:4px!important;padding-right:4px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' #home.main:not(.module-view)>.masonry{--biglwa-widget-edge:4px!important;box-sizing:border-box!important;margin-left:4px!important;margin-right:4px!important;width:calc(100% - 8px)!important;max-width:calc(100% - 8px)!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' #home.main.module-view{box-sizing:border-box!important;padding-left:8px!important;padding-right:8px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' #home.main.module-view>#moduleWorkspace.module-workspace:not([hidden]){box-sizing:border-box!important;width:calc(100% - 12px)!important;max-width:calc(100% - 12px)!important;margin-left:6px!important;margin-right:6px!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .hero>.neck-dock-anchor{display:block!important;grid-column:1/-1!important;grid-row:auto!important;width:100%!important;min-width:0!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor[data-neck-placeholder="true"]{height:var(--neck-dock-space,56px)!important;min-height:var(--neck-dock-space,56px)!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar:not(.is-neck-docked){position:relative!important;inset:auto!important;transform:none!important;translate:none!important;display:grid!important;grid-template-columns:repeat(var(--studio-action-count,9),minmax(0,1fr))!important;grid-auto-flow:row!important;grid-auto-columns:auto!important;gap:2px!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:12px auto 0!important;box-sizing:border-box!important;overflow-x:hidden!important;overflow-y:visible!important;scrollbar-width:none!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar.is-neck-docked{position:fixed!important;inset:auto auto calc(env(safe-area-inset-bottom,0px) + 12px) 50%!important;transform:translateX(-50%)!important;translate:none!important;display:grid!important;grid-template-columns:repeat(var(--studio-action-count,9),minmax(0,1fr))!important;gap:2px!important;width:min(calc(100vw - 20px),560px)!important;min-width:0!important;max-width:560px!important;height:auto!important;min-height:54px!important;max-height:62px!important;margin:0!important;padding:5px 7px!important;border:1px solid rgba(101,60,75,.28)!important;border-radius:999px!important;background:rgba(250,247,241,.94)!important;color:#33242b!important;-webkit-backdrop-filter:blur(24px)!important;backdrop-filter:blur(24px)!important;box-shadow:0 12px 34px rgba(25,10,18,.24),inset 0 1px 0 rgba(255,255,255,.82)!important;overflow:hidden!important;z-index:2147482000!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar:not(.is-neck-docked)>:is(a,button){min-width:0!important;width:100%!important;max-width:100%!important;margin:0!important;padding:3px 1px!important;overflow:hidden!important;box-sizing:border-box!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar.is-neck-docked>:is(a,button){display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;min-width:0!important;min-height:42px!important;height:42px!important;padding:3px 1px!important;margin:0!important;gap:2px!important;border:0!important;border-radius:999px!important;background:transparent!important;color:#37252e!important;text-decoration:none!important;font:700 15px/1 system-ui!important;white-space:nowrap!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar:not(.is-neck-docked)>:is(a,button)>.hero-shortcut-label{display:block!important;max-width:100%!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;font:700 8px/1 system-ui!important;letter-spacing:0!important;white-space:nowrap!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar.is-neck-docked>:is(a,button)>.hero-shortcut-label{display:block!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important;font:700 8px/1 system-ui!important;letter-spacing:0!important;white-space:nowrap!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed){box-sizing:border-box!important;height:calc(100vh - env(safe-area-inset-top,0px) - 64px - env(safe-area-inset-bottom,0px))!important;min-height:calc(100vh - env(safe-area-inset-top,0px) - 64px - env(safe-area-inset-bottom,0px))!important;max-height:none!important;overflow:hidden!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed)>#biglwaSkeletonHub{box-sizing:border-box!important;display:grid!important;flex:1 1 auto!important;min-height:0!important;height:100%!important;max-height:none!important;overflow-x:hidden!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important}',
  '@supports(height:100dvh){html:not(.biglwa-preview-mode) body '+highApp+' .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed){height:calc(100dvh - env(safe-area-inset-top,0px) - 64px - env(safe-area-inset-bottom,0px))!important;min-height:calc(100dvh - env(safe-area-inset-top,0px) - 64px - env(safe-area-inset-bottom,0px))!important}}',
  'html body.night-mode '+highApp+' .topbar>.search-wrap{background:#21090f!important;background-image:none!important;border:0!important;box-shadow:none!important;color:#fff5ec!important}',
  'html body.night-mode '+highApp+' .topbar>.search-wrap #globalSearch{background:transparent!important;background-color:transparent!important;background-image:none!important;color:#fff5ec!important;-webkit-text-fill-color:#fff5ec!important;caret-color:#fff5ec!important;border:0!important;box-shadow:none!important}',
  '}',
  /* The scrolled Neck is portalled to body, outside #studioApp stacking contexts. */
  'body>.mobile-dock.hero-action-bar.is-neck-docked{position:fixed!important;inset:auto auto calc(env(safe-area-inset-bottom,0px) + 12px) 50%!important;transform:translateX(-50%)!important;translate:none!important;display:grid!important;grid-template-columns:repeat(var(--studio-action-count,9),minmax(0,1fr))!important;gap:2px!important;width:min(calc(100vw - 20px),560px)!important;min-width:0!important;max-width:560px!important;height:auto!important;min-height:54px!important;max-height:62px!important;margin:0!important;padding:4px 7px!important;box-sizing:border-box!important;background:var(--widget-bg,rgba(250,247,241,.84))!important;color:var(--widget-ink,#171717)!important;border:1px solid rgba(var(--aura-rgb,216,95,109),.18)!important;border-radius:var(--widget-radius,16px)!important;box-shadow:var(--widget-shadow,0 8px 20px rgba(25,10,18,.18))!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background-clip:padding-box!important;overflow:hidden!important;z-index:2147483647!important}',
  'body>.mobile-dock.hero-action-bar.is-neck-docked>:is(a,button){display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;min-width:0!important;width:100%!important;min-height:42px!important;height:42px!important;padding:2px 1px!important;margin:0!important;gap:2px!important;border:0!important;border-radius:9px!important;background:transparent!important;color:inherit!important;text-decoration:none!important;font:700 clamp(10px,2.5vw,14px)/1 system-ui!important;white-space:nowrap!important;overflow:hidden!important;box-sizing:border-box!important}',
  'body>.mobile-dock.hero-action-bar.is-neck-docked>:is(a,button)>.hero-shortcut-label{display:block!important;max-width:100%!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;font:700 clamp(7px,1.9vw,9px)/1 system-ui!important;letter-spacing:0!important;white-space:nowrap!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar>:is(a,button)>.hero-shortcut-icon,body>.mobile-dock.hero-action-bar.is-neck-docked>:is(a,button)>.hero-shortcut-icon{display:grid!important;place-items:center!important;flex:0 0 24px!important;width:24px!important;height:24px!important;min-width:24px!important;min-height:24px!important;max-width:24px!important;max-height:24px!important;margin:0 auto!important;padding:0!important;overflow:visible!important;font-size:20px!important;line-height:1!important}',
  'html:not(.biglwa-preview-mode) body '+highApp+' .neck-dock-anchor>.hero-action-bar .hero-shortcut-icon :is(svg,img),body>.mobile-dock.hero-action-bar.is-neck-docked .hero-shortcut-icon :is(svg,img){display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important}',
  'body>.mobile-dock.hero-action-bar.is-neck-docked [data-shortcut-route].is-current:not(.studio-veve-launcher){border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;background:rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.15)!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.12)!important}',
  'body>.mobile-dock.hero-action-bar.is-neck-docked .studio-veve-launcher{border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;border-radius:9px!important}',
  'body>.mobile-dock.hero-action-bar.is-neck-docked .studio-veve-launcher.is-current{border-width:2px!important;background:rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.15)!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.22),0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.18)!important}'
 ].join('');

 style.textContent=`
/* Restore the desktop Neck shortcuts row: visible in the Head-to-Body gap, not just on mobile. */
@media(min-width:701px){
 html:not(.biglwa-preview-mode) body #studioApp#studioApp .hero-action-bar{display:flex!important;visibility:visible!important;opacity:1!important;position:relative!important;z-index:30!important;grid-column:1/-1!important;grid-row:3!important;align-items:stretch!important;justify-content:space-between!important;width:100%!important;min-width:0!important;max-width:100%!important;overflow:visible!important;pointer-events:auto!important}
 html:not(.biglwa-preview-mode) body #studioApp#studioApp .hero-action-bar>[data-shortcut-route]{display:flex!important;visibility:visible!important;opacity:1!important;flex:1 1 0!important;min-width:0!important;pointer-events:auto!important}
 /* Desktop uses the direct .hero-action-bar grid item; only portrait mobile wraps it. */
}

#studioApp .hero-action-bar [data-shortcut-route]{box-sizing:border-box!important;position:relative!important}
#studioApp .hero-action-bar .studio-veve-launcher{border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.16)!important}
#studioApp .hero-action-bar [data-shortcut-route].is-current:not(.studio-veve-launcher){border:1px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;background:rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.15)!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.12)!important}
#studioApp .hero-action-bar .studio-veve-launcher.is-current{border-width:2px!important;box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.22),0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.18)!important}
/* Keep the full member Aura on selected destinations, without painting over Veve's original warm accent. */
#studioApp .hero-action-bar [data-shortcut-route].is-current:not(.studio-veve-launcher){
 background-image:radial-gradient(ellipse at 50% 48%,rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.34),rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.12) 58%,transparent 100%)!important;
 border-color:rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;
 box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.28),inset 0 0 16px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.24),0 0 14px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.3)!important;
 filter:drop-shadow(0 0 5px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.28))!important;
}
/* Veve's icon keeps the same stitched edge as the other Neck shortcuts,
   including while the mobile Neck is docked and its base links are borderless. */
#studioApp .hero-action-bar .studio-veve-launcher,
#studioApp .neck-dock-anchor>.hero-action-bar.is-neck-docked>.studio-veve-launcher{
 border:2px dashed rgb(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)))!important;
 border-radius:10px!important;
 box-shadow:inset 0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.18),0 0 0 1px rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.1)!important;
}
#studioApp .hero-action-bar .studio-veve-launcher.is-current{
 border-width:2px!important;
 background:rgba(var(--studio-shortcut-aura-rgb,var(--aura-rgb,216,95,109)),.15)!important;
}
`;
 style.textContent+=`
/* Hidden Skeleton Key: release the reserved rail width for both Home and widget pages. */
body.biglwa-sidebar-hidden #studioApp .main{margin-left:0!important;width:100%!important;max-width:none!important;min-width:0!important}
body.biglwa-sidebar-hidden #studioApp .main.module-view,
body.biglwa-sidebar-hidden #studioApp .main.module-view>.module-workspace{box-sizing:border-box!important;width:100%!important;max-width:none!important;min-width:0!important}
body.biglwa-sidebar-hidden #studioApp .main.module-view>.module-workspace>.module-shell{box-sizing:border-box!important;width:100%!important;max-width:none!important;min-width:0!important;margin-left:0!important;margin-right:0!important}
body.biglwa-sidebar-hidden #studioApp #home.main:not(.module-view)>.masonry{width:100%!important;max-width:none!important}
#studioApp .hero-action-bar .studio-veve-launcher,
body>.mobile-dock.hero-action-bar.is-neck-docked .studio-veve-launcher{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:2px!important}
#studioApp .hero-action-bar .studio-veve-launcher .studio-veve-mark,
body>.mobile-dock.hero-action-bar.is-neck-docked .studio-veve-mark{display:grid!important;place-items:center!important;flex:0 0 24px!important;width:24px!important;height:24px!important;min-width:24px!important;min-height:24px!important;font-size:26px!important;line-height:1!important}

`;
 style.textContent+=`
/* Public profile visitors may open a public widget page, but cannot alter its layout. */
html.biglwa-preview-mode:not(.biglwa-owner-self-preview) #studioApp .widget-window-controls .is-preview-disabled,
html.biglwa-preview-mode:not(.biglwa-owner-self-preview) #studioApp [data-studio-drag-handle].is-preview-disabled{
 filter:grayscale(1)!important;opacity:.34!important;cursor:not-allowed!important;
 background:#aaa4a0!important;border-color:#aaa4a0!important;color:#68615d!important;
 box-shadow:none!important;pointer-events:none!important;
}
/* Widget pages use the whole portrait canvas; the fixed Skeleton Key rail overlays instead of reserving half the page. */
@media(pointer:coarse) and (orientation:portrait) and (max-width:700px){
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp #home.main.module-view{
  box-sizing:border-box!important;width:auto!important;min-width:0!important;max-width:none!important;
  margin-left:var(--ios-left,0px)!important;margin-right:var(--ios-right,0px)!important;
  padding-left:0!important;padding-right:0!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp #home.main.module-view>#moduleWorkspace:not([hidden]){
  box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;
  margin-left:0!important;margin-right:0!important;padding-left:8px!important;padding-right:8px!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp #home.main.module-view>#moduleWorkspace:not([hidden])>.module-shell{
  box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;margin-inline:0!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp #pageWallpaper.page-wallpaper{
  left:0!important;right:0!important;width:100%!important;max-width:none!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp aside.sidebar{
  position:fixed!important;top:var(--biglwa-dock-top,60px)!important;bottom:0!important;
  height:auto!important;min-height:0!important;max-height:none!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp aside.sidebar>.sidebar-top{
  flex:1 1 auto!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;
 }
 /* Expanded Skeleton Key is a full-height portrait panel, not a 420px card. */
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp #home.main:not(.module-view)>.masonry>.manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed){
  display:flex!important;flex-direction:column!important;grid-column:1/-1!important;
  box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:none!important;
  height:calc(100dvh - var(--biglwa-dock-top,60px) - env(safe-area-inset-bottom,0px) - 8px)!important;
  min-height:calc(100dvh - var(--biglwa-dock-top,60px) - env(safe-area-inset-bottom,0px) - 8px)!important;
  max-height:none!important;overflow:hidden!important;align-self:stretch!important;
 }
 html.biglwa-ios:not(.biglwa-preview-mode) body #studioApp#studioApp#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed)>#biglwaSkeletonHub{
  display:grid!important;flex:1 1 auto!important;min-height:0!important;height:100%!important;max-height:none!important;
  overflow-x:hidden!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch!important;overscroll-behavior:contain!important;
 }
}
`;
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
 function mirrorDockTheme(){
  if(!bar)return;
  const computed=getComputedStyle(bar);
  for(const name of DOCK_THEME_VARS){
   if(!dockThemeOriginals.has(name))dockThemeOriginals.set(name,bar.style.getPropertyValue(name));
   const value=computed.getPropertyValue(name).trim();
   if(value)bar.style.setProperty(name,value);
  }
 }
 function restoreDockTheme(){
  if(!bar)return;
  for(const [name,value] of dockThemeOriginals){if(value)bar.style.setProperty(name,value);else bar.style.removeProperty(name)}
  dockThemeOriginals.clear();
 }
 function removeNeckDock(){
  if(bar){
   bar.classList.remove('is-neck-docked');
   if(neckAnchor?.isConnected&&bar.parentElement===document.body)neckAnchor.append(bar);
   restoreDockTheme();
  }
  if(neckAnchor){neckAnchor.removeAttribute('data-neck-placeholder');neckAnchor.style.removeProperty('--neck-dock-space')}
  app?.removeAttribute('data-neck-docked');
 }
 function studioIsVisible(){
  if(!app?.isConnected||!app.classList.contains('is-active')||document.body.classList.contains('biglwa-session-pending'))return false;
  const css=getComputedStyle(app),rect=app.getBoundingClientRect();
  return css.display!=='none'&&css.visibility!=='hidden'&&rect.width>0&&rect.height>0;
 }
 function syncNeckDock(){
  if(!app?.isConnected||!bar?.isConnected||!neckAnchor?.isConnected)return;
  if(!studioIsVisible()){removeNeckDock();return}
  if(!window.matchMedia?.('(max-width:700px) and (orientation:portrait)').matches||document.documentElement.classList.contains('biglwa-preview-mode')){
   removeNeckDock();return;
  }
  const passed=neckAnchor.getBoundingClientRect().bottom<=0;
  if(passed){
   const height=Math.max(54,Math.ceil(bar.getBoundingClientRect().height||56));
   neckAnchor.style.setProperty('--neck-dock-space',height+'px');
   neckAnchor.dataset.neckPlaceholder='true';
   mirrorDockTheme();
   bar.classList.add('is-neck-docked');
   if(bar.parentElement!==document.body)document.body.append(bar);
   app.dataset.neckDocked='1';
  }else removeNeckDock();
 }
 function placeNeckAfterHead(){
  if(!bar?.isConnected)return;
  const hero=app?.querySelector('.hero');
  if(!hero)return;
  const rail=[...hero.children].find(el=>el.id==='heroWidgetRail'||el.classList?.contains('hero-widget-rail'));
  // Desktop targets the direct Neck nav; portrait mobile targets its dock placeholder.
  const target=neckAnchor?.isConnected?neckAnchor:bar;
  // Recover even when another Head component has incorrectly captured the Neck.
  if(target.parentElement!==hero){
   if(rail)rail.after(target);else hero.append(target);
   return;
  }
  if(rail&&rail.nextElementSibling!==target)rail.after(target);
 }
 function ensureNeckDock(){
  if(!app?.isConnected)return;
  const next=app.querySelector('.hero-action-bar')||(bar?.isConnected?bar:null);if(!next)return;
  if(bar!==next){
   if(bar?.parentElement===document.body){bar.remove();restoreDockTheme()}
   if(neckAnchor?.isConnected){neckAnchor.removeAttribute('data-neck-placeholder');neckAnchor.style.removeProperty('--neck-dock-space')}
   bar=next;neckAnchor=null;
  }
  if(bar.parentElement?.classList.contains('neck-dock-anchor'))neckAnchor=bar.parentElement;
  if(!studioIsVisible()){removeNeckDock();return}
  const portraitDock=!!window.matchMedia?.('(max-width:700px) and (orientation:portrait)').matches&&!document.documentElement.classList.contains('biglwa-preview-mode');
  if(portraitDock){
   if(!(neckAnchor?.isConnected&&(bar.parentElement===neckAnchor||bar.parentElement===document.body))){
    const anchor=document.createElement('div');anchor.className='neck-dock-anchor';
    bar.before(anchor);anchor.append(bar);neckAnchor=anchor;
   }
  }else{
   if(bar.parentElement===document.body){
    if(neckAnchor?.isConnected)neckAnchor.append(bar);
    else app.querySelector('.hero')?.append(bar);
    bar.classList.remove('is-neck-docked');
    restoreDockTheme();
   }
   if(neckAnchor?.isConnected&&bar.parentElement===neckAnchor){
    neckAnchor.replaceWith(bar);neckAnchor=null;
   }
   if(neckAnchor){
    neckAnchor.removeAttribute('data-neck-placeholder');
    neckAnchor.style.removeProperty('--neck-dock-space');
   }
   app.removeAttribute('data-neck-docked');
  }
  placeNeckAfterHead();
  syncNeckDock();
 }
 function queueDock(){
  if(dockFrame)return;
  dockFrame=requestAnimationFrame(()=>{dockFrame=0;ensureNeckDock()});
 }
 function paint(){
  queued=false;if(!app?.isConnected){bind();return}bar=app.querySelector('.hero-action-bar')||(bar?.isConnected?bar:null);if(!bar)return;ensureNeckDock();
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
  if(!document.getElementById(mobileStyle.id))document.head.append(mobileStyle);
  watchAura();queue();
 }
 document.addEventListener('click',event=>{const control=event.target.closest?.('#studioApp .hero-action-bar [data-shortcut-route],body>.mobile-dock.hero-action-bar.is-neck-docked [data-shortcut-route]');if(!control)return;lastRoute=norm(control.dataset.shortcutRoute||control.dataset.open||control.getAttribute('href'));queue()},true);
 document.addEventListener('biglwa:module-open',queue);
 document.addEventListener('biglwa:module-close',()=>{lastRoute='';queue()});
 window.addEventListener('hashchange',()=>{lastRoute=norm(location.hash);queue()});
 window.addEventListener('popstate',queue);
 window.addEventListener('pageshow',queue);
 window.addEventListener('scroll',queueDock,{passive:true});
 window.addEventListener('resize',queueDock,{passive:true});
 window.addEventListener('orientationchange',queueDock,{passive:true});
 window.visualViewport?.addEventListener('resize',queueDock,{passive:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 const rootObserver=new MutationObserver(()=>{if(!app?.isConnected||!document.getElementById(style.id))bind();else queue()});
 rootObserver.observe(document.documentElement,{childList:true,subtree:true});
 window.BigLWAStudioShortcutAura=Object.freeze({refresh:queue,active:activeModuleRoute});
})();