// Orbit regression checks: 8 selected Studio planets, dynamic refill after OAuth,
// personal Facebook by default, and unchanged 3D planets/full planetary directory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const pages=read('module-pages.js');
const html=read('index.html');
const bootstrap=read('bootstrap-v2.html');
const widget=read('orbit-preview-eight-20261016.js');
const widgetCss=read('orbit-preview-eight-20261016.css');
const fullCss=read('orbit-cards-unified-20261016.css');
const oldTight=read('politc-orbit-tight-20261016.css');
const oldSeason=read('orbit-season-20261016.css');
const planets=read('orbit-planets-20261015.css');
const legacy=read('facebook-orbit.js');
assert.doesNotThrow(()=>new vm.Script(pages),'Full Orbit JS parses');
assert.doesNotThrow(()=>new vm.Script(widget),'Studio Orbit JS parses');
assert.match(html,/bootstrap-v2\.html\?v=20261019-canonical-legacy-route-/,
  'Studio loads refreshed source rather than older static tiles');
assert.match(html,/orbit-preview-eight-20261016\.js\?v=/,
  'eight-planet preview behavior is loaded');
assert.match(html,/orbit-preview-eight-20261016\.css\?v=/,
  'eight-planet preview sizing and color is loaded');
const start=bootstrap.indexOf('<div class=\\"orbit-grid\\" id=\\"orbitGrid\\">');
assert.ok(start>=0,'Original Studio shell has a planet grid');
const end=bootstrap.indexOf('          </div>\\n          <p class=\\"orbit-note\\">',start);
assert.ok(end>start,'Original Studio planet grid has a known endpoint');
const ids=[...bootstrap.slice(start,end).matchAll(/data-orbit-app=\\"([^"\\]+)\\"/g)].map(match=>match[1]);
assert.deepEqual(ids,[
  'instagram','youtube','tumblr','pinterest','tiktok','snapchat','calendar','x'
],'Eight tiles are authored directly in the source in the requested order');
assert.ok(!ids.includes('facebook')&&!ids.includes('soundcloud')&&!ids.includes('drive'),
  'No old or inserted tiles replace the default eight');
