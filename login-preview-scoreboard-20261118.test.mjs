import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');

test('Current login-capable shells use the curtain entry rather than the retired mock browser',()=>{
 const entry=read('login-entry-menu-20261205.js');
 assert(entry.includes('biglwaEntryMenu'));
 assert(entry.includes('biglwaEntryScene'));
 assert(entry.includes('data-entry="studio"'));
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  assert(html.includes('login-entry-menu-20261205.js'),path);
  assert(!html.includes('login-archive-player.js?')&&!html.includes('loginArchiveVideo')&&!html.includes('loginLaptop')&&!html.includes('login-laptop'),path);
 }
 assert(read('index.html').includes('studio-preview-discord-20261115.js'));
});

test('Public Explore links belong to the curtain landing, not an obsolete laptop preview',()=>{
 const entry=read('login-entry-menu-20261205.js');
 assert(entry.includes("className='lwa-entry-explore'"));
 for(const slug of ['discover','online-games','fare-checker','live-shows','free-knowledge','free-tools']){
  assert(entry.includes('href="/'+slug+'/'),slug);
 }
 assert(entry.includes("#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-explore{display:none!important}"));
});
