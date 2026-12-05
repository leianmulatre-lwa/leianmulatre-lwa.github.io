/* Offline, synthetic Lounge fixture; uses actual production markup and controller.
 No login, real messages, user data, or network calls. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const moduleSource=read('module-pages.js'),source=read('community-live.js');
const begin=moduleSource.indexOf("    const loungeView="),end=moduleSource.indexOf("    // Keep both section choices",begin);
assert.ok(begin>=0&&end>begin);
const html=new Function('esc','room','slug','messages','allRooms','chip',moduleSource.slice(begin,end)+';return loungeView;')(s=>String(s),{name:'The Lounge'},'lounge',[{mine:true,text:'Synthetic private message'}],[],()=> '');
const a=source.indexOf('async function request('),b=source.indexOf('function instagram()',a);
assert.ok(a>=0&&b>a);
const mock="async function request(path,body={}){window.qaCalls.push({path,body});if(path==='events')return {events:[]};if(path==='read'&&window.qaFail){throw Error('Synthetic service unavailable');}return {items:[{id:'sample',author:'demo',name:'Test member',body:path==='send'?body.body:'Public sample for '+body.channel,created:Date.now(),aura:'#c27b30',mine:path==='send'}]};}\n";
const controller=source.slice(0,a)+mock+source.slice(b);
(async()=>{
 const browser=await chromium.launch({headless:true});
 const out=process.env.VISUAL_OUT||'visual-watch';fs.mkdirSync(out,{recursive:true});
 try{
  for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.route('**/*',r=>r.abort());
   await page.setContent('<!doctype html><html><body><main id="studioApp"><div id="moduleWorkspace" data-module-key="rooms">'+html+'</div></main></body></html>');
   await page.addStyleTag({content:'*{box-sizing:border-box}body{margin:10px;background:#29221c}button,textarea{max-width:100%}.module-card{min-width:0}' +read('booth-room-20261114.css')+read('community-live.css')});
   await page.evaluate(()=>{window.qaCalls=[];window.qaFail=false;window.__biglwaIdentity={uid:'synthetic-lounge'};window.BigLWACommunityProfile={canUseLounge:()=>true};window.BigLWAViews={aura:()=> '#c27b30'};window.fetch=async()=>({json:async()=>({live:[]})});document.querySelector('#roomForm').onsubmit=e=>{e.preventDefault();const field=e.currentTarget.elements.text;const p=document.createElement('p');p.textContent=field.value;document.querySelector('#roomChat').append(p);field.value='';};const card=document.createElement('article');card.className='room-trend-item';card.innerHTML='<strong>Science example</strong><small>Recent story</small>';document.querySelector('#roomTrendSources').append(card);});
   await page.addScriptTag({content:controller});
   await page.getByText('Public sample for lounge',{exact:true}).waitFor();
   assert.equal(await page.locator('.lounge-im').count(),1);assert.equal(await page.locator('.cl-chat').count(),0);assert.equal(await page.locator('#roomForm').count(),1);
   const field=page.locator('#roomForm textarea');
   await field.fill('Unsent public text');await page.getByRole('button',{name:'Private drafts',exact:true}).click();
   assert.equal(await field.inputValue(),'');await page.getByText('Synthetic private message',{exact:false}).waitFor();
   await field.fill('Synthetic draft only');await page.getByRole('button',{name:'Save draft',exact:true}).click();
   await page.getByText('Synthetic draft only',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>qaCalls.filter(x=>x.path==='send').length),0);
   await page.getByRole('button',{name:'Public chat',exact:true}).click();assert.equal(await field.inputValue(),'Unsent public text');
   await page.getByRole('button',{name:'Send',exact:true}).click();await page.getByText('Unsent public text',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>qaCalls.filter(x=>x.path==='send').length),1);
   await page.getByRole('button',{name:'Discuss in Lounge',exact:true}).click();
   await page.getByText('Public sample for topic-science-example',{exact:true}).waitFor();
   await page.screenshot({path:path.join(out,'synthetic-lounge-'+name+'.png'),animations:'disabled'});
   await page.evaluate(()=>window.qaFail=true);
   await page.getByRole('button',{name:'#Music',exact:true}).click();await page.getByText('Could not load this conversation.',{exact:true}).waitFor();
   await page.evaluate(()=>window.qaFail=false);
   await page.getByRole('button',{name:'Retry',exact:true}).click();await page.getByText('Public sample for music',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Private drafts',exact:true}).click();await page.getByText('Synthetic draft only',{exact:true}).waitFor();
   await page.close();console.log('PASS synthetic Lounge '+name+' — one composer, private isolation, topic routing, send, retry');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
