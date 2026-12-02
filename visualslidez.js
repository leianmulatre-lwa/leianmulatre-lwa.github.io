/* BIG LWA visualslidez · independently stored from original visualeyez boards.
   PowerPoint import preserves full source; browser scene preview is best effort. */
(()=>{'use strict';
if(window.BigLWAVisualSlidez)return;
const colors=['#c35665','#e69250','#ddb43e','#5a9675','#4f90bd','#966cb6'];
const key=()=> 'biglwaVisualSlidez:v1:'+String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'guest').replace(/[^A-Za-z0-9_-]/g,'');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const make=()=>({title:'New slide',body:'',notes:''});
let slides=[],selected=0,root=null,busy=false,sourcePptx=null,sourceMeta=null,userTouched=false,mountedKey='';
function save(){
 userTouched=true;
 if(sourcePptx||slides.some(x=>x.imported||x.artwork)){
   // Save original OOXML and rich scene in IndexedDB, not quota-limited localStorage.
   const storageKey=key(),snapshot=JSON.parse(JSON.stringify(slides)),binary=sourcePptx,meta=sourceMeta;
   dependency('/visualslidez-pptx-import.js?v=20261026-package-1&fileimport=20261201-1',()=>!!window.BigLWAVisualPptx).then(()=>window.BigLWAVisualPptx.persist(storageKey,snapshot,binary,meta)).catch(()=>say('Storage unavailable. Download Backup before leaving.'));
   try{localStorage.setItem(storageKey,JSON.stringify({imported:true,total:slides.length}))}catch{}
 }else try{localStorage.setItem(key(),JSON.stringify({slides}))}catch{say('Browser storage full. Export a backup.')}
}
function say(msg){const el=root?.querySelector('[data-status]');if(el)el.textContent=msg}
function draw(){
 if(!root?.isConnected)return;
 const current=slides[selected],edge=colors[selected%colors.length],imported=Boolean(current.imported&&current.scene);
 const types=['Normal','Title','Scene heading','Action','Character','Dialogue','Parenthetical','Transition','Shot'];
 const type=(current.textKind||'Normal');
 const typeSelect='<label class="vs-format-label">Text format <select data-text-kind aria-label="Text format">'+types.map(v=>'<option'+(v===type?' selected':'')+'>'+v+'</option>').join('')+'</select></label>';
 const content=imported?'<div class="vs-original-stage" data-imported-preview></div>':
  '<div class="vs-stitch vs-format-'+esc(type.toLowerCase().replace(/[^a-z]+/g,'-'))+'"><input data-title aria-label="Slide title" maxlength="300" value="'+esc(current.title)+'">'+typeSelect+'<textarea data-body aria-label="Slide contents" maxlength="6000">'+esc(current.body)+'</textarea><small>'+(selected+1)+' / '+slides.length+'</small></div>';
 const controls=sourcePptx?'<button data-original type="button">Original PPTX</button><button data-details type="button">Metadata</button>':'';
 const visualNote=imported?'<p class="vs-import-explainer">Visual preview of imported slide; pictures, positioned text and available font styles are retained. The exact original deck (including unsupported effects) can be downloaded above.</p><button data-plain-copy>Create editable text copy</button>':'';

 let driveHref='https://drive.google.com/';
 try{
   const saved=window.BigLWAOrbitAccountLinks?.get?.()?.drive;
   const u=new URL(saved);
   if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      (u.hostname==='drive.google.com'||u.hostname.endsWith('.drive.google.com')))driveHref=u.href;
 }catch{}
 
 root.innerHTML='<div class="vs-nav-row"><nav class="visualz-tabs" aria-label="Visualz workspaces"><button type="button" data-visualz-mode="visualeyez" aria-pressed="false">visual·eyez</button><button type="button" data-visualz-mode="visualslidez" class="active" aria-pressed="true">visual·slidez</button></nav><small class="vs-private-label">Private slide drafts · backup and export to move devices</small></div><header class="vs-toolbar"><div class="vs-buttons"><button data-new>+ New slide</button><button data-remove>Delete slide</button><button data-backup>Backup</button><button type="button" data-import-open>Import file</button><input type="file" data-import accept=".json,.pptx,.png,.jpg,.jpeg,.webp,.gif" hidden><button data-pptx>Export PowerPoint</button><button data-sqwibblr type="button" title="Draw, add images and personal stickers to this slide">✎ sqwibblR · draw / stickers</button><button data-save-slide type="button">Save slide PNG</button>'+(current.artwork?'<button data-reset-slide-art type="button">Restore source slide</button>':'')+''+controls+'<a data-drive-link target=\"_blank\" rel=\"noopener noreferrer\" href=\"'+esc(driveHref)+'\">Open Drive ↗</a></div></header>'+
 '<div class="vs-layout"><nav class="vs-pages" aria-label="Slides">'+slides.map((v,i)=>'<button class="'+(i===selected?'active':'')+'" data-select="'+i+'" style="--rainbow:'+colors[i%colors.length]+'"><span>Slide '+(i+1)+'</span><strong>'+esc(v.title||'Untitled')+'</strong></button>').join('')+'</nav>'+
 '<div class="vs-editor"><div class="vs-slide" style="--rainbow:'+edge+'">'+content+'</div>'+visualNote+'<div data-details-host></div><label class="vs-notes">Speaker notes<textarea data-notes maxlength="3000" rows="2">'+esc(current.notes||'')+'</textarea></label><div class="vs-bottom"><button data-prev>← Previous</button><span>'+(selected+1)+' / '+slides.length+'</span><button data-next>Next →</button></div><p data-status role="status">Private drafts in this browser. Export a backup to move devices.</p></div></div>';
  if(imported)window.BigLWAVisualPptx?.paint(current,root.querySelector('[data-imported-preview]'));
  if(current.artwork&&/^data:image\/png;base64,/.test(current.artwork)){const stage=root.querySelector('.vs-slide');const image=document.createElement('img');image.src=current.artwork;image.alt='Slide artwork';image.style.cssText='width:100%;height:100%;object-fit:contain;display:block';stage.replaceChildren(image);}
  document.dispatchEvent(new CustomEvent('biglwa:visualz-toolbar-ready'));
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000)}
const pendingLibraries=new Map();function dependency(url,test){if(test())return Promise.resolve();if(pendingLibraries.has(url))return pendingLibraries.get(url);const promise=new Promise((ok,bad)=>{const s=document.createElement('script');const finish=error=>{clearTimeout(timer);if(error){s.remove();bad(error)}else ok()};const timer=setTimeout(()=>finish(Error('Import library timed out. Retry when online.')),15000);s.src=url;s.onload=()=>finish(test()?null:Error('Import library unavailable'));s.onerror=()=>finish(Error('Import library download failed. Retry when online.'));document.head.append(s)}).finally(()=>pendingLibraries.delete(url));pendingLibraries.set(url,promise);return promise}
async function writePptx(){
 if(sourcePptx&&slides.every(x=>x.imported&&!x.artwork)){
   download(new Blob([sourcePptx],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}),(sourceMeta?.fileName||'imported.pptx').replace(/\.pptx$/i,'')+'-preserved.pptx');
   say('Exported unchanged original PowerPoint. Notes edited here need a Backup to retain edits.');
   return;
 }
 await dependency('https://cdn.jsdelivr.net/gh/gitbrent/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',()=>typeof window.pptxgen==='function');
 const pptx=new window.pptxgen();pptx.layout='LAYOUT_WIDE';pptx.author='BIG LWA';pptx.title='visualslidez';
 for(let i=0;i<slides.length;i++){
  const slide=pptx.addSlide(),color=colors[i%colors.length].slice(1),value=slides[i];slide.background={color:'FFFAEF'};
  slide.addShape(pptx.ShapeType.rect,{x:.28,y:.28,w:12.77,h:6.93,line:{color,width:6},fill:{color:'FFFAEF'}});
  slide.addShape(pptx.ShapeType.rect,{x:.46,y:.46,w:12.4,h:6.5,line:{color,width:1,dashType:'dash'},fill:{color:'FFFAEF',transparency:100}});
  if(value.artwork&&/^data:image\/png;base64,/.test(value.artwork)){slide.addImage({data:value.artwork,x:0,y:0,w:13.3333,h:7.5});}
  else if(value.imported&&value.scene){
     slide.background={color:(value.scene.background||'#ffffff').replace('#','')};
     for(const obj of value.scene.items||[]){
       const pos={x:(obj.x||0)*.13333,y:(obj.y||0)*.075,w:Math.max(.04,(obj.w||0)*.13333),h:Math.max(.04,(obj.h||0)*.075)};
       if(obj.kind==='image'&&obj.src){try{slide.addImage({data:obj.src,...pos})}catch{}}
       if(obj.kind==='text'){
         const run=obj.paragraphs?.flatMap(x=>x.runs||[]).find(x=>x.text);
         slide.addText(obj.text||'',{...pos,margin:0,fontFace:run?.font||'Georgia',fontSize:run?.size||18,color:(run?.color||'#372831').replace('#',''),bold:!!run?.bold,italic:!!run?.italic,fit:'shrink'});
       }
       if(obj.kind==='shape')slide.addShape(obj.geometry==='ellipse'?pptx.ShapeType.ellipse:pptx.ShapeType.rect,{...pos,line:{color:(obj.line||'#ffffff').replace('#',''),transparency:obj.line?0:100},fill:{color:(obj.fill||'#ffffff').replace('#',''),transparency:obj.fill?0:100}});
     }
  }else{
   slide.addText(value.title,{x:.92,y:1.05,w:11.4,h:1.25,fontFace:'Georgia',fontSize:35,bold:true,color:'372831'});
   slide.addText(value.body,{x:.92,y:2.4,w:11.4,h:3.9,fontFace:'Georgia',fontSize:20,color:'372831',valign:'top'});
  }
  if(value.notes&&typeof slide.addNotes==='function')slide.addNotes(value.notes);
 }
 await pptx.writeFile({fileName:'visualslidez.pptx'});
}
async function importSlides(file){
 if(file.size>25*1024*1024)throw Error('Presentation limit is 25 MB');
 if(/\.json$/i.test(file.name)){
   const backup=JSON.parse(await file.text());
   if(backup.type!=='BIGLWA.visualslidez'||!Array.isArray(backup.slides))throw Error('Invalid backup');
   return {slides:backup.slides.slice(0,120),binary:null,metadata:backup.metadata||null};
 }
 if(/\.(png|jpe?g|webp|gif)$/i.test(file.name)||/^image\/(png|jpeg|webp|gif)$/.test(file.type)){
 const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1280,720);const ratio=Math.min(1280/image.naturalWidth,720/image.naturalHeight),w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;ctx.drawImage(image,(1280-w)/2,(720-h)/2,w,h);return {slides:[{title:file.name.replace(/\.[^.]+$/,''),body:'',notes:'',artwork:canvas.toDataURL('image/png')}],append:true};}finally{URL.revokeObjectURL(url)}
 }
 if(!/\.pptx$/i.test(file.name))throw Error('Choose .pptx, VisualSlidez .json, PNG, JPG, WebP or GIF.');
 await dependency('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',()=>!!window.JSZip);
 await dependency('/visualslidez-pptx-import.js?v=20261026-package-1&fileimport=20261201-1',()=>!!window.BigLWAVisualPptx);
 return window.BigLWAVisualPptx.load(file,window.JSZip);
}
async function slideCanvas(value){
 const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');
 const image=async(src,x,y,w,h)=>{if(!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(src||''))return;const im=new Image();im.src=src;await im.decode();g.drawImage(im,x,y,w,h)};
 const wrapped=(text,x,y,w,step,max)=>{let line='',n=0;for(const word of String(text||'').split(/\s+/)){const next=line?line+' '+word:word;if(g.measureText(next).width>w&&line){g.fillText(line,x,y+n*step,w);if(++n>=max)return;line=word}else line=next}if(line&&n<max)g.fillText(line,x,y+n*step,w)};
 if(value.artwork){await image(value.artwork,0,0,1280,720);return c}
 g.fillStyle=value.scene?.background||'#fffaf4';g.fillRect(0,0,1280,720);
 if(value.imported&&value.scene){for(const obj of value.scene.items||[]){const x=(obj.x||0)*12.8,y=(obj.y||0)*7.2,w=(obj.w||0)*12.8,h=(obj.h||0)*7.2;
  if(obj.kind==='image'){await image(obj.src,x,y,w,h);continue}
  if(obj.fill){g.fillStyle=obj.fill;g.fillRect(x,y,w,h)}if(obj.line){g.strokeStyle=obj.line;g.strokeRect(x,y,w,h)}
  if(obj.kind==='text'){const run=obj.paragraphs?.flatMap(p=>p.runs||[]).find(r=>r.text)||{};const size=Math.min(65,Math.max(12,(run.size||18)*1.3));g.fillStyle=run.color||'#372831';g.font=(run.bold?'bold ':'')+size+'px Georgia';wrapped(obj.text||obj.paragraphs?.map(p=>p.runs?.map(r=>r.text).join('')).join(' '),x+4,y+size,w-8,size*1.2,Math.max(1,Math.floor(h/(size*1.2))));}
 }}else{g.strokeStyle=colors[selected%colors.length];g.lineWidth=12;g.strokeRect(14,14,1252,692);g.setLineDash([8,7]);g.lineWidth=3;g.strokeRect(32,32,1216,656);g.setLineDash([]);g.fillStyle='#362832';g.font='bold 54px Georgia';wrapped(value.title,80,110,1120,61,3);g.font='32px Georgia';wrapped(value.body,80,270,1120,43,9)}
 return c
}
const png=c=>new Promise((ok,bad)=>c.toBlob(b=>b?ok(b):bad(Error('Slide export failed')),'image/png'));
async function editSlide(){
 const value=slides[selected],account=key(),number=selected+1;
 const blob=await png(await slideCanvas(value));
 if(account!==key()||slides[selected]!==value)return;
 const dialog=document.createElement('dialog');dialog.style.cssText='width:min(1200px,96vw);height:min(820px,90vh);padding:8px;background:#d9dfcf;border:2px solid #53685b';const close=document.createElement('button');close.textContent='Close without applying';close.onclick=()=>dialog.close();
 const frame=document.createElement('iframe');frame.title='sqwibblR slide '+number;frame.style.cssText='width:100%;height:calc(100% - 36px);border:0';frame.src='/tools/image-desk.html?slide=1&creative=20261129-1';
 dialog.append(close,frame);document.body.append(dialog);
 const listener=async e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='BIGLWA_SLIDE_ARTWORK'||!(e.data.blob instanceof Blob)||account!==key()||!slides.includes(value))return;
  if(e.data.blob.size>8*1024*1024){say('Slide artwork exceeds 8 MB. Export it from sqwibblR instead.');return}
  const reader=new FileReader();reader.onload=()=>{if(account!==key()||!slides.includes(value))return;value.artwork=reader.result;save();dialog.close();draw();say('Slide artwork applied. Original text/PowerPoint source remains in Backup.');};reader.readAsDataURL(e.data.blob);
 };
 window.addEventListener('message',listener);dialog.addEventListener('close',()=>{window.removeEventListener('message',listener);dialog.remove()},{once:true});
 frame.onload=()=>frame.contentWindow.postMessage({type:'BIGLWA_IMAGE_DESK_IMPORT',slideBase:true,file:new File([blob],'Slide '+number+'.png',{type:'image/png'})},location.origin);dialog.showModal()
}
async function importFile(file){
 if(!file||busy)return;
 const isImage=/\.(png|jpe?g|webp|gif)$/i.test(file.name)||/^image\/(png|jpeg|webp|gif)$/.test(file.type);
 if(!isImage&&!confirm('Replace the current slide deck? Download a backup first if needed.'))return;
 const account=key(),host=root;busy=true;userTouched=true;say('Reading '+file.name+'…');try{const loaded=await importSlides(file);if(account!==key()||root!==host||!host?.isConnected)throw Error('Workspace changed; import cancelled.');if(!loaded.slides?.length)throw Error('No slides found');if(loaded.append){if(slides.length>=120)throw Error('Maximum 120 slides');slides.push(...loaded.slides);selected=slides.length-1;save();draw();say('Image imported as a new slide.');return;}slides=loaded.slides.map(x=>({...x,title:String(x.title||'').slice(0,300),body:String(x.body||'').slice(0,6000),notes:String(x.notes||'').slice(0,3000)}));sourcePptx=loaded.binary||null;sourceMeta=loaded.metadata||null;selected=0;save();draw();say('Presentation imported. Original PowerPoint retained when available.')}catch(e){say(e.message)}finally{busy=false}
}
function mount(host){
 if(!host)return;const nextKey=key();if(root===host&&mountedKey===nextKey&&host.dataset.bound==='1')return;root=host;mountedKey=nextKey;sourcePptx=null;sourceMeta=null;userTouched=false;let saved;
 try{saved=JSON.parse(localStorage.getItem(key())||'null')}catch{}
 slides=Array.isArray(saved?.slides)?saved.slides.slice(0,120).map(v=>({title:String(v.title||'').slice(0,300),body:String(v.body||'').slice(0,6000),notes:String(v.notes||'').slice(0,3000)})):[];
 if(!slides.length)slides=[{title:'Your opening slide',body:'Your story starts here.',notes:''}];
 selected=Math.min(selected,slides.length-1);draw();
 dependency('/visualslidez-pptx-import.js?v=20261026-package-1&fileimport=20261201-1',()=>!!window.BigLWAVisualPptx)
  .then(()=>saved?.imported?window.BigLWAVisualPptx.restore(nextKey):null)
  .then(saved=>{if(!saved?.slides?.length||userTouched||!root?.isConnected||root!==host||key()!==nextKey)return;
     slides=saved.slides.slice(0,120);sourcePptx=saved.binary||null;sourceMeta=saved.metadata||null;
     selected=0;draw();
  }).catch(()=>{});

 if(host.dataset.bound==='1')return;host.dataset.bound='1';
 host.addEventListener('input',e=>{const slide=slides[selected];if(e.target.matches('[data-title]'))slide.title=e.target.value.slice(0,300);else if(e.target.matches('[data-body]'))slide.body=e.target.value.slice(0,6000);else if(e.target.matches('[data-notes]'))slide.notes=e.target.value.slice(0,3000);else return;save();const l=host.querySelector('[data-select="'+selected+'"] strong');if(l)l.textContent=slide.title;});
 host.addEventListener('change',e=>{if(!e.target.matches('[data-text-kind]'))return;
  slides[selected].textKind=e.target.value;save();draw();
 });
 host.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||busy)return;try{
  if(b.hasAttribute('data-import-open')){host.querySelector('[data-import]')?.click();return;}
  else if(b.hasAttribute('data-new')){if(slides.length>=120)throw Error('Maximum 120 slides');slides.push(make());selected=slides.length-1;save();draw()}
  else if(b.hasAttribute('data-remove')){if(slides.length>1&&confirm('Delete this slide?')){slides.splice(selected,1);selected=Math.min(selected,slides.length-1);save();draw()}}
  else if(b.hasAttribute('data-select')){selected=Number(b.dataset.select);draw()}
  else if(b.hasAttribute('data-prev')){selected=Math.max(0,selected-1);draw()}
  else if(b.hasAttribute('data-next')){selected=Math.min(slides.length-1,selected+1);draw()}
  else if(b.hasAttribute('data-backup'))download(new Blob([JSON.stringify({type:'BIGLWA.visualslidez',slides,metadata:sourceMeta},null,2)],{type:'application/json'}),'visualslidez.json');
  else if(b.hasAttribute('data-original')){
   if(!sourcePptx)throw Error('No source PowerPoint available');
   download(new Blob([sourcePptx],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}),sourceMeta?.fileName||'original.pptx');
  }
  else if(b.hasAttribute('data-details')){
   const host=root.querySelector('[data-details-host]');
   if(host.hasChildNodes()){host.replaceChildren();return;}
   const dl=document.createElement('dl');dl.className='vs-meta-panel';
   for(const [k,v] of Object.entries(sourceMeta||{})){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=String(v);dl.append(dt,dd);}
   host.append(dl);
  }
  else if(b.hasAttribute('data-plain-copy')){
   if(!confirm('Convert a COPY to editable text? This new slide will not retain the imported artwork. Original PPTX remains available.'))return;
   slides.splice(selected+1,0,{title:slides[selected].title,body:slides[selected].body,notes:slides[selected].notes});
   selected++;save();draw();
  }
  else if(b.hasAttribute('data-reset-slide-art')){if(confirm('Remove applied artwork from this slide? Export a PNG first if needed.')){delete slides[selected].artwork;save();draw()}}
  else if(b.hasAttribute('data-sqwibblr')){busy=true;await editSlide()}
  else if(b.hasAttribute('data-save-slide')){busy=true;download(await png(await slideCanvas(slides[selected])),'slide-'+(selected+1)+'.png');say('Slide PNG downloaded.')}
  else if(b.hasAttribute('data-pptx')){busy=true;say('Exporting .pptx…');await writePptx();say('Exported .pptx, importable by PowerPoint, Canva and Google Slides.');}
 }catch(err){say(err.message||'Action failed')}finally{busy=false}});
 host.addEventListener('change',e=>{if(!e.target.matches('[data-import]'))return;const file=e.target.files?.[0];e.target.value='';if(file)void importFile(file)});
 host.addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files'))e.preventDefault()});
 host.addEventListener('drop',e=>{const file=e.dataTransfer?.files?.[0];if(!file)return;e.preventDefault();void importFile(file)});

}
window.BigLWAVisualSlidez={mount,importFile};
const styles=document.createElement('style');styles.textContent=[
 '#lwaVisualSlides{font:500 13px system-ui;color:#38292c}',
 '#lwaVisualSlides .vs-toolbar,#lwaVisualSlides .vs-buttons,#lwaVisualSlides .vs-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
 '#lwaVisualSlides .vs-nav-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 8px}#lwaVisualSlides .vs-private-label{font:500 11px/1.4 system-ui;color:#78656c;text-align:right;margin-left:auto}#lwaVisualSlides .vs-toolbar{padding:6px 0 11px;justify-content:flex-end!important}#lwaVisualSlides .vs-toolbar .vs-buttons{justify-content:flex-end!important}',
 '#lwaVisualSlides button,#lwaVisualSlides .vs-buttons label,#lwaVisualSlides .vs-buttons a{display:inline-flex;cursor:pointer;border:1px solid #c9ad9f;border-radius:8px;background:#fff8f0;padding:8px 11px;font:700 11px system-ui;text-decoration:none;color:#362832}',
 '#lwaVisualSlides .vs-layout{display:grid;grid-template-columns:145px minmax(0,1fr);gap:14px}',
 '#lwaVisualSlides .vs-pages{display:flex;flex-direction:column;gap:8px;overflow:auto;max-height:600px}',
 '#lwaVisualSlides .vs-pages button{display:grid;text-align:left;gap:6px;min-height:73px;border-left:6px solid var(--rainbow)}',
 '#lwaVisualSlides .vs-pages button.active{outline:2px solid #674159;outline-offset:-2px}',
 '#lwaVisualSlides .vs-pages button{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;box-sizing:border-box;min-width:0;max-width:100%;width:100%;height:76px;min-height:76px;max-height:76px;overflow:hidden;gap:4px;white-space:normal}#lwaVisualSlides .vs-pages button>span{display:block;font:700 12px/1.2 system-ui}#lwaVisualSlides .vs-pages strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;max-width:100%;max-height:2.7em;font:650 13px/1.35 Georgia,serif;overflow-wrap:anywhere;white-space:normal}',
 '#lwaVisualSlides .vs-editor{min-width:0}#lwaVisualSlides .vs-slide{width:100%;box-sizing:border-box;aspect-ratio:16/9;border:12px solid var(--rainbow);border-radius:13px;padding:11px;background:#fff3e5}',
 '#lwaVisualSlides .vs-stitch{position:relative;height:100%;box-sizing:border-box;border:3px dashed var(--rainbow);padding:clamp(12px,3vw,43px);display:flex;flex-direction:column;gap:9px;background:#fffaf4}',
 '#lwaVisualSlides .vs-stitch input,#lwaVisualSlides .vs-stitch textarea{width:100%;box-sizing:border-box;border:0;outline:0;background:transparent;resize:none;color:#362832}',
 '#lwaVisualSlides .vs-stitch input{font:700 clamp(20px,3.7vw,48px) Georgia,serif}#lwaVisualSlides .vs-stitch textarea{flex:1;min-height:0;font:clamp(12px,1.8vw,23px)/1.4 Georgia,serif}',
 '#lwaVisualSlides .vs-format-label{font:600 11px/1.4 system-ui;display:flex;gap:9px;align-items:center}#lwaVisualSlides .vs-format-label select{border:1px solid #bfa6a0;background:#fff8ee;border-radius:5px;padding:4px}',
 '#lwaVisualSlides .vs-format-scene-heading textarea,#lwaVisualSlides .vs-format-transition textarea,#lwaVisualSlides .vs-format-character textarea{font-family:monospace;text-transform:uppercase}',
 '#lwaVisualSlides .vs-format-dialogue textarea,#lwaVisualSlides .vs-format-parenthetical textarea{font-family:monospace;padding:0 13%}',
 '#lwaVisualSlides .vs-import-explainer{font:500 11px/1.5 system-ui;color:#6d515b}#lwaVisualSlides .vs-meta-panel{display:grid;gap:4px;padding:9px;border:1px solid #d6afa7;background:#fff9ef}',

 '#lwaVisualSlides .vs-stitch small{position:absolute;right:12px;bottom:7px;font:700 10px monospace;color:var(--rainbow)}',
 '#lwaVisualSlides .vs-notes{display:grid;gap:5px;margin:12px 0;font:700 11px system-ui}#lwaVisualSlides .vs-notes textarea{padding:8px;border-radius:7px;border:1px solid #d0b8a7;background:#fffcf5}',
 '#lwaVisualSlides .vs-bottom{margin:8px 0 11px}#lwaVisualSlides [data-status]{font:600 11px system-ui;color:#78636a}',
 '@media(max-width:690px){#lwaVisualSlides .vs-layout{grid-template-columns:1fr}#lwaVisualSlides .vs-pages{flex-direction:row;max-height:100px}#lwaVisualSlides .vs-pages button{min-width:118px}#lwaVisualSlides .vs-slide{border-width:7px;padding:6px}#lwaVisualSlides .vs-stitch{padding:8px}}'
].join('\n');document.head.append(styles);
})();
