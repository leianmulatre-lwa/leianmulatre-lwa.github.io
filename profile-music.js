/* BIG LWA · Profile music, stored in R2 by Firebase identity, not Orbit.
 * Member uploads are private until explicitly made public. */
(()=>{
'use strict';
if(window.__biglwaProfileMusic)return;window.__biglwaProfileMusic=true;
const API='https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-music';
const $=q=>document.querySelector(q);
const state={uid:'',owner:false,tracks:[],loading:false,selected:'',dialog:null};

/* Links are played by their original host. No extraction or uploads. */
function parseMusicLink(raw){
 try{
  const u=new URL(String(raw||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean),path=u.pathname;
  const label=x=>{try{return decodeURIComponent(x||'').replace(/[-_]+/g,' ').slice(0,100)}catch{return 'Linked song'}};
  if(['soundcloud.com','www.soundcloud.com','m.soundcloud.com'].includes(host)&&parts.length===2){
   const url='https://soundcloud.com/'+parts.join('/');
   return {kind:'embed',provider:'SoundCloud',url,title:label(parts[1]),embed:'https://w.soundcloud.com/player/?url='+encodeURIComponent(url)+'&auto_play=false&hide_related=true&show_comments=false',height:166};
  }
  if(host==='open.spotify.com'){
   const i=parts.indexOf('track'),id=parts[i+1];
   if(i>=0&&/^[a-zA-Z0-9]{22}$/.test(id||''))return {kind:'embed',provider:'Spotify',url:'https://open.spotify.com/track/'+id,title:'Spotify track',embed:'https://open.spotify.com/embed/track/'+id,height:152};
   return null;
  }
  if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)){
   const id=host==='youtu.be'?parts[0]:path==='/watch'?u.searchParams.get('v'):['shorts','embed','live'].includes(parts[0])?parts[1]:'';
   if(!/^[a-zA-Z0-9_-]{11}$/.test(id||''))return null;
   return {kind:'embed',provider:'YouTube',url:'https://www.youtube.com/watch?v='+id,title:'YouTube track',embed:'https://www.youtube-nocookie.com/embed/'+id+'?playsinline=1',height:240};
  }
  if(host==='music.apple.com'&&/\/(?:album|song)\//.test(path)&&/^\d+$/.test(parts.at(-1)||'')){
   const track=u.searchParams.get('i');if(track&&!/^\d+$/.test(track))return null;
   const suffix=path+(track?'?i='+track:'');
   return {kind:'embed',provider:'Apple Music',url:'https://music.apple.com'+suffix,title:label(parts.at(-2))||'Apple Music track',embed:'https://embed.music.apple.com'+suffix,height:175};
  }
  if(/\.(?:mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i.test(path)){
   u.hash='';return {kind:'audio',provider:'Direct audio',url:u.href,title:label(parts.at(-1)?.replace(/\.[^.]+$/,''))||'Linked song'};
  }
 }catch{}
 return null;
}
const linkKey=()=>state.owner&&state.uid?'biglwaMusicBoxLinksV1:'+state.uid:'';
function savedLinks(){const key=linkKey();if(!key)return [];try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(x=>parseMusicLink(x?.url)).slice(-60):[]}catch{return []}}
function saveLinks(rows){const key=linkKey();if(!key)throw Error('Sign in to your own Studio to save links.');localStorage.setItem(key,JSON.stringify(rows.slice(-60)))}
function linkStatus(message){const node=$('#musicLinkStatus');if(node)node.textContent=message;}
let playlistVideoPlayer=null;
function clearLinkPreview(){const host=$('#musicLinkPreview');if(!host)return;if(playlistVideoPlayer){try{playlistVideoPlayer.destroy()}catch{}playlistVideoPlayer=null;}const audio=host.querySelector('audio');if(audio){audio.pause();audio.removeAttribute('src');audio.load()}host.replaceChildren();host.hidden=true;}

/* Official SoundCloud Widget API: a persistent player mounted in the stereo,
 * never in the disposable song-library dialog. Times are seconds in Studio. */
let linkedSound=null,widgetScript=null;
function loadSoundCloudWidget(){
 if(window.SC?.Widget)return Promise.resolve(window.SC.Widget);
 if(widgetScript)return widgetScript;
 widgetScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://w.soundcloud.com/player/api.js';script.async=true;
  const fail=()=>{script.remove();reject(Error('SoundCloud controls unavailable. Use the embedded play button.'))};
  const timer=setTimeout(fail,10000);
  script.onload=()=>{clearTimeout(timer);if(window.SC?.Widget)resolve(window.SC.Widget);else fail()};
  script.onerror=()=>{clearTimeout(timer);fail()};document.head.append(script);
 }).catch(error=>{widgetScript=null;throw error});
 return widgetScript;
}
function emitLinked(){window.dispatchEvent(new CustomEvent('biglwa:linked-stereo-state'))}
function stopLinkedSound(){
 const old=linkedSound;if(!old)return;linkedSound=null;clearTimeout(old.timer);
 try{old.widget?.pause()}catch{}
 old.dock.remove();old.badge?.remove();old.card.classList.remove('has-linked-sound','is-provider-open');old.card.querySelector('.stereo-eq')?.removeAttribute('title');emitLinked();
}
function setLinkedMeta(track){
 const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist'),art=$('#studioAlbumArt'),image=art?.querySelector('img');
 if(title)title.textContent=track.title||'SoundCloud track';
 if(artist)artist.textContent=track.artist||'SoundCloud';
 if(image){if(/^https:\/\/(?:[a-z0-9-]+\.)*sndcdn\.com\//i.test(track.artwork||'')){image.src=track.artwork;image.hidden=false;art.classList.add('has-cover')}else{image.hidden=true;image.removeAttribute('src');art.classList.remove('has-cover')}}
}
function mountSoundCloud(track,autoplay=true){
 const card=$('#studioApp .music-card'),screen=card?.querySelector('.stereo-display'),native=$('#studioAudio');
 if(!screen||!native)throw Error('Music Box is still loading.');
 stopLinkedSound();native.pause();native.removeAttribute('src');native.load();
 const dock=document.createElement('div');dock.className='stereo-linked-provider';dock.setAttribute('aria-label','SoundCloud playback in Music Box');
 const frame=document.createElement('iframe');frame.title='SoundCloud: '+track.title;frame.allow='autoplay';frame.referrerPolicy='strict-origin-when-cross-origin';
 const original=document.createElement('a');original.href=track.url;original.target='_blank';original.rel='noopener noreferrer';original.textContent='SoundCloud ↗';original.className='stereo-linked-source';
 dock.append(frame,original);
 const badge=document.createElement('button');badge.type='button';badge.className='stereo-linked-badge';badge.textContent='SC ▾';badge.title='Show or hide the SoundCloud player';badge.setAttribute('aria-label','Show or hide the SoundCloud player');badge.setAttribute('aria-expanded','false');
 const current={card,dock,frame,badge,widget:null,ready:false,playing:false,duration:0,position:0,relativePosition:0,waveformUrl:'',desired:autoplay,timer:0,track,providerOpen:false};
 const showProvider=open=>{current.providerOpen=open;dock.classList.toggle('is-provider-collapsed',!open);card.classList.toggle('is-provider-open',open);badge.setAttribute('aria-expanded',String(open));badge.textContent=open?'SC ▴':'SC ▾';dock.setAttribute('aria-hidden',String(!open));frame.tabIndex=open?0:-1;original.tabIndex=open?0:-1};
 current.showProvider=showProvider;badge.addEventListener('click',event=>{event.stopPropagation();showProvider(!current.providerOpen)});
 linkedSound=current;card.classList.add('has-linked-sound');setLinkedMeta(track);screen.prepend(dock);screen.append(badge);showProvider(false);card.querySelector('.stereo-eq')?.setAttribute('title','SoundCloud waveform · synced to the playing track');
 const valid=()=>linkedSound===current&&card.isConnected;
 // The SDK is bound before navigation when possible; auto_play is also requested
 // directly in the embed. Provider's own visible button remains the fallback.
 frame.src=track.embed.replace('auto_play=false','auto_play='+String(autoplay))+'&show_artwork=false&show_user=true&show_reposts=false&show_teaser=false&color=%234e925b';
 emitLinked();
 loadSoundCloudWidget().then(Widget=>{
  if(!valid())return;
  const player=Widget(frame),events=Widget.Events;current.widget=player;
  const bind=(event,fn)=>{if(event)player.bind(event,data=>{if(valid())fn(data)})};
  const duration=()=>player.getDuration(ms=>{if(valid()&&Number.isFinite(ms)){current.duration=ms/1000;emitLinked()}});
  const waveformUrl=value=>{
   try{
    const url=new URL(String(value||'')),host=url.hostname.toLowerCase();
    return url.protocol==='https:'&&(host==='sndcdn.com'||host.endsWith('.sndcdn.com'))&&url.pathname.toLowerCase().endsWith('.png')?url.href:'';
   }catch{return ''}
  };
  const metadata=()=>player.getCurrentSound(sound=>{if(!valid()||!sound)return;
    Object.assign(track,{title:track.customTitle||sound.title||track.title,artist:sound.user?.username||'SoundCloud',artwork:sound.artwork_url||''});setLinkedMeta(track);
    current.waveformUrl=waveformUrl(sound.waveform_url);
    if(Number.isFinite(sound.duration))current.duration=sound.duration/1000;
    current.relativePosition=current.duration>0?Math.max(0,Math.min(1,current.position/current.duration)):current.relativePosition;
    emitLinked();
  });
  bind(events.READY,()=>{if(current.ready)return;current.ready=true;clearTimeout(current.timer);duration();metadata();if(current.desired){player.play();current.timer=setTimeout(()=>{if(valid()&&!current.playing&&current.desired){showProvider(true);linkStatus('Press play in the SoundCloud controls to start audio.')}},4000)}else player.pause();emitLinked()});
  bind(events.PLAY,()=>{native.pause();clearTimeout(current.timer);current.playing=true;current.desired=true;showProvider(false);duration();metadata();emitLinked()});
  bind(events.PAUSE,()=>{current.playing=false;current.desired=false;emitLinked()});
  bind(events.FINISH,()=>{current.playing=false;current.desired=false;current.position=current.duration;emitLinked();if(queue&&ownPlaylist())stepPlaylist(1)});
  const progress=data=>{
   if(Number.isFinite(data?.currentPosition))current.position=Math.max(0,data.currentPosition/1000);
   if(Number.isFinite(data?.relativePosition))current.relativePosition=Math.max(0,Math.min(1,data.relativePosition));
   else if(current.duration>0)current.relativePosition=Math.max(0,Math.min(1,current.position/current.duration));
   emitLinked();
  };
  bind(events.PLAY_PROGRESS,progress);bind(events.SEEK,progress);
  bind(events.ERROR,()=>{current.playing=false;current.desired=false;showProvider(true);linkStatus('SoundCloud could not play this track. Check the player in the Music Box.');emitLinked()});
  current.timer=setTimeout(()=>{if(valid()&&!current.ready){linkStatus('SoundCloud is taking longer than expected. Try its play button in the Music Box.');emitLinked()}},12000);
 }).catch(error=>{if(valid()){showProvider(true);linkStatus(error.message)}});
}
window.BigLWALinkedStereo={
 state:()=>linkedSound?{playing:linkedSound.playing,position:linkedSound.position,duration:linkedSound.duration,ready:linkedSound.ready,waveformUrl:linkedSound.waveformUrl,relativePosition:linkedSound.relativePosition}:null,
 toggle(){const s=linkedSound;if(!s)return false;if(!s.ready){s.desired=true;s.showProvider(true);linkStatus('SoundCloud is loading. Its play button is available in the Music Box.');return true}if(s.playing)s.widget.pause();else s.widget.play();return true},
 seek(seconds){const s=linkedSound;if(!s)return false;if(s.ready&&s.duration>0&&Number.isFinite(seconds)){s.position=Math.max(0,Math.min(s.duration,seconds));s.relativePosition=s.duration?Math.max(0,Math.min(1,s.position/s.duration)):0;s.widget.seekTo(s.position*1000);emitLinked()}return true},
 stop:stopLinkedSound
};

async function saveProfileLink(raw,title='',artist=''){
 const track=parseMusicLink(raw);
 if(!track||track.provider!=='SoundCloud')throw Error('Profile link saving currently supports public SoundCloud tracks.');
 const user=await currentUser(),who=state.uid;if(!state.owner||!user||user.uid!==who||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own Studio to save songs.');
 const result=await data('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:track.url,title:title||track.title,artist:artist||'SoundCloud'})},true);
 if(state.uid!==who||!state.owner)throw Error('Account changed.');
 if(result.track?.id&&!state.tracks.some(t=>t.id===result.track.id))state.tracks.unshift({...result.track,url:track.url});
 render();status('Saved privately to your profile. Choose Publish to share it.');return result.track;
}
let linkRun=0;
function resetLinkPlayer(){linkRun++;clearLinkPreview();stopLinkedSound();}
function closeLinkDialog(){pendingPlaylistSong=null;linkRun++;clearLinkPreview();if(queue&&queue.songs[queue.index]&&parseMusicLink(queue.songs[queue.index].url||queue.songs[queue.index].alternate)?.provider==='YouTube'&&!queue.songs[queue.index].trackId)stopPlaylist();}
function drawLinks(){const section=$('#musicLinkSection'),list=$('#musicLinkSaved');if(!section||!list)return;section.hidden=!state.owner||playlistView!=='add'||!playlistLinkToolsOpen;list.replaceChildren();if(!state.owner){resetLinkPlayer();const form=$('#musicLinkForm');form?.reset();linkStatus('');return}
 for(const row of savedLinks().reverse()){
  const line=document.createElement('div');line.className='music-link-row';
  const title=document.createElement('span');title.textContent=row.title+' · '+row.provider;
  const play=document.createElement('button');play.type='button';play.textContent='▶ Play';play.onclick=()=>{stopPlaylist();playMusicLink(row.url,row.title).catch(e=>linkStatus(e.message))};
  const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>{try{saveLinks(savedLinks().filter(x=>x.url!==row.url));drawLinks()}catch(e){linkStatus(e.message)}};
  line.append(title,play,remove);if(row.provider==='SoundCloud'){const save=document.createElement('button');save.type='button';save.textContent='Save to profile';save.onclick=async()=>{save.disabled=true;try{await saveProfileLink(row.url,row.title);linkStatus('Saved privately to your profile.')}catch(e){linkStatus(e.message)}finally{save.disabled=false}};line.append(save)}list.append(line);
 }
}
async function playMusicLink(raw,customTitle='',save=false){
 if(!state.owner||!state.dialog?.open)throw Error('Open your own Music Box to play a link.');
 const track=parseMusicLink(raw);if(!track)throw Error('Use a public SoundCloud, Spotify, YouTube, Apple Music track or an HTTPS audio-file link.');
 track.customTitle=String(customTitle||'').trim().slice(0,100);track.title=track.customTitle||track.title||'Linked song';
 const owner=state.uid,run=++linkRun,valid=()=>run===linkRun&&state.owner&&state.uid===owner&&state.dialog?.open;
 clearLinkPreview();
 if(save){
  try{saveLinks([...savedLinks().filter(x=>x.url!==track.url),{url:track.url,title:track.title,provider:track.provider}]);drawLinks()}
  catch{linkStatus('Could not save the link on this browser. Try playing without saving.');return}
 }
 const stereo=$('#studioAudio'),host=$('#musicLinkPreview');
 if(track.provider==='SoundCloud'){mountSoundCloud(track);linkStatus('SoundCloud is now connected to the Music Box.');state.dialog.close();return;}
 stopLinkedSound();
 if(track.kind==='audio'){
  linkStatus('Loading audio in the Music Box…');
  try{
   if(!window.BigLWAStudioMusic?.playLinkedTrack)throw Error('Stereo is not ready.');
   await window.BigLWAStudioMusic.playLinkedTrack(track,valid);
   if(!valid())return;
   state.dialog.close();return;
  }catch(error){
   if(!valid())return;
   if(stereo){stereo.pause();stereo.removeAttribute('src');stereo.load()}
   const player=document.createElement('audio');player.controls=true;player.preload='none';player.src=track.url;
   player.setAttribute('aria-label',track.title);
   player.addEventListener('error',()=>linkStatus('This audio is unavailable or the host blocks playback.'));
   host.append(player);host.hidden=false;
   linkStatus('The host did not allow stereo playback. Press play below to try its direct audio player.');
   return;
  }
 }
 if(stereo)stereo.pause();
 const frame=document.createElement('iframe');frame.src=track.embed+(track.provider==='YouTube'?'&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(queue?'&autoplay=1':''):'');frame.title=track.provider+' player: '+track.title;
 frame.height=String(track.height);frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
 const original=document.createElement('a');original.href=track.url;original.target='_blank';original.rel='noopener noreferrer';original.textContent='Open original on '+track.provider+' ↗';
 host.append(frame,original);host.hidden=false;
 linkStatus('Press play in the official '+track.provider+' player. Availability and full-track access depend on the provider. Closing Tunes stops this player.');
}

async function currentUser(){
 const {getApps}=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js');
 const {getAuth}=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js');
 const app=getApps()[0];if(!app)return null;
 const auth=getAuth(app);await auth.authStateReady();return auth.currentUser;
}
async function api(path='',options={},privateRequest=false){
 const headers=new Headers(options.headers||{});
 if(privateRequest){const user=await currentUser();if(!user)throw Error('Sign in to manage profile music.');
   headers.set('Authorization','Bearer '+await user.getIdToken());}
 const response=await fetch(API+path,{...options,headers,cache:'no-store'});
 if(!response.ok){const body=await response.json().catch(()=>null);throw Error(body?.error||'Music storage unavailable.');}
 return response;
}
async function data(path='',options={},privateRequest=false){
 return (await api(path,options,privateRequest)).json();
}
function status(message){
 const place=$('#profileMusicCloudStatus');if(place)place.textContent=message;
 if(state.owner){const existing=$('#studioMusicStatus');if(existing)existing.textContent=message}
}
function style(){
 if($('#biglwaMusicCloudStyle'))return;
 const sheet=document.createElement('style');sheet.id='biglwaMusicCloudStyle';
 sheet.textContent=[
 '#studioApp .music-card #profileMusicOpen{position:absolute;top:9px;left:93px;z-index:12;min-height:24px;padding:3px 8px;cursor:pointer;color:#91fda0;background:#19271d;border:1px solid #627467;border-radius:5px;font:750 9px system-ui}',
 '#studioApp .music-card{min-width:0!important;box-sizing:border-box!important;overflow:hidden!important}',
 '#studioApp .music-card #profileMusicOpen{top:11px!important;left:auto!important;right:74px!important;max-width:70px!important;min-height:22px!important;white-space:nowrap!important;box-sizing:border-box!important}',
 '#studioApp .music-card :is(#studioMusicTitle,#studioMusicArtist){max-width:100%!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}',
 '#studioApp .music-card .widget-window-controls{z-index:18!important}',
 '#profileMusicDialog{width:min(550px,calc(100vw - 24px));max-height:84vh;overflow:auto;border:1px solid #bd9887;border-radius:17px;padding:21px;background:#fff5eb;color:#302625;box-shadow:0 23px 65px #210e1780}',
 '#profileMusicDialog::backdrop{background:#1c141bb0}',
 '#profileMusicDialog .music-head{display:flex;justify-content:space-between;align-items:center;gap:10px}',
 '#profileMusicDialog h2{margin:0;font:500 27px Georgia,serif}',
 '#profileMusicDialog button{cursor:pointer;padding:7px 9px;border:1px solid #b9a099;border-radius:7px;background:#fffaf5;color:#34252b;font:700 11px system-ui}',
 '#profileMusicDialog .music-song-list{display:grid;gap:8px;list-style:none;padding:0;margin:15px 0}',
 '#profileMusicDialog .music-song{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px;padding:10px;border:1px solid #dfcbc1;border-radius:11px}',
 '#profileMusicDialog .music-song-label strong{display:block;font:700 14px system-ui}',
 '#profileMusicDialog .music-song-label small{display:block;font:500 11px system-ui;color:#765d60;margin-top:3px}',
 '#profileMusicDialog .music-song-actions{display:flex;gap:5px;flex-wrap:wrap}',
 '#profileMusicDialog [data-track-action=play]{background:#462831;color:#fff}',
 '#profileMusicDialog .music-footer{display:flex;gap:9px;flex-wrap:wrap}',
 '#profileMusicDialog #profileMusicCloudStatus{font:500 12px/1.45 system-ui}',
 '#profileMusicDialog button:focus-visible,#profileMusicOpen:focus-visible{outline:3px solid #b46e89;outline-offset:2px}',
 "#studioApp .music-card.has-linked-sound .stereo-linked-provider{position:absolute!important;inset:14px 2px 17px!important;z-index:1!important;display:flex!important;flex-direction:column;min-height:0;overflow:hidden;background:#101c13;border-radius:3px;border:1px solid #4b8755}\n#studioApp .music-card.has-linked-sound .stereo-linked-provider.is-provider-collapsed{opacity:0!important;pointer-events:none!important;visibility:hidden!important}\n#studioApp .music-card.has-linked-sound .stereo-linked-provider iframe{display:block;width:100%;height:100%;min-height:0;flex:1;border:0;background:#fff}\n#studioApp .music-card.has-linked-sound .stereo-linked-source{font:600 9px/1.2 ui-monospace,monospace;color:#b7efbb;background:#101c13;text-align:right;padding:2px 4px;text-decoration:none}\n#studioApp .music-card.has-linked-sound .stereo-linked-badge{position:absolute!important;right:4px!important;top:2px!important;z-index:7!important;padding:2px 5px!important;min-height:0!important;line-height:1.1!important;font:750 9px/1.1 ui-monospace,monospace!important;color:#b7efbb!important;background:#0b1d11!important;border:1px solid #4b8755!important;border-radius:3px!important;cursor:pointer}\n#studioApp .music-card.has-linked-sound .stereo-display{isolation:isolate;overflow:hidden!important}\n#studioApp .music-card.has-linked-sound .stereo-display>:is(.stereo-now-playing,.music-row,.stereo-time-scale){position:relative;z-index:2}\n#studioApp .music-card.has-linked-sound.is-provider-open .stereo-display>.music-row{visibility:hidden!important}\n#studioApp .music-card.has-linked-sound .stereo-eq{visibility:visible!important}\n#studioApp #profileSongLinkEditor{display:grid;gap:5px;margin:8px 0;color:inherit}\n#studioApp #profileSongLinkEditor label{font:650 12px/1.3 system-ui;display:grid;gap:4px}\n#studioApp #profileSongLinkEditor input{width:100%;min-width:0;box-sizing:border-box;padding:7px 8px;border:1px solid #a68a84;border-radius:5px;background:var(--widget-bg,#fff8f0);color:var(--widget-ink,#302625)}\n#studioApp #profileSongLinkEditor button{justify-self:start;padding:7px 10px;border-radius:5px}\n#studioApp #profileSongLinkEditor small{font:500 11px/1.4 system-ui;overflow-wrap:anywhere}\n@keyframes biglwa-linked-meter{0%,100%{transform:scaleY(.09)}20%{transform:scaleY(var(--linked-meter-high,.62))}42%{transform:scaleY(.22)}61%{transform:scaleY(var(--linked-meter-mid,.43))}79%{transform:scaleY(.13)}}\nhtml body #studioApp#studioApp#studioApp#studioApp#studioApp .music-card.stereo-music-widget.has-linked-sound.is-playing .stereo-display .stereo-time-scale>.stereo-eq>i{animation:biglwa-linked-meter var(--linked-meter-speed,.86s) ease-in-out infinite!important;animation-delay:var(--linked-meter-delay,0s)!important;transform-origin:center bottom!important}\n#studioApp .music-card.has-linked-sound .stereo-eq>i:nth-child(3n+1){--linked-meter-high:.78;--linked-meter-mid:.37;--linked-meter-speed:.91s;--linked-meter-delay:-.22s}\n#studioApp .music-card.has-linked-sound .stereo-eq>i:nth-child(3n+2){--linked-meter-high:.54;--linked-meter-mid:.69;--linked-meter-speed:1.12s;--linked-meter-delay:-.51s}\n#studioApp .music-card.has-linked-sound .stereo-eq>i:nth-child(3n){--linked-meter-high:.65;--linked-meter-mid:.24;--linked-meter-speed:.77s;--linked-meter-delay:-.35s}\n#studioApp .music-card.has-linked-sound .stereo-eq>i:nth-child(5n){--linked-meter-delay:-.71s;--linked-meter-high:.45}\n@media(prefers-reduced-motion:reduce){html body #studioApp#studioApp#studioApp#studioApp#studioApp .music-card.stereo-music-widget.has-linked-sound.is-playing .stereo-display .stereo-time-scale>.stereo-eq>i{animation:none!important}}\n",
 '#biglwaPlaylistArea{border:1px solid #d9bfb5;border-radius:6px;padding:12px;margin:12px 0}#biglwaPlaylistArea[hidden]{display:none!important}#biglwaPlaylistArea h3{margin:0 0 8px}.playlist-toolbar{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0}.playlist-toolbar input,.playlist-toolbar select{flex:1 1 115px;min-width:0;max-width:100%;border:1px solid #ad8e86;border-radius:5px;background:#fffaf5;color:#302625;padding:7px;font:12px system-ui}#profileMusicDialog .playlist-toolbar button,#profileMusicDialog .playlist-songs button{border-radius:5px}.playlist-songs{display:grid;gap:5px;padding:0;list-style:none;max-height:300px;overflow:auto}.playlist-songs li{display:flex;align-items:center;gap:5px;flex-wrap:wrap;border-bottom:1px solid #dfcbc1;padding:6px 0}.playlist-songs li>div{flex:1 1 115px;min-width:0;overflow-wrap:anywhere}.playlist-songs strong,.playlist-songs small{display:block;font:600 12px system-ui}.playlist-songs small{font-weight:400;color:#765d60}.playlist-songs a{font:11px system-ui;color:#783e58}#biglwaPlaylistStatus{font:12px/1.4 system-ui}',
 '#musicLinkSection{border:1px solid #d9bfb5;border-radius:10px;padding:12px;margin:12px 0}',
 '#musicLinkSection h3{font:650 18px Georgia,serif;margin:0 0 8px}',
 '#musicLinkForm{display:grid;gap:7px}#musicLinkForm label{font:600 11px system-ui;display:grid;gap:4px}#musicLinkForm input{box-sizing:border-box;width:100%;min-width:0;padding:9px;border:1px solid #ad8e86;border-radius:5px;background:#fffaf5;color:#302625;font:13px system-ui}#musicLinkForm label.music-link-check{display:flex;align-items:center;gap:6px}#musicLinkForm input[type=checkbox]{width:auto}',
 '#musicLinkForm button{background:#462831;color:#fff}#musicLinkStatus{font:12px/1.45 system-ui;margin:8px 0}#musicLinkPreview iframe,#musicLinkPreview audio{display:block;width:100%;border:0;border-radius:6px}#musicLinkPreview a{font:12px system-ui;color:#783e58}#musicLinkSaved{display:grid;gap:5px;max-height:180px;overflow:auto}#musicLinkSaved .music-link-row{display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid #dfcbc1}#musicLinkSaved .music-link-row span{flex:1;min-width:110px;overflow-wrap:anywhere;font:12px system-ui}#musicLinkSection[hidden],#musicLinkPreview[hidden]{display:none!important}',
  "#profileMusicDialog{width:min(650px,calc(100vw - 24px));max-height:min(88vh,820px);padding:18px;overflow:auto}\n#profileMusicDialog #biglwaPlaylistArea{display:grid;gap:12px;margin:12px 0 14px;padding:13px;border:1px solid #ddc6bb;border-radius:13px;background:linear-gradient(145deg,#fff8f0,#f8ede6);color:#31252a}\n#profileMusicDialog .playlist-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 0 9px;border-bottom:1px solid #e3cfc5}\n#profileMusicDialog .playlist-heading-copy{display:grid;gap:3px;min-width:0}\n#profileMusicDialog .playlist-heading-copy h3{margin:0;font:600 20px/1.1 Georgia,serif;color:#35242b}\n#profileMusicDialog .playlist-heading-copy small{font:500 10px/1.35 system-ui;color:#806b69}\n#profileMusicDialog .playlist-add-toggle{position:relative;display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;min-height:42px;padding:0;border:1px dashed #754b5d;border-radius:7px;background:#4a2835;color:#fff8f2;font:400 27px/1 Georgia,serif;box-shadow:inset 0 0 0 3px rgba(255,244,232,.09),0 2px 0 #d8c1b7}\n#profileMusicDialog .playlist-add-toggle:before{content:\"\";position:absolute;inset:4px;border:1px dashed rgba(255,245,235,.54);border-radius:3px;pointer-events:none}\n#profileMusicDialog .playlist-menu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n#profileMusicDialog .playlist-menu-option{position:relative;display:grid;grid-template-rows:32px auto;align-content:start;justify-items:start;gap:7px;min-width:0;min-height:91px;padding:10px;text-align:left;border:1px dashed #b99a91;border-radius:7px;background:#fff9f3;color:#3c2c30;box-shadow:inset 0 0 0 3px rgba(255,255,255,.76)}\n#profileMusicDialog .playlist-menu-option:after{content:\"\";position:absolute;inset:4px;border:1px dashed rgba(157,111,111,.32);border-radius:4px;pointer-events:none}\n#profileMusicDialog .playlist-menu-icon{display:grid;place-items:center;width:29px;height:29px;border:1px solid #d3b3aa;border-radius:5px;background:#f2e4dc;color:#6e3b4a;font:600 18px/1 Georgia,serif}\n#profileMusicDialog .playlist-menu-option strong{font:750 11px/1.2 system-ui;color:#39272e}\n#profileMusicDialog .playlist-menu-option small{font:500 9px/1.3 system-ui;color:#806d6c}\n#profileMusicDialog .playlist-cover-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:8px}\n#profileMusicDialog .playlist-cover-tile{display:grid;grid-template-columns:54px minmax(0,1fr);align-items:center;gap:10px;min-width:0;min-height:74px;padding:9px;border:1px solid #e1cbc1;border-radius:8px;background:#fffaf5;color:#34282c;text-align:left;box-shadow:0 2px 0 rgba(105,70,70,.08)}\n#profileMusicDialog .playlist-cover-tile[aria-current=true]{border-color:#87485e;background:#f8eae5;box-shadow:inset 0 0 0 1px #87485e}\n#profileMusicDialog .playlist-cover-art{position:relative;display:block;width:52px;height:52px;overflow:hidden;border:1px solid #19151a;border-radius:3px;background:linear-gradient(135deg,#5d3549,#1a171e);box-shadow:2px 3px 5px rgba(0,0,0,.22)}\n#profileMusicDialog .playlist-cover-art:before{content:\"\";position:absolute;inset:3px;border:1px dashed rgba(255,235,220,.4);z-index:2;pointer-events:none}\n#profileMusicDialog .playlist-cover-art:after{content:\"\";position:absolute;inset:7px;border-radius:50%;background:repeating-radial-gradient(circle,#101015 0 1px,#38333a 2px 3px,#111015 4px 5px);box-shadow:inset 0 0 0 1px #71606a;transform:translateX(7%) rotate(-11deg);transition:transform .32s cubic-bezier(.2,.7,.2,1)}\n#profileMusicDialog .playlist-cover-tile:hover .playlist-cover-art:after{transform:translateX(17%) rotate(8deg)}\n#profileMusicDialog .playlist-cover-copy{display:grid;gap:5px;min-width:0}\n#profileMusicDialog .playlist-cover-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:750 12px/1.2 system-ui}\n#profileMusicDialog .playlist-cover-copy small{font:500 10px/1.3 system-ui;color:#816b69}\n#profileMusicDialog .playlist-empty{margin:0;padding:12px;border:1px dashed #d7bcb2;border-radius:7px;color:#806d69;font:500 11px/1.45 system-ui}\n#profileMusicDialog .playlist-create-form,#profileMusicDialog .playlist-search-form,#profileMusicDialog .playlist-url-form{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:0}\n#profileMusicDialog .playlist-create-form input,#profileMusicDialog .playlist-search-form input,#profileMusicDialog .playlist-url-form input{flex:1 1 170px;min-width:0;box-sizing:border-box;padding:9px 10px;border:1px solid #c5a9a0;border-radius:6px;background:#fffdf9;color:#34272b;font:12px system-ui}\n#profileMusicDialog .playlist-create-form button[type=submit],#profileMusicDialog .playlist-search-form button[type=submit],#profileMusicDialog .playlist-url-form button[type=submit]{background:#4b2936;color:#fffaf4;border-color:#4b2936}\n#profileMusicDialog .playlist-view-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}\n#profileMusicDialog .playlist-view-head>div{display:grid;gap:3px;min-width:0}\n#profileMusicDialog .playlist-view-head h4{margin:0;font:600 17px/1.15 Georgia,serif;color:#39272e;overflow-wrap:anywhere}\n#profileMusicDialog .playlist-view-head small{font:500 10px/1.3 system-ui;color:#806b69}\n#profileMusicDialog .playlist-back{padding:5px 8px!important;background:transparent!important;border-style:dashed!important}\n#profileMusicDialog .playlist-detail-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}\n#profileMusicDialog .playlist-detail-actions button:first-child{background:#4b2936;color:#fffaf4;border-color:#4b2936}\n#profileMusicDialog .playlist-more{position:relative}\n#profileMusicDialog .playlist-more summary{padding:7px 9px;border:1px solid #c5aaa0;border-radius:6px;background:#fffaf5;color:#4a333a;cursor:pointer;font:700 11px system-ui;list-style:none}\n#profileMusicDialog .playlist-more summary::-webkit-details-marker{display:none}\n#profileMusicDialog .playlist-more>div{position:absolute;right:0;top:calc(100% + 4px);z-index:12;display:grid;gap:4px;min-width:150px;padding:7px;border:1px solid #d7beb4;border-radius:7px;background:#fff9f1;box-shadow:0 6px 20px #321d2530}\n#profileMusicDialog .playlist-more>div button{text-align:left}\n#profileMusicDialog .playlist-tracklist{display:grid;gap:0;max-height:330px;overflow:auto;overscroll-behavior:contain;padding:0;margin:0;list-style:none;border-top:1px solid #e2cec4}\n#profileMusicDialog .playlist-track{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:9px 2px;border-bottom:1px solid #e6d5cc}\n#profileMusicDialog .playlist-track-meta{display:grid;gap:3px;min-width:0}\n#profileMusicDialog .playlist-track-meta strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 11px/1.25 system-ui;color:#3d2c31}\n#profileMusicDialog .playlist-track-meta small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 9px/1.25 system-ui;color:#806d6b}\n#profileMusicDialog .playlist-track-actions{display:flex;gap:4px;align-items:center}\n#profileMusicDialog .playlist-track-actions button{min-width:29px;min-height:28px;padding:5px!important}\n#profileMusicDialog .playlist-original-link{font:500 9px system-ui;color:#87465c}\n#profileMusicDialog .playlist-search-results{display:grid;gap:4px;max-height:190px;overflow:auto;padding:0;margin:0;list-style:none}\n#profileMusicDialog .playlist-search-results li{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 2px;border-bottom:1px solid #e7d6cc;font:600 10px/1.3 system-ui}\n#profileMusicDialog .playlist-search-results li span{min-width:0;overflow-wrap:anywhere}\n#profileMusicDialog .playlist-add-pending{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:10px;border:1px solid #d9bdb3;border-radius:7px;background:#fff7ef}\n#profileMusicDialog .playlist-add-pending strong{font:700 11px/1.3 system-ui;overflow-wrap:anywhere}\n#profileMusicDialog .playlist-status{min-height:14px;margin:0;color:#806a6a;font:500 10px/1.4 system-ui}\n#profileMusicDialog #musicLinkSection{margin:8px 0;border-radius:8px}\n#profileMusicDialog #profileMusicSavedArea,#profileMusicDialog .music-more-tools{margin:8px 0;border:1px solid #e1cec5;border-radius:8px;background:#fff9f3}\n#profileMusicDialog #profileMusicSavedArea>summary,#profileMusicDialog .music-more-tools>summary{padding:10px 12px;cursor:pointer;color:#49323a;font:700 11px system-ui;list-style:none}\n#profileMusicDialog #profileMusicSavedArea>summary::-webkit-details-marker,#profileMusicDialog .music-more-tools>summary::-webkit-details-marker{display:none}\n#profileMusicDialog .music-saved-count{float:right;color:#856c6d;font:600 10px system-ui}\n#profileMusicDialog #profileMusicSavedArea .music-song-list{padding:0 10px;margin:4px 0 10px}\n#profileMusicDialog .music-more-tools .music-footer{padding:0 10px 10px}\n#profileMusicDialog .playlist-menu-option:focus-visible,#profileMusicDialog .playlist-cover-tile:focus-visible,#profileMusicDialog .playlist-add-toggle:focus-visible{outline:3px solid #b46e89;outline-offset:2px}\n@media(max-width:520px){\n #profileMusicDialog .playlist-menu-grid{gap:5px}\n #profileMusicDialog .playlist-menu-option{min-height:82px;padding:8px}\n #profileMusicDialog .playlist-menu-option strong{font-size:10px}\n #profileMusicDialog .playlist-menu-option small{font-size:8px}\n #profileMusicDialog .playlist-cover-grid{grid-template-columns:1fr}\n #profileMusicDialog .playlist-add-pending{grid-template-columns:1fr}\n}\n#profileMusicDialog .playlist-cover-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}\n#profileMusicDialog .playlist-track{display:grid;grid-template-columns:46px minmax(0,1fr) auto;align-items:center;gap:9px}\n#profileMusicDialog .playlist-track-art,#profileMusicDialog .music-song-art{display:block;width:42px;height:42px;object-fit:cover;border-radius:5px;background:#e4d4c7}\n#profileMusicDialog .music-song{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:center;gap:9px}\n#profileMusicDialog .playlist-view-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap}\n#profileMusicDialog .playlist-view-head>div{flex:1 1 120px;min-width:0}\n@media(max-width:520px){#profileMusicDialog .playlist-track{grid-template-columns:38px minmax(0,1fr)}#profileMusicDialog .playlist-track-art,#profileMusicDialog .music-song-art{width:36px;height:36px}#profileMusicDialog .playlist-track-actions{grid-column:2}}\n@media(prefers-reduced-motion:reduce){#profileMusicDialog .playlist-cover-art:after{transition:none!important}}",
 ].join('\n');
 document.head.append(sheet);
}
function ensure(){
 const card=$('#studioApp .music-card');if(!card)return false;
 style();
 if(!$('#profileMusicOpen')){
  const button=document.createElement('button');button.type='button';button.id='profileMusicOpen';
  button.textContent='♫ tunes';button.setAttribute('aria-label','Choose a profile song');
  button.addEventListener('click',()=>open());card.append(button);
 }
 if(!state.dialog){
  const dialog=document.createElement('dialog');dialog.id='profileMusicDialog';
  dialog.setAttribute('aria-label','Profile song library');
  dialog.innerHTML='<div class="music-head"><h2>profile songs</h2><button type="button" data-track-action="close">×</button></div>'+
   '<p id="profileMusicCloudStatus" role="status"></p>'+
   '<section id="musicLinkSection" hidden><h3>＋ Add song link</h3><form id="musicLinkForm"><label>Song URL<input name="url" type="url" required maxlength="2000" placeholder="Paste a song link…" autocomplete="off"></label><label>Song title (optional)<input name="title" maxlength="100" placeholder="Name this song"></label><label class="music-link-check"><input type="checkbox" name="save" checked> Save to Tunes on this device</label><button type="submit">▶ Play link</button><button type="button" data-track-action="save-link">Save to profile</button></form><p id="musicLinkStatus" role="status" aria-live="polite"></p><div id="musicLinkPreview" hidden></div><div id="musicLinkSaved"></div></section>'+
   '<section id="biglwaPlaylistArea" hidden></section>'+
   '<details id="profileMusicSavedArea" class="music-saved-details"><summary>Saved to your profile <span class="music-saved-count">0 songs</span></summary><button type="button" data-track-action="save-playing" hidden>Save current SoundCloud song to profile</button><ul class="music-song-list" id="profileMusicSongList"></ul></details>'+
   '<details class="music-more-tools"><summary>More Music Box tools</summary><div class="music-footer" id="profileMusicOwnerButtons" hidden>'+
   '<button type="button" data-track-action="add">Add a song file</button>'+
   '<button type="button" data-track-action="backup">Back up device song</button>'+
   '<button type="button" data-track-action="check-save">Check save status</button></div></details>';
  dialog.addEventListener('click',event=>clickDialog(event).catch(error=>status(error.message)));
  dialog.addEventListener('close',closeLinkDialog);
  dialog.querySelector('#musicLinkForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;try{stopPlaylist();await playMusicLink(form.elements.url.value,form.elements.title.value,form.elements.save.checked)}catch(e){linkStatus(e.message)}finally{button.disabled=false}});
  document.body.append(dialog);state.dialog=dialog;
 }
 return true;
}
function render(){
 if(!ensure())return;
 if(state.owner)window.BigLWAMusicDiscovery?.attachTunes(state.dialog);
 else state.dialog?.querySelector('#biglwaLinkedTunes')?.remove();
 const ownerActions=$('#profileMusicOwnerButtons');ownerActions.hidden=!state.owner;drawLinks();const savePlaying=state.dialog.querySelector('[data-track-action="save-playing"]');if(savePlaying)savePlaying.hidden=!state.owner||!linkedSound;
 drawPlaylists();const savedCount=state.dialog.querySelector('#profileMusicSavedArea .music-saved-count');if(savedCount)savedCount.textContent=state.tracks.length+' song'+(state.tracks.length===1?'':'s');const list=$('#profileMusicSongList');list.replaceChildren();
 if(!state.tracks.length){
  const item=document.createElement('li');
  item.textContent=state.owner?'No account songs yet. All uploads start private.':'No songs published on this profile yet.';
  list.append(item);return;
 }
 for(const track of state.tracks){
  const li=document.createElement('li');li.className='music-song';
  const cover=document.createElement('img');cover.className='music-song-art';cover.alt='';cover.loading='lazy';hydrateSongArtwork(cover,{trackId:track.id,title:track.title,artist:track.artist});li.append(cover);
  const label=document.createElement('div');label.className='music-song-label';
  const name=document.createElement('strong');name.textContent=track.title||'Untitled song';
  const sub=document.createElement('small');sub.textContent=(track.artist||'Unknown artist')+' · '+(track.kind==='link'?'SoundCloud · ':'')+(track.public?'Public':'Private');
  label.append(name,sub);
  const actions=document.createElement('div');actions.className='music-song-actions';
  const button=(action,text)=>{
   const b=document.createElement('button');b.type='button';b.dataset.trackAction=action;b.dataset.trackId=track.id;
   b.textContent=text;actions.append(b);
  };
  button('play','▶ Play');
  if(state.owner){button('share',track.public?'Make private':'Publish');button('delete','Delete');button('playlist','+ Playlist');}
  li.append(label,actions);list.append(li);
 }
}

/* Private, UID-scoped playlist metadata; original media stays with its provider. */
const PLAYLIST_KEY='biglwaMusicPlaylistsV1';
let selectedPlaylist='',queue=null,playlistGeneration=0,playlistBusy=false,pendingPlaylistSong=null,playlistView='overview',playlistMenuOpen=false,playlistLinkToolsOpen=false;
const ownPlaylist=()=>state.owner&&state.uid&&window.BigLWAAccountStorage?.uid===state.uid&&window.BigLWAAccountStorage?.isReady&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode');
const bounded=(v,n=180)=>String(v||'').trim().slice(0,n);
function playlistRows(){if(!ownPlaylist())return [];try{const rows=JSON.parse(localStorage.getItem(PLAYLIST_KEY)||'[]');return Array.isArray(rows)?rows.filter(p=>p?.id&&Array.isArray(p.songs)).slice(0,30):[]}catch{return []}}
function storePlaylists(rows){if(!ownPlaylist())throw Error('Open your verified Studio to edit playlists.');localStorage.setItem(PLAYLIST_KEY,JSON.stringify(rows.slice(0,30)));drawPlaylists();}

const playlistCoverFile=async file=>{
 if(!file||!/^image\/(?:jpeg|png|webp)$/i.test(file.type)||file.size>5*1024*1024)throw Error('Choose a JPG, PNG or WebP image under 5 MB.');
 const bitmap=await createImageBitmap(file);
 try{
  const side=256,scale=Math.min(1,side/Math.max(bitmap.width,bitmap.height));
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');if(!context)throw Error('Image editor unavailable.');
  context.drawImage(bitmap,0,0,width,height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.68));
  if(!blob||blob.size>75*1024)throw Error('The resized cover is too large. Try a simpler image.');
  return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(Error('Could not read that cover image.'));reader.readAsDataURL(blob)});
 }finally{bitmap.close?.()}
};
let trackArtworkCache={uid:'',rows:{}};
function trackArtworkMap(){
 if(trackArtworkCache.uid===state.uid)return trackArtworkCache.rows;
 let rows={};try{const saved=JSON.parse(localStorage.getItem('biglwaMusicArtworkV1:'+state.uid)||'{}');if(saved&&typeof saved==='object')rows=saved}catch{}
 trackArtworkCache={uid:state.uid,rows};return rows;
}
function getTrackArtwork(id){const value=trackArtworkMap()[String(id||'')];return /^data:image\/(?:jpeg|png|webp);base64,/i.test(value||'')?value:''}
function saveTrackArtwork(id,image){
 if(!id||!/^data:image\/(?:jpeg|png|webp);base64,/i.test(image||''))return;
 const rows=trackArtworkMap();rows[String(id)]=image;
 const keys=Object.keys(rows);while(keys.length>12)delete rows[keys.shift()];
 trackArtworkCache={uid:state.uid,rows};
 try{localStorage.setItem('biglwaMusicArtworkV1:'+state.uid,JSON.stringify(rows))}catch{status('Album art was read, but this browser is out of storage space.')}
}
async function readEmbeddedMp3Artwork(file){
 if(!file||!/^audio\/mpeg$/i.test(file.type||'')&&!/\.mp3$/i.test(file.name||''))return '';
 try{
  const bytes=new Uint8Array(await file.slice(0,Math.min(file.size,7*1024*1024)).arrayBuffer());
  if(bytes[0]!==73||bytes[1]!==68||bytes[2]!==51)return '';
  const version=bytes[3],tagSize=((bytes[6]&127)<<21)|((bytes[7]&127)<<14)|((bytes[8]&127)<<7)|(bytes[9]&127);
  let offset=10,limit=Math.min(bytes.length,10+tagSize);
  while(offset+10<=limit){
   const id=String.fromCharCode(...bytes.slice(offset,offset+4));if(!/^[A-Z0-9]{4}$/.test(id))break;
   const n=version===4?((bytes[offset+4]&127)<<21)|((bytes[offset+5]&127)<<14)|((bytes[offset+6]&127)<<7)|(bytes[offset+7]&127):((bytes[offset+4]<<24)|(bytes[offset+5]<<16)|(bytes[offset+6]<<8)|bytes[offset+7]);
   if(n<1||offset+10+n>limit)break;
   if(id==='APIC'){
    const frame=bytes.subarray(offset+10,offset+10+n);let pos=1;
    while(pos<frame.length&&frame[pos]!==0)pos++;
    if(pos+2>=frame.length)return '';
    pos+=2;const encoding=frame[0];
    if(encoding===1||encoding===2){while(pos+1<frame.length&&(frame[pos]!==0||frame[pos+1]!==0))pos+=2;pos+=2}
    else{while(pos<frame.length&&frame[pos]!==0)pos++;pos++}
    const image=frame.subarray(pos);
    const png=image[0]===137&&image[1]===80&&image[2]===78&&image[3]===71;
    const jpeg=image[0]===255&&image[1]===216&&image[2]===255;
    const webp=image[0]===82&&image[1]===73&&image[2]===70&&image[3]===70;
    if(!png&&!jpeg&&!webp||image.length>1500*1024)return '';
    const type=png?'image/png':jpeg?'image/jpeg':'image/webp';
    let binary='';for(let i=0;i<image.length;i+=0x8000)binary+=String.fromCharCode(...image.subarray(i,Math.min(i+0x8000,image.length)));
    return await compactArtwork('data:'+type+';base64,'+btoa(binary));
   }
   offset+=10+n;
  }
 }catch{}
 return '';
}
async function compactArtwork(dataUrl){
 try{
  const response=await fetch(dataUrl);if(!response.ok)return '';
  const bitmap=await createImageBitmap(await response.blob());
  try{
   const side=256,scale=Math.min(1,side/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx)return '';
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.68));if(!blob||blob.size>75*1024)return '';
   return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(Error('Artwork encoding failed'));reader.readAsDataURL(blob)});
  }finally{bitmap.close?.()}
 }catch{return ''}
}
function songThumbnail(song){
 const url=String(song?.url||song?.alternate||'');
 const youtube=url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/i);
 return youtube?'https://i.ytimg.com/vi/'+youtube[1]+'/hqdefault.jpg':getTrackArtwork(song?.trackId)||String(song?.artwork||'');
}
function hydrateSongArtwork(image,song){
 const immediate=songThumbnail(song);
 if(immediate){image.src=immediate;return}
 const linked=String(song?.url||song?.alternate||'');
 if(/^https:\/\/(?:www\.)?soundcloud\.com\//i.test(linked)){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500);
  fetch('https://soundcloud.com/oembed?format=json&url='+encodeURIComponent(linked),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'}).then(response=>response.ok?response.json():null).then(data=>{
   const url=String(data?.thumbnail_url||'');let parsed;try{parsed=new URL(url)}catch{return}
   if(image.isConnected&&parsed.protocol==='https:'&&/(^|\.)sndcdn\.com$/i.test(parsed.hostname))image.src=parsed.href;
  }).catch(()=>{}).finally(()=>clearTimeout(timeout));
 }
 if(window.BigLWATrackArtwork&&song?.title&&song?.artist){
  window.BigLWATrackArtwork(song.artist,song.title).then(url=>{if(url&&image.isConnected)image.src=url}).catch(()=>{});
 }
}
function choosePlaylistCover(id){
 const host=$('#biglwaPlaylistArea');if(!host||!ownPlaylist())return;
 const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
 input.addEventListener('change',async()=>{
  const file=input.files?.[0];input.remove();if(!file)return;
  try{
   const cover=await playlistCoverFile(file);
   storePlaylists(playlistRows().map(item=>item.id===id?{...item,coverImage:cover}:item));
   playlistStatus('Playlist cover saved on this device.');
  }catch(error){playlistStatus(error.message||'Could not save playlist cover.')}
 });
 host.append(input);input.click();
}

