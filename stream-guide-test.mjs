import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const worker=readFileSync(new URL('./cloudflare-worker-instagram.js',import.meta.url),'utf8');
const stream=readFileSync(new URL('./stream-guide.js',import.meta.url),'utf8');
const style=readFileSync(new URL('./stream-guide.css',import.meta.url),'utf8');
const pages=readFileSync(new URL('./module-pages.js',import.meta.url),'utf8');
const index=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const streamVmContext=win=>({window:win,console,URL,Date,document:{readyState:'loading',addEventListener(){}}});

assert.ok(stream.indexOf('id="streamMediaLinkForm"')<stream.indexOf('class="stream-channels"'),'Tune input belongs to top Stream navigation');
assert.equal((stream.match(/id="streamMediaLinkForm"/g)||[]).length,1,'Only one tuner form is mounted');
assert.ok(stream.includes('data-google-orbit-connect')&&stream.includes('data-stream-youtube-status'),'YouTube Orbit connect sits beside tuner');
assert.ok(stream.includes('syncYouTubeOrbitButton'),'YouTube button tracks actual Google Orbit connection');
assert.ok(style.includes('.stream-nav-actions .stream-media-link-form'),'Top tuner has responsive styles');
assert.ok(!stream.includes("screen.dataset.biglwaFrameReady='1'"),'Studio thumbnail never activates the retired ornate skin');
assert.ok(!style.includes('data-biglwa-frame-ready'),'Old Stream overlay selectors no longer resize the Studio player');
assert.ok(!style.includes('#biglwaStreamDock.stream-ornate-dock'),'Floating dock has no collectible frames');
assert.ok(!style.includes('stream-night.avif'),'Collectible frame artwork is removed from the dock stylesheet');
assert.ok(index.includes('stream-guide.css?v=20261111-dock-frame-1')&&index.includes('stream-guide.js?v=20261111-dock-frame-1'),'Dock-only frame resources are cache-busted');
const bucketRecords=new Map();
const fakeR2={
 async put(key,text){bucketRecords.set(key,String(text))},
 async get(key){if(!bucketRecords.has(key))return null;return {json:async()=>JSON.parse(bucketRecords.get(key))}},
 async delete(key){bucketRecords.delete(key)},
 async list({prefix,limit}){return {objects:[...bucketRecords.keys()].filter(k=>k.startsWith(prefix)).slice(0,limit||1000).map(key=>({key}))}}
};
const uidFromToken={'owner-token':'creator-one','other-token':'creator-two','editor-token':'editor-three'};
const requests=[];
const mockFetch=async (resource,options={})=>{
 const req=resource instanceof Request?resource:new Request(resource,options);
 const url=new URL(req.url);
 if(url.hostname==='identitytoolkit.googleapis.com'){
  const input=await req.json(),uid=uidFromToken[input.idToken];
  return new Response(JSON.stringify({users:uid?[{localId:uid,emailVerified:true}]:[]}),{status:uid?200:400});
 }
 if(url.hostname==='firestore.googleapis.com'){
  const editor=url.pathname.endsWith('/editor-three')&&(req.headers.get('Authorization')==='Bearer editor-token');
  return new Response(JSON.stringify(editor?{fields:{active:{booleanValue:true}}}:{}),{status:editor?200:404});
 }
 throw Error('Unexpected outbound request '+url.href);
};
const ctx={URL,URLSearchParams,Request,Response,Headers,AbortSignal,TextEncoder,TextDecoder,crypto:webcrypto,fetch:mockFetch,console,
 btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary')};
vm.runInNewContext(worker.replace('export default {','const fakeWorker = {')+
 '\nglobalThis.streamTest={fetch:fakeWorker.fetch.bind(fakeWorker),videoId:streamVideoId};',ctx);
const {fetch:handler,videoId}=ctx.streamTest;
const env={SITE_URL:'https://biglwa.com',STREAM_REQUESTS_ENABLED:'true',PINTEREST_APP_ID:'test',PINTEREST_APP_SECRET:'test',
 WALLPAPER_BUCKET:fakeR2,OAUTH_SESSIONS:{get:async()=>null,put:async()=>{},delete:async()=>{}}};
const call=(path,{token='',method='GET',body=null,origin='https://biglwa.com'}={})=>{
 const req=new Request('https://worker.test'+path,{
  method,headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{})
 });
 return handler(req,env);
};
let passed=0;
const check=async (name,fn)=>{await fn();passed++;console.log('PASS '+name)};
const videoUrl='https://www.youtube.com/watch?v=dQw4w9WgXcQ';
await check('source URLs accept real YouTube videos, refuse channel playlists and spoofing',async()=>{
 assert.equal(videoId(videoUrl),'dQw4w9WgXcQ');
 assert.equal(videoId('https://youtu.be/dQw4w9WgXcQ'),'dQw4w9WgXcQ');
 assert.equal(videoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'),'dQw4w9WgXcQ');
 assert.equal(videoId('https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ'),'');
 assert.equal(videoId('http://www.youtube.com/watch?v=dQw4w9WgXcQ'),'');
 assert.equal(videoId('https://www.youtube.com/@channel'),'');
});
await check('schedule remains empty until approval',async()=>{
 const response=await call('/stream/programming');
 assert.equal(response.status,200);
 assert.equal((await response.json()).items.length,0);
});
await check('anonymous visitor cannot submit or read private submissions',async()=>{
 assert.equal((await call('/stream/requests',{method:'POST',body:{title:'A new show',youtubeUrl:videoUrl,category:'lwa-tv',rights:'my-video'}})).status,401);
 assert.equal((await call('/stream/requests')).status,401);
});
await check('wrong-origin submission is refused',async()=>{
 assert.equal((await call('/stream/requests',{origin:'https://evil.example',token:'owner-token'})).status,403);
});
await check('verified creator requests LWA TV programming',async()=>{
 const res=await call('/stream/requests',{method:'POST',token:'owner-token',body:{
  title:'Cultural conversation from UCLA',youtubeUrl:videoUrl,creditedCreator:'A creator',
  category:'lwa-tv',rights:'my-video',note:'On campus life',timePreference:'Friday evening'
 }});
 assert.equal(res.status,201);
 const result=await res.json();assert.equal(result.status,'pending');assert.ok(result.id);
 requests.push(result);
});
await check('other account cannot read creator requests',async()=>{
 const owner=await call('/stream/requests',{token:'owner-token'}),other=await call('/stream/requests',{token:'other-token'});
 assert.equal((await owner.json()).items.length,1);
 assert.equal((await other.json()).items.length,0);
});
await check('invalid and unknown external video links are rejected',async()=>{
 const x=await call('/stream/requests',{method:'POST',token:'owner-token',body:{title:'Fake',youtubeUrl:'https://www.tiktok.com/@somebody/video/4',category:'podcast',rights:'nomination'}});
 assert.equal(x.status,400);
});
await check('regular creator cannot read editorial moderation queue',async()=>{
 assert.equal((await call('/stream/editorial',{token:'owner-token'})).status,403);
});
await check('moderator can review pending submission',async()=>{
 const result=await call('/stream/editorial',{token:'editor-token'});
 assert.equal(result.status,200);
 const entries=(await result.json()).items;
 assert.equal(entries.length,1);assert.equal(entries[0].status,'pending');
});
await check('moderator approval schedules a show and shows public video without exposing owner',async()=>{
 const scheduledAt=new Date(Date.now()+48*3600000).toISOString();
 const res=await call('/stream/editorial',{method:'POST',token:'editor-token',body:{uid:'creator-one',id:requests[0].id,decision:'approved',scheduledAt}});
 assert.equal(res.status,200);
 const publicResponse=await call('/stream/programming');
 const item=(await publicResponse.json()).items[0];
 assert.equal(item.videoId,'dQw4w9WgXcQ');
 assert.equal(item.category,'lwa-tv');
 assert.equal(item.scheduledAt,scheduledAt);
 assert.ok(!('uid' in item));assert.ok(!('note' in item));assert.ok(!('rights' in item));
});
await check('unapproved nominations never appear in public schedule',async()=>{
 const res=await call('/stream/requests',{method:'POST',token:'other-token',body:{title:'A nomination for community TV',youtubeUrl:'https://youtu.be/dQw4w9WgXcQ',category:'podcast',rights:'nomination'}});
 assert.equal(res.status,201);
 assert.equal((await (await call('/stream/programming')).json()).items.length,1);
});
await check('submissions are disabled by default until the programming feature launches',async()=>{
 env.STREAM_REQUESTS_ENABLED='false';
 const health=await call('/stream/health');
 assert.equal(health.status,200);
 assert.equal((await health.json()).requests,false);
 const disabled=await call('/stream/requests',{method:'POST',token:'owner-token',
  body:{title:'New episode',youtubeUrl:videoUrl,category:'lwa-tv',rights:'my-video'}});
 assert.equal(disabled.status,403);
 assert.match((await disabled.json()).error,/future release/i);
 env.STREAM_REQUESTS_ENABLED='true'; // Existing editorial workflow remains regression-tested.
});
await check('Stream keeps Radio, TV and Live plus Sqwidz, with Ballroom under TV',async()=>{
 assert.ok(stream.includes("['podcast','lwa radio'"));
 assert.ok(stream.includes("['lwa-tv','lwa tv'"));
 assert.ok(stream.includes("['live','live'"));
 assert.ok(!stream.includes("['ballroom-cctv','ballroom / cctv'"));
 const mount=stream.slice(stream.indexOf(' function mount(host){'),stream.indexOf(' function jumpNow()'));
 assert.ok(mount.includes('streamShuffleAgain'));
 assert.ok(mount.includes('stream-future'));
 assert.ok(!mount.includes('streamRequestForm'));
 assert.ok(!mount.includes('data-stream-scroll-request'));
 assert.ok(!stream.includes('awaiting the next live program'));
 assert.ok(pages.includes('feedStreamExplore'));
 assert.ok(!pages.includes('feedStreamRequest'));
});
await check('only the active channel is rendered, and standby stage sits above rotation',async()=>{
 const mount=stream.slice(stream.indexOf(' function mount(host){'),stream.indexOf(' function jumpNow()'));
 assert.ok(mount.indexOf('id="streamPlayerStage"')>=0);
 assert.ok(mount.indexOf('id="streamPlayerStage"')<mount.indexOf('<section class="stream-guide"'));
 assert.ok(stream.includes("categories.filter(cat=>cat[0]===state.category).map("));
 assert.ok(stream.includes('data-stream-tab'));
 assert.ok(stream.includes("paintCategories();renderGrid();renderCategory()"),'Render channel content before populating its new discovery picker');
 assert.ok(style.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));
});
await check('Ballroom sources remain credited but channel-only URLs never masquerade as playable TV',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const api=win.BigLWAStreamGuide;
 const archive=api.ballroom;
 assert.ok(archive.length>=5);
 assert.ok(archive.some(x=>x.id==='ballroom-throwbacks'&&x.url.includes('@BALLROOMTHROWBACKS')));
 assert.ok(archive.some(x=>x.id==='open-to-all'&&x.url.includes('@opentoallent')));
 assert.ok(archive.some(x=>x.url==='https://artsandculture.google.com/project/ballroom'));
 assert.ok(archive.every(x=>x.url.startsWith('https://')));
 const schedule=api.getDailyGuide('2026-10-14');
 const row=schedule.find(x=>x.category==='lwa-tv');
 assert.ok(row);assert.equal(row.slots.length,24);
 assert.ok(row.slots.every(x=>!archive.some(y=>y.id===x.id)),'channel-only Ballroom destinations must not be shown as playable programs');
 assert.ok(stream.includes("category:'lwa-tv'"));
 assert.ok(stream.includes('Ballroom / CCTV remains within LWA TV'));
 assert.ok(style.includes('.stream-slot.is-ballroom'));
 assert.ok(style.includes('.stream-source-slot.is-ballroom'));
});
await check('date-based shuffle is deterministic, changes by date, and manual shuffle works',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const app=win.BigLWAStreamGuide;
 const a=app.getDailyGuide('2026-10-13');
 const same=app.getDailyGuide('2026-10-13');
 const b=app.getDailyGuide('2026-10-14');
 const again=app.getDailyGuide('2026-10-13',1);
 const serial=value=>JSON.stringify(value);
 assert.equal(serial(a),serial(same),'same date must have stable rotation');
 assert.notEqual(serial(a),serial(b),'the next date should rearrange channels');
 assert.notEqual(serial(a),serial(again),'manual shuffle should change selection order');
 assert.equal(a.length,4,'Radio, TV, Live and Sqwidz each have their own channel');
 assert.ok(a.every(x=>x.slots.length===24));
 assert.ok(stream.includes("state.shuffleOffset++;renderGrid();renderFeaturedSlots()"));
});
await check('LWA Radio offers only direct in-site audio stations',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const guide=win.BigLWAStreamGuide.getDailyGuide('2026-10-13').find(x=>x.category==='podcast').slots;
 const radio=guide.filter(x=>x.kind==='station');
 const audio=guide.filter(x=>x.kind==='feature');
 assert.equal(radio.length,24);
 assert.equal(new Set(radio.map(x=>x.index)).size,9);
 assert.equal(audio.length,0,'external-only podcasts are not falsely labelled as playable radio');
 assert.ok(guide.every(x=>x.title&&x.subtitle&&x.status==='▶ PLAY IN BIG LWA'));
});
await check('UCLA Radio restored with official HTTPS MP3 and all sixteen schools remain searchable',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const guide=win.BigLWAStreamGuide.getDailyGuide('2026-10-13').find(row=>row.category==='podcast').slots;
 assert.ok(guide.some(item=>item.title==='UCLA Radio'),'UCLA Radio must be scheduled');
 assert.ok(stream.includes("0:'https://live.uclaradio.com/listen/ucla_radio/radio.mp3'"),'UCLA source is direct MP3 audio');
 assert.ok(stream.includes("7:'https://kzsu-streams.stanford.edu/kzsu-1-128.mp3'"),'Stanford uses an audio endpoint');
 assert.ok(stream.includes("11:'https://floyd.wcbn.org:8443/wcbn-hi.mp3'"),'Michigan uses a live HTTPS MP3');
 assert.ok(stream.includes("6:'https://stream.rcast.net/263501'"),'KSJS source uses HTTPS relay');
 assert.ok(stream.includes("const selected=stations.map((station,index)=>({station,index}))"),'all station records remain in directory');
 assert.ok(stream.includes("class=\"stream-station is-pending\""),'unresolved streams offer source lookup and station info');
 assert.ok(stream.includes("class=\"stream-station is-ready\""),'verified streams have a Play control');
 assert.ok(stream.includes("all 16 campus stations"),'radio directory remains complete');
});
await check('creator rotation uses authentic channel URLs and no hypothetical placeholders',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const catalog=win.BigLWAStreamGuide.featured;
 const names=['Tea Spill','Life With Olan','Larray','Quenlin Blackwell','Jacksepticeye',
  'Dream','iHasCupquake','Alissa Violet','Steyuh','Markiplier','CoryxKenshin','Cartoon Network'];
 for(const title of names)assert.ok(catalog.some(x=>x.title===title),'Missing creator '+title);
 const olandria=catalog.find(x=>x.id==='olandria');
 const tea=catalog.find(x=>x.id==='teaspill');
 assert.equal(olandria.channelUrl,'https://www.youtube.com/@X_Olan/videos');
 assert.equal(olandria.videoId,'lx1UP1nLMQw');
 assert.equal(tea.channelUrl,'https://www.youtube.com/@TeaSpill/videos');
 assert.equal(tea.videoId,'Qz5VZPMhw8Q');
 assert.ok(catalog.every(x=>x.url?.startsWith('https://')));
 assert.ok(!catalog.some(x=>/under review|channel link under|creator requested|suggested programming/i.test(x.source+' '+x.subtitle)));
 assert.ok(!catalog.some(x=>x.id==='mrsinformation'||x.id==='teaspill-request'||x.id==='olandria-request'));
 const tv=win.BigLWAStreamGuide.getDailyGuide('2026-10-13').find(x=>x.category==='lwa-tv').slots;
 assert.equal(tv.length,24);
 assert.ok(tv.every(x=>x.kind==='feature'));
 const allIds=new Set(tv.map(x=>x.id));
 // Live-only broadcasts need a fresh positive provider check before they can
 // enter the guide; channel-only URLs are never playable TV programs.
 const guideEligible=source=>source.id!=='dream'&&!source.chatEligible&&source.provider!=='twitch'&&(source.section||'entertainment')==='entertainment';
 for(const source of catalog.filter(x=>x.category==='lwa-tv'&&guideEligible(x)&&(x.videoId||x.provider==='archive-video')))
  assert.ok(allIds.has(source.id),'TV guide missing a playable clip: '+source.title);
 for(const source of catalog.filter(x=>x.category==='lwa-tv'&&(!guideEligible(x)||!x.videoId&&x.provider!=='archive-video')))
  assert.ok(!allIds.has(source.id),'Unverified live broadcast or channel link shown as a video: '+source.title);
});
await check('radio mixtapes link to actual Soulection releases',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const catalog=win.BigLWAStreamGuide.featured;
 const links=['https://soulection.lnk.to/RadioMixtape001','https://soulection.lnk.to/UNTITLED',
  'https://soulection.lnk.to/NeptunesTribute','https://radio.soulection.com/'];
 for(const link of links)assert.ok(catalog.some(x=>x.url===link),'missing real mixtape or radio page '+link);
});
await check('Live guide mixes embeddable YouTube sources and real Twitch channels',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const catalog=win.BigLWAStreamGuide.twitch;
 for(const name of ['hasanabi','pokimane','qtcinderella','kaicenat','fuslie'])
  assert.ok(catalog.some(x=>x.twitchChannel===name),'Missing Twitch channel '+name);
 assert.ok(catalog.every(x=>x.url==='https://www.twitch.tv/'+x.twitchChannel));
 const live=win.BigLWAStreamGuide.getDailyGuide('2026-10-13').find(x=>x.category==='live').slots;
 assert.equal(live.length,24);
 assert.ok(live.some(x=>x.kind==='twitch'&&x.status.includes('UNVERIFIED')),'Twitch channels stay visibly unverified in the live rotation');
 assert.ok(live.some(x=>x.kind==='feature'&&x.status.includes('YOUTUBE')));
 assert.ok(live.filter(x=>x.kind==='twitch').every(x=>catalog.some(y=>y.id===x.id)));
 assert.ok(stream.includes("id:'lofi-girl-live'"));
 assert.ok(stream.includes("id:'asmr-rain'"));
 assert.ok(!stream.includes("id:'weather-fox'"),'FOX Weather must be removed');
 assert.ok(!stream.includes("id:'frequencies-528'"));assert.ok(live.some(x=>x.id==='handpan-432'));assert.ok(live.some(x=>x.id==='rain-field'));
 assert.ok(stream.includes('https://player.twitch.tv/?channel='));
 assert.ok(stream.includes('if(changing||!state.selected)tuneCurrent()'),'switching channels tunes the current pick');
 assert.ok(stream.includes("encodeURIComponent(window.location.hostname)"),'Twitch embed must pass the actual parent domain');
 assert.ok(stream.includes('autoplay=false&muted=true'));
 assert.ok(stream.includes("if(button.matches('[data-stream-twitch]'))"));
 assert.ok(!stream.includes('data-stream-concept'));
});
await check('curated Stream remains distinct from genuine approved programs',async()=>{
 assert.ok(stream.includes("const pick=show?null:(guidePick(key,hour)"));
 assert.ok(stream.includes("show?'APPROVED / PROGRAMMED':pick.status"));
 assert.ok(stream.includes('not an assertion of live broadcasts'));
 assert.ok(style.includes('.stream-slot.is-curated'));
 assert.ok(style.includes('.stream-slot.is-twitch'));
 assert.ok(style.includes('.stream-slot.is-booked'));
});
await check('every discovery link leads directly to a secure original provider',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const a=win.BigLWAStreamGuide;
 const links=[
  ...a.stations.map(x=>x.url),
  ...a.featured.map(x=>x.url),
  ...a.twitch.map(x=>x.url)
 ];
 assert.equal(links.length,16+a.featured.length+a.twitch.length);
 for(const url of links) {
  const parsed=new URL(url);
  assert.equal(parsed.protocol,'https:');
  assert.ok(['youtube.com','www.youtube.com','twitch.tv','www.twitch.tv','linktr.ee',
   'soulection.lnk.to','radio.soulection.com','podcasts.apple.com','archive.org',
   'uclaradio.com','kalx.berkeley.edu','kdvs.org','kcsbweb.as.ucsb.edu',
   'kzsc.org','kcr.sdsu.edu','ksjs.org','kzsu.stanford.edu','kvrx.org','radiok.org',
   'wsum.org','wcbn.org','wvfs.fsu.edu','wuog.org','kwva.uoregon.edu','kpsu.org']
   .includes(parsed.hostname),'unknown or fabricated host '+parsed.hostname);
 }
});
await check('Stream shares the same Studio header and page width as other widgets',async()=>{
 const moduleHeader=pages.includes("else if(key==='stream'){body.innerHTML=heading('stream')+");
 assert.ok(moduleHeader,'Stream must use the same heading() component as the other widgets');
 assert.ok(pages.includes("const heading = (key, extra='')"),'the common Studio heading still exists');
 assert.ok(pages.includes('.module-shell{max-width:1720px'),'shared Studio container width must remain 1720px');
 assert.ok(!style.includes('.module-workspace[data-module-key="stream"] .module-shell{max-width:1320px}'),
  'Stream must not override global Studio width with a narrower cap');
 assert.ok(style.includes('.biglwa-stream{width:100%;min-width:0;max-width:none}'));
 const mount=stream.slice(stream.indexOf(' function mount(host){'),stream.indexOf(' function jumpNow()'));
 assert.ok(mount.includes('class="stream-nav"'),'Stream retains a compact channel selector');
 assert.ok(mount.includes('class="stream-channels" role="tablist"'),'all Stream channels remain navigable');
 assert.ok(!mount.includes('class="stream-mast"'),'duplicate hero header must be removed');
 assert.ok(!mount.includes('class="stream-testcard"'),'extra testcard masthead must be removed');
 assert.ok(!mount.includes('<h1>stream'),'Stream should use the shared H1 from heading()');
 assert.ok(mount.includes('stream-guide'),'retro TV guide remains intact');
 assert.ok(mount.includes('streamMonitor'),'TV player remains intact');
 assert.ok(mount.includes('streamShuffleAgain'),'daily shuffle stays available');
 assert.ok(style.includes('.stream-nav-meta'),'compact nav matches shared Studio geometry');
});
await check('frontend script versions and future features are intentional',async()=>{
 assert.ok(index.includes('stream-guide.js?v='));
 assert.ok(index.includes('stream-guide.css?v='));
 assert.ok(index.includes('module-pages.js?v='));
 assert.ok(style.includes('.stream-shuffle-button'));
 assert.ok(style.includes('.stream-future'));
 assert.ok(style.includes('.stream-player-footer'));
 assert.ok(worker.includes("env.STREAM_REQUESTS_ENABLED!=='true'"));
 assert.ok(!stream.includes('request a time slot</h2>'));
});
console.log(passed+' Stream integration checks passed');

