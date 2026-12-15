import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL('./' + name, import.meta.url), 'utf8');
const sourceNames = [
  'account-boot.js', 'account-chrome.js', 'settings-photo.js',
  'studio-preview.js', 'studio-yellow-collapse-20261026.js',
  'studio-onboarding.js', 'public-profile-landing.js', 'pinterest-orbit.js',
  'module-pages.js', 'map-transport-hub-20261114.js', 'map-focused.js',
  'orbit-account-links.js', 'orbit-connections.js', 'orbit-preview-eight-20261016.js',
  'stream-guide.js', 'media-viewport.js', 'media-placeholders.js',
  'section-scroll-assistant-20261020.js', 'studio-interaction-stability.js',
  'studio-lwazi-thumbnail-20261026.js', 'orbit-space-20261114.js',
  'avatar-studio.js', 'avatar-studio-bitmoji-20261017-v3.js', 'user-search-results.js',
  'map-app.html', 'gt6-live-preview/index.html'
];
const src = Object.fromEntries(sourceNames.map((name) => [name, read(name)]));
const shellNames = ['index.html', '404.html', 'live-studio-shell.html', 'studio/index.html'];
const shells = shellNames.map(read).join('\n');
const all = Object.values(src).join('\n') + '\n' + shells;
const has = (name, needle, message) => assert.ok(src[name].includes(needle), message);

// The preview restores the established read-only public face, not a new editor.
has('account-chrome.js', "if(publicView){const name=clean(viewed?.name)||clean(viewed?.username).replace(/^@/,'')||'there';return {label:'Looking at ',value:name,key:'',asset:''};}",
  'Preview greeting names the viewed member');
has('account-chrome.js', "const greeting={label:'Good to see you,',value:clean(owner?.name)||'',key:'',asset:''};",
  'Signed-in Studio keeps its original greeting alongside newer recaps');
