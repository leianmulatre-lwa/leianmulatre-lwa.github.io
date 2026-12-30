import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');

test('public discovery links are available from the current curtain entry, without restoring the retired laptop',()=>{
 const entry=read('login-entry-menu-20261205.js');
 assert.match(entry,/className='lwa-entry-explore'/);
 assert.match(entry,/aria-label','Explore BIG LWA'/);
 for(const slug of ['discover','online-games','fare-checker','live-shows','free-knowledge','free-tools']){
  assert(entry.includes('href="/'+slug+'/"'),'current entry links '+slug);
 }
 assert.match(entry,/#loginPage\.lwa-entry\.lwa-entry-auth #biglwaEntryMenu \.lwa-entry-explore\{display:none!important\}/);
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  assert.doesNotMatch(html,/loginLaptop|loginArchiveVideo|assets\/login-laptop\.png|loginBackdropCss/);
  assert.doesNotMatch(html,/login-archive-player\.js\?/);
 }
});
