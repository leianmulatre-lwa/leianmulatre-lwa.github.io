// Private originals never go through the publicly cacheable feed-image endpoint.
(()=>{
'use strict';
if(window.StudioVault)return;
const base='https://biglwa-studio-vault.leianmulatre-284.workers.dev';
const owner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'');
let auth,opening;
const urls=new Map(),jobs=new Map();
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const action=(label,fn)=>{const b=el('button',label);b.className='module-action secondary';b.type='button';b.onclick=async e=>{e.stopPropagation();b.disabled=true;try{await fn(b)}catch(err){b.title=err.message;b.textContent='Retry · '+err.message.slice(0,65)}finally{b.disabled=false}};return b};
async function access(uid){
 if(!auth){
  const [app,sdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
  auth=sdk.getAuth(app.getApps()[0]);sdk.onAuthStateChanged(auth,user=>boundary(user?.uid||''));
 }
 await auth.authStateReady();
 if(!uid||uid!==owner()||auth.currentUser?.uid!==uid)throw Error('Sign in to your own Studio.');
 return auth.currentUser;
}
async function api(uid,path,method='GET',body){
 const user=await access(uid),token=await user.getIdToken();
 const r=await fetch(base+path,{method,body,credentials:'omit',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},signal:AbortSignal.timeout(60000)});
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Cloud unavailable');
 const data=r.headers.get('content-type')?.includes('application/json')?await r.json():await r.blob();
 if(uid!==owner()||uid!==auth.currentUser?.uid)throw Error('Account changed.');
 return data;
}
function db(){
 return opening||=new Promise((resolve,reject)=>{
  const r=indexedDB.open('biglwa-private-outbox',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('pending',{keyPath:'id'}).createIndex('owner','uid');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
}
async function queue(run,write=false){
 const database=await db();
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('pending',write?'readwrite':'readonly'),r=run(tx.objectStore('pending'));
  tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);
 });
}
const path=(area,id)=>'/file?area='+area+(id?'&id='+id:'');
const fileURL=(uid,blob)=>{const url=URL.createObjectURL(blob);urls.set(url,uid);return url};
async function upload(row){
 if(jobs.has(row.id))return jobs.get(row.id);
 const job=(async()=>{
  const result=await api(row.uid,path(row.area,row.id)+'&name='+encodeURIComponent(row.name),'PUT',row.blob);
  if(result.id!==row.id||result.size!==row.blob.size||!result.saved)throw Error('Incomplete save.');
  if(row.area==='booth'&&recentCache)recentCache.until=0;
  await queue(s=>s.delete(row.id),true).catch(()=>{});
 })().finally(()=>jobs.delete(row.id));
 jobs.set(row.id,job);return job;
}
async function save(uid,area,blob,name,status){
 if(!uid||owner()!==uid){status.textContent='Sign in to save privately. Download this file to keep it.';return}
 if(!blob?.size||blob.size>33554432){status.textContent='Choose a file up to 32 MB.';return}
 const row={uid,area,blob,name,id:(9999999999999-Date.now())+'-'+crypto.randomUUID()};
 status.textContent='Saving privately…';
 const stored=await queue(s=>s.put(row),true).then(()=>true,()=>false);
 try{await upload(row);status.textContent='Saved privately to your account.'}
 catch(e){
  status.textContent=(stored?'Saved on this device. ':'Not saved. Keep a download. ')+e.message+' ';
  status.append(action('Retry save',async()=>{await upload(row);status.textContent='Saved privately to your account.'}));
 }
}
async function pending(uid){
 const rows=await queue(s=>s.index('owner').getAll(uid)).catch(()=>[]);
 for(const row of rows){if(owner()!==uid)return;try{await upload(row)}catch{break}}
}
function boundary(uid=owner()){
 for(const [url,key] of urls)if(key!==uid){URL.revokeObjectURL(url);urls.delete(url)}
 for(const node of document.querySelectorAll('[data-vault-owner]'))if(node.dataset.vaultOwner!==uid)node.remove();
}
async function loadShelf(box,uid,area){
 const list=box.querySelector('[data-private-files]'),msg=box.querySelector('[role=status]');
 const turn=box.run=Symbol(),valid=()=>box.run===turn&&box.isConnected&&owner()===uid;
 msg.textContent='Checking account…';list.replaceChildren();
 const local=await queue(s=>s.index('owner').getAll(uid)).catch(()=>[]);
 if(!valid())return;
 function card(file,localOnly=false){
  const row=el('article'),date=new Date(9999999999999-Number(file.id.slice(0,13)));
  const label=el('small',localOnly?'Pending · '+file.name:area==='booth'?date.toLocaleString():file.name);
  const blob=()=>file.blob||api(uid,path(area,file.id));
  const download=action('Download',async()=>{
   const data=await blob();if(!valid())return;
   const a=el('a');a.href=fileURL(uid,data);a.download=file.name;a.click();
   setTimeout(()=>{URL.revokeObjectURL(a.href);urls.delete(a.href)},30000);
  });
  row.append(label,download);
  if(localOnly)row.append(action('Retry',async()=>{await upload(file);await loadShelf(box,uid,area)}));
  else row.append(action('Remove',async()=>{
   if(!confirm('Remove this private file from your account?'))return;
   await api(uid,path(area,file.id),'DELETE');row.remove();if(recentCache)recentCache.until=0;
  }));
  list.append(row);
  if(area==='booth'){
   const img=el('img');img.alt='Private Booth photo';row.prepend(img);
   const load=async()=>{try{const data=await blob();if(valid()&&img.isConnected){const url=fileURL(uid,data);img.onload=img.onerror=()=>{URL.revokeObjectURL(url);urls.delete(url)};img.src=url}}catch{img.alt='Preview unavailable'}};
   if(!window.IntersectionObserver)load();else{
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'320px'});observer.observe(img);
   }
  }
 }
 const waiting=local.filter(x=>x.area===area);waiting.forEach(f=>card(f,true));
 const seen=new Set(waiting.map(f=>f.id));
 async function page(cursor=''){
  const data=await api(uid,path(area)+'&cursor='+encodeURIComponent(cursor));
  if(!valid())return;
  for(const f of data.files)if(!seen.has(f.id))card(f);
  if(data.cursor)list.append(action('More files',async b=>{await page(data.cursor);b.remove()}));
  msg.textContent=list.children.length?'Only you can see these files.':'No private files yet.';
 }
 try{await page()}catch(e){msg.textContent='Could not check account. '+e.message}
}
function shelf(host,area){
 if(!host||host.parentElement.querySelector('[data-vault-area="'+area+'"]'))return;
 const uid=owner();if(!uid)return;
 const box=el('details'),summary=el('summary',area==='booth'?'My private Booth photos':'My private project files'),list=el('div'),msg=el('p');
 box.className='vault-panel';box.dataset.vaultOwner=uid;box.dataset.vaultArea=area;list.className='vault-grid';list.dataset.privateFiles='';msg.setAttribute('role','status');
 box.append(summary);
 if(area==='tools'){
  const pick=el('input'),label=el('label','Save an exported project, image or document · up to 32 MB '),state=el('p');
  pick.type='file';label.append(pick);box.append(label,state);
  pick.onchange=async()=>{const file=pick.files[0];if(!file)return;pick.disabled=true;try{await save(uid,area,file,file.name,state);await loadShelf(box,uid,area)}finally{pick.disabled=false;pick.value=''}};
 }else{
  const drafts=el('div','Checking earlier drafts…');drafts.className='vault-grid';
  const label=el('label','Restore a downloaded Booth JPEG '),pick=el('input'),receipt=el('p');pick.type='file';pick.accept='image/jpeg';label.append(pick);box.append(label,receipt);
  pick.onchange=async()=>{const f=pick.files[0];if(!f)return;pick.disabled=true;try{await save(uid,'booth',f,f.name,receipt);await loadShelf(box,uid,area)}finally{pick.disabled=false;pick.value=''}};
  box.append(el('h3','Earlier Booth drafts'),drafts);
  box.addEventListener('toggle',()=>{if(box.open){window.BigLWABoothPreview?.refresh();setTimeout(()=>{if(drafts.textContent==='Checking earlier drafts…')drafts.textContent='Could not confirm earlier drafts. Reopen to retry.'},12000)}});
 }
 box.append(action('Refresh files',()=>loadShelf(box,uid,area)),msg,list);host.after(box);
 box.ontoggle=()=>{if(box.open)loadShelf(box,uid,area)};
}
function restore(uid,photos){
 const drafts=document.querySelector('[data-vault-area="booth"] .vault-grid');
 if(!drafts||owner()!==uid)return;
 drafts.replaceChildren();
 for(const item of photos){
  const a=el('a'),img=el('img');img.src=item.url;img.loading='lazy';img.alt='Saved Booth draft';a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.append(img);drafts.append(a);
 }
 if(!photos.length)drafts.textContent='No earlier account photos found.';
}
let recentCache;
async function recent(uid){
 if(recentCache?.uid===uid&&recentCache.until>Date.now()&&recentCache.photos.every(p=>urls.has(p.url)))return recentCache.photos;
 const data=await api(uid,path('booth'));
 const photos=[];
 for(const f of data.files.slice(0,4)){
  if(uid!==owner())return [];
  const blob=await api(uid,path('booth',f.id));
  const image=await createImageBitmap(blob,{resizeWidth:320,resizeQuality:'medium'});
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  canvas.getContext('2d').drawImage(image,0,0);image.close();
  const small=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));
  if(uid!==owner())return [];
  photos.push({url:fileURL(uid,small)});
 }
 if(recentCache)for(const p of recentCache.photos){URL.revokeObjectURL(p.url);urls.delete(p.url)}
 recentCache={uid,photos,until:Date.now()+300000};return photos;
}
window.StudioVault={save,shelf,restore,recent,owner,api};
function mount(){
 boundary();shelf(document.querySelector('#photoStrip'),'booth');shelf(document.querySelector('#craftVaultGallery'),'tools');
}
const targets='#photoStrip,#craftVaultGallery';
new MutationObserver(rs=>{if(rs.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(targets)||n.querySelector(targets)))))mount()}).observe(document.documentElement,{childList:true,subtree:true});
for(const event of ['biglwa:public-profile-ready','biglwa:public-profile-ended','biglwa:identity-updated','biglwa:session-verified','online','pageshow'])window.addEventListener(event,()=>{mount();if(owner())pending(owner())});
mount();if(owner())pending(owner());
})();
