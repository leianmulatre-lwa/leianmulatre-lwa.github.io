import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const preview=read('studio-preview.js'),accountMenu=read('account-menu.js');
const avatar=read('avatar-studio-bitmoji-20261017-v3.js');
const chrome=read('account-chrome.js'),publicPage=read('public-profile-landing.js');
const curtain=read('studio-loading-consistency-20261026.css');
assert.match(chrome,/welcome\._biglwaSearchRecapSource/,'Search recap uses its own source icon instead of reusing the profile chip');
assert.match(chrome,/icon\.textContent='•••'/,'Profile chip shows the three-dot affordance, not the recap source symbol');
assert.match(chrome,/paintSearchRecap\(model,!!uid&&!publicView,searchIcon\)/,'Source recap remains in the search field');

assert.match(preview,/mineUsername===username\.toLowerCase\(\)&&!PREVIEW_REQUESTED/,
 'Self profile can explicitly enter the real visitor preview');
assert.match(preview,/location\.pathname\+location\.search!==preview\.path/,
 'Preview link query is not erased during forced page routing');
assert.match(preview,/biglwa-owner-self-preview/,'Only self-preview keeps account dropdown enabled');
assert.match(avatar,/publishStudioAvatar\(f,uid,state\.avatar\)/,
 'Saving a real Avatar also publishes an owner-matched public reference');
assert.match(avatar,/publishStudioAvatar\(f,user\.uid,state\.avatar,snap\)/,
 'Existing saved Avatars are backfilled for public profiles');
assert.match(chrome,/renderJournalCoverInitial\(who\.uid \? realName/,'Journal initial uses display name');
assert.match(publicPage,/Avatar not shared/,'Missing character never falls back to an initial');
assert.match(publicPage,/publicGuestEntriesVisibility/,'Only explicitly published Guest Check notes can be public');
assert.match(curtain,/--lwa-loading-hero-height:clamp\(275px,43vh,355px\)/,
 'Top curtain is fixed-height, not stretched to feed');

const dom=new JSDOM('<!doctype html><html><head></head><body>'+
 '<div id="studioApp"><div class="topbar"><div class="account-right">'+
 '<button id="profileMenuBtn"><span class="mini-avatar">L</span><span class="welcome">Account</span></button>'+
 '<button id="studioNotificationsBtn"><img class="visitor-mail-icon" src="/assets/mail-symbol.svg" alt=""></button>'+
 '<button id="studioSignOut"><img class="studio-logout-icon" src="/assets/logout-symbol.svg" alt=""></button>'+
 '</div></div><section id="connect"><span class="card-icon"><img src="/assets/connect-symbol.svg" alt=""></span></section></div>'+
 '<dialog id="studioLogsDialog"></dialog></body></html>',
 {url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,d=w.document;
w.__biglwaIdentity={uid:'owner-1',username:'leian',name:'Leian'};
let signedOut=0;
d.getElementById('studioSignOut').addEventListener('click',()=>signedOut++);
d.getElementById('studioNotificationsBtn').addEventListener('click',()=>d.getElementById('studioLogsDialog').setAttribute('open',''));
w.eval(accountMenu);
d.dispatchEvent(new w.Event('DOMContentLoaded'));
await new Promise(res=>setTimeout(res,80));
const dots=d.getElementById('biglwaAccountActionDots');
const menu=d.getElementById('biglwaAccountMenu');
assert.ok(dots&&menu,'Account menu and color dots actually mount');
assert.ok((d.getElementById('profileMenuBtn').compareDocumentPosition(dots) & 4)!==0,
 'Profile avatar/greeting comes before green/yellow/red account dots');
assert.match(d.getElementById('biglwa-account-dots-style').textContent,/gap:9px/,
 'Colored account dots have slightly more breathing room');
assert.match(d.getElementById('biglwa-account-menu-style').textContent,/\.welcome\{[^}]*top:0/,'Compact greeting stays vertically centered beside avatar');
assert.match(d.getElementById('biglwa-account-dots-style').textContent,/place-items:center!important/,'The green Add Friends symbol is centered without altering it');
assert.match(d.getElementById('biglwa-account-dots-style').textContent,/\[data-biglwa-open-connect\] img[^}]*width:12px/,
 'Connect icon itself is smaller without changing the button symbol');
assert.equal(dots.querySelectorAll('button:not(#biglwaRecapButton)').length,3,'Exactly green/yellow/red account actions');
assert.ok(dots.querySelector('[data-biglwa-open-connect]'));
const connectIcon=dots.querySelector('[data-biglwa-open-connect] svg');assert.ok(connectIcon?.querySelector('path'),'Connect uses a self-contained vector instead of a missing asset');assert.equal(connectIcon.querySelector('path').getAttribute('fill'),'none');const recapButton=dots.querySelector('#biglwaRecapButton');assert.equal(recapButton.nextElementSibling,dots.querySelector('[data-biglwa-open-connect]'),'Recap is directly before the green action');
let openedConnect=0;
w.openBIGLWAModule=module=>{if(module==='connect')openedConnect++};
dots.querySelector('[data-biglwa-open-connect]').click();
assert.equal(openedConnect,1,'Green Connect button routes to people without leaving the account');
assert.equal(signedOut,0,'Opening Connect does not sign the member out');
assert.equal(dots.querySelector('#studioNotificationsBtn'),d.getElementById('studioNotificationsBtn'),'The original Logs/mail button is MOVED, not duplicated');
assert.equal(dots.querySelector('#studioSignOut'),d.getElementById('studioSignOut'),'Original logout button and listener preserved');
assert.equal(d.querySelectorAll('#studioNotificationsBtn').length,1,'Exactly ONE native mail/logs button');
assert.equal(dots.querySelector('[data-biglwa-logs]'),null,'Broken replacement Logs control removed');
assert.match(d.getElementById('biglwa-account-dots-style').textContent,/width:26px!important/,'Buttons shrunk to 26px');
d.getElementById('profileMenuBtn').click();
assert.equal(menu.hidden,false,'Dropdown opens');
d.getElementById('profileMenuBtn').querySelector('.welcome').dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1}));
assert.equal(menu.hidden,true,'Tap on recap closes the account dropdown');
d.getElementById('profileMenuBtn').querySelector('.welcome').dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1}));
assert.equal(menu.hidden,false,'Tap on recap opens the dropdown just like the avatar');
const welcome=d.getElementById('profileMenuBtn').querySelector('.welcome');Object.assign(welcome.dataset,{recapTitle:'A law update',recapSource:'Politique',recapUrl:'https://example.org/article'});recapButton.hidden=false;recapButton.click();recapButton.click();assert.equal(menu.querySelector('.biglwa-recap-detail strong').textContent,'A law update');assert.equal(menu.querySelector('.biglwa-recap-detail a').href,'https://example.org/article');
assert.equal(d.getElementById('biglwaMenuPreview').getAttribute('href'),'/leian?preview=1',
 'Preview option navigates to actual owner public profile');
