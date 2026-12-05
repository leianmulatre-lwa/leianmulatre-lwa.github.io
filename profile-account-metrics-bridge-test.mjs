import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<!doctype html><html><body><main id="studioApp">'+
'<article class="profile-card"><div class="profile-copy">'+
'<div class="stats"><span data-profile-stat="likes">— Likes</span>'+
'<span data-profile-stat="reach">— Reach</span></div></div></article>'+
'</main></body></html>',{url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
const stamp=new Date().toISOString();
const month=stamp.slice(0,7);
let uid='metric-owner-a',persisted=[],data={
 uid,analyticsMonths:{},peopleConnections:{},orbitConnectedProfiles:{},
 connections:{tiktok:{username:'maker',sourceUserId:'tiktok-openid-1',stats:{
  followers:101,likes:654,monthlyReach:{month,metric:'reach',value:4321}
 },countCheckedAt:'2026-10-23T12:00:00Z'}}
};
w.__biglwaIdentity={uid};
w.BigLWAUserDirectory={
 getAccountOverview:async()=>JSON.parse(JSON.stringify(data)),
 recordAnalyticsMonth:async(month,snapshot)=>{
  persisted.push({month,snapshot});
  const prior=data.analyticsMonths?.[month]?.sources||[];
  return {...snapshot,sources:[...snapshot.sources,...prior.filter(old=>!snapshot.sources.some(row=>row.id===old.id&&row.accountKey===old.accountKey))],observedAt:stamp};
 }
};
w.eval(readFileSync(new URL('./studio-account-insights.js',import.meta.url),'utf8'));
await w.BigLWAAccountInsights.refresh();
assert.equal(w.document.querySelector('#skeletonAnalytics'),null,'Analytics widget is deliberately not mounted');
assert.equal(w.__biglwaProfileMetrics.likes,654,'Likes reach the banner without Skeleton Key');
assert.equal(w.__biglwaProfileMetrics.reach,4321,'Reported monthly reach reaches the banner');
assert.equal(w.__biglwaProfileMetrics.reachMonth,month);
assert.equal(w.__biglwaProfileMetrics.followers,101);
assert.ok(persisted.length,'Month is backed up');
assert.equal(persisted.find(x=>x.month==='2026-10').snapshot.sources[0].likes,654,'Saving observations preserves likes');
assert.equal(persisted.at(-1).snapshot.sources[0].handle,'maker','Saved metric shows the real handle, not a provider id');
assert.equal(persisted.at(-1).snapshot.sources[0].accountKey,'tiktok-openid-1','Saved metric keeps a stable account key for matching');
data={
 uid,peopleConnections:{},orbitConnectedProfiles:{},
 analyticsMonths:{[month]:{sources:[{id:'tiktok',handle:'tiktok-openid-1',likes:333,likesObservedAt:stamp,
  reach:{month,metric:'reach',value:2222}}]}},
 connections:{tiktok:{username:'maker',sourceUserId:'tiktok-openid-1',stats:{followers:101}}}
};
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.likes,333,'Matching last monthly observation restores Likes');
assert.equal(w.__biglwaProfileMetrics.reach,2222,'Matching last monthly observation restores reach');
data.connections.tiktok.sourceUserId='changed-tiktok-open-id';
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.likes,null,'Replaced TikTok account never inherits old likes');
assert.equal(w.__biglwaProfileMetrics.reach,null,'Replaced TikTok account never inherits old reach');
// Monthly views are reach: Pinterest's monthly_views contributes to the aggregate.
data.connections.pinterest={username:'owner-pins',sourceUserId:'pinterest-9',insightsCheckedAt:stamp,stats:{followers:19,monthlyViews:4242}};
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.sources.find(s=>s.id==='pinterest').monthlyViews,4242,'Pinterest views live in owner analytics');
assert.equal(w.__biglwaProfileMetrics.reach,4242,'Pinterest monthly views count as reach');
assert.equal(persisted.at(-1).snapshot.sources.find(s=>s.id==='pinterest').monthlyViews,4242,'Pinterest views saved to monthly history');
// The public TikTok tracker supplies cumulative likes and the monthly stat that
// counts toward reach, without being mistaken for provider authorization.
w.BigLWAExternalTiktok={snapshot:()=>({uid,handle:'maker',followers:35230,likes:1400000,
 trackerObservedAt:stamp,sourceObservedAt:stamp,monthlyStat:19700,monthlyStatLabel:'Avg Likes / Month',verifiedFromProvider:false})};
data.connections.tiktok={username:'maker',sourceUserId:'tiktok-openid-1',stats:{followers:35230}};
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.likes,1400000,'TikTok tracker likes reach the profile banner');
assert.equal(w.__biglwaProfileMetrics.reach,4242,'Average monthly likes do not inflate reach');
assert.equal(persisted.at(-1).snapshot.sources.find(s=>s.id==='tiktok').monthlyStat,19700,'TikTok monthly stat saved to monthly history');
// A provider user id is identity, never a public @handle. The real vanity name
// is recovered from the profile link, and a numeric Facebook id stays blank.
data.connections.tiktok={username:'-000Iv8CvtWteaNYasp6RBtPJSuqVD1ZEwwC',sourceUserId:'tiktok-openid-1',
 link:'https://www.tiktok.com/@leianstanley',stats:{followers:35230}};
data.connections.facebook={username:'7737741593164989',sourceUserId:'7737741593164989',
 link:'https://www.facebook.com/profile.php?id=7737741593164989',stats:{followers:8}};