function playlistSong(raw){
 const parsed=parseMusicLink(raw?.url),id=bounded(raw?.trackId,100);
 if(!parsed&&!id&&!bounded(raw?.title))return null;
 const title=bounded(raw.title||parsed?.title||'Untitled song'),artist=bounded(raw.artist||raw.creator,120);
 const alternate=parseMusicLink(raw.alternate);
 return {key:id?'profile:'+id:parsed?'link:'+parsed.url:'meta:'+title.toLowerCase()+'|'+artist.toLowerCase(),trackId:id||'',url:parsed?.url||'',title,artist,provider:parsed?.provider||(id?'Account audio':'Unmatched'),alternate:alternate?.url||'',artwork:/^https:\/\/(?:[^/]+\.)?(?:mzstatic\.com|sndcdn\.com|ytimg\.com)\//i.test(raw?.artwork||'')?raw.artwork:''};
}
function parsePlaylistImport(fileName,content){
 const raw=String(content||'');
 if(raw.length>2000000)throw Error('Playlist files must be 2 MB or smaller.');
 const extension=String(fileName||'').toLowerCase().split('.').pop();
 let name=bounded(String(fileName||'Imported playlist').replace(/\.(?:m3u8?|csv|json|txt)$/i,''),80)||'Imported playlist';
 const songs=[],seen=new Set();
 const add=value=>{
  const row=typeof value==='string'?{url:value}:value||{};
  let url=bounded(row.url||row.uri||row.trackUrl||row.track_url||row.external_urls?.spotify?.url||row.externalUrls?.spotify||row.track?.external_urls?.spotify||'',2000);
  const spotifyUri=url.match(/^spotify:track:([A-Za-z0-9]{22})$/);
  if(spotifyUri)url='https://open.spotify.com/track/'+spotifyUri[1];
  const artists=row.artist||row.artistName||row.artist_name||row.artists?.map?.(x=>typeof x==='string'?x:x.name).filter(Boolean).join(', ')||row.track?.artists?.map?.(x=>x.name).filter(Boolean).join(', ')||'';
  const title=bounded(row.title||row.trackName||row.track_name||row.name||row.track?.name||'',180);
  const song=playlistSong({url,title,artist:artists,trackId:row.trackId||row.track_id||''});
  if(song&&!seen.has(song.key)){seen.add(song.key);songs.push(song);}
 };
 const csvLine=line=>{
  const cells=[];let value='',quoted=false;
  for(let i=0;i<line.length;i++){
   const ch=line[i];
   if(ch==='"'&&quoted&&line[i+1]==='"'){value+='"';i++}
   else if(ch==='"')quoted=!quoted;
   else if(ch===','&&!quoted){cells.push(value);value=''}
   else value+=ch;
  }
  cells.push(value);return cells.map(x=>x.trim());
 };
 if(extension==='json'||/^\s*[\[{]/.test(raw)){
  const data=JSON.parse(raw);
  const rows=Array.isArray(data)?data:data?.songs||data?.tracks||data?.items||data?.playlist?.tracks?.items||[];
  if(!Array.isArray(data))name=bounded(data?.name||data?.title||name,80)||name;
  rows.slice(0,500).forEach(row=>add(row?.track||row));
 }else if(extension==='m3u'||extension==='m3u8'||/^\s*#EXTM3U/i.test(raw)){
  let meta={};
  for(const line of raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
   if(/^#EXTINF:/i.test(line)){
    const label=line.slice(line.indexOf(',')+1).trim(),parts=label.split(/\s+-\s+/,2);
    meta=parts.length===2?{artist:parts[0],title:parts[1]}:{title:label};
   }else if(!line.startsWith('#')){add({...meta,url:line});meta={};}
  }
 }else if(extension==='csv'){
  const lines=raw.split(/\r?\n/).filter(x=>x.trim());
  if(lines.length){
   const header=csvLine(lines[0]).map(x=>x.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim());
   const hasHeader=header.some(x=>/track name|title|track uri|track url|artist name|url|uri/.test(x));
   const rows=hasHeader?lines.slice(1):lines;
   const columns=hasHeader?{
    title:header.findIndex(x=>/^(track name|title|name)$/.test(x)),
    artist:header.findIndex(x=>/^(artist name|artist name s|artist names|artist|artists)$/.test(x)),
    url:header.findIndex(x=>/^(track uri|track url|url|uri|link|external url)$/.test(x))
   }:{title:0,artist:1,url:2};
   for(const line of rows){const cells=csvLine(line);add({title:cells[columns.title]||'',artist:cells[columns.artist]||'',url:cells[columns.url]||''});}
  }
 }else{
  for(const line of raw.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'))){
   if(/^https:\/\//i.test(line)||/^spotify:track:/i.test(line))add({url:line});
   else if(line.includes('|')){const parts=line.split('|').map(x=>x.trim());add({title:parts[0],artist:parts[1]||'',url:parts[2]||''});}
   else if(/\s+-\s+/.test(line)){const parts=line.split(/\s+-\s+/,2);add({artist:parts[0],title:parts[1]});}
  }
 }
 if(!songs.length)throw Error('No supported songs were found. Use a Spotify, SoundCloud, YouTube or audio link, or a playlist export with track details.');
 return {name,songs:songs.slice(0,150)};
}

function playlistButton(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>Promise.resolve().then(fn).catch(e=>playlistStatus(e.message));return b}
function playlistStatus(message){const p=$('#biglwaPlaylistStatus');if(p)p.textContent=message;else status(message)}
function playlistActive(){const rows=playlistRows();return rows.find(p=>p.id===selectedPlaylist)||rows[0]}
function newPlaylist(name){const rows=playlistRows();if(rows.length>=30)throw Error('Maximum 30 playlists.');name=bounded(name,80);if(!name)throw Error('Enter a playlist name.');const p={id:crypto.randomUUID(),name,songs:[]};selectedPlaylist=p.id;playlistView='tracks';playlistMenuOpen=false;playlistLinkToolsOpen=false;storePlaylists([...rows,p]);return p}
function addPlaylistSong(raw,id=selectedPlaylist){
 const song=playlistSong(raw);if(!song)throw Error('No supported song information.');
 let p=playlistRows().find(x=>x.id===id)||playlistActive();if(!p)p=newPlaylist('My playlist');
 const rows=playlistRows();if(p.songs.some(x=>x.key===song.key||(song.url&&x.url===song.url))){playlistStatus('Already in '+p.name+'.');return}
 if(p.songs.length>=150)throw Error('Playlist is full (150 songs).');
 selectedPlaylist=p.id;storePlaylists(rows.map(x=>x.id===p.id?{...x,songs:[...x.songs,song]}:x));playlistStatus('Added to '+p.name+' · saved in your account sync queue.');
}
function trackEntry(t){return {trackId:t.id,title:t.title,artist:t.artist,url:t.kind==='link'?(t.sourceUrl||t.url):''}}
function editPlaylist(id,fn){storePlaylists(playlistRows().map(p=>p.id===id?fn(p):p))}
function stopPlaylist(){playlistGeneration++;queue=null;if('mediaSession' in navigator){for(const key of ['play','pause','nexttrack','previoustrack'])try{navigator.mediaSession.setActionHandler(key,null)}catch{}}}
function mediaControls(song){
 if(!('mediaSession' in navigator))return;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:song.title,artist:song.artist||'BIG LWA',album:queue?.name||'Tunes'});
 const audio=$('#studioAudio');navigator.mediaSession.setActionHandler('play',()=>audio?.play().catch(()=>{}));navigator.mediaSession.setActionHandler('pause',()=>audio?.pause());navigator.mediaSession.setActionHandler('nexttrack',()=>stepPlaylist(1));navigator.mediaSession.setActionHandler('previoustrack',()=>stepPlaylist(-1));
 }catch{}
}
async function playQueueSong(){
 const q=queue;if(!q||!ownPlaylist()||q.uid!==state.uid)return stopPlaylist();
 const song=q.songs[q.index];if(!song)return stopPlaylist();
 const gen=++playlistGeneration,valid=()=>queue===q&&gen===playlistGeneration&&ownPlaylist()&&q.uid===state.uid;
 const audio=$('#studioAudio');audio?.pause();stopLinkedSound();clearLinkPreview();if('mediaSession' in navigator)for(const key of ['play','pause','nexttrack','previoustrack'])try{navigator.mediaSession.setActionHandler(key,null)}catch{}
 const track=state.tracks.find(t=>t.id===song.trackId);
 const link=parseMusicLink(q.preferMatch?(song.alternate||song.url):(song.url||song.alternate));
 if(track&&(!q.preferMatch||!song.alternate)){
   await play(track,valid);if(valid()&&track.kind!=='link')mediaControls(song);
 }else if(link){
   if(link.kind==='audio'){
    resetLinkPlayer();await window.BigLWAStudioMusic.playLinkedTrack({...link,title:song.title},valid);if(valid()){state.dialog?.close();mediaControls(song)}
   }else if(link.provider==='SoundCloud'){
    resetLinkPlayer();mountSoundCloud({...link,title:song.title,artist:song.artist});state.dialog?.close();
   }else{
    // Keep provider video visible. Do not extract audio or defeat background-play restrictions.
    open();if(!valid())return;await playMusicLink(link.url,song.title,false);
    if(!valid())return;const host=$('#musicLinkPreview');host?.scrollIntoView({block:'nearest'});
    const controls=document.createElement('div');controls.className='playlist-toolbar';controls.append(playlistButton('Previous song',()=>stepPlaylist(-1)),playlistButton('Next song',()=>stepPlaylist(1)));host?.append(controls);
    if(link.provider==='YouTube'){const frame=host?.querySelector('iframe');if(frame)window.BigLWAStreamGuide?.attachVisiblePlaylistVideo?.(frame,valid,()=>stepPlaylist(1),player=>{if(valid()&&frame.isConnected)playlistVideoPlayer=player;else try{player.destroy()}catch{}})}
    playlistStatus('Playing '+song.title+' in the official '+link.provider+' player. Open the original app for supported background listening.');
   }
 }else{open();playlistStatus('No playable match for '+song.title+'. Use Sync playlist or choose another track.')}
 if(valid())drawPlaylists();
}
function stepPlaylist(delta){if(!queue)return;const next=queue.index+delta;if(next<0||next>=queue.songs.length){stopPlaylist();return}queue.index=next;void playQueueSong().catch(e=>playlistStatus(e.message))}
function startPlaylist(p,index=0,shuffle=false,preferMatch=false){if(!p?.songs.length)throw Error('Add songs first.');let songs=p.songs.slice();if(shuffle){for(let i=songs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[songs[i],songs[j]]=[songs[j],songs[i]]}index=0}queue={uid:state.uid,name:p.name,songs,index,preferMatch};return playQueueSong()}
function bindPlaylistAudio(){const audio=$('#studioAudio');if(audio&&!audio.dataset.playlistBound){audio.dataset.playlistBound='1';audio.addEventListener('ended',()=>{if(queue&&ownPlaylist())stepPlaylist(1)})}}
async function syncPlaylist(){
 if(playlistBusy||!ownPlaylist())return;
 let p=playlistActive();if(!p)p=newPlaylist('My playlist');const uid=state.uid,id=p.id;
 const valid=()=>ownPlaylist()&&state.uid===uid&&playlistRows().some(x=>x.id===id);
 playlistBusy=true;playlistStatus('Syncing saved profile songs and linked tracks…');
 try{
  await refresh();if(!valid())return;
  const originals=[...state.tracks.map(trackEntry),...savedLinks(),...(window.BigLWAMusicDiscovery?.getSaved?.()||[])];
  const record=await window.BigLWAStudioMusic?.getLocalRecord?.().catch(()=>null);
  if(record?.title&&!originals.some(x=>bounded(x.title).toLowerCase()===bounded(record.title).toLowerCase()))originals.push({title:record.title,artist:record.artist});
  if(!valid())return;
  const next=playlistRows().find(x=>x.id===id).songs.slice();
  for(const raw of originals){const song=playlistSong(raw);if(song&&!next.some(x=>x.key===song.key||(song.url&&x.url===song.url)))next.push(song);if(next.length>=150)break}
  editPlaylist(id,x=>({...x,songs:next.slice(0,150)}));
  let matches=0,checked=0;
  // Limit each sync to a few metadata lookups to avoid quota spikes. Subsequent syncs continue.
  for(const song of next.filter(x=>!x.url&&!x.alternate&&x.title&&!x.matchChecked).sort((a,b)=>(a.matchAttempt||0)-(b.matchAttempt||0)).slice(0,8)){
   if(!valid())break;
   playlistStatus('Finding a match for '+song.title+'…');
   const tools=window.BigLWALinkTools;let ranked=[];
   if(tools?.findMusic){const result=await tools.findMusic(song.title,song.artist,0,valid).catch(()=>null);ranked=result?.rows||[]}
   if(!valid())break;
   const hit=ranked.find(x=>x.matchScore>=86&&/^[A-Za-z0-9_-]{11}$/.test(x.videoId||''));
   if(hit){editPlaylist(id,p=>({...p,songs:p.songs.map(x=>x.key===song.key?{...x,alternate:'https://www.youtube.com/watch?v='+hit.videoId,matchTitle:bounded(hit.title),matchChecked:true}:x)}));matches++}else editPlaylist(id,p=>({...p,songs:p.songs.map(x=>x.key===song.key?{...x,matchAttempt:Date.now()}:x)}));checked++;
  }
  if(valid()){void window.BigLWAAccountStorage?.flush?.();playlistStatus('Sync queued · '+playlistRows().find(x=>x.id===id).songs.length+' songs · '+matches+' likely YouTube matches ('+checked+' checked). Originals preserved; unmatched songs can be retried.')}
 }finally{playlistBusy=false;drawPlaylists()}
}
async function importPlaylistFile(file){
 if(!file)return;
 try{
  const imported=parsePlaylistImport(file.name,await file.text()),rows=playlistRows();
  if(rows.length>=30)throw Error('Maximum 30 playlists. Remove one before importing another.');
  const playlist={id:crypto.randomUUID(),name:imported.name,songs:imported.songs};
  selectedPlaylist=playlist.id;playlistView='tracks';playlistMenuOpen=false;playlistLinkToolsOpen=false;
  storePlaylists([...rows,playlist]);
  playlistStatus('Imported '+playlist.songs.length+' tracks. Link-based songs are ready to play; title-only rows can be matched from Sync library.');
 }catch(error){playlistStatus(error.message||'Could not import that playlist.');}
}

function drawPlaylists(){
 const host=$('#biglwaPlaylistArea'),links=$('#musicLinkSection');
 if(!host)return;
 host.hidden=!ownPlaylist();
 if(host.hidden){host.replaceChildren();if(links)links.hidden=true;return;}
 const rows=playlistRows(),p=playlistActive();
 if(p)selectedPlaylist=p.id;
 const previous=host.querySelector('#biglwaPlaylistStatus')?.textContent||'';
 host.replaceChildren();
 const make=(tag,cls,text='')=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
 const header=make('div','playlist-header'),heading=make('div','playlist-heading-copy');
 heading.append(make('h3','', 'Playlists'),make('small','',rows.length?rows.length+' collection'+(rows.length===1?'':'s')+' · yours to arrange':'A little library for your sound'));
 const plus=make('button','playlist-add-toggle','+');plus.type='button';plus.title='Create or import a playlist, or add songs';plus.setAttribute('aria-label','Playlist actions');plus.setAttribute('aria-expanded',String(playlistMenuOpen));plus.onclick=()=>{playlistMenuOpen=!playlistMenuOpen;playlistView='overview';playlistLinkToolsOpen=false;drawPlaylists();};
 header.append(heading,plus);host.append(header);
 const statusLine=make('p','playlist-status',previous);statusLine.id='biglwaPlaylistStatus';statusLine.setAttribute('role','status');statusLine.setAttribute('aria-live','polite');host.append(statusLine);
 const renderCards=()=>{
  if(!rows.length){host.append(make('p','playlist-empty','No playlists yet. Use the stitched + to make one or import a playlist export.'));return;}
  const grid=make('div','playlist-cover-grid');
  rows.forEach(item=>{
   const tile=make('button','playlist-cover-tile');tile.type='button';tile.setAttribute('aria-current',String(item.id===selectedPlaylist));tile.setAttribute('aria-label',item.name+', '+item.songs.length+' songs');
   const art=make('span','playlist-cover-art');art.setAttribute('aria-hidden','true');if(/^data:image\/(?:jpeg|png|webp);base64,/i.test(item.coverImage||'')){const image=make('img');image.src=item.coverImage;image.alt='';image.loading='lazy';art.append(image)}
   const copy=make('span','playlist-cover-copy');copy.append(make('strong','',item.name),make('small','',item.songs.length+' song'+(item.songs.length===1?'':'s')));
   tile.append(art,copy);tile.onclick=()=>{selectedPlaylist=item.id;playlistView='tracks';playlistMenuOpen=false;playlistLinkToolsOpen=false;drawPlaylists();};grid.append(tile);
  });
  host.append(grid);
 };
 const menuOption=(symbol,title,detail,fn)=>{
  const button=make('button','playlist-menu-option');button.type='button';
  const icon=make('span','playlist-menu-icon',symbol);icon.setAttribute('aria-hidden','true');
  button.append(icon,make('strong','',title),make('small','',detail));button.onclick=fn;return button;
 };
 if(playlistMenuOpen){
  const menu=make('div','playlist-menu-grid');
  menu.append(
   menuOption('+','New playlist','Start a fresh mix',()=>{playlistMenuOpen=false;playlistView='new';drawPlaylists();}),
   menuOption('⇧','Import playlist','CSV, M3U or JSON',()=>{
    const input=make('input','');input.type='file';input.accept='.csv,.m3u,.m3u8,.json,.txt,text/csv,application/json,audio/x-mpegurl';input.hidden=true;
    input.addEventListener('change',()=>{const file=input.files?.[0];input.remove();importPlaylistFile(file)});host.append(input);input.click();
   }),
   menuOption('♫','Add songs','Search or paste a link',()=>{
    if(!playlistActive())newPlaylist('My playlist');
    playlistView='add';playlistMenuOpen=false;playlistLinkToolsOpen=false;drawPlaylists();
   })
  );
  host.append(menu);
 }
 if(pendingPlaylistSong){
  const pending=make('div','playlist-add-pending');
  const copy=make('div','');copy.append(make('strong','', 'Add “'+pendingPlaylistSong.title+'” to a playlist?'));
  const controls=make('div','playlist-detail-actions');
  if(rows.length){
   const select=make('select','');select.setAttribute('aria-label','Choose a playlist');
   rows.forEach(item=>{const option=make('option','',item.name);option.value=item.id;select.append(option);});
   select.value=selectedPlaylist||rows[0].id;
   const add=playlistButton('Add song',()=>{if(!pendingPlaylistSong)return;selectedPlaylist=select.value;const value=pendingPlaylistSong;pendingPlaylistSong=null;addPlaylistSong(value,selectedPlaylist);});
   const cancel=playlistButton('Cancel',()=>{pendingPlaylistSong=null;drawPlaylists();});
   controls.append(select,add,cancel);
  }else{
   controls.append(playlistButton('Create playlist',()=>{playlistView='new';playlistMenuOpen=false;drawPlaylists();}),playlistButton('Cancel',()=>{pendingPlaylistSong=null;drawPlaylists();}));
  }
  pending.append(copy,controls);host.append(pending);
 }
 if(playlistView==='new'){
  const form=make('form','playlist-create-form'),input=make('input',''),submit=make('button','');
  input.type='text';input.placeholder='Give your playlist a name';input.maxLength=80;input.required=true;input.setAttribute('aria-label','Playlist name');
  submit.type='submit';submit.textContent='Create playlist';
  form.append(input,submit);form.onsubmit=event=>{event.preventDefault();try{newPlaylist(input.value);}catch(error){playlistStatus(error.message);}};
  host.append(form);
  renderCards();
 }
 if(playlistView==='overview')renderCards();
 if(playlistView==='tracks'&&p){
  const viewHead=make('div','playlist-view-head'),copy=make('div','');
  copy.append(make('h4','',p.name),make('small','',p.songs.length+' song'+(p.songs.length===1?'':'s')));
  const back=playlistButton('← Playlists',()=>{playlistView='overview';playlistMenuOpen=false;drawPlaylists();});back.className='playlist-back';
  viewHead.append(copy,playlistButton(p.coverImage?'Change cover':'Add cover image',()=>choosePlaylistCover(p.id)),back);host.append(viewHead);
  const actions=make('div','playlist-detail-actions');
  actions.append(
   playlistButton('▶ Play',()=>startPlaylist(p)),
   playlistButton('Shuffle',()=>startPlaylist(p,0,true)),
   playlistButton('Add songs',()=>{playlistView='add';playlistLinkToolsOpen=false;drawPlaylists();})
  );
  const more=make('details','playlist-more'),summary=make('summary','','More');
  const moreItems=make('div','');
  more.append(summary,moreItems);
  moreItems.append(
   playlistButton('Previous track',()=>stepPlaylist(-1)),
   playlistButton('Next track',()=>stepPlaylist(1)),
   playlistButton('Play matched videos',()=>startPlaylist(p,0,false,true)),
   playlistButton('Sync library',syncPlaylist),
   playlistButton('Rename playlist',()=>{const next=prompt('Playlist name',p.name);if(next?.trim())editPlaylist(p.id,x=>({...x,name:bounded(next,80)}));}),
   playlistButton('Delete playlist',()=>{if(confirm('Delete this playlist? Songs in your profile will stay.')){if(queue?.name===p.name)stopPlaylist();selectedPlaylist='';playlistView='overview';storePlaylists(rows.filter(x=>x.id!==p.id));}})
  );
  actions.append(more);host.append(actions);
  if(!p.songs.length)host.append(make('p','playlist-empty','This playlist is empty. Add songs to start the mix.'));
  else{
   const list=make('ol','playlist-tracklist');
   p.songs.forEach((song,index)=>{
    const item=make('li','playlist-track'),meta=make('div','playlist-track-meta');
    const artwork=make('img','playlist-track-art');artwork.alt='';artwork.loading='lazy';hydrateSongArtwork(artwork,song);item.append(artwork);
    meta.append(make('strong','',song.title),make('small','',[song.artist,song.provider,song.alternate?'Video match available':''].filter(Boolean).join(' · ')));
    const buttons=make('div','playlist-track-actions');
    buttons.append(
     playlistButton('▶',()=>startPlaylist(p,index)),
     playlistButton('↑',()=>{if(index>0)editPlaylist(p.id,x=>{const songs=x.songs.slice();[songs[index-1],songs[index]]=[songs[index],songs[index-1]];return {...x,songs};});}),
     playlistButton('↓',()=>{if(index<p.songs.length-1)editPlaylist(p.id,x=>{const songs=x.songs.slice();[songs[index+1],songs[index]]=[songs[index],songs[index+1]];return {...x,songs};});}),
     playlistButton('×',()=>editPlaylist(p.id,x=>({...x,songs:x.songs.filter(y=>y.key!==song.key)})))
    );
    item.append(meta,buttons);
    const original=parseMusicLink(song.alternate||song.url)?.url;
    if(original){const link=make('a','','Original ↗');link.href=original;link.target='_blank';link.rel='noopener noreferrer';link.className='playlist-original-link';meta.append(link);}
    list.append(item);
   });
   host.append(list);
  }
  bindPlaylistAudio();
 }
 if(playlistView==='add'){
  const target=playlistActive();
  const viewHead=make('div','playlist-view-head'),copy=make('div','');
  copy.append(make('h4','', 'Add songs for LWA Radio'),make('small','',target?'Adding to '+target.name:'Choose a playlist first'),make('small','', 'Search or paste a link to add it to your mix. Linked songs play from the provider’s official player in the Music Box and can be sent to LWA Radio.'));
  const back=playlistButton('← Playlists',()=>{playlistView='overview';playlistLinkToolsOpen=false;drawPlaylists();});back.className='playlist-back';
  viewHead.append(copy,back);host.append(viewHead);
  const tools=make('div','playlist-detail-actions');
  tools.append(playlistButton('Sync library',syncPlaylist),playlistButton(playlistLinkToolsOpen?'Hide Tune links':'Tune link controls',()=>{playlistLinkToolsOpen=!playlistLinkToolsOpen;drawPlaylists();}));
  host.append(tools);
  const search=make('form','playlist-search-form'),query=make('input',''),find=make('button','');
  query.placeholder='Find a song for LWA Radio';query.required=true;query.setAttribute('aria-label','Search music for LWA Radio by title or artist');
  find.type='submit';find.textContent='Search music';search.append(query,find);host.append(search);
  const results=make('ul','playlist-search-results');results.id='playlistSearchResults';host.append(results);
  search.onsubmit=async event=>{
   event.preventDefault();const uid=state.uid,q=query.value.trim();if(!q)return;
   find.disabled=true;results.replaceChildren(make('li','', 'Searching music…'));
   try{
    const response=await window.BigLWAStreamGuide?.searchMusicVideos?.(q);
    if(!results.isConnected||!ownPlaylist()||state.uid!==uid)return;
    results.replaceChildren();
    for(const hit of (response?.rows||[]).slice(0,8)){
     if(!/^[A-Za-z0-9_-]{11}$/.test(hit.videoId||''))continue;
     const item=make('li',''),label=make('span','',hit.title+' · '+(hit.creator||'YouTube'));
     item.append(label,playlistButton('+ Add',()=>addPlaylistSong({url:'https://www.youtube.com/watch?v='+hit.videoId,title:hit.title,artist:hit.creator},target?.id)));
     results.append(item);
    }
    if(!results.children.length)results.append(make('li','', 'No music results. Try another search or paste a track link.'));
   }catch{if(results.isConnected)results.replaceChildren(make('li','', 'Music search is unavailable. Try again.'));}
   finally{find.disabled=false;}
  };
  const form=make('form','playlist-url-form'),url=make('input',''),add=make('button','');
  url.type='url';url.required=true;url.placeholder='Paste a Spotify, SoundCloud or YouTube song URL';url.setAttribute('aria-label','Song URL to add');
  add.type='submit';add.textContent='Add linked song';form.append(url,add);host.append(form);
  form.onsubmit=event=>{
   event.preventDefault();const link=parseMusicLink(url.value);if(!link){playlistStatus('Use a supported track or audio URL.');return;}
   addPlaylistSong(link,target?.id);url.value='';
  };
 }
 if(links){links.hidden=!state.owner||playlistView!=='add'||!playlistLinkToolsOpen;if(!links.hidden)drawLinks();}
}
async function addFromStream(raw){
 const user=await currentUser();if(!user||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own Studio to save music.');
 if(!state.owner||state.uid!==user.uid)await owner();if(!ownPlaylist())throw Error('Account storage is not ready.');
 pendingPlaylistSong=playlistSong(raw);if(!pendingPlaylistSong)throw Error('This source does not have a supported song link.');playlistView='overview';playlistMenuOpen=false;playlistLinkToolsOpen=false;open();$('#biglwaPlaylistArea')?.scrollIntoView({block:'start'});playlistStatus('Choose a playlist or create one, then confirm the song.');
}
window.BigLWAPlaylists=Object.freeze({addFromStream,open:()=>{playlistView='overview';playlistMenuOpen=false;open();$('#biglwaPlaylistArea')?.scrollIntoView({block:'start'})}});

function open(){if(!ensure())return;render();if(!state.dialog.open)state.dialog.showModal();if(!state.loading&&state.uid)refresh().catch(error=>status(error.message));}
async function playFromProfile(raw){
 const user=await currentUser();
 if(!user||document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)throw Error('Open your own Studio to add a song link.');
 if(!state.owner||state.uid!==user.uid)await owner();
 if(!state.owner||state.uid!==user.uid)throw Error('Sign in to your own Studio.');
 const track=parseMusicLink(raw);if(!track)throw Error('Paste a supported song link.');
 // Same private song library and playback path as Tunes, not a second store.
 stopPlaylist();open();if(track.provider==='SoundCloud')await saveProfileLink(track.url,track.title);await playMusicLink(raw,'',true);
}
window.BigLWAProfileMusicLibrary=Object.freeze({open,parseMusicLink,playFromProfile,saveProfileLink});
function selectPublic(track){
 const audio=$('#studioAudio');if(!audio)return;
 if(track.kind==='link'){const link=parseMusicLink(track.sourceUrl||track.url);if(link?.provider==='SoundCloud'){mountSoundCloud({...link,title:track.title,artist:track.artist},false);state.selected=track.id;}return;}
 audio.pause();audio.src=track.url;audio.load();state.selected=track.id;
 const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist');
 if(title)title.textContent=track.title||'Untitled song';
 if(artist)artist.textContent=track.artist||'Unknown artist';
}
async function refresh(){
 if(!state.uid||state.loading)return;
 state.loading=true;
 try{
  const expected=state.uid,own=state.owner;const response=await data(state.owner?'/me':'/'+encodeURIComponent(state.uid),{},state.owner);
  if(state.uid!==expected||state.owner!==own)return;state.tracks=response.tracks||[];
  render();
  const first=state.tracks.find(t=>t.public);
  if(!state.owner&&first&&!state.selected)selectPublic(first);
  status(state.owner?'Your account songs are private until you press Publish.':
    state.tracks.length?'Select a song to play.':'No public songs yet.');
 }finally{state.loading=false}
}
async function upload(file,title,artist){
 if(!state.owner)throw Error('Only the profile owner can upload.');
 if(!file||file.size>75*1024*1024)throw Error('Audio files must be under 75 MB.');
 const artwork=await readEmbeddedMp3Artwork(file);
 status('Uploading private song to your Big LWA account…');
 const params=new URLSearchParams({title:String(title||file.name).slice(0,100),artist:String(artist||'Unknown artist').slice(0,100)});
 const result=await data('?'+params.toString(),{method:'POST',headers:{'Content-Type':file.type||'audio/mpeg'},body:file},true);
 await refresh();
 if(artwork){const trackId=result?.track?.id||state.tracks.find(track=>track.title===String(title||file.name).slice(0,100)&&track.artist===String(artist||'Unknown artist').slice(0,100))?.id;if(trackId)saveTrackArtwork(trackId,artwork)}
 status('Saved to your account privately. '+(artwork?'Embedded MP3 artwork added to this browser. ':'')+'Publishing is a separate, explicit choice.');
}
async function play(track,valid=()=>true){
 if(!valid())return;
 resetLinkPlayer();
 if(track.kind==='link'){const link=parseMusicLink(track.sourceUrl||track.url);if(link?.provider!=='SoundCloud')throw Error('Invalid saved song link.');mountSoundCloud({...link,title:track.title,artist:track.artist});state.selected=track.id;state.dialog?.close();return;}
 const player=window.BigLWAStudioMusic?.playCloudTrack;
 if(!player)throw Error('The stereo is still loading.');
 const who=state.uid;
 if(track.public)await player(track,undefined,valid);
 else await player(track,async()=>(await api('/'+who+'/'+track.id,{},true)).blob(),valid);
 if(valid()){state.selected=track.id;state.dialog?.close();}
}
async function clickDialog(event){
 const target=event.target.closest('button');if(!target)return;
 const action=target.dataset.trackAction;
 if(action==='close'){state.dialog.close();return}
 if(action==='save-link'||action==='save-playing'){target.disabled=true;try{const form=$('#musicLinkForm'),track=action==='save-playing'?linkedSound?.track:{url:form.elements.url.value,title:form.elements.title.value};if(!track)throw Error('Choose a SoundCloud song first.');await saveProfileLink(track.url,track.title,track.artist);linkStatus('Saved privately to your profile.')}finally{target.disabled=false}return;}
 if(action==='add'){resetLinkPlayer();$('#studioTrackInput')?.click();return}
 if(action==='check-save'){
  const saved=await window.BigLWAStudioMusic?.getLocalRecord?.().catch(()=>null);
  status((saved?.audioBlob?'Device: saved':'Device: no local audio')+
    ' · Account: '+state.tracks.length+' private/public track(s). '+ 
    'Profile songs and playlist metadata sync to your account. Other Tunes bookmarks stay on this browser until imported with Sync playlist.');return;
 }
 if(action==='backup'){
  const saved=await window.BigLWAStudioMusic?.getLocalRecord?.();
  if(!saved?.audioBlob){status('No locally saved track found. Choose a file first.');return}
  await upload(saved.audioBlob,saved.title,saved.artist);return;
 }
 const track=state.tracks.find(item=>item.id===target.dataset.trackId);
 if(!track)return;
 target.disabled=true;
 try{
  if(action==='play'){stopPlaylist();await play(track);}
  if(action==='playlist'&&ownPlaylist())addPlaylistSong(trackEntry(track));
  if(state.owner&&action==='share'){
   await data('/'+state.uid+'/'+track.id,{
    method:'PATCH',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({public:!track.public})},true);
   await refresh();
  }
  if(state.owner&&action==='delete'&&confirm('Remove this song from your profile?')){
   await data('/'+state.uid+'/'+track.id,{method:'DELETE'},true);await refresh();
  }
 }finally{target.disabled=false}
}
async function owner(){
 const user=await currentUser();if(!user)return;
 if(state.owner&&state.uid===user.uid)return;
 pendingPlaylistSong=null;selectedPlaylist='';playlistView='overview';playlistMenuOpen=false;playlistLinkToolsOpen=false;stopPlaylist();resetLinkPlayer();$('#musicLinkForm')?.reset();linkStatus('');state.uid=user.uid;state.owner=true;state.selected='';render();await refresh();
}
async function visitor(profile){
 const uid=String(profile?.uid||'');if(!uid)return;
 selectedPlaylist='';playlistView='overview';playlistMenuOpen=false;playlistLinkToolsOpen=false;stopPlaylist();resetLinkPlayer();$('#musicLinkForm')?.reset();linkStatus('');state.uid=uid;state.owner=false;state.selected='';state.tracks=[];
 // A public profile must not inherit a song saved in the visitor's browser.
 const audio=$('#studioAudio');if(audio){audio.pause();audio.removeAttribute('src');audio.load()}
 const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist');
 if(title)title.textContent='Profile songs';if(artist)artist.textContent='Choose a published track';
 await refresh();
}
async function boot(){
 if(!ensure())return;
 const info=window.BigLWAStudioPreview?.state?.();
 if(info?.active&&info.username){
  const profile=await window.BigLWAUserDirectory?.loadPublicProfile?.(info.username);
  if(profile?.uid)return visitor(profile);
 }
 await owner();
}
window.addEventListener('biglwa:public-profile-ready',e=>visitor(e.detail).catch(err=>status(err.message)));
window.addEventListener('biglwa:music-local-upload',e=>{
 const {file,title,artist}=e.detail||{};
 if(!file)return;
 stopLinkedSound();owner().then(()=>upload(file,title,artist)).catch(err=>status('Saved on this device, but account backup did not finish: '+String(err?.message||err).slice(0,125)));
});
window.addEventListener('biglwa:session-verified',e=>{
 if(!e.detail?.signedIn){pendingPlaylistSong=null;selectedPlaylist='';playlistView='overview';playlistMenuOpen=false;playlistLinkToolsOpen=false;stopPlaylist();resetLinkPlayer();state.uid='';state.owner=false;state.tracks=[];state.selected='';render()}
 else boot().catch(()=>{});
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('#musicLinkPreview iframe[src*="youtube-nocookie.com"]')){clearLinkPreview();stopPlaylist();linkStatus('Open YouTube to continue listening in the background if supported.')}});
window.addEventListener('biglwa:account-storage-status',()=>{if(state.dialog?.open&&ownPlaylist()&&!playlistBusy)drawPlaylists()});
document.addEventListener('biglwa:module-close',ensure);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>boot().catch(()=>{}),{once:true});
else boot().catch(()=>{});
setTimeout(()=>boot().catch(()=>{}),1000);
})();
