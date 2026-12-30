import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('existing login shell has exactly three entries and preserves the credential form',()=>{
 const dom=new JSDOM('<!doctype html><html><body><section id="loginPage" class="login-page is-active"><div class="login-shell"><div class="login-stage">old laptop</div><div class="login-panel-wrap"><form id="loginCard"><input id="loginEmail"><input id="loginPassword"></form></div></div></section><section id="studioApp"></section></body></html>',{url:'https://biglwa.com/studio/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,d=w.document,page=d.getElementById('loginPage'),form=d.getElementById('loginCard');
  w.eval(read('login-entry-menu-20261205.js'));
  const entries=[...d.querySelectorAll('#biglwaEntryMenu [data-entry]')];
  assert.deepEqual(entries.map(n=>n.textContent),['Studio (beta)','femsculin','About']);
  assert.equal(entries[0].querySelector('.lwa-entry-beta').textContent,'(beta)');
  assert.match(read('login-entry-menu-20261205.js'),/\.lwa-entry-beta\{font-family:"Times New Roman",Times,serif!important/);
  assert.equal(d.getElementById('loginCard'),form);assert.equal(d.getElementById('biglwaEntryBack').parentElement,form);
  assert(!page.classList.contains('lwa-entry-auth'));
  const logo=d.querySelector('.lwa-entry-brand img');assert.equal(logo.alt,'BIG LWA');assert.equal(logo.getAttribute('src'),'/assets/brand/entry-logo-20261205.webp');
  const warm=d.querySelector('#biglwaEntryScene iframe');assert(warm,'public preview starts before hover');assert.equal(warm.loading,'eager');
  entries[0].dispatchEvent(new w.Event('pointerenter'));assert.equal(page.dataset.entryScene,'studio');assert.equal(d.querySelector('#biglwaEntryScene iframe'),warm);
  assert.equal(d.querySelector('.lwa-entry-studio').dataset.ready,'0','unverified iframe remains hidden');
  entries[0].dispatchEvent(new w.Event('pointerleave'));assert.equal(page.dataset.entryScene,'curtain');assert.equal(d.querySelector('#biglwaEntryScene iframe'),warm);
  entries[1].click();assert.equal(page.dataset.entryScene,'femsculin');assert.match(d.getElementById('biglwaEntryScene').textContent,/magazine coming soon/);entries[1].dispatchEvent(new w.Event('pointerleave'));assert.equal(page.dataset.entryScene,'curtain');
  entries[0].click();assert(page.classList.contains('lwa-entry-auth'));assert.equal(page.dataset.entryScene,'studio');assert.equal(d.querySelector('#biglwaEntryScene iframe'),warm,'sign-in retains the same public preview');entries[0].dispatchEvent(new w.Event('pointerleave'));entries[0].dispatchEvent(new w.Event('blur'));assert.equal(page.dataset.entryScene,'studio','focus and pointer changes cannot dismiss the sign-in wallpaper');assert.equal(form.closest('.login-panel-wrap').getAttribute('aria-hidden'),'false');assert(!d.getElementById('biglwaEntryMenu').hasAttribute('inert'));assert.equal(d.getElementById('biglwaEntryMenu').getAttribute('aria-hidden'),'false');assert.equal(entries[0].getAttribute('aria-expanded'),'true');assert.match(read('login-entry-menu-20261205.js'),/transform:translateX\(101%\)/);assert.match(read('login-entry-menu-20261205.js'),/assets\/tv-no-signal\.svg/);
  entries[1].click();assert(!page.classList.contains('lwa-entry-auth'));assert.equal(page.dataset.entryScene,'femsculin','magazine remains reachable from sign-in');entries[0].click();
  d.getElementById('biglwaEntryBack').click();assert(!page.classList.contains('lwa-entry-auth'));assert.equal(page.dataset.entryScene,'curtain');assert.equal(d.querySelector('#biglwaEntryScene iframe'),warm,'returning from auth retains warmed preview');assert(form.closest('.login-panel-wrap').hasAttribute('inert'));
  assert(page.classList.contains('lwa-entry-closing'),'Curtain retains public backdrop until the closing motion finishes');
  entries[0].dispatchEvent(new w.Event('pointerenter'));assert.equal(page.dataset.entryScene,'curtain','Hover cannot interrupt the closing curtain');
  const done=new w.Event('transitionend');Object.defineProperty(done,'propertyName',{value:'transform'});d.getElementById('biglwaEntryCurtain').dispatchEvent(done);
  assert(!page.classList.contains('lwa-entry-closing'),'Curtain reaches the reset landing state');
  entries[0].dispatchEvent(new w.Event('pointerenter'));assert.equal(page.dataset.entryScene,'studio','Hover works again after closing');entries[0].dispatchEvent(new w.Event('pointerleave'));
  assert.equal(d.getElementById('loginCard'),form);
 }finally{dom.window.close()}
});
test('all deployed shells load one shared entry implementation and live background is gated to public profile',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const s=read(file);assert.equal(s.split('/login-entry-menu-20261205.js?v=3').length-1,1,file);
  assert(!s.includes('/login-archive-player.js?'),file);
 }
 const s=read('login-entry-menu-20261205.js');
 assert.match(s,/\/leian\?preview=1&entryBackdrop=1/);
 assert.match(s,/__biglwaViewedProfile/);assert.match(s,/biglwa-preview-private/);
 assert.match(s,/biglwa-startup-protected/);assert.match(s,/window\.top!==window\.self/);
});