await check('in-site playback uses source streams and YouTube embeds',async()=>{
 assert.ok(stream.includes('https://kzscfms1-geckohost.radioca.st/kzschigh'));
 assert.ok(stream.includes('const audio=mediaPortal?.querySelector(\'#streamRadioAudio\')'));
 assert.ok(stream.includes('playRadio(audio,mediaPortal.querySelector(\'[data-radio-play]\'))'));
 assert.ok(stream.includes('autoplay=1&playsinline=1'));
 assert.ok(stream.includes("id:'lofi-girl-tv'"));
 assert.ok(style.includes('.stream-radio-play'));
});

await check('TV includes the existing five Betty Boop episodes, without FOX, and opens current guide pick',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const betty=win.BigLWAStreamGuide.featured.find(x=>x.id==='betty-boop-classics');
 assert.ok(betty&&betty.provider==='archive-video');
 assert.equal(betty.episodes.length,5);
 assert.ok(betty.episodes.every(ep=>ep[1].startsWith('https://archive.org/download/BettyBoopCartoons/')));
 assert.ok(!stream.includes('choose a channel'));
 assert.ok(stream.includes('tuneCurrent();'));
 assert.ok(stream.includes("const pick=guidePick(state.category,hour);"));
 assert.ok(stream.includes('changeArchiveEpisode((active+1)%source.episodes.length)'));
 assert.ok(stream.includes('data-stream-episode'));
 assert.ok(style.includes('.stream-episode-choice'));
});

