import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const ui=read('module-version-header-20261026.js'),css=read('lwazi-header-series-20261026.css');
const modulePages=read('module-pages.js'),craft=read('tools-craft.js'),editor=read('assets/craft/editor-brand.js');
const index=read('index.html'),projects=read('project-canvas.js');
assert.match(css,/grid-template-columns:minmax\(0,1fr\) minmax\(0,max-content\)!important/,'Header title and versions are two grid columns');
assert.match(css,/grid-column:2!important;grid-row:1!important/,'Switch and R badge are on TITLE row');
assert.match(css,/font-family:"Courier Prime","Courier New",Courier,monospace!important/,'Visualize uses the same light screenplay font as Sqwip');
assert.match(css,/\.lwa-mixed-r-title > \.lwa-title-r/,'R-series suffix has dedicated styling');
assert.match(css,/font-family:"CS Bergamot Stitched",Georgia,serif!important/,'The /r suffix stays stitched');
assert.match(ui,/function paintMixedTitle\(/,'Title splits into independently styled text and /r');

assert.match(ui,/right\.prepend\(controls\)/,'Real mode controls move instead of being replaced with dead controls');
assert.match(craft,/assets\/bigapps\/icons\//,'Original R-editor PNG blocks restored in Workshop');
assert.match(editor,/assets\/bigapps\/icons\//,'Original R-editor PNG blocks restored in native editors');
assert.match(craft,/WEB_FRIENDLY\.map\(webAppCard\)/,'Visualizr remains a standalone Workshop card');
assert.match(craft,/assets\/bigapps\/icons\/visualizr\.png/,'New transparent pink Visualizr PNG is used in Lwazi');
const visualizrPng=readFileSync(new URL('./assets/bigapps/icons/visualizr.png',import.meta.url));
assert.ok(visualizrPng.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'Visualizr replacement is a REAL PNG, not SVG or a link');
assert.equal(visualizrPng.readUInt32BE(16),128,'Optimized icon PNG retained its square image format');
assert.doesNotMatch(craft,/\{id:'bookini',name:'bookini'/,'Bookini is no longer a separate Workshop app');
assert.match(craft,/Two BIG LWA originals and four advanced R-editors/,'Workshop count reflects two original apps plus four R-series editors');
assert.match(craft,/function weeklyBlock\(\)/,'Lwazi deterministically rotates its weekly featured block');
assert.match(craft,/data-craft-weekly/,'Featured block is a functional launch target');
assert.doesNotMatch(craft, /<div class="craft-folder-back"/,'No extra backing element can protrude around folder corners');
assert.match(read('tools-craft.css'), /R\/Lwazi folder seam refinement/,'Folder seam override is present');
assert.match(read('tools-craft.css'), /box-shadow:0 7px 0 #641e33/,'Folder depth has no sideways overshoot');
assert.match(read('tools-craft.css'), /craft-folder-tab::after/,'Top tab joins the folder face cleanly');
assert.match(craft,/craft-block-alt/,'Cards render the smaller alternate coded block');
assert.match(craft,/data-craft-card/,'Existing editor selection is retained');
assert.match(craft,/Source & notices/,'Technical notices remain available without former identities in the main UX');
assert.doesNotMatch(craft,/>Who made what\?</,'Previous prominent attribution paragraph has been removed');
assert.match(craft,/craft-capital-r/,'Visualizr R is rendered distinctly');
assert.match(modulePages,/tools:"l'wazi"/,'Lwazi route title');
assert.match(modulePages,/projects:'visualize\/r'/,'Visualize/r route title');
assert.match(index,/lwazi-header-series-20261026\.css/,'New heading layout reaches published site');
assert.match(projects,/\['visualz','visualizr','visualiz\/r','visualize\/r'\]/,'Project mounting preserves legacy and new route names');
for(const [name,letter] of [['visualizr','𝖛'],['bookini','𝖇'],['r-editor','𝖗']]){
 const svg=read('assets/bigapps/blocks/'+name+'.svg');
 assert.match(svg,/<svg /,'Stitched cube SVG is valid source for '+name);
 assert.ok(svg.includes('>'+letter+'</text>'),'Correct monogram on '+name+' block');
}
const source='<main id="studioApp"><div id="moduleWorkspace" data-module-key="notes"><div id="moduleWorkspaceBody">'+
 '<header class="module-heading"><div class="module-heading-copy"><h1>Sqwibz</h1></div><div class="module-heading-bottom"><p>Notes</p></div></header>'+
 '<section class="module-card"><nav class="diary-section-nav"><button data-diary-view="notes">Sqwib</button><button data-diary-view="sqwip">Sqwip</button></nav></section>'+
 '</div></div></main>';
const dom=new JSDOM('<!doctype html><html><head></head><body>'+source+'</body></html>',{
 url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true
});
const win=dom.window,doc=win.document,ws=doc.querySelector('#moduleWorkspace');
let clicks=0;
const original=doc.querySelector('[data-diary-view="sqwip"]');
original.addEventListener('click',()=>clicks++);
win.eval(ui);
doc.dispatchEvent(new win.Event('DOMContentLoaded'));
const settle=()=>new Promise(resolve=>setTimeout(resolve,90));
await settle();
let h=doc.querySelector('.module-heading');
assert.ok(h.classList.contains('module-heading--with-versions'));
assert.ok(original.closest('.module-heading-right'),
 'Sqwib and Sqwip version switches sit at the top right like Booth');
original.click();assert.equal(clicks,1,'Mode switch retained its original click listener');
assert.match(h.querySelector('.lwazi-series-badge img').src,/sqwibblR\.png/,'Sqwibz uses original R-series block artwork');
assert.equal(h.querySelectorAll('.werk-rz-mark').length,0,'Old cramped text badge removed');
ws.dataset.moduleKey='camera';
ws.querySelector('#moduleWorkspaceBody').innerHTML='<header class="module-heading"><div class="module-heading-copy"><h1>Booth</h1></div><div class="module-heading-bottom"><p>Camera</p></div></header><nav class="booth-tabs"><button id="boothPhotoTab">Photo</button><button id="boothVideoTab">Video</button></nav>';
await settle();
h=ws.querySelector('.module-heading');
assert.equal(h.querySelector('h1').textContent,'booth');
assert.equal(h.querySelector('.booth-tabs').parentElement,h.querySelector('.module-heading-right'));
assert.equal(h.querySelector('.lwazi-series-badge'),null,'Booth owns its tabs without a second Bookini badge');
assert.deepEqual([...h.querySelectorAll('.booth-tabs button')].map(b=>b.id),['boothPhotoTab','boothVideoTab']);
ws.dataset.moduleKey='tools';
ws.querySelector('#moduleWorkspaceBody').innerHTML='<header class="module-heading"><div class="module-heading-copy"><h1>Tools</h1></div><div class="module-heading-bottom"><p>Old text</p></div></header>';
await settle();
h=ws.querySelector('.module-heading');
assert.equal(h.querySelector('h1').textContent,"l'wazi" );
assert.match(h.querySelector('.module-heading-bottom p').textContent,/Open a block to create, edit, keep or share/,'Lwazi title uses concise folder intro instead of duplicated WerkshopeR banner');
assert.match(h.querySelector('.lwazi-series-badge img').src,/r-editor\.svg/);
ws.dataset.moduleKey='projects';
ws.querySelector('#moduleWorkspaceBody').innerHTML='<section id="lwaProjects"><header class="module-heading lwa-project-heading"><div class="module-heading-copy"><h1>visualz</h1></div><div class="module-heading-bottom"><p>Projects</p></div></header><nav class="visualz-tabs"><button data-visualz-mode="visualeyez">visualeyez</button><button data-visualz-mode="visualslidez">visualslidez</button></nav></section>';
doc.dispatchEvent(new win.Event('biglwa:visualz-render'));
await settle();
h=ws.querySelector('.lwa-project-heading');
assert.equal(h.querySelector('h1').textContent,'visualize/r');
assert.equal(h.querySelector('h1 .lwa-title-base')?.textContent,'visualize');
assert.equal(h.querySelector('h1 .lwa-title-r')?.textContent,'/r');
assert.equal(h.querySelector('.visualz-tabs').parentElement,h.querySelector('.module-heading-right'));
assert.match(h.querySelector('.lwazi-series-badge img').src,/visualizr\.png/);
dom.window.close();
console.log('PASS Lwazi: restored original R-editor block art; same-row functional versions; new Visualizr PNG; Boothi mode switch preserved; 2+4 distinction.');
