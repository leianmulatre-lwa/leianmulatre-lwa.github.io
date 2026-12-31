/* Big LWA Stream — independent programming guide and radio directory.
No campus station is represented as an official BIG LWA partner.
Submitted videos are not scheduled until a moderator approves them. */
(function(){
 'use strict';
 if(window.BigLWAStreamGuide)return;
 const API='https://api.biglwa.com/stream/';
 const stations=[
['UCLA Radio','UCLA','California','https://uclaradio.com/'],
['KALX 90.7','UC Berkeley','California','https://kalx.berkeley.edu/'],
['KDVS 90.3','UC Davis','California','https://kdvs.org/'],
['KCSB 91.9','UC Santa Barbara','California','https://kcsbweb.as.ucsb.edu/'],
['KZSC 88.1','UC Santa Cruz','California','https://kzsc.org/'],
['KCR College Radio','San Diego State','California','https://kcr.sdsu.edu/'],
['KSJS 90.5','San José State','California','https://ksjs.org/'],
['KZSU 90.1','Stanford','California','https://kzsu.stanford.edu/'],
['KVRX 91.7','UT Austin','Texas','https://kvrx.org/'],
['Radio K / KUOM','University of Minnesota','Minnesota','https://radiok.org/'],
['WSUM 91.7','UW–Madison','Wisconsin','https://wsum.org/'],
['WCBN 88.3','University of Michigan','Michigan','https://wcbn.org/'],
['WVFS 89.7','Florida State','Florida','https://wvfs.fsu.edu/'],
['WUOG 90.5','University of Georgia','Georgia','https://wuog.org/'],
['KWVA 88.1','University of Oregon','Oregon','https://kwva.uoregon.edu/'],
['KPSU','Portland State','Oregon','https://kpsu.org/']
 ];
 const audioStreams={
0:'https://live.uclaradio.com/listen/ucla_radio/radio.mp3',
1:'https://stream.kalx.berkeley.edu:8443/kalx-128.mp3',
3:'https://kcsb.streamguys1.com/live',
4:'https://kzscfms1-geckohost.radioca.st/kzschigh',
6:'https://stream.rcast.net/263501',
7:'https://kzsu-streams.stanford.edu/kzsu-1-128.mp3',
11:'https://floyd.wcbn.org:8443/wcbn-hi.mp3'
 };
 const supplementalRadioSources=Object.freeze({
'KDVS 90.3':'https://listen.kdvs.org/stream',
'KVRX 91.7':'https://kvrx.org/now_playing/stream',
'WKDU 91.7':'https://streams.wkdu.org/listen.mp3',
'WUVT 90.7':'https://stream.wuvt.vt.edu/wuvt.aac'
 });
 function applyRadioSources(){stations.forEach((station,index)=>{if(!audioStreams[index]&&supplementalRadioSources[station[0]])audioStreams[index]=supplementalRadioSources[station[0]]})}
 applyRadioSources();
 const radioLookups=new Map(),radioUnavailable=new Set();
 let radioScan=null,radioTuneSequence=0;
 function resolveRadio(index){
if(audioStreams[index])return Promise.resolve(audioStreams[index]);
if(radioLookups.has(index))return radioLookups.get(index);
const station=stations[index],lookup=window.BigLWARadioDirectory?.findCollegeStream;
if(!station||!lookup)return Promise.resolve('');
const task=Promise.resolve().then(()=>lookup({name:station[0],state:station[2],homepage:station[3]})).then(match=>{
if(match?.stream&&/^https:\/\//.test(match.stream)){audioStreams[index]=match.stream;radioUnavailable.delete(index);return match.stream}
radioUnavailable.add(index);return '';
}).catch(()=>{radioUnavailable.add(index);return ''}).finally(()=>radioLookups.delete(index));
radioLookups.set(index,task);return task;
 }
 function refreshRadioCards(){if(root?.isConnected&&root.querySelector('#streamStations')){renderStations(root.querySelector('#streamStationSearch')?.value||'');renderGrid();updateRadioMath()}}
 function scanRadioSources(){
if(radioScan||!window.BigLWARadioDirectory?.findCollegeStream)return;
const missing=stations.map((_,i)=>i).filter(i=>!audioStreams[i]&&!radioUnavailable.has(i));
if(!missing.length)return;
let cursor=0;radioScan=Promise.all(Array.from({length:4},async()=>{while(cursor<missing.length){const i=missing[cursor++];await resolveRadio(i)}})).finally(()=>{radioScan=null;refreshRadioCards()});
 }
 async function tuneUnresolved(index){
const station=stations[index];if(!station)return;const seq=++radioTuneSequence;
const panel=root?.querySelector('#streamStations'),status=root?.querySelector('#streamStationStatus');
if(status)status.textContent='Finding a matching source for '+station[0]+'…';
const button=panel?.querySelector('[data-stream-radio-find="'+index+'"]');if(button){button.disabled=true;button.textContent='Connecting…'}
const stream=await resolveRadio(index);
if(seq!==radioTuneSequence||!root?.isConnected||!root.querySelector('#streamStations'))return;
refreshRadioCards();
if(stream){if(status?.isConnected)status.textContent='Source found for '+station[0]+'.';state.followGuide=false;selectStation(index)}
else if(status?.isConnected)status.textContent='No checked HTTPS source for '+station[0]+'. Try its station website or check again.';
 }
 let catalogReady=false;
 function recentVideos(){return window.BigLWADiscoveryCatalog?.data.videos||[]}
 const lowPriority=item=>/^(dream|owen-dreams|frequencies-528(?:-cosmic)?)$/i.test(item.id||'')||/^dream$/i.test(item.creator||'');
 function tvSources(){
const recent=recentVideos(),creators=new Set(recent.map(v=>v.creator.toLowerCase()));
return [...recent,...featured.filter(v=>!creators.has(String(v.creator||'').toLowerCase())),...ballroomChannels];
 }
 async function loadCatalog(){
const service=window.BigLWADiscoveryCatalog;if(!service)return;
const data=await service.load();
window.BigLWAVeve?.loadInterests?.().then(()=>{if(root?.isConnected)renderFeaturedSlots()}).catch(()=>[]);
for(const station of data.radio){
const normalized=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const existing=stations.findIndex(row=>normalized(row[3])===normalized(station.homepage)&&station.homepage||normalized(row[0])===normalized(station.name));
const index=existing<0?stations.length:existing;
if(existing<0)stations.push([station.name,station.school||'World radio',station.state,station.homepage||station.stream]);
if(station.stream&&/^https:\/\//.test(station.stream)&&!audioStreams[index])audioStreams[index]=station.stream;
}
applyRadioSources();catalogReady=true;
if(root?.querySelector('#streamStations'))scanRadioSources();
if(root?.isConnected){renderGrid();if(state.category==='lwa-tv'&&state.tvSection==='wla'&&root.querySelector('.wla-title-search'))return;if(!root.querySelector('#streamProgramQuery')?.value)renderCategory();else{renderStations(root.querySelector('#streamStationSearch')?.value||'');renderFeaturedSlots();}}
 }
 const categories=[['podcast','lwa radio','CH 01'],['lwa-tv','lwa tv','CH 02'],['live','live','CH 03'],['sqwibz','sqwidz','CH 04'],['music','music','CH 05']];
 const programmedCategories=()=>categories.filter(([id])=>id!=='music');
 const streamTrendingTopics=Object.freeze([
  {slug:'h3-podcast',title:'H3 Podcast',roomName:'H3 Podcast · Join the Tea',label:'TRENDING / INTERNET CULTURE',summary:'Live chatrooms for the H3 Podcast in BIG LWA. Watch the official live feed, then join the tea with the community.',sourceUrl:'https://www.youtube.com/@H3Podcast/live'}
 ]);
 function streamTrendingMarkup(){
  const cards=streamTrendingTopics.map(topic=>
   '<article class="stream-trending-card">'+
    '<div class="stream-trending-card-art" aria-hidden="true"><span>H3</span><small>THE TEA ROOM</small></div>'+
    '<div class="stream-trending-card-copy"><span class="stream-trending-kicker">'+escapeHTML(topic.label)+'</span>'+
    '<h3>'+escapeHTML(topic.title)+'</h3><p>'+escapeHTML(topic.summary)+'</p>'+
    '<div class="stream-trending-actions"><a href="'+escapeHTML(topic.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Official H3 live page ↗</a>'+
    '<button type="button" data-stream-open-topic-room="'+escapeHTML(topic.slug)+'">Join the Tea ↗</button></div></div></article>'
  ).join('');
  return '<section class="stream-trending" aria-labelledby="streamTrendingHeading">'+
   '<header class="stream-trending-head"><div><span class="stream-eyebrow">TRENDING NOW / INTERNET CULTURE</span>'+
   '<h2 id="streamTrendingHeading">join the conversation</h2>'+
   '<p>Community-curated topics with a room to talk. Trending here is an editorial pick, not a global popularity ranking.</p></div></header>'+
   '<div class="stream-trending-grid">'+cards+'</div>'+
   '<p class="stream-trending-status" data-stream-trending-status role="status" aria-live="polite">Open the official stream or join the BIG LWA community room.</p></section>';
 }

 const musicSources=[
{id:'spotify',label:'Spotify',about:'Saved tracks and playlists',scope:'Playlist read / library access'},
{id:'apple',label:'Apple Music',about:'Library and playlist sync',scope:'MusicKit user authorization'},
{id:'soundcloud',label:'SoundCloud',about:'Artist sounds and saved links',scope:'Authorized user access'},
{id:'youtube',label:'YouTube Music',about:'Playlist discovery and linking',scope:'Google/YouTube permissions to verify'}
 ];
 const bettyBoopEpisodes=[
["A Song a Day (1936)","https://archive.org/download/BettyBoopCartoons/Betty_Boop_A_Song_a_Day_1936_512kb.mp4"],
["Is My Palm Read (1932)","https://archive.org/download/BettyBoopCartoons/Betty_Boop_Is_My_Palm_Read_1932_512kb.mp4"],
["More Pep (1936)","https://archive.org/download/BettyBoopCartoons/Betty_Boop_More_Pep_1936_512kb.mp4"],
["Betty Boop's Ker-Choo (1932)","https://archive.org/download/BettyBoopCartoons/Betty_Boops_KerCho_1932_512kb.mp4"],
["The Candid Candidate (1937)","https://archive.org/download/BettyBoopCartoons/The_Candid_Candidate_1937_512kb.mp4"]
 ];
 const featured=[
{id:'dubois-kongo',category:'lwa-tv',section:'news',title:'Religion, the Kingdom of Kongo and the Slave Trade',creator:'Harvard Hutchins Center · John Thornton',subtitle:'W. E. B. Du Bois lecture series · archive',videoId:'arANJmBdy5s',url:'https://www.youtube.com/watch?v=arANJmBdy5s',source:'University lecture · archive',provider:'youtube',editorialPriority:true,tags:'religion African history political systems W E B Du Bois'},
{id:'dubois-wells',category:'lwa-tv',section:'news',title:'The Generative Sociology of Ida B. Wells',creator:'Harvard Hutchins Center · Jeffrey C. Stewart',subtitle:'W. E. B. Du Bois lecture series · archive',videoId:'l8hU8d-FtBk',url:'https://www.youtube.com/watch?v=l8hU8d-FtBk',source:'University lecture · archive',provider:'youtube',editorialPriority:true,tags:'Black women history sociology W E B Du Bois government'},
{id:'community-live-01',category:'lwa-tv',title:'Community live selection 01',creator:'Original YouTube uploader',subtitle:'Submitted live stream · availability determined by YouTube',videoId:'Q0zx1vpTghg',url:'https://www.youtube.com/watch?v=Q0zx1vpTghg',source:'Member-curated YouTube stream',provider:'youtube',chatEligible:true},
{id:'courage-live',category:'lwa-tv',title:'Courage the Cowardly Dog · YouTube stream',creator:'Original YouTube uploader',subtitle:'Cartoon stream · availability not guaranteed',videoId:'_RdBYV6TLV0',url:'https://www.youtube.com/watch?v=_RdBYV6TLV0',source:'Member-curated cartoon stream',provider:'youtube',chatEligible:true},
{id:'gravity-falls-live',category:'lwa-tv',title:'Gravity Falls · YouTube stream',creator:'Original YouTube uploader',subtitle:'Animation stream · availability not guaranteed',videoId:'eE1L08hNdW8',url:'https://www.youtube.com/watch?v=eE1L08hNdW8',source:'Member-curated cartoon stream',provider:'youtube',chatEligible:true},
{id:'community-live-04',category:'lwa-tv',title:'Community live selection 04',creator:'Original YouTube uploader',subtitle:'Submitted live stream · availability determined by YouTube',videoId:'DuUUTvBihaU',url:'https://www.youtube.com/watch?v=DuUUTvBihaU',source:'Member-curated YouTube stream',provider:'youtube',chatEligible:true},
{id:'owen-dreams',category:'podcast',title:'In Your Dreams with Owen Thiele',creator:'Unwell Network · Owen Thiele',subtitle:"Halsey's Mom Thought She Was Delusional",videoId:'iO9g2KEroiw',url:'https://www.youtube.com/watch?v=iO9g2KEroiw',source:'Podcast episode',provider:'youtube'},
{id:'nyt-daily',category:'podcast',title:'The Daily',creator:'The New York Times',subtitle:'Daily news podcast · official listing',url:'https://podcasts.apple.com/us/podcast/the-daily/id1200361736',source:'Podcast',provider:'podcast'},
{id:'soulection-001',category:'podcast',title:'Soulection Radio Mixtape 001',creator:'Soulection',subtitle:'13 Year Anniversary',url:'https://soulection.lnk.to/RadioMixtape001',source:'Mixtape / original release',provider:'mixtape'},
{id:'soulection-002',category:'podcast',title:'Soulection Radio Mixtape 002',creator:'Soulection',subtitle:'UNTITLED',url:'https://soulection.lnk.to/UNTITLED',source:'Mixtape / original release',provider:'mixtape'},
{id:'soulection-003',category:'podcast',title:'Soulection Radio Mixtape 003',creator:'Soulection',subtitle:'The Neptunes (Tribute)',url:'https://soulection.lnk.to/NeptunesTribute',source:'Mixtape / original release',provider:'mixtape'},
{id:'soulection-radio',category:'podcast',title:'Soulection Radio',creator:'Soulection',subtitle:'Curated radio sessions and playlists',url:'https://radio.soulection.com/',source:'Music radio / episodes',provider:'mixtape'},
{id:'boilerroom',category:'podcast',title:'Boiler Room Sets',creator:'Boiler Room',subtitle:'DJ sets and recordings',url:'https://www.youtube.com/@boilerroom/videos',source:'DJ sets / original channel',provider:'mixtape'},
{id:'larray-podcast',category:'podcast',title:'Put a Sock in It',creator:'Larray',subtitle:'Podcast with Larray and Noah',url:'https://linktr.ee/larray',source:'Podcast / creator links',provider:'podcast'},
{id:'cn-steven',category:'lwa-tv',title:'Cartoon Network',creator:'Cartoon Network',subtitle:'Steven Universe · Here Comes a Thought',videoId:'dHg50mdODFM',url:'https://www.youtube.com/watch?v=dHg50mdODFM',source:'Official cartoon clip',provider:'youtube'},
{id:'cn-regular',category:'lwa-tv',title:'Cartoon Network · Regular Show',creator:'Cartoon Network',subtitle:'Streaming Wars · Regular Show',videoId:'Uimuwd0kX9g',url:'https://www.youtube.com/watch?v=Uimuwd0kX9g',source:'Official cartoon clip',provider:'youtube'},
{id:'markiplier-scary',category:'lwa-tv',title:'Markiplier',creator:'Markiplier',subtitle:'3 SCARY GAMES #9',videoId:'abHGyg4LKn4',url:'https://www.youtube.com/watch?v=abHGyg4LKn4',source:'Gaming / original video',provider:'youtube'},
{id:'cory-sss',category:'lwa-tv',title:'CoryxKenshin',creator:'CoryxKenshin',subtitle:'Spooky Scary Sunday Is Back',videoId:'edk2uac_x0Y',url:'https://www.youtube.com/watch?v=edk2uac_x0Y',source:'Gaming / original video',provider:'youtube'},
{id:'teaspill',category:'lwa-tv',title:'Tea Spill',creator:'Tea Spill',subtitle:'Influencers have gone too far… (rage bait marketing)',videoId:'Qz5VZPMhw8Q',url:'https://www.youtube.com/watch?v=Qz5VZPMhw8Q',channelUrl:'https://www.youtube.com/@TeaSpill/videos',source:'Official YouTube episode',provider:'youtube'},
{id:'olandria',category:'lwa-tv',title:'Life With Olan',creator:'Olandria Carthen',subtitle:'My first vlog | red carpet ready',videoId:'lx1UP1nLMQw',url:'https://www.youtube.com/watch?v=lx1UP1nLMQw',channelUrl:'https://www.youtube.com/@X_Olan/videos',source:'Creator YouTube vlog',provider:'youtube'},
{id:'larray',category:'lwa-tv',title:'Larray',creator:'Larray',subtitle:'Comedy, creator culture and vlogs',url:'https://www.youtube.com/@LARRAY/videos',source:'Creator channel',provider:'youtube'},
{id:'quenlin',category:'lwa-tv',title:'Quenlin Blackwell',creator:'Quenlin Blackwell',subtitle:"Feeding Starving Celebrities ft. Charli D'Amelio",videoId:'XC7XiNVk_M4',url:'https://www.youtube.com/watch?v=XC7XiNVk_M4',source:'Official YouTube episode',provider:'youtube'},
{id:'jacksepticeye',category:'lwa-tv',title:'Jacksepticeye',creator:'Jacksepticeye',subtitle:'Gaming, horror and comedy',url:'https://www.youtube.com/@jacksepticeye/videos',source:'Creator channel',provider:'youtube'},
{id:'dream',category:'lwa-tv',title:'Dream',creator:'Dream',subtitle:'Minecraft Speedrunner Swap VS 3 Hunters',videoId:'IqcS1d3eXYc',url:'https://www.youtube.com/watch?v=IqcS1d3eXYc',source:'Official YouTube episode',provider:'youtube'},
{id:'cupquake',category:'lwa-tv',title:'iHasCupquake',creator:'iHasCupquake',subtitle:'Gaming, arts, DIY and adventures',url:'https://www.youtube.com/@ihascupquake/videos',source:'Creator channel',provider:'youtube'},
{id:'alissa-violet',category:'lwa-tv',title:'Alissa Violet',creator:'Alissa Violet',subtitle:"I'm Back",videoId:'wdj19oCLpVw',url:'https://www.youtube.com/watch?v=wdj19oCLpVw',source:'Official YouTube video',provider:'youtube'},
{id:'steyeuh',category:'lwa-tv',title:'Steyuh',creator:'Stei Campbell',subtitle:'Vlogs, humor and everyday adventures',url:'https://www.youtube.com/@steyeuh/videos',source:'Creator website-linked channel',provider:'youtube'},
{id:'lofi-girl-tv',category:'lwa-tv',title:'Lofi Girl · study radio',creator:'Lofi Girl',subtitle:'Lofi hip-hop beats to study and unwind',videoId:'X4VbdwhkE10',url:'https://www.youtube.com/watch?v=X4VbdwhkE10',source:'Official Lofi Girl video',provider:'youtube'},
{id:'betty-boop-classics',category:'lwa-tv',title:'Betty Boop · Classic Cartoons',creator:'Fleischer Studios · Internet Archive',subtitle:'Five animated shorts · choose an episode in the player',source:'Vintage cartoon collection',url:'https://archive.org/details/BettyBoopCartoons',provider:'archive-video',episodes:bettyBoopEpisodes}
 ];
 const ballroomChannels=[
{id:'ballroom-throwbacks',category:'lwa-tv',title:'Ballroom Throwbacks Television',creator:'BRTB TV',subtitle:'Balls, performance, runway and archival footage',url:'https://www.youtube.com/@BALLROOMTHROWBACKS/videos',source:'Ballroom video archive',provider:'youtube'},
{id:'open-to-all',category:'lwa-tv',title:'Open To All Entertainment',creator:'Open To All Entertainment',subtitle:'Ballroom event videos and community performances',url:'https://www.youtube.com/@opentoallent/videos',source:'Ballroom video channel',provider:'youtube'},
{id:'kendrick-mugler',category:'lwa-tv',title:'Kendrick Mugler TV',creator:'Kendrick Mugler',subtitle:'Ballroom footage and European scene archives',url:'https://www.youtube.com/c/kendrickmugler/videos',source:'Ballroom video channel',provider:'youtube'},
{id:'sugarchampagne',category:'lwa-tv',title:'Sugar Champagne',creator:'Sugar Champagne',subtitle:'Classic ballroom and historic event footage',url:'https://www.youtube.com/@sugarchampagne/videos',source:'Ballroom archive',provider:'youtube'},
{id:'philly-prodigy',category:'lwa-tv',title:'Philly Prodigy',creator:'Philly Prodigy',subtitle:'Ballroom clips and community footage',url:'https://www.youtube.com/@phillyprodigy09/videos',source:'Ballroom video archive',provider:'youtube'},
{id:'ballroom-in-focus',category:'lwa-tv',title:'Ballroom in Focus',creator:'Google Arts & Culture · Destination Tomorrow',subtitle:'Photography, oral history and archival storytelling',url:'https://artsandculture.google.com/project/ballroom',source:'Ballroom cultural archive',provider:'archive'}
 ];
 // Public creator-uploaded video references for the catalog-only search path.
 // These are individual watch IDs, not channel pages or rehosted media.
 const ballroomVideos=[
 {id:'ballroom-back2basics-2019',category:'lwa-tv',title:'Runway @ Back2Basics Ball Aftermath 2019',creator:'Ballroom Throwbacks Television · BRTB TV',videoId:'9jJpM03lo3M',tags:'ballroom vogue runway ball performance',source:'Ballroom Throwbacks Television · YouTube',provider:'youtube',url:'https://www.youtube.com/watch?v=9jJpM03lo3M'},
 {id:'ballroom-ota-fq-2026',category:'lwa-tv',title:'Vogue Like Your Favorite FQ at OTA June 15 2026',creator:'Open To All Entertainment',videoId:'DlJ5OIr22OQ',tags:'ballroom vogue performance ball OTA',source:'Open To All Entertainment · YouTube',provider:'youtube',url:'https://www.youtube.com/watch?v=DlJ5OIr22OQ'},
 {id:'ballroom-kendrick-prison-break',category:'lwa-tv',title:'FENDI WEST THE PRISON BREAK BALL',creator:'Kendrick TV',videoId:'QboVgjqnY_o',tags:'ballroom vogue dance Paris Kendrick Mugler ball',source:'Kendrick TV · YouTube',provider:'youtube',url:'https://www.youtube.com/watch?v=QboVgjqnY_o'}
 ];
 const youtubeLive=[
{id:'tfg-sound-bath',category:'live',title:'Healing Through Sound Meditation & Breathwork',creator:'Therapy for Black Girls',subtitle:'Dr. Joy Harden Bradford with LeNaya Smith Crawford · sound bath and conversation',videoId:'r7RXlxhNS74',url:'https://www.youtube.com/watch?v=r7RXlxhNS74',source:'Original podcast · recording',provider:'youtube',recording:true,editorialPriority:true,tags:'Black women meditation sound bath breathwork rest'},
{id:'lofi-girl-live',category:'live',title:'Lofi Girl · synthwave radio',creator:'Lofi Girl',subtitle:'Synthwave beats · original Lofi Girl stream',videoId:'MVPTGNGiI-4',url:'https://www.youtube.com/watch?v=MVPTGNGiI-4',source:'YouTube continuous music',provider:'youtube'},
{id:'asmr-rain',category:'live',title:'Rain & thunder ASMR',creator:'Danny Louis',subtitle:'24/7-style rain and thunder ambience',videoId:'kBNaBktShA4',url:'https://www.youtube.com/watch?v=kBNaBktShA4',source:'ASMR · YouTube',provider:'youtube'},
{"id":"rain-field","category":"live","title":"Heavy rain at night · 10 hours","creator":"The Relaxed Guy","videoId":"9QneqUhCVtU","subtitle":"Field-recorded rain · sleep, nature","tags":"rain thunder sleep nature field recording","source":"YouTube · recording","provider":"youtube","url":"https://www.youtube.com/watch?v=9QneqUhCVtU","recording":true},
{"id":"handpan-432","category":"live","title":"Golden Light of Peace · 432 Hz","creator":"Malte Marten","videoId":"UmeLehbflo0","subtitle":"One-hour handpan performance","tags":"432 Hz handpan meditation calm sleep","source":"YouTube · recording","provider":"youtube","url":"https://www.youtube.com/watch?v=UmeLehbflo0","recording":true},
{"id":"bowls-multi","category":"live","title":"Singing bowl sound bath · multiple frequencies","creator":"Healing Vibrations","videoId":"2M5qSQvgbQE","subtitle":"396, 417, 528, 639, 741 and 852 Hz · singing bowls","tags":"396 Hz 417 Hz 528 Hz 639 Hz 741 Hz 852 Hz singing bowls meditation","source":"YouTube · recording","provider":"youtube","url":"https://www.youtube.com/watch?v=2M5qSQvgbQE","recording":true},
{"id":"forks-multi","category":"live","title":"Nine-frequency tuning fork sound bath","creator":"Music for Body and Spirit","videoId":"L3W_jinPR9g","subtitle":"174–963 Hz · five minutes per tone","tags":"174 Hz 285 Hz 396 Hz 417 Hz 528 Hz 639 Hz 741 Hz 852 Hz 963 Hz tuning fork","source":"YouTube · recording","provider":"youtube","url":"https://www.youtube.com/watch?v=L3W_jinPR9g","recording":true}
 ];
 const twitchChannels=[
{id:'hasanabi',category:'live',title:'Hasan Piker · HasanAbi',creator:'Hasan Piker',subtitle:'News, politics, commentary and culture',url:'https://www.twitch.tv/hasanabi',twitchChannel:'hasanabi',provider:'twitch',source:'Twitch channel'},
{id:'pokimane',category:'live',title:'Pokimane',creator:'Pokimane',subtitle:'Games, chat and community',url:'https://www.twitch.tv/pokimane',twitchChannel:'pokimane',provider:'twitch',source:'Twitch channel'},
{id:'qtcinderella',category:'live',title:'QTCinderella',creator:'QTCinderella',subtitle:'Shows, streaming and events',url:'https://www.twitch.tv/qtcinderella',twitchChannel:'qtcinderella',provider:'twitch',source:'Twitch channel'},
{id:'kaicenat',category:'live',title:'Kai Cenat',creator:'Kai Cenat',subtitle:'Variety streams and community',url:'https://www.twitch.tv/kaicenat',twitchChannel:'kaicenat',provider:'twitch',source:'Twitch channel'},
{id:'fuslie',category:'live',title:'Fuslie',creator:'Fuslie',subtitle:'Gaming and variety',url:'https://www.twitch.tv/fuslie',twitchChannel:'fuslie',provider:'twitch',source:'Twitch channel'}
 ];

 const escapeHTML=v=>String(v==null?'':v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const workerFetch=async (path,options={})=>{
const res=await fetch(API+path,options);
const json=await res.json().catch(()=>({}));
if(!res.ok)throw Error(json.error||'The Stream service is unavailable.');
return json;
 };
 const liveSnapshot=new Map();let liveRefresh=null,liveTimer=null;
 const liveKey=item=>item?.provider==='twitch'?'twitch:'+item.twitchChannel:item?.videoId?'youtube:'+item.videoId:'';
 const requiresLive=item=>Boolean(item&&!item.searchResult&&(item.chatEligible||item.category==='live'&&!item.recording));
 // Twitch channels are surfaced as unverified creator links; only YouTube live
 // broadcasts participate in the verified live snapshot.
 const verifiedLive=item=>item?.provider==='twitch'?false:(liveSnapshot.get(liveKey(item))||0)>Date.now();
 const eligibleSource=item=>!requiresLive(item)||verifiedLive(item)||(item?.searchResult&&item.live===true&&Date.now()-item.checkedAt<60000);
 function liveFallback(){
  if(!root)return;
  const next=youtubeLive.find(item=>!lowPriority(item)&&!requiresLive(item)&&playableFeature(item));
  if(next){showSource(next,{silent:true});return;}
  state.selected=null;setPlaying(false);
  ensureMediaPortal().innerHTML='<div class="stream-screen"><div class="stream-screen-center"><strong>no confirmed live broadcasts</strong><small>Try LWA TV or radio while we check the broadcasters.</small></div></div>';
 }
 function reconcileLive(){
  if(requiresLive(state.selected)&&!verifiedLive(state.selected)&&!state.selected?.searchResult)liveFallback();
  if(root?.isConnected){renderGrid();renderFeaturedSlots();if(state.category==='live'&&state.followGuide&&!verifiedLive(state.selected)&&dailyPlaylist('live').some(p=>p.status.includes('LIVE NOW')))tuneCurrent();}
  document.dispatchEvent(new CustomEvent('biglwa:stream-updated'));
if(!root)return;
const next=youtubeLive.find(item=>item.id==='rain-field'&&playableFeature(item));
if(next&&state.followGuide){showSource(next,{silent:true});return;}
state.selected=null;setPlaying(false);
ensureMediaPortal().innerHTML='<div class="stream-screen"><div class="stream-screen-center"><strong>no confirmed live broadcasts</strong><small>Try LWA TV or radio while we check the broadcasters.</small></div></div>';
 }
 function reconcileLive(){
if(requiresLive(state.selected)&&!verifiedLive(state.selected)&&!state.selected?.searchResult)liveFallback();
if(root?.isConnected){renderGrid();renderFeaturedSlots();if(state.category==='live'&&state.followGuide&&!verifiedLive(state.selected)&&dailyPlaylist('live').some(p=>p.status.includes('LIVE NOW')))tuneCurrent();}
document.dispatchEvent(new CustomEvent('biglwa:stream-updated'));
 }
 function refreshLive(){
if(liveRefresh)return liveRefresh;
const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6500);
liveRefresh=workerFetch('live-status',{signal:ctl.signal,cache:'no-store'}).then(data=>{
liveSnapshot.clear();
const now=Date.now(),checked=Number(data.checkedAt),expires=Number(data.expiresAt);
if(Number.isFinite(checked)&&checked<=now+10000&&checked>=now-90000&&expires>now){
for(const key of Array.isArray(data.live)?data.live:[])if(typeof key==='string')liveSnapshot.set(key,Math.min(expires,now+60000));
}
}).catch(()=>{liveSnapshot.clear()}).finally(()=>{clearTimeout(timer);liveRefresh=null;reconcileLive()});
return liveRefresh;
 }
 function startLiveChecks(){refreshLive();if(!liveTimer)liveTimer=setInterval(()=>{if(!root?.isConnected&&!requiresLive(state.selected)){clearInterval(liveTimer);liveTimer=null;return;}refreshLive()},30000);}
 const localDay=(date=new Date())=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
 const labelHour=hour=>String((hour%12)||12)+(hour>=12?' PM':' AM');
 const niceDate=day=>{
const d=new Date(day+'T12:00:00');
return Number.isFinite(d.valueOf())?d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):day;
 };
 const state={category:'podcast',radioSection:'music',tvSection:'entertainment',day:localDay(),shuffleOffset:0,programs:[],myRequests:[],editorial:[],isEditor:false,requestPrefill:'',selected:null,followGuide:true,discoveryMood:'all'};
 let discoveryCursor=Object.create(null);
 let root=null;
 let mediaPortal=null,mediaTarget=null,studioTarget=null;
 let dockShell=null,dockTarget=null,docked=false;
 let guideTimer=null,lastGuideHour='';
 let playing=false,twitchScript=null,streamTwitch=null,streamYouTube=null,youtubeScript=null;
 let streamVolume=1;try{const v=localStorage.getItem('biglwaStreamVolume');if(v!==null&&Number.isFinite(Number(v)))streamVolume=Math.max(0,Math.min(1,Number(v)))}catch{}
 function streamMedia(){return mediaPortal?.querySelector('audio,video,youtube-video,tiktok-video,spotify-audio')}
 function setStreamVolume(value){const n=Number(value);if(!Number.isFinite(n))return false;streamVolume=Math.max(0,Math.min(1,n));try{localStorage.setItem('biglwaStreamVolume',String(streamVolume))}catch{};const media=streamMedia();let applied=false;if(media&&'volume' in media)try{media.volume=streamVolume;applied=true}catch{};if(streamTwitch&&mediaPortal?.contains(streamTwitch.host))try{streamTwitch.player.setVolume(streamVolume);if(streamVolume>0&&streamTwitch.player.getMuted?.())streamTwitch.player.setMuted(false);applied=true}catch{};if(streamYouTube&&mediaPortal?.contains(streamYouTube.frame))try{streamYouTube.player.setVolume(Math.round(streamVolume*100));applied=true}catch{};return applied}
 function streamVolumeState(){const media=streamMedia();return {value:streamVolume,available:!!(media&&'volume' in media||streamTwitch&&mediaPortal?.contains(streamTwitch.host)||streamYouTube&&mediaPortal?.contains(streamYouTube.frame)),active:!!mediaPortal?.querySelector('audio,video,iframe,youtube-video,tiktok-video,spotify-audio')}}
 function activePlayback(){const media=streamMedia();return !!(playing||media&&media.paused===false&&!media.ended)}
 function trackYouTubeFrame(frame){if(!frame)return;const attach=()=>{if(!mediaPortal?.contains(frame)||!window.YT?.Player||streamYouTube?.frame===frame)return;try{const player=new window.YT.Player(frame,{events:{onReady:e=>{if(mediaPortal?.contains(frame)){streamYouTube={frame,player:e.target};setStreamVolume(streamVolume);const p=e.target.getPlayerState?.();if(p===1)setPlaying(true)}},onStateChange:e=>{if(!mediaPortal?.contains(frame))return;if(e.data===1)setPlaying(true);else if([0,2,-1,5].includes(e.data))setPlaying(false)},onError:()=>{if(mediaPortal?.contains(frame))setPlaying(false)}}});streamYouTube={frame,player}}catch{}};if(window.YT?.Player){attach();return}if(!youtubeScript){youtubeScript=new Promise(resolve=>{const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{previous?.()}finally{resolve()}};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{youtubeScript=null;resolve()};document.head.append(script)})}youtubeScript.then(attach);}
 function attachVisiblePlaylistVideo(frame,valid,onEnd,onPlayer){
 const attach=()=>{if(!frame.isConnected||document.hidden||!valid()||!window.YT?.Player)return;try{const player=new window.YT.Player(frame,{events:{onStateChange:e=>{if(e.data===0&&frame.isConnected&&!document.hidden&&valid())onEnd();}}});onPlayer(player)}catch{}};
 if(window.YT?.Player){attach();return}
 if(!youtubeScript){youtubeScript=new Promise(resolve=>{const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{previous?.()}finally{resolve()}};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{youtubeScript=null;resolve()};document.head.append(script)})}youtubeScript.then(attach);
 }
 const studioScreen=()=>document.querySelector('#studioApp #stream > .stream-screen');
 function setPlaying(value){
playing=value;
studioScreen()?.classList.toggle('is-playing',playing);
const status=studioScreen()?.parentElement?.querySelector('.stream-watching-status');if(status){const label=verifiedLive(state.selected)?'LIVE NOW':playing?'PLAYING':state.selected?'READY':'STANDBY';if(status.textContent!==label)status.textContent=label;status.setAttribute('aria-label',label);}
 }
 const LAST_PLAYED_KEY='biglwaStreamLastPlayedV1:';
 const accountUid=()=>String(window.__biglwaIdentity?.uid||'').trim();
 const playbackKey=()=>accountUid()?LAST_PLAYED_KEY+accountUid():'';
 function saveLastPlayed(source){
const key=playbackKey();if(!key||!source)return;
const entry=source.provider==='radio'
?{kind:'station',index:source.stationIndex}
:source.isProgram?{kind:'program',id:source.id}
:{kind:'feature',id:source.id};
entry.title=String(source.title||'Stream').slice(0,120);
if(entry.kind==='station'&&!Number.isInteger(entry.index))return;
if(entry.kind!=='station'&&!entry.id)return;
try{localStorage.setItem(key,JSON.stringify(entry))}catch{}
document.dispatchEvent(new CustomEvent('biglwa:stream-updated',{detail:{title:source.title,source:entry}}));
 }
 function restoreLastPlayed(){
const key=playbackKey();if(!key)return false;
let saved;try{saved=JSON.parse(localStorage.getItem(key)||'null')}catch{return false}
if(!saved)return false;
if(saved.kind==='station'&&Number.isInteger(saved.index)&&stations[saved.index])selectStation(saved.index,{silent:true});
else if(saved.kind==='feature'&&[...featured,...ballroomChannels,...youtubeLive,...twitchChannels].some(item=>item.id===saved.id)){
const savedSource=[...featured,...ballroomChannels,...youtubeLive,...twitchChannels].find(item=>item.id===saved.id);
if(!eligibleSource(savedSource))return false;
if(twitchChannels.some(item=>item.id===saved.id))selectTwitch(saved.id,{silent:true});else selectFeature(saved.id,{silent:true});
}else return false;
state.followGuide=false;
return true;
 }
 function ensureMediaPortal(){
if(mediaPortal){
mediaPortal.querySelector('#streamDiscoveryPicker')?.remove();
if(!mediaPortal.isConnected&&(mediaTarget?.isConnected||document.body)){
(mediaTarget?.isConnected?mediaTarget:document.body).appendChild(mediaPortal);
}
return mediaPortal;
}
mediaPortal=document.createElement('div');
mediaPortal.id='biglwaPersistentStreamPlayer';
mediaPortal.className='biglwa-stream biglwa-persistent-stream-player';
mediaPortal.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:2;overflow:hidden;pointer-events:auto;box-sizing:border-box;transform:none;';
mediaPortal.setAttribute('aria-label','Big LWA continuing Stream playback');
mediaPortal.addEventListener('click',onClick);
mediaPortal.addEventListener('play',()=>{
if(state.selected)saveLastPlayed(state.selected);
},true);
mediaPortal.addEventListener('playing',()=>{setPlaying(true);setStreamVolume(streamVolume)},true);
mediaPortal.addEventListener('loadedmetadata',()=>setStreamVolume(streamVolume),true);
mediaPortal.addEventListener('play',event=>{
if(event.target.matches?.('tiktok-video'))setPlaying(true);
},true);
for(const name of ['pause','ended','emptied','error']){
mediaPortal.addEventListener(name,()=>setPlaying(false),true);
}
(mediaTarget?.isConnected?mediaTarget:document.body).appendChild(mediaPortal);
return mediaPortal;
 }
 let fullPlayerControls=null;
 function syncFullPlayerControls(){
if(typeof root==='undefined'||!root?.isConnected||!fullPlayerControls)return;
const monitor=root.querySelector('#streamMonitor');if(!monitor)return;
const label=mediaPortal?.parentElement===monitor?mediaPortal.querySelector('.stream-screen > .stream-player-label'):null;
const target=label||monitor;
if(fullPlayerControls.parentElement!==target){
if(label)label.insertBefore(fullPlayerControls,label.querySelector('a'));
else monitor.append(fullPlayerControls);
}
 }
 function targetMedia(target){
mediaTarget=(docked&&dockTarget?.isConnected?dockTarget:target)||null;
if(!mediaTarget?.isConnected)return;
const portal=ensureMediaPortal();
if(portal.parentElement!==mediaTarget){
if(portal.isConnected&&mediaTarget.moveBefore)mediaTarget.moveBefore(portal,null);
else mediaTarget.appendChild(portal);
}
if(studioTarget&&studioTarget!==mediaTarget){
studioTarget.classList.remove('stream-preview-active');
studioTarget=null;
}
portal.classList.toggle('is-studio-preview',studioTarget===mediaTarget);
portal.style.position='absolute';
portal.style.inset='0';
portal.style.width='100%';
portal.style.height='100%';
portal.style.transform='none';
portal.style.visibility='visible';
portal.style.pointerEvents='auto';
portal.style.zIndex='2';
syncFullPlayerControls();
 }
 function scheduleMediaPosition(){
if(mediaPortal&&mediaTarget?.isConnected&&mediaPortal.parentElement!==mediaTarget)
mediaTarget.appendChild(mediaPortal);
syncFullPlayerControls();
 }
 function dockHost(){
if(dockShell?.isConnected)return dockShell;
dockShell=document.createElement('section');dockShell.id='biglwaStreamDock';
// The floating dock is always plain. Decorative frames are locked Trophy Case collectibles.
dockShell.setAttribute('aria-label','Movable LWA TV mini player');
dockShell.innerHTML='<header class="stream-dock-title" data-stream-dock-drag>'+
'<span aria-hidden="true">⋮⋮</span><strong>BIG LWA · ON AIR</strong>'+
'<button type="button" data-stream-return title="Return to full Stream">↗ Stream</button>'+
'<button type="button" data-stream-undock title="Return to Studio preview" aria-label="Put player back in Studio">×</button></header>'+
'<div class="stream-dock-stage"></div>';
dockTarget=dockShell.querySelector('.stream-dock-stage');
const bar=dockShell.querySelector('[data-stream-dock-drag]');
let drag=null;
bar.addEventListener('pointerdown',event=>{
if(event.button!==0||event.target.closest('button,a'))return;
const rect=dockShell.getBoundingClientRect();
drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top};
dockShell.style.right='auto';dockShell.style.bottom='auto';
dockShell.style.left=rect.left+'px';dockShell.style.top=rect.top+'px';
bar.setPointerCapture?.(event.pointerId);
event.preventDefault();
});
bar.addEventListener('pointermove',event=>{
if(!drag||event.pointerId!==drag.id)return;
const left=Math.max(8,Math.min(window.innerWidth-dockShell.offsetWidth-8,event.clientX-drag.x));
const top=Math.max(8,Math.min(window.innerHeight-dockShell.offsetHeight-8,event.clientY-drag.y));
dockShell.style.left=left+'px';dockShell.style.top=top+'px';
});
const end=()=>{drag=null};
bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);
dockShell.querySelector('[data-stream-return]').addEventListener('click',()=>undockStream(true));
dockShell.querySelector('[data-stream-undock]').addEventListener('click',()=>undockStream(false));
document.body.append(dockShell);
window.addEventListener('resize',()=>{
if(!docked||!dockShell||dockShell.hidden)return;
if(dockShell.style.left) dockShell.style.left=Math.min(Math.max(8,parseFloat(dockShell.style.left)||8),
Math.max(8,window.innerWidth-dockShell.offsetWidth-8))+'px';
if(dockShell.style.top) dockShell.style.top=Math.min(Math.max(8,parseFloat(dockShell.style.top)||8),
Math.max(8,window.innerHeight-dockShell.offsetHeight-8))+'px';
});
return dockShell;
 }
 function dockStream(){
if(!mediaPortal?.firstElementChild){return false}
const host=dockHost();host.hidden=false;docked=true;state.followGuide=false;
targetMedia(dockTarget);scheduleMediaPosition();
host.querySelector('strong').textContent='BIG LWA · '+String(state.selected?.title||'ON AIR').slice(0,42);
return true;
 }
 function undockStream(openFull=false){
if(!docked)return false;
docked=false;
if(dockShell)dockShell.hidden=true;
if(openFull){
window.openBIGLWAModule?.('stream');
const screen=document.querySelector('#streamMonitor');
if(screen)targetMedia(screen);
}else{
const preview=document.querySelector('#studioApp #stream .stream-screen');
if(preview){studioTarget=preview;preview.classList.add('stream-preview-active');targetMedia(preview)}
else {const screen=document.querySelector('#streamMonitor');if(screen)targetMedia(screen)}
}
scheduleMediaPosition();
return true;
 }
 function parkInStudio(){
if(!mediaPortal?.isConnected||!mediaPortal.firstElementChild)return false;
if(docked&&dockTarget?.isConnected){targetMedia(dockTarget);return true}
if(activePlayback())return dockStream();
const screen=document.querySelector('#studioApp #stream .stream-screen');
if(!screen)return false;
studioTarget=screen;
screen.classList.add('stream-preview-active');
mediaPortal.querySelector('.stream-preview-return')?.remove();
state.followGuide=false;
targetMedia(screen);
scheduleMediaPosition();
document.dispatchEvent(new CustomEvent('biglwa:stream-updated',{detail:{title:state.selected?.title||'Stream'}}));
return true;
 }
 function installStudioDockControl(){
const preview=studioScreen();
if(!preview)return;
preview.classList.toggle('is-playing',playing);
if(preview.querySelector(':scope > .stream-studio-dock'))return;
const button=document.createElement('button');
button.type='button';button.className='stream-studio-dock';
button.textContent='Dock Stream';
button.setAttribute('aria-label','Dock Stream player');
button.title='Keep Stream playing while you browse BIG LWA';
preview.appendChild(button);
 }
 let studioDockScheduled=false;
 function scheduleStudioDock(){
if(studioDockScheduled)return;studioDockScheduled=true;
requestAnimationFrame(()=>{studioDockScheduled=false;installStudioDockControl()});
 }
 document.addEventListener('click',event=>{
const trigger=event.target.closest?.('#studioApp #stream .stream-studio-dock');
if(!trigger)return;
event.preventDefault();event.stopImmediatePropagation();
if(!dockStream())window.openBIGLWAModule?.('stream');
 },true);
 document.addEventListener('biglwa:studio-opened',scheduleStudioDock);
 document.addEventListener('biglwa:stream-updated',scheduleStudioDock);
 document.addEventListener('biglwa:module-close',scheduleStudioDock);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scheduleStudioDock,{once:true});
 else scheduleStudioDock();
 if(typeof MutationObserver==='function'){
const dockObserver=new MutationObserver(records=>{
if(records.some(record=>[...record.addedNodes].some(node=>
node.nodeType===1&&(node.matches?.('#stream,.stream-screen')||
node.querySelector?.('#studioApp #stream .stream-screen')))))scheduleStudioDock();
});
dockObserver.observe(document.body,{childList:true,subtree:true});
 }
 let mostRecentUser='';
 async function getUserToken(){
try{
const [{getApps,initializeApp},{getAuth}]=await Promise.all([
import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')
]);
const app=getApps()[0]||initializeApp({apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',appId:'1:83232670555:web:e04927b20458390b3b507e'});
const auth=getAuth(app);
await auth.authStateReady();
mostRecentUser=auth.currentUser?.uid||'';
return auth.currentUser?auth.currentUser.getIdToken():'';
}catch(error){console.warn('Stream account lookup',error);return ''}
 }
 const authRequest=async (path,body,method='POST')=>{
const token=await getUserToken();
if(!token)throw Error('Sign in to BIG LWA to request programming.');
return workerFetch(path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
...(body?{body:JSON.stringify(body)}:{})});
 };
 function mount(host){
if(!host)return;
if(docked){docked=false;if(dockShell)dockShell.hidden=true}
root=host;root.classList.add('biglwa-stream');
if(typeof requestAnimationFrame==='function')requestAnimationFrame(syncYouTubeOrbitButton);
else syncYouTubeOrbitButton();
if(state.category==='music')state.category='podcast';
state.day=localDay();
root.innerHTML=[
'<nav class="stream-nav" aria-label="Stream channel selector"><div class="stream-nav-meta"><span class="stream-eyebrow">BIG LWA / FOUR-CHANNEL GUIDE</span><span id="streamGuideClock" class="stream-nav-clock"></span>',
'<div class="stream-nav-actions"><form id="streamMediaLinkForm" class="stream-media-link-form" aria-label="Play a creator-hosted video or audio"><label for="streamMediaLink">Tune a link</label><div><input id="streamMediaLink" type="url" inputmode="url" placeholder="YouTube, TikTok or Spotify URL" aria-describedby="streamMediaLinkStatus"><button type="submit">▶ Tune</button></div><small id="streamMediaLinkStatus" role="status" aria-live="polite">Play a public creator-hosted track or video inside Stream.</small></form><button class="stream-youtube-orbit" type="button" data-google-orbit-connect aria-label="Connect YouTube through Orbit" title="Connect YouTube through Orbit"><img src="/assets/orbit-icons/youtube.svg" alt="" width="19" height="19"><span data-stream-youtube-status>YouTube Orbit · Connect</span></button></div></div>',
'<div class="stream-channels" role="tablist" aria-label="Stream category">',
programmedCategories().map(c=>'<button class="stream-tab" role="tab" id="stream-tab-'+c[0]+'" data-stream-tab="'+c[0]+'" aria-controls="stream-category-content" aria-selected="false"><small>'+c[2]+'</small><b>'+c[1]+'</b></button>').join(''),
'</div></nav>',
streamTrendingMarkup(),
'<section class="stream-spotlight" id="streamPlayerStage" aria-label="Channel player"><div class="stream-monitor" id="streamMonitor"><div class="stream-screen"><span class="stream-monitor-kicker">BIG LWA / TUNING IN</span><div class="stream-screen-center"><span>✳</span><strong>loading the current program</strong><small>today’s picks · original hosts</small></div><span class="stream-screen-bottom">BIG LWA · independent programming</span></div><div class="stream-dock-options" role="group" aria-label="TV player controls"><button type="button" class="stream-dock-open" data-stream-dock title="Keep watching while you browse" aria-label="Dock player, keep watching while you browse">▣ Dock player</button><button type="button" class="stream-dock-open" data-stream-no-signal title="Show no-signal screen" aria-label="No signal?">◉ No signal?</button></div></div>',
'<div class="stream-channel-copy" id="streamCategoryCopy"></div></section>',
   
'<section class="stream-guide" aria-label="Daily Stream program guide"><div class="stream-guide-head">',
'<div><span class="stream-eyebrow">EPG / electronic program guide</span><h2>today’s rotation</h2><p>Daily shuffled picks from real channels, campus radio and DJ mixtapes. These are discovery slots, not an assertion of live broadcasts at specific hours.</p></div>',
'<div class="stream-date-actions"><label>Discovery mood <select id="streamDiscoveryMood" class="stream-mood-select" aria-label="Choose a discovery mood"><option value="all">Everything</option><option value="gaming">Games &amp; horror</option><option value="culture">Culture &amp; commentary</option><option value="calm">Unwind</option><option value="cartoons">Cartoons</option><option value="surprise">Surprise me</option></select></label><label>Rotation date <input id="streamDate" type="date" aria-label="Rotation date" value="'+state.day+'"></label><button type="button" id="streamShuffleAgain" class="stream-shuffle-button">↻ shuffle again</button></div></div>',
'<div class="stream-grid-scroll" tabindex="0" aria-label="Scroll through 24 daily discovery slots for the selected channel" id="streamGridScroll"><div class="stream-grid" id="streamGrid"></div></div>',
'<div class="stream-guide-foot"><span><i class="stream-guide-key"></i> selected channel</span><span><i class="stream-guide-key scheduled"></i> future approved program</span><span><i class="stream-guide-key source"></i> daily curator picks</span><span><i class="stream-guide-key open"></i> Twitch · confirmed live</span><button type="button" id="streamJumpNow">jump to this hour ↗</button></div></section>',
'<section class="stream-program-reel" id="streamProgramReel" aria-label="Stream programming reel"><div class="stream-reel-head"><span class="stream-eyebrow">PROGRAMMING REEL / ALL SECTIONS</span><h2>other channels · programming</h2><p>Pick a program to tune straight to its channel. On-demand titles are discovery picks, not promised broadcast times.</p></div><div class="stream-reel-strip" id="streamProgramReelStrip"></div></section>',
'<section class="stream-body" id="stream-category-content" role="tabpanel" aria-labelledby="stream-tab-podcast">',
'<div class="stream-section-detail" id="streamSectionDetail"></div></section>',
'<section class="stream-future" aria-label="Future programming features"><span>COMING LATER · COMMUNITY PROGRAMMING</span><strong>creator time-slot requests</strong><p>Time-slot requests, premieres and scheduled submissions will arrive in a future Stream release. Explore the curated rotation for now.</p></section>',
'<p class="stream-disclaimer">Station links lead to their respective operators; listing does not imply affiliation, permission to rebroadcast, or an official programming partnership. No affiliation or live-broadcast status is implied by the creator directory.</p>'
].join('');
fullPlayerControls=root.querySelector('.stream-dock-options');
state.defaultMonitorMarkup=root.querySelector('#streamMonitor > .stream-screen')?.outerHTML||'';
const persistentPlayback=Boolean(mediaPortal?.firstElementChild&&(state.selected||activePlayback()||mediaPortal.querySelector('.wla-film-player')));
targetMedia(root.querySelector('#streamMonitor'));
mediaPortal?.classList.remove('is-studio-preview');
mediaPortal?.querySelector('[data-stream-return]')?.remove();
const date=root.querySelector('#streamDate');
const now=new Date();
date.min=localDay(new Date(now.getFullYear(),now.getMonth(),now.getDate()-7));
date.max=localDay(new Date(now.getFullYear()+1,now.getMonth(),now.getDate()));
date.addEventListener('change',()=>{state.day=date.value||localDay();state.shuffleOffset=0;renderGrid();renderFeaturedSlots();tuneCurrent()});
root.addEventListener('click',onClick);
root.addEventListener('submit',onStreamMediaSubmit);
root.querySelector('#streamDiscoveryMood').addEventListener('change',event=>{
const next=String(event.target.value||'all');
if(!['all','gaming','culture','calm','cartoons','surprise'].includes(next))return;
state.discoveryMood=next;state.shuffleOffset=0;discoveryCursor=Object.create(null);
renderGrid();renderFeaturedSlots();
});
root.querySelector('#streamShuffleAgain').onclick=()=>{state.shuffleOffset++;renderGrid();renderFeaturedSlots();tuneCurrent()};
root.querySelector('#streamJumpNow').onclick=()=>{
state.day=localDay();date.value=state.day;renderGrid();tuneCurrent();jumpNow();
};
state.followGuide=!persistentPlayback;
paintCategories();renderGrid();renderCategory();
loadCatalog();
if(!persistentPlayback&&!restoreLastPlayed())tuneCurrent();
renderFeaturedSlots();
scheduleMediaPosition();
lastGuideHour=localDay()+'|'+new Date().getHours();
if(guideTimer)clearInterval(guideTimer);
guideTimer=setInterval(()=>{
if(!root?.isConnected){clearInterval(guideTimer);guideTimer=null;return;}
const current=localDay()+'|'+new Date().getHours();
if(current===lastGuideHour)return;
const oldDay=lastGuideHour.split('|')[0];
lastGuideHour=current;
if(state.day===oldDay){state.day=localDay();date.value=state.day;}
renderGrid();
if(state.followGuide){const playing=mediaPortal?.querySelector('#streamRadioAudio');const resume=playing&&!playing.paused;tuneCurrent();if(resume){const next=mediaPortal?.querySelector('#streamRadioAudio');if(next)playRadio(next,mediaPortal.querySelector('[data-radio-play]'));}}
},30000);
refreshPublic();startLiveChecks();
 }
 function jumpNow(){
const hour=new Date().getHours();
const scroller=root?.querySelector('#streamGridScroll');
if(!scroller)return;
const node=root.querySelector('[data-stream-hour="'+hour+'"]');
if(node)scroller.scrollTo({left:Math.max(0,node.offsetLeft-180),behavior:'smooth'});
 }
 function paintCategories(){
root.dataset.streamCategory=state.category;
const grid=root.querySelector('.stream-guide');
if(grid)grid.hidden=false;
const dock=fullPlayerControls;
if(dock)dock.hidden=state.category==='music';
root.querySelectorAll('[data-stream-tab]').forEach(button=>{
const current=button.dataset.streamTab===state.category||(button.dataset.streamTab==='podcast'&&state.category==='music');
button.classList.toggle('is-active',current);
button.setAttribute('aria-selected',String(current));
button.tabIndex=current?0:-1;
});
const panel=root.querySelector('#stream-category-content');
if(panel)panel.setAttribute('aria-labelledby','stream-tab-'+(state.category==='music'?'podcast':state.category));
const select=root.querySelector('select[name="category"]');
if(select&&!select.dataset.edited)select.value=state.category;
syncSqwidzStage();
 }
 let sqPosts=[],sqIndex=0,sqLoading=false,sqDetailId=0;
 const sqCurrent=()=>sqPosts[sqIndex]||null;
 const sqEscape=x=>escapeHTML(String(x??''));
 const sqType=p=>({sqwib:'thought',essay:'long read',photo:'photo',video:'video',audio:'audio',live:'live'})[p?.kind]||'sqwib';
 const sqDate=p=>{const n=p?.createdAt?.toMillis?.()??p?.createdAt??0;const d=new Date(n&&n<1e11?n*1000:n||Date.now());return Number.isFinite(+d)?d.toLocaleDateString():''};
 function sqRight(p,info){
if(state.category!=='sqwibz')return;
const area=root?.querySelector('#streamCategoryCopy');if(!area)return;
const text=String(p?.text||'').trim();
const caption=text.slice(0,280)+(text.length>280?'…':'');
const counts=info?.counts||{};
const format=n=>Number.isFinite(n)?Number(n).toLocaleString():'—';
const allowed=!!(p?.allowResqwib&&/^[A-Za-z0-9_-]{2,120}$/.test(p.id||''));
area.innerHTML='<span class="stream-eyebrow">CH 04 / THE CONVERSATION</span><h2>sqwidz</h2>'+
'<p class="stream-sq-intro">A screen for Sqwidz. Thoughts, threads, photos, audio and video from your community.</p>'+
'<section class="stream-sq-caption"><small>NOW SHOWING'+(p?' / '+sqEscape(sqType(p)):'')+'</small>'+
(p?'<strong>@'+sqEscape(p.username||'member')+'</strong><time>'+sqEscape(sqDate(p))+'</time>':'')+
'<p>'+sqEscape(caption||(p?sqType(p)+' shared on Sqwidz':'No public Sqwidz are available yet.'))+'</p></section>'+
'<div class="stream-sq-stats"><span><b>'+format(counts.float)+'</b><small>Floats</small></span>'+
'<span><b>'+format(counts.resqwib)+'</b><small>Resqwibz</small></span>'+
'<span><b>'+format(info?.replies?.length)+'</b><small>Replies</small></span></div>'+
'<div class="stream-sq-nav"><button type="button" data-sq-prev aria-label="Previous Sqwib" '+(sqPosts.length<2?'disabled':'')+'>‹</button>'+
'<span>'+((sqPosts.length?sqIndex+1:0)+' / '+sqPosts.length)+'</span>'+
'<button type="button" data-sq-next aria-label="Next Sqwib" '+(sqPosts.length<2?'disabled':'')+'>›</button>'+
'<button type="button" data-sq-refresh>↻ Refresh</button></div>'+
'<div class="stream-sq-actions">'+(p?'<button type="button" data-sq-resqwib '+(!allowed?'disabled title="Resqwibs are unavailable for this post"':'')+' aria-pressed="'+String(!!info?.mine?.resqwib)+'">↻ '+(info?.mine?.resqwib?'Undo Resqwib':'Resqwib')+'</button>':'')+
'<button type="button" data-sq-open>Open Sqwidz ↗</button></div><small class="stream-sq-status" role="status"></small>';
 }
 async function sqDetails(p){
const current=++sqDetailId;
if(!p||!/^[A-Za-z0-9_-]{2,120}$/.test(p.id||'')||!window.BigLWASocial?.request)return;
try{const data=await window.BigLWASocial.request('post/'+encodeURIComponent(p.id));
if(current===sqDetailId&&state.category==='sqwibz'&&sqCurrent()?.id===p.id)sqRight(p,data);
}catch{const el=root?.querySelector('.stream-sq-status');if(current===sqDetailId&&el)el.textContent='Counts unavailable.'}
 }
 function sqDraw(){
if(state.category!=='sqwibz')return;
const stage=root?.querySelector('#streamSqwidzStage'),monitor=root?.querySelector('#streamMonitor');
if(!stage||!monitor)return;
const p=sqCurrent();
const type=!p?'standby':p.kind==='audio'?'audio':p.portrait&&['photo','video','live'].includes(p.kind)?'portrait':p.kind==='photo'?'square':['video','live'].includes(p.kind)?'landscape':'text';
monitor.dataset.sqwidzAspect=type;
if(!p){
stage.innerHTML='<div class="stream-sq-standby"><small>BIG LWA / SQWIDZ</small><strong>NO SQWIDZ ON AIR</strong><p>Public Sqwidz will appear on this screen.</p></div>';
sqRight(null,null);return;
}
let media='';
try{if(p.media&&new URL(p.media,location.href).protocol==='https:')media=window.BigLWASocial?.mediaMarkup?.({...p,text:String(p.text||'')})||''}catch{}
const name=String(p.username||'member').replace(/^@/,'');
stage.innerHTML='<div class="stream-sq-display"><header><span>BIG LWA / SQWIDZ</span><span>'+sqEscape(sqType(p))+'</span></header>'+
'<article><div class="stream-sq-author">@'+sqEscape(name)+' <time>'+sqEscape(sqDate(p))+'</time></div>'+
(p.text?'<p class="stream-sq-text">'+sqEscape(p.text)+'</p>':'')+
(media?'<div class="stream-sq-media">'+media+'</div>':'')+'</article>'+
'<footer><span>PEOPLE · IDEAS · SOUNDS · SELF</span><span>'+String(sqIndex+1).padStart(2,'0')+' / '+String(sqPosts.length).padStart(2,'0')+'</span></footer></div>';
stage.scrollTop=0;sqRight(p,null);sqDetails(p);
 }
 async function sqLoad(force=false){
if(state.category!=='sqwibz'||sqLoading||(!force&&sqPosts.length)||!window.BigLWASocial?.request)return;
sqLoading=true;
const stage=root?.querySelector('#streamSqwidzStage');
if(stage&&!sqPosts.length)stage.innerHTML='<div class="stream-sq-standby"><small>BIG LWA / SQWIDZ</small><strong>TUNING IN…</strong></div>';
try{
const data=await window.BigLWASocial.request('posts');let legacy=[];
try{legacy=await window.BigLWASqwibs?.publicSqwibs?.(50)||[]}catch{}
const seen=new Set();
sqPosts=[...(Array.isArray(data?.items)?data.items:[]),...legacy].filter(p=>p?.id&&p.visibility!=='private'&&!seen.has(p.id)&&seen.add(p.id))
.sort((a,b)=>(b.createdAt?.toMillis?.()||b.createdAt||0)-(a.createdAt?.toMillis?.()||a.createdAt||0));
sqIndex=Math.min(sqIndex,Math.max(0,sqPosts.length-1));
}catch(error){
if(stage&&!sqPosts.length)stage.innerHTML='<div class="stream-sq-standby"><strong>NO SIGNAL</strong><p>'+sqEscape(error?.message||'Try refreshing')+'</p></div>';
}finally{sqLoading=false;sqDraw()}
 }
 function syncSqwidzStage(){
if(!root)return;
const active=state.category==='sqwibz';root.classList.toggle('is-sqwidz-channel',active);
const monitor=root.querySelector('#streamMonitor');if(!monitor)return;
let stage=monitor.querySelector('#streamSqwidzStage');
if(active&&!stage){stage=document.createElement('section');stage.id='streamSqwidzStage';stage.className='stream-sqwidz-stage';stage.setAttribute('aria-label','Sqwidz viewing screen');monitor.append(stage)}
if(stage&&!stage.dataset.verticalNavigation){
stage.dataset.verticalNavigation='1';stage.tabIndex=0;
stage.setAttribute('aria-label','Sqwidz viewing screen · swipe up or down for another post');
let lastAdvance=0,touchY=null;
const advance=direction=>{if(state.category!=='sqwibz'||sqPosts.length<2||Date.now()-lastAdvance<500)return;lastAdvance=Date.now();sqIndex=(sqIndex+direction+sqPosts.length)%sqPosts.length;sqDraw()};
stage.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)<20||e.target.closest('video,audio,input,button'))return;e.preventDefault();advance(e.deltaY>0?1:-1)},{passive:false});
stage.addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY},{passive:true});
stage.addEventListener('touchend',e=>{const y=e.changedTouches[0]?.clientY;if(touchY!==null&&Math.abs(touchY-y)>50)advance(touchY>y?1:-1);touchY=null},{passive:true});
stage.addEventListener('keydown',e=>{if(e.target!==stage||!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();advance(e.key==='ArrowDown'?1:-1)});
}
if(stage)stage.hidden=!active;
if(!active){if(mediaPortal)mediaPortal.style.display='';return}
setPlaying(false);
if(mediaPortal){mediaPortal.querySelectorAll('video,audio').forEach(el=>{try{el.pause()}catch{}});mediaPortal.replaceChildren();mediaPortal.style.display='none'}
sqDraw();sqLoad();
if(!root.dataset.sqControls){
root.dataset.sqControls='1';
root.addEventListener('click',event=>{
const b=event.target.closest('button');if(!b||!b.closest('.stream-sq-nav,.stream-sq-actions'))return;
if(b.matches('[data-sq-open]')){window.openBIGLWAModule?.('notes');return}
if(b.matches('[data-sq-prev],[data-sq-next]')){if(sqPosts.length>1){sqIndex=(sqIndex+(b.matches('[data-sq-next]')?1:-1)+sqPosts.length)%sqPosts.length;sqDraw()}return}
if(b.matches('[data-sq-refresh]')){sqLoad(true);return}
if(b.matches('[data-sq-resqwib]')){
const p=sqCurrent();if(!p?.allowResqwib)return;
const pressed=b.getAttribute('aria-pressed')==='true';b.disabled=true;
Promise.resolve(window.BigLWASocial?.request('post/'+encodeURIComponent(p.id)+'/resqwib',{enabled:!pressed}))
.then(()=>sqDetails(p)).catch(err=>{const e=root.querySelector('.stream-sq-status');if(e)e.textContent=err?.message||'Resqwib unavailable'})
.finally(()=>{if(b.isConnected)b.disabled=false});
}
});
}
 }
 if(typeof window.addEventListener==='function')window.addEventListener('biglwa:social-ready',()=>{if(state.category==='sqwibz')sqLoad()});
 function dailySeed(day,category,offset=0){
const seedText=String(day)+'|'+String(category)+'|'+String(offset);
let n=2166136261;
for(let i=0;i<seedText.length;i++)n=Math.imul(n^seedText.charCodeAt(i),16777619);
return n>>>0;
 }
 function shuffled(items,day,category,offset=0){
const results=items.slice();
let seed=dailySeed(day,category,offset)||1;
for(let i=results.length-1;i>0;i--){
seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
const j=(seed>>>0)%(i+1);
[results[i],results[j]]=[results[j],results[i]];
}
return results;
 }
 function playableFeature(item){
return Boolean(item&&(item.provider==='archive-video'&&Array.isArray(item.episodes)&&item.episodes.length||
item.videoId&&/^[A-Za-z0-9_-]{11}$/.test(item.videoId)));
 }
 const editorialCreators=new Set(['coryxkenshin','larray','quenlin blackwell','olandria carthen','stei campbell','therapy for black girls']);
 function editorialWeight(item){return item?.editorialPriority||editorialCreators.has(String(item?.creator||'').toLowerCase())?2:0}
 function discoveryPreference(items,category){
  items=items.filter(item=>!lowPriority(item));
  if(category==='podcast')return items;
  if(state.discoveryMood==='all'){const interests=window.BigLWAVeve?.interests?.()||[];if(!interests.length)return items;const score=window.BigLWADiscoveryCatalog?.score;if(!score)return items;return items.slice().sort((a,b)=>score(b,interests.join(' '))-score(a,interests.join(' ')));}
  if(state.discoveryMood==='surprise')return items.filter((_,index)=>index%3===0);
  const matches={
   gaming:/markiplier|cory|dream|games|gaming|jacksepticeye|cupquake|pokimane|kaicenat|fuslie/i,
   culture:/teaspill|olandria|olan|quenlin|ballroom|hasan|qtcinderella|larray|alissa|ste(y|i)euh/i,
   calm:/lofi|asmr|rain|frequenc|meditat|ambient|cosmic|forest|synthwave/i,
   cartoons:/cartoon|steven|regular|boop|fleischer/i
  };
  const pattern=matches[state.discoveryMood];
  if(!pattern)return items;
  const filtered=items.filter(item=>pattern.test([item.id,item.title,item.subtitle].join(' ')));
  return filtered.length?filtered:items;
 }
 function dailyPlaylist(category,day=state.day,offset=state.shuffleOffset,section){
  if(category==='podcast'){
   if((section||state.radioSection)==='podcast')return shuffled(featured.filter(item=>!lowPriority(item)&&item.category==='podcast'&&/podcast/i.test(item.source||'')&&playableFeature(item)).map(item=>({kind:'feature',id:item.id,title:item.title,subtitle:item.subtitle,status:'▶ PLAY EPISODE'})),day,category,offset);
   const radio=stations.flatMap((station,index)=>audioStreams[index]&&/^https:\/\//.test(audioStreams[index])
    ?[{kind:'station',index,title:station[0],subtitle:station[1],status:'▶ PLAY IN BIG LWA'}]:[]);
   return shuffled(radio,day,category,offset);
  }
  if(category==='lwa-tv'){
   const videos=tvSources().filter(item=>item.category==='lwa-tv'&&(item.section||'entertainment')===(section||state.tvSection))
    .filter(item=>!lowPriority(item)&&playableFeature(item)&&eligibleSource(item)).map(item=>({
     kind:'feature',id:item.id,title:item.title,subtitle:item.publishedAt?item.creator+' · '+new Date(item.publishedAt).toLocaleDateString():item.subtitle||item.creator,tags:item.tags,
     status:item.provider==='archive-video'?'CARTOONS · WATCH':'▶ WATCH VIDEO'
    }));
   return discoveryPreference(shuffled(videos,day,category,offset),category);
  }
  if(category==='live'){
   const currentDay=day===localDay();
   const youtube=youtubeLive.filter(item=>playableFeature(item)&&(!requiresLive(item)||currentDay&&verifiedLive(item))).map(item=>({kind:'feature',id:item.id,title:item.title,subtitle:item.subtitle,status:requiresLive(item)?'YOUTUBE · LIVE NOW':'YOUTUBE · RECORDING'}));
   const twitch=twitchChannels.map(channel=>({kind:'twitch',id:channel.id,title:channel.title,subtitle:channel.subtitle,status:'TWITCH · LIVE UNVERIFIED'}));
   return discoveryPreference(shuffled([...youtube,...twitch],day,category,offset),category);
  }
  return [];
if(category==='podcast')return items;
if(state.discoveryMood==='all'){const interests=window.BigLWAVeve?.interests?.()||[];const score=window.BigLWADiscoveryCatalog?.score||(()=>0);const sources=[...tvSources(),...youtubeLive];const priority=p=>editorialWeight(sources.find(x=>x.id===p.id));return items.slice().sort((a,b)=>priority(b)-priority(a)||score(b,interests.join(' '))-score(a,interests.join(' ')));}
if(state.discoveryMood==='surprise')return items.filter((_,index)=>index%3===0);
const matches={
gaming:/markiplier|cory|dream|games|gaming|jacksepticeye|cupquake|pokimane|kaicenat|fuslie/i,
culture:/teaspill|olandria|olan|quenlin|ballroom|hasan|qtcinderella|larray|alissa|ste(y|i)euh/i,
calm:/lofi|asmr|rain|frequenc|meditat|ambient|cosmic|forest|synthwave/i,
cartoons:/cartoon|steven|regular|boop|fleischer/i
};
const pattern=matches[state.discoveryMood];
if(!pattern)return items;
const filtered=items.filter(item=>pattern.test([item.id,item.title,item.subtitle].join(' ')));
return filtered.length?filtered:items;
 }
 function dailyPlaylist(category,day=state.day,offset=state.shuffleOffset,section){
if(category==='podcast'){
if((section||state.radioSection)==='podcast')return shuffled(featured.filter(item=>item.category==='podcast'&&/podcast/i.test(item.source||'')&&playableFeature(item)).map(item=>({kind:'feature',id:item.id,title:item.title,subtitle:item.subtitle,status:'▶ PLAY EPISODE'})),day,category,offset);
const radio=stations.flatMap((station,index)=>audioStreams[index]&&/^https:\/\//.test(audioStreams[index])
?[{kind:'station',index,title:station[0],subtitle:station[1],status:'▶ PLAY IN BIG LWA'}]:[]);
return shuffled(radio,day,category,offset);
}
if(category==='lwa-tv'){
const videos=tvSources().filter(item=>item.category==='lwa-tv'&&(item.section||'entertainment')===(section||state.tvSection))
.filter(item=>playableFeature(item)&&eligibleSource(item)).map(item=>({
kind:'feature',id:item.id,title:item.title,subtitle:item.publishedAt?item.creator+' · '+new Date(item.publishedAt).toLocaleDateString():item.subtitle||item.creator,tags:item.tags,
status:item.provider==='archive-video'?'CARTOONS · WATCH':'▶ WATCH VIDEO'
}));
return discoveryPreference(shuffled(videos,day,category,offset),category);
}
if(category==='live'){
const currentDay=day===localDay();
const youtube=youtubeLive.filter(item=>playableFeature(item)&&(!requiresLive(item)||currentDay&&verifiedLive(item))).map(item=>({kind:'feature',id:item.id,title:item.title,subtitle:item.subtitle,status:requiresLive(item)?'YOUTUBE · LIVE NOW':'YOUTUBE · RECORDING'}));
const twitch=twitchChannels.map(channel=>({kind:'twitch',id:channel.id,title:channel.title,subtitle:channel.subtitle,status:'TWITCH · LIVE UNVERIFIED'}));
return discoveryPreference(shuffled([...youtube,...twitch],day,category,offset),category);
}
return [];
 }
 function guidePick(category,hour,day=state.day,offset=state.shuffleOffset,section){
let queue=dailyPlaylist(category,day,offset,section);
if(category==='live'&&(day!==localDay()||hour!==new Date().getHours()))queue=queue.filter(p=>p.status.includes('RECORDING')||p.status.includes('TWITCH · LIVE UNVERIFIED'));
if(category==='podcast'&&(section||state.radioSection)==='music'&&window.BigLWADiscoveryCatalog){return window.BigLWADiscoveryCatalog.radioPick(queue.map(p=>({...p,id:stations[p.index][0]})),day,hour)}
if(category==='live'&&queue.some(p=>p.status.includes('LIVE NOW')))queue=queue.filter(p=>p.status.includes('LIVE NOW')||p.status.includes('TWITCH · LIVE UNVERIFIED'));
return queue.length?queue[hour%queue.length]:null;
 }
 function renderGrid(){
if(!root)return;
const guide=root.querySelector('.stream-guide');
const onDemand=state.category==='lwa-tv'&&state.tvSection==='wla';
if(guide)guide.hidden=onDemand;
if(onDemand){renderProgramReel();return;}
if(state.category==='music'){
renderProgramReel();
const grid=root.querySelector('#streamGrid');
if(grid)grid.innerHTML='<div class="stream-music-other-channels"><strong>OTHER STREAM CHANNELS</strong><p>Keep listening to campus radio or explore the original TV, Live, and Sqwidz sections.</p><div>'+categories.filter(([id])=>id!=='music').map(([id,label,channel])=>'<button type="button" data-stream-tab="'+id+'">'+channel+' · '+label+'</button>').join('')+'</div></div>';
const stamp=root.querySelector('#streamGuideClock');if(stamp)stamp.textContent='STREAM / ALL CHANNELS';
return;
}
const items=state.programs;
const first='<div class="stream-grid-corner">BIG LWA<br>24 HRS</div>';
const hourOrder=Array.from({length:24},(_,i)=>(i+(state.day===localDay()?new Date().getHours():0))%24);
const hours=hourOrder.map(hour=>'<div class="stream-hour" data-stream-hour="'+hour+'"><span>'+labelHour(hour)+'</span><small>'+String(hour).padStart(2,'0')+':00</small></div>').join('');
const rows=categories.filter(cat=>cat[0]===state.category).map(cat=>{
const key=cat[0],chosen=key===state.category;
const heading='<button type="button" class="stream-row-label'+(chosen?' is-current':'')+'" data-stream-tab="'+key+'"><small>'+cat[2]+'</small><b>'+cat[1]+'</b><span>'+(chosen?'TUNED IN':'TUNE IN')+'</span></button>';
const squares=hourOrder.map(hour=>{
const show=items.find(item=>{
if(item.category!==key||!item.scheduledAt||!eligibleSource(item))return false;
const date=new Date(item.scheduledAt);
return localDay(date)===state.day&&date.getHours()===hour;
});
const pick=show?null:(guidePick(key,hour)||{kind:'standby',title:'Standby',subtitle:'No confirmed program',status:'STANDBY'});
const current=localDay()===state.day&&new Date().getHours()===hour;
const classes='stream-slot '+(show?'is-booked':pick?.kind==='twitch'?'is-twitch':'is-curated')+(chosen?' is-selected':'')+(current?' is-now':'');
const title=show?show.title:pick.title;
const details=show?(show.creditedCreator||'LWA programming'):pick.subtitle;
const status=show&&window.StudioLinks?.onAir(show.videoId)?'● LIVE NOW':show?'APPROVED / PROGRAMMED':pick.status;
const text='<span class="stream-slot-status">'+escapeHTML(status)+'</span>'+
'<strong>'+escapeHTML(title)+'</strong><small>'+escapeHTML(details)+'</small>';
const attrs=show?' data-published-video="'+escapeHTML(show.videoId)+'" data-stream-program="'+escapeHTML(show.id)+'"':
pick.kind==='station'?' data-stream-station="'+pick.index+'"':
pick.kind==='feature'?' data-stream-feature="'+escapeHTML(pick.id)+'"':
pick.kind==='twitch'?' data-stream-twitch="'+escapeHTML(pick.id)+'"':
' data-stream-slot-fallback="'+hour+'"';
const context=show?'Approved broadcast':cat[0]==='podcast'?'Radio rotation slot':'Daily discovery pick, not scheduled airtime';
return '<button type="button" class="'+classes+'" data-stream-slot="'+key+'"'+attrs+
' aria-label="'+escapeHTML(title+', '+context+', '+cat[1]+' guide at '+labelHour(hour))+'">'+text+'</button>';
}).join('');
return heading+squares;
}).join('');
const stamp=root.querySelector('#streamGuideClock');
if(stamp)stamp.textContent='RADIO ROTATION / TV DISCOVERY · '+niceDate(state.day)+(state.shuffleOffset?' · MIX '+(state.shuffleOffset+1):'');
const grid=root.querySelector('#streamGrid');
grid.innerHTML=first+hours+rows;
const count=items.filter(x=>localDay(new Date(x.scheduledAt))===state.day).length;
grid.setAttribute('aria-label',niceDate(state.day)+' daily shuffled guide, '+count+' approved programs, plus original-host channels and mixtapes');
renderProgramReel();
 }
 function discoveryItems(category=state.category){
return dailyPlaylist(category).filter(item=>item.kind==='station'||item.kind==='feature'||item.kind==='twitch');
 }
 function discoveryThumb(pick){
  if(!pick||pick.kind==='station')return '';
  const item=[...tvSources(),...featured,...youtubeLive].find(source=>source.id===pick.id);
  if(item?.videoId)return 'https://i.ytimg.com/vi/'+item.videoId+'/hqdefault.jpg';
  if(item?.provider==='archive-video')return 'https://archive.org/services/img/BettyBoopCartoons';
  if(pick.kind==='twitch'){
   const channel=twitchChannels.find(x=>x.id===pick.id)?.twitchChannel;
   if(channel)return 'https://static-cdn.jtvnw.net/previews-ttv/live_user_'+channel+'-320x180.jpg';
  }
  return '';
 }
 function renderFeaturedSlots(){
  if(!root)return;
  if(state.category==='lwa-tv'&&state.tvSection==='wla')return;
  const panel=root.querySelector('#streamDiscoveryPicker');
  if(!panel)return;
  const queue=discoveryItems();
  if(!queue.length){panel.hidden=true;panel.replaceChildren();return;}
  panel.hidden=false;
  const key=state.category;
  const start=((discoveryCursor[key]??(state.day===localDay()?new Date().getHours():0))%queue.length+queue.length)%queue.length;
  discoveryCursor[key]=start;
  const picks=Array.from({length:Math.min(3,queue.length)},(_,index)=>queue[(start+index)%queue.length]);
  const cards=picks.map((pick,index)=>{
   const position=(start+index)%queue.length;
   const label=pick.kind==='station'?'▶ LISTEN':pick.kind==='twitch'?'▶ TUNE IN':'▶ WATCH';
   return '<button type="button" class="stream-discovery-select" data-discovery-play="'+position+'" aria-label="'+escapeHTML(label+' '+pick.title)+'">'+
    (discoveryThumb(pick)?'<img src="'+escapeHTML(discoveryThumb(pick))+'" alt="'+escapeHTML(pick.title)+' thumbnail" loading="lazy" decoding="async">':'<span class="stream-source-placeholder" aria-hidden="true">▶</span>')+
    '<span class="stream-discovery-info"><b>'+escapeHTML(pick.title)+'</b><small>'+escapeHTML(pick.subtitle||'')+'</small><small>'+label+'</small></span></button>';
  }).join('');
  panel.innerHTML='<div class="stream-discovery-eyebrow"><span>DAILY DISCOVERY</span><span>'+String(start+1).padStart(2,'0')+' / '+String(queue.length).padStart(2,'0')+'</span></div>'+
   '<div class="stream-discovery-gallery">'+cards+'</div>'+
   '<div class="stream-discovery-pagination"><button type="button" class="stream-discovery-arrow" data-discovery-prev aria-label="Previous three discoveries">‹</button>'+
   '<span>browse more channels</span>'+
   '<button type="button" class="stream-discovery-arrow" data-discovery-next aria-label="Next three discoveries">›</button></div>';
  panel.querySelectorAll('img').forEach(img=>{img.onerror=()=>{
   img.onerror=null;img.src='/assets/station-radio-room.webp';
  };});
if(!pick||pick.kind==='station')return '';
const item=[...tvSources(),...featured,...youtubeLive].find(source=>source.id===pick.id);
if(item?.videoId)return 'https://i.ytimg.com/vi/'+item.videoId+'/hqdefault.jpg';
if(item?.provider==='archive-video')return 'https://archive.org/services/img/BettyBoopCartoons';
if(pick.kind==='twitch'){
const channel=twitchChannels.find(x=>x.id===pick.id)?.twitchChannel;
if(channel)return 'https://static-cdn.jtvnw.net/previews-ttv/live_user_'+channel+'-320x180.jpg';
}
return '';
 }
 function renderFeaturedSlots(){
if(!root)return;
if(state.category==='lwa-tv'&&state.tvSection==='wla')return;
const panel=root.querySelector('#streamDiscoveryPicker');
if(!panel)return;
if(panel.closest('.stream-search-active')){panel.hidden=true;return}
const queue=discoveryItems();
if(!queue.length){panel.hidden=true;panel.replaceChildren();return;}
panel.hidden=false;
const key=state.category;
const start=((discoveryCursor[key]??0)%queue.length+queue.length)%queue.length;
discoveryCursor[key]=start;
const picks=Array.from({length:Math.min(3,queue.length)},(_,index)=>queue[(start+index)%queue.length]);
const cards=picks.map((pick,index)=>{
const position=(start+index)%queue.length;
const label=pick.kind==='station'?'▶ LISTEN':pick.kind==='twitch'?'▶ TUNE IN':'▶ WATCH';
return '<button type="button" class="stream-discovery-select" data-discovery-play="'+position+'" aria-label="'+escapeHTML(label+' '+pick.title)+'">'+
(discoveryThumb(pick)?'<img src="'+escapeHTML(discoveryThumb(pick))+'" alt="'+escapeHTML(pick.title)+' thumbnail" loading="lazy" decoding="async">':'<span class="stream-search-no-thumb" aria-hidden="true">♫</span>')+
'<span class="stream-discovery-info"><b>'+escapeHTML(pick.title)+'</b><small>'+escapeHTML(pick.subtitle||'')+'</small><small>'+label+'</small></span></button>';
}).join('');
panel.innerHTML='<div class="stream-discovery-eyebrow"><span>DAILY DISCOVERY</span><span>'+String(start+1).padStart(2,'0')+' / '+String(queue.length).padStart(2,'0')+'</span></div>'+
'<div class="stream-discovery-gallery">'+cards+'</div>'+
'<div class="stream-discovery-pagination"><button type="button" class="stream-discovery-arrow" data-discovery-prev aria-label="Previous three discoveries">‹</button>'+
'<span>browse more channels</span>'+
'<button type="button" class="stream-discovery-arrow" data-discovery-next aria-label="Next three discoveries">›</button></div>';
panel.querySelectorAll('img').forEach(img=>{img.onerror=()=>{
img.onerror=null;img.src='/assets/station-radio-room.webp';
};});
 }
 function browseDiscovery(direction){
const queue=discoveryItems();if(!queue.length)return;
const key=state.category;
const current=discoveryCursor[key]??new Date().getHours();
discoveryCursor[key]=((current+direction*3)%queue.length+queue.length)%queue.length;
renderFeaturedSlots();
 }
 function playDiscovery(index){
const queue=discoveryItems();if(!queue.length)return;
const pick=queue[Number.isInteger(index)&&index>=0&&index<queue.length?index:(discoveryCursor[state.category]??0)%queue.length];
if(!pick)return;
state.followGuide=false;
if(pick.kind==='station')selectStation(pick.index);
else if(pick.kind==='feature')selectFeature(pick.id);
else if(pick.kind==='twitch')selectTwitch(pick.id);
 }
 function showNoSignal(){
if(!state.selected)return false;
setPlaying(false);
const portal=ensureMediaPortal();
const title=escapeHTML(state.selected.title||'Stream');
const url=String(state.selected.url||'');
const link=/^https:\/\//i.test(url)?'<a href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer">View on original site ↗</a>':'';
portal.innerHTML='<div class="stream-screen stream-signal-failed">'+
'<img src="/assets/tv-no-signal.svg" alt="Television no-signal test pattern" width="336" height="208">'+
'<strong>NO SIGNAL · '+title+'</strong><small>Stream unavailable here. You can retry or open the source.</small>'+
'<button type="button" class="stream-monitor-open" data-stream-retry>↻ Retry player</button>'+link+'</div>';
syncFullPlayerControls();
return true;
 }