dots.querySelector('#studioSignOut').click();
assert.equal(signedOut,1,'Red logout runs the ORIGINAL authenticated sign-out action');
dots.querySelector('#studioNotificationsBtn').click();
assert.equal(d.getElementById('studioLogsDialog').open,true,'Yellow original mail/Logs button opens the REAL Logs dialog');
d.documentElement.classList.add('biglwa-preview-mode','biglwa-owner-self-preview');
await new Promise(resolve=>setTimeout(resolve,0));
d.getElementById('profileMenuBtn').click();
assert.notEqual(d.getElementById('profileMenuBtn').getAttribute('aria-disabled'),'true',
 'Account menu works during self-preview');
assert.equal(d.getElementById('biglwaMenuPreview').textContent,'Return to profile',
 'Preview action becomes Return to profile when owner preview starts');
assert.equal(d.getElementById('biglwaMenuPreview').getAttribute('href'),'/studio',
 'Return action points back to editable Studio');
d.documentElement.classList.remove('biglwa-owner-self-preview','biglwa-preview-mode');
await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(d.getElementById('biglwaMenuPreview').textContent,'Preview my profile',
 'Preview action switches back when visitor mode ends');
dom.window.close();

// Real preview module in a browser-like document: account identity can arrive
// AFTER the public profile. The banner must not wait for authentication, and
// the Return-to-profile state must recognize the UID when it arrives.
const previewDom=new JSDOM('<!doctype html><html><head></head><body>'+
 '<div id="studioApp"><div class="profile-card"><div class="profile-display-name"></div><div class="profile-name-line"><h1></h1></div><div class="profile-copy"><div class="real-rank"><strong></strong></div></div><div class="stats"></div></div>'+
 '<div class="aura-card"><p></p></div></div><section id="loginPage"></section></body></html>',
 {url:'https://biglwa.com/leian?preview=1',runScripts:'outside-only',pretendToBeVisual:true});
const pw=previewDom.window,pd=pw.document;
pw.__fakeIdentity=null;
pw.BigLWAUserDirectory={
 loadProfile:async()=>({profile:{username:'leian'}}),
 loadPublicProfile:async()=>({uid:'owner-1',username:'leian',name:'Leian',accountVisibility:'public'})
};
const esmStub=[
 'const identity=()=>window.__fakeIdentity;',
 'const onIdentityChange=fn=>{window.__fireIdentity=fn};',
 'const showPreviewIdentity=()=>{};',
 'const clearPreviewIdentity=()=>{};'
].join('\n');
pw.eval(esmStub+'\n'+preview.replace(/^import [^\n]+\n/gm,''));
pd.dispatchEvent(new pw.Event('DOMContentLoaded'));
await new Promise(resolve=>setTimeout(resolve,100));
assert.ok(pd.getElementById('biglwaPreviewBanner'),'The visitor preview notice is mounted even before identity exists');
assert.equal(pd.body.firstElementChild.id,'biglwaPreviewBanner','Preview banner is above the Studio content');
assert.ok(pd.documentElement.classList.contains('biglwa-preview-mode'),'Visitor projection is active');
assert.equal(pd.documentElement.classList.contains('biglwa-owner-self-preview'),false,'No owner assumption before UID is verified');
pw.__fakeIdentity={uid:'different-uid',username:'leian'};
pw.__fireIdentity();
assert.equal(pd.documentElement.classList.contains('biglwa-owner-self-preview'),false,'An unrelated UID cannot unlock owner preview controls');
assert([...pd.querySelectorAll('#biglwaPreviewBanner [data-preview-guest]')].every(el=>el.hidden),'Signed-in visitors have no account creation or sign-in prompts');
assert(!pd.querySelector('#biglwaPreviewBanner [data-preview-leave]').hidden,'Signed-in visitors retain the close control');
pw.__fakeIdentity=null;pw.__fireIdentity();assert([...pd.querySelectorAll('#biglwaPreviewBanner [data-preview-guest]')].every(el=>!el.hidden),'Guest controls return after identity clears');
pw.__fakeIdentity={uid:'owner-1',username:'leian'};
pw.__fireIdentity();
assert.equal(pd.documentElement.classList.contains('biglwa-owner-self-preview'),true,'Late verified UID enables owner-return state');
pw.BigLWAStudioPreview.standDown();
previewDom.window.close();
console.log('PASS owner preview routing, delayed UID hydration, visible top bar and Return to profile menu state.');

