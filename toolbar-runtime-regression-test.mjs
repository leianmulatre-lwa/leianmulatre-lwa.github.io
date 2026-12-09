import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {JSDOM}=require('jsdom');
const fs=require('fs'),zlib=require('zlib'),assert=require('assert/strict');
const root=fileURLToPath(new URL('./',import.meta.url));
const html=zlib.gunzipSync(Buffer.from([1,2,3,4,5].map(i=>fs.readFileSync(root+'site-'+i+'.txt','utf8')).join(''),'base64')).toString();
const source=fs.readFileSync(root+'ui-coherence.js','utf8');
const dom=new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),{url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];
w.addEventListener('error',e=>errors.push(e.error?.stack||e.message));
w.CSS={escape:s=>String(s)};w.matchMedia=()=>({matches:false,addEventListener(){}});w.HTMLElement.prototype.scrollIntoView=function(){};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
w.__biglwaIdentity={uid:'test-owner'};
w.eval(source);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
const q=s=>w.document.querySelector(s);
const edgeCode=source.slice(source.indexOf('  function skeletonEdge('),source.indexOf('  function ensureSidebar(){'));
const edge=new Function('document','window','getComputedStyle',edgeCode+';return skeletonEdge')({documentElement:{clientWidth:1200,clientHeight:900,classList:{contains:()=>false}}},{innerWidth:1200,innerHeight:900,matchMedia:()=>({matches:true})},()=>({left:'auto',right:'auto'}));
const rail=box=>({getBoundingClientRect:()=>box});
assert.equal(edge(rail({left:0,right:90,width:90,height:820,bottom:900}),{dataset:{lwaToolbarSide:'right'}}),'left','Rendered rail overrides stale side preference');
assert.equal(edge(rail({left:1110,right:1200,width:90,height:820,bottom:900}),{dataset:{lwaToolbarSide:'left'}}),'right','Right rail keeps bookmark on right');
assert.equal(edge(rail({left:0,right:1200,width:1200,height:70,bottom:900}),{dataset:{}}),'bottom','Bottom dock keeps bookmark at bottom');
assert.equal(edge(rail({left:0,right:0,width:0,height:0,bottom:0}),{dataset:{lwaToolbarSide:'left'}}),'left','Unmeasurable desktop rail uses the same toolbar preference');

const click=s=>{assert(q(s),'Missing '+s);q(s).click()};
assert.equal(q('#mobileCreate').textContent,'✺veve');
assert(!q('#studioSidebarAvailableDock [data-sidebar-route-row="veve"]')&&!q('#studioSidebarShortcutDock [data-sidebar-route-row="veve"]'),'Veve stays in permanent top/hero shortcut only');
assert(source.includes('#studioApp #studioSidebarShortcuts .sidebar-navigation-row::after{content:none!important;display:none!important}'),
  'Yellow shortcut destinations have no decorative red dots');
assert(source.includes('#studioApp #studioSidebarRest .sidebar-navigation-row.is-available.is-widget-removed::after'),
  'Only red-closed Studio widgets fill the lower light');
assert(q('[data-dock-widget="projects"]'));
click('[data-dock-widget="projects"]');
assert(q('#projects').classList.contains('widget-is-minimized'));
assert(q('[data-restore-widget="projects"]'));
// Simulate a sidebar reconciliation that accidentally drops one restore row.
q('.sidebar-widget-restore-row[data-shortcut-row="projects"]').remove();
w.document.dispatchEvent(new w.Event('biglwa:module-close'));
assert(q('[data-restore-widget="projects"]'),'Missing individual restore icon is reconstructed');
assert.equal(w.document.querySelectorAll('.sidebar-widget-restore-row[data-shortcut-row="projects"]').length,1,'Recovery is idempotent');
click('[data-restore-widget="projects"]');
assert(!q('#projects').classList.contains('widget-is-minimized'));
// Yellow had been a no-op: test hide, persisted layout and restoration.
click('[data-minimize-widget="projects"]');
assert(q('#projects').classList.contains('widget-is-minimized'),'Yellow actually minimizes');
assert(!q('#projects').classList.contains('widget-is-docked'),'Yellow is not red dock');
const projectRow=q('#studioSidebarShortcutDock [data-sidebar-route-row="projects"]');
assert(projectRow,'Project shortcut is retained after minimizing');
assert(!q('[data-restore-widget="projects"]'),'Yellow does not duplicate an existing shortcut in the bottom dock');
assert.equal(projectRow.querySelector('[data-remove-shortcut]').textContent,'+','Shortcut changes minus to plus');
assert(projectRow.classList.contains('is-minimized'),'Shortcut uses empty circle while minimized');
assert(JSON.parse(w.localStorage.getItem('biglwaStudioLayoutV4:test-owner')).docked.includes('projects'),'Yellow saves minimized state');
click('#studioSidebarShortcutDock [data-sidebar-route-row="projects"] [data-remove-shortcut]');
assert(!q('#projects').classList.contains('widget-is-minimized'),'Shortcut plus restores yellow-minimized widget');
assert(!q('[data-restore-widget="projects"]'),'Restore shortcut clears');

