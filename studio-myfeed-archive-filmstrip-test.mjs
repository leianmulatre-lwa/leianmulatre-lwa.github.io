import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const index=read('index.html'),pages=read('module-pages.js'),
  defaults=read('studio-default-images-20261029.js'),
  css=read('studio-myfeed-filmstrip-20261029.css'),
  feed=read('feed-view.js'),route=read('politc-route-guard.js');
assert.doesNotThrow(()=>new Script(pages),'Module-page JavaScript stays valid');
// Feed is an ES module with imports: Node's classic vm.Script cannot parse it.
// Its published behavior is checked below without evaluating its dependencies.
assert.doesNotThrow(()=>new Script(defaults),'Default-image loader stays valid');
assert(index.includes('studio-myfeed-filmstrip-20261029.css?v=20261106-pixel-head-v4'),'Filmstrip CSS is loaded');
assert(index.includes('studio-default-images-20261029.js?v=20261030-visualeyez-cropped-page-2'),'Fresh Archive thumbnail JS served');
assert(index.includes('module-pages.js?v=20261118-map-live-guide'),'Current module build served');
assert(pages.includes('/module-pages.js?v=20261118-map-live-guide')&&route.includes('/module-pages.js?v=20261118-map-live-guide'),'Fallback URLs do not request stale builds');
assert(css.includes('#studioApp #biglwaFeedHero .biglwa-feed-hero-grid'),'Film effect targets Studio preview only');
assert(css.includes('repeat(4,minmax(0,1fr))'),'Four media slots retain their row');
assert(css.includes('background:repeating-linear-gradient(90deg,')&&css.includes('.biglwa-feed-hero-grid::before')&&css.includes('.biglwa-feed-hero-grid::after'),'Current rectangular film perforations along both edges');
assert(css.includes('aspect-ratio:3 / 2!important'),'Four photo apertures retain consistent landscape proportions');
assert(css.includes('pointer-events:none!important'),'Decorative perforations never block clicks');
assert(css.includes('.biglwa-feed-hero-preview:focus-visible'),'Keyboard users can see active thumbnails');
assert(feed.includes('const HERO_SLOTS = 1'),'One photo slot retained');
const sponsorFilter=feed.match(/const isSponsoredPost=post=>[^;]+;/)?.[0];
const photoFilter=feed.match(/const storedPosts=previewPosts\.filter\([^\n]+\);/)?.[0];
assert(sponsorFilter&&photoFilter,'Actual photo selection and sponsored-content guard are present');
assert(feed.includes('openLightbox(post,Math.max(0,slideUrls(post).indexOf(selected)))'),'Filmstrip photo opens at the selected frame in the existing lightbox');
assert(index.includes('account-boot.js?v=20261029-film-shuffle-3'),'Fresh account bootstrap on the live site');
assert(read('account-boot.js').includes('feed-view.js?v=20261029-owned-photo-shuffle-3'),'Feed module cache version changes');
assert(css.includes('background:#171514!important')&&css.includes('padding:0!important'),'White outer card is removed');
assert(css.includes("/* Orbit's rainbow signature") && css.includes('.biglwa-feed-hero-head span::after'),
  'Orbit-inspired rainbow stays on the existing counter and MyFeed card surface, not member photos');
assert(css.includes('#e45a65') && css.includes('#69b984') && css.includes('#9d83c9'),
  'Rainbow accents include red, green and violet');
assert(css.includes('radial-gradient(circle at 13% 32%') && css.includes('repeating-linear-gradient(0deg,transparent 0 22px'),
  'Subtle emulsion grain and scratches are applied behind photo frames');
assert(css.includes('pointer-events:none!important'),
  'Color ribbon is decorative and cannot intercept clicks');

