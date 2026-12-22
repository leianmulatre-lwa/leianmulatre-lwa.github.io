import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');

test('shortcut Aura follows the active shortcut and leaves Veve stitched',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/data-shortcut-route/);
 assert.match(source,/data-module-key/);
 assert.match(source,/\.studio-veve-launcher/);
 assert.match(source,/border:1px dashed/);
 assert.match(source,/--studio-shortcut-aura-rgb/);
 assert.match(source,/biglwa:module-open/);
 assert.match(source,/is-current/);
});

test('verification readiness is private and fail-closed until providers exist',()=>{
 const source=read('verification-readiness.js');
 assert.match(source,/state:'not_configured'/);
 assert.match(source,/providerConfigured:false/);
 assert.match(source,/canDisplayVerifiedBadge:\(\)=>false/);
 assert.match(source,/No approved verification provider is connected yet/);
 assert.doesNotMatch(source,/getUserMedia|type=['"]file['"]|upload/i);
 assert.match(read('verification/PROVIDER-INTEGRATION.md'),/server-side/);
 assert.match(read('verification/PROVIDER-INTEGRATION.md'),/identity-document images/i);
});

test('portrait mobile docks Neck shortcuts only after the original bar scrolls away',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.ok(source.includes('neck-dock-anchor'));
 assert.ok(source.includes('getBoundingClientRect().bottom<=0'));
 assert.ok(source.includes('is-neck-docked'));
 assert.ok(source.includes('grid-template-columns:42px minmax(0,1fr) 32px 38px'));
 assert.ok(source.includes('position:fixed!important'));
});
test('portrait content has side gutters and a full-height scrollable Skeleton Key',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.ok(source.includes('padding-left:8px!important;padding-right:8px!important'));
 assert.ok(source.includes('manifesto-card.is-skeleton-open'));
 assert.ok(source.includes('100dvh'));
 assert.ok(source.includes('overflow-y:auto!important'));
});

test('portrait search keeps the Lwazi stitch ring centered at the actual control size',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/border-radius:999px!important;transform:none!important;translate:none!important;z-index:12!important;overflow:visible!important/);
 assert.match(source,/\.bl-lwazi-stitch\{position:relative!important;width:30px!important;height:30px!important/);
 assert.match(source,/\.bl-lwazi-ring\{inset:0!important;width:30px!important;height:30px!important/);
 assert.match(source,/\.bl-lwazi-ring\{width:26px!important;height:26px!important/);
 assert.doesNotMatch(source,/border-radius:13px!important/);
});

test('portrait Neck preserves its original surface, fits all shortcuts in one row, and clears the Head',()=>{
 const source=read('studio-shortcut-aura.js');
 const inPage=source.slice(source.indexOf('.neck-dock-anchor>.hero-action-bar:not(.is-neck-docked){'),source.indexOf('.neck-dock-anchor>.hero-action-bar.is-neck-docked{'));
 assert.match(inPage,/grid-template-columns:repeat\\(var\\(--studio-action-count,9\\),minmax\\(0,1fr\\)\\)!important/);
 assert.match(inPage,/grid-auto-flow:row!important/);
 assert.match(inPage,/margin:12px auto 0!important/);
 assert.doesNotMatch(inPage,/background:|border:|border-radius:|box-shadow:|backdrop-filter:/);
 assert.match(source,/\\[data-shortcut-route\\]\\.is-current:not\\(\\.studio-veve-launcher\\)/);
 assert.match(source,/\\.studio-veve-launcher\\.is-current\\{border-width:2px!important/);
 assert.doesNotMatch(source,/neck-dock-anchor>\\.hero-action-bar:not\\(\\.is-neck-docked\\)>:is\\(a,button\\)\\[data-shortcut-route\\]\\.is-current/);
});
