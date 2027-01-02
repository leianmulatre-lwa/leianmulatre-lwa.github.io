/* Profile presentation, account media repair and per-widget preview audiences. */
(()=>{'use strict';
const BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-state';
let authPromise,mediaOwner='',audience={},syncing=false,mediaSnapshot=null,publicProfile=null,viewerGrant={owner:'',boo:false,bookini:false},loadingGrant='';
const $=(s,r=document)=>r?.querySelector(s);
const RESET='privacy-reset-20261204';
const audienceAfterReset=value=>value?.[RESET]==='private'?value:{[RESET]:'private'};
const audienceLevel=(value,key)=>audienceAfterReset(value)[key]||'private';
const visitor=()=>document.documentElement.classList.contains('biglwa-preview-mode');
async function auth(){if(!authPromise)authPromise=Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]).then(([a,f])=>f.getAuth(a.getApps()[0])).catch(e=>{authPromise=null;throw e});const a=await authPromise;await a.authStateReady();return a.currentUser}
async function request(values,expectedUid){const member=await auth();if(expectedUid&&member?.uid!==expectedUid)throw Error("Account changed. Reopen visibility.");if(!member)throw Error('Sign in to save profile visibility.');const response=await fetch(BASE,{method:values?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+await member.getIdToken(),...(values?{'Content-Type':'application/json'}:{})},...(values?{body:JSON.stringify(values)}:{})});const data=await response.json();if(!response.ok)throw Error(data.error||'Profile could not be saved.');if((await auth())?.uid!==member.uid)throw Error('Account changed. Try again.');return data}
function moveHeader(){const top=$('#studioApp .topbar'),search=$('.search-wrap',top),weather=$('#studioWeather',top),actions=$('.top-actions',top),loading=$('#lwaProfileLoading',top);if(!top||!search)return;if(loading&&loading.parentElement!==top&&!window.matchMedia?.('(pointer: coarse), (max-width: 720px)').matches){search.after(loading)}if(weather&&actions&&weather.nextElementSibling!==actions)actions.before(weather);if(!top.querySelector('#studioBugButton')){
 const bug=document.createElement('button');bug.id='studioBugButton';bug.type='button';
 bug.title='Report a bug';bug.setAttribute('aria-label','Report a bug');bug.setAttribute('aria-haspopup','dialog');
 bug.onclick=async()=>{try{const reports=await import('/studio-bug-report.js');reports.openReport(bug)}catch{alert('Could not open the bug report. Please retry.')}};
 search.after(bug);
}window.BigLWAAudioMixer?.mount(top);top.classList.add('profile-header-repaired')}
function profileGeometry(){const card=$('#studioApp .profile-card');if(!card||card.classList.contains('profile-is-editing'))return;const rank=$('.real-rank',card),rail=$('.profile-identity-rail',card);if(!rank||!rail)return;let label=$(':scope > .real-rank-label',rail);if(!label){label=document.createElement('span');label.className='real-rank-label';label.textContent='REAL ★ RANK';rail.append(label)}if(label.textContent!=='REAL ★ RANK')label.textContent='REAL ★ RANK';const eyebrow=$('.real-rank-label,.rank-label',rank)||[...rank.children].find(el=>/^real\s*(?:[★✦]\s*)?rank$/i.test(el.textContent.trim()));if(eyebrow&&eyebrow!==label)eyebrow.classList.add('rank-duplicate-label');rank.classList.add('rank-under-note');const fill=$('.rank-track>i:not(.rank-marker)',rank);if(fill?.style.width)rank.style.setProperty('--rank-progress',fill.style.width);if(!rank.querySelector('.rank-marker')){const track=$('.rank-track',rank);if(track){const marker=document.createElement('i');marker.className='rank-marker';marker.setAttribute('aria-hidden','true');track.append(marker)}}}
function photoPaint(url,position){if(!url)return;for(const el of document.querySelectorAll('#studioApp .mini-avatar,#studioApp .profile-avatar')){el.style.backgroundImage='url("'+url.replaceAll('"','')+'")';el.style.backgroundSize='cover';el.style.backgroundPosition=(position?.x??50)+'% '+(position?.y??50)+'%';el.classList.add('has-photo');el.classList.remove('lwa-default-tv-avatar');el.textContent=''}}
async function restoreMedia(){if(syncing||visitor())return;syncing=true;try{const me=await auth();if(!me)return;let saved=await request();if(saved.uid!==me.uid||(await auth())?.uid!==me.uid)return;if(saved.widgetAudience?.[RESET]!=='private')saved=await request({widgetAudience:{[RESET]:'private'}},me.uid);if(saved.uid!==me.uid)return;mediaOwner=me.uid;audience=audienceAfterReset(saved.widgetAudience);let photo=saved.profilePhotoUrl;
 // Repair a previously selected, cloud-backed photo without picking a random upload.
 const selected=window.__biglwaIdentity?.avatarUrl||(/url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle($('#studioApp .profile-avatar')||document.body).backgroundImage)?.[1]||'');
 if(!Object.hasOwn(saved,'profilePhotoUrl')&&selected.includes('/media/profile-photo/'+me.uid+'/')){const recovered=await request({profilePhotoUrl:selected});photo=recovered.profilePhotoUrl}
 if(!visitor()&&(await auth())?.uid===me.uid){mediaSnapshot={uid:me.uid,photo,position:saved.profilePhotoPosition,wallpaper:saved.wallpaperMedia};if(photo)photoPaint(photo,saved.profilePhotoPosition);paintLocks()}
}catch(error){console.warn('[BIGLWA] Account media repair:',error.message)}finally{syncing=false}}
async function resolveGrant(owner,profile){
 loadingGrant=owner;
 try{
  const member=await auth();
  if(!member){viewerGrant={owner,boo:false,bookini:false};return}
  const response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/social/audience?owner='+encodeURIComponent(owner),{headers:{Authorization:'Bearer '+await member.getIdToken()},cache:'no-store'});
  if(!response.ok)throw Error('Audience lookup unavailable');
  const data=await response.json();
  viewerGrant={owner,boo:data.boo===true,bookini:data.bookini===true};
 }catch{viewerGrant={owner,boo:false,bookini:false}}
 finally{loadingGrant='';if(visitor()&&publicProfile?.uid===owner)previewFaces(publicProfile)}
}
// Booth has one public face; the live capture sheet stays private even if late
// widget CSS or a renderer attempts to show it again.
const boothPreviewHidden=new Map();
function hideBoothChild(child){if(!boothPreviewHidden.has(child))boothPreviewHidden.set(child,{hidden:child.hidden,display:child.style.getPropertyValue('display'),priority:child.style.getPropertyPriority('display')});child.hidden=true;child.dataset.privatePreviewHidden='1';if(child.style.getPropertyValue('display')!=='none'||child.style.getPropertyPriority('display')!=='important')child.style.setProperty('display','none','important')}
function restoreBoothChildren(){for(const [child,prior] of boothPreviewHidden){child.hidden=prior.hidden;delete child.dataset.privatePreviewHidden;if(prior.display)child.style.setProperty('display',prior.display,prior.priority);else child.style.removeProperty('display')}boothPreviewHidden.clear()}
const publicBoothLoads=new WeakMap();
function paintPublicBooth(card,restricted,access,profile){
 const head=$('.card-head',card);if(!head)return;
 let face=$('.public-widget-safe-face',card);
 for(const child of [...card.children]){if(child===head||child===face||child.matches('.widget-window-controls,[data-studio-drag-handle],.sv-shell,.preview-owner-audience'))continue;hideBoothChild(child)}
 if(!face){face=document.createElement('div');face.className='public-widget-safe-face';card.append(face)}
 face.hidden=false;face.classList.add('public-booth-face');
 const owner=String(profile?.uid||''),label=restricted?'🔒 '+({members:'Members only',boos:'Boos only',bookiniz:'Bookiniz only'}[access]||'Private widget'):'Booth';
 // Only independently published public Booth photos are eligible; never read the
 // signed-in viewer's captures or grant private media access via a thumbnail.
 const allowed=()=>visitor()&&face.isConnected&&String(publicProfile?.uid||'')===owner&&publicProfile?.accountVisibility!=='private'&&!card.classList.contains('public-widget-locked')&&audienceLevel(publicProfile?.widgetAudience,'camera')==='everyone'&&audienceLevel(publicProfile?.widgetAudience,'feed')==='everyone';
 const eligible=!!owner&&!restricted&&access==='everyone'&&allowed();
 const signature=owner+'|'+access+'|'+label+'|'+eligible;
 let state=publicBoothLoads.get(face);
 if(!state||state.signature!==signature||!face.querySelector('.public-booth-image')){
  face.replaceChildren();
  const stage=document.createElement('div');stage.className='public-booth-stage';
  const image=document.createElement('img');image.className='public-booth-image';image.src='/assets/biglwa-booth-light-20261110.webp';image.alt='Booth filmstrip and curtains';image.decoding='async';
  const strip=document.createElement('div');strip.className='public-booth-strip';strip.setAttribute('aria-label','Four Booth photo frames');
  for(let i=0;i<4;i++){const frame=document.createElement('span');frame.className='public-booth-slot';frame.setAttribute('aria-label','No signal');strip.append(frame)}
  stage.append(strip,image);face.append(stage);
  if(restricted){const caption=document.createElement('span');caption.className='public-widget-stock-caption';caption.textContent=label;face.append(caption)}
  state={signature,strip,requested:false,aligned:false};publicBoothLoads.set(face,state);
 }
 if(!state.aligned&&window.BigLWABoothPreview?.alignApertures){state.aligned=true;window.BigLWABoothPreview.alignApertures(state.strip)}
 const load=window.BigLWAUserDirectory?.loadPublicFeedPhotos;
 if(eligible&&!state.requested&&load){
  state.requested=true;const current=()=>publicBoothLoads.get(face)===state&&allowed();
  Promise.resolve().then(()=>current()?load(profile):[]).then(rows=>{
   if(!current())return;
   const urls=[...new Set((Array.isArray(rows)?rows:[]).filter(row=>String(row?.source||'').toLowerCase()==='photobooth').map(row=>{try{const u=new URL(row.src);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}).filter(Boolean))].slice(0,4);
   urls.forEach((src,i)=>{const frame=state.strip.children[i],img=document.createElement('img');img.alt='Published Booth photo '+(i+1);img.referrerPolicy='no-referrer';img.decoding='async';img.addEventListener('error',()=>{img.remove();frame.setAttribute('aria-label','No signal')},{once:true});frame.setAttribute('aria-label',img.alt);frame.append(img);img.src=src});
  }).catch(()=>{});
 }
 card.dataset.publicFaceSanitized='1';
}
const PUBLIC_FACE_ART=Object.freeze({
 politc:'/assets/politc-lwa-order-thumbnail-20261112.png',politic:'/assets/politc-lwa-order-thumbnail-20261112.png',
 diary:'/assets/diary-notebook-closeup.svg',camera:'/assets/biglwa-booth-light-20261110.webp',
 games:'/assets/frames/retro-browser-games-20261029.svg',tools:'/assets/frames/retro-browser-lwazi-wide-20261029.svg?v=20261029-compact-2',
 projects:'/assets/studio-defaults/visualizr-dotted-canvas.webp?v=20261030-cropped-page-2',archive:'/assets/studio-defaults/archive-windows-hill.webp',
 map:'/assets/studio-defaults/map-bikini-bottom-fallback.webp',trophies:'/assets/studio-defaults/trophy-achievement-made.webp',
 room:'/assets/room-light-20261110.webp'
});
const publicFeedCycles=new WeakMap();
function syncPublicFeed(face,profile){
 const aperture=face.querySelector('.public-myfeed-aperture'),caption=face.querySelector('.public-widget-stock-caption');if(!aperture||!caption)return;
 const owner=String(profile?.uid||''),allowed=()=>visitor()&&face.isConnected&&String(publicProfile?.uid||'')===owner&&publicProfile?.accountVisibility!=='private'&&audienceLevel(publicProfile?.widgetAudience,'feed')==='everyone'&&!face.closest('.public-widget-locked');
 const prior=publicFeedCycles.get(face);
 if(prior&&prior.owner===owner&&prior.aperture===aperture&&allowed())return;
 if(prior)clearTimeout(prior.timer);
 const state={owner,aperture,timer:0};publicFeedCycles.set(face,state);
 aperture.textContent=allowed()?'Shared photos':'Private widget';caption.textContent=allowed()?'':(face.dataset.faceLabel||'Private widget');caption.hidden=allowed();
 if(!owner||!allowed())return;
 const current=()=>publicFeedCycles.get(face)===state&&allowed()&&aperture.isConnected;
 const load=window.BigLWAUserDirectory?.loadPublicFeedPhotos;
 if(!load){state.timer=setTimeout(()=>{publicFeedCycles.delete(face);if(allowed())syncPublicFeed(face,profile)},1000);return}
 Promise.resolve(load(profile)).then(rows=>{
  if(!current())return;
  if(!rows.length){aperture.textContent='No published photos yet';return}
  let at=0,failures=0;
  const next=()=>{
   if(!current())return;
   if(document.hidden){state.timer=setTimeout(next,30000);return}
   const row=rows[at++%rows.length],img=document.createElement('img');
   img.alt='Published MyFeed photo';img.decoding='async';img.referrerPolicy='no-referrer';
   img.onload=()=>{if(!current())return;failures=0;aperture.replaceChildren(img);caption.dataset.publicFeedSource='1';caption.textContent='pulled from '+String(row.source||'shared photo').toLowerCase();caption.hidden=false;if(rows.length>1)state.timer=setTimeout(next,30000)};
   img.onerror=()=>{if(!current())return;if(++failures<rows.length)next();else{aperture.textContent='Published photos unavailable';caption.textContent='';caption.hidden=true;}};
   img.src=row.src;
  };next();
 }).catch(()=>{if(current())aperture.textContent='Published photos unavailable'});
}
// Use only bundled catalog artwork in the browser apertures. Never clone
// the signed-in viewer's interactive widget or account-specific state.
function paintPublicBrowser(face,key,src){
 const stage=document.createElement('div');stage.className='public-retro-browser public-retro-'+key;
 const frame=document.createElement('img');frame.className='public-retro-frame';frame.src=src;frame.alt=key==='games'?'Games retro browser':'Lwazi Workshop retro browser';frame.decoding='async';
 const screen=document.createElement('div');screen.className='public-retro-screen';screen.setAttribute('aria-hidden','true');
 const tiles=key==='games'?[['2048','/assets/arcade/2048.svg'],['Chess','/assets/arcade/chess.jpg'],['Snake','/assets/arcade/snake.svg'],['Sudoku','/assets/arcade/sudoku.jpg'],['Cookie Clicker','/assets/arcade/cookie-clicker.jpg'],['Run 3','/assets/arcade/run-3.png']]:['sqwibblR','visualizr','lightR','paintR','keyframeR','fileR'].map(name=>[name,'/assets/bigapps/icons/'+name+'.png']);
 for(const [name,path] of tiles){const tile=document.createElement('div');tile.className='public-retro-tile';const img=document.createElement('img');img.src=path;img.alt='';img.decoding='async';const title=document.createElement('span');title.textContent=name;tile.append(img,title);screen.append(tile)}
 stage.append(screen,frame);face.append(stage);
}
function paintSafeArtwork(face,key,label,profile){
 const src=PUBLIC_FACE_ART[key];
 const initial=key==='diary'?(Array.from(String(profile?.name||profile?.username||'').trim())[0]?.toLocaleUpperCase()||''):'';
 if(face.dataset.faceKey===key&&face.dataset.faceLabel===label&&(face.dataset.coverInitial||'')===initial&&face.dataset.faceArtRevision==='20261211-browser-1'){if(key==='feed')syncPublicFeed(face,profile);return;}
 face.dataset.faceArtRevision='20261211-browser-1';face.dataset.faceKey=key;face.dataset.faceLabel=label;face.dataset.coverInitial=initial;face.replaceChildren();
 if(key==='diary'){
  const cover=document.createElement('div');cover.className='public-journal-cover';
  const img=document.createElement('img');img.src=src;img.alt='Journal composition notebook cover';img.className='public-journal-art';cover.append(img);
  const letter=document.createElement('span');letter.className='public-journal-letter';letter.textContent=initial;letter.setAttribute('aria-hidden','true');cover.append(letter);face.append(cover);
 }else if(key==='feed'){
  const stage=document.createElement('div');stage.className='public-myfeed-cover';
  const globe=document.createElement('img');globe.src='/assets/loading-globe-matched-still-20261129.gif';globe.alt='Pixel Earth';stage.append(globe);
  const lights=document.createElement('span');lights.className='public-myfeed-lights';lights.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)lights.append(document.createElement('i'));stage.append(lights);
  const aperture=document.createElement('span');aperture.className='public-myfeed-aperture';aperture.textContent='Shared photos';stage.append(aperture);face.append(stage);
 }else if(key==='boards'){
  const collage=document.createElement('div');collage.className='public-boards-cover';
  // Bundled, generic decorative artwork; never use browser-local or imported photos.
  for(const path of ['0b6e427c1b03b0a862e18119fc5a946d.jpg','15b2005e7f894079f5461a5612b8b2ec.jpg','1e11bab1fe6c29fc6c0eef146f0064d7.jpg']){
   const img=document.createElement('img');img.src='/boards%20temp%20thumbnail/'+path;img.alt='';img.decoding='async';collage.append(img);
  }
  face.append(collage);
 }else if(key==='games'||key==='tools'){paintPublicBrowser(face,key,src);
 }else if(src){const img=document.createElement('img');img.className='public-widget-stock-art';img.src=src;img.alt='';img.decoding='async';face.append(img)}
 else{const icon=document.createElement('span');icon.className='public-widget-stock-symbol';icon.setAttribute('aria-hidden','true');icon.textContent=({notes:'✎',calendar:'▦',library:'▥',boards:'▧',orbit:'◉',closet:'◇',feed:'▤',stream:'▣'})[key]||'◇';face.append(icon)}
 const caption=document.createElement('span');caption.className='public-widget-stock-caption';caption.textContent=label;face.append(caption);if(key==='feed')syncPublicFeed(face,profile);
}
function restoreOwnerFace(card){
 for(const child of card.children){if(child.dataset.privatePreviewHidden){child.hidden=false;delete child.dataset.privatePreviewHidden}}
 card.querySelectorAll(':scope > .public-widget-safe-face').forEach(node=>node.remove());
 card.classList.remove('public-widget-face','public-widget-locked');
 delete card.dataset.publicFaceSanitized;delete card.dataset.widgetAudience;
}
function ensurePreviewHeading(card,key){
 let head=card.querySelector(':scope > .card-head,:scope > .studio-collapse-fallback,:scope > .card-kicker');
 if(!head){head=document.createElement('header');head.className='card-head preview-generated-heading';const title=document.createElement('h2');title.textContent=card.dataset.widgetLabel||({diary:'Journal',trophies:'Trophies',politc:'Politique',camera:'Booth',notes:'Sqwidz',tools:"L’wazi"})[key]||key.replace(/[-_]/g,' ');head.append(title);card.prepend(head);}
 head.classList.add('studio-collapse-keep');
 return head;
}
function previewFaces(profile){if(!visitor()||!profile)return;publicProfile=profile;const viewedUid=String(profile.uid||'');const self=!!viewedUid&&String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')===viewedUid;if(!self&&viewedUid&&viewerGrant.owner!==viewedUid&&loadingGrant!==viewedUid)resolveGrant(viewedUid,profile);const grid=$('#studioApp .masonry');if(!grid)return;if(self)restoreBoothChildren();const personalized=new Set(['boards','orbit','diary','archive','projects','library','closet','trophies','notes','calendar','map','camera','stream','games','tools']);
 for(const card of grid.querySelectorAll(':scope > .card,:scope > article,:scope > [data-widget-id]')){
  // Skeleton Key is an owner-only Studio utility, never part of public preview.
  if(card.matches('.manifesto-card')){
   card.dataset.biglwaPublicVisible='0';card.hidden=true;card.inert=true;
   card.classList.remove('biglwa-public-skeleton-key');
   continue;
  }
  const key=String(card.dataset.widgetId||card.id||'');if(!key)continue;
  if(self){card.dataset.biglwaPublicVisible='1';restoreOwnerFace(card);continue}
  card.dataset.biglwaPublicVisible='1';card.classList.add('public-widget-face');
  const access=audienceLevel(profile.widgetAudience,key);card.dataset.widgetAudience=access;
  const restricted=profile.accountVisibility==='private'||access==='private'||(access==='members'&&!document.documentElement.classList.contains('biglwa-profile-viewer-member'))||(access==='boos'&&!(viewerGrant.owner===viewedUid&&viewerGrant.boo))||(access==='bookiniz'&&!(viewerGrant.owner===viewedUid&&viewerGrant.bookini));
  card.classList.toggle('public-widget-locked',restricted);
  const head=ensurePreviewHeading(card,key);
  // Journal and trophy artwork are decorative and should never collapse into anonymous strips.
  card.classList.toggle('preview-artwork-expanded',card.classList.contains('studio-header-only')&&(['diary','trophies'].includes(key)||['feed','boards','map'].includes(key)));
  if(key==='camera'){paintPublicBooth(card,restricted,access,profile);continue}
  if(['diary','feed','boards'].includes(key)||card.classList.contains('preview-artwork-expanded')||(personalized.has(key)&&!['boards','orbit','diary'].includes(key))||restricted||$('.public-widget-safe-face',card)?.textContent.startsWith('🔒')){
  if(['diary','feed','boards'].includes(key)||card.classList.contains('preview-artwork-expanded')||!['boards','orbit','diary'].includes(key)||restricted){
  for(const child of [...card.children]){if(child===head||child.matches('.widget-window-controls,[data-studio-drag-handle],.sv-shell,.public-widget-safe-face,.preview-owner-audience'))continue;child.hidden=true;child.dataset.privatePreviewHidden='1'}
  let face=card.querySelector(':scope > .public-widget-safe-face');if(!face){face=document.createElement('div');face.className='public-widget-safe-face';card.append(face)}for(const duplicate of card.querySelectorAll(':scope > .public-widget-safe-face'))if(duplicate!==face)duplicate.remove();face.hidden=false;delete face.dataset.privatePreviewHidden;
  if(key==='map')card.querySelectorAll('.biglwa-public-map-card').forEach(tile=>tile.remove());
  paintSafeArtwork(face,key,restricted?'🔒 '+({members:'Members only',boos:'Boos only',bookiniz:'Bookiniz only'}[access]||'Private widget'):({diary:'Journal',feed:'MyFeed',boards:'Boards',notes:'Sqwidz',calendar:'Calendar',projects:'Visualeyez · Visualslidez',archive:'Archive',library:'Library',closet:'Shop',trophies:'Achievements',map:'Shared places'}[key]||'Read-only preview'),profile);
  }
  card.dataset.publicFaceSanitized='1';
  }
 }
}
function paintLocks(){
 paintPageLock();paintOwnerPreviewControls();paintPublicWidgetControls();
 if(visitor())return;
 document.querySelectorAll('.sidebar-navigation-row .widget-audience-lock').forEach(button=>button.remove());
 const list=$('#biglwaSkeletonSymbols');if(!list)return;
 const rows=[...document.querySelectorAll('#studioApp .sidebar-navigation-row[data-sidebar-route-row],#studioApp .masonry > :is(.card,article,[data-widget-id])')];
 const seen=new Set();
 for(const row of rows){
  const key=row.dataset.sidebarRouteRow||previewKey(row);if(!key||key==='home'||seen.has(key))continue;seen.add(key);
  let item=list.querySelector('[data-widget-audience-key="'+CSS.escape(key)+'"]');
  if(!item){
  // Keep control of every widget, including those not in the short symbol guide.
  item=document.createElement('li');item.className='tour-symbol-item';item.dataset.widgetAudienceKey=key;
  const mark=document.createElement('span');mark.className='tour-symbol-mark';mark.setAttribute('aria-hidden','true');
  const icon=row.querySelector('.sidebar-route-icon,.card-icon,.studio-symbol-mark')?.cloneNode(true);
  if(icon){for(const node of [icon,...icon.querySelectorAll('*')])for(const attr of ['id','style','hidden','data-heading-layout'])node.removeAttribute(attr);mark.append(icon)}else{const markup=window.BigLWAWidgetSymbols?.markup?.(key)||window.biglwaStudioWidgetIcon?.(row);if(markup)mark.innerHTML=markup;else mark.textContent='◇'}
  const info=document.createElement('span');info.className='tour-symbol-description';
  const label=document.createElement('strong');label.textContent=row.dataset.widgetLabel||row.querySelector('.sidebar-route-label')?.textContent||key;
  const help=document.createElement('small');help.textContent='Widget visibility';info.append(label,help);
  item.append(mark,info);list.append(item);
  }
  let button=item.querySelector('.widget-audience-lock');
  if(!button){
  button=document.createElement('button');button.type='button';button.dataset.widgetAudience=key;
  button.className='widget-audience-lock';button.onclick=e=>{e.stopPropagation();openAudience(key)};
  item.append(button);
  }
  const level=audienceLevel(audience,key);
  const lockGlyph=level==='everyone'?'🔓':'🔒';if(button.textContent!==lockGlyph)button.textContent=lockGlyph;
  button.title={everyone:'Everyone can see the preview',members:'Members only',boos:'Only your Boos',bookiniz:'Only your Bookiniz',private:'Only you'}[level];
  button.setAttribute('aria-label','Who can see '+key+' widget: '+level);
 }
}
const levels={everyone:'Everyone',members:'Signed-in members',boos:'Boos · friends',bookiniz:'Bookiniz · family',private:'Only me'};
const viewer=()=>String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
const ownPreview=()=>visitor()&&document.documentElement.classList.contains('biglwa-owner-self-preview')&&!!viewer()&&viewer()===String(window.__biglwaViewedProfile?.uid||'');
const canEdit=()=>!!viewer()&&((!visitor()&&!window.__biglwaPublicStorageView)||ownPreview());
function paintOwnerPreviewControls(){
 const enabled=ownPreview()&&!document.documentElement.classList.contains('biglwa-preview-owner-guest');
 for(const card of document.querySelectorAll('#studioApp .masonry > :is(.card,article,[data-widget-id])')){
  const key=previewKey(card),head=$('.card-head',card);
  let b=card.querySelector(':scope > .preview-owner-audience');
  if(!enabled||!key||!head){b?.remove();continue;}
  if(!b){b=document.createElement('button');b.type='button';b.className='preview-owner-audience';b.dataset.previewAudienceKey=key;b.onclick=e=>{e.preventDefault();e.stopPropagation();openAudience(key)};card.append(b);}
  const access=audienceLevel(window.__biglwaViewedProfile?.widgetAudience,key);
  const text=(access==='everyone'?'🔓 ':'🔒 ')+levels[access];
  if(b.textContent!==text)b.textContent=text;
  b.title='Change '+(card.dataset.widgetLabel||key)+' visibility · '+levels[access];b.setAttribute('aria-label',b.title);
 }
 const banner=$('#biglwaPreviewBanner');let tools=$('#previewOwnerVisibility');
 if(!enabled||!banner){tools?.remove();return}
 if(!tools){tools=document.createElement('button');tools.id='previewOwnerVisibility';tools.type='button';tools.textContent='Widget visibility';tools.onclick=openVisibilityList;banner.querySelector('.biglwa-preview-actions')?.prepend(tools);}
}
const publicPreviewRoutes=new Set(['veve','create','calendar','orbit','feed','connect','camera','diary','stream','library','archive','closet','trophies','rooms','room','boards','notes','projects','games','learn','didyouknow','map','tools','politc','politic']);
const readonlyProfilePreview=()=>visitor()&&!document.documentElement.classList.contains('biglwa-owner-self-preview');
function rememberPreviewControl(button){
 if(!button||button.dataset.biglwaPreviewManaged==='1')return;
 button.dataset.biglwaPreviewManaged='1';
 button.dataset.biglwaPreviewDisabled=button.disabled?'1':'0';
 button.dataset.biglwaPreviewTitle=button.hasAttribute('title')?button.getAttribute('title'):'__none__';
 button.dataset.biglwaPreviewLabel=button.hasAttribute('aria-label')?button.getAttribute('aria-label'):'__none__';
 button.dataset.biglwaPreviewAriaDisabled=button.hasAttribute('aria-disabled')?button.getAttribute('aria-disabled'):'__none__';
 button.dataset.biglwaPreviewExpand=button.hasAttribute('data-expand-widget')?button.getAttribute('data-expand-widget'):'__none__';
}
function restorePreviewControl(button){
 if(!button||button.dataset.biglwaPreviewManaged!=='1')return;
 button.disabled=button.dataset.biglwaPreviewDisabled==='1';
 for(const [attribute,value] of [['title',button.dataset.biglwaPreviewTitle],['aria-label',button.dataset.biglwaPreviewLabel],['aria-disabled',button.dataset.biglwaPreviewAriaDisabled],['data-expand-widget',button.dataset.biglwaPreviewExpand]]){
  if(value==='__none__')button.removeAttribute(attribute);else if(value!==undefined)button.setAttribute(attribute,value);
 }
 button.classList.remove('is-preview-disabled');delete button.dataset.previewOpenRoute;
 for(const key of ['biglwaPreviewManaged','biglwaPreviewDisabled','biglwaPreviewTitle','biglwaPreviewLabel','biglwaPreviewAriaDisabled','biglwaPreviewExpand'])delete button.dataset[key];
}
function disablePreviewControl(button,title){
 if(!button)return;rememberPreviewControl(button);button.disabled=true;button.setAttribute('aria-disabled','true');button.classList.add('is-preview-disabled');button.title=title;
}
function paintPublicWidgetControls(){
 const readonly=readonlyProfilePreview();
 for(const widget of document.querySelectorAll('#studioApp [data-widget-id]')){
  const controls=widget.querySelector(':scope>.widget-window-controls')||widget.querySelector('.widget-window-controls');
  const green=controls?.querySelector('.window-light.green');
  const yellow=controls?.querySelector('[data-minimize-widget]');
  const red=controls?.querySelector('[data-dock-widget]');
  const drag=widget.querySelector('[data-studio-drag-handle]');
  if(!readonly){[green,yellow,red,drag].forEach(restorePreviewControl);continue}
  disablePreviewControl(yellow,'Visitors cannot minimize another member’s widget.');
  disablePreviewControl(red,'Visitors cannot move another member’s widget to Skeleton Key.');
  disablePreviewControl(drag,'Widget arrangement is owner-only.');
  if(!green)continue;
  rememberPreviewControl(green);
  const aliases={room:'rooms',politic:'politc',didyouknow:'learn',desk:'create'};
  const raw=String(widget.dataset.widgetRoute||widget.dataset.widgetId||'').toLowerCase();
  const route=aliases[raw]||raw;
  const applicable=publicPreviewRoutes.has(route)&&typeof window.openBIGLWAModule==='function';
  green.removeAttribute('data-expand-widget');
  delete green.dataset.previewOpenRoute;
  if(applicable){
   green.dataset.previewOpenRoute=route;green.disabled=false;green.setAttribute('aria-disabled','false');green.classList.remove('is-preview-disabled');
   const label='Open '+(widget.dataset.widgetLabel||route);green.title=label;green.setAttribute('aria-label',label);
  }else{
   green.disabled=true;green.setAttribute('aria-disabled','true');green.classList.add('is-preview-disabled');
   green.title='Not available in public preview';green.setAttribute('aria-label',green.title);
  }
 }
}
document.addEventListener('click',event=>{
 const control=event.target.closest?.('.widget-window-controls [data-preview-open-route]');
 if(!control||!readonlyProfilePreview())return;
 event.preventDefault();event.stopImmediatePropagation();
 const route=control.dataset.previewOpenRoute;if(route&&typeof window.openBIGLWAModule==='function')window.openBIGLWAModule(route);
},true);
new MutationObserver(records=>{
 if(readonlyProfilePreview()&&records.some(record=>record.addedNodes.length))paintPublicWidgetControls();
}).observe(document.documentElement,{childList:true,subtree:true});

