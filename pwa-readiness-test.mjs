import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const manifest=JSON.parse(read('biglwa.webmanifest'));
assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');assert.equal(manifest.start_url,'/studio');
assert.equal(manifest.orientation,'any','Portrait alternative remains available');
const config=read('biglwa-push-config.js'),client=read('biglwa-pwa.js'),worker=read('biglwa-sw.js');
for(const s of [config,client,worker])assert.doesNotThrow(()=>new vm.Script(s));
assert(!/addEventListener\(['"]fetch/.test(worker),'Private and mutable site content must not be cached by service worker');
assert(client.includes('Notification.requestPermission()')&&client.includes('registration.showNotification'));
assert(client.includes('sub.unsubscribe()')&&client.includes('registration.pushManager.subscribe'));
assert(client.includes('Continue in portrait')&&client.includes('Local test sent.'));
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html','settings/index.html']){
 const shell=read(path);assert(shell.includes('/biglwa.webmanifest'));assert(shell.includes('/biglwa-pwa.js?v=5'));assert(shell.includes('viewport-fit=cover'));
}
console.log('PASS install manifest, shell wiring, opt-in notification controls, no fetch cache, portrait alternative');

assert(client.indexOf('const sub=await registration.pushManager.subscribe')<client.indexOf('await sendRemoteTest(endpoint,user,sub)'),'Subscribe occurs before remote network call');

const iosCSS=read('biglwa-pwa.css');
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
 const shell=read(path);
 assert.equal((shell.match(/\/biglwa-pwa\.css\?v=5/g)||[]).length,2,path+' both iOS stylesheets refreshed');
}
assert.match(iosCSS,/--ios-rail:76px/);
assert.match(iosCSS,/--ios-rail:42px/);
assert.match(iosCSS,/--ios-home-left:max\(8px,calc\(var\(--ios-left\) - 12px\)\)/);
assert.match(iosCSS,/#moduleWorkspace:not\(\[hidden\]\)::before/);
assert.match(iosCSS,/right:100%;width:var\(--ios-left\)/);
assert.match(iosCSS,/display:flex!important;flex-wrap:wrap!important;gap:8px!important/);
assert.match(iosCSS,/flex:1 1 calc\(\(100% - 16px\)\/3\)!important/);
assert.match(iosCSS,/#biglwaAuraAvatarPair\{display:contents!important\}/);
assert.match(iosCSS,/columns:2 230px!important/);
assert.match(iosCSS,/column-count:1!important/);
assert.match(iosCSS,/--ios-score-width:clamp\(178px,25vw,242px\)/);
assert.match(iosCSS,/scroll-snap-type:x proximity/);
console.log('PASS iOS landscape rail, safe-area background, compact scoreboard and upper widget reflow');

assert.match(iosCSS,/--ios-rail-inset:min\(16px,var\(--ios-right\)\)/);
assert.match(iosCSS,/min-width:var\(--ios-reserved\)!important;max-width:var\(--ios-reserved\)!important/);

assert.match(client,/biglwaIosBottomDockModeV1/);
assert.match(client,/Always on bottom/);
assert.match(client,/Reveal when bottom edge is touched/);
assert.match(client,/const edge=button\('Show bottom dock',\(\)=>reveal\(\)\)/);
assert.match(client,/edge\.addEventListener\('pointerdown',event=>event\.stopPropagation\(\)\)/);
assert.match(client,/matchMedia\('\(orientation: portrait\)'\)\.addEventListener\('change',close\)/);
assert.match(iosCSS,/--ios-reserved:0px!important/);
assert.match(iosCSS,/inset:auto 0 0 0!important/);
assert.match(iosCSS,/translateY\(105%\)/);
assert.match(iosCSS,/overflow-x:auto!important;overflow-y:hidden!important/);
assert.match(iosCSS,/#studioSidebarShortcuts/);
assert.match(iosCSS,/#skeletonKeyLauncher,#skeletonVeveLauncher,\.sidebar-theme-btn/);
assert.match(iosCSS,/biglwa-ios-dock-managing/);
console.log('PASS iOS bottom dock, per-device preference, touch reveal, orientation and existing shortcut controls');

assert.match(client,/else if\(touchMode\(\)&&!managing/);
assert.doesNotMatch(client,/Done restoring widgets/);
assert.match(client,/if\(managing&&appOnly\)\{close\(\);return\}/);
assert.match(iosCSS,/left:env\(safe-area-inset-left,0px\);right:env\(safe-area-inset-right,0px\);bottom:env\(safe-area-inset-bottom,0px\)/);

assert.match(client,/const appOnly=standalone\(\)/);
assert.match(client,/Restore closed widgets/);
assert.match(client,/open BIG LWA in your web browser/);
assert.match(iosCSS,/biglwa-ios-shortcuts-readonly/);

assert.match(read('studio-spatial-drag-20261029.js'),/return available>=468\?2:1/);
console.log('PASS iOS restore drawer dismissal and viewport-aware widget packing');

assert.match(iosCSS,/display:grid!important;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
assert.doesNotMatch(iosCSS,/hero-widget-rail\{\s*display:grid!important;grid-template-columns:repeat\(3/);
assert.match(client,/Right side toolbar/);
assert.match(client,/lwa-ios-hide-protrudes/);
assert.doesNotMatch(client,/pull=button\('Expand or collapse Skeleton Key toolbar/);
assert.match(iosCSS,/bottom:var\(--ios-viewport-bottom,0px\)!important/);
assert.match(client,/visualViewport\?\.addEventListener\('resize',viewportChanged/);
console.log('PASS two upper tracks, left rail, aligned overlay handle, and visual viewport dock anchor');

// Landscape packs a third lower column using available width, not viewport
// width. Portrait and the established desktop counts stay unchanged.
const packing=read('studio-spatial-drag-20261029.js');
const columnSource=packing.slice(packing.indexOf('const columns=()=>'),packing.indexOf('const isCard='));
const columnCount=(available,landscape,ios=true,viewport=1100)=>vm.runInNewContext(columnSource+'\ncolumns()',{
 document:{documentElement:{classList:{contains:()=>ios}}},
 findParent:()=>({clientWidth:available}),
 window:{matchMedia:q=>({matches:q==='(orientation:landscape)'?landscape:q==='(max-width:620px)'?viewport<=620:q==='(max-width:980px)'?viewport<=980:false})}
});
for(const [width,expected] of [[400,1],[468,2],[639,2],[640,3],[740,3]])assert.equal(columnCount(width,true),expected);
assert.equal(columnCount(740,false),2);
assert.equal(columnCount(840,true,false,844),2);
assert.equal(columnCount(1200,true,false,1400),4);
assert.match(iosCSS,/columns:3 208px!important/);
assert.match(iosCSS,/@container studio-upper \(min-width:640px\)/);
assert.match(iosCSS,/grid-template-columns:var\(--studio-upper-tracks/);
assert.match(packing,/iosThree&&maxSaved<=2/);
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
 const shell=read(path);
 assert.match(shell,/biglwa-pwa\.css\?[^"']*mobilepacking=20261129-1/);
 assert.match(shell,/studio-spatial-drag-20261029\.js\?[^"']*mobilepacking=20261129-1/);
}
console.log('PASS landscape compact upper track, 3-column actual-width packing, portrait/desktop fallback and cache versions');

// Row-major packing: a long first column cannot monopolize later rows.
const rowSource=packing.slice(packing.indexOf('const rowOrder='),packing.indexOf('const bucketsFor='));
const widgets=[{id:'a',pos:{row:1,col:1}},{id:'b',pos:{row:2,col:1}},{id:'c',pos:{row:3,col:1}},{id:'d',pos:{row:1,col:2}},{id:'e',pos:{row:2,col:2}},{id:'f',pos:{row:4,col:1}},{id:'g',pos:null}];
const rowIds=vm.runInNewContext(rowSource+'\nJSON.stringify(rowsFor({},3).map(row=>row.map(item=>item.el.id)))',{cards:()=>widgets,slot:el=>el.pos});
assert.deepEqual(JSON.parse(rowIds),[['a','d','b'],['e','c','f'],['g']]);
// Exercise the actual packing branch with unequal widget heights.
const packSource=packing.slice(packing.indexOf('  if(rowPacked){'),packing.indexOf('  }else groups.forEach'));
const positions={};const heights=[80,160,120,60,50,40];
const groups=[0,1].map(row=>[0,1,2].map(col=>{const id=row*3+col;return {el:{id,style:{setProperty:(key,val)=>{(positions[id]??={})[key]=val}}}}}));
vm.runInNewContext('let maxHeight=0;'+packSource+'}',{rowPacked:true,count:3,guideHeight:0,groups,columnWidth:200,GAP:14,measured:el=>heights[el.id],positions});
assert.deepEqual([3,4,5].map(id=>positions[id].top),['94px','174px','134px']);
assert.match(read('studio-alignment-20261020.css'),/--biglwa-widget-edge:8px/);
assert.doesNotMatch(read('studio-alignment-20261020.css'),/--lwa-wall-content-inset/);
assert.match(packing,/rowMode\(count\)\{?[\s\S]*?order\.splice/);
assert.match(iosCSS,/grid-template-columns:repeat\(auto-fit,minmax/);
assert.match(iosCSS,/grid-template-rows:repeat\(2,64px\)!important/);
assert.match(iosCSS,/--ios-score-width:clamp\(200px,23vw,224px\)!important/);
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.match(read(path),/mobilepacking=20261129-1&rowfill=20261129-2/);
console.log('PASS mobile row-major packing, compact Orbit and wider profile');

// Mobile Head remains separate from the Neck and independently packed Body.
const headCss=iosCSS.slice(iosCSS.indexOf('/* Studio anatomy:'));
assert.match(headCss,/@container studio-upper \(min-width:480px\)/);
assert.match(headCss,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(headCss,/--ios-banner-height:156px!important/);
assert.match(headCss,/--studio-upper-card-height:clamp\(132px,22cqi,164px\)/);
assert.doesNotMatch(headCss,/\.masonry|\.hero-action-bar/);
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.match(read(path),/biglwa-pwa\.css\?[^"']*compacthead=20261202-1/);


const reflowCss=iosCSS.slice(iosCSS.indexOf('/* Mobile Head reflow:'));
assert.match(reflowCss,/justify-content:space-between!important/);
assert.match(reflowCss,/grid-template-columns:var\(--studio-upper-tracks,minmax\(0,1fr\)\)!important/);
assert.match(reflowCss,/--ios-score-width:clamp\(235px,36vw,370px\)!important/);
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.match(read(path),/biglwa-pwa\.css\?[^"']*headreflow=20261204-1/);
console.log('PASS mobile Head fills available tracks, highlights spread, scoreboard width and cache versions');
