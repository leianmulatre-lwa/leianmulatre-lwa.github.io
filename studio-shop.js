(()=>{
'use strict';
const key='biglwaShopLooksV1';
const storageKey=()=>window.BigLWAStoragePolicy?.accepted(key)?key:key+':'+encodeURIComponent(owner());
const owner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&window.BigLWAAccountStorage?.uid;
const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;if(tag==='button')n.type='button';return n};
const head=['profile','scoreboard','aura','avatar','music','guest-check'];
const aliases={profile:'.profile-card',scoreboard:'.biglwa-profile-scoreboard,.profile-scoreboard,#profileScoreboard,[data-widget-id="real-rankings"],[data-widget-id="rank"]',music:'.music-card',aura:'.aura-card',avatar:'#avatar,.avatar-card','guest-check':'.guest-check-card',neck:'.hero-action-bar'};
const looks={neck:['pencil','pen'],head:['pearl','velvet'],widget:['chrome','stitch']};
const names={pencil:'No. 2 pencil',pen:'Midnight pen',pearl:'Pearl glass',velvet:'Red velvet',chrome:'Liquid chrome',stitch:'Aura stitch'};
const read=()=>{try{return owner()?JSON.parse(localStorage.getItem(storageKey()))||{}:{}}catch{return {}}};
let bannerPending=null;
const validBanner=v=>['on','off'].includes(v)?v:'auto';
function bannerPreference(){
 const uid=owner(),remote=window.__biglwaRemoteCustomization;
 if(!uid)return 'auto';
 if(bannerPending?.uid===uid)return bannerPending.value;
 const account=remote?.uid===uid?remote.customization?.appearance:null;
 return validBanner(account?.profileBannerStitch);
}
async function saveBannerPreference(value,status){
 const uid=owner();if(!uid||!window.BigLWAUserDirectory?.saveCustomizations)return false;
 const item={uid,value:validBanner(value)};bannerPending=item;apply();
 if(status)status.textContent='Saving banner stitch to your account…';
 window.dispatchEvent(new CustomEvent('biglwa:save-status',{detail:{source:'banner stitch',state:'saving'}}));
 let ok=false;try{ok=await window.BigLWAUserDirectory.saveCustomizations({appearance:{profileBannerStitch:item.value}})===true}catch{}
 if(owner()!==uid||bannerPending!==item)return false;
 bannerPending=null;apply();
 if(status?.isConnected)status.textContent=ok?'Banner stitch saved to your account':'Banner stitch not saved · please retry';
 window.dispatchEvent(new CustomEvent('biglwa:save-status',{detail:{source:'banner stitch',state:ok?'saved':'retry'}}));
 return ok;
}
function apply(){
 const app=document.querySelector('#studioApp');if(!app)return;
 const state=read(),targets=new Map();
 if(owner())app.dataset.profileBannerStitch=bannerPreference();
 else if(!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode'))delete app.dataset.profileBannerStitch;
 const picker=app.querySelector('#lwaProfileBannerStitch');if(picker&&document.activeElement!==picker)picker.value=bannerPreference();
 for(const button of app.querySelectorAll('#moduleWorkspace button:not(.studio-import-action)')){
  if(/^import (?:framed )?image$/i.test(button.textContent.trim()))button.classList.add('studio-import-action');
 }
 for(const [id,style] of Object.entries(state.active||{})){
  if(!names[style]||!state.owned?.includes(id+'/'+style)||!/^[-\w]+$/.test(id))continue;
  for(const part of id==='head'?head:[id]){
   const selector=aliases[part]||'#'+CSS.escape(part);
   for(const n of app.querySelectorAll(selector+',[data-widget-id="'+part+'"]')){
    if(n.closest('#moduleWorkspace,.sidebar')||n.matches('a,button'))continue;
    if(id!=='head'||!targets.has(n))targets.set(n,style);
   }
  }
 }
 for(const n of app.querySelectorAll('[data-shop-look]'))if(!targets.has(n))delete n.dataset.shopLook;
 for(const [n,style] of targets)if(n.dataset.shopLook!==style)n.dataset.shopLook=style;
}
async function personalStickers(stickers){
 if(stickers.querySelector('.shop-personal'))return;
 const who=owner(),shelf=el('div',null,'shop-personal');
 stickers.append(shelf);
 try{
  if(!window.BigLWAStickerShelf)await import('/creative-sticker-shelf-20261129.js');
  const items=await window.BigLWAStickerShelf.list();
  if(who!==owner()||!shelf.isConnected)return;
  shelf.append(el('h3','Personal stickers · this device'));
  if(!items.length)shelf.append(el('p','Stickers made from your photos and trophies appear here.'));
  for(const item of items){
   const img=el('img');img.alt=item.name;img.width=82;img.height=82;img.style.objectFit='contain';
   const url=URL.createObjectURL(item.blob);img.onload=img.onerror=()=>URL.revokeObjectURL(url);
   img.src=url;shelf.append(img);
  }
 }catch{shelf.textContent='Personal stickers could not load on this device.'}
}
// Reuse the Studio symbol even when the original card is minimized.
const art={aura:'/Sunsum.webp',avatar:'/sesa-wo-suban-medium.png',tools:'/assets/tools-hand-eye.svg',politc:'/assets/politc-nyame-baatanpa.svg',feed:'/assets/feed-symbol-generated.png',diary:'/assets/diary-symbol-generated.png',learn:'/assets/did-you-know-symbol-generated.png',notes:'/assets/quick-notes-symbol-generated.png',projects:'/assets/projects-symbol.png',closet:'/assets/closet-symbol.png'};
const glyph={profile:'★',scoreboard:'★',music:'♫','guest-check':'✓',calendar:'▦',orbit:'◎',connect:'⌘',camera:'◉',stream:'◌',library:'▥',archive:'▤',boards:'⊞',games:'♟',rooms:'♧',map:'⌖',trophies:'♛',desk:'⌗',veve:'✺',create:'＋',reviews:'▧',reading:'▥',head:'★',neck:'☰'};
function paintMark(slot,id){
 if(!/^[\w-]+$/.test(id))return;
 const key=id==='market'?'closet':id;
 const template=document.createElement('template');
 const source=/^[a-z_]/i.test(key)?window.BigLWAWidgetSymbols?.markup(key):'';
 if(source)template.innerHTML=source;
 if(key==='profile'&&(!source||source==='P'))template.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/></svg>';
 const img=template.content.querySelector('img');
 const svg=template.content.querySelector('svg');
 const text=template.content.textContent.trim();
 let mark;
 if(img?.getAttribute('src')||art[key]&&!svg){
  mark=el('img');mark.alt='';mark.src=img?.getAttribute('src')||art[key];
  mark.onerror=()=>{if(mark.parentNode===slot)slot.textContent=glyph[key]||'◇'};
 }else if(svg){
  mark=svg;
  for(const node of [mark,...mark.querySelectorAll('*')]){
   for(const attr of ['style','class','id','data-heading-layout','tabindex'])node.removeAttribute(attr);
  }
  mark.setAttribute('focusable','false');
  if(template.content.querySelector('.biglwa-archive-horizontal-symbol'))mark.classList.add('shop-horizontal');
 }else{
  const usable=text&&!/^(?:[a-z]|•)$/i.test(text)&&text.length<6;
  mark=document.createTextNode(usable?text:glyph[key]||id[0].toUpperCase());
 }
 if(slot.firstChild?.isEqualNode(mark)&&slot.childNodes.length===1)return;
 slot.replaceChildren(mark);
}
function refreshMarks(root=document){
 for(const slot of root.querySelectorAll('.trophy-widget-mark,.shop-widget-mark')){
  const id=slot.dataset.shopSymbol||slot.closest('[data-trophy-widget]')?.dataset.trophyWidget;
  if(id)paintMark(slot,id);
 }
}
function widgetMark(id){
 const slot=el('span',null,'shop-widget-mark');slot.dataset.shopSymbol=id;slot.setAttribute('aria-hidden','true');
 paintMark(slot,id);return slot;
}
document.addEventListener('biglwa:widget-symbols-ready',()=>refreshMarks());
function mount(body,catalog,progress){
 const list=body.querySelector('.module-grid');
 const tabs=el('nav',null,'shop-switch'),shop=el('button','Shop'),closet=el('button','Closet');
 tabs.setAttribute('aria-label','Shop views');tabs.append(shop,closet);
 const panel=el('section',null,'shop-panel'),filters=el('div',null,'shop-filters'),section=el('select'),widget=el('select');
 section.setAttribute('aria-label','Studio area');widget.setAttribute('aria-label','Choose widget');
 for(const [id,name] of [['head','Head · profile widgets'],['neck','Neck · shortcut bar'],['widget','Individual widgets']])section.add(new Option(name,id));
 const all=new Map(catalog.filter(([id])=>head.includes(id)||document.getElementById(id)?.closest('#studioApp .masonry')));
 for(const w of document.querySelectorAll('#studioApp .masonry > [data-widget-id]')){
  const id=w.dataset.widgetId;if(!w.matches('.manifesto-card,.biglwa-aura-avatar-pair')&&!all.has(id))all.set(id,w.dataset.widgetLabel||id);
 }
 for(const [id,label] of all)if(!['market','reading','room','create','reviews'].includes(id))widget.add(new Option(label,id));
 const title=el('h2'),grid=el('div',null,'shop-grid'),status=el('p'),stickers=el('section');
 stickers.id='shopStickers';status.setAttribute('role','status');
 const selected=widgetMark(widget.value||'head');
 filters.append(section,selected,widget);panel.append(filters,title,grid,status,stickers);
 const resale=el('details',null,'shop-resale');resale.append(el('summary','Marketplace, Depop & my listings'));
 list.before(tabs,panel,resale);resale.append(list);
 const fb=el('p');list.querySelector('#marketplaceUrl')?.closest('.module-card')?.querySelector('h2')?.after(fb);
 function permissions(){
  const state=window.__biglwaFacebookOrbit?.state;
  fb.textContent=state?.connected&&state.permissions?.includes('catalog_management')?'Catalog permission granted. This page saves listing links only.':'Catalog permission unconfirmed. Connecting a Facebook profile does not import Marketplace listings.';
 }
 resale.ontoggle=permissions;permissions();
 let ownedView=false;
 function render(){
  const state=read(),active=state.active||{},owned=state.owned||[];
  shop.setAttribute('aria-pressed',String(!ownedView));closet.setAttribute('aria-pressed',String(ownedView));
  filters.hidden=ownedView;stickers.hidden=!ownedView;
  widget.hidden=section.value!=='widget';selected.hidden=widget.hidden;
  if(!widget.hidden){selected.dataset.shopSymbol=widget.value;paintMark(selected,widget.value)}
  grid.replaceChildren();
  const part=widget.hidden?section.value:widget.value;
  const label=id=>({head:'Head',neck:'Neck'}[id]||all.get(id)||id);
  title.textContent=ownedView?'Your unlocks':label(part)+' designs';
  const offers=ownedView?owned:looks[section.value].map(s=>part+'/'+s);
  for(const code of offers){
   const [id,style]=code.split('/');if(!names[style])continue;
   const card=el('article'),preview=el('div',null,'shop-preview'),worn=active[id]===style;
   preview.dataset.sample=style;const badge=el('span',label(id),'shop-preview-name');badge.prepend(widgetMark(id));preview.append(badge);
   const action=el('button',worn?'Remove':owned.includes(code)?'Apply':'Get free & apply','module-action');
   action.disabled=!owner();
   action.onclick=async()=>{
    if(!owner())return;
    const next=read(),a={...next.active};
    if(worn)delete a[id];else a[id]=style;
    try{
     localStorage.setItem(storageKey(),JSON.stringify({owned:[...new Set([...(next.owned||[]),code])],active:a}));
     apply();render();status.textContent=names[style]+(worn?' removed from ':' applied to ')+label(id)+'.';
     if(id==='profile'&&(style==='stitch'||!worn))await saveBannerPreference(style==='stitch'&&!worn?'on':'off',status);
    }catch{status.textContent='Could not save this design. Check account storage and try again.'}
   };
   card.append(preview,el('strong',names[style]),action);grid.append(card);
  }
  if(ownedView){
   for(const [id,label] of new Map([...catalog,...all]))for(const goal of [1,3]){
    if(progress(id)<goal)continue;
    const card=el('article');
    card.append(widgetMark(id),el('strong',label+' · '+(goal===1?'★':'★★★')));grid.append(card);
   }
   if(!grid.children.length)grid.append(el('p','Get your first design in Shop or earn a widget collectible in Trophies.'));
   window.BigLWARoleStickers?.refresh();
   if(owner())personalStickers(stickers);
  }
  status.textContent=!owner()?'Sign in to save your looks.':!ownedView&&section.value==='head'?'Includes Profile, Real Rankings, Music Box, Aura, Avatar and Guest Check. Individual designs take priority.':'';
 }
 shop.onclick=()=>{ownedView=false;render()};closet.onclick=()=>{ownedView=true;render()};
 section.onchange=widget.onchange=render;render();
}
const guide={
 'BIG LWA':[['Reorder a focused widget handle','Alt / Option + arrow'],['Previous or next Studio tile','← / →'],['Dismiss the Studio tile menu','Esc'],['Switch Politique tabs','← / →'],['First or last Politique tab','Home / End'],['Activate focused button','Enter / Space']],
 'Mac':[['Find','⌘ F'],['Switch apps','⌘ Tab'],['Search with Spotlight','⌘ Space'],['Capture selection','⇧ ⌘ 4'],['Undo','⌘ Z']],
 'Windows':[['Find','Ctrl F'],['Switch apps','Alt Tab'],['Open Settings','Win I'],['Capture selection','Win Shift S'],['Undo','Ctrl Z']],
 'ChromeOS':[['Find','Ctrl F'],['Switch windows','Alt Tab'],['Show shortcuts','Ctrl Alt /'],['Capture selection','Ctrl Shift Show windows']],
 'Linux · GNOME':[['Activities','Super'],['Switch apps','Super Tab'],['Lock screen','Super L'],['Find','Ctrl F']],
 'iPad · hardware keyboard':[['Home','⌘ H'],['Search','⌘ Space'],['Switch apps','⌘ Tab'],['Show app shortcuts','Hold ⌘']],
 'Adobe Photoshop':[['New layer','⇧ ⌘ N','Ctrl Shift N'],['Free transform','⌘ T','Ctrl T'],['Brush','B'],['Move','V'],['Zoom','Z']],
 'Adobe Illustrator':[['Selection','V'],['Direct selection','A'],['Pen','P'],['Group','⌘ G','Ctrl G'],['Create outlines','⇧ ⌘ O','Ctrl Shift O']],
 'Adobe Premiere Pro':[['Play or pause','Space'],['Razor','C'],['Mark in / out','I / O'],['Export media','⌘ M','Ctrl M']]
};
function shortcuts(hub){
 if(hub.querySelector('.shop-keys'))return;
 const fold=el('details',null,'shop-keys'),pick=el('select'),os=el('select'),rows=el('div');
 pick.setAttribute('aria-label','System or app');os.setAttribute('aria-label','Adobe platform');
 for(const name of Object.keys(guide))pick.add(new Option(name,name));
 for(const name of ['Mac','Windows'])os.add(new Option(name,name));
 os.value=/Mac/.test(navigator.platform)?'Mac':'Windows';
 function draw(){
  os.hidden=!pick.value.startsWith('Adobe');rows.replaceChildren();
  for(const [name,mac,win] of guide[pick.value]){
   const row=el('div');row.append(el('span',name),el('kbd',os.value==='Windows'&&win?win:mac));rows.append(row);
  }
 }
 pick.onchange=os.onchange=draw;draw();fold.append(el('summary','Keyboard shortcuts'),pick,os,rows);
 const before=hub.querySelector(':scope > .skeleton-platform-key');hub.insertBefore(fold,before);
}
window.BigLWAStore={mount,shortcuts,apply,refreshMarks};
let queued=false;
function sync(){
 const prefs=document.querySelector('#biglwaSkeletonHub .lwa-ui-prefs');
 if(prefs&&!prefs.querySelector('#lwaProfileBannerStitch')){const label=el('label','Profile banner stitch'),select=el('select'),status=el('small','');select.id='lwaProfileBannerStitch';status.setAttribute('role','status');for(const [v,t] of [['auto','Use shop design'],['on','On'],['off','Off']]){const o=el('option',t);o.value=v;select.append(o)}select.value=bannerPreference();select.onchange=async()=>{select.disabled=true;try{await saveBannerPreference(select.value,status)}finally{select.disabled=false;select.value=bannerPreference()}};label.append(select,status);prefs.append(label);}
 if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;apply()});
}
new MutationObserver(records=>{
 if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('#studioApp,.hero-action-bar,[data-widget-id],.masonry,.biglwa-profile-scoreboard,.module-heading,#biglwaSkeletonHub,.lwa-ui-prefs')||n.querySelector('[data-widget-id],.hero-action-bar,#biglwaSkeletonHub,.lwa-ui-prefs')||n.matches('#feedComposer button')))))sync();
}).observe(document.documentElement,{childList:true,subtree:true});
for(const e of ['biglwa:session-verified','biglwa:customization-remote','pageshow','biglwa:account-storage-status'])window.addEventListener(e,sync);
sync();
})();
