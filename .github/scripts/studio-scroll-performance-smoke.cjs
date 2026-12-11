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
 console.log('PASS scroll navigation caches measurements, stays responsive and refreshes on content changes');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
