(()=>{
'use strict';
if(window.BigLWAStore?.mount)return;
const key='biglwaShopLooksV1';
const storageKey=()=>window.BigLWAStoragePolicy?.accepted(key)?key:key+':'+encodeURIComponent(owner());
const owner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&window.BigLWAAccountStorage?.uid;
const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;if(tag==='button')n.type='button';return n};
const head=['profile','scoreboard','aura','avatar','music','guest-check'];
const aliases={profile:'.profile-card',scoreboard:'.biglwa-profile-scoreboard,.profile-scoreboard,#profileScoreboard,[data-widget-id="real-rankings"],[data-widget-id="rank"]',music:'.music-card',aura:'.aura-card',avatar:'#avatar,.avatar-card','guest-check':'.guest-check-card',neck:'.hero-action-bar'};
const looks={neck:['pencil','pen'],head:['pearl','velvet'],widget:['chrome','stitch','aura-glow']};
const names={pencil:'No. 2 pencil',pen:'Midnight pen',pearl:'Pearl glass',velvet:'Red velvet',chrome:'Liquid chrome',stitch:'Aura stitch','aura-glow':'Sunsum glow · free','orbit-light':'Orbit · Daylight','orbit-dark':'Orbit · Midnight','aether-portal':'Aether Portal','nether-portal':'Nether Portal','burn-book':'Burn Book'};
const shopArtwork={'aether-portal':'/assets/orbit/better-aether-portal.gif?v=20261127-12','nether-portal':'/assets/orbit/841666uly00b1%282%29.gif?v=20261222-1','burn-book':'/assets/journal-burn-book-night-20261118.avif?v=20261118-burn-cover-1'};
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
  if(!names[style]||!state.owned?.includes(id+'/'+style)||!/^[-\w]+$/.test(id)||(style==='aura-glow'&&id!=='aura')||style==='orbit-light'||style==='orbit-dark')continue;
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
function listingRows(){
 try{const rows=JSON.parse(localStorage.getItem('biglwaModule_closet')||'[]');return Array.isArray(rows)?rows:[]}catch{return []}
}
async function copyShopMessage(message){
 try{await navigator.clipboard.writeText(message);return true}catch{
  try{const field=el('textarea');field.value=message;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();const ok=document.execCommand('copy');field.remove();return ok}catch{return false}
 }
}
function mount(body,catalog,progress){
 const list=body.querySelector('.module-grid');
 if(!list)throw Error('Shop page has no Closet list to attach to.');
 if(body.querySelector('.shop-panel'))return;
 const tabs=el('nav',null,'shop-switch'),shop=el('button','Shop'),closet=el('button','Closet');
 tabs.setAttribute('aria-label','Shop and Closet sections');
 tabs.append(shop,closet);
 const panel=el('section',null,'shop-panel'),filters=el('div',null,'shop-filters'),section=el('select'),widget=el('select');
 section.setAttribute('aria-label','Studio area');widget.setAttribute('aria-label','Choose widget');
 for(const [id,name] of [['head','Head · profile'],['neck','Neck · shortcuts'],['widget','Body · all widgets']])section.add(new Option(name,id));
 const all=new Map(catalog.filter(([id])=>head.includes(id)||document.getElementById(id)?.closest('#studioApp .masonry')));
 for(const w of document.querySelectorAll('#studioApp .masonry > [data-widget-id]')){
  const id=w.dataset.widgetId;if(!w.matches('.manifesto-card,.biglwa-aura-avatar-pair')&&!all.has(id))all.set(id,w.dataset.widgetLabel||id);
 }
 if(!all.has('orbit'))all.set('orbit','Orbit');
 if(document.getElementById('diary')&&!all.has('diary'))all.set('diary','Diary');
 for(const [id,label] of all)if(!['market','reading','room','create','reviews'].includes(id))widget.add(new Option(label,id));
 const title=el('h2'),grid=el('div',null,'shop-grid'),status=el('p'),stickers=el('section');
 stickers.id='shopStickers';status.setAttribute('role','status');
 const selected=widgetMark(widget.value||'head');
 widget.hidden=true;selected.hidden=true;filters.append(section,selected,widget);
 const showroom=el('section',null,'shop-style-showroom');
 const rotationCard=el('article',null,'shop-style-rotation');
 const rotationStage=el('div',null,'shop-preview shop-preview-rotating');
 const rotationLabel=el('span','CURRENT FINISH','shop-preview-name');
 const rotationName=el('strong','No. 2 pencil');
 const rotationDetail=el('small','Neck · shortcut-bar finish');
 rotationStage.dataset.sample='pencil';rotationStage.dataset.finishKind='neck';
 rotationStage.append(rotationLabel);rotationCard.append(rotationStage,rotationName,rotationDetail);
 const setStageArtwork=(stage,sample)=>{
  const src=shopArtwork[sample];let image=stage.querySelector('.shop-preview-art');
  if(!src){image?.remove();return}
  if(!image){image=el('img');image.className='shop-preview-art';stage.insertBefore(image,stage.firstChild)}
  image.src=src;image.alt=names[sample]||sample;image.loading='lazy';image.decoding='async';image.draggable=false;
 };
 const bannerCard=el('section',null,'shop-profile-stitch');
 bannerCard.append(el('strong','Profile banner stitch'),el('p','Choose whether the stitched outline appears around your profile card.'));
 const bannerSwatch=el('div',null,'shop-banner-stitch-preview');bannerSwatch.append(el('span','FREE · PROFILE BANNER STITCH'));bannerCard.append(bannerSwatch);
 const bannerLabel=el('label','Profile banner finish');bannerLabel.htmlFor='lwaProfileBannerStitch';
 const bannerSelect=el('select');bannerSelect.id='lwaProfileBannerStitch';bannerSelect.setAttribute('aria-label','Profile banner stitch');
 for(const [value,label] of [['auto','Automatic · use the Shop design'],['on','Stitch on'],['off','Stitch off']]){const option=el('option',label);option.value=value;bannerSelect.append(option)}
 bannerSelect.value=bannerPreference();bannerSelect.disabled=!owner();
 const bannerStatus=el('small',owner()?'Saved to your BIG LWA account.':'Sign in to save this setting.');bannerStatus.setAttribute('role','status');
 bannerLabel.append(bannerSelect);bannerCard.append(bannerLabel,bannerStatus);
 bannerSelect.onchange=async()=>{bannerSelect.disabled=true;try{await saveBannerPreference(bannerSelect.value,bannerStatus)}finally{bannerSelect.disabled=!owner();bannerSelect.value=bannerPreference()}};
 showroom.append(rotationCard,bannerCard);panel.append(filters,showroom,title,grid,status,stickers);
 const rotatingFinishes=[
  {sample:'pencil',kind:'neck',name:'No. 2 pencil',detail:'Neck · shortcut-bar finish'},
  {sample:'pen',kind:'neck',name:'Midnight pen',detail:'Neck · shortcut-bar finish'},
  {sample:'pearl',kind:'head',name:'Pearl glass',detail:'Head · profile finish'},
  {sample:'velvet',kind:'head',name:'Red velvet',detail:'Head · profile finish'},
  {sample:'stitch',kind:'profile',name:'Profile banner stitch',detail:'Profile · dashed outline finish'},
  {sample:'chrome',kind:'widget',name:'Liquid chrome',detail:'Widget · chrome finish'},
  {sample:'stitch',kind:'widget',name:'Aura stitch',detail:'Widget · stitched finish'},
  {sample:'aether-portal',kind:'widget',name:'Aether Portal',detail:'Orbit · animated portal finish'},
  {sample:'nether-portal',kind:'widget',name:'Nether Portal',detail:'Orbit · animated portal finish'},
  {sample:'burn-book',kind:'widget',name:'Burn Book',detail:'Diary · cover finish'}
 ];
 let rotatingIndex=0;
 if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  const rotationTimer=window.setInterval(()=>{
   const workspace=body.closest('#moduleWorkspace');
   if(!rotationStage.isConnected){window.clearInterval(rotationTimer);return}
   if((workspace&&workspace.hidden)||closetView)return;
   rotatingIndex=(rotatingIndex+1)%rotatingFinishes.length;const finish=rotatingFinishes[rotatingIndex];
   rotationStage.dataset.sample=finish.sample;rotationStage.dataset.finishKind=finish.kind;setStageArtwork(rotationStage,finish.sample);
   rotationName.textContent=finish.name;rotationDetail.textContent=finish.detail;
  },5400);
 }

 const marketplace=el('section',null,'shop-marketplace');
 const marketHead=el('div',null,'shop-marketplace-head');
 marketHead.append(el('div',null,'shop-marketplace-heading-copy'));
 marketHead.firstChild.append(el('h2','Shop listings'),el('p','Browse pieces saved in your Closet. Open a card for details and a ready-to-send buyer note.'));
 const listingGrid=el('div',null,'shop-listings-grid'),marketStatus=el('p',null,'shop-listings-status');
 marketplace.append(marketHead,listingGrid,marketStatus);

 const resale=el('section',null,'shop-closet-area');
 const front=el('div',null,'shop-front-layout'),shopColumn=el('div',null,'shop-front-shop-column');
 const resaleHead=el('div',null,'shop-closet-heading');
 resaleHead.append(el('h2','Your Closet'),el('p','Create listings, edit details and manage the pieces you have saved.'));

 const slot=body.querySelector('[data-shop-section-slot]');
 if(slot)slot.append(tabs);else body.querySelector('.module-heading')?.append(tabs);
 shopColumn.append(marketplace,panel);front.append(shopColumn,resale);list.before(front);
 resale.append(resaleHead,list);

 const fb=el('p');
 list.querySelector('#marketplaceUrl')?.closest('.module-card')?.querySelector('h2')?.after(fb);
 function permissions(){
  const state=window.__biglwaFacebookOrbit?.state;
  if(fb.isConnected)fb.textContent=state?.connected&&state.permissions?.includes('catalog_management')?'Catalog permission granted. This page saves listing links only.':'Catalog permission unconfirmed. Connecting a Facebook profile does not import Marketplace listings.';
 }
 permissions();

 let closetView=false;
 function renderListings(){
  listingGrid.replaceChildren();
  const rows=owner()?listingRows():[];
  if(!rows.length){
   const empty=el('div',null,'shop-listings-empty');
   empty.append(el('strong','No listings in Shop yet'),el('p','Save a piece in Closet or send one of your MyFeed photos to Shop to start a listing draft.'),el('button','Open Closet','module-action'));
   empty.querySelector('button').onclick=()=>{closetView=true;render()};
   listingGrid.append(empty);marketStatus.textContent=owner()?'Your Shop preview is private to this account until a listing is explicitly published.':'Sign in to manage your Shop listings.';
   return;
  }
  marketStatus.textContent=owner()?'Your saved listings · external checkout stays with the original seller.':'';
  for(const item of rows){
   const code=item.listing&&typeof item.listing==='object'?item.listing:{};
   const name=String(code.title||item.title||item.name||'Untitled piece').slice(0,120);
   const photo=(Array.isArray(item.photos)?item.photos:[item.photo]).find(url=>/^https:\/\//i.test(String(url||'')))||'';
   const card=el('article',null,'shop-listing-card');
   card.dataset.listingId=String(item.id||'');
   const media=el('div',null,'shop-listing-media');
   if(photo){const image=el('img');image.src=photo;image.alt=name;image.loading='lazy';image.decoding='async';media.append(image)}
   else media.append(el('span','BIG LWA','shop-listing-no-image'));
   const content=el('div',null,'shop-listing-content');
   const kicker=el('small',item.source==='myfeed'?'MYFEED PIECE':'SHOP LISTING','shop-listing-kicker');
   const heading=el('h3',name),price=el('strong',code.price?String(code.price).trim():'Price on request','shop-listing-price');
   const meta=el('p',[code.brand,code.size,code.condition].filter(Boolean).join(' · ')||String(item.meta||'Saved in your Closet'),'shop-listing-meta');
   content.append(kicker,heading,price,meta);
   const details=el('details',null,'shop-listing-details'),summary=el('summary','Details & buyer message');
   const detailBody=el('div',null,'shop-listing-detail-body');
   const facts=[['Sale format',code.sale],['Brand',code.brand],['Size',code.size],['Condition',code.condition],['Delivery',code.delivery],['Description',code.description]];
   for(const [label,value] of facts)if(String(value||'').trim()){
    const row=el('p');row.append(el('b',label+': '),document.createTextNode(String(value).slice(0,1200)));detailBody.append(row);
   }
   const recommended="Hey, I'm interested in "+name+". Is it still available?";
   const quote=el('blockquote',recommended,'shop-listing-recommended-message');
   const actions=el('div',null,'shop-listing-actions'),copy=el('button','Copy recommended message','module-action');
   const copyStatus=el('small',null,'shop-listing-copy-status');copyStatus.setAttribute('role','status');
   copy.onclick=async()=>{copy.disabled=true;const ok=await copyShopMessage(recommended);copy.disabled=false;copyStatus.textContent=ok?'Message copied. Paste it into BIG LWA messages or the seller’s contact channel.':'Clipboard unavailable. Select and copy the message above.'};
   actions.append(copy,copyStatus);
   const original=String(code.link||item.url||item.sourceUrl||'').trim();
   if(/^https:\/\//i.test(original)){const link=el('a','Open original listing ↗');link.href=original;link.target='_blank';link.rel='noopener noreferrer';actions.append(link)}
   detailBody.append(quote,actions);
   details.append(summary,detailBody);card.append(media,content,details);
   details.addEventListener('mouseenter',()=>{details.open=true});
   details.addEventListener('mouseleave',()=>{if(!details.contains(document.activeElement))details.open=false});
   listingGrid.append(card);
  }
 }
 function render(){
  const state=read(),active=state.active||{},owned=state.owned||[];
  shop.setAttribute('aria-pressed',String(!closetView));closet.setAttribute('aria-pressed',String(closetView));
  marketplace.hidden=false;resale.hidden=false;
  filters.hidden=closetView;stickers.hidden=!closetView;showroom.hidden=closetView;
  grid.hidden=false;status.hidden=false;
  widget.hidden=true;selected.hidden=true;
  grid.replaceChildren();
  const part=section.value;
  const label=id=>({head:'Head',neck:'Neck'}[id]||all.get(id)||id);
  title.textContent=closetView?'Your unlocked looks':part==='widget'?'Body · all widget designs':label(part)+' designs';
  const bodyTargets=[...all.keys()].filter(id=>!head.includes(id)&&id!=='neck');
  const bodyDesigns=bodyTargets.flatMap(id=>[
   ...looks.widget.filter(style=>style==='chrome'||style==='stitch').map(style=>id+'/'+style),
   ...(id==='orbit'?['orbit/orbit-light','orbit/orbit-dark','orbit/aether-portal','orbit/nether-portal']:[]),
   ...(id==='diary'?['diary/burn-book']:[])
  ]);
  const available=closetView?owned:section.value==='widget'?bodyDesigns:looks[section.value].filter(style=>style!=='aura-glow'||part==='aura').map(style=>part+'/'+style);
  for(const code of available){
   const [id,style]=code.split('/');if(!names[style]||(style==='aura-glow'&&id!=='aura'))continue;
   const card=el('article',null,'shop-look-card'),preview=el('div',null,'shop-preview'),worn=active[id]===style;
   preview.dataset.sample=style;const badge=el('span',label(id),'shop-preview-name');badge.prepend(widgetMark(id));
   const artSrc=shopArtwork[style];if(artSrc){const artImage=el('img');artImage.className='shop-preview-art';artImage.src=artSrc;artImage.alt=names[style];artImage.loading='lazy';artImage.decoding='async';artImage.draggable=false;preview.append(artImage)}
   preview.append(badge);if(artSrc)preview.append(el('span','FREE','shop-item-ribbon'));
   const premium=style==='orbit-light'||style==='orbit-dark';
   const action=el('button',premium?'🔒 Locked · $5.00':worn?'Remove':owned.includes(code)?'Apply':'Get free & apply','module-action');
   action.disabled=premium||!owner();
   if(premium){action.dataset.shopLocked='true';action.title='Secure checkout is not connected yet.';}
   const detail=el('small',premium?'Premium Orbit appearance · $5.00 one-time · locked until secure checkout is connected.':style==='aura-glow'?'Free finish for your Aura widget':style==='aether-portal'||style==='nether-portal'?'Free animated portal finish · applies to Orbit':style==='burn-book'?'Free Burn Book cover finish · applies to Diary':'Free Studio finish · apply any time');
   if(!premium)action.onclick=async()=>{
    if(!owner())return;
    const next=read(),a={...next.active};
    if(worn)delete a[id];else a[id]=style;
    try{
     localStorage.setItem(storageKey(),JSON.stringify({owned:[...new Set([...(next.owned||[]),code])],active:a}));
     apply();render();status.textContent=names[style]+(worn?' removed from ':' applied to ')+label(id)+'.';
     if(id==='profile'&&(style==='stitch'||!worn))await saveBannerPreference(style==='stitch'&&!worn?'on':'off',status);
    }catch{status.textContent='Could not save this design. Check account storage and try again.'}
   };
   card.append(preview,el('strong',names[style]),detail,action);grid.append(card);
  }
  if(closetView){
   for(const [id,labelText] of new Map([...catalog,...all]))for(const goal of [1,3]){
    if(progress(id)<goal)continue;
    const card=el('article',null,'shop-collectible-card');
    card.append(widgetMark(id),el('strong',labelText+' · '+(goal===1?'★':'★★★')));grid.append(card);
   }
   if(!grid.children.length)grid.append(el('p','No unlocked finishes yet. Get a free Studio look from Shop to begin.'));
   window.BigLWARoleStickers?.refresh();
   if(owner())personalStickers(stickers);
  }
  status.textContent=!owner()?'Sign in to save your looks.':!closetView&&section.value==='head'?'Includes Profile, Real Rankings, Music Box, Aura, Avatar and Guest Check. Individual designs take priority.':'';
  if(!closetView)renderListings();
 }
 shop.onclick=()=>{closetView=false;render();shopColumn.scrollIntoView({behavior:'smooth',block:'nearest'})};closet.onclick=()=>{closetView=true;render();resale.scrollIntoView({behavior:'smooth',block:'nearest'})};
 section.onchange=widget.onchange=render;
 window.addEventListener('biglwa:shop-listings-updated',renderListings);
 render();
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
 const picker=document.querySelector('#studioApp #lwaProfileBannerStitch');
 if(picker&&document.activeElement!==picker){picker.value=bannerPreference();picker.disabled=!owner()}
 if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;apply()});
}
new MutationObserver(records=>{
 if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('#studioApp,.hero-action-bar,[data-widget-id],.masonry,.biglwa-profile-scoreboard,.module-heading,#biglwaSkeletonHub,.lwa-ui-prefs')||n.querySelector('[data-widget-id],.hero-action-bar,#biglwaSkeletonHub,.lwa-ui-prefs')||n.matches('#feedComposer button')))))sync();
}).observe(document.documentElement,{childList:true,subtree:true});
for(const e of ['biglwa:session-verified','biglwa:customization-remote','pageshow','biglwa:account-storage-status'])window.addEventListener(e,sync);
sync();
})();
