import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('Booth measures four real artwork apertures and keeps a privacy guard',()=>{const js=read('studio-booth-preview.js'),css=read('studio-uploaded-thumbnails-20261110.css');new vm.Script(js);assert.match(js,/holes.length!==4/);assert.match(js,/alignApertures\(strip\);/);assert.match(css,/--booth-day-y,var\(--booth-fallback-y\)/);assert.match(css,/booth-recent-film:not\(\[data-samples-only="true"\]\)/);});
test('Boards action survives card normalization; compact MyFeed keeps source attribution',()=>{const p=read('feed-polish.js'),v=read('feed-view.js'),c=read('studio-myfeed-filmstrip-20261029.css');new vm.Script(p);assert.match(p,/summary.textContent='⊞'/);assert.doesNotMatch(p,/summary.textContent='\+'/);assert.match(v,/pulled from /);assert.match(c,/width:min\(90%,107px\)/);assert.match(c,/width:min\(100%,111px\)/);for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.match(read(path),/feed-polish\.js\?[^"']*aperturefix=20261128-2/);});

test('photo refresh owns the globe animation and blocks, source sits below all three columns',()=>{const v=read('feed-view.js'),c=read('studio-myfeed-filmstrip-20261029.css');assert.match(v,/HERO_GLOBE_LOOP='\/assets\/loading-globe-rotating-slow-20261129.gif'/);assert.match(v,/setHeroGlobeLoading\(anchor,Boolean\(anchor.querySelector\('\.is-photo-loading'\)\)\)/);assert.match(v,/prefers-reduced-motion: reduce/);assert.match(v,/heroSource='pulled from '\+String\([^)]+\)\.toLowerCase\(\)/);assert.match(v,/biglwa-feed-photo-loading" aria-hidden="true"><\/span>/);assert.match(c,/biglwa-feed-photo-loading::after\{[\s\S]*?loading-blocks-pixel-20261029.png/);assert.match(c,/biglwa-feed-world-source\{\s*grid-column:1\/-1/);assert.match(c,/CS Bergamot Stitched/);});

test('MyFeed owns its curtain while rankings retain a faint maroon weave',()=>{
 const feed=read('studio-myfeed-filmstrip-20261029.css');
 const board=read('profile-scoreboard-compact-20261118.css');
 assert.match(feed,/\.masonry #feed\.card[^\n]*\{\s*--biglwa-red-pixel-cloth:repeating-linear-gradient/);
 assert.match(feed,/--biglwa-red-pixel-size:4px 4px,6px 6px,100% 100%/);
 assert.match(feed,/background-image:var\(--biglwa-red-pixel-cloth\)!important/);
 assert.doesNotMatch(feed,/\.biglwa-profile-scoreboard/);
 assert.match(board,/--biglwa-red-pixel-cloth:\s*repeating-linear-gradient\(0deg,#15000614/);
});
