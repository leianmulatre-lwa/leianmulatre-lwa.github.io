import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('full width stitch and preview cloth',()=>{assert.match(read('studio-header-gutters-20261029.css'),/left:4px!important;right:4px!important/);assert.match(read('profile-preview-repair.css'),/#biglwaPreviewBanner\{[\s\S]*?--lwa-velvet-field/)});
test('Veve details and reporting are in opened media',()=>{const v=read('veve.js'),tile=v.slice(v.indexOf('return \'<article class="veve-tile veve-photo'),v.indexOf('function sqwibMarkup'));assert.doesNotMatch(tile,/veve-ai-report|veve-photo-details|usage\(post\)/);assert.match(v,/report\.onclick=\(\)=>reportVeveAI\(post,report\)/)});
test('MyFeed only reads explicitly published photos of viewed owner',()=>{const f=read('firebase-directory.js'),fn=f.slice(f.indexOf('async function loadPublicFeedPhotos'),f.indexOf('async function mergePublicMedia'));assert.match(fn,/widgetAudience\?\.feed!=='everyone'/);assert.match(fn,/collection\(db,'posts'\),where\('uid','==',uid\)/);assert.match(fn,/where\('veveFeatured','==',true\),where\('veveOptOut','==',false\)/);assert.doesNotMatch(fn,/collection\(db,'users'/);assert.match(fn,/p.visibility==='private'/);assert.match(read('profile-preview-repair.js'),/setTimeout\(next,30000\)/)});
test('Skeleton Key offers Folder, Portfolio, Sticky Note and Check',()=>{const v=read('studio-views.js');assert.match(read('studio-onboarding.js'),/id="lwaAddBodyWidget"/);assert.match(v,/\['folder','Folder'\],\['portfolio','Clipboard \/ Portfolio'\],\['sticky','Sticky Note'\],\['check','Check'\]/);assert.match(v,/g\.standalone&&!g\.members\.length&&!g\.closed/);assert.match(read('firebase-directory.js'),/if\(g\?\.standalone\|\|!members\.length\)return \[\]/);assert.match(read('studio-views.css'),/\.sv-clipboard:after/)});

test('private stationery uses personal calendar records only, with Monday week boundaries',()=>{const v=read('studio-views.js');const code=v.slice(v.indexOf('const dateKey=d=>'),v.indexOf('function paperStoreKey'));const {weekBounds,ownCalendarRows}=new Function(code+';return {weekBounds,ownCalendarRows}')();const bounds=weekBounds(new Date(2026,11,7,12));assert.deepEqual(bounds,['2026-12-07','2026-12-14']);const rows=ownCalendarRows([{title:'Private task',date:'2026-12-07',source:'member'},{title:'News',date:'2026-12-07',source:'news'},{title:'External',date:'2026-12-07',url:'https://example.com'},{title:'Next week',date:'2026-12-14',source:'member'}],...bounds);assert.deepEqual(rows.map(r=>r.title),['Private task']);assert.match(v,/plannerRecords\(\)\.filter\(r=>r\?\.recordType==='personal-calendar-event'&&r.source==='member'\)/);assert.match(v,/uid===owner\(\)/);assert.match(read('studio-views.css'),/html.biglwa-preview-mode #studioApp \[data-sv-paper\]\{display:none!important\}/);});

test('portfolio page count stays within five and legacy uploads default to first page',()=>{const s=read('studio-views.js');const code=s.slice(s.indexOf('const pageColors='),s.indexOf('function pageTabs('));const {portfolioPages,pageIndex,onPage}=new Function(code+';return {portfolioPages,pageIndex,onPage}')();assert.equal(portfolioPages({}).length,1);assert.equal(portfolioPages({pages:Array.from({length:9},()=>({}))}).length,5);assert.equal(pageIndex({activePage:9,pages:[{},{}]}),1);assert.equal(onPage({},0),true);assert.equal(onPage({page:2},0),false);assert.match(read('studio-spatial-drag-20261029.js'),/buckets\[1\]\.unshift\(\.\.\.stationery\.reverse\(\)\)/);assert.match(s,/tileUrls\.set\(node,url\)/);assert.ok(s.includes("color:/^#[0-9a-f]{6}$/i.test(String(p?.color||''))"),'Page colors persist with portfolio pages');assert.ok(s.includes('async function archiveGroup(group)')&&s.includes('function restoreArchived(id)')&&s.includes('function archivedGroups()'),'Studio Archive supports moving and restoring folders');assert.match(read('studio-views.css'),/\.sv-marker:after/);});

test('repeated portfolio hydration is idempotent and removed copies stay removed',()=>{const v=read('studio-views.js');const start=v.indexOf('function groupIdentity('),end=v.indexOf('function save(){',start);const {dedupeGroups,mergeGroups}=new Function(v.slice(start,end)+';return {dedupeGroups,mergeGroups}')();const p={standalone:'p1',kind:'portfolio',members:[],links:[],media:[{id:'photo'}],pages:[{title:'One'}]},other={...p,standalone:'p2'};let local=[p,p,p,other];for(let i=0;i<5;i++)local=mergeGroups(local,[p,p,other]);assert.equal(local.length,2);assert.equal(local[0],p);assert.deepEqual(mergeGroups([p,other],[p,other],['p1']),[other]);assert.match(read('studio-views.css'),/object-fit:contain!important;object-position:center center!important/);});

test('portfolio cover caps selected-page media at three in original order',async()=>{const s=read('studio-views.js');const code=s.slice(s.indexOf('function cropRectangle('),s.indexOf('\n}',s.indexOf('function coverMedia('))+2);const make=(tag,cls='',txt='')=>({tag,cls,txt,dataset:{},style:{setProperty(){}},children:[],isConnected:true,setAttribute(){},append(n){this.children.push(n)},replaceChildren(n){this.children=[n]}});const calls=[];const cover=new Function('groupMedia','onPage','pageIndex','el','owner','mediaStore','tileUrls','URL','whenMediaVisible',code+';return coverMedia')(g=>g.media,(m,i)=>(m.page||0)===i,g=>g.activePage,make,()=> 'owner',async(a,id)=>{calls.push(id);return {}},new Map(),{createObjectURL:()=> 'blob:fixture'},(cell,load)=>queueMicrotask(load));const host=make('div');cover(host,{activePage:0,media:[{id:'a',type:'image/png'},{id:'b',type:'image/png'},{id:'c',type:'image/png'},{id:'e',type:'image/png'},{id:'d',type:'image/png',page:1}]},'owner');await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(calls,['a','b','c']);assert.equal(host.children[0].dataset.mediaCount,'3');assert.deepEqual(host.children[0].children.map(c=>c.children[0].tag),['img','img','img']);});

test('moving portfolio media swaps only the chosen page positions',()=>{const s=read('studio-views.js'),start=s.indexOf('function movePageMedia(');const move=new Function('onPage',s.slice(start,s.indexOf('function persistPageMedia(',start))+';return movePageMedia')((m,p)=>(m.page||0)===p);const rows=[{id:'a'},{id:'other',page:1},{id:'b'},{id:'c'}];assert.deepEqual(move(rows,0,'a','c').map(m=>m.id),['c','other','b','a']);assert.equal(move(rows,0,'a','other'),rows);assert.deepEqual(rows.map(m=>m.id),['a','other','b','c']);});

test('portfolio names follow the current portfolio title without changing file identifiers',()=>{const s=read('studio-views.js'),start=s.indexOf('function groupMedia('),end=s.indexOf('const pageColors=',start);const names=new Function('mediaTypes',s.slice(start,end)+';return groupMedia')(/^image\//);const g={kind:'portfolio',name:'Portfolio',media:[{id:'a',type:'image/jpeg',name:'original.jpg',crop:{x:24,y:70,zoom:1.4,fit:'cover'}},{id:'b',type:'image/png',name:'second.png'}]};assert.deepEqual(names(g).map(m=>m.name),['portfolio-1','portfolio-2']);g.name='Casting Photos';const renamed=names(g);assert.deepEqual(renamed.map(m=>m.name),['casting-photos-1','casting-photos-2']);assert.equal(renamed[0].id,'a');assert.equal(renamed[0].crop.x,24);assert.equal(g.media[0].name,'original.jpg');});

test('public portfolio tiles survive the preview filter only after public manifest hydration',()=>{const v=read('studio-views.js'),p=read('studio-preview.js');assert.match(v,/visitor\(\)&&g\.cloudPublic\)\{tile\.dataset\.svPublicPortfolio/);assert.match(p,/publishedPortfolio=profile\.accountVisibility==='public'/);assert.match(p,/const username=String\(profile\.username\|\|profile\.usernameLower\|\|''\)\.replace\(\/\^@\/,''\)\.toLowerCase\(\)/);
assert.match(p,/node\.dataset\.svPublicPortfolio===username/);assert.match(read('portfolio-media.js'),/m\.public===true&&m\.username===username/);});

test('Clipboard public hydration accepts only explicit public manifests and reports load failures',()=>{const v=read('studio-views.js');const code=v.slice(v.indexOf('function fromCloud('),v.indexOf('function paintPortfolioPreviewStatus('));const groups=new Function(code+';return publishedPortfolioGroups')();const a={id:'11111111-1111-1111-1111-111111111111',name:'Clipboard',pages:[{title:'Casting'}],media:[]};assert.equal(groups([{...a,public:false},a], 'leian').length,0);const result=groups([{...a,public:true}], 'leian');assert.equal(result.length,1);assert.equal(result[0].cloudUsername,'leian');assert.equal(result[0].cloudPublic,true);assert.match(v,/biglwa:public-profile-ready',schedule/);assert.match(v,/cloudPublicStatus='error';cloudPublicGroups=\[\]/);assert.match(v,/No published clipboards yet/);});

test('portfolio rectangle crop is normalized and supports both video and image',()=>{const s=read('studio-views.js'),api=read('portfolio-media.js');const crop=new Function(s.slice(s.indexOf('function cropRectangle('),s.indexOf('function croppedMedia('))+';return cropRectangle')();assert.deepEqual(crop({rect:{x:.2,y:.3,w:.5,h:.4,ratio:1.2}}),{x:.2,y:.3,w:.5,h:.4,ratio:1.2});assert.equal(crop({rect:{x:.9,y:0,w:.9,h:1,ratio:1}}).w.toFixed(2),'0.10');assert.equal(crop({x:50,y:50}),null);assert.match(s,/Crop video/);assert.match(s,/setPointerCapture/);assert.match(api,/result\.rect=/);});

test('Body widgets inherit the same live content edges as Head when Skeleton Key is fully hidden',()=>{
 const spatial=read('studio-spatial-drag-20261029.js');
 assert.match(spatial,/function syncBodyEdges\(parent\)/);
 assert.match(spatial,/biglwa-sidebar-hidden/);
 assert.match(spatial,/heroRect\.left/);
 assert.match(spatial,/heroRect\.right/);
 assert.match(spatial,/resize\.observe\(hero\)/);
 assert.match(spatial,/syncBodyEdges\(parent\);\s*watch\(parent\)/);
});


test('public Body folders use mobile profile layout and preserve shared folder membership',()=>{
 const source=read('studio-views.js');
 const start=source.indexOf('function publicLayoutForDevice(');
 const end=source.indexOf('const publicLayout=',start);
 assert.ok(start>=0&&end>start,'device-aware public layout selector exists');
 const select=new Function(source.slice(start,end)+';return publicLayoutForDevice')();
 const desktopFolder={name:'Desktop',members:['feed'],links:[]};
 const mobileFolder={name:'Tools',members:['notes'],links:[]};
 const layout={widgetFolders:[desktopFolder],navigation:['tools','notes'],positions:{feed:'2:1'},
   mobile:{widgetFolders:[mobileFolder],positions:{notes:'1:2'}}};
 assert.deepEqual(select(layout,true).widgetFolders,[mobileFolder]);
 assert.deepEqual(select(layout,false).widgetFolders,[desktopFolder]);
 assert.equal(select(layout,true).positions.notes,'1:2');
 assert.equal(select(layout,true).positions.feed,undefined);
 const sharedOnly={widgetFolders:[desktopFolder],mobile:{navigation:['tools']}};
 assert.deepEqual(select(sharedOnly,true).widgetFolders,[desktopFolder]);
 const explicitEmpty={widgetFolders:[desktopFolder],mobile:{widgetFolders:[]}};
 assert.deepEqual(select(explicitEmpty,true).widgetFolders,[]);
 assert.match(source,/return publicLayoutForDevice\(layout,mobile\)/);
});
