import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8'),m=read('module-pages.js'),s=read('stream-guide.js'),css=read('stream-guide.css');
assert.doesNotMatch(s,/dockShell\.classList\.toggle\('stream-ornate-dock'/);
assert.doesNotMatch(css,/#biglwaStreamDock\.stream-ornate-dock/);
assert.match(m,/\$\{trophyWidgetCollection\(\)\}/);
assert.doesNotMatch(m,/stream-(?:day|night)\.avif|Day frame|Night frame/);
assert.doesNotMatch(s,/stream-(?:day|night)\.avif|stream-ornate-dock/);
assert.doesNotMatch(read('studio-shop.js'),/Day frame|Night frame|assets\/stream\/stream-/);
assert.doesNotMatch(read('profile-preview-repair.js'),/stream-(?:day|night)\.avif/);
assert.match(m,/data-unlocked="false"/);assert.match(m,/trophyWidgetCatalog/);
assert.match(m,/querySelectorAll\('#studioApp \[data-widget-id\]'\)/);
console.log('PASS plain dock and temporarily retired Stream frames');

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
assert.match(api.trophyWidgetCollection(),/Stream first star/);
assert.doesNotMatch(api.trophyWidgetCollection(),/Day frame|Night frame/);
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