function openVisibilityList(){
 if(!ownPreview())return;
 const old=$('#previewVisibilityList');old?.remove();
 const d=document.createElement('dialog');d.id='previewVisibilityList';d.className='sv-dialog';d.setAttribute('aria-label','Manage widget visibility');
 const h=document.createElement('h3');h.textContent='Widget visibility';const p=document.createElement('p');p.textContent='Includes widgets inside folders and minimized widgets. Changing audience never changes the layout.';
 const list=document.createElement('div');list.className='preview-visibility-list';
 const keys=new Set();
 for(const card of document.querySelectorAll('#studioApp .masonry > :is(.card,article,[data-widget-id])')){
  const key=previewKey(card);if(!key||keys.has(key))continue;keys.add(key);
  const b=document.createElement('button');b.type='button';b.textContent=(card.dataset.widgetLabel||key)+' · '+levels[audienceLevel(window.__biglwaViewedProfile?.widgetAudience,key)]+(card.classList.contains('widget-is-minimized')?' · Docked':card.classList.contains('studio-header-only')?' · Collapsed':'');b.onclick=()=>{d.close();d.remove();openAudience(key)};list.append(b);
 }
 const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>d.close();d.append(h,p,list,close);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}
function previewKey(widget){
 if(!widget?.matches('#studioApp .masonry > :is(.card,article,[data-widget-id])'))return '';
 const key=widget.dataset.widgetId||widget.id;
 return /^[a-z][a-z0-9-]{0,35}$/.test(key)?key:'';
}
function paintPageLock(){
 const workspace=$('#studioApp #moduleWorkspace'),route=workspace?.dataset.moduleKey;
 const old=$('.widget-page-lock',workspace||document);
 if(!route||!canEdit()){old?.remove();return}
 const cards=[...document.querySelectorAll('#studioApp .masonry > :is(.card,article,[data-widget-id])')];
 const card=cards.find(w=>previewKey(w)===route)||cards.find(w=>w.dataset.widgetRoute===route)||
  cards.find(w=>w.querySelector('.widget-window-controls [data-open="'+CSS.escape(route)+'"],.arrow-btn[data-open="'+CSS.escape(route)+'"]'));
 const key=previewKey(card);
 const title=$('.lwa-project-heading h1,.module-heading-copy h1,.module-heading h1',workspace);
 if(!key||!title){old?.remove();return}
 let b=old;
 if(b?.parentElement!==title.parentElement||b?.dataset.previewKey!==key){
  old?.remove();b=document.createElement('button');b.type='button';b.className='widget-page-lock';b.dataset.previewKey=key;
  b.onclick=e=>{e.preventDefault();e.stopPropagation();openAudience(key)};
  title.after(b);
 }
 const level=mediaOwner===viewer()?levels[audienceLevel(audience,key)]:'';
 const text='Change widget preview visibility'+(level?' · '+level:'');
 b.title=text;b.setAttribute('aria-label',text);
 const glyph=level==='Everyone'?'🔓':'🔒';if(b.textContent!==glyph)b.textContent=glyph;
}
function reminder(){
 $('#previewReminder')?.remove();
 const n=document.createElement('div');n.id='previewReminder';n.setAttribute('role','status');
 n.textContent='You can change visibility anytime from the control panel under Skeleton Key → Symbol & visibility key.';
 document.body.append(n);setTimeout(()=>n.remove(),6500);
}
function openAudience(key,prompt=false){
 if(!canEdit())return;
 const owner=viewer(),dialog=document.createElement('dialog');
 $('#widgetAudienceDialog')?.remove();$('#previewReminder')?.remove();
 dialog.id='widgetAudienceDialog';dialog.dataset.owner=owner;dialog.dataset.key=key;
 const name=document.querySelector('[data-sidebar-route-row="'+CSS.escape(key)+'"] .sidebar-route-label')?.textContent||
  document.querySelector('#studioApp .masonry > [data-widget-id="'+CSS.escape(key)+'"]')?.dataset.widgetLabel||key;
 const title=document.createElement('h2');title.id='previewAudienceTitle';title.textContent=name+' · visibility';
 dialog.setAttribute('aria-labelledby',title.id);
 const help=document.createElement('p');help.textContent=prompt?'Lock this preview or change who can see it? Minimizing alone keeps your current audience.':'Choose who sees this widget preview on your profile.';
 const select=document.createElement('select');select.setAttribute('aria-label','Widget audience');
 for(const [value,label] of Object.entries(levels)){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option)}
 select.value=audienceLevel(audience,key);
 const save=document.createElement('button'),lock=document.createElement('button'),close=document.createElement('button');
 save.textContent='Save';lock.textContent='Lock · Only me';close.textContent=prompt?'No thanks':'Close';
 const status=document.createElement('p');status.setAttribute('role','status');
 let timer,changed=false;
 const finish=()=>{if(!dialog.isConnected)return;clearTimeout(timer);dialog.close();dialog.remove();if(prompt&&!changed)reminder()};
 close.onclick=finish;dialog.oncancel=e=>{e.preventDefault();finish()};
 const valid=()=>dialog.isConnected&&canEdit()&&viewer()===owner;
 async function commit(value){
  if(!valid()||save.disabled||lock.disabled)return;
  clearTimeout(timer);save.disabled=lock.disabled=select.disabled=close.disabled=true;status.textContent='Saving…';
  try{
   const current=await request(undefined,owner);
   if(!valid()||current.uid!==owner)throw Error('Reopen visibility for your current account.');
   const next={...audienceAfterReset(current.widgetAudience),[key]:value};
   if(Object.keys(next).length>36)throw Error('The widget audience limit has been reached.');
   const result=await request({widgetAudience:next},owner);
   if(result.uid!==owner||result.widgetAudience?.[key]!==value)throw Error('Visibility was not confirmed. Please retry.');
   if(viewer()!==owner)return;
   audience=result.widgetAudience;mediaOwner=owner;if(ownPreview()&&window.__biglwaViewedProfile?.uid===owner){window.__biglwaViewedProfile.widgetAudience={...audience};previewFaces(window.__biglwaViewedProfile);window.dispatchEvent(new CustomEvent('biglwa:public-mirror-ready',{detail:{profile:window.__biglwaViewedProfile}}));}paintLocks();select.value=value;
   changed=true;status.textContent='Saved · '+levels[value];close.textContent='Done';
   if(prompt)timer=setTimeout(()=>{if(valid())finish()},2400);
  }catch(e){status.textContent=e.message}finally{save.disabled=lock.disabled=select.disabled=close.disabled=false}
 }
 save.onclick=()=>commit(select.value);lock.onclick=()=>commit('private');
 dialog.append(title,help,select,save,lock,close,status);document.body.append(dialog);
 if(prompt){
  dialog.className='preview-suggestion';dialog.show();
  if(dialog.contains(document.activeElement))document.activeElement.blur();
  timer=setTimeout(()=>{if(valid()&&!dialog.contains(document.activeElement))finish()},15000);
  for(const event of ['pointerdown','keydown','change'])dialog.addEventListener(event,()=>clearTimeout(timer));
 }else dialog.showModal();
 if(mediaOwner!==owner||ownPreview()){
  select.disabled=save.disabled=lock.disabled=true;status.textContent='Loading current audience…';
  request(undefined,owner).then(data=>{
   if(!valid()||data.uid!==owner||changed)return;
   audience=audienceAfterReset(data.widgetAudience);mediaOwner=owner;if(ownPreview()&&window.__biglwaViewedProfile?.uid===owner)window.__biglwaViewedProfile.widgetAudience={...audience};select.value=audienceLevel(audience,key);
   select.disabled=save.disabled=lock.disabled=false;status.textContent='';paintLocks();
  }).catch(()=>{status.textContent='Could not load current visibility. Reopen to retry.'});
 }
}
window.addEventListener('biglwa:widget-restored',event=>{
 const suggestion=$('#widgetAudienceDialog.preview-suggestion');
 if(suggestion?.dataset.key===previewKey(event.detail?.widget))suggestion.querySelector('button:last-of-type')?.click();
});
window.addEventListener('biglwa:widget-minimized',event=>{
 const key=previewKey(event.detail?.widget);
 if(key&&canEdit())openAudience(key,true);
});
function syncPagePrivacy(){
 const d=$('#widgetAudienceDialog');
 if(d&&(!canEdit()||d.dataset.owner!==viewer()))d.remove();
 paintPageLock();
}
new MutationObserver(records=>{
 if(records.some(r=>r.type==='attributes'||[...r.addedNodes].some(n=>n.nodeType===1&&
 (n.matches('#moduleWorkspace,.module-heading,.lwa-project-heading,h1')||n.querySelector('.module-heading,.lwa-project-heading,h1')))))syncPagePrivacy();
}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-module-key']});
window.addEventListener('biglwa:identity-updated',syncPagePrivacy);
window.addEventListener('biglwa:public-mirror-ready',syncPagePrivacy);
document.addEventListener('biglwa:module-open',()=>$('.preview-suggestion')?.remove());

function mountLocker(){
 const panel=$('#wallpaperPanel'),tabs=$('#profileEditorTabs',panel);
 if(!tabs||visitor()||window.__biglwaPublicStorageView)return;
 let button=$('[data-profile-editor-tab="lockers"]',tabs);
 if(!button){
  button=document.createElement('button');button.type='button';button.textContent='Lockers';button.dataset.profileEditorTab='lockers';
  button.id='profileLockerTab';button.setAttribute('role','tab');button.setAttribute('aria-controls','profileLockerEditor');button.setAttribute('aria-selected','false');
  const section=document.createElement('section');section.id='profileLockerEditor';section.className='customize-section profile-locker-section';
  section.dataset.profileEditorPane='lockers';section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby',button.id);section.hidden=true;
  panel.append(section);tabs.append(button);
  button.onclick=()=>{if(!section.dataset.busy)openLocker(section).catch(error=>{section.textContent=error.message})};
 }
 const avatar=$('[data-profile-editor-tab="avatar"]',tabs);
 if(avatar&&avatar.nextElementSibling!==button)avatar.after(button);
}
async function openLocker(dialog){
 const owner=(await auth())?.uid,directory=window.BigLWAUserDirectory;
 if(!owner||!directory)throw Error('Sign in to open your profile locker.');
 dialog.innerHTML='<h3>Profile lockers</h3><label><input type="checkbox"> Include shortcuts when saving</label><div class="locker-doors"></div><p role="status">Opening lockers…</p>';
 const status=dialog.querySelector('[role=status]'),doors=dialog.querySelector('.locker-doors');
 const checkOwner=async()=>{if((await auth())?.uid!==owner||visitor()||window.__biglwaPublicStorageView)throw Error('Reopen your locker in your own Studio.')};
 const draw=async()=>{
  const slots=await Promise.all([1,2,3,4].map(n=>directory.profileLocker(n,undefined,0,owner)));
  doors.replaceChildren();
  slots.forEach(({preset,revision,legacyUnavailable},index)=>{
  const n=index+1,door=document.createElement('section');
  const savedAura=preset?.appearance?.aura;
  if(/^#[0-9a-f]{6}$/i.test(savedAura))door.style.setProperty('--locker-color',savedAura);
  door.innerHTML='<strong>Locker '+n+'</strong><button type="button" data-save></button><button type="button" data-use>Apply</button>';
  const save=door.querySelector('[data-save]'),use=door.querySelector('[data-use]');
  save.textContent=preset?'Replace':legacyUnavailable?'Save new look':'Save look';use.disabled=!preset;
  const act=fn=>async()=>{
  if(dialog.dataset.busy)return;
  dialog.dataset.busy='1';doors.inert=true;
  try{await checkOwner();await fn()}catch(error){status.textContent=error.message}
  finally{delete dialog.dataset.busy;doors.inert=false}
  };
  save.onclick=act(async()=>{
  if(legacyUnavailable&&!confirm('The previous Firestore slot cannot be checked. Save a new look as the active preset for this locker?'))return;
  if(preset&&!confirm('Replace the look in locker '+n+'?'))return;
  status.textContent='Saving…';
  const [account,media]=await Promise.all([directory.loadProfile().catch(()=>null),request()]);
  if(account&&account.uid!==owner)throw Error('Your saved settings could not be loaded.');
  const custom=account?.customization||{},layout={...(window.BigLWAStudioLayout?.snapshot()||custom.layout||{})};
  if(!dialog.querySelector('input').checked){delete layout.navigation;delete layout.disconnectedNavigation}
  const live=window.BIGLWAStudioAppearance?.snapshot?.()||{};
  const saved={appearance:{...custom.appearance,...live.appearance},wallpaper:{...custom.wallpaper,...live.wallpaper},layout,
  media:{profilePhotoUrl:(Object.hasOwn(media,'profilePhotoUrl')?media.profilePhotoUrl:window.__biglwaIdentity?.avatarUrl)||null,profilePhotoPosition:media.profilePhotoPosition||{x:50,y:50},wallpaperMedia:Object.hasOwn(media,'wallpaperMedia')?media.wallpaperMedia:await window.BIGLWAWallpaperCloud?.load()}};
  await checkOwner();await directory.profileLocker(n,saved,revision,owner);await draw();status.textContent='Saved to locker '+n+'.';
  });
  use.onclick=act(async()=>{
  status.textContent='Applying look…';
  const layout={...preset.layout,updatedAtMs:Date.now()};
  if(!Object.hasOwn(layout,'navigation')){
  const current=window.BigLWAStudioLayout?.snapshot()||(await directory.loadProfile())?.customization?.layout;
  if(current?.navigation)layout.navigation=current.navigation;
  }
  await checkOwner();await request(preset.media);await checkOwner();await window.BIGLWAStudioAppearance?.refreshMedia?.();
  if(!await directory.saveCustomizations({appearance:preset.appearance,wallpaper:preset.wallpaper,layout}))throw Error('The settings could not be applied. Try this locker again.');
  location.reload();
  });
  doors.append(door);
  });
 };
 try{await draw();status.textContent=''}catch(error){status.textContent=error.message}
}
document.addEventListener('click',event=>{if(event.target.closest?.('#editProfileBtn,#profileEditorTabs'))queueMicrotask(mountLocker)});
function run(){mountLocker();moveHeader();profileGeometry();paintLocks();if(visitor())previewFaces(publicProfile||window.__biglwaViewedProfile)}
let mediaQueued=false,lastWallpaperNode=null;
function restoreMountedMedia(){
 if(mediaQueued)return;mediaQueued=true;
 requestAnimationFrame(()=>{
  mediaQueued=false;
  if(visitor()||window.__biglwaPublicStorageView)return;
  const uid=String(window.__biglwaIdentity?.uid||'');
  if(!uid)return;
  if(mediaSnapshot?.uid!==uid){restoreMedia();return}
  if(mediaSnapshot.photo)for(const el of document.querySelectorAll('#studioApp .mini-avatar:not(.has-photo),#studioApp .profile-avatar:not(.has-photo)')){
  el.style.backgroundImage='url("'+String(mediaSnapshot.photo).replaceAll('"','')+'")';el.style.backgroundSize='cover';el.style.backgroundPosition=(mediaSnapshot.position?.x??50)+'% '+(mediaSnapshot.position?.y??50)+'%';el.classList.add('has-photo');el.classList.remove('lwa-default-tv-avatar');el.textContent='';
  }
  const page=$('#studioApp #pageWallpaper');
  if(page&&page!==lastWallpaperNode){lastWallpaperNode=page;if(!page.classList.contains('custom-image')&&!page.classList.contains('biglwa-video-wallpaper'))window.BIGLWAStudioAppearance?.refreshMedia?.()}
 });
}
const mediaMountSelector='#studioApp,.profile-card,.profile-avatar,.mini-avatar,#pageWallpaper';
new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.(mediaMountSelector)||n.querySelector?.(mediaMountSelector)))))restoreMountedMedia()}).observe(document.documentElement,{childList:true,subtree:true});
window.addEventListener('pageshow',restoreMountedMedia);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')restoreMountedMedia()});
window.BigLWAProfileRepair={restoreMedia,request,previewFaces,paintLocks,paintOwnerPreviewControls};
window.addEventListener('biglwa:public-profile-ended',()=>{paintPublicWidgetControls();setTimeout(paintPublicWidgetControls,0);document.querySelectorAll('.preview-owner-audience,#previewOwnerVisibility,#previewVisibilityList').forEach(n=>n.remove());publicProfile=null;viewerGrant={owner:'',boo:false,bookini:false};restoreBoothChildren();for(const el of document.querySelectorAll('[data-private-preview-hidden]')){delete el.dataset.privatePreviewHidden;el.hidden=false}document.querySelectorAll('.public-widget-safe-face,.preview-generated-heading').forEach(el=>el.remove());document.querySelectorAll('.preview-artwork-expanded').forEach(el=>el.classList.remove('preview-artwork-expanded'));document.querySelectorAll('.public-widget-face').forEach(el=>{el.classList.remove('public-widget-face','public-widget-locked');delete el.dataset.publicFaceSanitized})});
window.addEventListener('biglwa:public-mirror-ready',e=>{previewFaces(e.detail?.profile);run()});
window.addEventListener('biglwa:identity-updated',()=>{restoreMedia();run()});
window.addEventListener('biglwa:user-directory-ready',restoreMedia);window.addEventListener('biglwa:profile-metrics',profileGeometry);
document.addEventListener('biglwa:widget-symbols-ready',paintLocks);
document.addEventListener('biglwa:module-close',run);document.addEventListener('biglwa:module-open',run);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
import('/account-identity.js').then(m=>m.onIdentityChange(()=>{run();restoreMedia()})).catch(()=>{});
auth().then(member=>document.documentElement.classList.toggle('biglwa-profile-viewer-member',!!member)).catch(()=>{});
for(const delay of [500,1500,4000,9000])setTimeout(()=>{run();restoreMedia()},delay);
})();

