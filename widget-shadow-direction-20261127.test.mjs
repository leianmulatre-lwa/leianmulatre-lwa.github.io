import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');const code=read('studio-appearance.js');const extract=name=>code.match(new RegExp('function '+name+'\\([^\\n]+'))[0];test('shadow vector and gradual fade geometry',()=>{new vm.Script(code);const ctx=vm.createContext({Math,Number});vm.runInContext(['directionValue','shadowVector','wallpaperFadeOpacity'].map(extract).join('\n'),ctx);const run=x=>vm.runInContext(x,ctx);assert.equal(run('directionValue(undefined)'),90);assert.equal(run('directionValue(-90)'),270);assert.equal(run('shadowVector(100,0).x'),16);assert.equal(run('shadowVector(100,180).x'),-16);assert.equal(run('shadowVector(100,270).y'),-16);assert.equal(run('wallpaperFadeOpacity(400,4000,800)'),1);assert.ok(run('wallpaperFadeOpacity(1000,4000,800)')>.95);assert.equal(run('wallpaperFadeOpacity(2200,4000,800)'),1);assert.ok(run('wallpaperFadeOpacity(3000,4000,800)')>.94);assert.equal(run('wallpaperFadeOpacity(4000,4000,800)'),.88);assert.equal(run('wallpaperFadeOpacity(1500,1500,800)'),1);assert.ok(run('wallpaperFadeOpacity(600,600,800)')>.95)});test('direction is saved and blur uses the live slider',()=>{assert.match(code,/shadowAngle:directionValue/);assert.match(code,/widgetShadowAngle:'shadowAngle'/);assert.match(code,/backdrop-filter:blur\(var\(--widget-blur,18px\)\)/);assert.match(code,/--widget-depth-edge-x/);assert.match(read('firebase-directory.js'),/widgetShadowAngle:/);assert.match(read('studio-preview.js'),/shadowAngle:mirror.widgetShadowAngle/)});
test('wallpaper tint has no forced white floor and legacy fade agrees',()=>{assert.ok(!read('live-studio-payload.html').includes('var(--page-overlay,.16) + .10'));assert.match(code,/rgba\(255,235,227,\.025\)/);assert.match(read('live-studio-payload.html'),/eased \* 0\.12/);});

test('Booth and Stream participate in blur and depth controls',()=>{
 const blur=code.slice(code.indexOf('/* Blur is independent of finish'),code.indexOf('#studioApp .module-workspace{--module-page-blur'));
 assert(!blur.includes('#stream'),'Stream is not excluded from blur');
 assert(!blur.includes('#camera'),'Booth is not excluded from blur');
 assert.match(blur,/:not\(\.music-card\)/,'The bespoke music player stays excluded');
});

test('desktop wallpaper return wall shares the live crop and is decorative only',()=>{
 const css=read('studio-alignment-20261020.css'),start=css.indexOf('/* Desktop Studio set:');
 assert(start>=0);const room=css.slice(start);
 assert.match(code,/function ensureWallpaperRoom\(\)/);
 assert.match(code,/room\.setAttribute\('aria-hidden','true'\)/);
 assert.match(room,/@media\(min-width:1100px\) and \(pointer:fine\)/);
 assert.match(room,/:not\(\.module-view\)/);
 assert.match(room,/:not\(\.biglwa-video-wallpaper\)/);
 assert.match(room,/background-image:inherit;background-size:inherit;background-position:inherit;background-repeat:inherit/);
 assert.match(room,/transform-origin:var\(--lwa-wall-seam\) 50%;\s*transform:perspective\(280px\) rotateY\(var\(--lwa-wall-angle\)\) scaleX\(1\.16\)/);
 assert.match(room,/--lwa-wall-outer:100%;--lwa-wall-seam:calc\(100% - var\(--lwa-wall-return\)\)/);
 assert.match(room,/--lwa-wall-outer:0%;--lwa-wall-seam:var\(--lwa-wall-return\)/);
 assert.match(room,/clip-path:polygon\(var\(--lwa-wall-outer\) 100%,var\(--lwa-wall-seam\) calc\(100% - var\(--lwa-wall-foot\)\),var\(--lwa-wall-seam\) 100%\)/);
 assert.match(room,/pointer-events:none/);
 assert.match(room,/padding-left:var\(--lwa-wall-content-inset\)!important/);
 assert.doesNotMatch(room,/grid-template|z-index:[2-9]/);
});

test('desktop toolbar and wallpaper share a reversible device preference',()=>{
 const css=read('studio-alignment-20261020.css'),ui=read('ui-coherence.js'),hub=read('studio-onboarding.js');
 new vm.Script(ui);new vm.Script(hub);
 assert.match(ui,/biglwaDesktopToolbarSideV1/);
 assert.match(hub,/id="lwaDesktopToolbarSide"/);
 assert.match(css,/data-lwa-toolbar-side="left"/);
 assert.match(read('user-search-results.js'),/biglwa:desktop-toolbar-side/);
});
