/* BIG LWA L'wazi · explicit file/link inspector.
 * Own/public direct files only: no DRM bypass, streaming extraction, or false
 * resolution options. Files are not uploaded. The browser owns every download.
 */
(function(){
 'use strict';
 if(window.BigLWALinkTools)return;
 const FILE_TYPES={
  mp4:'video',webm:'video',mov:'video',m4v:'video',ogv:'video',
  mp3:'audio',m4a:'audio',wav:'audio',flac:'audio',ogg:'audio',aac:'audio',
  png:'image',jpg:'image',jpeg:'image',gif:'image',webp:'image',avif:'image',svg:'image',
  pdf:'document',doc:'document',docx:'document',ppt:'document',pptx:'document',
  xls:'document',xlsx:'document',txt:'document',csv:'document',epub:'document',
  zip:'archive',rar:'archive','7z':'archive',gz:'archive',tar:'archive',json:'document',webmjson:'document',
  heic:'image',heif:'image',bmp:'image',tiff:'image',mkv:'video',avi:'video',mpeg:'video',
  opus:'audio',aiff:'audio',odt:'document',ods:'document',rtf:'document',ics:'document',
  ttf:'file',otf:'file',woff:'file',woff2:'file',bin:'file',apk:'file'
 };
 const STREAMING=/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be|tiktok\.com|vimeo\.com|instagram\.com|facebook\.com|soundcloud\.com|spotify\.com|twitter\.com|x\.com|dailymotion\.com|twitch\.tv|streamable\.com)$/i;
 const MAX_MANIFEST=8;
 // Resolve provider identity before download capability. Never infer file rights
 // from a playable stream or send a pasted URL to an untrusted converter.
 function soundcloudSource(u){
  if(!u||u.protocol!=='https:'||u.port||u.username||u.password||!['soundcloud.com','www.soundcloud.com','m.soundcloud.com','on.soundcloud.com','soundcloud.app.goo.gl'].includes(u.hostname.toLowerCase()))return null;
  const clean=new URL(u.href);
  for(const key of [...clean.searchParams.keys()])if(/^utm_/i.test(key)||/^(si|ref|referrer|in)$/i.test(key))clean.searchParams.delete(key);
  clean.hash='';
  return clean;
 }
 function privateSoundcloudLink(url){
  if(!url)return false;
  try{return url.searchParams.has('secret_token')||decodeURIComponent(url.pathname).split('/').filter(Boolean).slice(2).some(part=>/^s-[a-z0-9]+$/i.test(part))}
  catch{return true}
 }
 function soundcloudEmbed(u){
  const player=new URL('https://w.soundcloud.com/player/');
  player.searchParams.set('url',u.href);player.searchParams.set('auto_play','false');player.searchParams.set('show_artwork','true');player.searchParams.set('download','true');
  return player.href;
 }
 // Source pages may resolve to a separately available, explicitly registered file.
 // This is not a streaming-platform extractor; only named first-party resources.
 const publishedVideoSources=Object.freeze({
  'y5-VFRw_uMQ':{path:'/super-8mm-film-effect-free-overlays-2160-ytshorts.savetube.me.mp4',title:'Super 8mm Film Effect free overlays'}
 });
 function resolveMedia(input){
  const u=typeof input==='string'?parse(input):input;if(!u)return null;
  const host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');
  const id=host==='youtu.be'?u.pathname.split('/')[1]:host==='youtube.com'?(u.pathname.startsWith('/shorts/')?u.pathname.split('/')[2]:u.searchParams.get('v')):'';
  const published=id&&Object.prototype.hasOwnProperty.call(publishedVideoSources,id)?publishedVideoSources[id]:null;
  if(published)return {url:new URL(published.path,location.origin).href,kind:'video',title:published.title};
  const linked=window.__biglwaFeed?.linkedMedia?.(u.href);
  return linked&&parse(linked.url)?linked:null;
 }

 const classify=(url,mime)=>{
  let path=url.pathname;
  try{path=decodeURIComponent(path)}catch{}
  const extension=(path.match(/\.([a-z0-9]{2,8})$/i)||[])[1]?.toLowerCase()||'';
  if(soundcloudSource(url)||STREAMING.test(url.hostname)||['m3u8','mpd'].includes(extension))return {kind:'stream',extension};
  if(/\.media\.json$/i.test(path))return {kind:'manifest',extension:'json'};
  const type=String(mime||'').split(';')[0].trim().toLowerCase();
  if(/^(?:text\/html|application\/xhtml\+xml)$/.test(type))return {kind:'link',extension};
  const kind=type.startsWith('video/')?'video':type.startsWith('audio/')?'audio':
   type.startsWith('image/')?'image':type==='application/pdf'?'document':
   type&&/^(?:application\/|text\/|font\/)/.test(type)?(FILE_TYPES[extension]||'file'):
   FILE_TYPES[extension]||'link';
  return {kind,extension};
 };
 function parse(text){
  const raw=String(text||'').trim();
  // Links embedded in a search sentence are accepted, but a URL must be
  // explicitly present: never turn ordinary search keywords into downloads.
  const match=raw.match(/https?:\/\/[^\s<>"']{3,8192}/i)||raw.match(/^(?:www\.)[a-z0-9.-]+(?:\/[^\s<>"']*)?$/i);
  if(!match)return null;
  let candidate=match[0];
  // Preserve signed URLs and query values exactly when pasted by themselves.
  if(raw!==candidate)candidate=candidate.replace(/[.,;!?)}\]]+$/,'');
  let url;
  try{url=new URL(/^www\./i.test(candidate)?'https://'+candidate:candidate);}catch{return null}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
  if(url.protocol!=='https:'&&url.hostname!=='localhost')return null;
  if(url.href.length>8192)return null;
  return url;
 }
 function tag(name,cls,label){
  const element=document.createElement(name);
  if(cls)element.className=cls;
  if(label!==undefined)element.textContent=label;
  return element;
 }
 function downloadable(name,content,type){
  const blob=content instanceof Blob?content:new Blob([content],{type:type||'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=tag('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 const basename=url=>{
  let name=url.pathname.split('/').pop()||'resource';
  try{name=decodeURIComponent(name)}catch{}
  return name.replace(/[^a-z0-9._ -]/gi,'_').slice(0,100)||'resource';
 };
 const safeName=value=>String(value||'').replace(/[\\/\x00-\x1f\x7f<>:"|?*]/g,'_').replace(/^\.+/,'').trim().slice(0,180)||'download';
 function responseName(response,url,fallback){
  const disposition=response.headers.get('Content-Disposition')||'';
  const extended=disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)?.[1];
  if(extended){try{return safeName(decodeURIComponent(extended.trim()))}catch{}}
  const plain=disposition.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);
  if(plain)return safeName(plain[1]||plain[2]);
  let name=safeName(fallback||basename(url));
  const mime=(response.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
  const ext={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/ogg':'ogg','image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf','application/zip':'zip','application/json':'json','text/plain':'txt','text/csv':'csv'}[mime];
  if(ext&&!/\.[a-z0-9]{1,8}$/i.test(name))name+='.'+ext;
  return name;
 }
 function originalLink(url,kind,filename){
  const a=tag('a','bl-link-action',kind==='stream'?'Open original platform ↗':kind==='link'?'Open page ↗':
   url.origin===location.origin?'Download original':'Open file / use browser Save As ↗');
  a.href=url.href;
  if(url.origin===location.origin&&!['stream','link'].includes(kind))a.download=filename;
  else {a.target='_blank';a.rel='noopener noreferrer'}
  return a;
 }
 function youtubeId(u){
  if(!u||u.protocol!=='https:'||u.port)return '';
  const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);
  const id=host==='youtu.be'?parts[0]:['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)?u.pathname==='/watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(parts[0])?parts[1]:'':'';
  return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';
 }
 let widgetLoader;
 function soundWidget(){
  if(window.SC?.Widget)return Promise.resolve(window.SC.Widget);
  if(!document.head)return Promise.reject(Error('Player API unavailable'));
  if(!widgetLoader)widgetLoader=new Promise((resolve,reject)=>{
   const script=tag('script');script.src='https://w.soundcloud.com/player/api.js';script.async=true;
   const timer=setTimeout(()=>{script.remove();reject(Error('Player API timed out'))},8000);
   script.onload=()=>{clearTimeout(timer);window.SC?.Widget?resolve(window.SC.Widget):reject(Error('Player API unavailable'))};
   script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('Player API unavailable'))};document.head.append(script);
  }).catch(error=>{widgetLoader=null;throw error});
  return widgetLoader;
 }
 function songQuery(u){try{return decodeURIComponent(u.pathname.split('/').filter(Boolean).at(-1)||'').replace(/[-_]+/g,' ').trim().slice(0,120)}catch{return ''}}
 function providerArt(value){
  try{const u=new URL(String(value||''));return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^(?:[a-z0-9-]+\.)*sndcdn\.com$/i.test(u.hostname)?u.href:''}catch{return ''}
 }

 function musicQueries(title,artist='',description=''){
  const clean=String(title||'').trim().slice(0,120);
  const simple=clean.replace(/\s*\([^)]*\)/g,' ').replace(/\s*\[[^\]]*\]/g,' ').replace(/\b(?:tiktok version|full version|sped up|slowed down|audio only)\b/gi,' ').replace(/\s+/g,' ').trim();
  const hints=String(description||'').match(/\b(?:feat(?:uring)?\.?|ft\.?|by|artist:)\s+([^\n,;]{2,45})/i)?.[1]?.trim()||'';
  return [...new Set([clean,artist&&simple+' '+String(artist).slice(0,35),simple,hints&&simple+' '+hints,simple&&simple+' audio',simple&&simple+' mashup'].filter(x=>x&&x.length>=2).map(x=>x.slice(0,120)))].slice(0,5);
 }
 function rankMusicVideos(rows,title,duration,artist=''){
  const norm=x=>String(x||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const tokens=x=>[...new Set(norm(x).split(' ').filter(w=>w.length>1&&!['the','and','official','audio','video','version','full'].includes(w)))];
  const wanted=tokens(title),base=norm(title),seen=new Set();
  return rows.filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.videoId||'')&&x.title&&!seen.has(x.videoId)&&seen.add(x.videoId)).map(row=>{
   const name=norm(row.title),words=new Set(tokens(row.title)),coverage=wanted.filter(w=>words.has(w)).length/Math.max(1,wanted.length);
   let score=coverage*70+(name.includes(base)?24:0);
   if(/\b(?:x|mashup|remix)\b/i.test(title)&&/\b(?:x|mashup|remix)\b/i.test(row.title))score+=10;
   if(artist&&norm(artist)&&norm(row.creator+' '+row.title).includes(norm(artist)))score+=18;
   if(/official (?:music )?video/i.test(row.title))score+=5;
   const seconds=Number(row.durationSeconds);
   if(duration>0&&seconds>0)score+=Math.max(0,18-Math.abs(seconds-duration)/2);
   if(/\b(?:reaction|tutorial|karaoke|instrumental)\b/i.test(row.title)&&!/\b(?:reaction|tutorial|karaoke|instrumental)\b/i.test(title))score-=25;
   return {...row,matchScore:score,coverage};
  }).filter(x=>x.coverage>=.4&&x.matchScore>=28).sort((a,b)=>b.matchScore-a.matchScore).slice(0,5);
 }

 // Artist-confirmed links also work while the live search service is unavailable.
 const musicCatalog=[
  {creator:'Prelow',track:'Mistakes Like This',title:'Prelow - Mistakes Like This (Official Video)',videoId:'AdyAeGk0stM'},
  {creator:'Prelow',track:'Mistakes Like This',title:'Mistakes Like This · Prelow (Audio)',videoId:'eqivIQXAFHc'}
 ];
 const musicKey=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const sameTrack=(a,b)=>musicKey(a)!==''&&musicKey(a)===musicKey(b);
 function trackInfo(title,artist){
  artist=String(artist||'').trim().slice(0,70);
  title=String(title||'').trim();
  const suffix=' by '+artist;
  if(artist&&title.toLowerCase().endsWith(suffix.toLowerCase()))title=title.slice(0,-suffix.length).trim();
  return {title:title.slice(0,120),artist};
 }
 async function catalogVideos(title,artist){
  if(!artist||!title)return [];
  const known=musicCatalog.filter(x=>sameTrack(x.creator,artist)&&sameTrack(x.track,title));
  if(known.length)return known;
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),3500);
  try{
   const url='https://www.theaudiodb.com/api/v1/json/123/searchtrack.php?'+new URLSearchParams({s:artist,t:title});
   const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal});
   if(!res.ok)return [];
   const data=await res.json(),matches=[];
   for(const row of (data.track||[]).slice(0,12)){
    if(!sameTrack(row.strArtist,artist)||!sameTrack(row.strTrack,title))continue;
    const videoId=youtubeId(parse(row.strMusicVid));
    if(videoId)matches.push({videoId,title:row.strArtist+' – '+row.strTrack,creator:row.strArtist});
   }
   return matches;
  }catch{return []}finally{clearTimeout(timer)}
 }
 const pendingMusic=new Map();
 function lookupMusic(query,discovery=false){
  const key=(discovery?'general:':'music:')+query.toLowerCase();
  if(pendingMusic.has(key))return pendingMusic.get(key);
  const job=(async()=>{
   let timer;
   try{
    for(let i=0;i<30&&!window.BigLWAStreamGuide;i++)await new Promise(resolve=>setTimeout(resolve,100));
    const api=window.BigLWAStreamGuide;
    const request=!discovery&&api?.searchMusicVideos?api.searchMusicVideos(query):api?.searchDiscoveryVideos?.(query);
    const response=await Promise.race([request,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5500)})]);
    const rows=Array.isArray(response)?response:response?.rows;
    return {rows:Array.isArray(rows)?rows:[],available:!!(response?.available||rows?.length)};
   }catch{return {rows:[],available:false}}finally{clearTimeout(timer)}
  })().finally(()=>pendingMusic.delete(key));
  pendingMusic.set(key,job);return job;
 }
 async function findMusic(title,artist,duration,valid,description=''){
  const queries=musicQueries(title,artist,description);
  const first=artist&&!musicKey(title).includes(musicKey(artist))?(title+' '+artist).slice(0,120):queries[0];
  const results=[];let available=false;
  const ranked=()=>rankMusicVideos(results,title,duration,artist);
  const strong=()=>ranked().some(x=>x.matchScore>=86&&(!artist||musicKey(x.creator+' '+x.title).includes(musicKey(artist))));
  const collect=async(query,discovery=false)=>{
   const response=await lookupMusic(query,discovery);
   results.push(...response.rows);available=available||response.available;
  };
  if(!first||!valid())return {rows:[],available};
  const live=collect(first),catalog=catalogVideos(title,artist).then(rows=>results.push(...rows));
  await Promise.race([live,catalog]);
  if(!strong()&&valid())await Promise.all([live,catalog]);
  if(!strong()&&valid()){
   const next=queries.find(query=>query!==first);
   const backup=window.BigLWAStreamGuide?.searchMusicVideos&&window.BigLWAStreamGuide?.searchDiscoveryVideos;
   await Promise.all([next&&collect(next),backup&&collect(first,true)]);
  }
  return {rows:ranked(),available};
 }
 let openingVideo=0;
 async function watchInStream(id,title,inline=false){
  if(!/^[A-Za-z0-9_-]{11}$/.test(id))return false;
  const ticket=++openingVideo;
  let opened=false;
  for(let i=0;i<40&&ticket===openingVideo;i++){
   const api=window.BigLWAStreamGuide;
   if(api?.openLinkedVideo&&typeof window.openBIGLWAModule==='function'){
    if(!opened){window.openBIGLWAModule('stream');opened=true}
    if(api.openLinkedVideo(id,title)){
     if(!inline)window.__biglwaUserCardsClose?.();
     document.getElementById?.('streamMonitor')?.scrollIntoView?.({block:'center'});
     return true;
    }
    const workspace=document.getElementById?.('moduleWorkspace');
    if(workspace?.dataset.moduleKey&&workspace.dataset.moduleKey!=='stream')return false;
   }
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  return false;
 }

 // Compare only the short list already matched by title, artist and duration.
 async function artworkMatches(matches,artwork){
  const cover=providerArt(artwork);
  if(!cover||matches.length<2||typeof createImageBitmap!=='function')return matches;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),1200);
  async function sample(url){
   let bitmap;
   try{
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok)return null;
    bitmap=await createImageBitmap(await response.blob());
    const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
    const ctx=canvas.getContext('2d');
    const side=Math.min(bitmap.width,bitmap.height);
    ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,8,8);
    return ctx.getImageData(0,0,8,8).data;
   }catch{return null}finally{bitmap?.close()}
  }
  try{
   const reference=await sample(cover);
   if(!reference)return matches;
   const ranked=await Promise.all(matches.map(async row=>{
    const pixels=await sample('https://i.ytimg.com/vi/'+row.videoId+'/mqdefault.jpg');
    let difference=0;
    if(pixels)for(let i=0;i<pixels.length;i+=4)for(let channel=0;channel<3;channel++)
     difference+=Math.abs(reference[i+channel]-pixels[i+channel]);
    const bonus=pixels?Math.max(0,1-difference/(64*3*45))*8:0;
    return {row,order:row.matchScore+bonus};
   }));
   return ranked.sort((a,b)=>b.order-a.order).map(item=>item.row);
  }finally{clearTimeout(timeout)}
 }

 function renderForQuery(panel,raw,options={}){
  let url=parse(raw);
  if(!url)return false;
  const supplied=url,linked=resolveMedia(url),soundcloud=soundcloudSource(url),yt=youtubeId(url);
  if(linked&&parse(linked.url))url=parse(linked.url);
  const {kind:detected,extension}=classify(url),initial=linked?.kind||detected;
  let kind=initial,videoHeight=0,videoWidth=0;
  const compact=Boolean(options.inline);
  const card=tag('section','bl-link-inspector');
  card.setAttribute('aria-label','L’wazi link and download options');
  if(compact)card.className+=' bl-link-compact';
  if(soundcloud)card.className+=' bl-provider-soundcloud';else if(yt)card.className+=' bl-provider-youtube';
  const head=tag('div','bl-link-inspector-head');
  const title=tag('div');
  const heading=tag('h2','',linked?.title||(soundcloud?(songQuery(soundcloud)||'SoundCloud track'):yt?'YouTube video':'Convert and download')); title.append(tag('span','bl-link-eyebrow',soundcloud?'L’wazi · SoundCloud':yt?'L’wazi · YouTube':'L’wazi · Link detected'),heading);
  const close=tag('button','bl-link-close','×');
  close.type='button';close.setAttribute('aria-label','Close link inspector');
  close.addEventListener('click',()=>{
   activeTransfer?.abort();releaseReady();for(const media of preview.querySelectorAll?.('video,audio')||[]){media.pause();media.removeAttribute('src');media.load?.()}
   if(!options.inline)window.__biglwaUserCardsClose?.();
   if(card.isConnected)card.remove();
  });
  head.append(title,close);card.append(head);
  const source=tag('p','bl-link-source',soundcloud?.href||supplied.href);card.append(source);
  const verdict=tag('p','bl-link-verdict','Checking the kind of content this link points to…');
  verdict.setAttribute('role','status');card.append(verdict);
  const controls=tag('div','bl-link-actions');card.append(controls);
  const variants=tag('div','bl-link-variants');card.append(variants);
  const preview=tag('div','bl-link-preview');preview.hidden=true;card.append(preview);
  const note=tag('p','bl-link-note');
  note.textContent=soundcloud||yt?'':'Use files you have permission to save.';if(soundcloud||yt)note.hidden=true;
  card.append(note);
  panel.replaceChildren(card);
  let filename=basename(url);
  const sameOrigin=url.origin===location.origin;
  let activeTransfer=null,readyURL='',autoStarted=false,downloadButton=null,localSelected=false,localFormat='',soundDownload=null,relatedGeneration=0,relatedKey='',widgetMetadataSeen=false;
  let soundPlayer=null,checkingSound=false,soundBlocked=false;
  const autoSave=()=>{if(options.mediaOnly&&!['audio','video'].includes(kind))return;if(!options.autoSave||autoStarted||activeTransfer||!card.isConnected||!downloadButton)return;autoStarted=true;downloadButton.click()};
  const ready=tag('a','bl-link-action bl-link-ready','Save downloaded file');ready.hidden=true;
  card.append(ready);
  const releaseReady=()=>{if(readyURL)URL.revokeObjectURL(readyURL);readyURL='';ready.hidden=true;ready.removeAttribute('href')};
  const offerReady=file=>{releaseReady();readyURL=URL.createObjectURL(file);ready.href=readyURL;ready.download=file.name;ready.hidden=false;ready.textContent='Save '+file.name;ready.click()};
  const sponsor=tag('div','bl-link-sponsor');sponsor.hidden=true;card.append(sponsor);
  const showSponsor=()=>{try{const ad=window.BigLWAAds?.createDownloadCard?.();if(ad){sponsor.replaceChildren(ad);sponsor.hidden=false}}catch{}};
  const transferStatus=tag('div','bl-link-transfer');transferStatus.hidden=true;card.insertBefore?.(transferStatus,preview);
  if(!card.insertBefore)card.append(transferStatus);
  const progress=tag('progress','bl-link-progress');progress.max=100;progress.setAttribute('aria-label','Download progress');
  const cancel=tag('button','bl-link-action','Cancel transfer');cancel.type='button';cancel.addEventListener('click',()=>activeTransfer?.abort());transferStatus.append(progress,cancel);

  const add=(name,fn)=>{
   const button=tag('button','bl-link-action',name);button.type='button';
   button.addEventListener('click',fn);controls.append(button);return button;
  };
  const saveReference=()=>downloadable(filename+'.link.txt',supplied.href+'\n');
  const saveDetails=()=>downloadable(filename+'.info.json',JSON.stringify({
   source:url.href,type:kind,file:filename,checkedAt:new Date().toISOString(),
   note:'No conversion, download rights or unverified quality options implied.'
  },null,2),'application/json');
  const previewMedia=()=>{
   const element=document.createElement(kind==='video'?'video':kind==='audio'?'audio':'img');
   element.src=url.href;
   if(kind==='image'){
    element.alt='Image preview from supplied link';element.loading='lazy';
   }else{
    element.controls=true;element.preload='metadata';
    if(kind==='video'){element.playsInline=true;element.addEventListener('loadedmetadata',()=>{if(!card.isConnected)return;const changed=videoHeight!==element.videoHeight;videoHeight=element.videoHeight;videoWidth=element.videoWidth;if(changed&&!activeTransfer)setControls()})}
   }
   preview.replaceChildren(element);preview.hidden=false;
  };
  // Both toolbar and Workshop use this same provider result and local converter.
  const localAudio=tag('input','bl-search-file-input');localAudio.type='file';localAudio.accept='audio/*,video/*,image/*,.mp3,.wav,.flac,.m4a,.ogg,.aiff,.opus,.mp4,.mov,.webm,.mkv,.avi,.png,.jpg,.jpeg,.webp';localAudio.hidden=true;card.append(localAudio);
  const alternate=tag('div','bl-link-alternate');alternate.hidden=true;
  const alternateField=tag('input','bl-link-action');alternateField.type='url';alternateField.placeholder='https://…/media.mp4';alternateField.setAttribute('aria-label','Direct media file URL');
  const alternateGo=tag('button','bl-link-action',soundcloud?'Convert & download':'Load file');alternateGo.type='button';
  alternateGo.addEventListener('click',()=>{
   const next=parse(alternateField.value);
   if(!next||classify(next).kind==='stream'){verdict.textContent='Paste the original file URL rather than a playback page.';return;}
   activeTransfer?.abort();releaseReady();
   const targetKind=classify(next).kind;
   const preferredFormat=targetKind==='video'?'mp4':'mp3';
   renderForQuery(panel,next.href,soundcloud?{...options,preferredFormat,autoSave:true,mediaOnly:true}:options);
  });alternate.append(alternateField,alternateGo);card.append(alternate);
  localAudio.addEventListener('change',()=>{
   const file=localAudio.files?.[0];if(!file)return;localAudio.value='';localSelected=true;
   const ext=file.name.split('.').pop().toLowerCase(),localKind=/^(audio|video|image)\//.exec(file.type||'')?.[1]||FILE_TYPES[ext];
   if(!['audio','video','image'].includes(localKind)){verdict.textContent='Choose an audio, video or image file.';return;}
   if(file.size>125*1024*1024){verdict.textContent='Choose a media file under 125 MB for local conversion.';return;}
   variants.replaceChildren();
   const format=tag('select','bl-link-action');format.setAttribute('aria-label','Local conversion format');
   for(const value of ['original',...({audio:['mp3','wav','m4a'],video:['mp4','webm','mp3'],image:['png','jpeg','webp']}[localKind])]){const option=tag('option','',value==='original'?'Original file':value.toUpperCase());option.value=value;format.append(option)}
   const convert=tag('button','bl-link-action bl-link-primary','Convert & download');convert.type='button';
   convert.addEventListener('click',async()=>{
    if(convert.disabled)return;convert.disabled=true;
    try{verdict.textContent='Preparing your file…';let output=file;
     if(format.value&&format.value!=='original'){const mod=await import('/tools-studio.js?v=20261128-download-transfer-2&deviantart=20261128-1&quickconvert=20261201-1');output=await mod.convertLinkedMedia(file,localKind,format.value)}
     if(card.isConnected){offerReady(output);verdict.textContent='File ready · '+output.name}
    }catch(error){verdict.textContent=String(error?.message||'Conversion failed.')}finally{convert.disabled=false}
   });
   if(localFormat&&[...format.children].some(x=>x.value===localFormat))format.value=localFormat;
   variants.append(tag('span','',file.name),format,convert);
   verdict.textContent='File selected · choose a format to convert and save.';
   if(localFormat==='mp3'&&localKind==='audio'){localFormat='';convert.click();}else localFormat='';
  });
  const related=tag('section','bl-link-related');related.hidden=true;card.append(related);
  async function openVideo(id,name){
   if(!await watchInStream(id,name,compact)&&card.isConnected)verdict.textContent='Could not open Stream. Try again.';
  }
  async function relatedVideos(name,meta={}){
   const q=String(name||'').trim().slice(0,120),artist=String(meta.user?.username||meta.author_name||'').slice(0,70),duration=Number(meta.duration||0)/1000,key=q.toLowerCase()+'|'+artist.toLowerCase()+'|'+duration;
   if(!q||key===relatedKey||privateSoundcloudLink(soundcloud)||/^(?:SoundCloud track|Linked song)$/i.test(q))return;
   relatedKey=key;const generation=++relatedGeneration;
   related.hidden=false;related.replaceChildren(tag('h3','','Related on YouTube'),tag('p','','Finding related tracks…'));
   const valid=()=>card.isConnected&&generation===relatedGeneration;
   const {rows,available}=await findMusic(q,artist,duration,valid,meta.description);
   if(!valid())return;
   related.replaceChildren(tag('h3','','Related on YouTube'));
   const list=tag('div','bl-related-reel');
   const matches=await artworkMatches(rows,meta.artwork_url||meta.thumbnail_url);
   if(!valid())return;
   for(const row of matches){
    const tile=tag('article','bl-related-youtube');const img=tag('img');img.src='https://i.ytimg.com/vi/'+row.videoId+'/mqdefault.jpg';img.alt='';img.loading='lazy';
    const info=tag('div','bl-related-copy');info.append(tag('span','bl-related-kicker',row.matchScore>=86?'YouTube · likely match':'YouTube · related result'),tag('strong','',String(row.title).slice(0,180)));
    const play=tag('button','bl-link-action','▶ Watch free in Stream');play.type='button';play.addEventListener('click',()=>openVideo(row.videoId,row.title));info.append(play);tile.append(img,info);list.append(tile);
   }
   if(list.children.length)related.append(list);
   else{
    related.append(tag('p','',available?'No sufficiently close match returned.':'YouTube search is unavailable right now.'));
    const fallback=tag('a','bl-link-action','Search this title on YouTube ↗');fallback.href='https://www.youtube.com/results?search_query='+encodeURIComponent([q,artist].filter(Boolean).join(' '));fallback.target='_blank';fallback.rel='noopener noreferrer';related.append(fallback);
    const retry=tag('button','bl-link-action','Retry search');retry.type='button';retry.addEventListener('click',()=>{relatedKey='';relatedVideos(q,meta)});related.append(retry);
   }
  }
  function applySoundMetadata(data,fromWidget=false){
   if(!card.isConnected||localSelected||kind!=='stream'||!data)return;
   if(!fromWidget&&widgetMetadataSeen)return;
   const name=typeof data.title==='string'?data.title.trim().slice(0,180):'';
   if(fromWidget&&name)widgetMetadataSeen=true;
   if(name){
    const info=trackInfo(name,data.user?.username||data.author_name||'');
    heading.textContent=info.title;filename=safeName(info.title);
    if(info.artist)title.children[0].textContent='L’wazi · SoundCloud · '+info.artist;
    const artist=info.artist||soundArtist();
    relatedVideos(info.title,{...data,author_name:artist});
   }
   const artwork=providerArt(data.artwork_url||data.thumbnail_url);
   if(artwork&&card.style?.setProperty)card.style.setProperty('--bl-provider-art','url('+JSON.stringify(artwork)+')');
   // Only explicit creator-enabled original downloads, never audio playback URLs.
   if(fromWidget){
    soundDownload=null;
    soundBlocked=data.downloadable===false||data.has_downloads_left===false;
   }
   if(fromWidget&&data.downloadable===true&&data.has_downloads_left!==false&&typeof data.download_url==='string'){
    const candidate=parse(data.download_url);
    if(candidate&&candidate.protocol==='https:'&&!candidate.port&&/^(?:[a-z0-9-]+\.)*(?:soundcloud\.com|sndcdn\.com)$/i.test(candidate.hostname))soundDownload=candidate;
   }
   if(activeTransfer||checkingSound||readyURL)return;
   setControls();
   if(!alternate.hidden&&!soundDownload)return;
   verdict.textContent=soundDownload?'Original file offered by the creator.':'Play here · no downloadable file supplied.';
  }
  function showSoundcloud(){
   if(!soundcloud||!card.isConnected)return;
   const frame=tag('iframe','bl-link-provider-frame');frame.title='SoundCloud audio player';
   frame.src=soundcloudEmbed(soundcloud);frame.loading='eager';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='autoplay';
   frame.setAttribute('width','100%');frame.setAttribute('height','166');frame.setAttribute('frameborder','0');
   preview.replaceChildren(frame);preview.hidden=false;
   soundWidget().then(Widget=>{
    if(!card.isConnected)return;
    const player=Widget(frame);
    soundPlayer=player;
    const read=()=>player.getCurrentSound(data=>applySoundMetadata(data,true));
    player.bind(Widget.Events.READY,read);player.bind(Widget.Events.PLAY,read);read();
   }).catch(()=>{});
  }
  async function convertSoundLink(button){
   if(activeTransfer||checkingSound)return;
   checkingSound=true;button.disabled=true;
   verdict.textContent='Checking SoundCloud for the original file…';
   try{
    if(!soundDownload){
     const data=await new Promise(resolve=>{
      let timer;
      const deadline=Date.now()+6500;
      const finish=value=>{clearTimeout(timer);resolve(value)};
      const read=()=>{
       if(!card.isConnected||localSelected||Date.now()>=deadline||soundDownload)return finish(null);
       timer=setTimeout(read,450);
       try{soundPlayer?.getCurrentSound(track=>{
        if(track&&typeof track.downloadable==='boolean')finish(track);
       })}catch{finish(null)}
      };
      read();
     });
     if(!card.isConnected||localSelected)return;
     if(data)applySoundMetadata(data,true);
    }
   }finally{checkingSound=false;button.disabled=false}
   if(!soundDownload){
    verdict.textContent=soundBlocked
     ?'SoundCloud offers playback only for this track. Add the original file or paste a direct download URL to convert it.'
     :'Could not get the original file from SoundCloud. Retry or add the file below.';
    alternate.hidden=false;
    return;
   }
   await downloadSoundcloud('mp3',button);
  }
  async function downloadSoundcloud(format,button){
   if(!soundDownload||activeTransfer)return;
   const controller=new AbortController();activeTransfer=controller;button.disabled=true;releaseReady();transferStatus.hidden=false;
   try{
    verdict.textContent='Downloading original audio…';
    const target=soundDownload;
    const response=await fetch(target.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok)throw Error('Original download requires SoundCloud sign-in or is unavailable.');
    const mime=(response.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
    if(!/^audio\//.test(mime)&&mime!=='application/octet-stream')throw Error('No audio file returned.');
    const limit=125*1024*1024;let size=0;const parts=[];
    if(Number(response.headers.get('Content-Length'))>limit){await response.body?.cancel();throw Error('File exceeds 125 MB.')}
    if(!response.body?.getReader)throw Error('File transfer unavailable.');
    const reader=response.body.getReader();
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('File exceeds 125 MB.')}parts.push(value);}}
    finally{reader.releaseLock?.()}
    if(!size)throw Error('The source returned an empty file.');
    if(controller.signal.aborted||!card.isConnected)return;
    let file=new File(parts,responseName(response,target,filename),{type:mime});
    if(mime==='application/octet-stream'&&!/\.(mp3|wav|m4a|aac|flac|ogg|aiff|opus)$/i.test(file.name))throw Error('Audio file type unavailable.');
    if(/^\s*(?:<!doctype\s+html|<html\b|<head\b|\{)/i.test(await file.slice(0,256).text()))throw Error('No audio file returned.');
    if(format==='mp3'&&mime!=='audio/mpeg'){verdict.textContent='Converting to MP3…';const mod=await import('/tools-studio.js?v=20261128-download-transfer-2&quickconvert=20261201-2');file=await mod.convertLinkedMedia(file,'audio','mp3')}
    if(!card.isConnected||controller.signal.aborted)return;
    if(format==='mp3'&&mime==='audio/mpeg')file=new File([file],safeName(filename.replace(/\.mp3$/i,''))+'.mp3',{type:mime});
    offerReady(file);verdict.textContent='Ready · '+file.name;
   }catch(error){
    if(card.isConnected){
     verdict.textContent=controller.signal.aborted?'Canceled.':error instanceof TypeError?'SoundCloud could not transfer the original. Add the file or use its direct URL.':String(error.message||'Download unavailable.');
     if(!controller.signal.aborted)alternate.hidden=false;
    }
   }
   finally{if(activeTransfer===controller)activeTransfer=null;button.disabled=false;transferStatus.hidden=true}
  }
  function soundArtist(){
   const parts=soundcloud.pathname.split('/').filter(Boolean);
   return parts.length===2&&/^(www\.|m\.)?soundcloud\.com$/.test(soundcloud.hostname)?parts[0].replace(/[-_]+/g,' '):'';
  }
  async function inspectSoundcloud(){
   setControls();showSoundcloud();
   verdict.textContent='Loading track…';
   // The URL-derived title is already meaningful even if oEmbed fails or the iframe is slow.
   if(soundcloud.pathname.split('/').filter(Boolean).length>=2&&!privateSoundcloudLink(soundcloud)){
    relatedVideos(heading.textContent,{author_name:soundArtist()});
   }
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
   try{
    const endpoint=new URL('https://soundcloud.com/oembed');endpoint.searchParams.set('format','json');endpoint.searchParams.set('url',soundcloud.href);
    const response=await fetch(endpoint.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok)throw Error('Metadata unavailable');
    const metadata=await response.json();
    if(metadata.provider_name&&String(metadata.provider_name).toLowerCase()!=='soundcloud')throw Error('Unexpected provider');
    applySoundMetadata(metadata);
   }catch{if(card.isConnected&&!localSelected&&!activeTransfer&&!checkingSound&&!readyURL&&!widgetMetadataSeen){verdict.textContent=soundDownload?'Original file offered by the creator.':'Play here · no downloadable file supplied.';if(!relatedKey&&soundcloud.pathname.split('/').filter(Boolean).length>=2)relatedVideos(heading.textContent||songQuery(soundcloud));}}
   finally{clearTimeout(timer)}
  }
  function showYoutube(){
   setControls();
   const poster=tag('img','bl-youtube-poster');poster.src='https://i.ytimg.com/vi/'+yt+'/hqdefault.jpg';if(card.style?.setProperty)card.style.setProperty('--bl-provider-art','url('+JSON.stringify(poster.src)+')');poster.alt='YouTube video thumbnail';preview.replaceChildren(poster);preview.hidden=false;
   verdict.textContent='YouTube · play in Stream.';
  }
  const openCraft=(route,label)=>{
   add(label,()=>{
    if(typeof window.BigLWAOpenCraftApp==='function'&&route!=='projects')window.BigLWAOpenCraftApp(route);
    else window.__biglwaOpenSearchRoute?.(route==='projects'?'projects':'tools');
   });
  };
  const setControls=()=>{
   if(activeTransfer)return;
   const previous=controls.querySelector?.('select')?.value;
   downloadButton=null;controls.replaceChildren();
   if(kind==='stream'&&soundcloud){
    const mp3=add('Download MP3',()=>convertSoundLink(mp3));
    mp3.className+=' bl-link-primary';
    if(soundDownload){
     const original=add('Download original',()=>downloadSoundcloud('original',original));
    }
    add('Use direct file URL',()=>{alternate.hidden=!alternate.hidden;if(!alternate.hidden)alternateField.focus?.()});
    add('Choose file to convert',()=>{localFormat='mp3';localAudio.accept='audio/*,video/*,.mp3,.wav,.flac,.m4a,.ogg,.aiff,.opus,.mp4,.mov,.webm';localAudio.click()});
    return;
   }
   if(kind==='stream'&&yt){add('▶ Play in Stream',()=>openVideo(yt,heading.textContent));add('Save link (.txt)',saveReference);add('File details (.json)',saveDetails);return;}
   if(['image','audio','video','archive','document','file','link'].includes(kind)){
    const formats={image:['png','jpeg','webp'],video:['mp4','webm','mp3'],audio:['mp3','wav','m4a']};
    const qualities=kind==='video'&&videoHeight?[2160,1440,1080,720,480,360,240,144].filter(h=>h<videoHeight&&Math.floor(videoWidth*h/videoHeight)>=2):[];
    const select=tag('select','bl-link-action');select.setAttribute('aria-label','Download format');
    for(const format of ['original',...(formats[kind]||[]),...qualities.map(h=>'mp4-'+h)]){
     const label=format==='original'?(kind==='video'&&videoHeight?'Original · '+videoHeight+'p':'Original file'):format.startsWith('mp4-')?'MP4 · '+format.slice(4)+'p (convert)':format.toUpperCase();
     const option=tag('option','',label);option.value=format;select.append(option);
    }
    const preferred=options.mediaOnly?(kind==='video'?'mp4':'mp3'):previous||options.preferredFormat;if(preferred&&[...select.children].some(option=>option.value===preferred))select.value=preferred;
    controls.append(select);
    const save=add(compact&&kind==='video'?'Download video':'Download file',async()=>{
     if(activeTransfer)return;
     const format=select.value||'original',target=url,controller=new AbortController();
     activeTransfer=controller;releaseReady();save.disabled=true;transferStatus.hidden=false;progress.removeAttribute('value');
     // Start the transfer independently. The optional white sponsor card never
     // receives the URL and is never awaited, even when ads are unavailable.
     try{
      verdict.textContent='Connecting to the source file…';
      const pending=fetch(target.href,{credentials:target.origin===location.origin?'same-origin':'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      showSponsor();
      const response=await pending;
      if(!response.ok)throw Error('The source returned HTTP '+response.status+'.');
      const mime=(response.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
      if(/^(text\/html|application\/xhtml\+xml)$/.test(mime)){await response.body?.cancel();throw Error('This link returns a webpage, not a file. Use the source’s download link.')}
      const limit=(format==='original'?500:125)*1024*1024;
      const total=Number(response.headers.get('content-length'))||0;
      if(total>limit){await response.body?.cancel();throw Error('File exceeds the in-browser limit. Open the original and use your browser’s download controls.')}
      filename=responseName(response,target,basename(target));
      const pieces=[];let size=0;
      if(response.body?.getReader){
       const reader=response.body.getReader();
       try{for(;;){const {value,done}=await reader.read();if(done)break;if(!card.isConnected){controller.abort();await reader.cancel();return}size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('File exceeds the in-browser limit.')}pieces.push(value);
        if(total>0)progress.value=Math.min(100,size/total*100);
        verdict.textContent='Downloading · '+(size/1048576).toFixed(1)+' MB'+(total>0?' / '+(total/1048576).toFixed(1)+' MB':'');
       }}finally{reader.releaseLock?.()}
      }else{const blob=await response.blob();size=blob.size;if(size>limit)throw Error('File exceeds the in-browser limit.');pieces.push(blob)}
      if(!size)throw Error('The source file is empty.');
      let file=new File(pieces,filename,{type:mime||'application/octet-stream'});
      // A mislabelled login/error document must not be saved as a movie.
      if(!mime||mime==='application/octet-stream'){
       const prefix=await file.slice(0,256).text();
       if(/^\s*(?:<!doctype\s+html|<html\b|<head\b)/i.test(prefix))throw Error('This link returns a webpage, not a file. Use the source’s download link.');
      }
      if(format!=='original'){
       verdict.textContent='Converting to '+format.toUpperCase()+'…';progress.removeAttribute('value');
       const converter=await import('/tools-studio.js?v=20261128-download-transfer-2&deviantart=20261128-1&quickconvert=20261201-1');
       file=await converter.convertLinkedMedia(file,kind,format);
      }
      if(controller.signal.aborted){verdict.textContent='Download canceled. You can try again.';return}
      if(!card.isConnected)return;
      offerReady(file);progress.value=100;verdict.textContent='File ready · '+file.name+'. If your browser did not save it, select the Save button below.';
     }catch(error){
      verdict.textContent=controller.signal.aborted?'Download canceled. Try again.':error instanceof TypeError?'Source blocked the file transfer (cross-origin). Open the file and save it in your browser, or choose a file to convert here.':String(error?.message||'Download failed.');
     }finally{if(activeTransfer===controller)activeTransfer=null;save.disabled=false;transferStatus.hidden=true}
    });
    downloadButton=save;if(compact)save.className+=' bl-link-primary';
   }
   controls.append(originalLink(url,kind,filename));
   if(kind==='stream'&&!soundcloud){add('Use direct file URL',()=>alternate.hidden=!alternate.hidden)}
   if(['stream','link','audio','video','image'].includes(kind))add('Choose file to convert',()=>localAudio.click());
   if(!compact){add('Save link (.txt)',saveReference);add('File details (.json)',saveDetails)}
   
   if(['video','audio','image'].includes(kind))add('Preview '+kind,previewMedia);
   if(kind==='video'){
    add('Check video resolution',()=>checkVideo());
   }else if(kind==='image'){openCraft('photocraft','Open lightR editor');}
   else if(kind==='document'&&/^(?:pdf|docx?|pptx?)$/.test(extension))
    openCraft(extension.startsWith('ppt')?'projects':'pdfcraft',
     extension.startsWith('ppt')?'Open visualslidez':'Open fileR');
  };
  const videoLabel=(width,height)=>{
   if(!Number.isFinite(height)||height<1)return 'Resolution unavailable';
   return width+' × '+height+' · '+(height>=2160?'4K or higher':height>=1440?'1440p':
    height>=1080?'1080p':height>=720?'720p':height>=480?'480p':'SD')+' source';
  };
  function checkVideo(){
   if(kind!=='video')return;
   verdict.textContent='Checking direct-file video metadata (no video is saved or uploaded)…';
   const video=document.createElement('video');
   video.preload='metadata';video.muted=true;
   let settled=false;
   const clean=()=>{video.removeAttribute('src');video.load?.()};
   const finish=message=>{
    if(settled)return;settled=true;clearTimeout(timer);
    verdict.textContent=message;clean();
   };
   const timer=setTimeout(()=>finish('Resolution could not be read. Original source remains available.'),8500);
   video.onloadedmetadata=()=>{
    const label=videoLabel(video.videoWidth,video.videoHeight);
    videoHeight=video.videoHeight;videoWidth=video.videoWidth;
    finish(label+'. Smaller MP4 resolutions are generated locally, not separate source files.');setControls();
   };
   video.onerror=()=>finish('The source does not expose playable metadata to this browser. No unverified qualities will be offered.');
   video.src=url.href;
  }
  async function findPageMedia(){
   // Read only media the source publishes in a browser-readable page.
   const response=await fetch(url.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
   if(!response.ok||!response.body)return false;
   const mime=response.headers.get('content-type')||'';
   if(!/text\/html/i.test(mime)){await response.body.cancel();return false}
   const reader=response.body.getReader(),decoder=new TextDecoder();let html='',size=0;
   try{while(size<512*1024){const {done,value}=await reader.read();if(done)break;html+=decoder.decode(value,{stream:true});size+=value.length}}finally{await reader.cancel().catch(()=>{})}
   // Template contents are inert, including embedded images and scripts.
   const template=document.createElement('template');template.innerHTML=html;
   const entries=[...template.content.querySelectorAll('a[download][href],video[src],video source[src],audio[src],audio source[src],meta[property="og:video:url"],meta[property="og:audio"]')];
   for(const entry of entries){
    const path=entry.getAttribute('src')||entry.getAttribute('href')||entry.getAttribute('content');
    if(!path)continue;
    let candidate;try{candidate=new URL(path,response.url||url.href)}catch{continue}
    if(candidate.protocol!=='https:'||candidate.username||candidate.password)continue;
    const type=classify(candidate,entry.getAttribute('type')).kind;
    if(!['video','audio','image','document','archive'].includes(type))continue;
    if(activeTransfer||!card.isConnected)return false;
    url=candidate;kind=type;filename=basename(url);setControls();
    verdict.textContent='Found a '+kind+' file published by this page.';if(['video','audio','image'].includes(kind))previewMedia();if(entry.hasAttribute('download'))autoSave();return true;
   }
   return false;
  }
  async function inspect(){
   if(kind==='stream'&&soundcloud){await inspectSoundcloud();return;}
   if(kind==='stream'&&yt){showYoutube();return;}
   if(kind==='stream'){
    verdict.textContent='Streaming platform link · choose a source file to convert.';
    setControls();
    return;
   }
   if(!sameOrigin&&kind!=='link'){
    verdict.textContent=kind==='video'?'Direct video link · quality and download permissions are source-controlled.':
     kind==='link'?'Web page · not a verified downloadable file.':
     'Detected '+kind+' link · download the original file or choose a supported format.';
    setControls();if(['video','audio','image'].includes(kind))previewMedia();if(['video','audio','image','document','archive'].includes(kind))autoSave();return;
   }
   try{
    const probeController=new AbortController(),probeTimer=setTimeout(()=>probeController.abort(),8000);
    let response;try{response=await fetch(url.href,{method:'HEAD',credentials:sameOrigin?'same-origin':'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:probeController.signal});}finally{clearTimeout(probeTimer)}
    if(!response.ok)throw Error('Source returned '+response.status);
    const mime=response.headers.get('Content-Type')||'';
    if(activeTransfer||!card.isConnected)return;
    const data=classify(url,mime);
    kind=data.kind;
    if(kind==='link'&&/attachment/i.test(response.headers.get('Content-Disposition')||''))kind='file';
    filename=responseName(response,url,basename(url));
    const length=Number(response.headers.get('Content-Length'));
    const size=Number.isFinite(length)&&length>0?' · '+(length/1024/1024).toFixed(1)+' MB':'';
    verdict.textContent=(kind==='link'?'Page or unknown file':kind[0].toUpperCase()+kind.slice(1))+
     (mime?' · '+mime.split(';')[0]:'')+size;
    setControls();if(['video','audio','image'].includes(kind))previewMedia();
    if(kind==='manifest')await loadManifest();
    if(kind==='link'&&/text\/html/i.test(mime))await findPageMedia();
    else if(['video','audio','image','document','archive'].includes(kind)||/attachment/i.test(response.headers.get('Content-Disposition')||''))autoSave();
   }catch(error){
    if(activeTransfer||!card.isConnected)return;
    verdict.textContent='Source preview unavailable. Try Download file or choose a local file.';
    setControls();
    if(kind==='link'){try{await findPageMedia()}catch{}}
   }
  }
  async function loadManifest(){
   variants.replaceChildren();
   // Only first-party explicit manifests can declare downloadable renditions.
   // The selected file still requires a successful HEAD before we expose it.
   if(kind!=='manifest'||!sameOrigin)return;
   try{
    const response=await fetch(url.href,{credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw Error('Manifest unavailable');
    const manifest=await response.json();
    const rows=Array.isArray(manifest.variants)?manifest.variants.slice(0,MAX_MANIFEST):[];
    const checked=[];
    for(const variant of rows){
     const height=Number(variant.height);
     if(!Number.isInteger(height)||height<144||height>8640)continue;
     let candidate;
     try{candidate=new URL(String(variant.url||''),url)}catch{continue}
     if(candidate.origin!==location.origin||candidate.username||candidate.password||!/^https?:$/.test(candidate.protocol))continue;
     const probe=await fetch(candidate.href,{method:'HEAD',credentials:'same-origin',cache:'no-store'}).catch(()=>null);
     if(!probe?.ok||!String(probe.headers.get('Content-Type')||'').toLowerCase().startsWith('video/'))continue;
     checked.push({height,url:candidate});
    }
    checked.sort((a,b)=>b.height-a.height);
    const unique=new Set();
    for(const row of checked){
     if(unique.has(row.height))continue;unique.add(row.height);
     const anchor=originalLink(row.url,'video',basename(row.url));
     anchor.textContent='Download '+(row.height>=2160?'4K':row.height+'p')+' · verified file';
     variants.append(anchor);
    }
    verdict.textContent=unique.size?
     'Verified '+unique.size+' downloadable video quality'+(unique.size===1?'':' options')+' (highest first).':
     'No accessible video renditions were verified in this manifest.';
   }catch{
    verdict.textContent='This site did not expose a usable video-quality manifest.';
   }
  }
  setControls();inspect();
  if(compact&&kind==='video'&&typeof preview.querySelector==='function')previewMedia();
  return true;
 }
 window.BigLWALinkTools={parse,classify,renderForQuery,responseName,resolveMedia,soundcloudSource,youtubeId,trackInfo,findMusic,watchInStream,musicQueries,rankMusicVideos,artworkMatches};
})();
