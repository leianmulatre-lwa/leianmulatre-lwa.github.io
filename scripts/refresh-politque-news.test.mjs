import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, clusterArticles, classifyTopics } from './refresh-politque-news.mjs';

test('RSS items preserve the publisher link, outlet, publication time and image', () => {
  const feed = { name: 'BBC World', region: 'United Kingdom', kind: 'publisher' };
  const xml = '<?xml version="1.0"?><rss><channel><item>' +
    '<title>Cuba diplomatic rupture follows US strikes</title>' +
    '<link>https://www.bbc.com/news/articles/example</link>' +
    '<description><![CDATA[<p>Officials offered statements about Cuba and the United States.</p>]]></description>' +
    '<pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate>' +
    '<source url="https://www.bbc.com/news">BBC News</source>' +
    '<media:thumbnail url="https://ichef.bbci.co.uk/news/example.jpg" />' +
    '</item></channel></rss>';
  const [row] = parseFeed(xml, feed);
  assert.ok(row);
  assert.equal(row.title, 'Cuba diplomatic rupture follows US strikes');
  assert.equal(row.storyUrl, 'https://www.bbc.com/news/articles/example');
  assert.equal(row.sources[0].outlet, 'BBC News');
  assert.equal(row.sources[0].region, 'United Kingdom');
  assert.equal(row.imageUrl, 'https://ichef.bbci.co.uk/news/example.jpg');
  assert.equal(row.publishedAt, '2026-12-28T10:00:00.000Z');
  assert.ok(row.topics.includes('Americas'));
});

test('Atom entries with link attributes are handled', () => {
  const feed = { name: 'DW World', region: 'Germany', kind: 'publisher' };
  const xml = '<feed xmlns="http://www.w3.org/2005/Atom"><entry>' +
    '<title>New court ruling affects government policy</title>' +
    '<link href="https://www.dw.com/en/example/a-123" rel="alternate" />' +
    '<summary>Federal court decision.</summary><updated>2026-12-28T11:00:00Z</updated>' +
    '</entry></feed>';
  const [row] = parseFeed(xml, feed);
  assert.ok(row);
  assert.equal(row.storyUrl, 'https://www.dw.com/en/example/a-123');
  assert.equal(row.sourceName, 'DW World');
  assert.ok(row.topics.includes('Law and courts'));
});

test('Only HTTPS article links are accepted', () => {
  const feed = { name: 'Test Feed', region: 'Test', kind: 'publisher' };
  const xml = '<rss><channel><item><title>Unsafe story</title><link>http://example.com/story</link></item></channel></rss>';
  assert.deepEqual(parseFeed(xml, feed), []);
});

test('topic classification can represent overlapping subjects', () => {
  const topics = classifyTopics('Cuba foreign policy, Congress and a court ruling');
  assert.ok(topics.includes('Americas'));
  assert.ok(topics.includes('United States'));
  assert.ok(topics.includes('Politics'));
  assert.ok(topics.includes('Law and courts'));
});

test('similar headlines form a transparent multi-outlet coverage group', () => {
  const articles = [
    {
      id: 'a', title: 'Cuba diplomatic rupture follows US strikes',
      summary: 'First publisher summary', storyUrl: 'https://bbc.example/story',
      publishedAt: '2026-12-28T12:00:00Z', topics: ['Americas'],
      sources: [{ outlet: 'BBC News', url: 'https://bbc.example/story', region: 'United Kingdom', language: 'English' }],
      feedName: 'BBC World'
    },
    {
      id: 'b', title: 'US strikes Cuba as diplomatic rupture deepens',
      summary: 'Second publisher summary', storyUrl: 'https://dw.example/story',
      publishedAt: '2026-12-28T11:00:00Z', topics: ['World'],
      sources: [{ outlet: 'Deutsche Welle', url: 'https://dw.example/story', region: 'Germany', language: 'English' }],
      feedName: 'DW World'
    },
    {
      id: 'c', title: 'New climate report warns of rising global temperatures',
      summary: 'Separate story', storyUrl: 'https://npr.example/climate',
      publishedAt: '2026-12-28T10:00:00Z', topics: ['Science and technology'],
      sources: [{ outlet: 'NPR', url: 'https://npr.example/climate', region: 'United States' }],
      feedName: 'NPR'
    }
  ];
  const groups = clusterArticles(articles);
  assert.equal(groups.length, 2);
  const cuba = groups.find(group => group.title.toLowerCase().includes('cuba'));
  assert.ok(cuba);
  assert.equal(cuba.coverageBreadth.outletCount, 2);
  assert.deepEqual(new Set(cuba.coverageBreadth.regions), new Set(['United Kingdom', 'Germany']));
  assert.equal(cuba.sources.length, 2);
  assert.deepEqual(cuba.coverageBreadth.languages, ['English']);
  assert.equal(cuba.coverageBreadth.status, 'limited-in-monitored-feeds');
  assert.deepEqual(cuba.coverageBreadth.regionCounts, { 'United Kingdom': 1, Germany: 1 });
  assert.equal('leftPercent' in cuba, false);
});

test('single-source groups are labelled as limited only within monitored feeds', () => {
  const group = clusterArticles([{
    id: 'solo', title: 'A local election commission publishes results',
    summary: 'One publisher item', storyUrl: 'https://local.example/election',
    publishedAt: '2026-12-28T10:00:00Z', topics: ['Politics'],
    sources: [{ outlet: 'Local News', url: 'https://local.example/election', region: 'United States' }],
    feedName: 'Local News'
  }])[0];
  assert.equal(group.coverageBreadth.outletCount, 1);
  assert.equal(group.coverageBreadth.status, 'single-outlet-in-monitored-feeds');
  assert.equal('blindspotFor' in group, false);
});
