import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {File,resolveObjectURL} from 'node:buffer';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const src=read('lwazi-link-tools-20261114.js'),css=read('lwazi-link-tools-20261114.css');
function setup(responseFor,sponsor){
 const nodes=[];
 class Node{
  constructor(type){this.type=type;this.children=[];this.events={};this.style={};this.dataset={};this.attrs={};this.hidden=false;this.textContent='';this.isConnected=true;nodes.push(this);}
  append(...args){this.children.push(...args)}
  replaceChildren(...args){this.children=args}
  setAttribute(name,value){this.attrs[name]=String(value)}
  addEventListener(name,fn){this.events[name]=fn}
  click(){this.clicked=true;return this.events.click?.()}
  remove(){this.isConnected=false}
  removeAttribute(name){delete this.attrs[name]}
  getContext(){return null}
  load(){}
 }
 const doc={createElement:name=>new Node(name),body:new Node('body')};
 const url=new URL('https://biglwa.com/studio');
 const calls=[];
 const context={window:{BigLWAAds:sponsor},document:doc,location:url,console,URL,URLSearchParams,
  Blob,File,AbortController,TypeError,Date,Math,Number,encodeURIComponent,decodeURIComponent,
  setTimeout:(fn,ms)=>{const timer=setTimeout(fn,ms);timer.unref();return timer},clearTimeout,
  fetch:async(address,options)=>{
   calls.push({url:String(address),method:options?.method||'GET'});
   return responseFor(String(address),options?.method||'GET');
  }};
 vm.runInNewContext(src,context,{timeout:2000});
 return {api:context.window.BigLWALinkTools,nodes,calls,doc,window:context.window};
}
const response=(type='video/mp4',body)=>({
 ok:true,status:200,
 headers:{get:key=>(key.toLowerCase()==='content-type'?type:key.toLowerCase()==='content-length'?'3145728':null)},
 json:async()=>body||{}
});
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('only HTTP(S) links enter inspector; protected platform pages are not arbitrary files',()=>{
 const {api}=setup(()=>response());
 assert.equal(api.parse('what is free adobe'),null);
 assert.equal(api.parse('javascript:alert(1)'),null);
 assert.equal(api.parse('http://example.org/watch.mp4'),null);
 assert.equal(api.parse('https://user:pass@example.com/clip.mp4'),null);
 assert.equal(api.parse('Download https://biglwa.com/media/clip.mp4!').href,'https://biglwa.com/media/clip.mp4');
 assert.equal(api.classify(new URL('https://www.youtube.com/watch?v=123')).kind,'stream');
 assert.equal(api.classify(new URL('https://tiktok.com/@creator/video/123')).kind,'stream');
 assert.equal(api.classify(new URL('https://biglwa.com/video.mp4')).kind,'video');
 assert.equal(api.classify(new URL('https://biglwa.com/a.pdf')).kind,'document');
 assert.equal(api.classify(new URL('https://biglwa.com/c.media.json')).kind,'manifest');
 assert.equal(api.classify(new URL('https://biglwa.com/invalid%ZZ.mp4')).kind,'video');
});

test('direct first-party videos expose actual original, resolution probe, preview and file info',async()=>{
 const {api,calls,doc}=setup(()=>response());
 const panel=doc.createElement('aside');
 assert.equal(api.renderForQuery(panel,'download https://biglwa.com/media/film.mp4'),true);
 await tick();
 const card=panel.children[0];
 assert.equal(card.attrs['aria-label'],'L’wazi link and download options');
 const controls=card.children.find(x=>x.className==='bl-link-actions');
 assert(controls.children.some(x=>x.download==='film.mp4'&&x.href==='https://biglwa.com/media/film.mp4'));
 assert(controls.children.some(x=>x.textContent==='Check video resolution'));
 assert(controls.children.some(x=>x.textContent==='Preview video'));
 assert(controls.children.some(x=>x.textContent==='File details (.json)'));
 assert.equal(calls[0].method,'HEAD');
 assert(controls.children.every(x=>!/1080p|4K/.test(x.textContent)),'No invented quality selector');
 const videoPreview=controls.children.find(x=>x.textContent==='Preview video');
 videoPreview.click();
 const preview=card.children.find(x=>x.className==='bl-link-preview');
 assert.equal(preview.hidden,false);
 assert.equal(preview.children[0].type,'video');
 assert.equal(preview.children[0].controls,true);
});

