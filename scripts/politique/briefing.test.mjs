import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {parseRSS,refresh} from './briefing.mjs';

test('GovInfo RSS retains source links and publication dates',()=>{
 const [row]=parseRSS('<rss><channel><item><title>New bill</title><link>https://www.govinfo.gov/example</link><pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>','GovInfo');
 assert.equal(row.title,'New bill');assert.equal(row.url,'https://www.govinfo.gov/example');
 assert.equal(row.date,'2026-12-28T10:00:00.000Z');
});

test('Politique keeps last-good rows for a source that temporarily fails',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'biglwa-politique-')),file=path.join(root,'briefing.json');
 const previous={version:1,checkedAt:'2026-12-29T10:00:00.000Z',
  bills:[{title:'Prior bill',url:'https://www.govinfo.gov/old'}],
  records:[{title:'Prior rule',url:'https://www.federalregister.gov/old'}],
  headlines:[{title:'Prior headline',url:'https://example.org/old'}],
  sourceHealth:{records:{state:'fresh',checkedAt:'2026-12-29T10:00:00.000Z'}}};
 const priorFetch=globalThis.fetch;
 try{
  await writeFile(file,JSON.stringify(previous));
  globalThis.fetch=async input=>{
   const url=String(input);
   if(url.includes('govinfo.gov'))return {ok:true,text:async()=>'<rss><channel><item><title>Updated bill</title><link>https://www.govinfo.gov/new</link><pubDate>Tue, 29 Dec 2026 11:00:00 GMT</pubDate></item></channel></rss>'};
   if(url.includes('federalregister.gov'))return {ok:false,status:503};
   if(url.includes('gdeltproject.org'))return {ok:true,json:async()=>({articles:[{title:'Updated civic story',url:'https://news.example/story',domain:'news.example',seendate:'20261229T120000Z'}]})};
   throw Error('Unexpected source '+url);
  };
  const result=await refresh(file);
  assert.equal(result.status,'partial');
  assert.equal(result.bills[0].title,'Updated bill');
  assert.equal(result.records[0].title,'Prior rule');
  assert.equal(result.headlines[0].title,'Updated civic story');
  assert.equal(result.sourceHealth.bills.state,'fresh');
  assert.equal(result.sourceHealth.records.state,'stale');
  assert.equal(result.sourceHealth.headlines.state,'fresh');
  assert.equal(JSON.parse(await readFile(file,'utf8')).records[0].title,'Prior rule');
 }finally{globalThis.fetch=priorFetch;await rm(root,{recursive:true,force:true})}
});
