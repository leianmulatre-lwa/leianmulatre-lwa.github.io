/* Real widget renderers and repository styles, isolated from auth and external
   services. Test the header footprint separately from populated account data. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const read=f=>fs.readFileSync(f,'utf8');
const keys=['create','veve','calendar','orbit','feed','connect','camera','diary','stream',
 'library','archive','closet','trophies','rooms','boards','notes','projects','games',
 'learn','map','tools','reviews','politc'];
const css=new Set([...read('index.html').matchAll(/href="\/([^"?]+\.css)[?"]/g)].map(m=>m[1]));
const styles=[...css].filter(f=>fs.existsSync(f)).map(f=>'<style>'+read(f)+'</style>').join('');
const shell='<!doctype html><meta charset="utf-8">'+styles+
 '<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui}#studioApp.is-active{display:block!important}'+
 '.main{width:100%;margin:0!important;padding:0!important}.spacer{height:1100px}</style>'+
 '<div id="studioApp" class="is-active"><header class="topbar"></header><main class="main">'+
 '<div class="spacer"></div><div class="site-policy-footer"></div></main><div class="spacer"></div></div>';
async function exercise(browser,touch){
 const page=await browser.newPage({hasTouch:touch,reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const req=route.request(),path=decodeURIComponent(new URL(req.url()).pathname.slice(1));
  if(req.url()==='https://biglwa.test/')return route.fulfill({contentType:'text/html',body:shell});
  if(path==='assets/bigapps/icons/sqwibblR.png')return route.fulfill({path});
  if(req.resourceType()==='font'&&path.startsWith('assets/fonts/')&&fs.existsSync(path))return route.fulfill({path});
  return route.abort();
 });
 await page.goto('https://biglwa.test/');
 await page.evaluate(touch=>{
  document.body.classList.toggle('night-mode',touch);
  document.querySelector('.topbar').style.cssText='position:fixed!important;top:0!important;padding:0!important;height:'+(touch?58:100)+'px!important';
 },touch);
 for(const file of ['module-pages.js','module-version-header-20261026.js','source-shadow-key-20261025.js','bookiniz-connect.js']){
  await page.addScriptTag({content:read(file)});
 }
 for(const key of keys){
  await page.evaluate(key=>window.openBIGLWAModule(key,'',false),key);
  await page.waitForSelector('#moduleWorkspace .module-heading h1',{timeout:3000});
  await page.evaluate(async key=>{
   await document.fonts.ready;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const h=document.querySelector('.module-heading-copy');
   // Reserve the same control space as the owner-only audience button.
   h.insertAdjacentHTML('beforeend','<button aria-label="Lock" class="widget-page-lock">🔒</button>');
   if(key==='politc')document.querySelector('.module-heading').insertAdjacentHTML('beforeend','<aside class="politique-daily-quote">Daily quote</aside>');
   if(key==='feed')document.querySelector('#feedOrbitDraftToggle').textContent+=' (4)';
  },key);
  if(key==='calendar'){
   await page.locator('[data-calendar-view=week]').first().click();
   await page.locator('[data-hour-time="09:30"]').first().click();
   assert.equal(await page.locator('#calendarEventForm [name=time]').inputValue(),'09:30');
  }
  if(key==='feed'){
   const offset=await page.evaluate(()=>document.querySelector('.module-heading').getBoundingClientRect().top-document.querySelector('.topbar').getBoundingClientRect().bottom);
   assert.ok(Math.abs(offset-8)<2,'Scroll clearance '+offset);
  }
  for(const [width,height] of (touch?[[390,844],[844,390],[320,568]]:[[1440,900],[1024,768]])){
   await page.setViewportSize({width,height});
   const result=await page.evaluate(()=>{
    const ws=document.querySelector('#moduleWorkspace'),head=ws.querySelector('.module-heading');
    const rect=e=>e.getBoundingClientRect(),bounds=rect(ws.querySelector('.module-shell'));
    const issues=[],controls=[...ws.querySelectorAll('#moduleBack,.module-heading h1,.module-heading button,.politique-daily-quote,.module-update-privacy,.biglwa-feed-compose-head button,.biglwa-feed-compose-head select')]
     .filter(el=>rect(el).width&&rect(el).height);
    for(const [i,x] of controls.entries()){
     const a=rect(x);
     if(a.right>bounds.right+2||a.left<bounds.left-2)issues.push(x.id+' outside header');
     for(const y of controls.slice(i+1)){
      const b=rect(y);
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)issues.push(x.textContent+' overlaps '+y.textContent);
     }
    }
    const label=rect(ws.querySelector('.module-route')),title=rect(head.querySelector('h1')),back=rect(ws.querySelector('#moduleBack'));
    if(!label.width||back.bottom>title.top+1||Math.abs(back.left-title.left)>3)issues.push('Studio navigation order');const privacy=head.querySelector('.module-update-privacy');if(privacy&&rect(privacy).top<title.bottom-1)issues.push('Privacy must be below title');
    const modes=head.querySelector('.diary-section-nav');
    if(modes&&(Math.abs(rect(modes.parentElement).right-rect(head).right)>8))issues.push('Writing tabs not right aligned');
    const wall=ws.querySelector('#feedPageList');
    return {issues,checked:head.querySelector('[data-silent-update]')?.checked,
     start:rect(wall||head).top-rect(ws).top,back:rect(ws.querySelector('#moduleBack')).width};
   });
   assert.deepEqual(result.issues,[],key+' '+width+' '+result.issues);
   assert.ok(!result.checked&&result.back>0,key+' privacy or return control');
   if(key==='notes'&&width<=390){
    const badge=page.locator('.module-heading .lwazi-series-badge img');
    await badge.evaluate(img=>img.decode());
    const tabs=await page.locator('.module-heading .diary-section-nav').boundingBox();
    const icon=await badge.boundingBox();
    assert.ok(icon.x>=tabs.x+tabs.width&&icon.y<tabs.y+tabs.height,'Writing modes share the badge row');
    assert.ok(await page.locator('.module-heading').evaluate(h=>h.offsetHeight<=260),'Keep portrait writing controls compact');
   }
   if(key==='feed'){
    assert.ok(result.start<(width<700?420:250),'Feed starts at '+result.start+' on '+width);
    for(const expanded of [true,false]){
     await page.locator('#feedComposerToggle').click({timeout:3000});
     assert.equal(await page.locator('#feedComposer').isVisible(),expanded);
    }
   }
  }
 }
 await page.locator('#moduleBack').click({timeout:3000});
 assert.equal(await page.locator('#moduleWorkspace').isVisible(),false);
 assert.deepEqual(errors,[]);
 await page.close();
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{await exercise(browser,false);await exercise(browser,true)}
 finally{await browser.close()}
 console.log('PASS widget headings, toolbar clearance, privacy defaults, composer, Calendar and return navigation');
})().catch(e=>{console.error(e);process.exitCode=1});
