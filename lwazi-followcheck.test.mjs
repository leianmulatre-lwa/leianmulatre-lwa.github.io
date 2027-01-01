import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');

test('FollowCheckR is an in-page Lwazi series block, not a separate route',()=>{
  const craft=read('./tools-craft.js');
  const module=read('./tools-studio.js');
  const router=read('./module-pages.js');
  const craftStyles=read('./tools-craft.css');
  assert.match(craft,/craft-followcheck-series/);
  assert.match(craft,/data-craft-followcheck-open/);
  assert.match(craft,/craftFollowCheckPanel/);
  assert.match(craft,/lwazi-followcheck\.js/);
  assert.match(craft,/followcheckR=20261231-2/);
  assert.match(craftStyles,/craft-followcheck-series/);
  assert.match(module,/followcheckR=20261231-2/);
  assert.match(router,/followcheckR=20261231-2/);
  for(const shell of ['./index.html','./studio/index.html','./404.html','./live-studio-shell.html']){
    assert.match(read(shell),/module-pages\.js\?[^"'<> ]*lwaziFollowCheckR=20261231-2/,shell+' refreshes the Lwazi module cache');
  }
  assert.doesNotMatch(module,/href=["']\/tools\/followcheck\//);
  assert.doesNotMatch(router,/href=["']\/tools\/followcheck\//);
  for(const path of ['./tools/index.html','./tools/followcheck/index.html','./tools/followcheck/followcheck.js','./tools/followcheck/followcheck.css','./tools/followcheck/routing.test.mjs']){
    assert.equal(existsSync(new URL(path,import.meta.url)),false,path+' must no longer exist');
  }
});

test('FollowCheckR reads the current Orbit session and Meta profile, without requesting exports',()=>{
  const app=read('./lwazi-followcheck.js');
  assert.match(app,/\/session\/account/);
  assert.match(app,/\/instagram\/profile/);
  assert.match(app,/getIdToken\(\)/);
  assert.match(app,/profile\.followers_count/);
  assert.match(app,/profile\.follows_count/);
  assert.doesNotMatch(app,/type=["']file["']/i);
  assert.doesNotMatch(app,/friendships\/(?:create|destroy)/i);
  assert.doesNotMatch(app,/followers_.*\.json|following\.json/i);
  assert.match(app,/does not document a general unfollow mutation/i);
  const workerSource=read('./cloudflare-worker-instagram.js');
  assert.ok(workerSource.includes("const INSTAGRAM_API_VERSION = 'v27.0'"));
  assert.match(workerSource,/function versionedInstagramGraphPath/);
  assert.match(workerSource,/followingError/);
});

test('FollowCheckR route and syntax checks are part of Pages preflight',()=>{
  const workflow=read('./.github/workflows/pages-preflight.yml');
  assert.match(workflow,/node --check lwazi-followcheck\.js/);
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

