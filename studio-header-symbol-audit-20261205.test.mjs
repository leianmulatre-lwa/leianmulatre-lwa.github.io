import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('all sidebar recovery collection calls use the multi-element selector',()=>{
 const src=read('ui-coherence.js');
 for(const [a,b] of [["const currentHeroLinks=queryAll('a',bar).filter","hero links"],["queryAll('[data-widget-id].widget-is-docked,[data-widget-id].widget-is-minimized',app).forEach","restore widgets"],["actual=dock?queryAll('[data-sidebar-route-row]',dock).map","dock rows"]])assert(src.includes(a),b);
 assert.doesNotMatch(src,/\$('a',bar)\.filter/);
 const gather=new Function('$','queryAll','bar',"return "+src.match(/const currentHeroLinks=(.*);/)[1]);
 assert.equal(gather(()=>{throw Error('single selector used for list')},()=>[{id:'a'},{id:'mobileCreate'}],{}).length,1);
});

test('Skeleton Key mounts its symbol legend immediately and refreshes after hydration',()=>{
 const src=read('studio-onboarding.js');
 assert.match(src,/card\.appendChild\(hub\);\s*renderSymbolKey/);
 assert.match(src,/biglwa:widget-symbols-ready/);
 for(const key of ['aura','avatar','music','guest-check','scoreboard','camera','tools','stream','room','closet'])assert(src.includes("key:'"+key+"'"),key);
 assert.match(src,/img\.addEventListener\('error',fallback/);
 assert.match(src,/tour-symbol-mark :is\(img,svg\).*display:block!important/);
});
test('full-width stitch has a dedicated two-pixel bottom lane and searchable input',()=>{
 const css=read('studio-header-gutters-20261029.css');
 assert.match(css,/left:4px!important;right:4px!important;top:auto!important;bottom:1px!important/);
 assert.match(css,/width:auto!important;height:2px!important/);
 assert.match(css,/profile-avatar\{width:36px!important;height:36px!important/);
 assert.match(css,/search-wrap\{[\s\S]*?background:#21090f!important/);
 assert.match(read('studio-myfeed-filmstrip-20261029.css'),/--lwa-velvet-maroon:#25060c/);
});

test('public profile layout applies saved widget pins with the multi-element selector',()=>{
 const src=read('ui-coherence.js');
 const start=src.indexOf('  function applyRemoteLayout(layout){');
 const end=src.indexOf('\n  function applyRemoteCustomization',start);
 assert(start>=0&&end>start,'Remote layout application is available for the public Studio');
 const widget={dataset:{widgetId:'notes'},classList:{contains:()=>false,toggle(){},remove(){}},style:{removeProperty(){}}};
 const app={querySelectorAll:selector=>selector==='[data-widget-id]'?[widget]:[]};
 const $=selector=>selector==='#studioApp'?app:null;
 const queryAll=selector=>selector==='[data-widget-id]'?[widget]:[];
 const create=new Function('$','queryAll','window','Event','syncPrimaryWidgetDock',src.slice(start,end)+';return applyRemoteLayout;');
 const apply=create($,queryAll,{dispatchEvent(){}},class{constructor(type){this.type=type}},()=>{});
 assert.doesNotThrow(()=>apply({pinned:['notes']}),'Public preview must not fall back to the unavailable Studio screen');
 assert.equal(widget.dataset.studioPinned,'true','Published widget pins hydrate into the read-only profile view');
 assert.match(src,/queryAll\('\[data-widget-id\]',app\)\.forEach\(widget=>\{if\(pinned\.has\(widget\.dataset\.widgetId\)\)/,'Pin hydration uses the all-elements helper');
 assert.doesNotMatch(src,/\$\('\[data-widget-id\]',app\)\.forEach/,'A single-element query must not be used as a collection');
});

