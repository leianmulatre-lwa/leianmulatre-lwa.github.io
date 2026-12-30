import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');

test('Every login-capable shell removes the legacy laptop and uses one curtain entry',()=>{
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  assert(html.includes('login-entry-menu-20261205.js'),path);
  assert(!html.includes('loginLaptop')&&!html.includes('loginArchiveVideo')&&!html.includes('login-laptop')&&!html.includes('login-archive-player.js?'),path);
 }
 const entry=read('login-entry-menu-20261205.js');
 assert(entry.includes('biglwaEntryCurtain'));
 assert(entry.includes('biglwaEntryMenu'));
 assert(entry.includes("className='lwa-entry-explore'"));
});

test('/login is a lightweight alias for the canonical root entry',()=>{
 const login=read('login/index.html');
 assert(login.includes("location.replace('/'+location.search+location.hash)"));
 assert(login.includes('https://biglwa.com/'));
});
