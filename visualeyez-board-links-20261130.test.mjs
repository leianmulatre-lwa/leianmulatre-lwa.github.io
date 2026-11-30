import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';

const read = name => readFileSync(new URL('./' + name, import.meta.url), 'utf8');
const canvas = read('project-canvas.js');
const publisher = read('collective-publish.js');
const worker = read('cloudflare-worker-instagram.js');

test('Visualeyez board imports and paste handlers stay valid JavaScript', () => {
  for (const [name, source] of [
    ['project-canvas.js', canvas],
    ['collective-publish.js', publisher]
  ]) {
    assert.doesNotThrow(() => new vm.Script(source, {filename: name}), name + ' syntax');
  }
  assert.doesNotThrow(() => execFileSync(process.execPath, [
    '--check', fileURLToPath(new URL('./cloudflare-worker-instagram.js', import.meta.url))
  ], {stdio: 'pipe'}), 'cloudflare-worker-instagram.js syntax');
});

test('board links become metadata cards, never frames', () => {
  assert.match(canvas, /data-add="board"/);
  assert.match(canvas, /function addBoardLink/);
  assert.match(canvas, /type:'board'/);
  assert.match(canvas, /Open board/);
  assert.match(canvas, /contentType/);
  assert.doesNotMatch(canvas, /<iframe/i);
  assert.doesNotMatch(canvas, /app\.milanote\.com\/media-service\/api\/oembed/);
});

test('pasted image files and links are handled in the canvas', () => {
  assert.match(canvas, /addEventListener\('paste'/);
  assert.match(canvas, /clipboardData/);
  assert.match(canvas, /uploadProjectImage\(file\)/);
  assert.match(canvas, /appendImage\(m\.url/);
  assert.match(canvas, /input,textarea,select,\[contenteditable="true"\]/);
});

test('Milanote metadata comes from the Worker, not an embedded board', () => {
  const start = worker.indexOf('async function mediaLinkPreview');
  const end = worker.indexOf('// Profile music lives', start);
  assert.ok(start >= 0 && end > start, 'mediaLinkPreview is present');
  const route = worker.slice(start, end);
  assert.match(route, /requireOrigin\(request, env\)/);
  assert.match(route, /await mediaUser\(request, env\)/);
  assert.match(route, /mediaSafePreviewUrl/);
  assert.match(route, /media-service\/api\/oembed/);
  assert.match(route, /author_name/);
  assert.match(route, /provider_name/);
  assert.match(route, /thumbnail_url/);
  assert.match(route, /contentType/);
  assert.doesNotMatch(route, /<iframe|html:/);
  assert.match(publisher, /provider:provider\|\|String\(data\.provider/);
  assert.match(publisher, /window\.__biglwaCollectivePublish=\{[^}]*linkPreview/);
});

test('all four shells load the cache-busted board-link code', () => {
  for (const shell of ['index.html', '404.html', 'live-studio-shell.html', 'studio/index.html']) {
    const html = read(shell);
    assert.match(html, /project-canvas\.js\?v=[^"']*creative=20261130-board-1/, shell + ' project canvas');
    assert.match(html, /collective-publish\.js\?v=[^"']*boardlinks=20261130-1/, shell + ' link publisher');
  }
});
