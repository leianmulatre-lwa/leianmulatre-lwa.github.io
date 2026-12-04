/* Exercise the live player builder against the responsive layout CSS. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  // Exercise the real Studio loader before isolating the stereo geometry.
  await page.setContent('<main id="studioApp"></main>');
  await page.addScriptTag({path:'studio-yellow-collapse-20261026.js'});
  for(const file of ['studio-widget-visibility-music-20261102.css','studio-upper-rail-size-contract-20261103.css']){
   assert.equal(await page.locator('link[rel="stylesheet"][href^="/'+file+'?"]').count(),1,file);
  }
  const styles=['studio-widget-visibility-music-20261102.css','studio-upper-rail-size-contract-20261103.css','studio-profile-banner-balance-20261120.css'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
  const source=fs.readFileSync('studio-experience.js','utf8');
  const start=source.indexOf('  function upgradeMusic(){'),end=source.indexOf('\n  // Use the same audio element for tracks stored',start);
  assert(start>=0&&end>start);
  await page.setContent('<style>*{box-sizing:border-box}.hero{width:100%}#studioApp{width:100%}.music-row{display:flex}.progress{height:3px;background:#444}.progress i{display:block;height:100%;background:green}.stereo-time-scale{display:grid}.stereo-eq{display:flex}.stereo-eq i{flex:1}.music-copy strong,.music-copy span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stereo-speaker{position:relative}.stereo-display{display:flex;flex-direction:column}</style><style>'+styles+'</style><main id="studioApp"><div class="hero"><section class="profile-card"><div class="biglwa-profile-scoreboard"></div></section><div id="heroWidgetRail" class="hero-widget-rail"><section class="music-card" data-upper-span="2"><h2 class="card-kicker">NOW PLAYING</h2><div class="widget-window-controls"><button class="window-light green"></button><button class="window-light yellow"></button><button class="window-light red"></button></div><button class="widget-drag-handle">Drag</button><button id="profileMusicOpen">Tunes</button><div class="music-row"><div class="album-art">♪</div><div class="music-copy"><strong>Long track title for truncation</strong><span>Artist</span></div><button id="playBtn">▶</button></div><div class="progress"><i id="musicProgress"></i></div></section><div id="biglwaAuraAvatarPair" class="biglwa-aura-avatar-pair" data-upper-span="2"><div class="aura-card" data-upper-span="1"></div><div id="studioAvatarCard" data-upper-span="1"></div></div><div class="guest-check-card" data-upper-span="1"></div></div><nav class="mobile-dock hero-action-bar">Shortcuts</nav></div><div id="profileSongEditorMount"></div></main>');
  await page.evaluate(code=>{(0,eval)("(function(){const $=(s,r=document)=>r.querySelector(s);const verifiedOwner=()=>null;const viewingOwnProfile=()=>true;const setMusicStatus=()=>{};const restoreMusic=()=>{};const updateMusic=async()=>{};"+code+"\nupgradeMusic();})()");window.originalAudio=document.querySelector('#studioAudio');window.originalPlay=document.querySelector('#playBtn')},source.slice(start,end));
  for(const [width,square] of [[1600,false],[1280,false],[1024,false],[1600,true],[1024,true],[900,true],[390,true],[390,false]]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(square=>{const card=document.querySelector('.music-card');for(const name of ['studio-upper-square','studio-header-only','studio-music-square'])card.classList.toggle(name,square);card.dataset.upperSpan=square?'1':'2';document.querySelector('#heroWidgetRail').style.setProperty('--studio-upper-tracks',square?'1fr 2fr 1fr':'2fr 2fr 1fr')},square);
   const r=await page.evaluate(()=>{const rect=s=>{const x=document.querySelector(s).getBoundingClientRect();return {x:x.x,y:x.y,w:x.width,h:x.height,right:x.right,bottom:x.bottom}};return {rail:rect('#heroWidgetRail'),dock:rect('.hero-action-bar'),guest:rect('.guest-check-card'),pair:rect('#biglwaAuraAvatarPair'),card:rect('.music-card'),aura:rect('.aura-card'),tuner:rect('.stereo-tuner'),display:rect('.stereo-display'),left:rect('.stereo-speaker'),right:rect('.stereo-face>.stereo-speaker:last-child'),deck:rect('.stereo-control-deck'),progress:rect('.progress'),buttons:[...document.querySelectorAll('.stereo-control-deck button')].map(x=>({w:x.offsetWidth,h:x.offsetHeight})),same:window.originalAudio===document.querySelector('#studioAudio')&&window.originalPlay===document.querySelector('#playBtn')}});
   assert(r.dock.y>=r.rail.bottom-1 && Math.abs(r.rail.x-r.dock.x)<=1 &&
     Math.abs(r.rail.right-r.dock.right)<=1,JSON.stringify(r));
   for(const item of [r.card,r.pair,r.guest]) {
    assert(item.x>=r.rail.x-1 && item.right<=r.rail.right+1 && item.bottom<=r.rail.bottom+1,JSON.stringify(r));
   }
   for(const item of [r.pair,r.guest]) {
    assert(r.card.right<=item.x+1 || item.right<=r.card.x+1 ||
      r.card.bottom<=item.y+1 || item.bottom<=r.card.y+1,JSON.stringify(r));
   }
   assert(r.same,JSON.stringify(r));assert(Math.abs(r.card.bottom-r.aura.bottom)<=1||width<700,JSON.stringify(r));assert(r.card.h<=r.aura.h+1,JSON.stringify(r));
   for(const panel of [r.tuner,r.display,r.left,r.right,r.deck,r.progress]){assert(panel.w>0&&panel.h>0,JSON.stringify(r));assert(panel.x>=r.card.x-1&&panel.right<=r.card.right+1&&panel.y>=r.card.y-1&&panel.bottom<=r.card.bottom+1,JSON.stringify(r))}
   const keys=await page.locator('.music-card>.widget-window-controls>.window-light').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect(),c=n.closest('.music-card').getBoundingClientRect();return {rise:c.top-b.top,bottom:b.bottom-c.top,w:b.width,h:b.height,radius:parseFloat(getComputedStyle(n).borderTopLeftRadius),tilted:getComputedStyle(n).transform!=='none',shine:getComputedStyle(n,'::before').backgroundImage,skirt:getComputedStyle(n,'::after').backgroundImage,hit:document.elementFromPoint(b.x+b.width/2,b.y+b.height*.7)===n&&document.elementFromPoint(b.x+b.width/2,b.y+b.height*.25)===n}}));
   assert.equal(keys.length,3);assert(keys.every(k=>k.rise>=k.h*.35&&k.rise<=k.h*.65&&k.bottom>=k.h*.35&&k.bottom<=k.h*.65&&k.w>0&&k.h>0&&k.radius>=4&&k.tilted&&k.shine.includes('gradient')&&k.skirt.includes('gradient')&&k.hit),'Keys must straddle cabinet top edge approximately halfway and remain clickable: '+JSON.stringify(keys));
   const crown=await page.locator('.music-card>.widget-window-controls').evaluate(el=>({pseudo:getComputedStyle(el,'::before').content,casePaint:getComputedStyle(el.closest('.music-card')).backgroundImage}));assert.equal(crown.pseudo,'none');assert(crown.casePaint.includes('gradient'));
   const bezel=await page.locator('.music-card').evaluate(el=>{const s=getComputedStyle(el);return {topLeft:s.borderTopLeftRadius,topRight:s.borderTopRightRadius,bottomLeft:s.borderBottomLeftRadius,bottomRight:s.borderBottomRightRadius,overflow:s.overflow}});assert.deepEqual(bezel,{topLeft:'8px',topRight:'8px',bottomLeft:'14px',bottomRight:'14px',overflow:'visible'},'Cabinet corners must share one continuous molded outline');
   assert(r.tuner.x>=r.left.right-1&&r.tuner.right<=r.right.x+1&&Math.abs(r.tuner.x-r.display.x)<=1&&Math.abs(r.tuner.right-r.display.right)<=1,JSON.stringify(r));

   const cones=await page.locator('.stereo-speaker').evaluateAll(bays=>bays.map(bay=>[...bay.querySelectorAll('.stereo-driver')].map(n=>{const r=n.getBoundingClientRect();return {width:r.width,height:r.height,top:r.top,bottom:r.bottom}})));
   assert.equal(cones.length,2);for(const pair of cones){assert.equal(pair.length,2);assert(pair.every(x=>x.width>0&&Math.abs(x.width-x.height)<1),JSON.stringify(pair));assert(pair[0].bottom<=pair[1].top,JSON.stringify(pair))}
   assert.equal(await page.locator('.stereo-tuner').getAttribute('aria-haspopup'),'dialog');
   assert.equal(r.buttons.length,4);assert(r.buttons.every(x=>x.w>=16&&x.h>=16),JSON.stringify(r));
   if(square){assert(r.display.bottom<=r.deck.y+1,JSON.stringify(r));assert(r.left.right<=r.deck.x+1,JSON.stringify(r))}
   else{assert(r.left.right<=r.display.x+1&&r.display.right<=r.right.x+1,JSON.stringify(r));assert(r.left.h>=r.display.h,JSON.stringify(r))}
   console.log('PASS stereo '+width+'px '+(square?'square':'long')+', same player and no clipping');
  }
  // The dial opens a real directory. Ambiguous frequencies must not silently
  // select a different station; a unique match invokes the same radio route.
  await page.evaluate(()=>{window.BigLWAStreamGuide={radioStations:[{index:0,name:'KALX 90.7',school:'Berkeley',state:'California',frequency:90.7,ready:true},{index:1,name:'WUVT 90.7',school:'Virginia Tech',state:'Virginia',frequency:90.7,ready:true},{index:2,name:'UCLA Radio',school:'UCLA',state:'California',frequency:null,ready:true}],async refreshRadioStations(){return this.radioStations},async openRadioStation(i){window.__fmTuned=i;return {ok:true}}}});
  await page.locator('.stereo-tuner').click();
  await page.locator('#stereoFmQuery').fill('90.7');
  assert.equal(await page.locator('.stereo-fm-station').count(),2);
  await page.locator('#stereoFmQuery').press('Enter');
  assert.equal(await page.evaluate(()=>window.__fmTuned),undefined);
  await page.locator('.stereo-fm-station').filter({hasText:'WUVT'}).click();
  assert.equal(await page.evaluate(()=>window.__fmTuned),1);
  await page.locator('.stereo-tuner').click();
  await page.locator('#stereoFmQuery').fill('UCLA');
  await page.locator('#stereoFmQuery').press('Enter');
  assert.equal(await page.evaluate(()=>window.__fmTuned),2);
  assert.equal(await page.locator('.stereo-fm-dialog').evaluate(e=>e.open),false);
  console.log('PASS FM directory search, duplicate-frequency choice, unique tune and dialog closure');
  // Exercise each independent close state and restoration at every size.
  for(const square of [true,false]){
   await page.evaluate(square=>{const card=document.querySelector('.music-card');for(const name of ['studio-upper-square','studio-header-only','studio-music-square'])card.classList.toggle(name,square)},square);
   for(const state of ['hidden','widget-is-minimized','widget-is-docked']){
    await page.evaluate(state=>{const card=document.querySelector('.music-card');if(state==='hidden')card.hidden=true;else card.classList.add(state)},state);
    assert.equal(await page.locator('.music-card').isVisible(),false,state+' must hide stereo');
    await page.evaluate(state=>{const card=document.querySelector('.music-card');if(state==='hidden')card.hidden=false;else card.classList.remove(state)},state);
    assert.equal(await page.locator('.music-card').isVisible(),true,state+' must restore stereo');
    assert(await page.evaluate(()=>window.originalAudio===document.querySelector('#studioAudio')&&window.originalPlay===document.querySelector('#playBtn')));
   }
  }
  console.log('PASS long and square hidden, docked, minimized and restored states');
  // Exercise the actual stylesheet cascade, including a stale green LED value.
  const scoreboardCSS=['profile-stats-row-20261116.css','profile-scoreboard-compact-20261118.css','studio-profile-banner-balance-20261120.css','studio-myfeed-filmstrip-20261029.css'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
  await page.setContent('<style>'+scoreboardCSS+'</style><main id="studioApp" style="--aura-rgb:239,148,45;--biglwa-score-ink:#58aa70"><div class="hero biglwa-scoreboard-ready"><div class="profile-card" style="--aura-rgb:88,170,112"><div class="biglwa-profile-role-statline"><div class="biglwa-profile-scoreboard" data-scoreboard-plate="maroon"><div class="biglwa-scoreboard-header">REAL ★ RANKINGS</div><div class="stats"><span data-profile-stat="followers">Followers<b>123</b></span><span data-profile-stat="connections">Connections<b>0</b></span><span data-profile-stat="reach">Reach<b>1.3K</b></span><span data-profile-stat="following">Following<b>—</b></span><span data-profile-stat="likes">Likes<b>0</b></span></div><button class="biglwa-score-clock"><span class="biglwa-score-clock-label">TIME</span><span class="biglwa-score-clock-face"><b>12:28</b><small>AM</small></span><span class="biglwa-score-clock-zone">CST</span></button></div></div></div></div></main>');
  for(const [mode,expected] of [['aura','rgb(239, 148, 45)'],['white','rgb(255, 255, 255)']]){
   await page.locator('#studioApp').evaluate((el,mode)=>{el.dataset.scoreboardInkMode=mode},mode);
   const actual=await page.locator('.biglwa-scoreboard-header,[data-profile-stat],[data-profile-stat] b,.biglwa-score-clock-face b,.biglwa-score-clock-face small').evaluateAll(nodes=>nodes.map(el=>[getComputedStyle(el).color,getComputedStyle(el).webkitTextFillColor]));
   assert(actual.every(pair=>pair.every(value=>value===expected)),JSON.stringify({mode,actual}));
  }
  await page.locator('#studioApp').evaluate(el=>{el.dataset.scoreboardInkMode='aura';el.style.setProperty('--aura-rgb','120,80,210')});
  assert((await page.locator('[data-profile-stat] b').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color))).every(color=>color==='rgb(120, 80, 210)'));
  await page.evaluate(()=>{const m=document.createElement('div');m.className='masonry';m.innerHTML='<article class="card" id="feed">MyFeed</article>';document.querySelector('#studioApp').append(m)});
  const paint=await page.evaluate(()=>{const score=document.querySelector('.biglwa-profile-scoreboard'),feed=document.querySelector('#feed'),s=getComputedStyle(score),f=getComputedStyle(feed);return {score:s.backgroundImage,feed:f.backgroundImage,size:s.backgroundSize,feedSize:f.backgroundSize}});
  assert.match(paint.score,/repeating-linear-gradient/);assert.notEqual(paint.score,paint.feed);assert.match(paint.score,/rgba\(21, 0, 6, 0\.0[78]/);assert.equal(paint.size,paint.feedSize);
  await page.locator('.biglwa-profile-scoreboard').evaluate(el=>{el.dataset.scoreboardPlate='clear'});assert.notEqual(await page.locator('.biglwa-profile-scoreboard').evaluate(el=>getComputedStyle(el).backgroundImage),paint.feed);
  await page.locator('.biglwa-profile-scoreboard').evaluate(el=>{el.dataset.scoreboardPlate='maroon'});await page.locator('.masonry').evaluate(el=>el.remove());
  console.log('PASS scoreboard live Aura, white, stale green rejection, faint gingham and clear plate');
  await page.setViewportSize({width:1600,height:900});
  await page.locator('.biglwa-scoreboard-header').evaluate(el=>{
   const lights=document.createElement('span');lights.className='biglwa-scoreboard-lights';
   for(const [color,action] of [['green','settings'],['yellow','minimize'],['red','close']]){
    const b=document.createElement('button');b.type='button';b.className='window-light '+color;b.dataset.scoreboardAction=action;lights.append(b)
   }el.append(lights);
  });
  await page.evaluate(()=>{
   const hub=document.createElement('div');hub.id='biglwaSkeletonHub';hub.innerHTML='<details class="skeleton-analytics-details"><summary>Stats</summary></details>';document.querySelector('#studioApp').append(hub);
   window.BigLWAAccountStorage={uid:'scoreboard-test'};window.savedScoreboard=[];window.BigLWAUserDirectory={saveCustomizations:async data=>{window.savedScoreboard.push(data);return true}};
   window.BigLWASiteGuide={openAnalytics:()=>{hub.querySelector('details').open=true;return true}};
  });
  await page.addScriptTag({content:fs.readFileSync('profile-scoreboard-compact-20261118.js','utf8')});
  await page.locator('#skeletonScoreboardView').waitFor({state:'attached'});
  const board=page.locator('.biglwa-profile-scoreboard');
  const aligned=await board.evaluate(el=>{const h=el.querySelector('.biglwa-scoreboard-header'),star=getComputedStyle(h,'::before'),lights=h.querySelector('.biglwa-scoreboard-lights');return {starCenter:parseFloat(star.top)+parseFloat(star.height)/2,lightsCenter:lights.offsetTop+lights.offsetHeight/2}});
  assert(Math.abs(aligned.starCenter-aligned.lightsCenter)<=1,JSON.stringify(aligned));
  const assertClockClearance=async()=>{const geometry=await board.evaluate(el=>{const rect=x=>{const r=x.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};const header=el.querySelector('.biglwa-scoreboard-header'),range=document.createRange();range.selectNode(header.firstChild);const title=range.getBoundingClientRect();return {board:rect(el),header:rect(header),title:{left:title.left,right:title.right,top:title.top,bottom:title.bottom},lights:rect(header.querySelector('.biglwa-scoreboard-lights')),clock:rect(el.querySelector('.biglwa-score-clock')),label:rect(el.querySelector('.biglwa-score-clock-label')),face:rect(el.querySelector('.biglwa-score-clock-face')),zone:rect(el.querySelector('.biglwa-score-clock-zone')),stats:rect(el.querySelector('.stats')),metrics:[...el.querySelectorAll('[data-profile-stat]')].map(rect)}});const g=geometry;assert(g.title.bottom<=g.label.top&&g.header.bottom<=g.clock.top&&g.label.bottom<=g.face.top&&g.face.bottom<=g.zone.top&&g.zone.bottom<=g.stats.top,JSON.stringify(g));assert(g.title.right<=g.lights.left+1,JSON.stringify(g));assert(g.metrics.length===5&&g.metrics.every(m=>m.bottom<=g.board.bottom+1),JSON.stringify(g));};
  for(const width of [1600,1200,900,390]){await page.setViewportSize({width,height:900});await assertClockClearance()}
  await page.setViewportSize({width:1600,height:900});
  const fullBox=await board.boundingBox(),fullHeight=fullBox.height;
  const profile=page.locator('.hero>.profile-card');
  const fullProfile=await profile.boundingBox();
  assert(fullBox.x>=fullProfile.x+fullProfile.width+10,'Full scoreboard must be beside profile');
  await board.locator('[data-scoreboard-action="minimize"]').click();
  await page.waitForFunction(()=>document.querySelector('#studioApp').dataset.scoreboardView==='compact');
  const compactBox=await board.boundingBox(),compactProfile=await profile.boundingBox();
  assert(Math.abs(compactBox.height-fullHeight)<=1,'Desktop compact must preserve vertical footprint');
  assert(Math.abs(compactBox.y-fullBox.y)<=1&&Math.abs(compactProfile.height-fullProfile.height)<=1,'No vertical reflow');
  assert(compactBox.x>=compactProfile.x+compactProfile.width+10&&compactBox.width<fullBox.width,'Compact stays at right and shrinks horizontally');
  assert(Math.abs(compactBox.x+compactBox.width-fullBox.x-fullBox.width)<=3,'Right outer edge remains aligned');
  for(const width of [1600,1200,901,900,390]){await page.setViewportSize({width,height:900});await assertClockClearance();const b=await board.boundingBox();if(width>=901){const p=await profile.boundingBox();assert(b.x>=p.x+p.width+10&&Math.abs(b.y-p.y)<=2&&b.width>b.height*1.2,'Desktop compact must stay beside banner: '+JSON.stringify({b,p}));}}
  await page.setViewportSize({width:1600,height:900});
  await page.waitForFunction(()=>window.savedScoreboard.some(x=>x.appearance?.scoreboardView==='compact'));
  await board.locator('[data-scoreboard-action="minimize"]').click();
  await page.waitForFunction(()=>document.querySelector('#studioApp').dataset.scoreboardView==='full');
  await board.locator('[data-scoreboard-action="settings"]').click();
  assert(await page.locator('.skeleton-analytics-details').evaluate(x=>x.open));
  await board.locator('[data-scoreboard-action="close"]').click();
  await board.waitFor({state:'hidden'});
  await page.locator('#skeletonScoreboardView').selectOption('full');
  await board.waitFor({state:'visible'});
  assert.equal(await board.locator('[data-profile-stat="followers"] b').innerText(),'123');
  assert.deepEqual(await page.evaluate(()=>window.savedScoreboard.map(x=>x.appearance.scoreboardView)),['compact','full','hidden','full']);
  console.log('PASS scoreboard aligned controls, real button actions, account writes, restore, unchanged counts');
  // Equal-width slot swap: preserve the live board and peer DOM identities.
  await page.locator('.hero').evaluate(hero=>{
   const rail=document.createElement('div');rail.id='heroWidgetRail';rail.className='hero-widget-rail';
   rail.style.cssText='grid-column:1/-1;grid-row:2;display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:14px;width:100%;height:206px';
   for(const [key,span] of [['music-card',2],['aura-card',1],['studioAvatarCard',1],['guest-check-card',1]]){
    const n=document.createElement('div');if(key==='studioAvatarCard')n.id=key;else n.className=key;n.dataset.upperSpan=span;n.style.cssText='height:206px;min-width:0';rail.append(n);
   }
   hero.append(rail);window.originalBoard=hero.querySelector('.biglwa-profile-scoreboard');window.originalPeer=rail.querySelector('.music-card');
   window.dispatchEvent(new Event('biglwa:studio-upper-state'));
  });
  await page.waitForFunction(()=>Array.from(document.querySelector('#skeletonScoreboardSwap').options).some(o=>o.value==='music'));
  const home=await board.boundingBox(),peer=await page.locator('#heroWidgetRail .music-card').boundingBox();
  await page.locator('#skeletonScoreboardSwap').selectOption('music');
  await page.waitForFunction(()=>document.querySelector('.biglwa-profile-scoreboard').hasAttribute('data-scoreboard-swapped'));
  const moved=await board.boundingBox(),raised=await page.locator('#heroWidgetRail .music-card').boundingBox();
  assert(Math.abs(moved.x-peer.x)<=2&&Math.abs(moved.y-peer.y)<=2&&Math.abs(moved.height-peer.height)<=2,JSON.stringify({home,peer,moved,raised}));
  assert(Math.abs(raised.x-home.x)<=2&&Math.abs(raised.y-home.y)<=2,JSON.stringify({home,raised}));
  assert(await page.evaluate(()=>window.originalBoard===document.querySelector('.biglwa-profile-scoreboard')&&window.originalPeer===document.querySelector('#heroWidgetRail .music-card')));
  await page.waitForFunction(()=>window.savedScoreboard.some(x=>x.appearance?.scoreboardSwap==='music'));
  await page.locator('#skeletonScoreboardSwap').selectOption('');
  await page.waitForFunction(()=>!document.querySelector('.biglwa-profile-scoreboard').hasAttribute('data-scoreboard-swapped'));
  assert.equal(await board.locator('[data-profile-stat="followers"] b').innerText(),'123');
  console.log('PASS scoreboard swaps matching rail slot and restores original live widgets');
  // A removed upper widget opens a real rectangular rail cell for the live scoreboard.
  await page.addStyleTag({content:fs.readFileSync('studio-upper-rail-size-contract-20261103.css','utf8')});
  await page.evaluate(()=>{
   const hero=document.querySelector('.hero'),rail=document.createElement('div');
   rail.id='heroWidgetRail';rail.className='hero-widget-rail';
   rail.innerHTML='<div class="music-card" data-upper-span="2"></div><div id="biglwaAuraAvatarPair" class="biglwa-aura-avatar-pair" data-upper-span="2"><div class="aura-card" data-upper-span="1"></div><div id="studioAvatarCard" data-upper-span="1"></div></div><div class="guest-check-card" data-upper-span="1"></div>';
   hero.querySelector('#heroWidgetRail').replaceWith(rail);window.originalVacancyBoard=hero.querySelector('.biglwa-profile-scoreboard');
   window.dispatchEvent(new Event('biglwa:studio-upper-state'));
  });
  await page.locator('#studioAvatarCard').evaluate(el=>el.classList.add('widget-is-docked'));
  await page.waitForTimeout(120);
  assert.equal(await page.locator('.lwa-score-vacancy-slot').count(),0,'Three visible widgets must keep scoreboard beside banner');
  await page.locator('.guest-check-card').evaluate(el=>el.classList.add('widget-is-docked'));
  await page.waitForFunction(()=>{const b=document.querySelector('.biglwa-profile-scoreboard'),s=document.querySelector('.lwa-score-vacancy-slot');if(!s||!b)return false;const a=b.getBoundingClientRect(),r=s.getBoundingClientRect();return Math.abs(a.x-r.x)<2&&Math.abs(a.y-r.y)<2&&Math.abs(a.width-r.width)<2&&Math.abs(a.height-r.height)<2});
  const vacancyBox=await board.boundingBox();assert(vacancyBox.width>vacancyBox.height*1.25);
  const musicBox=await page.locator('.music-card').boundingBox(),auraBox=await page.locator('.aura-card').boundingBox();
  assert(Math.abs(musicBox.width-vacancyBox.width)<2&&Math.abs(auraBox.width-vacancyBox.width)<2,'Exactly three equal visible blocks');
  assert(vacancyBox.x>auraBox.x+auraBox.width,'Scoreboard must occupy third block');
  await page.locator('.guest-check-card').evaluate(el=>el.classList.remove('widget-is-docked'));
  await page.waitForFunction(()=>!document.querySelector('.hero').classList.contains('lwa-score-in-upper-rail')&&!document.querySelector('.lwa-score-vacancy-slot'));
  assert(await page.evaluate(()=>window.originalVacancyBoard===document.querySelector('.biglwa-profile-scoreboard')));
  await page.waitForFunction(()=>{
   const board=document.querySelector('.biglwa-profile-scoreboard').getBoundingClientRect();
   const profile=document.querySelector('.hero>.profile-card').getBoundingClientRect();
   return board.left>=profile.right+10;
  });
  console.log('PASS closed upper widget vacancy, horizontal scoreboard, restore banner, same live DOM');
  // Real repository image bytes, including the cached animation remount.
  await page.route('https://biglwa.test/**',async route=>{const path=new URL(route.request().url()).pathname.slice(1);if(path==='loading-fixture')return route.fulfill({contentType:'text/html',body:'<main id="studioApp"><div class="module-shell lwa-curtain-loading" style="height:420px;position:relative"><div class="lwa-curtain lwa-pixel-curtain" data-lwa-curtain="module" style="display:flex;flex-direction:column;position:absolute;inset:0"></div></div></main>'});if(['assets/loading-globe-rotating-slow-20261129.gif','assets/loading-globe-matched-still-20261129.gif','assets/loading-blocks-pixel-20261029.png','assets/loading-globe-pixel-20261029.png'].includes(path))return route.fulfill({path,contentType:path.endsWith('.gif')?'image/gif':'image/png'});return route.abort()});
  await page.goto('https://biglwa.test/loading-fixture');
  await page.addStyleTag({path:'studio-loading-pixel-20261029.css'});
  await page.addScriptTag({path:'studio-loading-pixel-20261029.js'});
  const mount=()=>page.evaluate(()=>{const curtain=document.querySelector('.lwa-pixel-curtain');curtain.replaceChildren(window.BigLWAPixelCurtain.scene())});
  await mount();
  const globe=page.locator('.lwa-pixel-globe img');
  await page.waitForFunction(()=>document.querySelector('.lwa-pixel-globe img')?.naturalWidth===328&&document.querySelector('.lwa-pixel-blocks img')?.naturalWidth>0);
  for(const width of [1600,390]){await page.setViewportSize({width,height:900});const size=await page.evaluate(()=>{const g=document.querySelector('.lwa-pixel-globe img').getBoundingClientRect(),b=document.querySelector('.lwa-pixel-blocks img').getBoundingClientRect();return {globe:g.height*264/299,blocks:b.height}});assert(size.globe>=size.blocks*.87&&size.globe<=size.blocks*1.24,JSON.stringify(size));}
  await page.setViewportSize({width:1600,height:900});
  await page.waitForTimeout(2600);await mount();await page.waitForFunction(()=>document.querySelector('.lwa-pixel-globe img')?.naturalWidth===328);
  await page.waitForTimeout(2600);const first=await globe.screenshot();await page.waitForTimeout(250);const next=await globe.screenshot();assert(!first.equals(next),'Cached globe must keep animating on subsequent widget curtains');
  await page.emulateMedia({reducedMotion:'reduce'});await mount();assert.match(await globe.getAttribute('src'),/loading-globe-pixel-20261029\.png$/);await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS looping globe across remounts, visible sprite balance and reduced-motion fallback');
  const thumbs=['studio-default-images-20261029.css','studio-widget-details-20261110.css','studio-loading-pixel-20261029.css','studio-uploaded-thumbnails-20261110.css','studio-myfeed-filmstrip-20261029.css'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
  await page.setContent('<style>.contact-sheet{display:grid;grid-template-columns:repeat(3,1fr);width:360px}.card{width:360px}</style><style>'+thumbs+'</style><main id="studioApp"><div class="masonry"><article id="camera" class="card"><div class="contact-sheet photobooth-reference-preview"><img alt="Booth" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"><span class="old-tile"></span><span class="old-tile"></span><aside class="booth-recent-film">'+Array.from({length:4},()=>'<span class="booth-recent-frame"><img alt=""></span>').join('')+'</aside></div></article><article id="feed" class="card"><p>MyFeed</p><div id="biglwaFeedHero" class="biglwa-feed-hero biglwa-feed-world-preview"><div class="biglwa-feed-world-card"><button class="biglwa-feed-hero-preview" style="--accent:#e60023">photo</button></div></div></article></div></main>');
  const bounds=await page.locator('.contact-sheet').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector(':scope>img').getBoundingClientRect();return {host:a.width,art:b.width,old:getComputedStyle(el.querySelector('.old-tile')).display,grid:getComputedStyle(el).display,clip:getComputedStyle(el).clipPath}});
  assert(Math.abs(bounds.host-bounds.art)<1&&bounds.old==='none'&&bounds.grid==='block'&&bounds.clip.includes('6.1%')&&bounds.clip.includes('round'),JSON.stringify(bounds));
  const photo=page.locator('.biglwa-feed-world-card>button');
  const expectedShadow=await photo.evaluate(el=>{const sample=document.createElement('i');sample.style.boxShadow='2px 3px 0 color-mix(in srgb,#e60023 85%,#4b111b)';el.append(sample);const value=getComputedStyle(sample).boxShadow;sample.remove();return value});
  assert.equal(await photo.evaluate(el=>getComputedStyle(el).boxShadow),expectedShadow);
  assert.equal(await photo.evaluate(el=>getComputedStyle(el).borderRadius),'12px');
  await photo.evaluate(el=>el.style.setProperty('--accent','#1658be'));
  const expectedBlue=await photo.evaluate(el=>{const sample=document.createElement('i');sample.style.boxShadow='2px 3px 0 color-mix(in srgb,#1658be 85%,#4b111b)';el.append(sample);const value=getComputedStyle(sample).boxShadow;sample.remove();return value});
  assert.equal(await photo.evaluate(el=>getComputedStyle(el).boxShadow),expectedBlue);
  assert.match(await page.locator('#feed').evaluate(el=>getComputedStyle(el).backgroundImage),/repeating-linear-gradient/);
  console.log('PASS Booth full-size artwork and hidden legacy tiles, MyFeed pixel curtain and source-colored photo shadow');
  // Exercise actual loading-state helper and layout, not merely markup strings.
  const feedSource=fs.readFileSync('feed-view.js','utf8');const helperStart=feedSource.indexOf('const HERO_GLOBE_STILL'),helperEnd=feedSource.indexOf('/* Film preview',helperStart);assert(helperStart>=0&&helperEnd>helperStart);
  await page.evaluate(()=>{document.querySelector('#biglwaFeedHero').innerHTML='<div class="biglwa-feed-world-stage"><div class="biglwa-feed-world-mark"><img alt=""></div><span class="biglwa-feed-world-lights"><i></i><i></i><i></i></span><div class="biglwa-feed-world-card"><button class="biglwa-feed-hero-preview is-photo-loading"><img alt=""><span class="biglwa-feed-photo-loading"></span></button></div><small class="biglwa-feed-world-source">pulled from pinterest</small></div>'});
  await page.evaluate(source=>{(0,eval)(source+';window.setHeroGlobeLoading=setHeroGlobeLoading;')},feedSource.slice(helperStart,helperEnd));
  const feedGlobe=page.locator('.biglwa-feed-world-mark img');await page.evaluate(()=>window.setHeroGlobeLoading(document.querySelector('#biglwaFeedHero'),true));assert.match(await feedGlobe.getAttribute('src'),/rotating-slow-20261129.gif$/);assert.equal(await feedGlobe.evaluate(el=>el.classList.contains('is-rotating')),true);await page.waitForFunction(()=>document.querySelector('.biglwa-feed-world-mark img')?.naturalWidth===328);const spinningBounds=await feedGlobe.boundingBox();
  assert.equal(await page.locator('.biglwa-feed-photo-loading').evaluate(el=>getComputedStyle(el,'::after').animationName),'lwa-pixel-hover');
  await page.evaluate(()=>{const anchor=document.querySelector('#biglwaFeedHero');anchor.querySelector('.is-photo-loading').classList.remove('is-photo-loading');window.setHeroGlobeLoading(anchor,false)});assert.match(await feedGlobe.getAttribute('src'),/loading-globe-matched-still-20261129.gif$/);assert.equal(await feedGlobe.evaluate(el=>el.classList.contains('is-rotating')),false);await page.waitForFunction(()=>document.querySelector('.biglwa-feed-world-mark img')?.naturalWidth===328);const idleBounds=await feedGlobe.boundingBox();for(const key of ['x','y','width','height'])assert(Math.abs(spinningBounds[key]-idleBounds[key])<=.5,JSON.stringify({spinningBounds,idleBounds}));
  const layout=await page.locator('.biglwa-feed-world-stage').evaluate(el=>{const s=el.getBoundingClientRect(),t=el.querySelector('.biglwa-feed-world-source').getBoundingClientRect(),p=el.querySelector('.biglwa-feed-hero-preview').getBoundingClientRect(),g=el.querySelector('.biglwa-feed-world-mark img').getBoundingClientRect();return {center:Math.abs((s.left+s.right-t.left-t.right)/2),below:t.top>=p.bottom,globe:g.width,photo:p.width}});assert(layout.center<=2&&layout.below&&layout.globe>70&&layout.photo>90,JSON.stringify(layout));
  console.log('PASS MyFeed globe loading lifecycle, blocks animation, larger artwork and centered attribution');
  // Real jacket sizing code, narrow portrait versus wider cover, hover and keyboard.
  await page.setContent('<main id="bl-studio-search-results"><article class="bl-search-card bl-search-book" style="width:312px;height:220px;box-sizing:border-box"><div class="bl-book-jacket" tabindex="0"><img class="bl-search-card-media" alt="Cover"></div><div class="bl-search-card-body"><h3>Hide</h3><p>Author</p></div></article></main>');
  await page.addStyleTag({path:'lwazi-search-ui.css'});await page.addScriptTag({path:'lwazi-discovery-extras.js'});
  const cover=page.locator('.bl-book-jacket'),book=page.locator('.bl-search-book');
  for(const w of [140,170]){await page.mouse.move(500,500);await cover.locator('img').evaluate((img,w)=>{img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="220"><rect width="100%" height="100%" fill="gold"/></svg>')},w);await page.waitForFunction(w=>document.querySelector('.bl-search-book').style.getPropertyValue('--bl-cover-full')===w+'px',w);await page.waitForTimeout(450);const collapsed=(await cover.boundingBox()).width;await cover.hover();await page.waitForTimeout(450);const expanded=(await cover.boundingBox()).width;assert(Math.abs(expanded-w)<=2&&collapsed<expanded*.8,JSON.stringify({w,collapsed,expanded}));const gap=await book.evaluate(el=>el.querySelector('.bl-search-card-body').getBoundingClientRect().left-el.querySelector('.bl-book-jacket img').getBoundingClientRect().right);assert(Math.abs(gap)<=2,JSON.stringify({w,gap}));}
  console.log('PASS book jacket expansion matches cover ratio, no empty strip');

  // iOS landscape regression: the pair is the only live group, not one of
  // two reserved grid columns. Exercise actual CSS with a coarse pointer.
  const mobile=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const mobileCss=['studio-upper-rail-size-contract-20261103.css','profile-stats-row-20261116.css','profile-scoreboard-compact-20261118.css','studio-profile-banner-balance-20261120.css','biglwa-pwa.css'].map(p=>fs.readFileSync(p,'utf8')).join('\n');
  await mobile.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}.profile-card{position:relative}.profile-copy{min-width:0}.biglwa-stories-track{display:flex}.hero{container:studio-upper / inline-size}</style><style>'+mobileCss+'</style><div id="studioApp"><main id="home" class="main"><div class="hero biglwa-scoreboard-ready"><div class="profile-card"><div class="profile-identity-rail"></div><div class="profile-copy"><div class="biglwa-stories-ribbon"><div class="biglwa-stories-track">'+Array.from({length:6},()=>'<button class="biglwa-story-bubble"><span class="biglwa-story-ring"></span></button>').join('')+'</div></div><div class="biglwa-profile-role-statline"><div class="biglwa-profile-scoreboard"><div class="biglwa-scoreboard-header">REAL ★ RANKINGS</div><button class="biglwa-score-clock"><span class="biglwa-score-clock-label">TIME</span><span class="biglwa-score-clock-face"><b>12:30</b><small>PM</small></span><span class="biglwa-score-clock-zone">CST</span></button><div class="stats">'+['followers','connections','reach','following','likes'].map(k=>'<span data-profile-stat="'+k+'">'+k+'<b>39,648</b></span>').join('')+'</div></div></div></div></div><div id="heroWidgetRail" class="hero-widget-rail" style="--studio-upper-tracks:minmax(0,1fr);--studio-pair-tracks:repeat(2,minmax(0,1fr))"><div class="music-card" hidden></div><div id="biglwaAuraAvatarPair" class="biglwa-aura-avatar-pair"><div class="aura-card"></div><div id="studioAvatarCard"></div></div><div class="guest-check-card" hidden></div></div></div></main></div>');
  await mobile.evaluate(()=>document.documentElement.classList.add('biglwa-ios'));
  const metrics=()=>mobile.evaluate(()=>{const get=s=>document.querySelector(s),rect=s=>get(s).getBoundingClientRect();const rail=rect('#heroWidgetRail'),aura=rect('.aura-card'),avatar=rect('#studioAvatarCard'),board=rect('.biglwa-profile-scoreboard'),track=get('.biglwa-stories-track'),bubbles=[...track.children].map(e=>e.getBoundingClientRect());return {coarse:matchMedia('(pointer:coarse)').matches,rail:rail.width,fill:avatar.right-aura.left,board:board.width,boardHeight:board.height,highlightJustify:getComputedStyle(track).justifyContent,highlightGap:bubbles[1].left-bubbles[0].right,scrollable:getComputedStyle(track).overflowX};});
  const landscape=await metrics();assert(landscape.coarse&&landscape.fill>=landscape.rail-3&&landscape.board>=280&&landscape.board>landscape.boardHeight&&landscape.highlightJustify==='space-between'&&landscape.highlightGap>=4&&landscape.scrollable==='auto',JSON.stringify(landscape));
  await mobile.setViewportSize({width:390,height:844});
  const portrait=await metrics();assert(portrait.boardHeight>=190&&portrait.fill>=portrait.rail-3&&portrait.highlightJustify==='space-between',JSON.stringify(portrait));
  await mobile.close();
  console.log('PASS iOS landscape and portrait live widget fill, highlight spacing and scoreboard geometry');

 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