// Show acknowledged save state without claiming unrelated editors are synced.
(()=>{
 const states=new Map();
 function paint(source,state){states.set(source,state);const host=document.querySelector('#lwaProfileLoading');if(!host)return;
 const values=[...states.values()],pending=values.includes('saving'),retry=values.includes('retry');
 host.dataset.accountSaveState=pending?'saving':retry?'retry':'saved';
 host.title=pending?'Saving account changes…':retry?'Account save needs retry':'Account changes saved';
 host.setAttribute('aria-label',host.title);
 }
 window.addEventListener('biglwa:save-status',e=>paint(e.detail.source,e.detail.state));
 window.addEventListener('biglwa:account-storage-status',()=>{const s=window.BigLWAAccountStorage?.status||'';paint('collections',/Saving/.test(s)?'saving':/retry|conflict|device;/i.test(s)?'retry':'saved')});
})();


// Compact, independent audio mixer. Playback state is read from the actual media.
(()=>{
 const levels=new Map();let panel=null,button=null,refreshTimer=0,renderedKeys=[];
 const group=m=>m.id==='studioAudio'?'music':m.closest('#biglwaPersistentStreamPlayer')?'stream':null;
 const native=()=>[...document.querySelectorAll('audio,video,youtube-video,tiktok-video,spotify-audio')].filter(m=>!m.closest('#biglwaPersistentStreamPlayer')&&'volume' in m);
 const keyFor=m=>group(m)||m;
 const clamp=n=>Math.max(0,Math.min(1,Number(n)||0));
 const active=m=>!!m&&m.paused===false&&!m.ended;
 function read(key,fallback=1){if(levels.has(key))return levels.get(key);if(typeof key==='string')try{const raw=localStorage.getItem('biglwaMixer:'+key);if(raw!==null&&Number.isFinite(Number(raw)))return clamp(raw)}catch{}return clamp(fallback)}
 function write(key,v){v=clamp(v);levels.set(key,v);if(typeof key==='string')try{localStorage.setItem('biglwaMixer:'+key,String(v))}catch{};if(key==='stream'){window.BigLWAStreamGuide?.setVolume?.(v);return}for(const m of native().filter(m=>keyFor(m)===key))try{m.volume=v}catch{}}
 function entries(){const stream=window.BigLWAStreamGuide?.volumeState,music=native().find(m=>m.id==='studioAudio');return [{key:'stream',label:'Stream',value:stream?.value??1,playing:!!window.BigLWAStreamGuide?.isPlaying,disabled:!!stream?.active&&!stream?.available},{key:'music',label:'Music Box',value:read('music',music?.volume??1),playing:active(music)},...native().filter(m=>m.id!=='studioAudio'&&(m.currentSrc||m.getAttribute('src'))).map((m,i)=>({key:m,label:m.getAttribute('aria-label')||m.title||m.closest('[data-module-key]')?.dataset.moduleKey||('Other player '+(i+1)),value:read(m,m.volume),playing:active(m)}))]}
 function updateStatus(){if(!panel||panel.hidden)return;const items=entries(),playing=items.filter(x=>x.playing);panel.querySelector('.studio-audio-status').textContent=playing.length>1?'Overlapping playback · '+playing.map(x=>x.label).join(' + '):playing.length?'Playing · '+playing[0].label:'No active playback';panel.querySelectorAll('.studio-audio-row').forEach((row,i)=>{const item=items[i];if(item){row.querySelector('small').textContent=item.playing?'Playing':'Idle';row.classList.toggle('is-playing',item.playing);row.querySelector('input').disabled=!!item.disabled}});if(renderedKeys.length!==items.length||items.some((item,i)=>item.key!==renderedKeys[i]))paint()}
 function paint(){if(!panel||panel.hidden)return;const list=panel.querySelector('.studio-audio-rows');list.replaceChildren();const items=entries();renderedKeys=items.map(x=>x.key);for(const item of items){const row=document.createElement('label');row.className='studio-audio-row';const label=document.createElement('span');label.textContent=item.label;const state=document.createElement('small');state.textContent=item.playing?'Playing':'Idle';const range=document.createElement('input');range.type='range';range.min='0';range.max='100';range.value=String(Math.round(item.value*100));range.setAttribute('aria-label',item.label+' volume');range.setAttribute('orient','vertical');range.disabled=!!item.disabled;const out=document.createElement('output');out.textContent=range.value+'%';const fader=document.createElement('span');fader.className='studio-fader';const track=document.createElement('span');track.className='studio-fader-track';track.setAttribute('aria-hidden','true');const travel=document.createElement('span');travel.className='studio-fader-travel';travel.setAttribute('aria-hidden','true');const cap=document.createElement('span');cap.className='studio-fader-cap';travel.append(cap);fader.append(track,travel,range);const syncFader=()=>{fader.style.setProperty('--fader-position',(100-Number(range.value))+'%');out.textContent=range.value+'%'};syncFader();range.oninput=()=>{write(item.key,Number(range.value)/100);syncFader()};row.append(label,state,fader,out);list.append(row)}updateStatus()}
 // Sample this page only while the meter is visible. Browser heap estimates exclude GPU and media buffers.
 // Profile on demand. Pixel dimensions estimate one uncompressed RGBA surface,
 // never assign the JS heap to individual widgets or sum it with pixel estimates.
 async function inspectMemory(details){
  if(!details.open||document.hidden)return;
  const out=details.querySelector('[data-usage]');
  const mib=b=>(b/1048576).toFixed(1)+' MiB';
  const areas=new Map(),seen=new Set();
  for(const el of document.querySelectorAll('img,canvas,video,iframe')){
   const host=el.closest('#bl-studio-search-results,[data-module-key],[data-widget],.widget,.card,#biglwaPersistentStreamPlayer');
   const name=(host?.dataset.moduleKey||host?.dataset.widget||host?.querySelector('.card-head h2,.card-head h3')?.textContent?.trim()||host?.id||'Page').slice(0,45);
   const key=({'bl-studio-search-results':'L’wazi',biglwaPersistentStreamPlayer:'Stream'})[name]||name;
   if(!areas.has(key))areas.set(key,{pixels:0,images:0,canvases:0,players:0,frames:0});
   const a=areas.get(key);
   if(el.tagName==='IMG'&&el.naturalWidth){
    a.images++;
    if(!seen.has(el.currentSrc||el.src)){seen.add(el.currentSrc||el.src);a.pixels+=el.naturalWidth*el.naturalHeight}
   }else if(el.tagName==='CANVAS'){a.canvases++;a.pixels+=el.width*el.height}
   else if(el.tagName==='VIDEO')a.players++;
   else if(el.tagName==='IFRAME')a.frames++;
  }
  const lines=[];
  for(const [name,a] of [...areas].sort((x,y)=>y[1].pixels-x[1].pixels)){
   const parts=[a.images&&a.images+' img',a.canvases&&a.canvases+' canvas',a.players&&a.players+' video',a.frames&&a.frames+' frames'].filter(Boolean);
   if(parts.length)lines.push(name+' · '+parts.join(', ')+(a.pixels?' ≈ '+mib(a.pixels*4):''));
  }
  out.textContent='Image & canvas estimates\n'+(lines.join('\n')||'No loaded surfaces')+'\n\n'+document.getElementsByTagName('*').length.toLocaleString()+' page elements';
  if(!window.crossOriginIsolated||!performance.measureUserAgentSpecificMemory){
   out.textContent+='\nDetailed browser memory unavailable.';return;
  }
  if(details.pending)return;
  details.pending=true;
  try{
   const {bytes,breakdown}=await performance.measureUserAgentSpecificMemory();
   if(!details.open||!details.isConnected||panel.hidden)return;
   const totals=new Map();
   for(const part of breakdown){
    if(!part.bytes)continue;
    const who=part.attribution?.length===1?part.attribution[0]:null;
    const scope=who?.scope==='Window'?(who.url===location.href?'Page':'Embedded page'):who?.scope||'Shared';
    const label=scope+' · '+(part.types?.join(', ')||'Other');
    totals.set(label,(totals.get(label)||0)+part.bytes);
   }
   out.textContent='Browser snapshot · '+mib(bytes)+'\n'+[...totals].map(([k,v])=>k+' '+mib(v)).join('\n')+'\n\n'+out.textContent;
  }catch{out.textContent+='\nDetailed browser memory unavailable.'}
  finally{details.pending=false}
 }
 let meterFrame=0;
 function stopMeter(){cancelAnimationFrame(meterFrame);meterFrame=0}
 function meter(){
  stopMeter();
  if(!panel?.isConnected||panel.hidden||document.hidden)return;
  const fps=panel.querySelector('[data-meter-fps]'),heap=panel.querySelector('[data-meter-memory]');
  let start=performance.now(),frames=0;
  fps.textContent='…';
  function memory(){
   const bytes=performance.memory?.usedJSHeapSize;
   heap.textContent=Number.isFinite(bytes)&&bytes>0?'≈ '+(bytes/1048576).toFixed(1)+' MiB':'Unavailable';
  }
  function tick(now){
   if(!panel?.isConnected){close();return}
   if(document.hidden||panel.hidden)return;
   frames++;
   if(now-start>=1000){
    fps.textContent=String(Math.round(frames*1000/(now-start)));
    frames=0;start=now;memory();
   }
   meterFrame=requestAnimationFrame(tick);
  }
  memory();meterFrame=requestAnimationFrame(tick);
 }
 function close(){
  if(panel)panel.hidden=true;
  button?.setAttribute('aria-expanded','false');
  button?.setAttribute('aria-label','Open audio mixer and performance');
  clearInterval(refreshTimer);refreshTimer=0;stopMeter();
 }
 function positionPanel(){
  if(!panel||panel.hidden)return;
  if(panel.closest('#biglwaAccountMenu')){panel.style.maxHeight='min(45vh,360px)';return}
  const edge=button.getBoundingClientRect().right;
  const anchor=button.parentElement.getBoundingClientRect().right;
  const right=Math.max(panel.offsetWidth+10,Math.min(innerWidth-10,edge));
  panel.style.right=(anchor-right)+'px';
  panel.classList.toggle('opens-above',button.getBoundingClientRect().top>innerHeight/2);
  const rect=button.getBoundingClientRect();
  panel.style.maxHeight=Math.max(80,(panel.classList.contains('opens-above')?rect.top:innerHeight-rect.bottom)-24)+'px';
 }
 function mount(menu,toggleButton){
  if(!menu||menu.id!=='biglwaAccountMenu'||menu.querySelector('#studioAudioMixer'))return;
  const action=toggleButton||menu.querySelector('[data-biglwa-mixer-action]');
  if(!action)return;
  if(panel)close();
  const shell=document.createElement('div');shell.id='studioAudioMixer';shell.className='biglwa-account-mixer';
  shell.innerHTML=`<section class="studio-audio-panel" id="studioAudioPanel" aria-label="Player volume mixer and site performance" hidden>
   <strong>Audio mixer</strong><p class="studio-audio-status" role="status"></p>
   <div class="studio-audio-rows"></div>
   <small class="studio-audio-note">Each player has its own level. Embedded providers and some mobile browsers may require their own controls.</small>
   <div class="studio-meter"><strong>Site performance</strong>
    <dl><div><dt>FPS</dt><dd data-meter-fps>…</dd></div><div><dt>JS memory</dt><dd data-meter-memory>…</dd></div></dl>
    <small>Page frame rate and estimated JavaScript heap, excluding other device RAM. Some browsers hide memory use.</small>
    <details><summary>Where memory goes</summary><div data-usage></div><small>Estimates use 4 bytes per pixel. Shared images count once, under the first area. Video and frame counts exclude buffer sizes. These estimates are separate from JS memory.</small><button type="button" data-usage-refresh>Refresh snapshot</button></details>
   </div>
  </section>`;
  button=action;panel=shell.querySelector('section');
  button.setAttribute('aria-controls','studioAudioPanel');
  button.setAttribute('aria-expanded','false');
  menu.insertBefore(shell,button.nextSibling);
  const details=panel.querySelector('.studio-meter details');
  details.ontoggle=()=>inspectMemory(details);
  panel.querySelector('[data-usage-refresh]').onclick=()=>inspectMemory(details);
 }
 function toggle(){
  if(!panel||!button||!panel.isConnected)return;
  if(!panel.hidden){close();return}
  panel.hidden=false;inspectMemory(panel.querySelector('.studio-meter details'));
  button.setAttribute('aria-expanded','true');
  button.setAttribute('aria-label','Close audio mixer and performance');
  paint();meter();
  refreshTimer=setInterval(()=>{if(!panel?.isConnected||panel.hidden)close();else updateStatus()},500);
 }
 window.addEventListener('resize',positionPanel,{passive:true});
 document.addEventListener('visibilitychange',meter);
 window.addEventListener('pagehide',close);
 document.addEventListener('click',e=>{if(panel&&!panel.hidden&&!e.target.closest('#studioAudioMixer'))close()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!panel.hidden){close();button.focus()}});
 for(const event of ['play','loadedmetadata'])document.addEventListener(event,e=>{const m=e.target;if(!m.matches?.('audio,video,youtube-video,tiktok-video,spotify-audio')||group(m)==='stream')return;const key=keyFor(m);try{m.volume=read(key,m.volume)}catch{}},true);
 window.BigLWAAudioMixer={mount,toggle,close};
 function attachAccountMixer(){
  const menu=document.getElementById('biglwaAccountMenu');
  if(menu)mount(menu,menu.querySelector('[data-biglwa-mixer-action]'));
 }
 if(document.body)new MutationObserver(attachAccountMixer).observe(document.body,{childList:true,subtree:true});
 window.dispatchEvent(new Event('biglwa:audio-mixer-ready'));
 attachAccountMixer();
})();
