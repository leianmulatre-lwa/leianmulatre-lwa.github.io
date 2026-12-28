import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export const FEEDS = [
  { name: 'BBC World', region: 'United Kingdom', kind: 'publisher', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { name: 'BBC Africa', region: 'United Kingdom', language: 'English', kind: 'publisher', url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml' },
  { name: 'BBC Asia', region: 'United Kingdom', language: 'English', kind: 'publisher', url: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml' },
  { name: 'BBC Mundo', region: 'United Kingdom', language: 'Spanish', kind: 'publisher', url: 'https://feeds.bbci.co.uk/mundo/rss.xml' },
  { name: 'BBC Top Stories', region: 'United Kingdom', kind: 'publisher', url: 'https://feeds.bbci.co.uk/news/rss.xml' },
  { name: 'NPR', region: 'United States', kind: 'publisher', url: 'https://feeds.npr.org/1001/rss.xml' },
  { name: 'Al Jazeera English', region: 'Qatar', kind: 'publisher', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { name: 'Deutsche Welle', region: 'Germany', kind: 'publisher', url: 'https://rss.dw.com/rdf/rss-en-world' },
  { name: 'France 24', region: 'France', kind: 'publisher', url: 'https://www.france24.com/en/rss' },
  { name: 'Euronews', region: 'Europe', kind: 'publisher', url: 'https://www.euronews.com/rss' },
  { name: 'Channel News Asia', region: 'Singapore', kind: 'publisher', url: 'https://www.channelnewsasia.com/rssfeeds/8395986' },
  { name: 'Dawn World', region: 'Pakistan', kind: 'publisher', url: 'https://www.dawn.com/feeds/world/' },
  { name: 'The Guardian World', region: 'United Kingdom', kind: 'publisher', url: 'https://www.theguardian.com/world/rss' },
  { name: 'Sky News World', region: 'United Kingdom', kind: 'publisher', url: 'https://feeds.skynews.com/feeds/rss/world.xml' },
  { name: 'CBC Top Stories', region: 'Canada', kind: 'publisher', url: 'https://www.cbc.ca/webfeed/rss/rss-topstories' },
  { name: 'Los Angeles Times', region: 'United States', kind: 'publisher', url: 'https://www.latimes.com/world-nation/rss2.0.xml' },
  { name: 'Reuters via Google News RSS', region: 'United Kingdom', kind: 'publisher-index', url: 'https://news.google.com/rss/search?q=site%3Areuters.com&hl=en-US&gl=US&ceid=US%3Aen' },
  { name: 'Associated Press via Google News RSS', region: 'United States', kind: 'publisher-index', url: 'https://news.google.com/rss/search?q=site%3Aapnews.com&hl=en-US&gl=US&ceid=US%3Aen' },
  { name: 'Cuba, Caribbean and Latin America', region: 'Americas', kind: 'topic-index', url: 'https://news.google.com/rss/search?q=Cuba+OR+Caribbean+OR+%22Latin+America%22+when%3A2d&hl=en-US&gl=US&ceid=US%3Aen' },
  { name: 'US government and public policy', region: 'United States', kind: 'topic-index', url: 'https://news.google.com/rss/search?q=Congress+OR+White+House+OR+Supreme+Court+when%3A2d&hl=en-US&gl=US&ceid=US%3Aen' },
  { name: 'Federal Register', region: 'United States', kind: 'government', url: 'https://www.federalregister.gov/documents/search.rss' }
];

const OUTPUT = new URL('../assets/discovery/politque-rss-latest.json', import.meta.url);
const MAX_FEED_BYTES = 1_000_000;
const MAX_ITEMS_PER_FEED = 28;
const FETCH_TIMEOUT_MS = 8_000;
const STOP_WORDS = new Set(('about after again against also among around because before being between both could does during each from have into just more most other over same should some such than that their there these they this those through under until very was were what when where which while with would your news says said latest live update updates breaking report reports says announces according').split(' '));

export function decodeXml(value = '') {
  return String(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, name) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '
    })[name.toLowerCase()]);
}

function plainText(value = '') {
  return decodeXml(value)
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function field(block, name) {
  const expression = new RegExp('<(?:(?:[\\w.-]+):)?' + name + '\\b[^>]*>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?' + name + '\\s*>', 'i');
  return expression.exec(block)?.[1] || '';
}

function attribute(block, tag, name) {
  const expression = new RegExp('<(?:(?:[\\w.-]+):)?' + tag + '\\b([^>]*)>', 'i');
  const value = expression.exec(block)?.[1] || '';
  const marker = new RegExp("\\b" + name + "\\s*=\\s*");
  const match = marker.exec(value);
  if (!match) return "";
  const tail = value.slice(match.index + match[0].length).trimStart();
  const quote = tail[0];
  if (quote !== String.fromCharCode(34) && quote !== String.fromCharCode(39)) return "";
  const end = tail.indexOf(quote, 1);
  return end > 0 ? tail.slice(1, end) : "";
}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function articleLink(block) {
  const simple = plainText(field(block, 'link'));
  return httpsUrl(simple || attribute(block, 'link', 'href'));
}

function articleImage(block) {
  const raw = attribute(block, 'thumbnail', 'url') ||
    attribute(block, 'content', 'url') ||
    attribute(block, 'enclosure', 'url');
  return httpsUrl(raw);
}

function hostLabel(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return 'News source'; }
}

function extractSource(block, feed, url) {
  const value = plainText(field(block, 'source'));
  const name = value || (feed.kind === 'government' ? 'Federal Register' : feed.name);
  const sourceUrl = httpsUrl(attribute(block, 'source', 'url'));
  return {
    outlet: name.slice(0, 90),
    title: plainText(field(block, 'title')).slice(0, 260),
    summary: plainText(field(block, 'description') || field(block, 'summary') || field(block, 'encoded')).slice(0, 360),
    url,
    publisherUrl: sourceUrl,
    publishedAt: parseDate(field(block, 'pubDate') || field(block, 'published') || field(block, 'updated') || field(block, 'date')),
    region: feed.region,
    feedName: feed.name,
    language: feed.language || 'English'
  };
}

function parseDate(value) {
  const timestamp = Date.parse(plainText(value));
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : '';
}

export function classifyTopics(value) {
  const text = String(value || '').toLowerCase();
  const rules = [
    ['United States', /\b(us|u\.s\.|united states|washington|white house|congress|trump|senate|house of representatives)\b/],
    ['World', /\b(world|global|international|foreign|diplomacy|united nations|nato)\b/],
    ['Americas', /\b(cuba|caribbean|latin america|haiti|havana|mexico|canada|brazil|venezuela)\b/],
    ['Politics', /\b(election|president|minister|parliament|congress|government|campaign|vote|policy)\b/],
    ['Law and courts', /\b(court|judge|lawsuit|legal|supreme court|ruling|justice|federal register|regulation|bill)\b/],
    ['Business and economy', /\b(economy|business|market|trade|tariff|inflation|jobs|company|finance)\b/],
    ['Science and technology', /\b(science|technology|ai|artificial intelligence|climate|research|space|cyber)\b/],
    ['Health', /\b(health|hospital|medicine|disease|public health|vaccine)\b/]
  ];
  return rules.filter(([, regex]) => regex.test(text)).map(([label]) => label).slice(0, 5);
}

export function parseFeed(xml, feed) {
  const content = String(xml || '');
  const blocks = [...content.matchAll(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1\s*>/gi)].slice(0, MAX_ITEMS_PER_FEED);
  const rows = [];
  for (const match of blocks) {
    const block = match[0];
    const title = plainText(field(block, 'title')).slice(0, 260);
    const url = articleLink(block);
    const summary = plainText(field(block, 'description') || field(block, 'summary') || field(block, 'encoded')).slice(0, 1100);
    const publishedAt = parseDate(field(block, 'pubDate') || field(block, 'published') || field(block, 'updated') || field(block, 'date'));
    const imageUrl = articleImage(block);
    if (!title || !url) continue;
    const source = extractSource(block, feed, url);
    const identity = (url.replace(/[?#].*$/, '') + '|' + title.toLowerCase()).toLowerCase();
    const id = createHash('sha256').update(identity).digest('hex').slice(0, 24);
    const topics = [...new Set([...classifyTopics(title + ' ' + summary), ...[...block.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)].map(item => plainText(item[1]).slice(0, 60))])].slice(0, 7);
    rows.push({
      id, title, summary, storyUrl: url, imageUrl, publishedAt,
      sourceName: source.outlet, feedName: feed.name, feedType: feed.kind,
      region: feed.region, topics, sources: [source]
    });
  }
  return rows;
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(feed.url, {
      signal: controller.signal,
      headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5' },
      credentials: 'omit',
      redirect: 'follow'
    });
    if (!response.ok) throw new Error(feed.name + ': HTTP ' + response.status);
    const reader = response.body?.getReader();
    if (!reader) throw new Error(feed.name + ': RSS response has no body');
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        total += result.value.byteLength;
        if (total > MAX_FEED_BYTES) throw new Error(feed.name + ': feed exceeded size limit');
        chunks.push(result.value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { feed, rows: parseFeed(new TextDecoder('utf-8').decode(bytes), feed) };
  } finally {
    clearTimeout(timeout);
  }
}

function tokens(title) {
  return new Set(String(title || '').toLowerCase()
    .replace(/&amp;/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2 && !STOP_WORDS.has(word)));
}

function titleSimilarity(left, right) {
  const a = tokens(left);
  const b = tokens(right);
  if (a.size < 3 || b.size < 3) return 0;
  let intersection = 0;
  for (const word of a) if (b.has(word)) intersection++;
  if (intersection < 4) return 0;
  const union = a.size + b.size - intersection;
  return intersection / union;
}

export function clusterArticles(rows) {
  const clusters = [];
  const ordered = [...rows].sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));
  for (const article of ordered) {
    let selected = null;
    for (const cluster of clusters) {
      const score = Math.max(...cluster.members.map(member => titleSimilarity(article.title, member.title)));
      if (score >= 0.59) { selected = cluster; break; }
    }
    if (selected) selected.members.push(article);
    else clusters.push({ members: [article] });
  }
  return clusters.map(cluster => {
    const members = cluster.members;
    const outlets = new Map();
    for (const member of members) {
      for (const source of member.sources || []) {
        const key = source.outlet.toLowerCase();
        if (!outlets.has(key)) outlets.set(key, source);
      }
    }
    const uniqueSources = [...outlets.values()];
    const first = members[0];
    const summary = members.find(member => member.summary && member.summary.length > 80)?.summary || first.summary;
    const topics = [...new Set(members.flatMap(member => member.topics || []))].slice(0, 8);
    const regions = [...new Set(uniqueSources.map(source => source.region).filter(Boolean))];
    const languages = [...new Set(uniqueSources.map(source => source.language).filter(Boolean))];
    const regionCounts = uniqueSources.reduce((counts, source) => { const key = source.region || 'Unknown'; counts[key] = (counts[key] || 0) + 1; return counts; }, {});
    const feedNames = [...new Set(members.map(member => member.feedName))];
    const coverageBreadth = {
      outletCount: uniqueSources.length,
      feedCount: feedNames.length,
      regions,
      regionCounts,
      languages,
      outlets: uniqueSources.map(source => source.outlet).slice(0, 12),
      status: uniqueSources.length < 2 ? 'single-outlet-in-monitored-feeds' : uniqueSources.length < 4 ? 'limited-in-monitored-feeds' : 'multi-outlet-in-monitored-feeds'
    };
    const id = createHash('sha256').update(members.map(member => member.id).sort().join('|')).digest('hex').slice(0, 24);
    return {
      id,
      title: members.slice().sort((a, b) => b.title.length - a.title.length)[0].title,
      summary,
      storyUrl: first.storyUrl,
      imageUrl: members.find(member => member.imageUrl)?.imageUrl || '',
      publishedAt: first.publishedAt,
      topics,
      regions,
      feedNames,
      coverageBreadth,
      sources: uniqueSources.slice(0, 16),
      articleCount: members.length
    };
  }).sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0)).slice(0, 100);
}


