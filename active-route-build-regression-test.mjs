import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const entry=read('index.html'), modules=read('module-pages.js'), css=read('orbit-cards-unified-20261016.css');
const original=read('bootstrap-v2.html');
const expected={
  'orbit-cards-unified-20261016.css':'20261017-orbit-inline-links-1',
  // Pinterest version is intentionally flexible; OAuth/Boards content is checked by its own behavior tests.
  'orbit-preview-eight-20261016.js':'20261028-canonical-orbit-2',
  'account-boot.js':'20261029-film-shuffle-3'
};
assert.match(entry, /\/module-pages\.js\?v=[\w.-]+/, 'Current module loader must be cache-busted');
for(const [path,version] of Object.entries(expected)){
 assert.ok(entry.includes('/'+path+'?v='+version),'Entry point must load current '+path);
}
assert.match(entry,/\/pinterest-orbit\.js\?v=[\w.-]+/, 'Canonical Pinterest importer must be cache-busted');
assert.match(read('pinterest-orbit.js'),/importPinsToAccount/, 'Pinterest importer preserves original Pins behavior');
const publishedArcade=entry.match(/\/(arcade-(?:silhouette-corrected|folder-unified)[a-z0-9-]*\.css)(?:\?v=[a-z0-9-]+)?/i)?.[1];
assert.ok(publishedArcade,'A current Arcade CSS asset must load');
assert.ok(readFileSync(new URL('./'+publishedArcade,import.meta.url),'utf8').includes('.games-arcade-brand'),
  'Published Arcade CSS must contain the folder marquee');
const assetRefs=[...entry.matchAll(/(?:src|href)="\/([^"?#]+)\?v=([^"]+)"/g)].map(([,path])=>path);
const codeAssets=assetRefs.filter(path=>/\.(?:js|css)$/i.test(path));
// Two assets are deliberately loaded twice: the Super 8 startup film is used
// by the initial shell and by the legacy Studio document, while the PWA CSS is
// present in the static shell and injected when that shell is patched in place.
const intentionalDuplicates=['studio-loading-super8-20261128.js','biglwa-pwa.css'];
const ordinaryAssets=codeAssets.filter(path=>!intentionalDuplicates.includes(path));
assert.equal(ordinaryAssets.length,new Set(ordinaryAssets).size,'No duplicated executable JavaScript or CSS assets');
assert.equal(codeAssets.length-new Set(codeAssets).size,intentionalDuplicates.length,'Only the startup film and PWA CSS are intentionally referenced twice');
// Reusing an image for preload and actual display is intentional.
assert.match(modules,/function orbitLinkEditor\(k,name,url\)/,'Link editor in current renderer');
assert.match(modules,/data-orbit-edit-link="\$\{k\}"/,'Link action is in the same row as Connect');
assert.doesNotMatch(modules,/<div class="orbit-link-utility">/,'Do not reintroduce separate profile link row');
assert.match(modules,/grid\.dataset\.orbitSized='portrait'/,'Vertical Orbit cards actually enforced');
assert.match(css,/\.orbit-link-dialog\[open\]/,'Link dialogs have working modal styling');
assert.doesNotMatch(modules,/module-pages\.js\?v=20261015-provider-setup-9/,'No stale renderer retry path');
assert.ok(original.includes('id=\\"orbitGrid\\"'),'Studio shell contains Orbit grid');
console.log('PASS: active entry versions, single assets, compact Orbit dialog, no legacy render fallback');
