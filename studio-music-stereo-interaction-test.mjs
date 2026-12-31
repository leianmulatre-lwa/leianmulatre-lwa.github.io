/* Exercise the actual stereo builder against a DOM. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const source=readFileSync(new URL('./studio-experience.js',import.meta.url),'utf8');
const start=source.indexOf('  function upgradeMusic(){');
const stop=source.indexOf('\n  // Use the same audio element for tracks stored',start);
assert(start>0&&stop>start,'Production music upgrader is extractable');
const upgradeSource=source.slice(start,stop);
const html=[
'<!doctype html><html><body><main id="studioApp">',
'<section class="music-card" data-widget-id="music"><h2 class="card-kicker">NOW PLAYING</h2>',
'<div class="widget-window-controls"><button class="window-light green"></button>',
'<button class="window-light yellow"></button><button class="window-light red"></button></div>',
'<button class="widget-drag-handle">Drag</button>',
'<div class="music-row"><div class="album-art">♪</div><div class="music-copy"><strong>Almeda</strong><span>Solange</span></div>',
'<button type="button" id="playBtn">▶</button></div>',
'<div class="progress"><i id="musicProgress"></i></div></section>',
'<div id="profileSongEditorMount"></div></main></body></html>'
].join('');
const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://biglwa.com/studio',pretendToBeVisual:true});
const w=dom.window,d=w.document;
const wrapStart="(function(){const $=(s,r=document)=>r.querySelector(s);const formatTime=n=>String(n);"+
"const setMusicStatus=message=>window.__testMusicStatus=message;"+
"const verifiedOwner=()=>null;const viewingOwnProfile=()=>true;"+
"const restoreMusic=()=>{};const updateMusic=async()=>{};\n";
w.eval(wrapStart+upgradeSource+"\n upgradeMusic();})()");
const card=d.querySelector('.music-card'),audio=d.querySelector('#studioAudio');
const deck=d.querySelector('.stereo-control-deck');
assert(card.classList.contains('stereo-music-widget'),'Original music DOM upgraded');
assert.equal(deck.querySelectorAll('button').length,4,'Rewind, play, forward and eject are real buttons');
const center=d.querySelector('.stereo-center'),dial=d.querySelector('.stereo-tuner'),screen=d.querySelector('.stereo-display');
assert.strictEqual(dial.parentElement,center,'FM belongs to the center bay, never the full-width shell');
assert.strictEqual(screen.parentElement,center);assert.strictEqual(deck.parentElement,center);
assert.deepEqual([...center.parentElement.children].map(x=>x.className),['stereo-speaker','stereo-center','stereo-speaker']);
assert.equal(center.style.gridColumn,'2');assert.equal(dial.style.gridColumn,'1');
assert.equal(center.parentElement.style.display,'grid');
assert.equal(d.querySelectorAll('.stereo-speaker>.stereo-driver').length,4);
assert.equal(dial.tagName,'BUTTON');assert.equal(dial.getAttribute('aria-haspopup'),'dialog');
const rewind=deck.querySelector('.stereo-rewind'),forward=deck.querySelector('.stereo-forward');
const play=d.querySelector('#playBtn'),eject=d.querySelector('#studioMusicEject');
assert(rewind&&forward&&play&&eject);
assert.equal(rewind.getAttribute('aria-label'),'Rewind 10 seconds');
assert.equal(forward.getAttribute('aria-label'),'Forward 10 seconds');
assert.equal(eject.getAttribute('aria-label'),'Eject current track and choose a different song');
const originalShell=d.querySelector('.stereo-shell'),originalPlay=play;
assert.equal(screen.querySelector('.stereo-panorama-copy[aria-hidden=true] strong').textContent,'Almeda');let libraryOpened=0;w.BigLWAProfileMusicLibrary={open(){libraryOpened++}};screen.querySelector('.music-row').click();assert.equal(libraryOpened,1);screen.querySelector('.music-row').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(libraryOpened,2);card.querySelector('.stereo-speaker').click();assert.equal(libraryOpened,3,'Clicking the cabinet opens saved songs');d.querySelector('.progress').click();assert.equal(libraryOpened,3,'Seeking must not open saved songs');
Object.defineProperty(audio,'duration',{configurable:true,get:()=>120});
audio.currentTime=35;
audio.dispatchEvent(new w.Event('loadedmetadata'));
const timeScale=d.querySelector('.stereo-time-scale');
assert(timeScale,'Stereo has visible playback timestamps around the seek slider');
assert.equal(timeScale.querySelector('.stereo-time-elapsed').textContent,'0:35');
assert.equal(timeScale.querySelector('.stereo-time-duration').textContent,'2:00');
assert.equal(d.querySelector('.progress').getAttribute('aria-valuetext'),'0:35 of 2:00');
assert.equal(d.querySelector('.stereo-eq').children.length,10,'Animated equalizer bars remain in the live stereo');
rewind.click();assert.equal(audio.currentTime,25,'Rewind moves ten seconds backward');
forward.click();assert.equal(audio.currentTime,35,'Forward moves ten seconds ahead');
audio.currentTime=3;rewind.click();assert.equal(audio.currentTime,0,'Rewind clamps to zero');
audio.currentTime=118;forward.click();assert.equal(audio.currentTime,120,'Forward clamps to end');
card.classList.add('studio-upper-square','studio-header-only','studio-music-square');
audio.currentTime=63;
rewind.click();assert.equal(audio.currentTime,53,'Rewind still works in the square layout');
forward.click();assert.equal(audio.currentTime,63,'Forward still works in the square layout');
assert.strictEqual(d.querySelector('.stereo-shell'),originalShell,'Square does not rebuild or reset stereo DOM');
assert.strictEqual(d.querySelector('#playBtn'),originalPlay,'Play control remains the same element');
let pickerClicks=0;
d.querySelector('#studioTrackInput').addEventListener('click',()=>{pickerClicks++});
eject.click();
assert.equal(pickerClicks,1,'Eject opens real track replacement picker');
assert.match(w.__testMusicStatus,/Choose a new song/);
// The browser layout smoke test checks actual header clearance and speaker sizing.
assert.equal(screen.querySelectorAll('#studioMusicTitle').length,1);
assert.equal(screen.querySelectorAll('#studioMusicArtist').length,1);
assert.equal(screen.querySelectorAll('.stereo-panorama-copy[aria-hidden=true]').length,1);
assert.equal(deck.querySelectorAll('button').length,4);
dom.window.close();
console.log('PASS actual music rewind/forward/eject, full/square layout selectors and intact player DOM');

const meterSource=readFileSync(new URL('./studio-experience.js',import.meta.url),'utf8');
assert(meterSource.includes('musicAnalyser.smoothingTimeConstant=.10'));
assert(meterSource.includes('.70*peak+.30*meanDb'));
assert(meterSource.includes('target>waveLevels[i] ? 28 : 60'));
assert(meterSource.includes('getFloatTimeDomainData(waveform)'));assert(meterSource.includes('Math.max(rmsLoudness,transient*.80)'),'Measured transients contribute to loudness');
assert(meterSource.includes('timestamp-lastWaveTime<15'),'Retain bounded visualizer update rate');
const target=Function('return '+meterSource.match(/const meterTarget=([\s\S]*?\n    });/)[1])();
assert(target(-28,.95)>target(-28,.3),'Loudness contributes to visible height at the same spectral level');
assert(target(-28,.7)>.55&&target(-28,.7)<.75,'Normal strong bands retain headroom');
assert(target(-8,.95)>.80&&target(-8,.95)<.91,'Exceptional peaks use upper canvas without clipping');
assert(target(-8,.95)>target(-20,.95)+.05,'Loud spectral bands still have visibly distinct heights');
assert(target(-78,.1)<.15,'Quiet passages remain visibly quiet');
assert(target(-Infinity,0)<.03,'Silence stays flat');
assert(meterSource.includes("repeat.setAttribute('aria-hidden','true')"));
assert(meterSource.includes('BigLWAProfileMusicLibrary?.open'));
assert(meterSource.includes("window.addEventListener('biglwa:artist-portrait-ready',refreshPortrait)"));
const stereoStyles=readFileSync(new URL('./studio-upper-rail-size-contract-20261103.css',import.meta.url),'utf8');
assert(stereoStyles.includes('42cqh'));assert(stereoStyles.includes('biglwa-stereo-panorama'));assert(stereoStyles.includes('height:57%'));assert(stereoStyles.includes('.music-card:not(.is-playing) .stereo-panorama-track{animation-play-state:paused!important}'));assert(meterSource.includes('refreshPortrait(true)'));assert(meterSource.includes('BigLWATrackArtwork'));

assert(meterSource.includes('paintLinkedWaveform(linked)'),'Linked SoundCloud playback paints source waveform instead of fabricated meter motion');
assert(meterSource.includes('stereo-linked-playhead'),'SoundCloud waveform playhead is positioned from provider progress');
assert(meterSource.includes("bar.style.display='none'"),'Linked waveform hides the unrelated local-audio bars');