await w.BigLWAAccountInsights.refresh();
const row=id=>w.__biglwaProfileMetrics.sources.find(s=>s.id===id);
assert.equal(row('tiktok').handle,'leianstanley','TikTok open_id is replaced by the real vanity handle');
assert.equal(row('tiktok').accountKey,'tiktok-openid-1','TikTok stable id remains the account key');
assert.equal(row('facebook').handle,'','A numeric Facebook id never becomes a fake @handle');
assert.ok(!w.__biglwaProfileMetrics.sources.some(s=>/^-?\d{6,}$/.test(String(s.handle||''))||String(s.handle||'').startsWith('-000')),
 'No provider id appears in the handle column');
// Mount the Skeleton Key panel to check the visible provider rows and grid.
const host=w.document.createElement('section');host.id='skeletonAnalytics';w.document.body.append(host);
await w.BigLWAAccountInsights.refresh();
const panel=host.textContent.replace(/\s+/g,' ');
const grid=Object.fromEntries([...host.querySelectorAll('[data-metric]')].map(n=>[n.dataset.metric,n.textContent]));
assert.ok(panel.includes('Tiktok · @leianstanley'),'Provider row shows the real vanity @handle');
assert.ok(!panel.includes('19.7k+'),'A different handle does not inherit the tracker observation');
assert.ok(!panel.includes('1.4m+ likes'),'No cross-handle likes in provider rows');
assert.equal(grid.reach,'4.2k+','Skeleton grid abbreviates reach with k+');
assert.equal(grid.followers,'35,257','Skeleton grid keeps followers exact');
assert.ok(!grid.likes.includes('1.4m'),'Skeleton grid excludes the unmatched handle');
assert.ok(!panel.includes('7737741593164989')&&!panel.includes('-000Iv'),'Provider ids never appear in the visible panel');
uid='metric-owner-b';w.__biglwaIdentity={uid};
data={uid,analyticsMonths:{},connections:{},peopleConnections:{},orbitConnectedProfiles:{}};
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.likes,null,'Another member never inherits Likes');
assert.equal(w.__biglwaProfileMetrics.reach,null,'Another member never inherits reach');
// A connected TikTok profile can supply raw counts before the saved connection is present.
w.__biglwaTikTokOrbit={state:{connected:true,uid,profileCheckedAt:stamp,profile:{open_id:'live-id',follower_count:77,following_count:13,likes_count:123}}};
let releaseRead;const realRead=w.BigLWAUserDirectory.getAccountOverview;w.BigLWAUserDirectory.getAccountOverview=()=>new Promise(resolve=>{releaseRead=()=>resolve(JSON.parse(JSON.stringify(data)))});
w.document.dispatchEvent(new w.CustomEvent('biglwa:tiktok-status'));
assert.equal(w.__biglwaProfileMetrics.followers,77,'Available OAuth counts paint synchronously before a delayed account read');
releaseRead?.();w.BigLWAUserDirectory.getAccountOverview=realRead;
await new Promise(r=>setTimeout(r,20));
assert.equal(w.__biglwaProfileMetrics.followers,77,'Live OAuth event reaches the scoreboard without a saved row or username');
assert.equal(w.__biglwaProfileMetrics.following,13,'Raw following_count reaches the scoreboard');
assert.equal(w.__biglwaProfileMetrics.likes,123,'Raw likes_count reaches the scoreboard');
assert.equal(persisted.at(-1).snapshot.sources.find(s=>s.id==='tiktok').following,13,'Following is included in saved monthly observations');
w.__biglwaTikTokOrbit.state.uid='different-owner';
await w.BigLWAAccountInsights.refresh();
assert.equal(w.__biglwaProfileMetrics.followers,null,'Another member’s live TikTok profile is ignored');
await new Promise(r=>setTimeout(r,40));
console.log('PASS banner Likes and monthly reach without Skeleton Key, snapshot persistence, account isolation.');

 // Exercise the production history resolver with two usernames and multiple dates.
 const insights=readFileSync(new URL('./studio-account-insights.js',import.meta.url),'utf8');
 const helper=insights.slice(insights.indexOf(' function sameTikTokHistory('),insights.indexOf(' function previousCounts('));
 const historyResolver=new Function("const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;const dated=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():'';const monthOf=v=>new Date(v).toISOString().slice(0,7);"+helper+";return recoverTikTokHistory")();
 const row={id:'tiktok',handle:'second',sourceUserId:'id2',accountKey:'id2',followers:null,likes:null,following:null};
 const history={"2026-10":{"sources":[{"id":"tiktok","handle":"first","accountKey":"id1","followers":999,"likes":999,"audienceObservedAt":"2026-10-05T00:00:00Z","likesObservedAt":"2026-10-05T00:00:00Z"},{"id":"tiktok","handle":"second","accountKey":"second","followers":12,"following":3,"likes":95,"audienceObservedAt":"2026-10-04T00:00:00Z","likesObservedAt":"2026-10-04T00:00:00Z"}]},"2026-11":{"sources":[{"id":"tiktok","handle":"second","accountKey":"id2","followers":21,"audienceObservedAt":"2026-11-04T00:00:00Z"},{"id":"tiktok","handle":"second","accountKey":"wrongid","followers":800,"audienceObservedAt":"2026-11-05T00:00:00Z"}]}};
 const recovered=historyResolver(row,history);
 assert.equal(recovered.followers,21);assert.equal(recovered.likes,95);assert.equal(recovered.following,3);
 assert.equal(recovered.likesObservedAt,'2026-10-04T00:00:00.000Z');assert.equal(recovered.audienceObservedAt,'2026-11-04T00:00:00.000Z');assert.equal(recovered.isLastKnown,true);
 assert.equal(historyResolver({...row,handle:'different'},history).followers,null);
 console.log('PASS separate TikTok account history, original metric dates, verified identity migration.');
