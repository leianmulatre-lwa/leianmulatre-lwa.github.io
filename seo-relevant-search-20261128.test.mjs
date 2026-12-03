import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const meta=(page,kind,key)=>page.match(new RegExp('<meta\\s+[^>]*'+kind+'="'+key+'"[^>]*content="([^"]*)"','i'))?.[1]||'';
const structured=page=>JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]||'{}');

test('brand search leads with services while film intent has a separate page',()=>{
 const home=read('index.html');
 for(const title of [home.match(/<title>(.*?)<\/title>/)[1],meta(home,'property','og:title'),meta(home,'name','twitter:title'),home.match(/const homeTitle='([^']+)'/)[1]])
  assert.equal(title,'BIG LWA | Free Creative Tools &amp; Services');
 for(const text of [meta(home,'name','description'),meta(home,'property','og:description'),meta(home,'name','twitter:description'),home.match(/const homeDescription='([^']+)'/)[1]]){
  assert.match(text,/free video editor/i);assert.match(text,/online games/i);assert.doesNotMatch(text,/movies|films/i);
 }
 assert.doesNotMatch(read('discover/index.html').split('</head>')[0],/free movies/i);
});

test('free tools guide targets a free video editor without claiming full NLE parity',()=>{
 const page=read('free-tools/index.html');
 assert.match(page,/<title>Free Video Editor, Photo Tools &amp; Slide Makers \| BIG LWA<\/title>/);
 assert.match(meta(page,'name','description'),/free video editor workflow/i);
 assert.match(page,/<h1>Free video editor, creative tools, and games<\/h1>/);
 assert.match(page,/<span class="tag">Free video editor<\/span><h3>keyframeR<\/h3>/);
 assert.match(page,/not a full professional non-linear editor/i);
 assert.match(page,/<summary>Is keyframeR a free video editor\?<\/summary>/);
 assert.match(page,/href="\/free-movies-online\/"/);
 assert.match(JSON.stringify(structured(page)),/free video editor workflow/i);
});

test('games guide keeps the exact online games intent in title, metadata and copy',()=>{
 const page=read('online-games/index.html');
 assert.match(page,/<title>Free Online Games &amp; Multiplayer Discovery \| BIG LWA<\/title>/);
 assert.match(meta(page,'name','description'),/^Find free online games/i);
 assert.match(page,/<h1>Free online games, no extra universe required\.<\/h1>/);
 assert.match(page,/<summary>Where can I find free online games and multiplayer titles\?<\/summary>/);
 assert.match(JSON.stringify(structured(page)),/Find free online games/i);
});

test('free movie guide is crawlable, source-honest and free of frame or piracy claims',()=>{
 const page=read('free-movies-online/index.html');
 assert.equal((page.match(/<h1(?:\s|>)/g)||[]).length,1);
 assert.match(page,/<title>Find Free Movies Online Sources \| BIG LWA<\/title>/);
 assert.match(meta(page,'name','description'),/Find free movies online through honest title searches/i);
 assert.equal(meta(page,'name','robots'),'index,follow,max-image-preview:large');
 assert.equal(page.match(/<link rel="canonical" href="([^"]+)"/)?.[1],'https://biglwa.com/free-movies-online/');
 assert.match(page,/<h1>Find free movies online without invented playback<\/h1>/);
 assert.match(page,/BIG LWA does not host, proxy, scrape or guarantee third-party streams/i);
 assert.match(page,/not a promise that a film is free/i);
 assert.doesNotMatch(page,/<iframe|magnet:\?|torrent|best piracy/i);
 assert.doesNotMatch(page,/fmhy/i);
 const data=structured(page);
 assert.equal(data['@graph'][0]['@type'],'WebPage');
 assert.equal(data['@graph'][0]['url'],'https://biglwa.com/free-movies-online/');
 assert.equal(data['@graph'][1]['@type'],'BreadcrumbList');
});

test('new movie guide is published, linked from public discovery pages and in the sitemap',()=>{
 const sitemap=read('sitemap.xml');
 assert.match(sitemap,/<url><loc>https:\/\/biglwa\.com\/free-movies-online\/<\/loc><\/url>/);
 const builder=read('build-cloudflare-pages.mjs');
 const dirs=builder.match(/const publishDirs=new Set\(\[([\s\S]*?)\]\);/)?.[1]||'';
 const required=builder.match(/for\(const required of \[([^\]]+)\]\)/)?.[1]||'';
 assert.match(dirs,/'free-movies-online'/);
 assert.match(required,/'free-movies-online\/index\.html'/);
 for(const file of ['discover/index.html','about/index.html','live-shows/index.html','free-tools/index.html'])
  assert.match(read(file),/href="\/free-movies-online\/"/,file);
});
