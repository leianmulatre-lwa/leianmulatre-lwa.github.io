import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('WLA on-demand shelf does not schedule or auto-tune TV',()=>{
 const js=read('stream-guide.js');new vm.Script(js);
 assert.match(js,/wla-skull-mask/);assert.match(read('stream-guide.css'),/assets\/wla-skull-mask\.png/);
 assert.match(js,/\['entertainment','news','sports','wla'\]/);
 assert.match(js,/state\.category==='lwa-tv'&&state\.tvSection==='wla'\)\)return/);
 assert.match(js,/if\(onDemand\)\{renderProgramReel\(\);return;\}/);
 assert.match(js,/mountWla\(copy,detail\);renderProgramReel\(\);return/);
 const wla=js.slice(js.indexOf('function mountWla('),js.indexOf('function renderCategory('));
 assert.doesNotMatch(wla,/<iframe|<script|streaming[ -]?server|magnet:\?|torrent/i);
 assert.doesNotMatch(wla,/justwatch\.com|target="_blank".*method="get"/);
 assert.match(wla,/event\.preventDefault\(\)/);
 assert.match(wla,/dataset\.wlaSkullOpen/);
 assert.match(js,/function openWlaExternal\(item,forcedUrl\)/);
 assert.match(js,/wla-page-emulator/);assert.match(read('stream-guide.css'),/\.wla-page-emulator/);
 assert.match(js,/api\.tvmaze\.com\/search\/shows/);
 assert.match(wla,/wlaSearchTitles\(query,controller.signal\)/);
 assert.match(js,/wikidata\.org\/w\/api\.php/);
 assert.match(wla,/api\.tvmaze\.com\/shows\//);
 assert.match(wla,/video\.controls=true/);
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.equal((read(file).match(/&wla=20261128-4/g)||[]).length,2);
});

test('movie metadata falls back to the original search label when the detailed record omits it',async()=>{
 const js=read('stream-guide.js');const start=js.indexOf('async function wlaMovieSearch('),end=js.indexOf('async function wlaSearchTitles(',start);
 const scope={encodeURIComponent,wlaJSON:async url=>url.includes('wbsearchentities')?{search:[{id:'Q83495',label:'The Matrix',description:'1999 science fiction film'}]}:{entities:{Q83495:{id:'Q83495',claims:{P31:[{mainsnak:{datavalue:{value:{id:'Q11424'}}}}]}}}}};
 vm.runInNewContext(js.slice(start,end)+';globalThis.search=wlaMovieSearch;',scope);
 const rows=await scope.search('The Matrix');assert.equal(rows[0].title,'The Matrix');assert.equal(rows[0].year,'1999');
});


test('WLA shows source labels only for reviewed playback and provider entries',()=>{
 const js=read('stream-guide.js');const start=js.indexOf('const wlaOpenFilms='),end=js.indexOf('let wlaDaily=',start);const scope={};
 vm.runInNewContext(js.slice(start,end)+';globalThis.rows=wlaMerge(wlaOpenFilms,wlaTubiTitles);',scope);
 const general=scope.rows.find(x=>x.title==='The General');assert(general.video&&general.tubi);
 assert(scope.rows.filter(x=>x.video).length>=4);assert(scope.rows.filter(x=>x.tubi).length>=3);
 assert.match(js,/api\.tvmaze\.com\/schedule\?country=US/);assert.match(js,/browseToday\(\)/);
 assert.match(js,/Free · watch here/);assert.match(js,/Tubi · free with ads/);assert.match(js,/Title info only/);
 assert.match(js,/no sponsorship is implied/);
});


test('global discovery reuses WLA search and hands the selected title to Stream',()=>{
 const js=read('stream-guide.js'),search=read('user-search-results.js'),extras=read('lwazi-discovery-extras.js');
 assert.match(js,/searchWla:wlaGlobalSearch,openWlaSearchResult,openWlaExternal:openWlaExternalById/);
 assert.match(js,/wlaPending=item/);assert.match(js,/renderRows\(\);select\(rows\[0\]\)/);
 assert.match(search,/searchWla\?\.\(clean\)/);assert.match(search,/extras\.wlaCards\?\.\(parts\[8\]\)/);
 assert.match(extras,/data-bl-wla-title/);assert.match(extras,/data-bl-wla-skull/);assert.match(extras,/openWlaSearchResult\?\.\(id\)/);assert.match(extras,/openWlaFromSearch\(skull.dataset.blWlaSkull,true\)/);
 assert.match(extras,/WLA · Free here/);assert.match(extras,/Tubi · Free with ads/);
});

 test('WLA catalog is a horizontal carousel in the player-side panel',()=>{const js=read('stream-guide.js'),css=read('stream-guide.css');assert.match(js,/picker\.insertAdjacentHTML\('beforeend',[^\n]*wla-carousel/);assert.match(js,/results=picker\.querySelector\('\.wla-results'\)/);assert.match(css,/\.wla-carousel \.wla-results\{display:flex;flex-flow:row nowrap/);assert.match(js,/results\.scrollBy/);});

test('search and WLA share an encoded title-specific catalog lookup and fallback poster art',()=>{
 const js=read('stream-guide.js'),extras=read('lwazi-discovery-extras.js'),search=read('user-search-results.js');
 const start=js.indexOf(' const wlaFmhyDirectory='),end=js.indexOf(' const wlaText=',start);
 const scope={encodeURIComponent};vm.runInNewContext(js.slice(start,end)+';globalThis.lookup=wlaCatalogLookup;globalThis.querySources=wlaQuerySources;globalThis.titleSources=wlaSearchSources;globalThis.poster=wlaPosterFallback;',scope);
 assert.equal(scope.lookup({title:'squid game'}),'https://cinejoy.pk/series/93405-squid-game-2021');
 assert.equal(scope.lookup({title:'Law & Order: SVU'}),'https://cinejoy.pk/search?q=Law+%26+Order%3A+SVU');
 assert.equal(scope.querySources('squid game')[0].url,'https://cinejoy.pk/search?q=squid+game');
 assert.equal(scope.titleSources({title:'squid game'})[0].url,'https://cinejoy.pk/series/93405-squid-game-2021'); assert.match(scope.poster({imdb:'tt1234567'}),/tt1234567/);
 assert.equal(scope.poster({imdb:'bad'}),'');
 assert.match(js,/catalogLookup:wlaCatalogLookup\(item\)/);
 assert.match(extras,/bl-wla-catalog-icon/);assert.match(extras,/data-bl-image-fallback/);
 assert.match(extras,/recoverSearchImage/);assert.match(search,/wikipediaImages\(items\)\.catch/);
});

 test('local WLA films have source artwork and selection initiates playback',()=>{const js=read('stream-guide.js'),a=js.indexOf('const wlaOpenFilms='),b=js.indexOf('const wlaTubiTitles=',a);const scope={};vm.runInNewContext(js.slice(a,b)+';this.films=wlaOpenFilms;',scope);assert(scope.films.every(x=>x.image));assert.match(js,/if\(item\.video\)\{\s*wlaEmulatorItem=item;\s*selection\.append\(wlaTrailerButton\(item\)\)/);assert.match(js,/dataset.posterState='ready'/);assert.doesNotMatch(js,/node\('button','Play full film here'\)/);assert.match(js,/Promise.resolve\(video.play\(\)\)/);assert.match(js,/External provider ↗/);assert.match(read('module-pages.js'),/await unlinkOrbitProvider\(k\)/);});
