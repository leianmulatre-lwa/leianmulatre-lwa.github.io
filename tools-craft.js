/* BIG LWA Tools Workshop
 * Our own product shell and first-party editor; licensed Storytold Rust/WASM
 * engines are optional advanced workspaces, not Adobe products or BIG LWA
 * original engine implementations. Upstream LICENSE and NOTICE remain intact.
 */
const ENGINES=[
 {id:'photocraft',name:'lightR',credit:'PhotoCraft',letter:'𝖑',version:'0.7.0',
  description:'Advanced layers, compositing, image workflows',type:'Image',
  source:'https://github.com/storytold/photocraft'},
 {id:'vectorcraft',name:'paintR',credit:'VectorCraft',letter:'𝖕',version:'0.9.0',
  description:'Paths, SVG drawing and vector artwork',type:'Vector',
  source:'https://github.com/storytold/vectorcraft'},
 {id:'effectcraft',name:'keyframeR',credit:'EffectCraft',letter:'𝖐',version:'0.8.0',
  description:'Keyframes, animation and motion composition',type:'Motion',
  source:'https://github.com/storytold/effectcraft'},
 {id:'pdfcraft',name:'fileR',credit:'PdfCraft',letter:'𝖋',version:'0.6.0',
  description:'PDF viewing, annotation and editing',type:'Document',
  source:'https://github.com/storytold/pdfcraft'}
];
const PUBLIC_APP_ROUTE={photocraft:'lightR',vectorcraft:'paintR',effectcraft:'keyframeR',pdfcraft:'fileR'};
const BIGLWA_GITHUB='https://github.com/leianmulatre-lwa/leianmulatre-lwa.github.io';
const BIGLWA_PATREON='https://www.patreon.com/cw/biglwa';
const LOCAL={id:'image-desk',name:'sqwibblR',letter:'𝖘',url:'/tools/image-desk.html?v=20261029-old-web-1&creative=20261129-1',
 description:'Draw, paint, add text and layers, edit photos, save editable BIG LWA projects.',
 credit:'Original BIG LWA editor · works locally'};
const WEB_FRIENDLY=[
 {id:'visualizr',name:'visualizr',route:'projects',icon:'/assets/bigapps/icons/visualizr.png?v=20261026-stitched-v-2',
  description:'Build visualeyez boards and visualslidez presentations inside your BIG LWA Studio.'}
];
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DA_DAILY_PAGE='https://www.deviantart.com/dailydeviations';
const dailyOwner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'');
const dailyPreferenceKey=uid=>'biglwaDailyShelf:v1:'+uid;
const dailyModes=['mix','veve','boards','deviantart'];
function dailyPreference(uid){try{const p=JSON.parse(localStorage.getItem(dailyPreferenceKey(uid))||'{}');return {mode:dailyModes.includes(p.mode)?p.mode:'mix',compact:p.compact!==false}}catch{return {mode:'mix',compact:true}}}
const safeId=id=>id===LOCAL.id||ENGINES.some(item=>item.id===id);
/* Use the ORIGINAL embroidered block art produced for the Workshop.
   The alternate generated SVG interpretations are not these app icons. */
const CRAFT_ICON_NAME={
 'image-desk':'sqwibblR',photocraft:'lightR',vectorcraft:'paintR',effectcraft:'keyframeR',pdfcraft:'fileR'
};
function blockArtwork(item){
 const name=CRAFT_ICON_NAME[item.id]||'sqwibblR';
 return '<img class="craft-block-png" src="/assets/bigapps/icons/'+name+'.png?v=20261026-original-stitch-1" alt="" width="160" height="160" decoding="async" />';
}

const CRAFT_ALTERNATE={
 'image-desk':'sqwibblR',visualizr:'visualizr',
 photocraft:'lightR',vectorcraft:'paintR',effectcraft:'keyframeR',pdfcraft:'fileR'
};
function blockPair(item,primary){
 const key=CRAFT_ALTERNATE[item.id]||'sqwibblR';
 return '<div class="craft-block-pair">'+
 '<span class="craft-block-main">'+primary+'</span>'+
 '<img class="craft-block-alt" src="/assets/bigapps/blocks/'+key+'-icon.svg?v=20261117-face-icon-1" alt="" aria-hidden="true" width="48" height="48" loading="lazy">'+
 '</div>';
}
function weeklyBlock(){
 const blocks=[
  {name:'sqwibblR',open:'image-desk',image:'sqwibblR'},
  {name:'visualizr',route:'projects',image:'visualizr'},
  {name:'lightR',open:'photocraft',image:'lightR'},
  {name:'paintR',open:'vectorcraft',image:'paintR'},
  {name:'keyframeR',open:'effectcraft',image:'keyframeR'},
  {name:'fileR',open:'pdfcraft',image:'fileR'}
 ];
 const today=new Date(),utc=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));
 const day=(utc.getUTCDay()+6)%7;utc.setUTCDate(utc.getUTCDate()-day+3);
 const isoYear=utc.getUTCFullYear(),first=new Date(Date.UTC(isoYear,0,4));
 first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+6)%7+3);
 const week=1+Math.round((utc-first)/604800000);
 return blocks[(isoYear*53+week)%blocks.length];
}

