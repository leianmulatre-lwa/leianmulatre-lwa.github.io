/* Exercise both real preview owners together with a controlled map iframe.
   No third-party tile requests, no account data, and no fabricated live claim. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:800}});
  const source=fs.readFileSync('module-pages.js','utf8');
  const start=source.indexOf('  function syncMapCardPreview(){'),end=source.indexOf('\n  function enhanceStudioCards(){',start);
  assert(start>=0&&end>start);
  const styles=fs.readFileSync('studio-default-images-20261029.css','utf8');
  await page.route('https://biglwa.test/**',route=>route.fulfill({contentType:'text/html',body:route.request().url().includes('map-app.html')?'<p>Controlled map iframe</p>':'<!doctype html><style>*{box-sizing:border-box}#map{width:350px}.studio-map-preview-slot{position:relative}</style><style>'+styles+'</style><main id="studioApp"><article id="map"><div class="studio-map-preview-slot"></div><button class="card-cta">Open Map</button></article></main>'}));
  await page.goto('https://biglwa.test/studio/');
  await page.evaluate(code=>{(0,eval)("(function(){const $=(s,r=document)=>r.querySelector(s);const readMapPreviewPins=()=>[];"+code+"\nwindow.syncPreview=syncMapCardPreview;syncMapCardPreview();})()")},source.slice(start,end));
  await page.addScriptTag({content:fs.readFileSync('studio-default-images-20261029.js','utf8')});
  const slot=page.locator('.studio-map-preview-slot'),actions=page.locator('.studio-map-preview-actions'),frame=page.locator('#biglwaStudioMiniMap'),error=slot.locator('.studio-map-preview-error');
  const signal=type=>page.evaluate(type=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:document.querySelector('#biglwaStudioMiniMap').contentWindow,data:{type}})),type);
  await frame.waitFor({state:'attached'});
  assert.equal(await frame.getAttribute('src'),null);
  assert.equal(await slot.locator('button').count(),0,'Map actions are outside the image frame');
  const explore=actions.getByRole('button',{name:'Explore map'});
  const updatedSlotBox=await slot.boundingBox(),updatedActionsBox=await actions.boundingBox();
  assert(updatedActionsBox.y>=updatedSlotBox.y+updatedSlotBox.height,'Map actions render beneath the image');
  await explore.click();
  assert.match(await frame.getAttribute('src'),/^\/map-app\.html\?embed=1/);
  assert.equal(await slot.locator('img').count(),1);
  assert.equal(await error.isVisible(),false);
  await signal('biglwa:map-failed');
  assert.equal(await error.isVisible(),true);
  assert.equal(await actions.getByRole('button',{name:'Retry map'}).isVisible(),true,'Retry action is below the image frame');
  assert.equal(await slot.locator('img').count(),1);
  assert.equal(await slot.locator('.biglwa-map-error-fallback').count(),0);
  assert.equal((await slot.boundingBox()).height,205);
  await actions.getByRole('button',{name:'Retry map'}).click();
  assert.equal(await error.isVisible(),false);
  await signal('biglwa:map-ready');
  assert.equal(await frame.isVisible(),true);
  assert.equal(await slot.locator('.studio-map-still').isVisible(),false);
  await page.evaluate(()=>window.syncPreview());
  assert.equal(await slot.locator('iframe').count(),1);
  assert.equal(await slot.locator('img').count(),1);
  assert.equal(await slot.locator('button').count(),0);
  assert.equal((await slot.boundingBox()).height,205);
  await signal('biglwa:map-failed');
  assert.equal(await error.isVisible(),true);
  assert.equal(await actions.getByRole('button',{name:'Retry map'}).isVisible(),true);
  const failedSlotBox=await slot.boundingBox(),failedActionsBox=await actions.boundingBox();
  assert(failedActionsBox.y>=failedSlotBox.y+failedSlotBox.height,'Retry action remains below the artwork while preview has failed');
  assert.equal(await slot.locator('.studio-map-still').isVisible(),true);
  console.log('PASS one map preview across load, failure, retry, readiness and refresh');
  await page.route('**/assets/studio-defaults/map-bikini-bottom-fallback.webp',route=>route.fulfill({contentType:'image/webp',body:fs.readFileSync('assets/studio-defaults/map-bikini-bottom-fallback.webp')}));
  await page.setContent('<html class="biglwa-preview-mode"><style>*{box-sizing:border-box}body{margin:0}#map{width:min(350px,95vw);padding:12px;display:grid;grid-template-columns:1fr auto}.card-head{grid-column:1/-1;display:flex;justify-content:space-between}.public-widget-safe-face{min-height:150px}</style><style>'+fs.readFileSync('profile-preview-repair.css','utf8')+'</style><main id="studioApp"><div class="masonry"><article id="map" class="card studio-header-only" data-widget-id="map"><header class="card-head"><h2>Map</h2><button data-open="map">Open</button></header><div class="studio-map-preview-slot">Private map</div></article></div></main></html>');
  await page.evaluate(()=>{window.__biglwaViewedProfile={uid:'owner',username:'leian'}});
  await page.addScriptTag({content:fs.readFileSync('public-profile-landing.js','utf8')});
  const cover=page.locator('#map > .biglwa-public-map-card');
  await cover.waitFor();
  const checkArt=async selector=>{
   await page.waitForFunction(s=>{const img=document.querySelector(s);return img?.complete&&img.naturalWidth>0},selector);
   const geometry=await page.locator(selector).evaluate(img=>{const r=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect(),card=img.closest('#map'),style=getComputedStyle(card),c=card.getBoundingClientRect();return {ratioError:Math.abs(r.width/r.height-img.naturalWidth/img.naturalHeight),widthError:Math.abs(r.width-(c.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))),topGap:Math.abs(r.top-p.top),visible:r.width>0&&r.height>0}});
   assert(geometry.visible&&geometry.ratioError<.03&&geometry.widthError<2&&geometry.topGap<2,JSON.stringify(geometry));
  };
  await checkArt('#map > .biglwa-public-map-card img');
  const repair=fs.readFileSync('profile-preview-repair.js','utf8'),fragment=repair.slice(repair.indexOf('const PUBLIC_FACE_ART='),repair.indexOf('function paintLocks('));
  await page.evaluate(code=>{new Function('const $=(s,r=document)=>r.querySelector(s);const visitor=()=>true;let publicProfile,viewerGrant={owner:"owner"},loadingGrant="owner";const audienceLevel=()=>"private";'+code+';previewFaces({uid:"owner",username:"leian",accountVisibility:"public"});')()},fragment);
  assert.equal(await cover.count(),0,'Privacy renderer removes the duplicate fallback');
  for(const width of [1200,390,280]){
   await page.setViewportSize({width,height:800});
   await checkArt('#map > .public-widget-safe-face img');
   assert.equal(await page.locator('#map > .studio-map-preview-slot').isVisible(),false);
   assert.match(await page.locator('#map .public-widget-stock-caption').textContent(),/Private widget/);
  }
  console.log('PASS visitor Map art full-width, native ratio, no letterbox, private map hidden');
  // All assets are bundled catalog images; reproduce late legacy display rules.
  await page.route('**/assets/**',async route=>{const file=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!fs.existsSync(file))return route.abort();const ext=file.split('.').pop();return route.fulfill({contentType:({svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp'})[ext]||'application/octet-stream',body:fs.readFileSync(file)})});
  await page.setContent('<html class="biglwa-preview-mode"><style>'+fs.readFileSync('retro-browser-frames-20261029.css','utf8')+fs.readFileSync('studio-lwazi-horizontal-20261029.css','utf8')+fs.readFileSync('studio-trophy-versions-symbol-bounds-20261029.css','utf8')+fs.readFileSync('profile-preview-repair.css','utf8')+'</style><main id="studioApp"><div class="masonry">'+['games','tools','projects','trophies'].map(key=>'<article id="'+key+'" data-widget-id="'+key+'" class="card" style="width:min(360px,90vw)"><header class="card-head">'+key+'</header><div '+(key==='trophies'?'id="trophyPreview" class="trophy-preview"':key==='games'?'class="games-library"':key==='tools'?'class="lwazi-cabinet-thumb"':'class="studio-widget-scene"')+'>Private original</div></article>').join('')+'</div></main></html>');
  await page.evaluate(code=>{new Function('const $=(s,r=document)=>r.querySelector(s);const visitor=()=>true;let publicProfile,viewerGrant={owner:"owner"},loadingGrant="owner";const audienceLevel=()=>"private";'+code+';window.paintVisitor=()=>previewFaces({uid:"owner",username:"leian",accountVisibility:"public"});window.paintVisitor();window.paintVisitor();')()},fragment);
  for(const width of [1200,390]){
   await page.setViewportSize({width,height:800});
   for(const key of ['games','tools','projects','trophies']){
    assert.equal(await page.locator('#'+key+' > .public-widget-safe-face').count(),1);
    assert.equal(await page.locator('#'+key+' > [data-private-preview-hidden="1"]').isVisible(),false);
    assert.equal(await page.locator('#'+key+' > .public-widget-safe-face').isVisible(),true);
   }
   for(const [key,asset] of [['games','retro-browser-games-20261029.svg'],['tools','retro-browser-lwazi-wide-20261029.svg']]){
    const frame=page.locator('#'+key+' .public-retro-frame');assert((await frame.getAttribute('src')).includes(asset));assert.equal(await page.locator('#'+key+' .public-retro-tile').count(),6);
   }
   assert.match(await page.locator('#projects .public-widget-stock-art').getAttribute('src'),/visualizr-dotted-canvas/);
   assert.equal(await page.locator('#trophies .public-widget-stock-art').count(),1);
  }
  await page.evaluate(()=>{document.querySelector('#trophies').append(Object.assign(document.createElement('div'),{className:'public-widget-safe-face'}));window.paintVisitor()});
  assert.equal(await page.locator('#trophies > .public-widget-safe-face').count(),1);
  console.log('PASS current Games/Lwazi browser artwork, current Projects art, single Trophies face, private originals hidden');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Run the Avatar cross-origin preview smoke alongside the Map preview checks.
require('./studio-sona-preview-smoke.cjs');