test('external streaming pages receive open/save actions but no download or video scraping',async()=>{
 const {api,doc,calls}=setup(()=>{throw Error('Unexpected fetch')});
 const panel=doc.createElement('aside');
 assert(api.renderForQuery(panel,'https://www.youtube.com/watch?v=123456789ab'));
 await tick();
 const card=panel.children[0],controls=card.children.find(x=>x.className==='bl-link-actions');
 assert.deepEqual(calls.map(c=>new URL(c.url).pathname),['/oembed'],'Only public title metadata is requested');
 assert(controls.children.some(x=>x.textContent.includes('Play in Stream')));
 assert(controls.children.every(x=>!x.download),'External sites never receive HTML download attribute');
 assert(!controls.children.some(x=>/Check video resolution|Download 4K/.test(x.textContent)));
 assert.match(card.children.find(x=>x.className==='bl-link-verdict').textContent,/YouTube · play in Stream/);
});

test('same-origin quality manifest exposes only verified available video renditions, highest first',async()=>{
 const {api,doc,calls}=setup((url,method)=>{
  if(method==='GET')return response('application/json',{variants:[
   {height:1080,url:'/media/clip-1080.mp4'},
   {height:2160,url:'/media/clip-4k.mp4'},
   {height:720,url:'https://malicious.example/thirdparty.mp4'},
   {height:4320,url:'/private/no.mp4'}
  ]});
  if(url.includes('/private/no.mp4'))return response('text/html');
  return response(url.endsWith('.media.json')?'application/json':'video/mp4');
 });
 const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://biglwa.com/media/clip.media.json');
 for(let i=0;i<10;i++)await tick();
 const card=panel.children[0],variants=card.children.find(x=>x.className==='bl-link-variants');
 assert.equal(variants.children.length,2,'Only actual accessible same-origin video files are offered');
 assert.match(variants.children[0].textContent,/Download 4K/);
 assert.match(variants.children[1].textContent,/Download 1080p/);
 assert(variants.children.every(x=>x.download&&x.href.startsWith('https://biglwa.com/')));
 assert(!calls.some(call=>call.url.includes('malicious.example')),'No external manifest calls');
});

test('search entry intercepts pasted links before general AI/results and preserves query search',()=>{
 const search=read('user-search-results.js');
 assert.match(search,/window\.BigLWALinkTools\?\.renderForQuery\(current,clean\)\)return;/);
 assert.match(search,/var historyId=isFileLink\?null:/,'Pasted signed links must not enter stored search history');
 assert.match(search,/var mathResult=window\.BigLWAMath\?\.solve\(clean\)\|\|null;/);
 assert.match(css,/body\.night-mode #bl-studio-search-results \.bl-link-inspector/);
 assert.match(css,/body\.dark-mode #bl-studio-search-results \.bl-link-inspector/);
 assert.match(css,/\.bl-link-preview\[hidden\]\{display:none!important\}/);
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  assert.match(html,/lwazi-link-tools-20261114\.js\?v=20261114-link-inspector-v1/,path);
  assert.match(html,/lwazi-link-tools-20261114\.css\?v=20261114-link-inspector-v1/,path);
  assert(html.indexOf('lwazi-link-tools-20261114.js')<html.indexOf('user-search-results.js'),path+' loads inspector first');
 }
});

