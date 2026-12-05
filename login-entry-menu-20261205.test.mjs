import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('existing login shell has exactly three entries and preserves the credential form',()=>{
 const dom=new JSDOM('<!doctype html><html><body><section id="loginPage" class="login-page is-active"><div class="login-shell"><div class="login-stage">old laptop</div><div class="login-panel-wrap"><form id="loginCard"><input id="loginEmail"><input id="loginPassword"></form></div></div></section><section id="studioApp"></section></body></html>',{url:'https://biglwa.com/studio/',runScripts:'outside-only',pretendToBeVisual:true});
 try{
  const w=dom.window,d=w.document,page=d.getElementById('loginPage'),form=d.getElementById('loginCard');
  w.eval(read('login-entry-menu-20261205.js'));
  const entries=[...d.querySelectorAll('#biglwaEntryMenu [data-entry]')];
  assert.deepEqual(entries.map(n=>n.textContent),['Studio','femsculin','About']);
  assert.equal(d.getElementById('loginCard'),form);
  assert(!page.classList.contains('lwa-entry-auth'));
  entries[1].click();assert.equal(page.dataset.entryScene,'femsculin');assert.match(d.getElementById('biglwaEntryScene').textContent,/magazine coming soon/);
  entries[0].click();assert(page.classList.contains('lwa-entry-auth'));
  d.getElementById('biglwaEntryBack').click();assert(!page.classList.contains('lwa-entry-auth'));assert.equal(page.dataset.entryScene,'curtain');
  assert.equal(d.getElementById('loginCard'),form);
 }finally{dom.window.close()}
});
test('all deployed shells load one shared entry implementation and live background is gated to public profile',()=>{
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const s=read(file);assert.equal(s.split('/login-entry-menu-20261205.js?v=2').length-1,1,file);
  assert(!s.includes('/login-archive-player.js?'),file);
 }
 const s=read('login-entry-menu-20261205.js');
 assert.match(s,/\/leian\?preview=1&entryBackdrop=1/);
 assert.match(s,/__biglwaViewedProfile/);assert.match(s,/biglwa-preview-private/);
 assert.match(s,/biglwa-startup-protected/);assert.match(s,/window\.top!==window\.self/);
});
