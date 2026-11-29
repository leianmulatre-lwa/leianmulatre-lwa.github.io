#!/usr/bin/env node
/* BIG LWA public record · big law — build-time static page generator.
 *
 * Read-only from Firestore REST; writes only to public-records/.
 * Usage: FIREBASE_SERVICE_ACCOUNT='{"project_id":...}' node scripts/generate-public-records.mjs
 * The service account is never logged or written to disk.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { webcrypto } from 'node:crypto';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestDir = path.join(repoRoot, 'public-records');
const siteOrigin = 'https://biglwa.com';
const tokenAudience = 'https://oauth2.googleapis.com/token';
const firestoreRoot = 'https://firestore.googleapis.com/v1';
const collection = 'publicRecords';
const cryptoApi = globalThis.crypto?.subtle ? globalThis.crypto : webcrypto;

// Only these already-public fields may appear on a generated page.
const publicTextFields = ['name', 'bio', 'location', 'website', 'mood'];
const usernamePattern = /^[A-Za-z0-9._-]{5,24}$/;
const workerMediaPattern = /^https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/(?:profile-photo|feed-image)\//;
const sonaMediaPattern = /^https:\/\/(?:www\.)?360sona\.com\/(?:w\/[a-zA-Z0-9_-]{4,64}|s\/[a-zA-Z0-9_-]{12})\/?(?:[?#].*)?$/;
const maxChosenImages = 24;
const reservedUsernames = new Set(['404','about','accept-terms','account','actions','admin','advertise','affidavit','api','app','archive','assets','auth','automations','avatar','boards','bootstrap-v2','docs','discover','free-content-customization','free-knowledge','free-media-player','free-movies-online','free-tools','games','gt6-live-preview','index','lwa','lwazi','logout','map-app','online-games','policy','power-and-politics','privacy','public-records','qa','rights','robots','settings','sitemap','studio','terms','tools','wait']);

function readConfig() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw || !raw.trim()) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is required; no pages were written.');
  }
  let account;
  try {
    account = JSON.parse(raw);
  } catch (_) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON; no pages were written.');
  }
  const projectId = typeof account.project_id === 'string' ? account.project_id.trim() : '';
  const clientEmail = typeof account.client_email === 'string' ? account.client_email.trim() : '';
  const privateKey = typeof account.private_key === 'string' ? account.private_key : '';
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing project_id, client_email or private_key; no pages were written.');
  }
  return { projectId, clientEmail, privateKey };
}

function base64url(input) {
  return Buffer.from(input).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function privateKeyBytes(pem) {
  const cleaned = String(pem)
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  return Buffer.from(cleaned, 'base64');
}

async function mintAccessToken(config) {
  const issued = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(JSON.stringify({
    iss: config.clientEmail,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: tokenAudience,
    iat: issued,
    exp: issued + 3600
  }));
  const unsigned = `${header}.${claims}`;
  let key;
  try {
    key = await cryptoApi.subtle.importKey('pkcs8', privateKeyBytes(config.privateKey),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  } catch (_) {
    throw new Error('Firebase service account private key could not be used; no pages were written.');
  }
  const signature = await cryptoApi.subtle.sign('RSASSA-PKCS1-v1_5', key,
    new TextEncoder().encode(unsigned));
  const form = new URLSearchParams();
  form.set('grant_type', 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  form.set('assertion', `${unsigned}.${base64url(new Uint8Array(signature))}`);
  const response = await fetch(tokenAudience, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    signal: AbortSignal.timeout(15000)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || typeof body.access_token !== 'string' || !body.access_token) {
    throw new Error(`Google OAuth token request failed (HTTP ${response.status}); no pages were written.`);
  }
  return body.access_token;
}

async function listPublicRecords(projectId, token) {
  const url = new URL(`${firestoreRoot}/projects/${encodeURIComponent(projectId)}` +
    `/databases/(default)/documents/${collection}`);
  url.searchParams.set('pageSize', '500');
  const documents = [];
  let pageToken = '';
  do {
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    else url.searchParams.delete('pageToken');
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      throw new Error(`Firestore publicRecords list failed (HTTP ${response.status}); no pages were written.`);
    }
    const body = await response.json();
    documents.push(...(Array.isArray(body.documents) ? body.documents : []));
    pageToken = typeof body.nextPageToken === 'string' ? body.nextPageToken : '';
  } while (pageToken);
  return documents;
}

function fromFirestoreValue(value) {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if (value.arrayValue && Array.isArray(value.arrayValue.values)) {
    return value.arrayValue.values.map(fromFirestoreValue);
  }
  if (value.mapValue && value.mapValue.fields) return fromFirestoreFields(value.mapValue.fields);
  // bytesValue and geoPointValue are never part of a public record.
  return undefined;
}

function fromFirestoreFields(fields) {
  const result = {};
  if (!fields || typeof fields !== 'object') return result;
  for (const [key, value] of Object.entries(fields)) {
    const decoded = fromFirestoreValue(value);
    if (decoded !== undefined) result[key] = decoded;
  }
  return result;
}

function safeText(value, limit) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, limit);
}

function clip(text, limit) {
  if (text.length <= limit) return text;
  const trimmed = text.slice(0, limit - 1).replace(/\s+\S*$/, '');
  return `${trimmed || text.slice(0, limit - 1)}…`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function recordUsername(documentName) {
  const segment = String(documentName || '').split('/').pop() || '';
  let username;
  try {
    username = decodeURIComponent(segment).toLowerCase();
  } catch (_) {
    return '';
  }
  return usernamePattern.test(username) ? username : '';
}

function publicUrl(value) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : '';
  } catch (_) {
    return '';
  }
}

function publicMediaUrl(value) {
  if (typeof value !== 'string') return '';
  return workerMediaPattern.test(value) || sonaMediaPattern.test(value) ? value : '';
}

function isPublished(record) {
  if (record.published === false || record.public === false) return false;
  const audience = record.visibility ?? record.audience;
  return audience === undefined || audience === 'public';
}

function publicFields(record) {
  const nested = record.fields && typeof record.fields === 'object' ? record.fields : {};
  return { ...record, ...nested };
}

function publicImages(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const images = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    if (item.public === false || item.audience === 'members' || item.audience === 'private') continue;
    const url = publicMediaUrl(item.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    images.push({ url, caption: safeText(item.caption, 300) });
    if (images.length === maxChosenImages) break;
  }
  return images;
}

function renderPage(username, record, name) {
  const fields = publicFields(record);
  const canonical = `${siteOrigin}/${username}/`;
  const bio = safeText(fields.bio, 1200);
  const location = safeText(fields.location, 120);
  const website = publicUrl(fields.website);
  const mood = safeText(fields.mood, 120);
  const photoUrl = publicMediaUrl(fields.photo || fields.profilePhotoUrl || record.profilePhotoUrl);
  const images = publicImages(fields.chosenImages || record.chosenImages);
  const description = bio
    ? clip(bio, 300)
    : `${name} publishes a public BIG LWA record with chosen public details.`;
  const pageName = `${name} · big law · BIG LWA`;

  const person = {
    '@type': 'Person',
    '@id': `${canonical}#person`,
    name,
    alternateName: ['big law'],
    url: canonical
  };
  if (bio) person.description = bio;
  if (photoUrl) person.image = photoUrl;
  if (website) person.sameAs = [website];

  const graph = [
    {
      '@type': 'ProfilePage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: pageName,
      mainEntity: { '@id': person['@id'] },
      isPartOf: { '@id': `${siteOrigin}/#website` }
    },
    person
  ];

  if (images.length) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${canonical}#images`,
      name: `Images chosen by ${name}`,
      numberOfItems: images.length,
      itemListElement: images.map((image, index) => {
        const item = {
          '@type': 'ImageObject',
          '@id': `${canonical}#image-${index + 1}`,
          contentUrl: image.url,
          url: image.url
        };
        if (image.caption) item.caption = image.caption;
        return { '@type': 'ListItem', position: index + 1, item };
      })
    });
  }

  const details = [];
  if (bio) details.push(`<section><h2>Public bio</h2><p>${escapeHtml(bio)}</p></section>`);
  if (location) details.push(`<section><h2>Location</h2><p>${escapeHtml(location)}</p></section>`);
  if (mood) details.push(`<section><h2>Mood</h2><p>${escapeHtml(mood)}</p></section>`);
  if (website) {
    details.push(`<section><h2>Website</h2><p><a href="${escapeHtml(website)}" rel="nofollow noopener noreferrer">${escapeHtml(website)}</a></p></section>`);
  }

  const gallery = images.length
    ? `<section><h2>Chosen images</h2><div class="gallery">${images.map((image) =>
        `<figure><img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.caption || `Public image chosen by ${name}`)}" loading="lazy">` +
        (image.caption ? `<figcaption>${escapeHtml(image.caption)}</figcaption>` : '') +
        '</figure>').join('')}</div></section>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(pageName)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="BIG LWA">
<meta property="og:title" content="${escapeHtml(pageName)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${jsonForScript({ '@context': 'https://schema.org', '@graph': graph })}</script>
<link rel="icon" href="/favicon.ico">
<style>
:root{color-scheme:light;--paper:#f8f4ed;--ink:#241e1c;--red:#963b43;--line:#d9cec2;--muted:#665c57}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 system-ui,-apple-system,sans-serif}
header,main,footer{width:min(100% - 40px,900px);margin-inline:auto}
header{padding:22px 0;border-bottom:1px solid var(--line);font-size:14px}
main{padding:54px 0 70px}h1{font:700 clamp(38px,6vw,66px)/1.06 Georgia,serif;margin:0}
.overline{color:var(--red);font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
.alias{color:var(--muted);font-size:18px;margin:14px 0 30px}
section{margin-top:30px}h2{font:600 20px/1.3 Georgia,serif;margin:0 0 8px}p{margin:0}
a{color:var(--red);text-underline-offset:4px}.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px}
figure{margin:0}img{display:block;width:100%;height:auto;border-radius:12px;border:1px solid var(--line)}
.portrait{max-width:220px}
figcaption{font-size:14px;color:var(--muted);margin-top:6px}
footer{border-top:1px solid var(--line);padding:24px 0 36px;color:var(--muted);font-size:14px}
</style>
</head>
<body>
<header><a href="/">BIG LWA</a> · public record</header>
<main>
<p class="overline">Public record · big law</p>
<h1>${escapeHtml(name)}.</h1>
<p class="alias">Your chosen public record is your own standing in the space.</p>
${photoUrl ? `<p><img class="portrait" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(name)}" loading="lazy"></p>` : ''}
${details.join('\n')}
${gallery}
</main>
<footer><a href="/">BIG LWA</a> · People · Ideas · Sounds · Self</footer>
</body>
</html>
`;
}

function sitemapDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString().slice(0, 10)
    : parsed.toISOString().slice(0, 10);
}

function renderSitemap(entries) {
  const urls = [...entries].sort((left, right) => left.username.localeCompare(right.username))
    .map(({ url, pushedAt, images }) => {
      const imageXml = (images || []).map((image) => {
        const caption = image.caption
          ? `<image:title>${escapeHtml(image.caption)}</image:title><image:caption>${escapeHtml(image.caption)}</image:caption>`
          : '';
        return `<image:image><image:loc>${escapeHtml(image.url)}</image:loc>${caption}</image:image>`;
      }).join('');
      return `<url><loc>${escapeHtml(url)}</loc><lastmod>${sitemapDate(pushedAt)}</lastmod>${imageXml}</url>`;
    }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ` +
    `xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`;
}

async function writeManifestAndSitemap(entries) {
  const records = [...entries].sort((left, right) => left.username.localeCompare(right.username));
  await mkdir(manifestDir, { recursive: true });
  await writeFile(path.join(manifestDir, 'index.json'),
    `${JSON.stringify({ records: records.map(({ username, url }) => ({ username, url })) }, null, 2)}\n`, 'utf8');
  await writeFile(path.join(manifestDir, 'sitemap.xml'), renderSitemap(records), 'utf8');
  return records;
}

async function main() {
  if (process.argv.includes('--empty')) {
    await writeManifestAndSitemap([]);
    console.log('generate-public-records: wrote empty index.json and public-records/sitemap.xml; no Firestore read attempted.');
    return;
  }
  const config = readConfig();
  const token = await mintAccessToken(config);
  const documents = await listPublicRecords(config.projectId, token);
  const manifest = [];
  let skipped = 0;
  let imageCount = 0;
  for (const document of documents) {
    const username = recordUsername(document.name);
    const record = fromFirestoreFields(document.fields);
    const fields = publicFields(record);
    const name = safeText(fields.name, 120);
    if (!username || !name || reservedUsernames.has(username) || !isPublished(record)) {
      skipped += 1;
      continue;
    }
    const images = publicImages(fields.chosenImages || record.chosenImages);
    await mkdir(path.join(repoRoot, username), { recursive: true });
    await writeFile(path.join(repoRoot, username, 'index.html'), renderPage(username, record, name), 'utf8');
    manifest.push({ username, url: `${siteOrigin}/${username}/`, images, pushedAt: record.pushedAt || '' });
    imageCount += images.length;
  }
  const records = await writeManifestAndSitemap(manifest);
  console.log(`generate-public-records: wrote ${records.length} static page(s), ` +
    `${imageCount} public image(s), index.json and public-records/sitemap.xml; skipped ${skipped} document(s).`);
}

export { renderPage, publicImages, publicFields, fromFirestoreFields, recordUsername,
  renderSitemap, writeManifestAndSitemap, reservedUsernames };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`generate-public-records: ${error.message || 'unexpected failure'}`);
    process.exitCode = 1;
  });
}
