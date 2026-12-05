/* BIG LWA TikTok follower metrics.
 * Prefer OAuth user.info.stats; when unavailable, use a public username-matched
 * observation, explicitly marked as external and potentially stale.
 * The external snapshot does not establish account ownership.
 */
(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const PUBLIC='https://biglwa-public-tiktok-snapshots.leianmulatre-284.workers.dev';
/* The public snapshot adapter exposes followers only. The owner-approved tracker
   summary supplies cumulative likes and the monthly statistic that counts toward
   Reach on the profile, without claiming provider authorization. */
const TRACKER='/assets/tiktok/tracker-summary.json?v=20261028-1';
const VALID=/^[a-zA-Z0-9._]{2,40}$/;
const numeric=v=>v===null||v===undefined||v===''?null:Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
const reachText=v=>typeof window.__biglwaFormatMetric==='function'?window.__biglwaFormatMetric('reach',v):Number(v).toLocaleString();
let lastMessage='',busy=false,publicSnapshot=null,lastAttempt='',lastAttemptAt=0,lastState='',trackerSummary=null,trackerRequested=false,trackerLoadedAt=0;
const current=()=>{
 const uid=String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
 const state=window.__biglwaTikTokOrbit?.state;
 if(!uid||state?.uid!==uid)return null;
 let oauth=String(state.profile?.username||'').replace(/^@/,'').trim();
 if(!oauth)try{const url=new URL(String(state.profile?.profile_deep_link||''));if(url.protocol==='https:'&&['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(url.hostname)&&!url.port)oauth=decodeURIComponent(url.pathname).match(/^\/@([a-zA-Z0-9._]{2,40})\/?$/)?.[1]||''}catch{}
 let linked='';
 try{
  const url=new URL(String(window.BigLWAOrbitAccountLinks?.get?.()?.tiktok||''));
  if(url.protocol==='https:'&&['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(url.hostname)&&!url.port){
   linked=decodeURIComponent(url.pathname).match(/^\/@([a-zA-Z0-9._]{2,40})\/?$/)?.[1]||'';
  }
 }catch{}
 // The OAuth identity is authoritative. A different manually saved shortcut is never a reason to discard authenticated counts.
 const mismatch=!!(oauth&&linked&&oauth.toLowerCase()!==linked.toLowerCase());
 const prior=window.__biglwaConnections?.connections?.()?.tiktok;
 const same=!!state.profile?.open_id&&state.profile.open_id===prior?.sourceUserId;
 const savedHandle=same?String(prior.username||'').replace(/^@/,'').trim():'';
 const ownerTracker=trackerSummary&&String(trackerSummary.ownerUid||'')===uid?String(trackerSummary.handle||''):'';
 // A stable saved provider identity outranks a manually edited shortcut. The owner-specific tracker is only a historical observation, never an OAuth identity.
 const handle=oauth||savedHandle||linked||(state.connected?ownerTracker:'');
 if(!state.connected&&!linked)return null;
 return {uid,profileCheckedAt:state.profileCheckedAt||'',handle:VALID.test(handle)?handle:'',profile:state.profile||{},sourceUserId:String(state.profile?.open_id||''),matchedToOAuth:!!oauth,linked,mismatch,trackerOnly:!oauth&&!savedHandle&&!linked&&!!ownerTracker};
};
const trackerFor=account=>{
 if(!trackerSummary||!account?.handle)return null;
 if(String(trackerSummary.ownerUid||'')&&String(trackerSummary.ownerUid)!==account.uid)return null;
 return String(trackerSummary.handle||'').toLowerCase()===String(account.handle).toLowerCase()?trackerSummary:null;
};
const withTracker=account=>{
 const data=trackerFor(account);if(!data)return {};
 const extra={};
 const likes=numeric(data.totalLikes??data.likes);
 const monthlyStat=numeric(data.monthlyStat??data.monthlyViews);
 if(likes!==null){extra.likes=likes;extra.likesObservedAt=String(data.observedAt||'');}
 if(monthlyStat!==null){extra.monthlyStat=monthlyStat;extra.monthlyStatLabel=String(data.monthlyStatLabel||(data.monthlyStat!=null?'TikTok avg likes/mo':'Monthly views'));}
 if(data.observedAt)extra.trackerObservedAt=String(data.observedAt);
 if(data.source)extra.trackerSource=String(data.source);
 return extra;
};
const source=()=>{
 const account=current();if(!account)return null;
 const tracker=withTracker(account),n=numeric(account.profile.follower_count);
 if(n!==null)return {...tracker,uid:account.uid,handle:account.handle,sourceUserId:account.sourceUserId,followers:n,
  following:numeric(account.profile.following_count),likes:numeric(account.profile.likes_count)??tracker.likes??null,likesObservedAt:numeric(account.profile.likes_count)!==null?account.profileCheckedAt:tracker.likesObservedAt||'',
  videoCount:numeric(account.profile.video_count),source:'TikTok authorized user.info.stats',
  verifiedFromProvider:true,checkedAt:account.profileCheckedAt,sourceObservedAt:account.profileCheckedAt};
 const pub=publicSnapshot;
 if(pub&&pub.uid===account.uid&&pub.sourceUserId===account.sourceUserId&&pub.handle.toLowerCase()===account.handle.toLowerCase()&&numeric(pub.followers)!==null)
  return {...pub,...tracker,sourceUserId:account.sourceUserId,following:numeric(account.profile.following_count)??pub.following,likes:numeric(account.profile.likes_count)??pub.likes??tracker.likes??null,likesObservedAt:numeric(account.profile.likes_count)!==null?account.profileCheckedAt:pub.likes!=null?pub.sourceObservedAt:tracker.likesObservedAt||'',verifiedFromProvider:false,publicSnapshot:true};
 // A previously recorded owner-specific snapshot remains useful if the live public lookup fails.
 const saved=trackerFor(account);
 if(saved&&String(saved.ownerUid||'')===account.uid&&numeric(saved.followers)!==null)return {...tracker,uid:account.uid,handle:account.handle,sourceUserId:account.trackerOnly?'':account.sourceUserId,trackerOnly:account.trackerOnly,followers:numeric(saved.followers),following:numeric(account.profile.following_count)??numeric(saved.following),likes:numeric(account.profile.likes_count)??tracker.likes??null,videoCount:numeric(saved.videos),source:'Last saved public tracker observation',isLastKnown:true,sourceObservedAt:String(saved.observedAt||''),checkedAt:String(saved.observedAt||''),verifiedFromProvider:false,publicSnapshot:true};
 return null;
};
async function loadTracker(force=false){
 if(trackerRequested||(!force&&trackerSummary&&Date.now()-trackerLoadedAt<3600000))return trackerSummary;
 trackerRequested=true;
 try{
  const response=await fetch(TRACKER,{method:'GET',credentials:'omit',cache:'no-store'});
  if(!response.ok)return null;
  const data=await response.json();
  if(!data||!VALID.test(String(data.handle||'')))return null;
  trackerSummary=data;trackerLoadedAt=Date.now();
  paint();
  window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'));
  return trackerSummary;
 }catch{return null}finally{trackerRequested=false}
}
function paint(){
 const row=$('#moduleWorkspace[data-module-key="orbit"] [data-orbit-row="tiktok"]');
 if(!row)return;
 const actions=$('.module-actions',row);if(!actions)return;
 let button=$('[data-tiktok-lookup]',actions);
 if(!button){
  button=document.createElement('button');button.type='button';button.className='module-action ghost';
  button.dataset.tiktokLookup='1';button.textContent='Refresh stats';
  button.addEventListener('click',()=>refresh(true));
  actions.append(button);
 }
 button.disabled=busy;
 button.textContent=busy?'Checking TikTok…':'Refresh stats';
 let help=$('[data-tiktok-lookup-status]',row);
 if(!help){
  help=document.createElement('small');help.dataset.tiktokLookupStatus='1';
  help.style.cssText='display:block;grid-column:1/-1;padding:2px 10px;color:#725365;font:500 10px/1.4 system-ui';
  row.append(help);
 }
 const member=current(),stats=source();
 help.replaceChildren();
 if(!member){help.textContent='Connect TikTok to check your account.';return}
 // Keep the mismatch informational, and display only metrics for the authorized username.
 if(stats){
  const label=stats.verifiedFromProvider?'TikTok-reported':'Public @'+stats.handle+' · '+stats.source;
  help.textContent=label+' · '+stats.followers.toLocaleString()+' followers';
  if(stats.likes!==null)help.textContent+=' · '+reachText(stats.likes)+' likes';
  if(stats.monthlyStat!=null){
   const monthlyLabel=/avg\s*likes/i.test(String(stats.monthlyStatLabel||''))?'TikTok avg likes/mo':
     (String(stats.monthlyStatLabel||'').trim()||'monthly tracker stat');
   help.textContent+=' · '+reachText(stats.monthlyStat)+' '+monthlyLabel;
  }
  if(!stats.verifiedFromProvider){
   help.textContent+=' · external observation, not ownership verification';
   if(member.trackerOnly)help.textContent+=' · saved account history; current TikTok username not verified';
   if(stats.sourceObservedAt)help.textContent+=' · source date '+stats.sourceObservedAt;
   if(stats.isLastKnown)help.textContent+=' · last known';
  }
  if(member.mismatch)help.append(document.createTextNode(' · Using authorized @'+member.handle+' instead of saved @'+member.linked));
  return;
 }
 help.append(document.createTextNode(lastMessage||(
  member.handle?'No readable public snapshot yet. TikTok authorized stats are unavailable.':
  'TikTok basic login does not provide @username. Link your public TikTok profile in Orbit to enable username-matched lookup.'
 )));
 if(member.mismatch)help.append(document.createTextNode(' · Using authorized @'+member.handle+' instead of saved @'+member.linked));
 if(member.handle){
  const a=document.createElement('a');
  a.href='https://www.tokportal.com/tool/tiktok-profile-analytics-checker/'+encodeURIComponent(member.handle);
  a.target='_blank';a.rel='noopener noreferrer';a.textContent=' · Open public checker ↗';
  a.style.cssText='color:#754054;font-weight:700';help.append(a);
 }
}
async function fetchPublic(account){
 if(!account.handle||account.trackerOnly)throw Error('Link your TikTok @username in Orbit to refresh its public metrics. Showing the saved owner observation when available.');
 const url=PUBLIC+'/tiktok/'+encodeURIComponent(account.handle)+'?reader=creator-v5';
 const response=await fetch(url,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store'});
 if(!response.ok)throw Error('Public TikTok snapshot service is unavailable ('+response.status+').');
 const data=await response.json();
 if(data?.handle?.toLowerCase()!==account.handle.toLowerCase())throw Error('Public username did not match the connected account link.');
 if(!data.available||!data.matchedHandle||numeric(data.followers)===null)
  throw Error('No indexed public TikTok statistics for @'+account.handle+' yet.');
 return {
  uid:account.uid,handle:account.handle,sourceUserId:account.sourceUserId,followers:numeric(data.followers),
  following:numeric(data.following),videoCount:numeric(data.videoCount),likes:numeric(data.likes),
  engagementRate:typeof data.engagementRate==='number'?data.engagementRate:null,
  sourceObservedAt:String(data.sourceObservedAt||''),followingObservedAt:String(data.sourceObservedAt||''),likesObservedAt:String(data.sourceObservedAt||''),isLastKnown:data.isLastKnown===true,rounded:data.rounded===true,source:String(data.source||'Public TikTok snapshot'),
  sourceUrl:String(data.sourceUrl||''),checkedAt:String(data.checkedAt||new Date().toISOString())
 };
}
async function lookupPublic(account){
 try{return await fetchPublic(account)}
 catch(error){
  const saved=window.BigLWAAccountInsights?.lastTikTokObservation?.(account);
  if(!saved||numeric(saved.followers)===null)throw error;
  return {uid:account.uid,handle:account.handle,sourceUserId:account.sourceUserId,
   followers:numeric(saved.followers),following:numeric(saved.following),likes:numeric(saved.likes),
   monthlyStat:numeric(saved.monthlyStat),monthlyStatLabel:saved.monthlyStatLabel||'',
   sourceObservedAt:saved.audienceObservedAt||'',followingObservedAt:saved.followingObservedAt||'',
   likesObservedAt:saved.likesObservedAt||'',trackerObservedAt:saved.monthlyStatObservedAt||'',
   checkedAt:saved.lastCheckedAt||'',source:'Last saved TikTok observation',isLastKnown:true,verifiedFromProvider:false,publicSnapshot:true};
 }
}
async function checkPublic(account){
 const observation=await lookupPublic(account);
 const now=current();if(!now||now.uid!==account.uid||now.sourceUserId!==account.sourceUserId||now.handle.toLowerCase()!==account.handle.toLowerCase())throw Error('TikTok connection changed during refresh.');
 publicSnapshot=observation;return observation;
}
let refreshTask=null;
function refresh(manual=false,options={}){
 if(refreshTask)return refreshTask;
 refreshTask=refreshInner(manual,options).finally(()=>{refreshTask=null});return refreshTask;
}
async function refreshInner(manual=false,{profileReady=false}={}){
 if(manual&&!profileReady)await window.__biglwaTikTokOrbit?.refreshSecondary?.();
 const before=current();
 if(!before){lastMessage='Connect TikTok first.';paint();return}
 busy=true;lastMessage='Checking connected profile…';paint();
 try{
  if(manual&&!profileReady)await window.__biglwaTikTokOrbit?.restore?.({statsOnly:true});
  await loadTracker(manual);
  const account=current();
  if(!account||account.uid!==before.uid)throw Error('Your TikTok connection is no longer active.');
  const approved=numeric(account.profile.follower_count)!==null;
  if(!approved&&!account.trackerOnly){
   lastMessage='Looking up @'+(account.handle||'username')+' from the public source…';paint();
   const observation=await checkPublic(account);
   lastMessage=observation.isLastKnown?'Live source unavailable; showing last saved @'+account.handle+' observation.':'Public TikTok snapshot matched @'+account.handle+'.';
  }else if(approved){
   publicSnapshot=null;
   lastMessage='TikTok-authorized statistics retrieved.';
  }else{lastMessage='Showing your saved observation; authorize statistics or link your username to refresh.';
  }
  window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'));
 }catch(e){lastMessage=String(e?.message||'Refresh unavailable.').slice(0,190)}
 finally{busy=false;paint()}
 return {snapshot:source(),message:lastMessage};
}
let timer;
function queue(){
 clearTimeout(timer);timer=setTimeout(()=>{
  const acc=current(),identityKey=acc?.uid+':'+(acc?.sourceUserId||'')+':'+(acc?.handle||'').toLowerCase();
  if(identityKey!==lastState){lastState=identityKey;publicSnapshot=null;lastMessage=''}
  paint();
  if(!acc)return;
  // OAuth stats can arrive without a public username; notify the scoreboard immediately.
  if(numeric(acc.profile.follower_count)!==null){window.dispatchEvent(new CustomEvent('biglwa:external-stats-updated'));return}
  if(!acc.handle||acc.trackerOnly)return;
  const key=acc.uid+':'+acc.sourceUserId+':'+acc.handle.toLowerCase();
  if(lastAttempt===key&&Date.now()-lastAttemptAt<30*60*1000)return;
  lastAttempt=key;lastAttemptAt=Date.now();
  refresh(false);
 },100);
}
document.addEventListener('biglwa:tiktok-status',queue);
document.addEventListener('biglwa:module-open',queue);
window.addEventListener('biglwa:orbit-links-synced',queue);
window.addEventListener('biglwa:identity-updated',queue);
function historicalObservation(){
 const uid=String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'');
 const data=trackerSummary;
 if(!uid||!data||String(data.ownerUid||'')!==uid||!VALID.test(String(data.handle||''))||!Number.isFinite(Date.parse(data.observedAt)))return null;
 return {id:'tiktok',handle:data.handle,username:data.handle,accountKey:'tracker:'+data.handle.toLowerCase(),followers:numeric(data.followers),following:numeric(data.following),likes:numeric(data.totalLikes),monthlyStat:numeric(data.monthlyStat),monthlyStatLabel:String(data.monthlyStatLabel||''),lastCheckedAt:data.observedAt,audienceObservedAt:data.observedAt,likesObservedAt:data.observedAt,monthlyStatObservedAt:data.observedAt,source:String(data.sourceLabel||'Historical public tracker'),externalVerified:true};
}
window.BigLWAExternalTiktok=Object.freeze({snapshot:source,historicalObservation,lookupPublic,refresh:()=>refresh(true),refreshStats:()=>refresh(true,{profileReady:true})});
void loadTracker();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',queue,{once:true});else queue();
})();
