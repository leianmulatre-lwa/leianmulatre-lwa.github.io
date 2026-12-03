const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage();page.setDefaultTimeout(5500);
const files=['studio-interaction-stability.js','stream-guide.js','lwazi-link-tools-20261114.js'];
const html='<meta charset=utf-8><div id=studioApp><button title="Test hint" id=hint>hint</button><aside id=results></aside><section id=moduleWorkspace hidden><div id=host></div></section></div>'+files.map(f=>'<script src="/'+f+'"></script>').join('');
page.on('pageerror',e=>console.log('page error',e.message));
await page.route('**/*',r=>{const u=new URL(r.request().url()),path=u.pathname.slice(1);if(u.host==='biglwa.com'&&files.includes(path))return r.fulfill({path});if(u.host==='biglwa.com'&&!path)return r.fulfill({contentType:'text/html',body:html});
if(u.hostname==='soundcloud.com'&&path==='oembed')return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{title:'Bridgit Mendler - Atlantis feat. Kaiydo',author_name:'Bridgit Mendler'}});
return r.abort()});
await page.goto('https://biglwa.com/');const q=s=>page.locator(s);
await q('#hint').dispatchEvent('pointerover');assert(await q('#studioPersistentTooltip').isVisible());
await page.evaluate(()=>{
 window.openBIGLWAModule=key=>{moduleWorkspace.dataset.moduleKey=key;moduleWorkspace.hidden=false;document.dispatchEvent(new CustomEvent('biglwa:module-open',{detail:{key}}));window.BigLWAStreamGuide.mount(host)};
 window.BigLWALinkTools.renderForQuery(results,'https://soundcloud.com/bridgitmendler/bridgit-mendler-atlantis-feat-kaiydo');
});
await q('.bl-related-youtube button').first().click();
await q('[data-lwazi-song="JK8VoVqLXeY"]').waitFor({state:'attached'});
await q('iframe[src*="embed/JK8VoVqLXeY"]').first().waitFor({state:'attached'});
await q('#hint').dispatchEvent('pointerover');assert(await q('#studioPersistentTooltip').isHidden());
await q('[data-lwazi-song]').evaluate(el=>el.click());await q('iframe[src*="embed/JK8VoVqLXeY"]').first().waitFor({state:'attached'});
console.log('PASS Lwazi → Stream, LWA TV selection, verified video iframe and Stream-only hint suppression');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
