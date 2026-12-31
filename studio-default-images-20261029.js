/* User-chosen BIG LWA Studio default image previews.
   Preserves member-generated media and never replaces an interactive Map.
   The Map image appears ONLY after a failed frame or absent readiness signal. */
(()=>{'use strict';
 if(window.__biglwaStudioDefaultImages20261029)return;
 window.__biglwaStudioDefaultImages20261029=true;
 const base='/assets/studio-defaults/';
 const images={
  archive:base+'archive-windows-hill.webp?v=20261029-win-default-2',
  visualizr:base+'visualizr-dotted-canvas.webp?v=20261030-cropped-page-2',
  map:base+'map-bikini-bottom-fallback.webp',
  trophy:base+'trophy-achievement-made.webp'
 };
 const $=selector=>document.querySelector(selector);
 const frames=new Map();
 const make=(src,alt,cls)=>{
  const img=document.createElement('img');img.src=src;img.alt=alt;img.className=cls;img.loading='lazy';img.decoding='async';return img;
 };
 function archive(){
  const card=$('#studioApp #archive'),slot=card?.querySelector('.archive-photo-preview');
  if(!slot)return;
  // Never replace a custom member thumbnail, but repair an out-of-date
  // built-in thumbnail even when Studio marked its old default as complete.
  let img=slot.querySelector('img');
  if(img){
   const source=img.getAttribute('src')||'';
   if(source===images.archive&&slot.dataset.biglwaDefault20261029==='1')return;
   // Never replace member-provided media or a cloud-uploaded custom cover.
   if(!(/^data:image\/jpeg;base64,/.test(source)||/^(?:\/|\.\/)?(?:archive\/)?assets\/|(?:archive|polaroid|default|placeholder|sample)[\w/-]*\.(?:jpe?g|png|webp)(?:\?[^#]*)?/i.test(source)))return;
   img.src=images.archive;
  }else img=make(images.archive,'Green hillside under the classic blue Windows sky','biglwa-windows-archive-photo');
  img.classList.add('biglwa-windows-archive-photo');
  if(!img.parentElement)slot.append(img);
  slot.classList.add('biglwa-archive-default-windows');
  slot.dataset.biglwaDefault20261029='1';
 }
 function visualizr(){
  const card=$('#studioApp #projects');
  if(!card)return;
  const holder=card.querySelector('.studio-widget-scene');
  if(!holder||holder.dataset.biglwaDefault20261029==='1')return;
  const imgs=[...holder.querySelectorAll('img')];
  if(!imgs.length)return;
  if(imgs.some(img=>!/(?:projects-studio|studio-pink|projects-pink)/.test(img.getAttribute('src')||'')))return;
  imgs.forEach(img=>{img.src=images.visualizr;img.alt='Visual·eyez dotted paper canvas — eye out projects; create & load presentations';img.classList.add('biglwa-stick-visualizr-photo')});
  holder.dataset.biglwaDefault20261029='1';
  holder.classList.add('biglwa-default-visualizr-image');
 }
 function trophy(){
  const preview=$('#studioApp #trophyPreview');
  if(!preview||preview.querySelector('.biglwa-default-trophy-image'))return;
  const img=make(images.trophy,'Minecraft-style Achievement Made! The Beginning? banner','biglwa-default-trophy-image');
  preview.prepend(img); // Keep saved trophy counts and entries visible beneath the default.
 }
 function shopPreview(){
  const card=$('#studioApp #closet');if(!card)return;
  const anchor=card.querySelector('.sub')||card.querySelector('.card-head')||card;
  let strip=card.querySelector('.shop-studio-thumbnail');
  if(!strip){strip=document.createElement('section');strip.className='shop-studio-thumbnail';}
  const placeStrip=()=>{if(strip.isConnected)return;if(anchor===card)card.append(strip);else anchor.insertAdjacentElement('afterend',strip);};
  const uid=String(window.BigLWAAccountStorage?.uid||'');
  const privateOwner=Boolean(uid&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode'));
  let view='shop',rows=[];
  if(privateOwner){
   try{
    view=localStorage.getItem('biglwaShopLastViewV1:'+encodeURIComponent(uid))==='closet'?'closet':'shop';
    if(view==='closet'){
     const saved=JSON.parse(localStorage.getItem('biglwaModule_closet')||'[]');
     rows=Array.isArray(saved)?saved.slice(0,3):[];
    }
   }catch{view='shop';rows=[]}
  }
  const safePhoto=item=>{
   const candidate=(Array.isArray(item?.photos)?item.photos:[item?.photo]).find(value=>/^https:\/\//i.test(String(value||'')));
   try{const url=new URL(candidate);return url.protocol==='https:'?url.href:''}catch{return ''}
  };
  const previewKey=JSON.stringify({uid:privateOwner?uid:'',view,rows:rows.map(item=>({
   id:item.id||'',title:item.listing?.title||item.title||item.name||'',photo:safePhoto(item),
   state:item.state||'',price:item.listing?.price||'',brand:item.listing?.brand||'',size:item.listing?.size||''
  }))});
  if(strip.dataset.previewKey===previewKey){placeStrip();return;}
  strip.dataset.previewKey=previewKey;
  strip.classList.toggle('is-closet-preview',view==='closet');
  strip.replaceChildren();
  const heading=document.createElement('div');heading.className='shop-studio-thumbnail-heading';
  const grid=document.createElement('div');grid.className='shop-studio-thumbnail-grid';
  if(view==='closet'){
   strip.setAttribute('aria-label','Preview of the three most recent Closet listings');
   heading.textContent='YOUR CLOSET · LATEST THREE LISTINGS';
   if(!rows.length){
    const empty=document.createElement('div');empty.className='shop-studio-thumbnail-empty';
    const name=document.createElement('strong');name.textContent='Your Closet is ready';
    const note=document.createElement('span');note.textContent='Your first three saved or listed pieces will appear here as cards.';
    empty.append(name,note);grid.append(empty);
   }else{
    grid.classList.add('shop-studio-thumbnail-listing-grid');
    rows.forEach(item=>{
     const listing=item.listing&&typeof item.listing==='object'?item.listing:{};
     const name=String(listing.title||item.title||item.name||'Untitled piece').slice(0,100);
     const tile=document.createElement('article');tile.className='shop-studio-thumbnail-tile shop-studio-thumbnail-listing';
     tile.setAttribute('aria-label',(item.state==='draft'?'Draft listing: ':'Closet listing: ')+name);
     const media=document.createElement('div');media.className='shop-studio-thumbnail-listing-media';
     const photo=safePhoto(item);
     if(photo){const img=document.createElement('img');img.src=photo;img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;media.append(img)}
     else{const placeholder=document.createElement('span');placeholder.textContent='BIG LWA';media.append(placeholder)}
     const label=document.createElement('span');label.className='shop-studio-thumbnail-name';label.textContent=name;
     const status=document.createElement('span');status.className='shop-studio-thumbnail-detail';
     status.textContent=item.state==='draft'?'LISTING DRAFT':item.source==='myfeed'?'MYFEED PIECE':'SAVED PIECE';
     const facts=document.createElement('span');facts.className='shop-studio-thumbnail-detail';
     facts.textContent=[listing.price,listing.brand,listing.size].filter(Boolean).join(' · ')||'Saved in your Closet';
     tile.append(media,label,status,facts);grid.append(tile);
    });
   }
  }else{
   strip.setAttribute('aria-label','One Studio preview each for Head, Neck and Body');
   heading.textContent='SHOP PREVIEW · HEAD / NECK / BODY';
   // One representative widget preview per Studio region; the full catalogue
   // remains available inside Shop. Extra Body finishes include the Nether
   // Portal and Burn Book (/assets/journal-burn-book-night-20261118.avif).
   const groups=[
    {name:'Head',detail:'Profile · banner stitch',item:{name:'Pearl',kind:'pearl'}},
    {name:'Neck',detail:'Shortcuts · stationery',item:{name:'Pencil',kind:'pencil'}},
    {name:'Body',detail:'Widget finishes · Orbit & Diary',item:{name:'Aether',kind:'image',src:'/assets/orbit/better-aether-portal.gif?v=20261127-12'}}
   ];
   for(const group of groups){
    const tile=document.createElement('div');tile.className='shop-studio-thumbnail-tile';tile.setAttribute('aria-label',group.name+' cosmetics preview');
    const media=document.createElement('div');media.className='shop-studio-thumbnail-media-group';
    const item=group.item,mini=document.createElement('span');mini.className='shop-studio-thumbnail-mini shop-studio-mini-'+(item.kind||'image');
    mini.title=item.name;mini.setAttribute('aria-label',item.name);
    if(item.src){const img=document.createElement('img');img.src=item.src;img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;mini.append(img)}
    media.append(mini);
    const label=document.createElement('span');label.className='shop-studio-thumbnail-name';label.textContent=group.name;
    const detail=document.createElement('span');detail.className='shop-studio-thumbnail-detail';detail.textContent=group.detail;
    tile.append(media,label,detail);grid.append(tile);
   }
  }
  strip.append(heading,grid);
  placeStrip();
 }
 function imageFallback(frame){
  if(frames.has(frame))return;
  const parent=frame.parentElement;
  if(!parent)return;
  const isMini=frame.id==='biglwaStudioMiniMap';
  const holder=document.createElement('div');
  holder.className='biglwa-map-error-fallback';
  holder.hidden=true;
  const img=make(images.map,'Tiny tropical island with palm trees in blue water','biglwa-map-island-image');
  const note=document.createElement('span');note.className='biglwa-map-error-note';note.textContent='Map could not open. Your saved pins are safe.';
  const retry=document.createElement('button');retry.type='button';retry.className='biglwa-map-image-retry';retry.textContent='Retry map ↻';
  holder.append(img,note,retry);
  parent.insertBefore(holder,frame.nextSibling);
  let timer=null;
  const state={holder,frame,ready:false,timer:null,failed:false};
  frames.set(frame,state);
  const setFailed=()=>{
   if(!frame.isConnected||state.ready)return;
   state.failed=true;
   holder.hidden=false;frame.classList.add('biglwa-map-unavailable');
  };
  const ready=()=>{
   state.ready=true;state.failed=false;
   clearTimeout(state.timer);
   holder.hidden=true;frame.classList.remove('biglwa-map-unavailable');
  };
  state.fail=setFailed;state.ok=ready;
  const wait=()=>{clearTimeout(state.timer);state.timer=setTimeout(setFailed,isMini?18000:22000)};
  state.wait=wait;
  frame.addEventListener('load',()=>{if(!state.ready)wait()});
  frame.addEventListener('error',setFailed);
  retry.addEventListener('click',()=>{
   state.ready=false;state.failed=false;holder.hidden=true;
   frame.classList.remove('biglwa-map-unavailable');frame.src=frame.src;
   wait();
  });
  wait();
 }
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||!event.data||typeof event.data!=='object')return;
  if(!['biglwa:map-ready','biglwa:map-failed'].includes(event.data.type))return;
  for(const [frame,state] of frames){
   if(event.source!==frame.contentWindow)continue;
   if(event.data.type==='biglwa:map-ready')state.ok();
   else{state.ready=false;clearTimeout(state.timer);state.fail();}
   break;
  }
 });
 let queued=false;
 function refresh(){
  queued=false;
  archive();visualizr();trophy();shopPreview();
  // The mini-map is owned by syncMapCardPreview in module-pages.js.
  // Only the full workspace map needs this separate fallback panel.
  const full=$('#biglwaMapApp');
  if(full)imageFallback(full);
  for(const [frame,state] of frames)if(!frame.isConnected){clearTimeout(state.timer);frames.delete(frame)}
 }
 const schedule=()=>{
  if(queued)return;queued=true;
  (window.requestAnimationFrame||window.setTimeout)(refresh);
 };
 window.addEventListener('biglwa:shop-view-changed',schedule);
 window.addEventListener('biglwa:shop-listings-updated',schedule);
 window.addEventListener('storage',event=>{
  if(event.key==='biglwaModule_closet'||String(event.key||'').startsWith('biglwaShopLastViewV1:'))schedule();
 });

 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{
  refresh();
  new MutationObserver(mutations=>{
   if(mutations.some(m=>m.type==='childList'&&[...m.addedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('biglwa-map-error-fallback')&&!n.classList?.contains('biglwa-default-trophy-image'))))schedule();
  }).observe(document.querySelector('#studioApp')||document.body,{childList:true,subtree:true});
 },{once:true});
 else{
  refresh();
  new MutationObserver(mutations=>{
   if(mutations.some(m=>m.type==='childList'&&[...m.addedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('biglwa-map-error-fallback')&&!n.classList?.contains('biglwa-default-trophy-image'))))schedule();
  }).observe(document.querySelector('#studioApp')||document.body,{childList:true,subtree:true});
 }
})();