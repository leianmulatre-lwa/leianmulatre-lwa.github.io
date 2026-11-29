import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const js=read('stream-guide.js');
const css=read('stream-guide.css');
const mapCss=read('map-lwa-experience-20261113.css');
const previewCss=read('studio-default-images-20261029.css');
const mapApp=read('map-app.html');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'].map(read);

test('the lower Stream reel exposes every section, including TV and Live',()=>{
 new vm.Script(js);
 assert.match(js,/id="streamProgramReel"/);
 assert.match(js,/id="streamProgramReelStrip"/);
 assert.match(js,/const REEL_SECTIONS=\[/);
 for(const label of ['lwa radio','lwa tv','lwa news','wla cinema','live','sqwidz','music desk'])assert.ok(js.includes("'"+label+"'"),label);
 assert.match(js,/function renderProgramReel\(\)/);
 assert.ok(js.indexOf('id="streamProgramReel"')<js.indexOf('id="stream-category-content"'));
 assert.match(js,/guidePick\(category,hour,state.day,state.shuffleOffset,section\)/);
 assert.match(js,/renderFeaturedSlots\(\);\s*renderProgramReel\(\);/);
 assert.match(js,/mountWla\(copy,detail\);renderProgramReel\(\);return/);
 assert.match(js,/button\.matches\('\[data-reel-open\]'\)/);
 assert.match(js,/if\(category==='lwa-tv'&&section\)state\.tvSection=section/);
 assert.match(js,/if\(category==='podcast'&&section\)state\.radioSection=section/);
 assert.match(js,/paintCategories\(\);renderGrid\(\);renderCategory\(\);/);assert.match(js,/kind==='station'\)selectStation\(Number\(value\)\)/);assert.match(js,/kind==='feature'\)selectFeature\(value\)/);
});

test('the reel keeps blocky sprockets and the section headlines stay lowkey',()=>{
 assert.match(css,/\.biglwa-stream \.stream-program-reel\{position:relative/);
 assert.match(css,/repeating-linear-gradient\(90deg,#8a6a55 0 10px,transparent 10px 20px\)/);
 assert.match(css,/\.biglwa-stream \.stream-reel-card\{position:relative/);
 assert.match(css,/"CS Bergamot Stitched",Georgia,serif/);
 assert.match(css,/\.biglwa-stream \.stream-section-head \.stream-eyebrow\{font-size:9px/);
 assert.match(css,/\.biglwa-stream \.stream-section-head h3\{font-size:clamp\(21px,2\.5vw,29px\)/);
 // The lowkey treatment softens the existing copy without deleting it.
 assert.ok(js.includes('LIVE / YOUTUBE + TWITCH'));
 assert.ok(js.includes('relax, listen & watch'));
 assert.ok(js.includes('LWA TV / READY TO WATCH'));
 assert.ok(js.includes('pick a video, stay here'));
});

test('the map desk and Studio map card share stitched film-reel trim',()=>{
 assert.match(mapCss,/body\.embedded \.map-stage::before,body\.embedded \.map-stage::after\{/);
 assert.match(mapCss,/repeating-linear-gradient\(90deg,#7b3546 0 12px,transparent 12px 24px\)/);
 assert.match(mapCss,/body\.embedded \.map-brand-strip\{padding-bottom:6px;border-bottom:1px dashed #c38e9d\}/);
 assert.match(mapCss,/body\.embedded \.map-plan\{border-left:4px solid #8a354b/);
 assert.match(mapCss,/body\.embedded \.pin-row\{border:1px solid #d9bcc4/);
 assert.match(previewCss,/#studioApp #map \.studio-map-preview-slot::before,#studioApp #map \.studio-map-preview-slot::after\{/);
 assert.match(previewCss,/#studioApp #map \.card-head h2\{font:400 22px\/1\.2 "CS Bergamot Stitched"/);
 assert.ok(mapApp.includes('reel=20261128-1'));
});

test('every shell cache-busts the updated Stream reel and map trim',()=>{
 for(const shell of shells){
  assert.equal((shell.match(/&wla=20261128-4/g)||[]).length,2);
  assert.ok(!shell.includes('&wla=20261128-3'));
  assert.equal((shell.match(/mapreel=20261128-1/g)||[]).length,1);
 }
});
