import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const s=r('user-search-results.js'),ui=r('lwazi-search-ui.js'),css=r('lwazi-search-ui.css');
test('book and song searches return enough results to navigate; cover IDs rank first',()=>{assert.match(s,/limit=32&fields=key,title/);assert.match(s,/cover_i\?2:/);assert.match(s,/entity=song&limit=32/);assert.match(s,/bl-book-cover-placeholder/);assert.match(ui,/bl-book-no-cover/);});
test('horizontal rails and fixed book and biography card bounds',()=>{assert.match(css,/flex-flow:row nowrap!important/);assert.match(css,/height:238px!important/);assert.match(css,/--bio-width:min\(350px/);assert.match(ui,/controls.hidden=false/);assert.match(ui,/reel.scrollBy/);});
test('member crest and Boo invitation use authenticated messages, never immediate friends mutation',()=>{assert.match(s,/bl-profile-emblem/);assert.match(s,/sectionSymbol\('People'\)/);assert.match(ui,/BigLWASocial.request\('messages'/);assert.match(ui,/booSent.add\(key\)/);assert.doesNotMatch(ui,/BigLWASocial.request\('friends'/);});

test('all rails render visible controls and report the visible result range',()=>{assert.match(s,/<div class="bl-reel-arrows">/);assert.match(s,/bl-reel-count/);assert.match(ui,/visible\[visible.length-1\]/);assert.match(css,/pointer-events:auto!important;align-items:center/);assert.match(s,/srlimit=28/);});
