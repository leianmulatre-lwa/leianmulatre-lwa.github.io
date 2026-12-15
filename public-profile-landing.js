/* Public Studio landing presentation. Strictly read-only; never reuse the visitor's
   authenticated localStorage, provider tokens, or private editable widget state. */
(()=>{
 'use strict';
 let publicProfile=null,boardImages=[],boardOwner='',fetching=false;
 const $=(s,r=document)=>r?.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)];
 const preview=()=>document.documentElement.classList.contains('biglwa-preview-mode');
 const signedIn=()=>Boolean(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid);
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 // Accept first-party relative media (the owner's committed photos) as well as
 // HTTPS provider media. blob:/data: URLs are transient browser data, never
 // account media, and stay rejected with every other non-web scheme.
 const imageUrl=raw=>{try{
  const text=String(raw||'').trim();if(!text||/[\s<>"']/.test(text))return '';
  const u=new URL(text,location.origin);
  if(u.username||u.password)return '';
  // A Blob URL can report the creator origin in some browsers. It is still a
  // transient local handle, not published account media.
  if(u.protocol==='blob:'||u.protocol==='data:')return '';
  if(u.origin===location.origin)return u.href;
  return u.protocol==='https:'?u.href:'';
 }catch{return ''}};
 function decorateJournal(){
  const card=$('#studioApp #diary'),button=$('.diary-page',card);
  if(!card||!button||!publicProfile)return;
  // Keep the REAL composition-book cover fixed through scrolling, focus,
  // and module navigation. Never inject a private browser draft or swap
  // the cover for an async "checking visibility" message.
  const owner=String(publicProfile.uid||publicProfile.username||'');
  if(button.dataset.publicJournalOwner!==owner){
    const covers=[...button.querySelectorAll('img[src]')].filter(img=>{
      try{const u=new URL(img.src,location.origin);return u.origin===location.origin&&u.pathname.startsWith('/assets/')}catch{return false}
    });
    button.replaceChildren(...covers);
    button.dataset.publicJournalOwner=owner;
  }
  let initial=$('.biglwa-public-journal-initial',button);
  if(!initial){
    initial=make('span','','biglwa-public-journal-initial');
    initial.setAttribute('aria-hidden','true');
    button.append(initial);
  }
  const title=String(publicProfile.name||publicProfile.username||'L').trim();
  const letter=Array.from(title)[0]?.toLocaleUpperCase()||'L';
  if(initial.textContent!==letter)initial.textContent=letter;
  const publicJournal=publicProfile.journalVisibility==='public'&&Boolean(publicProfile.publicJournal);
  button.setAttribute('aria-label',publicJournal?'Open '+title+'’s public Journal':'Journal cover · private');
  card.dataset.publicJournal=publicJournal?'shared':'locked';
 }
 let mannequinPromise=null;
 function mannequin(){
  if(window.BigLWAMinecraftViewer?.mount)return Promise.resolve(window.BigLWAMinecraftViewer);
  if(!mannequinPromise)mannequinPromise=new Promise((resolve,reject)=>{
   const src='/avatar/minecraft-mannequin.js?v=20261014-model-4';
   const existing=document.querySelector('script[src^="/avatar/minecraft-mannequin.js"]');
   if(existing&&window.BigLWAMinecraftViewer?.mount)return resolve(window.BigLWAMinecraftViewer);
   const script=make('script');script.src=src;script.async=true;
   script.onload=()=>window.BigLWAMinecraftViewer?.mount?resolve(window.BigLWAMinecraftViewer):reject(Error('3D renderer unavailable'));
   script.onerror=()=>reject(Error('3D renderer unavailable'));
   document.head.append(script);
  }).catch(error=>{mannequinPromise=null;throw error});
  return mannequinPromise;
 }
 function decorateAvatar(){
  const card=$('#studioAvatarCard');if(!card)return;
  card.dataset.publicAvatar='1';
  const published=publicProfile?.studioAvatarPublic;
  const display=window.BigLWAAvatarDisplay;
  if(published?.type==='sona360'&&!display)return;
  const url=imageUrl(published?.url||publicProfile?.profilePhotoUrl);
  let photo=$('.biglwa-public-avatar-preview',card);
  if(!photo){photo=make('div','','biglwa-public-avatar-preview');card.append(photo)}
  const axis=value=>Math.min(100,Math.max(0,Number.isFinite(Number(value))?Number(value):50));
  const crop=publicProfile?.profilePhotoPosition;
  const cropKey=crop?axis(crop.x)+':'+axis(crop.y):'50:50';
  const sig=(published?.type||'photo')+':'+url+':'+String(published?.slim===true)+':'+cropKey;
  if(photo.dataset.avatarSource===sig)return;
  photo.dataset.avatarSource=sig;
  if(url&&published?.type==='minecraft'){
   photo.textContent='Rendering member character…';
   mannequin().then(viewer=>{
    if(!photo.isConnected||photo.dataset.avatarSource!==sig)return;
    photo.replaceChildren();
    const model=viewer.mount(photo,url,{large:false,slim:published?.slim===true});
    if(model?.ready)Promise.resolve(model.ready).catch(()=>{
     if(photo.dataset.avatarSource===sig)photo.textContent='This character could not be displayed.';
    });
   }).catch(()=>{if(photo.dataset.avatarSource===sig)photo.textContent='3D character unavailable'});
  }else if(published?.type==='sona360'){
   photo.setAttribute('aria-label',(publicProfile?.name||'Member')+' 360sona avatar');
   if(!display.render(photo,url,true,{publicView:true}))display.placeholder(photo,'Avatar unavailable');
  }else if(url){
   photo.replaceChildren();
   const img=make('img');img.src=url;img.alt=(publicProfile?.name||'Member')+' '+(published?'avatar preview':'profile picture');img.loading='lazy';
   if(crop){
     // The saved crop belongs to the published photo itself, not only to the
     // older profile-photo fallback. object-fit:cover makes the placement visible.
     img.style.objectPosition=axis(crop.x)+'% '+axis(crop.y)+'%';
   }
   photo.append(img);
  }else{
   // Never put someone's monogram in the Avatar: initials belong on the Journal cover.
   photo.replaceChildren();
   const symbol=make('img');symbol.src='/sesa-wo-suban-medium.png';symbol.alt='Avatar not shared';
   const empty=make('div','','biglwa-avatar-empty');empty.append(symbol);photo.append(empty);
   photo.setAttribute('aria-label','This member has not published an Avatar');
  }
  card.dataset.publicAvatar='1';
 }
 async function boardMedia(){
  const profile=publicProfile,who=profile?.uid;if(!who||fetching||boardOwner===who)return;
  fetching=true;const expected=who;let found=[];
  try{
   const entries=await window.BigLWAUserDirectory?.loadArchiveForUsername?.(profile.username);
   for(const p of Array.isArray(entries)?entries:[]){
    if(String(p.state||'')!=='approved')continue;
    if(String(p.source||'').toLowerCase()!=='pinterest'&&!/pinterest\./i.test(String(p.sourceUrl||'')))continue;
    const url=imageUrl(p.thumbnailUrl||p.imageUrl||p.photo||p.media?.[0]?.url||p.images?.[0]?.url||p.images?.[0]);
    if(url&&!found.includes(url))found.push(url);if(found.length===6)break;
   }
  }catch{}
  if(publicProfile?.uid===expected){boardOwner=expected;boardImages=found;decorateBoards()}
  fetching=false;
 }
 function decorateBoards(){
  const card=$('#studioApp #boards');if(!card)return;
  card.classList.add('biglwa-public-boards-card');
  let home=$('.biglwa-public-boards-home',card);
  if(!home){home=make('section','','biglwa-public-boards-home');home.setAttribute('aria-label','Public Boards preview');card.append(home)}
  const photos=boardImages.length?boardImages:(window.__biglwaBoardsTemporaryPhotos?.()||[]);
  const sig=photos.join('|')+'|'+String(publicProfile?.uid);
  if(home.dataset.signature===sig)return;
  home.dataset.signature=sig;home.replaceChildren();
  home.append(make('p','Collect. Curate. Be inspired.','biglwa-public-boards-tagline'));
  const grid=make('div','','biglwa-public-boards-grid');
  for(let i=0;i<Math.min(5,photos.length);i++){
   const tile=make('span','','biglwa-public-board-slot');
   if(photos[i]){
    const img=make('img');img.src=photos[i];img.alt=(boardImages.length?'Published Pinterest preview ':'Temporary Boards preview ')+(i+1);img.loading='lazy';tile.append(img);
   }else{tile.classList.add('placeholder');tile.setAttribute('aria-label','Board artwork placeholder')}
   grid.append(tile);
  }
  home.append(grid);
  home.append(make('small',boardImages.length?'Shared, published Pins only · private imports remain private.':'Public Pins will appear when this member publishes them.','biglwa-public-boards-note'));
 }
 function publicGuestEntries(){
  // Public notes must be explicitly published; never expose private guest logs.
  if(publicProfile?.publicGuestEntriesVisibility!=='public')return [];
  return (Array.isArray(publicProfile?.publicGuestEntries)?publicProfile.publicGuestEntries:[]).slice(0,8).map(item=>{
   const date=new Date(String(item?.createdAt||''));
   return {who:String(item?.name||item?.who||'Guest').trim().slice(0,42),
    note:String(item?.note||'').trim().slice(0,160),
    date:Number.isFinite(date.getTime())?new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric'}).format(date):'—'};
  }).filter(x=>x.note);
 }
 function guestPaper(){
  const paper=make('div','','biglwa-public-guest-paper');
  paper.setAttribute('aria-label','Guest Check visitor, note and date');
  for(const heading of ['WHO WUZ HERE?','NOTE','DATE'])paper.append(make('b',heading,'biglwa-guest-paper-head'));
  const entries=publicGuestEntries();
  for(const item of entries){
   paper.append(make('span',item.who,'biglwa-public-guest-who'));
   paper.append(make('span',item.note,'biglwa-public-guest-message'));
   paper.append(make('time',item.date,'biglwa-public-guest-date'));
  }
  if(!entries.length)paper.append(make('small','No Guest Check notes have been published.','biglwa-public-guest-note'));
  return paper;
 }
 function showGuestSheet(){
  // One real Guest Check for the owner and every visitor, not an empty mock.
  window.BigLWAGuestCheck?.open?.();
 }
 function decorateGuest(){
  const card=$('#studioApp .guest-check-card')||$('#studioApp #guestCheckWidget');if(!card||!publicProfile)return;
  card.dataset.publicGuestSheet='1';
  card.querySelectorAll('.biglwa-public-guest-paper,.biglwa-public-guest-preview,.biglwa-public-guest-open').forEach(node=>node.remove());
  let preview=$('.biglwa-guest-v2-preview',card);
  if(!preview){preview=make('div','','biglwa-guest-v2-preview');card.append(preview)}
  preview.setAttribute('role','button');
  preview.setAttribute('tabindex','0');
  preview.setAttribute('aria-label','Open Guest Check');
  preview.onclick=showGuestSheet;
  preview.onkeydown=event=>{
   if(event.key!=='Enter'&&event.key!==' ')return;
   event.preventDefault();showGuestSheet();
  };
  void window.BigLWAGuestCheck?.summary?.(preview,publicProfile);
 }
 function decorateOrbit(){
  // The actual Orbit widget is the member's eight public planet tiles.
  // Do not draw a duplicate "View Orbit" CTA on the Connect widget.
  all('#studioApp .biglwa-public-orbit-open').forEach(button=>button.remove());
  const card=$('#studioApp #orbit');
  if(card)card.dataset.publicOrbitPlanets='1';
 }
 function decorateMap(){
  const card=$('#studioApp #map');if(!card)return;
  // The original Map card already has one "Open Map" action. The old guest
  // decorator added an additional, contradictory View shared places button.
  all('.biglwa-public-map-open',card).forEach(el=>el.remove());
  card.dataset.publicMap='1';
  let tile=$('.biglwa-public-map-card',card);
  const safeFace=card.querySelector(':scope > .public-widget-safe-face:not([hidden])');
  if(safeFace){tile?.remove();tile=null;}
  else if(!tile){
    tile=make('div','','biglwa-public-map-card');
    tile.setAttribute('aria-label','Map preview; exact locations are not shared');
    const image=make('img','','biglwa-public-map-islands');
    image.src='/assets/studio-defaults/map-bikini-bottom-fallback.webp';
    image.alt='Illustrated tropical islands map';image.loading='lazy';image.decoding='async';
    tile.append(image);
    // Original owner map remains untouched; preview-only CSS hides it.
    // A header arrow is not the thumbnail's parent. Mount in the card body.
    const button=card.querySelector(':scope > .card-cta');
    if(button)button.before(tile);else card.append(tile);
  }
  if(tile&&tile.parentElement!==card)card.append(tile);
  const entry=card.querySelector('[data-open="map"],[data-widget-route="map"],.card-cta');
  if(entry&&!entry.dataset.publicMapBound){
    entry.dataset.publicMapBound='1';
    entry.addEventListener('click',event=>{
      if(!preview())return;
      if(!signedIn()){
        event.preventDefault();event.stopImmediatePropagation();
        window.BigLWAStudioPreview?.prompt?.('view this member’s published map');
      }
    },true);
  }
 }

 function adoptViewedProfile(){
  if(publicProfile)return true;
  const viewed=window.__biglwaViewedProfile;
  if(!viewed||typeof viewed!=='object')return false;
  publicProfile=viewed;boardImages=[];boardOwner='';
  void boardMedia();
  return true;
 }
 function sync(){
  adoptViewedProfile();
  if(!preview()||!publicProfile)return;
  decorateBoards();decorateJournal();decorateAvatar();decorateGuest();decorateOrbit();decorateMap();
 }
 let pending=false;
 function schedule(){if(pending)return;pending=true;setTimeout(()=>{pending=false;sync()},120)}
 window.addEventListener('biglwa:public-profile-ready',event=>{
  publicProfile=event.detail?.profile||window.__biglwaViewedProfile||null;boardImages=[];boardOwner='';
  schedule();void boardMedia();
 });
 document.addEventListener('biglwa:pinterest-preview-updated',schedule);
 window.addEventListener('biglwa:public-mirror-ready',schedule);
 window.addEventListener('biglwa:session-verified',schedule);
 window.addEventListener('biglwa:public-profile-ended',()=>{
  publicProfile=null;boardImages=[];boardOwner='';
  $('#biglwaPublicGuestSheet')?.remove();
  all('.biglwa-public-boards-home,.biglwa-public-avatar-preview,.biglwa-public-journal-initial,.biglwa-public-guest-open,.biglwa-public-guest-paper,.biglwa-guest-v2-preview,.biglwa-public-map-card,.biglwa-public-map-open,.biglwa-public-orbit-open').forEach(e=>e.remove());
  all('.biglwa-public-boards-card').forEach(e=>e.classList.remove('biglwa-public-boards-card'));
  all('#studioAvatarCard[data-public-avatar]').forEach(e=>delete e.dataset.publicAvatar);
 });
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
 const style=make('style');style.id='biglwa-public-landing-style';
 style.textContent=`
 html.biglwa-preview-mode #studioApp #diary .diary-page .studio-journal-initial{display:none!important}
 html.biglwa-preview-mode #studioApp #diary .diary-page .biglwa-public-journal-initial{display:grid!important}
 html.biglwa-preview-mode #studioApp #orbit .orbit-grid button.orbit-public-unlinked{cursor:default!important;opacity:.78!important}
 html.biglwa-preview-mode #studioApp #orbit .orbit-grid button.orbit-public-unlinked small{color:#6e6162!important}
 html.biglwa-preview-mode #studioApp .biglwa-public-boards-card>.biglwa-public-boards-home{display:grid!important;gap:8px;padding:3px 0 4px}
 html.biglwa-preview-mode #studioApp .biglwa-public-boards-card>:not(.card-head):not(.biglwa-public-boards-home):not(.public-widget-safe-face):not(.preview-owner-audience):not(.sv-shell){display:none!important}
 .biglwa-public-boards-tagline{margin:0;color:#8c817a;font:500 12px/1.4 system-ui}
 .biglwa-public-boards-grid{display:grid;grid-template-columns:1.24fr 1fr 1fr;grid-template-rows:repeat(2,minmax(0,1fr));gap:8px}
 .biglwa-public-board-slot:first-child{grid-row:span 2;aspect-ratio:auto;box-shadow:3px 3px 0 #cf2843}
 .biglwa-public-board-slot:not(:first-child){aspect-ratio:1}
 .biglwa-public-board-slot{position:relative;overflow:hidden;aspect-ratio:1;border-radius:10px;background:linear-gradient(145deg,#d99e85,#483439)}
 .biglwa-public-board-slot img{width:100%;height:100%;object-fit:cover;display:block}
 .biglwa-public-board-slot.placeholder:nth-child(6n+2){background:#f4d6c4}
 .biglwa-public-board-slot.placeholder:nth-child(6n+3){background:repeating-radial-gradient(circle,#252120 0 8px,#686263 9px 13px)}
 .biglwa-public-board-slot.placeholder:nth-child(6n+4){background:linear-gradient(125deg,#d4d1bf,#838577)}
 .biglwa-public-board-slot.placeholder:nth-child(6n+5){background:radial-gradient(circle,#dd7fa2 0 16%,#a45173 17% 32%,#654355 33% 60%)}
 .biglwa-public-board-slot.placeholder:nth-child(6n+6){background:linear-gradient(144deg,#282328 0 53%,#ab7962 54%)}
 .biglwa-public-boards-note{font:500 10px system-ui;color:#83716c}
 html.biglwa-preview-mode #studioAvatarCard[data-public-avatar]{position:relative}
 /* Reserve the original media slot for sizing, but never show the private avatar in Preview. */
 html.biglwa-preview-mode #studioApp #studioAvatarCard .biglwa-avatar-media{visibility:hidden!important;pointer-events:none!important}
 html.biglwa-preview-mode #studioApp #studioAvatarCard .biglwa-avatar-media *{visibility:hidden!important;pointer-events:none!important}
 html.biglwa-preview-mode #studioAvatarCard[data-public-avatar] .biglwa-public-avatar-preview{position:absolute;inset:46px 12px 10px;display:grid;place-items:center;border-radius:12px;overflow:hidden;background:transparent!important;color:#111;font:40px Georgia,serif}
 html.biglwa-preview-mode #studioAvatarCard[data-public-avatar] .biglwa-public-avatar-preview img{width:100%;height:100%;object-fit:cover}
 .biglwa-public-guest-open,.biglwa-public-map-open,.biglwa-public-orbit-open{border:1px solid #b78b8c;border-radius:8px;background:#fff8f0;color:#573648;padding:8px 12px;font:700 11px system-ui;cursor:pointer;z-index:2;position:relative}
 html.biglwa-preview-mode #studioApp .guest-check-card .biglwa-public-guest-open{display:inline-flex!important;margin:10px}
 .biglwa-public-guest-dialog{border:1px solid #dfc1c9;border-radius:18px;padding:24px;width:min(440px,calc(100vw - 24px));background:#fff8ee;color:#3c2b33;box-shadow:0 22px 70px #1c1019a6}
 .biglwa-public-guest-dialog::backdrop{background:#130b1599}
 .biglwa-public-guest-dialog h2{font:26px 'CS Bergamot Stitched',Georgia,serif}
 .biglwa-public-guest-dialog p{font:13px/1.5 system-ui}
 .biglwa-public-guest-close{float:right;cursor:pointer;background:none;border:0;font-size:25px}
 .biglwa-public-guest-actions{display:flex;gap:8px}
 .biglwa-public-guest-actions button{background:#d95a6d;border:0;border-radius:10px;padding:10px 14px;color:white;font:700 12px system-ui;cursor:pointer}
 .biglwa-public-guest-actions button:last-child{background:#e9dbd7;color:#392c34}
 `;
 style.textContent+=` 
 html.biglwa-preview-mode #studioApp .guest-check-card .biglwa-guest-v2-preview{
  display:block!important;max-height:180px!important;overflow:hidden!important;
  padding:8px 12px!important;margin:0 11px 8px!important;border-radius:10px!important;
  font:500 10px/1.35 system-ui;color:#614c50
 }
 html.biglwa-preview-mode #studioApp .biglwa-guest-v2-preview .biglwa-guest-v2-head,
 html.biglwa-preview-mode #studioApp .biglwa-guest-v2-preview .biglwa-guest-v2-row{
  display:grid!important;grid-template-columns:1fr 2fr 75px 25px!important;gap:4px!important;padding:5px 0!important;
  border-bottom:1px solid #b4cfe4!important
 }
 html.biglwa-preview-mode #studioApp .biglwa-guest-v2-preview .biglwa-guest-v2-row>*{
  font:inherit!important;overflow-wrap:anywhere!important
 }
 html.biglwa-preview-mode #studioApp .biglwa-guest-v2-preview .biglwa-guest-v2-head b{font:700 8px/1.2 system-ui!important}
 html.biglwa-preview-mode #studioApp .biglwa-guest-v2-preview .biglwa-guest-v2-empty{padding:8px 0!important;margin:0!important;font-size:10px!important}

 html.biglwa-preview-mode #studioAvatarCard .biglwa-public-avatar-preview>.biglwa-avatar-empty img{width:42px;height:42px;object-fit:contain}
 html.biglwa-preview-mode #studioApp .guest-check-card .biglwa-public-guest-paper,
 html.biglwa-preview-mode .biglwa-public-guest-dialog .biglwa-public-guest-paper{
  display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr) minmax(68px,.85fr)!important;
  grid-auto-rows:minmax(30px,auto)!important;align-items:center!important;gap:0 7px!important;
  border-radius:10px!important;min-height:170px!important;overflow:auto!important
 }
 html.biglwa-preview-mode .biglwa-public-guest-paper .biglwa-guest-paper-head{
  white-space:normal!important;font:700 9px/1.25 system-ui!important;padding:8px 3px!important;
  border-bottom:2px solid #83afce!important;color:#342b2e!important
 }
 html.biglwa-preview-mode .biglwa-public-guest-paper :is(.biglwa-public-guest-who,.biglwa-public-guest-message,.biglwa-public-guest-date){
  font:500 11px/1.4 system-ui!important;padding:7px 3px!important;border-bottom:1px solid #b4cfe4!important;
  color:#594851!important;overflow-wrap:anywhere!important
 }
 html.biglwa-preview-mode .biglwa-public-guest-paper .biglwa-public-guest-note{
  grid-column:1/-1!important;margin:0!important;padding:15px 4px!important;
  font:500 11px/1.4 system-ui!important
 }
`;
 style.textContent+=`

 html.biglwa-preview-mode #studioAvatarCard .biglwa-public-avatar-initial{font:400 64px/1 "CS Bergamot Stitched",Georgia,serif;color:#61364d;opacity:.8}
 html.biglwa-preview-mode #studioApp .guest-check-card[data-public-guest-sheet="1"]{position:relative!important}
 html.biglwa-preview-mode #studioApp .biglwa-public-guest-paper{
  display:grid!important;align-content:start!important;gap:0!important;
  min-height:170px!important;padding:12px 15px 16px!important;margin:0 10px!important;
  background:#fffaf3!important;border-radius:8px!important;
  border:1px solid #e1becd!important
 }
 html.biglwa-preview-mode #studioApp .biglwa-public-guest-paper .biglwa-guest-paper-head{
  display:block;color:#655260;font:750 10px/1.3 system-ui!important;
  padding:6px 0;border-bottom:2px solid #dca3bb
 }
 html.biglwa-preview-mode #studioApp .biglwa-guest-paper-line{
  display:block;min-height:29px;border-bottom:1px solid #abc9dd
 }
 html.biglwa-preview-mode #studioApp .biglwa-public-guest-note{
  padding-top:8px;color:#8d7e83;font:500 10px/1.3 system-ui
 }
 html.biglwa-preview-mode .biglwa-guest-paper{
  background:#fffaf1;padding:10px 14px;border:1px solid #ceacb3;border-radius:12px;
  margin:10px 0
 }
 html.biglwa-preview-mode .biglwa-guest-paper-head{font:700 10px/1.5 system-ui;color:#614459;padding:4px}
 html.biglwa-preview-mode #studioApp #map .biglwa-public-map-card{
  display:flex!important;flex-direction:column!important;align-items:center!important;
  justify-content:center!important;gap:0!important;
  min-height:0!important;height:auto!important;aspect-ratio:auto!important;padding:0!important;margin:8px 0 0!important;
  border:0!important;border-radius:8px!important;overflow:hidden!important;
  background:transparent!important;grid-column:1/-1!important;align-self:stretch!important;
 }
 html.biglwa-preview-mode #studioApp #map .biglwa-public-map-islands{display:block!important;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;aspect-ratio:auto!important;object-fit:contain!important;object-position:center!important;margin:0!important;padding:0!important}
 /* When the audience renderer supplies the approved islands art and lock label,
    it owns the face. Otherwise use the single static visitor thumbnail. */
 html.biglwa-preview-mode #studioApp #map:has(>.public-widget-safe-face:not([hidden]))>.biglwa-public-map-card{display:none!important}
 html.biglwa-preview-mode #studioApp #map .studio-map-preview-slot,
 html.biglwa-preview-mode #studioApp #map .studio-map-visual,
 html.biglwa-preview-mode #studioApp #map .map-preview,
 html.biglwa-preview-mode #studioApp #map .map-thumb,
 html.biglwa-preview-mode #studioApp #map .map-widget-preview{display:none!important}
 /* The privacy renderer owns its own natural-ratio cover geometry. */
 html.biglwa-preview-mode #studioApp #map .biglwa-public-map-open,
 html.biglwa-preview-mode #studioApp #map iframe,
 html.biglwa-preview-mode #studioApp #map .map-widget-frame{display:none!important}
 html.biglwa-preview-mode #studioApp #map .biglwa-public-map-card{width:100%!important;box-sizing:border-box!important}
 
`;
 document.head.append(style);
})();