assert.match(widget,/const MORE=\[/,'Connected planets have a refill queue');
assert.match(widget,/function rotated\(\)/,'Slots rotate after a successful connection');
assert.match(widget,/sessionStorage\.setItem\(storageKey\(currentOwner\)/,
  'Featured choices are scoped to the signed-in user session');
assert.match(widget,/case 'facebook':return window\.BigLWAFacebookPersonal\?\.connect/,
  'The Facebook suggestion connects through the personal OAuth app');
assert.ok(!legacy.includes("target.closest('[data-orbit-app=\"facebook\"],"),
  'Original Meta Business login cannot intercept a Studio Facebook tile');
assert.match(widgetCss,/#f1a4b0/,'YouTube has salmon-pink shadow');
assert.match(widgetCss,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/,
  'Studio tiles use four across on desktop');
assert.ok(planets.includes('--planet:radial-gradient(')&&
  planets.includes('button[data-orbit-app="youtube"]'),
  'Existing textured planet artwork remains');
assert.ok(pages.includes('...ORBIT_APPS,...PLANETARY_APPS') &&
  fullCss.includes('grid-template-columns:repeat(4,minmax(0,1fr))'),
  'Full Orbit still shows all platforms in uniform planetary cards');
assert.ok(pages.includes('data-facebook-legacy-connect') &&
  pages.includes('window.BigLWAFacebookPersonal'),
  'Both Meta Business and new personal Facebook routes remain available');
assert.match(fullCss,/position:absolute!important/,'Full Orbit badges remain anchored');
assert.ok(fullCss.includes('height:140px!important')&&
  fullCss.includes('grid-template-areas:"head" "preview" "actions"'),
  'Each Orbit card uses a compact fixed height and no separate link row');
assert.ok(fullCss.includes('height:48px!important')&&
  fullCss.includes('overflow:hidden!important'),
  'No empty OAuth preview can stretch its planet');
assert.ok(!oldTight.includes('.module-orbit-row[data-orbit-row]')&&
  !oldSeason.includes('.module-orbit-row[data-orbit-row="instagram"]'),
  'Older Orbit flex layouts must not override compact cards');
assert.match(html,/orbit-cards-unified-20261016\.css\?v=20261017-orbit-inline-links-/,
  'Actual Pages loader contains the updated 140px fallback styling');
assert.match(pages,/enforceOrbitCardGeometry\(\)/,
  'Orbit renderer enforces compact card dimensions directly');
assert.match(pages,/grid\.dataset\.orbitSized='portrait'/,
  'Orbit runtime delegates portrait geometry to CSS');
const portrait=read('orbit-space-20261114.css');
assert.match(portrait,/min-height:290px!important;max-height:none!important/);
assert.match(portrait,/flex-direction:column!important/);
assert.match(portrait,/background:rgba\(27,20,53,\.24\)!important/);
assert.match(portrait,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
assert.ok(!pages.includes('/module-pages.js?v=20261015-provider-setup-9'),
  'Studio retry may not load the old module renderer');

console.log('PASS eight default planets, personal Facebook, rotating suggestions, salmon YouTube, original 3D art');

assert.match(pages,/function paintOrbitConstellation\(\)/);
assert.match(pages,/!account\.verifiedFromProvider\)continue/);
assert.match(pages,/badge\.getBoundingClientRect\(\)/);
assert.match(pages,/orbit-starlit-edge/);
assert.match(pages,/data-orbit-disclosure/);
assert.match(portrait,/break-inside:avoid/);
assert.match(portrait,/\.module-orbit-row:not\(\.orbit-expanded\)/);
assert.match(pages,/data-orbit-planet/);
assert.match(pages,/Connect another TikTok account/);
assert.match(pages,/client\.connect\(2\)/);
assert.match(pages,/secondary\?\.status==='verified'\?secondInstagram/);
assert.match(pages,/'flex-direction':'column'/);
assert.match(read('tiktok-orbit.js'),/querySelector\(':scope > \.tiktok-secondary-slot'\)/);
assert.match(read('cloudflare-worker-instagram.js'),/if\(slot===2\)dest\.searchParams\.set\('disable_auto_auth','1'\)/);

assert.match(portrait,/@keyframes biglwa-orbit-living-float/);
assert.match(portrait,/radial-gradient\(ellipse at 28% 22%/);
assert.match(pages,/--orbit-float-delay/);
assert.match(pages,/orbitPaintStarlight\(groups\[i\],edge,i\)/);
assert.match(pages,/cancelAnimationFrame\(orbitMotionFrame\)/);
assert.match(pages,/motion\.matches\)return/);
const lineSource=pages.slice(pages.indexOf('   function orbitLine('),pages.indexOf('   function paintOrbitConstellation('));
const line=Function(lineSource+';return orbitLine;')();
assert.equal(line({x:0,y:0},{x:100,y:30}),'M0 0 L100 30');
const spreadSource=pages.slice(pages.indexOf('   function orbitSpreadEntries('),pages.indexOf('   function queueOrbitConstellation('));
const spread=Function(spreadSource+';return orbitSpreadEntries;')();
const entries=['instagram','threads','facebook','tiktok','pinterest','x','snapchat','tumblr','youtube','soundcloud','spotify','drive','calendar','goodreads','letterboxd','imdb','deviantart','vsco','bereal','substack','xbox','website','whatsapp'].map(id=>[id]);
const connected=Object.fromEntries(['instagram','facebook','tiktok','pinterest','tumblr'].map(id=>[id,{verifiedFromProvider:true}]));
for(const width of [320,400,760,1500]){
 const result=spread(entries,connected,width);
 assert.equal(new Set(result.map(e=>e[0])).size,entries.length);
 assert.deepEqual(result,spread(entries,connected,width));
 const slots=result.map((e,i)=>connected[e[0]]?i:-1).filter(i=>i>=0);
 assert(slots.at(-1)-slots[0]>=entries.length/2,'Connected anchors spread over masonry');
}
assert.match(pages,/data-orbit-quick-toggle/);
assert.match(pages,/orbitQuickCollapsed/);
assert.match(portrait,/--orbit-card-width/);
for(const shell of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
 const source=read(shell);
 for(const asset of ['module-pages.js','orbit-space-20261114.css']){
   assert(source.match(new RegExp(asset.replaceAll('.','\\.')+'\\?[^"\\x27<> ]*orbitshape=20261204-1')),shell+' must load current '+asset);
 }
}

const {orbitRoute,orbitSegmentClear,orbitRoutedPath}=Function(lineSource+';return {orbitRoute,orbitSegmentClear,orbitRoutedPath};')();
const a={x:50,y:100,rx:22,ry:22},b={x:650,y:100,rx:22,ry:22};
const obstacles=[{x:200,y:100,rx:20,ry:20},{x:400,y:105,rx:22,ry:22},{x:550,y:100,rx:20,ry:20}];
const route=orbitRoute(a,b,obstacles,700,300);
assert.ok(route&&route.length>0,'Disconnected planets require a detour');
const chain=[a,...route,b];
assert.ok(chain.slice(1).every((p,i)=>orbitSegmentClear(chain[i],p,obstacles,20)));
assert.ok(orbitRoutedPath(a,b,route,obstacles));
assert.equal(orbitRoutedPath(a,b,[],obstacles),'','Unsafe straight path never renders');
assert.deepEqual(orbitRoute(a,b,[],700,300),[]);
assert.equal(orbitRoute(a,b,[{x:350,y:150,rx:30,ry:200}],700,300),null);
const moving={x:200,y:100,rx:20,ry:20},waypoints=orbitRoute(a,b,[moving],700,300);
moving.y=waypoints[0].y;
assert.equal(orbitRoutedPath(a,b,waypoints,[moving]),'','Animated obstacles cannot be crossed');

const {orbitRoutedChain,orbitStarlight,orbitPaintStarlight}=Function(lineSource+';return {orbitRoutedChain,orbitStarlight,orbitPaintStarlight};')();
const starA={x:40,y:100,rx:20,ry:20},starB={x:650,y:100,rx:20,ry:20},block=[{x:300,y:100,rx:30,ry:30}];
const starRoute=orbitRoute(starA,starB,block,700,300),starChain=orbitRoutedChain(starA,starB,starRoute,block),art=orbitStarlight(starChain,13);
assert.equal(art.junctions.split('M').length-1,2);
assert.ok(art.dots.every(Boolean));
assert.deepEqual(art,orbitStarlight(starChain,13));
assert.equal(orbitStarlight([starA,starB],13).junctions,'');
assert.equal(orbitStarlight([starA,{x:300,y:100},starB],13).junctions,'');
assert.ok(orbitStarlight(orbitRoutedChain(starA,starB,[],block)).dots.every(x=>!x));
const nodes=Array.from({length:7},()=>({d:'',getAttribute(){return this.d},setAttribute(k,v){this.d=v}})),group={children:nodes};
orbitPaintStarlight(group,{a:starA,b:starB,route:starRoute,obstacles:block},0);assert.ok(nodes.every(n=>n.d));
orbitPaintStarlight(group,{a:starA,b:starB,route:[],obstacles:block},0);assert.ok(nodes.every(n=>!n.d));
