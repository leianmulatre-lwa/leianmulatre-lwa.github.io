// Only public directory metadata enters the release. Never execute a source page's scripts.
const {readFileSync,writeFileSync}=require('node:fs');
const {createRequire}=require('node:module');
const {JSDOM}=(()=>{try{return require('jsdom')}catch{return createRequire('/tmp/biglwa-deploy-test/package.json')('jsdom')}})();
const sources=['https://www.ethicalconsumer.org/ethicalcampaigns/boycotts','https://boycott-israel.org/boycott.html'];
const clean=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,160);
function parse(html,i){
 const dom=new JSDOM(html,{url:sources[i]});
 try{
  const rows=[];
  for(const n of dom.window.document.querySelectorAll(i?'.boycott-category .company-content':'.tile.boycott')){
   const text=sel=>clean(n.querySelector(sel)?.textContent);
   if(!i){
    const name=text('h3'),organizer=text('.field--name-field-called-by'),category=text('.field--name-field-category')||'Other campaigns';
    if(!name||!organizer)continue;
    const company=text('.field--name-field-company-profile'),started=text('time').match(/\b(?:19|20)\d{2}\b/)?.[0]||'';
    let link='';
    try{const url=new URL(n.querySelector('.field--name-field-called-by a')?.href);if(url.protocol==='https:'&&!url.username&&!url.password)link=url.href}catch{}
    rows.push({name,category,organizer,started,company,link});
   }else{
    const heading=n.querySelector('h4')?.cloneNode(true);heading?.querySelector('.label')?.remove();
    const name=clean(heading?.textContent),category=clean(n.closest('.boycott-category').querySelector('h3')?.textContent).replace('Pharmaceutical and medicin','Pharmaceuticals');
    const impact=text('h4 .label').toLowerCase(),anchor=n.parentElement.id;
    if(!name||!category||!['low','medium','high','very high'].includes(impact))continue;
    const country=text('.country'),alt=text('.alternative');
    rows.push({name,category,country,impact,alternative:alt!==country&&alt!=='United States'?alt:'',anchor:/^[\w-]+$/.test(anchor)?anchor:''});
   }
  }
  if(rows.length<20||rows.length>1500)throw Error('Unexpected directory size');
  return {checked:new Date().toISOString().slice(0,10),rows};
 }finally{dom.window.close()}
}
async function refresh(file){
 const prior=JSON.parse(readFileSync(file,'utf8'));
 const data=await Promise.all(sources.map(async(url,i)=>{
  try{
   const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!res.ok||!res.headers.get('content-type')?.includes('text/html'))throw Error('Source unavailable');
   const next=parse(await res.text(),i);
   if(next.rows.length<prior[i].rows.length*.65)throw Error('Incomplete list');
   return next;
  }catch(e){console.warn('Keeping dated boycott list for '+new URL(url).host+' · '+e.message);return prior[i]}
 }));
 writeFileSync(file,JSON.stringify(data)+'\n');
}
module.exports={parse,refresh};
if(require.main===module)refresh('politique-campaigns.json').catch(e=>{console.error(e);process.exitCode=1});