test('all entry paths use the shared curtain shell and /login resolves to the root entry',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const source=read(file);
  assert(!source.includes('const loginLaptop='),file+' has no legacy laptop template');
  assert(!source.includes('loginArchiveVideo')&&!source.includes('/assets/login-laptop.png'),file+' has no retired hardware markup');
  assert(source.includes('/login-entry-menu-20261205.js?v=3'),file+' loads the shared curtain entry');
 }
 const login=read('login/index.html');
 assert.match(login,/location\.replace\('\/'\+location\.search\+location\.hash\)/);
 assert.match(login,/https:\/\/biglwa\.com\//);
});
test('entry crop uses the rendered topbar bottom without removing normal preview controls',()=>{
 const s=read('login-entry-menu-20261205.js');assert.match(s,/bar\?\.getBoundingClientRect\(\)\.bottom/);assert.match(s,/--entry-header-crop/);assert.match(s,/height:calc\(100% \+ var\(--entry-header-crop,0px\)\)/);
});
test('public layout retains owner shortcuts, collapsed cards, sizing and bounded placement',()=>{
 const s=read('firebase-directory.js');const sanitize=new Function(s.slice(s.indexOf('function sanitizeLayout('),s.indexOf('function sanitizeHighlightEdits('))+';return sanitizeLayout;')();
 const result=sanitize({navigation:['tools','politc','tools','rights','bad!'],positions:{notes:'2:3',bad:'99:1'},collapsed:['diary'],upperVariants:{music:'wide'},docked:['map'],privateText:'secret'});
 assert.deepEqual(result.navigation,['tools','politc']);assert.deepEqual(result.positions,{notes:'2:3'});assert.deepEqual(result.collapsed,['diary']);assert.equal(result.upperVariants.music,'wide');assert.deepEqual(result.docked,['map']);assert(!Object.hasOwn(result,'privateText'));
 const preview=read('studio-preview.js');assert.match(preview,/const layout=effectivePublicLayout\(\)/);const layoutCode=preview.slice(preview.indexOf('function mergePreviewArrangement('),preview.indexOf('const mayArrange='));
 const effective=new Function('preview','window',layoutCode+';return effectivePublicLayout;');
 const profile={look:{layout:{navigation:['tools','politc'],positions:{notes:'1:4'},order:{biglwaStudioMasonry:['notes']},mobile:{navigation:['politc','tools'],positions:{notes:'2:1'},order:{biglwaStudioMasonry:['notes']}}}},previewArrangement:{positions:{notes:'3:2'}}};
 const forDevice=matches=>effective({profile},{matchMedia:()=>({matches})})();
 assert.deepEqual(forDevice(false).positions,{notes:'3:2'},'desktop preview honors its independent placement');
 assert.deepEqual(forDevice(true).positions,{notes:'2:1'},'mobile preview uses mobile saved layout');
 assert.deepEqual(forDevice(true).navigation,['politc','tools']);
 delete profile.look.layout.mobile;
 assert.deepEqual(forDevice(true).positions,{},'mobile never inherits desktop grid coordinates');assert.match(preview,/Array\.isArray\(layout\.navigation\)\?layout\.navigation/);
 assert.match(read('profile-preview-repair.js'),/PUBLIC_FACE_ART/);assert.match(read('profile-preview-repair.js'),/child\.dataset\.privatePreviewHidden='1'/);
});

test('public folder mirror preserves groups and colors but never exports private links',()=>{
 const s=read('firebase-directory.js');const sanitize=new Function(s.slice(s.indexOf('function sanitizeLayout('),s.indexOf('function sanitizeHighlightEdits('))+';return sanitizeLayout;')();
 const result=sanitize({navigation:['tools','notes','diary'],shortcutFolders:[['tools','notes'],['notes','diary']],folderStyles:{tools:{name:'Creative',color:'#ab1234',secret:'no'}},widgetFolders:[{name:'Art',color:'auto',members:['projects','diary'],links:[{href:'https://example.org/private'}]}]});
 assert.deepEqual(result.shortcutFolders,[['tools','notes']]);assert.deepEqual(result.folderStyles,{tools:{name:'Creative',color:'#ab1234'}});assert.deepEqual(result.widgetFolders,[{name:'Art',color:'auto',members:['projects','diary'],folded:false,closed:false}]);const archived=sanitize({widgetFolders:[{name:'Art',members:['projects'],archived:true}]});assert.equal(archived.widgetFolders[0].archived,true);assert(!JSON.stringify(result).includes('private'));
 assert.match(read('studio-views.js'),/publicLayout\(\)\.widgetFolders/);assert.match(read('studio-preview.js'),/layout\.shortcutFolders/);
});