async function settleFeeds(feeds, limit = 6) {
  const results = new Array(feeds.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, feeds.length) }, async () => {
    while (cursor < feeds.length) {
      const index = cursor++;
      try { results[index] = { status: 'fulfilled', value: await fetchFeed(feeds[index]) }; }
      catch (reason) { results[index] = { status: 'rejected', reason }; }
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const target = new URL('../assets/discovery/politque-rss-latest.json', import.meta.url);
  const previous = JSON.parse(await readFile(target, 'utf8').catch(() => '{}'));
  const results = await settleFeeds(FEEDS, 6);
  const good = results.filter(result => result.status === 'fulfilled').map(result => result.value);
  const articles = good.flatMap(result => result.rows);
  const uniqueArticles = [...new Map(articles.map(article => [article.id, article])).values()];
  if (!good.length || !uniqueArticles.length) {
    const stale = {
      ...previous,
      schemaVersion: 1,
      generatedAt: previous.generatedAt || new Date().toISOString(),
      refreshedAt: new Date().toISOString(),
      provider: 'BIG LWA first-party RSS and official public records',
      status: 'stale',
      feedHealth: results.map((result, index) => ({
        name: FEEDS[index].name, ok: result.status === 'fulfilled',
        count: result.status === 'fulfilled' ? result.value.rows.length : 0
      }))
    };
    await writeFile(target, JSON.stringify(stale, null, 2) + '\n');
    console.warn('No usable public feeds; preserved the last snapshot.');
    if (process.env.REQUIRE_POLITQUE_FEEDS === '1') throw new Error('No public publisher RSS feeds returned usable stories.');
    return;
  }
  const snapshot = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    provider: 'BIG LWA first-party RSS collector',
    methodology: 'Publisher RSS, Google News RSS indices and official public records. Coverage groups are computed from similar headlines and the feeds monitored by BIG LWA; they are not political-bias or truth ratings.',
    status: 'live',
    feedCount: good.length,
    feedHealth: results.map((result, index) => ({
      name: FEEDS[index].name,
      region: FEEDS[index].region,
      kind: FEEDS[index].kind,
      ok: result.status === 'fulfilled',
      count: result.status === 'fulfilled' ? result.value.rows.length : 0
    })),
    editorial: Array.isArray(previous.editorial) ? previous.editorial : [],
    stories: clusterArticles(uniqueArticles)
  };
  await writeFile(target, JSON.stringify(snapshot, null, 2) + '\n');
  console.log('Saved ' + snapshot.stories.length + ' coverage groups from ' + uniqueArticles.length + ' articles and ' + good.length + '/' + FEEDS.length + ' feeds.');
}

if (process.argv[1] && import.meta.url === 'file://' + process.argv[1]) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}