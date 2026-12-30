import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');

test('all published shells use the current curtain entry and no dormant laptop boot',()=>{
 for(const p of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const s=read(p);
  assert.match(s,/login-entry-menu-20261205\\.js/);
  assert.doesNotMatch(s,/loginLaptop|loginArchiveVideo|assets\\/login-laptop\\.png|loginBackdropCss/);
 }
 const login=read('login/index.html');
 assert.match(login,/location\\.replace/);
 assert.match(login,/https:\\/\\/biglwa\\.com\\//);
});

test('signed-out mobile cannot portal the Neck; visible authenticated Studio can',()=>{
 const s=read('studio-shortcut-aura.js');
 assert.match(s,/function studioIsVisible\\(\\)/);
 assert.match(s,/if\\(!studioIsVisible\\(\\)\\)\\{removeNeckDock\\(\\);return\\}/);
 assert.match(s,/const passed=neckAnchor\\.getBoundingClientRect\\(\\)\\.bottom<=0/);
});

test('voice and audio actions live in the profile dropdown, not the top bar',()=>{
 const menu=read('account-menu.js'),voice=read('studio-voice-capture-20261210.js'),mixer=read('profile-preview-repair.js');
 assert.match(menu,/biglwaVoiceMenuAction/);
 assert.match(menu,/data-biglwa-mixer-action/);
 assert.match(menu,/biglwa-mobile-account-action/);
 assert.match(voice,/biglwaVoiceMenuAction/);
 assert.doesNotMatch(voice,/id='biglwaHangingMic'/);
 assert.match(mixer,/function mount\\(menu,toggleButton\\)/);
 assert.match(mixer,/window\\.BigLWAAudioMixer=\\{mount,toggle,close\\}/);
 assert.doesNotMatch(mixer,/mount\\(document\\.querySelector\\('#studioApp \\.topbar'\\)\\)/);
});

test('privacy card stays compact and has only the two requested actions',()=>{
 const js=read('privacy-consent-20261123.js'),css=read('privacy-consent-20261123.css');
 assert.equal((js.match(/data-privacy-action=/g)||[]).length,2);
 assert.match(js,/The essentials keep BIG LWA running/);
 assert.match(js,/Make it more you/);
 assert.match(css,/grid-template-columns:repeat\\(2,minmax\\(0,1fr\\)\\)/);
});

test('hidden Skeleton Key releases the full widget page width and Veve icon box is normalized',()=>{
 const s=read('studio-shortcut-aura.js');
 assert.match(s,/body\\.biglwa-sidebar-hidden #studioApp \\.main\\.module-view>\\.module-workspace>\\.module-shell/);
 assert.match(s,/max-width:none!important/);
 assert.match(s,/studio-veve-mark[\\s\\S]*?width:24px!important;height:24px!important/);
});
