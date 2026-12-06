/* Big LWA Projects: visual, locally persisted creative workspace. */
(()=>{'use strict';
if(window.__biglwaProjectCanvas)return;
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let active=null,boards=[],current='',drag=null,saveTimer=null,projectUploadBusy=false,canvasMode='visualeyez';
const PROJECT_W=1850,PROJECT_H=1300;
const boardHeight=()=>Math.max(PROJECT_H,...(board()?.items||[]).map(item=>Number(item.y||0)+(Number(item.h)||370)+40));
const boardWidth=()=>Math.max(PROJECT_W,...(board()?.items||[]).map(item=>Number(item.x||0)+(Number(item.w)||240)+40));
let zoomLevel=1;
const uid=()=>window.__biglwaIdentity?.uid||'guest';
const key=()=> 'biglwaProjectCanvas:v1:'+uid();
const zoomKey=()=> 'biglwaProjectZoom:v1:'+uid();
function setZoom(value){
  const n=Number(value);
  if(!Number.isFinite(n))return;
  zoomLevel=Math.max(.15,Math.min(1.5,Math.round(n*100)/100));
  try{localStorage.setItem(zoomKey(),String(zoomLevel))}catch{}
  const space=$('#lwaProjectSpace'),plane=$('#lwaProjectPlane'),label=$('#lwaProjectZoomLabel');
  if(space){space.style.width=(boardWidth()*zoomLevel)+'px';space.style.height=(boardHeight()*zoomLevel)+'px'}
  if(plane){plane.style.transform='scale('+zoomLevel+')';plane.style.height=boardHeight()+'px';plane.style.width=boardWidth()+'px'}
  if(label)label.textContent=Math.round(zoomLevel*100)+'%';
  const out=$('#lwaProjectZoomOut'),inside=$('#lwaProjectZoomIn');
  if(out)out.disabled=zoomLevel<=.15;
  if(inside)inside.disabled=zoomLevel>=1.5;
}

const projectImageUrls=new Map();
async function projectImageStore(owner,id,blob){
 const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('biglwa-visualeyez-media-v1',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('images'))req.result.createObjectStore('images')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 return new Promise((resolve,reject)=>{const tx=db.transaction('images',blob===undefined?'readonly':'readwrite'),store=tx.objectStore('images'),req=blob===undefined?store.get(owner+':'+id):store.put(blob,owner+':'+id);tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Private image storage failed'))}});
}
function imageType(file){return /^image\/(jpeg|png|webp|gif)$/i.test(file?.type||'')?file.type.toLowerCase():({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'})[String(file?.name||'').split('.').pop().toLowerCase()]||''}
async function localImage(file,account,n){
 const type=imageType(file);if(!type)throw Error('Choose a JPG, PNG, WebP or GIF image.');
 if(file.size>40*1024*1024)throw Error('Image limit is 40 MB.');
 const blob=file.type===type?file:new Blob([file],{type}),url=URL.createObjectURL(blob);let dimensions;
 try{const im=new Image();im.src=url;await im.decode();if(!im.naturalWidth)throw Error('Empty image');dimensions={width:im.naturalWidth,height:im.naturalHeight}}catch{throw Error('Image could not be decoded. Export as PNG or JPG and retry.')}finally{URL.revokeObjectURL(url)}
 if(uid()!==account)throw Error('Account changed; import cancelled.');
 const imageId=id();await projectImageStore(account,imageId,blob);
 return {id:imageId,localImageId:imageId,type:'image',text:file.name.replace(/\.[^.]+$/,''),sourceMeta:{name:file.name,mime:type,bytes:file.size,...dimensions},x:35+(n%5)*345,y:65+Math.floor(n/5)*270};
}
// Local reconstruction of a flattened light-background board export.
function boardRegions(pixels,width,height){
 if(width<80||height<80||pixels.length!==width*height*4)return [];
 const corners=[[0,0],[width-1,0],[0,height-1],[width-1,height-1]],bg=[0,1,2].map(c=>{const a=corners.map(([x,y])=>pixels[(y*width+x)*4+c]).sort((x,y)=>x-y);return (a[1]+a[2])/2});
 if(Math.min(...bg)<224||Math.max(...bg)-Math.min(...bg)>20)return [];
 const step=4,cols=Math.ceil(width/step),rows=Math.ceil(height/step),mask=new Uint8Array(cols*rows),grown=new Uint8Array(mask.length);let occupied=0;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  let ink=0;for(let py=y*step;py<Math.min(height,(y+1)*step);py++)for(let px=x*step;px<Math.min(width,(x+1)*step);px++){
   const k=(py*width+px)*4;if(pixels[k+3]>30&&Math.max(Math.abs(bg[0]-pixels[k]),Math.abs(bg[1]-pixels[k+1]),Math.abs(bg[2]-pixels[k+2]))>27)ink++;
  }
  if(ink>=2){mask[y*cols+x]=1;occupied++}
 }
 if(occupied<15||occupied>mask.length*.78)return [];
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(mask[y*cols+x])for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<cols&&y+dy>=0&&y+dy<rows)grown[(y+dy)*cols+x+dx]=1;
 const out=[];
 for(let i=0;i<grown.length;i++){
  if(!grown[i])continue;grown[i]=0;const queue=[i];let left=cols,right=0,top=rows,bottom=0,count=0;
  for(let k=0;k<queue.length;k++){
   const v=queue[k],x=v%cols,y=Math.floor(v/cols);
   if(mask[v]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++}
   for(const n of [x>0?v-1:-1,x<cols-1?v+1:-1,y>0?v-cols:-1,y<rows-1?v+cols:-1])if(n>=0&&grown[n]){grown[n]=0;queue.push(n)}
  }
  if(count<3||right-left<1||bottom-top<1)continue;
  const x=Math.max(0,left*step-2),y=Math.max(0,top*step-2),r=Math.min(width,(right+1)*step+2),b=Math.min(height,(bottom+1)*step+2);out.push({x,y,w:r-x,h:b-y});
 }
 for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;){const a=out[i],b=out[j];if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h){const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);out[i]={x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};out.splice(j,1);j=i+1;}else j++}
 return out.length>=2&&out.length<=150?out.sort((a,b)=>a.y-b.y||a.x-b.x):[];
}
async function reconstructBoardImage(file,owner){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const sw=image.naturalWidth,sh=image.naturalHeight;if(!sw||!sh||sw*sh>100000000)throw Error('Board image is too large to reconstruct safely.');
  const ratio=Math.min(1,2000/Math.max(sw,sh)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*ratio));canvas.height=Math.max(1,Math.round(sh*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const regions=boardRegions(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  if(!regions.length)return null;
  const original=await localImage(file,owner,0),items=[],scale=Math.min(3,Math.max(.15,2800/sw)),crop=document.createElement('canvas');
  for(const [i,r] of regions.entries()){
   if(owner!==uid())throw Error('Account changed; import cancelled.');
   const x=Math.floor(r.x*sw/canvas.width),y=Math.floor(r.y*sh/canvas.height),right=Math.min(sw,Math.ceil((r.x+r.w)*sw/canvas.width)),bottom=Math.min(sh,Math.ceil((r.y+r.h)*sh/canvas.height)),w=right-x,h=bottom-y;
   crop.width=w;crop.height=h;crop.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
   const blob=await new Promise(resolve=>crop.toBlob(resolve,'image/png'));if(!blob)throw Error('A board region could not be saved.');
   const part=await localImage(new File([blob],'Region '+(i+1)+'.png',{type:'image/png'}),owner,i);
   items.push({...part,reconstructed:true,x:Math.round(x*scale)+35,y:Math.round(y*scale)+65,w:Math.max(12,Math.round(w*scale)),h:Math.max(12,Math.round(h*scale)),sourceMeta:{...part.sourceMeta,sourceName:file.name,sourceWidth:sw,sourceHeight:sh,sourceRect:{x,y,w,h}}});
  }
  return {items,originalImageId:original.localImageId,originalName:file.name,sourceMeta:original.sourceMeta};
 }finally{URL.revokeObjectURL(url)}
}
function releaseProjectImages(){for(const url of projectImageUrls.values())URL.revokeObjectURL(url);projectImageUrls.clear()}
async function hydrateProjectImages(root){
 const account=uid();
 for(const img of root.querySelectorAll('img[data-local-image]')){
  try{const imageId=img.dataset.localImage,blob=await projectImageStore(account,imageId);if(!img.isConnected||uid()!==account)continue;if(!blob)throw Error('Image not on this device');let url=projectImageUrls.get(account+':'+imageId);if(!url){url=URL.createObjectURL(blob);projectImageUrls.set(account+':'+imageId,url)}img.src=url}
  catch{if(img.isConnected&&uid()===account)img.alt='Private image unavailable on this device'}
 }
}

const id=()=>String(Date.now())+Math.random().toString(36).slice(2,7);
function load(){
 try{boards=JSON.parse(localStorage.getItem(key())||'[]');if(!Array.isArray(boards))boards=[]}catch{boards=[]}
 if(!boards.length){
  let legacy=[];try{legacy=JSON.parse(localStorage.getItem('biglwaModule_projects')||'[]')}catch{}
  if(Array.isArray(legacy)&&legacy.length)boards=legacy.map((p,i)=>({id:id(),title:p.title||'Untitled project',items:[{id:id(),type:/^https:\/\//i.test(p.photo||'')?'image':'note',url:/^https:\/\//i.test(p.photo||'')?p.photo:'',text:p.detail||p.title||p.meta||'',x:48,y:45}]}));
 }
 // The old empty state made every + button silently return because board() was null.
 if(!boards.length)boards=[{id:id(),title:'My first project',items:[]}];
 current=boards.some(b=>b.id===current)?current:(boards[0]?.id||'');
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(key(),JSON.stringify(boards))}catch(e){setStatus('Could not save in this browser. Check storage space.')}},160)}
function setStatus(t){const el=$('#lwaProjectStatus');if(el)el.textContent=t}
const board=()=>boards.find(b=>b.id===current);
function card(item){
 let content='';
 if(item.type==='image'&&item.reconstructed)content='<img data-local-image="'+esc(item.localImageId)+'" alt="'+esc(item.text||'Reconstructed region')+'" loading="lazy">';
 else if(item.type==='image')content='<img '+(item.localImageId?'data-local-image="'+esc(item.localImageId)+'"':'src="'+esc(item.placeholder||!item.url?'/assets/tv-no-signal.svg':item.url)+'"')+' alt="'+esc(item.placeholder?'No Signal · missing image':item.text||'Project reference')+'" loading="lazy" data-project-image><button type="button" data-replace-project-image="'+esc(item.id)+'">'+(item.placeholder?'Import replacement image':'Replace image')+'</button><input type="file" data-replace-project-file="'+esc(item.id)+'" accept="image/png,image/jpeg,image/webp,image/gif" hidden><textarea placeholder="Image caption" data-field="text">'+esc(item.text)+'</textarea>';
 else if(item.type==='link')content='<input aria-label="Link URL" data-field="url" placeholder="https://…" value="'+esc(item.url)+'"><textarea data-field="text" placeholder="Reference name">'+esc(item.text)+'</textarea><a href="'+esc(/^https?:\/\//i.test(item.url||'')?item.url:'#')+'" target="_blank" rel="noopener noreferrer">Open reference ↗</a>';
 else if(item.type==='board'){
  const m=item.meta||{},host=m.siteName||(()=>{try{return new URL(item.url).hostname}catch{return'Board'}})();
  content=(m.imageUrl?'<img src="'+esc(m.imageUrl)+'" alt="'+esc(item.text||'Board preview')+'" loading="lazy">':'')+'<strong>'+esc(item.text||host)+'</strong><textarea data-field="text" placeholder="Board name">'+esc(item.text)+'</textarea><small>'+esc(m.provider||host)+(m.author?' · by '+esc(m.author):'')+'</small>'+(m.description?'<small>'+esc(m.description)+'</small>':'')+'<a href="'+esc(/^https?:\/\//i.test(item.url||'')?item.url:'#')+'" target="_blank" rel="noopener noreferrer">Open board ↗</a>';
 }
 else if(item.type==='tasks')content='<textarea data-field="text" placeholder="One task per line; prefix completed tasks with [x]">'+esc(item.text)+'</textarea><small>Use [x] for finished tasks</small>';
 else if(item.type==='note'){
  const kind=String(item.textKind||'Normal');
  const kinds=['Normal','Title','Scene heading','Action','Character','Dialogue','Parenthetical','Transition','Shot'];
  content='<label class="lwa-note-text-kind">Text format <select data-field="textKind" aria-label="Note text formatting">'+kinds.map(v=>'<option'+(kind===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label><textarea data-field="text" placeholder="Write an idea…">'+esc(item.text)+'</textarea>';
 }
 else content='<textarea data-field="text" placeholder="Write an idea…">'+esc(item.text)+'</textarea>';
 return '<article class="lwa-project-item '+esc(item.type)+(item.type==='note'?' lwa-note-'+esc(String(item.textKind||'Normal').toLowerCase().replace(/[^a-z]+/g,'-')):'')+(item.reconstructed?' lwa-reconstructed-region':'')+'" data-card="'+esc(item.id)+'" style="left:'+Number(item.x||0)+'px;top:'+Number(item.y||0)+'px;'+(item.reconstructed||item.sourceLayout?'width:'+Math.max(12,Number(item.w)||12)+'px;min-height:'+Math.max(12,Number(item.h)||12)+'px;'+(item.reconstructed?'height:'+Math.max(12,Number(item.h)||12)+'px;':''):'')+'"><header data-drag><span>⠿ '+esc(item.type)+'</span><button data-delete="'+esc(item.id)+'" aria-label="Delete card" title="Delete card">×</button></header>'+content+'</article>';
}
function render(){
 const root=$('#lwaProjects');if(!root)return;
 releaseProjectImages();
 const pageHeading='<div class="module-heading lwa-project-heading"><div class="module-heading-copy"><h1>visualize/r</h1></div><div class="module-heading-bottom"><p>Your visualeyez boards and visualslidez presentations, in one workspace.</p></div></div>';
 const tabBar='<nav class="visualz-tabs" aria-label="Visualz workspaces"><button type="button" data-visualz-mode="visualeyez" aria-pressed="'+(canvasMode==='visualeyez')+'" class="'+(canvasMode==='visualeyez'?'active':'')+'">visual·eyez</button><button type="button" data-visualz-mode="visualslidez" aria-pressed="'+(canvasMode==='visualslidez')+'" class="'+(canvasMode==='visualslidez'?'active':'')+'">visual·slidez</button></nav>';
 if(canvasMode==='visualslidez'){
  root.innerHTML=pageHeading+tabBar+'<section id="lwaVisualSlides" aria-label="Slide canvas"><p>Loading visual·slidez…</p></section>';
  document.dispatchEvent(new CustomEvent('biglwa:visualz-render'));
  import('/visualslidez.js?v=20261029-readable-thumbs-1&creative=20261129-1&fileimport=20261201-1').then(()=>window.BigLWAVisualSlidez?.mount(root.querySelector('#lwaVisualSlides'))).catch(()=>{const stage=root.querySelector('#lwaVisualSlides');if(stage)stage.textContent='Slides could not start; the existing boards are safe.'});return;
 }
 root.innerHTML=pageHeading+'<div class="visualz-top-row">'+tabBar+'<span id="lwaProjectStatus" role="status">Private account backup · sync status in Settings</span></div><div class="lwa-project-toolbar"><div class="lwa-project-controls"><button data-new-board>+ New project</button><details class="lwa-import-menu" id="lwaImportMenu"><summary>Import ▾</summary><div class="lwa-import-panel"><button type="button" data-import-file>File</button><button type="button" data-import-milanote>Link</button><label class="lwa-import-option"><input type="checkbox" id="lwaRebuildLayout" checked> Rebuild flattened board layout</label><small>Separate visible image regions where possible; uncheck to import one image.</small><div id="lwaImportLinkPanel" hidden></div></div></details><input type="file" id="lwaMilanoteFile" accept=".pdf,.docx,.md,.markdown,.txt,.png,.jpg,.jpeg,.webp,.gif,.zip,.pptx,.json,.canvas" hidden><select aria-label="Choose project" id="lwaProjectChoice">'+boards.map(b=>'<option value="'+esc(b.id)+'"'+(b.id===current?' selected':'')+'>'+esc(b.title)+'</option>').join('')+'</select><button data-rename>Rename</button>'+(board()?.originalImageId?'<button data-import-original>Original export</button>':'')+(board()?.items?.length===1&&board().items[0].localImageId&&!board().items[0].reconstructed?'<button data-rebuild-import>Rebuild layout</button>':'')+(board()?.sourceUrl?'<a class="lwa-import-source" href="'+esc(board().sourceUrl)+'" target="_blank" rel="noopener noreferrer">Original project ↗</a>':'')+'<button data-remove-board>Delete project</button></div><div class="lwa-project-zoom" role="group" aria-label="Zoom project canvas"><button type="button" id="lwaProjectZoomOut" data-project-zoom="-1" aria-label="Zoom out">−</button><output id="lwaProjectZoomLabel" aria-live="polite">100%</output><button type="button" id="lwaProjectZoomIn" data-project-zoom="1" aria-label="Zoom in">+</button><button type="button" data-project-zoom="fit">Fit</button><button type="button" data-project-zoom="reset">100%</button></div></div><div class="lwa-project-tools"><button data-add="note">+ Note</button><button data-open-project-picker>+ Image</button><button data-add="board">+ Board link</button><button data-add="link">+ Link</button><button data-add="tasks">+ Tasks</button></div><div class="lwa-project-board" id="lwaProjectBoard"><div class="lwa-project-space" id="lwaProjectSpace"><div class="lwa-project-plane" id="lwaProjectPlane"><div class="lwa-project-guide">Drag cards to arrange your workspace · edit cards in place</div>'+(board()?.items||[]).map(card).join('')+'</div></div></div><dialog id="lwaProjectImagePicker" aria-label="Add an image to Projects"><div class="lwa-project-picker-head"><h3>Add an image</h3><button type="button" data-close-project-picker aria-label="Close image picker">×</button></div><p>Choose an image from your connected Orbit library, or drop an image directly into this project.</p><div class="lwa-project-picker-actions"><button type="button" data-choose-orbit>Choose from Orbit</button><label class="lwa-project-file-label">Upload an image<input type="file" id="lwaProjectFileInput" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label></div><div class="lwa-project-drop" id="lwaProjectDrop" tabindex="0" role="button" aria-label="Drop or select an image">Drop image here, or click to browse your files</div><div id="lwaProjectOrbitGallery" class="lwa-project-orbit-gallery" hidden></div><p class="lwa-project-picker-status" id="lwaProjectPickerStatus" role="status"></p></dialog><p class="lwa-project-foot">Project layouts sync privately to your account. New file imports are private on this device. Existing Orbit images retain their account links.</p>';
 // Keep add actions inside the deck's lower corner, not as a separate
 // full-width toolbar above the canvas. Delegated click handlers remain intact.
 const tools=root.querySelector('.lwa-project-tools');
 const deck=root.querySelector('#lwaProjectBoard');
 if(tools&&deck){
  const shell=document.createElement('div');shell.className='lwa-project-deck-shell';
  deck.before(shell);shell.append(deck,tools);
  let pan=null;
  deck.addEventListener('pointerdown',event=>{
   if(event.button!==0||event.target.closest('button,a,input,textarea,select,[data-card],.lwa-project-tools'))return;
   pan={id:event.pointerId,x:event.clientX,y:event.clientY,left:deck.scrollLeft,top:deck.scrollTop};
   deck.classList.add('is-panning');deck.setPointerCapture?.(event.pointerId);event.preventDefault();
  });
  deck.addEventListener('pointermove',event=>{
   if(!pan||pan.id!==event.pointerId)return;
   deck.scrollLeft=pan.left-(event.clientX-pan.x);deck.scrollTop=pan.top-(event.clientY-pan.y);
  });
  const end=event=>{if(!pan||(event?.pointerId!==undefined&&event.pointerId!==pan.id))return;
   try{deck.releasePointerCapture?.(pan.id)}catch{}pan=null;deck.classList.remove('is-panning')};
  deck.addEventListener('pointerup',end);deck.addEventListener('pointercancel',end);
  deck.addEventListener('lostpointercapture',end);
 }
 setZoom(zoomLevel);void hydrateProjectImages(root);
 document.dispatchEvent(new CustomEvent('biglwa:visualz-render'));
}
function openMilanoteImport(){
 if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return;
 const d=document.getElementById('lwaImportLinkPanel');if(!d)return;
 d.hidden=!d.hidden;if(d.hidden)return;
 d.innerHTML='<div><header><h3>Import project link</h3><button type="button" data-import-link-close aria-label="Close">×</button></header><p>Import a shared project you have permission to use. Public board cards and their positions are imported when the provider exposes them. A link preview alone does not contain the full layout. For private or unavailable board data, use an export.</p><label>Public board or export link<input id="lwaMilanoteUrl" type="url" placeholder="https://app.milanote.com/…" autocomplete="off"></label><button type="button" data-milanote-preview>Preview link</button><div id="lwaMilanotePreview" aria-live="polite"></div><button type="button" data-milanote-create hidden>Import available contents</button><hr><button type="button" data-milanote-file>Import exported file</button><p>PDF: editable text and positioned image placeholders. Image: visual regions only. Word, Markdown or text: editable notes. ZIP: asset images. PowerPoint: visual·slidez. Importing a file preserves only the information included in that export.</p><label>Or paste exported Markdown<textarea id="lwaMilanoteText" rows="5" placeholder="Paste your own exported board text"></textarea></label><button type="button" data-milanote-text>Import text as editable cards</button><p id="lwaMilanoteImportStatus" role="status"></p></div>';
 let preview=null;const owner=uid(),status=t=>{const e=d.querySelector('#lwaMilanoteImportStatus');if(e)e.textContent=t};
 const input=d.querySelector('#lwaMilanoteUrl');
 d.onkeydown=event=>{if(event.key==='Enter'&&event.target===input){event.preventDefault();d.querySelector('[data-milanote-preview]').click()}};
input.addEventListener('input',()=>{preview=null;d.querySelector('[data-milanote-create]').hidden=true;d.querySelector('#lwaMilanotePreview').textContent=''});
 const closeImport=()=>{d.hidden=true;d.replaceChildren();const menu=$('#lwaImportMenu');if(menu)menu.open=false};
 d.onclick=async event=>{
  const button=event.target.closest('button');if(!button)return;
  try{
   if(button.hasAttribute('data-import-link-close')){closeImport();return}
   if(button.hasAttribute('data-milanote-file')){closeImport();document.getElementById('lwaMilanoteFile')?.click();return}
   if(button.hasAttribute('data-milanote-preview')){
    const u=projectImportUrl(input.value);button.disabled=true;status('Reading public metadata…');
    try{
     const publicFile=/\.(pdf|docx|md|markdown|txt|png|jpe?g|webp|gif|zip|pptx)$/i.test(new URL(u).pathname);
     let data={};
     if(publicFile){data={title:decodeURIComponent(new URL(u).pathname.split('/').pop()),file:true};}
     else{
       const pub=window.__biglwaCollectivePublish||await import('/collective-publish.js').then(()=>window.__biglwaCollectivePublish);
       if(!pub?.linkPreview)throw Error('Link preview is unavailable.');
       try{data=await pub.linkPreview(u)||{}}catch{data={previewUnavailable:true}}
       if(new URL(u).hostname==='app.milanote.com'){
         // Try the dedicated reader even when generic metadata is present or unavailable.
         try{const token=await getProjectImageToken();const res=await fetch('https://biglwa-milanote-import.leianmulatre-284.workers.dev/preview',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({url:u}),signal:AbortSignal.timeout(15000)});if(res.ok){const extra=await res.json();if(extra&&typeof extra==='object')data={...data,...extra,previewUnavailable:extra.previewUnavailable===true&&data.previewUnavailable===true}}}catch{}
       }
       if(data.previewUnavailable&&!normalizeProjectLayout(data.layout).length)throw Error('The provider did not return public board data.');
     }
     if(!d.isConnected||uid()!==owner||projectImportUrl(input.value)!==u)return;
     preview={url:u,title:String(data.title||'Imported project').slice(0,120),description:String(data.description||'').slice(0,1200),imageUrl:/^https:\/\//i.test(data.imageUrl||'')?data.imageUrl:'',author:String(data.author||'').slice(0,120),provider:String(data.provider||data.siteName||new URL(u).hostname).slice(0,120),file:!!data.file,contentType:data.contentType||'',layout:normalizeProjectLayout(data.layout)};
     const target=d.querySelector('#lwaMilanotePreview');target.replaceChildren();const title=document.createElement('strong');title.textContent=preview.title;target.append(title);
     if(preview.imageUrl){const image=document.createElement('img');image.src=preview.imageUrl;image.alt='Public project preview';image.referrerPolicy='no-referrer';image.style.cssText='display:block;max-width:100%;max-height:210px;object-fit:contain;margin:8px 0';target.append(image)}
     if(preview.description){const desc=document.createElement('p');desc.textContent=preview.description;target.append(desc)}
     const create=d.querySelector('[data-milanote-create]'),isMilanote=new URL(u).hostname==='app.milanote.com';create.hidden=isMilanote&&!publicFile&&!preview.layout.length;create.textContent=preview.layout.length?'Import editable layout ('+preview.layout.length+' cards)':publicFile?'Import export':'Import link preview only';
     status(publicFile?'Ready to download the public export (the host must allow cross-origin access).':preview.layout.length?'Found '+preview.layout.length+' structured cards with source coordinates.':'Only link metadata was returned. No deck imported. Import a Milanote PDF for editable text and image placeholders, or a structured canvas file.');
    }catch(error){if(d.isConnected&&uid()===owner){preview=null;d.querySelector('[data-milanote-create]').hidden=true;status(error.message+' Try a public read-only link or use Import file. No empty project was created.');}}
    finally{button.disabled=false}
   }
   if(button.hasAttribute('data-milanote-create')&&preview){
    if(owner!==uid()||preview.url!==projectImportUrl(input.value))throw Error('Link or account changed. Preview again.');
    if(preview.file){button.disabled=true;try{status('Downloading public export…');const response=await fetch(preview.url,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('The public export could not be downloaded.');const limit=/\.zip$/i.test(preview.title)?200*1024*1024:40*1024*1024;if(Number(response.headers.get('Content-Length'))>limit)throw Error('Export exceeds import limit.');const reader=response.body.getReader();let size=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Export exceeds import limit.')}parts.push(value)}if(owner!==uid())throw Error('Account changed.');await importMilanote(new File(parts,preview.title,{type:response.headers.get('Content-Type')||''}),preview.url);closeImport()}finally{button.disabled=false}return;}
    if(new URL(preview.url).hostname==='app.milanote.com'&&!preview.layout.length)throw Error('No editable board content was returned. Import an export instead.');
    const next=projectFromPreview(preview);commitImportedBoard(next,owner);closeImport();setStatus(preview.layout.length?'Imported '+next.items.length+' editable cards with source positions.':'Imported '+next.items.length+' link metadata cards only; deck layout was not available.');return;
   }
   if(button.hasAttribute('data-milanote-text')){
    const content=d.querySelector('#lwaMilanoteText').value;const items=parseMilanoteMarkdown(content);
    if(!items.length)throw Error('Paste some exported text first.');
    commitImportedBoard({id:id(),title:'Milanote import',items},owner);closeImport();setStatus('Imported '+items.length+' editable cards in a new project.');
   }
  }catch(error){status(error.message)}
 };
 input.focus();
}
function projectImportUrl(value){const u=new URL(String(value||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>2048)throw Error('Use a public HTTPS link without credentials.');if(u.hostname==='app.milanote.com')return milanoteShareUrl(value);u.hash='';return u.href}
function normalizeProjectLayout(layout){
 const rows=Array.isArray(layout)?layout:Array.isArray(layout?.cards)?layout.cards:[];
 if(!rows.length||rows.length>250)return [];
 const validUrl=value=>{try{const u=new URL(String(value||''));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const out=[];
 for(const r of rows){
  if(!r||!['note','text','image','link','tasks','board'].includes(r.type)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||Math.abs(r.x)>50000||Math.abs(r.y)>50000)continue;
  const type=r.type==='text'?'note':r.type,url=validUrl(r.url||r.imageUrl);
  if(['link','board'].includes(type)&&!url)continue;
  const text=String(r.text??r.title??'').slice(0,4000);
  if(['note','tasks'].includes(type)&&!text.trim())continue;
  const size=(v,defaultValue)=>Number.isFinite(v)?Math.max(80,Math.min(3000,v)):defaultValue;
  out.push({type,text,url,x:r.x,y:r.y,w:size(r.w??r.width,240),h:size(r.h??r.height,220),sourceLayout:true,...(type==='image'?{placeholder:!url||r.placeholder===true}:{} )});
 }
 if(!out.length)return [];
 const minX=Math.min(0,...out.map(r=>r.x)),minY=Math.min(0,...out.map(r=>r.y));
 return out.map(r=>({...r,x:r.x-minX,y:r.y-minY}));
}
function projectFromPreview(p){const layout=normalizeProjectLayout(p.layout);if(layout.length)return {id:id(),title:p.title,sourceUrl:p.url,items:layout.map(r=>({...r,id:id()}))};const items=[],put=(item)=>{const i=items.length;items.push({...item,id:id(),x:35+(i%5)*345,y:65+Math.floor(i/5)*320})};if(p.imageUrl)put({type:'image',url:p.imageUrl,text:p.title+' · public preview'});if(p.description)put({type:'note',text:p.description,url:''});put({type:'board',text:p.title,url:p.url,meta:{author:p.author,provider:p.provider,siteName:p.provider,description:'',imageUrl:''}});return {id:id(),title:p.title,sourceUrl:p.url,items}}
function milanoteShareUrl(value){
 const u=new URL(String(value||'').trim());
 if(u.protocol!=='https:'||u.hostname!=='app.milanote.com'||u.username||u.password||u.port||!/^\/(?:publish-preview\/[A-Za-z0-9]{6,}\/?|[A-Za-z0-9]{6,}(?:\/[^\s]*)?)$/.test(u.pathname)||u.href.length>2048)throw Error('Enter a valid Milanote read-only board link.');
 u.hash='';return u.href;
}
// PDF operator geometry uses the current transformation matrix. Text is taken
// from the actual PDF text layer, not guessed from the page's thumbnail.
function pdfLayoutCards(textContent,operators,viewport,OPS,offsetY=0){
 const out=[],mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const pt=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const t=viewport.transform;
 const lines=[];
 for(const item of textContent.items||[]){
  if(typeof item.str!=='string'||!item.str.trim()||!Array.isArray(item.transform))continue;
  const m=mul(t,item.transform),height=Math.max(8,Math.hypot(m[2],m[3])),width=Math.max(8,(item.width||0)*viewport.scale);
  const x=m[4],y=m[5]-height;
  if(![x,y,width,height].every(Number.isFinite))continue;
  const prior=lines.at(-1);
  if(prior&&Math.abs(prior.y-y)<height*.6&&x>=prior.x&&x-(prior.x+prior.w)<height*2){prior.text+=' '+item.str;prior.w=Math.max(prior.w,x+width-prior.x);}
  else lines.push({x,y,w:width,h:height,text:item.str});
 }
 const blocks=[];
 for(const line of lines){
  const prior=blocks.at(-1);
  if(prior&&Math.abs(prior.x-line.x)<Math.max(12,line.h)&&line.y>=prior.lastY&&line.y-prior.lastY<Math.max(24,line.h*2.5)&&prior.text.length+line.text.length<4000){prior.text+='\n'+line.text;prior.w=Math.max(prior.w,line.w+line.x-prior.x);prior.h=line.y+line.h-prior.y;prior.lastY=line.y;}
  else blocks.push({...line,lastY:line.y});
 }
 for(const b of blocks)out.push({type:'note',text:b.text,x:b.x,y:b.y+offsetY,w:Math.max(100,b.w+12),h:Math.max(70,b.h+16)});
 let matrix=[1,0,0,1,0,0],stack=[];
 for(let i=0;i<(operators.fnArray||[]).length;i++){
  const fn=operators.fnArray[i],args=operators.argsArray[i]||[];
  if(fn===OPS.save){stack.push(matrix.slice());continue;}
  if(fn===OPS.restore){matrix=stack.pop()||[1,0,0,1,0,0];continue;}
  if(fn===OPS.transform&&args.length===6){matrix=mul(matrix,args);continue;}
  if(![OPS.paintImageXObject,OPS.paintInlineImageXObject,OPS.paintImageMaskXObject].filter(Number.isFinite).includes(fn))continue;
  const m=mul(t,matrix),corners=[pt(m,0,0),pt(m,1,0),pt(m,0,1),pt(m,1,1)];
  const x=Math.min(...corners.map(p=>p[0])),y=Math.min(...corners.map(p=>p[1])),w=Math.max(...corners.map(p=>p[0]))-x,h=Math.max(...corners.map(p=>p[1]))-y;
  if(![x,y,w,h].every(Number.isFinite)||w<12||h<12)continue;
  out.push({type:'image',text:'Image from PDF · replace with original',x,y:y+offsetY,w,h,placeholder:true});
 }
 return out;
}
function parseMilanoteMarkdown(content){
 if(String(content).length>100000)throw Error('Split this export into smaller boards.');
 const blocks=String(content).replace(/\r\n?/g,'\n').split(/\n\s*\n|(?=^#{1,6}\s)/m).map(x=>x.trim()).filter(Boolean);
 const cards=[];
 for(const block of blocks){
  if(/^\s*[-*+]\s+\[[ xX]\]/.test(block)&&block.split('\n').every(line=>/^\s*[-*+]\s+\[[ xX]\]/.test(line))){
   cards.push({type:'tasks',text:block.split('\n').map(line=>line.replace(/^\s*[-*+]\s+\[([ xX])\]\s*/,(m,c)=>c.toLowerCase()==='x'?'[x] ':'')).join('\n'),url:''});continue
  }
  const link=block.match(/^!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/)||block.match(/^(https?:\/\/[^\s]+)$/);
  if(/^!\[/.test(block)&&link){cards.push({type:'image',text:link[1]||'Image from export',url:'',placeholder:true});continue}
  if(link){const url=link[2]||link[1];try{const parsed=new URL(url);if(['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password){cards.push({type:'link',text:link[2]?link[1]:url,url:parsed.href});continue}}catch{}}
  for(const text of block.match(/[\s\S]{1,4000}/g)||[])cards.push({type:'note',text,url:'',textKind:/^#{1,6}\s/.test(text)?'Title':'Normal'});
 }
 if(cards.length>25)throw Error('This export contains more than 25 cards. Split into smaller boards.');
 return cards.map((c,i)=>({...c,id:id(),x:35+(i%5)*345,y:65+Math.floor(i/5)*220}));
}
function commitImportedBoard(next,owner){
 if(owner!==uid()||owner==='guest'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own Studio before importing.');
 clearTimeout(saveTimer);
 // Write the full existing collection plus the new board before mutating the canvas.
 localStorage.setItem(key(),JSON.stringify([...boards,next]));boards.push(next);current=next.id;render();
}
function mount(){
 const body=$('#moduleWorkspaceBody');if(!body||!['visualz','visualizr','visualiz/r','visualize/r'].includes($('#moduleRouteName')?.textContent))return;
 load();
 try{zoomLevel=Math.max(.15,Math.min(1.5,Number(localStorage.getItem(zoomKey()))||1))}catch{zoomLevel=1}
 body.innerHTML='<section id="lwaProjects"></section>';
 render();
}
async function readMilanoteZip(file,documentMode=false){
 if(!window.JSZip)await new Promise((ok,bad)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';script.onload=ok;script.onerror=()=>bad(Error('ZIP reader could not load'));document.head.append(script)});
 const zip=await window.JSZip.loadAsync(await file.arrayBuffer()),entries=Object.values(zip.files).filter(e=>!e.dir&&!/(^|\/)(__MACOSX|\.)/.test(e.name)&&/\.(png|jpe?g|webp|gif)$/i.test(e.name));
 if(!entries.length){if(documentMode)return [];throw Error('No supported images in this ZIP. Import a separate text or PDF export for notes and layout.')}
 if(entries.length>150)throw Error('This archive contains more than 150 images. Split into smaller archives.');
 let total=0;const files=[];
 for(const entry of entries){const chunks=[];let size=0;await new Promise((ok,bad)=>{const stream=entry.internalStream('uint8array');stream.on('data',chunk=>{size+=chunk.length;total+=chunk.length;if(size>8*1024*1024||total>240*1024*1024){stream.pause();bad(Error('ZIP exceeds the expanded image limits. Extract and import smaller images.'));return}chunks.push(chunk)}).on('error',bad).on('end',ok).resume()});
  const name=entry.name.split('/').pop(),ext=name.split('.').pop().toLowerCase(),type='image/'+(ext==='jpg'?'jpeg':ext);files.push(new File(chunks,name,{type}));
 }return files
}
async function importMilanote(file,sourceUrl='',rebuild=true){
 const account=uid();
 if(account==='guest'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own Studio before importing.');
 const limit=/\.zip$/i.test(file.name)?200*1024*1024:40*1024*1024;
 if(file.size>limit)throw Error('Import exceeds '+Math.round(limit/1024/1024)+' MB.');

 if(/\.(json|canvas)$/i.test(file.name)){
  let raw;try{raw=JSON.parse(await file.text())}catch{throw Error('Invalid structured project JSON.')}
  const source=raw.layout||raw.cards||raw.nodes;
  if(Array.isArray(source)){
   const rows=source.map(r=>({...r,type:r.type==='file'?'image':r.type,text:r.text||r.label||r.file||'',url:r.url||r.imageUrl||''}));
   const layout=normalizeProjectLayout(rows);
   if(!layout.length)throw Error('No supported positioned cards in this file.');
   const next=projectFromPreview({title:String(raw.title||file.name.replace(/\.[^.]+$/,'')).slice(0,120),url:sourceUrl,layout});commitImportedBoard(next,account);setStatus('Imported '+next.items.length+' editable positioned cards. Missing images can be replaced.');return;
  }
  if(/\.canvas$/i.test(file.name))throw Error('No canvas nodes found.');
 }
 if(/\.(pptx|json)$/i.test(file.name)){canvasMode='visualslidez';render();await import('/visualslidez.js?v=20261029-readable-thumbs-1&creative=20261129-1&fileimport=20261201-1');if(uid()!==account||canvasMode!=='visualslidez')return;const host=$('#lwaVisualSlides');if(!host)return;window.BigLWAVisualSlidez.mount(host);await window.BigLWAVisualSlidez.importFile(file);return}
 const next={id:id(),title:file.name.replace(/\.[^.]+$/,'').slice(0,120)||'Project import',sourceUrl,items:[]};let images=[];
 if(/\.(md|markdown|txt)$/i.test(file.name)){
  next.items=parseMilanoteMarkdown(await file.text());
  if(!next.items.length)throw Error('No text found in export.');
 }else if(/\.pdf$/i.test(file.name)){
  const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});const doc=await task.promise;
  try{if(doc.numPages>20)throw Error('PDF import supports up to 20 pages per project. Split larger documents.');let yOffset=0,layout=[];if(rebuild){for(let n=1;n<=doc.numPages;n++){setStatus('Reading editable PDF content '+n+' of '+doc.numPages+'…');const page=await doc.getPage(n),size=page.getViewport({scale:1}),view=page.getViewport({scale:Math.min(2,2800/Math.max(size.width,size.height))});layout.push(...pdfLayoutCards(await page.getTextContent(),await page.getOperatorList(),view,pdfjs.OPS,yOffset));yOffset+=view.height+80;page.cleanup();}if(layout.length>250)throw Error('More than 250 positioned elements. Split the PDF into smaller exports.');next.items=normalizeProjectLayout(layout).map(r=>({...r,id:id()}));if(!next.items.length)throw Error('No editable text or image objects found. Uncheck Rebuild to import a visual reference.');commitImportedBoard(next,account);setStatus('Imported '+next.items.length+' editable PDF elements · replace No Signal images where needed. PDF layout is approximate.');return;}for(let n=1;n<=doc.numPages;n++){setStatus('Rendering PDF page '+n+' of '+doc.numPages+'…');const page=await doc.getPage(n);const size=page.getViewport({scale:1});const view=page.getViewport({scale:Math.min(2,2200/Math.max(size.width,size.height))});const canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise;const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PDF page could not render.');images.push(new File([blob],'Page '+n+'.png',{type:'image/png'}));page.cleanup();}}finally{await doc.destroy()}
 }else if(/\.docx$/i.test(file.name)){
  if(!window.JSZip)await new Promise((ok,bad)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';script.onload=ok;script.onerror=()=>bad(Error('Document reader could not load'));document.head.append(script)});
  const zip=await window.JSZip.loadAsync(await file.arrayBuffer());const entry=zip.file('word/document.xml');if(!entry)throw Error('Invalid Word document.');const stream=entry.internalStream('uint8array');const chunks=[];let size=0;await new Promise((ok,bad)=>{stream.on('data',chunk=>{size+=chunk.length;if(size>2*1024*1024){stream.pause();bad(Error('Word text exceeds import limits.'));return}chunks.push(chunk)}).on('error',bad).on('end',ok).resume()});const xml=new DOMParser().parseFromString(await new Blob(chunks).text(),'application/xml');if(xml.querySelector('parsererror'))throw Error('Word document XML could not be read.');const paragraphs=[...xml.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).filter(Boolean);next.items=parseMilanoteMarkdown(paragraphs.join('\n\n'));images=await readMilanoteZip(file,true);if(!next.items.length&&!images.length)throw Error('No supported Word contents were found.');
 }else if(/\.(png|jpe?g|webp|gif)$/i.test(file.name)){
  if(rebuild){setStatus('Rebuilding the board layout from visible regions…');const restored=await reconstructBoardImage(file,account);if(restored){Object.assign(next,restored);commitImportedBoard(next,account);setZoom(Math.min(1,($('#lwaProjectBoard')?.clientWidth||800)/boardWidth(),($('#lwaProjectBoard')?.clientHeight||600)/boardHeight()));setStatus('Rebuilt '+next.items.length+' movable image regions · original export saved on this device.');return;}}
  images=[file];
 }else if(/\.zip$/i.test(file.name)){
  images=await readMilanoteZip(file);
 }else throw Error('Choose PDF, DOCX, Markdown, text, image, ZIP or PPTX.');
 if(uid()!==account)throw Error('Account changed; import cancelled.');
 if(account==='guest'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own Studio before importing.');
 for(const image of images){if(uid()!==account)throw Error('Account changed; import cancelled.');next.items.push(await localImage(image,account,next.items.length));}
 commitImportedBoard(next,account);
 setStatus(images.length?'Imported '+images.length+' private image(s) on this device.':'Imported '+next.items.length+' editable notes.');
}
function add(type){
 if(!board())return;
 const item={id:id(),type,text:'',url:'',x:38+(board().items.length%5)*35,y:65+(board().items.length%5)*40};
 if(type==='image'){openImagePicker();return;}
 if(type==='board'){const url=prompt('Milanote, Miro, FigJam or other board link (https://)');if(url)addBoardLink(url).catch(error=>setStatus(error.message));return;}
 if(type==='link'){const url=prompt('Reference URL (https://)');if(!url)return;try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))throw Error();item.url=u.href}catch{return alert('Enter a valid web URL.')}}
 board().items.push(item);save();render();
}

function appendImage(url,label=''){
 if(!board())throw Error('Create a project first.');
 let parsed;try{parsed=new URL(url)}catch{throw Error('Invalid image location.')}
 if(parsed.protocol!=='https:')throw Error('Only HTTPS images can be added.');
 const item={id:id(),type:'image',text:label,url:parsed.href,
  x:38+(board().items.length%5)*35,y:65+(board().items.length%5)*40};
 board().items.push(item);save();render();
}
async function addBoardLink(raw){
 if(!board())throw Error('Create a project first.');
 let u;try{u=new URL(String(raw).trim())}catch{throw Error('Paste a full https:// board link.')}
 if(u.protocol!=='https:'||u.username||u.password)throw Error('Use a secure public board link.');
 const account=uid(),pub=window.__biglwaCollectivePublish||await import('/collective-publish.js').then(()=>window.__biglwaCollectivePublish).catch(()=>null);
 if(!pub?.linkPreview)throw Error('Link tools could not load. Refresh and retry.');
 setStatus('Reading '+u.hostname+' metadata…');
 const data=await pub.linkPreview(u.href);
 if(uid()!==account)throw Error('Account changed; import cancelled.');
 const m=data||{};
 if(/^image\//i.test(String(m.contentType||'')))return appendImage(m.url||u.href,String(m.title||'')),void setStatus('Pasted image URL added to your project.');
 const n=board().items.length;
 board().items.push({id:id(),type:'board',text:String(m.title||m.siteName||u.hostname).slice(0,240),url:m.url||u.href,meta:{imageUrl:/^https:\/\//i.test(m.imageUrl||'')?m.imageUrl:'',author:String(m.author||'').slice(0,120),provider:String(m.provider||m.siteName||'').slice(0,120),description:String(m.description||'').slice(0,240),siteName:String(m.siteName||u.hostname).slice(0,120)},x:35+n%5*345,y:65+320*Math.floor(n/5)});
 save();render();setStatus('Imported '+u.hostname+' board metadata into your project.');
}
function pickerStatus(message){
 const el=$('#lwaProjectPickerStatus');if(el)el.textContent=message;
}
function openImagePicker(){
 if(!board()){load();if(!board()){setStatus('Create a project first.');return;}}
 const picker=$('#lwaProjectImagePicker');if(!picker)return;
 pickerStatus('Your Orbit images stay in BIGLWA media storage. Your project is a private draft on this browser.');
 const gallery=$('#lwaProjectOrbitGallery');if(gallery){gallery.hidden=true;gallery.replaceChildren()}
 if(typeof picker.showModal==='function')picker.showModal();else picker.setAttribute('open','');
 loadOrbitImagePicker().catch(error=>pickerStatus(error?.message||'Could not load Orbit photos.'));
}
function getProjectImageToken(){
 return Promise.all([
  import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')
 ]).then(async ([firebase,authAPI])=>{
  const app=firebase.getApps()[0];
  if(!app)throw Error('Sign in to upload your image.');
  const auth=authAPI.getAuth(app);await auth.authStateReady();
  if(!auth.currentUser)throw Error('Sign in to BIGLWA to save images.');
  return auth.currentUser.getIdToken();
 });
}
async function uploadProjectImage(file,target=board()){
 if(projectUploadBusy)throw Error('Another image import is active.');
 const account=uid();if(account==='guest'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own Studio to import images.');
 if(!target)throw Error('Create a project first.');
 projectUploadBusy=true;pickerStatus('Reading private image…');
 try{const item=await localImage(file,account,target.items.length);
 if(uid()!==account||!boards.includes(target))throw Error('Project changed before import completed.');
 target.items.push(item);
 try{clearTimeout(saveTimer);localStorage.setItem(key(),JSON.stringify(boards))}catch{target.items.pop();throw Error('Board storage is full. Free space and retry.')}
 if(board()===target&&canvasMode==='visualeyez')render();
 }finally{projectUploadBusy=false}
}
async function loadOrbitImagePicker(){
 const panel=$('#lwaProjectOrbitGallery');if(!panel)return;
 panel.hidden=false;panel.replaceChildren();panel.textContent='Loading images saved to your BIGLWA account…';
 try{
   // Orbit is an ES module. It may load after Projects opens on a deep link.
   const api=window.__biglwaOrbitPosts || await import('./orbit-posts.js');
   if(!api?.storedOrbitImageUrls)throw Error('Orbit storage is unavailable. Sign in and retry.');
   const saved=await api.storedOrbitImageUrls('');
   if(!panel.isConnected)return;
   const permitted=url=>{
     try{const u=new URL(url);return u.protocol==='https:'&&
        u.hostname==='biglwa-instagram-api.leianmulatre-284.workers.dev'&&
        new RegExp('^/media/(orbit|feed-image)/[A-Za-z0-9_-]+/').test(u.pathname);
     }catch{return false}
   };
   const images=[...new Set(Object.values(saved||{}).flat().filter(permitted))];
   // Some older synced records store picture URLs only in Archive, not the Orbit index.
   if(!images.length&&typeof api.loadArchive==='function'){
     let cursor=null;
     for(let page=0;page<5;page++){
       const rows=await api.loadArchive(null,48,cursor);
       for(const entry of rows||[]){
         const urls=[entry.imageUrl,...(entry.imageUrls||[]),...(entry.mediaItems||[]).flatMap(x=>[x?.url,x?.thumbnailUrl])];
         for(const url of urls)if(permitted(url)&&!images.includes(url))images.push(url);
       }
       if(!rows?.hasMore||!rows?.nextCursor)break;
       cursor=rows.nextCursor;
     }
   }
   if(!panel.isConnected)return;
   if(!images.length){
     panel.textContent='No stored Orbit images yet. In Orbit, connect or refresh Instagram/Pinterest and save the media to your account.';
     pickerStatus('You can still upload or drop any JPG, PNG, WebP or GIF into this project.');
     return;
   }
   panel.replaceChildren();
   panel.__imageUrls=images.slice(0,250);
   for(const [index,url] of panel.__imageUrls.entries()){
     const button=document.createElement('button');button.type='button';
     button.dataset.selectOrbitImage=String(index);
     button.title='Add stored Orbit image to project';
     const image=document.createElement('img');image.src=url;image.alt='Saved Orbit photo';image.loading='lazy';
     image.onerror=()=>{button.disabled=true;button.title='Stored copy could not load; resync this image in Orbit';button.classList.add('is-unavailable')};
     button.append(image);panel.append(button);
   }
   pickerStatus('Showing '+panel.__imageUrls.length+' stored account photo(s). Select one to add it to your project.');
 }catch(error){panel.textContent=error?.message||'Could not load saved Orbit photos.';pickerStatus('You can still drag or upload an image directly.')}
}

document.addEventListener('biglwa:module-open',e=>{if(e.detail?.key==='projects'||e.detail?.key==='project')mount()});
document.addEventListener('click',e=>{
 const root=e.target.closest('#lwaProjects');if(!root)return;
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-visualz-mode')){canvasMode=b.dataset.visualzMode==='visualslidez'?'visualslidez':'visualeyez';render();return}
 if(canvasMode!=='visualeyez')return;
 if(b.hasAttribute('data-project-zoom')){
   const action=b.dataset.projectZoom;
   if(action==='fit')setZoom(Math.min(1,Math.min(($('#lwaProjectBoard')?.clientWidth||800)/boardWidth(),($('#lwaProjectBoard')?.clientHeight||600)/boardHeight())));
   else if(action==='reset')setZoom(1);
   else setZoom(zoomLevel+Number(action)*.1);
   return;
 }
 if(b.hasAttribute('data-replace-project-image')){b.closest('[data-card]')?.querySelector('[data-replace-project-file]')?.click();return}
 if(b.hasAttribute('data-import-file')){$('#lwaMilanoteFile')?.click();return}
 if(b.hasAttribute('data-rebuild-import')){
  const owner=uid(),original=board(),item=original?.items?.[0];if(!item?.localImageId||item.reconstructed)return;
  b.disabled=true;setStatus('Reconstructing the saved board image…');
  void (async()=>{const blob=await projectImageStore(owner,item.localImageId);if(!blob||owner!==uid())throw Error('Original image is not available on this device.');const type=blob.type||'image/png',ext=type==='image/jpeg'?'jpg':type.split('/')[1]||'png';const file=new File([blob],item.sourceMeta?.name||original.title+'.'+ext,{type});const restored=await reconstructBoardImage(file,owner);if(!restored){setStatus('No clearly separated board regions detected. The existing image was kept.');return;}const next={id:id(),title:original.title.slice(0,100)+' · rebuilt',sourceUrl:original.sourceUrl||'',...restored};commitImportedBoard(next,owner);setZoom(Math.min(1,($('#lwaProjectBoard')?.clientWidth||800)/boardWidth(),($('#lwaProjectBoard')?.clientHeight||600)/boardHeight()));setStatus('Rebuilt '+next.items.length+' movable regions. Your previous project is unchanged.');})().catch(error=>setStatus(error.message)).finally(()=>{b.disabled=false});return;
 }
 if(b.hasAttribute('data-import-original')&&board()?.originalImageId){const owner=uid(),currentBoard=board();void projectImageStore(owner,currentBoard.originalImageId).then(blob=>{if(!blob||owner!==uid())throw Error('Original export is not on this device.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=currentBoard.originalName||'original.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}).catch(error=>setStatus(error.message));return}
 if(b.hasAttribute('data-import-milanote')){openMilanoteImport();return}
 if(b.hasAttribute('data-open-project-picker')){e.preventDefault();openImagePicker();return}
 if(b.dataset.add){add(b.dataset.add);return}
 if(b.hasAttribute('data-new-board')){const title=prompt('Project title','New project');if(!title?.trim())return;const next={id:id(),title:title.trim(),items:[]};boards.push(next);current=next.id;save();render()}
 if(b.hasAttribute('data-rename')&&board()){const title=prompt('Rename project',board().title);if(title?.trim()){board().title=title.trim();save();render()}}
 if(b.hasAttribute('data-remove-board')&&board()&&confirm('Delete this project and its cards?')){boards=boards.filter(b=>b.id!==current);if(!boards.length)boards=[{id:id(),title:'My first project',items:[]}];current=boards[0].id;save();render()}
 if(b.dataset.delete&&board()){board().items=board().items.filter(i=>i.id!==b.dataset.delete);save();render()}
});
document.addEventListener('change',e=>{
 if(canvasMode!=='visualeyez')return;
 if(e.target.id==='lwaMilanoteFile'){const file=e.target.files?.[0];e.target.value='';if(file){const rebuild=$('#lwaRebuildLayout')?.checked!==false;const menu=$('#lwaImportMenu');if(menu)menu.open=false;importMilanote(file,'',rebuild).catch(error=>setStatus(error.message));}return}
 if(e.target.hasAttribute('data-replace-project-file')){const file=e.target.files?.[0],target=board(),item=target?.items.find(i=>i.id===e.target.dataset.replaceProjectFile),owner=uid();e.target.value='';if(!file||!item||owner==='guest'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return;void (async()=>{const replacement=await localImage(file,owner,0);if(uid()!==owner||!boards.includes(target)||!target.items.includes(item))throw Error('Project changed.');const previous={...item};Object.assign(item,{localImageId:replacement.localImageId,sourceMeta:replacement.sourceMeta,placeholder:false,url:''});try{clearTimeout(saveTimer);localStorage.setItem(key(),JSON.stringify(boards))}catch(error){Object.assign(item,previous);throw error}if(board()===target)render();setStatus('Image replaced · original placement preserved.');})().catch(error=>setStatus(error.message));return}
 if(e.target.id==='lwaProjectChoice'){current=e.target.value;render();return}
 const itemEl=e.target.closest('#lwaProjects [data-card]');if(!itemEl||!board())return;
 const item=board().items.find(i=>i.id===itemEl.dataset.card);if(item&&e.target.dataset.field){
  item[e.target.dataset.field]=e.target.value;save();
  if(e.target.dataset.field==='textKind'){
    [...itemEl.classList].filter(k=>k.startsWith('lwa-note-')).forEach(k=>itemEl.classList.remove(k));
    itemEl.classList.add('lwa-note-'+String(item.textKind||'Normal').toLowerCase().replace(/[^a-z]+/g,'-'));
  }
}
});
document.addEventListener('input',e=>{
 const itemEl=e.target.closest('#lwaProjects [data-card]');if(!itemEl||!board()||!e.target.dataset.field)return;
 const item=board().items.find(i=>i.id===itemEl.dataset.card);if(item){item[e.target.dataset.field]=e.target.value;save()}
});

document.addEventListener('click',async e=>{
 const dialog=e.target.closest('#lwaProjectImagePicker');if(!dialog)return;
 const btn=e.target.closest('button');
 if(btn?.hasAttribute('data-close-project-picker')){dialog.close();return;}
 if(btn?.hasAttribute('data-choose-orbit')){await loadOrbitImagePicker();return;}
 if(btn?.hasAttribute('data-select-orbit-image')){
   const url=$('#lwaProjectOrbitGallery')?.__imageUrls?.[Number(btn.dataset.selectOrbitImage)];
   if(url)try{appendImage(url);setStatus('Added stored Orbit image to project.')}catch(error){pickerStatus(error.message)}
   return;
 }
 if(e.target.closest('#lwaProjectDrop')){$('#lwaProjectFileInput')?.click();return;}
});
document.addEventListener('change',async e=>{
 if(e.target.id!=='lwaProjectFileInput')return;
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 try{await uploadProjectImage(file);setStatus('Image added to your private project on this device.')}
 catch(error){pickerStatus(error.message);}
});
document.addEventListener('dragover',e=>{
 const drop=e.target.closest('#lwaProjectDrop,#lwaProjectBoard');if(!drop)return;
 if(![...e.dataTransfer?.types||[]].includes('Files'))return;
 e.preventDefault();drop.classList.add('is-drag-over');
});
document.addEventListener('dragleave',e=>e.target.closest('#lwaProjectDrop,#lwaProjectBoard')?.classList.remove('is-drag-over'));
document.addEventListener('drop',async e=>{
 const target=e.target.closest('#lwaProjectDrop,#lwaProjectBoard');if(!target)return;
 const file=e.dataTransfer.files[0];
 if(!file)return;e.preventDefault();target.classList.remove('is-drag-over');
 if(!imageType(file)){try{await importMilanote(file)}catch(error){setStatus(error.message);pickerStatus(error.message)}return}
 try{await uploadProjectImage(file);setStatus('Dropped image added to your private project.')}
 catch(error){pickerStatus(error.message);setStatus(error.message);}
});
document.addEventListener('paste',async e=>{
 if(!(e.target.closest?.('#lwaProjects,#lwaProjectBoard,#lwaProjectDrop')||$('#moduleWorkspace:not([hidden])[data-module-key="projects"]'))||!board())return;
 if(e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
 const file=[...e.clipboardData?.files||[]].find(f=>imageType(f));
 if(file){e.preventDefault();try{await uploadProjectImage(file);setStatus('Pasted image added to your private project.')}catch(error){setStatus(error.message)}return}
 let text=String(e.clipboardData?.getData('text/plain')||'').trim();
 text||(text=String(e.clipboardData?.getData('text/html')||'').match(/<img[^>]+src=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g,'&')||'');
 const url=text.match(/https?:\/\/[^\s<>"']+/)?.[0];if(!url)return;
 e.preventDefault();
 if(/\.(?:png|jpe?g|webp|gif)(?:[?#].*)?$/i.test(url))try{appendImage(url);setStatus('Pasted image URL added to your project.')}
 catch(error){setStatus(error.message)}
 else addBoardLink(url).catch(error=>setStatus(error.message));
});
document.addEventListener('pointerdown',e=>{
 const handle=e.target.closest('#lwaProjects [data-drag]');if(!handle||e.target.closest('button'))return;
 const el=handle.closest('[data-card]'),canvas=$('#lwaProjectBoard');if(!canvas)return;
 const rect=$('#lwaProjectPlane').getBoundingClientRect(),r=el.getBoundingClientRect();
 drag={el,id:el.dataset.card,ox:e.clientX-r.left,oy:e.clientY-r.top,rect};handle.setPointerCapture?.(e.pointerId);e.preventDefault();
});
document.addEventListener('pointermove',e=>{
 if(!drag)return;
 const x=Math.max(0,Math.round((e.clientX-drag.rect.left-drag.ox)/zoomLevel)),y=Math.max(0,Math.round((e.clientY-drag.rect.top-drag.oy)/zoomLevel));
 drag.el.style.left=x+'px';drag.el.style.top=y+'px';
});
document.addEventListener('pointerup',()=>{
 if(!drag)return;
 const item=board()?.items.find(i=>i.id===drag.id);
 if(item){item.x=parseInt(drag.el.style.left,10)||0;item.y=parseInt(drag.el.style.top,10)||0;save();setZoom(zoomLevel)}
 drag=null;
});
// A photo sent from the Collective Feed belongs on the current canvas, not in
// the retired biglwaModule_projects list. Persist synchronously across navigation.
function addFeedImage(url,label=''){
 if(!boards.length)load();
 appendImage(url,label);
 clearTimeout(saveTimer);
 localStorage.setItem(key(),JSON.stringify(boards));
 return true;
}
const workshopOwner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&uid()!=='guest'&&uid();
function workshopRows(owner){
 if(!owner||workshopOwner()!==owner)return [];
 let rows=[];try{rows=JSON.parse(localStorage.getItem('biglwaProjectCanvas:v1:'+owner)||'[]')}catch{}
 return Array.isArray(rows)?rows:[];
}
function workshopImages(owner){
 return workshopRows(owner).flatMap(board=>(Array.isArray(board.items)?board.items:[]).filter(item=>item.type==='image'&&(item.localImageId||/^https:\/\//i.test(item.url||''))).map(item=>({projectId:String(board.id),id:String(item.id),project:String(board.title||'Project'),name:String(item.text||item.sourceMeta?.name||'Image'),local:!!item.localImageId}))).slice(0,60);
}
async function workshopImage(owner,projectId,itemId){
 const item=workshopRows(owner).find(b=>String(b.id)===projectId)?.items?.find(i=>String(i.id)===itemId&&i.type==='image');
 if(!item)return null;
 if(item.localImageId){const blob=await projectImageStore(owner,item.localImageId);return workshopOwner()===owner&&blob instanceof Blob&&/^image\/(jpeg|png|webp|gif|avif)$/.test(blob.type)?{blob}:null;}
 try{const url=new URL(item.url);return url.protocol==='https:'&&!url.username&&!url.password?{url:url.href}:null}catch{return null}
}
function workshopOpenProject(owner,projectId){
 if(!workshopRows(owner).some(b=>String(b.id)===projectId))return false;
 current=projectId;canvasMode='visualeyez';window.openBIGLWAModule?.('projects');return true;
}
window.__biglwaProjectCanvas={mount,openImagePicker,loadOrbitImagePicker,addFeedImage,workshopImages,workshopImage,workshopOpenProject};
 // Deep links and lazy script loading can fire biglwa:module-open before this script is ready.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{
   if(document.querySelector('#moduleWorkspace:not([hidden])[data-module-key="projects"]'))mount();
 },{once:true});
 else if(document.querySelector('#moduleWorkspace:not([hidden])[data-module-key="projects"]'))mount();
const css=document.createElement('style');css.textContent=`
#lwaProjects{font-family:system-ui,sans-serif;color:#302b28}
.visualz-tabs{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 10px 0 0;min-width:0}
.visualz-tabs>button{font:400 19px "CS Bergamot Stitched",Georgia,serif!important;border:1px solid #c3a89b;border-radius:9px;padding:7px 12px;background:#fffaf0;white-space:nowrap}
.visualz-tabs>button.active{background:#6d3d57!important;color:white!important}
.visualz-top-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 12px}.visualz-top-row #lwaProjectStatus{margin-left:auto;text-align:right;font:500 11px/1.4 system-ui;color:#756d66}.visualz-tabs [data-visualz-share-slot]{display:flex;align-items:center;flex:1;justify-content:flex-end}
.lwa-project-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:4px 0 6px}
.lwa-project-heading{margin:0 0 18px;padding-bottom:14px;border-bottom:1px solid #d4b8b3}
.lwa-project-heading h1{font:400 clamp(34px,6vw,66px)/.95 "CS Bergamot Stitched",Georgia,serif!important;letter-spacing:-.04em!important}
.lwa-project-heading p{max-width:700px;margin:12px 0 0;font-size:13px;line-height:1.6;color:#6e655f}


.lwa-project-controls,.lwa-project-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}.lwa-project-controls{flex:1 1 560px}.lwa-project-zoom{margin-left:auto}
#lwaProjects button,#lwaProjects select{cursor:pointer;border:1px solid #d9ccc1;border-radius:10px;padding:10px 12px;background:#fff9f1;color:#302b28;font:600 12px system-ui}
#lwaProjects button:hover{background:#f5dfc9}.lwa-project-tools{padding:12px 0}.lwa-project-tools span{margin-left:auto;font-size:11px;color:#756d66}
.lwa-project-board{position:relative;overflow:auto;height:min(72vh,760px);min-height:420px;min-width:100%;border:1px solid #ded2c4;border-radius:18px;background-color:#f4eee4;background-image:radial-gradient(#cbbeb0 1px,transparent 1px);background-size:22px 22px}
.lwa-project-space{position:relative;min-width:0;min-height:0}
.lwa-project-plane{position:absolute;top:0;left:0;width:1850px;height:1300px;transform-origin:0 0}
.lwa-project-zoom{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.lwa-project-zoom output{min-width:46px;text-align:center;font:700 12px system-ui}
#lwaProjects .lwa-project-zoom button{padding:8px 11px;min-width:37px}
#lwaProjects .lwa-project-zoom button:disabled{opacity:.45;cursor:not-allowed}
.lwa-project-guide{position:absolute;top:12px;left:16px;color:#897c6d;font-size:12px;pointer-events:none}
.lwa-project-item{position:absolute;width:240px;min-height:120px;box-sizing:border-box;padding:0 12px 12px;background:#fffaf0;border:1px solid #dfd2c2;border-radius:12px;box-shadow:0 10px 24px #392b221f;overflow:hidden}
.lwa-project-item.note{background:#ffeda1}.lwa-project-item.tasks{background:#e4f1e8}.lwa-project-item.link{background:#e7ebfc}
.lwa-project-item header{display:flex;justify-content:space-between;align-items:center;cursor:grab;touch-action:none;font-size:11px;text-transform:capitalize;font-weight:700;padding:5px 0}
.lwa-project-item header button{border:0!important;padding:3px 8px!important;background:transparent!important;font-size:19px!important}
.lwa-project-item textarea{display:block;min-height:90px;width:100%;resize:vertical;border:0;outline:0;background:transparent;font:13px/1.5 system-ui;color:#292522;box-sizing:border-box}
.lwa-project-item input{display:block;max-width:100%;box-sizing:border-box;margin:7px 0;padding:8px;border:1px solid #d9ccc1;border-radius:6px}
.lwa-project-item img{width:100%;max-height:250px;object-fit:cover;border-radius:8px}
.lwa-project-item a{font-size:12px}.lwa-project-item small{font-size:10px}
.lwa-project-board:focus{outline:2px solid #bd4968;outline-offset:-2px}.lwa-project-item.board{background:#efe2f4}.lwa-project-item.board img{max-height:150px}.lwa-project-item.board strong{display:block;margin:5px 0;font:700 13px/1.35 system-ui}.lwa-project-item.board small{display:block;color:#6e655f;line-height:1.35}
.lwa-project-foot{font-size:12px;color:#7c7167;padding:12px 0}
#lwaProjectImagePicker{border:1px solid #cfc0b2;border-radius:18px;max-width:min(580px,92vw);
 width:92vw;max-height:85vh;padding:20px;background:#fffaf2;color:#352923;box-shadow:0 22px 80px #0007}
#lwaProjectImagePicker::backdrop{background:#14100cb0}
.lwa-project-picker-head{display:flex;justify-content:space-between;align-items:center;gap:12px}
.lwa-project-picker-head h3{font:400 29px "CS Bergamot Stitched",Georgia,serif!important;margin:0}
.lwa-project-picker-actions{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}
.lwa-project-file-label{display:inline-flex;align-items:center;padding:10px 12px;border:1px solid #d9ccc1;border-radius:10px;background:#fff1de;font:700 12px system-ui;cursor:pointer}
.lwa-project-drop{display:grid;place-items:center;min-height:125px;padding:15px;border:2px dashed #b5a69a;border-radius:12px;text-align:center;font:600 13px/1.5 system-ui;cursor:pointer}
.lwa-project-drop.is-drag-over,#lwaProjectBoard.is-drag-over{border-color:#bd4968;background:#fce6e9}
.lwa-project-orbit-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(95px,1fr));gap:8px;max-height:290px;overflow:auto;margin:15px 0}
.lwa-project-orbit-gallery[hidden]{display:none}
.lwa-project-orbit-gallery button{height:104px!important;padding:0!important;overflow:hidden}
.lwa-project-orbit-gallery img{width:100%;height:100%;object-fit:cover}
.lwa-project-picker-status{font:600 11px/1.5 system-ui;color:#79675c}

`;css.textContent+=`
 #lwaProjects .lwa-project-item.note .lwa-note-text-kind{display:flex;gap:6px;align-items:center;justify-content:space-between;padding:4px 7px;font:600 10px/1.3 system-ui;color:#684a54}
 #lwaProjects .lwa-project-item.note .lwa-note-text-kind select{max-width:140px;min-width:90px;border:1px solid #cbb7ad;border-radius:5px;background:#fff8f0;font:600 10px system-ui;color:#372a35}
 #lwaProjects .lwa-project-item.lwa-note-scene-heading textarea,#lwaProjects .lwa-project-item.lwa-note-transition textarea,#lwaProjects .lwa-project-item.lwa-note-character textarea{text-transform:uppercase;font-family:ui-monospace,monospace;letter-spacing:.02em}
 #lwaProjects .lwa-project-item.lwa-note-dialogue textarea,#lwaProjects .lwa-project-item.lwa-note-parenthetical textarea{font-family:ui-monospace,monospace;text-align:center;padding-left:14%;padding-right:14%}
 #lwaProjects .lwa-project-item.lwa-note-action textarea,#lwaProjects .lwa-project-item.lwa-note-shot textarea{font-family:ui-monospace,monospace}
`;
css.textContent+=`

.lwa-import-menu{position:relative;z-index:12}.lwa-import-menu>summary{cursor:pointer;list-style:none;padding:10px 12px;background:#fff9f1;color:#302b28;border:1px solid #d9ccc1;border-radius:10px;font:600 12px system-ui}.lwa-import-menu>summary::-webkit-details-marker{display:none}
.lwa-import-panel{position:absolute;top:calc(100% + 5px);left:0;width:min(340px,80vw);max-height:65vh;overflow:auto;box-sizing:border-box;padding:12px;background:#fffaf2;color:#38282a;border:1px solid #c3a89b;border-radius:10px;box-shadow:0 10px 30px #0003;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lwa-import-option,.lwa-import-panel small{width:100%;font:12px/1.4 system-ui}.lwa-import-option{display:flex;align-items:center;gap:7px}
#lwaImportLinkPanel{width:100%;font:12px/1.5 system-ui;border-top:1px solid #c3a89b;padding-top:8px}
#lwaImportLinkPanel[hidden]{display:none!important}
#lwaImportLinkPanel header{display:flex;align-items:center;justify-content:space-between}#lwaImportLinkPanel h3{font:700 16px Georgia,serif;margin:0}
#lwaImportLinkPanel label{display:grid;gap:4px;margin:8px 0}#lwaImportLinkPanel input,#lwaImportLinkPanel textarea{font:16px system-ui;padding:8px;border:1px solid #c9b5a7;border-radius:4px;box-sizing:border-box;width:100%}
#lwaMilanotePreview{margin:8px 0;overflow-wrap:anywhere}
#lwaProjects .lwa-reconstructed-region{min-height:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:visible;cursor:grab}
#lwaProjects .lwa-reconstructed-region img{width:100%;height:100%;max-height:none;object-fit:contain;border-radius:0;display:block;pointer-events:none}
#lwaProjects .lwa-reconstructed-region header{position:absolute;z-index:1;left:0;top:0;width:100%;height:100%;padding:0;opacity:0;background:transparent}
#lwaProjects .lwa-reconstructed-region header span{opacity:0}
#lwaProjects .lwa-reconstructed-region header button{position:absolute;right:0;top:0;background:#fffaf2!important;line-height:1}
#lwaProjects .lwa-reconstructed-region:hover header,#lwaProjects .lwa-reconstructed-region:focus-within header{opacity:1;outline:1px dashed #a78686}

#lwaProjects .lwa-project-item [data-replace-project-image]{font:600 11px system-ui;max-width:100%;margin:3px 0}
#lwaProjects .lwa-project-item img[data-project-image]{object-fit:contain;max-width:100%}
#lwaProjects .lwa-project-item[data-card] textarea{max-width:100%;box-sizing:border-box}
@media(max-width:700px){#lwaProjects .lwa-import-panel{position:fixed;left:8px;right:8px;top:20vh;width:auto;max-height:70vh}}
`;document.head.append(css);
})();