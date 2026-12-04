// Resolve city + state in the browser from one public roster. No profile queries leave BIG LWA.
const fs=require('node:fs');
const {createRequire}=require('node:module');
const {JSDOM}=(()=>{try{return require('jsdom')}catch{return createRequire('/tmp/biglwa-deploy-test/package.json')('jsdom')}})();
const source='https://en.wikipedia.org/wiki/List_of_mayors_of_the_50_largest_cities_in_the_United_States';
function parse(html){
 const dom=new JSDOM(html,{url:source});
 try{
  const table=[...dom.window.document.querySelectorAll('table.wikitable')].find(t=>t.rows[0].textContent.includes('Next Election'));
  const clean=c=>c.textContent.replace(/\[.*?\]/g,'').replace(/\s+/g,' ').trim();
  const cols=[...table.rows[0].cells].map(clean);
  const rows=[...table.rows].slice(1).map(tr=>{
   const cell=k=>tr.cells[cols.indexOf(k)];
   const city=clean(cell('City')),state=clean(cell('State')),name=clean(cell('Name'));
   const profile=cell('Name').querySelector('a')?.href;
   const photo=cell('Photo').querySelector('img')?.src;
   const row={city,state,name,source:profile?.startsWith('https://en.wikipedia.org/wiki/')?profile:source};
   if(!city||!state||!name||name.length>70)throw Error('Invalid mayor record');
   if(photo&&!photo.includes("/No_image.")&&/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\//.test(photo)){
    row.image=photo.split('?')[0];
    row.credit='https://commons.wikimedia.org/wiki/File:'+row.image.split('/').at(-2);
   }
   return row;
  });
  if(rows.length!==50||new Set(rows.map(r=>r.city+r.state)).size!==50)throw Error('Unexpected city list');
  return rows;
 }finally{dom.window.close()}
}
async function refresh(file){
 const prior=JSON.parse(fs.readFileSync(file));
 const res=await fetch(source,{signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error('Mayor roster HTTP '+res.status);
 const rows=parse(await res.text());
 for(const row of rows){
  const old=prior.rows.find(r=>r.city===row.city&&r.state===row.state&&r.name===row.name);
  if(old?.portrait)Object.assign(row,{portrait:old.portrait,credit:old.credit,image:old.image});
  if(old?.official)row.official=old.official;
 }
 const checked=new Date().toISOString().slice(0,10);
 await Promise.all(prior.rows.filter(r=>r.local).map(async row=>{
  if(rows.some(r=>r.city===row.city&&r.state===row.state))return;
  // These extra cities have city-issued headshots. Reconfirm the identity
  // from the mayor's office, never transfer a portrait to a new officeholder.
  try{
   const page=await fetch(row.source,{signal:AbortSignal.timeout(8000)});
   if(page.ok){
    const dom=new JSDOM((await page.text()).replace(/<style.*?<\/style>/gs,''));
    const [first,last]=[row.name.split(' ')[0],row.name.split(' ').at(-1)];
    const matches=[...dom.window.document.images].some(img=>img.alt.includes('Mayor '+first+' '+last));
    dom.window.close();
    if(matches)row.checked=checked;
   }
  }catch{/* Preserve the original verification date. */}
  rows.push(row);
 }));
 fs.writeFileSync(file,JSON.stringify({source,checked,rows})+'\n');
}
module.exports={parse,refresh,source};
