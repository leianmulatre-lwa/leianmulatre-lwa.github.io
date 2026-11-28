import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');test('optional finishes preserve default and combine shadow depth',()=>{const a=read('studio-appearance.js');new vm.Script(a);assert.match(a,/FINISHES=\['classic','liquid','frosted','frutiger','block'\]/);assert.match(a,/value="0" aria-label="Widget shadow depth"/);assert.match(a,/var\(--widget-finish-shadow,inset/);assert.match(a,/widgetFinish:'finish',widgetDepth:'depth'/);assert.match(read('firebase-directory.js'),/widgetFinish:/);assert.match(read('studio-preview.js'),/finish:mirror.widgetFinish/)});test('Lounge culture fallback never emits UN calendar items or fake rankings',async()=>{const win={};vm.runInNewContext(read('room-discovery-signals-20261114.js'),{window:win,document:{documentElement:{classList:{contains:()=>false}}},fetch:async()=>{throw Error('offline')},Date,Intl,encodeURIComponent});const items=await win.BigLWARoomSignals.load();assert.equal(items.length,4);assert.ok(items.every(x=>x.kind==='Culture spotlight'));assert.match(read('module-pages.js'),/lounge-ad-space/);assert.match(read('booth-room-20261114.css'),/lounge-topic-title/)});

test('Booth and Stream receive Widget and Aura finish changes',()=>{
 const a=read('studio-appearance.js');
 assert.match(a,/WIDGET_SELECTOR='[^']*\.masonry \.card:not\(\.manifesto-card\)/);
 const start=a.indexOf('/* Opt-in finishes.'),end=a.indexOf('#studioApp .widget-shadow-direction');
 const finishes=a.slice(start,end);
 assert(!finishes.includes(':not(#camera)'),'Booth is no longer excluded from finishes');
 assert(!finishes.includes(':not(#stream)'),'Stream is no longer excluded from finishes');
 assert.match(finishes,/:not\(#orbit\)/,'The bespoke Orbit shell stays excluded');
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  assert.match(read(path),/studio-appearance\.js\?[^"']*widgetassign=20261128-1/,path+' serves assigned widget UI');
 }
});
