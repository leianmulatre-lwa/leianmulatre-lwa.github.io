import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const layout=read('ui-coherence.js'),veve=read('veve.js'),
  settings=read('settings/index.html'),cache=read('settings-cache.js'),home=read('index.html'),
  directDrag=read('studio-experience.js'),avatar=read('avatar-studio.js');
for(const [path,source] of [['ui-coherence.js',layout],['veve.js',veve],['settings-cache.js',cache]]){
  assert.doesNotThrow(()=>new Script(source,{filename:path}),path+' should parse');
}
const checks=[
 ['Account scoped storage',layout.includes('biglwaStudioLayoutV4:')&&layout.includes('scopedLayoutKey()')],
 ['Persist exact DOM order',layout.includes('order:realDomOrder(app)')],
 ['Remote timestamp conflict guard',layout.includes('localTime>=remoteTime&&local?local:remoteLayout')],
 ['No startup layout writes',layout.includes('Never save during startup or on periodic run()')],
 ['Empty docks do not abort layout hydration',layout.includes("const $$=(s,r=document)=>[...r.querySelectorAll(s)]")&&layout.includes("$$('[data-widget-id].widget-is-docked,[data-widget-id].widget-is-minimized',app).forEach")],
 ['Cloud-backed saves',layout.includes('saveCustomizations({layout:item.mobile?{mobile:snapshot}:snapshot})')],
 ['Politc and Tools default priority',layout.includes("['politc','politic','tools','calendar'")],
 ['Assistive keyboard reorder',layout.includes('Alt+ArrowLeft')&&layout.includes('event.altKey')],
 ['Accessible move announcement',layout.includes("setAttribute('aria-live','polite')")],
 ['Late widgets stable',layout.includes('biglwaLayoutMembership')],
 ['Veve no date-based jitter',!veve.includes("const salt=new Date().toISOString().slice(0,10)")&&veve.includes("const salt=String(state.uid||'guest')")],
 ['Settings Cache section',settings.includes('id="cache"')&&settings.includes('id="clearTemporaryCache"')],
 ['Cache preserves layouts, sign-in, projects',!cache.includes('localStorage.clear(')&&!cache.includes('sessionStorage.clear(')&&!cache.includes('indexedDB.deleteDatabase(')],
 ['Settings cache script installed',settings.includes('/settings-cache.js?v=20261014-safe-cache-1')],
 ['Stream ON AIR stays below preview',layout.includes("screen.insertAdjacentElement('afterend',status)")],
 ['Stream watching status is honest about untracked counts',layout.includes('window.BigLWAStreamGuide?.broadcastStatus')&&layout.includes("label+' · Stream playback'")&&!layout.includes("count.textContent='0 watching'")],
 ['Stream footer remains visible with active playback',layout.indexOf("screen.insertAdjacentElement('afterend',status)")<layout.indexOf("if(screen.classList.contains('stream-preview-active'))return;")],
 ['Stream status queries a real array of old badges',layout.includes("const oldCounts=$$(' ".trim())],
 ['Original shortcut lane and save restored',layout.includes('reconcileNavigationRows(shortcutDock,shortcuts')&&layout.includes('saveSidebarShortcuts')],
 ['Dock recovers after hydration',layout.includes('function rescueSidebar()')&&layout.includes('syncPrimaryWidgetDock(app)')],
 ['Widget three-dot action controls the dock',layout.includes('data-dock-widget')&&layout.includes('data-restore-widget')],
 ['Green Skeleton Key displays only compact squares or closed widgets',layout.includes("primary.hidden=!$('[data-shortcut-row],.sidebar-upper-compact-row',greenDock)")],
 ['Original sidebar is not hidden before script hydration',!home.includes('#studioApp .sidebar-top>nav{display:none!important}')],
 ['Fresh Studio layout script',/ui-coherence\.js\?v=[\w.-]+/.test(home)],
 ['Direct drag saves canonical account layout',directDrag.includes('window.BigLWAStudioLayout.save()')],
 ['Direct drag ignores retired V2 restore',directDrag.includes('if(window.BigLWAStudioLayout)return')],
 ['Aura/Avatar honors scoped order',avatar.includes('window.BigLWAStudioLayout?.snapshot?.()?.order?.[rail.id]')&&!avatar.includes("localStorage.getItem('biglwaWidgetOrderV2')")],
 ['Direct drag latest cache',home.includes('studio-experience.js?v=20261104-fast-drag-dock-1')],
 ['Hidden Skeleton Key expands widget canvas',read('studio-shortcut-aura.js').includes('body.biglwa-sidebar-hidden #studioApp .main.module-view>.module-workspace>.module-shell')&&read('studio-shortcut-aura.js').includes('max-width:none!important')],
 ['Mobile Neck docking waits for visible authenticated Studio',read('studio-shortcut-aura.js').includes('function studioIsVisible()')&&read('studio-shortcut-aura.js').includes("!app.classList.contains('is-active')")]
];
for(const [label,ok] of checks){console.log((ok?'PASS':'FAIL')+' · '+label)}
assert.ok(checks.every(([,ok])=>ok),'Studio layout/cache accessibility regression');
console.log('Validated '+checks.length+' Studio layout/cache safeguards.');

// Use the actual restore-row predicate to prove deduplication never removes the
// sole restoration control or confuses widgets with matching route labels.
const predicate=layout.slice(layout.indexOf('  function existingWidgetRestoreRow('),layout.indexOf('  function refreshWidgetRemovalIndicators('));
const makeWidget=docked=>({classList:{contains:name=>name==='widget-is-docked'&&docked}});
const removed=makeWidget(true),other=makeWidget(true),minimized=makeWidget(false);
const makeRow=(key,zone,action)=>({dataset:{sidebarRouteRow:key},classList:{contains:name=>name===zone},action});
const available=makeRow('connect','is-available','data-add-shortcut'),shortcut=makeRow('camera','is-shortcut','data-remove-shortcut'),unusable=makeRow('connect','is-available','');
const choose=new Function('$$','$','shortcutWidget',predicate+'return existingWidgetRestoreRow;')((selector,app)=>app.rows,(selector,row)=>selector==='['+row.action+']'?{}:null,(app,key)=>app.widgets[key]);
assert.equal(choose({rows:[available],widgets:{connect:removed}},removed),available);
assert.equal(choose({rows:[shortcut],widgets:{camera:removed}},removed),shortcut);
assert.equal(choose({rows:[available],widgets:{connect:other}},removed),null);
assert.equal(choose({rows:[unusable],widgets:{connect:removed}},removed),null);
assert.equal(choose({rows:[],widgets:{}},removed),null);
assert.equal(choose({rows:[available],widgets:{connect:minimized}},minimized),null);
assert.match(layout,/if\(existingWidgetRestoreRow\(app,linked\)\)\{row.remove\(\);return;\}/);
assert.match(layout,/if\(removed&&existingWidgetRestoreRow\(app,widget\)\)return;/);
console.log('PASS red restore rows deduplicated only when an existing + can restore the same widget');
