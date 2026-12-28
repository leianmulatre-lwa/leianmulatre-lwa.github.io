import { readFile, writeFile } from 'node:fs/promises';

const token = String(process.env.APIFY_API_TOKEN || '').trim();
const output = new URL('../assets/discovery/ground-news-latest.json', import.meta.url);
const endpoint = 'https://api.apify.com/v2';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, options) {
  const response = await fetch(url, options);
  const body = await response.text();
  let data;
  try { data = body ? JSON.parse(body) : {}; } catch { throw new Error('Apify returned a non-JSON response.'); }
  if (!response.ok) throw new Error('Apify request failed (' + response.status + '): ' + String(data.error?.message || data.message || response.statusText).slice(0, 300));
  return data;
}
function safeText(value, max=1200) {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function safeUrl(value) {
  try { const url = new URL(String(value || '')); return url.protocol === 'https:' ? url.href : ''; }
  catch { return ''; }
}
function normalize(row) {
  if (!row || typeof row !== 'object') return null;
  const title = safeText(row.title, 240);
  if (!title) return null;
  const sources = (Array.isArray(row.sources) ? row.sources : []).slice(0, 24).map(source => ({
    outlet: safeText(source.outletName || source.outlet || source.source || source.name, 100),
    title: safeText(source.title || title, 240),
    url: safeUrl(source.url || source.articleUrl || source.link),
    publishedAt: safeText(source.publishedAt || source.date, 80),
    bias: safeText(source.outletBias || source.bias || source.biasLabel, 60),
    factuality: safeText(source.outletFactuality || source.factuality, 60),
    isOpinion: Boolean(source.isOpinion)
  })).filter(source => source.url);
  const number = key => Number.isFinite(Number(row[key])) ? Number(row[key]) : null;
  return {
    id: safeText(row.storyId || row.id || row.slug || title.toLowerCase(), 180),
    title,
    summary: safeText(row.summary || row.description, 1400),
    slug: safeText(row.slug, 180),
    feed: safeText(row.feed, 80),
    storyUrl: safeUrl(row.storyUrl || row.url),
    imageUrl: safeUrl(row.imageUrl),
    imageAttribution: safeText(row.imageAttribution, 200),
    publishedAt: safeText(row.publishedAt || row.timestamp, 80),
    totalSourceCount: number('totalSourceCount'),
    biasRatedSourceCount: number('biasRatedSourceCount'),
    leftSourceCount: number('leftSourceCount'),
    centerSourceCount: number('centerSourceCount'),
    rightSourceCount: number('rightSourceCount'),
    leftPercent: number('leftPercent'),
    centerPercent: number('centerPercent'),
    rightPercent: number('rightPercent'),
    coverageProfile: safeText(row.coverageProfile, 320),
    coverageProfileType: safeText(row.coverageProfileType, 80),
    isBlindspot: Boolean(row.isBlindspot),
    blindspotFor: safeText(row.blindspotFor, 40),
    factualityDistribution: row.factualityDistribution && typeof row.factualityDistribution === 'object' ? row.factualityDistribution : null,
    ownershipDistribution: row.ownershipDistribution && typeof row.ownershipDistribution === 'object' ? row.ownershipDistribution : null,
    interests: Array.isArray(row.interests) ? row.interests.slice(0, 20).map(x => safeText(typeof x === 'string' ? x : x?.name || x?.slug || x?.title, 80)).filter(Boolean) : [],
    places: Array.isArray(row.places) ? row.places.slice(0, 12).map(x => safeText(typeof x === 'string' ? x : x?.name || x?.slug || x?.title, 80)).filter(Boolean) : [],
    sources,
    scrapedAt: safeText(row.scrapedAt, 80)
  };
}
const previous = JSON.parse(await readFile(output, 'utf8').catch(() => '{}'));
if (!token) {
  console.log('APIFY_API_TOKEN is not configured; preserving the source-linked editorial fallback.');
  process.exit(0);
}
try {
  const started = await request(endpoint + '/acts/automation-lab~ground-news-bias-coverage-scraper/runs?token=' + encodeURIComponent(token), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ feeds: ['home', 'blindspot'], maxItems: 20, includeSources: true })
  });
  const runId = started.data?.id;
  if (!runId) throw new Error('Apify did not return a run ID.');
  let run = started.data;
  for (let attempt = 0; attempt < 48 && !['SUCCEEDED','FAILED','ABORTED','TIMED-OUT'].includes(run.status); attempt++) {
    await delay(5000);
    const checked = await request(endpoint + '/actor-runs/' + encodeURIComponent(runId) + '?token=' + encodeURIComponent(token), { headers: { Accept: 'application/json' } });
    run = checked.data || checked;
  }
  if (run.status !== 'SUCCEEDED') throw new Error('Ground News Actor status: ' + String(run.status || 'unknown'));
  const datasetId = run.defaultDatasetId;
  if (!datasetId) throw new Error('Apify run completed without a dataset ID.');
  const dataset = await request(endpoint + '/datasets/' + encodeURIComponent(datasetId) + '/items?token=' + encodeURIComponent(token) + '&format=json&clean=true', { headers: { Accept: 'application/json' } });
  if (!Array.isArray(dataset)) throw new Error('Apify dataset was not an array.');
  const stories = dataset.map(normalize).filter(Boolean).slice(0, 30);
  if (!stories.length) throw new Error('Ground News returned no usable story clusters; keeping the last good snapshot.');
  const next = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    provider: 'Ground News public homepage via Apify',
    actor: 'automation-lab/ground-news-bias-coverage-scraper',
    actorRunId: runId,
    status: 'live',
    editorial: Array.isArray(previous.editorial) ? previous.editorial : [],
    stories
  };
  await writeFile(output, JSON.stringify(next, null, 2) + '\n');
  console.log('Saved ' + stories.length + ' Ground News story clusters across homepage and Blindspot feeds.');
} catch (error) {
  console.error('Ground News refresh failed; keeping the last published snapshot:', error.message);
  if (!previous.schemaVersion) throw error;
}