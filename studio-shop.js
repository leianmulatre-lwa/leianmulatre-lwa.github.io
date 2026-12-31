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
function shopLastViewKey(){const uid=owner();return uid?'biglwaShopLastViewV1:'+encodeURIComponent(uid):''}
function readLastShopView(){try{const key=shopLastViewKey();return key&&localStorage.getItem(key)==='closet'?'closet':'shop'}catch{return 'shop'}}
function saveLastShopView(view){
 const value=view==='closet'?'closet':'shop',key=shopLastViewKey();
 if(key)try{localStorage.setItem(key,value)}catch{}
 window.dispatchEvent(new CustomEvent('biglwa:shop-view-changed',{detail:{view:value}}));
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
 const mockName=id=>id==='head'?'Profile':id==='neck'?'Shortcut bar':String(all.get(id)||id).replace(/[-_]/g,' ');
 function widgetMock(id,style){
  const root=el('div',null,'shop-widget-mock');
  root.dataset.sample=style;root.dataset.mockWidget=id;
  const frame=el('article',null,'shop-widget-mock-card');
  const header=el('div',null,'shop-widget-mock-head');
  const identity=el('div',null,'shop-widget-mock-identity');
  identity.append(widgetMark(id==='head'?'profile':id),el('span','BIG LWA'));
  header.append(identity,el('strong',mockName(id)),el('span','•••','shop-widget-mock-more'));
  const content=el('div',null,'shop-widget-mock-content');
  const footer=el('div',null,'shop-widget-mock-footer');
  const sectionName=id==='head'?'HEAD':id==='neck'?'NECK':'BODY';
  footer.append(el('span','STUDIO PREVIEW'),el('span',sectionName));
  const image=(src,alt,cls='shop-widget-mock-art')=>{
   const img=el('img');img.src=src;img.alt=alt;img.loading='lazy';img.decoding='async';img.draggable=false;img.className=cls;return img;
  };
  const stats=(items)=>{
   const row=el('div',null,'shop-mock-stats');
   for(const [value,label] of items){const item=el('div',null,'shop-mock-stat');item.append(el('strong',value),el('small',label));row.append(item)}
   content.append(row);
  };
  if(id==='neck'){
   const rail=el('div',null,'shop-mock-shortcuts');
   for(const [name,mark,current] of [['Studio','⌂',false],['MyFeed','▦',false],['Veve','✺',false],['Shop','♢',true]]){
    const item=el('div',null,'shop-mock-shortcut'+(current?' is-current':''));
    item.append(el('span',mark),el('small',name));rail.append(item);
   }
   content.append(rail,el('p','Your shortcut bar · quick ways into Studio','shop-mock-caption'));
  }else if(id==='head'){
   const profile=el('div',null,'shop-mock-profile');
   profile.append(image('/sesa-wo-suban-medium.png','Profile avatar','shop-mock-avatar'));
   const copy=el('div',null,'shop-mock-profile-copy');
   copy.append(el('strong','A bigger you.'),el('span','Brighter worlds.'),el('small','@yourstudio'));
   profile.append(copy);content.append(profile);
   const tags=el('div',null,'shop-mock-tags');for(const tag of ['PEOPLE','IDEAS','SOUNDS','SELF'])tags.append(el('span',tag));content.append(tags);
  }else if(id==='scoreboard'){
   stats([['94','AURA'],['2.4K','XP'],['08','LEVEL']]);
  }else if(id==='music'){
   const music=el('div',null,'shop-mock-music');
   music.append(el('div',null,'shop-mock-record'),el('div','Now playing · your rotation','shop-mock-music-copy'));
   const bars=el('div',null,'shop-mock-wave');for(let i=0;i<13;i++)bars.append(el('i'));music.append(bars);content.append(music);
  }else if(id==='aura'){
   const aura=el('div',null,'shop-mock-aura');
   aura.append(el('span','SUNSUM'),el('small','YOUR AURA'));content.append(aura);
  }else if(id==='avatar'){
   const avatar=el('div',null,'shop-mock-avatar-row');
   avatar.append(image('/sesa-wo-suban-medium.png','Studio avatar'),el('div','Your avatar · ready for the room','shop-mock-avatar-copy'));content.append(avatar);
  }else if(id==='guest-check'){
   const checks=el('div',null,'shop-mock-checks');
   for(const label of ['Profile ready','Music connected','Aura visible']){const line=el('div',null,'shop-mock-check');line.append(el('span','✓'),el('small',label));checks.append(line)}
   content.append(checks);
  }else if(id==='orbit'){
   const artwork=shopArtwork[style];
   if(artwork)content.append(image(artwork,names[style]||'Orbit appearance','shop-mock-feature-art'));
   else{
    const planet=el('div',null,'shop-mock-planet');planet.append(el('span','ORBIT'));content.append(planet);
   }
  }else if(id==='diary'){
   const book=el('div',null,'shop-mock-book');
   if(shopArtwork[style])book.append(image(shopArtwork[style],names[style]||'Diary cover','shop-mock-book-cover'));
   else book.append(el('span','STILL BECOMING','shop-mock-book-title'),el('span','Notes · thoughts · dreams','shop-mock-book-copy'));
   content.append(book);
  }else if(id==='map'){
   const map=el('div',null,'shop-mock-map');
   for(let i=0;i<3;i++){const road=el('span',null,'shop-mock-map-road road-'+i);map.append(road)}
   map.append(el('span','⌖','shop-mock-map-pin'));content.append(map);
  }else if(id==='calendar'){
   const cal=el('div',null,'shop-mock-calendar');
   for(let i=1;i<=14;i++){const day=el('span',String(i));if(i===8)day.className='is-current';cal.append(day)}
   content.append(cal);
  }else if(id==='projects'){
   const board=el('div',null,'shop-mock-projects');
   for(const label of ['IDEAS','IN PROGRESS','DONE']){const column=el('div',null,'shop-mock-project-column');column.append(el('strong',label),el('span'),el('span'));board.append(column)}
   content.append(board);
  }else{
   const generic=el('div',null,'shop-mock-generic');
   generic.append(el('span'),el('span'),el('span'));content.append(generic);
   const tags=el('div',null,'shop-mock-tags');for(const tag of ['OPEN','CREATE','SAVE'])tags.append(el('span',tag));content.append(tags);
  }
  frame.append(header,content,footer);root.append(frame);return root;
 }
 const title=el('h2'),grid=el('div',null,'shop-grid'),status=el('p'),stickers=el('section');
 stickers.id='shopStickers';status.setAttribute('role','status');
 const selected=widgetMark(widget.value||'head');
 widget.hidden=true;selected.hidden=true;filters.append(section,selected,widget);
 const showroom=el('section',null,'shop-style-showroom');
 const rotationCard=el('article',null,'shop-style-rotation');
 const rotationStage=widgetMock('neck','pencil');
 rotationStage.classList.add('shop-widget-mock-rotating');
 const rotationName=el('strong','No. 2 pencil');
 const rotationDetail=el('small','Neck · shortcut-bar finish');
 rotationCard.append(rotationStage,rotationName,rotationDetail);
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
  {sample:'pencil',widget:'neck',kind:'neck',name:'No. 2 pencil',detail:'Neck · shortcut-bar finish'},
  {sample:'pen',widget:'neck',kind:'neck',name:'Midnight pen',detail:'Neck · shortcut-bar finish'},
  {sample:'pearl',widget:'head',kind:'head',name:'Pearl glass',detail:'Head · profile finish'},
  {sample:'velvet',widget:'head',kind:'head',name:'Red velvet',detail:'Head · profile finish'},
  {sample:'stitch',widget:'head',kind:'profile',name:'Profile banner stitch',detail:'Profile · dashed outline finish'},
  {sample:'chrome',widget:'orbit',kind:'widget',name:'Liquid chrome',detail:'Widget · chrome finish'},
  {sample:'stitch',widget:'calendar',kind:'widget',name:'Aura stitch',detail:'Widget · stitched finish'},
  {sample:'aether-portal',widget:'orbit',kind:'widget',name:'Aether Portal',detail:'Orbit · animated portal finish'},
  {sample:'nether-portal',widget:'orbit',kind:'widget',name:'Nether Portal',detail:'Orbit · animated portal finish'},
  {sample:'burn-book',widget:'diary',kind:'widget',name:'Burn Book',detail:'Diary · cover finish'}
 ];
 let rotatingIndex=0;
 if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  const rotationTimer=window.setInterval(()=>{
   const workspace=body.closest('#moduleWorkspace');
   if(!rotationStage.isConnected){window.clearInterval(rotationTimer);return}
   if((workspace&&workspace.hidden)||closetView)return;
   rotatingIndex=(rotatingIndex+1)%rotatingFinishes.length;const finish=rotatingFinishes[rotatingIndex];
   rotationStage.dataset.sample=finish.sample;rotationStage.dataset.mockWidget=finish.widget;
   const nextMock=widgetMock(finish.widget,finish.sample);rotationStage.replaceChildren(...[...nextMock.childNodes]);
   rotationName.textContent=finish.name;rotationDetail.textContent=finish.detail;
  },5400);
 }

 const resale=el('section',null,'shop-closet-area');
 const front=el('div',null,'shop-front-layout');
 const resaleHead=el('div',null,'shop-closet-heading');
 const resaleTitle=el('div',null,'shop-closet-title');
 resaleTitle.append(el('h2','Your Closet'),el('p','Your saved pieces and listing drafts, together in one place.'));
 const sellToggle=el('button','＋ Sell','shop-sell-toggle module-action');
 sellToggle.setAttribute('aria-expanded','false');sellToggle.setAttribute('aria-controls','shopSellPanel');
 resaleHead.append(resaleTitle,sellToggle);
 const listingGrid=el('div',null,'shop-listings-grid'),marketStatus=el('p',null,'shop-listings-status');
 const sellPanel=el('section',null,'shop-sell-panel');sellPanel.id='shopSellPanel';sellPanel.hidden=true;
 const sellPanelHead=el('div',null,'shop-sell-panel-head');
 sellPanelHead.append(el('div','Start a listing','shop-sell-panel-title'));
 const sellClose=el('button','Close','shop-sell-close module-action');
 sellPanelHead.append(sellClose);
 sellPanel.append(sellPanelHead,el('p','Add a marketplace link, connect a shop profile, or choose how to share a listing.'));
 const slot=body.querySelector('[data-shop-section-slot]');
 if(slot)slot.append(tabs);else body.querySelector('.module-heading')?.append(tabs);
 front.append(panel,resale);list.before(front);
 resale.append(resaleHead,listingGrid,marketStatus,sellPanel);
 sellPanel.append(list);
 list.setAttribute('aria-label','Selling and sharing options');
 const fb=el('p');
 list.querySelector('#marketplaceUrl')?.closest('.module-card')?.querySelector('h2')?.after(fb);
 function permissions(){
  const state=window.__biglwaFacebookOrbit?.state;
  if(fb.isConnected)fb.textContent=state?.connected&&state.permissions?.includes('catalog_management')?'Catalog permission granted. This page saves listing links only.':'Catalog permission unconfirmed. Connecting a Facebook profile does not import Marketplace listings.';
 }
 permissions();

 let closetView=readLastShopView()==='closet',sellOpen=false;
 function setSellOpen(open){
  sellOpen=!!open;sellPanel.hidden=!sellOpen;
  sellToggle.setAttribute('aria-expanded',String(sellOpen));
  sellToggle.textContent=sellOpen?'− Close selling tools':'＋ Sell';
  if(sellOpen)requestAnimationFrame(()=>sellPanel.querySelector('input,select,textarea,button')?.focus({preventScroll:true}));
 }
 function renderListings(){
  listingGrid.replaceChildren();
  const rows=owner()?listingRows():[];
  if(!rows.length){
   const empty=el('div',null,'shop-listings-empty');
   empty.append(el('strong','Your Closet is clear'),el('p','Pieces you save or add for sale will appear here as cards. Use + Sell to start a listing, or send a photo from MyFeed.'));
   listingGrid.append(empty);
   marketStatus.textContent=owner()?'Your drafts stay private until you choose to publish.':'Sign in to view your private Closet.';
   window.dispatchEvent(new CustomEvent('biglwa:shop-listings-updated'));
   return;
  }
  marketStatus.textContent=owner()?rows.length+' saved pieces · listing visibility stays in your control.':'';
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
   const kicker=el('small',item.state==='draft'?'LISTING DRAFT':item.source==='myfeed'?'MYFEED PIECE':'SAVED PIECE','shop-listing-kicker');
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
  window.dispatchEvent(new CustomEvent('biglwa:shop-listings-updated'));
 }
 function render(){
  const state=read(),active=state.active||{},owned=state.owned||[];
  shop.setAttribute('aria-pressed',String(!closetView));closet.setAttribute('aria-pressed',String(closetView));
  panel.hidden=closetView;resale.hidden=!closetView;
  filters.hidden=false;stickers.hidden=true;showroom.hidden=false;
  grid.hidden=false;status.hidden=false;widget.hidden=true;selected.hidden=true;
  grid.replaceChildren();
  const part=section.value;
  const label=id=>({head:'Head',neck:'Neck'}[id]||all.get(id)||id);
  title.textContent=part==='widget'?'Body · all widget designs':label(part)+' designs';
  const bodyTargets=[...all.keys()].filter(id=>!head.includes(id)&&id!=='neck');
  const bodyDesigns=bodyTargets.flatMap(id=>[
   ...looks.widget.filter(style=>style==='chrome'||style==='stitch').map(style=>id+'/'+style),
   ...(id==='orbit'?['orbit/orbit-light','orbit/orbit-dark','orbit/aether-portal','orbit/nether-portal']:[]),
   ...(id==='diary'?['diary/burn-book']:[])
  ]);
  const available=section.value==='widget'?bodyDesigns:looks[section.value].filter(style=>style!=='aura-glow'||part==='aura').map(style=>part+'/'+style);
  for(const code of available){
   const [id,style]=code.split('/');if(!names[style]||(style==='aura-glow'&&id!=='aura'))continue;
   const card=el('article',null,'shop-look-card'),preview=widgetMock(id,style),worn=active[id]===style;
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
  status.textContent=!owner()?'Sign in to save your looks.':section.value==='head'?'Includes Profile, Real Rankings, Music Box, Aura, Avatar and Guest Check. Individual designs take priority.':'';
  if(closetView)renderListings();
 } sellToggle.onclick=()=>setSellOpen(!sellOpen);sellClose.onclick=()=>setSellOpen(false);
 shop.onclick=()=>{saveLastShopView('shop');setSellOpen(false);closetView=false;render();panel.scrollIntoView({behavior:'smooth',block:'nearest'})};
 closet.onclick=()=>{saveLastShopView('closet');closetView=true;render();resale.scrollIntoView({behavior:'smooth',block:'nearest'})};
 section.onchange=widget.onchange=render;
 window.addEventListener('biglwa:shop-listings-updated',()=>{if(closetView)renderListings()});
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
