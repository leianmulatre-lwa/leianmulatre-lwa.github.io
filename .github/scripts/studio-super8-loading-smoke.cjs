const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('studio-loading-super8-20261128.js','utf8'),css=fs.readFileSync('studio-loading-super8-20261128.css','utf8');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();let filmRequests=0;
  await page.route('https://biglwa.com/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.includes('loading-super8-20261128.webm')||path.includes('loading-super8-poster')){filmRequests++;return route.abort()}
   if(path.endsWith('.gif'))return route.fulfill({contentType:'image/gif',body:fs.readFileSync('.'+decodeURIComponent(path))});
   if(path==='/studio-loading-super8-20261128.css')return route.fulfill({contentType:'text/css',body:css});
   return route.fulfill({contentType:'text/html',body:'<style>'+css+'</style><div id="biglwaStartupScreen" style="position:fixed;inset:0;background:#45080e"><video class="biglwa-super8-overlay"></video><div class="biglwa-startup-inner">loading</div></div><main id="studioApp"><div class="lwa-curtain"></div></main>'})
  });
  await page.goto('https://biglwa.com/test');
  const startup=page.locator('#biglwaStartupScreen');
  await page.evaluate(()=>{Math.random=()=>0.1});
  await page.addScriptTag({content:source});
  await page.waitForFunction(()=>!document.querySelector('.biglwa-super8-overlay'));
  assert.match(await startup.evaluate(e=>getComputedStyle(e).backgroundImage),/Animated%20Vintage%20Red%20Curtain%20Grid.gif/);
  assert.equal(await startup.locator('.biglwa-startup-inner').evaluate(e=>getComputedStyle(e).zIndex),'2');
  await startup.evaluate(e=>e.setAttribute('aria-hidden','true'));
  await page.waitForFunction(()=>!document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await startup.evaluate(e=>e.removeAttribute('aria-hidden'));
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await page.locator('.lwa-curtain').evaluate(e=>{const old=document.createElement('video');old.className='biglwa-super8-overlay';e.prepend(old)});
  await page.waitForFunction(()=>!document.querySelector('.biglwa-super8-overlay'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await page.addStyleTag({path:'studio-loading-pixel-20261029.css'});
  const widget=page.locator('.lwa-pixel-curtain');
  for(const expected of ['Vintage%20Velvet','Animated%20Vintage']){
   await page.evaluate(()=>{
    document.querySelector('#studioApp').innerHTML='<div class="module-shell lwa-curtain-loading" style="height:360px"><div class="lwa-curtain lwa-pixel-curtain" data-lwa-curtain="module">Loading</div></div>';
   });
   await page.waitForFunction(prefix=>getComputedStyle(document.querySelector('.lwa-pixel-curtain')).backgroundImage.includes(prefix),expected);
   assert.match(await widget.evaluate(e=>getComputedStyle(e).backgroundImage),/\.gif/);
  }
  // The real Studio bootstrap replaces the entire document, not just its children.
  await page.evaluate(()=>{document.open();document.write('<html><head></head><body><div id="biglwaStartupScreen" style="position:fixed;inset:0"><div class="biglwa-startup-inner">loading</div></div></body></html>');document.close()});
  await page.addScriptTag({content:source});
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').style.getPropertyValue('--biglwa-curtain-gif'));
  await page.reload();
  await page.evaluate(()=>{Math.random=()=>0.9});
  await page.addScriptTag({content:source});
  assert.match(await startup.evaluate(e=>getComputedStyle(e).backgroundImage),/Vintage%20Velvet%20Curtain%20Loop.gif/);
  assert.equal(await page.locator('video').count(),0);
  assert.equal(filmRequests,0);
  // Real startup uses a static first paint, then restores decorations asynchronously.
  await startup.evaluate(e=>{e.setAttribute('data-biglwa-static-boot','');e.style.removeProperty('--biglwa-curtain-gif')});
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen .biglwa-boot-motion-plane'));
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').hasAttribute('data-biglwa-film-ready'));
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen').hasAttribute('data-biglwa-horse-ready'));
  await page.mouse.move(25,25);
  await page.waitForFunction(()=>document.querySelector('.biglwa-boot-motion-plane').style.transform.includes('translate3d('));
  await page.emulateMedia({reducedMotion:'reduce'});
  // CSS is the immediate accessibility boundary, independent of delivery of media-query events.
  await page.waitForFunction(()=>{const plane=document.querySelector('.biglwa-boot-motion-plane'),css=getComputedStyle(plane);return !css.backgroundImage.includes('.gif')&&css.transform==='none'});
  // Resume/focus must also clear all JS animation state even on browsers that defer media-query events.
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(()=>!document.querySelector('#biglwaStartupScreen').hasAttribute('data-biglwa-film-ready')&&!document.querySelector('#biglwaStartupScreen').hasAttribute('data-biglwa-horse-ready'));
  console.log('PASS both random curtain GIFs, no video or poster, static reduced-motion fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
