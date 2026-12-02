import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { publicRecordRoute } from './public-record.js';

/* Dependency-free harness: in-memory R2 + Firestore REST, injected auth/origin
   helpers, no network and no production credentials. */
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});
const files = new Map();
let etagCounter = 0;
function seed(key, metadata) {
  files.set(key, { value: 'binary', etag: String(++etagCounter), metadata: { customMetadata: metadata } });
}
seed('feed-images/uid-a/sunset.jpg', { uid: 'uid-a', state: 'approved', caption: 'Sunset' });
seed('feed-images/uid-a/quiet.jpg', { uid: 'uid-a', state: 'approved' });
seed('feed-images/uid-a/pending.jpg', { uid: 'uid-a', state: 'pending' });
seed('feed-images/uid-b/foreign.jpg', { uid: 'uid-b', state: 'approved' });
const bucket = {
  async get(key) {
    const object = files.get(key);
    return object ? { etag: object.etag, json: async () => JSON.parse(object.value) } : null;
  },
  async head(key) { return files.get(key)?.metadata || null; },
  async list({ prefix = '', limit = 100 } = {}) {
    return { objects: [...files.entries()]
      .filter(([key]) => key.startsWith(prefix)).slice(0, limit)
      .map(([key, object]) => ({ key, customMetadata: object.metadata?.customMetadata })) };
  },
  async put(key, value, options = {}) {
    const old = files.get(key);
    if (options.onlyIf?.etagMatches && old?.etag !== options.onlyIf.etagMatches) return null;
    if (options.onlyIf?.etagDoesNotMatch === '*' && old) return null;
    const object = { value, etag: String(++etagCounter) };
    files.set(key, object);
    return object;
  }
};

const docs = new Map();
const toValue = value => {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  const fields = {};
  for (const [key, item] of Object.entries(value)) fields[key] = toValue(item);
  return { mapValue: { fields } };
};
const fromValue = value => {
  if (!value || typeof value !== 'object') return null;
  if ('stringValue' in value) return String(value.stringValue);
  if ('booleanValue' in value) return value.booleanValue === true;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('nullValue' in value) return null;
  if ('mapValue' in value) {
    const result = {};
    for (const [key, item] of Object.entries(value.mapValue?.fields || {})) result[key] = fromValue(item);
    return result;
  }
  if ('arrayValue' in value) return (value.arrayValue?.values || []).map(fromValue);
  return null;
};
const fromFields = fields => Object.fromEntries(
  Object.entries(fields || {}).map(([key, value]) => [key, fromValue(value)]));
let autoId = 0;
const docFields = doc => toValue(doc).mapValue?.fields || {};
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(String(input)), method = init.method || 'GET';
  if (url.origin === 'https://oauth2.googleapis.com' && url.pathname === '/token')
    return Response.json({ access_token: 'admin-token', expires_in: 3600 });
  if (url.hostname === 'firestore.googleapis.com') {
    assert.equal(init.headers?.Authorization, 'Bearer admin-token', 'Admin token must be attached');
    const match = /^\/v1\/projects\/[^/]+\/databases\/\(default\)\/documents\/(.*)$/.exec(url.pathname);
    assert.ok(match, 'Unexpected Firestore path ' + url.pathname);
    const path = match[1].split('/').map(decodeURIComponent).join('/');
    if (method === 'GET') {
      const doc = docs.get(path);
      return doc ? Response.json({ fields: docFields(doc) }) : new Response('', { status: 404 });
    }
    if (method === 'PATCH') {
      assert.ok(url.searchParams.getAll('updateMask.fieldPaths').length > 0, 'PATCH needs an updateMask');
      const patch = fromFields(JSON.parse(init.body).fields);
      docs.set(path, { ...(docs.get(path) || {}), ...patch });
      return Response.json({ fields: docFields(docs.get(path)) });
    }
    if (method === 'POST') {
      const data = fromFields(JSON.parse(init.body).fields);
      const name = path + '/' + (url.searchParams.get('documentId') || 'audit-' + (++autoId));
      docs.set(name, data);
      return Response.json({ name, fields: docFields(data) });
    }
    if (method === 'DELETE') {
      docs.delete(path);
      return new Response('', { status: 200 });
    }
  }
  throw Error('Unexpected fetch ' + method + ' ' + url);
};
const photoUrl = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-photo/uid-a/photo.jpg';
const feedUrl = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/feed-image/uid-a/sunset.jpg';
const quietUrl = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/feed-image/uid-a/quiet.jpg';
const pendingUrl = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/feed-image/uid-a/pending.jpg';
const foreignUrl = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/feed-image/uid-b/foreign.jpg';
const sonaUrl = 'https://www.360sona.com/w/abcd1234';
docs.set('usernames/alice', {
  uid: 'uid-a', username: 'alice', name: 'Alice', bio: 'Designer', location: 'Nairobi',
  website: 'https://alice.example', mood: 'calm', profilePhotoUrl: photoUrl,
  studioAvatarPublic: { type: 'sona360', url: sonaUrl }
});
docs.set('usernames/bobby', { uid: 'uid-b', username: 'bobby', name: 'Bob' });
docs.set('publicRecords/alice', {
  uid: 'uid-a', usernameLower: 'alice', fields: { name: 'Stale' }, chosenImages: [],
  pushedAt: 'yesterday', version: 1
});

