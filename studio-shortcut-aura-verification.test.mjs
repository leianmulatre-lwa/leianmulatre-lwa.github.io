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