const begin=feed.indexOf('const heroPhotoUrl = post => {'),end=feed.indexOf('\nlet heroOn =',begin);
assert(begin>=0&&end>begin,'Photograph selector is present');
const sandbox={
 pictureUrls:p=>p.testUrls||[],
 looksLikeVideoFile:u=>/\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(String(u||'')),
 playableVideo:p=>p.videoUrl||'',
 orbitUrlFromKey:key=>key?'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/orbit/'+key:'',
 managedOrbitUrl:url=>String(url||'').includes('/media/orbit/')
};
runInNewContext(feed.slice(begin,end)+'\nthis.pickPhoto=heroPhotoUrl;',sandbox);
const photo='https://example.com/portrait.jpg',poster='https://example.com/reel-poster.jpg',video='https://example.com/reel.mp4';
const picture={mediaItems:[{isPicture:true,url:photo}],testUrls:[photo]};
const videoOnly={mediaItems:[{isPicture:false,url:video,thumbnailUrl:poster}],testUrls:[poster]};
const mixed={mediaItems:[{isPicture:false,url:video,thumbnailUrl:poster},{isPicture:true,url:photo}],testUrls:[poster,photo]};
const oldVideo={videoUrl:video,testUrls:[poster]};
const oldPhoto={imageUrl:photo,testUrls:[photo]};
assert.equal(sandbox.pickPhoto(picture),photo,'Real photographs enter the strip');
assert.equal(sandbox.pickPhoto(videoOnly),'','Video-only posters are excluded');
assert.equal(sandbox.pickPhoto(mixed),photo,'Mixed posts show their actual photograph');
assert.equal(sandbox.pickPhoto(oldVideo),'','Legacy video poster is excluded');
assert.equal(sandbox.pickPhoto(oldPhoto),photo,'Legacy image-only posts still qualify');
// Exercise the actual production filter, including every sponsored flag.
const eligible=runInNewContext(sponsorFilter+'\n(previewPosts,heroPhotoUrl,heroFailedUrls)=>{'+photoFilter+'return storedPosts}',{});
const approved={...picture,state:'approved',id:'photo'};
const candidates=[approved,{...videoOnly,state:'approved',id:'video'},{...approved,id:'draft',state:'draft'},{...approved,id:'archived',state:'archived'},{...approved,id:'ad',isAd:true},{...approved,id:'sponsor',sponsored:true},{...approved,id:'advertisement',advertisement:true}];
assert.equal(Array.from(eligible(candidates,sandbox.pickPhoto,new Set()),p=>p.id).join(','),'photo','Only approved real unsponsored photos enter the filmstrip');
assert.equal(eligible(candidates,sandbox.pickPhoto,new Set([photo])).length,0,'Failed image URLs remain excluded');
assert(feed.includes("const isPublicProfile=Boolean(window.__biglwaPublicStorageView)"),'Owner-only and public-post protections unchanged');
assert(!pages.includes('archive-preview-b64-0a.txt'),'Old six-file photograph cannot replace new wallpaper');
assert(pages.includes('preview.classList.add(\'biglwa-archive-default-windows\')'),'Archive wallpaper gets correct fitting style');
assert(pages.includes('src="/assets/studio-defaults/archive-windows-hill.webp?v=20261029-win-default-2"'),'Archive sets new image directly');
assert(defaults.includes("archive:base+'archive-windows-hill.webp?v=20261029-win-default-2'"),'Default-image module matches same file revision');
assert(defaults.includes("Never replace member-provided media"),'Custom media preserved');
assert(statSync(new URL('./assets/studio-defaults/archive-windows-hill.webp',import.meta.url)).size>2000,'New wallpaper image exists, non-empty');


/* Four MyFeed frames must be shuffled from the signed-in or viewed member's
   approved picture pool, never copied from the public wall or stock samples. */
assert(feed.includes("const previewPosts=isPublicProfile?[]:(verifiedUid&&studioOwnerUid===verifiedUid?studioOwnPosts:[])"),
  'Owner contact strip stays scoped to the signed-in UID, never the public wall');
assert(feed.includes("post.state==='approved'&&heroPhotoUrl(post)"),
  'Draft, archived and pending-deletion posts never enter the shuffle');
