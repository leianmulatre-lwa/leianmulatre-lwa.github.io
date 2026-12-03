import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8'),m=read('module-pages.js'),s=read('stream-guide.js'),css=read('stream-guide.css');
assert.doesNotMatch(s,/dockShell\.classList\.toggle\('stream-ornate-dock'/);
assert.doesNotMatch(css,/#biglwaStreamDock\.stream-ornate-dock/);
assert.match(m,/\$\{trophyWidgetCollection\(\)\}/);
assert.match(m,/stream-day\.avif/);assert.match(m,/stream-night\.avif/);
assert.match(m,/data-unlocked="false"/);assert.match(m,/trophyWidgetCatalog/);
assert.match(m,/querySelectorAll\('#studioApp \[data-widget-id\]'\)/);
console.log('PASS plain dock and locked Stream frame collection');

import vm from 'node:vm';
const progressSource=m.slice(m.indexOf('  function widgetProgressKey('),m.indexOf('  function renderTrophies('));
const storage=new Map();
const context={window:{BigLWAAccountStorage:{uid:'alice'}},localStorage:{
  getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)
},document:{querySelectorAll:()=>[]},known:new Set(['new-widget']),labels:{},trophyWidgetCatalog:[['stream','Stream']],readTrophies:()=>[],esc:String};
const load=()=>vm.runInNewContext(progressSource+';({widgetProgress,recordWidgetMilestone,trophyWidgetCollection})',context);
let api=load();
assert.equal(api.widgetProgress('stream'),0);
api.recordWidgetMilestone('stream');
assert.match(api.trophyWidgetCollection(),/1\/2 unlocked/);
api=load();
assert.equal(api.widgetProgress('stream'),1);
api.recordWidgetMilestone('new-widget');
api.recordWidgetMilestone('stream');
api.recordWidgetMilestone('stream');
assert.match(api.trophyWidgetCollection(),/2\/2 unlocked/);
assert.equal(api.widgetProgress('new-widget'),1);
context.window.BigLWAAccountStorage.uid='bob';
assert.equal(api.widgetProgress('stream'),0);
context.window.BigLWAAccountStorage.uid='';
api.recordWidgetMilestone('stream');
assert.equal(storage.size,2);
console.log('PASS widget-specific unlocks survive reload and stay scoped to their account');
