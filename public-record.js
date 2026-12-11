/* Public record · BIG LWA. A member chooses which existing public profile fields
   and already-approved media may appear on their signed-out public page. The
   browser can only save a draft for its own uid; publication is a server write
   performed with Firebase Admin credentials, never a client Firestore write. */
import { readMediaState, updateMediaState } from './profile-media-state.js';

const FEED_ORIGIN = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev';
const FEED_HOST = 'biglwa-instagram-api.leianmulatre-284.workers.dev';
const USERNAME = /^[A-Za-z0-9._-]{5,24}$/;
const SONA = /^https:\/\/(?:www\.)?360sona\.com\/(?:w\/[a-zA-Z0-9_-]{4,64}|s\/[a-zA-Z0-9_-]{12})\/?(?:[?#].*)?$/;
const FIELD_KEYS = ['name', 'bio', 'location', 'website', 'mood', 'photo', 'images'];
const AUDIENCES = new Set(['public', 'members', 'private']);
const fail = (message, status = 400) => { throw Object.assign(Error(message), { publicMessage: message, status }); };
const text = value => typeof value === 'string' ? value.trim() : '';
function decode(value) {
  try { return decodeURIComponent(value); }
  catch { fail('Invalid image selection.'); }
}

/* Compact Firebase Admin REST helpers. Deliberately local to this module: the
   Worker stays the single place that owns credentials and token verification. */
let serviceTokenCache = { value: '', expiresAt: 0 };
function base64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function serviceToken(env) {
  const now = Date.now();
  if (serviceTokenCache.value && serviceTokenCache.expiresAt > now + 60000) return serviceTokenCache.value;
  if (!env.FIREBASE_SERVICE_ACCOUNT) fail('Public record storage is not configured yet.', 503);
  let account;
  try { account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); }
  catch { fail('Public record credentials are invalid.', 503); }
  const issued = Math.floor(now / 1000);
  const encode = value => base64Url(new TextEncoder().encode(JSON.stringify(value)));
  const unsigned = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: issued,
    exp: issued + 3600
  });
  let key;
  try {
    const pem = String(account.private_key || '')
      .replace(/-----BEGIN PRIVATE KEY-----/g, '')
      .replace(/-----END PRIVATE KEY-----/g, '')
      .replace(/\s+/g, '');
    const binary = atob(pem), bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    key = await crypto.subtle.importKey('pkcs8', bytes,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  } catch { fail('Public record credentials are invalid.', 503); }
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const form = new URLSearchParams();
  form.set('grant_type', 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  form.set('assertion', unsigned + '.' + base64Url(new Uint8Array(signature)));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) fail('Public record credentials were refused.', 503);
  serviceTokenCache = {
    value: body.access_token,
    expiresAt: now + Math.max(60, (Number(body.expires_in) || 3600) - 60) * 1000
  };
  return serviceTokenCache.value;
}
function toFirestore(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value)
    ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toFirestore) } };
  if (typeof value === 'object') {
    const fields = {};
    for (const [key, item] of Object.entries(value)) fields[key] = toFirestore(item);
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}
function fromFirestore(value) {
  if (!value || typeof value !== 'object') return null;
  if ('stringValue' in value) return String(value.stringValue);
  if ('booleanValue' in value) return value.booleanValue === true;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return String(value.timestampValue);
  if ('mapValue' in value) return fromFields(value.mapValue?.fields || {});
  if ('arrayValue' in value) return (value.arrayValue?.values || []).map(fromFirestore);
  return null;
}
function fromFields(fields) {
  const result = {};
  for (const [key, value] of Object.entries(fields || {})) result[key] = fromFirestore(value);
  return result;
}
const firestoreBase = env => 'https://firestore.googleapis.com/v1/projects/' +
  encodeURIComponent(String(env.FIREBASE_PROJECT_ID || 'biglwa')) + '/databases/(default)/documents';