test('direct video download saves actual bytes, not a reference, and sponsor failure is non-blocking',async()=>{
 const bytes=Uint8Array.from([0,0,0,16,102,116,121,112,109,112,52,50,0,0,0,0]);
 let adCalls=0;
 const {api,doc,calls}=setup((url,method)=>new Response(method==='HEAD'?null:bytes,{headers:{'Content-Type':'video/mp4','Content-Length':String(bytes.length),'Content-Disposition':'attachment; filename="owned-clip.mp4"'}}),{createDownloadCard(){adCalls++;throw Error('no inventory')}});
 const panel=doc.createElement('aside');api.renderForQuery(panel,'https://biglwa.com/clip');
 await tick();
 const card=panel.children[0],controls=card.children.find(x=>x.className==='bl-link-actions');
 await controls.children.find(x=>x.textContent==='Download file').click();
 const ready=card.children.find(x=>x.className.includes('bl-link-ready'));
 assert.equal(ready.download,'owned-clip.mp4');assert(ready.clicked);
 assert.deepEqual(new Uint8Array(await resolveObjectURL(ready.href).arrayBuffer()),bytes);
 assert.equal(adCalls,1);assert(calls.some(x=>x.method==='GET'));
 URL.revokeObjectURL(ready.href);
});
test('ordinary extensionless file still downloads if HEAD is rejected',async()=>{
 const {api,doc}=setup((url,method)=>method==='HEAD'?new Response(null,{status:405}):new Response('plain text data',{headers:{'Content-Type':'text/plain','Content-Disposition':"attachment; filename*=UTF-8''my%20notes.txt"}}));
 const panel=doc.createElement('aside');api.renderForQuery(panel,'https://files.example/download?id=42');
 await tick();
 const card=panel.children[0],controls=card.children.find(x=>x.className==='bl-link-actions');
 await controls.children.find(x=>x.textContent==='Download file').click();
 const ready=card.children.find(x=>x.className.includes('bl-link-ready'));
 assert.equal(ready.download,'my notes.txt');assert.equal(await resolveObjectURL(ready.href).text(),'plain text data');
 URL.revokeObjectURL(ready.href);
});
test('HTML responses and blocked cross-origin requests are not fake downloads',async()=>{
 for(const result of ['html','blocked']){
  const {api,doc}=setup(()=>{if(result==='blocked')throw new TypeError('Failed to fetch');return new Response('<html>sign in</html>',{headers:{'Content-Type':'text/html'}})});
  const panel=doc.createElement('aside');api.renderForQuery(panel,'https://files.example/example.mp4');
  const card=panel.children[0],controls=card.children.find(x=>x.className==='bl-link-actions');
  await controls.children.find(x=>x.textContent==='Download file').click();
  assert.equal(card.children.find(x=>x.className.includes('bl-link-ready')).hidden,true);
  assert.match(card.children.find(x=>x.className==='bl-link-verdict').textContent,/webpage|cross-origin/);
  assert(controls.children.some(x=>x.href==='https://files.example/example.mp4'));
 }
});
test('Workshop does not silently skip a missing link module and the ad adapter is disabled',()=>{
 const workshop=read('tools-studio.js'),ads=read('ads-privacy-config-20261123.js');
 assert.match(workshop,/await import\('\/lwazi-link-tools-20261114\.js/);
 assert.match(workshop,/if\(!window\.BigLWALinkTools\.renderForQuery\(downloads/);
 assert.match(workshop,/name="url" type="text" inputmode="url"/);
 assert.match(ads,/downloadCampaign=null/);assert.match(ads,/createDownloadCard/);
 assert(src.indexOf('const pending=fetch(target.href')<src.indexOf('showSponsor();'));
});

test('registered Super 8 source resolves playlist and short URL to real hosted MP4, not a playback page',async()=>{
 const {api,doc,calls}=setup(()=>response());
 const url='https://www.youtube.com/watch?v=y5-VFRw_uMQ&list=PLabc&index=40';
 assert.equal(api.resolveMedia(url).kind,'video');
 assert.equal(api.resolveMedia('https://youtu.be/y5-VFRw_uMQ').url,api.resolveMedia(url).url);
 assert.equal(api.resolveMedia('https://example.com/watch?v=y5-VFRw_uMQ'),null);
 const panel=doc.createElement('aside');api.renderForQuery(panel,url,{inline:true});await tick();
 const card=panel.children[0],actions=card.children.find(x=>x.className==='bl-link-actions');
 assert(actions.children.some(x=>x.textContent==='Download video'));
 assert(actions.children.some(x=>x.download&&x.href.endsWith('.mp4')));
 assert(calls.every(x=>x.url.startsWith('https://biglwa.com/')));
});

test('SoundCloud pasted share link resolves official metadata, playback and creator-controlled download options',async()=>{
 const {api,doc,calls}=setup(()=>response('application/json',{provider_name:'SoundCloud',title:'Purple x Swimming Pools by Uli',html:'<script>unsafe()</script>'}));
 const panel=doc.createElement('aside');
 const raw='https://soundcloud.com/uli-16870135/purple-x-swimming-pools-tiktok?si=abc&utm_source=clipboard&utm_medium=text&utm_campaign=social_sharing';
 assert.equal(api.renderForQuery(panel,raw),true);await tick();
 const card=panel.children[0],controls=card.children.find(x=>x.className==='bl-link-actions'),preview=card.children.find(x=>x.className==='bl-link-preview');
 const metadata=calls.filter(c=>c.url.startsWith('https://soundcloud.com/oembed'));
 assert.equal(metadata.length,1);const endpoint=new URL(metadata[0].url);
 assert.equal(endpoint.origin,'https://soundcloud.com');assert.equal(endpoint.pathname,'/oembed');
 assert.equal(endpoint.searchParams.get('url'),raw.split('?')[0]);
 const heading=card.children[0].children[0].children[1];
 assert.equal(heading.textContent,'Purple x Swimming Pools by Uli');
 assert.equal(preview.hidden,false);assert.equal(preview.children[0].type,'iframe');
 const embed=new URL(preview.children[0].src);
 assert.equal(embed.origin,'https://w.soundcloud.com');assert.equal(embed.searchParams.get('download'),'true');
 assert(controls.children.some(x=>x.textContent==='Download MP3'&&!x.disabled));
 assert(controls.children.some(x=>x.textContent==='Use direct file URL'));
 assert(!controls.children.some(x=>x.textContent==='Download original'));
 assert(!controls.children.some(x=>/Open original platform|creator download options/.test(x.textContent)));
 assert(!controls.children.some(x=>x.download));
 assert.equal(api.classify(new URL('https://on.soundcloud.com/abcd')).kind,'stream');
 assert.equal(api.soundcloudSource(new URL('https://soundcloud.com.evil.example/x/y')),null);
 assert.equal(api.soundcloudSource(new URL('https://soundcloud.com/a/b?secret_token=keep&si=remove')).searchParams.get('secret_token'),'keep');
});
test('SoundCloud metadata failure retains official player without claiming a file exists',async()=>{
 const {api,doc}=setup(()=>{throw Error('Unavailable')});const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://on.soundcloud.com/abc',{inline:true});await tick();
 const card=panel.children[0];
 assert.match(card.children.find(x=>x.className==='bl-link-verdict').textContent,/no downloadable file supplied/i);
 assert.equal(card.children.find(x=>x.className==='bl-link-preview').hidden,false);
});

test('opt-in auto-save transfers a direct file once and does not fetch streaming pages',async()=>{
 const bytes=new Uint8Array([0,0,0,16,102,116,121,112,109,112,52,50]);
 const {api,doc,calls}=setup((url,method)=>new Response(method==='HEAD'?null:bytes,{headers:{'Content-Type':'video/mp4','Content-Length':String(bytes.length)}}));
 const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://biglwa.com/media/clip.mp4',{inline:true,autoSave:true,preferredFormat:'original'});
 for(let i=0;i<10;i++)await tick();
 assert.equal(calls.filter(x=>x.method==='GET').length,1);
 const ready=panel.children[0].children.find(x=>x.className.includes('bl-link-ready'));
 assert.equal(ready.download,'clip.mp4');assert.equal(ready.clicked,true);
 URL.revokeObjectURL(ready.href);
 const stream=setup(()=>{throw Error('unexpected request')});
 stream.api.renderForQuery(stream.doc.createElement('aside'),'https://www.youtube.com/watch?v=123456789ab',{inline:true,autoSave:true});
 await tick();assert.equal(stream.calls.length,0);
});

test('widget metadata fills SoundCloud title and related YouTube result opens in Stream',async()=>{
 const {api,doc,window}=setup(()=>{throw Error('oEmbed unavailable')});
 const events={},opened=[];
 const widget={bind(name,fn){events[name]=fn},getCurrentSound(cb){cb({title:'Purple x Swimming Pools',downloadable:false,artwork_url:'https://i1.sndcdn.com/artworks-test.jpg'})}};
 const Widget=()=>widget;Widget.Events={READY:'ready',PLAY:'play'};
 window.SC={Widget};
 window.openBIGLWAModule=key=>opened.push(key);
 window.BigLWAStreamGuide={searchDiscoveryVideos:async q=>[{videoId:'123456789ab',title:q+' · related'}],openLinkedVideo:(id)=>{opened.push(id);return true}};
 const panel=doc.createElement('aside');api.renderForQuery(panel,'https://soundcloud.com/artist/purple-x-swimming-pools');
 await tick();await tick();
 const card=panel.children[0],related=card.children.find(x=>x.className==='bl-link-related');
 assert.equal(card.children[0].children[0].children[1].textContent,'Purple x Swimming Pools');
 assert.equal(related.hidden,false);
 const tile=related.children[1].children[0];tile.children[1].children[2].click();
 assert.deepEqual(opened,['stream','123456789ab']);
 assert(card.className.includes('bl-provider-soundcloud'));
});

test('media search normalizes title and ranks likely mashups ahead of partial matches',()=>{
 const {api}=setup(()=>response());
 const queries=api.musicQueries('purple x swimming pools (drank)','des');
 assert.equal(queries[0],'purple x swimming pools (drank)');
 assert(queries.includes('purple x swimming pools'));
 const ranked=api.rankMusicVideos([{videoId:'123456789ab',title:'Swimming Pools (Drank)',durationSeconds:232},{videoId:'abcdefghijk',title:'purple x swimming pools (drank) but make it full vers',durationSeconds:219},{videoId:'zzzzzzzzzzz',title:'Unrelated video'}],'purple x swimming pools (drank)',218);
 assert.equal(ranked[0].videoId,'abcdefghijk');assert(!ranked.some(x=>x.videoId==='zzzzzzzzzzz'));
});

test('URL title searches YouTube before oEmbed and retries alternate queries after empty results',async()=>{
 const {api,doc,window}=setup(()=>{throw Error('oEmbed unavailable')});
 const queries=[];window.BigLWAStreamGuide={searchMusicVideos:async q=>{queries.push(q);return {available:false,rows:queries.length===1?[]:[{videoId:'123456789ab',title:'Purple x Swimming Pools',creator:'Example'}]}}};
 const panel=doc.createElement('aside');api.renderForQuery(panel,'https://soundcloud.com/artist/purple-x-swimming-pools');await tick();await tick();
 assert(queries.length>=2);assert.equal(queries[0],'purple x swimming pools artist');assert(queries.includes('purple x swimming pools'));assert.equal(panel.children[0].children.find(x=>x.className==='bl-link-related').children[1].children.length,1);
});

for(const downloadable of [true,false])test('SoundCloud MP3 button checks the linked track before requesting a file, downloadable='+downloadable,async()=>{
 const original='https://api.soundcloud.com/tracks/123/download';
 const {api,doc,window,nodes,calls}=setup(url=>url===original
  ?new Response(Uint8Array.of(73,68,51,1),{headers:{'Content-Type':'audio/mpeg'}})
  :response('application/json',{}));
 window.SC={Widget:Object.assign(()=>({bind(){},getCurrentSound(cb){
  cb({title:'Sample',downloadable,download_url:original});
 }}),{Events:{READY:'ready',PLAY:'play'}})};
 const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://soundcloud.com/sample/track?in=private-playlist');
 await tick();
 const controls=panel.children[0].children.find(x=>x.className==='bl-link-actions');
 const download=controls.children.find(x=>x.textContent==='Download MP3');
 if(downloadable)await download.click();
 else assert(!download,'No download button when SoundCloud has explicitly disabled it');
 assert.equal(calls.some(c=>c.url===original),downloadable);
 assert(!calls.some(c=>c.url.includes('private-playlist')));
 assert(!nodes.some(x=>x.type==='file'&&x.clicked));
 if(downloadable)assert(nodes.some(x=>x.clicked&&x.download==='Sample.mp3'));
 else{
  assert(controls.children.some(x=>x.textContent==='Use direct file URL'));
  assert(controls.children.some(x=>x.textContent==='Choose file to convert'));
 }
});

test('Prelow share link offers the official video when live search is offline, then closes search on playback',async()=>{
 const {api,doc,window}=setup(()=>response('application/json',{title:'Mistakes Like This by Prelow',author_name:'Prelow'}));
 const actions=[],queries=[];
 window.BigLWAStreamGuide={searchMusicVideos:async q=>{queries.push(q);throw Error('Offline')},openLinkedVideo(id){actions.push(id);return true}};
 window.openBIGLWAModule=key=>actions.push(key);window.__biglwaUserCardsClose=()=>actions.push('closed');
 const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://soundcloud.com/prelow/mistakes-like-this?in=playlist&si=abc');
 await tick();
 const card=panel.children[0],header=card.children[0].children[0];
 assert.equal(header.children[1].textContent,'Mistakes Like This');
 assert.match(header.children[0].textContent,/Prelow/);
 assert(queries.some(q=>/mistakes like this prelow/i.test(q)));
 const reel=card.children.find(n=>n.className==='bl-link-related').children[1];
 assert.equal(reel.children.length,2);
 const button=reel.children[0].children[1].children[2];
 assert.match(button.textContent,/Watch free in Stream/);await button.click();
 assert.deepEqual(actions,['stream','AdyAeGk0stM','closed']);
});

test('catalog fallback validates the artist, track and YouTube host independently of Prelow',async()=>{
 const {api,window}=setup(()=>response('application/json',{track:[
  {strTrack:'Yellow',strArtist:'Another singer',strMusicVid:'https://youtu.be/abcdefghijk'},
  {strTrack:'Yellow',strArtist:'Coldplay',strMusicVid:'https://youtube.com.example/watch?v=abcdefghijk'},
  {strTrack:'Yellow',strArtist:'Coldplay',strMusicVid:'https://www.youtube.com/watch?v=yKNxeF4KMsY'}
 ]}));
 window.BigLWAStreamGuide={searchMusicVideos:async()=>({available:false,rows:[]})};
 const result=await api.findMusic('Yellow','Coldplay',0,()=>true);
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].videoId,'yKNxeF4KMsY');
});
test('private tracks never trigger music catalog or YouTube searches',async()=>{
 const {api,window,calls,doc}=setup(()=>response('application/json',{title:'Private song',author_name:'Artist'}));
 let searches=0;window.BigLWAStreamGuide={searchMusicVideos:async()=>{searches++}};
 api.renderForQuery(doc.createElement('aside'),'https://soundcloud.com/artist/track/s-Private');
 await tick();assert.equal(searches,0);assert(!calls.some(c=>c.url.includes('theaudiodb')));
});
test('public service shortcuts are labeled external and never receive the pasted URL automatically',async()=>{
 for(const [href,name] of [['https://open.spotify.com/track/123','SpotMate'],['https://music.amazon.com/tracks/xyz','Amazon Music Converter'],['https://www.youtube.com/watch?v=123456789ab','YTMP3'],['https://soundcloud.com/prelow/mistakes-like-this','SongVerter']]){
  const {api,doc,calls}=setup(()=>response('application/json',{}));
  const panel=doc.createElement('aside');api.renderForQuery(panel,href);await tick();
  const link=panel.children[0].children.find(x=>x.className==='bl-link-actions').children.find(x=>x.textContent==='Open '+name+' ↗');
  assert.equal(link.target,'_blank');assert.equal(new URL(link.href).search,'');assert(!calls.some(c=>c.url.startsWith(link.href)));
  assert.equal(api.classify(new URL(href)).kind,'stream');
  assert.equal(api.converterFor(new URL('https://open.spotify.com.example.org/track/a')),null);
  assert.equal(api.converterFor(new URL('https://soundcloud.com/a/b/s-Private')),null);
 }
});
test('file share paths preserve access parameters and never rewrite unrelated hosts',()=>{
 const {api}=setup(()=>response());
 const share=x=>api.publicShare(new URL(x)).href;
 assert.equal(share('https://www.dropbox.com/scl/fi/a/b.mp3?rlkey=xyz&dl=0'),'https://www.dropbox.com/scl/fi/a/b.mp3?rlkey=xyz&dl=1');
 assert.equal(share('https://github.com/example/music/blob/main/voice.wav'),'https://raw.githubusercontent.com/example/music/main/voice.wav');
 assert.equal(share('https://example.com/a?dl=0'),'https://example.com/a?dl=0');
});

test('Atlantis share uses the official recording in Stream even if provider search is empty',async()=>{
 const {api,window,doc}=setup(()=>response('application/json',{title:'Bridgit Mendler - Atlantis feat. Kaiydo',author_name:'Bridgit Mendler'}));
 const found=[],queries=[],played=[];
 window.BigLWAStreamGuide={searchMusicVideos:async q=>{queries.push(q);return {available:true,rows:[]}},offerMusicMatch:r=>found.push(r),openLinkedVideo:id=>{played.push(id);return true}};
 window.openBIGLWAModule=k=>played.push(k);
 const panel=doc.createElement('aside');
 api.renderForQuery(panel,'https://soundcloud.com/bridgitmendler/bridgit-mendler-atlantis-feat-kaiydo');
 await tick();await tick();
 assert(queries.includes('Atlantis Bridgit Mendler'));
 assert.equal(found.at(-1).videoId,'JK8VoVqLXeY');
 const tile=panel.children[0].children.find(x=>x.className==='bl-link-related').children[1].children[0];
 await tile.children[1].children[2].click();assert.deepEqual(played,['stream','JK8VoVqLXeY']);
});
test('artist prefix and featured credits are parsed for uncatalogued recordings',async()=>{
 const {api,window}=setup(()=>response('application/json',{}));const queries=[];
 window.BigLWAStreamGuide={searchMusicVideos:async q=>{queries.push(q);return {available:true,rows:[
  {title:'Ocean Eyes karaoke',videoId:'123456789ab'},{title:'Ocean Eyes (Official Video)',creator:'Artist Name',videoId:'abcdefghijk'}
 ]}}};
 const result=await api.findMusic('Artist Name – Ocean Eyes (feat. Guest)','Artist Name',0,()=>true);
 assert.equal(queries[0],'Ocean Eyes Artist Name');assert.equal(result.rows[0].videoId,'abcdefghijk');
});
