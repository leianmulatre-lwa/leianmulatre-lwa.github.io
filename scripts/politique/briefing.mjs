import {writeFile} from 'node:fs/promises';
const request=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'BIGLWA civic briefing (public sources)'}});if(!response.ok)throw Error('HTTP '+response.status);return response};
const clean=s=>String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null}catch{return null}};
export function parseRSS(xml,source){
 const rows=[],seen=new Set();
 for(const item of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
  const get=tag=>clean(item[1].match(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','i'))?.[1]);
  const title=get('title'),url=safe(get('link')),raw=get('pubDate');
  if(!title||!url||seen.has(url))continue;seen.add(url);
  rows.push({title,url,source,date:Number.isFinite(Date.parse(raw))?new Date(raw).toISOString():null});
  if(rows.length===5)break;
 }
 return rows;
}
export async function refresh(file){
 const tasks=[
  async()=>parseRSS(await (await request('https://www.govinfo.gov/rss/bills.xml')).text(),'GovInfo · bill publication'),
  async()=>{const data=await (await request('https://www.federalregister.gov/api/v1/documents.json?per_page=5&order=newest')).json();return (data.results||[]).flatMap(r=>safe(r.html_url)&&r.title?[{title:r.title,url:safe(r.html_url),source:'Federal Register · '+r.type,date:r.publication_date}]:[])},
  async()=>{const u=new URL('https://api.gdeltproject.org/api/v2/doc/doc');u.search=new URLSearchParams({query:'(congress OR legislature OR election OR "supreme court") sourcecountry:US',mode:'ArtList',format:'json',maxrecords:'8',timespan:'3d',sort:'DateDesc'});const data=await (await request(u)).json();return (data.articles||[]).flatMap(r=>safe(r.url)&&r.title?[{title:r.title,url:safe(r.url),source:r.domain||new URL(r.url).hostname,date:String(r.seendate||'').replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z')}]:[])}
 ];
 const result=await Promise.allSettled(tasks.map(fn=>fn()));
 const rows=i=>result[i].status==='fulfilled'?result[i].value:[];
 await writeFile(file,JSON.stringify({version:1,checkedAt:new Date().toISOString(),bills:rows(0),records:rows(1),headlines:rows(2)})+'\n');
}