// Run the production symbol loader after toolbar creation, as in index.html.
const experience=fs.readFileSync(root+'studio-experience.js','utf8');
const icons=experience.slice(experience.indexOf('  const STUDIO_ICONS='),experience.indexOf('  let musicUrl='));
const loader=experience.slice(experience.indexOf('  function ensureDirectoryIcons(){'),experience.indexOf('  function currentProfileUsername(){'));
const beforeRow=q('[data-sidebar-route-row="diary"]');
const stableIconRows=['connect','camera'].map(key=>[key,q('[data-sidebar-route-row="'+key+'"]')]);
for(const [key,row] of stableIconRows){
 assert(row,'Skeleton Key has '+key);
 const svg=row.querySelector('.sidebar-route-icon svg.biglwa-stable-nav-symbol');
 assert(svg&&svg.getAttribute('viewBox')==='0 0 24 24','Stable vector for '+key);
 assert.equal(svg.querySelectorAll('text,image,rect').length,0,'No clipped font or opaque image for '+key);
 assert(w.BigLWAWidgetSymbols.markup(key).includes('biglwa-stable-nav-symbol'));
}

w.eval(`(()=>{const $=(s,r=document)=>r.querySelector(s);${icons}${loader}ensureDirectoryIcons()})()`);
assert.equal(q('[data-sidebar-route-row="diary"]'),beforeRow,'Symbol refresh preserves draggable rows');
for(const [key,row] of stableIconRows){
 assert.equal(q('[data-sidebar-route-row="'+key+'"]'),row,'Refresh retains '+key+' row');
 assert(row.querySelector('.sidebar-route-icon svg.biglwa-stable-nav-symbol'),'Late artwork cannot replace stable '+key+' vector');
}

