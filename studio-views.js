// Studio views share the original mounted widgets and their existing controls.
(()=>{
'use strict';
if(window.BigLWAViews)return;
const $=(s,p=document)=>p.querySelector(s), id=w=>w.dataset.widgetId;
const owner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&
 String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
const defaults=()=>({mode:'grid',groups:[],shortcuts:{},removedStandalone:[]});
const visitor=()=>document.documentElement.classList.contains('biglwa-preview-mode');
function publicLayoutForDevice(layout,mobile){
 if(!layout||typeof layout!=='object')return {};
 const {mobile:device,...shared}=layout;
 if(!mobile)return shared;
 // Body folder membership is shared unless a device-specific folder list
 // explicitly overrides it. Mobile positions remain device-specific.
 return device&&typeof device==='object'?{...shared,...device,positions:device.positions||{}}:{...shared,positions:{}};
}
const publicLayout=()=>{
 const profile=window.__biglwaViewedProfile;
 if(profile?.accountVisibility==='private')return {};
 const layout=profile?.look?.layout||{};
 const mobile=window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches===true;
 return publicLayoutForDevice(layout,mobile);
};
let migrated='';
let uid='',state=defaults(),parent,rail,signature='',queued=false,focus='',dialog,slideSelection='',revealSelection='',crossbarQueued=false;
const nodeKey=w=>id(w)||(w.dataset.svStandalone?'standalone:'+w.dataset.svStandalone:w.dataset.svPaper?'paper:'+w.dataset.svPaper:'');
const label=w=>w.dataset.widgetLabel||w.querySelector('.sv-paper-title')?.value||w.querySelector('.sv-cover strong')?.textContent||String(id(w)||'Widget').replace(/[-_]/g,' ');
const widgets=()=>parent?[...parent.children].filter(w=>id(w)&&(!w.hidden||visitor())&&!w.classList.contains('widget-is-minimized')&&!w.classList.contains('widget-is-docked')):[];
const key=()=> 'biglwaStudioViewsV1:'+uid;
// A local portfolio is also present in private layout snapshots. Merge by stable identity, never concatenate copies.
function groupIdentity(g){return g?.standalone?'standalone:'+g.standalone:'members:'+[...(g?.members||[])].sort().join('|');}
function dedupeGroups(groups,removed=[]){const seen=new Set(),blocked=new Set(removed),out=[];for(const g of groups||[]){if(!g||!Array.isArray(g.members)||!Array.isArray(g.links)||(!g.standalone&&!g.members.length)||blocked.has(g.standalone))continue;const id=groupIdentity(g);if(seen.has(id))continue;seen.add(id);out.push(g);}return out;}
function mergeGroups(local,remote,removed=[]){const privateGroups=dedupeGroups(local,removed).filter(g=>g.standalone||g.kind==='portfolio'||g.media?.length||g.links?.length);const protectedMembers=new Set(privateGroups.flatMap(g=>g.members));return dedupeGroups([...privateGroups,...(Array.isArray(remote)?remote:[]).filter(g=>Array.isArray(g?.members)&&!g.members.some(k=>protectedMembers.has(k)))],removed);}
function save(){
 if(!uid||uid!==owner())return false;
 state.groups=dedupeGroups(state.groups,state.removedStandalone);
 try{localStorage.setItem(key(),JSON.stringify(state))}catch{alert('Storage unavailable. This change could not be saved.');return false}
 signature='';schedule();window.BigLWAStudioLayout?.save?.();return true;
}
function el(tag,cls,text){
 const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;
}
function button(text,fn,cls=''){
 const b=el('button',cls,text);b.type='button';b.onclick=e=>{e.stopPropagation();fn(b)};return b;
}
// Blue was the original implicit default. Explicit swatches retain their own color.
const auto=c=>!c||c==='auto'||c==='#40b7ef';
function aura(){
 const rgb=getComputedStyle($('#studioApp')||document.documentElement).getPropertyValue('--aura-rgb').match(/\d+/g);
 return rgb?.length===3?'#'+rgb.map(n=>Math.min(+n,255).toString(16).padStart(2,'0')).join(''):'#d85f6d';
}
const color=c=>auto(c)?aura():/^#[0-9a-f]{6}$/i.test(c)?c:aura();
function folder(c){
 const mark=el('span','sv-folder');mark.setAttribute('aria-hidden','true');mark.style.setProperty('--ink',color(c));return mark;
}
function groupMark(g){if(g.kind!=='portfolio')return folder(g.color);const n=el('span','sv-clipboard');n.setAttribute('aria-hidden','true');n.style.setProperty('--ink',color(g.color));return n}
function fallback(w){
 const paths=[
 [/tunes|music|sound|audio/,'M9 17V6l12-3v12M9 17a3 3 0 1 1-3-3h3m12 1a3 3 0 1 1-3-3h3M9 10l12-3'],
 [/booth|camera|photo/,'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 [/calendar|date/,'M3 6h18v15H3ZM7 3v5m10-5v5M3 11h18M7 15h2m3 0h2m3 0h1M7 18h2'],
 [/journal|library|read|book/,'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14'],
 [/archive|closet/,'M2 4h20v4H2Zm2 4v12h16V8m-11 4h6'],
 [/stream|video|tv/,'M2 5h20v14H2Zm8 4 5 3-5 3Z'],
 [/map|location/,'M12 22Q-3 4 12 2q15 2 0 20ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
 [/game|arcade/,'M8 6h8q4 0 5 7t-5 3H8q-6 4-5-3t5-7Zm0 3v5m-2.5-2.5h5m5 1h.5m2-2h.5'],
 [/mail|connect|chat/,'M3 4h18v13H9l-5 4v-4H3ZM7 9h10M7 13h6'],
 [/project|art|design|note|sqwi/,'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4M4 16l4 4'],
 [/feed|world|orbit/,'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z']
 ];
 const path=paths.find(([pattern])=>pattern.test((nodeKey(w)+' '+label(w)).toLowerCase()))?.[1]||'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
}
function icon(w){
 const n=el('span','sv-symbol');n.setAttribute('aria-hidden','true');
 const source=$('.card-icon img,.card-icon svg,.studio-symbol-mark img,.studio-symbol-mark svg,.mailbox-mark img',w);
 if(source)n.append(source.cloneNode(true));
 else{
  const template=document.createElement('template');template.innerHTML=window.biglwaStudioWidgetIcon?.(w)||'';
  const asset=$('img,svg',template.content);
  if(asset)n.append(asset);else n.innerHTML=fallback(w);
 }
 for(const child of n.querySelectorAll('[id],[style]')){child.removeAttribute('id');child.removeAttribute('style')}
 return n;
}
function fields(host,data){
 const pair=el('div','sv-fields'),name=el('input',''),tone=el('input','');
 name.value=data.name;name.maxLength=48;name.setAttribute('aria-label','Folder name');
 tone.type='color';tone.value=color(data.color);tone.setAttribute('aria-label','Folder color');
 const mark=groupMark(data),sync=el('input',''),caption=el('label','sv-use-aura');
 sync.type='checkbox';sync.checked=auto(data.color);caption.append(sync,' Match my Aura');
 tone.oninput=()=>{sync.checked=false;mark.style.setProperty('--ink',tone.value)};
 sync.onchange=()=>{if(sync.checked)tone.value=aura();mark.style.setProperty('--ink',tone.value)};
 pair.append(mark,name,tone);host.append(pair,caption);
 return ()=>({name:name.value.trim()||'Folder',color:sync.checked?'auto':tone.value.toUpperCase()});
}
function shortcut(b,group,name){
 b.dataset.svDefault=name;
 const data=state.shortcuts[group[0]]||{name};
 if(b.dataset.svView===JSON.stringify([data,aura()]))return;
 b.dataset.svView=JSON.stringify([data,aura()]);b.classList.add('sv-shortcut');
 b.replaceChildren(folder(data.color),el('span','sv-name',data.name));b.title=data.name;b.setAttribute('aria-label','Open folder '+data.name);
}
function shortcutEditor(d,b,group,name,locked){
 d.classList.add('sv-dialog');const data=state.shortcuts[group[0]]||{name};
 $('h3',d).textContent=data.name;
 if(locked||!uid)return;
 const values=fields(d,data);
 const fieldsRow=$('.sv-fields',d);fieldsRow.hidden=true;fieldsRow.style.display='none';
 const start=button('Edit folder',()=>{fieldsRow.hidden=false;fieldsRow.style.display='';start.hidden=true;submit.hidden=false;$('.sv-fields input',d).focus()});
 d.append(start);
 const submit=
 button('Save folder',()=>{state.shortcuts[group[0]]=values();if(save()){shortcut(b,group,name);d.close()}},'sv-primary');submit.hidden=true;d.append(submit);
}
function launch(w){
 const open=$(':scope > .widget-window-controls [data-open],.arrow-btn[data-open]',w);
 if(open){open.click();return}
 if($('#studioApp .main.module-view'))$('#moduleBack')?.click();
 focus=nodeKey(w);signature='';render();[...parent.children].find(n=>nodeKey(n)===focus)?.scrollIntoView({block:'center'});
}
// Private device media: binary data stays outside the synchronized layout and public profile.
const mediaTypes=/^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|wav|x-wav|ogg|webm|aac))$/i;
function mediaStore(account,mediaId,operation='get',blob){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('biglwa-portfolio-media-v1',1);
  open.onupgradeneeded=()=>{if(!open.result.objectStoreNames.contains('media'))open.result.createObjectStore('media')};
  open.onerror=()=>reject(open.error||Error('Media storage unavailable.'));
  open.onsuccess=()=>{const db=open.result,tx=db.transaction('media',operation==='get'?'readonly':'readwrite'),store=tx.objectStore('media'),key=account+':'+mediaId;
   const req=operation==='put'?store.put(blob,key):operation==='delete'?store.delete(key):store.get(key);
   tx.oncomplete=()=>{db.close();resolve(req.result)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Media storage failed.'))};
  };
 });
}
// The local IndexedDB remains the offline cache; cloud files are fetched only through
// authenticated account routes or explicitly published profile routes on our own API host.
const PORTFOLIO_API='https://api.biglwa.com/media/portfolio';
let cloudFailures=0,cloudRetryAt=0,cloudGeneration=0;
let portfolioAuth,cloudScope='',cloudPublicGroups=[],cloudLoadAt=0,cloudLoading=false,cloudPublicStatus='idle';
const profileUsername=()=>String(window.__biglwaViewedProfile?.username||window.__biglwaViewedProfile?.usernameLower||'').replace(/^@/,'').toLowerCase();
const ownerUsername=()=>String(window.__biglwaIdentity?.username||window.__biglwaIdentity?.usernameLower||'').replace(/^@/,'').toLowerCase();
async function cloudRequest(account,path,method='GET',body=null,publicRead=false){
 const headers={};
 if(!publicRead){
  if(owner()!==account)throw Error('Sign in to your own Studio.');
  if(!portfolioAuth){const [app,sdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);portfolioAuth=sdk.getAuth(app.getApps()[0]);}
  await portfolioAuth.authStateReady();
  if(portfolioAuth.currentUser?.uid!==account||owner()!==account)throw Error('Account changed.');
  headers.Authorization='Bearer '+await portfolioAuth.currentUser.getIdToken();
 }
 if(body instanceof Blob)headers['Content-Type']=body.type;
 else if(body!==null){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const response=await fetch(PORTFOLIO_API+path,{method,headers,body,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Portfolio cloud storage is unavailable.');
 if(!publicRead&&owner()!==account)throw Error('Account changed.');
 return response.headers.get('content-type')?.includes('application/json')?response.json():response.blob();
}
const cloudPath=g=>'/owner/'+encodeURIComponent(g.standalone);
function cloudFingerprint(g){return JSON.stringify([g.name,g.color,portfolioPages(g),groupMedia(g)]);}
function shouldHydrateCloudPortfolio(existing,row){
 if(!existing)return true;
 if(existing.cloudRevision===row.revision)return false;
 // A known baseline that differs from local content means this device has pending edits.
 // Legacy records without a revision or fingerprint should hydrate from the account cloud record.
 return !existing.cloudFingerprint||cloudFingerprint(existing)===existing.cloudFingerprint;
}
async function publishedOwnerPortfolioBlob(g,account,m){
 const name=ownerUsername();
 // The public API independently verifies the current public manifest, portfolio ID,
 // username and file ID. This is safe even when an older local record lacks cloudRevision.
 if(!name||owner()!==account||!g?.standalone||!m?.id)return null;
 try{return await cloudRequest('', '/public/'+encodeURIComponent(name)+'/'+encodeURIComponent(g.standalone)+'/'+encodeURIComponent(m.id),'GET',null,true)}
 catch{return null}
}
async function portfolioBlob(g,account,m){
 if(g.cloudPublic){const name=g.cloudUsername;if(!visitor()||profileUsername()!==name)throw Error('Profile changed.');return cloudRequest('', '/public/'+encodeURIComponent(name)+'/'+encodeURIComponent(g.standalone)+'/'+encodeURIComponent(m.id),'GET',null,true)}
 if(owner()!==account)return null;
 const local=await mediaStore(account,m.id).catch(()=>null);if(local)return local;
 let privateError=null;
 if(g.cloudRevision){
  try{
   const remote=await cloudRequest(account,cloudPath(g)+'/'+encodeURIComponent(m.id));
   if(remote instanceof Blob&&owner()===account){mediaStore(account,m.id,'put',remote).catch(()=>{});return remote}
  }catch(error){privateError=error}
 }
 const published=await publishedOwnerPortfolioBlob(g,account,m);
 if(published instanceof Blob)return published;
 if(privateError)throw privateError;
 return null;
}
function fromCloud(row,old={},username=''){
 return {...old,kind:'portfolio',standalone:row.id,name:row.name,color:row.color,pages:row.pages,media:row.media,members:old.members||[],links:old.links||[],activePage:0,cloudRevision:row.revision||'',cloudShared:row.public===true,...(username?{cloudPublic:true,cloudUsername:username}:{})};
}
function publishedPortfolioGroups(rows,name){
 return (Array.isArray(rows)?rows:[]).filter(row=>row?.public===true&&typeof row.id==='string'&&/^[a-f0-9-]{36}$/i.test(row.id)&&Array.isArray(row.pages)&&Array.isArray(row.media)).map(row=>fromCloud(row,{},name));
}
function paintPortfolioPreviewStatus(){
 const banner=$('#biglwaPreviewBanner'),prior=$('#biglwaPortfolioPreviewStatus');
 const profile=window.__biglwaViewedProfile;
 const ownPreview=visitor()&&document.documentElement.classList.contains('biglwa-owner-self-preview')&&!document.documentElement.classList.contains('biglwa-preview-owner-guest')&&profile?.accountVisibility==='public'&&profile?.uid===String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.verifiedUid||'');
 if(!ownPreview||!banner||cloudPublicGroups.length||cloudPublicStatus==='idle'){prior?.remove();return}
 const note=prior||el('small','sv-cloud-status');note.id='biglwaPortfolioPreviewStatus';note.setAttribute('role','status');
 const message=cloudPublicStatus==='error'?'Clipboard preview unavailable — cloud listing could not be verified.':cloudPublicStatus==='empty'?'No published clipboards yet. In Studio, open a clipboard and choose Show on public Studio, then Sync / publish.':'Checking published clipboards…';
 if(note.textContent!==message)note.textContent=message;
 if(!prior)banner.append(note);
}
function loadPortfolioCloud(){
 const account=owner(),name=visitor()&&window.__biglwaViewedProfile?.accountVisibility==='public'?profileUsername():'',scope=account?'owner:'+account:name?'public:'+String(window.__biglwaViewedProfile?.uid||'')+':'+name:'';
 if(scope!==cloudScope){cloudScope=scope;cloudPublicGroups=[];cloudLoadAt=0;cloudLoading=false;cloudFailures=cloudRetryAt=0;cloudPublicStatus='idle';cloudGeneration++;signature='';}
 // The login backdrop may show published covers, but only fetch once there.
 const backdrop=!account&&window.parent!==window&&window.frameElement?.title==='Live public Studio preview';
 if(!scope||cloudLoading||document.hidden||(backdrop&&cloudLoadAt&&cloudPublicStatus!=='error')||Date.now()<cloudRetryAt||Date.now()-cloudLoadAt<60000)return;
 const generation=cloudGeneration;
 cloudLoading=true;cloudLoadAt=Date.now();if(!account){cloudPublicStatus='loading';paintPortfolioPreviewStatus()}
 cloudRequest(account,account?'/owner':'/public/'+encodeURIComponent(name),'GET',null,!account).then(data=>{
  if(generation!==cloudGeneration||cloudScope!==scope||(account?owner()!==account:!visitor()||profileUsername()!==name))return;
  cloudFailures=cloudRetryAt=0;
  if(!account){cloudPublicGroups=publishedPortfolioGroups(data.portfolios,name);cloudPublicStatus=cloudPublicGroups.length?'ready':'empty';signature='';schedule();return}
  let changed=false;
  for(const row of data.portfolios||[]){
   if(state.removedStandalone.includes(row.id))continue;
   const existing=state.groups.find(g=>g.standalone===row.id);
   if(!shouldHydrateCloudPortfolio(existing,row))continue;
   const next=fromCloud(row,existing);next.cloudFingerprint=cloudFingerprint(next);
   if(existing)Object.assign(existing,next);else state.groups.push(next);changed=true;
  }
  if(changed)save();
 }).catch(()=>{
  if(generation!==cloudGeneration)return;
  cloudRetryAt=Date.now()+Math.min(1800000,60000*2**Math.min(++cloudFailures,5));
  // Drop a previous public listing whenever its visibility cannot be confirmed.
  if(!account){cloudPublicStatus='error';cloudPublicGroups=[];signature='';schedule()}
 }).finally(()=>{if(generation===cloudGeneration)cloudLoading=false});
}
async function syncPortfolio(g,shared,status,uploadMedia=true){
 const account=owner();if(!account||!g.standalone||g.cloudPublic)throw Error('Only your own standalone portfolio can be synchronized.');
 const revision=g.cloudRevision||'',fingerprint=cloudFingerprint(g),media=groupMedia(g);
 status.textContent='Backing up portfolio…';
 if(uploadMedia)for(const m of media){
  const local=await mediaStore(account,m.id).catch(()=>null);
  if(local){const result=await cloudRequest(account,cloudPath(g)+'/'+encodeURIComponent(m.id),'POST',local);if(result.size!==local.size)throw Error('Cloud file differs from this device.')}
 }
 if(owner()!==account||cloudFingerprint(g)!==fingerprint||!state.groups.includes(g))throw Error('Portfolio changed while syncing. Reopen and retry.');
 const data=await cloudRequest(account,cloudPath(g),'POST',{name:g.name,color:g.color,pages:portfolioPages(g),media,public:shared,username:ownerUsername(),revision});
 g.cloudRevision=data.portfolio.revision;g.cloudShared=data.portfolio.public;g.cloudFingerprint=fingerprint;
 if(!save())throw Error('Cloud saved; local metadata could not be updated.');
 status.textContent=shared?'Published on your public Studio.':'Synced privately across devices.';
}
function groupMedia(g){
 const rows=Array.isArray(g.media)?g.media.filter(m=>typeof m?.id==='string'&&mediaTypes.test(m.type||'')):[];
 if(g.kind!=='portfolio')return rows;
 const base=String(g.name||'Portfolio').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'')||'portfolio';
 return rows.map((m,i)=>({...m,name:base+'-'+(i+1)}));
}
async function archiveGroup(group){
 const account=owner();if(!account||uid!==account||!state.groups.includes(group))return false;
 const prior={archived:!!group.archived,closed:!!group.closed};
 group.archived=true;group.closed=false;
 if(!save()){group.archived=prior.archived;group.closed=prior.closed;return false;}
 if(group.kind==='portfolio'&&group.standalone&&group.cloudRevision&&group.cloudShared){
  try{await syncPortfolio(group,false,{textContent:''})}
  catch(error){group.archived=prior.archived;group.closed=prior.closed;save();throw Error('Could not archive this published portfolio because it could not be unpublished. '+(error?.message||''))}
 }
 return true;
}
function archivedGroups(){
 if(!uid||uid!==owner())return [];
 return state.groups.filter(g=>g?.archived===true).map(g=>({
  id:groupIdentity(g),name:String(g.name||'Archived item'),
  kind:g.kind==='portfolio'?'portfolio':'folder',
  items:(g.members?.length||0)+(g.links?.length||0)+groupMedia(g).length,
  pages:g.kind==='portfolio'?portfolioPages(g).length:0
 }));
}
function restoreArchived(id){
 const group=state.groups.find(g=>g?.archived===true&&groupIdentity(g)===String(id));
 if(!group||!uid||uid!==owner())return false;
 group.archived=false;group.closed=false;
 if(save())return true;
 group.archived=true;return false;
}
async function deleteArchived(id){
 const account=owner(),group=state.groups.find(g=>g?.archived===true&&groupIdentity(g)===String(id));
 if(!account||uid!==account||!group)throw Error('Archived item is no longer available.');
 if(group.standalone&&group.cloudRevision)await cloudRequest(account,cloudPath(group),'DELETE');
 if(owner()!==account)throw Error('Account changed. Reopen Archive and retry.');
 const previous=state.groups,removedBefore=state.removedStandalone.slice();
 state.groups=state.groups.filter(g=>g!==group);
 if(group.standalone)state.removedStandalone=[...removedBefore,group.standalone].slice(-500);
 if(!save()){state.groups=previous;state.removedStandalone=removedBefore;throw Error('Archive change could not be saved.');}
 const retained=new Set(state.groups.flatMap(g=>groupMedia(g).map(m=>m.id)));
 for(const m of groupMedia(group))if(!retained.has(m.id))mediaStore(account,m.id,'delete').catch(()=>{});
 return true;
}
const pageColors=['#e7b353','#7bab82','#8c9ed6','#d987a4','#ad91cd'];
function portfolioPages(g){return Array.isArray(g.pages)&&g.pages.length?g.pages.slice(0,5).map((p,i)=>({title:String(p?.title||'Page '+(i+1)).slice(0,48),color:/^#[0-9a-f]{6}$/i.test(String(p?.color||''))?String(p.color).toUpperCase():pageColors[i]})):[{title:'Page 1',color:pageColors[0]}];}
function pageIndex(g){return Math.max(0,Math.min(portfolioPages(g).length-1,Number.isInteger(g.activePage)?g.activePage:0));}
function onPage(item,i){return (Number.isInteger(item.page)?item.page:0)===i;}
function pageTabs(g,choose,named=false){const tabs=el('div','sv-page-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Portfolio pages');portfolioPages(g).forEach((p,i)=>{const b=button(named?p.title:String(i+1),()=>choose(i),'sv-page-tab');b.style.setProperty('--tab',p.color||pageColors[i]);b.title=p.title;b.setAttribute('aria-label','Page '+(i+1)+': '+p.title);b.setAttribute('aria-pressed',String(i===pageIndex(g)));tabs.append(b)});return tabs;}
const tileUrls=new Map(), pendingMedia=new Map(), coverRotations=new Map();
const mediaObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue;
  const load=pendingMedia.get(entry.target);if(!load)continue;
  pendingMedia.delete(entry.target);mediaObserver.unobserve(entry.target);
  if(entry.target.isConnected)load();
 }
},{rootMargin:'320px 0px'}):null;
function whenMediaVisible(cell,load){
 if(!mediaObserver){queueMicrotask(load);return}
 pendingMedia.set(cell,load);mediaObserver.observe(cell);
}
function releaseMediaUrl(node){
 const url=tileUrls.get(node);if(!url)return;
 tileUrls.delete(node);
 if(node.matches('video,audio')){node.pause();node.removeAttribute('src');node.load()}else node.removeAttribute('src');
 URL.revokeObjectURL(url);
}
function releaseTileUrls(){
 for(const [node] of tileUrls)if(!node.isConnected)releaseMediaUrl(node);
 for(const [cell] of pendingMedia)if(!cell.isConnected){mediaObserver?.unobserve(cell);pendingMedia.delete(cell)}
 for(const [box,state] of coverRotations)if(!box.isConnected){clearTimeout(state.timer);state.stopped=true;coverRotations.delete(box)}
}
new MutationObserver(records=>{if(records.some(r=>r.removedNodes.length))releaseTileUrls()}).observe(document.documentElement,{childList:true,subtree:true});
function movePageMedia(media,page,from,to){
 const rows=Array.isArray(media)?media:[],a=rows.findIndex(m=>m.id===from&&onPage(m,page)),b=rows.findIndex(m=>m.id===to&&onPage(m,page));
 if(a<0||b<0||a===b)return rows;
 const next=rows.slice();[next[a],next[b]]=[next[b],next[a]];return next;
}
function persistPageMedia(g,page,from,to){
 if(!uid||uid!==owner()||page!==pageIndex(g)||!state.groups.includes(g))return false;
 const previous=g.media,next=movePageMedia(previous,page,from,to);if(next===previous)return false;
 g.media=next;if(save())return true;g.media=previous;return false;
}
function bindPortfolioMove(box,cell,m,move){
 const handle=el('button','sv-media-grip','⠿');handle.type='button';handle.title='Drag to rearrange · arrow keys also work';handle.setAttribute('aria-label','Move '+(m.name||'media'));cell.append(handle);
 let drag=null,target=null;
 const siblings=()=>Array.from(box.querySelectorAll(':scope > .sv-portfolio-media-cell'));
 function mark(next){if(target===next)return;target?.classList.remove('sv-media-drop');target=next;target?.classList.add('sv-media-drop');}
 function clean(){mark(null);cell.classList.remove('sv-media-dragging');cell.style.removeProperty('--media-dx');cell.style.removeProperty('--media-dy');drag=null;}
 cell.addEventListener('dragstart',e=>{if(e.target.tagName==='IMG')e.preventDefault()});
 cell.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||!(e.target===handle||e.target.tagName==='IMG'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};e.preventDefault();e.stopPropagation();
  try{cell.setPointerCapture(e.pointerId)}catch{}
 });
 cell.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  drag.moved=true;e.preventDefault();e.stopPropagation();
  cell.classList.add('sv-media-dragging');cell.style.setProperty('--media-dx',dx+'px');cell.style.setProperty('--media-dy',dy+'px');
  mark(siblings().find(n=>{if(n===cell)return false;const r=n.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom})||null);
 });
 cell.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const destination=drag.moved?target?.dataset.mediaId:null;clean();e.stopPropagation();if(destination){e.preventDefault();move(m.id,destination);}
 });
 for(const event of ['pointercancel','lostpointercapture'])cell.addEventListener(event,clean);
 handle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
 handle.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const list=siblings(),index=list.indexOf(cell),next=list[index+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)];
  e.preventDefault();e.stopPropagation();if(next)move(m.id,next.dataset.mediaId);
 });
 return handle;
}
// A normalized source rectangle is independent of the thumbnail's shape.
function cropRectangle(value){
 const r=value?.rect;if(!r)return null;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)));
 if(![r.x,r.y,r.w,r.h,r.ratio].every(n=>Number.isFinite(Number(n))))return null;
 const x=clamp(r.x,0,.98),y=clamp(r.y,0,.98);
 return {x,y,w:clamp(r.w,.02,1-x),h:clamp(r.h,.02,1-y),ratio:clamp(r.ratio,.02,50)};
}
function croppedMedia(node,crop){
 const r=cropRectangle(crop);if(!r)return node;
 const frame=el('div','sv-cropped-display'),windowBox=el('div','sv-cropped-window');
 frame.style.setProperty('--sv-crop-ratio',String(r.ratio));
 Object.assign(node.style,{position:'absolute',width:(100/r.w)+'%',height:(100/r.h)+'%',left:(-100*r.x/r.w)+'%',top:(-100*r.y/r.h)+'%',maxWidth:'none',maxHeight:'none',objectFit:'fill',transform:'none',margin:'0'});
 windowBox.append(node);frame.append(windowBox);return frame;
}
function isolatePortfolioMediaEvent(e){e.stopPropagation();e.stopImmediatePropagation();}
function playbackControl(video){
 const b=button('▶',()=>{},'sv-video-play');b.onclick=null;
 const update=()=>{b.textContent=video.paused?'▶':'Ⅱ';b.setAttribute('aria-label',video.paused?'Play video':'Pause video')};
 const toggle=e=>{isolatePortfolioMediaEvent(e);if(video.paused)video.play().catch(()=>{});else video.pause();update();};
 for(const event of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend'])b.addEventListener(event,isolatePortfolioMediaEvent,true);
 b.addEventListener('click',toggle,true);
 b.addEventListener('keydown',e=>{if(['Enter',' ','Spacebar'].includes(e.key))isolatePortfolioMediaEvent(e)},true);
 for(const event of ['play','pause','ended'])video.addEventListener(event,update);
 update();return b;
}
function soundControl(video){
 const b=button('🔇',()=>{},'sv-video-sound');
 // This button is a media control, not a thumbnail-open target. Handle its
 // click in the capture phase so the parent tile never receives the action.
 b.onclick=null;
 const update=()=>{
  const muted=video.muted;
  b.textContent=muted?'🔇':'🔊';
  b.setAttribute('aria-label',muted?'Unmute video':'Mute video');
  b.setAttribute('aria-pressed',String(!muted));
  b.title=muted?'Turn video sound on':'Mute video';
 };
 const isolate=isolatePortfolioMediaEvent;
 // Block drag/click delegation before it reaches the enclosing media tile.
 for(const event of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend'])b.addEventListener(event,isolate,true);
 const toggleAudio=e=>{
  e.preventDefault();isolate(e);
  if(video.muted){
   video.muted=false;
   if(video.volume===0)video.volume=1;
   // Unmuting must also resume a paused preview from the user's gesture.
   if(video.paused){
    const playback=video.play();
    if(playback&&typeof playback.catch==='function')playback.catch(()=>{
     video.muted=true;
     b.title='Playback could not start. Press Play, then unmute.';
     update();
    });
   }
  }else video.muted=true;
  update();
 };
 b.addEventListener('click',toggleAudio,true);
 b.addEventListener('keydown',e=>{if(['Enter',' ','Spacebar'].includes(e.key))isolate(e)},true);
 video.addEventListener('volumechange',update);
 update();return b;
}
function coverBlob(g,account,m){
 if(g.cloudPublic)return portfolioBlob(g,account,m);
 return mediaStore(account,m.id).then(blob=>{
  if(blob)return blob;
  if(g.cloudRevision)return portfolioBlob(g,account,m);
  // The cover smoke harness extracts this function without the cloud helpers.
  // In the real Studio bundle, missing local media can still use the owner-only,
  // manifest-verified published route, even when this local record has no revision.
  if(owner()===account&&typeof publishedOwnerPortfolioBlob==='function')
   return publishedOwnerPortfolioBlob(g,account,m);
  return null;
 });
}
function coverRotationWindow(items,offset){
 if(!Array.isArray(items)||!items.length)return [];
 return [0,1,2].map(index=>items[(offset+index)%items.length]).filter(Boolean);
}
function scheduleCoverRotation(box,g,account,items,cache){
 if(items.length<=3||typeof window==='undefined'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const prior=coverRotations.get(box);if(prior)clearTimeout(prior.timer);
 const state={timer:0,offset:0,stopped:false};coverRotations.set(box,state);
 const allowed=()=>box.isConnected&&!state.stopped&&
  (g.cloudPublic?visitor()&&profileUsername()===g.cloudUsername:owner()===account);
 const schedule=()=>{
  if(!allowed()){clearTimeout(state.timer);state.stopped=true;coverRotations.delete(box);return}
  state.timer=setTimeout(async()=>{
   state.timer=0;if(!allowed())return schedule();
   state.offset=(state.offset+1)%items.length;
   const next=coverRotationWindow(items,state.offset);
   try{
    const blobs=await Promise.all(next.map(async item=>{
     if(cache.has(item.id))return cache.get(item.id);
     const blob=await coverBlob(g,account,item);if(blob)cache.set(item.id,blob);return blob;
    }));
    if(!allowed())return;
    if(blobs.length!==3||blobs.some(blob=>!blob)){schedule();return}
    for(let index=0;index<3;index++){
     const item=next[index],cell=box.children[index];
     if(!cell?.isConnected||cell.dataset.mediaId===item.id)continue;
     const node=el('img','sv-portfolio-media');node.alt=item.name||'Portfolio media';node.decoding='async';node.loading='eager';
     const url=URL.createObjectURL(blobs[index]);tileUrls.set(node,url);node.src=url;
     const visual=croppedMedia(node,item.crop);visual.classList?.add?.('sv-portfolio-transition-layer');
     const previous=cell._biglwaCoverCurrent,handle=cell.querySelector(':scope > .sv-media-grip');
     cell.insertBefore(visual,handle||null);cell._biglwaCoverCurrent={node,visual};cell.dataset.mediaId=item.id;
     requestAnimationFrame(()=>{
      if(!visual.isConnected)return;
      visual.classList.add('is-current');
      if(previous?.visual?.isConnected)previous.visual.classList.add('is-leaving');
     });
     if(previous)setTimeout(()=>{previous.visual?.remove();if(previous.node)releaseMediaUrl(previous.node)},620);
    }
   }catch{/* A transient media read should not stop the cover sequence. */}
   schedule();
  },3600);
 };
 schedule();
}
function coverMedia(host,g,account,onMove=null){
 const all=groupMedia(g).filter(item=>onPage(item,pageIndex(g)));
 if(!all.length)return;
 const rotating=all.length>3&&all.every(item=>String(item.type||'').startsWith('image/'));
 const items=all.slice(0,3),box=el('div','sv-portfolio-embed');
 box.dataset.mediaCount=String(items.length);box.dataset.mediaTotal=String(all.length);
 box.style.setProperty('--portfolio-columns','2');box.style.setProperty('--portfolio-rows','2');
 box.setAttribute('aria-label',rotating?'Portfolio page photographs · transitions through all '+all.length+' images':'Portfolio page media');
 host.append(box);
 const cache=new Map(),active=()=>box.isConnected&&
  (g.cloudPublic?visitor()&&profileUsername()===g.cloudUsername:owner()===account);
 let completed=0,rotationStarted=false;
 const maybeStartRotation=()=>{
  if(!rotating||rotationStarted)return;
  completed++;if(completed>=items.length){rotationStarted=true;scheduleCoverRotation(box,g,account,all,cache)}
 };
 for(const m of items){
  const cell=el('div','sv-portfolio-media-cell');cell.dataset.mediaId=m.id;const crop=m.crop||{};
  cell.style.setProperty('--crop-x',String(Math.max(0,Math.min(100,Number(crop.x??50)||0)))+'%');
  cell.style.setProperty('--crop-y',String(Math.max(0,Math.min(100,Number(crop.y??50)||0)))+'%');
  cell.style.setProperty('--crop-zoom',String(Math.max(1,Math.min(2.5,Number(crop.zoom)||1))));
  cell.style.setProperty('--crop-fit',crop.fit==='contain'?'contain':'cover');box.append(cell);
  const status=el('small','sv-portfolio-media-status','Loading…');cell.append(status);
  const handle=onMove&&items.length>1?bindPortfolioMove(box,cell,m,onMove):null;
  whenMediaVisible(cell,()=>{
   if(!active()){maybeStartRotation();return}
   coverBlob(g,account,m).then(blob=>{
    if(!active()){maybeStartRotation();return}
    if(!blob){status.textContent='Media saved on another device';maybeStartRotation();return}
    if(rotating)cache.set(m.id,blob);
    const tag=m.type.startsWith('image/')?'img':m.type.startsWith('video/')?'video':'audio',node=el(tag,'sv-portfolio-media');
    if(tag==='img'){node.alt=m.name||'Portfolio media';node.loading='lazy';node.decoding='async';}
    else{node.controls=false;node.preload='metadata';if(tag==='video'){node.playsInline=true;node.muted=true;}}
    const url=URL.createObjectURL(blob);tileUrls.set(node,url);node.src=url;
    const visual=croppedMedia(node,m.crop);visual.classList?.add?.('sv-portfolio-transition-layer','is-current');
    cell.replaceChildren(visual);cell._biglwaCoverCurrent={node,visual};if(handle)cell.append(handle);
    if(tag==='video'){node.loop=true;node.preload='none';node.setAttribute('data-viewport-autoplay','');cell.append(playbackControl(node),soundControl(node));}
    maybeStartRotation();
   }).catch(()=>{if(active())status.textContent='Media unavailable on this device';maybeStartRotation();});
  });
 }
}
function portfolioDownloadName(m){
 const raw=String(m?.name||'portfolio-media').trim();
 const safe=raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,' ').replace(/\.+$/,'').slice(0,100)||'portfolio-media';
 if(/\.[a-z0-9]{1,8}$/i.test(safe))return safe;
 const extensions={
  'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','image/avif':'.avif',
  'video/mp4':'.mp4','video/webm':'.webm','video/quicktime':'.mov',
  'audio/mpeg':'.mp3','audio/mp4':'.m4a','audio/wav':'.wav','audio/x-wav':'.wav',
  'audio/ogg':'.ogg','audio/webm':'.webm','audio/aac':'.aac'
 };
 return safe+(extensions[String(m?.type||'').toLowerCase()]||'');
}
function mediaPreview(host,d,account,m,file,group){
 const item=el('div','sv-media-item'),name=el('span','sv-media-name',m.name||'Media'),status=el('small','sv-media-status','Loading media…');item.append(name,status);host.append(item);
 Promise.resolve(file||(group?portfolioBlob(group,account,m):mediaStore(account,m.id))).then(blob=>{
  if(!d.open||!d.isConnected||!item.isConnected||(group?.cloudPublic?(!visitor()||profileUsername()!==group.cloudUsername):owner()!==account))return;
  if(!blob){status.textContent='File not on this device.';return}
  const url=URL.createObjectURL(blob),tag=m.type.startsWith('image/')?'img':m.type.startsWith('video/')?'video':'audio',preview=el(tag,'sv-media-preview');
  if(tag==='img'){preview.alt=m.name||'Portfolio image';preview.loading='lazy';preview.decoding='async'}else{preview.controls=true;preview.preload='metadata';if(tag==='video')preview.playsInline=true}
  tileUrls.set(preview,url);preview.src=url;
  if(tag==='video'){preview.muted=true;preview.loop=true;preview.autoplay=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;}
  const visual=croppedMedia(preview,m.crop);item.insertBefore(visual,name);
  if(tag==='video'&&visual!==preview){preview.controls=false;visual.append(playbackControl(preview),soundControl(preview));}
  if(tag==='video'&&preview.autoplay)preview.play().catch(()=>{});
  if(group?.kind==='portfolio'){
   const download=el('a','sv-media-download','↓ Download');
   download.href=url;download.download=portfolioDownloadName(m);
   download.setAttribute('aria-label','Download '+download.download);
   item.append(download);
  }
  status.remove();
  // Shared detached-node cleanup releases media when a row or dialog is removed.
 }).catch(()=>{status.textContent='Unable to open media.'});
 return item;
}
function adjustPortfolioImage(group,m){
 const account=owner();if(!account||visitor()||!state.groups.includes(group))return;
 dialog?.close();
 const video=m.type.startsWith('video/'),d=dialog=el('dialog','sv-dialog sv-crop-dialog'),frame=el('div','sv-crop-stage'),media=el(video?'video':'img','sv-crop-source'),selection=el('div','sv-crop-selection'),status=el('p','sv-error');
 d.setAttribute('aria-label','Crop '+(video?'video':'image'));media.alt=m.name||'Portfolio media';
 if(video){media.muted=true;media.playsInline=true;media.preload='metadata';}
 frame.append(media,selection);d.append(button('×',()=>browse(group),'sv-close'),el('h3','','Crop '+m.name),el('p','sv-media-note','Drag inside the box to move it. Drag a corner to resize. Your original file stays intact.'),frame);
 let ready=false,ratio=1,draft=cropRectangle(m.crop)||{x:0,y:0,w:1,h:1,ratio:1},drag=null;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const paint=()=>{Object.assign(selection.style,{left:draft.x*100+'%',top:draft.y*100+'%',width:draft.w*100+'%',height:draft.h*100+'%'});draft.ratio=ratio*draft.w/draft.h};
 const update=(x,y,w,h)=>{draft={x,y,w,h,ratio:ratio*w/h};paint()};
 const bounds=(mode,dx,dy,start)=>{
  let {x,y,w,h}=start;
  if(mode==='move'){x=clamp(x+dx,0,1-w);y=clamp(y+dy,0,1-h);}
  else{let right=x+w,bottom=y+h;if(mode.includes('w'))x=clamp(x+dx,0,right-.02);if(mode.includes('e'))right=clamp(right+dx,x+.02,1);if(mode.includes('n'))y=clamp(y+dy,0,bottom-.02);if(mode.includes('s'))bottom=clamp(bottom+dy,y+.02,1);w=right-x;h=bottom-y}
  update(x,y,w,h);
 };
 selection.tabIndex=0;selection.setAttribute('role','group');selection.setAttribute('aria-label','Crop selection; arrow keys move, Shift plus arrows resize');
 const cornerLabels={nw:'top-left',ne:'top-right',sw:'bottom-left',se:'bottom-right'};
 for(const corner of ['nw','ne','sw','se']){
  const grip=el('span','sv-crop-grip sv-crop-'+corner);grip.dataset.corner=corner;
  grip.setAttribute('role','button');grip.tabIndex=0;grip.setAttribute('aria-label','Resize crop from '+cornerLabels[corner]);
  selection.append(grip);
 }
 // Capture on the fixed stage, not the moving crop rectangle. The selection
 // changes size and position while dragging; its geometry must never own capture.
 const stopDrag=e=>{
  if(!drag||(e&&e.pointerId!==undefined&&e.pointerId!==drag.id))return;
  const pointerId=drag.id;drag=null;
  try{if(frame.hasPointerCapture?.(pointerId))frame.releasePointerCapture(pointerId)}catch{}
 };
 frame.addEventListener('pointerdown',e=>{
  const grip=e.target.closest?.('.sv-crop-grip[data-corner]');
  if(!ready||e.button!==0||drag||(!grip&&!selection.contains(e.target)))return;
  const r=frame.getBoundingClientRect();if(!r.width||!r.height)return;
  e.preventDefault();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:r.width,h:r.height,mode:grip?.dataset.corner||'move',start:{...draft}};
  try{frame.setPointerCapture(e.pointerId)}catch{drag=null}
 });
 frame.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  e.preventDefault();
  bounds(drag.mode,(e.clientX-drag.x)/drag.w,(e.clientY-drag.y)/drag.h,drag.start);
 });
 frame.addEventListener('pointerup',stopDrag);
 frame.addEventListener('pointercancel',stopDrag);
 frame.addEventListener('lostpointercapture',stopDrag);
 selection.onkeydown=e=>{
  const delta={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];
  if(!ready||!delta)return;e.preventDefault();
  const grip=e.target.closest?.('.sv-crop-grip[data-corner]');
  bounds(grip?.dataset.corner||(e.shiftKey?'se':'move'),...delta,{...draft});
 };
 const actions=el('div','sv-crop-actions'),reset=button('Reset crop',()=>update(0,0,1,1));
 if(video){actions.append(playbackControl(media));const seek=el('input','sv-crop-seek');seek.type='range';seek.min='0';seek.step='.1';seek.value='0';seek.setAttribute('aria-label','Choose video frame');media.addEventListener('loadedmetadata',()=>{seek.max=String(Number.isFinite(media.duration)?media.duration:0)});media.addEventListener('timeupdate',()=>{seek.value=String(media.currentTime)});seek.oninput=()=>{media.currentTime=Number(seek.value)};actions.append(seek);}
 actions.append(reset,button('Cancel',()=>browse(group)));
 const saveCrop=button('Save crop',async()=>{
  if(!ready||owner()!==account||visitor()||!state.groups.includes(group)||saveCrop.disabled)return;
  const old=group.media;
  group.media=old.map(row=>row.id===m.id?{...row,crop:{x:50,y:50,zoom:1,fit:'contain',rect:{...draft}}}:row);
  if(!save()){group.media=old;status.textContent='Crop could not be saved on this device. Your previous crop is unchanged.';return;}
  if(group.standalone&&group.cloudRevision){
   saveCrop.disabled=true;saveCrop.textContent='Syncing crop…';
   status.textContent='Crop saved on this device. Syncing the updated crop to your portfolio…';
   try{
    await syncPortfolio(group,group.cloudShared===true,status,false);
    if(d.open&&owner()===account)browse(group);
   }catch(error){
    status.textContent='Crop saved on this device, but cloud sync failed: '+(error?.message||'Please retry the crop sync.');
    saveCrop.disabled=false;saveCrop.textContent='Retry crop sync';
   }
  }else{
   status.textContent='Crop saved on this device. Use Sync / publish in the portfolio to share this crop across devices.';
   saveCrop.textContent='Crop saved locally';
   // Return to the media folder after a local save, just as we do after cloud sync.
   // This lets the owner immediately review the saved crop or reopen the editor.
   if(d.open&&owner()===account){
    d.close();
    browse(group);
    const reader=dialog;
    const notice=el('small','sv-media-note','Crop saved on this device. Sync / publish to share it across devices.');
    notice.setAttribute('role','status');
    reader?.querySelector('.sv-list')?.before(notice);
   }
  }
 },'sv-primary');saveCrop.disabled=true;
 d.append(actions,status,saveCrop);let url='';d.onclose=()=>{if(video)media.pause();if(url)URL.revokeObjectURL(url);d.remove();if(dialog===d)dialog=null};document.body.append(d);d.showModal();
 const loaded=()=>{const w=video?media.videoWidth:media.naturalWidth,h=video?media.videoHeight:media.naturalHeight;if(!w||!h)return;ratio=w/h;frame.style.setProperty('--source-ratio',String(ratio));ready=true;saveCrop.disabled=false;paint()};
 media.addEventListener(video?'loadedmetadata':'load',loaded);media.addEventListener('error',()=>{status.textContent='Media could not be decoded.'});
 portfolioBlob(group,account,m).then(blob=>{if(!d.open||owner()!==account)return;if(!blob){status.textContent='Media unavailable on this device.';return}url=URL.createObjectURL(blob);media.src=url}).catch(()=>{if(d.open)status.textContent='Media could not be loaded.'});
}
function browse(group){
 if((!visitor()&&(!uid||uid!==owner()))||!parent)return;
 dialog?.close();
 const d=dialog=el('dialog','sv-dialog sv-contents');
 d.setAttribute('aria-label',group.name);
 const close=button('×',()=>d.close(),'sv-close');close.setAttribute('aria-label','Close folder');
 const heading=el('h3','',group.name);heading.prepend(groupMark(group));
 const list=el('div','sv-list');
 const portfolio=group.kind==='portfolio',active=pageIndex(group);
 for(const key of group.members){
  const w=widgets().find(item=>id(item)===key);if(!w)continue;
  const item=button(label(w),()=>{d.close();if(visitor()){const anchor=w.parentElement?.querySelector('[data-sv-anchor]');(w.hasAttribute('data-sv-away')?anchor:w)?.scrollIntoView({block:'center'});return}launch(w)});
  item.prepend(icon(w));list.append(item);
 }
 for(const link of (visitor()?[]:group.links.filter(l=>!portfolio||onPage(l,active)))){
  const a=el('a','',link.title);a.href=link.href;a.rel='noopener noreferrer';a.target='_blank';a.prepend(el('span','sv-symbol','↗'));list.append(a);
 }
 if(!visitor()||group.cloudPublic)for(const m of groupMedia(group).filter(m=>!portfolio||onPage(m,active))){
  const item=mediaPreview(list,d,uid,m,null,portfolio?group:null);
  if(portfolio&&!visitor()){item.classList.add('sv-portfolio-media-cell');item.dataset.mediaId=m.id;bindPortfolioMove(list,item,m,(from,to)=>{if(persistPageMedia(group,active,from,to))browse(group)});}
  if(!visitor()&&/^(image|video)\//.test(m.type))item.append(button(m.type.startsWith('video/')?'Crop video':'Crop image',()=>adjustPortfolioImage(group,m),'sv-adjust-image'));
 }
 if(!list.children.length)list.append(el('p','','No visible widgets or media in this folder.'));
 d.append(close,heading);if(group.cloudPublic){d.append(pageTabs(group,i=>{group.activePage=i;browse(group)},true));}if(portfolio&&!visitor()){
  d.append(pageTabs(group,i=>{const previous=group.activePage;group.activePage=i;if(save())browse(group);else group.activePage=previous},true));
  const tools=el('div','sv-page-editor'),name=el('input','sv-page-name');name.type='text';name.maxLength=48;name.value=portfolioPages(group)[active].title;name.placeholder='Comp card, Castings…';name.setAttribute('aria-label','Rename current page');
  const rename=()=>{const previous=group.pages,pages=portfolioPages(group);pages[active].title=name.value.trim()||'Page '+(active+1);group.pages=pages;if(save())browse(group);else group.pages=previous;};
  name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();rename()}};
  const add=button('+ Page',()=>{const previous=group.pages,previousActive=group.activePage,pages=portfolioPages(group);if(pages.length>=5)return;pages.push({title:'Page '+(pages.length+1)});group.pages=pages;group.activePage=pages.length-1;if(save())browse(group);else{group.pages=previous;group.activePage=previousActive}},'sv-page-add');add.disabled=portfolioPages(group).length>=5;
  tools.append(name,button('Rename',rename,'sv-page-rename'),add);d.append(tools);
  if(group.standalone){const bar=el('div','sv-page-editor'),visibility=el('label',''),check=el('input',''),status=el('small','sv-cloud-status',group.cloudShared?'Public · sync to update':'Private · sync to use on other devices');check.type='checkbox';check.checked=group.cloudShared===true;visibility.append(check,document.createTextNode(' Show on public Studio'));const sync=button('Sync / publish',async b=>{b.disabled=true;try{await syncPortfolio(group,check.checked,status)}catch(e){status.textContent=e.message||'Cloud sync failed. Your local files are intact.'}finally{b.disabled=false}},'sv-page-rename');bar.append(visibility,sync,status);d.append(bar);}
 }d.append(list);if(!visitor())d.append(button(group.kind==='portfolio'?'Edit portfolio':'Edit folder',()=>edit(group),'sv-edit'),button('+ Add media',()=>edit(group,true),'sv-edit'));
 document.body.append(d);d.onclose=()=>{d.remove();if(dialog===d)dialog=null};d.showModal();
}
function edit(group,showMedia=false){
 if(!uid||uid!==owner()||!parent)return;
 dialog?.close();
 const d=dialog=el('dialog','sv-dialog'),all=widgets(),existing=state.groups.includes(group);
 d.setAttribute('aria-label',group.name);
 d.append(button('×',()=>d.close(),'sv-close'),el('h3','',existing?group.name:group.kind==='portfolio'?'New portfolio':'New folder'));
 const values=fields(d,group),list=el('div','sv-list'),choices=el('details','sv-choices');
 const isPortfolio=group.kind==='portfolio',pages=portfolioPages(group);const visibility=el('input','');visibility.type='checkbox';visibility.checked=group.cloudShared===true||(!existing&&isPortfolio);if(isPortfolio&&group.standalone){const field=el('label','sv-portfolio-visibility');field.append(visibility,document.createTextNode(' Show portfolio on my public Studio'));d.append(field,el('small','sv-media-note','Public media is visible to visitors only if your profile is public. Uncheck to keep media private across devices.'));}let selectedPage=pageIndex(group);const pageSelects=[];const pageEditor=el('div','sv-page-editor');
 function refreshPageSelect(select){const prior=Number(select.value||0);select.replaceChildren(...pages.map((p,i)=>{const o=el('option','',String(i+1)+' · '+p.title);o.value=String(i);return o}));select.value=String(Math.min(prior,pages.length-1))}
 function assignment(i){const select=el('select','sv-page-assignment');select.setAttribute('aria-label','Portfolio page');refreshPageSelect(select);select.value=String(Math.min(Math.max(0,Number(i)||0),pages.length-1));pageSelects.push(select);return select;}
 if(isPortfolio){
  const active=assignment(selectedPage),title=el('input',''),tone=el('input','sv-page-color');
  title.type='text';title.maxLength=48;title.setAttribute('aria-label','Page title');title.value=pages[selectedPage].title;
  tone.type='color';tone.value=pages[selectedPage].color||pageColors[selectedPage];tone.setAttribute('aria-label','Page tab color');
  active.onchange=()=>{selectedPage=Number(active.value);title.value=pages[selectedPage].title;tone.value=pages[selectedPage].color||pageColors[selectedPage]};
  title.onchange=()=>{pages[selectedPage].title=title.value.trim()||'Page '+(selectedPage+1);pageSelects.forEach(refreshPageSelect)};
  tone.oninput=()=>{pages[selectedPage].color=tone.value.toUpperCase()};
  const add=button('+ Add page',()=>{if(pages.length>=5)return;pages.push({title:'Page '+(pages.length+1),color:pageColors[pages.length%pageColors.length]});selectedPage=pages.length-1;pageSelects.forEach(refreshPageSelect);active.value=String(selectedPage);title.value=pages[selectedPage].title;tone.value=pages[selectedPage].color;add.disabled=pages.length>=5;count.textContent=pages.length+' / 5 pages';},'sv-page-add');
  const count=el('small','',pages.length+' / 5 pages');add.disabled=pages.length>=5;pageEditor.append(active,title,tone,add,count);d.append(pageEditor);
 }
 choices.append(el('summary','','Choose widgets'));choices.open=!existing;
 const checked=new Map(),unavailable=group.members.filter(k=>!all.some(w=>id(w)===k));
 for(const w of all){
  if(state.groups.some(g=>g!==group&&g.members.includes(id(w))))continue;
  const row=el('label',''),check=el('input','');check.type='checkbox';check.checked=group.members.includes(id(w));
  checked.set(id(w),check);row.append(check,label(w));choices.append(row);
  if(check.checked){const item=button(label(w),()=>{d.close();launch(w)});item.prepend(icon(w));list.append(item)}
 }
 const links=el('div','sv-links'),error=el('p','sv-error');error.setAttribute('role','alert');
 const rows=new Map();
 function addLink(title='',href='',page=selectedPage){
  const row=el('div','sv-row'),titleBox=el('input',''),url=el('input','');
  titleBox.placeholder='Title';titleBox.maxLength=80;titleBox.value=title;url.type='url';url.placeholder='https://…';url.value=href;
  titleBox.setAttribute('aria-label','Link title');url.setAttribute('aria-label','Artwork or portfolio URL');
  const assignmentField=isPortfolio?assignment(page):null;row.append(titleBox,url);if(assignmentField)row.append(assignmentField);row.append(button('−',()=>{rows.delete(row);row.remove()}));links.append(row);rows.set(row,{titleBox,url,assignmentField});
 }
 for(const link of group.links){
  const a=el('a','',link.title);a.href=link.href;a.rel='noopener noreferrer';a.target='_blank';list.append(a);addLink(link.title,link.href,link.page||0);
 }
 const manage=el('details','sv-choices');manage.append(el('summary','','Artwork & portfolio links'),links,button('+ Add link',()=>addLink()));
 const account=uid,media=new Map(groupMedia(group).map(m=>[m.id,{meta:m}])),mediaSection=el('details','sv-choices sv-media-section'),mediaList=el('div','sv-media-list'),picker=el('input','sv-media-picker');
 picker.type='file';picker.multiple=true;picker.accept='image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/ogg,audio/webm,audio/aac';picker.hidden=true;picker.setAttribute('aria-label','Choose portfolio media files');
 const upload=button('+ Add media',()=>picker.click(),'sv-media-add');
 function drawMedia(entry){
  const labelMeta=isPortfolio?{...entry.meta,name:(String(group.name||'Portfolio').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'')||'portfolio')+'-'+([...media.keys()].indexOf(entry.meta.id)+1)}:entry.meta;
  const row=mediaPreview(mediaList,d,account,labelMeta,entry.file,isPortfolio&&existing?group:null);
  if(isPortfolio){const select=assignment(entry.meta.page||0);select.onchange=()=>{entry.meta={...entry.meta,page:Number(select.value)}};row.append(select);}
  const remove=button('Remove',()=>{media.delete(entry.meta.id);row.remove()},'sv-media-remove');remove.setAttribute('aria-label','Remove '+entry.meta.name);row.append(remove);
 }
 mediaSection.append(el('summary','','Media uploads'),el('small','sv-media-note','Photos, videos and audio are backed up to your account when you save. Public portfolios are visible on your public Studio. Maximum 40 MB per file.'),upload,picker,mediaList);
 mediaSection.open=showMedia||group.kind==='portfolio'||media.size>0;
 picker.addEventListener('change',()=>{
  error.textContent='';
  for(const file of picker.files||[]){
   if(!mediaTypes.test(file.type)||!file.size||file.size>40*1024*1024){error.textContent='Choose a supported nonempty photo, video or audio file under 40 MB.';continue}
   const meta={id:crypto.randomUUID(),name:file.name.slice(0,120),type:file.type,size:file.size,...(isPortfolio?{page:selectedPage}:{})};
   const entry={meta,file};media.set(meta.id,entry);drawMedia(entry);
  }
  picker.value='';
 });
 for(const entry of media.values())drawMedia(entry);
 d.append(list,choices,mediaSection,manage,error);
 const actions=el('div','sv-actions');
 if(existing)actions.append(button('Move to Archive',async()=>{
  if(!confirm('Move this '+(group.kind==='portfolio'?'portfolio':'folder')+' to Archive? Saved links and media will be kept.'))return;
  try{if(await archiveGroup(group))d.close()}catch(error){error.textContent=error?.message||'This item could not be archived.'}
 },'sv-archive-group'));
 actions.append(button(group.kind==='portfolio'?'Save portfolio':'Save folder',async submit=>{
  const members=[...unavailable,...[...checked].filter(([,v])=>v.checked).map(([k])=>k)];
  if(!members.length&&!group.standalone){error.textContent='Choose at least one widget to anchor your folder.';choices.open=true;return}
  const links=[];
  for(const {titleBox,url,assignmentField} of rows.values()){
   if(!url.value&&!titleBox.value)continue;
   try{const u=new URL(url.value);if(u.protocol!=='https:'||u.username||u.password)throw Error();
    links.push({title:titleBox.value.trim()||u.hostname,href:u.href,...(isPortfolio?{page:Number(assignmentField.value)}:{})});
   }catch{error.textContent='Use an HTTPS address for each link.';manage.open=true;url.focus();return}
  }
  const staged=[],previous={...group},oldGroups=[...state.groups],next=[...media.values()],removed=groupMedia(group).filter(m=>!media.has(m.id));
  if(submit.disabled)return;submit.disabled=true;upload.disabled=true;picker.disabled=true;mediaList.inert=true;error.textContent='Saving media…';
  try{
   for(const entry of next)if(entry.file){await mediaStore(account,entry.meta.id,'put',entry.file);staged.push(entry.meta.id)}
   if(owner()!==account||uid!==account||!d.open)throw Error('Save cancelled because the editor or account changed.');
   Object.assign(group,values(),{members,links,media:next.map(entry=>entry.meta),...(isPortfolio?{pages,activePage:selectedPage}:{})});if(!existing&&!state.groups.some(g=>groupIdentity(g)===groupIdentity(group)))state.groups.push(group);
   if(!existing&&group.standalone){if(state.mode==='slide')revealSelection='standalone:'+group.standalone;if(state.mode==='icons')focus='standalone:'+group.standalone;}
   if(!save()){Object.assign(group,previous);state.groups=oldGroups;throw Error('Folder could not be saved.')}
   for(const m of removed)mediaStore(account,m.id,'delete').catch(()=>{});
   if(isPortfolio&&group.standalone){try{await syncPortfolio(group,visibility.checked,error)}catch(e){error.textContent='Saved on this device; cloud publication not confirmed: '+(e.message||'Retry sync from the portfolio.');submit.textContent='Retry cloud sync';return}}
   d.close();
  }catch(e){for(const id of staged)mediaStore(account,id,'delete').catch(()=>{});error.textContent=e.message||'Unable to save media.'}
  finally{submit.disabled=false;upload.disabled=false;picker.disabled=false;mediaList.inert=false}
 },'sv-primary'));
 d.append(actions);document.body.append(d);d.onclose=()=>{d.remove();if(dialog===d)dialog=null};d.showModal();
}
let over=null,timer,armed=false,cue;
function cancel(){clearTimeout(timer);cue?.remove();over=null;armed=false}
function target(a){
 const w=document.elementFromPoint(a.x,a.y)?.closest('[data-widget-id]');
 if(!w||w===a.widget||w.parentElement!==a.parent)return null;
 const r=w.getBoundingClientRect();
 return Math.abs(a.x-r.left-r.width/2)<r.width*.39&&Math.abs(a.y-r.top-r.height/2)<r.height*.43?w:null;
}
function hover(a){
 if(!uid||state.mode!=='grid'||focus||a.widget.hasAttribute('data-sv-anchor'))return;
 const w=target(a);if(w===over)return;cancel();if(!w)return;over=w;
 timer=setTimeout(()=>{
  if(!w.isConnected||target(a)!==w)return cancel();
  armed=true;const r=w.getBoundingClientRect();
  cue=el('div','sv-cue','Release to group');cue.prepend(folder());cue.style.left=r.left+r.width/2+'px';cue.style.top=r.top+r.height/2+'px';document.body.append(cue);
 },2500);
}
function drop(a,abort){
 const w=over,ready=!abort&&armed&&w&&target(a)===w&&uid&&uid===owner();cancel();
 if(!ready)return false;
 const group=state.groups.find(g=>g.members.includes(id(w)))||{name:'New folder',color:'auto',members:[id(w)],links:[]};
 if(!state.groups.includes(group))state.groups.push(group);
 group.members.push(id(a.widget));save();requestAnimationFrame(()=>edit(group));return true;
}
function setMode(mode){if(!uid||uid!==owner()||!['grid','slide','icons'].includes(mode))return;state.mode=mode;focus='';save();}
function slideControls(items){
 const nav=el('section','sv-rail sv-slide'),foot=el('div','sv-foot'),caption=el('strong','');
 nav.setAttribute('aria-label','Studio slide controls');
 const cards=items.map(x=>x.w);let at=Math.max(0,cards.findIndex(w=>nodeKey(w)===(revealSelection||slideSelection)));revealSelection='';
 let positions=[],painted=-1,geometryDirty=true,geometryWidth=0;
 const measure=()=>{const padding=parseFloat(getComputedStyle(parent).paddingLeft)||0;positions=cards.map(w=>Math.max(0,w.offsetLeft-padding));geometryWidth=parent.clientWidth;geometryDirty=false};
 const left=w=>{if(geometryDirty||geometryWidth!==parent.clientWidth)measure();return positions[cards.indexOf(w)]||0};
 const choose=(i,scroll=false)=>{
  if(!cards.length){caption.textContent='No widgets yet';return}
  at=Math.max(0,Math.min(i,cards.length-1));slideSelection=nodeKey(cards[at]);
  if(painted!==at){painted=at;caption.textContent=(at+1)+' / '+cards.length+'  ·  '+label(cards[at]);
  cards.forEach((w,j)=>{
   const distance=j-at,depth=Math.abs(distance),scale=depth===0?1:Math.max(.62,Math.pow(.87,depth));
   w.style.setProperty('--sv-stack-depth',String(depth));
   w.style.setProperty('--sv-stack-scale',String(scale));
   w.style.setProperty('--sv-stack-origin',distance<0?'right bottom':'left bottom');
   w.toggleAttribute('data-sv-slide-active',j===at);
  });}
  if(scroll)parent.scrollTo({left:left(cards[at]),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 };
 const back=button('‹',()=>choose(at-1,true)),next=button('›',()=>choose(at+1,true)),grid=button('Classic grid',()=>setMode('grid'),'sv-grid-return');
 back.setAttribute('aria-label','Previous widget');next.setAttribute('aria-label','Next widget');
 foot.append(back,caption,next,grid);nav.append(foot);
 let pending=false;parent.onscroll=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(!nav.isConnected||!cards.length)return;if(geometryDirty||geometryWidth!==parent.clientWidth)measure();const x=parent.scrollLeft;let nearest=0;for(let j=1;j<positions.length;j++)if(Math.abs(positions[j]-x)<Math.abs(positions[nearest]-x))nearest=j;choose(nearest)})};
 parent.onkeydown=e=>{if(e.target!==parent)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();choose(at+(e.key==='ArrowRight'?1:-1),true)}};
 // Wheel scrolling stays native; trackpads, touch, keyboard and arrows work.
 choose(at);requestAnimationFrame(()=>{if(nav.isConnected&&cards.length)parent.scrollTo({left:left(cards[at]),behavior:'instant'})});return nav;
}
function launcher(items){
 const mode=state.mode,nav=el('section','sv-rail sv-'+mode);
 nav.setAttribute('aria-label','Studio widgets');
 if(focus){nav.append(button('‹ All widgets',()=>{focus='';signature='';render()}),button('Classic grid',()=>setMode('grid'),'sv-grid-return'));return nav}
 const strip=el('div','sv-strip'),caption=el('strong',''),foot=el('div','sv-foot'),menu=el('div','sv-menu');
 let at=0;
 const tiles=items.map(({w,g},i)=>{
  const name=g?.name||label(w);
  const b=button(name,()=>{
   select(i,true);
   if(mode==='slide'){if(g)browse(g);else launch(w)}
   else{menu.hidden=false;b.setAttribute('aria-expanded','true')}
  },'sv-tile');
  b.setAttribute('aria-label',name);b.dataset.svCrossbarKey=nodeKey(w);b.replaceChildren(g?groupMark(g):icon(w),el('span','sv-name',name));
  if(mode==='icons')b.setAttribute('aria-expanded','false');
  strip.append(b);return b;
 });
 function select(index,scroll){
  at=Math.max(0,Math.min(index,tiles.length-1));
  if(!tiles.length)return;
  const {w,g}=items[at];caption.textContent=(at+1)+' / '+items.length+'  ·  '+(g?.name||label(w));
  tiles.forEach((b,i)=>{
   b.classList.toggle('sv-active',i===at);b.style.setProperty('--depth',Math.min(Math.abs(i-at),3));
   if(mode==='icons')b.setAttribute('aria-expanded','false');
  });
  if(scroll)strip.scrollTo({left:tiles[at].offsetLeft-tiles[0].offsetLeft,behavior:'instant'});
  menu.hidden=true;menu.replaceChildren();
  if(g){
   menu.append(button(g.kind==='portfolio'?'Open clipboard':'Open folder',()=>browse(g)));
   for(const member of widgets().filter(v=>g.members.includes(id(v))))menu.append(button(label(member),()=>launch(member)));
   menu.append(button('Edit folder',()=>edit(g)));
  }else{
   menu.append(button('Open '+label(w),()=>launch(w)),button('Show widget',()=>{focus=nodeKey(w);signature='';render()}));
   if(id(w))menu.append(button('New folder',()=>edit({name:'New folder',members:[id(w)],links:[]})));
  }
 }
 const step=dir=>{select(at+dir,true);tiles[at]?.focus({preventScroll:true})};
 const back=button('‹',()=>step(-1)),next=button('›',()=>step(1));
 back.setAttribute('aria-label','Previous widget');next.setAttribute('aria-label','Next widget');
 foot.append(back,caption,next,button('Classic grid',()=>setMode('grid'),'sv-grid-return'));nav.append(strip,foot,menu);
 strip.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
  if(e.key==='Escape')select(at,false);
 };
 strip.onwheel=e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
  if(e.deltaY>0?at===tiles.length-1:at===0)return;
  e.preventDefault();strip.scrollLeft+=e.deltaY;
 };
 let pending=false;
 strip.onscroll=()=>{
  if(pending)return;pending=true;
  requestAnimationFrame(()=>{pending=false;if(!strip.isConnected||!tiles.length)return;
   const distance=b=>Math.abs(b.offsetLeft-tiles[0].offsetLeft-strip.scrollLeft);
   const nearest=tiles.reduce((a,b)=>distance(a)<distance(b)?a:b);
   const i=tiles.indexOf(nearest);if(i!==at)select(i,false);
  });
 };
 const selected=items.findIndex(({w,g})=>!g&&moduleMatches(nodeKey(w),$('#moduleWorkspace')?.dataset.moduleKey));
 select(Math.max(0,selected),false);return nav;
}
// Crossbar stays available inside a widget app. Mirror only genuine section
// tabs, forwarding activation to their original controls (no copied state).
const moduleAliases={sqwib:'notes',sqwidz:'notes',lwazi:'tools',room:'rooms',myfeed:'feed',journal:'diary',visualz:'projects',project:'projects',politique:'politc'};
function moduleMatches(a,b){return !!b&&(moduleAliases[String(a).toLowerCase()]||String(a).toLowerCase())===b}
const sectionGroups='.module-heading :is(.module-heading-versions,.calendar-modes,.calendar-view-tabs,.booth-tabs,.bookiniz-tabs,.diary-section-nav,.visualz-tabs,.room-mode-tabs,.room-heading-tabs,.stream-radio-modes,.politique-section-tabs,.stream-channels,.shop-switch),.module-heading [role="tablist"],:is(.calendar-view-tabs,.room-heading-tabs,.stream-radio-modes)';
function syncCrossbar(){
 crossbarQueued=false;
 if(!rail||!rail.classList.contains('sv-icons')||!uid||uid!==owner())return;
 const workspace=$('#moduleWorkspace'),body=$('#moduleWorkspaceBody'),open=workspace&&!workspace.hidden&&workspace.dataset.moduleKey&&body&&workspace.closest('.module-view');
 if(!open){
  rail.classList.remove('sv-module-crossbar');rail.querySelector('.sv-module-sections')?.remove();
  rail.querySelectorAll('[data-sv-crossbar-key][aria-current]').forEach(b=>b.removeAttribute('aria-current'));
  if(parent&&rail.parentElement!==parent.parentElement)parent.before(rail);
  return;
 }
 rail.classList.add('sv-module-crossbar');
 if(rail.parentElement!==body.parentElement)body.before(rail);
 const key=workspace.dataset.moduleKey;
 for(const b of rail.querySelectorAll('[data-sv-crossbar-key]')){
  if(moduleMatches(b.dataset.svCrossbarKey,key)){if(b.getAttribute('aria-current')!=='page')b.setAttribute('aria-current','page')}
  else b.removeAttribute('aria-current');
 }
 const source=[...new Set([...workspace.querySelectorAll(sectionGroups)].flatMap(n=>[...n.querySelectorAll('button,[role="tab"],a[href]')]))].filter(n=>!n.hidden&&!n.closest('[hidden]')&&getComputedStyle(n).display!=='none'&&n.textContent.trim());
 let row=rail.querySelector('.sv-module-sections');
 if(!source.length){row?.remove();return}
 if(!row){row=el('nav','sv-module-sections');row.setAttribute('aria-label','Current widget sections');rail.append(row)}
 const values=source.map(n=>({label:(n.getAttribute('aria-label')||n.textContent).trim().replace(/\s+/g,' '),active:n.getAttribute('aria-selected')==='true'||n.getAttribute('aria-pressed')==='true'||n.classList.contains('active')||n.classList.contains('is-active'),disabled:!!n.disabled||n.getAttribute('aria-disabled')==='true'}));
 const stamp=JSON.stringify([key,values]);
 if(row.dataset.stamp===stamp&&row._sources?.every((n,i)=>n===source[i]))return;
 row.dataset.stamp=stamp;row._sources=source;row.replaceChildren(el('span','sv-section-label','Sections'));
 values.forEach((v,i)=>{const b=button(v.label,()=>{if(source[i].isConnected&&!source[i].disabled)source[i].click();queueCrossbar()},'sv-section-choice');b.disabled=v.disabled;b.setAttribute('aria-pressed',String(v.active));row.append(b)});
}
function queueCrossbar(){if(!crossbarQueued){crossbarQueued=true;requestAnimationFrame(syncCrossbar)}}
const sectionObserver=new MutationObserver(records=>{if(records.some(record=>record.target.closest?.('#moduleWorkspace')&&!record.target.closest?.('.sv-rail')))queueCrossbar()});
sectionObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-selected','aria-pressed','aria-disabled','disabled']});
document.addEventListener('biglwa:module-open',()=>{syncCrossbar();queueCrossbar()});
document.addEventListener('biglwa:module-close',()=>{syncCrossbar();queueCrossbar()});
function folderTile(g){
 const portfolio=g.kind==='portfolio';
 const shell=el('div','sv-shell'+(portfolio?' sv-portfolio':'')),cover=portfolio?el('div','sv-cover',g.name):button(g.name,()=>browse(g),'sv-cover');
 if(portfolio)cover.setAttribute('aria-label','Portfolio preview. Use the green marker to open.');
 const ink=color(g.color);
 shell.style.setProperty('--portfolio-accent',ink);
 const light=[1,3,5].reduce((sum,i,k)=>{
  const channel=parseInt(ink.slice(i,i+2),16)/255;
  return sum+[.2126,.7152,.0722][k]*(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
 },0);
 cover.style.setProperty('--text',light>.17?'#111820':'white');
 const active=pageIndex(g),pages=portfolioPages(g);
 const count=g.members.length+g.links.length+(!visitor()||g.cloudPublic?groupMedia(g).length:0);
 cover.replaceChildren(groupMark(g),el('strong','',g.name),el('small','',count+(count===1?' item':' items')));
 if(portfolio&&(!visitor()||g.cloudPublic)){const stack=el('span','sv-paper-stack');stack.setAttribute('aria-hidden','true');for(let i=pages.length-1;i>=0;i--){const sheet=el('i','sv-portfolio-sheet');sheet.style.setProperty('--sheet',String(i));sheet.style.setProperty('--tilt',String(i===0?0:i%2?(-2-i):2+i)+'deg');stack.append(sheet);}cover.prepend(stack);const heading=el('span','sv-cover-heading');heading.append(el('strong','sv-portfolio-widget-title',g.name),el('small','sv-cover-page',pages[active].title));cover.querySelector('strong')?.remove();cover.querySelector('small')?.remove();cover.append(heading);shell.dataset.pages=String(pages.length);if(groupMedia(g).some(m=>onPage(m,active))&&!g.folded){shell.classList.add('has-page-media');coverMedia(shell,g,uid);}}
 const controls=el('div','sv-lights');
 function lightButton(name,tone,fn){
  const b=button('',fn,'sv-'+tone);if(portfolio)b.classList.add('sv-marker');b.title=name;b.setAttribute('aria-label',name);controls.append(b);
 }
 lightButton(g.kind==='portfolio'?'Open portfolio':'Open folder','green',()=>browse(g));
 if(!visitor()){
 lightButton(g.folded?'Expand folder':'Minimize folder','yellow',()=>{g.folded=!g.folded;save()});
 lightButton('Move '+(portfolio?'portfolio':'folder')+' to Archive','red',async()=>{if(!confirm('Move this '+(portfolio?'portfolio':'folder')+' to Archive? You can restore it later.'))return;if(await archiveGroup(g))schedule()});
 }
 shell.classList.toggle('is-folded',!!g.folded);
 shell.prepend(cover);
 if(portfolio){const tabs=pageTabs(g,i=>{const previous=g.activePage;g.activePage=i;if(visitor()){signature='';schedule();return}if(!save())g.activePage=previous;});shell.append(tabs);}
 shell.append(controls);return shell;
}

/* Private Body stationery. Calendar rows are derived, never copied from news or provider feeds. */
const PAPER_KEY='biglwaModule_calendar';
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function weekBounds(now=new Date()){const start=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);start.setDate(start.getDate()-((start.getDay()+6)%7));const end=new Date(start);end.setDate(end.getDate()+7);return [dateKey(start),dateKey(end)]}
function ownCalendarRows(rows,start,end){return (Array.isArray(rows)?rows:[]).filter(r=>r&&typeof r.title==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')&&r.date>=start&&r.date<end&&!r.url&&!r.google&&!r.provider&&(r.source==='member'||(!r.source&&String(r.meta||'').startsWith(r.date)))).map(r=>({key:'cal:'+String(r.id||JSON.stringify([r.date,r.time||'',r.title])),title:r.title.slice(0,180),date:r.date,time:String(r.time||'').slice(0,10)})).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));}
function paperStoreKey(){return window.BigLWAStoragePolicy?.accepted?.(PAPER_KEY)?PAPER_KEY:PAPER_KEY+':'+uid}
function paperReady(){return !!uid&&uid===owner()&&(!window.BigLWAStoragePolicy?.accepted?.(PAPER_KEY)||window.BigLWAAccountStorage?.uid===uid);}
function plannerRecords(){if(!paperReady())return [];try{const a=JSON.parse(localStorage.getItem(paperStoreKey())||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function readPaper(){return plannerRecords().filter(p=>p?.recordType==='body-paper'&&typeof p.id==='string'&&['sticky','check'].includes(p.kind)).slice(0,30)}
function writePaper(items){if(!paperReady()){alert('Wait for your account to finish restoring.');return false;}try{const other=plannerRecords().filter(r=>r?.recordType!=='body-paper');localStorage.setItem(paperStoreKey(),JSON.stringify([...other,...items.map(p=>({...p,recordType:'body-paper'}))]));return true}catch(e){alert(e.message||'Could not save your stationery.');return false}}
function changePaper(id,fn){const all=readPaper(),item=all.find(p=>p.id===id);if(!item)return false;fn(item,all);return writePaper(all)}
function addPaper(kind){if(readPaper().length>=30){alert('You can add up to 30 paper widgets.');return}const all=readPaper(),paper={id:crypto.randomUUID(),kind,title:kind==='sticky'?'Sticky Note':'Things to do',text:'',tasks:[],syncCalendar:false,weekly:false,week:weekBounds()[0],calendarDone:{}};all.push(paper);if(writePaper(all)){if(state.mode==='slide')revealSelection='paper:'+paper.id;if(state.mode==='icons')focus='paper:'+paper.id;signature='';schedule();}}
function personalCalendar(){return plannerRecords().filter(r=>r?.recordType==='personal-calendar-event'&&r.source==='member')}
function syncPaper(){if(!parent)return;const existing=[...parent.querySelectorAll(':scope > [data-sv-paper]')];if(!uid||uid!==owner()){existing.forEach(n=>n.remove());return}const all=readPaper(),bounds=weekBounds(),calendar=ownCalendarRows(personalCalendar(),...bounds);let rolled=false;for(const p of all){if(p.kind==='check'&&p.weekly&&p.week!==bounds[0]){p.week=bounds[0];p.tasks=(p.tasks||[]).map(t=>({...t,done:false}));p.calendarDone={};rolled=true;}}if(rolled)writePaper(all);for(const n of existing)if(!all.some(p=>p.id===n.dataset.svPaper))n.remove();for(const p of all){let tile=existing.find(n=>n.dataset.svPaper===p.id);const stamp=JSON.stringify([p,p.syncCalendar?calendar:[]]);if(tile?.dataset.paperStamp===stamp)continue;if(tile?.contains(document.activeElement)&&document.activeElement.matches('input[type=text],textarea'))continue;const next=paperTile(p,calendar);next.dataset.paperStamp=stamp;if(tile)tile.replaceWith(next);else parent.append(next);signature='';}}
function standaloneHandle(name){const b=el('button','widget-drag-handle sv-standalone-handle');b.innerHTML='<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="3" cy="3" r="1" fill="currentColor"/><circle cx="9" cy="3" r="1" fill="currentColor"/><circle cx="3" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="9" r="1" fill="currentColor"/></svg>';b.type='button';b.dataset.studioDragHandle='';b.title='Move '+name;b.setAttribute('aria-label','Move '+name);return b;}
function paperTile(p,calendar){const tile=el('article','sv-standalone-tile sv-paper sv-paper-'+p.kind);tile.dataset.svPaper=p.id;const title=el('input','sv-paper-title');title.type='text';title.maxLength=80;title.value=p.title||'';title.setAttribute('aria-label','Widget title');const update=fn=>{if(changePaper(p.id,fn)){signature='';schedule();}};title.onchange=()=>update(q=>q.title=title.value.trim()|| (q.kind==='sticky'?'Sticky Note':'Things to do'));const close=button('×',()=>{if(confirm('Remove this '+(p.kind==='sticky'?'sticky note':'check')+'?')){const all=readPaper().filter(q=>q.id!==p.id);if(writePaper(all))schedule();}},'sv-paper-remove');close.setAttribute('aria-label','Remove '+p.title);const head=el('header','sv-paper-header');head.append(title,close);tile.append(standaloneHandle(p.title||'note'),head);
 if(p.kind==='sticky'){const note=el('textarea','sv-paper-note');note.value=p.text||'';note.maxLength=12000;note.placeholder='Leave yourself a little reminder…';note.setAttribute('aria-label','Sticky note text');note.oninput=()=>{changePaper(p.id,q=>q.text=note.value)};note.onblur=schedule;tile.append(note);return tile;}
 const columns=el('div','sv-paper-columns');['THINGS TO DO','DATE','✓'].forEach(s=>columns.append(el('span','',s)));tile.append(columns);const list=el('div','sv-paper-list');const row=(task,derived=false)=>{const line=el('div','sv-paper-row'),copy=el('span','',task.title),date=el('time','',task.date||''),check=el('input','');check.type='checkbox';check.checked=derived?!!p.calendarDone?.[task.key]:!!task.done;check.setAttribute('aria-label','Complete '+task.title);check.onchange=()=>update(q=>{if(derived){q.calendarDone=q.calendarDone||{};q.calendarDone[task.key]=check.checked;}else{const t=q.tasks.find(t=>t.id===task.id);if(t)t.done=check.checked;}});if(check.checked)line.classList.add('is-done');if(!derived){const del=button('×',()=>update(q=>q.tasks=q.tasks.filter(t=>t.id!==task.id)),'sv-paper-task-remove');del.setAttribute('aria-label','Remove task '+task.title);copy.append(del);}line.append(copy,date,check);list.append(line);};for(const task of p.tasks||[])row(task);if(p.syncCalendar)for(const task of calendar)row(task,true);tile.append(list);const form=el('form','sv-paper-add');const task=el('input','');task.type='text';task.placeholder='Add a task';task.maxLength=180;task.required=true;task.setAttribute('aria-label','New task');const add=el('button','','+');add.type='submit';add.setAttribute('aria-label','Add task');form.append(task,add);form.onsubmit=e=>{e.preventDefault();const name=task.value.trim();if(!name)return;update(q=>{q.tasks=q.tasks||[];if(q.tasks.length<100)q.tasks.push({id:crypto.randomUUID(),title:name,date:'',done:false})});task.value='';task.blur();};tile.append(form);const settings=el('div','sv-paper-settings');for(const [key,label] of [['syncCalendar','Sync my Calendar'],['weekly','Refresh every week']]){const wrap=el('label',''),input=el('input','');input.type='checkbox';input.checked=!!p[key];input.onchange=()=>update(q=>{q[key]=input.checked;if(key==='weekly')q.week=weekBounds()[0];});wrap.append(input,document.createTextNode(label));settings.append(wrap)}tile.append(settings,el('small','sv-paper-private',p.syncCalendar?'Private · '+weekBounds()[0]+' week · your own Calendar only':'Private · only you'));return tile;
}

function render(){
 queued=false;
 const who=owner()||'',current=$('#studioApp .masonry');
 if(uid!==who||parent!==current){
  cancel();dialog?.close();rail?.remove();focus='';slideSelection='';revealSelection='';signature='';if(parent){parent.removeAttribute('data-sv-slide');parent.removeAttribute('data-sv-icons');parent.removeAttribute('data-sv-replaced');parent.onscroll=null;parent.onkeydown=null;}parent=current;uid=who;state=defaults();
  if(uid)try{
   const data=JSON.parse(localStorage.getItem(key()));
   if(data&&['grid','slide','icons'].includes(data.mode)&&Array.isArray(data.groups)){
    state.mode=data.mode;state.shortcuts=data.shortcuts||{};
    state.removedStandalone=Array.isArray(data.removedStandalone)?data.removedStandalone.filter(id=>typeof id==='string').slice(-500):[];state.groups=dedupeGroups(data.groups,state.removedStandalone);if(state.groups.length!==data.groups.length)try{localStorage.setItem(key(),JSON.stringify(state))}catch{}
    for(const g of state.groups)g.links=g.links.filter(l=>/^https:\/\//i.test(l?.href));
   }
  }catch{}
  for(const b of document.querySelectorAll('.sv-shortcut')){const group=b.dataset.folderMembers.split(',');shortcut(b,group,b.dataset.svDefault||'Folder')}
 }
 loadPortfolioCloud();paintPortfolioPreviewStatus();
 if(visitor()){state={mode:'grid',groups:dedupeGroups([...cloudPublicGroups,...(publicLayout().widgetFolders||[]).filter(g=>g.kind!=='portfolio'&&!g.archived).map(g=>({...g,links:[],media:[]}))]),shortcuts:publicLayout().folderStyles||{}};}
 const select=$('#lwaStudioView'),create=$('#lwaNewFolder'),add=$('#lwaAddBodyWidget');
 if(add){add.disabled=!uid||!current;add.textContent='+ Add to Body';add.title='Add a folder, clipboard, sticky note or check';add.setAttribute('aria-label','Add to Body');}
 const toggle=$('#studioApp #sidebarCollapse');
 if(toggle){
  let row=toggle.closest('#lwaSidebarCreationRow');
  if(!row){row=el('div','sv-sidebar-create-row');row.id='lwaSidebarCreationRow';toggle.before(row);row.append(toggle)}
  const sidebar=toggle.closest('aside.sidebar'),scrollPanel=sidebar?.querySelector(':scope > .sidebar-top');
  // Keep the attached controls outside the scrolling shortcut/widget list.
  if(sidebar&&scrollPanel&&row.parentElement!==sidebar)sidebar.insertBefore(row,scrollPanel);
  row.setAttribute('role','group');row.setAttribute('aria-label','Skeleton Key panel controls');
  let plus=$('#lwaSidebarAdd',row);
  if(!plus){plus=el('button','sv-sidebar-add','+');plus.type='button';plus.id='lwaSidebarAdd';plus.title='Add to Body';plus.setAttribute('aria-label','Add to Body');row.append(plus)}
  plus.disabled=!uid||!current;
  let minus=$('#lwaSidebarMinus',row);
  if(!minus){minus=el('button','sv-sidebar-add','−');minus.type='button';minus.id='lwaSidebarMinus';minus.title='Hide Skeleton Key completely';minus.setAttribute('aria-label','Hide Skeleton Key completely');minus.addEventListener('click',e=>{e.stopPropagation();$('#studioApp')?.biglwaSetSkeletonPanel?.('bookmark');$('#biglwaSidebarShowTab')?.focus({preventScroll:true});});row.append(minus);}
  const compact=document.body.classList.contains('sidebar-collapsed'),hidden=document.body.classList.contains('biglwa-sidebar-hidden');
  plus.hidden=compact||hidden||visitor();minus.hidden=!compact||hidden||visitor();
  const edge=$('#studioApp')?.dataset.skeletonEdge||$('#studioApp')?.dataset.lwaToolbarSide||'right';
  row.dataset.edge=edge;row.dataset.mode=compact?'compact':'expanded';
  const control=compact?minus:plus,other=compact?plus:minus;
  const order=edge==='left'?[control,toggle,other]:[toggle,control,other];
  if(order.some((n,i)=>row.children[i]!==n)){const focused=document.activeElement;row.append(...order);if(order.includes(focused))focused.focus({preventScroll:true})}
  // One outer frame and one divider; legacy per-button styles cannot open a seam.
  const set=(n,k,v)=>{if(n.style.getPropertyValue(k)!==v||n.style.getPropertyPriority(k)!=='important')n.style.setProperty(k,v,'important')};
  for(const [k,v] of Object.entries({gap:'0px',border:'1px solid currentColor','border-radius':'6px',overflow:'hidden',padding:'0px',background:'transparent','align-items':'stretch','justify-content':'stretch','box-sizing':'border-box'}))set(row,k,v);
  for(const n of [toggle,plus,minus]){
   const bottom=document.documentElement.classList.contains('biglwa-ios-bottom-dock');const visible=!n.hidden;if(bottom){n.style.removeProperty('display')}else set(n,'display',visible?'flex':'none');set(n,'border','0px');set(n,'border-radius','0px');set(n,'margin','0px');set(n,'background','transparent');set(n,'box-shadow','none');set(n,'position','relative');set(n,'inset','auto');set(n,'min-width','0px');set(n,'align-items','center');set(n,'justify-content','center');set(n,'height','100%');set(n,'transform','none');
   if(n===toggle){set(n,'flex','1 1 0%');set(n,'width','auto');set(n,'max-width','none')}
   else{set(n,'flex','0 0 36%');set(n,'width','36%');set(n,'max-width','36%')}
  }
  if(!control.hidden)set(control,edge==='left'?'border-right':'border-left','1px solid currentColor');
  const shortcut=$('#saveSidebarShortcuts');if(shortcut){set(shortcut,'background','transparent');set(shortcut,'border','1px solid currentColor');set(shortcut,'border-radius','6px');set(shortcut,'box-shadow','none');}


 }
 const quick=$('#biglwaSkeletonHub .skeleton-quick-actions');
 if(quick&&!$('#lwaAddClipboard')){const clipboard=button('+ Clipboard',()=>{if(!owner()||!parent)return;edit({name:'Clipboard',kind:'portfolio',standalone:crypto.randomUUID(),members:[],links:[],color:'auto'})},'sv-clipboard-add');clipboard.id='lwaAddClipboard';quick.append(clipboard);}
 const clipboard=$('#lwaAddClipboard');if(clipboard)clipboard.disabled=!uid||!current;
 if(select){select.value=state.mode;select.disabled=!uid}
 if(create){
  create.disabled=!uid||!current;
  const closed=state.groups.filter(g=>g.closed&&!g.archived);
  const stamp=JSON.stringify([uid,closed.map(g=>g.name)]);
  if(create.dataset.closedFolders!==stamp){
   create.dataset.closedFolders=stamp;
   const host=create.parentElement;
   host.querySelectorAll('.sv-restore').forEach(b=>b.remove());
   for(const g of closed)create.after(button('Restore '+g.name,()=>{g.closed=false;g.folded=false;save()},'sv-restore'));
  }
 }
 if(!current)return;
 syncPaper();
 const all=widgets(),items=[],seen=new Set();
 const papers=[...parent.querySelectorAll(':scope > [data-sv-paper]')];
 if(focus&&!all.some(w=>nodeKey(w)===focus)&&!papers.some(w=>nodeKey(w)===focus)&&!state.groups.some(g=>'standalone:'+g.standalone===focus&&!g.closed&&!g.archived))focus='';
 const sig=JSON.stringify([aura(),uid,visitor()?window.__biglwaViewedProfile?.uid:'',state.mode,state.groups,focus,all.map(w=>[id(w),label(w)]),papers.map(nodeKey)]);
 if(sig===signature&&(!rail||rail.isConnected)&&all.every(w=>w._svMounted))return;
 signature=sig;rail?.remove();rail=null;parent.onscroll=null;parent.onkeydown=null;parent.removeAttribute('data-sv-replaced');
 parent.querySelectorAll(':scope > [data-sv-standalone]').forEach(n=>n.remove());
 for(const w of parent.children){w.removeAttribute('data-sv-slide-active');for(const prop of ['--sv-stack-depth','--sv-stack-scale','--sv-stack-origin'])w.style.removeProperty(prop);}
 for(const w of parent.children){
  if(!id(w))continue;
  w._svMounted=true;
  w.removeAttribute('data-sv-anchor');w.removeAttribute('data-sv-away');$(':scope > .sv-shell',w)?.remove();
  if(!all.includes(w))continue;
  const g=state.groups.find(v=>v.members.includes(id(w))),duplicate=g&&seen.has(g);
  if(g?.archived){w.setAttribute('data-sv-away','');continue}
  if(g?.closed&&!focus){w.setAttribute('data-sv-away','');continue}
  if(!duplicate)items.push({w,g});if(g)seen.add(g);
  if(focus?id(w)!==focus:duplicate){w.setAttribute('data-sv-away','');continue}
  if(g&&!focus&&state.mode!=='icons'){
   w.setAttribute('data-sv-anchor','');
   w.append(folderTile(g));
  }
 }
 for(const g of state.groups.filter(g=>g.standalone&&!g.members.length&&!g.closed&&!g.archived&&(!visitor()||g.cloudPublic))){
  const tile=el('article','sv-standalone-tile');tile.dataset.svStandalone=g.standalone;if(visitor()&&g.cloudPublic){tile.dataset.svPublicPortfolio=g.cloudUsername;tile.dataset.biglwaPublicVisible='1';}tile.append(folderTile(g));if(!visitor())tile.append(standaloneHandle(g.name));parent.append(tile);items.push({w:tile,g});
 }
 for(const w of papers)items.push({w,g:null});
 items.sort((a,b)=>a.w.compareDocumentPosition(b.w)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 const sliding=state.mode==='slide'&&!focus,icons=state.mode==='icons'&&!focus;
 parent.toggleAttribute('data-sv-slide',sliding);parent.toggleAttribute('data-sv-icons',icons);
 if(sliding)parent.tabIndex=0;else parent.removeAttribute('tabindex');
 for(const {w} of items){if(w.matches('[data-sv-standalone],[data-sv-paper]'))w.toggleAttribute('data-sv-away',!!focus&&nodeKey(w)!==focus)}
 if(sliding){rail=slideControls(items);parent.after(rail)}
 else if(focus||icons){rail=launcher(items);parent.before(rail);syncCrossbar()}
 window.dispatchEvent(new Event('biglwa:skeleton-layout-changed'));
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(render)}}
document.addEventListener('change',e=>{
 if(e.target.id!=='lwaStudioView'||!uid)return;
 setMode(e.target.value);
});
document.addEventListener('click',e=>{
 if(e.target.closest?.('#lwaNewFolder'))edit({name:'New folder',members:[],links:[]});
 if(e.target.closest?.('#lwaAddBodyWidget,#lwaSidebarAdd')){
  if(!uid||uid!==owner()||!parent)return;
  dialog?.close();const d=dialog=el('dialog','sv-dialog sv-add-body');d.setAttribute('aria-label','Add Body widget');
  const make=kind=>{d.close();if(['sticky','check'].includes(kind)){addPaper(kind);return;}edit({name:kind==='portfolio'?'Portfolio':'Folder',kind,standalone:crypto.randomUUID(),members:[],links:[],color:'auto'})};
  const close=button('×',()=>d.close(),'sv-close');close.setAttribute('aria-label','Close add widget');d.append(close,el('h3','','Add to Body'));
  for(const [kind,title] of [['folder','Folder'],['portfolio','Clipboard / Portfolio'],['sticky','Sticky Note'],['check','Check']]){const b=button(title,()=>make(kind),'sv-add-choice');const mark=['sticky','check'].includes(kind)?el('span','sv-paper-choice sv-paper-choice-'+kind,kind==='sticky'?'▰':'✓'):groupMark({kind,color:'auto'});mark.setAttribute('aria-hidden','true');b.setAttribute('aria-label',title);b.prepend(mark);d.append(b)}
  document.body.append(d);d.onclose=()=>{d.remove();if(dialog===d)dialog=null};d.showModal();
 }
});
const watch=new MutationObserver(records=>{
 if(uid!==(owner()||'')||records.some(r=>r.type==='attributes'?r.target===document.documentElement||r.target.parentElement===parent:
  r.target===parent||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('.masonry,#lwaStudioView,#biglwaSkeletonHub,#lwaAddBodyWidget,#sidebarCollapse')||n.querySelector('.masonry,#lwaStudioView,#biglwaSkeletonHub,#lwaAddBodyWidget,#sidebarCollapse')))))schedule();
});
watch.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-widget-id','class','hidden']});
for(const event of ['biglwa:account-storage-status','biglwa:customization-remote','pageshow','biglwa:studio-collapse-applied','biglwa:desktop-toolbar-side','biglwa:skeleton-panel-state','resize'])window.addEventListener(event,schedule);
document.addEventListener('biglwa:module-close',schedule);
const palette=new MutationObserver(schedule);
for(const node of [document.documentElement,document.body,$('#studioApp')])if(node)palette.observe(node,{attributes:true,attributeFilter:['style']});
window.BigLWAViews={aura,folder,hover,drop,cancel,shortcut,shortcutEditor,archiveGroup,archivedGroups,restoreArchived,deleteArchived,
 snapshotFolders(){if(!uid||uid!==owner())return {};return {widgetFolders:dedupeGroups(state.groups,state.removedStandalone),folderStyles:state.shortcuts};},
 restoreFolders(layout){if(!uid||uid!==owner())return;let changed=false;if(Array.isArray(layout.widgetFolders)){const next=mergeGroups(state.groups,layout.widgetFolders,state.removedStandalone);if(JSON.stringify(next)!==JSON.stringify(state.groups)){state.groups=next;changed=true}}if(layout.folderStyles&&typeof layout.folderStyles==='object'){state.shortcuts=layout.folderStyles;changed=true}if(changed){try{localStorage.setItem(key(),JSON.stringify(state))}catch{}signature='';schedule();}}
};
window.addEventListener('biglwa:personal-calendar-changed',schedule);window.addEventListener('storage',schedule);setInterval(()=>{if((owner()||visitor())&&!document.hidden)schedule()},60000);window.addEventListener('biglwa:public-mirror-ready',schedule);window.addEventListener('biglwa:public-profile-ended',schedule);window.addEventListener('biglwa:public-profile-ready',schedule);window.addEventListener('biglwa:preview-owner-state',schedule);window.addEventListener('biglwa:preview-arrangement-mode',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
// Migrate pre-existing owner-only folder state without copying any visitor storage.
window.addEventListener('biglwa:customization-remote',e=>{if(!owner()||e.detail?.uid!==owner())return;setTimeout(()=>{const layout=e.detail?.customization?.layout||{};if(!owner()||e.detail?.uid!==owner()||window.__biglwaAccountHydrated!==true)return;const stamp=owner();if(migrated===stamp)return;const local=window.BigLWAViews.snapshotFolders();let shortcutGroups=[];try{shortcutGroups=JSON.parse(localStorage.getItem('biglwaShortcutFoldersV1')||'[]')}catch{}if((!Array.isArray(layout.widgetFolders)&&local.widgetFolders?.length)||(!Array.isArray(layout.shortcutFolders)&&shortcutGroups.length)||(!layout.folderStyles&&Object.keys(local.folderStyles||{}).length)){migrated=stamp;window.BigLWAStudioLayout?.save?.();}},1000)});
schedule();
})();