function documentUrl(env, path) {
  return firestoreBase(env) + '/' + String(path).split('/').map(encodeURIComponent).join('/');
}
const storageFail = () => fail('Public record storage is unavailable.', 503);
export async function firestoreGet(env, path) {
  const token = await serviceToken(env);
  const response = await fetch(documentUrl(env, path), { headers: { Authorization: 'Bearer ' + token } });
  if (response.status === 404) return null;
  if (!response.ok) storageFail();
  return fromFields((await response.json().catch(() => ({}))).fields || {});
}
// Write to the existing public ledger using server credentials and server time.
export async function createGuestCheckEntry(env,ownerUid,entry){
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(ownerUid))fail('Invalid Studio.',400);
  const token=await serviceToken(env);
  const url=new URL(documentUrl(env,'guestCheckEntries/'+ownerUid+'/entries'));
  url.searchParams.set('documentId',crypto.randomUUID());
  const fields=Object.fromEntries(Object.entries(entry).map(([key,value])=>[key,toFirestore(value)]));
  fields.createdAt={timestampValue:new Date().toISOString()};
  const response=await fetch(url.toString(),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({fields})});
  if(!response.ok)fail('Guest Check storage is temporarily unavailable.',503);
}
async function firestorePatch(env, path, patch) {
  const keys = Object.keys(patch);
  if (!keys.length) return;
  const token = await serviceToken(env);
  const url = new URL(documentUrl(env, path));
  for (const key of keys) url.searchParams.append('updateMask.fieldPaths', key);
  const response = await fetch(url.toString(), {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(keys.map(key => [key, toFirestore(patch[key])])) })
  });
  if (!response.ok) storageFail();
}
async function firestoreCreate(env, collection, data, documentId) {
  const token = await serviceToken(env);
  const url = new URL(firestoreBase(env) + '/' + encodeURIComponent(collection));
  if (documentId) url.searchParams.set('documentId', documentId);
  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toFirestore(value)])) })
  });
  if (response.status === 409) return false;
  if (!response.ok) storageFail();
  return true;
}
async function firestoreDelete(env, path) {
  const token = await serviceToken(env);
  const response = await fetch(documentUrl(env, path), {
    method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
  });
  if (response.status === 404) return false;
  if (!response.ok) storageFail();
  return true;
}

