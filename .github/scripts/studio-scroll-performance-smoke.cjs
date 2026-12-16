const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:900,height:700},reducedMotion:'reduce'});
 await page.setContent('<main><section id="first" style="height:800px"><h2>First</h2></section><section id="second" style="height:800px"><h2>Second</h2></section><section id="third" style="height:800px"><h2>Third</h2></section></main>');
 await page.evaluate(()=>{window.headingReads=0;const original=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){if(this.matches('h2'))window.headingReads++;return original.call(this)}});
 await page.addScriptTag({content:fs.readFileSync('section-scroll-assistant-20261020.js','utf8')});
 await page.waitForFunction(()=>document.querySelector('.biglwa-scroll-assistant span')?.textContent==='Sections 1 / 3');
 await page.evaluate(()=>window.headingReads=0);
 for(const top of [100,200,400,800,900,1200,1600,1700,0]){
  await page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),top);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 }
 assert.equal(await page.evaluate(()=>window.headingReads),0,'Scrolling does not remeasure heading rectangles');
 await page.evaluate(()=>window.scrollTo({top:900,behavior:'instant'}));
 await page.waitForFunction(()=>document.querySelector('.biglwa-scroll-assistant span').textContent==='Sections 2 / 3');
 await page.getByRole('button',{name:'Next heading'}).click();
 await page.waitForFunction(()=>window.scrollY>1400);
 await page.evaluate(()=>{const h=document.createElement('section');h.id='fourth';h.innerHTML='<h2>Fourth</h2>';document.querySelector('main').append(h)});
 await page.waitForFunction(()=>document.querySelector('.biglwa-scroll-assistant span').textContent.endsWith('/ 4'));

 // The desktop paint-relief state must beat the real Studio appearance cascade.
 // These fixture rules mirror the specificity and !important declarations used
 // by the frosted finish, depth shadow and wallpaper fade in studio-appearance.js.
 const paintPage=await browser.newPage({viewport:{width:1280,height:800}});
 await paintPage.setContent(`
  <style>
   html,body{margin:0;min-height:100%}body{height:2600px}
   #studioApp#studioApp[data-widget-finish="frosted"] :is(.card,.profile-card,.aura-card,.guest-check-card,.masonry .card:not(.manifesto-card):not(#orbit),#bl-studio-search-results .bl-widget-result){
    -webkit-backdrop-filter:blur(18px)!important;backdrop-filter:blur(18px)!important;
    box-shadow:0 8px 24px rgba(0,0,0,.35)!important;transition:box-shadow .28s linear!important;
   }
   #studioApp#studioApp[data-widget-depth]:not([data-widget-depth="0"]) :is(.card,.profile-card,.aura-card,.guest-check-card,.masonry .card:not(.manifesto-card):not(#orbit),#bl-studio-search-results .bl-widget-result){
    box-shadow:0 10px 30px rgba(0,0,0,.4)!important;
   }
   #pageWallpaper#pageWallpaper{transition:opacity .28s linear!important}
   #studioApp{position:absolute;top:40px;left:20px;width:500px;height:240px}
   #studioApp .card{width:240px;height:120px}
   #pageWallpaper{position:absolute;top:300px;width:100%;height:100px}
  </style>
  <div id="studioApp" data-widget-finish="frosted" data-widget-depth="40"><div class="masonry"><div class="card" id="scrollPaintCard"></div></div></div>
  <div id="pageWallpaper"></div>
 `);
 const initial=await paintPage.evaluate(()=>{
  const card=getComputedStyle(document.querySelector('#scrollPaintCard'));
  return {blur:card.backdropFilter,shadow:card.boxShadow,wallpaperTransition:getComputedStyle(document.querySelector('#pageWallpaper')).transitionDuration};
 });
 assert.match(initial.blur,/blur\(/,'Fixture begins with the production frosted blur active');
 assert.notEqual(initial.shadow,'none','Fixture begins with the production depth shadow active');
 assert.equal(initial.wallpaperTransition,'0.28s','Fixture begins with the production wallpaper fade transition');
 await paintPage.addScriptTag({content:fs.readFileSync('instagram-connect-inline-20261212.js','utf8')});
 await paintPage.evaluate(()=>window.scrollTo({top:120,behavior:'instant'}));
 await paintPage.waitForFunction(()=>document.documentElement.hasAttribute('data-biglwa-scrolling'));
 const during=await paintPage.evaluate(()=>{
  const card=getComputedStyle(document.querySelector('#scrollPaintCard'));
  return {blur:card.backdropFilter,shadow:card.boxShadow,transition:card.transitionDuration,
   animation:card.animationPlayState,wallpaperTransition:getComputedStyle(document.querySelector('#pageWallpaper')).transitionDuration};
 });
 assert.equal(during.blur,'none','Desktop scroll state overrides the higher-specificity frosted backdrop filter');
 assert.equal(during.shadow,'none','Desktop scroll state overrides the higher-specificity depth shadow');
 assert.equal(during.transition,'0s','Card transitions are paused while scrolling');
 assert.equal(during.animation,'paused','Card animations are paused while scrolling');
 assert.equal(during.wallpaperTransition,'0s','Wallpaper opacity is not repeatedly transitioned during scroll');
 await paintPage.waitForFunction(()=>!document.documentElement.hasAttribute('data-biglwa-scrolling'),undefined,{timeout:3000});
 const restored=await paintPage.evaluate(()=>{
  const card=getComputedStyle(document.querySelector('#scrollPaintCard'));
  return {blur:card.backdropFilter,shadow:card.boxShadow,wallpaperTransition:getComputedStyle(document.querySelector('#pageWallpaper')).transitionDuration};
 });
 assert.match(restored.blur,/blur\(/,'Frosted blur restores after scrolling stops');
 assert.notEqual(restored.shadow,'none','Depth shadow restores after scrolling stops');
 assert.equal(restored.wallpaperTransition,'0.28s','Wallpaper fade transition restores after scrolling stops');
 await paintPage.close();

 console.log('PASS scroll navigation caches measurements, stays responsive and refreshes on content changes');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
