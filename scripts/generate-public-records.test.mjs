import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderPage, renderSitemap, publicFields } from './generate-public-records.mjs';

const worker = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media';
const record = {
  uid: 'uid-a',
  usernameLower: 'alice',
  pushedAt: '2026-11-29T12:34:56Z',
  fields: {
    name: 'Alice & Co',
    bio: 'Public bio',
    location: 'Nairobi',
    website: 'https://alice.example',
    mood: 'calm',
    photo: `${worker}/profile-photo/uid-a/photo.jpg`
  },
  chosenImages: [
    { url: `${worker}/feed-image/uid-a/sunset.jpg`, caption: 'Sun <set>', public: true },
    { url: 'https://evil.example/private.jpg', caption: 'Never publish', public: true }
  ]
};

test('generated public page is crawlable and contains only the pushed public copy', () => {
  const html = renderPage('alice', record, 'Alice & Co');
  assert.match(html, /<title>Alice &amp; Co · big law · BIG LWA<\/title>/);
  assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/biglwa\.com\/alice\/">/);
  assert.ok(!html.includes('evil.example'));
  assert.ok(!html.includes('Never publish'));
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(json)['@graph'];
  assert.deepEqual(graph.map((node) => node['@type']), ['ProfilePage', 'Person', 'ItemList']);
  assert.equal(graph[0].url, 'https://biglwa.com/alice/');
  assert.deepEqual(graph[1].alternateName, ['big law']);
  assert.equal(graph[1].image, `${worker}/profile-photo/uid-a/photo.jpg`);
  assert.equal(graph[2].numberOfItems, 1);
  assert.equal(graph[2].itemListElement[0].item.contentUrl, `${worker}/feed-image/uid-a/sunset.jpg`);
});

test('public sitemap exposes approved images and escapes captions', () => {
  const fields = publicFields(record);
  const images = fields.chosenImages.filter((image) => image.url.startsWith(worker));
  const xml = renderSitemap([{ username: 'alice', url: 'https://biglwa.com/alice/', pushedAt: record.pushedAt, images }]);
  assert.match(xml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.match(xml, /<lastmod>2026-11-29<\/lastmod>/);
  assert.match(xml, /<image:loc>https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/feed-image\/uid-a\/sunset\.jpg<\/image:loc>/);
  assert.match(xml, /<image:caption>Sun &lt;set&gt;<\/image:caption>/);
  assert.ok(!xml.includes('evil.example'));
});

test('empty publishing always emits a valid manifest and sitemap without Firestore access', () => {
  execFileSync(process.execPath,
    [fileURLToPath(new URL('./generate-public-records.mjs', import.meta.url)), '--empty'],
    { encoding: 'utf8', env: { ...process.env, FIREBASE_SERVICE_ACCOUNT: '' } });
  const manifest = JSON.parse(readFileSync(new URL('../public-records/index.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest, { records: [] });
  const xml = readFileSync(new URL('../public-records/sitemap.xml', import.meta.url), 'utf8');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.ok(!xml.includes('<url>'));
});
