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
});

test('FollowCheckR route and syntax checks are part of Pages preflight',()=>{
  const workflow=read('./.github/workflows/pages-preflight.yml');
  assert.match(workflow,/node --check lwazi-followcheck\.js/);
  assert.match(workflow,/node --test lwazi-followcheck\.test\.mjs/);
  assert.doesNotMatch(workflow,/tools\/followcheck\//);
});
