import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');

test('all published shells use the current curtain entry and no dormant laptop boot',()=>{
 for(const p of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const s=read(p);
  assert(s.includes('login-entry-menu-20261205.js'),p+' loads the shared curtain entry');
  assert(!s.includes('loginLaptop')&&!s.includes('loginArchiveVideo')&&!s.includes('assets/login-laptop.png')&&!s.includes('login-archive-player.js?'),p+' has no legacy login runtime');
 }
 const entry=read('login-entry-menu-20261205.js');
 assert(entry.includes('biglwaEntryCurtain'));
 assert(entry.includes("className='lwa-entry-explore'"));
 const login=read('login/index.html');
 assert(login.includes("location.replace('/'+location.search+location.hash)"));
 assert(login.includes('https://biglwa.com/'));
 const brand=read('brand-policy.css');
 assert(!brand.includes('.login-laptop'));
 assert(!brand.includes('.login-screen-video'));
 assert(!brand.includes('.login-explore-links'));
});

test('signed-out mobile cannot portal the Neck; visible authenticated Studio can',()=>{
 const s=read('studio-shortcut-aura.js');
 assert(s.includes('function studioIsVisible()'));
 assert(s.includes("!app.classList.contains('is-active')"));
 assert(s.includes("document.body.classList.contains('biglwa-session-pending')"));
 assert(s.includes("if(!studioIsVisible()){removeNeckDock();return}"));
 assert(s.includes("const passed=neckAnchor.getBoundingClientRect().bottom<=0"));
});

test('voice and audio actions live in the profile dropdown, not the top bar',()=>{
 const menu=read('account-menu.js'),voice=read('studio-voice-capture-20261210.js'),mixer=read('profile-preview-repair.js');
 assert(menu.includes('biglwaVoiceMenuAction'));
 assert(menu.includes('data-biglwa-mixer-action'));
 assert(menu.includes('biglwa-mobile-account-action'));
 assert(voice.includes("q('#biglwaVoiceMenuAction')"));
 assert(voice.includes("q('#biglwaHangingMic')?.remove()"));
 assert(!voice.includes("b.id='biglwaHangingMic'"));
 assert(mixer.includes('function mount(menu,toggleButton)'));
 assert(mixer.includes('window.BigLWAAudioMixer={mount,toggle,close}'));
 assert(!mixer.includes("mount(document.querySelector('#studioApp .topbar'))"));
});

test('privacy card stays compact and has only the two requested actions',()=>{
 const js=read('privacy-consent-20261123.js'),css=read('privacy-consent-20261123.css');
 assert.equal((js.match(/<button type="button" data-privacy-action=/g)||[]).length,2);
 assert(js.includes('The essentials keep BIG LWA running'));
 assert(js.includes('Make it more you'));
 assert(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
});

test('hidden Skeleton Key releases the full widget page width and Veve icon box is normalized',()=>{
 const s=read('studio-shortcut-aura.js');
 assert(s.includes('body.biglwa-sidebar-hidden #studioApp .main.module-view>.module-workspace>.module-shell'));
 assert(s.includes('max-width:none!important'));
 assert(s.includes('studio-veve-mark .studio-veve-mark')||s.includes('.studio-veve-mark'));
 assert(s.includes('width:24px!important;height:24px!important'));
});