let stylesReady=false;
function installStyle(){
 if(stylesReady||document.getElementById('biglwaCraftCss'))return;
 stylesReady=true;
 const css=document.createElement('link');css.rel='stylesheet';css.id='biglwaCraftCss';
 css.href='/tools-craft.css?v=20261116-symbol-blocks-1&tour=20261117-1&deviantart=20261128-1&daily=20261206-1&followcheckR=20270101-export-import-1';document.head.append(css);
}
function card(item,local=false){
 const title=local?'Made by BIG LWA':'Advanced · '+item.type;
 return '<article class="craft-tile'+(local?' craft-tile-home':'')+'" data-craft-card="'+item.id+'">'+
   '<div class="craft-tile-eyebrow">'+escapeHtml(title)+'</div>'+
   '<div class="craft-tile-icon craft-arcade-block craft-block-'+escapeHtml(item.id)+'" aria-hidden="true">'+
     blockPair(item,blockArtwork(item))+'</div>'+
   '<h3 aria-label="'+escapeHtml(item.name)+'">'+escapeHtml(item.name.slice(0,-1))+'<span class="craft-capital-r" aria-hidden="true">R</span></h3>'+
   '<p>'+escapeHtml(item.description)+'</p>'+
   '<div class="craft-engine-credits">'+(local?'Made by BIG LWA':'BIG LWA · R-series advanced editor')+'</div>'+
   '<button type="button" data-craft-open="'+item.id+'"'+(local?'':' disabled')+'>'+
      (local?'Start creating →':'Checking engine…')+'</button>'+
   (local?'':('<a href="/bigapps/'+encodeURIComponent(PUBLIC_APP_ROUTE[item.id])+'/upstream-licenses/SOURCE.txt" target="_blank" rel="noopener noreferrer">Source & notices ↗</a>'))+
  '</article>';
}
function webAppCard(item){
 return '<article class="craft-tile craft-tile-home" data-craft-card="'+item.id+'">'+
  '<div class="craft-tile-eyebrow">BIG LWA ORIGINAL · WEB FRIENDLY</div>'+
  '<div class="craft-tile-icon craft-arcade-block" aria-hidden="true">'+blockPair(item,'<img class="craft-block-png" src="'+item.icon+'" width="160" height="160" alt="" decoding="async">')+'</div>'+
  '<h3 aria-label="'+escapeHtml(item.name)+'">'+escapeHtml(item.name.slice(0,-1))+'<span class="craft-capital-r" aria-hidden="true">R</span></h3><p>'+escapeHtml(item.description)+'</p>'+
  '<div class="craft-engine-credits">Made for BIG LWA · Studio native</div>'+
  '<button type="button" data-craft-route="'+item.route+'">Open '+escapeHtml(item.name)+' →</button>'+
  '</article>';
}
export async function mountCraftSuite(root){
 if(!root)return;
 installStyle();
 root.classList.add('craft-suite','craft-workshop');
 root.innerHTML=
  '<header class="craft-head craft-folder-cover" aria-label="BIG LWA Lwazi folder">'+
   '<div class="craft-folder-tab"><span class="craft-folder-lights" aria-hidden="true"><i></i><i></i><i></i></span><span class="craft-folder-tab-name">R / LWAZI</span></div>'+
   '<div class="craft-folder-front">'+
    '<div class="craft-folder-inner craft-folder-inner--tri">'+
     '<div class="craft-folder-brand"><img class="craft-folder-logo" src="/assets/games-lwa-blocks-exact.webp" alt="BIG LWA stitched letters and colored blocks" width="1200" height="675" decoding="async"></div>'+
     '<div class="craft-folder-details"><span class="craft-folder-seal">R / LWAZI SERIEZ · YOUR SNAPSHOTS</span>'+
      '<p>Make, edit, keep or share. Two BIG LWA originals and four advanced R-editors, all in your werkshop.</p>'+
      '<nav class="craft-founder-links" aria-label="BIG LWA development and support"><a href="'+BIGLWA_GITHUB+'" target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href="'+BIGLWA_PATREON+'" target="_blank" rel="noopener noreferrer">Support ↗</a></nav>'+
     '</div>'+
     '<aside class="craft-folder-weekly" aria-label="Block of the week"><span class="craft-weekly-eyebrow">block of the week</span>'+
      '<button class="craft-weekly-choice" type="button" data-craft-weekly="'+(weeklyBlock().open||weeklyBlock().route)+'">'+
        '<img src="/assets/bigapps/icons/'+weeklyBlock().image+'.png?v=20261026-original-stitch-1" alt="" width="64" height="64">'+
        '<span><strong>'+weeklyBlock().name+'</strong><small>new block every Monday · open ↗</small></span>'+
      '</button>'+
     '</aside>'+
    '</div>'+
    '<section class="craft-account-vault craft-vault-inline" id="craftAccountVault" aria-label="Private workshop image snapshots">'+
     '<div class="craft-vault-actions"><label class="craft-vault-file">Save a snapshot<input id="craftVaultFile" type="file" accept="image/png,image/jpeg,image/webp"></label><span class="craft-vault-status" id="craftVaultStatus" role="status" aria-live="polite">Sign in to save across devices.</span></div>'+
     '<div class="craft-vault-gallery" id="craftVaultGallery" aria-label="Saved private previews"></div></section>'+
    '<details class="craft-project-shelf" id="craftProjectShelf" open><summary>My private project files</summary><p>Images from your Projects workspace · open the original project or edit a copy in sqwibblR.</p><div class="craft-project-grid" id="craftProjectImages"></div><p id="craftProjectMessage" role="status"></p><button type="button" data-craft-route="projects">Open Projects ↗</button></details>'+
    '<section class="craft-deviantart-daily" id="craftDeviantArtDaily" aria-label="The Daily inspiration">'+
     '<div class="craft-daily-head"><span>from Big LWA</span><strong>the daily</strong><div class="craft-daily-controls"><label>Source <select id="craftDailyMode"><option value="mix">Mixed inspiration</option><option value="veve">Veve</option><option value="boards">My boards</option><option value="deviantart">Daily Deviations</option></select></label><label><input type="checkbox" id="craftDailyCompact" checked> Compact</label><button type="button" id="craftDailyRefresh">↻</button><button type="button" id="craftDailyCollapse" aria-expanded="true">Collapse</button></div></div>'+
     '<div class="craft-daily-grid" id="craftDeviantArtGrid"><p class="craft-daily-status">Loading inspiration…</p></div><p class="craft-daily-status" id="craftDailyStatus" role="status"></p></section>'+
   '</div>'+
  '</header>'+
  '<section class="craft-followcheck-series" aria-label="Lwazi R-series social utilities">'+
   '<div class="craft-followcheck-series-heading"><span>R / LWAZI SERIEZ</span><strong>Social utilities</strong></div>'+
   '<div class="craft-directory craft-followcheck-grid">'+
    '<article class="craft-tile craft-tile-home craft-followcheck-tile" data-craft-card="followcheck">'+
     '<div class="craft-tile-eyebrow">BIG LWA ORIGINAL · META / ORBIT</div>'+
     '<div class="craft-tile-icon craft-followcheck-icon" aria-hidden="true"><span>↔</span></div>'+
     '<h3>FollowCheck<span class="craft-capital-r">R</span></h3>'+
     '<p>Check your connected Instagram account, see live totals and understand which relationship tools Meta makes available.</p>'+
     '<div class="craft-engine-credits">Built into L’wazi · Existing Orbit connection</div>'+
     '<button type="button" data-craft-followcheck-open aria-expanded="false">Open FollowCheckR →</button>'+
    '</article>'+
   '</div>'+
   '<section class="craft-followcheck-panel" id="craftFollowCheckPanel" hidden aria-label="FollowCheckR tool"><div id="craftFollowCheckMount"></div></section>'+
  '</section>'+
  '<section class="craft-smallprint" aria-label="Privacy tools"><h2>Privacy tools</h2><p>Find official data removal options, draft opt-out requests and track progress without entering identifying data here.</p><a href="/privacy-tools/" target="_blank" rel="noopener noreferrer">Open privacy removal desk ↗</a></section>'+
  '<p class="craft-status" id="craftInstallStatus" role="status">sqwibblR ready · checking advanced browser engines…</p>'+
  '<details class="craft-directory-fold"><summary>More creative tools</summary><div class="craft-directory" role="list" aria-label="BIG LWA creative applications">'+card(LOCAL,true)+WEB_FRIENDLY.map(webAppCard).join('')+ENGINES.map(x=>card(x,false)).join('')+'</div></details>'+
  '<div class="craft-panel" id="craftPanel" hidden>'+
    '<div class="craft-panel-head"><div class="craft-panel-identity"><span class="craft-panel-lights" aria-hidden="true"><i></i><i></i><i></i></span><strong id="craftPanelTitle">BIG LWA editor</strong></div><div class="craft-panel-actions">'+
       '<label class="craft-panel-save" title="Save a flattened exported image to your BIG LWA snapshot shelf">Save preview<input id="craftPanelSaveFile" type="file" accept="image/png,image/jpeg,image/webp"></label>'+ 
       '<button type="button" data-craft-webgl hidden>WebGL fallback</button>'+
       '<button type="button" data-craft-fullscreen>Fullscreen</button>'+
       '<a id="craftDirectLink" href="/tools/image-desk.html" target="_blank" rel="noopener noreferrer">Open in its own tab ↗</a>'+
       '<button type="button" data-craft-close>✕ Close</button></div></div>'+
    '<div class="craft-viewer" id="craftViewer"></div>'+
    '<p class="craft-panel-foot" role="status" id="craftEditorStatus">Your workspace is ready.</p>'+
  '</div>'+
  '<footer class="craft-smallprint">'+
    '<p><strong>Made for BIG LWA.</strong> Lwazi is our creative workspace: our design, our identity, and our member-facing workflows. Each block opens its own BIG LWA experience.</p>'+
    '<p><strong>Your work stays yours.</strong> Editing and exports normally run in your browser. Save an image snapshot privately to your account only when you choose to; layered projects require their own export/download. Some advanced tools need WebGL or WebGPU.</p>'+
    '<details><summary>Technology, source & copyright notices</summary><p>Some advanced editions contain or derive from separately licensed technology. Required original copyright, license and source notices remain available with each advanced editor. BIG LWA branding and product features do not transfer ownership of underlying third-party code.</p><a href="https://github.com/leianmulatre-lwa/leianmulatre-lwa.github.io/blob/main/TOOLS-WORKSHOP-SOURCES.md" target="_blank" rel="noopener noreferrer">Read workshop source information ↗</a></details>'+
  '</footer>';
 const dailyGrid=root.querySelector('#craftDeviantArtGrid'),mode=root.querySelector('#craftDailyMode'),compact=root.querySelector('#craftDailyCompact'),dailyStatus=root.querySelector('#craftDailyStatus'),collapse=root.querySelector('#craftDailyCollapse');
 let generation=0,preferenceOwner=null,collapsed=false;
 function loadPreferences(){const uid=dailyOwner()||'';if(uid===preferenceOwner)return;preferenceOwner=uid;const pref=dailyPreference(uid);mode.value=pref.mode;compact.checked=pref.compact;dailyGrid.dataset.compact=String(compact.checked);}
 function savePreferences(){const uid=dailyOwner()||'';if(uid)try{localStorage.setItem(dailyPreferenceKey(uid),JSON.stringify({mode:mode.value,compact:compact.checked}))}catch{}}
 async function renderDaily(force=false){
  loadPreferences();const uid=dailyOwner()||'',turn=++generation,selected=mode.value,veve=window.BigLWAVeve,boards=window.__biglwaPinterest;
  dailyGrid.replaceChildren();dailyStatus.textContent='Loading inspiration…';
  const fetchBoards=async()=>{if(!uid||!boards)return [];await boards.loadSaved?.();return boards.workshopPhotos?.()||[]};
  const jobs=[selected==='mix'||selected==='veve'?Promise.resolve(veve?.inspirationPhotos?.(32)).then(r=>(r||[]).map(x=>({...x,kind:'veve'}))):Promise.resolve([]),
   selected==='mix'||selected==='boards'?fetchBoards().then(r=>r.map(x=>({...x,kind:'boards'}))):Promise.resolve([]),
   selected==='mix'||selected==='deviantart'?Promise.resolve(veve?.deviantArtDaily?.(12,force)).then(r=>(r||[]).map(x=>({...x,kind:'deviantart'}))):Promise.resolve([])];
  const settled=await Promise.allSettled(jobs);
  if(turn!==generation||!root.isConnected||(dailyOwner()||'')!==uid)return;
  const groups=settled.map(x=>x.status==='fulfilled'?x.value:[]),items=[],seen=new Set();
  for(let i=0;i<60&&items.length<30;i++)for(const group of groups){const item=group[i];if(item?.image&&!seen.has(item.image)&&items.length<30){seen.add(item.image);items.push(item)}}
  for(const item of items){
   const button=document.createElement('button'),img=document.createElement('img');button.type='button';button.className='craft-daily-card';button.setAttribute('aria-label','Open '+(item.title||'Inspiration'));button.dataset.veveOrigin=item.source||item.kind;
   img.src=item.image;img.alt=item.title||'Inspiration';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.onerror=()=>{button.remove();dailyStatus.textContent='Some source images could not load.'};
   button.append(img);button.onclick=()=>{if(!root.isConnected||(dailyOwner()||'')!==uid)return;if(item.kind==='boards')veve?.openPrivateBoardPhoto?.(item.id);else if(item.kind==='deviantart')veve?.openDailyArtwork?.(item.id);else veve?.openPost?.(item.id)};
   dailyGrid.append(button);
  }
  dailyStatus.textContent=items.length?(settled.some(x=>x.status==='rejected')?'Some sources unavailable · ':'')+items.length+' images · open any image for its credits and source':selected==='boards'?'No saved board images available. Add Pins in Boards first.':'No images available from this selection. Try refreshing or changing the source.';
 }
 mode.onchange=()=>{savePreferences();void renderDaily()};compact.onchange=()=>{dailyGrid.dataset.compact=String(compact.checked);savePreferences()};
 root.querySelector('#craftDailyRefresh').onclick=()=>renderDaily(true);
 collapse.onclick=()=>{collapsed=!collapsed;dailyGrid.hidden=collapsed;dailyStatus.hidden=collapsed;collapse.textContent=collapsed?'Expand':'Collapse';collapse.setAttribute('aria-expanded',String(!collapsed))};
 void renderDaily();
 const projectShelf=root.querySelector('#craftProjectShelf'),projectGrid=root.querySelector('#craftProjectImages'),projectStatus=root.querySelector('#craftProjectMessage');
 let projectTurn=0,projectUrls=[],lastProjectOwner='';
 function clearProjectShelf(){projectTurn++;for(const url of projectUrls)URL.revokeObjectURL(url);projectUrls=[];projectGrid.replaceChildren()}
 async function renderProjects(){
  clearProjectShelf();const owner=dailyOwner(),turn=projectTurn,api=window.__biglwaProjectCanvas;lastProjectOwner=owner||'';
  const valid=()=>root.isConnected&&turn===projectTurn&&dailyOwner()===owner;
  projectShelf.hidden=!owner;if(!owner)return;
  if(!api?.workshopImages){projectStatus.textContent='Projects is not ready. Open Projects to load your workspace.';return;}
  const rows=api.workshopImages(owner);projectStatus.textContent=rows.length?'Loading your project images…':'No images in your projects yet. Add one in Projects.';
  for(const row of rows){
   const card=document.createElement('article'),img=document.createElement('img'),caption=document.createElement('small'),edit=document.createElement('button'),original=document.createElement('button');
   card.className='craft-project-image';img.alt=row.name;img.loading='lazy';img.referrerPolicy='no-referrer';caption.textContent=row.project+' · '+row.name;edit.type=original.type='button';edit.textContent='Edit copy';original.textContent='Open project ↗';edit.disabled=true;
   original.onclick=()=>{if(valid())api.workshopOpenProject(owner,row.projectId)};
   card.append(img,caption,edit,original);projectGrid.append(card);
   Promise.resolve(api.workshopImage(owner,row.projectId,row.id)).then(media=>{
    if(!valid())return;if(!media){img.alt='Image not available on this device';return}
    if(media.blob){const url=URL.createObjectURL(media.blob);projectUrls.push(url);img.src=url}else img.src=media.url;
    edit.disabled=false;edit.onclick=async()=>{if(!valid())return;edit.disabled=true;try{
      const blob=media.blob||await fetch(media.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Source unavailable');return r.blob()});
      if(!valid())return;if(!/^image\/(png|jpeg|webp|gif|avif)$/.test(blob.type)||blob.size>40*1024*1024)throw Error('Unsupported or oversized image');
      if(!editFile(new File([blob],row.name,{type:blob.type})))throw Error('Editor unavailable');projectStatus.textContent='Opened a copy. The original project is unchanged.';
     }catch(e){if(valid())projectStatus.textContent='Could not import image: '+e.message+'. Open the project or download the image first.'}finally{if(valid())edit.disabled=false}};
   }).catch(()=>{if(valid())img.alt='Image unavailable'});
  }
  projectStatus.textContent=rows.length?rows.length+' project images · private originals stay unchanged.':projectStatus.textContent;
 }
 void renderProjects();
 const boundary=()=>{if(!root.isConnected){clearProjectShelf();observer.disconnect();for(const e of boundaryEvents)window.removeEventListener(e,boundary);return;}if((dailyOwner()||'')!==lastProjectOwner){void renderProjects();void renderDaily()}};
 const boundaryEvents=['biglwa:account-storage-status','biglwa:identity-updated','biglwa:public-profile-ready','biglwa:public-profile-ended'];
 for(const e of boundaryEvents)window.addEventListener(e,boundary);
 const observer=new MutationObserver(boundary);observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 const ready=new Set([LOCAL.id]),viewer=root.querySelector('#craftViewer'),panel=root.querySelector('#craftPanel');
 const vaultKey='biglwaWorkshopSnapshotsV1',vaultStatus=root.querySelector('#craftVaultStatus'),vaultFile=root.querySelector('#craftVaultFile');
 const vaultGallery=root.querySelector('#craftVaultGallery'),panelSaveFile=root.querySelector('#craftPanelSaveFile');
 let vaultBusy=false;
 const vaultAccount=()=>window.BigLWAAccountStorage?.uid||'';
 function vaultRows(){
  try{const value=JSON.parse(localStorage.getItem(vaultKey)||'{}');return Array.isArray(value.entries)?value.entries.filter(x=>x&&typeof x.data==='string'&&/^[a-zA-Z0-9+/=]+$/.test(x.data)).slice(0,3):[]}
  catch{return []}
 }
 function showVault(){
  vaultGallery.replaceChildren();
  const uid=vaultAccount(),rows=uid?vaultRows():[];
  vaultFile.disabled=!uid||vaultBusy;
  panelSaveFile.disabled=!uid||vaultBusy;
  vaultStatus.textContent=uid?(rows.length?rows.length+' private snapshot'+(rows.length===1?'':'s')+' saved to your account collection.':'No cloud snapshots yet. Export or create an image to save one.'):'Sign in to BIG LWA to save and reopen snapshots.';
  for(const item of rows){
   const card=document.createElement('article');card.className='craft-vault-card';
   const preview=document.createElement('img');preview.src='data:image/webp;base64,'+item.data;preview.alt='Private saved artwork';preview.loading='lazy';
   const caption=document.createElement('span');caption.textContent=item.name||'Workshop snapshot';
   const openButton=document.createElement('button');openButton.type='button';openButton.textContent='Open in sqwibblR';
   openButton.addEventListener('click',async()=>{
    const response=await fetch(preview.src),blob=await response.blob();
    if(editFile(new File([blob],(item.name||'artwork')+'.webp',{type:'image/webp'})))vaultStatus.textContent='Opened snapshot as one image layer in sqwibblR.';
   });
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove private snapshot '+(item.name||''));
   remove.addEventListener('click',()=>{
    if(!window.confirm('Remove this saved snapshot from your BIG LWA account?'))return;
    const updated=vaultRows().filter(row=>row.id!==item.id);
    try{localStorage.setItem(vaultKey,JSON.stringify({schema:1,entries:updated}));showVault()}
    catch(err){vaultStatus.textContent='Unable to remove snapshot: '+err.message}
   });
   card.append(preview,caption,openButton,remove);vaultGallery.append(card);
  }
 }
 async function saveVaultImage(blob,name='Artwork'){
  if(vaultBusy)return false;
  const storage=window.BigLWAAccountStorage;
  if(!storage){vaultStatus.textContent='Account storage has not loaded. Open your signed-in Studio first.';return false}
  await storage.ready;
  if(!storage.uid){vaultStatus.textContent='Sign in to BIG LWA before saving a cloud snapshot.';return false}
  if(!blob||!/^image\/(?:png|jpeg|webp)$/.test(blob.type)||blob.size>12*1024*1024){
   vaultStatus.textContent='Choose a JPG, PNG or WebP image smaller than 12 MB.';return false
  }
  vaultBusy=true;vaultFile.disabled=true;panelSaveFile.disabled=true;vaultStatus.textContent='Preparing a private account preview…';
  try{
   const bitmap=await createImageBitmap(blob);
   const scale=Math.min(1,640/bitmap.width,540/bitmap.height);
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
   const image=canvas.toDataURL('image/webp',.66);
   if(!image.startsWith('data:image/webp;base64,'))throw Error('WebP snapshot export is unavailable in this browser.');
   const encoded=image.slice('data:image/webp;base64,'.length);
   if(encoded.length>260000)throw Error('This image is too detailed for a private account snapshot. Download your full project locally.');
   const previous=vaultRows();
   const entry={id:crypto.randomUUID(),name:String(name).slice(0,80),app:current||LOCAL.id,createdAt:new Date().toISOString(),data:encoded};
   let entries=[entry,...previous].slice(0,3);
   while(entries.length&&new TextEncoder().encode(JSON.stringify({schema:1,entries})).length>450000)entries.pop();
   if(!entries.length)throw Error('Snapshot exceeds the account backup size limit.');
   localStorage.setItem(vaultKey,JSON.stringify({schema:1,entries}));
   await storage.flush();
   const outcome=String(storage.status||'');
   showVault();
   vaultStatus.textContent=/^Saved to your account/.test(outcome)?'Private image snapshot synced to BIG LWA. Editable layers must still be downloaded separately.':'Snapshot saved locally for this signed-in account; cloud sync status: '+outcome;
   return true;
  }catch(err){vaultStatus.textContent='Snapshot not saved: '+err.message;return false}
  finally{vaultBusy=false;vaultFile.disabled=!vaultAccount();panelSaveFile.disabled=!vaultAccount()}
 }
 for(const fileControl of [vaultFile,panelSaveFile]){
  fileControl.addEventListener('change',async event=>{
   const file=event.target.files?.[0];event.target.value='';
   if(!file)return;
   const saved=await saveVaultImage(file,file.name.replace(/\.[^.]+$/,''));
   if(fileControl===panelSaveFile)info.textContent=saved?'Preview added to your private Workshop shelf; native project files still export within the editor.':vaultStatus.textContent;
  });
 }
 window.addEventListener('biglwa:account-storage-status',()=>{if(root.isConnected&&!vaultBusy)showVault()});
 Promise.resolve(window.BigLWAAccountStorage?.ready).then(()=>{if(root.isConnected)showVault()});
 // Only accept an explicit save request from the currently active, same-origin editor iframe.
 window.addEventListener('message',async event=>{
  if(event.origin!==location.origin||!root.isConnected)return;
  const frame=viewer.querySelector('iframe');
  if(!frame||event.source!==frame.contentWindow||event.data?.type!=='BIGLWA_WORKSHOP_SAVE_IMAGE')return;
  // A result belongs only to the active, same-origin editor that requested it.
  const editor=current||LOCAL.id;
  if(event.data.app&&event.data.app!==editor)return;
  const name=typeof event.data.name==='string'
    ?event.data.name.replace(/\.[^.]+$/,'').slice(0,80)
    :(findItem(editor)?.name||'Workshop')+' artwork';
  const ok=await saveVaultImage(event.data.blob,name);
  const synced=ok&&/^Saved to your account/.test(String(window.BigLWAAccountStorage?.status||''));
  if(frame.isConnected&&viewer.contains(frame))
   frame.contentWindow?.postMessage({
    type:'BIGLWA_WORKSHOP_SAVE_RESULT',requestId:event.data.requestId||null,ok,synced
   },location.origin);
 });

 const title=root.querySelector('#craftPanelTitle'),direct=root.querySelector('#craftDirectLink'),info=root.querySelector('#craftEditorStatus');
 const status=root.querySelector('#craftInstallStatus');
 let current=null;
 const getUrl=(id,webgl=false)=>id===LOCAL.id?LOCAL.url:'/bigapps/'+PUBLIC_APP_ROUTE[id]+'/'+(webgl?'?webgl':'');
 const findItem=id=>id===LOCAL.id?LOCAL:ENGINES.find(item=>item.id===id);
 function close(){
  current=null;viewer.replaceChildren();panel.hidden=true;delete panel.dataset.craftEngine;
  root.querySelectorAll('[data-craft-card]').forEach(el=>el.classList.remove('is-selected'));
 }
 function open(id,webgl=false){
  const item=findItem(id);
  if(!item||!ready.has(id))return false;
  // Reuse the element for the same destination; don't restart editing on
  // unrelated clicks to the selected card.
  if(current===id&&viewer.querySelector('iframe')?.getAttribute('src')===getUrl(id,webgl)){
    panel.hidden=false;panel.scrollIntoView({block:'nearest',behavior:'smooth'});return true;
  }
  current=id;
  panel.dataset.craftEngine=id;
  const frame=document.createElement('iframe');frame.src=getUrl(id,webgl);
  frame.title=item.name+' · BIG LWA Tools';
  frame.loading='eager';frame.referrerPolicy='no-referrer';
  // Native same-origin iframe needs scripts, storage, downloads and fonts.
  // Upstream WebAssembly applications are hosted on this site's own origin.
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads allow-forms allow-popups');
  frame.setAttribute('allow','fullscreen; clipboard-read; clipboard-write');
  frame.setAttribute('allowfullscreen','');
  frame.addEventListener('error',()=>{info.textContent='The editor failed to start. Try its own tab or another browser.'});
  viewer.replaceChildren(frame);panel.hidden=false;
  // The native canvas is WebAssembly. Brand the surrounding Workshop frame.
  title.replaceChildren();
  const mark=document.createElement('img');mark.src='/assets/bigapps/icons/'+item.name+'.png?v=20261023-stitch-png-1';
  mark.width=34;mark.height=34;mark.alt='';mark.className='craft-panel-block';
  const titleName=document.createElement('span');titleName.textContent=item.name;
  title.append(mark,titleName);
  info.textContent=id===LOCAL.id?
    'Original sqwibblR editor · work with layers and export a project. Choose Save to BIG LWA for a small private preview.':
    item.name+' · BIG LWA Workshop. Source and copyright notices remain available in each app. Files stay local until you choose to export or save.';
  direct.href=getUrl(id,webgl);
  root.querySelector('[data-craft-webgl]').hidden=id===LOCAL.id;
  root.querySelectorAll('[data-craft-card]').forEach(el=>el.classList.toggle('is-selected',el.dataset.craftCard===id));
  panel.scrollIntoView({block:'nearest',behavior:'smooth'});
  return true;
 }
 // Expose one guarded launch API to the Studio carousel and L'wazi commands.
 // A disabled native engine is reported clearly; it is never impersonated.
 window.BigLWACraftLaunch=(id)=>{
   if(!root.isConnected)return false;
   const known=safeId(id);
   if(known&&ready.has(id))return open(id);
   status.textContent=known?'That R editor is not available in this deployment. Its verified browser build must be published before it can open.':'Unknown Workshop app.';
   return false;
 };
 const announce=()=>document.dispatchEvent(new CustomEvent('biglwa:craft-ready',{detail:{available:[...ready]}}));
 root.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button||!root.contains(button))return;
  if(button.hasAttribute('data-craft-followcheck-open')){
    const panel=root.querySelector('#craftFollowCheckPanel');
    if(!panel)return;
    panel.hidden=!panel.hidden;
    button.setAttribute('aria-expanded',String(!panel.hidden));
    if(!panel.hidden&&(!panel.dataset.initialized||panel.dataset.initialized==='error')){
      panel.dataset.initialized='loading';
      import('./lwazi-followcheck.js?v=20270101-export-import-1').then(mod=>{
        if(!root.isConnected)return;
        mod.mountLwaziFollowCheck(root.querySelector('#craftFollowCheckMount'));
        panel.dataset.initialized='true';
      }).catch(error=>{
        panel.dataset.initialized='error';
        root.querySelector('#craftFollowCheckMount').textContent='FollowCheckR could not load: '+(error?.message||'unknown error');
      });
    }
    if(!panel.hidden)panel.scrollIntoView({behavior:'smooth',block:'nearest'});
    return;
  }
  const id=button.dataset.craftOpen;
  const weekly=button.dataset.craftWeekly;
   if(weekly){
    const featured=ENGINES.find(x=>x.id===weekly);
    if(safeId(weekly)){
      if(!ready.has(weekly)){status.textContent=(featured?.name||'Featured editor')+' is unavailable in this deployment. Choose another block below.';return}
      open(weekly);return;
    }
    if(weekly==='projects'){window.openBIGLWAModule?.('projects');return}
   }
   const route=button.dataset.craftRoute;
  if(route&&WEB_FRIENDLY.some(item=>item.route===route)){
    window.openBIGLWAModule?.(route);
    return;
  }
  if(id&&safeId(id)){open(id);return}
  if(button.hasAttribute('data-craft-close'))close();
  else if(button.hasAttribute('data-craft-webgl')&&current&&current!==LOCAL.id)open(current,true);
  else if(button.hasAttribute('data-craft-fullscreen')){
   viewer.requestFullscreen?.().catch(()=>{info.textContent='Fullscreen unavailable here. Open the editor in its own tab.'});
  }
 });
 root.addEventListener('lwazi-followcheck-close',()=>{
  const panel=root.querySelector('#craftFollowCheckPanel');
  const toggle=root.querySelector('[data-craft-followcheck-open]');
  if(panel)panel.hidden=true;
  toggle?.setAttribute('aria-expanded','false');
 });
 try{
  const response=await fetch('/bigapps/manifest.json',{cache:'no-store'});
  if(!response.ok)throw Error('No advanced editor manifest');
  const manifest=await response.json();
  if(manifest.schema!==1||!Array.isArray(manifest.apps))throw Error('Invalid editor manifest');
  for(const item of ENGINES){
   const row=manifest.apps.find(x=>x.id===item.id);
   if(row?.available===true&&row.version===item.version)ready.add(item.id);
  }
  status.textContent='sqwibblR ready · '+(ready.size-1)+' advanced open-source engines available in this deployment.';
 }catch(error){status.textContent='Image Desk ready · advanced engines are unavailable in this deployment.'}
 if(!root.isConnected)return;
 for(const app of ENGINES){
  const tile=root.querySelector('[data-craft-card="'+app.id+'"]');
  if(!tile)continue;
  const button=tile.querySelector('button[data-craft-open]');
  button.disabled=!ready.has(app.id);
  button.textContent=ready.has(app.id)?'Edit inside BIG LWA →':'Browser engine unavailable';
  if(!ready.has(app.id))tile.classList.add('craft-unavailable');
 }
 announce();
 function editFile(file){
  if(!(file instanceof File)||!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type))return false;
  const alreadyOpen=current===LOCAL.id;
  if(!open(LOCAL.id))return false;
  const iframe=viewer.querySelector('iframe');
  if(!iframe)return false;
  const send=()=>iframe.contentWindow?.postMessage(
    {type:'BIGLWA_IMAGE_DESK_IMPORT',file},location.origin
  );
  if(alreadyOpen)send();else iframe.addEventListener('load',send,{once:true});
  return true;
 }
 return {open,close,editFile,available:()=>[...ready]};
}