test('all entry shells conceal the retired landing until the menu is mounted',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const source=read(file);
  const line=source.split('\n').find(l=>l.includes('const entryFirstPaint='));
  const expr=line.slice(line.indexOf('=')+1).replace(/;\s*$/,'');
  const evaluate=new Function('window','location','URLSearchParams','return '+expr);
  const top={};top.top=top;top.self=top;
  const css=evaluate(top,{search:''},URLSearchParams);
  assert(css.includes('#loginPage.login-page:not(.lwa-entry) .login-shell>*{display:none!important}'),file);
  assert.equal(evaluate(top,{search:'?preview=1'},URLSearchParams),'',file+' public preview exempt');
  assert.equal(evaluate({top:{},self:{}},{search:''},URLSearchParams),'',file+' iframe exempt');
  assert(source.includes('prepaint+entryFirstPaint+imageCss'),file+' guard installed in rewritten head');
  const dom=new JSDOM('<!doctype html><html><head>'+css+'</head><body><section id="loginPage" class="login-page is-active"><div class="login-shell"><div class="login-stage">legacy</div><div class="login-panel-wrap"><form id="loginCard"></form></div></div></section></body></html>',{url:'https://biglwa.com/',runScripts:'outside-only'});
  try{
   const d=dom.window.document,p=d.getElementById('loginPage'),legacy=p.querySelector('.login-stage'),form=p.querySelector('.login-panel-wrap');
   assert.equal(dom.window.getComputedStyle(legacy).display,'none',file+' legacy blocked before menu');
   assert.equal(dom.window.getComputedStyle(form).display,'none',file+' credentials blocked before menu');
   p.classList.add('lwa-entry');
   assert.notEqual(dom.window.getComputedStyle(form).display,'none',file+' guard released on mount');
  }finally{dom.window.close()}
 }
});
test('startup requires the actual menu, without blocking preview or Studio routing',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const source=read(file),line=source.split('\n').find(l=>l.includes('const startupFallback='));
  const expr=line.slice(line.indexOf('=')+1).replace(/;\s*$/,'');
  const script=new Function('return '+expr)().replace(/^<script>|<\/script>$/g,'');
  const predicate=script.match(/var entryReady=(function\(active\)\{[^\n]+\});/)[1];
  const dom=new JSDOM('<!doctype html><section id="loginPage"></section><section id="studioApp"></section>',{url:'https://biglwa.com/',runScripts:'outside-only'});
  try{
   const w=dom.window,d=w.document,p=d.getElementById('loginPage'),make=new Function('window','location','URLSearchParams','return '+predicate);
   const ready=make(w,w.location,URLSearchParams);
   assert.equal(ready(p),false,file+' no early reveal');
   p.classList.add('lwa-entry');assert.equal(ready(p),false,file+' class alone insufficient');
   p.innerHTML='<section id="biglwaEntryMenu"><nav class="lwa-entry-choices"></nav></section>';
   assert.equal(ready(p),true,file+' menu ready');
   assert.equal(ready(d.getElementById('studioApp')),true);
   p.innerHTML='';assert.equal(make(w,{search:'?preview=1'},URLSearchParams)(p),true);
   assert.equal(make({top:{},self:{}},{search:''},URLSearchParams)(p),true);
   assert(script.includes('!entryReady(active)')&&script.includes('verified()'),file+' menu and route guards');
  }finally{dom.window.close()}
 }
});


