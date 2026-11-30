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
const css=readFileSync(new URL('./studio-widget-visibility-music-20261102.css',import.meta.url),'utf8');
assert(css.includes('Stereo rebuild v3: TWO true header rows'));
assert(css.includes('padding:72px 12px 14px')&&css.includes('padding:70px 9px 9px'),'Both variants reserve header space');
assert(css.includes('grid-template-columns:repeat(3,minmax(0,1fr)) 25px'),'Square deck has four distinct buttons');
assert(css.includes('music-card.stereo-music-widget.studio-header-only.studio-music-square.studio-upper-square'),
 'Pair layout cannot override the square stereo header');
assert(css.includes('card-kicker.studio-collapse-keep'),'Now Playing is not behind the FM dial');
assert(css.includes('widget-window-controls.widget-window-controls'),'Three dots have independent stacking');
dom.window.close();
console.log('PASS actual music rewind/forward/eject, full/square layout selectors and intact player DOM');

const meterSource=readFileSync(new URL('./studio-experience.js',import.meta.url),'utf8');
assert(meterSource.includes('musicAnalyser.smoothingTimeConstant=.48'));
assert(meterSource.includes('peak+79+Math.min(4,i*.45)'));
assert(meterSource.includes('target>waveLevels[i] ? 105 : 260'));
assert(meterSource.includes('timestamp-lastWaveTime<30'),'Retain bounded visualizer update rate');
for(const peak of [-75,-60,-45,-30]){const before=.025+.925*Math.max(0,Math.min(1,(peak+72)/58))**1.35;const after=.025+.925*Math.max(0,Math.min(1,(peak+79)/64))**1.15;assert(after>before,'Quiet and moderate bands must be more visible')}
