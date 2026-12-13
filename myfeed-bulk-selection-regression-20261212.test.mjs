import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const feed=read('feed-view.js');
const pages=read('module-pages.js');

assert.match(feed,/data-myfeed-select=/,'Owner posts render a selection checkbox in the source-label slot');
assert.match(feed,/pointer-events:auto!important;touch-action:manipulation!important/,'The owner selection checkbox overrides the legacy noninteractive badge rule');
assert.match(feed,/\.biglwa-pin-post:hover \.biglwa-unified-source\.is-selectable input/,'Hover swaps source label for checkbox');
assert.match(feed,/@media\(hover:none\)/,'Touch devices expose checkboxes without hover');
for(const action of ['pin','unpin','archive','delete','veve','boards','projects','shop','map','clear']){
 assert.match(feed,new RegExp('data-bulk-action="'+action+'"'),`Bulk toolbar includes ${action}`);
}
assert.match(feed,/alreadyPinned\+selected\.length>3/,'Pin operation enforces the three-post maximum');
assert.match(feed,/myFeedPinnedAt/,'Pinned posts sort above unpinned posts');
assert.match(feed,/batch\.set\(doc\(db,'posts',post\.id\),\{uid,\.\.\.patch\},\{merge:true\}\)/,'Pin state merge-persists on canonical post record, including legacy index-only posts');
assert.match(feed,/batch\.set\(doc\(db,'users',uid,'posts',post\.id\),\{uid,\.\.\.patch\},\{merge:true\}\)/,'Pin state mirrors to the account archive index');
assert.match(feed,/archivePost\(post,button\)/,'Bulk archive reuses the existing Archive path');
assert.match(feed,/deletePost\(post,button,true\)/,'Bulk delete reuses the existing scheduled-delete path after one confirmation');
assert.match(feed,/sendPostTo\(post,action,bulkToolbar,address\)/,'Bulk destinations reuse existing Board, Project, Shop, Map and Veve send paths');
assert.match(feed,/selectedPostIds\.clear\(\);\s*watch\(\)/,'Selections clear when the signed-in account changes');
assert.match(pages,/data-shop-section-slot/,'Shop and Closet tabs have a heading-level slot, not a below-header placement');
console.log('PASS MyFeed selection, three-pin limit, batch actions, account isolation and Shop/Closet heading slot');
