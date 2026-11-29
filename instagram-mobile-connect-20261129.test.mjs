// Instagram phone/iOS connect repair regression.
// Covers the Archive popup dead end, bfcache-disabled connect links, short handoffs,
// and OAuth returns that land in a different browser context after iOS app switching.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';
import test from 'node:test';

const read = p => readFileSync(new URL('./' + p, import.meta.url), 'utf8');
const worker = read('cloudflare-worker-instagram.js');
const instagram = read('instagram-orbit.js');
const pages = read('module-pages.js');

test('Worker keeps phone OAuth returns long enough and can bind before Meta redirect', () => {
  assert.match(worker, /const OAUTH_RETURN_TTL = 600;/);
  assert.match(worker, /\(url\.pathname === '\/oauth\/bind' && request\.method === 'POST'\)/);
  assert.match(worker, /env\.OAUTH_SESSIONS\.put\('bind:' \+ ticket/);
  assert.match(worker, /JSON\.stringify\(\{ returnTo, createdAt: Date\.now\(\), firebaseUid \}\)/);
  assert.match(worker, /expirationTtl: OAUTH_RETURN_TTL/);
  assert.match(worker, /if \(saved\.firebaseUid\) await bindSessionToFirebase/);
  assert.match(worker, /const persisted = firebaseUid \? bound : !!current\?\.firebaseUid;/);
  assert.match(worker, /Instagram is linked to a different BIG LWA account\./);
  assert.doesNotMatch(worker, /'handoff:' \+ handoff, sessionId, \{ expirationTtl: 120 \}/);
  assert.match(worker, /'handoff:' \+ handoff, sessionId, \{ expirationTtl: OAUTH_RETURN_TTL \}\)/);
});

test('pre-bound Worker session cannot be stolen by a different Firebase member', async () => {
  const start = worker.indexOf('async function bindSessionToFirebase(');
  const end = worker.indexOf('async function exchangeHandoff(', start);
  assert.ok(start > 0 && end > start);
  const records = new Map([
    ['session:s1', JSON.stringify({ accessToken: 'provider', expiresAt: Date.now() + 600000 })]
  ]);
  const env = { OAUTH_SESSIONS: {
    async get(k, kind) { const v = records.get(k); return v == null ? null : kind === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { records.set(k, v); },
    async delete(k) { records.delete(k); }
  } };
  const bind = runInNewContext(worker.slice(start, end) + '\nbindSessionToFirebase', { env, Date, Number, Math, SESSION_TTL: 5184000 });
  assert.equal(await bind(env, 's1', 'member-b', Date.now() + 600000), true);
  assert.equal(records.get('firebase:member-b'), 's1');
  assert.equal(await bind(env, 's1', 'member-c', Date.now() + 600000), false);
  assert.equal(records.get('firebase:member-c'), undefined);
  assert.equal(JSON.parse(records.get('session:s1')).firebaseUid, 'member-b');
});

test('Instagram client survives iOS reloads and accepts a server-bound return', () => {
  assert.match(instagram, /PENDING_KEY = 'biglwaInstagramPending'/);
  assert.match(instagram, /sessionStorage\.setItem\(PENDING_KEY, JSON\.stringify\(\{ handoff: RETURNED_HANDOFF/);
  assert.match(instagram, /pending\.handoff\|\|''/);
  assert.match(instagram, /Date\.now\(\)-Number\(pending\.receivedAt\|\|Date\.now\(\)\)>600000/);
  assert.match(instagram, /BIND_KEY = 'biglwaInstagramBind'/);
  assert.match(instagram, /\/oauth\/bind/, 'mints a Firebase-bound ticket before leaving BIG LWA');
  assert.match(instagram, /\+ bind\);/, 'reuses the ticket on the OAuth start URL');
  assert.match(instagram, /if\(firebaseIdToken\)body\.firebaseIdToken=firebaseIdToken/);
  assert.match(instagram, /if\(!idToken\)\{[\s\S]*?return \{linked:true\}/);
  assert.match(instagram, /pageshow/, 're-arms connect links restored from the iOS back-forward cache');
  assert.match(instagram, /mintBindTicket\(\)\.catch/);
  // The deliberate personal-link action must still never open Business Login.
  const start = instagram.indexOf('  function connect(options)'), end = instagram.indexOf('  async function restore(', start);
  const redirects = [], routes = [];
  const window = { openBIGLWAModule: key => routes.push(key), location: { origin: 'https://biglwa.com', assign: url => redirects.push(url) } };
  const connect = runInNewContext(instagram.slice(start, end) + '\nconnect', { window, API: 'https://api.biglwa.com', status: () => {} });
  connect(); connect({ professional: false });
  assert.deepEqual(routes, ['orbit', 'orbit']);
  assert.equal(redirects.length, 0);
  connect({ professional: true });
  assert.equal(redirects.length, 1);
  assert.match(redirects[0], /\/oauth\/start\?return_to=/);
});

test('every Instagram connect entry point is live on touch devices', () => {
  assert.match(pages, /if\(k==='instagram'\)\{if\(clients\.instagram\?\.connect\)\{dismiss\(\);clients\.instagram\.connect\(\{professional:true\}\)\}/);
  assert.match(pages, /Live sync · pro/, 'Archive popup no longer offers a misleading plain Connect action');
  assert.match(pages, /Personal accounts can save a profile link in Orbit/);
  assert.match(pages, /\(!ORBIT_HANDS\(k\)&&k!=='instagram'\)/, 'Instagram connect is never disabled while its script settles');
  assert.match(pages, /if\(k==='instagram'\)\{location\.assign\('https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/oauth\/start/);
  assert.match(pages, /if\(k==='instagram'\)setTimeout\(\(\)=>\{if\(connect\.isConnected\)connect\.disabled=false\},0\)/);
  assert.match(pages, /pageshow.*button\.disabled=false/s, 'bfcache return re-enables provider links');
  assert.doesNotThrow(() => new Script(pages));
});

test('all entry shells serve the repaired Instagram and Orbit scripts', () => {
  for (const shell of ['index.html', '404.html', 'studio/index.html', 'live-studio-shell.html']) {
    const source = read(shell);
    assert.match(source, /instagram-orbit\.js\?[^"']*mobileconnect=20261129-1/, shell);
    assert.match(source, /module-pages\.js\?[^"']*mobileconnect=20261129-1/, shell);
  }
});