function mediaTag(provider,src,title,extra=''){
const tag={youtube:'youtube-video',tiktok:'tiktok-video',spotify:'spotify-audio'}[provider];
if(!tag||!window.customElements?.get?.(tag))return '';
return '<'+tag+' class="stream-source-media" controls '+(provider==='youtube'?'playsinline ':'')+
'src="'+escapeHTML(src)+'" aria-label="'+escapeHTML(title)+'"'+extra+'></'+tag+'>';
}
function embeddedStreamLink(value){
let u;try{u=new URL(String(value||''))}catch{return null}
if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
const h=u.hostname.toLowerCase();
if(['www.youtube.com','youtube.com','m.youtube.com','youtu.be'].includes(h)){
const id=h==='youtu.be'?u.pathname.slice(1):/^\/(?:shorts|live)\//.test(u.pathname)?u.pathname.split('/')[2]:u.pathname==='/watch'?u.searchParams.get('v'):null;
if(!/^[\w-]{11}$/.test(id||''))return null;
return {provider:'youtube',category:'lwa-tv',videoId:id,title:'YouTube video',source:'Member-selected video',url:'https://www.youtube.com/watch?v='+id};
}
if(['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(h)){
const m=u.pathname.match(/^\/@[A-Za-z0-9._-]{1,80}\/video\/(\d{10,30})\/?$/);
if(!m)return null;
return {provider:'tiktok',category:'lwa-tv',tiktokId:m[1],title:'TikTok video',source:'Member-selected video',url:'https://www.tiktok.com'+u.pathname.replace(/\/$/,'')};
}
if(h==='open.spotify.com'){
const m=u.pathname.match(/^\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{16,32})\/?$/);
if(!m)return null;
return {provider:'spotify',category:'podcast',spotifyType:m[1],spotifyId:m[2],title:'Spotify '+m[1],source:'Member-selected audio',url:'https://open.spotify.com/'+m[1]+'/'+m[2]};
}
return null;
}
function syncYouTubeOrbitButton(){
const btn=root?.querySelector('.stream-youtube-orbit');
if(!btn)return;
const connected=!!window.__biglwaGoogleOrbit?.state?.connected;
const name=window.__biglwaGoogleOrbit?.state?.youtube?.snippet?.title;
btn.dataset.connected=connected?'1':'0';
btn.querySelector('[data-stream-youtube-status]').textContent=connected?'YouTube Orbit · Connected':'YouTube Orbit · Connect';
btn.title=connected?(name?'Connected to '+name:'YouTube connected through Google Orbit'):'Connect your YouTube account in Orbit';
 }
 if(typeof document!=='undefined')document.addEventListener('biglwa:google-state',syncYouTubeOrbitButton);
 function onStreamMediaSubmit(event){
const form=event.target.closest?.('#streamMediaLinkForm');
if(!form||!root?.contains(form))return;
event.preventDefault();
const status=root.querySelector('#streamMediaLinkStatus');
const source=embeddedStreamLink(form.querySelector('input')?.value);
if(!source){if(status)status.textContent='Paste an individual public YouTube, TikTok or Spotify link.';return}
if(status)status.textContent='Tuning to original '+source.provider+' player. Playback depends on its provider.';
state.followGuide=false;showSource(source);
 }

 function trackTwitchPlayback(host,channel){
if(!window.Twitch?.Player&&!twitchScript){
twitchScript=new Promise((resolve,reject)=>{
const script=document.createElement('script');
script.src='https://player.twitch.tv/js/embed/v1.js';
script.onload=resolve;
script.onerror=reject;
document.head.append(script);
}).catch(()=>{twitchScript=null;});
}
Promise.resolve(twitchScript).then(()=>{
const Player=window.Twitch?.Player;
if(!Player||!mediaPortal?.contains(host))return;
const fallback=host.firstElementChild;
let player;
try{
host.replaceChildren();
player=new Player(host.id,{channel,width:'100%',height:'100%',autoplay:false,muted:true});
}catch{
host.replaceChildren(fallback);
return;
}
streamTwitch={host,player};if(Player.READY)player.addEventListener(Player.READY,()=>{if(mediaPortal?.contains(host)){try{player.setVolume(streamVolume)}catch{}}});
player.addEventListener(Player.PLAYING,()=>{if(mediaPortal?.contains(host)){setPlaying(true);setStreamVolume(streamVolume);}});
for(const event of [Player.PAUSE,Player.PLAYBACK_BLOCKED])if(event)player.addEventListener(event,()=>{if(mediaPortal?.contains(host))setPlaying(false);});
for(const event of [Player.ENDED,Player.OFFLINE])if(event)player.addEventListener(event,()=>{if(mediaPortal?.contains(host)){liveSnapshot.delete('twitch:'+channel);liveFallback();reconcileLive();}});
});
 }

 function showSource(source,options={}){
const monitor=root?.querySelector('#streamMonitor');if(!monitor||!source||!eligibleSource(source))return;
const surface=ensureMediaPortal();
setPlaying(false);
const title=escapeHTML(source.title);
const url=source.url||'';
const label=source.source||'Original creator channel';
state.selected={...source,isDiscovery:true};
if(!options.silent)saveLastPlayed(source);
const changed=Boolean(source.category&&source.category!==state.category);
state.category=source.category||state.category;
paintCategories();
if(changed){renderGrid();renderCategory();}
const caption='<span>'+escapeHTML(label)+' / '+title+'</span>';
const original=url?'<a href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer">Open original ↗</a>':'';
const channelLink=source.channelUrl?'<a href="'+escapeHTML(source.channelUrl)+'" target="_blank" rel="noopener noreferrer">More videos ↗</a>':'';
if(source.provider==='twitch'&&/^[a-z0-9_]{2,25}$/i.test(source.twitchChannel||'')){
const parent=encodeURIComponent(window.location.hostname);
const channel=encodeURIComponent(source.twitchChannel);
const player='https://player.twitch.tv/?channel='+channel+'&parent='+parent+'&autoplay=false&muted=true';
surface.innerHTML='<div class="stream-screen is-program is-twitch-player"><div class="stream-player-label">'+caption+original+'</div>'+
'<div id="streamTwitchPlayer" class="stream-twitch-player"><iframe title="'+title+' on Twitch" src="'+escapeHTML(player)+'" allow="autoplay; fullscreen; encrypted-media" allowfullscreen loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'+
'<div class="stream-player-footer">TWITCH · stream availability is determined by the creator · '+original+'</div></div>';
trackTwitchPlayback(surface.querySelector('#streamTwitchPlayer'),source.twitchChannel);
}else if(source.provider==='radio'){
const stream=source.audioUrl||'';
const playable=stream&&/^https:\/\//i.test(stream);
surface.innerHTML='<div class="stream-screen is-external"><span class="stream-monitor-kicker">'+caption+'</span>'+
'<div class="stream-screen-center"><span>♫</span><strong>'+title+'</strong>'+
(playable?'<button type="button" class="stream-radio-play" data-radio-play aria-label="Play or pause station">▶ Play</button><audio preload="none" id="streamRadioAudio" src="'+escapeHTML(stream)+'"></audio><small id="streamRadioStatus" role="status">Ready to listen here</small>':'<small>Not radio ready · no playable in-site audio stream</small>')+
'</div><span class="stream-screen-bottom">DIRECT STATION STREAM · NO REHOSTING</span></div>';
}else if(source.provider==='archive-video'&&Array.isArray(source.episodes)&&source.episodes.length){
const episode=source.episodes[0];
const choices=source.episodes.map((entry,index)=>
'<button type="button" class="stream-episode-choice'+(index===0?' is-active':'')+'" data-stream-episode="'+index+'" aria-pressed="'+(index===0?'true':'false')+'">'+escapeHTML(entry[0])+'</button>').join('');
surface.innerHTML='<div class="stream-screen is-program is-archive-player"><div class="stream-player-label">'+caption+original+'</div>'+
'<video id="streamArchiveVideo" controls playsinline preload="metadata" src="'+escapeHTML(episode[1])+'" aria-label="'+title+'"></video>'+
'<div class="stream-archive-episode-now" id="streamArchiveEpisodeNow">Now showing · '+escapeHTML(episode[0])+'</div>'+
'<div class="stream-episode-list" aria-label="Betty Boop episodes">'+choices+'</div></div>';
const video=surface.querySelector('#streamArchiveVideo');
video?.addEventListener('ended',()=>{
const active=Number(surface.querySelector('.stream-episode-choice.is-active')?.dataset.streamEpisode||0);
changeArchiveEpisode((active+1)%source.episodes.length);
});
if(!options.silent)video?.play()?.catch(()=>{});
}else if(source.provider==='spotify'&&/^[A-Za-z0-9]{16,32}$/.test(source.spotifyId||'')){
const uri='https://open.spotify.com/'+source.spotifyType+'/'+source.spotifyId;
const mux=mediaTag('spotify',uri,title);
surface.innerHTML='<div class="stream-screen is-program is-spotify"><div class="stream-player-label">'+caption+original+'</div>'+
(mux||'<iframe title="'+title+'" src="https://open.spotify.com/embed/'+source.spotifyType+'/'+source.spotifyId+'" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>')+'</div>';
}else if(source.provider==='tiktok'&&/^\d{10,30}$/.test(source.tiktokId||'')){
const player='https://www.tiktok.com/player/v1/'+source.tiktokId;
const mux=mediaTag('tiktok',player,title);
surface.innerHTML='<div class="stream-screen is-program is-tiktok"><div class="stream-player-label">'+caption+original+'</div>'+
(mux||'<iframe title="'+title+'" src="'+player+'" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>')+'</div>';
}else if(source.videoId&&/^[A-Za-z0-9_-]{11}$/.test(source.videoId)){
const sourceUrl='https://www.youtube-nocookie.com/embed/'+source.videoId;
const mux=source.searchResult?'':mediaTag('youtube',sourceUrl,title);
surface.innerHTML='<div class="stream-screen is-program"><div class="stream-player-label">'+caption+original+channelLink+'</div>'+
(mux||'<iframe title="'+title+'" src="'+sourceUrl+'?rel=0&autoplay=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'" allow="autoplay; accelerometer; encrypted-media; picture-in-picture; fullscreen; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="eager"></iframe>')+
(source.chatEligible?
'<div class="stream-chat-controls"><button type="button" data-stream-chat-toggle aria-expanded="false">Open YouTube live chat</button>'+
'<small>Live chat only when the original uploader enables it. YouTube manages accounts and moderation.</small>'+
'<a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/live_chat?v='+escapeHTML(source.videoId)+'">Chat on YouTube ↗</a></div>'+
'<div class="stream-chat-host" hidden></div>':'')+'</div>';
}else{
const type=source.provider==='archive'?'cultural archive':source.provider==='youtube'?'creator channel':source.provider==='mixtape'?'mixtape':source.provider==='podcast'?'podcast':source.type||'radio station';
const cta=source.provider==='archive'?'Explore original archive ↗':source.provider==='youtube'?'Browse original videos ↗':source.provider==='mixtape'?'Play on original release ↗':source.provider==='podcast'?'Listen with publisher ↗':'Listen on station website ↗';
surface.innerHTML='<div class="stream-screen is-external"><span class="stream-monitor-kicker">'+caption+'</span>'+
'<div class="stream-screen-center"><span>'+(source.provider==='mixtape'?'♫':'◉')+'</span><strong>'+title+'</strong>'+
'<small>'+escapeHTML(source.subtitle||source.creator||type)+'. Original '+escapeHTML(type)+' remains on its own website.</small>'+
(url?'<a class="stream-monitor-open" href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer">'+cta+'</a>':'')+
'</div><span class="stream-screen-bottom">ORIGINAL PUBLISHER · NO MIRRORED CONTENT</span></div>';
}
// Explicit save action for music videos and track links; no audio extraction.
const musicUrl=/^[A-Za-z0-9_-]{11}$/.test(source.videoId||'')?'https://www.youtube.com/watch?v='+source.videoId:source.provider==='spotify'&&source.spotifyType==='track'?'https://open.spotify.com/track/'+source.spotifyId:'';
if(musicUrl&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')){
 const label=surface.querySelector('.stream-player-label');if(label){const add=document.createElement('button');add.type='button';add.className='stream-add-playlist';add.textContent='+ Add to playlist';add.title='Save this song or music video to Tunes';add.onclick=async()=>{try{if(!window.BigLWAPlaylists)throw Error('Tunes is still loading.');await window.BigLWAPlaylists.addFromStream({url:musicUrl,title:source.title,artist:source.artist||source.creator});add.textContent='+ Add to playlist'}catch(e){add.title=e.message;add.textContent='Retry playlist'}};label.append(add)}
}
setStreamVolume(streamVolume);trackYouTubeFrame(surface.querySelector('iframe[src*="youtube-nocookie.com/embed/"]'));
surface.querySelectorAll('iframe,video').forEach(media=>{
media.addEventListener('error',()=>{if(surface.contains(media))showNoSignal()},{once:true});
});
renderFeaturedSlots();
scheduleMediaPosition();
if(!options.silent&&!source.searchResult)monitor.scrollIntoView({behavior:'smooth',block:'center'});
 }
 function changeArchiveEpisode(index){
const entries=state.selected?.episodes;
const video=mediaPortal?.querySelector('#streamArchiveVideo');
if(!video||!Array.isArray(entries)||!Number.isInteger(index)||index<0||index>=entries.length)return;
video.src=entries[index][1];
video.load();
const status=mediaPortal.querySelector('#streamArchiveEpisodeNow');
if(status)status.textContent='Now showing · '+entries[index][0];
mediaPortal.querySelectorAll('[data-stream-episode]').forEach(button=>{
const active=Number(button.dataset.streamEpisode)===index;
button.classList.toggle('is-active',active);
button.setAttribute('aria-pressed',String(active));
});
video.play().catch(()=>{});
 }
 function playRadio(audio,button){
if(!audio||!button)return;
const status=mediaPortal?.querySelector('#streamRadioStatus');
button.disabled=true;
if(status)status.textContent='Connecting to station…';
audio.addEventListener('error',()=>{
button.disabled=false;button.textContent='▶ Play';
if(status){
status.textContent='This station stream is not playing.';
if(Number.isInteger(state.selected?.stationIndex)&&!state.selected?.alternateStream){
const retry=document.createElement('button');retry.type='button';
retry.className='stream-radio-recovery';retry.dataset.streamRadioRetry=String(state.selected.stationIndex);
retry.textContent='Check alternate stream';status.append(' ',retry);
}else status.append(' Open the original station site for another listening option.');
}
},{once:true});
Promise.resolve(audio.play()).then(()=>{
button.textContent='Ⅱ Pause';button.disabled=false;
if(status)status.textContent='Playing live · original station stream';
}).catch(error=>{
button.textContent='▶ Play';button.disabled=false;
if(status){
status.textContent='The stream is unavailable or your browser blocked playback.';
if(Number.isInteger(state.selected?.stationIndex)&&!state.selected?.alternateStream){
const retry=document.createElement('button');retry.type='button';
retry.className='stream-radio-recovery';retry.dataset.streamRadioRetry=String(state.selected.stationIndex);
retry.textContent='Find alternate stream';status.append(' ',retry);
}
}
console.warn('Big LWA radio stream unavailable:',error?.name||'playback error');
});
 }
 async function retryCollegeRadio(index){
const station=stations[index];const recovery=window.BigLWARadioDirectory?.findCollegeStream;
const status=mediaPortal?.querySelector('#streamRadioStatus');
if(!station||!recovery){if(status)status.textContent='Alternate stream lookup is unavailable. Use the station website.';return}
if(status)status.textContent='Checking the community directory for a working alternative…';
try{
const match=await recovery({name:station[0],state:station[2]});
if(!match){if(status)status.textContent='No recently checked matching HTTPS audio stream found. Use the station website.';return}
if(!root?.isConnected)return;
showSource({title:station[0],category:'podcast',creator:station[1],
subtitle:station[1]+' · '+station[2],source:'Campus radio / alternate directory stream',
url:station[3],stationIndex:index,alternateStream:true,
audioUrl:match.stream,type:'radio station',provider:'radio'}, {silent:true});
const audio=mediaPortal?.querySelector('#streamRadioAudio'),button=mediaPortal?.querySelector('[data-radio-play]');
if(audio&&button)playRadio(audio,button);
}catch(error){if(status?.isConnected)status.textContent='Alternate source lookup failed. '+String(error?.message||'Try the station website.').slice(0,120)}
 }
 function playDirectoryRadio(source){
if(!root||!source||source.provider!=='radio'||!/^https:\/\//.test(source.audioUrl||''))return false;
state.followGuide=false;showSource(source,{silent:true});
const audio=mediaPortal?.querySelector('#streamRadioAudio'),button=mediaPortal?.querySelector('[data-radio-play]');
if(audio&&button)playRadio(audio,button);
return true;
 }
 function selectStation(index,options={}){
const station=stations[index];if(!station||!audioStreams[index])return;
showSource({title:station[0],category:'podcast',creator:station[1],
subtitle:station[1]+' · '+station[2],source:'Campus radio',
url:station[3],stationIndex:index,audioUrl:audioStreams[index]||'',type:'radio station',provider:'radio'},options);
const audio=mediaPortal?.querySelector('#streamRadioAudio');
if(audio&&!options.silent)playRadio(audio,mediaPortal.querySelector('[data-radio-play]'));
 }
 function selectFeature(id,options={}){
const source=[...tvSources(),...featured,...youtubeLive].find(item=>item.id===id);
if(!source||!source.url||!playableFeature(source)||!eligibleSource(source))return;
showSource(source,options);
 }
 function selectTwitch(id,options={}){
const source=twitchChannels.find(item=>item.id===id);
if(!source||!source.url)return;
showSource(source,options);
 }
 function tuneCurrent(){
if(!root||state.category==='sqwibz'||state.category==='music'||(state.category==='lwa-tv'&&state.tvSection==='wla'))return;
const hour=new Date().getHours();
const selected=state.programs.find(item=>item.category===state.category&&item.scheduledAt&&eligibleSource(item)&&localDay(new Date(item.scheduledAt))===state.day&&new Date(item.scheduledAt).getHours()===hour);
if(selected)selectProgram(selected.id,{silent:true});
else{
const pick=guidePick(state.category,hour);
if(!pick){if(state.category==='live')liveFallback();return;}
if(pick.kind==='station')selectStation(pick.index,{silent:true});
else if(pick.kind==='feature')selectFeature(pick.id,{silent:true});
else if(pick.kind==='twitch')selectTwitch(pick.id,{silent:true});
}
state.followGuide=true;
 }
 function musicStandby(){
if(!root||state.category!=='music')return;
setPlaying(false);
state.selected=null;
const surface=ensureMediaPortal();
surface.innerHTML='<div class="stream-screen stream-music-standby">'+
'<span class="stream-monitor-kicker">CH 05 / MUSIC CONNECTIONS</span>'+
'<div class="stream-screen-center"><span aria-hidden="true">♫</span>'+
'<strong>your music, your orbit</strong>'+
'<small>Music APIs are being prepared. No playlists or account data are syncing yet.</small>'+
'<button type="button" class="stream-music-tunes-btn" data-stream-open-tunes>♫ Open Tunes</button></div>'+
'<span class="stream-screen-bottom">BIG LWA · connect with consent · no scraped tracks</span></div>';
 }
 function musicSetupMarkup(){
const linked=window.BigLWAOrbitAccountLinks?.get?.()||{};
return '<div class="stream-music-setup"><div class="stream-section-head">'+
'<div><span class="stream-eyebrow">SOUNDS / SOURCE CONNECTIONS</span>'+
'<h3>music services</h3><p>Prepare your music sources here. Profile links are not playlist permissions, and none of these cards claims an active music API sync.</p></div>'+
'</div><div class="stream-music-provider-grid">'+
musicSources.map(provider=>{
const hasLink=provider.id!=='apple'&&Boolean(linked[provider.id]);
const label=hasLink?'Profile linked · API not connected':'Awaiting API authorization';
return '<article class="stream-music-provider" data-music-source="'+provider.id+'">'+
'<span class="stream-eyebrow">MUSIC API / '+provider.id.toUpperCase()+'</span>'+
'<h4>'+provider.label+'</h4><p>'+provider.about+'</p>'+
'<small>'+provider.scope+'</small>'+
'<strong class="stream-music-provider-status">'+label+'</strong>'+
'<a class="stream-music-setup-link" href="/studio/orbit" aria-label="Open Orbit to prepare '+provider.label+' connection">Open Orbit ↗</a>'+
'</article>';
}).join('')+'</div>'+
'<div class="stream-music-coming"><b>Next stage</b><p>Provider OAuth on Cloudflare, approved scopes, private account-scoped tokens, playlist matching and opt-in importing. The existing Tunes CSV / JSON transfer and private music uploads stay separate.</p></div></div>';
 }
 function searchThumbnail(item){
if(/^[\w-]{11}$/.test(item.videoId||''))return 'https://i.ytimg.com/vi/'+item.videoId+'/hqdefault.jpg';
if(/^[a-z0-9_]{2,25}$/i.test(item.twitchChannel||''))return 'https://static-cdn.jtvnw.net/previews-ttv/live_user_'+item.twitchChannel+'-320x180.jpg';
try{const u=new URL(item.thumbnail||'');if(u.protocol==='https:'&&['i.ytimg.com','static-cdn.jtvnw.net'].includes(u.hostname))return u.href}catch{}
return '';
 }
 function frequencyMatch(item,query){
const hz=[...query.matchAll(/\b(\d{2,5})\s*hz\b/gi)].map(m=>m[1]);
if(!hz.length)return true;
const text=[item.title,item.subtitle,item.tags].join(' ');
const advertised=[...text.matchAll(/\b(\d{2,5})\s*hz\b/gi)].map(m=>m[1]);
return hz.every(n=>advertised.includes(n));
 }
 function diverseSearch(items,query,limit=16){
const seen=new Set(),creators=new Map(),first=[],rest=[];
for(const item of items){
const key=item.videoId?'youtube:'+item.videoId:item.twitchChannel?'twitch:'+item.twitchChannel:item.id||'station:'+item.index;
if(seen.has(key)||!frequencyMatch(item,query)||item.aiGenerated===true||/\b(?:ai[- ]generated|ai[- ]art|ai[- ]music|made with (?:suno|udio|midjourney))\b/i.test([item.title,item.subtitle].join(' ')))continue;
seen.add(key);const creator=String(item.creator||item.school||key).toLowerCase(),n=creators.get(creator)||0;creators.set(creator,n+1);
(n===0?first:rest).push(item);
}
return first.concat(rest).slice(0,limit);
 }
 // Search cards must be playable in the left monitor. Channel homepages
 // remain in the cultural directory, never masquerade as video results.
 function playableSearchSource(item){
  if(!item)return false;
  if(item.index!=null)return !!audioStreams[item.index];
  if(item.provider==='youtube')return /^[A-Za-z0-9_-]{11}$/.test(item.videoId||'');
  if(item.provider==='twitch')return /^[a-z0-9_]{2,25}$/i.test(item.twitchChannel||'')&&item.live===true;
  if(item.provider==='archive-video')return Array.isArray(item.episodes)&&item.episodes.length>0;
  if(item.provider==='tiktok')return /^\d{10,30}$/.test(item.tiktokId||'');
  if(item.provider==='spotify')return /^[A-Za-z0-9]{16,32}$/.test(item.spotifyId||'');
  return false;
 }
 function mountStreamSearch(copy){
const form=document.createElement('form');form.className='stream-program-search';
form.innerHTML='<label for="streamProgramQuery">Find your frequency</label><div class="stream-search-input"><input id="streamProgramQuery" type="search" maxlength="120" placeholder="Rain, 432 Hz, SpongeBob, a creator…" required><button type="submit">Find</button><button type="button" data-stream-clear-search hidden>×</button></div><small>Search any video or sound, not just the programming dial.</small><p class="stream-search-status" role="status" aria-live="polite"></p><div class="stream-program-results" aria-label="Choose a search result"></div>';
copy.querySelector('p').after(form);
let request=0;const input=form.querySelector('input'),results=form.querySelector('.stream-program-results'),status=form.querySelector('.stream-search-status'),clear=form.querySelector('[data-stream-clear-search]');
const reset=()=>{request++;input.value='';results.replaceChildren();status.textContent='';clear.hidden=true;copy.classList.remove('stream-search-active');renderFeaturedSlots()};
clear.onclick=reset;input.addEventListener('input',()=>{if(!input.value.trim())reset();else request++});
const play=item=>{
state.followGuide=false;
results.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.resultId===(item.videoId||item.twitchChannel||item.id||String(item.index)))));
if(!playableSearchSource(item)){status.textContent='This source has no playable video or audio. Choose another result.';return}
if(item.index!=null){selectStation(item.index);return}
if(item.provider==='twitch'&&(!item.live||Date.now()-item.checkedAt>=60000)){form.requestSubmit();return}

if(state.category==='lwa-tv'){state.tvSection=item.section==='sports'?'sports':item.section==='news'?'news':'entertainment';copy.querySelectorAll('[data-tv-section]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tvSection===state.tvSection)));copy.querySelector('h2').textContent=state.tvSection==='news'?'lwa news':'lwa tv';renderGrid()}
showSource({...item,category:state.category,source:item.source||(item.provider==='youtube'?'YouTube':item.provider==='twitch'?'Twitch':'Original source')+' · '+(item.live?'Live when checked':'Video on demand'),recording:item.provider==='youtube'&&!item.live,searchResult:true,chatEligible:false});
};
const add=item=>{
if(!playableSearchSource(item))return;
const button=document.createElement('button');button.type='button';button.className='stream-search-card stream-discovery-select';button.dataset.resultId=item.videoId||item.twitchChannel||item.id||String(item.index);button.setAttribute('aria-pressed','false');
const art=document.createElement('span');art.className='stream-search-art';const thumbnail=searchThumbnail(item);
if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';img.loading='lazy';img.decoding='async';img.onerror=()=>{img.remove();art.textContent='▶'};art.append(img)}else art.textContent=item.index!=null?'♫':'▶';
const meta=document.createElement('span');meta.className='stream-search-meta stream-discovery-info';
const title=document.createElement('b');title.textContent=item.title||'Original video';
const creator=document.createElement('small');creator.textContent=item.creator||item.school||'Original source';
const label=document.createElement('small');label.textContent=item.index!=null?'RADIO · '+(audioStreams[item.index]?'LISTEN':'OPEN SOURCE'):item.live?'LIVE WHEN CHECKED · '+item.provider.toUpperCase():item.provider==='youtube'?'YOUTUBE · PLAY HERE':'PLAY HERE';
meta.append(title,creator,label);button.append(art,meta);button.onclick=()=>play(item);
const providerId=item.videoId||item.twitchChannel;
if(!providerId){results.append(button);return}
const row=document.createElement('div');
row.className='stream-search-result';
const flag=document.createElement('button');
flag.type='button';
flag.textContent='Flag suspected AI';
flag.onclick=async()=>{
  if(!confirm('Flag this video for human review?'))return;
  flag.disabled=true;
  try{
    await authRequest('content-report',{id:'search:'+item.provider+':'+providerId,source:item.provider,url:item.url||'',reason:'suspected-ai'});
    flag.textContent='Flagged for review';
  }catch(error){
    status.textContent=error.message||'Unable to submit the report.';
    flag.textContent='Retry flag';
    flag.disabled=false;
  }
};
row.append(button,flag);
results.append(row);
};
form.addEventListener('submit',async event=>{
event.preventDefault();const query=input.value.trim(),serial=++request;if(!query)return;
clear.hidden=false;copy.classList.add('stream-search-active');results.replaceChildren();status.textContent='Finding videos and sounds…';
const direct=embeddedStreamLink(query);if(direct){add({...direct,checkedAt:Date.now()});status.textContent='Select the video to play.';return}
const score=window.BigLWADiscoveryCatalog?.score||((item,q)=>String([item.title,item.subtitle,item.creator,item.tags].join(' ')).toLowerCase().includes(q.toLowerCase())?1:0);
const local=()=>stations.map((s,index)=>({title:s[0],school:s[1],state:s[2],index})).concat([...tvSources(),...ballroomVideos,...featured.filter(x=>x.category==='podcast'),...youtubeLive].filter(x=>eligibleSource(x)||x.id==='asmr-rain')).map(item=>({item,score:score(item,query)})).filter(x=>x.score>0||frequencyMatch(x.item,query)&&/\b\d{2,5}\s*hz\b/i.test(query)||x.item.id==='rain-field'&&/rain|sleep|thunder/i.test(query)).sort((a,b)=>b.score-a.score).map(x=>({...x.item,live:verifiedLive(x.item),checkedAt:Date.now()}));
const paint=(items,message)=>{if(serial!==request||!form.isConnected)return;results.replaceChildren();diverseSearch(items.filter(playableSearchSource),query).forEach(add);status.textContent=results.children.length?message:'No playable catalog matches. Connect YouTube in Orbit for wider search, or paste a video link.'};
paint(local(),'Matching videos from the dial · checking providers…');
const remote=async()=>{try{const r=await authRequest('search?q='+encodeURIComponent(query),null,'GET');return (r.items||[]).map(x=>({...x,checkedAt:r.checkedAt}))}catch{return []}};
const google=async()=>{try{if(window.__biglwaGoogleOrbit?.hasActiveToken?.())return (await window.__biglwaGoogleOrbit.searchVideos(query)).map(x=>({...x,checkedAt:Date.now()}));}catch{}return []};
const [provider]=await Promise.all([remote(),Promise.resolve(loadCatalog()).catch(()=>{})]);if(serial!==request||!form.isConnected)return;
const external=provider.some(x=>x.provider==='youtube')?provider:[...await google(),...provider];if(serial!==request||!form.isConnected)return;
const valid=external.filter(x=>x.provider==='youtube'&&/^[\w-]{11}$/.test(x.videoId||'')||x.provider==='twitch'&&/^[a-z0-9_]{2,25}$/i.test(x.twitchChannel||'')).map(x=>({...x,url:x.provider==='youtube'?'https://www.youtube.com/watch?v='+x.videoId:'https://www.twitch.tv/'+x.twitchChannel}));
paint([...valid,...local()],valid.length?'Choose a thumbnail to tune into Stream.':'Playable catalog videos · connect YouTube in Orbit for wider search.');
if(!valid.length){const hint=document.createElement('small');hint.className='stream-search-links';hint.textContent='Live provider search is unavailable. You can also paste an individual YouTube video URL here.';results.append(hint)}
});
 }
 const wlaOpenFilms=[
{kind:'film',title:'Sintel',image:'https://archive.org/services/img/Sintel',imdb:'tt1727587',year:'2010',description:'A young woman searches for a lost dragon.',source:'https://durian.blender.org/about/',credit:'© Blender Foundation | www.sintel.org · CC BY 3.0',license:'https://creativecommons.org/licenses/by/3.0/',video:'https://archive.org/download/Sintel/sintel-2048-surround.mp4'},
{kind:'film',title:'Elephants Dream',image:'https://archive.org/services/img/ElephantsDream',imdb:'tt0807840',year:'2006',description:'Two characters explore a surreal mechanical world.',source:'https://orange.blender.org/press/',credit:'© 2006 Blender Foundation / Netherlands Media Art Institute / www.elephantsdream.org · CC BY 2.5',license:'https://creativecommons.org/licenses/by/2.5/',video:'https://archive.org/download/ElephantsDream/ed_1024.mp4'},
{kind:'film',title:'Tears of Steel',image:'https://archive.org/services/img/Tears-of-Steel',year:'2012',description:'Science-fiction adventure combining live action and visual effects.',source:'https://mango.blender.org/about/',credit:'© Blender Foundation / www.tearsofsteel.org · CC BY 3.0 · original credits retained',license:'https://creativecommons.org/licenses/by/3.0/',video:'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4'},
{kind:'film',title:'The General',image:'https://archive.org/services/img/TheGeneral',imdb:'tt0017925',year:'1926',description:'A silent comedy adventure starring Buster Keaton.',source:'https://archive.org/details/TheGeneral',credit:'The General (1926) · Internet Archive public-domain edition; rights may vary by country.',license:'https://creativecommons.org/publicdomain/mark/1.0/',video:'https://archive.org/download/TheGeneral/The_General_512kb.mp4',usPublicDomain:true}
 ];
 const wlaTubiTitles=[
{kind:'movie',title:'The General',year:'1926',tubi:'https://tubitv.com/movies/100011480/the-general'},
{kind:'movie',title:'His Girl Friday',imdb:'tt0032599',year:'1940',description:'A newspaper editor tries to persuade his former reporter to stay.',tubi:'https://tubitv.com/movies/100008716/his-girl-friday'},
{kind:'movie',title:'Night of the Living Dead',imdb:'tt0063350',year:'1968',description:'Survivors take shelter as the dead return.',tubi:'https://tubitv.com/movies/675222/night-of-the-living-dead'}
 ];
 const wlaFmhyDirectory='https://fmhy.net/video';
 const wlaCinejoyMatches={
'squid game':'https://cinejoy.pk/series/93405-squid-game-2021',
'breaking bad':'https://cinejoy.pk/series/1396-breaking-bad-2008',
'stranger things':'https://cinejoy.pk/series/66732-stranger-things-2016',
'the office':'https://cinejoy.pk/series/2316-the-office-2005',
'the last of us':'https://cinejoy.pk/series/100088-the-last-of-us-2023',
'wednesday':'https://cinejoy.pk/series/119051-wednesday-2022',
'the mandalorian':'https://cinejoy.pk/series/82856-the-mandalorian-2019',
'the general':'https://cinejoy.pk/movie/961-the-general-1926',
'his girl friday':'https://cinejoy.pk/movie/3085-his-girl-friday-1940',
'night of the living dead':'https://cinejoy.pk/movie/10331-night-of-the-living-dead-1968',
'sintel':'https://cinejoy.pk/movie/45745-sintel-2010',
'elephants dream':'https://cinejoy.pk/movie/9761-elephants-dream-2006',
'tears of steel':'https://cinejoy.pk/movie/133701-tears-of-steel-2012',
'the matrix':'https://cinejoy.pk/movie/603-the-matrix-1999',
'inception':'https://cinejoy.pk/movie/27205-inception-2010',
'interstellar':'https://cinejoy.pk/movie/157336-interstellar-2014',
'the dark knight':'https://cinejoy.pk/movie/155-the-dark-knight-2008',
'parasite':'https://cinejoy.pk/movie/496243-parasite-2019',
'everything everywhere all at once':'https://cinejoy.pk/movie/545611-everything-everywhere-all-at-once-2022',
'barbie':'https://cinejoy.pk/movie/346698-barbie-2023'
 };
 const wlaNormalizedTitle=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
 const wlaCinejoyMatch=item=>wlaCinejoyMatches[wlaNormalizedTitle(item?.title)]||''; const wlaKey=item=>String(item.title||'').trim().toLowerCase()+'|'+String(item.year||'')+'|'+(item.kind==='series'?'series':'movie');
 const wlaLibraryItem=item=>({
id:'wla:'+(/^tt\d+$/.test(item.imdb||'')?item.imdb:wlaKey(item)),
kind:'movie',title:item.title,year:item.year||'',
description:item.description||'',
url:item.source||(item.imdb?'https://www.imdb.com/title/'+item.imdb+'/':'https://www.wikidata.org/'),
source:'WLA · CINEMA',
imdb:/^tt\d+$/.test(item.imdb||'')?item.imdb:''
 });
 function wlaMerge(...groups){
const map=new Map();
for(const item of groups.flat()){
if(!item?.title)continue;
const key=wlaKey(item),old=map.get(key);
if(!old){map.set(key,{...item});continue}
const merged={...old};for(const [k,v] of Object.entries(item))if(v&&!merged[k])merged[k]=v;
if(item.video){Object.assign(merged,item);merged.tubi=merged.tubi||old.tubi}
map.set(key,merged);
}
return [...map.values()];
 }
 let wlaDaily={day:'',rows:[],promise:null};
 function wlaSeries(s){return {kind:'series',id:s.id,title:s.name,year:String(s.premiered||'').slice(0,4),description:wlaText(s.summary),image:wlaHttps(s.image?.medium),source:s.url,official:s.officialSite,imdb:s.externals?.imdb||'',imdbRating:Number(s.rating?.average)||0}}
 function wlaDailyTitles(){
const day=new Date().toISOString().slice(0,10);
if(wlaDaily.day===day&&(wlaDaily.promise||wlaDaily.rows.length))return wlaDaily.promise||Promise.resolve(wlaDaily.rows);
const entry={day,rows:[],promise:null};wlaDaily=entry;
const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);
entry.promise=wlaJSON('https://api.tvmaze.com/schedule?country=US&date='+encodeURIComponent(day),ctrl.signal).then(data=>{
if(!Array.isArray(data))throw Error('Daily listings unavailable');
entry.rows=wlaMerge(data.filter(e=>e.show?.name&&e.show?.id).map(e=>({...wlaSeries(e.show),daily:true}))).slice(0,24);return entry.rows;
}).finally(()=>{clearTimeout(timer);entry.promise=null});
return entry.promise;
 }
 const wlaHttps=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}};
 const wlaPosterFallback=item=>/^tt\d+$/.test(item.imdb||'')?'https://images.metahub.space/poster/medium/'+item.imdb+'/img':'';
 const wlaCatalogChain=(query,direct)=>[
{label:'Cinejoy',url:direct||'https://cinejoy.pk/search?q='+query,direct:!!direct},
{label:'7Movies',url:'https://7movies.ws/?search='+query}
 ];
 const wlaQuerySources=value=>{
const title=String(value||'').trim();if(!title)return [];
return wlaCatalogChain(encodeURIComponent(title).replace(/%20/g,'+'),'');
 };
 const wlaSearchSources=item=>{
const title=String(item?.title||'').trim();if(!title)return [];
return wlaCatalogChain(encodeURIComponent(title).replace(/%20/g,'+'),wlaCinejoyMatch(item));
 };
 const wlaCatalogLookup=item=>wlaSearchSources(item)[0]?.url||''; const wlaText=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
 async function wlaJSON(url,signal){
const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
if(!response.ok)throw Error('Catalog unavailable');
return response.json();
 }
 async function wlaRatings(rows,signal){
const ids=rows.filter(item=>/^tt\d+$/.test(item.imdb||'')).sort((a,b)=>Number(!!a.image)-Number(!!b.image)).slice(0,24);
await Promise.allSettled(ids.map(async item=>{
const type=item.kind==='series'?'series':'movie';
const data=await wlaJSON('https://v3-cinemeta.strem.io/meta/'+type+'/'+item.imdb+'.json',signal);
const meta=data?.meta||{};
const rating=Number(meta.imdbRating);
if(Number.isFinite(rating)&&rating>0&&rating<=10){item.imdbRating=rating;item.ratingSource='IMDb';}
const poster=wlaHttps(meta.poster);if(poster){if(item.image&&item.image!==poster)item.imageFallback=poster;else if(!item.image)item.image=poster}
if(!item.description&&meta.description)item.description=wlaText(meta.description);
const trailerIds=wlaMetadataTrailerIds(meta);if(trailerIds.length)item.trailerIds=trailerIds;
}));
for(const item of rows){const fallback=wlaPosterFallback(item);if(!item.image)item.image=fallback;else if(!item.imageFallback&&item.image!==fallback)item.imageFallback=fallback;}
return rows;
 }
 async function wlaMovieSearch(query,signal){
const base='https://www.wikidata.org/w/api.php?format=json&origin=*';
const found=await wlaJSON(base+'&action=wbsearchentities&language=en&type=item&limit=25&search='+encodeURIComponent(query),signal);
if(!Array.isArray(found.search))throw Error('Movie catalog unavailable');
const ids=found.search.map(x=>x.id).filter(id=>/^Q\d+$/.test(id));
if(!ids.length)return [];
const data=await wlaJSON(base+'&action=wbgetentities&props=labels%7Cdescriptions%7Cclaims&languages=en&ids='+encodeURIComponent(ids.join('|')),signal);
if(!data.entities)throw Error('Movie catalog unavailable');
const filmTypes=new Set(['Q11424','Q24869','Q506240','Q202866','Q24862','Q226730']);
return ids.map(id=>{
const e=data.entities[id],match=found.search.find(x=>x.id===id);
if(!e||!(e.claims?.P4947?.length||e.claims?.P31?.some(c=>filmTypes.has(c.mainsnak?.datavalue?.value?.id))))return null;
const title=e.labels?.en?.value||match?.label;
const description=e.descriptions?.en?.value||match?.description||'';
if(!title)return null;
return {kind:'movie',title,year:String(e.claims?.P577?.[0]?.mainsnak?.datavalue?.value?.time||'').match(/^\+(\d{4})-/)?.[1]||description.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/)?.[1]||'',
description,image:e.claims?.P18?.[0]?.mainsnak?.datavalue?.value?'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(e.claims.P18[0].mainsnak.datavalue.value)+'?width=450':'',source:'https://www.wikidata.org/wiki/'+id,sourceLabel:'Wikidata film information',
imdb:e.claims?.P345?.[0]?.mainsnak?.datavalue?.value||''};
}).filter(Boolean);
 }
 async function wlaSearchTitles(query,signal){
const clean=String(query||'').trim().slice(0,180);
if(!clean)return {rows:[],missing:[]};
const ctrl=new AbortController(),abort=()=>ctrl.abort();
if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
const timer=setTimeout(abort,10000);
try{
const [tv,movies]=await Promise.allSettled([
wlaJSON('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(clean),ctrl.signal),
wlaMovieSearch(clean,ctrl.signal)
]);
const local=wlaMerge(wlaOpenFilms,wlaTubiTitles).filter(item=>item.title.toLowerCase().includes(clean.toLowerCase()));
const shows=tv.status==='fulfilled'&&Array.isArray(tv.value)?tv.value.slice(0,24).filter(x=>x.show?.name).map(({show:s})=>wlaSeries(s)):[];
const films=movies.status==='fulfilled'&&Array.isArray(movies.value)?movies.value:[];
const rows=await wlaRatings(wlaMerge(local,shows,films),ctrl.signal);
return {rows,missing:[tv.status==='rejected'?'Series':null,movies.status==='rejected'?'Movies':null].filter(Boolean)};
}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }
 const WLA_STANDBY='<div class="stream-screen wla-cinema-standby"><span class="stream-monitor-kicker">CH 02 / WLA</span><div class="wla-cinema-emblem wla-skull-mask" aria-hidden="true"></div><strong>wla</strong><small>cinema · on demand</small><span class="stream-screen-bottom">BIG LWA · ORIGINAL VIEWING SOURCES</span></div>';
 const wlaSearchHandles=new Map(),wlaHandleIds=new WeakMap();
 let wlaNextHandle=0,wlaPending=null,wlaEmulatorItem=null;
 const wlaHandleId=item=>{
let id=wlaHandleIds.get(item);
if(id&&wlaSearchHandles.get(id)===item)return id;
id='wla-'+(++wlaNextHandle);wlaHandleIds.set(item,id);wlaSearchHandles.set(id,item);
if(wlaSearchHandles.size>180)wlaSearchHandles.delete(wlaSearchHandles.keys().next().value);
return id;
 };
 const wlaFrameBlockedHosts=['cinejoy.pk','7movies.ws','fmhy.net','tubitv.com','youtube.com','youtube-nocookie.com','archive.org'];
 const wlaFrameBlocked=url=>{
try{
const parsed=new URL(url),host=parsed.hostname.replace(/^www\./,'').toLowerCase();
// Arbitrary websites are not embeddable players. Only explicit publisher embed endpoints may frame.
if(parsed.protocol==='https:'&&!parsed.username&&!parsed.password&&!parsed.port&&host==='player.vimeo.com'&&/^\/video\/\d+\/?$/.test(parsed.pathname))return false;
if(wlaFrameBlockedHosts.some(blocked=>host===blocked||host.endsWith('.'+blocked)))return true;
return true;
}catch{return true}
 };
 function wlaEl(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el}
 function wlaAnchor(label,url,cls){
const safe=wlaHttps(url);if(!safe)return null;
const anchor=wlaEl('a',label,cls);anchor.href=safe;anchor.target='_blank';anchor.rel='noopener noreferrer';return anchor;
 }
 const WLA_ACCESS_NOTE=[
"Accessibility is important, not only to participate in society, but to better know yourself and the worlds you inhabit. Knowledge is power, and storytelling is one of the ways we come into that power.",
"Hollywood and the broader film industry have long been complicit in systems of exploitation, from the abuse and exploitation of young people to the misrepresentation of Indigenous peoples, queer communities, and, especially, the extraction and commodification of Black bodies, labor, and culture.",
"America's roots in cinema are far too intertwined with anti-Blackness to adequately unpack here. What we watch, whose stories are told, who profits from them, and who gets to tell them are inherently political questions.",
"But you also deserve to experience art. To watch the movies you want to watch, laugh with your friends, cry over fictional characters, and discover pieces of yourself through the stories of others. That's part of living.",
"Watch critically, especially when consuming stories about marginalized communities told through the dominant white gaze. Question the narrative, not just the narrator. And whenever possible, directly support the artists and communities whose stories make your world a little bigger.",
"Access should not be a privilege. Neither should the joy of experiencing art.",
"With love, BIG LWA. 🤎"
 ];
 function wlaAccessNote(){
const note=wlaEl('dialog','','wla-access-note');note.setAttribute('aria-label','The politics of access');
const head=wlaEl('div','','wla-access-note-head');head.append(wlaEl('strong','☠ the politics of access.'));
const close=wlaEl('button','×','wla-access-note-close');close.type='button';close.setAttribute('aria-label','Close access note');close.onclick=()=>{if(note.close)note.close();else note.remove()};
head.append(close);const copy=wlaEl('div','','wla-access-note-copy');for(const paragraph of WLA_ACCESS_NOTE)copy.append(wlaEl('p',paragraph));
note.append(head,copy);note.addEventListener('close',()=>note.remove(),{once:true});return note;
}
function showWlaAccess(proceed){
document.querySelector('dialog.wla-access-note')?.remove();const note=wlaAccessNote();
if(proceed){const button=wlaEl('button','Proceed','wla-proceed');button.type='button';button.onclick=()=>{note.close?.();note.remove();proceed()};note.append(button)}
root.append(note);if(note.showModal)note.showModal();else note.setAttribute('open','');
}
 function restoreWlaStandby(){
wlaEmulatorItem=null;state.selected=null;setPlaying(false);
const monitor=root?.querySelector('#streamMonitor');if(monitor)targetMedia(monitor);
ensureMediaPortal().innerHTML=WLA_STANDBY;
 }
 function wlaMetadataTrailerIds(meta){
const ids=[...(Array.isArray(meta?.trailers)?meta.trailers:[]),...(Array.isArray(meta?.trailerStreams)?meta.trailerStreams:[])].filter(t=>t&&(!t.type||/^trailer$/i.test(t.type))).map(t=>t.ytId||t.source||'').filter(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id));
return [...new Set(ids)].slice(0,5);
 }
 function wlaCaseFinish(item){const key=[item.imdb||'',item.title||'',item.year||'',item.kind||''].join('|');let hash=2166136261;for(let i=0;i<key.length;i++){hash=Math.imul(hash^key.charCodeAt(i),16777619)}const finishes=['clear','blue','smoke','clear','wine','blue','violet','clear'];return finishes[(hash>>>0)%finishes.length]}
 function wlaPreview(item){
setPlaying(false);state.selected=null;wlaEmulatorItem=item;
const monitor=root?.querySelector('#streamMonitor');if(monitor)targetMedia(monitor);
const surface=ensureMediaPortal(),screen=wlaEl('div','','stream-screen wla-page-emulator'),stage=wlaEl('div','','wla-page-stage'),card=wlaEl('div','','wla-page-card'),art=wlaEl('div','','wla-page-art'),copy=wlaEl('div','','wla-page-card-copy');
const poster=item.image||item.imageFallback||wlaPosterFallback(item);
if(poster){const img=wlaEl('img');img.src=poster;img.alt=item.title+' poster';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.replaceWith(wlaEl('span',item.title,'wla-page-art-placeholder')),{once:true});art.append(img)}else art.append(wlaEl('span',item.title,'wla-page-art-placeholder'));
copy.append(wlaEl('span',[item.kind==='series'?'Series':'Film',item.year].filter(Boolean).join(' · '),'wla-page-provider'),wlaEl('h3',item.title));
if(item.imdbRating)copy.append(wlaEl('span','★ '+Number(item.imdbRating).toFixed(1)+' / 10','wla-page-rating'));
copy.append(wlaEl('p',item.description||'No synopsis available.'));
const actions=wlaEl('div','','wla-page-actions');actions.append(wlaTrailerButton(item));copy.append(actions);card.append(art,copy);stage.append(card);
const footer=wlaEl('div','','wla-page-footer');footer.append(wlaEl('small',item.title+' · title information'));screen.append(stage,footer);surface.replaceChildren(screen);scheduleMediaPosition();return true;
 }
 function wlaTrailerButton(item){
const button=wlaEl('button','Watch trailer','wla-page-primary wla-watch-trailer');button.type='button';
const note=wlaEl('span','','wla-trailer-status');note.setAttribute('role','status');const wrap=wlaEl('div','','wla-trailer-control');wrap.append(button,note);
button.onclick=async()=>{
button.disabled=true;note.textContent='Finding trailer…';
const active=()=>button.isConnected&&state.category==='lwa-tv'&&state.tvSection==='wla'&&wlaEmulatorItem===item;
try{
let ids=item.trailerIds||[];
if(!ids.length&&/^tt\d+$/.test(item.imdb||'')){const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6500);try{const data=await wlaJSON('https://v3-cinemeta.strem.io/meta/'+(item.kind==='series'?'series':'movie')+'/'+item.imdb+'.json',ctrl.signal);ids=wlaMetadataTrailerIds(data?.meta);if(ids.length)item.trailerIds=ids} catch{} finally{clearTimeout(timer)}}
if(!ids.length){const matches=await findTrailerCandidates(item.title,item.year);ids=matches.map(t=>t.videoId)}
if(!active())return;
if(!ids.length){note.textContent='No matching trailer found.';return}
const surface=ensureMediaPortal();setPlaying(false);state.selected={title:item.title+' · trailer',provider:'youtube',videoId:ids[0],category:'lwa-tv',searchResult:true};
const screen=wlaEl('div','','stream-screen wla-page-emulator wla-trailer-screen'),chrome=wlaEl('div','','wla-page-chrome');
const back=wlaEl('button','← Title details','wla-page-back');back.type='button';back.onclick=()=>wlaPreview(item);chrome.append(back,wlaEl('span',item.title+' · Trailer','wla-page-address'));
const stage=wlaEl('div','','wla-page-stage wla-trailer-stage'),frame=wlaEl('iframe');frame.className='wla-trailer-frame';frame.title=item.title+' trailer';frame.src='https://www.youtube-nocookie.com/embed/'+ids[0]+'?rel=0&autoplay=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';stage.append(frame);screen.append(chrome,stage);
const footer=wlaEl('div','','wla-page-footer'),original=wlaAnchor('Watch trailer on YouTube ↗','https://www.youtube.com/watch?v='+ids[0],'wla-page-action');if(original)footer.append(original);screen.append(footer);surface.replaceChildren(screen);setStreamVolume(streamVolume);trackYouTubeFrame(frame);scheduleMediaPosition();
}catch{if(active())note.textContent='Trailer lookup unavailable. Try again.'}finally{button.disabled=false}
};return wrap;
 }
 function openWlaExternal(item,forcedUrl){
if(item.video&&!forcedUrl){const monitor=root?.querySelector('#streamMonitor');if(monitor)targetMedia(monitor);setPlaying(false);const video=document.createElement('video');video.src=item.video;video.controls=true;video.playsInline=true;video.preload='metadata';video.className='wla-film-player';const credit=wlaEl('small',item.credit||'Original licensed source','wla-player-credit');ensureMediaPortal().replaceChildren(video,credit);state.selected={title:item.title,provider:'wla-film'};setStreamVolume(streamVolume);showWlaAccess();return true;}
const sources=wlaSearchSources(item);
const primary=wlaHttps(forcedUrl||item.tubi||sources[0]?.url||item.official||'');if(!primary)return false;
wlaEmulatorItem=item;setPlaying(false);state.selected=null;
const monitor=root?.querySelector('#streamMonitor');if(monitor)targetMedia(monitor);
const surface=ensureMediaPortal(),screen=wlaEl('div','','stream-screen wla-page-emulator');
const chrome=wlaEl('div','','wla-page-chrome');
const dots=wlaEl('span','','wla-page-dots');dots.setAttribute('aria-hidden','true');dots.innerHTML='<i></i><i></i><i></i>';
const back=wlaEl('button','← cinema','wla-page-back');back.type='button';back.dataset.wlaPageBack='';back.setAttribute('aria-label','Back to WLA cinema');
const address=wlaEl('span','','wla-page-address');address.textContent='External provider';
chrome.append(dots,address,back);

const stage=wlaEl('div','','wla-page-stage');
if(!wlaFrameBlocked(primary)){
const frame=document.createElement('iframe');frame.className='wla-page-frame';
frame.title=item.title+' · External provider';frame.loading='eager';frame.referrerPolicy='strict-origin-when-cross-origin';
frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups');
stage.append(frame);
frame.src=primary;
}else{
const card=wlaEl('div','','wla-page-card'),art=wlaEl('div','','wla-page-art');
const poster=item.image||item.imageFallback||wlaPosterFallback(item);
if(poster){
const img=wlaEl('img');img.src=poster;img.alt=item.title+' poster';img.loading='eager';img.referrerPolicy='no-referrer';
img.addEventListener('error',()=>img.replaceWith(wlaEl('span',item.title.slice(0,36),'wla-page-art-placeholder')),{once:true});
art.append(img);
}else art.append(wlaEl('span',item.title.slice(0,36),'wla-page-art-placeholder'));
const copy=wlaEl('div','','wla-page-card-copy');
copy.append(wlaEl('span',[item.kind==='series'?'Series':'Film',item.year,'External provider'].filter(Boolean).join(' · '),'wla-page-provider'),wlaEl('h3',item.title));
if(item.imdbRating)copy.append(wlaEl('span','★ '+Number(item.imdbRating).toFixed(1)+' / 10','wla-page-rating'));
copy.append(wlaEl('p',item.description||'No synopsis available.'));
const actions=wlaEl('div','','wla-page-actions');
const primaryLink=wlaAnchor('External provider ↗',primary,'wla-page-primary');if(primaryLink)actions.append(primaryLink);
// One external link is sufficient when the provider disallows embedding.
actions.prepend(wlaTrailerButton(item));copy.append(actions,wlaEl('small','This source has no supported in-page player. Open the external provider to check availability; WLA does not proxy or host this film.'));
card.append(art,copy);stage.append(card);
}

const footer=wlaEl('div','','wla-page-footer');
footer.append(wlaEl('small',item.title+' · external catalog, availability unverified'));
// Keep the provider URL accessible through the labeled hyperlink above.
screen.append(chrome,stage,footer);surface.replaceChildren(screen);scheduleMediaPosition();if(wlaFrameBlocked(primary))showWlaAccess();return true;
 }
 function openWlaExternalById(id){const item=wlaSearchHandles.get(id);return item?openWlaExternal(item):false}
 async function wlaGlobalSearch(query){
const clean=String(query||'').trim().replace(/^(?:where (?:can|to) (?:i )?watch|watch|stream|find (?:the )?(?:movie|show|series))\s+/i,'').replace(/\s+(?:movie|tv show|tv series|full movie|streaming)\s*\??$/i,'').replace(/\?$/,'').trim();
if(clean.length<2||clean.length>120)return [];
const found=await wlaSearchTitles(clean);
const norm=v=>String(v||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const needle=norm(clean);if(!needle)return [];
return found.rows.filter(item=>{const title=norm(item.title);return title===needle||(' '+title+' ').includes(' '+needle+' ')||(' '+needle+' ').includes(' '+title+' ')&&title.length>=4}).slice(0,12).map(item=>{
const id=wlaHandleId(item);
return {id,title:item.title,year:item.year,kind:item.kind,image:item.image,imageFallback:item.imageFallback||wlaPosterFallback(item),catalogLookup:wlaCatalogLookup(item),catalogSources:wlaSearchSources(item),description:item.description,playable:!!item.video,tubi:!!item.tubi,imdb:item.imdb||'',imdbRating:item.ratingSource==='IMDb'?item.imdbRating||0:0};
});
 }
 function openWlaSearchResult(id){
const item=wlaSearchHandles.get(id);
if(!item||!root?.isConnected||!root.querySelector('#streamCategoryCopy'))return false;
wlaPending=item;state.category='lwa-tv';state.tvSection='wla';state.selected=null;state.followGuide=false;
paintCategories();renderGrid();renderCategory();return true;
 }
 function mountWla(copy,detail){
state.followGuide=false;
if(!mediaPortal?.querySelector('.wla-film-player,.wla-trailer-screen')&&(state.selected||!mediaPortal?.querySelector('.wla-cinema-standby,.wla-page-emulator'))){
setPlaying(false);state.selected=null;
ensureMediaPortal().innerHTML=WLA_STANDBY;
}
copy.querySelector('h2').textContent='wla';
copy.querySelector('.stream-eyebrow').textContent='CH 02 / THE CINEMA';
copy.querySelector('p').textContent='Find a title, choose a season or episode, and watch when an authorized source is available.';
const picker=copy.querySelector('#streamDiscoveryPicker');
picker.innerHTML='<form class="wla-title-search"><label for="wlaTitleQuery">Find a movie or series</label><div><input id="wlaTitleQuery" name="q" type="search" maxlength="180" required placeholder="Title, movie or show…"><button type="submit">Find</button></div></form><nav class="wla-browse" aria-label="Filter catalog"><button type="button" data-wla-filter="all" aria-pressed="true">All</button><button type="button" data-wla-filter="movie" aria-pressed="false">Movies</button><button type="button" data-wla-filter="series" aria-pressed="false">Series</button><button type="button" data-wla-filter="film" aria-pressed="false">Watch here</button><button type="button" data-wla-filter="tubi" aria-pressed="false">Free on Tubi</button><button type="button" data-wla-home>Browse today</button></nav>';
picker.insertAdjacentHTML('beforeend','<p class="wla-status" role="status" aria-live="polite"></p><div class="wla-catalog-fallback" data-wla-catalog-fallback hidden></div><div class="wla-carousel"><button type="button" class="wla-arrow" data-wla-step="-1" aria-label="Previous titles">‹</button><div class="wla-results" tabindex="0" aria-label="Movie and series titles"></div><button type="button" class="wla-arrow" data-wla-step="1" aria-label="Next titles">›</button></div><div class="wla-selection" hidden></div>');
detail.innerHTML='<details class="wla-catalog-credits"><summary>Catalog sources</summary><small class="wla-attribution">Series data: <a href="https://www.tvmaze.com/api" target="_blank" rel="noopener noreferrer">TVmaze</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Movie metadata: <a href="https://www.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata (CC0)</a>. Daily TV listings are refreshed from TVmaze’s US schedule; they do not imply streaming availability. Tubi links are reviewed listings, subject to provider availability; no sponsorship is implied. Ratings come from <a href="https://imdb.com/" target="_blank" rel="noopener noreferrer">IMDb</a> through Cinemeta. External catalog links open their own sites; WLA does not extract, proxy or host third-party streams.</small></details>';
const form=picker.querySelector('form'),input=form.querySelector('input'),status=picker.querySelector('.wla-status'),results=picker.querySelector('.wla-results'),selection=picker.querySelector('.wla-selection'),catalogBox=picker.querySelector('[data-wla-catalog-fallback]');  const arrows=[...picker.querySelectorAll('[data-wla-step]')];
const updateArrows=()=>{const max=Math.max(0,results.scrollWidth-results.clientWidth);arrows[0].disabled=results.scrollLeft<2;arrows[1].disabled=results.scrollLeft>=max-2};
arrows.forEach(btn=>btn.addEventListener('click',()=>{results.scrollBy({left:Number(btn.dataset.wlaStep)*Math.max(90,results.clientWidth-90),behavior:'smooth'});}));
results.addEventListener('scroll',updateArrows,{passive:true});
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(!picker.isConnected)observer.disconnect();else updateArrows()});observer.observe(results)}
const shelf=wlaMerge(wlaOpenFilms,wlaTubiTitles);let rows=shelf.slice(),filter='all',searchVersion=0,pickVersion=0,controller=null;
const alive=()=>copy.contains(results)&&state.category==='lwa-tv'&&state.tvSection==='wla';
function node(tag,text,cls){const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el}
function link(label,url,cls){const safe=wlaHttps(url);if(!safe)return null;const a=node('a',label);a.href=safe;a.target='_blank';a.rel='noopener noreferrer';if(cls)a.className=cls;return a}
function renderCatalogFallback(query){
// Results own their provider action through the skull; never expose redundant search links above the reel.
catalogBox.hidden=true;catalogBox.replaceChildren();
}
function renderRows(){
if(!alive())return;
results.replaceChildren();results.scrollLeft=0;selection.hidden=true;pickVersion++;
const visible=rows.filter(item=>filter==='all'||(filter==='tubi'?!!item.tubi:filter===item.kind||(filter==='movie'&&item.kind==='film'))).sort((a,b)=>Number(!!(b.image||wlaPosterFallback(b)))-Number(!!(a.image||wlaPosterFallback(a))));
for(const item of visible){
const card=node('div','','wla-result wla-movie-case'),open=node('button','','wla-result-open');open.type='button';open.setAttribute('aria-label','Open '+item.title);card.dataset.posterState='pending';card.dataset.wlaFinish=wlaCaseFinish(item);const spine=node('span','','wla-case-spine'),cap=node('span','','wla-case-cap'),emblem=node('img');spine.setAttribute('aria-hidden','true');cap.setAttribute('aria-hidden','true');emblem.src='/assets/loading-blocks-pixel-20261029.png';emblem.alt='';cap.append(emblem);card.append(spine,cap);
const placeholder=()=>node('span',item.title.slice(0,70),'wla-poster-placeholder');
if(item.image||wlaPosterFallback(item)){const image=node('img');image.alt=item.title+' poster';image.loading='eager';image.referrerPolicy='no-referrer';image.addEventListener('load',()=>{card.dataset.posterState='ready';if(!results.scrollLeft&&!results.contains(document.activeElement)){const first=[...results.children].find(c=>c.dataset.posterState!=='ready');if(first&&first!==card)results.insertBefore(card,first)}updateArrows()});image.addEventListener('error',()=>{const fallback=item.imageFallback||wlaPosterFallback(item);if(fallback&&image.src!==fallback&&!image.dataset.fallbackTried){image.dataset.fallbackTried='1';image.src=fallback}else{card.dataset.posterState='missing';image.replaceWith(placeholder())}});image.src=item.image||wlaPosterFallback(item);open.append(image)}
else{card.dataset.posterState='missing';open.append(placeholder())}
const labels=node('span','','wla-result-label');labels.append(node('strong',item.title),node('small',[item.year,item.kind==='series'?'Series':item.kind==='film'?'Full film · watch here':'Movie'].filter(Boolean).join(' · ')));
const tags=node('span','','wla-source-tags');
if(item.video){tags.append(node('span','Free · watch here','wla-source-tag wla-source-own'))}
if(item.tubi)tags.append(node('span','Tubi · free with ads ↗','wla-source-tag wla-source-tubi'));
if(item.imdbRating)tags.append(node('span','IMDb ★ '+Number(item.imdbRating).toFixed(1),'wla-source-tag wla-source-imdb'));
if(!item.video&&!item.tubi)tags.append(node('span',item.daily?'Today’s TV · info only':'Title info only','wla-source-tag wla-source-info'));
labels.append(tags);open.append(labels);
const skullBtn=node('button','','wla-skull-open');skullBtn.type='button';skullBtn.dataset.wlaSkullOpen=wlaHandleId(item);
skullBtn.title='External provider for '+item.title;skullBtn.setAttribute('aria-label',skullBtn.title);skullBtn.append(node('span','','wla-skull-mask'));
card.append(open,skullBtn);card.addEventListener('click',event=>{if(event.target.closest('[data-wla-skull-open]'))return;select(item)});results.append(card);
}
if(!visible.length)results.append(node('p','No matching titles in this filter.'));
updateArrows();
}
async function select(item){
const version=++pickVersion;
selection.hidden=false;selection.replaceChildren(node('h3',item.title),node('p',item.description||'No synopsis available.'));
if(item.imdbRating)selection.append(node('small','IMDb ★ '+Number(item.imdbRating).toFixed(1)+' / 10 · public rating','wla-imdb-rating'));
const back=node('button','Close details','wla-close-details');back.type='button';back.addEventListener('click',()=>{pickVersion++;selection.hidden=true});selection.prepend(back);
if(item.credit){const credit=node('p',item.credit);const license=link(item.usPublicDomain?'Public-domain information':'License',item.license);if(license)credit.append(' · ',license);selection.append(credit)}
if(item.video){
wlaEmulatorItem=item;
selection.append(wlaTrailerButton(item));
// A user selecting the title is already requesting playback; no second play button.
if(alive()){
const surface=ensureMediaPortal(),video=node('video');video.src=item.video;video.controls=true;video.playsInline=true;video.preload='metadata';video.className='wla-film-player';
const credit=node('small',item.credit,'wla-player-credit');surface.replaceChildren(video,credit);state.selected={title:item.title,provider:'wla-film'};setStreamVolume(streamVolume);
video.addEventListener('error',()=>{status.textContent='This licensed source could not be played. Use its original source link below.'});
Promise.resolve(video.play()).catch(()=>{});
}
if(item.usPublicDomain)selection.append(node('small','Public-domain edition in the US; local rights may differ.'));
}else{wlaPreview(item);selection.append(node('p','Full playback is not available in WLA for this title. Choose an original provider if available.'),wlaTrailerButton(item));}
if(item.tubi){const provider=link('Watch free on Tubi ↗',item.tubi);if(provider){provider.className='wla-tubi-watch';selection.append(provider,node('small','Opens Tubi’s own ad-supported player. Availability may vary by region or change over time.'));}}
const source=link(item.kind==='series'?'TVmaze title information':item.kind==='film'?'Original film and rights information':(item.sourceLabel||'Movie information'),item.source);if(source)selection.append(source);
const official=link('Official show website',item.official);if(official)selection.append(official);
if(/^tt\d+$/.test(item.imdb||'')){const imdb=link('IMDb title page ↗','https://www.imdb.com/title/'+item.imdb+'/');if(imdb)selection.append(imdb)}

const libraryItem=wlaLibraryItem(item),catalog=window.__biglwaLibraryCatalog;
const save=node('button',catalog?.hasTitle?.(libraryItem)?'Saved to Library':'Save to Library','wla-save-library');save.type='button';save.setAttribute('aria-pressed',String(!!catalog?.hasTitle?.(libraryItem)));
save.addEventListener('click',async()=>{
if(save.disabled)return;save.disabled=true;
try{
const account=window.BigLWAAccountStorage;
if(!account||!window.__biglwaLibraryCatalog?.addTitle)throw Error('Library is still loading. Try again in a moment.');
await account.ready;
if(!account.uid)throw Error('Sign in to save titles to your Library.');
const added=window.__biglwaLibraryCatalog.addTitle(libraryItem);
save.textContent=added?'Saved to Library':'Already in Library';save.setAttribute('aria-pressed','true');
status.textContent=added?'Added '+item.title+' to your private Library shelf.':item.title+' is already in your Library.';
}catch(error){status.textContent=error.message||'Could not save this title.'}
finally{save.disabled=false;}
});selection.append(save);
if(item.kind!=='series')return;
const episodeBox=node('div','','wla-episode-box');episodeBox.append(node('p','Loading seasons…'));selection.append(episodeBox);
try{
const episodes=await wlaJSON('https://api.tvmaze.com/shows/'+encodeURIComponent(item.id)+'/episodes',controller?.signal);
if(!alive()||version!==pickVersion)return;
const seasons=[...new Set(episodes.map(e=>e.season))].filter(Number.isInteger).sort((a,b)=>a-b);
episodeBox.replaceChildren();if(!seasons.length){episodeBox.append(node('p','No episodes listed.'));return}
const label=node('label','Season '),season=node('select');season.setAttribute('aria-label','Season');
for(const n of seasons){const opt=node('option','Season '+n);opt.value=String(n);season.append(opt)}
label.append(season);const list=node('div','','wla-episodes');episodeBox.append(label,list);
const draw=()=>{list.replaceChildren();for(const ep of episodes.filter(e=>e.season===Number(season.value))){
const btn=node('button',(ep.number==null?'Special':'Episode '+ep.number)+' · '+ep.name);btn.type='button';
btn.addEventListener('click',()=>{const old=episodeBox.querySelector('.wla-episode-detail');old?.remove();const info=node('div','','wla-episode-detail');info.append(node('strong',ep.name),node('p',[ep.airdate,wlaText(ep.summary)].filter(Boolean).join(' · ')),node('small','No authorized full-episode stream is connected.'));const a=link('Episode information',ep.url);if(a)info.append(a);episodeBox.append(info)});list.append(btn)
}};season.addEventListener('change',draw);draw();
}catch{if(alive()&&version===pickVersion)episodeBox.replaceChildren(node('p','Episode information unavailable. Try again.'))}
}
picker.querySelectorAll('[data-wla-filter]').forEach(btn=>btn.addEventListener('click',()=>{filter=btn.dataset.wlaFilter;picker.querySelectorAll('[data-wla-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));renderRows()}));
form.addEventListener('submit',async event=>{
event.preventDefault();const query=input.value.trim();if(!query)return;
controller?.abort();controller=new AbortController();const version=++searchVersion;pickVersion++;selection.hidden=true;
status.textContent='Searching titles…';results.replaceChildren();renderCatalogFallback(query);
const found=await wlaSearchTitles(query,controller.signal);
if(!alive()||version!==searchVersion)return;
rows=found.rows;status.textContent=rows.length+' title matches'+(found.missing.length?' · '+found.missing.join(' and ')+' catalog temporarily unavailable.':'');
renderRows();
});
function browseToday(){
controller?.abort();const version=++searchVersion;input.value='';rows=shelf.slice();filter='all';catalogBox.hidden=true;catalogBox.replaceChildren();
picker.querySelectorAll('[data-wla-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wlaFilter==='all')));
status.textContent='Free films and provider listings · loading today’s TV titles…';renderRows();
wlaDailyTitles().then(daily=>{
if(!alive()||version!==searchVersion)return;
rows=wlaMerge(shelf,daily);status.textContent='Browse '+rows.length+' titles · daily TV listings from TVmaze';renderRows();
}).catch(()=>{if(alive()&&version===searchVersion)status.textContent='Free films and provider listings · daily TV listings unavailable.'});
}
picker.querySelector('[data-wla-home]').addEventListener('click',browseToday);
if(wlaPending){
const item=wlaPending;wlaPending=null;input.value=item.title;rows=wlaMerge([item],shelf.filter(x=>wlaKey(x)===wlaKey(item)));
status.textContent='Opened from L’wazi search';renderRows();select(rows[0]);
}else browseToday();
 }
 let sportsQuery='',sportsRows=[],sportsSequence=0;
 function mountSportsDesk(detail){
  detail.innerHTML='<div class="stream-section-head"><div><span class="stream-eyebrow">LWA TV / SPORTS</span><h3>sports desk</h3><p>Highlights, analysis, interviews and original publisher coverage. Recordings are not live games.</p></div></div><div class="stream-radio-modes" aria-label="Sports topics">'+['Basketball','Women’s basketball','Football','International football','Tennis','College sports','Track & field','Cricket'].map((label,i)=>'<button type="button" data-sports-topic="'+i+'">'+label+'</button>').join('')+'</div><form data-sports-search><label>Find sports videos <input maxlength="120" aria-label="Sports search" placeholder="Team, athlete or sport"></label><button type="submit">Search</button></form><p data-sports-status role="status"></p><div data-sports-results class="stream-discovery-gallery"></div>';
  const topics=['basketball highlights','WNBA women basketball highlights','NFL football highlights','international soccer football highlights','tennis highlights','college sports highlights','track and field highlights','cricket highlights'];
  const form=detail.querySelector('form'),field=form.querySelector('input'),status=detail.querySelector('[data-sports-status]'),grid=detail.querySelector('[data-sports-results]');const channels=document.createElement('div');channels.className='stream-radio-modes';for(const [label,href] of [['ESPN','https://www.youtube.com/@espn'],['ESPN FC','https://www.youtube.com/@ESPNFC'],['WNBA','https://www.youtube.com/@WNBA'],['NBA','https://www.youtube.com/@NBA']]){const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label+' ↗';channels.append(link)}grid.before(channels);
  async function search(q){q=String(q||'').trim().slice(0,120);if(!q)return;sportsQuery=q;field.value=q;const id=++sportsSequence;status.textContent='Finding sports coverage…';grid.replaceChildren();
   try{const rows=await searchDiscoveryVideos(q);if(id!==sportsSequence||!grid.isConnected||state.tvSection!=='sports')return;sportsRows=rows;for(const item of rows){const button=document.createElement('button');button.type='button';button.className='stream-discovery-select';const img=document.createElement('img');img.src='https://i.ytimg.com/vi/'+item.videoId+'/mqdefault.jpg';img.alt='';img.loading='lazy';const name=document.createElement('strong');name.textContent=item.title;button.append(img,name);button.onclick=()=>{state.followGuide=false;showSource({...item,section:'sports',category:'lwa-tv',recording:true,searchResult:true,checkedAt:Date.now(),chatEligible:false})};grid.append(button)}status.textContent=rows.length?rows.length+' original-source videos':'No playable videos returned. Try another sport or team.';}catch{if(id===sportsSequence&&grid.isConnected)status.textContent='Sports search unavailable. Try again.'}
  }
  form.onsubmit=e=>{e.preventDefault();search(field.value)};detail.querySelectorAll('[data-sports-topic]').forEach(b=>b.onclick=()=>search(topics[Number(b.dataset.sportsTopic)]));search(sportsQuery||'ESPN sports highlights women and men');
 }
 function openSportsDesk(query=''){sportsQuery=String(query||'').slice(0,120);if(!root?.isConnected)return false;state.category='lwa-tv';state.tvSection='sports';state.followGuide=false;paintCategories();renderGrid();renderCategory();return true}
 const REEL_SECTIONS=[
['podcast:podcast','lwa radio','CH 01','campus dial · podcasts'],
['lwa-tv:entertainment','lwa tv','CH 02','entertainment · ready to watch'],
['lwa-tv:news','lwa news','CH 02','news · commentary'],
['lwa-tv:sports','lwa sports','CH 02','sports · highlights and analysis'],
['lwa-tv:wla','wla cinema','CH 02','skull catalog · title handoff'],
['live','live','CH 03','youtube + twitch · creator channels'],
['sqwibz','sqwidz','CH 04','short thoughts · clips'],
['podcast:music','music desk','CH 05','tunes · playlists']
 ];
 function renderProgramReel(){
const host=root?.querySelector('#streamProgramReelStrip');if(!host)return;
const scroll=host.scrollLeft,hour0=state.day===localDay()?new Date().getHours():0;
const hours=Array.from({length:24},(_,i)=>(hour0+i)%24);
const header='<div class="stream-reel-row-label">CHANNEL / TIME</div>'+hours.map(h=>'<div class="stream-reel-hour">'+labelHour(h)+'</div>').join('');
const rows=REEL_SECTIONS.map(([id,label,channel,note],index)=>{
const [category,section]=id.split(':');
const active=state.category===category&&(!section||(category==='lwa-tv'?state.tvSection===section:state.radioSection===section));
if(active)return '';
const labelCell='<button type="button" class="stream-reel-row-label" data-reel-open="'+id+'"><small>'+channel+'</small><strong>'+label+'</strong></button>';
if(category==='sqwibz'||section==='wla'||section==='sports')return labelCell+'<button type="button" class="stream-reel-card stream-reel-on-demand" data-reel-open="'+id+'"><strong>'+label+'</strong><small>'+escapeHTML(note)+'</small><span>OPEN ON DEMAND ↗</span></button>';
return labelCell+hours.map(hour=>{
const pick=guidePick(category,hour,state.day,state.shuffleOffset,section);
const show=state.programs.find(item=>item.category===category&&eligibleSource(item)&&item.scheduledAt&&localDay(new Date(item.scheduledAt))===state.day&&new Date(item.scheduledAt).getHours()===hour&&(!section||category!=='lwa-tv'||(item.section||'entertainment')===section));
const chosen=show?{kind:'program',id:show.id,title:show.title,subtitle:show.creditedCreator,status:'APPROVED / PROGRAMMED'}:pick;
const data=chosen?' data-reel-kind="'+escapeHTML(chosen.kind)+'" data-reel-value="'+escapeHTML(chosen.kind==='station'?chosen.index:chosen.id)+'"':'';
return '<button type="button" class="stream-reel-card'+(hour===hour0&&state.day===localDay()?' is-now':'')+'" data-reel-open="'+id+'"'+data+'><small>'+escapeHTML(chosen?.status||'STANDBY')+'</small><strong>'+escapeHTML(chosen?.title||'No confirmed program')+'</strong><small>'+escapeHTML(chosen?.subtitle||note)+'</small></button>';
}).join('');
}).join('');
host.innerHTML='<div class="stream-reel-grid">'+header+rows+'</div>';host.scrollLeft=scroll;
 }
 function renderCategory(){
if(!root)return;
const copy=root.querySelector('#streamCategoryCopy');
const detail=root.querySelector('#streamSectionDetail');
const cfg={
podcast:['CH 01 / THE CAMPUS DIAL','lwa radio',
'Play campus radio directly inside Big LWA. Only stations with a configured audio stream are radio ready.'],
'lwa-tv':['CH 02 / THE PICTURE','lwa tv',
'Recent creator uploads, community favorites and original programming. Choose Entertainment, News, Sports or WLA cinema.'],
live:['CH 03 / YOUTUBE + TWITCH','live',
'Watch YouTube music, ASMR and frequency recordings alongside Twitch channels. Only recently confirmed live broadcasts enter the rotation; recordings remain available.'],
sqwibz:['CH 04 / THE TIMELINE','sqwidz',
'Short thoughts, long reads, photos and clips from the community. Float a post, reply and keep the conversation moving.'],
music:['LWA RADIO / MUSIC','music',
'Connect the sounds you love. Bring playlists and libraries into Stream once authorized music services are ready.'],
}[state.category];
copy.innerHTML=((state.category==='podcast'||state.category==='music')?'<nav class="stream-radio-modes" aria-label="Radio listening"><button type="button" data-radio-section="podcast" aria-pressed="'+(state.category==='podcast'&&state.radioSection==='podcast')+'">Podcasts</button><button type="button" data-radio-section="music" aria-pressed="'+(state.category==='music'||state.radioSection==='music')+'">Music</button></nav>':'')+'<span class="stream-eyebrow">'+cfg[0]+'</span><h2>'+cfg[1]+'</h2><p>'+cfg[2]+'</p>'+
'<div id="streamDiscoveryPicker" class="stream-discovery-picker" aria-label="Daily Discovery playable choices"></div>';
if(state.category==='podcast'&&state.radioSection==='podcast'){copy.querySelector('h2').textContent='podcasts';copy.querySelector('p').textContent='Conversations, stories and episodes from their original creators.';copy.querySelector('.stream-eyebrow').textContent='LWA RADIO / PODCASTS';}
if(state.category==='lwa-tv'){const modes=document.createElement('nav');modes.className='stream-radio-modes stream-tv-modes';modes.setAttribute('aria-label','TV programming');modes.innerHTML=['entertainment','news','sports','wla'].map(id=>'<button type="button" data-tv-section="'+id+'" aria-pressed="'+(state.tvSection===id)+'">'+(id==='wla'?'<span class="wla-skull-mask" aria-hidden="true"></span><span>WLA</span>':id==='news'?'News':id==='sports'?'Sports':'Entertainment')+'</button>').join('');copy.prepend(modes);if(state.tvSection==='news')copy.querySelector('h2').textContent='lwa news';}
if(state.category==='lwa-tv'&&state.tvSection==='wla'){mountWla(copy,detail);renderProgramReel();return;}
if(state.category==='lwa-tv'&&state.tvSection==='sports'){copy.querySelector('h2').textContent='lwa sports';copy.querySelector('p').textContent='Highlights and analysis from original publishers.';copy.querySelector('#streamDiscoveryPicker').hidden=true;mountSportsDesk(detail);renderProgramReel();return;}
mountStreamSearch(copy);
paintSongMatch();
if(state.category==='sqwibz')sqRight(sqCurrent(),null);
if(state.category==='music'){
detail.innerHTML=musicSetupMarkup();
root.querySelector('#streamDiscoveryPicker')?.replaceChildren();
musicStandby();
}else if(state.category==='podcast'&&state.radioSection==='podcast'){
detail.innerHTML='<h3>podcasts</h3><p>Conversations, stories and original episodes.</p><div id="streamRadioExtras" class="stream-radio-extras-grid"></div>';renderRadioExtras();
}else if(state.category==='podcast'){
detail.innerHTML='<div class="stream-section-head"><div><span class="stream-eyebrow">LWA RADIO / COLLEGE DIAL</span><h3>college & world radio</h3><p>Press Play to listen directly in Big LWA. Includes all 16 campus stations, the 50-state directory and world stations share this dial; stations without a direct source can be checked from their card.</p></div><label>Find a station <input id="streamStationSearch" type="search" placeholder="School or call letters" autocomplete="off"></label></div><p id="streamStationStatus" role="status" class="stream-directory-note"></p><div class="stream-stations" id="streamStations"></div><p class="stream-directory-note">Audio streams remain hosted by their original broadcasters or listed stream relays. No partnership is implied.</p><section class="stream-radio-extras" aria-label="More LWA radio programs and mixtapes"><div class="stream-section-head"><div><span class="stream-eyebrow">LWA RADIO / EXTRA TUNES</span><h3>mixtapes, podcasts &amp; DJ sets</h3><p>Our additional original-source listening directory. Tracks with playable clips can tune into Stream; other entries open their credited publisher.</p></div></div><div id="streamRadioExtras" class="stream-radio-extras-grid"></div></section>';
const filter=detail.querySelector('#streamStationSearch');
filter.oninput=()=>renderStations(filter.value);
renderStations('');
scanRadioSources();
renderRadioExtras();
window.BigLWARadioDirectory?.mount?.(root,{play:playDirectoryRadio,unified:true});
const math=document.createElement('details');math.className='stream-programming-math';
math.innerHTML=radioMathMarkup();
detail.prepend(math);
const services=document.createElement('details');services.innerHTML='<summary>Music services & playlists</summary>'+musicSetupMarkup();detail.append(services);
}else if(state.category==='lwa-tv'){
detail.innerHTML='<div class="stream-section-head"><div><span class="stream-eyebrow">LWA TV / READY TO WATCH</span><h3>pick a video, stay here</h3><p>Use the thumbnail and arrows above to browse playable clips and cartoons. Channel-page links without a playable video are not shown as TV programs. Ballroom / CCTV remains within LWA TV.</p></div></div><p class="stream-directory-note">Original publishers control their own embedding permissions; this does not imply a Big LWA partnership.</p>';
}else if(state.category==='sqwibz'){
detail.replaceChildren();
}else{
detail.innerHTML='<div class="stream-section-head"><div><span class="stream-eyebrow">LIVE / YOUTUBE + TWITCH</span><h3>rest, culture & live conversations</h3><p>Black community-centered creator selections, sound baths, music, interviews and confirmed live broadcasts. Recordings are labeled separately; unverified broadcasts do not enter the live rotation.</p></div></div><p class="stream-directory-note">Original players retain publisher attribution and their own embed restrictions.</p>';
}
renderFeaturedSlots();
renderProgramReel();
 }
 function renderRadioExtras(){
const host=root?.querySelector('#streamRadioExtras');if(!host)return;
const extras=featured.filter(item=>item.category==='podcast'&&(state.radioSection==='podcast'?/podcast/i.test(item.source||''):!/podcast/i.test(item.source||''))&&/^https:\/\//.test(item.url||''));
host.innerHTML=extras.map(item=>{
const clip=item.videoId&&/^[A-Za-z0-9_-]{11}$/.test(item.videoId);
return '<article class="stream-radio-extra"><span class="stream-eyebrow">'+escapeHTML(item.source||'ORIGINAL PROGRAM')+'</span><strong>'+escapeHTML(item.title)+'</strong><small>'+escapeHTML(item.creator||'')+'</small><p>'+escapeHTML(item.subtitle||'')+'</p><div class="stream-radio-extra-actions">'+
(clip?'<button type="button" data-stream-feature="'+escapeHTML(item.id)+'">▶ Play in Stream</button>':'')+
'<a href="'+escapeHTML(item.url)+'" target="_blank" rel="noopener noreferrer">Original source ↗</a></div></article>';
}).join('');
 }
 function radioMathMarkup(){const count=Object.keys(audioStreams).length,weight=count+1;return '<summary>How the radio rotation works · UCLA bias included 🤎</summary><p>'+count+' playable stations · one hour per slot. Each station gets weight 1; UCLA gets weight 2 ('+(200/weight).toFixed(1)+'% of slots; everyone else '+(100/weight).toFixed(1)+'%). Morning 6am–noon, midday noon–6pm, night 6pm–6am, in your device’s timezone.</p><p>For an unchanged playable lineup, separate rotating counters for each daypart cover every station within '+Math.ceil(weight/6)+' days. Over '+weight+' days each station gets the same morning, midday and night share within its weight. This schedules which original stream we tune to; it does not alter the station’s own shows. Manual picks interrupt guide following.</p><p>World starter selection: one recently directory-checked HTTPS stream from each of Haiti, Jamaica, Mexico, Brazil, France, UK, Ghana, Nigeria, Senegal, South Africa, India and Japan, ranked within each country by Radio Browser clicks. This is a disclosed editorial starting set, not global popularity. Unavailable sources remain listed, outside the playable rotation.</p><button type="button" data-follow-radio>Follow scheduled radio</button>'}
 function updateRadioMath(){const math=root?.querySelector('.stream-programming-math');if(math)math.innerHTML=radioMathMarkup()}
 function renderStations(query){
const panel=root?.querySelector('#streamStations');if(!panel)return;
const needle=String(query||'').toLowerCase().trim();
const selected=stations.map((station,index)=>({station,index}))
.filter(({station})=>station.join(' ').toLowerCase().includes(needle))
.sort((a,b)=>a.index-b.index);
panel.innerHTML=selected.map(({station,index})=>{
const ready=Boolean(audioStreams[index]);
const label='<span class="stream-station-no">'+String(index+1).padStart(2,'0')+'</span>'+
'<span class="stream-station-details"><b>'+escapeHTML(station[0])+'</b><small>'+escapeHTML(station[1])+' · '+escapeHTML(station[2])+'</small></span>';
return ready
?'<button type="button" class="stream-station is-ready" data-stream-station="'+index+'" aria-label="Play '+escapeHTML(station[0])+' in Big LWA">'+label+'<span class="stream-station-go">▶ Play</span></button>'
:'<div class="stream-station is-pending">'+label+
'<span class="stream-station-pending"><button type="button" data-stream-radio-find="'+index+'">'+(radioUnavailable.has(index)?'Retry source':'Find &amp; play')+'</button>'+
'<a href="'+escapeHTML(station[3])+'" target="_blank" rel="noopener noreferrer" aria-label="Station website for '+escapeHTML(station[0])+'">Station info ↗</a></span></div>';
}).join('')||
'<p class="stream-station-empty">No college stations match that search.</p>';
 }
 async function refreshPublic(){
try{
const result=await workerFetch('programming');
if(!root)return;
state.programs=Array.isArray(result.items)?result.items.filter(item=>item&&item.videoId&&item.scheduledAt):[];
renderGrid();
if(state.followGuide)tuneCurrent();
}catch(error){console.warn('Stream programming lookup',error)}
 }
 async function refreshAccount(){
const token=await getUserToken();
if(!root)return;
if(!token){
state.myRequests=[];state.editorial=[];state.isEditor=false;renderRequests();return;
}
try{
const [mine,editorial]=await Promise.allSettled([
workerFetch('requests',{headers:{Authorization:'Bearer '+token}}),
workerFetch('editorial',{headers:{Authorization:'Bearer '+token}})
]);
if(!root)return;
state.myRequests=mine.status==='fulfilled'&&Array.isArray(mine.value.items)?mine.value.items:[];
state.isEditor=editorial.status==='fulfilled'&&Array.isArray(editorial.value.items);
state.editorial=state.isEditor?editorial.value.items:[];
renderRequests();renderEditorial();
}catch(error){console.warn('Stream account lookup',error)}
 }
 function renderRequests(){
const panel=root?.querySelector('#streamMyRequests');if(!panel)return;
if(!state.myRequests.length){panel.innerHTML='<p class="stream-request-hint">Submitted requests will appear here with their review status when you are signed in.</p>';return}
panel.innerHTML='<h3>your programming requests</h3><div class="stream-request-list">'+
state.myRequests.slice(0,12).map(item=>'<div><b>'+escapeHTML(item.title)+'</b><span class="stream-request-badge">'+escapeHTML(item.status||'pending')+'</span><small>'+escapeHTML(item.category)+'</small></div>').join('')+'</div>';
 }
 function renderEditorial(){
const panel=root?.querySelector('#streamEditorial');if(!panel)return;
panel.hidden=!state.isEditor;
if(!state.isEditor)return;
const pending=state.editorial.filter(x=>x.status==='pending');
panel.innerHTML='<span class="stream-eyebrow">EDITORIAL CONTROL / MODERATORS ONLY</span><h2>programming requests</h2><p>Approve only content authorized for YouTube embedding or rebroadcast; verify creator credit and availability first.</p>'+
(pending.length?'<div class="stream-editorial-list">'+pending.map(item=>
'<article data-stream-review="'+escapeHTML(item.id)+'"><div><b>'+escapeHTML(item.title)+'</b> <small>'+escapeHTML(item.category)+' · '+escapeHTML(item.rights)+'</small><p>'+escapeHTML(item.note||'No notes provided')+'</p><a href="'+escapeHTML(item.youtubeUrl)+'" target="_blank" rel="noopener noreferrer">verify on YouTube ↗</a></div><label>Schedule (local time) <input type="datetime-local" data-stream-when="'+escapeHTML(item.id)+'"></label><div><button type="button" data-stream-approve="'+escapeHTML(item.id)+'" data-stream-owner="'+escapeHTML(item.uid)+'">Approve and schedule</button><button type="button" data-stream-decline="'+escapeHTML(item.id)+'" data-stream-owner="'+escapeHTML(item.uid)+'">Decline</button></div></article>').join('')+'</div>':
'<p>No pending editorial requests.</p>')+'<p id="streamEditorialStatus" role="status"></p>';
 }
 function selectProgram(id,options={}){
const item=state.programs.find(p=>p.id===id);
if(!item||!eligibleSource(item))return;
setPlaying(false);
state.selected={...item,isProgram:true};if(!options.silent)saveLastPlayed({...item,isProgram:true});state.category=item.category;paintCategories();renderGrid();renderCategory();
const monitor=root.querySelector('#streamMonitor');
ensureMediaPortal().innerHTML='<div class="stream-screen is-program"><div class="stream-player-label">'+
'<span>'+escapeHTML(categories.find(c=>c[0]===item.category)?.[2]||'CH')+' / '+escapeHTML(item.title)+'</span>'+
'<a href="'+escapeHTML(item.youtubeUrl)+'" target="_blank" rel="noopener noreferrer">YouTube ↗</a></div>'+
(mediaTag('youtube','https://www.youtube-nocookie.com/embed/'+item.videoId,item.title)||
'<iframe title="'+escapeHTML(item.title)+'" src="https://www.youtube-nocookie.com/embed/'+escapeHTML(item.videoId)+'?rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe>')+
'</div>';
setStreamVolume(streamVolume);trackYouTubeFrame(mediaPortal.querySelector('iframe[src*="youtube-nocookie.com/embed/"]'));
renderFeaturedSlots();
scheduleMediaPosition();
if(!options.silent)monitor.scrollIntoView({behavior:'smooth',block:'center'});
 }
 function prefillRequest(_url){return false}
 async function onSubmit(event){
event.preventDefault();
const form=event.currentTarget;
const status=root.querySelector('#streamRequestStatus');
const button=form.querySelector('button[type=submit]');
const data=Object.fromEntries(new FormData(form).entries());
if(!['my-video','nomination'].includes(data.rights)){
status.textContent='Please select whether the video is yours or a nomination.';return;
}
button.disabled=true;status.textContent='Sending your request for review…';
try{
const answer=await authRequest('requests',data);
status.textContent='Request '+answer.id+' saved for editorial review. Scheduling is not automatic.';
form.reset();form.elements.category.value=state.category;
await refreshAccount();
}catch(error){status.textContent=error.message||'Could not submit. Try again.'}
finally{button.disabled=false}
 }
 async function review(entryId,uid,decision){
const item=state.editorial.find(e=>e.id===entryId&&e.uid===uid);
if(!item)return;
const status=root.querySelector('#streamEditorialStatus');
const picker=root.querySelector('[data-stream-when="'+entryId+'"]');
let scheduledAt='';
if(decision==='approved'){
if(!picker?.value){status.textContent='Set a programming date and local time first.';return}
const d=new Date(picker.value);if(!Number.isFinite(d.valueOf())){status.textContent='Select a valid date and time.';return}
scheduledAt=d.toISOString();
}
status.textContent='Saving editorial decision…';
try{
await authRequest('editorial',{uid,id:entryId,decision,scheduledAt});
status.textContent='Decision saved.';
await Promise.all([refreshAccount(),refreshPublic()]);
}catch(error){status.textContent=error.message||'Could not save the decision.'}
 }
 function onClick(event){
if(event.currentTarget===root&&mediaPortal?.contains(event.target))return;
const button=event.target.closest('button');
if(!button||!(root?.contains(button)||mediaPortal?.contains(button)))return;
if(button.matches('[data-stream-return]')){undockStream(true);return;}
if(button.matches('[data-stream-dock]')){dockStream();return;}
if(button.matches('[data-stream-no-signal]')){showNoSignal();return;}

if(button.matches('[data-stream-open-topic-room]')){
 const topic=streamTrendingTopics.find(item=>item.slug===button.dataset.streamOpenTopicRoom);
 if(!topic)return;
 const status=root?.querySelector('[data-stream-trending-status]');
 const opened=typeof window.BigLWAOpenTopicRoom==='function'
  ?window.BigLWAOpenTopicRoom(topic.slug,topic.roomName)
  :(window.openBIGLWAModule?.('rooms'),false);
 if(status)status.textContent=opened
  ?'Opening the H3 Podcast Lounge room…'
  :'Rooms is opening. Sign in and meet Lounge eligibility to post in the topic chat.';
 return;
}
if(button.matches('[data-wla-page-back]')){restoreWlaStandby();return;}
if(button.matches('[data-wla-skull-open]')){openWlaExternalById(button.dataset.wlaSkullOpen);return;}
if(button.matches('[data-stream-chat-toggle]')){
const selected=state.selected;
const host=mediaPortal?.querySelector('.stream-chat-host');
if(!host||!selected?.chatEligible||!/^[A-Za-z0-9_-]{11}$/.test(selected.videoId||''))return;
const opening=host.hidden;
host.replaceChildren();
if(opening){
const frame=document.createElement('iframe');
const hostname=['biglwa.com','www.biglwa.com','leianmulatre-lwa.github.io'].includes(location.hostname)?location.hostname:'biglwa.com';
frame.src='https://www.youtube.com/live_chat?v='+encodeURIComponent(selected.videoId)+'&embed_domain='+encodeURIComponent(hostname);
frame.title='YouTube chat for '+selected.title;
frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';
frame.allow='clipboard-write';host.append(frame);
}
host.hidden=!opening;
button.textContent=opening?'Close YouTube live chat':'Open YouTube live chat';
button.setAttribute('aria-expanded',String(opening));
return;
}
if(button.matches('[data-stream-open-tunes]')){
const tunes=document.querySelector('#profileMusicOpen');
if(tunes)tunes.click();
else window.location.assign('/studio');
return;
}
if(button.matches('[data-stream-radio-find]')){tuneUnresolved(Number(button.dataset.streamRadioFind));return;}
if(button.matches('[data-stream-radio-retry]')){retryCollegeRadio(Number(button.dataset.streamRadioRetry));return;}
if(button.matches('[data-stream-retry]')){if(state.selected)showSource(state.selected,{silent:true});return;}
if(button.matches('[data-discovery-prev]')){browseDiscovery(-1);return;}
if(button.matches('[data-discovery-next]')){browseDiscovery(1);return;}
if(button.matches('[data-discovery-play]')){playDiscovery(Number(button.dataset.discoveryPlay));return;}
if(button.matches('[data-radio-play]')){saveLastPlayed(state.selected);const audio=mediaPortal?.querySelector('#streamRadioAudio');if(!audio)return;if(audio.paused)playRadio(audio,button);else{audio.pause();button.textContent='▶ Play';const status=mediaPortal.querySelector('#streamRadioStatus');if(status)status.textContent='Paused';}return;}
if(button.matches('[data-stream-episode]')){state.followGuide=false;saveLastPlayed(state.selected);changeArchiveEpisode(Number(button.dataset.streamEpisode));return;}
if(button.matches('[data-follow-radio]')){state.category='podcast';state.radioSection='music';tuneCurrent();const audio=mediaPortal?.querySelector('#streamRadioAudio');if(audio)playRadio(audio,mediaPortal.querySelector('[data-radio-play]'));state.followGuide=true;return;}
if(button.matches('[data-reel-open]')){
const [category,section]=String(button.dataset.reelOpen||'').split(':');
if(!categories.some(([id])=>id===category))return;
state.category=category;
if(category==='lwa-tv'&&section)state.tvSection=section;
if(category==='podcast'&&section)state.radioSection=section;
const kind=button.dataset.reelKind,value=button.dataset.reelValue;
state.selected=null;state.followGuide=false;
paintCategories();renderGrid();renderCategory();
if(kind==='station')selectStation(Number(value));
else if(kind==='feature')selectFeature(value);
else if(kind==='twitch')selectTwitch(value);
else if(kind==='program')selectProgram(value);
else tuneCurrent();
if(kind)state.followGuide=false;
const monitor=root.querySelector('#streamMonitor');if(monitor)monitor.scrollIntoView({behavior:'smooth',block:'center'});
return;
}
if(button.matches('[data-tv-section]')){if(button.dataset.tvSection==='sports'){openSportsDesk();return;}state.tvSection=button.dataset.tvSection;state.selected=null;renderGrid();renderCategory();tuneCurrent();return;}
if(button.matches('[data-radio-section]')){state.category='podcast';state.radioSection=button.dataset.radioSection;state.selected=null;paintCategories();renderGrid();renderCategory();tuneCurrent();return;}
if(button.matches('[data-stream-tab]')){
const changing=state.category!==button.dataset.streamTab;
state.category=button.dataset.streamTab;
state.selected=null;
paintCategories();renderGrid();renderCategory();
if(changing||!state.selected)tuneCurrent();
return;
}
if(button.matches('[data-stream-station]')){state.followGuide=false;selectStation(Number(button.dataset.streamStation));return}
if(button.matches('[data-stream-feature]')){state.followGuide=false;selectFeature(button.dataset.streamFeature);return}
if(button.matches('[data-stream-twitch]')){state.followGuide=false;selectTwitch(button.dataset.streamTwitch);return}
if(button.matches('[data-stream-program]')){state.followGuide=false;selectProgram(button.dataset.streamProgram);return}
 }
 // Shared read-only catalog for the Studio FM dial. A frequency is only
 // shown when explicitly listed in the station name, never invented.
 let fmCatalogTask=null;
 function radioStationRows(){return stations.map((s,index)=>{const match=String(s[0]).match(/\b(8[7-9]|9\d|10[0-8])\.\d\b/);return {index,name:s[0],school:s[1],state:s[2],frequency:match?Number(match[0]):null,ready:Boolean(audioStreams[index])}})}
 async function refreshRadioStations(){if(catalogReady)return radioStationRows();if(!fmCatalogTask)fmCatalogTask=Promise.resolve().then(loadCatalog).catch(()=>{}).finally(()=>{fmCatalogTask=null});await fmCatalogTask;return radioStationRows()}
 async function openRadioStation(index){
  if(!Number.isInteger(index)||!stations[index])return {ok:false,message:'Station not found.'};
  const source=audioStreams[index]||await resolveRadio(index);
  if(!source)return {ok:false,message:'No verified HTTPS stream for this station. Choose another station or try its official site.'};
  if(!root?.isConnected||!root.querySelector('#streamMonitor')||document.querySelector('#moduleWorkspace')?.dataset.moduleKey!=='stream'){
   if(typeof window.openBIGLWAModule!=='function')return {ok:false,message:'Stream is not ready. Try again.'};
   window.openBIGLWAModule('stream');
  }
  if(!root?.isConnected||!root.querySelector('#streamMonitor'))return {ok:false,message:'The radio player could not open.'};
  document.querySelector('#studioAudio')?.pause();
  state.category='podcast';state.radioSection='music';state.followGuide=false;
  paintCategories();renderGrid();renderCategory();selectStation(index);state.followGuide=false;
  return {ok:true};
 }
 const discoveryVideoCache=new Map(),discoveryQueryCache=new Map();
 async function searchDiscoveryVideos(query){
   const q=String(query||'').trim().slice(0,120);if(q.length<2)return [];
   const key=q.toLowerCase(),cached=discoveryQueryCache.get(key);if(cached&&Date.now()-cached.time<300000)return cached.rows;
   let rows=[];try{rows=(await authRequest('search?q='+encodeURIComponent(q),null,'GET')).items||[]}catch{}
   if(!rows.some(x=>x.provider==='youtube')&&window.__biglwaGoogleOrbit?.hasActiveToken?.())try{rows=await window.__biglwaGoogleOrbit.searchVideos(q)}catch{}
   const picks=rows.filter(x=>x.provider==='youtube'&&/^[\w-]{11}$/.test(x.videoId||'')&&x.title).slice(0,12).map(x=>({...x,id:'discovery-'+x.videoId,url:'https://www.youtube.com/watch?v='+x.videoId,category:'lwa-tv',source:'YouTube · original publisher'}));
   for(const item of picks)discoveryVideoCache.set(item.videoId,item);
   while(discoveryVideoCache.size>150)discoveryVideoCache.delete(discoveryVideoCache.keys().next().value);
   discoveryQueryCache.set(key,{time:Date.now(),rows:picks});while(discoveryQueryCache.size>40)discoveryQueryCache.delete(discoveryQueryCache.keys().next().value);
   return picks;
 }
 async function searchMusicVideos(query){
   const q=String(query||'').trim().slice(0,120);if(q.length<2)return {rows:[],available:false};
   let rows=[],available=false;
   try{const data=await authRequest('search?kind=music&q='+encodeURIComponent(q),null,'GET');rows=Array.isArray(data.items)?data.items:[];available=['available','public search'].includes(data.providers?.youtube)||rows.some(x=>x.provider==='youtube');}catch{}
   if(!rows.some(x=>x.provider==='youtube')&&window.__biglwaGoogleOrbit?.hasActiveToken?.()){
    try{const found=await window.__biglwaGoogleOrbit.searchVideos(q);if(Array.isArray(found)){rows.push(...found);available=true;}}catch{}
   }
   if(!rows.some(x=>x.provider==='youtube')){try{rows.push(...[...tvSources(),...featured,...youtubeLive,...ballroomVideos].filter(x=>x.provider==='youtube'&&frequencyMatch(x,q)));}catch{}}
   const picks=rows.filter(x=>x.provider==='youtube'&&/^[A-Za-z0-9_-]{11}$/.test(x.videoId||'')&&x.title).map(x=>({...x,id:'discovery-'+x.videoId,url:'https://www.youtube.com/watch?v='+x.videoId,category:'lwa-tv',source:'YouTube · original publisher'}));
   for(const item of picks)discoveryVideoCache.set(item.videoId,item);
   while(discoveryVideoCache.size>150)discoveryVideoCache.delete(discoveryVideoCache.keys().next().value);
   return {rows:picks,available};
 }
 // Only retain the last match in memory for the current account and tab.
 let latestSong=null;
 const musicOwner=()=>String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
 function paintSongMatch(){
  if(!root?.isConnected)return;
  root.querySelector('[data-lwazi-song]')?.remove();
  const entry=latestSong,panel=root.querySelector('#streamDiscoveryPicker');
  if(!entry||entry.owner!==musicOwner()||!panel||state.category!=='lwa-tv'||state.tvSection!=='entertainment')return;
  const card=document.createElement('button');card.type='button';card.dataset.lwaziSong=entry.videoId;
  card.className='stream-discovery-select';
  const image=document.createElement('img');image.src='https://i.ytimg.com/vi/'+entry.videoId+'/mqdefault.jpg';image.alt='';
  const info=document.createElement('span');info.className='stream-discovery-info';
  const title=document.createElement('b');title.textContent=entry.title;
  const label=document.createElement('small');label.textContent='▶ FROM L’WAZI · YOUTUBE';
  info.append(label,title);card.append(image,info);
  card.onclick=()=>{if(entry.owner===musicOwner())openLinkedVideo(entry.videoId,entry.title)};
  panel.before(card);
 }
 function offerMusicMatch(row){
  if(!/^[A-Za-z0-9_-]{11}$/.test(row?.videoId||'')||!row.title)return;
  latestSong={owner:musicOwner(),videoId:row.videoId,title:String(row.title).slice(0,180)};
  paintSongMatch();
 }
 window.addEventListener?.('biglwa:identity-updated',()=>{if(latestSong&&latestSong.owner!==musicOwner()){latestSong=null;paintSongMatch()}});
 function openLinkedVideo(videoId,title='YouTube video'){
   if(!root?.isConnected||document.querySelector('#moduleWorkspace')?.dataset.moduleKey!=='stream'||!/^[A-Za-z0-9_-]{11}$/.test(videoId))return false;
   const cached=discoveryVideoCache.get(videoId);
   if(!cached)discoveryVideoCache.set(videoId,{id:'discovery-'+videoId,videoId,provider:'youtube',title:String(title||'YouTube video').slice(0,180),url:'https://www.youtube.com/watch?v='+videoId,category:'lwa-tv',source:'YouTube · original publisher'});
   return openDiscoveryVideo(videoId);
 }
 function openDiscoveryVideo(videoId){
   if(!root?.isConnected||!/^[\w-]{11}$/.test(videoId))return false;
   const item=discoveryVideoCache.get(videoId)||[...tvSources(),...featured,...youtubeLive,...ballroomVideos].find(x=>x.videoId===videoId);
   if(!item)return false;
   state.category=item.category==='live'?'live':'lwa-tv';state.tvSection=item.section||'entertainment';state.followGuide=false;paintCategories();renderGrid();renderCategory();
   showSource({...item,category:state.category,recording:item.live!==true,searchResult:true,checkedAt:Date.now(),chatEligible:false});return true;
 }
 async function findTrailerCandidates(title,year){
  const norm=v=>String(v||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();const needle=norm(title);if(!needle)return [];
  const query=String(title).slice(0,150)+' '+String(year||'').slice(0,4)+' official trailer';
  let rows=[];try{rows=(await authRequest('search?q='+encodeURIComponent(query),null,'GET')).items||[]}catch{}
  if(!rows.length&&window.__biglwaGoogleOrbit?.hasActiveToken?.())try{rows=await window.__biglwaGoogleOrbit.searchVideos(query)}catch{}
  return rows.filter(x=>x.provider==='youtube'&&/^[\w-]{11}$/.test(x.videoId||'')&&/\bofficial\b.*\btrailer\b|\btrailer\b.*\bofficial\b/i.test(x.title||'')&&(' '+norm(x.title)+' ').includes(' '+needle+' ')).slice(0,5).map(x=>({videoId:x.videoId,title:x.title,creator:x.creator||'YouTube publisher'}));
 }
 window.BigLWAStreamGuide={mount,attachVisiblePlaylistVideo,openSportsDesk,setVolume:setStreamVolume,get volumeState(){return streamVolumeState()},get isPlaying(){return activePlayback()},findTrailerCandidates,searchDiscoveryVideos,searchMusicVideos,openDiscoveryVideo,openLinkedVideo,offerMusicMatch,get radioStations(){return radioStationRows()},refreshRadioStations,openRadioStation,searchWla:wlaGlobalSearch,openWlaSearchResult,openWlaExternal:openWlaExternalById,async openFeature(id){await loadCatalog();const source=[...tvSources(),...featured,...youtubeLive].find(item=>item.id===id);if(!source||!root||!eligibleSource(source))return false;state.category=source.category;state.tvSection=source.section||'entertainment';if(state.category==='podcast')state.radioSection='podcast';paintCategories();renderGrid();renderCategory();state.followGuide=false;selectFeature(id);return true;},parkInStudio,dock:dockStream,undock:undockStream,showNoSignal,prefillRequest,get broadcastStatus(){return verifiedLive(state.selected)?'LIVE NOW':playing?'PLAYING':state.selected?'READY':'STANDBY'},get lastWatchedTitle(){return state.selected?.title||''},get stations(){return stations.map(s=>({name:s[0],school:s[1],state:s[2],url:s[3]}))},get featured(){return [...recentVideos(),...featured].map(f=>({...f}))},get ballroom(){return ballroomChannels.map(item=>({...item}))},get guideSlots(){return programmedCategories().map(([category])=>({category,slots:Array.from({length:24},(_,hour)=>guidePick(category,hour))}))},get twitch(){return twitchChannels.map(x=>({...x}))},get playlist(){return programmedCategories().map(([category])=>({category,slots:dailyPlaylist(category).map(x=>({...x}))}))},getDailyGuide(day,offset=0){return programmedCategories().map(([category])=>({category,slots:Array.from({length:24},(_,hour)=>guidePick(category,hour,day,offset))}))}};})();

/* Ornate collectible frames are temporarily retired. The normal player and dock remain unchanged. */
