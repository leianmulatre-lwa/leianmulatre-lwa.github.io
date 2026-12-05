import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./tiktok-orbit.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function refreshSecondary(disconnect=false)'),source.indexOf('  function secondarySchedule()'));
test('second account refresh is independent, awaited, and account scoped',async()=>{
 let responses=[],calls=[];
 const deps={fetch:async(url,options)=>{calls.push({url,auth:options.headers?.Authorization});const r=responses.shift();assert.ok(r);return {ok:true,status:200,json:async()=>r}},window:{dispatchEvent(){}},document:{documentElement:{classList:{contains:()=>false}}}};
 const f=new Function('deps',`const {fetch,window,document}=deps;const API='https://api.biglwa.com',AbortSignal={timeout:()=>null};let authUid='owner',secondaryUid='',secondaryTask=null,secondaryProfile=null,secondaryPublicStats=null,secondaryCheckedAt='',secondaryBusy=false,secondaryError='',secondaryFlowMessage='',secondaryChecked=false,profile={open_id:'primary',username:'one',follower_count:100},connected=true,lastError='';const restore=async()=>{},firebaseIdToken=async()=>'owner-token',secondaryPanel=()=>{},profileFromLink=()=>'',CustomEvent=class{};${code};return {refreshSecondary,syncStats,secondarySummary,setOwner(v){authUid=v}}`)(deps);
 const session={slot:2,connected:true,session:'a'.repeat(43)};
 responses=[session,{open_id:'second',username:'biglwa',follower_count:12,following_count:3,likes_count:100,syncStatus:{stats:'synced'}}];
 const a=f.refreshSecondary(),b=f.refreshSecondary();assert.equal(a,b);
 const official=await a;assert.equal(official.followers,12);assert.equal(official.likes,100);assert.equal(calls[1].auth,'Bearer '+session.session);assert.match(calls[0].url,/slot=2/);
 responses=[session,{open_id:'second',username:'biglwa',syncStatus:{stats:'not_granted'}},{available:true,matchedHandle:true,handle:'biglwa',followers:21,following:8,sourceObservedAt:'2026-12-04'}];
 const observed=await f.refreshSecondary();assert.equal(observed.followers,21);assert.equal(observed.publicObservation,true);assert.equal(observed.likes,null);
 responses=[{slot:2,connected:false}];const gone=await f.refreshSecondary();assert.equal(gone.connected,false);assert.equal(gone.followers,null);
 responses=[session,{open_id:'replacement',username:'new',syncStatus:{stats:'not_granted'}},{available:true,matchedHandle:true,handle:'biglwa',followers:21}];assert.equal((await f.refreshSecondary()).followers,null);
 f.setOwner('other');assert.equal(f.secondarySummary().followers,null);assert.equal(f.secondarySummary().connected,false);
});
