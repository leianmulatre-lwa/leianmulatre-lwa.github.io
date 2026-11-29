import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const wlaSection=()=>{const js=read('stream-guide.js');new vm.Script(js);return js.slice(js.indexOf('function mountWla('),js.indexOf('function renderCategory('))};

test('title search hands off to Cinejoy, then 7Movies and FMHY video directory',()=>{
 const js=read('stream-guide.js'),wla=wlaSection(),css=read('stream-guide.css'),extras=read('lwazi-discovery-extras.js');
 assert.match(js,/const wlaFmhyDirectory='https:\/\/fmhy\.net\/video'/);
 assert.match(js,/const wlaSearchSources=item=>/);
 assert.match(js,/const wlaQuerySources=value=>/);
 assert.match(js,/const wlaCinejoyMatches=\{/);
 assert.match(js,/encodeURIComponent\(title\)\.replace\(\/%20\/g,'\+'\)/);
 assert.match(js,/'https:\/\/cinejoy\.pk\/search\?q='\+query/);
 assert.match(js,/'https:\/\/7movies\.ws\/\?search='\+query/);
 assert.match(wla,/renderCatalogFallback\(query\)/);
 assert.match(wla,/data-wla-catalog-fallback/);
 assert.match(wla,/Cinejoy/);assert.match(wla,/7Movies/);assert.match(wla,/FMHY video directory/);
 assert.doesNotMatch(wla,/data-wla-filter="fmhy"|wla-fmhy-browser|FMHY · reviewed legal lead|FMHY reviewed guide/); assert.doesNotMatch(wla,/<iframe|<script|magnet:\?|torrent|streaming[ -]?server/i);
 assert.match(wla,/dataset\.wlaSkullOpen/);
 assert.match(js,/function openWlaExternal\(item,forcedUrl\)/);assert.match(js,/wlaFrameBlockedHosts/);
 assert.match(css,/\.biglwa-stream \.wla-page-emulator/);assert.match(css,/\.biglwa-stream \.wla-page-card/);
 assert.match(css,/\.biglwa-stream \.wla-catalog-fallback\[hidden\]/);
 assert.ok(extras.includes('cinejoy\\.pk\\/(?:search\\?q=|movie\\/|series\\/)'));assert.ok(extras.includes('7movies\\.ws\\/\\?search='));assert.ok(extras.includes('fmhy\\.net\\/video'));
 assert.match(extras,/data-bl-wla-skull/);assert.match(extras,/bl-wla-external-open/);assert.match(extras,/bl-wla-rating/);
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.equal((read(file).match(/&wla=20261128-4/g)||[]).length,2);
});

test('the skull page cabinet carries the politics of access note',()=>{
 const js=read('stream-guide.js'),css=read('stream-guide.css');
 assert.match(js,/function wlaAccessNote\(\)/);assert.match(js,/showWlaAccess\(\)/);assert.match(js,/note\.showModal\(\)/);
 assert.match(js,/☠ the politics of access\./);assert.match(js,/Close access note/);
 for(const line of [
  "Accessibility is important, not only to participate in society, but to better know yourself and the worlds you inhabit. Knowledge is power, and storytelling is one of the ways we come into that power.",
  "Hollywood and the broader film industry have long been complicit in systems of exploitation, from the abuse and exploitation of young people to the misrepresentation of Indigenous peoples, queer communities, and, especially, the extraction and commodification of Black bodies, labor, and culture.",
  "America's roots in cinema are far too intertwined with anti-Blackness to adequately unpack here. What we watch, whose stories are told, who profits from them, and who gets to tell them are inherently political questions.",
  "But you also deserve to experience art. To watch the movies you want to watch, laugh with your friends, cry over fictional characters, and discover pieces of yourself through the stories of others. That's part of living.",
  "Watch critically, especially when consuming stories about marginalized communities told through the dominant white gaze. Question the narrative, not just the narrator. And whenever possible, directly support the artists and communities whose stories make your world a little bigger.",
  "Access should not be a privilege. Neither should the joy of experiencing art.",
  "With love, BIG LWA. 🤎"
 ])assert.ok(js.includes(line),line);
 assert.match(css,/\.biglwa-stream \.wla-access-note\{position:fixed/);assert.match(css,/CS Bergamot Stitched/);
});

test('IMDb ratings use public metadata and never add third-party streams',()=>{
 const js=read('stream-guide.js'),wla=wlaSection();
 assert.match(js,/v3-cinemeta\.strem\.io\/meta\//);
 assert.match(js,/item\.imdbRating=rating/);
 assert.match(js,/imdb:s\.externals\?\.imdb/);
 assert.match(js,/imdbRating:Number\(s\.rating\?\.average\)\|\|0/);
 assert.match(js,/P345/);
 assert.match(wla,/IMDb ★ /);
 assert.match(wla,/wla-imdb-rating/);
 assert.match(wla,/wla-source-imdb/);
 assert.match(wla,/does not extract, proxy or host third-party streams/);
});

test('WLA titles can be saved to the private Library like Veve books',()=>{
 const js=read('stream-guide.js'),wla=wlaSection();
 assert.match(js,/const wlaLibraryItem=item=>/);
 assert.match(wla,/hasTitle\?\.\(libraryItem\)/);
 assert.match(wla,/BigLWAAccountStorage/);
 assert.match(wla,/await account\.ready/);
 assert.match(wla,/if\(!account\.uid\)throw Error\('Sign in to save titles to your Library\.'\)/);
 assert.match(wla,/__biglwaLibraryCatalog\.addTitle\(libraryItem\)/);
 assert.match(wla,/Save to Library/);
 assert.match(wla,/Added .+ to your private Library shelf/);
 assert.match(wla,/wla-save-library/);
});

test('single corner skull and modal access note',()=>{const js=read('stream-guide.js'),wla=wlaSection();assert.equal((wla.match(/dataset\.wlaSkullOpen=/g)||[]).length,1);assert.match(js,/if\(item.video&&!forcedUrl\)/);assert.match(js,/wlaEl\('dialog'/);});
