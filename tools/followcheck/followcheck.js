(function(){
'use strict';
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const STORAGE_PREFIX = 'biglwa:followcheck:v1:';
const state = { model:null, liveStats:null, syncingLive:false, reviewQueue:[], reviewIndex:0, reviewSkipped:new Set(), reviewOpen:false, reviewOpened:false, tab:'notBack', query:'', sort:'alpha', showKept:false, selected:new Set(), keep:new Set(), done:new Set(), toastTimer:0 };
const ui = {
  input:$('#fileInput'), account:$('#accountHandle'), history:$('#localHistory'), status:$('#importStatus'),
  dashboard:$('#dashboard'), importPanel:$('#importPanel'), dropzone:$('#dropzone'),
  list:$('#accountList'), empty:$('#emptyState'), search:$('#searchInput'), sort:$('#sortSelect'),
  showKept:$('#showKept'), toast:$('#toast')
};
function normalizedHandle(value){
  return String(value||'').trim().replace(/^@+/,'').toLowerCase();
}
function safeUsername(value){
  if(value==null)return '';
  let raw=String(value).trim();
  if(!raw)return '';
  if(/^https?:\/\//i.test(raw)){
    try{const url=new URL(raw);if(!/(^|\.)instagram\.com$/i.test(url.hostname))return '';raw=url.pathname.split('/').filter(Boolean)[0]||'';}catch{return '';}
  }
  raw=raw.replace(/^@+/,'').split(/[/?#]/)[0].trim().toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(raw)?raw:'';
}
function escapeHtml(value){
  return String(value==null?'':value).replace(/[&<>"']/g,function(ch){return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]);});
}
function usernameFromHref(value){return safeUsername(value);}
function mergeRecord(map, username, timestamp){
  const handle=safeUsername(username);if(!handle)return;
  const time=Number(timestamp)||0;
  if(!map.has(handle)||time>map.get(handle))map.set(handle,time);
}
function extractRecords(value, map){
  if(Array.isArray(value)){value.forEach(item=>extractRecords(item,map));return;}
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.string_list_data)){
    let found=false;
    value.string_list_data.forEach(function(item){
      if(!item||typeof item!=='object')return;
      const user=safeUsername(item.value)||usernameFromHref(item.href);
      if(user){mergeRecord(map,user,item.timestamp);found=true;}
    });
    if(!found&&value.title)mergeRecord(map,value.title,0);
  }else{
    if(value.username)mergeRecord(map,value.username,value.timestamp);
  }
  Object.keys(value).forEach(function(key){
    const child=value[key];
    if(child&&typeof child==='object'&&key!=='string_list_data')extractRecords(child,map);
  });
}
function isRelevantName(name){
  const base=String(name||'').split('/').pop().toLowerCase();
  if(!base.endsWith('.json'))return '';
  if(/followers?(?:[_-]?\d+)?\.json$/.test(base)&&!/following/.test(base))return 'followers';
  if(/following(?:[_-]?\d+)?\.json$/.test(base))return 'following';
  return '';
}
async function unzipJson(file){
  const buffer=await file.arrayBuffer(), bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let end=-1;
  const floor=Math.max(0,bytes.length-65557);
  for(let i=bytes.length-22;i>=floor;i--){if(view.getUint32(i,true)===0x06054b50){end=i;break;}}
  if(end<0)throw new Error('That ZIP archive could not be read. Try exporting the Followers and following category as JSON.');
  const entries=view.getUint16(end+10,true), directoryOffset=view.getUint32(end+16,true);
  let cursor=directoryOffset;const files=[];
  for(let n=0;n<entries;n++){
    if(cursor+46>bytes.length||view.getUint32(cursor,true)!==0x02014b50)break;
    const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true);
    const compressedSize=view.getUint32(cursor+20,true),nameLength=view.getUint16(cursor+28,true);
    const extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true);
    const localOffset=view.getUint32(cursor+42,true);
    const name=new TextDecoder().decode(bytes.subarray(cursor+46,cursor+46+nameLength));
    cursor+=46+nameLength+extraLength+commentLength;
    if(!isRelevantName(name))continue;
    if((flags&1)!==0)throw new Error('This ZIP contains encrypted files. Please download a fresh, unencrypted export from Instagram.');
    if(compressedSize===0xffffffff||localOffset===0xffffffff)throw new Error('This ZIP uses an unsupported archive format. Please upload the JSON files individually.');
    if(localOffset+30>bytes.length||view.getUint32(localOffset,true)!==0x04034b50)continue;
    const localNameLength=view.getUint16(localOffset+26,true),localExtraLength=view.getUint16(localOffset+28,true);
    const start=localOffset+30+localNameLength+localExtraLength;
    const compressed=bytes.subarray(start,start+compressedSize);
    let output;
    if(method===0)output=compressed;
    else if(method===8){
      if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot unpack compressed ZIP files. Upload followers_1.json and following.json separately instead.');
      try{
        const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        output=new Uint8Array(await new Response(stream).arrayBuffer());
      }catch(error){throw new Error('Could not decompress an Instagram ZIP in this browser. Upload the JSON files separately instead.');}
    }else continue;
    files.push({name:name,text:new TextDecoder().decode(output)});
  }
  return files;
}
async function filesToJson(files){
  const output=[];
  for(const file of files){
    const name=String(file.name||'').toLowerCase();
    if(name.endsWith('.zip'))output.push.apply(output,await unzipJson(file));
    else if(name.endsWith('.json'))output.push({name:file.name,text:await file.text()});
  }
  return output;
}
function readSaved(handle){
  try{const raw=localStorage.getItem(STORAGE_PREFIX+handle);return raw?JSON.parse(raw):null;}catch{return null;}
}
function saveCurrentDeviceState(){
  if(!state.model||!ui.history.checked)return;
  const record={
    version:1,account:state.model.handle,updatedAt:state.model.importedAt,
    snapshot:{followers:Array.from(state.model.followers.entries()),following:Array.from(state.model.following.entries()),importedAt:state.model.importedAt},
    keep:Array.from(state.keep),done:Array.from(state.done)
  };
  try{localStorage.setItem(STORAGE_PREFIX+state.model.handle,JSON.stringify(record));}
  catch(error){setStatus('Your lists loaded, but this browser could not save local history. You can still use this session.', 'error');}
}
function setStatus(message,type){
  ui.status.textContent=message||'';ui.status.className='import-status'+(type?' '+type:'');
}
function toast(message){
  ui.toast.textContent=message;ui.toast.classList.add('visible');
  clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>ui.toast.classList.remove('visible'),2600);
}
function restoreSnapshot(previous){
  if(!previous||!Array.isArray(previous.followers)||!Array.isArray(previous.following))return null;
  return {followers:new Map(previous.followers),following:new Map(previous.following),importedAt:previous.importedAt||''};
}
function difference(left,right){
  const result=[];
  left.forEach((timestamp,username)=>{if(!right.has(username))result.push({username:username,timestamp:timestamp||0});});
  return result;
}
async function importSelectedFiles(fileList){
  const files=Array.from(fileList||[]);
  if(!files.length)return;
  const handle=normalizedHandle(ui.account.value);
  if(!/^[a-z0-9._]{1,30}$/.test(handle)){
    setStatus('Enter the Instagram username for the export before importing.','error');ui.account.focus();return;
  }
  ui.input.disabled=true;setStatus('Reading your Instagram export…');
  try{
    const filesJson=await filesToJson(files);
    const followers=new Map(),following=new Map();let foundFollowers=false,foundFollowing=false,parseFailures=[];
    for(const file of filesJson){
      const kind=isRelevantName(file.name);if(!kind)continue;
      try{
        const parsed=JSON.parse(file.text);
        const target=kind==='followers'?followers:following;
        extractRecords(parsed,target);
        if(kind==='followers')foundFollowers=true;else foundFollowing=true;
      }catch(error){parseFailures.push(file.name);}
    }
    if(!foundFollowers||!foundFollowing){
      throw new Error('I could not find both follower and following lists. Upload the original Instagram ZIP, or select followers_1.json and following.json together.');
    }
    if(parseFailures.length)throw new Error('One or more relationship JSON files could not be read: '+parseFailures.join(', '));
    const old=ui.history.checked?readSaved(handle):null;
    const previous=restoreSnapshot(old&&old.snapshot);
    const recent=previous?difference(previous.followers,followers):[];
    const now=new Date().toISOString();
    state.model={handle:handle,followers:followers,following:following,importedAt:now,previousAt:previous?.importedAt||'',recent:recent};
    state.keep=new Set(Array.isArray(old?.keep)?old.keep:[]);
    state.done=new Set(Array.isArray(old?.done)?old.done:[]);
    state.selected.clear();state.tab='notBack';state.query='';state.sort='alpha';state.showKept=false;
    ui.search.value='';ui.sort.value='alpha';ui.showKept.checked=false;
    if(ui.history.checked)saveCurrentDeviceState();
    renderDashboard();
    setStatus('Import complete. '+formatCount(followers.size)+' followers and '+formatCount(following.size)+' following accounts loaded.','success');
    toast('Your Instagram lists are ready.');
    ui.dashboard.scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){
    setStatus(error.message||'The export could not be read. Please try the JSON files individually.','error');
  }finally{ui.input.disabled=false;ui.input.value='';}
}
function formatCount(number){return Number(number||0).toLocaleString();}
function getRows(){
  if(!state.model)return [];
  const followers=state.model.followers,following=state.model.following;
  let rows=[];
  if(state.tab==='notBack'){
    following.forEach((timestamp,username)=>{if(!followers.has(username))rows.push({username:username,timestamp:timestamp,type:'notBack'});});
  }else if(state.tab==='mutual'){
    following.forEach((timestamp,username)=>{if(followers.has(username))rows.push({username:username,timestamp:timestamp,type:'mutual'});});
  }else{
    rows=state.model.recent.map(item=>({username:item.username,timestamp:item.timestamp,type:'recent'}));
  }
  const query=state.query.trim().toLowerCase();
  if(query)rows=rows.filter(row=>row.username.includes(query));
  if(!state.showKept)rows=rows.filter(row=>!state.keep.has(row.username));
  if(state.sort==='alpha')rows.sort((a,b)=>a.username.localeCompare(b.username));
  else if(state.sort==='reverse')rows.sort((a,b)=>b.username.localeCompare(a.username));
  else if(state.sort==='newest')rows.sort((a,b)=>(b.timestamp||0)-(a.timestamp||0));
  else if(state.sort==='oldest')rows.sort((a,b)=>(a.timestamp||0)-(b.timestamp||0));
  return rows;
}
function describeTimestamp(timestamp){
  if(!timestamp)return 'Instagram export does not include a date for this account';
  const date=new Date(timestamp*1000);
  if(Number.isNaN(date.getTime()))return 'Date unavailable';
  return 'Listed since '+date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
}
function closeReviewSession(){
  state.reviewOpen=false;
  state.reviewQueue=[];
  state.reviewIndex=0;
  state.reviewSkipped.clear();
  state.reviewOpened=false;
  $('#companionScrim').classList.add('hidden');
  document.body.classList.remove('companion-open');
}
function currentReviewUsername(){
  return state.reviewQueue[state.reviewIndex]||'';
}
function renderReviewSession(){
  const total=state.reviewQueue.length,index=state.reviewIndex,user=currentReviewUsername();
  const scrim=$('#companionScrim');
  if(!scrim)return;
  scrim.classList.toggle('hidden',!state.reviewOpen);
  document.body.classList.toggle('companion-open',state.reviewOpen);
  if(!state.reviewOpen)return;
  const completed=state.reviewQueue.filter(name=>state.done.has(name)).length;
  const skipped=state.reviewQueue.filter(name=>state.reviewSkipped.has(name)).length;
  const processed=Math.min(total,completed+skipped);
  const remaining=Math.max(0,total-index);
  $('#companionProgressText').textContent=processed+' of '+total+' reviewed';
  $('#companionRemaining').textContent=remaining+' left in this session';
  $('#companionProgressFill').style.width=(total?Math.round(processed/total*100):0)+'%';
  $('#companionQueueCount').textContent=total+' accounts';
  const current=user;
  $('#companionUsername').textContent=current?'@'+current:'All done';
  $('#companionAvatar').textContent=current?current.charAt(0).toUpperCase():'✓';
  $('#companionAccountState').textContent=current?(state.done.has(current)?'Already marked unfollowed':state.reviewSkipped.has(current)?'Skipped in this session':state.reviewOpened?'Profile opened · finish the action in Instagram':"Doesn't follow you back"):'Your session is complete.';
  $('#companionOpenProfile').disabled=!current;
  $('#companionMarkDone').disabled=!current||state.done.has(current)||!state.reviewOpened;
  $('#companionMarkDone').textContent=state.done.has(current)?'Already marked ✓':state.reviewOpened?"I've unfollowed · Next account":"Open the Instagram profile first";
  $('#companionSkip').disabled=!current;
  $('#companionQueue').innerHTML=state.reviewQueue.map((name,i)=>{
    const done=state.done.has(name),skipped=state.reviewSkipped.has(name),isCurrent=i===index;
    const label=done?'Done':skipped?'Skipped':isCurrent?'Now':i<index?'Passed':'Queued';
    return '<div class="companion-queue-row'+(isCurrent?' current':'')+(done?' complete':'')+(skipped?' skipped':'')+'"><button type="button" data-review-jump="'+i+'">@'+escapeHtml(name)+'</button><span>'+label+'</span></div>';
  }).join('');
  if(!current){
    $('#companionAccountState').textContent='You reached the end of this session.';
  }
}
function startReviewSession(){
  const rows=getRows().filter(row=>row.type==='notBack'&&!state.done.has(row.username));
  const selected=rows.filter(row=>state.selected.has(row.username));
  const queue=selected.length?selected:rows;
  if(!queue.length){toast('There are no unreviewed accounts in this view.');return;}
  state.reviewQueue=queue.map(row=>row.username);
  state.reviewIndex=0;
  state.reviewSkipped.clear();
  state.reviewOpened=false;
  state.reviewOpen=true;
  renderReviewSession();
  $('#companionOpenProfile').focus();
}
function moveReviewSession(markDone){
  const username=currentReviewUsername();
  if(!username)return;
  if(markDone){
    if(!state.reviewOpened){toast('Open this account on Instagram before marking it unfollowed.');return;}
    state.reviewSkipped.delete(username);
    state.done.add(username);
    saveCurrentDeviceState();
    toast('@'+username+' marked as unfollowed. Import a fresh export to verify.');
  }else if(!state.done.has(username)){
    state.reviewSkipped.add(username);
  }
  state.reviewIndex++;
  state.reviewOpened=false;
  renderReviewSession();
}
function rowHtml(row){
  const username=row.username,kept=state.keep.has(username),done=state.done.has(username),selected=state.selected.has(username);
  let detail=row.type==='mutual'?'Follows you back':row.type==='recent'?'Missing from your latest followers export':(done?'Marked unfollowed · refresh export to verify':'Does not follow you back');
  let buttons='';
  if(row.type==='notBack'){
    buttons='<button class="row-button primary" type="button" data-action="open" data-user="'+escapeHtml(username)+'">Review on Instagram ↗</button>'+
      '<button class="row-button '+(done?'done':'')+'" type="button" data-action="done" data-user="'+escapeHtml(username)+'">'+(done?'Done ✓':"I've unfollowed")+'</button>'+
      '<button class="row-button keep" type="button" data-action="keep" data-user="'+escapeHtml(username)+'">'+(kept?'Saved ★':'Keep ☆')+'</button>';
  }else if(row.type==='recent'){
    buttons='<button class="row-button primary" type="button" data-action="open" data-user="'+escapeHtml(username)+'">Open profile ↗</button>'+
      '<button class="row-button keep" type="button" data-action="keep" data-user="'+escapeHtml(username)+'">'+(kept?'Saved ★':'Keep ☆')+'</button>';
  }else{
    buttons='<button class="row-button primary" type="button" data-action="open" data-user="'+escapeHtml(username)+'">Open profile ↗</button>'+
      '<button class="row-button keep" type="button" data-action="keep" data-user="'+escapeHtml(username)+'">'+(kept?'Saved ★':'Keep ☆')+'</button>';
  }
  const checkbox=row.type==='notBack'?'<input class="row-select" type="checkbox" aria-label="Select @'+escapeHtml(username)+'" data-action="select" data-user="'+escapeHtml(username)+'" '+(selected?'checked':'')+'>':'<span></span>';
  return '<article class="account-row">'+checkbox+'<div class="avatar" aria-hidden="true">'+escapeHtml(username.charAt(0).toUpperCase())+'</div><div class="user-meta"><a href="https://www.instagram.com/'+encodeURIComponent(username)+'/" target="_blank" rel="noopener">@'+escapeHtml(username)+'</a><small>'+escapeHtml(detail)+' · '+escapeHtml(describeTimestamp(row.timestamp))+'</small></div><div class="user-actions">'+buttons+'</div></article>';
}
async function syncOfficialInstagramStats(){
  const button=$('#syncLiveStats'),status=$('#liveStatsStatus');
  if(!button||state.syncingLive)return;
  state.syncingLive=true;button.disabled=true;button.textContent='Syncing…';
  status.textContent='Checking your signed-in Big LWA account and existing Orbit connection…';
  try{
    const firebase=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js');
    const authModule=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js');
    const app=firebase.getApps()[0]||firebase.initializeApp({
      apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
      authDomain:'biglwa.firebaseapp.com',
      projectId:'biglwa',
      appId:'1:83232670555:web:e04927b20458390b3b507e'
    });
    const auth=authModule.getAuth(app);
    await auth.authStateReady();
    const user=auth.currentUser;
    if(!user)throw new Error('Sign in to your Big LWA account first.');
    const firebaseToken=await user.getIdToken();
    const apiBase='https://biglwa-instagram-api.leianmulatre-284.workers.dev';
    const sessionResponse=await fetch(apiBase+'/session/account',{headers:{Authorization:'Bearer '+firebaseToken},cache:'no-store'});
    const sessionBody=await sessionResponse.json().catch(()=>({}));
    if(!sessionResponse.ok)throw new Error(sessionBody.error||'Could not check your saved Instagram connection.');
    if(!sessionBody.connected)throw new Error('No Instagram connection is linked to this Big LWA account. Open Studio → Orbit and connect your Instagram Professional account first.');
    const profileResponse=await fetch(apiBase+'/instagram/profile',{headers:{Authorization:'Bearer '+sessionBody.session},cache:'no-store'});
    const profile=await profileResponse.json().catch(()=>({}));
    if(!profileResponse.ok)throw new Error(profile.error||'Meta could not return your Instagram profile.');
    const actualHandle=normalizedHandle(profile.username);
    if(state.model&&actualHandle&&actualHandle!==state.model.handle){
      throw new Error('Orbit is connected to @'+actualHandle+', but this export belongs to @'+state.model.handle+'. Connect the matching account or import its export.');
    }
    const followers=Number.isFinite(Number(profile.followers_count))?Number(profile.followers_count):null;
    const following=Number.isFinite(Number(profile.follows_count))?Number(profile.follows_count):Number.isFinite(Number(profile.following_count))?Number(profile.following_count):null;
    state.liveStats={username:actualHandle||'',followers:followers,following:following,checkedAt:new Date().toISOString()};
    renderLiveStats();
    if(followers===null&&following===null)throw new Error('The connection is valid, but Meta did not return follower or following totals for this account.');
    toast('Official Instagram account totals synced.');
  }catch(error){
    status.textContent=error.message||'Live Instagram stats are unavailable.';
    toast(error.message||'Live Instagram stats are unavailable.');
  }finally{
    state.syncingLive=false;button.disabled=false;button.textContent='Sync live Instagram stats ↻';
  }
}
function renderLiveStats(){
  const panel=$('#liveStatsPanel'),status=$('#liveStatsStatus');
  if(!panel||!status)return;
  $('#liveFollowers').textContent=state.liveStats?.followers===null||state.liveStats?.followers===undefined?'—':formatCount(state.liveStats.followers);
  $('#liveFollowing').textContent=state.liveStats?.following===null||state.liveStats?.following===undefined?'—':formatCount(state.liveStats.following);
  if(state.liveStats){
    status.textContent='Live totals from Meta for @'+state.liveStats.username+' · synced '+new Date(state.liveStats.checkedAt).toLocaleTimeString()+'. Your detailed account lists still come from the Instagram export.';
  }
}
function renderDashboard(){
  if(!state.model)return;
  const followers=state.model.followers,following=state.model.following;
  let mutual=0;following.forEach((v,username)=>{if(followers.has(username))mutual++;});
  const notBack=following.size-mutual;
  $('#accountLabel').textContent='@'+state.model.handle;
  renderLiveStats();
  $('#followerCount').textContent=formatCount(followers.size);
  $('#followingCount').textContent=formatCount(following.size);
  $('#mutualCount').textContent=formatCount(mutual);
  $('#notBackCount').textContent=formatCount(notBack);
  $('#recentCount').textContent=state.model.previousAt?formatCount(state.model.recent.length):'—';
  $('#recentCaption').textContent=state.model.previousAt?'Missing since previous export':'Import another export for changes';
  $('#tabNotBack').textContent=formatCount(notBack);
  $('#tabMutual').textContent=formatCount(mutual);
  $('#tabRecent').textContent=state.model.previousAt?formatCount(state.model.recent.length):'—';
  $('#snapshotNote').textContent=state.model.previousAt?'Compared this export with your previous on-device snapshot from '+new Date(state.model.previousAt).toLocaleString()+'. Accounts missing from the new follower list may have unfollowed, deactivated, blocked you, or changed usernames.':'This is your first saved export for @'+state.model.handle+'. Import a newer export later to see accounts missing from your followers list.';
  ui.dashboard.classList.remove('hidden');
  $$('.tab').forEach(function(tab){const active=tab.dataset.tab===state.tab;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',active?'true':'false');});
  const rows=getRows();
  $('#visibleCount').textContent=formatCount(rows.length)+(rows.length===1?' account':' accounts');
  $('#listHelp').textContent=state.tab==='notBack'?'Review profiles one at a time. Mark accounts only after you unfollow them.':state.tab==='mutual'?'These accounts appear in both exported lists.':'These accounts appeared in the last snapshot but are missing from this one.';
  $('#openNext').classList.toggle('hidden',state.tab!=='notBack');
  $('#startReviewSession').classList.toggle('hidden',state.tab!=='notBack');
  $('#emptyTitle').textContent=state.tab==='notBack'?'No accounts to review.':state.tab==='mutual'?'No mutuals in this view.':'No recent changes to show.';
  $('#emptyMessage').textContent=state.tab==='recent'&&!state.model.previousAt?'Save one export, then import a later one to compare changes.':'Try clearing your search or showing saved accounts.';
  ui.list.innerHTML=rows.map(rowHtml).join('');
  ui.empty.classList.toggle('hidden',rows.length>0);
  ui.list.classList.toggle('hidden',rows.length===0);
  $('#downloadCsv').disabled=rows.length===0;
  if(state.tab==='recent')$('#listFootnote').textContent='This comparison detects accounts that disappeared between two exports. It cannot prove why an account is missing.';
  else if(state.tab==='notBack')$('#listFootnote').textContent='An account may not follow you back, or the export may not reflect a very recent change. Confirm in Instagram before marking it done.';
  else $('#listFootnote').textContent='Mutuals are the intersection of the follower and following lists in this export.';
  renderReviewSession();
}
function openProfile(username){
  const handle=safeUsername(username);if(!handle)return false;
  const win=window.open('https://www.instagram.com/'+encodeURIComponent(handle)+'/', '_blank');
  if(!win){toast('Your browser blocked the new tab. Allow pop-ups for Big LWA, or use the username link.');return false;}
  win.opener=null;
  toast('Review @'+handle+' on Instagram, then return here to mark your action.');
  return true;
}
function setDone(username){
  if(!state.model||!state.model.following.has(username))return;
  state.done.add(username);saveCurrentDeviceState();renderDashboard();
  toast('@'+username+' marked as unfollowed. Import a fresh export to verify.');
}
function toggleKeep(username){
  if(state.keep.has(username))state.keep.delete(username);else state.keep.add(username);
  saveCurrentDeviceState();renderDashboard();
}
function exportCsv(){
  if(!state.model)return;
  const rows=getRows();
  const values=[['username','profile_url','category','review_status','follow_timestamp']];
  rows.forEach(function(row){
    const type=row.type==='notBack'?'not_following_back':row.type==='mutual'?'mutual':'missing_from_latest_followers';
    values.push([row.username,'https://www.instagram.com/'+row.username+'/',type,state.done.has(row.username)?'marked_unfollowed':'not_marked',row.timestamp||'']);
  });
  const csv=values.map(line=>line.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download='followcheck-'+state.model.handle+'-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
}
function clearLocal(){
  if(!state.model)return;
  const handle=state.model.handle;
  try{localStorage.removeItem(STORAGE_PREFIX+handle);}catch{}
  state.model=null;state.keep.clear();state.done.clear();state.selected.clear();
  ui.dashboard.classList.add('hidden');setStatus('Local snapshot and review data cleared. Your uploaded file was only held in this session.','success');
  toast('FollowCheck data cleared from this browser.');
}
function resetDone(){
  state.done.clear();saveCurrentDeviceState();renderDashboard();toast('Review marks reset.');
}
function bindEvents(){
  ui.input.addEventListener('change',function(){if(ui.input.files?.length)importSelectedFiles(ui.input.files);});
  $('#replaceExport').addEventListener('click',function(){ui.importPanel.scrollIntoView({behavior:'smooth',block:'center'});ui.input.click();});
  $('#syncLiveStats').addEventListener('click',syncOfficialInstagramStats);
  ui.account.addEventListener('input',function(){ui.account.value=ui.account.value.replace(/^@/,'').replace(/[^a-zA-Z0-9._]/g,'').slice(0,30);});
  ui.history.addEventListener('change',function(){
    if(!state.model)return;
    if(ui.history.checked)saveCurrentDeviceState();
    else setStatus('Local history is off. New imports and review marks will not be saved on this device. Existing saved data remains until you clear it.','');
  });
  ['dragenter','dragover'].forEach(name=>ui.dropzone.addEventListener(name,function(event){event.preventDefault();ui.dropzone.classList.add('dragging');}));
  ['dragleave','drop'].forEach(name=>ui.dropzone.addEventListener(name,function(event){event.preventDefault();ui.dropzone.classList.remove('dragging');}));
  ui.dropzone.addEventListener('drop',function(event){const files=event.dataTransfer?.files;if(files?.length)importSelectedFiles(files);});
  $$('.tab').forEach(tab=>tab.addEventListener('click',function(){state.tab=tab.dataset.tab;state.selected.clear();renderDashboard();}));
  ui.search.addEventListener('input',function(){state.query=ui.search.value;renderDashboard();});
  ui.sort.addEventListener('change',function(){state.sort=ui.sort.value;renderDashboard();});
  ui.showKept.addEventListener('change',function(){state.showKept=ui.showKept.checked;renderDashboard();});
  ui.list.addEventListener('change',function(event){
    const control=event.target.closest('[data-action="select"]');if(!control)return;
    const user=control.dataset.user;if(control.checked)state.selected.add(user);else state.selected.delete(user);
  });
  ui.list.addEventListener('click',function(event){
    const button=event.target.closest('[data-action]');if(!button||button.matches('input'))return;
    const action=button.dataset.action,user=button.dataset.user;if(!user)return;
    if(action==='open')openProfile(user);
    if(action==='done')setDone(user);
    if(action==='keep')toggleKeep(user);
  });
  $('#startReviewSession').addEventListener('click',startReviewSession);
  $('#closeCompanion').addEventListener('click',closeReviewSession);
  $('#endCompanion').addEventListener('click',closeReviewSession);
  $('#companionOpenProfile').addEventListener('click',function(){const username=currentReviewUsername();if(username){state.reviewOpened=openProfile(username);renderReviewSession();}});
  $('#companionMarkDone').addEventListener('click',function(){moveReviewSession(true);});
  $('#companionSkip').addEventListener('click',function(){moveReviewSession(false);});
  $('#companionQueue').addEventListener('click',function(event){
    const button=event.target.closest('[data-review-jump]');
    if(!button)return;
    const index=Number(button.dataset.reviewJump);
    if(Number.isInteger(index)&&index>=0&&index<state.reviewQueue.length){
      state.reviewIndex=index;state.reviewOpened=false;renderReviewSession();
    }
  });
  $('#companionScrim').addEventListener('click',function(event){if(event.target===$('#companionScrim'))closeReviewSession();});
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&state.reviewOpen)closeReviewSession();});
  $('#openNext').addEventListener('click',function(){
    const rows=getRows().filter(row=>!state.done.has(row.username));
    const selected=rows.find(row=>state.selected.has(row.username));
    const next=selected||rows[0];
    if(!next){toast('You have reviewed everyone in this view.');return;}
    openProfile(next.username);
  });
  $('#downloadCsv').addEventListener('click',exportCsv);
  $('#clearDone').addEventListener('click',resetDone);
  $('#clearLocalData').addEventListener('click',function(){if(window.confirm('Clear FollowCheck snapshots, saved accounts, and review marks from this browser?'))clearLocal();});
}
bindEvents();
})();