test('startup reveals only a verified active route; delayed entry menu has a bounded credential fallback',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const line=read(file).split('\n').find(l=>l.includes('const startupFallback='));
  const script=new Function('return '+line.slice(line.indexOf('=')+1).replace(/;\s*$/,''))().replace(/^<script>|<\/script>$/g,'');
  for(const scenario of ['menu','fallback','no-form','unverified','revoked','route-changed','studio','boundary-pending','boundary-revoked']){
   const dom=new JSDOM('<!doctype html><body class="biglwa-session-pending"><div id="biglwaStartupScreen"><div class="biglwa-startup-inner"></div></div><section id="loginPage" class="is-active"><form id="loginCard"></form></section><section id="studioApp"><div class="topbar"><div class="search-wrap"></div></div><div class="main"></div></section></body>',{url:'https://biglwa.com/',runScripts:'outside-only'});
   try{
    const w=dom.window,d=w.document,p=d.getElementById('loginPage'),studio=d.getElementById('studioApp'),screen=d.getElementById('biglwaStartupScreen');
    // A visible, permanently stalled image must not delay either verified route.
    for(const root of [p,studio]){
     const stalled=d.createElement('img');
     Object.defineProperty(stalled,'complete',{value:false});
     stalled.getBoundingClientRect=()=>({width:100,height:80,top:0,bottom:80});
     root.append(stalled);
    }
    let clock=10000,tick,frames=[];
    w.Date.now=()=>clock;Object.defineProperty(d,'readyState',{get:()=> 'complete'});
    w.setInterval=fn=>{tick=fn;return 1};w.clearInterval=()=>{};
    w.setTimeout=()=>1;w.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};
    w.__biglwaExpectInitialRoute=true;w.__biglwaInitialRouteReady=scenario!=='unverified';
    if(scenario==='no-form')p.innerHTML='';
    if(scenario==='studio'){p.classList.remove('is-active');studio.classList.add('is-active')}
    if(['menu','revoked','route-changed','unverified','boundary-pending','boundary-revoked'].includes(scenario)){p.classList.add('lwa-entry');p.insertAdjacentHTML('beforeend','<div id="biglwaEntryMenu"><nav class="lwa-entry-choices"></nav></div>')}
    w.eval(script);assert.equal(screen.getAttribute('aria-hidden'),null,file+' starts protected');
    // The independent account-boundary controller publishes its verified result.
    // No route may reveal until BOTH gates are satisfied, including the second frame.
    w.__biglwaBoundaryReady=scenario!=='boundary-pending';
    clock+=400;tick();
    if(['fallback','no-form'].includes(scenario)){assert.equal(frames.length,0,file+' no early credential fallback');clock+=6000;tick()}
    if(scenario==='unverified'){clock+=6000;tick()}
    if(scenario==='revoked')w.__biglwaInitialRouteReady=false;
    if(scenario==='boundary-revoked')w.__biglwaBoundaryReady=false;
    if(scenario==='boundary-pending'){clock+=7000;tick()}
    if(scenario==='route-changed'){p.classList.remove('is-active');studio.classList.add('is-active')}
    for(let n=0;n<2;n++){const batch=frames;frames=[];for(const cb of batch)cb()}
    const reveal=['menu','fallback','studio'].includes(scenario);
    assert.equal(screen.getAttribute('aria-hidden'),reveal?'true':null,file+' '+scenario);
    assert.equal(d.body.classList.contains('biglwa-session-pending'),!reveal,file+' preserves auth gate: '+scenario);
   }finally{dom.window.close()}
  }
 }
});

