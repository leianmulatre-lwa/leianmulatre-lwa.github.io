/* System Builder: public-only real browser visual QA. No auth, tokens, or real member state. */
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const axe=require.resolve('axe-core/axe.min.js');
const base='https://biglwa.com',out=process.env.VISUAL_OUT||'visual-watch';
const routes=[['landing','/'],['studio','/studio/'],['map','/map-app.html'],['about','/about/'],['privacy','/privacy/']];
const devices=[['desktop',1440,900,false],['laptop',1280,800,false],['mobile',390,844,true]];
fs.mkdirSync(out,{recursive:true});
const safePath=url=>{try{const u=new URL(url);return u.origin===base?u.pathname:null}catch{return null}};
function summarize(rows){
 const failures=rows.filter(r=>r.navigationError||r.status>=400||!r.status||r.blank);
 const lines=['## BIG LWA Visual Watch','Scope: public, signed-out browser sessions. No member credentials.','', 'Completed: '+rows.length+' captures · '+failures.length+' route/blank failures.','', '| View | Route | HTTP | Blank | Horizontal overflow | Clipping candidates | Broken assets | JS errors | Axe findings |','|---|---|---:|---|---:|---:|---:|---:|---:|'];
 for(const r of rows)lines.push('| '+[r.device,r.route,r.status,r.blank?'yes':'no',r.overflow??'n/a',r.clipping?.length??'n/a',r.assets?.length??0,r.jsErrors??0,r.axe?.length??'n/a'].join(' | ')+' |');
 lines.push('','Clipping and accessibility findings require visual triage; intentional scrolling and masks are not automatically defects. Screenshots and detailed JSON are in the run artifacts.','No authenticated Studio workflows are verified by this run.');
 return lines.join('\n')+'\n';
}
async function run(){
 const browser=await chromium.launch({headless:true});
 const rows=[];
 try{
  for(const [device,width,height,mobile] of devices){
   const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
   for(const [slug,route] of routes){
    const page=await context.newPage(),assets=new Map();let jsErrors=0,status=0,navigationError=false;
    page.on('pageerror',()=>jsErrors++);
    page.on('response',r=>{const p=safePath(r.url());if(p&&r.status()>=400&&['document','script','stylesheet','image','font'].includes(r.request().resourceType()))assets.set(p,r.status())});
    page.on('requestfailed',r=>{const p=safePath(r.url());if(p&&r.failure()?.errorText!=='net::ERR_ABORTED'&&['document','script','stylesheet','image','font'].includes(r.resourceType()))assets.set(p,'request failed')});
    const capture=device+'-'+slug+'.png';
    let result={device,route,status,blank:true,overflow:null,clipping:[],axe:null,jsErrors:0,assets:[],screenshot:capture};
    try{
     const response=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:25000});status=response?.status()||0;
     // Wait for actual visible content, then allow font and image layout to settle.
     await page.waitForFunction(()=>document.body&&document.body.innerText.trim().length>35,{},{timeout:16000}).catch(()=>{});
     await page.waitForTimeout(900);
     const consent=page.getByRole('button',{name:'Use essentials only',exact:true});
     if(await consent.isVisible().catch(()=>false))await consent.click({timeout:3000}).catch(()=>{});
     await page.evaluate(()=>Promise.race([document.fonts?.ready||Promise.resolve(),new Promise(r=>setTimeout(r,1500))])).catch(()=>{});
     const metrics=await page.evaluate(()=>{
      const root=document.documentElement,visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden],[aria-hidden="true"]')};
      const clipping=[];
      for(const e of document.querySelectorAll('button,a,h1,h2,h3,h4,label,[role="button"]')){
       if(!visible(e)||!e.textContent.trim())continue;
       const s=getComputedStyle(e),x=e.scrollWidth-e.clientWidth,y=e.scrollHeight-e.clientHeight;
       if((x>3&&/hidden|clip/.test(s.overflowX))||(y>3&&/hidden|clip/.test(s.overflowY))){
        clipping.push({tag:e.tagName,id:e.id||null,className:typeof e.className==='string'?e.className.slice(0,120):'',overflowX:x,overflowY:y});if(clipping.length===30)break;
       }
      }
      return {blank:document.body.innerText.trim().length<35,overflow:Math.max(0,root.scrollWidth-innerWidth),clipping};
     });
     Object.assign(result,metrics);
     await page.screenshot({path:path.join(out,capture),animations:'disabled',timeout:15000});
     await page.addScriptTag({path:axe});
     const a=await page.evaluate(async()=>{const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return result.violations.map(v=>({id:v.id,impact:v.impact,count:v.nodes.length,helpUrl:v.helpUrl}))});
     result.axe=a;
    }catch(e){navigationError=true;result.errorType=String(e.name||'Error');await page.screenshot({path:path.join(out,capture),timeout:5000}).catch(()=>{})}
    Object.assign(result,{status,navigationError,jsErrors,assets:[...assets].map(([path,status])=>({path,status})).slice(0,30)});
    rows.push(result);await page.close();
   }
   await context.close();
  }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({capturedAt:new Date().toISOString(),scope:'public signed-out',rows},null,2));
 fs.writeFileSync(path.join(out,'report.md'),summarize(rows));
 console.log(summarize(rows));
 if(rows.some(r=>r.navigationError||r.status>=400||!r.status||r.blank))process.exitCode=1;
}
run().catch(e=>{console.error(e.name||'Visual watch failed');process.exitCode=1});
