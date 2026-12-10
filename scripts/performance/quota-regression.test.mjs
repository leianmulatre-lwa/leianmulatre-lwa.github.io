import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const feed=readFileSync('feed-view.js','utf8');
const code=feed.slice(feed.indexOf('async function loadPosts()'),feed.indexOf('function timestampMs('));
const noop=()=>{};
for(const mode of ['failed','capped','cached','switched','public']){
 let writes=0,reads=0;
 const auth={currentUser:{uid:'alice'}};
 const row=id=>({id,data:()=>({uid:'alice',state:'approved',source:'tiktok',orbitImported:true})});
 const getDocs=async()=>{
  reads++;
  if(reads===1){
   if(mode==='failed')throw Error('resource-exhausted');
   return {docs:mode==='capped'?[row('a'),row('b')]:[],metadata:{fromCache:mode==='cached'}};
  }
  if(reads===2)return {docs:[row('other')]};
  if(mode==='switched')auth.currentUser={uid:'bob'};
  return {docs:[]};
 };
 const ctx={window:{__biglwaPublicStorageView:mode==='public',__biglwaOrbitPosts:{savePostRecords(){writes++}},
  __biglwaInstagramOrbit:{state:{connected:true,media:[{}]},restore(){writes++}}},
  document:{documentElement:{classList:{contains:()=>false}}},
  console:{error:noop,warn:noop},firebase:async()=>({auth,getDocs,collection:noop,query:noop,where:noop,limit:noop}),
  fillPublicAuthorAuras:noop,renderPosts:noop,renderDraftPanel:noop,renderHero:noop,postTimeMs:()=>0,
  FEED_SIZE:2,loading:false,instagramHydrating:false,posts:[],draftPosts:[],studioOwnPosts:[],studioOwnerUid:''};
 await runInNewContext(code+';loadPosts()',ctx);
 if(mode==='public')assert.equal(reads,0);
 else assert.equal(reads,3);
 if(mode==='switched'){assert.equal(ctx.posts.length,0);assert.equal(ctx.draftPosts.length,0)}
 else {assert.equal(writes,0,mode);if(mode!=='public')assert.ok(ctx.studioOwnPosts.some(x=>x.id==='other'))}
}
const dir=readFileSync('firebase-directory.js','utf8');
const load=dir.slice(dir.indexOf('const photoReads='),dir.indexOf('async function readPublishedPhotos'));
let reads=0;
const photos=runInNewContext(load+';loadPublicFeedPhotos',{readPublishedPhotos:async uid=>{reads++;return [uid]}});
const p={uid:'alice',accountVisibility:'public',widgetAudience:{'privacy-reset-20261204':'private',feed:'everyone'}};
const results=await Promise.all([photos(p),photos(p),photos({...p,uid:'bob'}),photos({...p,accountVisibility:'private'})]);
assert.equal(reads,2);assert.equal(JSON.stringify(results),'[["alice"],["alice"],["bob"],[]]');
await photos(p);assert.equal(reads,3);
console.log('PASS incomplete feed queries, account change, visitor isolation and same-owner concurrent reads');
