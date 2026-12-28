import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
const orbit=read('orbit-feed.js'),pages=read('module-pages.js'),feed=read('feed-view.js'),
  publisher=read('collective-publish.js'),html=read('index.html'),boot=read('account-boot.js'),
  viewer=read('viewer-comments-20261201.js'),worker=read('cloudflare-worker-instagram.js'),social=read('social-service.js');
for(const [p,source] of [['orbit-feed.js',orbit],['module-pages.js',pages],['collective-publish.js',publisher]]){
 assert.doesNotThrow(()=>new vm.Script(source,{filename:p}),p+' syntax');
}
assert.doesNotThrow(()=>new vm.Script(feed.replace(/^import .*$/gm,'').replace(/^export default .*$/gm,'').replace(/^export /gm,'')));
assert.match(pages,/id="feedComposerCaption" name="caption" maxlength="500"/);
assert.match(pages,/id="biglwaFeedStatus" role="status"/);
assert.match(pages,/id="biglwaFeedImportStatusRail"[^>]*hidden/);
assert.match(pages,/id="biglwaOrbitDrafts" hidden/);
assert.match(pages,/biglwa-feed-compose-actions/);
assert.ok(!pages.includes('No caption field is stored.'));
assert.ok(pages.includes('.biglwa-feed-compose-actions .module-action')&&pages.includes('width:auto!important'));
assert.ok(pages.includes('.biglwa-feed-photo-picker')&&pages.includes('max-width:100%'));
assert.ok(pages.includes('#feedComposerCaption')&&pages.includes('resize:vertical'));
assert.match(feed,/const caption = String\(data\.get\("caption"\) \|\| ""\)\.trim\(\)\.slice\(0,500\)/);
assert.match(feed,/createFeedDraft\(\{ url, blob: file \|\| null, caption \}\)/);
assert.match(publisher,/async function createFeedDraft\(\{url,blob,caption\}=\{\}\)/);
assert.ok(publisher.includes('caption:clean(caption).slice(0,500)'));
assert.ok(feed.includes('biglwa-lightbox-caption')&&feed.includes('esc(caption.slice(0,500))'));
assert.ok(feed.includes('biglwa-lightbox-video-stage')&&feed.includes('width:auto!important;height:auto!important'),'Portrait video controls follow the intrinsic media width');
assert.ok(feed.includes('/viewer-comments-20261201.js?v=20261227-fit-curtain-1')&&feed.includes('m.mountViewerComments(box,post,{source:post.uid===identity()?.uid})'),'Video and source embeds attach stitched comments with source context');
assert.ok(viewer.includes('biglwa-comment-avatar')&&viewer.includes('instagram.com/'),'Instagram handles link out and use a styled avatar fallback');
assert.ok(viewer.includes('biglwa-comment-replies')&&viewer.includes('Replying to @')&&viewer.includes('replyTo:replyTo||undefined'),'Viewer renders attached reply threads and contextual reply composer');
assert.ok(social.includes('const replyTo=clean(input.replyTo,100)')&&social.includes('...(replyTo?{replyTo}:{})'),'Social service persists reply parent IDs');
assert.ok(worker.includes("fields:'id,text,from,timestamp'")&&worker.includes('c.from?.username||c.username'),'Instagram commenter username is read from the Graph API from object');
assert.ok(feed.includes("esc(String(post.caption||'Collective feed media').slice(0,160))"));
assert.ok(/module-pages\.js\?v=[\w.-]+/.test(html));
assert.ok(html.includes('orbit-feed.js?v=20261015-mixed-source-6'));
assert.ok(html.includes('collective-publish.js?v=20261024-unified-links-3'));
assert.ok(boot.includes('feed-view.js?v=20261029-owned-photo-shuffle-3'));
console.log('PASS caption composer, Firestore persistence, expanded caption and responsive buttons');
const start=orbit.indexOf('  function feedSource(card){'),end=orbit.indexOf('  function sweep() {',start);
assert.ok(start>=0&&end>start,'mixing algorithm installed in provider mount sweep');
const helpers=new Function('document',orbit.slice(start,end)+'\nreturn {mixFeedCards,interleaveFeedSources,feedSource};')({
 activeElement:null
});
const card=(source,i)=>{
 const name=source==='instagram'?'instagram-feed-item':source==='pinterest'?'pinterest-feed-item':'facebook-feed-item';
 return {name:source+'-'+i,classList:{contains:value=>value===name},dataset:{},matches:selector=>selector.startsWith('.biglwa-pin-post,')};
};
const cards=[
 ...Array.from({length:24},(_,i)=>card('instagram',i)),
 ...Array.from({length:3},(_,i)=>card('facebook',i)),
 ...Array.from({length:3},(_,i)=>card('pinterest',i))
];
const mixed=helpers.mixFeedCards(cards);
assert.equal(mixed.length,cards.length);
assert.equal(new Set(mixed).size,cards.length,'no duplicate/replaced posts');
for(const source of ['instagram','facebook','pinterest']){
 const original=cards.filter(x=>x.name.startsWith(source));
 assert.deepEqual(mixed.filter(x=>x.name.startsWith(source)),original,'retain '+source+' chronological order');
}
const positions=src=>mixed.map((x,i)=>x.name.startsWith(src)?i:-1).filter(x=>x>=0);
assert.ok(Math.min(...positions('facebook'))<12&&Math.min(...positions('pinterest'))<12);
assert.ok(Math.max(...positions('facebook'))>17&&Math.max(...positions('pinterest'))>17,
 'rare sources are spread through the wall, not collected at the end');
// The layout pass should preserve nodes in-place once ordering is stable.
let mutations=0;const list={
 children:[...cards],
 contains:()=>false,
 append(...nodes){mutations++;this.children=[...nodes];}
};
helpers.interleaveFeedSources(list);
assert.equal(mutations,1);
assert.deepEqual(list.children,mixed);
helpers.interleaveFeedSources(list);
assert.equal(mutations,1,'observer does not loop on an unchanged wall');
console.log('PASS source-balanced masonry is stable across redraws and preserves each source order');