assert(feed.includes("anchor.hidden=isPublicProfile||!verifiedUid"),"Public views remain isolated");
assert(feed.includes("Your photos go here"),"Empty member has no fabricated pictures");
assert(feed.includes("const HERO_ROTATION_MS = 30000")&&feed.includes("renderHero(true,true)"),"Rotate local preview every 30 seconds");
assert(feed.includes('heroFailedUrls.add(heroPhotoUrl(slots[index]))'), 'Failed photos are excluded before replacement');
const shuffleBegin=feed.indexOf('const heroPostKey = post =>');
const shuffleEnd=feed.indexOf('\nfunction armHeroRotation(',shuffleBegin);
assert(shuffleBegin>=0&&shuffleEnd>shuffleBegin,'Shuffle helper is present');
const shuffleEnv={heroPhotoUrl:post=>post.imageUrl,HERO_SLOTS:1};
runInNewContext(feed.slice(shuffleBegin,shuffleEnd)+'\nthis.pick=shuffleHeroPosts;',shuffleEnv);
const pictures=Array.from({length:10},(_,i)=>({id:'member-'+i,imageUrl:'https://example.com/real-'+i+'.jpg'}));
const beforeOrder=pictures.map(p=>p.id);
const frameOne=shuffleEnv.pick(pictures);
const frameTwo=shuffleEnv.pick(pictures,frameOne.map(p=>p.id+':'+p.imageUrl));
assert.equal(frameOne.length,1,'Exactly one actual photo is selected');
assert.equal(new Set(frameOne.map(p=>p.id)).size,1,'Single photo slot');
assert.equal(new Set(frameTwo.map(p=>p.id)).size,1,'Reshuffled photo');
assert(frameTwo.every(p=>!frameOne.includes(p)),'When enough photos exist, next shuffle avoids current photos');
assert.deepEqual(pictures.map(p=>p.id),beforeOrder,'Shuffling never mutates the stored feed order');
const few=pictures.slice(0,3);
const fewOne=shuffleEnv.pick(few);
const fewTwo=shuffleEnv.pick(few,fewOne.map(p=>p.id+':'+p.imageUrl));
assert.notDeepEqual(fewTwo.map(p=>p.id),fewOne.map(p=>p.id),
  'Smaller photo collections still change order rather than repeat unchanged');
assert.equal(shuffleEnv.pick([]).length,0,'Empty library does not invent default photos');

// Archive preview image becomes grayscale only while hovering the Studio widget;
// imported/member media, photo dimensions and navigation are not rewritten.
const defaultStyle=read('studio-default-images-20261029.css');
assert(index.includes('studio-default-images-20261029.css?v=20261030-archive-night-1'),'Current Archive grayscale stylesheet is served');
assert(defaultStyle.includes('#studioApp #archive:hover .archive-photo-preview img'),'Entire Studio Archive widget triggers grayscale on hover');
assert(defaultStyle.includes('#studioApp #archive:hover .archive-photo-preview.biglwa-archive-default-windows img.biglwa-windows-archive-photo'),'Default Windows thumbnail wins specificity over its original filter:none!important');
assert(defaultStyle.includes('filter:grayscale(1)!important'),'Hover makes preview black-and-white');
assert(defaultStyle.includes('transition:filter 1100ms ease-in-out!important'),'Grayscale fades gradually in and out over 1.1 seconds');
assert(defaultStyle.includes('@media(prefers-reduced-motion:reduce)'),'Reduced-motion users do not receive extra animation');
assert(!defaultStyle.includes('#studioApp #archive:hover{filter:'),'Only the photo changes, not the Archive text or buttons');
console.log('PASS MyFeed four-photo analog strip, Archive new direct wallpaper, original feed lightbox and member data guards');

