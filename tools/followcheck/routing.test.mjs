import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('FollowCheck is launched from the existing Lwazi module', () => {
  const studioTools = read('../../tools-studio.js');
  const modulePages = read('../../module-pages.js');
  const card = studioTools.indexOf('lwazi-followcheck-card');
  const workshop = studioTools.indexOf('id="craftSuite"');

  assert.ok(card >= 0 && workshop > card, 'FollowCheck sits at the top of the Lwazi tools page');
  assert.match(studioTools, /href="\/tools\/followcheck\//, 'Lwazi links to the deployed FollowCheck route');
  assert.match(modulePages, /tools:"l'wazi"/i, 'the existing Studio module is labelled Lwazi');
  assert.match(modulePages, /tools-studio\.js\?[^']*followcheck=20261231-1/, 'Lwazi module import cache is refreshed');
  for (const path of ['../../index.html','../../studio/index.html','../../404.html','../../live-studio-shell.html']) {
    assert.match(read(path), /module-pages\.js\?[^\"]*lwaziFollowCheck=20261231-1/, path+' loads the refreshed Lwazi module');
  }
});

test('FollowCheck is consistently branded as a Lwazi utility', () => {
  const home = read('./../index.html');
  const page = read('./index.html');

  assert.match(home, /<title>L’wazi Utilities \| BIG LWA<\/title>/);
  assert.match(home, /BIG LWA · UTILITY ROOM/);
  assert.match(page, /<title>FollowCheck \| L’wazi by BIG LWA<\/title>/);
  assert.match(page, /SOCIAL UTILITY \/ FOLLOWCHECK/);
  assert.match(page, /href="\/tools\/">L’WAZI UTILITIES<\/a>/);
});

test('FollowCheck preserves local-only history and keeps unfollow actions manual', () => {
  const app = read('./followcheck.js');
  const worker = read('../../cloudflare-worker-instagram.js');

  assert.match(app, /localStorage\.setItem\(STORAGE_PREFIX/);
  assert.match(app, /if\(!state\.reviewOpened\)/, 'a profile must be opened before marking it unfollowed');
  assert.match(app, /window\.open\([^\n]*instagram\.com/);
  assert.doesNotMatch(app, /friendships\/(?:create|destroy)/i);
  assert.match(worker, /followers_count,follows_count,media_count/);
  assert.match(worker, /profile\.following_count=profile\.follows_count/);
});
