import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { compareInstagramRelationships, normalizeInstagramUsername, parseInstagramExportFiles } from './lwazi-followcheck-import.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
runInThisContext(read('./cloudflare-worker-instagram.js').replace('export default {','globalThis.__lwaziFollowCheckDefaultWorker = {')+'\nglobalThis.__lwaziFollowCheckTestWorker = instagramWorker;');
const instagramWorker=globalThis.__lwaziFollowCheckTestWorker;
const mockFile=(name,data)=>{
  const text=typeof data==='string'?data:JSON.stringify(data);
  return {name,size:Buffer.byteLength(text),text:async()=>text};
};

test('FollowCheckR is an in-page Lwazi series block, not a separate route',()=>{
  const craft=read('./tools-craft.js');
  const module=read('./tools-studio.js');
  const router=read('./module-pages.js');
  const craftStyles=read('./tools-craft.css');
  assert.match(craft,/craft-followcheck-series/);
  assert.match(craft,/data-craft-followcheck-open/);
  assert.match(craft,/craftFollowCheckPanel/);
  assert.match(craft,/lwazi-followcheck\.js/);
  assert.match(craft,/followcheckR=20270101-export-import-1/);
  assert.match(craftStyles,/craft-followcheck-series/);
  assert.match(module,/followcheckR=20270101-export-import-1/);
  assert.match(router,/followcheckR=20270101-export-import-1/);
  for(const shell of ['./index.html','./studio/index.html','./404.html','./live-studio-shell.html']){
    assert.match(read(shell),/module-pages\.js\?[^"'<> ]*lwaziFollowCheckR=20270101-export-import-1/,shell+' refreshes the Lwazi module cache');
  }
  assert.doesNotMatch(module,/href=["']\/tools\/followcheck\//);
  assert.doesNotMatch(router,/href=["']\/tools\/followcheck\//);
  for(const path of ['./tools/index.html','./tools/followcheck/index.html','./tools/followcheck/followcheck.js','./tools/followcheck/followcheck.css','./tools/followcheck/routing.test.mjs']){
    assert.equal(existsSync(new URL(path,import.meta.url)),false,path+' must no longer exist');
  }
});

test('FollowCheckR keeps the live read on the official Orbit profile endpoint',()=>{
  const app=read('./lwazi-followcheck.js');
  assert.match(app,/\/session\/account/);
  assert.match(app,/\/instagram\/profile/);
  assert.match(app,/getIdToken\(\)/);
  assert.match(app,/profile\.followers_count/);
  assert.match(app,/profile\.follows_count/);
  assert.doesNotMatch(app,/friendships\/(?:create|destroy)/i);
  assert.doesNotMatch(app,/api\/v1\/friendships/i);
});

test('the export importer supports browser-local JSON and HTML input without server upload',()=>{
  const app=read('./lwazi-followcheck.js');
  const importer=read('./lwazi-followcheck-import.mjs');
  assert.match(app,/type="file"/);
  assert.match(app,/webkitdirectory/);
  assert.match(app,/parseInstagramExportFiles/);
  assert.match(app,/compareInstagramRelationships/);
  assert.match(app,/navigator\.clipboard\.writeText/);
  assert.match(app,/Download CSV/);
  assert.match(app,/not uploaded to BIG LWA, Firebase, Orbit or Instagram/i);
  assert.match(importer,/followers\?\\d\*/);
  assert.match(importer,/function directionForKey/);
  assert.doesNotMatch(importer,/fetch\(|XMLHttpRequest|document\.cookie|localStorage/i);
});

test('Meta JSON exports across multiple follower parts compare all three relationship groups',async()=>{
  const files=[
    mockFile('followers_1.json',[
      {title:'alice',string_list_data:[{value:'alice',href:'https://www.instagram.com/_u/alice/'}]},
      {title:'bobby',string_list_data:[{value:'bobby',href:'https://www.instagram.com/_u/bobby/'}]}
    ]),
    mockFile('followers_2.json',[
      {title:'charlie',string_list_data:[{value:'charlie',href:'https://www.instagram.com/_u/charlie/'}]}
    ]),
    mockFile('following.json',{relationships_following:[
      {title:'alice',string_list_data:[{value:'alice',href:'https://www.instagram.com/_u/alice/'}]},
      {title:'bobby',string_list_data:[{value:'bobby',href:'https://www.instagram.com/_u/bobby/'}]},
      {title:'derek',string_list_data:[{value:'derek',href:'https://www.instagram.com/_u/derek/'}]}
    ]})
  ];
  const parsed=await parseInstagramExportFiles(files);
  assert.deepEqual(parsed.followers,['alice','bobby','charlie']);
  assert.deepEqual(parsed.following,['alice','bobby','derek']);
  const result=compareInstagramRelationships(parsed);
  assert.equal(result.followerCount,3);
  assert.equal(result.followingCount,3);
  assert.deepEqual(result.notFollowingBack,['derek']);
  assert.deepEqual(result.youDontFollowBack,['charlie']);
  assert.deepEqual(result.mutual,['alice','bobby']);
});

test('importer recognizes Instagram profile links and HTML exports',async()=>{
  assert.equal(normalizeInstagramUsername('https://www.instagram.com/_u/LeianStanley/'),'LeianStanley');
  assert.equal(normalizeInstagramUsername('@bookini.irl'),'bookini.irl');
  const files=[
    mockFile('followers_1.html','<a href="https://www.instagram.com/alpha/">alpha</a><a href="https://www.instagram.com/beta/">beta</a>'),
    mockFile('following.html','<a href="https://www.instagram.com/beta/">beta</a><a href="https://www.instagram.com/gamma/">gamma</a>')
  ];
  const parsed=await parseInstagramExportFiles(files);
  const result=compareInstagramRelationships(parsed);
  assert.deepEqual(result.notFollowingBack,['gamma']);
  assert.deepEqual(result.youDontFollowBack,['alpha']);
  assert.deepEqual(result.mutual,['beta']);
});

test('importer rejects incomplete or unrecognized exports instead of presenting a false comparison',async()=>{
  await assert.rejects(
    parseInstagramExportFiles([mockFile('followers_1.json',[{title:'alice',string_list_data:[{value:'alice'}]}])]),
    /Missing following\.json/
  );
  await assert.rejects(parseInstagramExportFiles([mockFile('instagram_data.zip','')]),/Extract the Instagram ZIP archive first/);
});

test('route and syntax checks are part of Pages preflight',()=>{
  const workflow=read('./.github/workflows/pages-preflight.yml');
  assert.match(workflow,/node --check lwazi-followcheck\.js/);
  assert.match(workflow,/node --check lwazi-followcheck-import\.mjs/);
  assert.match(workflow,/node --test lwazi-followcheck\.test\.mjs/);
  assert.doesNotMatch(workflow,/tools\/followcheck\//);
});

test('Instagram profile reads both documented totals through a pinned Meta Graph API version',async t=>{
  const session={accessToken:'meta-test-token',expiresAt:Date.now()+60*86400000,longLived:true,createdAt:Date.now()};
  const env={
    INSTAGRAM_APP_ID:'test-app-id',
    INSTAGRAM_APP_SECRET:'test-app-secret',
    SITE_URL:'https://biglwa.com',
    STATE_SECRET:'test-state-secret',
    OAUTH_SESSIONS:{get:async key=>key==='session:orbit-test-session'?session:null}
  };
  const calls=[];
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input);calls.push(url);
    assert.equal(url.origin,'https://graph.instagram.com');
    assert.equal(url.pathname,'/v27.0/me','all Instagram Graph reads must use the pinned version');
    const fields=url.searchParams.get('fields');
    if(fields==='id,user_id,username')return Response.json({id:'app-scoped-id',user_id:'ig-user-id',username:'leianstanley'});
    if(fields==='name,profile_picture_url')return Response.json({id:'app-scoped-id',name:'Leian Stanley',profile_picture_url:'https://example.test/profile.jpg'});
    if(fields==='followers_count,follows_count,media_count')return Response.json({
      id:'app-scoped-id',user_id:'ig-user-id',followers_count:4011,follows_count:823,media_count:147
    });
    throw new Error('Unexpected Instagram Graph fields: '+fields);
  });
  const response=await instagramWorker.fetch(new Request('https://api.biglwa.com/instagram/profile',{
    headers:{Origin:'https://biglwa.com',Authorization:'Bearer orbit-test-session'}
  }),env);
  assert.equal(response.status,200);
  const profile=await response.json();
  assert.equal(profile.username,'leianstanley');
  assert.equal(profile.followers_count,4011);
  assert.equal(profile.follows_count,823);
  assert.equal(profile.following_count,823);
  assert.equal(profile.syncStatus.followers,'available');
  assert.equal(profile.syncStatus.following,'available');
  assert.equal(profile.syncStatus.apiVersion,'v27.0');
  assert.equal(calls.length,3);
  assert.ok(calls.every(url=>url.searchParams.get('access_token')==='meta-test-token'));
});