assert(css.includes('#studioApp #feed #biglwaFeedHero .biglwa-feed-hero-head'),'MyFeed Studio thumbnail header is separately styled');
assert(css.includes('background-color:#47070c!important'),'MyFeed upper strip uses the pixel-red loading texture rather than stretched photo film');
assert(css.includes('border-bottom:1px solid #ad505b!important'),'MyFeed upper red header is separated from the lower photo strip');

/* Do not let a second Studio Boards renderer, or a misplaced Stream Dock
   control, silently return when the LLM modules are edited. */
const boardsCss=read('pinterest-red-consistency-20261016.css');
const pinterest=read('pinterest-orbit.js');
const stream=read('stream-guide.js'),streamCss=read('stream-guide.css');
const trophyCss=read('studio-trophy-versions-symbol-bounds-20261029.css');
assert(pages.includes('window.__biglwaRefreshBoardsThumbnail?.()'),'Boards module delegates thumbnail rendering');
assert(!pages.includes('tiles.slice(0,6).map((item,i)=>'),'Old six-tile Studio thumbnail has been retired');
assert(pinterest.includes('window.__biglwaRefreshBoardsThumbnail=paintStudioBoardGallery'),'Pinterest owns Studio collage');
assert(boardsCss.includes('grid-template-columns:minmax(0,1.24fr) repeat(2,minmax(0,1fr))'),'Boards uses one tall and four small photos');
assert(boardsCss.includes('box-shadow:3px 3px 0 #cf2843!important'),'Boards portrait alone has red shadow');
assert(stream.includes("button.className='stream-studio-dock'"),'Compact in-screen Dock Stream button is restored');
assert(stream.includes("if(button.matches('[data-stream-dock]')){dockStream();return;}"),'Full Stream docking remains available');
assert(read('studio-widget-details-20261110.css').includes('#studioApp #stream .studio-stream-dock-button{display:none!important}'),'Cached black dock controls are also hidden');
assert(streamCss.includes('.stream-preview-return{display:none!important}'),'Redundant top-right Open Stream overlay is hidden');
assert(trophyCss.includes('#studioApp #trophies #trophyPreview>.biglwa-default-trophy-image'),'Trophy thumbnail retains full uncropped Minecraft art');
assert(trophyCss.includes('.trophy-case-version>.module-card'),'Trophies version spacing is constrained');

assert(!read('studio-experience.js').includes('function ensureStreamDockButton'), 'Wide black dock bar is no longer inserted');

assert(feed.includes('/assets/loading-globe-matched-still-20261129.gif'));assert(feed.includes('is-photo-loading'));assert(css.includes('biglwa-feed-pixel-load'));assert(css.includes('.biglwa-feed-world-mark::before{content:none!important;display:none!important}'));assert(feed.includes('document.hidden||anchor.hidden'));assert(feed.includes('sessionStorage.getItem'));assert(index.includes('&worldpreview=20261127-1'));

const curtainSelector='html body #studioApp#studioApp .masonry #feed.card:not(#orbit):not(#stream):not(#camera)';
assert(css.includes(curtainSelector),'Pixel curtain is isolated to the Studio feed widget');
assert(css.includes('linear-gradient(90deg,#240307 0%,#5d0a12 7%'));
assert(!css.includes('conic-gradient(from 215deg,#ef6161'),'No whole-card rainbow background');
assert(css.includes('box-shadow:2px 2px 0 var(--accent,#c1355a)'),'Photo shadow follows source app');
assert(feed.includes('accentOf(provider)'));assert(feed.includes('pulled from '));assert(feed.includes('⊞</summary>'));assert(read('feed-polish.js').includes("summary.textContent='⊞'"));assert(css.includes('border-radius:12px!important'));assert(css.includes('width:min(100%,103px)!important'));assert(css.includes('width:min(83.6%,99px)!important'));assert(css.includes('box-shadow:2px 3px 0 color-mix'));
for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
 assert(read(path).includes('studio-myfeed-filmstrip-20261029.css?')&&read(path).includes('widgetpolish=20261128-4'),path+' serves pixel curtain and photo shadow');
}
