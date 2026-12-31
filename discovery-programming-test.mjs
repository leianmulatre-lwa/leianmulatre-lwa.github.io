import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{JSDOM}=require('jsdom');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const context={window:{},Date,Set};vm.runInNewContext(read('./discovery-catalog.js'),context);
const catalog=context.window.BigLWADiscoveryCatalog;

test('Every station receives its weighted share in every daypart, even when cycle and daypart share factors',()=>{
 for(const count of [5,7,11,39,41]){
  const stations=Array.from({length:count},(_,i)=>({id:String(i),title:i?'Station '+i:'UCLA Radio'}));
  const totals=stations.map(()=>[0,0,0]);const weight=count+1;
  for(let day=0;day<weight;day++){
   const date=new Date(Date.UTC(2026,0,1+day)).toISOString().slice(0,10);
   for(let hour=0;hour<24;hour++){
    const pick=catalog.radioPick(stations,date,hour),part=hour>=6&&hour<12?0:hour>=12&&hour<18?1:2;
    totals[Number(pick.id)][part]++;
   }
  }
  for(let i=0;i<count;i++)assert.deepEqual(totals[i],[6,6,12].map(n=>n*(i?1:2)));
 }
});
test('Vibe search works locally, without a model response',()=>{
 assert(catalog.score({caption:'lofi ambient study music'},'cozy')>0);
 assert(catalog.score({title:'Streetwear lookbook'},'fashion vibes')>0);
 assert.equal(catalog.score({title:'City transit routes'},'fashion vibes'),0);
});
test('Source snapshot uses actual video IDs, dates, secure streams and all 50 state listings',()=>{
 const data=JSON.parse(read('./assets/discovery/latest.json'));
 assert.equal(new Set(data.radio.filter(x=>x.kind==='college').map(x=>x.stateCode)).size,50);
 assert(data.videos.some(x=>x.creator==='Bernie Sanders'&&x.section==='news'));
 for(const row of data.videos){assert.match(row.videoId,/^[\w-]{11}$/);assert(Number.isFinite(Date.parse(row.publishedAt)))}
 for(const row of data.radio)if(row.stream)assert.match(row.stream,/^https:\/\//);
 assert(data.stories.some(x=>x.sourceId==='aises'));
});
test('Real frequency data raises the meter smoothly; silence and unsupported origins stay flat',()=>{
 const dom=new JSDOM('<article><div id="eq">'+Array(10).fill('<i></i>').join('')+'</div><audio></audio></article>',{url:'https://biglwa.com/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;let db=-Infinity,amplitude=0,created=0,mixed=false;
 w.AudioContext=class{sampleRate=48000;destination={};createMediaElementSource(){created++;return {connect(){}}}createAnalyser(){return {fftSize:2048,frequencyBinCount:1024,connect(){},getFloatFrequencyData(a){a.fill(db);if(mixed){const edges=[40,80,140,240,400,700,1200,2100,3600,6200,10500],values=[-12,-18,-23,-28,-35,-41,-48,-54,-60,-68];for(let i=0;i<values.length;i++)a.fill(values[i],Math.ceil(edges[i]*2048/48000),Math.ceil(edges[i+1]*2048/48000))}},getFloatTimeDomainData(a){for(let i=0;i<a.length;i++)a[i]=(i%2?1:-1)*amplitude}}}resume(){return Promise.resolve()}};
 w.requestAnimationFrame=()=>1;w.cancelAnimationFrame=()=>{};
 const audio=w.document.querySelector('audio');audio.src='https://biglwa.com/tone.wav';Object.defineProperty(audio,'paused',{value:false});
 w.eq=w.document.querySelector('#eq');w.card=w.document.querySelector('article');w.audio=audio;
 const source=read('./studio-experience.js');const from=source.indexOf('    let musicAnalyser=null'),to=source.indexOf('    const seek=clientX',from);
 w.eval('const eqBars=[...eq.querySelectorAll(\"i\")];const linkedState=()=>null;\\n'+source.slice(from,to)+'\\nwindow.testWave={startWave,frameWave};');
 w.testWave.startWave();assert.equal(created,1);
 for(let t=0;t<1000;t+=16)w.testWave.frameWave(t);
 const level=()=>Number(w.eq.firstElementChild.style.transform.match(/[\d.]+/)[0]);assert(level()<.05);
 db=-65;amplitude=.025;for(let t=1000;t<2000;t+=16)w.testWave.frameWave(t);
 const quiet=level();assert(quiet>.05&&quiet<.45,'A quiet signal uses only the lower canvas');
 db=-14;amplitude=.65;for(let t=2000;t<3000;t+=16)w.testWave.frameWave(t);
 assert(level()>.75&&level()<.90&&level()>quiet+.4,'Loud sections rise without hitting the ceiling');
 mixed=true;amplitude=.35;for(let t=3000;t<4000;t+=16)w.testWave.frameWave(t);
 const heights=[...w.eq.children].map(bar=>Number(bar.style.transform.match(/[\d.]+/)[0]));
 assert(Math.max(...heights)<.90&&Math.max(...heights)-Math.min(...heights)>.45,'A loud mixed spectrum has distinct heights and upper headroom');
 assert(heights[0]>heights[1]&&heights[1]>heights[2]&&heights[2]>heights[3],'Strong neighboring bands must not form a flat plateau');
 mixed=false;db=-Infinity;amplitude=0;
 for(let t=4000;t<4096;t+=16)w.testWave.frameWave(t);
 assert(level()<heights[0]*.25,'After roughly 96 ms of silence, the bar loses at least 75% of its height');
 for(let t=4096;t<4256;t+=16)w.testWave.frameWave(t);assert(level()<.04);
 dom.window.close();
});
test('Stream joins catalogs, opens News, searches a creator and keeps radio manual picks distinct',async t=>{
 const dom=new JSDOM('<main id="studioApp"><div id="streamTest"></div></main>',{url:'https://biglwa.com/studio/stream',runScripts:'outside-only',pretendToBeVisual:true});
 t.after(()=>dom.window.close());
 const w=dom.window;w.HTMLElement.prototype.scrollIntoView=function(){};w.console={...console,warn(){}};w.fetch=async url=>({ok:true,json:async()=>String(url).includes('latest.json')?JSON.parse(read('./assets/discovery/latest.json')):{items:[]}});w.AbortSignal=AbortSignal;
 let clock=Date.parse('2026-11-17T08:00:00'),hourly=[];
 const RealDate=w.Date;w.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}};
 const interval=w.setInterval.bind(w);w.setInterval=(callback,delay)=>delay===30000?(hourly.push(callback),hourly.length):interval(callback,delay);
 const playing=new WeakSet();Object.defineProperty(w.HTMLMediaElement.prototype,'paused',{get(){return !playing.has(this)}});
 w.HTMLMediaElement.prototype.load=function(){};w.HTMLMediaElement.prototype.pause=function(){playing.delete(this)};w.HTMLMediaElement.prototype.play=function(){playing.add(this);return Promise.resolve()};
 w.eval(read('./discovery-catalog.js'));w.eval(read('./stream-guide.js'));
 w.BigLWAStreamGuide.mount(w.document.querySelector('#streamTest'));
 await w.BigLWADiscoveryCatalog.load();await new Promise(r=>setTimeout(r,40));
 assert(w.BigLWAStreamGuide.stations.length>60);
 assert(w.document.querySelector('.stream-programming-math').textContent.includes('weight 2'));
 w.document.querySelector('[data-follow-radio]').click();
 w.document.querySelector('[data-radio-play]').click(); // pause
 w.document.querySelector('[data-radio-play]').click(); // resume scheduled listening
 clock+=3600000;hourly.forEach(callback=>callback());
 const expected=w.BigLWAStreamGuide.getDailyGuide('2026-11-17').find(row=>row.category==='podcast').slots[9];
 assert.equal(w.BigLWAStreamGuide.lastWatchedTitle,expected.title,'Play/pause preserves the hourly schedule');
 assert.equal(w.document.querySelector('#streamRadioAudio').paused,false,'Scheduled listening resumes at the next hour');
 w.document.querySelector('[data-stream-station]').click();
 const manualTitle=w.BigLWAStreamGuide.lastWatchedTitle;
 const activeAudio=w.document.querySelector('#streamRadioAudio');await activeAudio.play();w.BigLWAStreamGuide.setVolume(.35);assert.equal(activeAudio.volume,.35);const portal=w.document.querySelector('#biglwaPersistentStreamPlayer');assert(w.BigLWAStreamGuide.parkInStudio());assert.equal(portal.parentElement.className,'stream-dock-stage');assert.equal(w.document.querySelector('#streamRadioAudio'),activeAudio,'Dock moves the actual player, not a new instance');assert(!w.document.querySelector('#biglwaStreamDock').hidden);w.BigLWAStreamGuide.mount(w.document.querySelector('#streamTest'));assert.equal(w.document.querySelector('#streamRadioAudio'),activeAudio);assert(w.document.querySelector('#biglwaStreamDock').hidden);
 clock+=3600000;hourly.forEach(callback=>callback());
 assert.equal(w.BigLWAStreamGuide.lastWatchedTitle,manualTitle,'Manual selection remains on the chosen station');
 w.document.querySelector('[data-stream-tab="lwa-tv"]').click();
 w.document.querySelector('[data-tv-section="news"]').click();
 assert.equal(w.document.querySelector('#streamCategoryCopy h2').textContent,'lwa news');
 const wla=w.document.querySelector('[data-tv-section="wla"]');
 assert(wla?.querySelector('.wla-skull-mask'),'WLA tab and its skull are rendered next to News');
 assert.equal(wla.previousElementSibling.dataset.tvSection,'sports');
 assert.equal(wla.previousElementSibling.previousElementSibling.dataset.tvSection,'news');
 wla.click();
 assert.equal(w.document.querySelector('#streamCategoryCopy h2').textContent,'wla');
 assert(w.document.querySelector('.wla-cinema-standby .wla-skull-mask'));
 assert(w.document.querySelector('.stream-guide').hidden);
 assert(w.document.querySelector('#streamCategoryCopy .wla-carousel .wla-skull-open .wla-skull-mask'));
 assert(!w.document.querySelector('#streamSectionDetail .wla-results'));
 assert.equal(w.document.querySelectorAll('#streamCategoryCopy [data-wla-step]').length,2);
 assert(w.document.querySelector('.wla-source-tubi')?.textContent.includes('Tubi'));
 w.document.querySelector('[data-wla-filter="tubi"]').click();
 assert([...w.document.querySelectorAll('.wla-result')].every(x=>x.querySelector('.wla-source-tubi')));
 w.document.querySelector('[data-wla-filter="all"]').click();
 const oldFetch=w.fetch;
 w.fetch=async url=>({ok:true,json:async()=>String(url).includes('/search/shows')?[{show:{id:1,name:'Test Series',premiered:'2020-01-01',url:'https://www.tvmaze.com/shows/1/test'}}]:String(url).includes('/episodes')?[{id:2,season:1,number:1,name:'Pilot'}]:{results:[]}});
 w.document.querySelector('#wlaTitleQuery').value='Test Series';
 const submit=new w.Event('submit',{bubbles:true,cancelable:true});
 w.document.querySelector('.wla-title-search').dispatchEvent(submit);
 assert(submit.defaultPrevented,'Title search does not navigate away');
 await new Promise(r=>setTimeout(r,10));
 assert(w.document.querySelector('.wla-result')?.textContent.includes('Test Series'));
 w.document.querySelector('.wla-result').click();
 await new Promise(r=>setTimeout(r,10));
 assert(w.document.querySelector('.wla-episodes button')?.textContent.includes('Pilot'));
 const globalRows=await w.BigLWAStreamGuide.searchWla('Test Series');
 assert.equal(globalRows[0].title,'Test Series');
 assert(w.BigLWAStreamGuide.openWlaSearchResult(globalRows[0].id));
 assert.equal(w.document.querySelector('.wla-selection h3').textContent,'Test Series');
 w.fetch=oldFetch;
 w.document.querySelector('[data-tv-section="news"]').click();
 assert(!w.document.querySelector('.stream-guide').hidden);
 const bernie=w.BigLWADiscoveryCatalog.data.videos.find(v=>v.creator==='Bernie Sanders');
 assert(w.BigLWAStreamGuide.playlist.find(p=>p.category==='lwa-tv').slots.some(p=>p.id===bernie.id));
 w.document.querySelector('#streamProgramQuery').value='CoryxKenshin';w.document.querySelector('.stream-program-search').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 await new Promise(r=>setTimeout(r,40));
 const result=w.document.querySelector('.stream-program-results button');assert(result?.textContent.includes('CoryxKenshin'));result.click();
 assert.equal(w.document.querySelector('[data-tv-section="entertainment"]').getAttribute('aria-pressed'),'true');
 dom.window.close();
});
