(()=>{
 'use strict';
 const q=(s,r=document)=>r.querySelector(s),uid=()=>window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'';
 const monthOf=date=>{if(date==null||date==='')return '';const d=new Date(date);return Number.isFinite(+d)?d.toISOString().slice(0,7):''};
 const dated=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():'';
 // A check timestamp is not a measurement timestamp for third-party cached data.
 function observedMonthRows(rows,month){
  return rows.map(row=>{
   const audience=dated(row.audienceObservedAt??row.lastCheckedAt),likes=dated(row.likesObservedAt??row.lastCheckedAt),tracker=dated(row.monthlyStatObservedAt),views=dated(row.monthlyViewsObservedAt??row.lastCheckedAt);
   const following=dated(row.followingObservedAt??row.audienceObservedAt??row.lastCheckedAt);
   const audienceOK=!!audience&&monthOf(audience)===month,followingOK=!!following&&monthOf(following)===month,likesOK=!!likes&&monthOf(likes)===month,trackerOK=!!tracker&&monthOf(tracker)===month,viewsOK=!!views&&monthOf(views)===month;
   return {...row,followers:audienceOK?row.followers:null,following:followingOK?row.following:null,likes:likesOK?row.likes:null,
    monthlyStat:trackerOK?row.monthlyStat:null,monthlyViews:viewsOK?row.monthlyViews:null,monthlyInteractions:viewsOK?row.monthlyInteractions:null,
    reach:row.reach?.month===month?row.reach:null,lastCheckedAt:[audienceOK?audience:'',followingOK?following:'',likesOK?likes:'',trackerOK?tracker:'',viewsOK?views:''].sort().at(-1)||'',audienceObservedAt:audience,followingObservedAt:following,likesObservedAt:likes,monthlyStatObservedAt:tracker,monthlyViewsObservedAt:views};
  }).filter(row=>[row.followers,row.following,row.likes,row.monthlyStat,row.monthlyViews,row.monthlyInteractions,row.reach?.value].some(v=>v!=null));
 }
 let overview=null,owner='',selected=monthOf(Date.now()),pending=false,lastSnapshot='',connectionAPI=null;
 const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
 const format=v=>v==null?'Not supplied':new Intl.NumberFormat().format(v);
 const fallbackMetric=(kind,value)=>{
   if(value==null||value===''||!Number.isFinite(Number(value))||Number(value)<0)return '—';
   const amount=Number(value),trim=v=>String(Math.round(v*10)/10).replace(/\.0$/,'');
   if(String(kind).toLowerCase()==='followers')return amount>=1e6?trim(amount/1e6)+'m+':format(amount);
   if(['reach','likes'].includes(String(kind).toLowerCase())){
     if(amount>=1e6)return trim(amount/1e6)+'m+';
     if(amount>=1000)return trim(amount/1000)+'k+';
   }
   return format(amount);
 };
 const metricFormat=(kind,value)=>typeof window.__biglwaFormatMetric==='function'
   ?window.__biglwaFormatMetric(kind,value):fallbackMetric(kind,value);
 const cleanHandle=value=>{
   const handle=String(value==null?'':value).trim().replace(/^@+/,'');
   if(!handle||/^-\d/.test(handle)||/^\d{6,}$/.test(handle)||handle.length>40||/\s/.test(handle))return '';
   return handle;
 };
 const RESERVED_HANDLES=/^(?:profile|people|pages|groups|share|watch|photo|photos|video|videos|reel|reels|story|stories|login|home|channel|user|@)$/i;
 const linkHandle=(link,host)=>{
   try{
     const url=new URL(String(link||''));
     if(host&&url.hostname.replace(/^www\./,'')!==host)return '';
     const segment=decodeURIComponent(url.pathname).split('/').filter(Boolean).pop()||'';
     const handle=cleanHandle(segment.replace(/^@/,''));
     if(!handle||RESERVED_HANDLES.test(handle)||/\.(?:php|html?|aspx?)$/i.test(handle))return '';
     return handle;
   }catch{return ''}
 };
 const displayHandle=record=>{
   if(!record||typeof record!=='object')return '';
   const direct=cleanHandle(record.username);
   if(direct)return direct;
   return linkHandle(record.link,'facebook.com')||linkHandle(record.link);
 };
 const cacheKey=accountUid=>'biglwaFollowerObservationsV2:'+accountUid;
 const matchesAccount=(row,old)=>!!old&&!!row&&row.id===old.id&&(row.accountKey&&old.accountKey?row.accountKey===old.accountKey:!!(row.accountKey&&old.handle&&String(old.handle)===row.accountKey||row.handle&&old.handle&&row.handle.toLowerCase()===String(old.handle).toLowerCase()));
 // Historical snapshots are scoped by BIG LWA owner AND exact TikTok identity.
 // A public username key can migrate to its verified OAuth ID, but two distinct
 // verified IDs never inherit each other's data even if a handle was recycled.
 function sameTikTokHistory(row,old){
  if(row?.id!=='tiktok'||old?.id!=='tiktok')return false;
  const a=String(row.handle||row.username||'').replace(/^@/,'').toLowerCase(),b=String(old.handle||'').replace(/^@/,'').toLowerCase();
  if(!a||!b)return false;
  if(a!==b){const key=String(row.sourceUserId||row.accountKey||'');return !!key&&!old.accountKey&&String(old.handle||'')===key;}
  const stable=(key,handle)=>{key=String(key||'');return key&&key.toLowerCase()!==handle&&!key.startsWith('tracker:')?key:''};
  const x=stable(row.sourceUserId||row.accountKey,a),y=stable(old.sourceUserId||old.accountKey,b);
  return !x||!y||x===y;
 }
 function recoverTikTokHistory(row,months){
  const saved=Object.values(months||{}).flatMap(m=>Array.isArray(m?.sources)?m.sources:[]).filter(old=>sameTikTokHistory(row,old));
  const result={...row};
  for(const [field,stamp] of [['followers','audienceObservedAt'],['following','followingObservedAt'],['likes','likesObservedAt'],['monthlyStat','monthlyStatObservedAt']]){
   const existingDate=dated(result[stamp]);
   const valid=saved.map(old=>({old,date:dated(old[stamp]||(field==='following'?old.audienceObservedAt:'')||(['followers','following','likes'].includes(field)?old.lastCheckedAt:''))})).filter(x=>number(x.old[field])!==null&&x.date&&Date.parse(x.date)<=Date.now()&&(field!=='monthlyStat'||monthOf(x.date)===monthOf(Date.now()))).sort((a,b)=>b.date.localeCompare(a.date));
   if(!valid.length)continue;
   const {old,date}=valid[0];
   if(number(result[field])!==null&&(!existingDate||existingDate>=date))continue;result[field]=number(old[field]);result[stamp]=date;
   if(field==='monthlyStat')result.monthlyStatLabel=old.monthlyStatLabel||'';
   result.isLastKnown=true;
  }
  if(result.isLastKnown&&!result.source)result.source='Last saved TikTok observation';
  if(result.isLastKnown)result.lastCheckedAt=[result.audienceObservedAt,result.followingObservedAt,result.likesObservedAt,result.monthlyStatObservedAt].filter(Boolean).sort().at(-1)||'';
  return result;
 }
 function previousCounts(accountUid){
   if(!accountUid)return {};
   try{const data=JSON.parse(localStorage.getItem(cacheKey(accountUid))||'{}');
     return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}
   catch{return {}}
 }
 function sources(){
  const accountUid=uid();if(!accountUid)return [];
  const activeOverview=overview?.uid===accountUid?overview:{connections:{},orbitConnectedProfiles:{}};
  const last=previousCounts(accountUid),updates={...last},rows=[];
  const ingest=(id,record,count,checkedAt,metric='followers',slot=1,externalOverride=null)=>{
    if(!record||!id)return;
    const handle=displayHandle(record);
    const username=cleanHandle(record.username);
    const sourceUserId=String(record.sourceUserId||'').trim();
    const accountKey=sourceUserId||username;
    const cacheId=slot===2?id+':2':id;
    const fresh=number(count),prev=last[cacheId];
    const external=slot===2?externalOverride:id==='tiktok'&&window.BigLWAExternalTiktok?.snapshot?.();
    const externalMine=!!external&&!external.trackerOnly&&external.uid===accountUid&&(!external.sourceUserId||!sourceUserId||external.sourceUserId===sourceUserId)&&(!username||!external.handle||username.toLowerCase()===String(external.handle).toLowerCase());
    const externalCount=externalMine?number(external.followers):null;
    const priorKey=prev?.accountKey||prev?.sourceUserId||'';
    const stableId=sourceUserId||'';
    const legacyKey=String(prev?.handle||'').toLowerCase();
    const sameStable=!!stableId&&(priorKey===stableId||(!priorKey&&legacyKey===stableId.toLowerCase()));
    const differsStable=!!stableId&&!!priorKey&&priorKey!==stableId;
    const sameHandle=!differsStable&&!!handle&&!!prev?.handle&&String(prev.handle).toLowerCase()===handle.toLowerCase();
    const sameAccount=!!prev&&(sameStable||sameHandle)&&!(id==='tiktok'&&handle&&prev.handle&&handle.toLowerCase()!==String(prev.handle).toLowerCase());
    const checked=String(checkedAt||record.countCheckedAt||'');
    const fallback=sameAccount?number(prev.followers):null;
    const recoveredByProvider=fresh===null&&externalCount!==null&&external?.verifiedFromProvider===true;
    const externalVerified=fresh===null&&!recoveredByProvider&&externalCount!==null;
    const value=fresh??externalCount??fallback;
    const observedAt=recoveredByProvider||externalVerified?dated(external.sourceObservedAt||(recoveredByProvider?external.checkedAt:'')):
      fresh!==null?dated(checked)||(sameAccount?dated(prev.observedAt):''):sameAccount?dated(prev.observedAt):'';
    if(fresh!==null||externalCount!==null)updates[cacheId]={followers:fresh??externalCount,handle,accountKey,sourceUserId,observedAt,metric,provenance:fresh!==null||recoveredByProvider?'provider':'external'};
    const providerLikes=record.verifiedFromProvider===false?null:number(record.stats?.likes??record.likes);
    const externalLikes=externalMine?number(external.likes):null;
    const receivedLikes=providerLikes??externalLikes??(id==='tiktok'&&sameAccount&&dated(prev.likesObservedAt)?number(prev.likes):null);
    const following=number(record.stats?.following??record.following??record.following_count)??(externalMine?number(external.following):null)??(sameAccount?number(prev.following):null);
    const likesDate=providerLikes!==null?dated(checked):externalLikes!==null?dated(external.likesObservedAt||external.sourceObservedAt||external.trackerObservedAt):sameAccount?dated(prev.likesObservedAt):'';
    const followingDate=number(record.stats?.following??record.following??record.following_count)!==null?dated(checked):externalMine&&number(external.following)!==null?dated(external.followingObservedAt||external.sourceObservedAt):sameAccount?dated(prev.followingObservedAt||prev.observedAt):'';
    if(id==='tiktok'&&(fresh!==null||externalCount!==null||following!==null||receivedLikes!==null))updates[cacheId]={...(sameAccount?prev:{}),...updates[cacheId],handle,accountKey,sourceUserId,following,likes:receivedLikes,likesObservedAt:likesDate,followingObservedAt:followingDate};
    const monthlyReach=record.stats?.monthlyReach??record.monthlyReach??record.reach??null;
    const monthlyViews=number(record.stats?.monthlyViews??record.monthlyViews);
    const monthlyInteractions=number(record.stats?.monthlyInteractions??record.monthlyInteractions);
    const trackerDate=externalMine?dated(external.trackerObservedAt):'';
    const monthlyStat=externalMine&&(!trackerDate||monthOf(trackerDate)===monthOf(Date.now()))?number(external.monthlyStat):null;
    const monthlyStatLabel=externalMine?String(external.monthlyStatLabel||''):'';
    rows.push({id,slot,followers:value,following,likes:receivedLikes,monthlyViews,monthlyInteractions,monthlyStat,monthlyStatLabel,
      lastCheckedAt:observedAt,audienceObservedAt:observedAt,likesObservedAt:likesDate,followingObservedAt:id==='tiktok'?followingDate:followingDate||observedAt,monthlyStatObservedAt:trackerDate,monthlyViewsObservedAt:dated(record.insightsCheckedAt||checked),reach:monthlyReach,
      handle,username,accountKey,sourceUserId,link:record.link||'',metric,
      displayName:id==='facebook'?String(record.name||record.displayName||'').trim().slice(0,75):'',
      isLastKnown:fresh===null&&externalCount===null&&fallback!==null||!!external?.isLastKnown||providerLikes===null&&externalLikes===null&&receivedLikes!==null,verified:(fresh!==null&&!!checked)||recoveredByProvider,
       externalVerified,source:externalVerified?(external.source||'External public source'):recoveredByProvider?'TikTok OAuth user.info.stats':null});
  };
  const merged={...(activeOverview.connections||{})};
  for(const [id,row]of Object.entries(activeOverview.orbitConnectedProfiles||{})){
    if(!Object.prototype.hasOwnProperty.call(merged,id))merged[id]=row;
  }
  for(const [id,row]of Object.entries(connectionAPI?.connections?.()||{})){
    merged[id]=row;
  }
  const linked=window.BigLWAOrbitAccountLinks?.get?.()||{};
  const tiktok=window.__biglwaTikTokOrbit?.state;
  const tikProfile=tiktok?.connected&&tiktok.uid===accountUid?tiktok.profile:null;
  const tikLink=String(linked.tiktok||'');
  const publicTiktok=window.BigLWAExternalTiktok?.snapshot?.();
  const publicHandle=publicTiktok?.uid===accountUid&&(merged.tiktok||tikProfile||tikLink)?cleanHandle(publicTiktok.handle):'';
  const tikHandle=cleanHandle(tikProfile?.username)||linkHandle(tikProfile?.profile_deep_link,'tiktok.com')||
    linkHandle(tikProfile?.link,'tiktok.com')||cleanHandle(merged.tiktok?.username)||linkHandle(tikLink,'tiktok.com')||
    linkHandle(merged.tiktok?.link,'tiktok.com')||(!publicTiktok?.trackerOnly?publicHandle:'');
  if(tikProfile||merged.tiktok||tikHandle&&tikLink){
    const prior=merged.tiktok||{};
    const switched=!!tikProfile?.open_id&&!!prior.sourceUserId&&String(tikProfile.open_id)!==String(prior.sourceUserId);
    const existing=switched?{}:prior;
    // The live OAuth profile is usable before its account record finishes saving, even with basic-only identity.
    const stats={...(existing.stats||{})};
    for(const [key,field] of [['followers','follower_count'],['following','following_count'],['likes','likes_count']]){
      const n=number(tikProfile?.[field]);if(n!==null)stats[key]=n;
    }
    merged.tiktok={...existing,...(tikProfile||{}),username:switched?(cleanHandle(tikProfile?.username)||linkHandle(tikProfile?.profile_deep_link,'tiktok.com')):tikHandle,stats,
      link:String(tikProfile?.profile_deep_link||tikProfile?.link||(switched?'':tikLink||existing.link)||''),
      sourceUserId:String(tikProfile?.open_id||existing.sourceUserId||''),
      countCheckedAt:number(tikProfile?.follower_count)!==null?(tiktok?.profileCheckedAt||existing.countCheckedAt||''):existing.countCheckedAt||''};
  }
  const personal=window.BigLWAFacebookPersonal?.get?.();
  const business=window.__biglwaFacebookOrbit?.state;
  const fbProfile=personal?.verifiedFromProvider?personal:
    business?.connected&&business.profile?{...business.profile,verifiedFromProvider:true}:null;
  if(fbProfile){
    const prior=merged.facebook||{};
    const switched=prior.sourceUserId&&fbProfile.sourceUserId&&prior.sourceUserId!==fbProfile.sourceUserId;
    const base=switched?{}:prior;
    merged.facebook={...base,...fbProfile,
      username:cleanHandle(fbProfile.username)||linkHandle(fbProfile.link,'facebook.com')||
        linkHandle(linked.facebook,'facebook.com')||'',
      link:fbProfile.link||linked.facebook||base.link||''};
  }
  const insta=window.__biglwaInstagramOrbit?.state;
  if(insta?.connected&&insta.uid===accountUid&&insta.profile){
    const profile=insta.profile,old=merged.instagram||{},prev=(profile.id&&old.sourceUserId&&String(profile.id)!==String(old.sourceUserId))||(profile.username&&old.username&&String(profile.username).toLowerCase()!==String(old.username).toLowerCase()&&!profile.id)?{}:old;
    merged.instagram={...prev,...profile,
      countCheckedAt:number(profile.followers_count)!==null?(insta.profileCheckedAt||prev.countCheckedAt||''):prev.countCheckedAt||'',insightsCheckedAt:insta.insightsCheckedAt||prev.insightsCheckedAt||'',
      sourceUserId:String(profile.id||prev.sourceUserId||''),
      username:cleanHandle(profile.username)||prev.username,
      stats:{...(prev.stats||{}),...(profile.stats||{}),
        followers:profile.followers_count??prev.stats?.followers}};
  }
  for(const [id,row]of Object.entries(merged)){
    if(row&&typeof row==='object')
      ingest(id,row,row.stats?.followers??row.followers,row.countCheckedAt||'');
  }
  // Slot two is independently verified by the OAuth client. Never inherit the
  // primary profile shortcut, tracker, or cached metrics. Same open_id is one account.
  const second=tiktok?.uid===accountUid&&(tiktok.secondary?.connected||tiktok.secondary?.publicHandle)?tiktok.secondary:null;
  const p2=second?.profile,secondId=String(p2?.open_id||'');
  if(second&&(secondId||second.publicHandle)&&(!secondId||!rows.some(row=>row.id==='tiktok'&&row.sourceUserId===secondId))){
    const handle=cleanHandle(p2.username)||linkHandle(p2.profile_deep_link,'tiktok.com')||cleanHandle(second.publicHandle);
    const pub=second.publicStats;
    const duplicate=!!handle&&rows.some(row=>row.id==='tiktok'&&String(row.username||row.handle||'').toLowerCase().replace(/^@/,'')===handle.toLowerCase());
    const matched=!duplicate&&pub?.uid===accountUid&&pub.sourceUserId===secondId&&!!handle&&String(pub.handle||'').toLowerCase()===handle.toLowerCase()?pub:null;
    if(!duplicate)ingest('tiktok',{username:handle,sourceUserId:secondId,link:p2.profile_deep_link||(handle?'https://www.tiktok.com/@'+handle:''),stats:{followers:number(p2.follower_count),following:number(p2.following_count),likes:number(p2.likes_count)},verifiedFromProvider:true},p2.follower_count,second.profileCheckedAt||'','followers',2,matched);
  }
  const google=window.__biglwaGoogleOrbit?.state;
  const channel=google?.connected?google.youtube:null;
  if(channel?.id && !rows.some(r=>r.id==='youtube')){
    const raw=channel.statistics?.hiddenSubscriberCount?null:channel.statistics?.subscriberCount;
    ingest('youtube',{username:channel.id,link:'https://www.youtube.com/channel/'+encodeURIComponent(channel.id)},
      raw,new Date().toISOString(),'subscribers');
  }
  const live=[
    ['snapchat',window.BigLWAOrbitOAuth?.get?.('snapchat')],
    ['tumblr',window.BigLWAOrbitOAuth?.get?.('tumblr')],
    ['x',window.BigLWAOrbitOAuth?.get?.('x')]
  ];
  for(const [id,row]of live){
    if(row?.verifiedFromProvider&&!rows.some(s=>s.id===id))
      ingest(id,row,row.followers,row.lastVerifiedAt?new Date(row.lastVerifiedAt).toISOString():'');
  }
  if(JSON.stringify(last)!==JSON.stringify(updates)){
    try{localStorage.setItem(cacheKey(accountUid),JSON.stringify(updates))}catch{}
  }
  return rows.map(row=>row.id==='tiktok'?recoverTikTokHistory(row,activeOverview.analyticsMonths):row);
 }
 function summarize(rows,month){
  const followerRows=rows.filter(s=>s.followers!=null);
  const likeRows=rows.filter(s=>s.likes!=null);
  const followingRows=rows.filter(s=>s.following!=null);
  const reachValue=source=>{
   if(source.reach?.month===month&&source.reach?.metric==='reach'&&number(source.reach?.value)!=null)return Number(source.reach.value);
   const views=number(source.monthlyViews);if(views!=null)return views;
   return /reach|views/i.test(source.monthlyStatLabel||'')?number(source.monthlyStat):null;
  };
  const reachRows=rows.filter(source=>reachValue(source)!=null);
  return {following:followingRows.length?followingRows.reduce((n,s)=>n+s.following,0):null,likes:likeRows.length?likeRows.reduce((n,s)=>n+s.likes,0):null,followers:followerRows.length?followerRows.reduce((n,s)=>n+s.followers,0):null,reach:reachRows.length?reachRows.reduce((n,s)=>n+reachValue(s),0):null,coverage:followerRows.length,reachCoverage:reachRows.length};
 }
 let manualTask=null,manualOwner='',manualReport='',manualRows=[];
 function paintSyncControls(){
  const own=!!uid()&&!document.documentElement.classList.contains('biglwa-preview-mode')&&!window.__biglwaPublicStorageView;
  for(const button of document.querySelectorAll('[data-scoreboard-sync]')){button.hidden=!own;button.disabled=!own||!!manualTask;button.setAttribute('aria-busy',String(!!manualTask));}
  const dialog=q('#biglwaScoreSyncDialog');if(!dialog?.open)return;
  if(dialog.dataset.owner!==uid()||!own){dialog.close();dialog.remove();return;}
  q('[data-sync-status]',dialog).textContent=manualTask?'Refreshing connected accounts…':(manualOwner===uid()?manualReport:'')||'Latest available counts. Use Sync now to request new observations.';
  const list=q('[data-sync-rows]',dialog);list.replaceChildren();
  const rows=window.__biglwaProfileMetrics?.uid===uid()?window.__biglwaProfileMetrics.sources||[]:[];
  for(const row of rows){const entry=document.createElement('div');entry.className='score-sync-row';const title=document.createElement('strong'),counts=document.createElement('span');title.textContent=row.id.charAt(0).toUpperCase()+row.id.slice(1)+(row.slot===2?' · second account':'')+(row.handle?' · @'+row.handle:'');counts.textContent='Followers: '+format(row.followers)+' · Following: '+format(row.following)+' · Likes: '+format(row.likes)+(row.isLastKnown?' · last known':row.externalVerified?' · public observation':'');entry.append(title,counts);list.append(entry);}
  for(const result of manualOwner===uid()?manualRows:[]){const entry=document.createElement('p');entry.className='score-sync-result';entry.textContent='TikTok '+(result.slot===2?'second':'primary')+' · '+result.handle+': '+(result.error?result.error:!result.connected&&!result.linked?'Not linked':result.followers===null?(()=>{const row=rows.find(r=>r.id==='tiktok'&&r.slot===result.slot&&String(r.handle||'').toLowerCase()===String(result.handle||'').toLowerCase());return row?.followers!=null?'Live source unavailable; using saved '+format(row.followers)+' followers.':'Public source returned no counts; no saved follower observation yet.'})():(result.publicObservation?'Matched public follower observation: ':'Provider followers: ')+format(result.followers)+(result.likes===null?' · likes not supplied.':''));list.append(entry);}
  if(!list.children.length)list.textContent='No connected source observations yet.';
  q('[data-sync-retry]',dialog).disabled=!!manualTask;
 }
 function openSyncDialog(){
  if(!uid()||document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
  let dialog=q('#biglwaScoreSyncDialog');
  if(dialog&&dialog.dataset.owner!==uid()){dialog.remove();dialog=null}
  if(!dialog){dialog=document.createElement('dialog');dialog.id='biglwaScoreSyncDialog';dialog.className='biglwa-dialog';dialog.dataset.owner=uid();dialog.setAttribute('aria-labelledby','biglwaScoreSyncTitle');dialog.innerHTML='<div class="score-sync-head"><h2 id="biglwaScoreSyncTitle">Real Rankings · Sync</h2><button type="button" data-sync-close aria-label="Close sync">×</button></div><p data-sync-status role="status" aria-live="polite"></p><div data-sync-rows></div><div class="score-sync-actions"><button type="button" data-sync-retry>Sync now</button><button type="button" data-sync-orbit>Manage accounts in Orbit</button></div><small>Unavailable data is not zero. Provider permissions and public observations determine what can be counted.</small>';document.body.append(dialog);q('[data-sync-close]',dialog).onclick=()=>dialog.close();q('[data-sync-retry]',dialog).onclick=manualSync;q('[data-sync-orbit]',dialog).onclick=()=>{dialog.close();window.openBIGLWAModule?.('orbit')}}
  if(!dialog.open)dialog.showModal();paintSyncControls();void manualSync();
 }
 function manualSync(){
  if(manualTask)return manualTask;
  const expected=uid();if(!expected||document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return Promise.resolve();
  manualOwner=expected;manualReport='';manualRows=[];
  manualTask=(async()=>{
   const orbit=window.__biglwaTikTokOrbit;
   const connections=window.__biglwaConnections;
   const jobs=[orbit?.syncStats?orbit.syncStats():Promise.reject(Error('TikTok client not loaded.')),connections?.refresh?connections.refresh(expected):Promise.resolve()];
   const results=await Promise.allSettled(jobs);
   if(uid()!==expected)return;
   const result=results[0].status==='fulfilled'?results[0].value:null;
   let external=null;
   try{external=await window.BigLWAExternalTiktok?.refreshStats?.()}catch{}
   if(uid()!==expected)return;
   if(result?.uid===expected){
    const primary={...result.primary},snap=external?.snapshot;
    if(primary.followers==null&&snap?.uid===expected&&snap.sourceUserId===String(orbit.state.profile?.open_id||'')){primary.followers=number(snap.followers);primary.publicObservation=!snap.verifiedFromProvider;}
    manualRows=[primary,result.secondary].filter(Boolean);
   }
   await refresh();if(uid()!==expected)return;
   const partial=results.some(x=>x.status==='rejected')||manualRows.some(x=>(x.connected||x.linked)&&(x.followers===null||x.error))||manualRows.some(x=>x.error);
   manualReport=(partial?'Sync finished with missing or unavailable data.':'Refresh finished; latest available metrics are shown.')+' '+new Date().toLocaleTimeString()+'.';
  })().catch(e=>{if(uid()===expected)manualReport='Sync unavailable: '+String(e.message||e)}).finally(()=>{manualTask=null;if(uid()!==manualOwner){manualRows=[];manualReport=''}paintSyncControls()});
  paintSyncControls();return manualTask;
 }
 function publishProfileMetrics(){
  if(document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
  const accountUid=uid(),known=!!accountUid;
  const currentMonth=monthOf(Date.now());
  const rows=known?sources():[];
  const saved=overview?.uid===accountUid?overview.analyticsMonths?.[currentMonth]:null;
  // sources() already recovers the last dated observation for each linked username.
  const current=summarize(rows,currentMonth);
  const matchedSaved=(saved?.sources||[]).filter(old=>rows.some(row=>row.id==='tiktok'?sameTikTokHistory(row,old):matchesAccount(row,old)));
  const savedSummary=matchedSaved.length?summarize(matchedSaved,currentMonth):{likes:null,reach:null};
  const followers=current.followers;
  window.__biglwaProfileMetrics={
    uid:accountUid,
    followers,
    following:current.following,
    followersDisplay:metricFormat('followers',followers),
    followerCoverage:current.coverage,followerSourceCount:rows.length,
    followersIncomplete:current.coverage<rows.length,
    likes:current.likes??savedSummary.likes,
    reach:current.reach??savedSummary.reach,
    reachMonth:currentMonth,
    likesSource:current.likes!==null?'connected providers':savedSummary.likes!==null?'last saved observation':'unavailable',
    reachSource:current.reach!==null?'connected providers':savedSummary.reach!==null?'last saved observation':'unavailable',
    sources:rows,
    connections:overview?.uid===accountUid&&overview.peopleConnections?Object.keys(overview.peopleConnections).length:null
  };
  window.dispatchEvent(new Event('biglwa:profile-metrics'));
 }
 let publicPublishAt=0,publicPending=false,publicSignature='';
 async function sharePublicMetrics(){
   const now=Date.now(),metrics=window.__biglwaProfileMetrics,who=uid();
   if(publicPending||now-publicPublishAt<120000||!who||metrics?.uid!==who||
     document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return;
   const name=String(window.__biglwaIdentity?.username||'').toLowerCase().trim();
   if(!/^[a-z0-9._-]{5,24}$/.test(name))return;
   const snapshot={
     followers:number(metrics.followers),likes:number(metrics.likes),reach:number(metrics.reach),
     connections:number(metrics.connections),
     realRank:typeof overview?.realRank==='string'?overview.realRank.slice(0,48):'Chopped',
     observedAt:new Date().toISOString()
   };
   const signature=JSON.stringify({...snapshot,observedAt:''});
   if(signature===publicSignature)return;
   publicPending=true;publicPublishAt=now;
   try{
     const [{getApps},{getAuth},{getFirestore,doc,getDoc,setDoc,deleteField,serverTimestamp}]=await Promise.all([
       import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),
       import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),
       import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')
     ]);
     const app=getApps()[0],user=app&&getAuth(app).currentUser;
     if(!user||user.uid!==who)return;
     const db=getFirestore(app);
     const owner=await getDoc(doc(db,'users',who));
     const ref=doc(db,'usernames',name),profile=await getDoc(ref);
     if(!profile.exists()||profile.data()?.uid!==who)return;
     if(owner.data()?.accountVisibility==='private'){
      if(publicSignature==='private:'+name)return;
      await setDoc(ref,{publicStats:deleteField(),updatedAt:serverTimestamp()},{merge:true});
      publicSignature='private:'+name;
      return;
     }
     await setDoc(ref,{publicStats:snapshot,updatedAt:serverTimestamp()},{merge:true});
     publicSignature=signature;
   }catch(error){console.info('Public aggregate stats mirror deferred:',error?.message||error)}
   finally{publicPending=false}
 }
 function render(){
  publishProfileMetrics();
  if(!document.documentElement.classList.contains('biglwa-preview-mode'))void sharePublicMetrics();
  const rank=q('#studioApp .profile-card .real-rank')||q('#skeletonRankMount .real-rank');if(rank){const label=typeof overview?.realRank==='string'?overview.realRank:'Chopped';const strong=q('strong',rank);if(strong&&strong.textContent!==label)strong.textContent=label;rank.setAttribute('aria-label','Real Rank: '+label);}
  paintSyncControls();
  const host=q('#skeletonAnalytics');if(!host)return;
  if(!q('.skeleton-analytics-grid',host)){
   host.innerHTML='<label>Account analytics <select aria-label="Analytics month"></select></label><button type="button" data-scoreboard-sync class="skeleton-stats-sync">↻ Sync now</button><div class="skeleton-analytics-grid"><div><strong data-metric="accounts">—</strong>Synced accounts</div><div><strong data-metric="followers">—</strong>Followers · snapshot</div><div><strong data-metric="likes">—</strong>Likes received · snapshot</div><div><strong data-metric="reach">—</strong>Monthly reach</div><div><strong data-metric="people">—</strong>Accepted connections</div></div><p class="analytics-coverage"></p><section class="skeleton-provider-breakdown" aria-label="Audience by connected platform"><h3>By connected app</h3><div class="analytics-sources"></div></section><p class="analytics-status" role="status"></p>';
   q('[data-scoreboard-sync]',host).onclick=openSyncDialog;
   const select=q('select',host);for(let i=0;i<12;i++){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const o=document.createElement('option');o.value=monthOf(d);o.textContent=d.toLocaleDateString(undefined,{month:'short',year:'numeric'});select.append(o)}select.value=selected;select.onchange=()=>{selected=select.value;render()};
  }
  const current=selected===monthOf(Date.now()),saved=overview?.analyticsMonths?.[selected];
  const historical=window.BigLWAExternalTiktok?.historicalObservation?.();
  const legacyRows=(saved?.sources||[]).map(row=>{
   // A legacy November copy of the exact October tracker is not evidence of a November reading.
   if(row.id==='tiktok'&&historical&&String(row.handle||'').toLowerCase()===historical.handle.toLowerCase()&&!row.audienceObservedAt&&row.followers===historical.followers&&row.likes===historical.likes&&monthOf(historical.audienceObservedAt)!==selected)return {...row,audienceObservedAt:historical.audienceObservedAt,likesObservedAt:historical.likesObservedAt,monthlyStatObservedAt:historical.monthlyStatObservedAt};
   return row;
  });
  const archived=observedMonthRows(legacyRows,selected);
  if(historical&&monthOf(historical.audienceObservedAt)===selected&&!archived.some(row=>row.id==='tiktok'&&String(row.handle||'').toLowerCase()===historical.handle.toLowerCase()))archived.push(historical);
  const rows=current?(window.__biglwaProfileMetrics?.uid===uid()?window.__biglwaProfileMetrics.sources:sources()):archived,stats=summarize(rows,selected);
  const known=!!overview&&owner===uid();
  const values={accounts:known&&(current||saved)?rows.length:null,followers:stats.followers,likes:stats.likes,reach:stats.reach,people:known?(current?(overview.peopleConnections?Object.keys(overview.peopleConnections).length:null):saved?.connections??null):null};
  const metricKinds={accounts:'count',followers:'followers',likes:'likes',reach:'reach',people:'count'};
  for(const [key,value]of Object.entries(values)){const node=q('[data-metric="'+key+'"]',host);const text=value==null?'Not supplied':metricFormat(metricKinds[key],value);if(node.textContent!==text)node.textContent=text}
  const coverage=q('.analytics-coverage',host);coverage.textContent=stats.coverage+' of '+rows.length+' connected sources have reported audience counts (provider or externally sourced). Likes are cumulative provider counts. Reach uses reported monthly reach or available monthly views. Tracker likes are shown separately. Other sources are unavailable, not zero.';
  const list=q('.analytics-sources',host);
  const signature=JSON.stringify(rows.map(r=>[r.id,r.slot,r.handle,r.displayName,r.followers,r.following,r.likes,r.monthlyViews,r.monthlyInteractions,r.monthlyStat,r.monthlyStatLabel,r.reach,r.lastCheckedAt]));
  if(list.dataset.snapshot!==signature){
    list.dataset.snapshot=signature;list.replaceChildren();
    for(const row of rows){
      const entry=document.createElement('div');entry.className='skeleton-provider-stat';
      const icon=document.createElement('img');
      if(/^(instagram|tiktok|pinterest|x|tumblr|youtube|facebook|snapchat)$/.test(row.id)){
        icon.src='/assets/orbit-icons/'+row.id+'.svg';icon.alt='';icon.loading='lazy';icon.width=23;icon.height=23;
      }else{icon.alt='';icon.style.display='none'}
      const copy=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');
      title.textContent=row.id.charAt(0).toUpperCase()+row.id.slice(1)+(row.slot===2?' · second account':'')+(row.handle?' · @'+row.handle:row.displayName?' · '+row.displayName:'');
      const segments=[metricFormat('followers',row.followers)+' '+(row.metric||'followers')];
      if(row.likes!=null)segments.push(metricFormat('likes',row.likes)+' likes');
      if(number(row.monthlyViews)!=null)segments.push(metricFormat('reach',row.monthlyViews)+' monthly views'+(row.id==='instagram'?' · Meta':' · reach'));
      if(number(row.monthlyInteractions)!=null)segments.push(metricFormat('count',row.monthlyInteractions)+' month-to-date interactions');
      if(number(row.monthlyStat)!=null){
        const label=/avg\s*likes/i.test(String(row.monthlyStatLabel||''))?'TikTok avg likes/mo':
          (String(row.monthlyStatLabel||'').trim()||'monthly tracker stat');
        segments.push(metricFormat('reach',row.monthlyStat)+' '+label);
      }
      if(row.reach?.month===selected&&row.reach.metric==='reach'&&number(row.reach.value)!=null)segments.push(metricFormat('reach',row.reach.value)+' reported reach');
      if(row.audienceObservedAt&&row.followers!=null)segments.push('followers observed '+new Date(row.audienceObservedAt).toLocaleDateString());
      meta.textContent=segments.join(' · ')+(row.lastCheckedAt?' · observed '+new Date(row.lastCheckedAt).toLocaleDateString():' · observation date unavailable')+(row.isLastKnown||row.lastCheckedAt&&monthOf(row.lastCheckedAt)!==monthOf(Date.now())&&current?' · last known':'');
      copy.append(title,meta);entry.append(icon,copy);list.append(entry);
    }
    if(!rows.length)list.textContent='Connect an account in Orbit to show verified social statistics.';
  }
  q('.analytics-status',host).textContent=!uid()?'Sign in to see your private analytics.':!known?'Account data has not loaded yet.':!current&&!rows.length?'No dated observation available for this month.':saved?.observedAt?'History last saved: '+new Date(saved.observedAt).toLocaleString():'Latest available provider data; missing data is not zero.';
 }
 async function refresh(){
  attachSearch();
  const api=window.__biglwaConnections;if(api&&connectionAPI!==api){connectionAPI=api;api.onConnectionsChange(()=>{refresh()})}
  if(owner!==uid()){owner=uid();overview=null;lastSnapshot=''}
  // Paint available live provider metrics before any network read.
  publishProfileMetrics();
  if(owner&&!pending&&window.BigLWAUserDirectory?.getAccountOverview){pending=true;const expected=owner;try{const data=await window.BigLWAUserDirectory.getAccountOverview();if(uid()===expected&&data.uid===expected)overview=data}catch{}finally{pending=false}}
  render();await saveObservation();
 }
 let savingHistory=false,historyAgain=false;const historySignatures=new Map();
 async function saveObservation(){
  if(!overview||overview.uid!==uid()||!window.BigLWAUserDirectory?.recordAnalyticsMonth)return;
  if(savingHistory){historyAgain=true;return}savingHistory=true;
  const expected=uid(),month=monthOf(Date.now());
  try{
   const live=sources(),historical=window.BigLWAExternalTiktok?.historicalObservation?.();
   const candidates=[...live,...(historical?[historical]:[])];
   const months=new Set([month,...candidates.flatMap(row=>[row.audienceObservedAt,row.followingObservedAt,row.likesObservedAt,row.monthlyStatObservedAt,row.monthlyViewsObservedAt,row.reach?.month]).map(v=>/^\d{4}-\d{2}$/.test(v||'')?v:monthOf(v)).filter(v=>v&&v<=month)]);
   for(const key of months){
    if(uid()!==expected||overview?.uid!==expected)break;
    const rows=observedMonthRows(candidates,key);
    // Let the transactional writer merge metric-by-metric. A newer follower
    // count must not discard a separately dated likes or reach observation.
    if(!rows.length&&key!==month)continue;
    const snapshot={sources:rows,connections:key===month&&overview.peopleConnections?Object.keys(overview.peopleConnections).length:null};
    const prior=overview.analyticsMonths?.[key];
    const same=prior&&rows.every(row=>prior.sources?.some(old=>old.id===row.id&&old.accountKey===row.accountKey&&['followers','following','likes','monthlyViews','monthlyInteractions','monthlyStat','audienceObservedAt','followingObservedAt','likesObservedAt','monthlyStatObservedAt','monthlyViewsObservedAt'].every(k=>(old[k]??null)===(row[k]??null))&&JSON.stringify(old.reach||null)===JSON.stringify(row.reach||null)))&&(snapshot.connections===null||snapshot.connections===prior.connections);
    const signature=JSON.stringify(snapshot),signatureKey=expected+':'+key;
    if(same||historySignatures.get(signatureKey)===signature||(!rows.length&&snapshot.connections===null))continue;
    const saved=await window.BigLWAUserDirectory.recordAnalyticsMonth(key,snapshot);
    if(uid()===expected&&overview?.uid===expected){historySignatures.set(signatureKey,signature);overview.analyticsMonths[key]=saved;render()}
   }
  }catch{const status=q('#skeletonAnalytics .analytics-status');if(status)status.textContent='Current data shown; monthly observation could not be saved.'}
  finally{savingHistory=false;if(historyAgain){historyAgain=false;void saveObservation()}}
 }
 function attachSearch(){
  const mounts=[q('#studioApp #connect'),q('#studioApp #moduleWorkspace[data-module-key="connect"]')].filter(Boolean);
  for(const mount of mounts){
   if(q('.connect-user-search',mount))continue;
   q('.connect-people',mount)?.remove();
   const box=document.createElement('form');box.className='connect-user-search';box.setAttribute('role','search');box.innerHTML='<input type="search" placeholder="Find user" aria-label="Find user" autocomplete="off"><div class="connect-user-results" aria-live="polite"></div>';
   const header=q('.card-head,.module-heading',mount);if(header)header.after(box);else mount.prepend(box);
   let timer,sequence=0;const input=q('input',box),list=q('.connect-user-results',box);
   async function search(){const term=input.value.trim(),request=++sequence;list.replaceChildren();if(term.length<2)return;list.textContent='Searching…';try{const api=window.BigLWAUserDirectory;if(!api?.searchUsers)throw Error('User search is loading. Try again.');const found=await api.searchUsers(term);if(request!==sequence||input.value.trim()!==term||!box.isConnected)return;list.replaceChildren();if(!found.length){list.textContent='No matching users.';return}for(const person of found){const row=document.createElement('div'),link=document.createElement('a'),button=document.createElement('button');link.href='/'+encodeURIComponent(person.username);link.textContent=person.name?person.name+' · @'+person.username:'@'+person.username;button.type='button';const added=Object.values(overview?.peopleConnections||{}).some(p=>p.username===person.username);const pending=overview?.friendRequests?.outgoing?.some(p=>p.username===person.username),received=overview?.friendRequests?.incoming?.some(p=>p.username===person.username);button.textContent=added?'Connected':pending?'Requested':received?'Respond in Connect':'Connect';button.disabled=added||pending||received;button.onclick=async()=>{button.disabled=true;try{const data=await api.addPerson(person.username);if(data.uid!==uid())return;overview=data;owner=data.uid;button.textContent=data.requestStatus==='accepted'?'Connected':data.requestStatus==='incoming'?'Respond in Connect':'Requested';render();saveObservation();window.BigLWASocial?.refresh?.()}catch(error){button.disabled=false;button.textContent='Connect';let notice=q('.connect-search-status',box);if(!notice){notice=document.createElement('p');notice.className='connect-search-status';notice.role='status';box.append(notice)}notice.textContent=error.message}};row.append(link,button);list.append(row)}}catch(error){if(request===sequence)list.textContent=error.message}}
   input.addEventListener('input',()=>{clearTimeout(timer);sequence++;timer=setTimeout(search,250)});box.onsubmit=event=>{event.preventDefault();clearTimeout(timer);search()};
  }
 }
 window.BigLWAAccountInsights={refresh,summarize,openSyncDialog,manualSync,lastTikTokObservation:(account)=>{if(!account?.uid||account.uid!==uid()||overview?.uid!==account.uid)return null;const row=recoverTikTokHistory({id:'tiktok',handle:account.handle,sourceUserId:account.sourceUserId,accountKey:account.sourceUserId||account.handle},overview.analyticsMonths);return row.isLastKnown?row:null}};
 window.addEventListener('biglwa:external-stats-updated',()=>{publicPublishAt=0});
 window.addEventListener('biglwa:instagram-restored',refresh);
 for(const event of ['biglwa:identity-updated','biglwa:user-directory-ready','biglwa:session-verified','biglwa:external-stats-updated'])window.addEventListener(event,refresh);
 document.addEventListener('biglwa:tiktok-status',refresh);
 window.addEventListener('online',refresh);
 window.addEventListener('biglwa:orbit-links-synced',refresh);
 let rosterSignature='';window.addEventListener('biglwa:social-roster-updated',()=>{const key=uid()+':'+JSON.stringify((window.BigLWASocial?.people||[]).map(p=>p.uid).sort());if(key===rosterSignature)return;rosterSignature=key;publicPublishAt=0;refresh()});
 document.addEventListener('biglwa:module-open',refresh);document.addEventListener('biglwa:new-orbit-status',refresh);document.addEventListener('biglwa:google-state',refresh);document.addEventListener('biglwa:facebook-personal-status',refresh);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();
 setTimeout(refresh,1200);
})();
