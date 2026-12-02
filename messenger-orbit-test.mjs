import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const root=new URL('./',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const pages=read('module-pages.js');
const messenger=pages.slice(pages.indexOf('/* BIG LWA Messenger readiness panel.'));
const adjust=read('studio-media-adjust-20261027.js');
const shells=['index.html','404.html','live-studio-shell.html','studio/index.html'].map(read);

test('Messenger panel is a read-only Orbit inventory',()=>{
 assert.ok(messenger.length>1000,'Messenger panel is bundled with the Orbit module');
 assert.match(messenger,/Messenger readiness/);
 assert.match(messenger,/starts no login and sends no message/);
 for(const id of ['instagram','tiktok','snapchat','whatsapp'])assert.ok(messenger.includes("id:'"+id+"'"),id+' package is tracked');
 assert.ok(!/\bfetch\s*\(/.test(messenger),'panel makes no network calls');
 assert.ok(!/Authorization/.test(messenger),'panel carries no bearer token');
 assert.ok(!/iframe/.test(messenger),'panel embeds no provider HTML');
 assert.ok(!/client_secret|app_secret|access_token/.test(messenger),'panel contains no secret names');
 assert.match(messenger,/Manage in Orbit/);
});

test('Orbit mounts the panel and exposes WhatsApp as a link-only destination',()=>{
 assert.match(pages,/id="biglwaMessengerPackages"/);
 assert.match(pages,/\['whatsapp','WA','WhatsApp','#25d366'\]/);
 assert.match(pages,/PLANETARY_APPS/);
});

test('the bundled panel adds no extra shell script',()=>{
 for(const shell of shells){
  assert.ok(!shell.includes('/messenger-orbit.js'),'no duplicate network request for Messenger');
  assert.match(shell,/framedimport=20261130-1/);
 }
});

test('generic image inputs no longer get an injected framed-import button',()=>{
 assert.ok(!adjust.includes('Import framed image'),'global button text is gone');
 assert.ok(!adjust.includes('addFrameOption'),'global file-input scan is gone');
 assert.match(adjust,/BIGLWAMediaAdjust=\{open,parsePosition,positionString,framedFile\}/);
});