await check('Studio preview preserves a single mounted Stream media instance',async()=>{
 assert.ok(stream.includes('mediaTarget.moveBefore(portal,null)')&&stream.includes('else mediaTarget.appendChild(portal)'),'media portal is attached to its visible player frame');
 assert.ok(stream.includes("if(!persistentPlayback&&!restoreLastPlayed())tuneCurrent()"),'reopening Stream must not recreate a playing iframe');
 assert.ok(stream.includes("targetMedia(root.querySelector('#streamMonitor'))"),'reopening Stream retargets the existing player');
 assert.ok(stream.includes("function parkInStudio()"),'Stream exposes a parking transition');
 assert.ok(stream.includes("portal.classList.toggle('is-studio-preview',studioTarget===mediaTarget)"),'Studio shows an actual media player');
 assert.ok(stream.includes('mediaPortal.addEventListener(\'click\',onClick)'),'Studio player controls remain interactive');
 assert.ok(stream.includes('playbackKey=()=>accountUid()?LAST_PLAYED_KEY+accountUid():\'\''),'last source keyed per account');
 assert.ok(pages.includes("window.BigLWAStreamGuide?.parkInStudio?.()"),'module navigation parks the player before clearing DOM');
 assert.ok(style.includes('.biglwa-persistent-stream-player'),'portal player is styled for both screens');
 assert.ok(index.includes('ui-coherence.js?v='));
});