function recordBucket(env) {
  const bucket = env.WALLPAPER_BUCKET || env.MEDIA_BUCKET || env.R2_BUCKET;
  if (!bucket) fail('Account media is unavailable.', 503);
  return bucket;
}
async function readInput(request) {
  const reader = request.body?.getReader();
  let total = 0;
  const chunks = [];
  if (reader) for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > 12000) { await reader.cancel(); fail('Public record update is too large.', 413); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  let input;
  try { input = JSON.parse(new TextDecoder().decode(bytes)); }
  catch { fail('Invalid public record update.'); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Invalid public record update.');
  return input;
}
async function requireOwner(env, uid, username) {
  const name = String(username || '');
  if (!USERNAME.test(name)) fail('Invalid username.');
  const profile = await firestoreGet(env, 'usernames/' + name);
  if (!profile || profile.uid !== uid) fail('That username belongs to another account.', 403);
  return profile;
}
function validFields(value) {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) fail('Invalid field audience.');
  const entries = Object.entries(value);
  if (entries.length > FIELD_KEYS.length) fail('Too many field audiences.');
  const fields = {};
  for (const [key, audience] of entries) {
    if (!FIELD_KEYS.includes(key) || !AUDIENCES.has(audience)) fail('Invalid field audience.');
    fields[key] = audience;
  }
  return fields;
}
async function feedImageName(url, uid, bucket) {
  let parsed;
  try { parsed = new URL(url); }
  catch { fail('Choose media saved to your BIG LWA account.'); }
  if (parsed.protocol !== 'https:' || parsed.hostname !== FEED_HOST)
    fail('Choose media saved to your BIG LWA account.');
  const match = /^\/media\/feed-image\/([^/]+)\/([^/]+)$/.exec(parsed.pathname);
  if (!match || decode(match[1]) !== uid) fail('This image belongs to another account.', 403);
  const name = decode(match[2]);
  if (!/^[A-Za-z0-9._-]{1,120}$/.test(name)) fail('Invalid image selection.');
  const object = await bucket.head('feed-images/' + uid + '/' + name);
  if (!object || object.customMetadata?.uid !== uid) fail('This image could not be found.', 404);
  if (object.customMetadata?.state !== 'approved') fail('This media was flagged and cannot be published yet.', 403);
  return name;
}
async function validImages(value, env, uid) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 12) fail('Choose up to 12 public record images.');
  const bucket = recordBucket(env), images = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail('Invalid image selection.');
    const url = String(item.url || '');
    if (url.length > 500 || typeof item.public !== 'boolean') fail('Invalid image selection.');
    const caption = item.caption === undefined || item.caption === null ? '' : String(item.caption);
    if (caption.length > 80) fail('Caption is too long.');
    if (SONA.test(url)) images.push({ url, caption, public: item.public });
    else {
      await feedImageName(url, uid, bucket);
      images.push({ url, caption, public: item.public });
    }
  }
  return images;
}
async function publicRead(request, env, json, segment) {
  if (segment && !USERNAME.test(segment)) fail('Invalid username.');
  if (!segment) return json({ ok: false, record: null }, 200, request, env);
  const record = await firestoreGet(env, 'publicRecords/' + segment);
  return json(record ? { ok: true, record } : { ok: false, record: null }, 200, request, env);
}
async function draftGet(request, env, json, uid) {
  const bucket = recordBucket(env), url = new URL(request.url);
  const data = await readMediaState(bucket, uid);
  const username = url.searchParams.get('username') || data.publicRecordDraft?.username || '';
  if (!USERNAME.test(String(username))) fail('Choose a username first.');
  const profile = await requireOwner(env, uid, username);
  const availableImages = [];
  try {
    const prefix = 'feed-images/' + uid + '/';
    const listed = await bucket.list({ prefix, limit: 24 });
    for (const object of listed.objects || []) {
      if (availableImages.length >= 24) break;
      const metadata = object.customMetadata || {};
      if (metadata.uid !== uid || metadata.state !== 'approved') continue;
      const name = object.key.slice(prefix.length);
      if (!/^[A-Za-z0-9._-]{1,120}$/.test(name)) continue;
      availableImages.push({
        url: FEED_ORIGIN + '/media/feed-image/' + encodeURIComponent(uid) + '/' + encodeURIComponent(name),
        caption: text(metadata.caption).slice(0, 80) || name, public: false
      });
    }
  } catch { /* A partial R2 listing must not break the draft read. */ }
  const avatar = profile.studioAvatarPublic;
  if (avatar && typeof avatar === 'object' && avatar.type === 'sona360' && SONA.test(String(avatar.url || '')))
    availableImages.push({ url: String(avatar.url), caption: '360sona avatar', public: false });
  return json({
    ok: true, username, draft: data.publicRecordDraft || null, availableImages,
    pushedAt: data.publicRecordPushedAt || null, published: data.publicRecordPublished === true
  }, 200, request, env);
}
async function draftSave(request, env, json, uid) {
  const input = await readInput(request);
  const username = String(input.username || '');
  await requireOwner(env, uid, username);
  const fields = validFields(input.fields);
  const images = await validImages(input.images, env, uid);
  const nameSource=input.nameSource==='chosen'?'chosen':'profile';
  const draft = { username, fields, images, nameSource, updatedAt: Date.now() };
  const state = await updateMediaState(recordBucket(env), uid, {
    publicRecordDraft: draft, publicRecordDraftChangedAt: Date.now()
  });
  return json({ ok: true, draft: state.publicRecordDraft }, 200, request, env);
}
async function push(request, env, json, uid) {
  const input = await readInput(request);
  const username = String(input.username || '');
  const profile = await requireOwner(env, uid, username);
  const bucket = recordBucket(env), data = await readMediaState(bucket, uid), draft = data.publicRecordDraft;
  if (!draft || typeof draft !== 'object') fail('Save a public record draft first.');
  if (draft.username && draft.username !== username) fail('Draft is for another username.');
  const fields = {}, publicFieldKeys = [];
  let chosenPublicName='';
  if(draft.nameSource==='chosen'){
    const owner=await firestoreGet(env,'users/'+uid);
    if(owner?.chosenNameAudience!=='public'||profile.accountVisibility==='private'||!text(owner?.chosenName)||draft.fields?.name!=='public')fail('Choose Everyone in Edit profile and mark Name Public before pushing a chosen name.',403);
    chosenPublicName=text(owner.chosenName).slice(0,60);
  }
  const chosenImages = (Array.isArray(draft.images) ? draft.images : [])
    .filter(image => image && image.public === true)
    .map(image => ({ url: String(image.url || ''), caption: text(image.caption).slice(0, 80) }));
  for (const key of FIELD_KEYS) {
    if (draft.fields?.[key] !== 'public') continue;
    if (key === 'images') {
      if (!chosenImages.length) continue;
      fields.images = chosenImages;
    } else {
      const source = text(key === 'name' && chosenPublicName ? chosenPublicName : key === 'photo' ? profile.profilePhotoUrl : profile[key]);
      if (!source) continue;
      fields[key] = source;
    }
    publicFieldKeys.push(key);
  }
  const now = new Date().toISOString();
  const existingRecord = await firestoreGet(env, 'publicRecords/' + username);
  const version = Math.max(Number(profile.publicRecordVersion) || 0,
    Number(existingRecord?.version) || 0) + 1;
  await firestorePatch(env, 'usernames/' + username, {
    publicRecordFields: publicFieldKeys, publicRecordPublished: true,
    publicRecordPushedAt: now, publicRecordVersion: version
  });
  const record = {
    uid, usernameLower: username.toLowerCase(), fields, chosenImages, pushedAt: now, version
  };
  if (existingRecord) await firestorePatch(env, 'publicRecords/' + username, record);
  else await firestoreCreate(env, 'publicRecords', record, username);
  await firestoreCreate(env, 'publicRecordAudits', {
    uid, username, action: 'push', fieldNames: publicFieldKeys, imageCount: chosenImages.length, at: now
  });
  await updateMediaState(bucket, uid, {
    publicRecordPushedAt: now, publicRecordPublished: true, publicRecordDraft: { ...draft, username }
  });
  return json({
    ok: true, username, pushedAt: now, fields: publicFieldKeys,
    imageCount: chosenImages.length, profileUrl: '/' + encodeURIComponent(username)
  }, 200, request, env);
}
async function unpublish(request, env, json, uid) {
  const input = await readInput(request);
  const username = String(input.username || '');
  await requireOwner(env, uid, username);
  const now = new Date().toISOString();
  await firestoreDelete(env, 'publicRecords/' + username);
  await firestorePatch(env, 'usernames/' + username, {
    publicRecordFields: [], publicRecordPublished: false,
    publicRecordPushedAt: null, publicRecordUnpublishedAt: now
  });
  await firestoreCreate(env, 'publicRecordAudits', {
    uid, username, action: 'unpublish', fieldNames: [], imageCount: 0, at: now
  });
  await updateMediaState(recordBucket(env), uid, { publicRecordPublished: false, publicRecordPushedAt: null });
  return json({ ok: true, username }, 200, request, env);
}

export async function publicRecordRoute(request, env, { user, json, preflight, allowed }) {
  if (request.method === 'OPTIONS') return preflight(request, env);
  const base = '/media/public-record', path = new URL(request.url).pathname;
  const segment = path === base ? '' : path.startsWith(base + '/') ? path.slice(base.length + 1) : '';
  // Anonymous freshness reads are deliberately narrow: one known username, GET only.
  if (request.method === 'GET' && segment !== 'draft' && !segment.includes('/'))
    return publicRead(request, env, json, segment);
  if (!allowed(request, env)) fail('Origin not allowed.', 403);
  const { uid } = await user(request, env);
  if (!uid) fail('Sign in to use your public record.', 401);
  if (request.method === 'GET' && segment === 'draft') return draftGet(request, env, json, uid);
  if (request.method === 'POST' && segment === 'draft') return draftSave(request, env, json, uid);
  if (request.method === 'POST' && segment === 'push') return push(request, env, json, uid);
  if (request.method === 'POST' && segment === 'unpublish') return unpublish(request, env, json, uid);
  fail('Unsupported request.', 405);
}
