import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const orbit=read('orbit-posts.js');
const publish=read('collective-publish.js');
const feed=read('feed-view.js');
const pins=read('pinterest-orbit.js');
const shop=read('studio-shop.js');
const css=read('studio-shop.css');
const mapcss=read('studio-default-images-20261029.css');
const modules=read('module-pages.js');
const shortcut=read('studio-shortcut-aura.js');
const views=read('studio-views.js');
const sections=read('studio-page-sections-20261222.css');
const viewCss=read('studio-views.css');
const politique=read('politc-research-desk-20261113.js');
const highlight=read('profile-highlight-editor.js');

test('Veve duplicate detection is owner-scoped, fingerprint based and fail-closed',()=>{
 const code=orbit.replace(/^export\s+/gm,'');
 assert.doesNotThrow(()=>new Script(code),'Orbit post module parses after ESM export removal');
 assert.match(orbit,/async function assertVevePhotoUnique/);
 assert.match(orbit,/store\.collection\(store\.db,"users",user\.uid,"posts"\)/);
 assert.match(orbit,/photoContentHash/);
 assert.match(orbit,/sourceImageFingerprint/);
 assert.match(orbit,/array-contains/);
 assert.match(orbit,/veve-photo-duplicate/);
 assert.match(orbit,/veve-photo-check-failed/);
 assert.doesNotMatch(orbit,/store\.limit\(300\)/,'Duplicate checks do not scan hundreds of owner posts on every action');
 assert.match(orbit,/assertVevePhotoUnique,\s*importOrbitMedia/,'Guard is shared with Feed and Pinterest');
});

test('Feed and Pinterest stop duplicates before publishing and show an alert',()=>{
 assert.match(feed,/await guard\(\{\.\.\.post,id:post\.id\}\)/);
 assert.match(feed,/window\.alert\(error\.message\)/);
 const pinFn=pins.slice(pins.indexOf('async function publishOnePin'),pins.indexOf('async function publishBoardToVeve'));
 assert.ok(pinFn.indexOf('await guard(')<pinFn.indexOf("await importer('pinterest'"),'Pinterest checks before import/publish');
 assert.match(pins,/window\.alert\(diagnostic\)/);
 assert.match(pins,/already posted to your Veve and/);
 assert.match(pins,/discoveryDestination\(postId,true,showOnMyFeed\)/,'Pinterest Board publishing really marks the post as Veve-featured');
});


test('Profile Highlights also guard Veve before creating a duplicate post',()=>{
 assert.match(highlight,/async function highlightPhotoHash\(blob\)/);
 assert.doesNotThrow(()=>new Script(highlight),'Profile Highlight Veve route parses');
 assert.match(highlight,/async function requireUniqueHighlightPhoto/);
 const composer=highlight.slice(highlight.indexOf('async function copyHighlightToFeed'),highlight.indexOf('async function featureHighlightOnVeve'));
 assert.ok(composer.indexOf('await requireUniqueHighlightPhoto(')<composer.indexOf('publisher.createFeedDraft'), 'Duplicate guard runs before draft creation');
 assert.match(highlight,/copyHighlightToFeed\(imageUrl,caption,sourceUrl,destination==='veve'\)/);
 const feature=highlight.slice(highlight.indexOf('async function featureHighlightOnVeve'),highlight.indexOf('async function sendHighlightPhoto'));
 assert.match(feature,/await getDoc\(postRef\)/);
 assert.match(feature,/await requireUniqueHighlightPhoto\(\{\.\.\.post,id:postId\},user\.uid\)/);
 assert.match(feature,/auth\.currentUser\?\.uid!==user\.uid/);
});