for(const route of ['diary','notes','feed','closet']){
 const image=q('[data-sidebar-route-row="'+route+'"] .sidebar-route-icon img');
 assert(image,'Late symbol reaches toolbar: '+route);
 assert(fs.existsSync(root+image.getAttribute('src').split('?')[0].replace(/^\//,'')),'Symbol asset exists');
}
const alignment=w.document.createElement('style');alignment.textContent=fs.readFileSync(root+'studio-alignment-20261020.css','utf8');w.document.head.append(alignment);
const symbol=q('[data-sidebar-route-row="diary"] .sidebar-route-icon');
assert.equal(w.getComputedStyle(symbol).color,'rgb(52, 49, 46)','Light sidebar has dark symbols');
w.document.body.classList.add('night-mode');
assert.equal(w.getComputedStyle(symbol).color,'rgb(247, 238, 232)','Dark sidebar has light symbols');
w.document.body.classList.remove('night-mode');
const ids=win=>[...win.document.querySelectorAll('#studioSidebarShortcutDock [data-sidebar-route-row]')].map(row=>row.dataset.sidebarRouteRow);
const initial=ids(w);
assert.equal(initial.length,8,'Original yellow shortcut lane starts with eight destinations');
assert(q('#studioSidebarPrimary').hidden,'Green remains hidden until a green widget is docked');
click('[data-dock-widget="music"]');
assert(!q('#studioSidebarPrimary').hidden);
assert(q('#minimizedWidgetDock [data-restore-widget="music"]'));
click('[data-restore-widget="music"]');
assert(q('#studioSidebarPrimary').hidden);
click('[data-dock-widget="notes"]');
assert(q('#studioSidebarDockedWidgetDock [data-restore-widget="notes"]'));
const notesPlus=q('#studioSidebarDockedWidgetDock [data-shortcut-row="notes"] .sidebar-widget-plus');
assert(notesPlus?.tagName==='BUTTON','Visible red-zone + is a real clickable button');
assert.equal(notesPlus.dataset.restoreWidget,'notes','Plus restores the matching widget, not just a shortcut');
notesPlus.click();
assert(!q('#notes').classList.contains('widget-is-docked'),'Red-zone + restores the widget');
click('[data-dock-widget="notes"]');
assert(q('#studioSidebarDockedWidgetDock [data-shortcut-row="notes"] .sidebar-widget-plus'),
 'Red light and + return after the widget is removed again');
const drag=(key,target)=>{
 const handle=q('[data-shortcut-drag-handle="'+key+'"]');
 w.document.elementFromPoint=()=>q(target);
 handle.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true}));
 handle.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true,clientX:1,clientY:1}));
};
drag(initial[0],'#studioSidebarRest');
assert.deepEqual(ids(w),initial.slice(1),'Dragging yellow to red disconnects shortcut');
const disconnectedRow=q('#studioSidebarAvailableDock [data-sidebar-route-row="'+initial[0]+'"]');
assert(disconnectedRow&&!disconnectedRow.classList.contains('is-widget-removed'),
  'Removing a navigation shortcut does not turn on the widget-removal light');
assert.deepEqual(JSON.parse(w.localStorage.getItem('biglwaStudioLayoutV4:test-owner')).disconnectedNavigation,[],
  'Navigation changes never persist false removed widgets');
const actual=q('[data-widget-route="'+initial[0]+'"]')||q('#'+initial[0]);
if(actual?.dataset.widgetId&&q('[data-dock-widget="'+actual.dataset.widgetId+'"]')){
  click('[data-dock-widget="'+actual.dataset.widgetId+'"]');
  assert(actual.classList.contains('widget-is-docked'),'Red closes the actual widget');
  assert(disconnectedRow.classList.contains('is-widget-removed'),'Red close turns its indicator on');
  assert.match(disconnectedRow.title,/removed from Studio, press \+ to restore/);
  click('#studioSidebarAvailableDock [data-sidebar-route-row="'+initial[0]+'"] [data-add-shortcut]');
  assert(!actual.classList.contains('widget-is-docked'),'Plus restores the widget');
  assert(!disconnectedRow.classList.contains('is-widget-removed'),'Restoring turns its light off');
  assert.deepEqual(ids(w),initial.slice(1),'Plus restore must not change the shortcut selection');
}else{
  assert(!disconnectedRow.classList.contains('is-widget-removed'),
    'A navigation-only destination cannot falsely signal widget removal');
}
const untouched=q('#studioSidebarAvailableDock [data-sidebar-route-row]');
assert(untouched,'Other unselected routes remain in available section');
drag(initial[0],'#studioSidebarShortcutDock [data-sidebar-route-row="'+initial[2]+'"]');
const expected=[initial[1],initial[0],...initial.slice(2)];
assert.deepEqual(ids(w),expected,'Dragging back restores shortcut at chosen position');
assert(!q('#studioSidebarShortcutDock [data-sidebar-route-row="'+initial[0]+'"]').classList.contains('is-widget-removed'),
  'Reconnecting navigation does not signal removal');
assert.deepEqual(JSON.parse(w.localStorage.getItem('biglwaStudioLayoutV4:test-owner')).disconnectedNavigation,[],
  'No disconnected-navigation bit is saved');
