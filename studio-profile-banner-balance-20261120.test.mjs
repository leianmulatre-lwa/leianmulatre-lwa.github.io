import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';

const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const css=read('studio-profile-banner-balance-20261120.css');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'];

test('weekly mood is absent from nonediting profile, without deleting account data',()=>{
  assert.match(css,/\.hero:has\(>\.profile-card:not\(\.profile-is-editing\)\) #weeklyMoodCard/);
  assert.match(css,/display:none!important/);
  assert.doesNotMatch(css,/localStorage|setDoc|removeChild|replaceChildren/);
});

test('the banner and scoreboard share a 246px first row and the rail can wrap',()=>{
  assert.match(css,/grid-template-rows:246px auto auto!important/);
  assert.match(css,/>\.profile-card:not\(\.profile-is-editing\) \{\s*height:246px!important;min-height:246px!important;max-height:246px!important/);
  assert.match(css,/\.profile-card:not\(\.profile-is-editing\) \.biglwa-profile-scoreboard \{\s*height:246px!important/);
  assert.match(css,/grid-column:1\/-1!important;grid-row:3!important/);
});

test('loading globe and block sprites are reused, with accessible reduced motion',()=>{
  const loading=read('studio-loading-pixel-20261029.js');
  for(const asset of ['loading-globe-pixel-20261029.png','loading-blocks-pixel-20261029.png']){
    assert(existsSync(new URL('./assets/'+asset,import.meta.url)),asset+' exists');
    assert(loading.includes('/assets/'+asset),asset+' is the live loading-screen asset');
    assert(css.includes('/assets/'+asset),asset+' is reused for the scoreboard');
  }
  assert.match(css,/@keyframes biglwa-score-pixel-float/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css,/pointer-events:none;user-select:none/);
});

test('center scoreboard emblem is the original pixel blocks, not stitched LWA text',()=>{
  const existing=read('profile-scoreboard-compact-20261118.css');
  assert.match(css,/\.biglwa-profile-scoreboard>\.stats\.stats::after \{\s*content:""!important/);
  assert.match(css,/background:transparent url\("\/assets\/loading-blocks-pixel-20261029\.png"\)/);
  assert.match(css,/\.biglwa-profile-scoreboard::after \{\s*content:""!important;display:block!important;position:absolute!important;\s*inset:5px!important/);
  assert.match(css,/\.biglwa-scoreboard-header::before \{\s*content:"★"!important/);
  assert.match(existing,/font-family:"BIGLWA Alarm Clock"/);
});

test('shortcut rail fills the masonry width and bottom widgets keep original height',()=>{
  assert.match(css,/\.hero:has\(>\.hero-widget-rail\)>\.mobile-dock\.hero-action-bar \{[\s\S]*?width:100%!important/);
  assert.match(css,/--studio-upper-card-height:206px!important/);
  assert.doesNotMatch(css,/width:min\(980px/);
});


test('each Studio entry loads the cache-busted stylesheet',()=>{
  for(const shell of shells){
    const html=read(shell);
    assert.equal(html.split('studio-profile-banner-balance-20261120.css?v=20261120-globe-banner-shortcuts-1&ranklayout=20261121-1').length-1,1,shell);
  }
});

test('clicking Chopped opens the existing Trophies module, including keyboard access',()=>{
 const source=read('profile-stats-row-20261116.js');
 assert.match(source,/rankTitle\.setAttribute\('role','link'\)/);
 assert.match(source,/rankTitle\.setAttribute\('tabindex','0'\)/);
 assert.match(source,/rank\.insertBefore\(rankLabel,rankTitle\|\|rank\.firstChild\)/);
 const listeners={}; const opened=[]; let prevented=0;
 const profile={querySelector(){return null}};
 const document={
  readyState:'complete',
  body:{},
  querySelector(selector){
   if(selector==='#studioApp')return {};
   if(selector.includes('.profile-card:not(.profile-is-editing) .profile-copy'))return profile;
   return null;
  },
  addEventListener(type,callback){(listeners[type]??=[]).push(callback)}
 };
 const scope={
  window:{addEventListener(){},openBIGLWAModule(key){opened.push(key)}},
  document,
  MutationObserver:class{observe(){}},
  requestAnimationFrame(cb){cb()},
  Node:{DOCUMENT_POSITION_PRECEDING:4}
 };
 vm.runInNewContext(source,scope,{timeout:1500});
 const target={closest(selector){return selector.includes('real-rank strong[role="link"]')?{}:null}};
 const event={type:'click',target,preventDefault(){prevented++}};
 listeners.click[0](event);
 assert.deepEqual(opened,['trophies']);
 assert.equal(prevented,1);
 listeners.keydown[0]({...event,type:'keydown',key:'Escape'});
 assert.equal(opened.length,1);
 listeners.keydown[0]({...event,type:'keydown',key:'Enter'});
 assert.deepEqual(opened,['trophies','trophies']);
});

test('profile rail photo, Edit Profile and location stay separate; Highlights never wrap across Real Rank',()=>{
  const social=read('profile-social-showcase.js');
  const stats=read('profile-stats-row-20261116.js');
  assert.doesNotMatch(social,/grid-template-columns:repeat\(auto-fit,minmax\(58px,1fr\)\)/);
  assert.match(social,/biglwa-stories-track\{display:flex!important;flex-wrap:nowrap!important/);
  assert.match(css,/profile overlap repair/);
  for(const selector of [
    '.profile-identity-rail>.profile-avatar',
    '.profile-identity-rail>#editProfileBtn',
    '.profile-identity-rail>.profile-rail-location',
    '.profile-copy>.biglwa-stories-ribbon .biglwa-stories-track',
    '.profile-copy>.real-rank.real-rank'
  ])assert(css.includes(selector),selector+' is included in the profile layout contract');
  assert.match(css,/flex-flow:row nowrap!important/);
  assert.match(css,/grid-template-columns:140px minmax\(0,1fr\)!important/);
  assert.match(css,/margin:auto 0 0!important/);
  assert.match(css,/content:"★"!important/);
  assert.match(stats,/header\.textContent='REAL ★ RANKINGS'/);
  for(const shell of shells){
    const html=read(shell);
    for(const asset of ['profile-social-showcase.js','profile-stats-row-20261116.js','profile-scoreboard-compact-20261118.js','studio-profile-banner-balance-20261120.css']){
      assert(html.includes(asset+'?'),shell+': '+asset+' remains loaded');
    }
    assert.equal(html.split('&profilefit=20261121-3').length-1,4,shell+' has all 4 fresh asset versions');
  }
});

 test('rank stars and scoreboard square keys keep the stereo appearance and existing layout',()=>{
  const stats=read('profile-stats-row-20261116.js');
  const preview=read('profile-preview-repair.js');
  const payload=read('live-studio-payload.html');
  assert(stats.includes("rankLabel.textContent='REAL ★ RANK'"));
  assert(preview.includes("label.textContent='REAL ★ RANK'"));
  assert(payload.includes('class="rank-label">REAL ★ RANK</span>'));
  assert.match(css,/biglwa-scoreboard-lights>\.window-light \{[\s\S]*?width:18px!important;height:18px!important;[\s\S]*?border-radius:3px!important/);
  for(const shell of shells)for(const asset of ['profile-stats-row-20261116.js','profile-preview-repair.js','studio-profile-banner-balance-20261120.css'])assert.match(read(shell),new RegExp(asset.replace(/\./g,'\\.')+'\\?[^"\']*rankstars=20261124-1'),shell+' '+asset);
 });

test('clock replaces only globe and keeps private account preferences and non-editor green actions',()=>{
 const clock=read('profile-scoreboard-compact-20261118.js');
 assert.match(css,/biglwa-profile-scoreboard::before\{display:none!important\}/);
 assert(css.includes('biglwa-score-clock-face'));
 assert(clock.includes("hourCycle:prefs.format==='24h'?'h23':'h12'"));
 assert(clock.includes('Intl.supportedValuesOf'));
 assert(clock.includes('saveCustomizations({appearance:{scoreboardClock:next}})'));
 assert.doesNotMatch(clock,/localStorage|sessionStorage/);
 for(const source of ['studio-experience.js','ui-coherence.js']){
   const js=read(source);assert(js.includes("label:'Enlarge Aura widget'"));
   assert(js.includes("data-expand-widget"));
 }
 const avatar=read('avatar-studio-bitmoji-20261017-v3.js');
 assert.doesNotMatch(avatar,/if\(!a\?\.url\|\|!state\.loadedUid\|\|state\.loadedUid!==current\(\)\)\{openEditor\(\)/);
 assert(avatar.includes("if(control.dataset.avatarWidgetAction==='enlarge')openAvatarLarge()"));
 for(const shell of shells)for(const asset of ['profile-scoreboard-compact-20261118.js','studio-profile-banner-balance-20261120.css','studio-experience.js','ui-coherence.js','avatar-studio-bitmoji-20261017-v3.js'])assert(read(shell).includes('clock=20261124-1'),asset);
});

test('solid clock outline and paired metric face widths remain consistent',()=>{
 assert.match(css,/outline:2px solid rgba\(255,255,255,\.94\);outline-offset:2px;border-radius:0!important/);
 assert.match(css,/\[data-profile-stat="followers"\],\[data-profile-stat="following"\],\[data-profile-stat="reach"\],\[data-profile-stat="likes"\]/);
 assert.match(css,/width:min\(100%,8ch\)!important/);
 assert.doesNotMatch(read('profile-scoreboard-compact-20261118.js'),/cloneNode|localStorage\.setItem|setDoc|replaceChildren/);
});

test('inner perimeter stitching and clock spacing preserve the tile; blocks animate only during profile loading',()=>{
 assert.match(css,/inset:5px!important;width:auto!important;height:auto!important/);
 assert.match(css,/--score-stitch-ink:rgba\(255,255,255,\.92\)/);
 assert.match(css,/transparent 6px 8px\) top left\/100% 3px no-repeat/);
 assert.match(css,/transparent 6px 8px\) top right\/3px 100% no-repeat!important/);
 assert.match(css,/position:relative!important;inset:auto!important;transform:none!important;order:1!important/);
 assert.match(css,/biglwa-scoreboard-header\{order:0!important/);
 assert.match(css,/stats\.stats\{order:2!important/);
 assert.match(css,/flex:0 0 79px!important/);
 assert.match(css,/loading-blocks-pixel-20261029\.png"\) center\/contain no-repeat!important;[\s\S]*?animation:none!important/);
 assert.match(css,/@media \(prefers-reduced-motion:no-preference\) \{\s*#studioApp#studioApp#studioApp:has\(#lwaProfileLoading:not\(\[hidden\]\) \.lwa-profile-loading-label:not\(\[hidden\]\)\)/);
 for(const shell of shells)assert.match(read(shell),/studio-profile-banner-balance-20261120\.css\?[^"']*seam=20261124-2/);
});

test('rank label and title share card-relative baseline; flexible progress track cannot collapse',()=>{
 const anchor=css.indexOf('#studioApp#studioApp#studioApp#studioApp:not(.profile-editor-wallpaper) .hero .profile-card:not(.profile-is-editing) .profile-copy>.real-rank.real-rank{');assert(anchor>=0,'rank layout block exists');const rules=css.slice(anchor);
 assert.match(rules,/--biglwa-rank-bottom:16px;--biglwa-rank-height:28px/);
 assert.equal(rules.match(/bottom:var\(--biglwa-rank-bottom\)!important/g)?.length,2);
 assert.match(rules,/left:170px!important;right:16px!important;width:auto!important/);
 assert.match(rules,/\.rank-track\{\s*position:relative!important;display:block!important;flex:1 1 0%!important;\s*width:auto!important;min-width:64px!important;max-width:none!important/);
 assert.match(rules,/position:static!important;inset:auto!important/);
 for(const shell of shells)assert.match(read(shell),/studio-profile-banner-balance-20261120\.css\?[^"']*rankbaseline=20261124-5/);
});

test('scoreboard cabinet and stitched seam have square corners',()=>{
 assert.match(css,/\.biglwa-profile-scoreboard,\s*#studioApp#studioApp#studioApp:not\(\.profile-editor-wallpaper\) \.hero \.profile-card:not\(\.profile-is-editing\) \.biglwa-profile-scoreboard::after\{\s*border-radius:0!important/);
 for(const shell of shells)assert.match(read(shell),/studio-profile-banner-balance-20261120\.css\?[^"']*square=20261124-4/);
});

test('identity controls and thicker square scoreboard clock',()=>{
 assert.match(css,/\.profile-identity-rail>\.profile-avatar\{\s*position:relative!important;left:0!important;right:auto!important;transform:translateX\(-2px\)!important/);
 assert.match(css,/\.profile-identity-rail>#editProfileBtn\{\s*transform:translateX\(-2px\)!important/);
 assert.match(css,/\.biglwa-profile-scoreboard \.biglwa-score-clock-face\{\s*border-radius:0!important/);
 for(const shell of shells)assert.match(read(shell),/studio-profile-banner-balance-20261120\.css\?[^"']*thickframe=20261124-1/);
});


test('360sona accepts copied display-case links and embed code safely',()=>{
 const source=read('avatar-studio-bitmoji-20261017-v3.js');
 const a=source.indexOf('  const sonaUrl=value=>'),b=source.indexOf('  const state=',a);
 const validate=new Function(source.slice(a,b)+'\nreturn sonaUrl;')();
 const pasteCases=[
   [
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY?theme=dark#preview",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY?redirect=evil",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY/",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "  https://360sona.com/w/k_JKIiB9soQQcIj77klMY  ",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "360sona.com/w/k_JKIiB9soQQcIj77klMY",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "//360sona.com/w/k_JKIiB9soQQcIj77klMY",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "<iframe width=\"265\"\\n src=\"https://360sona.com/w/k_JKIiB9soQQcIj77klMY?theme=dark\" height=\"170\"></iframe>",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "<iframe src='https://360sona.com/w/k_JKIiB9soQQcIj77klMY'></iframe>",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "<iframe src=https://360sona.com/w/k_JKIiB9soQQcIj77klMY></iframe>",
     "https://360sona.com/w/k_JKIiB9soQQcIj77klMY"
   ],
   [
     "https://360sona.com.evil.test/w/k_JKIiB9soQQcIj77klMY",
     ""
   ],
   [
     "https://360sona.com@evil.test/w/k_JKIiB9soQQcIj77klMY",
     ""
   ],
   [
     "https://360sona.com:444/w/k_JKIiB9soQQcIj77klMY",
     ""
   ],
   [
     "javascript:alert(1)",
     ""
   ],
   [
     "https://360sona.com/not-a-widget",
     ""
   ],
   [
     "<iframe src=\"https://evil.test/w/k_JKIiB9soQQcIj77klMY\"></iframe>",
     ""
   ],
   [
     "<iframe data-src=\"https://360sona.com/w/k_JKIiB9soQQcIj77klMY\" src=\"https://evil.test/\"></iframe>",
     ""
   ],
   [
     "http://360sona.com/w/k_JKIiB9soQQcIj77klMY",
     ""
   ]
 ];
 for(const [input,expected] of pasteCases)assert.equal(validate(input),expected,input);
 assert.ok(source.includes("inp.addEventListener('paste'"),'Clipboard is read on the input');
 assert.ok(source.includes("previewSonaInput(inp)"),'Paste updates preview');
 
 for(const shell of shells)assert.match(read(shell),/avatar-studio-bitmoji-20261017-v3\.js\?[^"']*sonapaste=20261124-2/);
});


test('360sona Enter and Preview force a fresh eager visible iframe and preserve origin-only referrer',()=>{
 const source=read('avatar-studio-bitmoji-20261017-v3.js');
 assert(source.includes("previewSonaInput(inp,true)"));
 assert(source.includes("previewSonaInput(one('#biglwaSonaWidgetURL'),true)"));
 assert(source.includes("iframe.loading='eager'"));
 assert(source.includes("iframe.referrerPolicy='strict-origin'"));
 assert(source.includes('!iframe.isConnected||iframe.parentElement!==wrap'));
 assert(source.includes('published and allowed on biglwa.com'));
});


test('rotating loading globe repeats indefinitely without changing original frames',()=>{
 const original=readFileSync(new URL('./Rotating Pixel-Art Earth Globe.gif',import.meta.url));
 const loop=readFileSync(new URL('./assets/loading-globe-rotating-loop-20261128.gif',import.meta.url));
 const at=13+((original[10]&128)?3*2**((original[10]&7)+1):0);
 const extension=Buffer.from([33,255,11,...Buffer.from('NETSCAPE2.0'),3,1,0,0,0]);
 original[4]=57; // GIF89a is required for the application extension.
 assert.deepEqual(loop,Buffer.concat([original.subarray(0,at),extension,original.subarray(at)]));
 assert(read('studio-loading-pixel-20261029.js').includes('/assets/loading-globe-rotating-slow-20261129.gif'));
 const slowed=readFileSync(new URL('./assets/loading-globe-rotating-slow-20261129.gif',import.meta.url));
 const still=readFileSync(new URL('./assets/loading-globe-matched-still-20261129.gif',import.meta.url));
 // Parse actual blocks rather than searching compressed pixel data for markers.
 let pos=at,firstControl=-1,firstEnd=-1,frames=0;const expected=Buffer.from(loop);
 while(pos<expected.length){const start=pos,tag=expected[pos++];if(tag===0x3b)break;if(tag===0x21){const type=expected[pos++];if(type===249){assert.equal(expected[pos],4);if(firstControl<0)firstControl=start;assert.equal(expected.readUInt16LE(pos+2),10);expected.writeUInt16LE(16,pos+2);}while(pos<expected.length){const n=expected[pos++];if(!n)break;pos+=n;}}else if(tag===0x2c){const flags=expected[pos+8];pos+=9;if(flags&128)pos+=3*2**((flags&7)+1);pos++;while(pos<expected.length){const n=expected[pos++];if(!n)break;pos+=n;}frames++;if(firstEnd<0)firstEnd=pos;}else assert.fail('Invalid GIF block '+tag);}
 assert.equal(frames,15);assert.deepEqual(slowed,expected,'Only timing changes; retain every frame and infinite loop');
 assert.deepEqual(still,Buffer.concat([expected.subarray(0,at),expected.subarray(firstControl,firstEnd),Buffer.from([0x3b])]),'Idle Earth is exactly the animated first frame');
 assert(read('feed-view.js').includes('/assets/loading-globe-rotating-slow-20261129.gif')&&read('feed-view.js').includes('/assets/loading-globe-matched-still-20261129.gif'));
 assert.match(read('studio-loading-pixel-20261029.css'),/lwa-pixel-globe-loop\{\s*width:clamp\(106\.4px,12\.35vw,186\.2px\)/);
 const curtain=read('studio-myfeed-filmstrip-20261029.css').split('Medium-contrast MyFeed curtain').pop();
 assert.match(curtain,/linear-gradient\(90deg,#3d090f 0%/);
 assert.match(curtain,/--biglwa-red-pixel-size:4px 4px,6px 6px,100% 100%/);assert.match(curtain,/background-size:var\(--biglwa-red-pixel-size\)!important/);
 assert.doesNotMatch(curtain,/var\(--lwa-pixel-red-curtain\)/);
});

test('desktop Studio preview keeps four masonry columns above 980px',()=>{
 const previewMasonry=s=>/\.masonry\{display:block!important;columns:4;column-gap:14px/.test(s);
 const twoColumnRule=s=>s.includes('@media(max-width:980px){.masonry{columns:2 250px!important}}');
 const noThreeColumn=s=>!s.includes('@media(max-width:1280px){.masonry{columns:3');
 const payload=read('live-studio-payload.html');
 assert(previewMasonry(payload),'readable Studio payload uses a fixed four-column count');
 assert(twoColumnRule(payload),'readable Studio payload drops to two columns at 980px');
 assert(noThreeColumn(payload),'readable Studio payload no longer forces three columns at desktop widths');
 const legacy=gunzipSync(Buffer.from([1,2,3,4,5].map(i=>read('site-'+i+'.txt')).join(''),'base64')).toString('utf8');
 assert(previewMasonry(legacy),'served legacy Studio payload uses a fixed four-column count');
 assert(twoColumnRule(legacy),'served legacy Studio payload drops to two columns at 980px');
 assert(noThreeColumn(legacy),'served legacy Studio payload no longer forces three columns at desktop widths');
 assert(read('base-v1.html').includes('site-1.txt?v=20261204-four-column-1'),'legacy payload fetch is cache-busted');
 // The entry bootstrap now uses a newer versioned base URL to avoid stale startup code.
 // Verify the actual fetched URL, not the obsolete release label from the layout change.
 const urls=shells.map(shell=>{
  const match=read(shell).match(/fetchText\('\/base-v1\.html\?v=(\d{8})-[^']+','default'\)/);
  assert(match,shell+' loads the versioned legacy bootstrap');
  assert(Number(match[1])>=20261204,shell+' must not load a bootstrap older than the four-column fix');
  return match[0];
 });
 assert.equal(new Set(urls).size,1,'all entry routes fetch the same versioned legacy bootstrap');
});

test('Edit Profile width tracks the responsive avatar width rather than the wider rail',()=>{
 assert.match(css,/\.profile-identity-rail>#editProfileBtn\{[\s\S]*?width:var\(--boo-avatar-width,108px\)!important/);
 assert.match(css,/max-width:min\(100%,var\(--boo-avatar-width,108px\)\)!important/);
});


test('portrait phone profile is a compact two-column identity card with landscape-only highlights and scoreboard',()=>{
  assert.match(css,/@media \(max-width:900px\) and \(orientation:portrait\)/);
  assert.match(css,/grid-template-columns:82px minmax\(0,1fr\)!important/);
  assert.match(css,/\.profile-identity-rail\{[\s\S]*?grid-column:1!important;grid-row:1!important/);
  assert.match(css,/\.profile-copy\{[\s\S]*?grid-column:2!important;grid-row:1!important/);
  assert.match(css,/\.biglwa-stories-ribbon,[\s\S]*?\.biglwa-profile-scoreboard\{/);
  assert.match(css,/@media \(max-width:900px\) and \(orientation:landscape\)/);
  assert.match(css,/grid-template-columns:max-content minmax\(42px,1fr\) max-content!important/);
  for(const shell of shells)assert.match(read(shell),/studio-profile-banner-balance-20261120\.css\?[^"']*mobileprofile=20270101-1/);
});


test('Chromium stereo smoke accepts the intentional portrait-hidden profile while keeping landscape visible',()=>{
 const smoke=read('.github/scripts/studio-stereo-layout-smoke.cjs');
 assert.match(smoke,/Scoreboard must stay hidden in phone portrait/);
 assert.match(smoke,/Highlights must stay hidden in phone portrait/);
 assert.match(smoke,/Highlights must return in phone landscape/);
 assert.match(smoke,/if\(width<=900&&height>=width\)\{await assertClockClearance\(\);continue;\}/);
 assert.match(smoke,/portrait\.board===0&&portrait\.boardHeight===0&&portrait\.highlightDisplay==='none'/);
 assert.match(smoke,/landscape\.highlightDisplay!=='none'&&landscape\.highlightHeight>0/);
});