test('new image uploads persist a SHA-256 fingerprint for future duplicate checks',()=>{
 assert.match(publish,/async function photoContentHash\(blob\)/);
 assert.match(publish,/crypto\.subtle\.digest\("SHA-256"/);
 assert.match(publish,/photoContentHash:photoHash\|\|null/);
 assert.match(publish,/photoHash=clean\(post\?\.photoContentHash\)\|\|photoHash/);
 assert.doesNotThrow(()=>new Script(publish),'Collective publisher parses');
});

test('Orbit Daylight and Midnight are $5 locked listings, never client-side unlocked',()=>{
 assert.match(shop,/'orbit-light':'Orbit · Daylight'/);
 assert.match(shop,/'orbit-dark':'Orbit · Midnight'/);
 assert.match(shop,/'orbit\/orbit-light','orbit\/orbit-dark'/);
 assert.match(shop,/🔒 Locked · \$5\.00/);
 assert.match(shop,/action\.disabled=premium\|\|!owner\(\)/);
 assert.match(shop,/if\(!premium\)action\.onclick/);
 assert.match(shop,/style==='orbit-light'\|\|style==='orbit-dark'/);
 assert.match(css,/shop-preview\[data-sample="orbit-light"\]/);
 assert.match(css,/shop-preview\[data-sample="orbit-dark"\]/);
});

test('Studio widgets, Map, Veve shortcut, Back and Feed use the shared Aura stitch rule',()=>{
 assert.match(css,/\.masonry :is\(\.arrow-btn,\.card-cta\)/);
 assert.match(css,/\.module-back,#moduleBack/);
 assert.match(css,/background:transparent!important/);
 assert.match(css,/background:rgb\(var\(--studio-shortcut-aura-rgb/);
 assert.match(css,/\.studio-map-explore-action/);
 assert.match(css,/\.biglwa-send-tray button/);
 assert.match(css,/\.biglwa-myfeed-bulk-actions button/);
 assert.match(css,/\.module-heading:has\(\.module-heading-versions\)/);
 assert.match(css,/module-heading-bottom>p/);
 assert.match(css,/body\.night-mode #studioApp \.module-heading \.module-shadow-key/);
 assert.match(shortcut,/neck-dock-anchor>\.hero-action-bar\.is-neck-docked>\.studio-veve-launcher/);
 assert.match(modules,/actions\.replaceChildren\(explore,retry\)/,'Explore and retry are in a separate Map action row');
 assert.match(modules,/actions\.after\(openMap\)/,'Open Map follows the preview action row');
 assert.match(mapcss,/studio-map-preview-actions/);
 assert.match(mapcss,/studio-map-preview-actions>button/);
 assert.doesNotMatch(mapcss,/studio-map-preview-slot\[data-map-preview-owner="module-pages"\]\s*\{\s*display:flex/);
});

test('all live Studio shells refresh the new CSS, JS, page, Feed, Orbit and Shortcut modules',()=>{
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  for(const version of ['orbitpremium=20261221-1','mapExplore=20261222-1','mapbutton=20261222-1','veveDuplicate=20261221-1','photoHash=20261221-1','veveCheck=20261221-1','vevecheck=20261221-1','veveStitch=20261221-1'])
   assert.ok(html.includes(version),path+' includes '+version);
  assert.ok(html.includes('audioPlayback=20261222-1'),path+' refreshes Portfolio audio');
  assert.ok(html.includes('widgetCTA=20261222-1'),path+' refreshes widget CTA styling');
  assert.ok(html.includes('shopRecover=20261223-1'),path+' refreshes Shop recovery');
  assert.ok(html.includes('pageRecovery=20261223-1'),path+' refreshes module-page recovery');
  assert.ok(html.includes('mapBelow=20261223-1'),path+' refreshes Map action row');
  assert.ok(html.includes('cropCloud=20261222-1'),path+' refreshes cloud-synced Portfolio crop code');
  assert.ok(html.includes('shopReopen=20261222-1'),path+' refreshes repeatable Shop mounting');
  assert.ok(html.includes('quoteFormat=20261222-1'),path+' refreshes Politique Daily Quote');
  assert.ok(html.includes('studio-page-sections-20261222.css?v=20261227-canonical-4'),path+' loads the current canonical section stylesheet');
 }
 assert.match(read('account-boot.js'),/vevecheck=20261221-1/);
});

test('Portfolio audio control unmutes and resumes playback without opening its media tile',()=>{
 const sound=views.slice(views.indexOf('function soundControl(video)'),views.indexOf('function coverMedia'));
 assert.ok(sound.includes('b.onclick=null'));
 assert.ok(sound.includes("b.addEventListener('click',toggleAudio,true)"));
 assert.ok(sound.includes('video.muted=false'));
 assert.ok(sound.includes('video.play()'));
 assert.ok(sound.includes('video.volume===0'));
 assert.ok(sound.includes('isolatePortfolioMediaEvent'));
 const isolation=views.slice(0,views.indexOf('function playbackControl(video)'));
 assert.ok(isolation.includes('function isolatePortfolioMediaEvent(e){e.stopPropagation();e.stopImmediatePropagation();}'));
});
test('Portfolio crop metadata is synced to an existing cloud portfolio',()=>{
 const sync=views.slice(views.indexOf('async function syncPortfolio'),views.indexOf('function groupMedia'));
 const crop=views.slice(views.indexOf('function adjustPortfolioImage'),views.indexOf('function browse'));
 assert.match(sync,/async function syncPortfolio\(g,shared,status,uploadMedia=true\)/);
 assert.match(sync,/if\(uploadMedia\)for\(const m of media\)/);
 assert.match(crop,/syncPortfolio\(group,group\.cloudShared===true,status,false\)/);
 assert.match(crop,/Crop saved on this device\. Use Sync \/ publish/);
});
test('Every Studio widget page uses the same Calendar section-control treatment',()=>{
 for(const selector of [
  '.calendar-modes','.calendar-view-tabs','.module-heading-versions','.visualz-tabs',
  '.politique-section-tabs','.booth-tabs','.diary-section-nav','.room-mode-tabs',
  '.room-heading-tabs','.stream-heading-versions','.stream-radio-modes','.stream-channels',
  '.bookiniz-tabs','.shop-switch','.trophy-heading-versions','.biglwa-radio-switch',
  '.map-tabs','.map-action-tabs','.sv-module-sections','.map-action-tab','[role="tablist"]'
 ])assert.ok(sections.includes(selector),'canonical stylesheet covers '+selector);
 assert.match(modules,/data-calendar-mode="gregorian"/);
 assert.match(modules,/data-calendar-mode="geez"/);
 assert.match(modules,/data-calendar-view="month"/);
 assert.match(modules,/data-calendar-view="week"/);
 assert.match(modules,/data-calendar-view="day"/);
 assert.match(sections,/border:1px dashed/);
 assert.match(sections,/border:1px solid transparent!important/);
 assert.match(sections,/border-style:solid!important/);
 assert.match(sections,/color:var\(--biglwa-section-ink,#fffaf2\)!important/);
 assert.ok(sections.includes('.map-action-tabs')&&sections.includes('.map-action-tab'),'embedded Map tabs are covered');
 assert.doesNotMatch(sections,/aura-button-ink/,'active section labels use the light Calendar reference ink');
 assert.ok(viewCss.includes('.sv-section-choice'),'the Studio crossbar section navigator uses the shared button class');
 assert.doesNotMatch(viewCss,/\.sv-module-sections \.sv-section-choice\{[^}]*border:1px dashed/,'crossbar tabs no longer have individual dashed borders');
});
test('The canonical section stylesheet is last in every live Studio shell',()=>{
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  const canonicalPattern=/<link rel="stylesheet" href="\/studio-page-sections-20261222\.css\?v=20261227-canonical-4(?:&[^"]*)?">/g;
  const canonicalMatches=[...html.matchAll(canonicalPattern)];
  const canonical=canonicalMatches[0]?.[0]||'';
  const canonicalCount=canonicalMatches.length;
  const canonicalPosition=canonicalMatches[0]?.index??-1;
  const bodyEnd=html.lastIndexOf('</body>');
  assert.equal(canonicalCount,1,path+' has exactly one literal canonical stylesheet link');
  assert.ok(canonicalPosition>html.lastIndexOf('</script>'),path+' loads the canonical stylesheet after all scripts');
  assert.ok(canonicalPosition<bodyEnd,path+' loads the canonical stylesheet inside the document body');
  assert.ok(!html.slice(canonicalPosition+canonical.length,bodyEnd).includes('<link rel="stylesheet"'),path+' has no stylesheet links after the canonical override');
  assert.ok(html.includes('sectionCleanup=20261227-1'),path+' refreshes Studio crossbar section CSS');
  assert.ok(html.includes('tabCleanup=20261227-1'),path+' refreshes legacy tab border cleanup');
 }
});
test('Politique Daily Quote separates the quote from its original source attribution',()=>{
 assert.ok(politique.includes('politique-quote-text'));
 assert.ok(politique.includes('politique-quote-citation'));
 assert.ok(sections.includes('.politique-daily-quote'));
 assert.ok(sections.includes('.politique-quote-citation'));
});
test('All widget-entry buttons use the member Aura fill and stitched outline',()=>{
 const cta=css.slice(css.indexOf('Widget-entry controls: every card CTA'));
 assert.ok(cta.includes('.masonry :is(.arrow-btn,.card-cta)'));
 assert.ok(cta.includes('background:rgb(var(--studio-shortcut-aura-rgb'));
 assert.ok(cta.includes('border:1px dashed rgb(var(--studio-shortcut-aura-rgb'));
 assert.ok(cta.includes('studio-map-explore-action'));
});
console.log('PASS BIG LWA Veve duplicate guard, Portfolio audio, widget Aura CTAs and release asset wiring');
