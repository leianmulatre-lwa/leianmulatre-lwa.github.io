import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const werk=read('politc-werk-20261114.js');
const jobs=read('visual-life-jobs.js');
const css=read('politc-werk-20261114.css');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'];

function harness(source,{feed=null}={}){
 const data=new Map();let publicView=false;
 const domEvents={};
 const document={
  readyState:'loading',
  addEventListener:(name,cb)=>{domEvents[name]=cb},
  querySelector:()=>null,
  documentElement:{classList:{contains:()=>publicView}}
 };
 const window={__biglwaIdentity:{uid:'owner-a'},addEventListener:()=>{},__biglwaPublicStorageView:false};
 const localStorage={
  getItem:key=>data.get(key)||null,
  setItem:(key,value)=>data.set(key,value)
 };
 const MutationObserver=class{observe(){}};
 const context={
  window,document,localStorage,MutationObserver,URL,console,
  encodeURIComponent,Date,AbortController,setTimeout,clearTimeout,
  fetch:async()=>({ok:true,json:async()=>feed}),
  CustomEvent:class{}
 };
 vm.runInNewContext(source,context,{timeout:2000});
 return {window,document,data,localStorage,domEvents,publicView:value=>{publicView=value}};
}
test('Werk is loaded exactly once in each Studio shell and is nested at the bottom of Local Politics without moving trackers',()=>{
 for(const name of shells){
  const shell=read(name);
  assert.equal((shell.match(/politc-werk-20261114\.js\?v=/g)||[]).length,1,name);
  assert.equal((shell.match(/politc-werk-20261114\.css\?v=/g)||[]).length,1,name);
  assert.equal((shell.match(/visual-life-jobs\.js\?v=/g)||[]).length,1,name);
  assert.match(shell,/politc-werk-20261114\.js\?v=20261114-werk-brands-1/,'New Werk script must beat the previous cached external search UI');
  assert.match(shell,/visual-life-jobs\.js\?v=20261114-werk-brands-1/,'Visual-Life must use the same fresh JobSpy adapter');
  assert(shell.indexOf('module-pages.js?v=')<shell.indexOf('politc-werk-20261114.js?v='),name);
 }
 assert.match(werk,/desk\.append\(panel\)/);assert.match(werk,/desk\.lastElementChild!==panel/);assert.match(werk,/board\.before\(panel\)/);assert.match(werk,/<details class="politc-werk-fold" open>/);assert.match(werk,/function mountReadingArchive\(desk\)/);assert.match(werk,/mountArchive\(desk\)/);assert.doesNotMatch(werk,/mountArchive\(panel\);/);
 assert.match(werk,/document\.addEventListener\('biglwa:module-open'/);
 assert.match(css,/#studioApp #moduleWorkspace\[data-module-key="politc"\] #politcWerk/);
 assert.match(css,/body\.night-mode/);
 assert.match(read('module-pages.js'),/board\.insertBefore\(liveZone,grid\)/);
});
test('Werk keeps source URLs safe but renders JobSpy postings rather than outbound search portals',()=>{
 const {window}=harness(werk);
 const targets=window.BigLWAPolitcWerk.sourceTargets('policy analyst','Los Angeles');
 assert.equal(targets.length,3);
 assert.deepEqual(Array.from(targets,x=>new URL(x.url).hostname),[
  'www.usajobs.gov','www.linkedin.com','www.indeed.com'
 ]);
 assert(targets.every(x=>x.url.startsWith('https://')));
 assert(new URL(targets[0].url).searchParams.get('k')==='policy analyst');
 assert(new URL(targets[1].url).searchParams.get('location')==='Los Angeles');
 assert.doesNotMatch(werk,/fetch\('https?:|XMLHttpRequest|scrapeJobs/);
 assert.match(werk,/rel='noopener noreferrer'/);
 assert.match(werk,/api\.searchVerified\(role,location\)/);
 assert.match(werk,/function appendJobCard\(grid,job\)/,'Inline job cards are the primary results');
 assert.match(werk,/politc-werk-jobs/,'Werk results grid is a job grid');
 assert.match(werk,/View original posting/,'Only actual job cards require outbound application links');
 assert.doesNotMatch(werk,/function appendSources\(/,'External board search cards are not rendered');
 assert.doesNotMatch(werk,/Search at the source/,'Search is not delegated to external portals');
 assert.match(werk,/JobSpy listings not available yet/,'Missing source is disclosed rather than fabricated');

});
test('Saved searches are scoped to current user and hidden from guests or public preview',()=>{
 const env=harness(werk);
 env.data.set('biglwaPolitcWerkSearchesV1:owner-a',JSON.stringify([
  {role:'Law clerk',location:'Los Angeles'},
  {role:'Policy analyst',location:'Remote'}
 ]));
 env.data.set('biglwaPolitcWerkSearchesV1:owner-b',JSON.stringify([
  {role:'Designer',location:'Miami'}
 ]));
 const api=env.window.BigLWAPolitcWerk;
 assert.equal(api.readSaved().length,2);
 assert.equal(api.readSaved('owner-b').length,0,'Cannot request another account’s saved searches');
 env.window.__biglwaIdentity={uid:'owner-b'};
 assert.equal(api.readSaved().length,1);
 assert.equal(api.readSaved('owner-a').length,0);
 env.publicView(true);
 assert.equal(api.readSaved().length,0,'No private saved searches displayed in profile preview');
 env.publicView(false);
 env.window.__biglwaIdentity=null;
 assert.equal(api.readSaved().length,0,'Guest cannot access prior saved searches');
});
test('Visual-Life only offers in-site job matches after a fresh validated feed is loaded',async()=>{
 const fresh={
  schema:1,status:'published',generated_at:new Date().toISOString(),
  jobs:[
   {title:'Policy Analyst',company:'Agency',location:'Los Angeles',source:'Job Board',url:'https://jobs.example.org/policy'},
   {title:'Policy Analyst',company:'Agency',location:'Chicago',source:'Job Board',url:'https://jobs.example.org/chicago'},
   {title:'Artist',company:'Studio',location:'Los Angeles',source:'Job Board',url:'https://jobs.example.org/art'}
  ]
 };
 const {window}=harness(jobs,{feed:fresh});
 const api=window.BigLWAVisualLife;
 assert.equal(api.searchVerified('Policy Analyst','Los Angeles').length,0,'No unvalidated user-supplied jobs');
 assert.equal(api.setJobs(fresh.jobs).accepted,3);
 assert.equal(api.searchVerified('Policy Analyst','Los Angeles').length,0,'Calling setJobs alone cannot claim a published feed');
 await api.loadFeed();
 const results=api.searchVerified('Policy Analyst','Los Angeles');
 assert.equal(results.length,1);
 assert.equal(results[0].url,'https://jobs.example.org/policy');
 assert.equal(api.getStatus(),'connected');
 assert.equal(api.getFeedInfo().status,'connected');
 assert.equal(api.getFeedInfo().count,3);
 assert.equal(api.getFeedInfo().sources.length,0,'Missing source metadata remains empty');

 assert.equal(api.searchVerified('Artist','Los Angeles').length,1);
 const stale={...fresh,generated_at:'2025-01-01T00:00:00.000Z'};
 const old=harness(jobs,{feed:stale}).window.BigLWAVisualLife;
 await old.loadFeed();
 assert.equal(old.searchVerified('Policy Analyst','Los Angeles').length,0,'Expired feed hidden');
 assert.equal(old.getStatus(),'stale');
});

test('Brand queries match employer names without requiring the word jobs in titles',async()=>{
 const fresh={
  schema:1,status:'published',generated_at:new Date().toISOString(),
  jobs:[
   {title:'Assistant Store Leader',company:'SKIMS',location:'Los Angeles HQ',source:'pinpoint',url:'https://skims.pinpointhq.com/postings/123'},
   {title:'Brand Design Lead',company:'Glossier',location:'New York, NY',source:'greenhouse',url:'https://job-boards.greenhouse.io/glossier/jobs/123'}
  ]
 };
 const {window}=harness(jobs,{feed:fresh});
 const api=window.BigLWAVisualLife;
 await api.loadFeed();
 assert.equal(api.searchVerified('SKIMS jobs','United States').length,1);
 assert.equal(api.searchVerified('jobs at SKIMS','United States').length,1);
 assert.equal(api.searchVerified('Glossier careers','United States').length,1);
 assert.equal(api.searchVerified('Chanel jobs','United States').length,0,'Never invent a local listing from a career-site link');
 assert(api.searchTargets('Chanel jobs','United States').some(item=>item.url==='https://www.chanel.com/us/careers/'));
});

test('A reviewed JobSpy refresh explicitly dispatches Pages after publishing its feed',()=>{
 const flow=read('.github/workflows/visual-life-feed.yml');
 assert.match(flow,/actions: write/,'Pages dispatch has a scoped Actions permission');
 assert.match(flow,/git push origin HEAD:main/,'The source snapshot is committed first');
 assert.match(flow,/JOBSPY_FEED_UPDATED=1/,'Dispatch is gated on changed job records');
 assert.match(flow,/if: env.JOBSPY_FEED_UPDATED == '1'/);
 assert.match(flow,/gh workflow run deploy-pages.yml --ref main/,'GITHUB_TOKEN pushes do not themselves launch Pages');
 assert.doesNotMatch(flow,/^\s+schedule:/m,'No unreviewed recurring scraper schedule');
});

test('certified Los Angeles mayoral transition is dated, city-scoped and not inferred from roster',()=>{
 const research=read('politc-research-desk-20261113.js');
 assert.match(research,/electionDate:'2026-11-03',certifiedDate:'2026-11-27',termStarts:'2026-12-14'/);
 assert.match(research,/winner:'Nithya Raman',incumbent:'Karen Bass',winnerVotes:617168,incumbentVotes:506099,winnerPct:54\.94,incumbentPct:45\.06/);
 assert.match(research,/federalState\(place\)===r\.state/);
 assert.match(research,/beforeTerm\?'Mayor-elect'/);
 assert.match(research,/results\.lavote\.gov\/text-results\/4348/);
 assert.match(research,/Previous mayor · roster awaiting update/);
 assert.match(css,/#politiqueLocalDesk>#politcWerk\{display:block!important;grid-column:1\/-1/);
});

test('Politique has separate accessible Politique, Werk, Reading Room, Boycotts and Stocks tabs',()=>{
 const tabs=read('politc-research-desk-20261113.js'),styles=read('politc-werk-20261114.css');
 for(const key of ['politique','werk','reading','boycotts','stocks'])assert.ok(tabs.includes("['"+key+"'"),key+' tab exists');
 assert.match(tabs,/aria-controls/);
 assert.ok(tabs.includes("if(next==='werk')window.BigLWAPolitcWerk?.mount()"));
 assert.ok(styles.includes('data-politique-section="boycotts"'));
 assert.ok(styles.includes('data-politique-section="stocks"'));
});
test('Politique election desk is a post-election results and records hub',()=>{
 const pages=read('module-pages.js');
 assert.ok(pages.includes('2026 General Election · Results & records'));
 assert.ok(pages.includes('Election Day was November 3, 2026'));
 assert.ok(pages.includes('California governor · certified December 11, 2026')); assert.ok(pages.includes('8,746,867')); assert.ok(pages.includes('4,574,419'));
 assert.ok(pages.includes("clock.textContent=future?Math.ceil(ms/86400000)+' days left':'Results & records'"));
});

test('Local Politics is mounted below the masthead rail at full workspace width',()=>{
 const research=read('politc-research-desk-20261113.js');
 const styles=read('politc-werk-20261114.css');
 const start=research.indexOf('function localDesk(){');
 const end=research.indexOf('\nfunction render(){',start);
 assert.ok(start>=0&&end>start,'localDesk() function is present');
 const localDesk=research.slice(start,end);
 assert.match(localDesk,/const rail=nav\.closest\('\.politique-section-rail'\)/);
 assert.match(localDesk,/if\(panel\)\{[\s\S]*?if\(rail&&panel\.parentElement!==body\)rail\.after\(panel\)/,
  'Existing mounts are moved out of the masthead rail');
 assert.match(localDesk,/if\(rail\)rail\.after\(panel\)/,
  'New local desk is inserted after the masthead rail');
 assert.doesNotMatch(localDesk,/nav\.after\(panel\)/,
  'The local desk must not become a child of the two-column tab rail');
 assert.match(styles,/#moduleWorkspaceBody>#politiqueLocalDesk\{[\s\S]*?width:100%!important[\s\S]*?grid-column:1\/-1!important/);
 assert.match(styles,/grid-template-columns:minmax\(0,1\.5fr\) minmax\(280px,1fr\)/,
  'The local politics and Law Review panels retain their intended paired layout');
 for(const name of shells){
  const shell=read(name);
  assert.match(shell,/politc-research-desk-20261113\\.js\\?[^"']*localdesk=20261231-1/);
  assert.match(shell,/politc-werk-20261114\\.css\\?[^"']*localdesk=20261231-1/);
 }
});
