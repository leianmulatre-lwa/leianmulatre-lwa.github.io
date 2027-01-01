/* BIG LWA · FollowCheckR
 * Official Orbit / Meta profile totals plus browser-local comparison of the
 * member's own downloaded Instagram followers/following export.
 * Export files are parsed in this tab only and are never sent to BIG LWA servers.
 * No Instagram credentials, cookies, private endpoints, or unfollow writes.
 */
const API_BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev';
const FIREBASE_CONFIG={
  apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
  authDomain:'biglwa.firebaseapp.com',
  projectId:'biglwa',
  appId:'1:83232670555:web:e04927b20458390b3b507e'
};
const FIREBASE_VERSION='12.18.0';
const IMPORT_MODULE='./lwazi-followcheck-import.mjs?v=20270101-export-import-1';

function addStyles(){
  if(document.querySelector('link[data-lwazi-followcheck-css]'))return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href='/lwazi-followcheck.css?v=20270101-export-import-1';
  link.dataset.lwaziFollowcheckCss='1';
  document.head.append(link);
}
function countText(value){
  if(value===null||value===undefined||value==='')return 'Not returned';
  const number=Number(value);
  return Number.isFinite(number)&&number>=0?number.toLocaleString():'Not returned';
}
function setStatus(node,message,kind='info'){
  node.textContent=message;
  node.dataset.state=kind;
}
function errorMessage(error){
  const message=String(error?.message||'');
  if(/Failed to fetch|NetworkError|Load failed/i.test(message)){
    return 'Could not reach the existing Instagram connection service. Check your connection and try again.';
  }
  return message||'The account check could not be completed.';
}
async function signedInUser(){
  const [firebase,authModule]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/'+FIREBASE_VERSION+'/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/'+FIREBASE_VERSION+'/firebase-auth.js')
  ]);
  const app=firebase.getApps()[0]||firebase.initializeApp(FIREBASE_CONFIG);
  const auth=authModule.getAuth(app);
  await auth.authStateReady();
  return auth.currentUser;
}
function safeDownload(filename,content,type){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement('a');
  link.href=url;
  link.download=filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function csvCell(value){
  const raw=String(value??'');
  const safe=/^[=+\-@\t\r]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replace(/"/g,'""')+'"';
}

export function mountLwaziFollowCheck(root){
  if(!root||root.dataset.followcheckMounted==='1')return;
  root.dataset.followcheckMounted='1';
  addStyles();
  root.innerHTML=
    '<section class="lwazi-followcheck-shell" aria-labelledby="lwaziFollowCheckTitle">'+
      '<header class="lwazi-followcheck-head">'+
        '<div><span class="lwazi-followcheck-eyebrow">FOLLOWCHECKR · INSTAGRAM / META</span>'+
        '<h2 id="lwaziFollowCheckTitle">Your account, checked.</h2>'+
        '<p>Use Orbit for live account totals, or import your Instagram data download to compare follower and following usernames.</p></div>'+
        '<button class="lwazi-followcheck-close" type="button" data-followcheck-close aria-label="Close FollowCheckR">×</button>'+
      '</header>'+
      '<div class="lwazi-followcheck-toolbar">'+
        '<button class="lwazi-followcheck-primary" id="lwaziFollowCheckSync" type="button">Check Orbit connection ↻</button>'+
        '<button class="lwazi-followcheck-secondary" id="lwaziFollowCheckOrbit" type="button">Open Orbit</button>'+
        '<span class="lwazi-followcheck-status" id="lwaziFollowCheckStatus" role="status" aria-live="polite">Ready. You can import an export even without connecting Orbit.</span>'+
      '</div>'+
      '<section class="lwazi-followcheck-live" aria-label="Live Instagram totals">'+
        '<div class="lwazi-followcheck-account"><small>CONNECTED ACCOUNT</small><strong id="lwaziFollowCheckHandle">Not checked</strong><span id="lwaziFollowCheckCheckedAt">Live profile read has not run yet.</span></div>'+
        '<div class="lwazi-followcheck-metrics">'+
          '<article><small>LIVE FOLLOWERS</small><strong id="lwaziFollowCheckFollowers">—</strong><span>Meta account total</span></article>'+
          '<article><small>LIVE FOLLOWING</small><strong id="lwaziFollowCheckFollowing">—</strong><span>Meta account total</span></article>'+
        '</div>'+
      '</section>'+
      '<section class="lwazi-followcheck-import" aria-label="Import Instagram data export">'+
        '<div class="lwazi-followcheck-section-title"><span>USERNAME-LEVEL FOLLOW CHECK</span><small>LOCAL EXPORT IMPORT</small></div>'+
        '<h3>Compare your followers and following</h3>'+
        '<p class="lwazi-followcheck-import-intro">Download your Instagram information from Accounts Center, extract the ZIP file, then select all <code>followers_*.json</code> files and <code>following.json</code>, or choose the extracted <code>followers_and_following</code> folder. JSON and HTML exports are supported.</p>'+
        '<div class="lwazi-followcheck-import-actions">'+
          '<button class="lwazi-followcheck-primary" id="lwaziFollowCheckChooseFiles" type="button">Choose export files</button>'+
          '<button class="lwazi-followcheck-secondary" id="lwaziFollowCheckChooseFolder" type="button">Choose extracted folder</button>'+
          '<input id="lwaziFollowCheckFiles" type="file" accept=".json,.html,.htm,.csv,.txt" multiple hidden>'+
          '<input id="lwaziFollowCheckFolder" type="file" accept=".json,.html,.htm,.csv,.txt" multiple webkitdirectory directory hidden>'+
        '</div>'+
        '<p class="lwazi-followcheck-privacy">Private by design: the selected files are read and compared in this browser tab only. They are not uploaded to BIG LWA, Firebase, Orbit or Instagram.</p>'+
        '<div class="lwazi-followcheck-import-status" id="lwaziFollowCheckImportStatus" role="status" aria-live="polite">No export imported yet. Your Instagram ZIP archive must be extracted first.</div>'+
        '<section class="lwazi-followcheck-results" id="lwaziFollowCheckResults" hidden>'+
          '<div class="lwazi-followcheck-summary">'+
            '<article><small>FOLLOWERS IN EXPORT</small><strong id="lwaziFollowCheckExportFollowers">0</strong></article>'+
            '<article><small>FOLLOWING IN EXPORT</small><strong id="lwaziFollowCheckExportFollowing">0</strong></article>'+
            '<article class="lwazi-followcheck-highlight"><small>DON’T FOLLOW BACK</small><strong id="lwaziFollowCheckNonMutual">0</strong></article>'+
            '<article><small>MUTUAL FOLLOWS</small><strong id="lwaziFollowCheckMutual">0</strong></article>'+
          '</div>'+
          '<div class="lwazi-followcheck-tabs" role="group" aria-label="Relationship lists">'+
            '<button type="button" data-followcheck-tab="notFollowingBack" aria-pressed="true">Doesn’t follow back <span id="lwaziFollowCheckTabNotBack">0</span></button>'+
            '<button type="button" data-followcheck-tab="youDontFollowBack" aria-pressed="false">You don’t follow back <span id="lwaziFollowCheckTabFans">0</span></button>'+
            '<button type="button" data-followcheck-tab="mutual" aria-pressed="false">Mutual <span id="lwaziFollowCheckTabMutual">0</span></button>'+
          '</div>'+
          '<div class="lwazi-followcheck-list-tools">'+
            '<input id="lwaziFollowCheckSearch" type="search" placeholder="Search usernames…" aria-label="Search usernames">'+
            '<button type="button" class="lwazi-followcheck-secondary" id="lwaziFollowCheckCopy">Copy usernames</button>'+
            '<button type="button" class="lwazi-followcheck-secondary" id="lwaziFollowCheckCsv">Download CSV</button>'+
          '</div>'+
          '<div class="lwazi-followcheck-list-meta" id="lwaziFollowCheckListMeta"></div>'+
          '<div class="lwazi-followcheck-user-list" id="lwaziFollowCheckUserList" aria-live="polite"></div>'+
          '<div class="lwazi-followcheck-results-foot"><span id="lwaziFollowCheckSourceFiles"></span><button type="button" id="lwaziFollowCheckReset">Clear imported data</button></div>'+
        '</section>'+
      '</section>'+
      '<section class="lwazi-followcheck-capabilities" aria-label="Meta API capabilities">'+
        '<div class="lwazi-followcheck-section-title"><span>HOW THE DATA WORKS</span><small>OFFICIAL API VS EXPORT</small></div>'+
        '<div class="lwazi-followcheck-capability"><b class="available">Available</b><div><strong>Live account totals</strong><p>Meta’s official API can return aggregate follower and following counts for the connected professional account.</p></div></div>'+
        '<div class="lwazi-followcheck-capability"><b class="available">Available</b><div><strong>Username comparison from your export</strong><p>The data download contains the follower and following relationship lists. FollowCheckR compares those usernames locally and shows non-mutual accounts.</p></div></div>'+
        '<div class="lwazi-followcheck-capability"><b class="unavailable">Not available</b><div><strong>Direct unfollow through the official API</strong><p>Meta does not document a general unfollow action for this connection. FollowCheckR provides profile links and export tools for manual review, not automated unfollowing.</p></div></div>'+
      '</section>'+
      '<footer class="lwazi-followcheck-foot">Export comparisons reflect the date of the Instagram download, not a live relationship check. Re-import a newer export for updated results. Nothing is automatically unfollowed.</footer>'+
    '</section>';

  const sync=root.querySelector('#lwaziFollowCheckSync');
  const orbit=root.querySelector('#lwaziFollowCheckOrbit');
  const status=root.querySelector('#lwaziFollowCheckStatus');
  const handle=root.querySelector('#lwaziFollowCheckHandle');
  const followers=root.querySelector('#lwaziFollowCheckFollowers');
  const following=root.querySelector('#lwaziFollowCheckFollowing');
  const checkedAt=root.querySelector('#lwaziFollowCheckCheckedAt');
  const chooseFiles=root.querySelector('#lwaziFollowCheckChooseFiles');
  const chooseFolder=root.querySelector('#lwaziFollowCheckChooseFolder');
  const filesInput=root.querySelector('#lwaziFollowCheckFiles');
  const folderInput=root.querySelector('#lwaziFollowCheckFolder');
  const importStatus=root.querySelector('#lwaziFollowCheckImportStatus');
  const resultsPanel=root.querySelector('#lwaziFollowCheckResults');
  const searchInput=root.querySelector('#lwaziFollowCheckSearch');
  const listRoot=root.querySelector('#lwaziFollowCheckUserList');
  const listMeta=root.querySelector('#lwaziFollowCheckListMeta');
  const sourceFiles=root.querySelector('#lwaziFollowCheckSourceFiles');
  let busy=false;
  let comparison=null;
  let activeList='notFollowingBack';

  async function checkConnection(){
    if(busy)return;
    busy=true;
    sync.disabled=true;
    sync.textContent='Checking Orbit…';
    setStatus(status,'Checking your signed-in BIG LWA account and saved Orbit session…');
    try{
      const user=await signedInUser();
      if(!user)throw new Error('Sign in to your BIG LWA account first, then return to Lwazi.');
      const firebaseToken=await user.getIdToken();
      const sessionResponse=await fetch(API_BASE+'/session/account',{
        headers:{Authorization:'Bearer '+firebaseToken},
        cache:'no-store',
        credentials:'omit'
      });
      const sessionBody=await sessionResponse.json().catch(()=>({}));
      if(!sessionResponse.ok)throw new Error(sessionBody.error||'Could not check your saved Orbit connection.');
      if(!sessionBody.connected||!sessionBody.session){
        throw new Error('No Instagram connection is linked to this BIG LWA account. Open Orbit and connect your Instagram Professional account first.');
      }
      const profileResponse=await fetch(API_BASE+'/instagram/profile',{
        headers:{Authorization:'Bearer '+sessionBody.session},
        cache:'no-store',
        credentials:'omit'
      });
      const profile=await profileResponse.json().catch(()=>({}));
      if(!profileResponse.ok)throw new Error(profile.error||'Meta could not return your Instagram profile.');
      const username=String(profile.username||'').trim().replace(/^@+/,'');
      const followerValue=profile.followers_count;
      const followingValue=profile.follows_count??profile.following_count;
      const followerNumber=followerValue!==null&&followerValue!==undefined&&followerValue!==''&&Number.isFinite(Number(followerValue))?Number(followerValue):null;
      const followingNumber=followingValue!==null&&followingValue!==undefined&&followingValue!==''&&Number.isFinite(Number(followingValue))?Number(followingValue):null;
      handle.textContent=username?'@'+username:'Connected Instagram account';
      followers.textContent=countText(followerNumber);
      following.textContent=countText(followingNumber);
      checkedAt.textContent='Checked '+new Date().toLocaleString();
      if(followerNumber===null&&followingNumber===null){
        setStatus(status,'Orbit is connected, but Meta did not return account totals in this response.','warning');
      }else if(followingNumber===null){
        const reason=String(profile.syncStatus?.followingError||'').trim();
        setStatus(status,'Connected as @'+(username||'Instagram account')+'. Follower total loaded; following total was not returned.'+(reason?' Meta: '+reason:''),'warning');
      }else{
        setStatus(status,'Connected as @'+(username||'Instagram account')+'. Live Meta totals loaded.','success');
      }
    }catch(error){
      setStatus(status,errorMessage(error),'error');
      handle.textContent='Not connected';
      followers.textContent='—';
      following.textContent='—';
      checkedAt.textContent='No live profile read completed.';
    }finally{
      busy=false;
      sync.disabled=false;
      sync.textContent='Check Orbit connection ↻';
    }
  }

  function currentList(){
    if(!comparison)return [];
    const query=searchInput.value.trim().toLowerCase();
    return comparison[activeList].filter(username=>!query||username.toLowerCase().includes(query));
  }

  function renderList(){
    if(!comparison)return;
    const rows=currentList();
    listRoot.replaceChildren();
    if(!rows.length){
      const empty=document.createElement('p');
      empty.className='lwazi-followcheck-empty';
      empty.textContent=searchInput.value.trim()?'No usernames match your search.':'There are no accounts in this category.';
      listRoot.append(empty);
    }else{
      const fragment=document.createDocumentFragment();
      for(const username of rows){
        const item=document.createElement('article');
        item.className='lwazi-followcheck-user';
        const name=document.createElement('strong');
        name.textContent='@'+username;
        const link=document.createElement('a');
        link.href='https://www.instagram.com/'+encodeURIComponent(username)+'/';
        link.target='_blank';
        link.rel='noopener noreferrer';
        link.textContent='View profile ↗';
        item.append(name,link);
        fragment.append(item);
      }
      listRoot.append(fragment);
    }
    listMeta.textContent='Showing '+rows.length.toLocaleString()+' of '+comparison[activeList].length.toLocaleString()+' usernames';
    root.querySelectorAll('[data-followcheck-tab]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.followcheckTab===activeList));
    });
  }

  function renderComparison(data,files){
    comparison=data;
    activeList='notFollowingBack';
    searchInput.value='';
    root.querySelector('#lwaziFollowCheckExportFollowers').textContent=countText(data.followerCount);
    root.querySelector('#lwaziFollowCheckExportFollowing').textContent=countText(data.followingCount);
    root.querySelector('#lwaziFollowCheckNonMutual').textContent=countText(data.notFollowingBack.length);
    root.querySelector('#lwaziFollowCheckMutual').textContent=countText(data.mutual.length);
    root.querySelector('#lwaziFollowCheckTabNotBack').textContent=countText(data.notFollowingBack.length);
    root.querySelector('#lwaziFollowCheckTabFans').textContent=countText(data.youDontFollowBack.length);
    root.querySelector('#lwaziFollowCheckTabMutual').textContent=countText(data.mutual.length);
    sourceFiles.textContent='Imported locally from '+files.length+' file'+(files.length===1?'':'s')+'.';
    resultsPanel.hidden=false;
    renderList();
  }

  async function importFiles(fileList){
    const selected=Array.from(fileList||[]);
    if(!selected.length)return;
    chooseFiles.disabled=true;
    chooseFolder.disabled=true;
    setStatus(importStatus,'Reading '+selected.length+' selected file'+(selected.length===1?'':'s')+' in this browser…');
    resultsPanel.hidden=true;
    try{
      const importer=await import(IMPORT_MODULE);
      const parsed=await importer.parseInstagramExportFiles(selected);
      const data=importer.compareInstagramRelationships(parsed);
      renderComparison(data,parsed.files);
      const skipped=parsed.skippedFiles?.length||0;
      setStatus(importStatus,
        'Import complete. '+countText(data.followerCount)+' followers and '+countText(data.followingCount)+
        ' following accounts compared.'+(skipped?' Ignored '+skipped+' unrelated or empty file(s).':''),
        'success');
      setStatus(status,'Username comparison is ready. The export was processed locally.','success');
    }catch(error){
      setStatus(importStatus,String(error?.message||'The selected export could not be read.'),'error');
      resultsPanel.hidden=true;
    }finally{
      chooseFiles.disabled=false;
      chooseFolder.disabled=false;
      filesInput.value='';
      folderInput.value='';
    }
  }

  chooseFiles.addEventListener('click',()=>filesInput.click());
  chooseFolder.addEventListener('click',()=>folderInput.click());
  filesInput.addEventListener('change',()=>importFiles(filesInput.files));
  folderInput.addEventListener('change',()=>importFiles(folderInput.files));
  searchInput.addEventListener('input',renderList);

  root.querySelectorAll('[data-followcheck-tab]').forEach(button=>{
    button.addEventListener('click',()=>{
      activeList=button.dataset.followcheckTab;
      renderList();
    });
  });

  root.querySelector('#lwaziFollowCheckCopy').addEventListener('click',async()=>{
    const usernames=currentList();
    if(!usernames.length){
      setStatus(importStatus,'There are no usernames in this filtered list to copy.','warning');
      return;
    }
    try{
      await navigator.clipboard.writeText(usernames.map(name=>'@'+name).join('\n'));
      setStatus(importStatus,'Copied '+usernames.length.toLocaleString()+' usernames to your clipboard.','success');
    }catch{
      setStatus(importStatus,'Clipboard access was blocked by the browser. Use Download CSV instead.','warning');
    }
  });

  root.querySelector('#lwaziFollowCheckCsv').addEventListener('click',()=>{
    const usernames=currentList();
    const rows=[['username'],...usernames.map(username=>[username])];
    safeDownload('big-lwa-followcheckr-'+activeList+'.csv','\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
    setStatus(importStatus,'Downloaded '+usernames.length.toLocaleString()+' usernames as CSV.','success');
  });

  root.querySelector('#lwaziFollowCheckReset').addEventListener('click',()=>{
    comparison=null;
    resultsPanel.hidden=true;
    searchInput.value='';
    setStatus(importStatus,'Imported data cleared from this browser tab. No export data was saved.','info');
    listRoot.replaceChildren();
  });

  sync.addEventListener('click',checkConnection);
  orbit.addEventListener('click',()=>{
    if(typeof window.openBIGLWAModule==='function')window.openBIGLWAModule('orbit');
    else window.location.assign('/studio/orbit');
  });
  root.querySelector('[data-followcheck-close]')?.addEventListener('click',()=>{
    root.dispatchEvent(new CustomEvent('lwazi-followcheck-close',{bubbles:true}));
  });
}
