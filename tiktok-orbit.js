
(function () {
  'use strict';
  if (window.__biglwaTikTokOrbit) return;
  const API = 'https://api.biglwa.com';
  const KEY = 'biglwaTikTokSession';
  const PENDING_KEY = 'biglwaTikTokPendingHandoffV2';
  const START_UID = 'biglwaTikTokStartingUid';
  const START_SLOT = 'biglwaTikTokStartingSlot';
  let connectingSlot=0;
  let CALLBACK_HANDOFF=(()=>{try{return new URL(location.href).searchParams.get('tiktok_handoff')||''}catch{return''}})();
  let CALLBACK_ERROR=(()=>{try{return new URL(location.href).searchParams.get('tiktok_error')||''}catch{return''}})();
  const markCallbackReturn=()=>{
    try{sessionStorage.setItem('biglwa:orbit-callback-return',String(Date.now()))}catch{}
  };
  if(CALLBACK_HANDOFF||CALLBACK_ERROR)markCallbackReturn();
  let connected = false, profile = {}, videos = [], authUid = '', restoreBusy = false,restoreTask=null;
  let lastError='',videoPermissionPending=false,videoLoadError='',lastCollectiveSync='',videoAppScopePending=false;
  const scopedKey = () => authUid ? KEY + ':' + authUid : '';
  const getSession = () => { try { return scopedKey() ? localStorage.getItem(scopedKey()) || '' : ''; } catch { return ''; } };
  const save = value => { if (!scopedKey()) return; try { if (value) localStorage.setItem(scopedKey(), value); else localStorage.removeItem(scopedKey()); } catch {} };
  async function firebaseIdToken() {
    try {
      const [{ getAuth }, { initializeApp, getApps }] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js')
      ]);
      const app = getApps()[0] || initializeApp({
        apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
        authDomain:'biglwa.firebaseapp.com',projectId:'biglwa',
        appId:'1:83232670555:web:e04927b20458390b3b507e'
      });
      const auth = getAuth(app);
      await auth.authStateReady();
      const nextUid=auth.currentUser?.uid||'';
      if(authUid!==nextUid){connected=false;profile={};profileCheckedAt='';videos=[];lastError='';secondaryProfile=null;secondaryPublicStats=null;secondaryCheckedAt='';secondaryError='';secondaryChecked=false;secondaryUid='';}
      authUid=nextUid;
      return auth.currentUser ? auth.currentUser.getIdToken() : '';
    } catch { authUid = ''; return ''; }
  }
  let profileCheckedAt='';
  function statusUpdate() {
    document.dispatchEvent(new CustomEvent('biglwa:tiktok-status', {
      detail:{ connected, uid:authUid, profile:connected?{...profile}:{} }
    }));
  }
  const esc = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function privateTikTokLog(message,title='TikTok'){
    const text=String(message||'').trim().slice(0,340);
    if(!text||!authUid)return;
    const detail={title,source:'TikTok',detail:text,notified:false};
    if(window.BIGLWAActivity?.record)window.BIGLWAActivity.record(detail);
    else window.dispatchEvent(new CustomEvent('biglwa:studio-update',{detail}));
  }
  function notice(message) {
    lastError=String(message||'');
    render();statusUpdate();
    document.getElementById('tiktok-status')?.remove();
    privateTikTokLog(lastError,'TikTok connection');
  }

  function profileFromLink(raw){
    try{
      const u=new URL(String(raw||'').trim());
      if(u.protocol!=='https:'||u.port||!['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(u.hostname))return '';
      const m=u.pathname.match(/^\/@?([A-Za-z0-9._]{2,40})\/?$/);
      return m?m[1]:'';
    }catch{return ''}
  }
  async function api(path, data) {
    const response = await fetch(API + '/tiktok/' + path, { method: data ? 'POST' : 'GET', cache:'no-store', headers: { 'Content-Type':'application/json', Authorization:'Bearer ' + getSession() }, ...(data ? {body:JSON.stringify(data)} : {}) });
    const body = await response.json().catch(()=>({}));
    if (!response.ok) {
      const error=new Error(body.error || 'TikTok service unavailable ('+response.status+').');
      error.status=response.status;
      throw error;
    }
    return body;
  }
  async function recoverAccountSession(firebaseToken) {
    const response=await fetch(API+'/tiktok/session/account',{
      headers:{Authorization:'Bearer '+firebaseToken},cache:'no-store'
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'TikTok account recovery is unavailable.');
    const session=String(result.session||'');
    if(result.connected&&/^[A-Za-z0-9_-]{43}$/.test(session)){
      save(session);return session;
    }
    return '';
  }
  async function publicVideo(url) {
    const token=await firebaseIdToken();
    if(!token||!authUid)throw Error('Sign in to BIG LWA to save a TikTok video.');
    let parsed,match;
    try{parsed=new URL(String(url||''))}catch{throw Error('Paste the full public TikTok post link.')}
    match=parsed.pathname.match(/^\/@([A-Za-z0-9._-]{1,80})\/video\/(\d{10,30})\/?$/);
    if(parsed.protocol!=='https:'||!['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(parsed.hostname)||parsed.port||!match)
      throw Error('Use a full tiktok.com/@creator/video/123... link.');
    const fallback={id:match[2],share_url:'https://www.tiktok.com'+parsed.pathname.replace(/\/$/,''),
      title:'TikTok video · @'+match[1],author_name:match[1],embed_url:'https://www.tiktok.com/player/v1/'+match[2],
      metadataUnavailable:true};
    let response;
    try{
      response=await fetch(API+'/tiktok/oembed?url='+encodeURIComponent(fallback.share_url),{
        headers:{Authorization:'Bearer '+token},cache:'no-store'
      });
    }catch{return fallback}
    if(!response.ok){
      if(response.status===401)throw Error('Sign in to BIG LWA before importing TikTok.');
      if(response.status===422)throw Error('TikTok rejected that video URL. Check the post and try again.');
      return fallback;
    }
    const data=await response.json().catch(()=>({}));
    return data?.id&&data?.share_url?data:fallback;
  }
  function ensureTikTokImportStyles(){
    if(document.getElementById('biglwa-tiktok-import-compact'))return;
    const style=document.createElement('style');
    style.id='biglwa-tiktok-import-compact';
    style.textContent=[
      '[data-tiktok-public-import]{min-width:0}',
      '[data-tiktok-public-import] .biglwa-tiktok-import-details{display:block;min-width:0}',
      '[data-tiktok-public-import] .biglwa-tiktok-import-details>summary{display:list-item;cursor:pointer;font:650 11px/1.3 system-ui;list-style-position:inside;color:#71364e;padding:3px 1px;user-select:none}',
      '[data-tiktok-public-import] .biglwa-tiktok-import-details:not([open]){max-height:28px;overflow:hidden}',
      '[data-tiktok-public-import] .biglwa-tiktok-import-fields{display:grid;gap:7px;margin-top:9px;min-width:0}',
      '[data-tiktok-public-import] .biglwa-tiktok-import-details:focus-visible>summary{outline:2px solid #a54d69;outline-offset:3px}'
    ].join('');
    document.head.append(style);
  }
  function renderTikTokLinkImporter(){
    document.querySelectorAll('#moduleWorkspace[data-module-key="orbit"] [data-tiktok-public-import]').forEach(node=>node.remove());
  }

  function renderTikTokFeedImporter(){
    document.querySelectorAll('#moduleWorkspace[data-module-key="feed"] [data-tiktok-public-import]')
      .forEach(node=>node.remove());
  }

  function renderTikTokAnalytics(){
    const host=document.querySelector('#moduleWorkspace[data-module-key="feed"] [data-tiktok-analytics-values]');
    if(!host)return;
    const owner=String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
    if(!connected||!owner||authUid!==owner){
      host.textContent='Connect TikTok in Orbit to see your account analytics.';
      return;
    }
    const external=window.BigLWAExternalTiktok?.snapshot?.();
    const current=external?.uid===owner?external:null;
    const raw=profile||{};
    const amount=v=>Number.isSafeInteger(Number(v))&&v!==null&&v!==undefined&&v!==''&&Number(v)>=0?
      new Intl.NumberFormat().format(Number(v)):'Not available';
    const rows=[
      ['Followers',raw.follower_count??current?.followers],
      ['Following',raw.following_count??current?.following],
      ['Total video likes',raw.likes_count??current?.likes],
      ['Published video count',raw.video_count??current?.videoCount]
    ];
    const source=raw.follower_count!=null?'TikTok authorized account statistics':
      current?.publicSnapshot?'Public username-matched profile snapshot':'TikTok authorized account; audience metrics unavailable';
    const checked=current?.checkedAt?' · observed '+new Date(current.checkedAt).toLocaleDateString():'';
    host.replaceChildren();
    const heading=document.createElement('p');heading.textContent=source+checked;host.append(heading);
    for(const [name,value] of rows){
      const line=document.createElement('div');
      line.textContent=name+': '+amount(value);host.append(line);
    }
    const note=document.createElement('small');
    note.textContent='Authorized video-list posts in myfeed: '+amount(videos.length)+
      '. Missing figures are never treated as zero. Reflection: use the metrics to understand your audience, not to rank your worth.';
    host.append(note);
  }

  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('[data-tiktok-verify-migration]');
    if(!button||button.disabled)return;
    event.preventDefault();
    const status=button.parentElement?.querySelector('[data-tiktok-verify-status]');
    if(!status)return;
    if(!connected||authUid!==String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')){
      status.textContent='Connect your TikTok account in Orbit before verifying your migration.';return;
    }
    button.disabled=true;status.textContent='Checking your saved myfeed records…';
    Promise.resolve().then(async()=>{
      const mod=await import('/orbit-posts.js?v=20261025-pin-origin-1');
      const verify=window.__biglwaOrbitPosts?.verifyTikTokMigration||mod.verifyTikTokMigration;
      if(typeof verify!=='function')throw Error('Account migration verifier unavailable.');
      const proof=await verify();
      if(!connected||authUid!==String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'')){
        status.textContent='Connection changed; verification cancelled.';return;
      }
      if(proof.records===0){
        status.textContent='No TikTok video posts found in your BIG LWA account yet. A public lookup is not a saved migration.';return;
      }
      status.textContent=proof.records+' TikTok posts in your BIG LWA account; '+proof.approved+
        ' published; owner + archive verified for '+proof.rootRecords+'/'+proof.archiveRecords+
        ' of '+proof.sampleChecked+' checked. '+proof.r2UrlReferences+
        ' R2 URL reference(s) (bytes not verified); '+proof.metadataOnly+
        ' link/metadata-only posts. '+(proof.limitReached?'Showing first 50. ':'')+
        (proof.unreadable?'Some database records could not be read. ':'')+
        'Checked '+new Date(proof.checkedAt).toLocaleString()+'.';
    }).catch(err=>{status.textContent='Verification incomplete: '+String(err?.message||'Unknown error').slice(0,150)})
      .finally(()=>{button.disabled=false});
  });

  async function connect(slot=1) {
    if(connectingSlot)return;
    connectingSlot=slot===2?2:1;
    if(slot===2){secondaryFlowMessage='Opening TikTok authorization… Choose your second account on TikTok.';secondaryPanel()}
    try {
      if (!crypto.subtle) throw new Error('TikTok needs a secure page (https) to connect from this browser.');
      if (!await firebaseIdToken() || !authUid) throw new Error('Sign in to Big LWA before connecting TikTok.');
      if(slot!==2){lastError='';statusUpdate()}
      const health = await api('health');
      if(!health.ok)throw Error('TikTok Worker setup is incomplete: '+(health.missing||[]).join(', '));
      if(slot===2&&health.secondaryAccounts!==true)throw Error('Second account support is not active on the server yet. Your primary account is unchanged.');
      const expected='https://api.biglwa.com/tiktok/callback';
      if(health.callback!==expected)throw Error('TikTok callback mismatch: '+(health.callback||'unknown')+'. Check the Login Kit Web redirect URI.');
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const verifier = Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
      sessionStorage.setItem('tt_verifier', verifier);
      sessionStorage.setItem(START_UID,authUid);
      sessionStorage.setItem(START_SLOT,String(slot===2?2:1));
      sessionStorage.removeItem(PENDING_KEY);
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const challenge = btoa(String.fromCharCode(...digest)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      if(slot===2)location.assign(API + '/tiktok/start?slot=2&challenge=' + encodeURIComponent(challenge) + '&return_to=' + encodeURIComponent(location.origin + '/studio?view=orbit&orbit_return=1'));
      else location.assign(API + '/tiktok/start?challenge=' + encodeURIComponent(challenge) + '&return_to=' + encodeURIComponent(location.origin + '/studio?view=orbit&orbit_return=1'));
    } catch (e) { if(slot===2){secondaryFlowMessage=e.message||'Could not open TikTok. Try again.';privateTikTokLog(secondaryFlowMessage,'Second TikTok account')}else notice(e.message); }
    finally{connectingSlot=0;if(slot===2)secondaryPanel()}
  }
  async function syncTikTokDrafts(){
    if(videoPermissionPending||!videos.length)return;
    const expectedUid=authUid;
    const writer=(window.__biglwaOrbitPosts||await import('/orbit-posts.js?v=20261025-pin-origin-1')).saveExternalOrbitDraft;
    if(typeof writer!=='function')throw Error('Feed importer unavailable. Retry TikTok sync.');
    let saved=0,failed=0,firstError='',alreadyPublished=0;
    for(let i=0;i<videos.length;i+=4){
      const results=await Promise.allSettled(videos.slice(i,i+4).map(v=>writer('tiktok',{
        id:v.id,sourcePostId:v.id,sourceUrl:v.share_url,expectedUid,
        caption:v.title||v.video_description||'TikTok video',
        cover_image_url:v.cover_image_url,
        sourceUsername:profile.username||(String(v.share_url||'').match(/\/@([^/]+)\/video\//)?.[1]||'')||profile.display_name||'',
        authorizedFromTikTokVideoList:true,
        mediaType:'VIDEO'
      },{publishToCollective:true})));
      saved+=results.filter(x=>x.status==='fulfilled'&&(x.value?.created||x.value?.published)).length;
      alreadyPublished+=results.filter(x=>x.status==='fulfilled'&&x.value?.state==='approved'&&!x.value?.created&&!x.value?.published).length;
      for(const result of results)if(result.status==='rejected'){failed++;firstError ||= result.reason?.message||'Save failed';}
    }
    lastCollectiveSync=(saved+alreadyPublished)+' authorized videos in Collective Feed'
      +(failed?' · '+failed+' failed to sync':'');
    if(saved||failed)notice(saved+' authorized TikTok video(s) published to Collective Feed.'+
      (failed?' '+failed+' could not be published: '+firstError+'. Retry sync.':''));
    document.dispatchEvent(new CustomEvent('biglwa:tiktok-collective-synced',{
      detail:{uid:expectedUid,newlyPublished:saved,alreadyPublished,failed}
    }));
  }

  function authorizedTikTokHandle(p){const raw=String(p?.username||'').trim().replace(/^@/,'');return /^[A-Za-z0-9._]{2,40}$/.test(raw)?raw:profileFromLink(p?.profile_deep_link||'')||''}
  let profileLinkSaving=false;
  async function syncAuthorizedProfileLink(){const owner=authUid,authorizedHandle=authorizedTikTokHandle(profile),linked=window.BigLWAOrbitAccountLinks;if(!connected||!owner||!authorizedHandle||!linked?.ready?.()||linked.owner?.()!==owner||profileLinkSaving)return;const canonical='https://www.tiktok.com/@'+authorizedHandle;if(String(linked.get?.()?.tiktok||'')===canonical)return;profileLinkSaving=true;try{await linked.save('tiktok',canonical);if(authUid===owner)window.dispatchEvent(new CustomEvent('biglwa:tiktok-creator-link-saved',{detail:{handle:authorizedHandle,verifiedFromProvider:true}}))}catch(err){console.info('TikTok verified profile-link sync deferred:',err?.message||err)}finally{profileLinkSaving=false}}
  let lastObservedPrimaryLink='';
  window.addEventListener('biglwa:orbit-links-synced',event=>{
    void syncAuthorizedProfileLink();
    const detail=event.detail||{};
    if(!authUid||detail.uid!==authUid||window.BigLWAOrbitAccountLinks?.owner?.()!==authUid)return;
    const savedLink=String(detail.links?.tiktok||'').trim();
    if(savedLink===lastObservedPrimaryLink)return;
    lastObservedPrimaryLink=savedLink;
    if(!savedLink||!connected||!(videoPermissionPending||videos.length===0))return;
    const linkedHandle=profileFromLink(savedLink);
    if(!linkedHandle)return;
    const claimed=authorizedTikTokHandle(profile);
    if(claimed&&claimed.toLowerCase()!==linkedHandle.toLowerCase()){
      videoLoadError='The saved public TikTok link does not match the account authenticated by TikTok. Update the link or reconnect the correct account.';
      render();statusUpdate();return;
    }
    void syncPublicTikTokPosts(true).then(()=>{render();statusUpdate()}).catch(error=>{
      videoLoadError=String(error?.message||'Public TikTok import failed. Select Sync now to retry.').slice(0,220);
      render();statusUpdate();
    });
  });
  let lastPublicLookup='',publicLookupAt=0,publicLookupTask=null,publicLookupTaskKey='';
  async function syncPublicTikTokPosts(force=false){
    const owner=authUid;
    if(!connected||!owner)return {imported:0,existing:0,failed:0};
    const claimed=authorizedTikTokHandle(profile);
    let linked='';
    try{
      const url=new URL(String(window.BigLWAOrbitAccountLinks?.get?.()?.tiktok||''));
      if(url.protocol==='https:'&&!url.port&&['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(url.hostname)){
        linked=decodeURIComponent(url.pathname).match(/^\/@([a-zA-Z0-9._]{2,40})\/?$/)?.[1]||'';
      }
    }catch{}
    // An OAuth username is the strongest source. A saved link is the limited-scope fallback.
    const handle=claimed||linked;
    if(!/^[A-Za-z0-9._]{2,40}$/.test(handle)){
      videoLoadError='TikTok connected. Save your public profile URL with Link via URL in Orbit, then select Sync now. BIG LWA can import public videos into MyFeed drafts; private videos are not available.';
      lastCollectiveSync='';
      return {imported:0,existing:0,failed:0,needsPublicLink:true};
    }
    const key=owner+':'+handle.toLowerCase();
    if(publicLookupTask&&publicLookupTaskKey===key)return publicLookupTask;
    if(!force&&lastPublicLookup===key&&Date.now()-publicLookupAt<900000)
      return {imported:0,existing:0,failed:0,cached:true};
    const task=(async()=>{
      const endpoint='https://biglwa-public-tiktok-snapshots.leianmulatre-284.workers.dev/tiktok/'+encodeURIComponent(handle)+'/posts';
      const response=await fetch(endpoint,{mode:'cors',credentials:'omit',cache:'no-store'});
      if(!response.ok)throw Error('Public TikTok lookup unavailable ('+response.status+').');
      const data=await response.json();
      if(authUid!==owner||!connected)return {imported:0,existing:0,failed:0,cancelled:true};
      if(String(data.handle||'').toLowerCase()!==handle.toLowerCase())
        throw Error('TikTok source username mismatch.');
      if(!data.available||data.matchedHandle!==true||!Array.isArray(data.items)||!data.items.length){
        videoLoadError=data.message||'No verifiable public TikTok videos were returned for this profile.';
        lastCollectiveSync='No public videos imported for @'+handle+'.';
        return {imported:0,existing:0,failed:0,available:false};
      }
      const writer=(window.__biglwaOrbitPosts||await import('/orbit-posts.js?v=20261025-pin-origin-1')).saveExternalOrbitDraft;
      if(typeof writer!=='function')throw Error('MyFeed importer unavailable.');
      const providerMatched=Boolean(claimed&&claimed.toLowerCase()===handle.toLowerCase());
      let published=0,drafts=0,existing=0,failed=0,skipped=0,firstError='';
      for(const item of data.items.slice(0,30)){
        const id=String(item?.id||'');
        if(!/^\d{12,25}$/.test(id)||String(item.handle||'').toLowerCase()!==handle.toLowerCase()){
          skipped++;continue;
        }
        if(authUid!==owner||!connected)return {imported:published+drafts,existing,failed,cancelled:true};
        try{
          const saved=await writer('tiktok',{
            id,sourcePostId:id,sourceUrl:item.sourceUrl,
            sourceUsername:handle,expectedUid:owner,
            caption:item.title||'TikTok video',cover_image_url:item.coverImageUrl,
            matchedAuthorizedTikTokPublicProfile:providerMatched,mediaType:'VIDEO'
          },{publishToCollective:providerMatched});
          if(saved?.created||saved?.published){
            if(saved.state==='approved')published++;else drafts++;
          }else if(saved?.state==='approved'||saved?.state==='draft'){
            existing++;
          }else skipped++;
        }catch(error){
          failed++;firstError ||= String(error?.message||'MyFeed save failed.').slice(0,180);
          console.info('Public TikTok item import:',error?.message||error);
        }
      }
      const imported=published+drafts;
      if(failed){
        videoLoadError=failed+' TikTok video(s) could not be saved to MyFeed. '+firstError;
      }else if(!imported&&!existing){
        videoLoadError='TikTok returned public profile data, but no valid video posts could be imported.';
      }else videoLoadError='';
      lastCollectiveSync=providerMatched
        ?published+' public TikTok video(s) published to MyFeed'+(drafts?' · '+drafts+' saved as drafts':'')
        :drafts+' public TikTok video(s) saved to MyFeed drafts';
      if(existing)lastCollectiveSync+=' · '+existing+' already saved';
      if(failed)lastCollectiveSync+=' · '+failed+' failed';
      if(skipped)lastCollectiveSync+=' · '+skipped+' unsupported or unmatched item(s) skipped';
      if(failed===0&&(imported+existing)>0){lastPublicLookup=key;publicLookupAt=Date.now();}
      if(imported||existing)document.dispatchEvent(new CustomEvent('biglwa:tiktok-draft-ready',{
        detail:{source:'tiktok',publicProfile:true,uid:owner,handle,imported,existing,failed}
      }));
      return {imported,existing,failed,skipped,handle,providerMatched};
    })();
    publicLookupTask=task;publicLookupTaskKey=key;
    try{return await task}
    finally{if(publicLookupTask===task){publicLookupTask=null;publicLookupTaskKey='';}}
  }

  let restoreRequest=null;
  function restore(options={}){
    const request={force:options.force===true,statsOnly:options.statsOnly===true,uid:authUid};
    if(restoreTask){
      const active=restoreRequest;
      if(active?.uid===request.uid&&(!request.force||active.force)&&(request.statsOnly||!active.statsOnly))return restoreTask;
      // A forced/full refresh must not be silently satisfied by a weaker in-flight request.
      return restoreTask.catch(()=>{}).then(()=>{if(authUid!==request.uid)throw Error('TikTok account changed during refresh');return restore(request);});
    }
    restoreRequest=request;
    restoreTask=restoreInner(request).finally(()=>{restoreTask=null;restoreRequest=null;});return restoreTask;
  }
  async function restoreInner({force=false,statsOnly=false}={}) {
    restoreBusy=true;
    try{
      const token=await firebaseIdToken();
      if(!token||!authUid){connected=false;profile={};videos=[];videoPermissionPending=false;videoLoadError='';render();statusUpdate();return;}
      videoLoadError='';lastCollectiveSync='';videoAppScopePending=false;
      if(!getSession())await recoverAccountSession(token);
      if(!getSession()){connected=false;profile={};videos=[];videoPermissionPending=false;videoLoadError='';render();statusUpdate();return;}
      try{profile=await api('profile');}
      catch(error){
        const invalid=error?.status===401||/session expired|revoked|reconnect|invalid token/i.test(String(error?.message||''));
        if(!invalid)throw error;
        const expired=getSession();
        save('');
        const recovered=await recoverAccountSession(token);
        if(!recovered||recovered===expired)
          throw Error('TikTok login expired. Select Connect TikTok again to reauthorize your account.');
        profile=await api('profile');
      }
      if(!profile?.open_id)throw new Error('TikTok profile authorization could not be verified.');
      lastError='';
      const newlyConnected=!connected;
      profileCheckedAt=new Date().toISOString();connected=true;render();statusUpdate();
      // Persist the profile immediately, independently of optional video imports.
      window.__biglwaConnections?.refreshSource?.('tiktok',authUid)?.catch?.(()=>{});
      if(newlyConnected)privateTikTokLog('TikTok account authenticated and connected to Orbit.','TikTok connection');
      void syncAuthorizedProfileLink();
      if(statsOnly)return;
      try{
        const result=await api('videos');
        videos=Array.isArray(result.videos)?result.videos:[];
        videoPermissionPending=Boolean(result.videoPermissionPending);
        videoLoadError='';
        if(videoPermissionPending||!videos.length){
          if(videoPermissionPending){
            try{const health=await api('health');videoAppScopePending=health.basicProfileOnly===true}
            catch{videoAppScopePending=false}
          }
          // Also use public-profile discovery when video.list is present but returns
          // no records; it gives the owner another safe, exact-handle import path.
          try{await syncPublicTikTokPosts(force)}
          catch(error){videoLoadError=String(error?.message||'Public video discovery unavailable.');}
        }else await syncTikTokDrafts();
      }catch(e){
        videos=[];videoLoadError=String(e.message||'TikTok video list unavailable.');
        console.warn('TikTok optional video listing:',e.message);
      }
      render();statusUpdate();
    }catch(e){connected=false;profile={};videos=[];videoPermissionPending=false;videoLoadError='';render();statusUpdate();notice(e.message);}
    finally{restoreBusy=false;}
  }
  async function disconnect() {
    try {
      if(getSession())await api('disconnect', {});
      save('');connected=false;profile={};videos=[];videoPermissionPending=false;videoLoadError='';render();statusUpdate();
      window.__biglwaConnections?.forget?.('tiktok')?.catch?.(()=>{});
      notice('TikTok disconnected from Orbit.');
    }catch(e){notice(e.message);}
  }
  function render() {
    renderFeedList();
    renderTikTokLinkImporter();
    renderTikTokFeedImporter();
    document.querySelectorAll('[data-orbit-app="tiktok"]').forEach(el => { el.classList.toggle('orbit-connected',connected); el.setAttribute('aria-label',connected?'Refresh TikTok':'Connect TikTok'); });
    document.querySelectorAll('.module-orbit-row[data-orbit-row="tiktok"]').forEach(row=>{
      const detail=!connected?(lastError||'Connect TikTok to sync your profile.'):
        ([videoAppScopePending?'TikTok app currently uses basic-profile access; video.list requires provider approval.':videoPermissionPending?'TikTok video.list is not authorized for this connection.':'',videoLoadError,lastCollectiveSync].filter(Boolean).join(' · ')||
          videos.length+' authorized TikTok video(s) found.');
      row.title=detail;
      row.dataset.tiktokSyncState=connected?(videoPermissionPending?'limited':'connected'):'disconnected';
      row.dataset.tiktokScopeApproval=videoAppScopePending?'pending':'unknown';
      const badge=row.querySelector('.orbit-state');
      if(badge){
        if(connected){badge.textContent='Connected';badge.classList.add('is-on');}
        else if(lastError){badge.textContent='Reconnect';badge.classList.remove('is-on');}
      }
      if(!connected&&lastError){
        const preview=row.querySelector('.orbit-not-connected');
        if(preview)preview.textContent=lastError;
      }
    });
    const status=document.getElementById('orbitPageStatus');
    if(status){
      const limitation=connected&&videoPermissionPending
        ?(videoAppScopePending
          ?'TikTok is connected with basic-profile access; automatic video.list imports require TikTok Display API approval. Add your public profile link in Orbit to import public posts as MyFeed drafts.'
          :'TikTok video.list was not granted on this connection. Add your public profile link in Orbit to import public posts as MyFeed drafts.')
        :'';
      const message=lastError||[limitation,videoLoadError,lastCollectiveSync].filter(Boolean).join(' · ');
      if(message&&(!status.textContent.trim()||status.dataset.tiktokMessage==='1')){
        status.dataset.tiktokMessage='1';
        status.textContent='TikTok: '+message;
      }else if(!message&&status.dataset.tiktokMessage==='1'){
        status.textContent='';delete status.dataset.tiktokMessage;
      }
    }
  }
  function renderFeedList(list){
    list=list||document.getElementById('feedPageList');
    if(!list)return;
    const signature=[connected,videoPermissionPending,videoLoadError,videos.map(v=>v.id).join(',')].join('|');
    if(list.dataset.tiktokMediaSignature===signature&&(!connected||videoPermissionPending||!videos.length||list.querySelector('.tiktok-feed-item')))return;
    list.dataset.tiktokMediaSignature=signature;
    list.querySelectorAll('.tiktok-feed-item').forEach(el=>el.remove());
    if(!connected||videoPermissionPending||!videos.length)return;
    const cards=videos.map(v=>{
      let href='',cover='';
      try{
        const u=new URL(v.share_url||'');
        if(u.protocol==='https:'&&['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(u.hostname))href=u.href;
      }catch{}
      try{const u=new URL(v.cover_image_url||'');if(u.protocol==='https:')cover=u.href}catch{}
      if(!href)return '';
      const title=esc(v.title||v.video_description||'TikTok video');
      const id=/^\d{10,30}$/.test(String(v.id||''))?String(v.id):'';
      const photo=cover?'<img loading="lazy" decoding="async" src="'+esc(cover)+'" alt="TikTok video cover" style="width:100%;height:auto;object-fit:contain">':'';
      const player=id?'<button type="button" class="module-action secondary" data-tiktok-play-video="'+id+'">▶ Play video here</button><div data-tiktok-player-host></div>':'';
      return '<article class="module-list-item tiktok-feed-item" data-tiktok-video="'+esc(v.id||'')+'"><div>'+photo+player+
        '<small>TikTok · '+esc(profile.display_name)+'</small><b>'+title+'</b>'+
        '<a class="module-action" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">Watch on TikTok ↗</a>'+
        '<button type="button" class="module-action secondary" data-tiktok-save-video="'+esc(href)+'" data-tiktok-video-title="'+title+'">Save private feed draft</button>'+
        '<small>Video stays on TikTok; posting to Collective Feed is a separate choice.</small></div></article>';
    }).filter(Boolean);
    list.insertAdjacentHTML('afterbegin',cards.join(''));
  }
  if(window.BIGLWAFeedMount)window.BIGLWAFeedMount('TikTok','tiktok-feed-item',renderFeedList);
  let initializing=null;
  function init(){
    if(!initializing)initializing=finishConnection().finally(()=>{initializing=null});
    return initializing;
  }
  async function finishConnection() {
    const url=new URL(location.href),handoff=url.searchParams.get('tiktok_handoff')||CALLBACK_HANDOFF,error=url.searchParams.get('tiktok_error')||CALLBACK_ERROR;
    const startingSlot=sessionStorage.getItem(START_SLOT)==='2'?2:1;
    if(handoff){sessionStorage.setItem(PENDING_KEY,JSON.stringify({handoff,receivedAt:Date.now(),slot:startingSlot}));CALLBACK_HANDOFF='';}
    if(handoff||error){
      markCallbackReturn();
      url.searchParams.delete('tiktok_handoff');url.searchParams.delete('tiktok_error');
      history.replaceState(history.state,'',url.href);
    }
    if(error){
      const explanation=/client.?key|invalid.?client/i.test(error)
        ? 'TikTok rejected the app credentials on its authorization page. The Worker key exists; check that the TikTok app has Login Kit enabled for Web, production approval or a permitted test account, and the exact redirect URI.'
        : error;
      if(startingSlot===2){secondaryFlowMessage=explanation;privateTikTokLog(explanation,'Second TikTok account');secondaryPanel()}else notice(explanation);
      CALLBACK_ERROR='';
      sessionStorage.removeItem(PENDING_KEY);sessionStorage.removeItem('tt_verifier');sessionStorage.removeItem(START_UID);sessionStorage.removeItem(START_SLOT);
      console.warn('[Big LWA TikTok Login Kit]',error);
    }
    const pendingRaw=sessionStorage.getItem(PENDING_KEY)||'';
    if(pendingRaw){
      let pendingSlot=startingSlot;
      try{
        const pending=JSON.parse(pendingRaw);pendingSlot=pending.slot===2?2:startingSlot;
        if(Date.now()-Number(pending.receivedAt||0)>600000)throw new Error('TikTok sign-in expired. Please reconnect.');
        const token=await firebaseIdToken();
        if(!token||!authUid)throw new Error('Sign in to Big LWA to finish linking TikTok.');
        const startedBy=sessionStorage.getItem(START_UID)||'';
        if(startedBy&&startedBy!==authUid)throw new Error('Finish TikTok authorization with the same Big LWA account.');
        const verifier=sessionStorage.getItem('tt_verifier')||'';
        if(!/^[a-f0-9]{64}$/.test(verifier))throw new Error('TikTok verification was lost. Start again from the same browser and domain.');
        const result=await api('session',{handoff:pending.handoff,verifier,firebaseIdToken:token});
        if(!result.session||!result.persisted)throw new Error('TikTok authorized but could not link to this Big LWA account.');
        if(result.slot!==pendingSlot)throw Error('TikTok returned the wrong account slot. Reconnect from Orbit.');
        if(result.slot!==2)save(result.session);
        else{secondaryFlowMessage='Second TikTok authorization saved. Verifying your profile…';secondaryChecked=false;secondaryPanel()}
        sessionStorage.removeItem(PENDING_KEY);
        sessionStorage.removeItem('tt_verifier');
        sessionStorage.removeItem(START_UID);sessionStorage.removeItem(START_SLOT);
      }catch(e){
        if(pendingSlot===2){secondaryFlowMessage=e.message;secondaryPanel();privateTikTokLog(e.message,'Second TikTok account')}else notice(e.message);
        if(/expired|verification was lost|same browser tab|already connected in the other slot|wrong account slot/i.test(String(e?.message||''))){
          sessionStorage.removeItem(PENDING_KEY);
          sessionStorage.removeItem('tt_verifier');
          sessionStorage.removeItem(START_UID);sessionStorage.removeItem(START_SLOT);
        }
      }
    }
    render();await refreshSecondary();if(!restoreBusy)await restore();
  }
  document.addEventListener('input',e=>{
    if(!e.target.matches?.('[data-tiktok-public-url]'))return;
    const panel=e.target.closest('[data-tiktok-public-import]');
    const status=panel?.querySelector('[data-tiktok-public-message]');
    const username=profileFromLink(e.target.value);
    if(status)status.textContent=username?'TikTok profile @'+username+' detected. Sync requires authorized video.list access.':'';
    const button=panel?.querySelector('[data-tiktok-public-save]');
    if(button)button.textContent=username?'Sync profile videos':'Save private video draft';
  });
  document.addEventListener('click',e=>{
    if (!(e.target instanceof Element)) return;
    const play=e.target.closest('[data-tiktok-play-video]');
    if(play){
      e.preventDefault();
      const id=play.dataset.tiktokPlayVideo,host=play.parentElement?.querySelector('[data-tiktok-player-host]');
      if(!host||!/^\d{10,30}$/.test(id||''))return;
      if(host.firstChild){host.replaceChildren();play.textContent='▶ Play video here';return}
      const frame=document.createElement('iframe');
      frame.title='TikTok video';frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.allow='fullscreen; encrypted-media; picture-in-picture';
      frame.style.cssText='display:block;width:100%;height:480px;max-height:75vh;border:0;border-radius:12px';
      frame.src='https://www.tiktok.com/player/v1/'+id;
      host.append(frame);play.textContent='Close video';return;
    }
    const batch=e.target.closest('[data-tiktok-batch-save]');
    if(batch){
      e.preventDefault();e.stopImmediatePropagation();
      if(batch.disabled)return;
      const wrap=batch.closest('.biglwa-tiktok-batch');
      const input=wrap?.querySelector('[data-tiktok-batch-links]');
      const status=wrap?.querySelector('[data-tiktok-batch-status]');
      const links=[...new Set(String(input?.value||'').split(/[\s,]+/).map(s=>s.trim()).filter(Boolean))];
      if(!links.length||links.length>20){if(status)status.textContent='Choose 1–20 public video links.';return;}
      batch.disabled=true;
      (async()=>{
        const writer=window.__biglwaOrbitPosts?.saveExternalOrbitDraft ||
          (await import('/orbit-posts.js?v=20261025-pin-origin-1')).saveExternalOrbitDraft;
        if(typeof writer!=='function')throw Error('Private drafts are unavailable.');
        let count=0,skipped=0;
        for(const link of links){
          try{
            const video=await publicVideo(link);
            if(!video?.id)throw Error('Invalid public video');
            const result=await writer('tiktok',{id:video.id,sourcePostId:video.id,
              sourceUrl:video.share_url,expectedUid:authUid,
              caption:video.title||'TikTok video',cover_image_url:video.cover_image_url,
              sourceUsername:video.author_name||'',embedUrl:video.embed_url,mediaType:'VIDEO'});
            if(result?.created)count++;else skipped++;
          }catch{skipped++}
        }
        if(status)status.textContent=count+' private video drafts saved'+(skipped?'; '+skipped+' skipped or already saved':'')+'. Review before publishing.';
        document.dispatchEvent(new CustomEvent('biglwa:tiktok-draft-ready',{detail:{source:'tiktok'}}));
      })().catch(err=>{if(status)status.textContent=err.message||'Import unavailable.'}).finally(()=>{batch.disabled=false;});
      return;
    }
    const publicSave=e.target.closest('[data-tiktok-public-save]');
    if(publicSave){
      e.preventDefault();e.stopImmediatePropagation();
      if(publicSave.disabled)return;
      const panel=publicSave.closest('[data-tiktok-public-import]');
      const input=panel?.querySelector('[data-tiktok-public-url]');
      const status=panel?.querySelector('[data-tiktok-public-message]');
      const preview=panel?.querySelector('[data-tiktok-public-preview]');
      const original=publicSave.textContent;
      publicSave.disabled=true;publicSave.textContent='Importing…';
      Promise.resolve().then(async()=>{
        const handle=profileFromLink(input?.value||'');
        if(handle){
          if(!connected)throw Error('Profile link detected. Connect TikTok in Orbit first.');
          if(profile.username&&String(profile.username).replace(/^@/,'').toLowerCase()!==handle.toLowerCase())
            throw Error('Could not verify: username does not match your connected TikTok username.');
          const links=window.BigLWAOrbitAccountLinks;
          if(!links?.ready?.())throw Error('Orbit profile links are still loading. Try again.');
          await links.save('tiktok','https://www.tiktok.com/@'+handle);
          document.dispatchEvent(new CustomEvent('biglwa:tiktok-creator-link-saved',{detail:{handle}}));
          if(status)status.textContent='Profile linked.';
          privateTikTokLog('Public @'+handle+' linked to your profile.','TikTok profile');
          if(!videoPermissionPending){
            await restore().catch(()=>{});
            if(videos.length&&status)status.textContent+=' '+videos.length+' authorized videos are also ready as drafts.';
          }
          return;
        }
        const video=await publicVideo(String(input?.value||'').trim());
        const writer=window.__biglwaOrbitPosts?.saveExternalOrbitDraft ||
          (await import('/orbit-posts.js?v=20261025-pin-origin-1')).saveExternalOrbitDraft;
        if(typeof writer!=='function')throw Error('Your private Orbit archive is not ready.');
        const saved=await writer('tiktok',{
          id:video.id,sourcePostId:video.id,sourceUrl:video.share_url,expectedUid:authUid,
          caption:video.title||'TikTok video',cover_image_url:video.cover_image_url,
          sourceUsername:video.author_name||'',embedUrl:video.embed_url,mediaType:'VIDEO'
        });
        if(status)status.textContent=saved.created
          ?(video.metadataUnavailable?'TikTok link saved privately. Preview it before publishing; TikTok details could not be verified.':'Saved in myfeed drafts. Choose when to post.')
          :'This video is already saved in your BIG LWA drafts.';
        if(panel?.closest('#moduleWorkspace[data-module-key="feed"]'))document.dispatchEvent(new CustomEvent('biglwa:tiktok-draft-ready',{detail:{source:'tiktok'}}));
        if(preview&&/^\d{10,30}$/.test(String(video.id||''))){
          const frame=document.createElement('iframe');
          frame.title='TikTok post preview';frame.loading='lazy';
          frame.referrerPolicy='strict-origin-when-cross-origin';
          frame.allow='fullscreen; encrypted-media; picture-in-picture';
          frame.style.cssText='display:block;width:min(100%,350px);height:600px;border:0;border-radius:12px';
          frame.src='https://www.tiktok.com/player/v1/'+video.id;
          preview.replaceChildren(frame);preview.hidden=false;
        }
      }).catch(error=>{if(status)status.textContent='Import failed. See Logs.';privateTikTokLog(error.message||'Import failed.','TikTok import')})
        .finally(()=>{publicSave.disabled=false;publicSave.textContent=profileFromLink(input?.value||'')?'Sync profile videos':original});
      return;
    }
    const draft=e.target.closest('[data-tiktok-save-video]');
    if(draft){
      e.preventDefault();e.stopImmediatePropagation();
      if(draft.disabled)return;
      draft.disabled=true;const previous=draft.textContent;
      draft.textContent='Saving…';
      Promise.resolve().then(async()=>{
        const save=window.__biglwaOrbitPosts?.saveExternalOrbitDraft;
        if(typeof save!=='function')throw Error('Orbit drafts are loading. Please try again.');
        const url=draft.dataset.tiktokSaveVideo;
        const video=videos.find(v=>v.share_url===url);
        if(!video)throw Error('Refresh your TikTok videos before saving this draft.');
        await save('tiktok',{
          id:video.id,sourcePostId:video.id,sourceUrl:url,
          caption:video.title||video.video_description||'TikTok video',
          cover_image_url:video.cover_image_url,
          sourceUsername:profile.display_name||profile.username||'',
          mediaType:'VIDEO'
        });
        draft.textContent='Saved as private draft';
      }).catch(e=>{draft.disabled=false;draft.textContent=previous;notice(e.message||'Could not save TikTok draft.')});
      return;
    }
    if(e.target.closest('[data-tt-disconnect]')) { e.preventDefault(); e.stopImmediatePropagation(); disconnect(); }
    else if(e.target.closest('[data-orbit-app="tiktok"],[data-tt-connect]')) { e.preventDefault(); e.stopImmediatePropagation(); connected?restore():connect(); }
    else if(e.target.closest('[data-open="orbit"],[data-open="feed"]')) setTimeout(render,100);
  },true);
  document.addEventListener('biglwa:module-open',()=>setTimeout(()=>{render();renderTikTokLinkImporter();renderTikTokFeedImporter();renderFeedList();},70));
  document.addEventListener('biglwa:new-orbit-status',()=>setTimeout(()=>{renderTikTokLinkImporter();renderTikTokFeedImporter();},70));
  let postLoginRestoreQueued=false;
  const recoverAfterLogin=()=>{
    if(postLoginRestoreQueued)return;
    postLoginRestoreQueued=true;
    setTimeout(async()=>{
      postLoginRestoreQueued=false;
      try{
        if(sessionStorage.getItem(PENDING_KEY))await init();
        else await Promise.allSettled([restore(),refreshSecondary()]);
      }catch(error){notice(error?.message||'TikTok reconnection after login failed.')}
    },180);
  };
  window.addEventListener('biglwa:session-verified',event=>{
    if(event.detail?.signedIn)recoverAfterLogin();
  });
  window.addEventListener('biglwa:account-ready',recoverAfterLogin);
  window.addEventListener('biglwa:orbit-links-synced',()=>{if(authUid&&window.BigLWAOrbitAccountLinks?.owner?.()===authUid&&secondaryHandle(authUid,secondaryProfile))void refreshSecondary()});
  window.addEventListener('biglwa:external-stats-updated',renderTikTokAnalytics);

  let secondaryBusy=false,secondaryUid='',secondaryProfile=null,secondaryError='',secondaryChecked=false,secondaryFlowMessage='',secondaryCheckedAt='',secondaryPublicStats=null,secondaryTask=null;
  // The basic OAuth scope may omit @username. Store only an explicitly linked
  // public handle under the current BIG LWA owner and verified second open_id.
  const secondaryHandleKey=(uid,p)=>'biglwaTikTokPublicHandle2:'+encodeURIComponent(uid)+':'+encodeURIComponent(p?.open_id||'');
  function secondaryHandle(uid,p){
    const authorized=authorizedTikTokHandle(p);
    if(authorized)return authorized;
    if(!uid)return '';
    const links=window.BigLWAOrbitAccountLinks;
    const savedLink=links?.owner?.()===uid?profileFromLink(links.get?.()?.tiktok2||''):'';
    if(savedLink)return savedLink;
    if(!p?.open_id)return '';
    try{const saved=localStorage.getItem(secondaryHandleKey(uid,p))||'';return /^[A-Za-z0-9._]{2,40}$/.test(saved)?saved:''}catch{return ''}
  }
  function primaryPublicHandle(){
    return authorizedTikTokHandle(profile)||profileFromLink(window.BigLWAOrbitAccountLinks?.get?.()?.tiktok||'')||'';
  }
  function secondaryPanel(){
    const row=document.querySelector('#moduleWorkspace[data-module-key="orbit"] [data-orbit-row="tiktok"]');if(!row)return;
    if(!authUid||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode')){row.querySelector('.tiktok-secondary-slot')?.remove();return}
    if(secondaryUid&&secondaryUid!==authUid){secondaryProfile=null;secondaryFlowMessage='';secondaryCheckedAt='';secondaryPublicStats=null;}
    let box=row.querySelector(':scope > .tiktok-secondary-slot');if(!box){box=document.createElement('section');box.className='tiktok-secondary-slot';row.append(box)}
    for(const [k,v] of Object.entries({display:'flex','flex-direction':'column','align-items':'stretch',width:'100%',height:'auto','max-height':'none',overflow:'visible',gap:'6px','min-width':'0'}))box.style.setProperty(k,v,'important');
    const signature=JSON.stringify([authUid,secondaryProfile?.open_id,secondaryProfile?.username,secondaryProfile?.display_name,secondaryBusy,secondaryError,secondaryFlowMessage,connectingSlot,secondaryCheckedAt,secondaryPublicStats?.followers,secondaryProfile?.follower_count,secondaryProfile?.following_count,secondaryProfile?.likes_count,secondaryHandle(authUid,secondaryProfile),secondaryPublicStats?.lookupMessage]);
    if(box.dataset.secondarySignature===signature&&!box.querySelector('[data-orbit-tiktok-second]'))return;
    box.dataset.secondarySignature=signature;
    const name=document.createElement('strong');name.textContent='TikTok · second account';
    const detail=document.createElement('span');detail.setAttribute('role','status');detail.textContent=secondaryError||(secondaryBusy?'Checking connection…':secondaryProfile?String(secondaryProfile.username?'@'+String(secondaryProfile.username).replace(/^@/,''):secondaryProfile.display_name||'Authorized TikTok account')+' · connected · verified':'Not connected');
    const b=document.createElement('button');b.type='button';b.className='module-action ghost';b.textContent=secondaryProfile?'Reconnect second TikTok':'Connect another TikTok account';b.disabled=secondaryBusy||!!connectingSlot;b.onclick=e=>{e.preventDefault();e.stopPropagation();void connect(2)};
    const refresh=document.createElement('button');refresh.type='button';refresh.className='module-action ghost';refresh.textContent=secondaryBusy?'Syncing second account…':'Sync stats · second TikTok';refresh.disabled=secondaryBusy;refresh.onclick=()=>refreshSecondary();
    const feedback=document.createElement('span');feedback.setAttribute('role','status');feedback.textContent=secondaryFlowMessage||'Use a different TikTok login from your primary account. Switch accounts on TikTok if necessary.';
    const switchLink=document.createElement('a');switchLink.href='https://www.tiktok.com/';switchLink.target='_blank';switchLink.rel='noopener noreferrer';switchLink.textContent='Switch account on TikTok ↗';
    const counts=document.createElement('small');const valid=n=>n!==null&&n!==undefined&&n!==''&&Number.isSafeInteger(Number(n))&&Number(n)>=0;const follower=secondaryProfile?.follower_count??secondaryPublicStats?.followers;const likes=secondaryProfile?.likes_count??secondaryPublicStats?.likes;counts.textContent=(secondaryProfile||secondaryPublicStats)?[valid(follower)?Number(follower).toLocaleString()+' followers'+(secondaryProfile?.follower_count==null?' · public observation':''):'Follower count unavailable',valid(likes)?Number(likes).toLocaleString()+' likes':'Likes unavailable'].join(' · '):'';
    box.replaceChildren(name,detail,b,refresh,feedback,switchLink,counts);
    if(!authorizedTikTokHandle(secondaryProfile)){
      const label=document.createElement('label');label.textContent='Second account public @username (for BIG LWA statistics)';
      const input=document.createElement('input');input.type='text';input.placeholder='@username or public profile URL';input.value=secondaryHandle(authUid,secondaryProfile);input.autocapitalize='none';input.setAttribute('aria-label','Second TikTok public username');
      const saveHandle=document.createElement('button');saveHandle.type='button';saveHandle.className='module-action ghost';saveHandle.textContent='Link public profile & sync';saveHandle.disabled=secondaryBusy;
      saveHandle.onclick=async()=>{
       const raw=input.value.trim(),handle=profileFromLink(raw)||raw.replace(/^@/,'');
       if(!/^[A-Za-z0-9._]{2,40}$/.test(handle)){feedback.textContent='Enter a valid TikTok username or public profile URL.';return}
       if(primaryPublicHandle().toLowerCase()===handle.toLowerCase()){feedback.textContent='Choose the second account, not the primary TikTok profile.';return}
       try{const links=window.BigLWAOrbitAccountLinks;if(!links?.ready?.()||links.owner?.()!==authUid)throw Error('Account links are loading. Retry.');await links.save('tiktok2','https://www.tiktok.com/@'+handle);}catch(e){feedback.textContent=e.message||'Public link could not be saved.';return}
       secondaryPublicStats=null;void refreshSecondary();
      };
      label.append(input);box.append(label,saveHandle);
    }
    if(secondaryProfile?.username&&/^[A-Za-z0-9._-]{1,80}$/.test(String(secondaryProfile.username).replace(/^@/,''))){const link=document.createElement('a');link.href='https://www.tiktok.com/@'+encodeURIComponent(String(secondaryProfile.username).replace(/^@/,''));link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open second profile ↗';box.append(link)}
    if(window.BigLWAOrbitAccountLinks?.get?.()?.tiktok2){const unlink=document.createElement('button');unlink.type='button';unlink.className='module-action ghost';unlink.textContent='Remove second public profile link';unlink.onclick=async()=>{try{await window.BigLWAOrbitAccountLinks.save('tiktok2','');secondaryPublicStats=null;void refreshSecondary()}catch(e){feedback.textContent=e.message}};box.append(unlink)}
    if(secondaryProfile){const remove=document.createElement('button');remove.type='button';remove.className='module-action ghost';remove.textContent='Disconnect second account';remove.disabled=secondaryBusy;remove.onclick=()=>refreshSecondary(true);box.append(remove)}
    for(const btn of box.querySelectorAll('button'))for(const [k,v] of Object.entries({width:'100%','min-width':'0','max-width':'100%',height:'auto','min-height':'34px','max-height':'none','white-space':'normal','overflow-wrap':'anywhere',overflow:'visible'}))btn.style.setProperty(k,v,'important');
  }
  function refreshSecondary(disconnect=false){
    if(secondaryTask){if(disconnect)return secondaryTask.then(()=>refreshSecondary(true));return secondaryTask}
    secondaryTask=refreshSecondaryInner(disconnect).finally(()=>{secondaryTask=null});return secondaryTask;
  }
  const statNumber=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
  function secondarySummary(){
    const mine=!!authUid&&secondaryUid===authUid,p=mine?(secondaryProfile||{}):{},pub=mine?secondaryPublicStats:null;
    return {slot:2,connected:secondaryUid===authUid&&!!p.open_id,linked:!!secondaryHandle(authUid,p),handle:String(secondaryHandle(authUid,p)||p.display_name||'Second TikTok'),followers:statNumber(p.follower_count)??statNumber(pub?.followers),following:statNumber(p.following_count)??statNumber(pub?.following),likes:statNumber(p.likes_count)??statNumber(pub?.likes),statsStatus:p.syncStatus?.stats||'unavailable',publicObservation:statNumber(p.follower_count)===null&&statNumber(pub?.followers)!==null,isLastKnown:!!pub?.isLastKnown,error:secondaryError,checkedAt:secondaryCheckedAt};
  }
  async function refreshSecondaryInner(disconnect){
    if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return {slot:2,connected:false,error:'Open your own Studio.'};
    secondaryBusy=true;secondaryError='';secondaryFlowMessage=disconnect?'Disconnecting second account…':'Checking second TikTok statistics…';secondaryPanel();
    let expected='';
    try{
      const token=await firebaseIdToken();expected=authUid;if(!token||!expected)throw Error('Sign in to BIG LWA.');
      if(secondaryUid!==expected){secondaryProfile=null;secondaryCheckedAt='';secondaryPublicStats=null;secondaryUid=expected}
      const response=await fetch(API+'/tiktok/session/account?slot=2',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(15000)});
      const result=await response.json().catch(()=>({}));if(authUid!==expected)throw Error('Account changed.');
      if(!response.ok)throw Error(result.error||'Second account lookup failed ('+response.status+').');
      if(result.slot!==2)throw Error('Second account binding could not be verified.');
      if(!result.connected){secondaryProfile=null;secondaryCheckedAt='';if(disconnect){secondaryPublicStats=null;return secondarySummary()}await lookupSecondaryStats(expected,{});secondaryFlowMessage=secondaryPublicStats?(secondaryPublicStats.isLastKnown?'Showing last saved public statistics.':'Public username statistics synced (not OAuth verified).'):secondaryLookupMessage||'Link a second public TikTok username to sync.';return secondarySummary()}
      if(!/^[A-Za-z0-9_-]{43}$/.test(result.session||''))throw Error('Second TikTok session is unavailable. Reconnect the second account.');
      const r=await fetch(API+'/tiktok/'+(disconnect?'disconnect':'profile'),{method:disconnect?'POST':'GET',headers:{Authorization:'Bearer '+result.session},cache:'no-store',signal:AbortSignal.timeout(20000)});
      const p=await r.json().catch(()=>({}));if(authUid!==expected)throw Error('Account changed.');
      if(!r.ok){if(r.status===401){secondaryProfile=null;secondaryCheckedAt='';secondaryPublicStats=null}throw Error(p.error||'Second account verification failed ('+r.status+').')}
      if(disconnect){secondaryProfile=null;secondaryCheckedAt='';secondaryPublicStats=null;secondaryFlowMessage='Second TikTok account disconnected. Primary account unchanged.';return secondarySummary()}
      if(!p.open_id)throw Error('Second TikTok did not return a verified account identity.');
      if(secondaryProfile?.open_id!==p.open_id)secondaryPublicStats=null;
      secondaryProfile=p;secondaryCheckedAt=new Date().toISOString();
      // Publish OAuth data immediately, then await a matched public observation
      // so manual sync does not report completion before the fallback returns.
      window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'));
      await lookupSecondaryStats(expected,p);
      if(authUid!==expected)throw Error('Account changed.');
      const summary=secondarySummary();
      secondaryFlowMessage=summary.followers!==null?(summary.isLastKnown?'Live source unavailable; showing last saved @'+summary.handle+' observation.':summary.publicObservation?'BIG LWA public statistics matched @'+summary.handle+' (public observation, not OAuth statistics).':'TikTok follower statistics retrieved.')+(summary.likes===null?' Likes not available from this source.':''):(secondaryLookupMessage||'Connected. BIG LWA could not find a current public observation. Retry Sync stats.');
      return summary;
    }catch(e){if(!expected||authUid===expected){secondaryError=e.message||'Second account could not be verified.';secondaryFlowMessage='Sync incomplete. Retry or reconnect if authorization has expired.';if(!disconnect&&expected&&secondaryHandle(expected,secondaryProfile)){await lookupSecondaryStats(expected,secondaryProfile||{});if(secondaryPublicStats?.uid===expected){secondaryError='';secondaryFlowMessage='Public statistics synced; TikTok login could not be refreshed.'}}}return secondarySummary()}
    finally{secondaryBusy=false;secondaryChecked=true;secondaryPanel();window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'))}
  }
  let secondaryLookupMessage='';
  async function lookupSecondaryStats(uid,p){
    secondaryLookupMessage='';
    if(statNumber(p.follower_count)!==null){secondaryPublicStats=null;return}
    const handle=secondaryHandle(uid,p);
    if(!handle){secondaryPublicStats=null;secondaryLookupMessage='Connected. TikTok basic login did not return a username. Link the second public @username below to use BIG LWA’s statistics grabber.';return}
    if(primaryPublicHandle().toLowerCase()===handle.toLowerCase()){secondaryPublicStats=null;secondaryLookupMessage='Second public profile matches the primary account. Choose a different username to avoid double-counting.';return}
    if(secondaryPublicStats?.handle?.toLowerCase()!==handle.toLowerCase())secondaryPublicStats=null;
    secondaryLookupMessage='BIG LWA could not retrieve a current matched public observation for @'+handle+'. Retry Sync stats.';
    try{
      const lookup=window.BigLWAExternalTiktok?.lookupPublic;
      if(!lookup)throw Error('Public statistics reader is loading; retry.');
      const sourceUserId=String(p.open_id||'');
      const data=await lookup({uid,handle,sourceUserId});
      if(authUid!==uid||secondaryUid!==uid||String(secondaryProfile?.open_id||'')!==sourceUserId||secondaryHandle(uid,secondaryProfile).toLowerCase()!==handle.toLowerCase())return;
      secondaryPublicStats={...data,verifiedFromProvider:false,publicSnapshot:true};
      secondaryPanel();window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'));
    }catch(e){secondaryLookupMessage=String(e?.message||secondaryLookupMessage).slice(0,190)}

  }
  async function syncStats(){
    if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own Studio to sync stats.');
    await Promise.allSettled([restore({statsOnly:true}),refreshSecondary()]);
    return {uid:authUid,primary:{slot:1,connected,handle:String(profile.username||profileFromLink(profile.profile_deep_link)||profile.display_name||'Primary TikTok'),followers:statNumber(profile.follower_count),following:statNumber(profile.following_count),likes:statNumber(profile.likes_count),statsStatus:profile.syncStatus?.stats||'unavailable',error:lastError},secondary:secondarySummary()};
  }
  function secondarySchedule(){const row=document.querySelector('#moduleWorkspace[data-module-key="orbit"] [data-orbit-row="tiktok"]');if(!row)return;if(secondaryUid!==authUid){secondaryProfile=null;secondaryCheckedAt='';secondaryPublicStats=null;secondaryChecked=false;secondaryError=''}if(!row.querySelector('.tiktok-secondary-slot')||row.querySelector('[data-orbit-tiktok-second]'))secondaryPanel();if(!secondaryChecked&&!secondaryBusy&&authUid)refreshSecondary()}
  document.addEventListener('biglwa:module-open',()=>setTimeout(secondarySchedule,100));document.addEventListener('biglwa:tiktok-status',()=>setTimeout(secondarySchedule,100));
  new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches?.('[data-orbit-row="tiktok"]')||n.querySelector?.('[data-orbit-row="tiktok"]')))))secondarySchedule()}).observe(document.documentElement,{childList:true,subtree:true});

  window.__biglwaTikTokOrbit={connect,restore,disconnect,render,publicVideo,renderTikTokFeedImporter,refreshSecondary,syncStats,
    get state(){return {connected,uid:authUid,profileCheckedAt,profile:connected?{...profile}:{},secondary:{connected:secondaryUid===authUid&&!!secondaryProfile,profile:secondaryUid===authUid&&secondaryProfile?{...secondaryProfile}:{},profileCheckedAt:secondaryCheckedAt,publicHandle:secondaryUid===authUid?secondaryHandle(authUid,secondaryProfile):'',publicStats:secondaryUid===authUid?secondaryPublicStats:null,error:secondaryError||secondaryFlowMessage},lastError,videoPermissionPending,videoLoadError,videoCount:videos.length,lastCollectiveSync}}};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
}());