test('login wordmark is approximately one third of its previous 520px width',()=>{
 const js=read('login-entry-menu-20261205.js');
 assert.match(js,/\.lwa-entry-brand\{width:min\(100%,177px\)/);
 assert.match(js,/\.lwa-entry-brand img\{display:block;width:100%;height:auto/);
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.match(read(file),/login-entry-menu-20261205\.js\?[^"']*logosize=20261205-1/);
});

test('preview keeps safe artwork mounted and owner-only audience tools do not grant public write access',()=>{
 const repair=read('profile-preview-repair.js'),preview=read('studio-preview.js'),ui=read('ui-coherence.js');
 assert.match(repair,/\.sv-shell,\.public-widget-safe-face,\.preview-owner-audience/);
 assert.match(repair,/delete face\.dataset\.privatePreviewHidden/);
 assert.match(repair,/viewer\(\)===String\(window\.__biglwaViewedProfile\?\.uid/);
 assert.match(repair,/request\(undefined,owner\)/);assert.match(repair,/request\(\{widgetAudience:next\},owner\)/);
 assert.match(preview,/data-preview-owner-toggle/);
 const shortcut=ui.slice(ui.indexOf('function syncSidebarShortcutSystem('),ui.indexOf('function moveNavigationShortcut('));
 assert.match(shortcut,/if\(window\.__biglwaPublicStorageView\|\|document\.documentElement\.classList\.contains\('biglwa-preview-mode'\)\)return/);
});

test('a second privacy pass never hides its own safe widget art',()=>{
 const dom=new JSDOM('<body><main id="studioApp"><div class="masonry"><article id="notes" data-widget-id="notes" class="card"><header class="card-head">Sqwidz</header><textarea>PRIVATE DRAFT</textarea></article></div></main></body>',{url:'https://biglwa.com/leian',runScripts:'outside-only'});
 try{
  const w=dom.window,d=w.document;
  d.documentElement.classList.add('biglwa-preview-mode');
  const s=read('profile-preview-repair.js');
  const slice=s.slice(s.indexOf('const PUBLIC_FACE_ART='),s.indexOf('function paintLocks('));
  const run=new w.Function('profile','const $=(s,r=document)=>r.querySelector(s);const visitor=()=>true;let publicProfile,viewerGrant={owner:"owner"},loadingGrant="owner";const audienceLevel=()=>"private";'+slice+';previewFaces(profile);');
  const profile={uid:'owner',widgetAudience:{}};
  run(profile);run(profile);
  const face=d.querySelector('.public-widget-safe-face');
  assert(face&&!face.hidden);assert.equal(face.dataset.privatePreviewHidden,undefined);assert.match(face.textContent,/Private widget/);assert(d.querySelector('textarea').hidden);
 }finally{dom.window.close()}
});

test('preview uses the Studio shortcut styling and repairs blank collapsed widget headings',()=>{
 const p=read('studio-preview.js'),r=read('profile-preview-repair.js'),css=read('profile-preview-repair.css');
 assert.match(p,/studio:'Studio',home:'Studio'/);assert.match(p,/items\.splice\(Math\.ceil\(items\.length\/2\),0,makeShortcut\('veve'\)\)/);
 assert.match(p,/\.biglwa-visitor-shortcuts button\{[\s\S]*?background:transparent!important/);
 assert.match(r,/function ensurePreviewHeading/);assert.match(r,/head\.classList\.add\('studio-collapse-keep'\)/);assert.match(r,/\['diary','trophies'\]\.includes\(key\)/);
 assert.match(css,/#map \.public-widget-stock-art\{border-radius:12px!important/);
});

test('private preview covers preserve Journal initial, MyFeed globe and Boards artwork without personal data',()=>{
 const dom=new JSDOM('<body><main id="studioApp"><div class="masonry">'+['diary','feed','boards'].map(id=>'<article id="'+id+'" data-widget-id="'+id+'" class="card"><header class="card-head">'+id+'</header><img src="/private-photo.jpg"><textarea>PRIVATE DRAFT</textarea></article>').join('')+'</div></main></body>',{url:'https://biglwa.com/leian',runScripts:'outside-only'});
 try{
  const w=dom.window,d=w.document;d.documentElement.classList.add('biglwa-preview-mode');
  const s=read('profile-preview-repair.js'),slice=s.slice(s.indexOf('const PUBLIC_FACE_ART='),s.indexOf('function paintLocks('));
  const run=new w.Function('profile','const $=(s,r=document)=>r.querySelector(s);const visitor=()=>true;let publicProfile,viewerGrant={owner:"owner"},loadingGrant="owner";const audienceLevel=()=>"private";'+slice+';previewFaces(profile);');
  const p={uid:'owner',name:'Leian',username:'leian'};run(p);run(p);
  assert.equal(d.querySelector('.public-journal-letter').textContent,'L');
  assert.equal(d.querySelector('.public-journal-art').getAttribute('src'),'/assets/diary-notebook-closeup.svg');
  assert(d.querySelector('.public-myfeed-cover img').getAttribute('src').includes('loading-globe'));
  assert.equal(d.querySelectorAll('.public-boards-cover img').length,3);
  assert([...d.querySelectorAll('textarea,img[src="/private-photo.jpg"]')].every(el=>el.hidden));
  assert([...d.querySelectorAll('.public-widget-safe-face')].every(el=>!el.hidden&&!el.dataset.privatePreviewHidden));
 }finally{dom.window.close()}
});

test('public rearrangement overlays placement without restoring removed widgets or mutating Studio',()=>{
 const p=read('studio-preview.js'),f=read('firebase-directory.js'),drag=read('studio-spatial-drag-20261029.js');
 const merge=new Function(p.slice(p.indexOf('function mergePreviewArrangement('),p.indexOf('const effectivePublicLayout='))+';return mergePreviewArrangement;')();
 const base={positions:{diary:'1:1',map:'2:1',feed:'3:1'},order:{biglwaStudioMasonry:['diary','map','feed']},docked:['map'],redDocked:['feed'],navigation:['diary','map','tools'],widgetFolders:[{name:'folder',members:['diary']}]};
 const custom={positions:{diary:'1:3',map:'4:2',feed:'2:2',unknown:'1:2'},navigation:['tools','diary','unknown']};
 const original=JSON.stringify(base),out=merge(base,custom);
 assert.deepEqual(out.positions,{diary:'1:3'});assert.deepEqual(out.docked,['map','feed']);assert.deepEqual(out.navigation,['tools','diary','map']);assert.equal(JSON.stringify(base),original);assert.deepEqual(out.widgetFolders,base.widgetFolders);
 assert.match(f,/tx\.update\(ref,\{previewArrangement:next/);assert.match(f,/expectedUid\|\|user\?\.uid!==expectedUid/);
 assert.match(drag,/if\(isPreview\(\)\)\{if\(!mayEdit\(\)\)return false;return window\.BigLWAPreviewArrangement/);
 assert.match(p,/function bindPreviewNeckDrag/);
});

test('landing menu uses Gothic stitched typography and the magazine subtitle uses Times New Roman',()=>{
 const js=read('login-entry-menu-20261205.js');
 assert.match(js,/\.lwa-entry-choice\{[^}]*font:400 22px\/1\.2 "CS Bergamot Stitched"/);
 assert.match(js,/\.lwa-entry-mag span\{[^}]*clamp\(8\.75px,1\.75vw,25\.2px\)\/1\.1 "Times New Roman",Times,serif/);
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  assert.match(read(file),/login-entry-menu-20261205\.js\?[^"']*entrytype=20261205-1/);
 }
});

test('curtain parallax moves only the decorative layer and resets for touch, leave and reduced motion',async()=>{
 const dom=new JSDOM('<body><section id="loginPage" class="is-active"><div class="login-shell"><div class="login-panel-wrap"><form id="loginCard"></form></div></div></section><section id="studioApp"></section></body>',{url:'https://biglwa.com/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,d=w.document;let reduced=false;w.matchMedia=()=>({get matches(){return reduced},addEventListener(){}});
  w.eval(read('login-entry-menu-20261205.js'));
  const shell=d.querySelector('.login-shell'),plane=d.querySelector('.lwa-curtain-plane'),menu=d.getElementById('biglwaEntryMenu');
  shell.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:600});
  const move=(type,x,y)=>{const e=new w.MouseEvent('pointermove',{clientX:x,clientY:y});Object.defineProperty(e,'pointerType',{value:type});shell.dispatchEvent(e)};
  move('mouse',1000,600);await new Promise(r=>setTimeout(r,80));assert(Number.parseFloat(plane.style.getPropertyValue('--curtain-x'))>0);assert.equal(menu.style.transform,'');
  w.dispatchEvent(new w.Event('blur'));assert.equal(Number.parseFloat(plane.style.getPropertyValue('--curtain-x')),0);
  move('touch',1000,600);await new Promise(r=>setTimeout(r,40));assert.equal(Number.parseFloat(plane.style.getPropertyValue('--curtain-x')),0);
  reduced=true;move('mouse',1000,600);await new Promise(r=>setTimeout(r,40));assert.equal(Number.parseFloat(plane.style.getPropertyValue('--curtain-x')),0);
  assert.equal(d.getElementById('biglwaEntryCurtain').getAttribute('aria-hidden'),'true');
  reduced=false;d.querySelector('[data-entry=studio]').click();move('mouse',100,200);await new Promise(r=>setTimeout(r,100));assert(Number.parseFloat(plane.style.getPropertyValue('--curtain-x'))<0,'Curtain tracks pointer on left side after sign-in opens');assert.equal(d.getElementById('loginPage').dataset.entryScene,'studio');
 }finally{dom.window.close()}
});

test('entry controls use rounded shapes and bounded softer curtain motion',()=>{const js=read('login-entry-menu-20261205.js');assert.match(js,/curtainX\*3\.5/);assert.match(js,/curtainY\*2/);assert.match(js,/\.lwa-entry-choice\{[^}]*border-radius:7px/);assert.match(js,/--biglwa-stitched-crest-mask/);assert.match(js,/data-entry-scene=studio/);assert.match(js,/form\.append\(back\)/);assert.match(read('lwazi-header-series-20261026.css'),/BIG LWA control contract/);});

test('private update choice is explicit, per verified account and per widget',()=>{
 const s=read('module-pages.js');
 const storage=new Map([['biglwaQuietUpdate_stream','1']]);
 const win={BigLWAAccountStorage:{verifiedUid:'alice'}};
 const doc={documentElement:{classList:{contains:()=>false}}};
 const {savedQuietUpdate,change}=new Function('window','document','localStorage',
   s.slice(s.indexOf('  const quietUpdateKey'),s.indexOf('  // Source-specific one-shadow'))+
   'return {savedQuietUpdate,change(control){'+s.slice(s.indexOf('    const slot=quietUpdateKey(control.'),s.indexOf('\n  });',s.indexOf('    const slot=quietUpdateKey(control.')))+'}}'
 )(win,doc,{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});
 assert.ok(s.includes("savedQuietUpdate(key)?'checked':''"));
 const set=checked=>change({dataset:{silentUpdate:'stream'},checked});
 assert.equal(savedQuietUpdate('stream'),false);
 set(true);assert.equal(savedQuietUpdate('stream'),true);assert.equal(savedQuietUpdate('feed'),false);
 win.BigLWAAccountStorage.verifiedUid='bob';assert.equal(savedQuietUpdate('stream'),false);
 win.BigLWAAccountStorage.verifiedUid='alice';win.__biglwaPublicStorageView=true;set(false);
 assert.equal(savedQuietUpdate('stream'),false);
 win.__biglwaPublicStorageView=false;assert.equal(savedQuietUpdate('stream'),true);
 set(false);assert.equal(savedQuietUpdate('stream'),false);
});
test('public entry cannot launch another Studio, and login deactivation settles',async()=>{
 for(const handle of ['leian','']){
  const dom=new JSDOM('<section id="loginPage" class="is-active"><div class="login-shell"><div class="login-panel-wrap"><form id="loginCard"></form></div></div></section>',{url:'https://biglwa.com/studio',runScripts:'outside-only'});
  try{
   const w=dom.window,page=w.document.querySelector('section');
   w.__biglwaPublicEntryHandle=handle;
   w.eval(read('login-entry-menu-20261205.js'));
   assert.equal(!!page.querySelector('iframe'),!handle);
   let changes=0;
   new w.MutationObserver(()=>{if(++changes>8)page.classList.add('is-active')}).observe(page,{attributes:true,attributeFilter:['class']});
   page.classList.remove('is-active');
   await new Promise(resolve=>setTimeout(resolve,15));
   assert.ok(changes<=2);assert.equal(page.querySelector('iframe'),null);
  }finally{dom.window.close()}
 }
});


test('plain root paints the entry menu before warming public Studio; explicit hover still loads it',()=>{
 const dom=new JSDOM('<body><section id="loginPage" class="is-active"><div class="login-shell"><div class="login-panel-wrap"><form id="loginCard"><input id="loginEmail"></form></div></div></section><section id="studioApp"></section></body>',{url:'https://biglwa.com/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,d=w.document;w.eval(read('login-entry-menu-20261205.js'));
  assert(d.getElementById('biglwaEntryMenu'));
  assert.equal(d.querySelector('#biglwaEntryScene iframe'),null,'no competing iframe during first paint');
  const studio=d.querySelector('[data-entry=studio]');studio.dispatchEvent(new w.Event('pointerenter'));
  const iframe=d.querySelector('#biglwaEntryScene iframe');assert(iframe);assert.equal(iframe.getAttribute('src'),'/leian?preview=1&entryBackdrop=1');
  assert.equal(d.querySelector('.lwa-entry-studio').dataset.ready,'0');
  studio.click();assert(d.getElementById('loginPage').classList.contains('lwa-entry-auth'));assert.equal(d.querySelector('#biglwaEntryScene iframe'),iframe,'Studio click retains preview without starting another iframe');assert.equal(d.getElementById('loginPage').dataset.entryScene,'studio');assert.equal(d.querySelector('.lwa-entry-studio').dataset.ready,'0','unverified backdrop remains hidden during sign-in');
 }finally{dom.window.close()}
});
test('every Studio entry overlaps independent downloads but waits for verified account before evaluating the base',async()=>{
 const bootstrap=read('bootstrap-v2.html');
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const root=read(path);
  const begin=root.indexOf('  const files=[\'account-storage-policy.js');
  const end=root.indexOf('  (0,eval)(js);',begin);
  assert(begin>=0&&end>begin,path+' startup loader exists');
  let code=root.slice(begin,end).replace('(0,eval)(source)','runAccount(source)');
  let releaseAccount;const ready=new Promise(resolve=>{releaseAccount=resolve});
  const window={BigLWAAccountStorage:{ready}};
  const calls=[],evaluated=[];
  const fetch=async(url)=>{calls.push(url);return {ok:true,text:async()=>url.includes('bootstrap-v2')?bootstrap:url.includes('base-v1')?'base':url}};
  const run=new Function('fetch','window','runAccount','return (async()=>{'+code+';return js;})()');
  let completed=false;
  const task=run(fetch,window,s=>evaluated.push(s)).then(js=>{completed=true;return js});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(calls.length,5,path+' starts all five downloads');
  assert.equal(evaluated.length,3);
  assert.match(evaluated[0],/account-storage-policy/);
  assert.match(evaluated[1],/account-sync-client/);
  assert.match(evaluated[2],/account-storage\.js/);
  assert.equal(completed,false,path+' must wait for verified account');
  releaseAccount(true);
  const js=await task;
  assert(js.includes('window.__biglwaBaseLoaderSource'));
  assert.equal(await window.__biglwaBaseLoaderSource,'base');
  assert(!js.includes("fetch('https://raw.githubusercontent.com/"));
  const denied={BigLWAAccountStorage:{ready:Promise.resolve(false)}};
  await assert.rejects(run(fetch,denied,()=>{}),/Account initialization failed/);
  assert.equal(denied.__biglwaBaseLoaderSource,undefined);
  // The same loader must open a read-only public route without waiting for the visitor's private storage.
  const guest={__biglwaPublicEntryHandle:'leian',BigLWAAccountStorage:{ready:new Promise(()=>{})}};
  const guestJs=await run(fetch,guest,()=>{});
  assert(guestJs.includes('window.__biglwaBaseLoaderSource'));
  assert.equal(await guest.__biglwaBaseLoaderSource,'base');
  const guestDenied={__biglwaPublicEntryHandle:'leian',BigLWAAccountStorage:{ready:Promise.resolve(false)}};
  assert((await run(fetch,guestDenied,()=>{})).includes('window.__biglwaBaseLoaderSource'));
 }
});

test('Studio sign-in preserves gentle background motion and reduced-motion preference',()=>{const s=read('login-entry-menu-20261205.js');const motion=s.slice(s.indexOf('const curtainVisible='),s.indexOf('function paintCurtain'));const page={classList:{contains:()=>true},dataset:{entryScene:'studio'}};const visible=new Function('page','document','motionPreference',motion+';return curtainVisible()');assert.equal(visible(page,{querySelector:()=>null,hidden:false},{matches:false}),true);assert.equal(visible(page,{querySelector:()=>null,hidden:false},{matches:true}),false);assert.doesNotMatch(s,/bg\.style\.setProperty\('--entry-[xy]'/);assert.match(s,/\.lwa-entry-studio\{transform:none!important/);assert.match(s,/@keyframes lwaCurtainDrift/);});

test('entry transitions share a smooth duration and immediately conceal an unverified frame',()=>{const s=read('login-entry-menu-20261205.js');assert.match(s,/--entry-duration:620ms/);assert.match(s,/transition:clip-path var\(--entry-duration\)/);assert.match(s,/translate3d\(calc\(-50% - 25vw\),-50%,0\)/);assert.match(s,/1-Math\.exp\(-dt\/230\)/);assert.match(s,/visibility:hidden;opacity:0;transition:none/);});

test('entry foreground curtain uses horizontal translation and login hardware matches menu',()=>{
 const s=read('login-entry-menu-20261205.js');
 assert.match(s,/lwa-entry-auth #biglwaEntryCurtain\{transform:translate3d\(-50%,0,0\)/);assert.doesNotMatch(s,/data-entry-scene=(?:studio|femsculin)[^\n]*#biglwaEntryCurtain/);assert.match(s,/not\(\.lwa-entry-auth\):not\(\.lwa-entry-closing\) #biglwaEntryScene\{z-index:3!important/);
 assert.match(s,/lwa-entry-closing #biglwaEntryCurtain\{transform:translate3d\(-100%,0,0\)!important/);
 assert.match(s,/lwa-entry-staging #biglwaEntryCurtain\{transform:translate3d\(-100%,0,0\)!important;transition:none!important/);
 assert.match(s,/page\.classList\.add\('lwa-entry-staging'\);\s*curtain\.getBoundingClientRect\(\);\s*authPanel\(true\);\s*page\.classList\.remove\('lwa-entry-staging'\)/);
 assert.match(s,/#biglwaEntryScene\{clip-path:none!important/);
 assert.match(s,/#loginCard \.login-card-lights\{[^}]*right:20px!important;left:auto!important/);
 assert.match(s,/#loginSubmit\.login-submit\{border-radius:7px!important;border:1px dashed/);
});

test('Skeleton Key follows the visible rail and falls back to saved docking when hidden',()=>{
 const source=read('ui-coherence.js');
 const code=source.slice(source.indexOf('  function skeletonEdge('),source.indexOf('  function syncSkeletonBookmark('));
 const root={clientWidth:1200,clientHeight:900,classList:new Set()};
 root.classList.contains=root.classList.has;
 const edge=new Function('document','window',code+';return skeletonEdge')({documentElement:root},{matchMedia:()=>({matches:true})});
 const rail={getBoundingClientRect:()=>({left:0,right:90,width:90,height:820,bottom:900})};
 const app={dataset:{lwaToolbarSide:'right'}};
 assert.equal(edge(rail,app),'left');
 rail.inert=true;assert.equal(edge(rail,app),'right');
 rail.inert=false;app.dataset.lwaToolbarSide='left';
 rail.getBoundingClientRect=()=>({left:1110,right:1200,width:90,height:820,bottom:900});
 assert.equal(edge(rail,app),'right');
 rail.getBoundingClientRect=()=>({width:0,height:0});assert.equal(edge(rail,app),'left');
 root.classList.add('biglwa-ios-bottom-dock');assert.equal(edge(rail,app),'bottom');
});