const env = {
  SITE_URL: 'https://biglwa.com', WALLPAPER_BUCKET: bucket,
  FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'test@biglwa.example', private_key: privateKey })
};
let uid = 'uid-a';
const helpers = {
  user: async request => {
    if (request.headers.get('Authorization') !== 'Bearer good')
      throw Object.assign(Error('Sign in'), { status: 401 });
    return { uid, email: uid + '@example.com' };
  },
  json: (body, status = 200) => Response.json(body, { status }),
  preflight: () => new Response(null, { status: 204 }),
  allowed: request => request.headers.get('Origin') === 'https://biglwa.com'
};
async function call(path, { method = 'GET', body, origin = 'https://biglwa.com', token = 'Bearer good' } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (token) headers.Authorization = token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await publicRecordRoute(
    new Request('https://api.biglwa.com/media/public-record' + path, {
      method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    }), env, helpers);
  return response.json();
}

try {
  // Anonymous freshness read: no Origin, no token, and no stale local mirror.
  assert.equal((await call('/alice', { origin: null, token: null })).record.fields.name, 'Stale');
  assert.deepEqual(await call('/nobody', { origin: null, token: null }), { ok: false, record: null });
  console.log('PASS Public record: unsigned freshness read, missing record has no draft data');

  await assert.rejects(call('/draft', { origin: 'https://evil.example' }), /Origin not allowed/);
  await assert.rejects(call('/draft', { token: null }), /Sign in/);
  await assert.rejects(call('/draft', { method: 'POST', body: { username: 'alice' }, token: null }), /Sign in/);
  console.log('PASS Public record: writes bind to an allowed origin and a verified token');

  await assert.rejects(call('/draft?username=bobby'), /another account/);
  await assert.rejects(call('/draft', { method: 'POST', body: { username: 'bobby', fields: {}, images: [] } }), /another account/);
  await assert.rejects(call('/push', { method: 'POST', body: { username: 'bobby' } }), /another account/);
  console.log('PASS Public record: username must be owned by the authenticated uid');

  await assert.rejects(call('/draft', {
    method: 'POST', body: { username: 'alice', fields: { name: 'everyone' }, images: [] }
  }), /Invalid field audience/);
  await assert.rejects(call('/draft', {
    method: 'POST', body: { username: 'alice', fields: {}, images: [{ url: 'https://evil.example/pic.jpg', public: true }] }
  }), /Choose media saved/);
  await assert.rejects(call('/draft', {
    method: 'POST', body: { username: 'alice', fields: {}, images: [{ url: foreignUrl, public: true }] }
  }), /another account/);
  await assert.rejects(call('/draft', {
    method: 'POST', body: { username: 'alice', fields: {}, images: [{ url: pendingUrl, public: true }] }
  }), /flagged/);
  const draft = await call('/draft', {
    method: 'POST', body: {
      username: 'alice',
      fields: { name: 'public', bio: 'members', location: 'public', website: 'private', mood: 'public', photo: 'public', images: 'public' },
      images: [
        { url: feedUrl, caption: 'Sunset', public: true },
        { url: sonaUrl, public: true },
        { url: quietUrl, public: false }
      ]
    }
  });
  assert.equal(draft.draft.images.length, 3);
  const fresh = await call('/draft?username=alice');
  assert.equal(fresh.draft.username, 'alice');
  assert.ok(fresh.availableImages.some(image => image.url === feedUrl));
  assert.ok(fresh.availableImages.some(image => image.url === sonaUrl));
  assert.ok(!fresh.availableImages.some(image => image.url === pendingUrl));
  console.log('PASS Public record: draft rejects hotlinks, foreign/pending media and invalid audiences');

  const pushed = await call('/push', { method: 'POST', body: { username: 'alice' } });
  assert.deepEqual(pushed.fields, ['name', 'location', 'mood', 'photo', 'images']);
  assert.equal(pushed.imageCount, 2);
  const record = docs.get('publicRecords/alice');
  assert.equal(record.uid, 'uid-a');
  assert.equal(record.usernameLower, 'alice');
  assert.equal(record.version, 2);
  assert.equal(record.fields.name, 'Alice');
  assert.equal(record.fields.location, 'Nairobi');
  assert.equal(record.fields.photo, photoUrl);
  assert.equal(record.fields.images.length, 2);
  assert.ok(!Object.hasOwn(record.fields, 'bio'));
  assert.ok(!Object.hasOwn(record.fields, 'website'));
  assert.deepEqual(record.chosenImages.map(image => image.url), [feedUrl, sonaUrl]);
  assert.equal(docs.get('usernames/alice').publicRecordPublished, true);
  assert.equal(docs.get('usernames/alice').publicRecordVersion, 2);
  assert.equal(docs.get('usernames/alice').name, 'Alice', 'Source profile fields are never blanked');
  const auditNames = [...docs.keys()].filter(key => key.startsWith('publicRecordAudits/'));
  assert.equal(auditNames.length, 1);
  assert.equal(docs.get(auditNames[0]).action, 'push');
  assert.equal(docs.get(auditNames[0]).imageCount, 2);
  assert.equal((await call('/alice', { origin: null, token: null })).record.fields.name, 'Alice');
  assert.equal(JSON.parse(files.get('profile-media-state/uid-a.json').value).publicRecordPublished, true);
  console.log('PASS Public record: push copies only public fields/images, versions, audits and publishes');

  assert.equal((await call('/unpublish', { method: 'POST', body: { username: 'alice' } })).ok, true);
  assert.ok(!docs.has('publicRecords/alice'));
  assert.equal((await call('/alice', { origin: null, token: null })).record, null);
  assert.equal(docs.get('usernames/alice').publicRecordPublished, false);
  assert.deepEqual(docs.get('usernames/alice').publicRecordFields, []);
  assert.ok([...docs.keys()].some(key => key.startsWith('publicRecordAudits/') && docs.get(key).action === 'unpublish'));
  assert.equal(JSON.parse(files.get('profile-media-state/uid-a.json').value).publicRecordPushedAt, null);
  console.log('PASS Public record: unpublish removes the public doc, records an audit and updates R2');

  // Never publish a restricted chosen name, even when requested directly.
  docs.set('users/uid-a', {name:'Prior name',chosenName:'Aster',chosenNameAudience:'private'});
  await call('/draft', {method:'POST',body:{username:'alice',fields:{name:'public'},images:[],nameSource:'chosen'}});
  await assert.rejects(call('/push', {method:'POST',body:{username:'alice'}}), /Choose Everyone/);
  assert.ok(!docs.has('publicRecords/alice'));
  docs.get('users/uid-a').chosenNameAudience='selected';
  await assert.rejects(call('/push', {method:'POST',body:{username:'alice'}}), /Choose Everyone/);
  assert.ok(!docs.has('publicRecords/alice'));
  docs.get('users/uid-a').chosenNameAudience='public';
  await call('/push', {method:'POST',body:{username:'alice'}});
  assert.equal(docs.get('publicRecords/alice').fields.name,'Aster');
  assert.ok(!JSON.stringify(docs.get('publicRecords/alice')).includes('Prior name'));
  await call('/unpublish',{method:'POST',body:{username:'alice'}});
  console.log('PASS Chosen-name publication consent');

  uid = 'uid-b';
  await assert.rejects(call('/push', { method: 'POST', body: { username: 'alice' } }), /another account/);
  await assert.rejects(call('/draft', {
    method: 'POST', body: { username: 'bobby', fields: {}, images: [{ url: feedUrl, public: true }] }
  }), /another account/);
  const bobDraft = await call('/draft', {
    method: 'POST', body: { username: 'bobby', fields: { name: 'public' }, images: [] }
  });
  assert.equal(bobDraft.draft.username, 'bobby');
  uid = 'uid-a';
  const aliceDraft = await call('/draft');
  assert.equal(aliceDraft.draft.username, 'alice');
  assert.equal(aliceDraft.published, false);
  await assert.rejects(call('/', { method: 'DELETE' }), /Unsupported request/);
  console.log('PASS Public record: cross-uid isolation and unsupported method guard');
} finally {
  globalThis.fetch = originalFetch;
}