assert.match(src['studio-preview.js'], /if\(PREVIEW_REQUESTED\)\{\s*document\.documentElement\.classList\.add\('biglwa-preview-mode'\);\s*buildBanner\(\);/,
  'Explicit preview routes enter read-only mode before directory hydration');
has('studio-preview.js', '#biglwaSkeletonHub', 'Public preview keeps the existing Skeleton Key hub');
has('studio-preview.js', 'biglwa-public-skeleton-key', 'Preview marks the card as the read-only symbol key');
has('studio-preview.js', '#mobileCreate.studio-veve-launcher{display:none!important}',
  'Only the visitor Veve control remains in preview');
has('studio-preview.js', 'window.BigLWAUpperWidgets?.refresh?.()',
  'Upper widgets re-measure after the saved public layout and visibility settle');
assert.match(src['studio-yellow-collapse-20261026.js'], /if\(isVisitor\(\)\)\{\s+window\.BigLWAUpperWidgets\?\.applyPublic\?\..*;\s+syncUpperRail\(\);syncUpperPanel\(\);return;/,
  'Visitor preview applies the saved upper-row geometry without owner controls');
has('studio-onboarding.js', 'use preview mode to view your own public profile as others see it',
  'Tutorial names preview mode explicitly');
assert.ok(shells.includes('/studio-onboarding.js?v=20261029-pin-merged-visibility-4'),
  'All shells serve the current tutorial runtime that names preview mode');

// The old 700ms watchdog made idle public previews continuously read layout.
has('studio-preview.js', 'function scheduleEnforce(reason="refresh")',
  'Preview refresh is event/rAF driven');
has('studio-preview.js', 'cancelAnimationFrame(preview.frame)', 'Scheduled preview work is cancelable');
has('studio-preview.js', 'preview.lifecycle=new AbortController()', 'Preview listeners are removed on standDown');
has('studio-preview.js', 'function watchVisitorShortcutRail()',
  'Late hero action rail is observed for the visitor Veve shortcut');
has('studio-preview.js', "observer.observe(app,{childList:true,subtree:true})",
  'Rail watcher sees hero action-bar replacements inside the Studio workspace');
has('studio-preview.js', 'preview.railObserver?.disconnect()',
  'Rail watcher is torn down with the preview lifecycle');
assert.ok(!src['studio-preview.js'].includes('setInterval(enforce'),
  'The unconditional 700ms preview layout watchdog is gone');
has('studio-preview.js', "reasons.includes('profile')",
  'Public mirror event fires for real profile changes, not every passive tick');
has('studio-preview.js', "dispatchEvent(new CustomEvent('biglwa:public-mirror-ready'",
  'Downstream face and scoreboard consumers still receive public mirror updates');

// First-party project media is publishable, but transient browser URLs are not.
has('public-profile-landing.js', "u.protocol==='blob:'||u.protocol==='data:'",
  'Blob and data URLs are rejected before account storage or publishing');
has('public-profile-landing.js', 'if(u.origin===location.origin)return u.href;',
  'Relative first-party thumbnails resolve against the site origin');
has('public-profile-landing.js', '.biglwa-public-avatar-preview img{width:100%;height:100%;object-fit:cover}',
  'Published avatars crop to fit the portrait aperture');
has('public-profile-landing.js', "img.style.objectPosition=axis(crop.x)+'% '+axis(crop.y)+'%'",
  'Saved profilePhotoPosition applies to the published avatar');
assert.ok(shells.includes('singleavatar=20261205-1') && shells.includes('media=20261215-first-party-1'),
  'All shells request the current first-party media/crop runtime');

has('pinterest-orbit.js', 'if(!photos.length)return;',
  'Temporary Boards samples fill only the genuine empty state');
has('pinterest-orbit.js', 'gallery.dataset.count=String(photos.length);',
  'Saved Pins stand alone instead of being padded with labelled samples');
has('pinterest-orbit.js', '/boards%20temp%20thumbnail/',
  'The temporary first-party artwork path remains available for empty states');

// Planned rideshare logins are visibly planned; the map keeps its established tabs/estimates.
for (const tab of ["{id:'uber'", "{id:'lyft'", "{id:'apple'"]) {
  has('map-transport-hub-20261114.js', tab, 'Ride tab retained: ' + tab);
}
has('map-transport-hub-20261114.js', 'waymo:{name:\'Waymo\'', 'Waymo remains estimate-only');
has('map-transport-hub-20261114.js', 'BIG LWA planning estimates',
  'Fare figures stay labelled as BIG LWA estimates');
has('map-transport-hub-20261114.js', "final.target='_top'", 'Provider handoff stays explicit in the top frame');
has('map-transport-hub-20261114.js', 'No iframed third-party checkouts', 'No third-party ride iframe');
has('map-focused.js', 'Ride cost · BIG LWA model estimates', 'Map first paint keeps the honest estimate label');
has('module-pages.js', "['uber','UB','Uber','#111111']", 'Planned Uber Orbit row exists');
has('module-pages.js', "['lyft','LF','Lyft','#ea0b8c']", 'Planned Lyft Orbit row exists');
has('module-pages.js', 'data-orbit-planned-button="${k}" disabled aria-disabled="true"',
  'Planned ride buttons cannot begin OAuth');
for (const phrase of [
  'Planned provider login; server OAuth is not enabled yet.',
  'This provider is not configured for sign-in yet.',
  'A public app ID or saved profile link does not mean a connected OAuth session. No estimated fares or saved music data are requested here.'
]) {
  has('module-pages.js', phrase, 'Source-honest ride note retained: ' + phrase);
}

// Twitch begins as link-only surfacing from the curated Stream channels.
has('module-pages.js', "['twitch','TW','Twitch','#9146ff']", 'Twitch appears in Orbit');
has('module-pages.js', 'TWITCH · stream availability is determined by the creator',
  'Twitch surfacing keeps its availability disclaimer');
has('module-pages.js', 'No affiliation or live-broadcast status is implied by the creator directory.',
  'Orbit Twitch note never claims affiliation or live status');
has('orbit-account-links.js', "if(k==='twitch'&&(!['twitch.tv','www.twitch.tv'].includes(domain)||url.pathname.length<=1))continue;",
  'Saved Twitch links accept only twitch.tv channel paths');
has('orbit-connections.js', 'twitch: ["twitch.tv", "www.twitch.tv"]', 'Public Twitch host allowlist is scoped');
has('orbit-preview-eight-20261016.js', "['twitch','TW','Twitch']", 'Public Orbit planet includes Twitch');
has('orbit-preview-eight-20261016.js', "twitch:['twitch.tv','www.twitch.tv']",
  'Public Orbit planet uses the same host allowlist');
has('stream-guide.js', 'TWITCH · LIVE UNVERIFIED', 'Curated Stream channels stay unverified');
has('stream-guide.js', 'TWITCH · stream availability is determined by the creator',
  'Stream player stays source-honest');
assert.ok(!src['module-pages.js'].includes('twitch.tv/embed'), 'Twitch is never embedded as a third-party host');

// Desktop scroll work stays conservative: passive listeners and coalesced rAF work.
has('media-viewport.js', "win.addEventListener('scroll', schedule, { capture: true, passive: true })",
  'Video visibility scroll listener is passive');
has('studio-interaction-stability.js', '},{capture:true,passive:true});',
  'Tooltip repositioning scroll listener is passive');
has('section-scroll-assistant.js'.replace('.js', '-20261020.js'), 'const wait=Math.max(0,120-(now-last));',
  'Section assistant throttles layout work');
has('orbit-space-20261114.js', "window.addEventListener('scroll',wake,{passive:true,capture:true})",
  'Orbit scroll listener stays passive and reuses the existing rAF wake');
has('orbit-space-20261114.js', 'if(frame||reduced?.matches||document.hidden)return;',
  'Orbit wake keeps its single-frame guard');
has('studio-lwazi-thumbnail-20261026.js', 'if(rafId||!viewport.isConnected)return;',
  'Lwazi carousel sleeps instead of spinning while idle');
has('media-placeholders.js', 'const pending=new Set();let frame=0;',
  'Media placeholder observer coalesces mutations');
has('user-search-results.js', 'function scheduleFit(){', 'Search geometry reads are rAF-coalesced');
has('user-search-results.js', 'var installFrame=0;', 'Search button installation is rAF-coalesced');
for (const file of ['avatar-studio.js', 'avatar-studio-bitmoji-20261017-v3.js']) {
  has(file, 'obs.observe(app,{subtree:true,childList:true});',
    file + ' watches Studio instead of the whole body');
}

// Do not lose the settled 20261118 fixes while restoring these interactions.
for (const needle of [
  'map-lwa-discovery-20261114.js?v=20261114-inapp-desk-v2',
  'map-lwa-discovery-20261114.css?v=20261114-public-neighborhood-v1',
  'map-transport-hub-20261114.js?v=20261118-ride-estimates-v1',
  'map-transport-hub-20261114.css?v=20261118-ride-estimates-v1',
  'module-pages.js?v=20261118-map-live-guide',
  '&calendar=20261116-events-news',
  'crushpreview=20261118-1',
  'scoreboard=20261118-1',
  'gt6=20261118-1',
  '&font=20261118-2',
  '&read=20261118-1',
  'watch gt6 lives with people online'
]) {
  assert.ok(all.includes(needle), 'Preserved deployed contract: ' + needle);
}
for (const token of [
  'event=20261215-event-driven-1', 'media=20261215-first-party-1',
  'perf=20261215-scroll-1', 'perf=20261215-observer-1',
  'perf=20261215-idle-1', 'perf=20261215-layout-1',
  'preview=20261215-geometry-1',
  'orbit=20261215-twitch-1', 'orbit=20261215-planned-twitch-1'
]) {
  assert.ok(shells.includes(token), 'Cache-bust token present in shells: ' + token);
}
for (const token of ['greeting=20261215-1', 'twitch=20261215-1']) {
  assert.ok(all.includes(token), 'Cache-bust token present in runtime imports: ' + token);
}

console.log('PASS 20261215 preview, first-party media, planned rideshare, Twitch and scroll contracts.');