click('#saveSidebarShortcuts');
assert.deepEqual(JSON.parse(w.localStorage.getItem('biglwaStudioLayoutV4:test-owner')).navigation,expected);
assert.equal(q('.hero-action-bar').querySelectorAll('a').length,8,'Banner stays connected to shortcut lane');
const stableRow=q('[data-sidebar-route-row="diary"]'),stableHero=q('.hero-action-bar a[data-shortcut-route="diary"]');
await new Promise(resolve=>setTimeout(resolve,9000));
assert.equal(q('[data-sidebar-route-row="diary"]'),stableRow,'Startup refresh must preserve hover target');
assert.equal(q('.hero-action-bar a[data-shortcut-route="diary"]'),stableHero,'Banner target remains connected');
assert(q('.hero-shortcut-icon'),'Banner artwork has a constrained slot');
for(const key of ['diary','feed'])assert.equal(q('.hero-action-bar [data-shortcut-route="'+key+'"]').querySelectorAll('img').length,1,'Exactly one symbol after late loader: '+key);
assert.equal(errors.length,0,errors.join('\n'));
assert.deepEqual(ids(w),expected,'Scheduled recovery preserves shortcuts');
assert(q('#studioSidebarDockedWidgetDock [data-restore-widget="notes"]'));
const reloaded=new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),{url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
const fresh=reloaded.window;
fresh.CSS=w.CSS;fresh.matchMedia=w.matchMedia;fresh.__biglwaIdentity={uid:'test-owner'};
fresh.HTMLElement.prototype.scrollIntoView=function(){};
fresh.localStorage.setItem('biglwaStudioLayoutV4:test-owner',w.localStorage.getItem('biglwaStudioLayoutV4:test-owner'));
fresh.eval(source);fresh.document.dispatchEvent(new fresh.Event('DOMContentLoaded'));
assert.deepEqual(ids(fresh),expected,'Fresh page restores account navigation without legacy global storage');
assert(fresh.document.querySelector('#studioSidebarDockedWidgetDock [data-restore-widget="notes"]'));
assert.equal(fresh.document.querySelector('#mobileCreate').textContent,'✺veve');
const lastKey=expected[expected.length-1];
const redAtRest=fresh.document.querySelector('#studioSidebarAvailableDock [data-sidebar-route-row]');
if(redAtRest&&!redAtRest.classList.contains('is-widget-removed'))
  assert.notEqual(redAtRest.dataset.widgetRemoved,'true','Visible widgets retain hollow lights');
fresh.document.querySelector('#studioSidebarShortcutDock [data-sidebar-route-row="'+lastKey+'"] [data-remove-shortcut]').click();
assert(!fresh.document.querySelector('#studioSidebarAvailableDock [data-sidebar-route-row="'+lastKey+'"]').classList.contains('is-widget-removed'),
  'Minus removes a shortcut, not the Studio widget');
const reloadRemoved=new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,''),{
  url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
const reread=reloadRemoved.window;
reread.CSS=fresh.CSS;reread.matchMedia=fresh.matchMedia;
reread.__biglwaIdentity={uid:'test-owner'};
reread.HTMLElement.prototype.scrollIntoView=function(){};
reread.localStorage.setItem('biglwaStudioLayoutV4:test-owner',
  fresh.localStorage.getItem('biglwaStudioLayoutV4:test-owner'));
reread.eval(source);reread.document.dispatchEvent(new reread.Event('DOMContentLoaded'));
assert(!reread.document.querySelector('#studioSidebarAvailableDock [data-sidebar-route-row="'+lastKey+'"]').classList.contains('is-widget-removed'),
  'Shortcut removal never becomes a widget light after an account-scoped reload');
await new Promise(resolve=>setImmediate(resolve));reloadRemoved.window.close();reloaded.window.close();
// Use the real shared-heading implementation on every widget, including old inline headers.
const headingCode=experience.slice(experience.indexOf('  function ensureCardHeadingRows(){'),experience.indexOf('  function ensureThemeAndMailboxIcons(){'));
w.eval(`(()=>{const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];${headingCode}ensureCardHeadingRows()})()`);
for(const id of ['projects','archive','feed','notes','diary','connect','boards','closet']){
 const icon=q('#'+id+' .card-icon'),title=q('#'+id+' h2');
 assert.equal(icon.parentElement,title.parentElement,id+' shares symbol/text centerline');
 assert(icon.parentElement.classList.contains('biglwa-card-heading-row'));
 assert.equal(w.getComputedStyle(icon).width,'28px',id+' uses reference square');
 assert.equal(w.getComputedStyle(icon.parentElement).gap,'6px',id+' uses tighter text gap');
 const img=icon.querySelector('img');if(img)assert.equal(w.getComputedStyle(img).objectFit,'contain',id+' preserves image aspect ratio');
}
const headingCount=w.document.querySelectorAll('.biglwa-card-heading-row').length;
w.document.dispatchEvent(new w.Event('biglwa:widget-symbols-ready'));
assert.equal(w.document.querySelectorAll('.biglwa-card-heading-row').length,headingCount,'Late symbols do not duplicate headers');
// Integrate the actual Skeleton Key and body-filter modules with the production shell.
w.eval(fs.readFileSync(root+'studio-three-bodies-20261019.js','utf8'));
w.BigLWAThreeBodies.refresh();
w.eval(fs.readFileSync(root+'studio-onboarding.js','utf8'));
const launcher=q('#skeletonKeyLauncher');
assert(!q('#biglwaBodyGuide'),'Removed standalone body strip');
assert(!q('.biglwa-body-tag'),'No redundant widget body labels');
launcher.click();
const card=q('.manifesto-card'),hub=q('#biglwaSkeletonHub');
assert(card.classList.contains('is-skeleton-open')&&!hub.hidden);
assert(!q('[data-tour-start]'),'No site-tour button');
assert.equal(hub.querySelectorAll('.skeleton-model-widget').length,3);
assert(q('.profile-card .real-rank'),'Real Rank remains on the profile banner');
assert(!q('#skeletonRankMount .real-rank'),'Opening Skeleton Key must not remove rank from banner');
assert(q('.skeleton-legal a[href="/rights"]'));
assert(!q('.sidebar [data-sidebar-route="rights"]'));
assert(q('[data-sidebar-route="tools"] img[src="/assets/tools-hand-eye.svg"]'));
assert(q('#skeletonKeyLauncher img'),'Skeleton Key stays accessible in the rail');
assert.equal(q('#studioApp').dataset.bodyIndicators,'on','Body indicators default on');
click('#skeletonBodyIndicators');
assert.equal(q('#studioApp').dataset.bodyIndicators,'off');
assert(!q('#biglwaBodyGuide'));
w.BigLWAThreeBodies.focusModel('social');
w.BigLWAThreeBodies.setEnabled(false);
assert.equal(q('#studioApp').dataset.bodyFocus,'all','Turning off clears dimming');
w.BigLWAThreeBodies.refresh();
assert.equal(q('#studioApp').dataset.bodyIndicators,'off','Saved off preference survives refresh');
click('#skeletonBodyIndicators');
assert.equal(q('#studioApp').dataset.bodyIndicators,'on');
w.eval(fs.readFileSync(root+'studio-appearance.js','utf8'));
const color=q('#widgetColor'),profile=q('.profile-card');
profile.classList.add('profile-is-editing');color.value='#123456';
color.dispatchEvent(new w.Event('input',{bubbles:true}));
w.BIGLWAStudioAppearance.apply({appearance:{color:'#abcdef'}});
assert.equal(color.value,'#123456','Delayed account values cannot overwrite color draft');
assert.equal(q('#widgetColor'),color,'Native color input stays connected');
assert(q('#studioApp').style.getPropertyValue('--widget-bg').includes('18,52,86'),'Live preview retains chosen color');
profile.classList.remove('profile-is-editing');
w.document.documentElement.classList.add('biglwa-preview-mode');w.__biglwaPublicStorageView=true;
const originalStorage=w.localStorage.getItem('biglwaWidgetStyle:test-owner');
const viewedStyle={color:'#223344',aura:'#55aa88',radius:0,opacity:42,blur:7,finish:'frutiger',depth:35,shadowAngle:0};
w.BIGLWAStudioAppearance.setPreviewAppearance(viewedStyle);
assert.equal(q('#studioApp').dataset.widgetFinish,'frutiger');
assert.equal(q('#studioApp').style.getPropertyValue('--aura-rgb'),'85,170,136');
assert.equal(q('#studioApp').style.getPropertyValue('--widget-radius'),'0px');
assert.equal(q('#studioApp').style.getPropertyValue('--widget-bg'),'rgba(34,51,68,0.42)');
color.value='#abcdef';color.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal(q('#studioApp').style.getPropertyValue('--aura-rgb'),'85,170,136');
assert.equal(q('#studioApp').style.getPropertyValue('--widget-bg'),'rgba(34,51,68,0.42)');
assert.equal(w.localStorage.getItem('biglwaWidgetStyle:test-owner'),originalStorage);
w.document.documentElement.classList.remove('biglwa-preview-mode');w.__biglwaPublicStorageView=false;w.BIGLWAStudioAppearance.clearPreviewAppearance();
profile.classList.add('profile-is-editing');color.value='#123456';color.dispatchEvent(new w.Event('input',{bubbles:true}));

const opacity=q('#widgetOpacity');
assert(opacity&&opacity.min==='20','Widget opacity now allows 20% transparency without changing default');
opacity.getBoundingClientRect=()=>({left:10,top:0,width:200,height:24,right:210,bottom:24});
opacity.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,clientX:90,clientY:12,button:0}));
w.document.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,clientX:10,clientY:12}));
w.document.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true}));
assert.equal(opacity.value,'20','Widget opacity bar supports pointer dragging down to 20%');
assert(q('#studioApp').style.getPropertyValue('--widget-bg').includes(',0.2)'), '20% opacity truly renders 0.20 alpha, not an internal 72% floor');
if(process.env.UPDATE_NAV_SPECIMEN==='1'){
 const original=fs.readFileSync(root+'qa/widget-headers.html','utf8');
 const sidebar='<aside class="sidebar" aria-label="Skeleton Key"><div class="sidebar-top">'+q('#skeletonKeyLauncher').outerHTML+q('#studioSidebarShortcuts').outerHTML+'</div></aside>';
 const banner='<section class="hero"><nav class="mobile-dock hero-action-bar">'+q('.hero-action-bar').innerHTML+'</nav></section>';
 const controls='<div class="qa-controls"><b>Production navigation and header specimens</b><button id="qaCollapse">Collapse Skeleton Key</button><button id="qaNight">Toggle dark mode</button></div>';
 const extra='<style>.qa-controls{display:flex;gap:12px;padding:12px;font:12px system-ui}.qa-navigation{display:flex;gap:16px;margin:12px 24px}.qa-navigation .sidebar{position:relative!important;inset:auto!important;width:110px!important;flex:0 0 110px!important;max-height:420px!important;overflow-y:auto!important}.qa-navigation .hero{flex:1!important;display:block!important;margin:0!important}.qa-navigation .hero-action-bar{display:grid!important;grid-template-columns:repeat(9,minmax(0,1fr))!important}.sidebar-collapsed .qa-navigation .sidebar{width:48px!important;flex-basis:48px!important}.qa-navigation .sidebar-top{padding:4px!important}.qa-navigation .sidebar-route-icon{color:#34312e}.night-mode{background:#101d28!important;color:#edf4f6}.night-mode .header-specimens>.card{background:#182f40!important;color:#edf4f6!important}</style>';
 const behavior='<script>document.getElementById("qaCollapse").onclick=()=>document.body.classList.toggle("sidebar-collapsed");document.getElementById("qaNight").onclick=()=>document.body.classList.toggle("night-mode");</script>';
 fs.writeFileSync(root+'qa/skeleton-navigation.html',original.replace('</head>',extra+'</head>').replace('<main id="studioApp">','<main id="studioApp">'+controls+'<div class="qa-navigation">'+sidebar+banner+'</div>').replace('</body>',behavior+'</body>'));
}
console.log('PASS original toolbar: VEVE, green/red docking and restore, yellow/red drag, Save shortcuts, banner connection, account reload and delayed recovery');
await new Promise(resolve=>setImmediate(resolve));dom.window.close();

// Regression guard: delegated widget navigation must not iterate a single querySelector result.
const navigationSource=source;
assert.ok(navigationSource.includes("for(const button of $$('button.card-cta"));
assert.ok(navigationSource.includes("$$('.arrow-btn',el).forEach"));
assert.ok(navigationSource.includes("['orbit','calendar'].includes(route)"));
assert.ok(navigationSource.includes("item.mobile?{mobile:snapshot}:snapshot"));