await check('Daily Discovery thumbnails and arrows live inside the monitor, never a large directory',async()=>{
 const win={};vm.runInNewContext(stream,streamVmContext(win));
 const guide=win.BigLWAStreamGuide.getDailyGuide('2026-10-14');
 const tv=guide.find(row=>row.category==='lwa-tv').slots;
 assert.ok(tv.every(slot=>slot.kind==='feature'));
 assert.ok(!stream.includes('id="streamFeaturedSlots"'),'old block directory must be gone');
 assert.ok(stream.includes("root.querySelector('#streamDiscoveryPicker')"),'picker belongs to right channel panel');
 assert.ok(stream.includes('id="streamDiscoveryPicker" class="stream-discovery-picker"'),'right channel description owns the picker');
 assert.ok(stream.includes("Math.min(3,queue.length)"),'display up to three discoveries at a time');
 assert.ok(stream.includes('direction*3'),'arrows advance by a full three-item group');
 assert.ok(!stream.includes("panel=portal.querySelector('#streamDiscoveryPicker')"),'picker must never cover the left video');
 assert.ok(stream.includes('data-discovery-prev'));
 assert.ok(stream.includes('data-discovery-next'));
 assert.ok(stream.includes('data-discovery-play'));
 assert.ok(stream.includes('https://i.ytimg.com/vi/'),'TV thumbnails use actual video IDs');
 assert.ok(stream.includes('https://archive.org/services/img/BettyBoopCartoons'),'Betty Boop has preview art');
 assert.ok(stream.includes("const queue=discoveryItems();"),'picker uses only playable discovery items');
 assert.ok(style.includes('.stream-channel-copy .stream-discovery-picker'),'right-hand gallery has real styles');
 assert.ok(style.includes('.stream-discovery-select img'),'thumbnail is visible');
});

