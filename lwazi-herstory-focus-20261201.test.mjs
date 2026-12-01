import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8'),s=read('user-search-results.js'),css=read('lwazi-search-ui.css'),extras=read('lwazi-discovery-extras.js');
assert.match(s,/section\('Public Figures & Politics',figures/);
assert.doesNotMatch(s,/section\('Politics & public life',politics/);
assert.doesNotMatch(s,/section\('Herstory',\[\.\.\.people/);
assert.match(s,/section\('Herstory',herstory,'herstory'\)/);
assert.match(s,/x\.woman&&/);assert.match(s,/P21/);assert.match(s,/herstoryYouthStories/);assert.match(s,/Tay-K/);assert.match(extras,/womenCentered/);
assert.match(css,/#bl-section-public-figures-politics/);assert.match(css,/padding:32px 14px 12px/);
console.log('PASS unified public figures, source-gated Herstory and no-image card geometry');
