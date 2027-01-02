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

test('hidden or signed-out Studio never portals the mobile Neck into the public login page',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/function studioIsVisible\(\)/);
 assert.match(source,/!app\.classList\.contains\('is-active'\)/);
 assert.match(source,/document\.body\.classList\.contains\('biglwa-session-pending'\)/);
 assert.match(source,/if\(!studioIsVisible\(\)\)\{removeNeckDock\(\);return\}/);
 assert(source.indexOf('if(!studioIsVisible()){removeNeckDock();return}')<source.indexOf('const passed=neckAnchor.getBoundingClientRect().bottom<=0'));
});
test('hidden Skeleton Key releases the full Home and widget-page canvas; Veve has a normalized icon box',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/body\.biglwa-sidebar-hidden #studioApp \.main\{[\s\S]*?width:100%!important/);
 assert.match(source,/body\.biglwa-sidebar-hidden #studioApp \.main\.module-view>\.module-workspace>\.module-shell[\s\S]*?max-width:none!important/);
 assert.match(source,/studio-veve-mark[\s\S]*?width:24px!important;height:24px!important/);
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
 assert.match(inPage,/grid-template-columns:repeat\(var\(--studio-action-count,9\),minmax\(0,1fr\)\)!important/);
 assert.match(inPage,/grid-auto-flow:row!important/);
 assert.match(inPage,/margin:12px auto 0!important/);
 assert.doesNotMatch(inPage,/background:|border:|border-radius:|box-shadow:|backdrop-filter:/);
 assert.match(source,/\[data-shortcut-route\]\.is-current:not\(\.studio-veve-launcher\)/);
 assert.match(source,/\.studio-veve-launcher\.is-current\{border-width:2px!important/);
 assert.doesNotMatch(source,/neck-dock-anchor>\.hero-action-bar:not\(\.is-neck-docked\)>:is\(a,button\)\[data-shortcut-route\]\.is-current/);
});

test('mobile Neck docks above Body widgets, inherits its original skin, and returns to its anchor',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/document\.body\.append\(bar\)/);
 assert.match(source,/neckAnchor\.append\(bar\)/);
 assert.match(source,/function mirrorDockTheme\(/);
 assert.match(source,/function restoreDockTheme\(/);
 assert.match(source,/body>\.mobile-dock\.hero-action-bar\.is-neck-docked\{[\s\S]*?z-index:2147483647!important/);
 assert.match(source,/background:var\(--widget-bg,rgba\(250,247,241,\.84\)\)!important/);
 assert.match(source,/border-radius:var\(--widget-radius,16px\)!important/);
 assert.match(source,/body>\.mobile-dock\.hero-action-bar\.is-neck-docked \[data-shortcut-route\]\.is-current/);

});

test('portrait dark-mode search field matches the desktop velvet surface',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.ok(source.includes("body.night-mode '+highApp+' .topbar>.search-wrap{background:#21090f!important"));
 assert.match(source,/\.topbar>\.search-wrap #globalSearch\{background:transparent!important;background-color:transparent!important/);
 assert.match(source,/-webkit-text-fill-color:#fff5ec!important/);
});

test('portrait Skeleton Key headings and inner copy wrap inside their paper width',()=>{
 const css=read('studio-shop.css');
 assert.match(css,/Portrait Skeleton Key text must fit its own paper rail/);
 assert.match(css,/grid-template-columns:24px minmax\(0,1fr\)!important/);
 assert.match(css,/\.biglwa-skeleton-title h2\{[\s\S]*?white-space:normal!important;overflow-wrap:anywhere!important/);
 assert.match(css,/#biglwaSkeletonHub :is\(h1,h3,p,small,span,strong,a,label,summary,li,figcaption\)/);
});




test('desktop Neck stays a direct Head-to-Body grid item after the Head widget rail',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.ok(source.includes('function placeNeckAfterHead()'),'Head-to-Neck placement helper exists');
 assert.ok(source.includes("el.id==='heroWidgetRail'||el.classList?.contains('hero-widget-rail')"),'placement locates the live Head widget rail');
 assert.ok(source.includes('const target=neckAnchor?.isConnected?neckAnchor:bar;'),'desktop targets the original nav, mobile targets its measured anchor');
 assert.ok(source.includes('if(target.parentElement!==hero){'),'Neck is recovered when incorrectly nested in a Head component');
 assert.ok(source.includes('if(rail)rail.after(target);else hero.append(target);'),'recovery inserts Neck after the Head rail or at the end until the rail mounts');
 assert.ok(source.includes('rail.after(target)'),'Neck is moved immediately after the complete Head widget rail');
 assert.ok(source.includes("const portraitDock=!!window.matchMedia?.('(max-width:700px) and (orientation:portrait)').matches"),'only portrait mobile creates the wrapper');
 assert.ok(source.includes('neckAnchor.replaceWith(bar);neckAnchor=null;'),'desktop unwraps the Neck and restores the direct-child layout contract');
 assert.ok(source.includes('placeNeckAfterHead();'),'placement runs whenever the Neck dock is ensured');
 assert.match(source,/\.hero-action-bar\{[^}]*grid-column:1\/-1!important;grid-row:3!important/,'the direct Neck element owns the full-width third row');
 assert.doesNotMatch(source,/\.hero>\.neck-dock-anchor\{[^}]*grid-row:3!important/,'desktop does not position a wrapper instead of the Neck');
});


test('portrait dock styles shortcut labels without shrinking or relocating icon artwork',()=>{
 const source=read('studio-shortcut-aura.js');
 assert.match(source,/hero-shortcut-label/);
 assert.match(source,/hero-shortcut-icon/);
 assert.match(source,/flex:0 0 24px!important/);
 assert.doesNotMatch(source,/\.neck-dock-anchor[^\n]*>:is\(a,button\) span\{/);
 assert.match(source,/home\.main\.module-view/);
 assert.match(source,/margin-right:var\(--ios-right,0px\)!important/);
 assert.match(source,/bottom:0!important/);
 assert.match(source,/height:calc\(100dvh/);
});

test('public preview disables layout controls and reserves green only for applicable page navigation',()=>{
 const repair=read('profile-preview-repair.js'),ui=read('ui-coherence.js');
 assert.match(repair,/function paintPublicWidgetControls/);
 assert.match(repair,/readonlyProfilePreview\(\)/);
 assert.match(repair,/data-preview-open-route/);
 assert.match(repair,/disablePreviewControl\(yellow/);
 assert.match(repair,/disablePreviewControl\(red/);
 assert.match(ui,/publicProfileReadOnly/);
 assert.match(ui,/if\(publicProfileReadOnly\(\)\)/);
 assert.match(ui,/target\.closest\('\[data-restore-widget\]/);
});

test('double-tap widget pins have a blue marker and persist through account layouts',()=>{
 const drag=read('studio-spatial-drag-20261029.js'),ui=read('ui-coherence.js'),directory=read('firebase-directory.js');
 assert.match(drag,/recentHandleTap/);
 assert.match(drag,/sameTap/);
 assert.match(drag,/toggleWidgetPin/);
 assert.match(drag,/#2F80ED/);
 assert.match(drag,/dataset\.studioPinned='true'/);
 assert.match(ui,/pinned:\[\.\.\.app\.querySelectorAll/);
 assert.match(ui,/layout\.pinned/);
 assert.match(directory,/pinned:cleanIds\(value\.pinned\)/);
});

test('Orbit portrait preview displays four cards in a horizontally swipeable two-by-two window',()=>{
 const css=read('orbit-preview-eight-20261016.css');
 assert.match(css,/max-width:650px\) and \(orientation:portrait\)/);
 assert.match(css,/grid-auto-flow:column!important/);
 assert.match(css,/grid-template-rows:repeat\(2,116px\)!important/);
 assert.match(css,/scroll-snap-type:x mandatory!important/);
});