await check('Studio player is contained inside its card and cannot float over the search bar',async()=>{
 assert.ok(stream.includes("mediaPortal.style.cssText='position:absolute;inset:0;"),'player starts as a local layer');
 assert.ok(stream.includes("portal.style.position='absolute'"),'player is card-local on every navigation');
 assert.ok(stream.includes("portal.style.transform='none'"),'player does not chase scrolling with transforms');
 assert.ok(stream.includes("portal.parentElement!==mediaTarget"),'player is moved into its real frame');
 assert.ok(!stream.includes("position:fixed;z-index:420"),'no high stacking fixed portal');
 assert.ok(!stream.includes("new ResizeObserver(scheduleMediaPosition)"),'no geometry feedback loop');
 assert.ok(!stream.includes("window.addEventListener?.('scroll',scheduleMediaPosition"),'no per-scroll repositioning');
 assert.ok(style.includes(".biglwa-stream .stream-monitor{position:relative!important"),'full Stream monitor clips the portal');
 assert.ok(style.includes("#studioApp #stream .stream-screen.stream-preview-active{position:relative!important"),'Studio player is contained');
 assert.ok(style.includes('transform:none!important;will-change:auto!important'),'remove old composited layer wobble');
 assert.ok(!stream.includes("portal.querySelector('#streamDiscoveryPicker')"),'discovery does not cover player');
 assert.ok(stream.includes('if(event.currentTarget===root&&mediaPortal?.contains(event.target))return;'),'nested radio controls never trigger twice');
});

