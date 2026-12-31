import {readFile,writeFile} from 'node:fs/promises';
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
const sources=[
 {key:'bills',run:async()=>parseRSS(await (await request('https://www.govinfo.gov/rss/bills.xml')).text(),'GovInfo · bill publication')},
 {key:'records',run:async()=>{const data=await (await request('https://www.federalregister.gov/api/v1/documents.json?per_page=5&order=newest')).json();return (data.results||[]).flatMap(r=>safe(r.html_url)&&r.title?[{title:r.title,url:safe(r.html_url),source:'Federal Register · '+r.type,date:r.publication_date}]:[])}},
 {key:'headlines',run:async()=>{const u=new URL('https://api.gdeltproject.org/api/v2/doc/doc');u.search=new URLSearchParams({query:'(congress OR legislature OR election OR "supreme court") sourcecountry:US',mode:'ArtList',format:'json',maxrecords:'8',timespan:'3d',sort:'DateDesc'});const data=await (await request(u)).json();return (data.articles||[]).flatMap(r=>safe(r.url)&&r.title?[{title:r.title,url:safe(r.url),source:r.domain||new URL(r.url).hostname,date:String(r.seendate||'').replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z')}]:[])}}
];
export async function refresh(file){
 const previous=await readFile(file,'utf8').then(JSON.parse).catch(()=>({}));
 const results=await Promise.allSettled(sources.map(source=>source.run()));
 const attemptedAt=new Date().toISOString(),sourceHealth={},sections={};
 let freshCount=0;
 for(let index=0;index<sources.length;index++){
  const source=sources[index],result=results[index],fresh=result.status==='fulfilled'&&Array.isArray(result.value)&&result.value.length>0;
  const prior=Array.isArray(previous[source.key])?previous[source.key]:[];
  sections[source.key]=fresh?result.value:prior;
  if(fresh)freshCount++;
  const priorHealth=previous.sourceHealth?.[source.key]||{};
  sourceHealth[source.key]={state:fresh?'fresh':prior.length?'stale':'unavailable',
   count:sections[source.key].length,checkedAt:fresh?attemptedAt:(priorHealth.checkedAt||previous.checkedAt||null),attemptedAt};
 }
 const checkedAt=freshCount?attemptedAt:(previous.checkedAt||attemptedAt);
 const status=freshCount===sources.length?'live':freshCount?'partial':'stale';
 const snapshot={version:1,checkedAt,refreshedAt:attemptedAt,status,sourceHealth,
  bills:sections.bills,records:sections.records,headlines:sections.headlines};
 await writeFile(file,JSON.stringify(snapshot)+'\n');
 return snapshot;
}
