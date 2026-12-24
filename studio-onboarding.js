(()=>{
'use strict';
if(window.__biglwaStudioOnboarding)return;
window.__biglwaStudioOnboarding=true;
const DISMISSED='biglwaStudioTutorialDismissed:v1:';
const steps=[
  {"title":"Made by people, for people","area":"BIG LWA","body":"This is a space for real people and human-made art, not an AI-content platform. Do not post AI-generated artwork, video, music or other synthetic creations. We do not promote AI-generated media. Flag suspected AI content for review; a report is not proof. L’wazi and assistive tools are here to help people, not replace creators."},
{"title":"Your creative Studio","area":"Studio","body":"Your Studio holds your profile, projects, music and widgets. The left sidebar is your shortcut desk; the header opens full pages."},
{"title":"Meet L’wazi","area":"Your agent","body":"L’wazi introduces your Studio and starts your Veve with the interests you chose. You stay in control: edit interests and sensitivity anytime in Settings. Optional identity and heritage answers stay private and are never used to infer your interests."},
{"title":"Skeleton Key","area":"Studio icons","visual":"symbols","body":"These are the same symbols used across your Studio. Find the matching icon in the sidebar or shortcut bar."},
{"title":"The three colored dots","area":"Widget and post controls","visual":"colored-dots-title","body":"In Studio, click a widget surface or its title to open its page. Green maximizes the widget; yellow only minimizes it and fades at the minimum size. The red/yellow/green dots control your widget: green maximizes; yellow minimizes; red moves the widget to Archive, where you can restore it or delete it permanently. Inner controls such as media playback and account buttons keep their own actions. Post archive and delete controls retain their separate meanings."},
{"title":"Your workspace","area":"Studio","body":"Drag widget handles to arrange the Studio, use controls to customize it, and use preview mode to view your own public profile as others see it. Layout preferences are attached to your Big LWA account."},
{"title":"Connect your world","area":"Orbit","key":"orbit","body":"Orbit links external accounts such as Pinterest and Instagram. Imported media goes first to your account-linked private collection for review. If a provider session expires, reconnect only that provider."},
{"title":"Where do imports go?","area":"Orbit → Archive","key":"archive","body":"Imported photos and Pins are saved in your Archive/import library, NOT posted publicly by connection alone. Select media and explicitly publish to MyFeed. Archiving or switching Live off hides a published post."},
{"title":"myfeed vs Veve","area":"Veve","key":"veve","body":"MyFeed is your public publishing page; Veve is the discovery wall for published photos, Sqwibs, games and ideas. Your chosen interests help order eligible public posts in Veve. Only public content is considered, and you can edit your preferences in Settings. Orbit imports never publish automatically."},
{"title":"Boards and privacy","area":"Boards","key":"boards","body":"Boards gather Pins and collections. Private and locked boards do not automatically publish; choose what to share."},
{"title":"Journal, Sqwidz and Sqwip","area":"Journal","key":"diary","body":"Journal entries are private until their owner turns on sharing. Sqwib sharing/reposting follows the author’s permissions. Sqwip creates screenplay pages to the right."},
{"title":"Creative tools","area":"Lwazi","key":"tools","body":"Lwazi brings together sqwibblR, Visualizr, lightR, paintR, keyframeR and fileR. Choose a block in the carousel to open an editor; export your work to keep a copy."},
{"title":"Connect and weather","area":"Studio","body":"Find your friends online beside Invite boo·kiniz in Connect. The weather button beside search lets you choose a city and shows emoji conditions; it never asks for your precise location automatically."},
{"title":"A world of dates","area":"Calendar","key":"calendar","body":"Calendar combines your dates, connected Google events and UN international days and weeks. The UN list refreshes daily and shows its source and last fetch date. UN observances are read-only; check the source for lunar observances."},
{"title":"Your widget locks","area":"Skeleton Key","body":"Widget previews start private, including the recent one-time privacy reset. Open Skeleton Key → Symbol & visibility key to choose who can see each preview. Sharing a post or published snapshot is separate; a widget lock is not a deletion or unpublish action."},
{"title":"Map your memories","area":"MyFeed → Map","key":"feed","body":"Open a photo, choose Map this photo, and enter a place. Save privately and open Map to find the photo marker. Each carousel image can have its own location."},
{"title":"The Lounge and LWA TV","area":"Lounge","key":"rooms","body":"Explore science, sports, arts, music, international news, culture and screen coverage. Recent headlines are source-linked, not verified global trend rankings. Sports on LWA TV opens playable highlights and analysis; it does not promise live game rights."},
{"title":"Listen to L’wazi","area":"L’wazi","body":"Choose Listen on an answer to hear it using available device voices. Pause, resume or stop at any time. Auto-read is optional."},
{"title":"What changed?","area":"Logs","body":"Open Logs and choose UPDATES to read platform release notes. Account notices and messages stay separate."},
{"title":"All yours","area":"Studio","body":"The pink tutorial card can be removed with X. Reopen this guide anytime from the Studio sidebar. You control publication, deletion, and public visibility."}
];
 const symbolKey=[
{label:'Studio',key:'studio',detail:'Return to your Studio home',fallbackAsset:'/assets/studio-tipi-symbol.svg?v=20261026-1'},
{label:'Visualizr',key:'projects',detail:'Your creative work',fallbackAsset:'/assets/projects-symbol.svg?v=20260924-projects-symbol-1'},
{label:'Trophies',key:'trophies',detail:'Your real rank, earned achievements and trophy case',fallback:'♛'},
{label:'Politque',key:'politc',detail:'Civic life and global context',fallbackAsset:'/assets/politc-nyame-baatanpa.svg?v=20261014-1'},
{label:'Arcade',key:'games',detail:'Games and puzzles',fallback:'♟'},
{label:'Journal',key:'diary',detail:'Entries and writing',fallback:'▱'},
{label:'Map',key:'map',detail:'Pinned places',fallback:'⌖'},
{label:'Orbit',key:'orbit',detail:'Your connected account planets',fallback:'◎'},
{label:'Connect',key:'connect',detail:'Find and connect with people',fallback:'✣'},
{label:'myfeed',key:'feed',detail:'Your public posts',fallbackAsset:'/assets/feed-symbol-generated.png'},
{label:'Archive',key:'archive',detail:'Your saved media',fallback:'▤'},
{label:'Boards',key:'boards',detail:'Pins and collections',fallback:'⊞'},
{label:'Sqwidz',key:'notes',detail:'Quick notes',fallbackAsset:'/assets/quick-notes-symbol-generated.png'},
{label:'Calendar',key:'calendar',detail:'Dates and events',fallback:'▦'},
{label:'Veve',key:'veve',detail:'Discover what’s happening',fallback:'✺'},
{label:'Library',key:'library',detail:'Books and collections',fallback:'▥'},
{label:'Aura',key:'aura',detail:'Your color and presence',fallbackAsset:'/Sunsum.webp'},
{label:'Avatar',key:'avatar',detail:'Your 360sona',fallbackAsset:'/sesa-wo-suban-medium.png'},
{label:'Tunes',key:'music',detail:'Music Box',fallback:'♫'},
{label:'Guest Check',key:'guest-check',detail:'Your guest book',fallback:'✓'},
{label:'Real Rankings',key:'scoreboard',detail:'Your account statistics',fallback:'★'},
{label:'Booth',key:'camera',detail:'Photo and video',fallback:'◉'},
{label:'Stream',key:'stream',detail:'LWA TV and media',fallback:'◌'},
{label:'L’wazi',key:'tools',detail:'Search and tools',fallbackAsset:'/assets/tools-hand-eye.svg'},
{label:'Lounge',key:'room',detail:'Community and conversation',fallback:'♧'},
{label:'Shop',key:'closet',detail:'Your shop',fallback:'◇'}
];
function findRealSymbol(entry){
const key=entry.key;
if(key==='studio'||key==='home'){
const img=document.createElement('img');
img.src='/assets/studio-tipi-symbol.svg?v=20261026-1';img.alt='';
return img;
}
const canonical=window.BigLWAWidgetSymbols?.markup?.(key==='room'?'rooms':key);
if(canonical&&canonical.trim()!=='•'){
 const symbol=document.createElement('span');symbol.className='tour-canonical-symbol';symbol.innerHTML=canonical;
 if(symbol.querySelector('img,svg')||symbol.textContent.trim())return symbol;
}
const candidates=[
'#studioApp .sidebar-navigation-row[data-sidebar-route-row="'+key+'"] .sidebar-route-icon',
'#studioApp .sidebar-widget-restore-row[data-shortcut-row="'+key+'"] .sidebar-route-icon',
'#studioApp .sidebar-navigation-open[data-sidebar-route="'+key+'"] .sidebar-route-icon',
'#studioApp #'+key+' .card-head .card-icon',
'#studioApp .hero-action-bar a[data-shortcut-route="'+key+'"]',
'#studioApp .hero-action-bar a[href="#'+key+'"]',
'#studioApp .mobile-dock a[href="#'+key+'"]'
];
if(key==='diary')candidates.splice(3,0,'#studioApp #diary .card-icon');
if(key==='connect')candidates.splice(3,0,'#studioApp #connect .card-icon');
if(key==='games')candidates.splice(3,0,'#studioApp #games .card-icon');
if(key==='veve')candidates.splice(3,0,'#studioApp [data-open="veve"] .card-icon');
for(const selector of candidates){
const source=$(selector);
if(!source)continue;
if(source.matches('a,button')){
const nodes=[...source.childNodes].filter(node=>{
if(node.nodeType===3)return !!node.textContent.trim();
if(node.nodeType!==1)return false;
if(node.matches('span:last-child')&&node.textContent.trim()&&
!node.querySelector('img,svg'))return false;
return node.matches('img,svg,span')||!!node.querySelector('img,svg');
});
if(nodes.length)return nodes[0].cloneNode(true);
}else if(source.querySelector('img,svg')){
return source.cloneNode(true);
}else if(source.textContent?.trim()){
return source.cloneNode(true);
}
}
return null;
}
 function renderTourTitle(root,step){
root.replaceChildren();
if(step.visual!=='colored-dots-title'){
root.textContent=step.title;
return;
}
const pieces=[
{text:'The three c'},
{text:'o',color:'red'},
{text:'l'},
{text:'o',color:'yellow'},
{text:'red d'},
{text:'o',color:'green'},
{text:'ts'}
];
for(const item of pieces){
if(!item.color){
root.append(document.createTextNode(item.text));
continue;
}
const letter=document.createElement('span');
letter.className='tour-dot-letter tour-dot-'+item.color;
letter.textContent=item.text;
root.append(letter);
}
}
 function renderSymbolKey(root){
root.replaceChildren();
for(const entry of symbolKey){
const row=document.createElement('li');row.className='tour-symbol-item';row.setAttribute('data-widget-audience-key',entry.key);
const glyph=document.createElement('span');glyph.className='tour-symbol-mark';
glyph.setAttribute('aria-hidden','true');
const mark=findRealSymbol(entry);
if(mark){
for(const node of [mark,...(mark.querySelectorAll?.('*')||[])]){
for(const attr of ['style','id','hidden','data-heading-layout','aria-label','title'])node.removeAttribute?.(attr);
}
glyph.append(mark);
}
else if(entry.fallbackAsset){
const img=document.createElement('img');img.src=entry.fallbackAsset;img.alt='';
img.loading='lazy';glyph.append(img);
}else{
glyph.textContent=entry.fallback||'•';
}
const fallback=()=>{glyph.replaceChildren();glyph.textContent=entry.fallback||'◇'};
for(const img of glyph.querySelectorAll('img')){img.loading='eager';img.addEventListener('error',fallback,{once:true});if(img.complete&&!img.naturalWidth)fallback()}
const description=document.createElement('span');description.className='tour-symbol-description';
const name=document.createElement('strong');name.textContent=entry.label;
const detail=document.createElement('small');detail.textContent=entry.detail;
description.append(name,detail);row.append(glyph,description);root.append(row);
}
if(root.id==='biglwaSkeletonSymbols')window.BigLWAProfileRepair?.paintLocks?.();
}
 let index=0,card=null,dialog=null,currentUid='guest';
const $=(q,root=document)=>root.querySelector(q);
const uid=()=>String(window.__biglwaIdentity?.uid||'guest');
const key=()=>DISMISSED+uid();
const readDismissed=()=>{
try{return localStorage.getItem(key())==='1'}catch{return false}
};
const PR_BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/public-record';
const PR_FIELDS=[['name','Display name'],['bio','Bio'],['location','Location'],['website','Website'],['mood','Mood'],['photo','Profile photo'],['images','Chosen images']];
const PR_VOCAB=[['public','Public'],['members','Signed-in members'],['private','Only me']];
const prSafeUrl=value=>/^https:\/\//.test(String(value||''))?String(value):'';
const prImage=image=>typeof image==='string'?{url:prSafeUrl(image),caption:'',public:false}:{url:prSafeUrl(image?.url),caption:String(image?.caption||'').slice(0,120),public:image?.public===true};
let prGeneration=0,prAuthPromise=null;
function style(){
if($('#biglwaTourStyles'))return;
if(!document.getElementById('biglwaDialogSystemCss')){const shared=document.createElement('link');shared.id='biglwaDialogSystemCss';shared.rel='stylesheet';shared.href='/assets/biglwa-dialog.css?v=20261025-shared-popups-1';document.head.append(shared)}
const css=document.createElement('style');css.id='biglwaTourStyles';
css.textContent=`
#studioApp .manifesto-card.is-tutorial-dismissed{display:none!important}
#studioApp #biglwaSkeletonKeysToggle{display:inline-grid!important;place-items:center!important;flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:100%!important;white-space:nowrap;font:750 12px/1.2 system-ui!important;height:32px!important;min-height:32px!important;box-sizing:border-box;margin:0!important;padding:7px 11px!important;border:1px solid #6c2741!important;border-radius:8px!important;background:#68233e!important;color:#fff6ec!important;cursor:pointer!important;box-shadow:0 2px 4px rgba(67,25,42,.18)!important}
#studioApp #biglwaSkeletonKeysToggle img{display:block;width:18px;height:26px;object-fit:contain;filter:invert(1)}
#studioApp .top-actions{display:flex!important;align-items:center!important;justify-content:flex-end!important;min-width:0!important;gap:8px!important}
#studioApp .biglwa-body-guide #biglwaSkeletonKeysToggle{order:-1;align-self:center!important}
#studioApp .top-actions .mini-avatar{flex-shrink:0!important}
#studioApp .biglwa-skeleton-title{display:flex;align-items:center;gap:10px;min-width:0}
#studioApp .biglwa-skeleton-title img{width:23px;height:36px;flex:0 0 23px;display:block;object-fit:contain}
#studioApp .biglwa-skeleton-hub .skeleton-rainbow-heading{font:800 11px/1.3 system-ui;letter-spacing:.065em;text-transform:lowercase;margin:5px 0 0}
#studioApp #biglwaSkeletonKeysToggle:hover,#studioApp #biglwaSkeletonKeysToggle:focus-visible{background:#4e142e!important;outline:2px solid #a65c7f!important;outline-offset:2px}
#studioApp .manifesto-card.is-skeleton-open{display:block!important;min-height:230px;max-height:none!important;overflow:visible!important}
#studioApp .manifesto-card.is-skeleton-open>:not(.biglwa-tour-actions):not(.biglwa-skeleton-hub):not(.skeleton-pin-marker){display:none!important}
#studioApp .manifesto-card .biglwa-skeleton-hub[hidden]{display:none!important}
#studioApp .manifesto-card .biglwa-skeleton-hub{display:grid;gap:11px;margin:0;padding:16px 12px 8px;color:#4a3344}
#studioApp .biglwa-skeleton-hub h2{font:400 27px/1.1 "CS Bergamot Stitched",Georgia,serif;margin:0}
#studioApp .biglwa-skeleton-hub .skeleton-subtitle{font:650 11px/1.35 Georgia,serif;color:#7a5369;letter-spacing:.02em;margin:0}
#studioApp .biglwa-skeleton-hub h3{font:800 12px/1.3 system-ui;letter-spacing:.07em;text-transform:uppercase;margin:5px 0 0}
#studioApp .biglwa-skeleton-squares{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#studioApp .biglwa-skeleton-squares button{display:flex;align-items:center;gap:7px;min-width:0;min-height:57px;text-align:left;cursor:pointer;padding:8px;border:1px solid #c8a5b4;border-radius:9px;background:#fff3f5;color:#533549;font:750 11px/1.3 system-ui;box-shadow:2px 3px 0 rgba(67,36,54,.13)}
#studioApp .biglwa-skeleton-squares button:hover,#studioApp .biglwa-skeleton-squares button:focus-visible{transform:translateY(-1px);outline:2px solid #9a6485;outline-offset:1px}
#studioApp .biglwa-skeleton-squares img{width:27px;height:27px;object-fit:contain;flex-shrink:0}
#studioApp .biglwa-skeleton-squares .skeleton-tile-glyph{display:grid;place-items:center;flex:0 0 27px;width:27px;height:27px;font:800 22px Georgia,serif}
#studioApp .biglwa-skeleton-hub .tour-symbol-key{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;list-style:none;padding:7px;margin:0;max-height:235px;overflow:auto;background:rgba(255,255,255,.65);border:1px solid #d9b9c6;border-radius:9px}
#studioApp .biglwa-skeleton-hub .tour-symbol-item{display:flex;gap:6px;align-items:center;min-width:0;list-style:none}
#studioApp .biglwa-skeleton-hub .tour-symbol-mark{display:grid;place-items:center;flex:0 0 30px;width:30px;height:30px;overflow:hidden}
#studioApp .biglwa-skeleton-hub .tour-symbol-mark img,#studioApp .biglwa-skeleton-hub .tour-symbol-mark svg{max-width:28px;max-height:28px;object-fit:contain}
#studioApp .biglwa-skeleton-hub .tour-symbol-description{display:grid;min-width:0;font:650 10px/1.2 system-ui}
#studioApp .biglwa-skeleton-hub .tour-symbol-description small{font:450 9px/1.25 system-ui;color:#806776}
#studioApp .biglwa-skeleton-hub .skeleton-key-note{font:500 10px/1.35 Georgia,serif;color:#80667c;margin:0}
#studioApp .biglwa-skeleton-hub .skeleton-platform-key{min-width:0}
#studioApp .biglwa-skeleton-hub .skeleton-platform-key>summary{cursor:pointer;min-height:29px;display:flex;align-items:center}
#studioApp .biglwa-skeleton-hub .skeleton-platform-key summary:focus-visible{outline:2px solid #96576e;outline-offset:2px}


@media(max-width:680px){#studioApp .biglwa-skeleton-hub .tour-symbol-key{grid-template-columns:1fr}}

#studioApp .manifesto-card{position:relative!important}
#studioApp .manifesto-card .biglwa-tour-actions{
position:absolute;right:15px;top:15px;z-index:8;
display:flex;gap:7px;justify-content:end;align-items:center;max-width:calc(100% - 28px)
}
#studioApp .manifesto-card .biglwa-tour-actions button{
display:inline-flex!important;align-items:center;justify-content:center;
padding:8px 12px!important;border:1px solid #3d2d2a70!important;
border-radius:99px!important;background:#fff5e4ed!important;color:#382827!important;
font:750 11px/1.1 system-ui!important;cursor:pointer!important;min-height:32px!important
}
#studioApp .manifesto-card .biglwa-tour-actions{z-index:100!important}
#studioApp .manifesto-card .biglwa-tour-actions button[data-tour-start]{min-width:136px!important}
#studioApp .sidebar .biglwa-guide-launcher{
display:flex!important;align-items:center!important;width:calc(100% - 20px)!important;
margin:10px!important;padding:10px 12px!important;cursor:pointer!important;text-align:left!important;
border:1px solid rgba(170,112,123,.45)!important;border-radius:11px!important;
background:#f8e3e9!important;color:#422735!important;font:800 11px/1.35 system-ui!important;
position:relative!important;z-index:10!important
}
#studioApp .sidebar .biglwa-guide-launcher:focus-visible{outline:3px solid #884652!important;outline-offset:2px}
#studioApp .manifesto-card .biglwa-tour-actions button[data-tour-dismiss]{
width:34px!important;min-width:34px!important;padding:7px!important;font-size:17px!important
}
#studioApp .manifesto-card .biglwa-tour-actions button:focus-visible{
outline:3px solid #572f41!important;outline-offset:3px!important
}
#biglwaTutorialDialog{width:min(560px,calc(100vw - 26px));max-height:min(88vh,700px);
border:1px solid #b9938a;border-radius:19px;background:#fff3e8;color:#322424;
padding:26px 25px;box-shadow:0 22px 70px #21121677;overflow:auto}
#biglwaTutorialDialog::backdrop{background:#1f1217bb}
#biglwaTutorialDialog .tutorial-head{display:flex;align-items:start;gap:15px;justify-content:space-between}
#biglwaTutorialDialog .tutorial-head button{border:1px solid #896d64;background:#fff5ed;border-radius:8px;
width:34px;height:34px;cursor:pointer;font:700 20px system-ui}
#biglwaTutorialDialog h2{font:700 clamp(25px,4vw,38px)/1.05 Georgia,serif;margin:12px 0 15px}
#biglwaTutorialDialog p{font:500 15px/1.65 system-ui;margin:0 0 19px;overflow-wrap:anywhere}
#biglwaTutorialDialog h2 .tour-dot-letter{
font:inherit;letter-spacing:inherit;line-height:inherit;
display:inline;color:inherit
}
#biglwaTutorialDialog h2 .tour-dot-red{color:#d95762}
#biglwaTutorialDialog h2 .tour-dot-yellow{color:#e0b92e}
#biglwaTutorialDialog h2 .tour-dot-green{color:#56ae77}
#biglwaTutorialDialog .tour-symbol-key:not([hidden]){
display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;
list-style:none;padding:0;margin:0 0 21px
}
#biglwaTutorialDialog .tour-symbol-key[hidden]{display:none!important}
#biglwaTutorialDialog .tour-symbol-item{
display:flex;align-items:center;gap:10px;min-width:0;
padding:8px 9px;border:1px solid rgba(130,87,82,.28);
border-radius:12px;background:rgba(255,255,255,.43)
}
#biglwaTutorialDialog .tour-symbol-mark{
width:42px;height:42px;flex:0 0 42px;box-sizing:border-box;overflow:hidden;
display:grid;place-items:center;border:1px solid rgba(130,87,82,.28);
border-radius:10px;background:#fae6d8;color:#39272b;font:700 26px/1 Georgia,serif
}
#biglwaTutorialDialog .tour-symbol-mark>span,
#biglwaTutorialDialog .tour-symbol-mark .sidebar-route-icon,
#biglwaTutorialDialog .tour-symbol-mark .card-icon{
display:grid;place-items:center;width:100%;height:100%;
line-height:1!important;margin:0!important;padding:0!important;
background:transparent!important;border:0!important;box-shadow:none!important;
transform:none!important
}
#biglwaTutorialDialog .tour-symbol-mark .biglwa-archive-horizontal-symbol{transform:rotate(90deg)!important}
#biglwaTutorialDialog .tour-symbol-mark img,
#biglwaTutorialDialog .tour-symbol-mark svg{
display:block;width:28px;max-width:28px;height:28px;max-height:28px;
object-fit:contain;filter:brightness(0) saturate(100%);margin:auto
}
#biglwaTutorialDialog .tour-symbol-description{display:grid;gap:2px;min-width:0}
#biglwaTutorialDialog .tour-symbol-description strong{font:700 13px/1.25 system-ui}
#biglwaTutorialDialog .tour-symbol-description small{font:500 11px/1.35 system-ui;color:#765e5a}
#biglwaTutorialDialog .tour-step{font:800 11px system-ui;letter-spacing:.08em;text-transform:uppercase}
#biglwaTutorialDialog .tour-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#biglwaTutorialDialog .tour-controls button{min-height:38px;padding:10px 13px;
border-radius:10px;border:1px solid #9d7871;background:#fffaf4;color:#322424;
font:700 12px system-ui;cursor:pointer}
#biglwaTutorialDialog .tour-controls [data-tour-next]{background:#462830;color:#fff}
#biglwaTutorialDialog .tour-controls [data-tour-try]{margin-left:auto}
#biglwaTutorialDialog button:focus-visible{outline:3px solid #b35d78;outline-offset:3px}
@media(max-width:480px){
#biglwaTutorialDialog .tour-symbol-key:not([hidden]){grid-template-columns:1fr}
#biglwaTutorialDialog .tour-symbol-item{padding:6px 8px}
#biglwaTutorialDialog .tour-symbol-mark{width:36px;height:36px;flex-basis:36px}
}
@media(max-width:480px){#biglwaTutorialDialog{padding:18px}
#studioApp .manifesto-card .biglwa-tour-actions{top:8px;right:8px}
#studioApp .manifesto-card .biglwa-tour-actions button{padding:6px 8px!important;font-size:10px!important}}
#studioApp .manifesto-card.is-skeleton-open{display:flex!important;flex-direction:column;box-sizing:border-box}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions{position:static!important;order:-1;align-self:flex-end;max-width:100%;flex-wrap:wrap;margin:0 0 12px!important}
#studioApp .manifesto-card.is-skeleton-open .biglwa-skeleton-hub{padding:0;min-width:0}
#studioApp .biglwa-skeleton-hub .tour-symbol-key[hidden]{display:none!important}
#studioApp .biglwa-skeleton-squares button{display:grid;grid-template-columns:30px minmax(0,1fr);gap:10px;padding:10px;min-height:64px}
#studioApp .biglwa-skeleton-squares .skeleton-icon-box{display:grid;place-items:center;width:30px;height:30px;aspect-ratio:1;border:0;background:none;overflow:hidden}
#studioApp .biglwa-skeleton-squares .skeleton-icon-box>img{width:26px;height:26px;object-fit:contain}
#studioApp .skeleton-tile-label{min-width:0;line-height:1.35;overflow-wrap:break-word}
#studioApp .biglwa-skeleton-title{display:grid;grid-template-columns:36px minmax(0,1fr);gap:10px;align-items:center}
#studioApp .biglwa-skeleton-title img{width:36px;height:36px;object-fit:contain}
@media(prefers-reduced-motion:reduce){#biglwaTutorialDialog *{scroll-behavior:auto!important}}

#studioApp .sidebar-top>.skeleton-quick-actions{
position:sticky!important;top:0!important;z-index:7!important;
display:flex!important;flex-direction:row!important;align-items:center!important;
justify-content:center!important;gap:8px!important;min-height:39px!important;
width:100%!important;box-sizing:border-box!important;flex:0 0 auto!important;
padding:3px 2px!important;margin:0 0 5px!important;
background:var(--skeleton-rail-surface,#f7ede8)!important
}
#studioApp .skeleton-quick-actions #skeletonKeyLauncher,
#studioApp .skeleton-quick-actions #skeletonVeveLauncher{
display:grid!important;place-items:center!important;flex:0 0 33px!important;
width:33px!important;height:33px!important;min-height:33px!important;
margin:0!important;padding:5px!important;border-radius:8px!important;
border:1px solid transparent!important;background:transparent!important;
color:#312b32!important;cursor:pointer!important;box-shadow:none!important
}
#studioApp .skeleton-quick-actions #skeletonKeyLauncher img{
display:block!important;width:20px!important;height:23px!important;
object-fit:contain!important;filter:brightness(0) saturate(100%)!important
}
#studioApp .skeleton-quick-actions #skeletonVeveLauncher .skeleton-veve-mark{
display:block;font:700 25px/1 Georgia,serif!important;color:inherit!important
}
#studioApp .skeleton-quick-actions button:hover,
#studioApp .skeleton-quick-actions button:focus-visible{
background:rgba(130,70,99,.14)!important;border-color:currentColor!important;
outline:2px solid #a86d88!important;outline-offset:1px
}
body.sidebar-collapsed #studioApp .sidebar-top>.skeleton-quick-actions{
flex-direction:column!important;gap:6px!important;
min-height:78px!important;padding:4px 0!important
}
body.sidebar-collapsed #studioApp .sidebar-top>#sidebarCollapse{top:91px!important}
#studioApp .biglwa-skeleton-hub .skeleton-hint-setting{
display:flex;align-items:center;gap:9px;padding:9px 10px;margin:0;
border:1px solid #c9a9b6;border-radius:9px;
background:#fff4f5;color:#4d3442;font:650 11px/1.4 system-ui
}
#studioApp .biglwa-skeleton-hub .skeleton-hint-setting input{accent-color:#88415c;width:15px;height:15px;flex-shrink:0}
#studioApp .biglwa-skeleton-hub .skeleton-public-record>summary{color:#7b2d47}
#studioApp .biglwa-skeleton-hub .skeleton-public-record p{font:450 11px/1.45 Georgia,serif;color:#6f5461;margin:9px 0}
#studioApp .biglwa-skeleton-hub .pr-head{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px dashed #d9b9c6}
#studioApp .biglwa-skeleton-hub .pr-avatar{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:50%;background:linear-gradient(140deg,#f5a7ad,#7b2d47);background-size:cover;background-position:center;color:#fff3e8;font:600 17px Georgia,serif;overflow:hidden}
#studioApp .biglwa-skeleton-hub .pr-identity{display:grid;min-width:0}
#studioApp .biglwa-skeleton-hub .pr-identity b{font:600 16px/1.15 Georgia,serif;overflow-wrap:anywhere}
#studioApp .biglwa-skeleton-hub .pr-identity small{font:650 10px/1.3 ui-monospace,monospace;color:#8b6574}
#studioApp .biglwa-skeleton-hub .pr-rows{display:grid;gap:5px;margin:9px 0}
#studioApp .biglwa-skeleton-hub .pr-row{display:grid;grid-template-columns:minmax(0,1fr) 135px;gap:9px;align-items:center;padding:6px 8px;border:1px solid #ead6d9;border-radius:7px;background:#fffaf5}
#studioApp .biglwa-skeleton-hub .pr-row label{font:650 11px/1.2 system-ui}
#studioApp .biglwa-skeleton-hub .pr-row select{width:100%;min-width:0;border:1px solid #a9818d;border-radius:6px;background:#fff;color:#4a3344;padding:5px 7px;font:650 11px/1.2 system-ui}
#studioApp .biglwa-skeleton-hub .pr-images{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:7px 0}
#studioApp .biglwa-skeleton-hub .pr-image{display:grid;gap:4px;min-width:0;overflow:hidden;border:1px solid #caaeb1;border-radius:7px;background:#fffaf5;padding:5px}
#studioApp .biglwa-skeleton-hub .pr-image img{display:block;width:100%;aspect-ratio:1.2;object-fit:cover;border-radius:4px;background:#ead6d9}
#studioApp .biglwa-skeleton-hub .pr-caption{font:500 9px/1.2 Georgia,serif;color:#6f5461;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#studioApp .biglwa-skeleton-hub .pr-toggle{align-self:start;border:1px solid #9a7080;border-radius:999px;background:#fff5ee;color:#4a3344;padding:3px 6px;font:800 9px/1 ui-monospace,monospace;text-transform:uppercase;cursor:pointer}
#studioApp .biglwa-skeleton-hub .pr-toggle[aria-pressed="true"]{background:#7b2d47;border-color:#7b2d47;color:#fff3e8}
#studioApp .biglwa-skeleton-hub .pr-empty{grid-column:1/-1;font:500 11px/1.4 Georgia,serif;color:#806776}
#studioApp .biglwa-skeleton-hub .pr-status{min-height:14px;font:700 10px/1.3 ui-monospace,monospace;color:#7b2d47}
#studioApp .biglwa-skeleton-hub .pr-actions{display:flex;flex-wrap:wrap;gap:7px;padding-bottom:2px}
#studioApp .biglwa-skeleton-hub .pr-actions button{border:1px solid #9a7080;border-radius:7px;background:#fffaf5;color:#4a3344;padding:7px 10px;font:750 11px/1.2 system-ui;cursor:pointer}
#studioApp .biglwa-skeleton-hub .pr-actions .pr-primary{background:#7b2d47;border-color:#7b2d47;color:#fff3e8}
#studioApp .biglwa-skeleton-hub :is(.pr-actions button:disabled,.pr-toggle:disabled,.pr-row select:disabled){opacity:.55;cursor:not-allowed}
#studioApp .biglwa-skeleton-hub .pr-note{font:500 10px/1.4 Georgia,serif;color:#806776;margin:4px 0 0!important}
body.night-mode #studioApp #biglwaSkeletonHub :is(.skeleton-public-record>summary,.pr-identity b,.pr-status){color:#fff2ec!important}
body.night-mode #studioApp #biglwaSkeletonHub :is(.pr-row,.pr-image,.pr-toggle,.pr-actions button){background:#342c38!important;color:#fff2ec!important;border-color:#80677c!important}
body.night-mode #studioApp #biglwaSkeletonHub .pr-row select{background:#3d3340!important;color:#fff2ec!important;border-color:#80677c!important}
@media(max-width:680px){#studioApp .biglwa-skeleton-hub .pr-row{grid-template-columns:1fr}#studioApp .biglwa-skeleton-hub .pr-images{grid-template-columns:repeat(2,minmax(0,1fr))}}
body:not(.night-mode) #studioApp{--skeleton-rail-surface:#f7ede8}
body:not(.night-mode) #studioApp #biglwaSkeletonHub,
body:not(.night-mode) #studioApp #biglwaSkeletonHub :is(h2,h3,summary,label,strong,a){color:#392d37!important}
body:not(.night-mode) #studioApp #biglwaSkeletonHub :is(p,small,figcaption){color:#66545f!important}
body.night-mode #studioApp{--skeleton-rail-surface:#25212a}
body.night-mode #studioApp .skeleton-quick-actions :is(#skeletonKeyLauncher,#skeletonVeveLauncher){color:#fff2ec!important}
body.night-mode #studioApp .skeleton-quick-actions #skeletonKeyLauncher img{filter:brightness(0) invert(1)!important}
body.night-mode #studioApp #biglwaSkeletonHub{color:#f8f0f3!important}
body.night-mode #studioApp #biglwaSkeletonHub :is(h2,h3,summary,label,strong,a){color:#fff3ee!important}
body.night-mode #studioApp #biglwaSkeletonHub :is(p,small,figcaption){color:#dfcfd9!important}
body.night-mode #studioApp #biglwaSkeletonHub :is(.tour-symbol-key,.skeleton-hint-setting,.biglwa-skeleton-squares button,.skeleton-model-widget){
background:#342c38!important;color:#fff2ec!important;border-color:#80677c!important
}
body.night-mode #studioApp #biglwaSkeletonHub :is(.tour-symbol-mark,svg,.skeleton-tile-glyph){color:#fff2ec!important}
body.night-mode #studioApp #biglwaSkeletonHub .tour-symbol-mark img{filter:brightness(0) invert(1)!important}
body.night-mode #studioApp #biglwaSkeletonHub .skeleton-hint-setting{color:#fff2ec!important}

#studioApp .skeleton-quick-actions :is(#skeletonKeyLauncher,#skeletonVeveLauncher){
background:rgba(70,156,101,.12)!important;
border:1px solid rgba(46,113,70,.25)!important;
color:#2a6b46!important;
}
#studioApp .skeleton-quick-actions #skeletonKeyLauncher img{
filter:brightness(0) saturate(100%) invert(32%) sepia(16%) saturate(1542%) hue-rotate(90deg) brightness(90%)!important;
}
#studioApp .skeleton-quick-actions :is(#skeletonKeyLauncher,#skeletonVeveLauncher):is(:hover,:focus-visible){
background:rgba(70,156,101,.24)!important;
border-color:#3b8c5a!important;
outline:2px solid #569c70!important;outline-offset:1px;
}
body.night-mode #studioApp .skeleton-quick-actions :is(#skeletonKeyLauncher,#skeletonVeveLauncher){
background:rgba(97,184,129,.17)!important;
border-color:rgba(162,225,186,.40)!important;
color:#c4f2d2!important;
}
body.night-mode #studioApp .skeleton-quick-actions #skeletonKeyLauncher img{
filter:brightness(0) saturate(100%) invert(83%) sepia(29%) saturate(297%) hue-rotate(84deg) brightness(103%)!important;
}
body.night-mode #studioApp .skeleton-quick-actions :is(#skeletonKeyLauncher,#skeletonVeveLauncher):is(:hover,:focus-visible){
background:rgba(97,184,129,.30)!important;outline-color:#a4d8b6!important;
}

#studioApp .manifesto-card.is-skeleton-open{
min-height:0!important;max-height:min(620px,76vh)!important;
height:auto!important;overflow:hidden!important;isolation:isolate!important;
padding:38px 13px 12px!important
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-skeleton-hub{
flex:0 1 auto!important;min-height:0!important;
max-height:calc(min(620px,76vh) - 56px)!important;
overflow-y:auto!important;overflow-x:hidden!important;
overscroll-behavior:contain;scrollbar-width:thin
}
#studioApp .biglwa-skeleton-title{
display:grid!important;grid-template-columns:30px minmax(0,1fr)!important;
align-items:start!important;gap:10px!important;padding:0 0 12px!important
}
#studioApp .biglwa-skeleton-title .skeleton-title-mark{
position:relative!important;display:block!important;width:30px!important;height:39px!important
}
#studioApp .biglwa-skeleton-title .skeleton-title-mark img{
width:29px!important;height:38px!important;display:block!important;object-fit:contain!important
}
#studioApp .skeleton-green-cue{
position:absolute!important;top:0!important;right:-3px!important;
display:block!important;width:10px!important;height:10px!important;
border:2px solid #fff5ea!important;border-radius:50%!important;
background:#51a96b!important;box-sizing:content-box!important;pointer-events:none!important
}
#studioApp .biglwa-skeleton-hub .skeleton-quick-actions {display:flex;align-items:center;justify-content:flex-start;margin:0 0 3px}
#studioApp .biglwa-skeleton-hub .skeleton-quick-actions .skeleton-settings {display:inline-flex!important;align-items:center;min-height:29px;padding:6px 12px;border-radius:8px;background:#fff5eabb;color:#513542;font:700 11px/1.2 system-ui,sans-serif;text-decoration:underline;text-underline-offset:2px}
#studioApp .biglwa-skeleton-title .skeleton-title-copy{
display:flex!important;flex-direction:column!important;align-items:flex-start!important;
gap:9px!important;min-width:0!important
}
#studioApp .biglwa-skeleton-title .skeleton-settings{
grid-column:auto!important;justify-self:auto!important;position:static!important;
display:inline-flex!important;align-self:flex-start!important;margin:0!important
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions{
position:absolute!important;right:12px!important;top:9px!important;
display:flex!important;gap:9px!important;align-items:center!important;
z-index:8!important;margin:0!important
}
#studioApp .manifesto-card .biglwa-tour-actions :is(.skeleton-window-minimize,.skeleton-window-close){
appearance:none!important;display:block!important;flex:0 0 16px!important;
width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;
padding:0!important;border:1px solid #49373975!important;border-radius:50%!important;
font-size:0!important;line-height:0!important;cursor:pointer!important;
box-shadow:0 1px 2px #2d1a263b!important
}
#studioApp .manifesto-card .biglwa-tour-actions .skeleton-window-minimize{background:#f0d251!important}
#studioApp .manifesto-card .biglwa-tour-actions .skeleton-window-close{background:#e86771!important}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed{
min-height:0!important;max-height:none!important;overflow:hidden!important;
padding:30px 12px 9px!important
}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-hub{
overflow:hidden!important;max-height:none!important;gap:0!important
}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-hub > :not(.biglwa-skeleton-title){display:none!important}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-title{
padding-bottom:0!important;border-bottom:0!important
}
#studioApp .manifesto-card.is-skeleton-collapsed .skeleton-settings{display:none!important}
#studioApp .biglwa-skeleton-hub{
background:color-mix(in srgb,rgb(var(--aura-rgb,216,95,109)) 67%,#fff6ed)!important;
border:1px solid color-mix(in srgb,rgb(var(--aura-rgb,216,95,109)) 77%,#ffffff)!important
}
body.night-mode #studioApp .biglwa-skeleton-hub{
background:color-mix(in srgb,rgb(var(--aura-rgb,216,95,109)) 47%,#29212b)!important;
border-color:rgba(var(--aura-rgb,216,95,109),.85)!important
}

#studioApp .masonry:not(.biglwa-free-layout) > .manifesto-card.is-skeleton-open{order:-1000!important;grid-row-start:1!important;grid-column-start:1!important}
#studioApp .masonry > .manifesto-card.is-skeleton-open{
background:color-mix(in srgb,rgb(var(--aura-rgb,216,95,109)) 60%,#f7eee6)!important;
background-image:none!important;border:1px solid rgba(var(--aura-rgb,216,95,109),.54)!important;
border-radius:17px!important;box-shadow:0 6px 16px rgba(32,20,27,.12)!important;
padding:39px 13px 13px!important;
}
#studioApp .masonry > .manifesto-card.is-skeleton-open > #biglwaSkeletonHub{
background:transparent!important;background-image:none!important;
border:0!important;box-shadow:none!important;border-radius:0!important;
padding:0!important;margin:0!important;width:100%!important;max-width:100%!important;
}
body.night-mode #studioApp .masonry > .manifesto-card.is-skeleton-open{
background:color-mix(in srgb,rgb(var(--aura-rgb,216,95,109)) 42%,#231d29)!important;
border-color:rgba(var(--aura-rgb,216,95,109),.68)!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions{
top:13px!important;right:14px!important;gap:7px!important;
height:12px!important;align-items:center!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions button.skeleton-window-minimize,
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions button.skeleton-window-close,
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions button[data-tour-dismiss]{
appearance:none!important;display:block!important;position:relative!important;
width:12px!important;height:12px!important;min-width:12px!important;min-height:12px!important;
max-width:12px!important;max-height:12px!important;flex:0 0 12px!important;
padding:0!important;margin:0!important;line-height:0!important;font-size:0!important;
border-radius:50%!important;border:1px solid rgba(48,33,38,.42)!important;
box-shadow:none!important;transform:none!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions button.skeleton-window-minimize{
background:#edca43!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-tour-actions button.skeleton-window-close{
background:#e56b6b!important;
}
#studioApp .biglwa-skeleton-title .skeleton-title-mark{
position:relative!important;width:26px!important;height:40px!important;
align-self:start!important;margin-top:2px!important
}
#studioApp .biglwa-skeleton-title .skeleton-title-mark img{
width:26px!important;height:40px!important;object-fit:contain!important
}
#studioApp .biglwa-skeleton-title .skeleton-title-mark .skeleton-green-cue{
position:absolute!important;left:10px!important;top:7px!important;right:auto!important;
width:5px!important;height:5px!important;border:0!important;border-radius:50%!important;
background:#52ae71!important;box-shadow:none!important;pointer-events:none!important;
}
#studioApp .biglwa-skeleton-title .skeleton-title-copy{gap:5px!important}
#studioApp .biglwa-skeleton-title .skeleton-settings{padding:5px 8px!important}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed{padding:29px 13px 10px!important}


#studioApp .masonry > .manifesto-card.is-skeleton-open{padding:19px 13px 12px!important}
#studioApp .manifesto-card.is-skeleton-open > #biglwaSkeletonHub{
max-height:calc(min(620px,76vh) - 34px)!important;overflow-y:auto!important;min-height:0!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-skeleton-title{
margin:0!important;padding:0 0 10px!important;min-height:46px!important;align-items:start!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-skeleton-title .skeleton-title-mark{
align-self:start!important;margin:0!important;
}
#studioApp .manifesto-card.is-skeleton-open .biglwa-skeleton-title .skeleton-title-copy{
margin:0!important;padding:0!important;
}
#studioApp .masonry > .manifesto-card.is-skeleton-open.is-skeleton-collapsed{
padding:14px 13px 9px!important;min-height:70px!important;max-height:none!important;
}
#studioApp .manifesto-card.is-skeleton-collapsed > #biglwaSkeletonHub{
overflow:visible!important;max-height:none!important;
}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-title{
padding:0!important;min-height:46px!important;align-items:center!important;
}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-title .skeleton-title-copy{
justify-content:center!important;
}
#studioApp .manifesto-card.is-skeleton-collapsed .biglwa-skeleton-title h2{
display:block!important;visibility:visible!important;
font-size:clamp(19px,2vw,29px)!important;line-height:1.2!important;
}
#studioApp .manifesto-card .skeleton-green-cue{display:none!important}
#studioApp .manifesto-card.is-skeleton-open .skeleton-pin-marker{
display:block!important;position:absolute!important;top:3px!important;left:50%!important;
width:22px!important;height:22px!important;z-index:7!important;
transform:translateX(-50%)!important;pointer-events:none!important;
border:0!important;background:transparent!important;box-shadow:none!important;
}
#studioApp .manifesto-card .skeleton-pin-marker img{
display:block!important;width:22px!important;height:22px!important;object-fit:contain!important;filter:none!important;
}
#studioApp .biglwa-skeleton-hub .skeleton-visibility-note{
margin:3px 9px 5px!important;font:500 11px/1.4 system-ui!important;color:inherit!important;
}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols{
grid-template-columns:1fr!important;max-height:280px!important;overflow:auto!important;
}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-item{
display:flex!important;align-items:center!important;gap:9px!important;min-width:0!important;
padding:5px 7px!important;border-bottom:1px solid rgba(80,50,66,.12)!important;
}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-mark{display:grid!important;place-items:center!important;flex:0 0 30px!important;width:30px!important;height:30px!important;font-size:20px!important;line-height:1!important;overflow:visible!important;color:#392d37!important}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-mark :is(.sidebar-route-icon,.card-icon,.tour-canonical-symbol,.hero-shortcut-icon){display:grid!important;place-items:center!important;visibility:visible!important;opacity:1!important;width:28px!important;height:28px!important;min-width:0!important;max-width:28px!important;margin:0!important;color:inherit!important}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-mark :is(img,svg){display:block!important;visibility:visible!important;opacity:1!important;width:24px!important;height:24px!important;object-fit:contain!important}
body.night-mode #studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-mark{color:#fff2ec!important}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .tour-symbol-description{
flex:1 1 auto!important;min-width:0!important;
}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .widget-audience-lock{
display:inline-flex!important;align-items:center!important;justify-content:center!important;
flex:0 0 32px!important;width:32px!important;height:30px!important;min-width:32px!important;
padding:1px!important;margin-left:auto!important;background:rgba(255,255,255,.32)!important;
border:1px solid rgba(70,45,65,.26)!important;border-radius:8px!important;
font-size:17px!important;cursor:pointer!important;
}
#studioApp .biglwa-skeleton-hub #biglwaSkeletonSymbols .widget-audience-lock:focus-visible{
outline:2px solid currentColor!important;outline-offset:2px!important;
}
@media(max-width:480px){
#studioApp .manifesto-card.is-skeleton-open .skeleton-pin-marker{
left:auto!important;right:57px!important;transform:none!important;
}
}


/* Login-card treatment for Skeleton Key. The expanded window grows with its contents. */
#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed){
  position:relative!important;display:flex!important;flex-direction:column!important;
  min-height:0!important;height:auto!important;max-height:none!important;overflow:visible!important;
  padding:31px 12px 14px!important;isolation:isolate!important;
  background:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;
  background-image:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;
  border:1px solid #b98f81!important;border-radius:15px!important;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.9),0 8px 22px rgba(31,10,17,.14)!important;
}
#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed)::before{
  content:"";position:absolute;left:13px;top:10px;width:43px;height:12px;pointer-events:none;z-index:2;
  background:radial-gradient(circle at 6px 6px,#e35d67 0 5px,transparent 5.8px),radial-gradient(circle at 21px 6px,#e8bf4c 0 5px,transparent 5.8px),radial-gradient(circle at 36px 6px,#57a46e 0 5px,transparent 5.8px);
}
#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed)>#biglwaSkeletonHub{
  position:relative!important;display:grid!important;flex:0 0 auto!important;min-width:0!important;
  width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;
  overflow:visible!important;overflow-y:visible!important;overflow-x:visible!important;
  padding:19px 14px 16px!important;margin:0!important;box-sizing:border-box!important;
  color:#514047!important;background:linear-gradient(145deg,#fffdf8,#f7eee7)!important;
  border:1px dashed #b9a79e!important;border-radius:10px!important;
  box-shadow:inset 0 0 0 4px rgba(255,255,255,.56)!important;scrollbar-width:auto!important;overscroll-behavior:visible!important;
}
#studioApp #biglwaSkeletonHub .biglwa-skeleton-title{
  align-items:center!important;gap:10px!important;padding:0 54px 13px 0!important;border-bottom:1px solid rgba(105,63,76,.16)!important;margin:0 0 12px!important;
}
#studioApp #biglwaSkeletonHub .skeleton-title-mark img{filter:none!important;opacity:1!important}
#studioApp #biglwaSkeletonHub .skeleton-title-copy h2{
  margin:0!important;color:#6e3449!important;font:400 clamp(25px,5vw,34px)/1.05 "CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;text-shadow:none!important;
}
#studioApp #biglwaSkeletonHub .skeleton-quick-actions{gap:8px!important;align-items:center!important}
#studioApp #biglwaSkeletonHub .skeleton-quick-actions :is(a,button){
  border:1px dashed #a86e70!important;border-radius:6px!important;background:#fffaf4!important;color:#633448!important;box-shadow:0 2px 0 rgba(105,47,66,.12)!important;
}
#studioApp #biglwaSkeletonHub>details,
#studioApp #biglwaSkeletonHub .skeleton-public-record{
  min-width:0!important;max-width:100%!important;overflow:visible!important;background:rgba(255,255,255,.54)!important;
  border:1px solid #e3d3c9!important;border-radius:8px!important;padding:11px 12px!important;margin:0!important;color:#514047!important;box-shadow:none!important;
}
#studioApp #biglwaSkeletonHub>details>summary,
#studioApp #biglwaSkeletonHub .skeleton-public-record>summary{color:#72384e!important;font:700 13px/1.3 Georgia,"Times New Roman",serif!important;letter-spacing:.025em!important}
#studioApp #biglwaSkeletonHub :is(p,small,figcaption){color:#68545a!important}
#studioApp #biglwaSkeletonHub :is(input,select,textarea){
  box-sizing:border-box!important;max-width:100%!important;background:#fffdf9!important;border:1px dashed #c4aaa0!important;
  border-radius:6px!important;color:#47333b!important;color-scheme:light!important;
}
#studioApp #biglwaSkeletonHub .pr-row{background:#fffdf8!important;border:1px dashed #d5beb3!important;border-radius:7px!important}
#studioApp #biglwaSkeletonHub .skeleton-hint-setting{
  background:#fffaf4!important;border:1px dashed #d6beb5!important;border-radius:7px!important;color:#5e4650!important;padding:10px 12px!important;
}
#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed) .biglwa-skeleton-hub,
#studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed) #biglwaSkeletonHub{min-height:0!important;max-height:none!important;overflow:visible!important}
html body.night-mode #studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed){
  background:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;background-image:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;
  color:#514047!important;border-color:#b98f81!important;
}
html body.night-mode #studioApp .manifesto-card.is-skeleton-open:not(.is-skeleton-collapsed) #biglwaSkeletonHub{
  background:linear-gradient(145deg,#fffdf8,#f7eee7)!important;color:#514047!important;border-color:#b9a79e!important;
}

/* The minimized/title-only Skeleton Key keeps the same login-card material. */
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed{
  position:relative!important;display:block!important;min-height:70px!important;height:auto!important;
  max-height:none!important;overflow:hidden!important;padding:28px 13px 9px!important;
  background:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;
  background-image:linear-gradient(145deg,#fffaf2 0%,#f8eee5 100%)!important;
  border:1px solid #b98f81!important;border-radius:13px!important;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.85),0 5px 14px rgba(31,10,17,.12)!important;
  color:#514047!important;
}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed::before{
  content:"";position:absolute;left:13px;top:8px;width:43px;height:12px;pointer-events:none;z-index:2;
  background:radial-gradient(circle at 6px 6px,#e35d67 0 5px,transparent 5.8px),radial-gradient(circle at 21px 6px,#e8bf4c 0 5px,transparent 5.8px),radial-gradient(circle at 36px 6px,#57a46e 0 5px,transparent 5.8px);
}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed>#biglwaSkeletonHub{
  max-height:none!important;overflow:visible!important;padding:0!important;margin:0!important;
  border:0!important;border-radius:0!important;background:transparent!important;
  box-shadow:none!important;color:#514047!important;
}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed .biglwa-skeleton-title{
  min-height:42px!important;height:auto!important;padding:0 42px 0 0!important;margin:0!important;
  border:0!important;align-items:center!important;
}
#studioApp .manifesto-card.is-skeleton-open.is-skeleton-collapsed .skeleton-title-copy h2{
  display:block!important;visibility:visible!important;color:#6e3449!important;
  font:400 clamp(19px,4.4vw,26px)/1.1 "CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;
  text-shadow:none!important;
}

`;
document.head.append(css);
}
async function dismiss(){
currentUid=uid();
try{localStorage.setItem(key(),'1')}catch{}
card?.classList.remove('is-skeleton-open','is-skeleton-collapsed');
$('#biglwaSkeletonHub',card)?.setAttribute('hidden','');
window.dispatchEvent(new Event('biglwa:skeleton-layout-changed'));
card?.classList.add('is-tutorial-dismissed');
dialog?.close();
try{await window.BigLWAUserDirectory?.saveCustomizations?.({session:{studioTutorialDismissed:true}})}catch{}
}
function renderStep(){
if(!dialog)return;
const step=steps[index];
$('#biglwaTourPosition',dialog).textContent='Big LWA tutorial · '+(index+1)+' of '+steps.length+' · '+step.area;
renderTourTitle($('#biglwaTourTitle',dialog),step);
const body=$('#biglwaTourBody',dialog);
body.textContent=step.body;
body.hidden=step.visual==='symbols';
const legend=$('#biglwaTourSymbolLegend',dialog);
legend.hidden=step.visual!=='symbols';
if(!legend.hidden)renderSymbolKey(legend);
const back=$('[data-tour-back]',dialog),next=$('[data-tour-next]',dialog),tryIt=$('[data-tour-try]',dialog);
back.disabled=index===0;next.textContent=index===steps.length-1?'Finish and remove tutorial':'Next →';
tryIt.hidden=!step.key;tryIt.textContent='Open '+step.area+' ↗';
}
function ensureDialog(){
if(dialog)return dialog;
dialog=document.createElement('dialog');dialog.id='biglwaTutorialDialog';dialog.className='biglwa-dialog';dialog.setAttribute('aria-labelledby','biglwaTourTitle');
dialog.innerHTML='<div class="tutorial-head"><span class="biglwa-dialog-lights" aria-hidden="true"><i></i><i></i><i></i></span><span id="biglwaTourPosition" class="tour-step"></span>'+
'<button type="button" data-tour-close aria-label="Close tutorial">×</button></div>'+
'<h2 id="biglwaTourTitle"></h2><p id="biglwaTourBody"></p>'+
'<ul id="biglwaTourSymbolLegend" class="tour-symbol-key" aria-label="Big LWA symbols and their destinations" hidden></ul>'+
'<div class="tour-controls"><button type="button" data-tour-back>← Back</button>'+
'<button type="button" data-tour-next>Next →</button>'+
'<button type="button" data-tour-try hidden>Open section ↗</button></div>';
dialog.addEventListener('click',event=>{
if(event.target===dialog||event.target.closest('[data-tour-close]')){dialog.close();return}
if(event.target.closest('[data-tour-back]')){index=Math.max(0,index-1);renderStep();return}
if(event.target.closest('[data-tour-next]')){
if(index===steps.length-1){dismiss();return}
index++;renderStep();return;
}
if(event.target.closest('[data-tour-try]')){
const route=steps[index].key;
dialog.close();
if(route)window.openBIGLWAModule?.(route);
}
});
document.body.append(dialog);return dialog;
}
function openTour(){
style();index=0;ensureDialog();renderStep();
if(!dialog.open)dialog.showModal();
}
function ensureSkeletonToolbar(){
const sidebar=$('#studioApp .sidebar'),top=sidebar?.querySelector('.sidebar-top');
if(sidebar)sidebar.setAttribute('aria-label','Skeleton Key');
if(top){
let quick=$('#biglwaSkeletonQuickActions',top);
if(!quick){quick=document.createElement('div');quick.id='biglwaSkeletonQuickActions';quick.className='skeleton-quick-actions';quick.setAttribute('role','group');quick.setAttribute('aria-label','Skeleton Key and Veve');top.prepend(quick)}
let launcher=$('#skeletonKeyLauncher',top);
if(!launcher){
launcher=document.createElement('button');launcher.id='skeletonKeyLauncher';launcher.type='button';launcher.className='biglwa-guide-launcher';
launcher.title='Skeleton Key';launcher.setAttribute('aria-label','Open Skeleton Key');
launcher.innerHTML='<img src="/assets/skeleton-keys-ankh.svg" alt="" aria-hidden="true">';
launcher.addEventListener('click',openSkeleton);
}
if(launcher.parentElement!==quick)quick.append(launcher);
let veve=$('#skeletonVeveLauncher',top);
if(!veve){
veve=document.createElement('button');veve.id='skeletonVeveLauncher';veve.className='skeleton-veve-launcher';
veve.type='button';veve.title='Open Veve';veve.setAttribute('aria-label','Open Veve');
veve.innerHTML='<span aria-hidden="true" class="skeleton-veve-mark">✺</span>';
veve.addEventListener('click',()=>{
const open=window.openBIGLWAModule||window.BigLWAOpenModule;
if(typeof open==='function')open('veve');
});
}
if(veve.parentElement!==quick)quick.append(veve);
}
$('#biglwaBodyGuide')?.remove();
return !!top;
}
function skeletonHub(){
if(!card)return null;
let hub=$('#biglwaSkeletonHub',card);
if(hub)return hub;
hub=document.createElement('section');hub.id='biglwaSkeletonHub';hub.className='biglwa-skeleton-hub';hub.hidden=true;
hub.setAttribute('aria-label','Skeleton Key for the individual');
hub.innerHTML='<div class="biglwa-skeleton-title"><span class="skeleton-title-mark" aria-hidden="true"><img src="/assets/skeleton-keys-ankh.svg" alt=""></span><div class="skeleton-title-copy"><h2>Skeleton Key</h2></div></div><div class="skeleton-quick-actions"><a class="skeleton-settings" href="/settings">Settings</a><button type="button" id="lwaAddBodyWidget" aria-label="Add widget to Body" title="Add widget to Body">+</button></div>'+
'<details class="skeleton-analytics-details"><summary>Account analytics · monthly</summary><section id="skeletonAnalytics" aria-label="Account analytics"></section></details>'+
'<details class="skeleton-body-legend"><summary>Body shadow key</summary><div class="skeleton-body-models">'+
'<figure style="--model-shadow:#d9c6ee"><div class="skeleton-model-widget"><i></i><span></span></div><figcaption>Individual</figcaption></figure>'+
'<figure style="--model-shadow:#f7cddd"><div class="skeleton-model-widget"><i></i><span></span></div><figcaption>Social</figcaption></figure>'+
'<figure style="--model-shadow:#f8d4b0"><div class="skeleton-model-widget"><i></i><span></span></div><figcaption>Political</figcaption></figure></div>'+
'<label class="skeleton-body-setting"><input type="checkbox" id="skeletonBodyIndicators" checked> Show body shadows on hover</label></details>'+ 
'<details class="skeleton-platform-key"><summary>Platform shadow key</summary><div class="skeleton-platform-content">'+
'<p class="skeleton-shadow-explanation">Each tile has one platform-colored shadow. Its ivory face stays consistent across the network.</p>'+
(window.BigLWAShadowKey?.render?.('skeleton')||'<p class="skeleton-shadow-explanation">Platform preview is loading.</p>')+
'</div></details>'+
'<details class="skeleton-symbol-details skeleton-symbol-visibility-details"><summary>Symbol &amp; visibility key</summary><p class="skeleton-visibility-note">Choose the lock beside a symbol to manage who can see its widget preview.</p><ul class="tour-symbol-key" id="biglwaSkeletonSymbols" aria-label="Studio symbols and widget visibility"></ul></details>'+
'<details class="skeleton-legal"><summary>LWA &amp; Order</summary><nav><a href="/legal/">LWA &amp; Order</a><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/rights">Rights</a><a href="/data-deletion">Data deletion</a></nav></details>'+
publicRecordMarkup()+
'<label class="skeleton-hint-setting"><input type="checkbox" id="skeletonHideHints"> Hide hover hints and previews</label>'+
'<details class="lwa-ui-options"><summary>UI (User Interface)</summary><div class="lwa-ui-prefs"><label>Studio layout<select id="lwaStudioView"><option value="grid">Classic grid</option><option value="slide">Slide · cards</option><option value="icons">Crossbar · icons</option></select></label><label class="lwa-desktop-toolbar-preference">Toolbar side <select id="lwaDesktopToolbarSide" aria-label="Desktop toolbar side"><option value="right">Right</option><option value="left">Left</option></select></label><button type="button" id="lwaNewFolder">New widget folder</button><small>Drag a widget by its handle and hold over another for 2.5 seconds. Release when the folder appears.</small></div></details>';
window.BigLWAStore?.shortcuts(hub);
hub.querySelectorAll(':scope > details').forEach(section=>section.addEventListener('toggle',()=>{if(section.open)hub.querySelectorAll(':scope > details').forEach(other=>{if(other!==section)other.open=false})}));
$('.skeleton-analytics-details',hub).addEventListener('toggle',event=>{if(event.target.open)window.BigLWAAccountInsights?.refresh?.()});
$('.skeleton-platform-key',hub).addEventListener('toggle',event=>{
if(!event.target.open)return;
const slot=$('.skeleton-platform-content',hub);
const markup=window.BigLWAShadowKey?.render?.('skeleton');
if(markup&&slot){
const obsolete=slot.querySelector('.module-shadow-key,.skeleton-shadow-explanation:last-child');
if(obsolete)obsolete.outerHTML=markup;
else slot.insertAdjacentHTML('beforeend',markup);
}
});
$('.skeleton-symbol-details',hub).addEventListener('toggle',event=>{
if(event.target.open)renderSymbolKey($('#biglwaSkeletonSymbols',hub));
});
const indicators=$('#skeletonBodyIndicators',hub);indicators.checked=window.BigLWAThreeBodies?.enabled?.()!==false;
indicators.addEventListener('change',()=>window.BigLWAThreeBodies?.setEnabled(indicators.checked));
const hints=$('#skeletonHideHints',hub);
hints.checked=window.BigLWAStableInteractions?.areHintsHidden?.()===true;
hints.addEventListener('change',()=>window.BigLWAStableInteractions?.setHintsHidden?.(hints.checked));
window.addEventListener('biglwa:hints-preference',event=>{
if(hints.isConnected)hints.checked=!!event.detail?.hidden;
});
const sideSelect=$('#lwaDesktopToolbarSide',hub);
const syncSide=()=>{try{sideSelect.value=localStorage.getItem('biglwaDesktopToolbarSideV1')==='left'?'left':'right'}catch{sideSelect.value='right'}};
syncSide();
sideSelect.addEventListener('change',()=>{
 try{localStorage.setItem('biglwaDesktopToolbarSideV1',sideSelect.value)}catch{}
 const app=$('#studioApp');if(app)app.dataset.lwaToolbarSide=sideSelect.value;
 window.dispatchEvent(new Event('biglwa:desktop-toolbar-side'));
});
window.addEventListener('biglwa:desktop-toolbar-side',syncSide);
initPublicRecord(hub);
card.appendChild(hub);
renderSymbolKey($('#biglwaSkeletonSymbols',hub));
window.BigLWAAccountInsights?.refresh?.();
return hub;
}
function publicRecordMarkup(){
const rows=PR_FIELDS.map(([key,label])=>'<div class="pr-row"><label for="pr-'+key+'">'+label+'</label><select id="pr-'+key+'" data-pr-field="'+key+'">'+PR_VOCAB.map(([value,text])=>'<option value="'+value+'">'+text+'</option>').join('')+'</select></div>').join('');
return '<details class="skeleton-public-record" open><summary>Public record · big law</summary>'+
'<p>Choose what BIG LWA may show when someone looks up your name. Nothing is public until you push.</p>'+
'<div class="pr-head"><span class="pr-avatar" aria-hidden="true">?</span><span class="pr-identity"><b class="pr-name">Your name</b><small class="pr-handle">@— · 0 chosen images</small></span></div>'+
'<label class="pr-row" for="pr-name-source">Publish as <select id="pr-name-source"><option value="profile">Public profile name</option><option value="chosen">Chosen name</option></select></label><p class="pr-note">A Push is public and can be indexed by search engines. To use your chosen name, first set its audience to Everyone in Edit profile and mark Name Public below.</p><div class="pr-rows">'+rows+'</div>'+
'<div class="pr-images" aria-label="Chosen images with per-image permissions"></div>'+
'<p class="pr-status" role="status">Not pushed yet</p>'+
'<div class="pr-actions"><button type="button" data-pr-action="preview">Preview public card</button><button type="button" class="pr-primary" data-pr-action="push">Push my record</button><button type="button" data-pr-action="unpublish">Unpublish</button></div>'+
'<p class="pr-note">Google and other engines decide what to show. BIG LWA publishes eligible, honest structured data; it does not buy or guarantee search placement.</p></details>';
}
async function prMember(owner){
if(!prAuthPromise)prAuthPromise=Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]).then(([app,auth])=>auth.getAuth(app.getApps()[0])).catch(error=>{prAuthPromise=null;throw error});
const auth=await prAuthPromise;
await auth.authStateReady();
const member=auth.currentUser;
if(uid()!==owner||!member||member.uid!==owner)throw Error('Sign in to save your public record.');
return member;
}
async function prRequest(path,body){
const owner=uid();
if(owner==='guest')throw Error('Sign in to save your public record.');
const member=await prMember(owner);
const response=await fetch(PR_BASE+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+await member.getIdToken(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
if(uid()!==owner)throw Error('Account changed. Try again.');
let data={};
try{data=await response.json()}catch{}
if(!response.ok)throw Error(data.error||'Save failed · please retry');
await prMember(owner);
return data;
}
function initPublicRecord(hub){
const section=$('.skeleton-public-record',hub);
const status=$('.pr-status',section),avatar=$('.pr-avatar',section),name=$('.pr-name',section),handle=$('.pr-handle',section);
const selects=[...section.querySelectorAll('[data-pr-field]')],images=$('.pr-images',section);
const preview=$('[data-pr-action="preview"]',section),push=$('[data-pr-action="push"]',section),unpublish=$('[data-pr-action="unpublish"]',section);
const buttons=[preview,push,unpublish];const nameSource=$('#pr-name-source',section);
const blank=()=>({owner:uid(),username:'',name:'',chosenName:'',chosenNameAudience:'private',nameSource:'profile',photo:'',fields:Object.fromEntries(PR_FIELDS.map(([key])=>[key,'private'])),images:[],available:[],published:false,pushedAt:'',dirty:false,busy:'',loaded:false});
let state=blank(),saveTimer=0,saving=null;
const stale=(owner,generation)=>owner!==uid()||generation!==prGeneration;
const message=()=>{
if(uid()==='guest')return 'Sign in to save your public record.';
if(state.busy)return state.busy;
if(state.error)return state.error;
if(!state.username)return 'Choose a username to publish your public record.';
if(state.dirty)return 'Draft changes · not pushed yet';
if(state.published&&state.pushedAt)return 'Pushed '+String(state.pushedAt).slice(0,16).replace('T',' ')+' UTC · preview only';
return 'Not pushed yet';
};
const setStatus=()=>{status.textContent=message()};
const render=()=>{
const ready=uid()!=='guest'&&!!state.username;
selects.forEach(select=>{select.disabled=!ready;select.value=PR_VOCAB.some(([value])=>value===state.fields[select.dataset.prField])?state.fields[select.dataset.prField]:'private'});
buttons.forEach(button=>button.disabled=!ready||!!state.busy);
nameSource.disabled=!ready||!!state.busy;nameSource.querySelector('[value="chosen"]').disabled=!state.chosenName||state.chosenNameAudience!=='public';nameSource.value=state.nameSource;
const publicName=state.nameSource==='chosen'?state.chosenName:state.name;name.textContent=state.fields.name==='public'?(publicName||'@'+state.username):'@'+(state.username||'—');
handle.textContent='@'+(state.username||'—')+' · '+state.images.filter(image=>image.public).length+' chosen images';
const initial=((name.textContent||'?').trim().charAt(0).toUpperCase()||'?');
avatar.textContent=state.photo?'':initial;
avatar.style.backgroundImage=state.photo?'url("'+state.photo.replace(/["']/g,'')+'")':'';
images.replaceChildren();
if(!state.available.length){const empty=document.createElement('p');empty.className='pr-empty';empty.textContent='No approved images available yet. Publish media to MyFeed first.';images.append(empty)}
else for(const item of state.available){
const card=document.createElement('span');card.className='pr-image';
const thumb=document.createElement('img');thumb.src=item.url;thumb.alt='';thumb.loading='lazy';
const caption=document.createElement('span');caption.className='pr-caption';caption.textContent=item.caption||'Chosen image';
const toggle=document.createElement('button');toggle.type='button';toggle.className='pr-toggle';toggle.disabled=!ready||!!state.busy;
const index=state.images.findIndex(entry=>entry.url===item.url);
const wasPublic=index<0?item.public===true:state.images[index].public===true;
toggle.textContent=wasPublic?'Public':'Private';
toggle.setAttribute('aria-pressed',String(wasPublic));
toggle.setAttribute('aria-label',(item.caption||'Chosen image')+' permission: '+(wasPublic?'Public':'Private'));
toggle.addEventListener('click',()=>{
const next=!wasPublic;
if(next&&state.images.filter(entry=>entry.public).length>=12){state.error='You can choose up to 12 images.';setStatus();return}
state.error='';state.dirty=true;
if(index<0)state.images=[...state.images,prImage({url:item.url,caption:item.caption,public:next})].slice(0,12);
else state.images[index]={...state.images[index],public:next};
render();scheduleSave();
});
card.append(thumb,caption,toggle);images.append(card);
}
setStatus();
};
const saveNow=async()=>{
clearTimeout(saveTimer);
if(!state.username||uid()==='guest')return;
if(saving)return saving;
const owner=state.owner,generation=prGeneration;
state.busy='Saving draft…';state.error='';render();
saving=prRequest('/draft',{username:state.username,fields:state.fields,images:state.images,nameSource:state.nameSource}).then(()=>{
if(stale(owner,generation))return;
state.busy='';
}).catch(error=>{
if(stale(owner,generation))return;
state.busy='';state.error='Save failed · please retry';throw error;
}).finally(()=>{
saving=null;
if(!stale(owner,generation))render();
});
return saving;
};
const scheduleSave=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(()=>{saveNow().catch(()=>{})},450)};
const load=async()=>{
const owner=uid(),generation=prGeneration;
if(owner==='guest'){state=blank();render();return}
state.busy='Loading your public record…';state.loaded=true;render();
try{
const profile=await (window.BigLWAUserDirectory?.loadProfile?.()||Promise.resolve(null)).catch(()=>null);
if(stale(owner,generation))return;
const detail=profile?.profile||{};
const username=String(detail.username||window.__biglwaIdentity?.username||'').replace(/^@/,'').toLowerCase();
state.username=/^[a-z0-9._-]{5,24}$/.test(username)?username:'';
state.chosenName=String(detail.chosenName||'').slice(0,60);state.chosenNameAudience=detail.chosenNameAudience||'private';state.name=state.chosenName?(state.chosenNameAudience==='public'?state.chosenName:''):String(detail.name||'').slice(0,80);
const photo=prSafeUrl(window.__biglwaIdentity?.avatarUrl);
state.photo=/^https:\/\/(?:biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/(?:profile-photo|feed-image)\/|(?:www\.)?360sona\.com\/)/.test(photo)?photo:'';
if(!state.username){state.busy='';render();return}
const data=await prRequest('/draft?username='+encodeURIComponent(state.username));
if(stale(owner,generation))return;
const draft=data?.draft||{},fields=Object.fromEntries(PR_FIELDS.map(([key])=>[key,'private']));
for(const [key] of PR_FIELDS)if(PR_VOCAB.some(([value])=>value===draft.fields?.[key]))fields[key]=draft.fields[key];
state.fields=fields;state.nameSource=draft.nameSource==='chosen'&&state.chosenNameAudience==='public'&&state.chosenName?'chosen':'profile';
state.available=(Array.isArray(data?.availableImages)?data.availableImages:[]).slice(0,12).map(prImage).filter(image=>image.url);
const saved=(Array.isArray(draft.images)?draft.images:[]).slice(0,12).map(prImage);
state.images=state.available.map(image=>{const match=saved.find(entry=>entry.url===image.url);return match?{...image,public:match.public===true}:image});
state.published=data?.published===true;
state.pushedAt=data?.pushedAt||'';
state.dirty=false;state.busy='';state.error='';
}catch(error){if(stale(owner,generation))return;state.busy='';state.error='Save failed · please retry'}
render();
};
nameSource.addEventListener('change',()=>{state.nameSource=nameSource.value;state.dirty=true;state.error='';render();scheduleSave()});
selects.forEach(select=>select.addEventListener('change',()=>{
if(select.disabled)return;
state.fields[select.dataset.prField]=select.value;state.dirty=true;state.error='';
render();scheduleSave();
}));
preview.addEventListener('click',()=>{
if(!state.username){state.error='Choose a username to publish your public record.';setStatus();return}
const opened=window.open(location.origin+'/'+encodeURIComponent(state.username),'_blank','noopener,noreferrer');
if(!opened){state.error='Preview was blocked by your browser.';setStatus()}
});
push.addEventListener('click',async()=>{
if(state.busy||!state.username)return;
if(state.nameSource==='chosen'&&(state.chosenNameAudience!=='public'||!state.chosenName||state.fields.name!=='public')){state.error='Set your chosen name to Everyone and Name to Public before pushing.';setStatus();return}
if(!window.confirm('Publish your public record? Only fields marked Public will be shown and may be indexed by search engines.'))return;
const owner=state.owner,generation=prGeneration;
state.busy='Pushing your record…';state.error='';render();
try{
await saveNow();
if(stale(owner,generation))return;
const result=await prRequest('/push',{username:state.username});
if(stale(owner,generation))return;
state.published=true;state.dirty=false;state.pushedAt=result?.pushedAt||new Date().toISOString();state.busy='';
}catch(error){if(stale(owner,generation))return;state.busy='';state.error='Save failed · please retry'}
render();
});
unpublish.addEventListener('click',async()=>{
if(state.busy||!state.username)return;
if(state.published&&!window.confirm('Unpublish your public record? It will stop appearing in BIG LWA search.'))return;
const owner=state.owner,generation=prGeneration;
state.busy='Unpublishing your record…';state.error='';render();
try{
await prRequest('/unpublish',{username:state.username});
if(stale(owner,generation))return;
state.published=false;state.dirty=false;state.pushedAt='';state.busy='';
}catch(error){if(stale(owner,generation))return;state.busy='';state.error='Save failed · please retry'}
render();
});
section.addEventListener('toggle',event=>{if(event.target.open&&!state.loaded&&uid()!=='guest')load()});
const reloadIdentity=()=>{clearTimeout(saveTimer);prGeneration++;state=blank();render();if(uid()!=='guest')load()};window.addEventListener('biglwa:identity-updated',reloadIdentity);window.addEventListener('biglwa:chosen-name-updated',reloadIdentity);
render();
if(uid()!=='guest')load();
}
function pinSkeleton(){
const parent=card?.parentElement;
if(parent?.matches("#studioApp .masonry")&&card.classList.contains("is-skeleton-open")&&parent.firstElementChild!==card)parent.prepend(card);
}
function openSkeleton(){
if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return;
if(!card?.isConnected)attach();
if(!card)return;
const hub=skeletonHub();
if(!hub)return;
card.classList.remove('is-tutorial-dismissed','is-skeleton-collapsed');
card.classList.add('is-skeleton-open');
hub.hidden=false;
const legend=$('#biglwaSkeletonSymbols',hub);if(legend)renderSymbolKey(legend);
pinSkeleton();
const minimize=card.querySelector('[data-skeleton-minimize]');
if(minimize){minimize.setAttribute('aria-expanded','true');minimize.setAttribute('aria-label','Minimize Skeleton Key');minimize.title='Minimize Skeleton Key'}
window.dispatchEvent(new Event('biglwa:skeleton-layout-changed'));
card.scrollIntoView?.({behavior:'smooth',block:'nearest'});
}

function openAnalytics(metric='followers'){
if(document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return false;
const workspace=$('#moduleWorkspace');
if(workspace&&!workspace.hidden){
const back=$('#moduleBack');
if(back)back.click();
}
if(!card?.isConnected)attach();
openSkeleton();
const hub=$('#biglwaSkeletonHub',card||document);
const details=hub?.querySelector('.skeleton-analytics-details');
if(!details)return false;
details.open=true;
window.BigLWAAccountInsights?.refresh?.();
requestAnimationFrame(()=>{
const target=hub.querySelector('[data-metric="'+String(metric).replace(/[^a-z]/g,'')+'"]')||details.querySelector('summary');
details.scrollIntoView?.({behavior:'smooth',block:'center'});
const summary=details.querySelector('summary');
summary?.setAttribute('tabindex','-1');
summary?.focus?.({preventScroll:true});
});
return true;
}
function attach(){
const previewView=window.__biglwaPublicStorageView===true||document.documentElement.classList.contains('biglwa-preview-mode');
style();
if(!previewView)ensureSkeletonToolbar();
const next=$('#studioApp .manifesto-card');
if(!next)return false;
card=next;style();currentUid=uid();
// Public preview keeps the existing read-only symbol guide, but never adds
// owner window controls or a second Veve launcher inside the hidden sidebar.
if(previewView){skeletonHub();return true}
if(!card.querySelector('.skeleton-pin-marker')){
const marker=document.createElement('span');marker.className='skeleton-pin-marker';
marker.setAttribute('aria-hidden','true');
const pin=document.createElement('img');pin.src='/assets/skeleton-key-pin-32.png?v=20261029-1';pin.alt='';
pin.width=22;pin.height=22;marker.append(pin);card.append(marker);
}
if(!card.classList.contains('is-skeleton-open'))card.classList.toggle('is-tutorial-dismissed',readDismissed());
const hub=skeletonHub();
if(!readDismissed()){card.classList.add('is-skeleton-open');hub.hidden=false}
pinSkeleton();
let actions=$('.biglwa-tour-actions',card);
if(!actions){actions=document.createElement('div');actions.className='biglwa-tour-actions';card.append(actions)}
actions.setAttribute('role','group');actions.setAttribute('aria-label','Skeleton Key window controls');
if(!actions.querySelector('[data-skeleton-minimize]')){
const minimize=document.createElement('button');minimize.type='button';minimize.dataset.skeletonMinimize='';
minimize.className='skeleton-window-minimize';minimize.title='Minimize Skeleton Key';
minimize.setAttribute('aria-label','Minimize Skeleton Key');minimize.setAttribute('aria-expanded','true');
minimize.addEventListener('click',()=>{
const collapsed=card.classList.toggle('is-skeleton-collapsed');
minimize.setAttribute('aria-expanded',String(!collapsed));
minimize.setAttribute('aria-label',collapsed?'Expand Skeleton Key':'Minimize Skeleton Key');
minimize.title=collapsed?'Expand Skeleton Key':'Minimize Skeleton Key';
window.dispatchEvent(new Event('biglwa:skeleton-layout-changed'));
});
actions.prepend(minimize);
}
if(!actions.querySelector('[data-tour-dismiss]')){
const remove=document.createElement('button');remove.type='button';remove.dataset.tourDismiss='';
remove.className='skeleton-window-close';remove.title='Close Skeleton Key';
remove.setAttribute('aria-label','Close Skeleton Key');
actions.append(remove);remove.addEventListener('click',dismiss);
}
if(new URLSearchParams(location.search).get('tutorial')==='1'){
history.replaceState(history.state,'',location.pathname+location.hash);
queueMicrotask(openTour);
}
return true;
}
window.addEventListener('biglwa:identity-updated',()=>{if(card){currentUid=uid();card.classList.toggle('is-tutorial-dismissed',readDismissed())}});
window.addEventListener('biglwa:customization-remote',event=>{
if(event.detail?.customization?.session?.studioTutorialDismissed===true){
try{localStorage.setItem(key(),'1')}catch{}
card?.classList.add('is-tutorial-dismissed');
}
});
document.addEventListener('biglwa:module-close',attach);
document.addEventListener('biglwa:widget-symbols-ready',()=>{const legend=$('#biglwaSkeletonSymbols');if(legend)renderSymbolKey(legend)});
window.addEventListener('biglwa:session-verified',()=>{const legend=$('#biglwaSkeletonSymbols');if(legend)renderSymbolKey(legend)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});
window.BigLWASiteGuide={open:openTour,openKeys:openSkeleton,openAnalytics};
let pending=false;
const observer=new MutationObserver(()=>{
if(card?.isConnected && card.classList.contains('is-skeleton-open') && card.parentElement?.matches('#studioApp .masonry') && card.parentElement.firstElementChild!==card)pinSkeleton();
if(card?.isConnected && $('.biglwa-tour-actions',card) &&
$('#skeletonKeyLauncher') && $('#biglwaSkeletonHub'))return;
if(pending)return;
pending=true;
requestAnimationFrame(()=>{pending=false;attach()});
});
observer.observe(document.documentElement,{subtree:true,childList:true});
attach();
})();