await check('public live status fails closed without provider credentials',async()=>{const res=await call('/stream/live-status');assert.equal(res.status,200);const data=await res.json();assert.deepEqual(data.live,[]);assert.ok(data.expiresAt>data.checkedAt);});

await check('Stream provider search fails closed without credentials and requires an account',async()=>{
 assert.equal((await call('/stream/search?q=rain')).status,401);
 const response=await call('/stream/search?q=rain',{token:'owner-token'});
 assert.equal(response.status,200);assert.deepEqual((await response.json()).items,[]);
});
await check('AI content reports are pending human review and not public',async()=>{
 const body={id:'video:abc',source:'youtube',url:videoUrl,reason:'suspected-ai'};
 assert.equal((await call('/stream/content-report',{method:'POST',body})).status,401);
 assert.equal((await call('/stream/content-report',{method:'POST',token:'owner-token',body})).status,200);
 assert.equal((await call('/stream/content-report',{token:'other-token'})).status,403);
 const list=await (await call('/stream/content-report',{token:'editor-token'})).json();
 assert.equal(list.items[0].status,'pending');assert.equal(list.items[0].reason,'suspected-ai');
});
await check('official channel IDs, open video search, and optional flag publication are wired',async()=>{
 assert.match(worker,/channelId:channel/);
 assert.match(worker,/actualStartTime/);
 assert.match(stream,/authRequest\('search\?q='/);
 assert.match(stream,/searchVideos\(query\)/);
 assert.match(stream,/Flag suspected AI/);
 const directory=readFileSync(new URL('./firebase-directory.js',import.meta.url),'utf8');
 assert.match(directory,/representing:privateMode\?deleteField\(\):cleanFlags/);
 const begin=directory.indexOf('const cleanFlags='),end=directory.indexOf('\nasync function syncAccountProfile',begin);
 const flags=vm.runInNewContext(directory.slice(begin,end)+';cleanFlags');
 assert.equal(flags('🇭🇹 words 🏳️‍🌈 🇭🇹 🇺🇸'),'🇭🇹 🏳️‍🌈 🇺🇸');
});
await check('visual search preserves exact Hz, source thumbnail and creator diversity',async()=>{
 const a=stream.indexOf(' function searchThumbnail'),b=stream.indexOf(' function mountStreamSearch',a);
 const api=vm.runInNewContext(stream.slice(a,b)+';({searchThumbnail,frequencyMatch,diverseSearch})',{URL});
 assert.equal(api.searchThumbnail({videoId:'9QneqUhCVtU'}),'https://i.ytimg.com/vi/9QneqUhCVtU/hqdefault.jpg');
 assert.equal(api.searchThumbnail({thumbnail:'https://example.com/fake.jpg'}),'');
 assert.equal(api.frequencyMatch({title:'528 Hz'},'432 Hz'),false);
 assert.equal(api.frequencyMatch({title:'432 Hz handpan'},'432 hz'),true);
 const result=api.diverseSearch([{videoId:'aaaaaaaaaaa',title:'Rain',creator:'A'},{videoId:'bbbbbbbbbbb',title:'Rain',creator:'A'},{videoId:'ccccccccccc',title:'Rain',creator:'B'},{videoId:'ddddddddddd',title:'AI-generated Rain',creator:'C'}],'rain');
 assert.deepEqual(Array.from(result,x=>x.videoId),['aaaaaaaaaaa','ccccccccccc','bbbbbbbbbbb']);
 assert.match(stream,/stream-search-card/);assert.match(stream,/showSource\(\{\.\.\.item,category:state.category/);
 assert.match(style,/\.stream-search-art img/);
});

await check('search results never navigate away; public ballroom video references have playable IDs',async()=>{
 const a=stream.indexOf(' function playableSearchSource'),b=stream.indexOf(' function mountStreamSearch',a);
 const playable=vm.runInNewContext(stream.slice(a,b)+';playableSearchSource',{audioStreams:{0:'https://example.com/audio.mp3'}});
 assert.equal(playable({provider:'youtube',url:'https://www.youtube.com/@BALLROOMTHROWBACKS/videos'}),false);
 assert.equal(playable({provider:'youtube',videoId:'9jJpM03lo3M'}),true);
 assert.equal(playable({index:0}),true);assert.equal(playable({index:1}),false);
 assert.equal(playable({provider:'twitch',twitchChannel:'creator',live:false}),false);
 const start=stream.indexOf('const ballroomVideos=['),end=stream.indexOf('const youtubeLive=[',start);
 const videos=vm.runInNewContext(stream.slice(start,end)+';ballroomVideos');
 assert.equal(videos.length,3);assert(videos.every(playable));
 const search=stream.slice(b,stream.indexOf(' const wlaOpenFilms=',b));
 assert(!search.includes('window.open('));assert.match(search,/items.filter\(playableSearchSource\)/);
 assert.match(stream,/source.searchResult\?'':mediaTag\('youtube'/);
});
