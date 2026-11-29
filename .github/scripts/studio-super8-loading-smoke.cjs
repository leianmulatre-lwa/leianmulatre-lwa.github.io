const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('studio-loading-super8-20261128.js','utf8'),css=fs.readFileSync('studio-loading-super8-20261128.css','utf8');
const media='/assets/loading-super8-20261128.webm',poster='/assets/loading-super8-poster-20261128.webp';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.route('https://biglwa.com/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path===media){const bytes=fs.readFileSync('.'+media),range=route.request().headers()['range'],match=range?.match(/^bytes=(\d+)-(\d*)$/);
    if(match){const start=Number(match[1]),end=Math.min(bytes.length-1,match[2]?Number(match[2]):bytes.length-1);return route.fulfill({status:206,contentType:'video/webm',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length},body:bytes.subarray(start,end+1)})}
    return route.fulfill({contentType:'video/webm',body:bytes})}
   if(path.endsWith('.gif'))return route.fulfill({contentType:'image/gif',body:fs.readFileSync('.'+decodeURIComponent(path))});
   if(path===poster)return route.fulfill({contentType:'image/webp',body:fs.readFileSync('.'+poster)});
   if(path==='/studio-loading-super8-20261128.css')return route.fulfill({contentType:'text/css',body:css});
   return route.fulfill({contentType:'text/html',body:'<style>'+css+'</style><div id="biglwaStartupScreen" style="position:fixed;inset:0;background:#45080e"><video class="biglwa-super8-overlay" poster="'+poster+'"></video><div class="biglwa-startup-inner">loading</div></div><main id="studioApp"><div class="module-shell"><div class="lwa-curtain" data-lwa-curtain="module" hidden style="position:absolute;inset:0;background:#45080e"><span class="lwa-pixel-scene">pixel scene</span><button class="lwa-curtain-bypass">continue</button></div></div><div class="biglwa-avatar-loading">avatar</div></main>'})
  });
  await page.goto('https://biglwa.com/test');
  const startup=page.locator('#biglwaStartupScreen'),module=page.locator('.lwa-curtain'),film=startup.locator('video');
  assert.equal(await film.evaluate(v=>getComputedStyle(v).opacity),'0.55');
  await page.evaluate(()=>{Math.random=()=>0.1});
  await page.addScriptTag({content:source});
  assert.equal(await startup.evaluate(e=>e.style.getPropertyValue('--biglwa-curtain-gif')),'url("/Animated%20Vintage%20Red%20Curtain%20Grid.gif")');
  await page.waitForFunction(()=>{const v=document.querySelector('#biglwaStartupScreen video');return v.currentTime>0&&!v.paused});
  assert.equal(await film.evaluate(v=>getComputedStyle(v).mixBlendMode),'soft-light');
  assert.equal(await film.evaluate(v=>getComputedStyle(v).opacity),'0.55');
  assert.equal(await film.evaluate(v=>getComputedStyle(v).transitionDuration),'0s');
  assert.equal(await startup.locator('.biglwa-startup-inner').evaluate(e=>getComputedStyle(e).zIndex),'2');
  await startup.evaluate(e=>e.setAttribute('aria-hidden','true'));
  await page.waitForFunction(()=>!document.querySelector('#biglwaStartupScreen video').hasAttribute('src'));
  assert.equal(await startup.evaluate(e=>e.style.getPropertyValue('--biglwa-curtain-gif')),'');
  await module.evaluate(e=>{e.hidden=false;const old=document.createElement('video');old.className='biglwa-super8-overlay';e.prepend(old)});
  await page.waitForTimeout(350);
  assert.equal(await module.locator('video').count(),0,'Widget pages never receive the film');
  await startup.evaluate(e=>e.removeAttribute('aria-hidden'));
  await page.waitForFunction(()=>document.querySelector('#biglwaStartupScreen video').hasAttribute('src'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.querySelector('#biglwaStartupScreen video').hasAttribute('src'));
  assert.equal(await film.evaluate(v=>getComputedStyle(v).opacity),'0.55');
  assert.equal(await startup.evaluate(e=>e.style.getPropertyValue('--biglwa-curtain-gif')),'');
  assert.equal(await page.locator('.biglwa-avatar-loading video').count(),0);
  await module.evaluate(e=>e.hidden=true);
  assert.equal(await module.locator('video').count(),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.reload();
  await page.evaluate(()=>{Math.random=()=>0.9});
  await page.addScriptTag({content:source});
  assert.equal(await startup.evaluate(e=>e.style.getPropertyValue('--biglwa-curtain-gif')),'url("/Vintage%20Velvet%20Curtain%20Loop.gif")');
  console.log('PASS Super 8 first-paint poster, actual playback, same soft-light layer, no independent fade, reduced motion still, startup only; no widget film');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
