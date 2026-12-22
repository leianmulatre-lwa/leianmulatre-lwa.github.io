/* BIGLWA feed
 *
 * Turns the feed page into a Pinterest-style masonry of cards and lets a member post an
 * image with a caption.
 *
 * Posts live in Firestore under the author, not in a per-device slot, so a post is
 * visible from any device and to anyone who can read the feed. The image goes to the
 * media Worker first, so the Firestore document only ever holds a URL and an owner
 * stamped uid rather than image data.
 *
 * The feed list is also where Instagram, TikTok, and Pinterest pour in, so this file
 * styles the shared list and leaves those sources to their own renderers. Cards are
 * marked so the shared mount does not mistake them for a missing source.
 */
import { identity, onIdentityChange, startIdentity } from "./account-identity.js";
const WORKER = "https://biglwa-instagram-api.leianmulatre-284.workers.dev";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 8 * 1024 * 1024;
const FEED_SIZE = 160;
/* A post may carry several photos. They are shown one at a time in a frame shaped like
   its first photo, so a multi-photo post reads like a slideshow rather than a stack.
   The ceiling keeps one post from turning the wall into a video. */
const MAX_SLIDES = 6;
/* A post with a dozen photos is not a slideshow, it is a stack. Past this many the card
   settles on the first picture instead of drawing tabs and dots for every one of them,
   because thirteen numbered tabs in a strip a few pixels tall is noise rather than
   navigation. */
const MANY_PHOTOS = 8;
/* How many pictures are counted before a post is treated as a stack. Only the first
   MANY_PHOTOS are ever drawn, so this is just a ceiling on the counting work. */
const SLIDE_SCAN = 30;
const SLIDE_MS = 4200;
const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) =>
({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* One picture is the old shape and stays the common case, so it is read from either the
   list or the single field. The first photo is also written back to `imageUrl`, which is
   what the preview strip and anything older still read. */
/* Only real pictures are drawn. Records imported before the importer learned to tell a
   picture from a video can still carry an .mp4 in imageUrls, and pointing an <img> at one
   shows a broken image icon, so anything that is obviously a video file is dropped here too.
   A video contributes its poster instead, which is what keeps a reel or a video-only post
   from rendering as an empty card. */
const looksLikeVideoFile = (u) => /\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(String(u || ""));
const playableVideo = post => {
const candidates=[post?.videoUrl,post?.video_url,post?.mediaUrl,
...(Array.isArray(post?.mediaItems)?post.mediaItems.filter(p=>p&&(p.isPicture===false||/^video/i.test(p.mediaType||p.type||''))).map(p=>p.url):[])];
return candidates.find(url=>typeof url==='string'&&/^https:\/\//i.test(url)&&looksLikeVideoFile(url))||'';
};
/* Every picture the post can show, so the card can tell a two-photo post from a
   thirteen-photo one before deciding what to draw. */
/* A stored post can still hold a second picture of the same piece: a poster, or the
   thumbnail the source handed back. It is only ever used when the main file fails. */
const thumbnailFor = (post) => {
const items = Array.isArray(post?.mediaItems) ? post.mediaItems : [];
const poster = items.map((piece) => (piece && piece.thumbnailUrl) || "").find((url) => url && !looksLikeVideoFile(url));
if (poster) return poster;
const list = Array.isArray(post?.imageUrls) ? post.imageUrls : [];
return list.find((url) => typeof url === "string" && url && !looksLikeVideoFile(url) && url !== pictureUrls(post)[0]) || "";
};
const orbitMediaBase = "https://biglwa-instagram-api.leianmulatre-284.workers.dev";
const managedOrbitUrl = (url) => {
try {
const parsed=new URL(String(url||''));
return parsed.origin===orbitMediaBase && /^\/media\/orbit\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(parsed.pathname);
} catch { return false; }
};
const orbitUrlFromKey = (key) => {
const value=String(key||'').replace(/^orbit\//,'');
return /^[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(value) ? orbitMediaBase+"/media/orbit/"+value : "";
};
const durableOrbitPhotos = (post) => {
const pictures=[];
const add=url=>{if(managedOrbitUrl(url)&&!pictures.includes(url))pictures.push(url)};
for(const piece of (Array.isArray(post.mediaItems)?post.mediaItems:[])){
if(!piece||piece.isPicture===false)continue;
add(piece.url);add(piece.thumbnailUrl);
const url=orbitUrlFromKey(piece.key);
add(url);
}
for(const url of (Array.isArray(post.imageUrls)?post.imageUrls:[]))add(url);
for(const key of (Array.isArray(post.imageKeys)?post.imageKeys:[]))add(orbitUrlFromKey(key));
add(post.imageUrl);add(orbitUrlFromKey(post.imageUrlKey));
return pictures;
};
const pictureUrls = (post) => {
// An imported Orbit image cannot be treated as durable until its bytes were
// copied to our R2 media store. Legacy CDN links need a source resync.
if(post?.orbitImported && ['instagram','pinterest'].includes(String(post.source||'').toLowerCase()))
return durableOrbitPhotos(post).slice(0,SLIDE_SCAN);
const items = Array.isArray(post.mediaItems) ? post.mediaItems : [];
const fromItems = items.map((piece) => {
if (!piece) return "";
/* A video can only ever be drawn by its poster. */
if (piece.isPicture === false) return looksLikeVideoFile(piece.url) ? piece.thumbnailUrl || "" : "";
const poster = piece.thumbnailUrl && !looksLikeVideoFile(piece.thumbnailUrl) ? piece.thumbnailUrl : "";
return (piece.key && piece.url) ? piece.url : (poster || piece.url);
}).filter((u) => u && !looksLikeVideoFile(u));
if (fromItems.length) return fromItems.slice(0, SLIDE_SCAN);
const list = Array.isArray(post.imageUrls) ? post.imageUrls.filter((u) => typeof u === "string" && u && !looksLikeVideoFile(u)) : [];
if (list.length) return list.slice(0, SLIDE_SCAN);
return post.imageUrl && !looksLikeVideoFile(post.imageUrl) ? [post.imageUrl] : [];
};
/* What a card is actually allowed to draw. */
const slideUrls = (post) => pictureUrls(post).slice(0, MAX_SLIDES);
/* Each source gets its own colour, carried as a border and a soft outer glow rather than a
   fill, so a board of mixed cards still reads as one surface.
   These are the colours of the members' own posts, chosen by the `source` field on a Firestore
   document. The connected sources' live cards are painted from their marker class by
   orbit-feed.js, which carries the same values; the two lists have to agree or a board will
   show one shade for a post and another for the same account's live cards. */
const SOURCES = {
biglwa: { label: "BIGLWA", accent: "#c1355a" },
instagram:{ label: "Instagram", accent: "#f36b21" },
tiktok: { label: "TikTok", accent: "#772dcc" },
pinterest:{ label: "Pinterest", accent: "#e60023" },
facebook: { label: "Facebook", accent: "#1658be" },
youtube: { label: "YouTube", accent: "#fff1ec" },
soundcloud:{ label: "SoundCloud", accent: "#e2622a" },
google: { label: "Google", accent: "#4285f4" },
snapchat: { label: "Snapchat", accent: "#ffda00" },
tumblr: { label: "Tumblr", accent: "#1b304b" },
x: { label: "X", accent: "#0e0e0e" }
};
/* One wall, one shadow, but each source keeps a rim you can recognise it by. Blood orange
   is the wall's own colour and the default for anything without a rim of its own; TikTok is
   black and Facebook is blue because those are the ones that were being mistaken for
   something else without it. */
const FEED_RIM = "#a52a0c";
const SOURCE_THEMES = {
instagram: { rim:"#f36b21", glow:"#ffad52", hot:"#bd430b" },
tiktok: { rim:"#772dcc", glow:"#b77cff", hot:"#4a187f" },
facebook: { rim:"#1658be", glow:"#5aa0ff" },
pinterest: { rim:"#e60023", glow:"#ff5269", hot:"#ae0026" },
youtube: { rim:"#fff1ec", glow:"#e66e7e", hot:"#d44b67" },
snapchat:{ rim:"#ffda00", glow:"#ffe780", hot:"#b39700" },
tumblr: { rim:"#1b304b", glow:"#5a7897", hot:"#0c172c" },
x: { rim:"#0e0e0e", glow:"#666666", hot:"#161616" },
soundcloud: { rim:"#ff5500", glow:"#ffb13b", hot:"#c93f00" },
google: { rim:"#4285f4", glow:"#34a853", hot:"#fbbc04" },
drive: { rim:"#4285f4", glow:"#34a853", hot:"#fbbc04" },
calendar: { rim:"#4285f4", glow:"#fbbc04", hot:"#ea4335" }
};
const rimOf = (source) => (SOURCE_THEMES[String(source || "").toLowerCase()] || { rim:FEED_RIM }).rim;
// Exactly one visible offset shadow; source glows are not a second key.
const shadowOf = (source) => '3px 3px 0 ' + rimOf(source);
const safeAura = value => /^#[0-9a-fA-F]{6}$/.test(String(value||''))?String(value):'';
// Sponsored posts stay outside the MyFeed personal media view.
const isSponsoredPost=post=>post?.isAd===true||post?.sponsored===true||post?.advertisement===true;
function postShadow(post,managed,source){
if(post?.isAd===true||post?.sponsored===true||post?.advertisement===true)
return {kind:'ad',rim:'#ffffff',shadow:'3px 3px 0 #ffffff'};
// These are author-owned imported links, not anonymous platform advertisements.
// Never substitute the current viewer's Aura for a different author's Aura.
if(post?.orbitImported===true||(source==='biglwa'&&Boolean(post?.sourceUrl))){
const aura=safeAura(post?.authorAuraColor||post?.auraColor)||
(managed?'rgb(var(--aura-rgb,216,95,109))':'#eee7db');
return {kind:'aura',rim:aura,shadow:'3px 3px 0 '+aura};
}
if(source==='biglwa'||source==='lwa')return {kind:'lwa',rim:'#eee7db',shadow:'none'};
return {kind:'platform',rim:rimOf(source),shadow:shadowOf(source)};
}
const accentOf = (id) => (SOURCES[id] || SOURCES.biglwa);
const STYLE = `
/* A pin-board wall: multi-column, so each card packs upward into the first gap of
   its column instead of lining up with the row of its neighbours. The wall now takes the
   width the page gives it, so a wide window gets a wider wall instead of a narrow strip. */
#feedPageList{display:block!important;column-count:5!important;column-width:auto!important;column-gap:18px!important;column-fill:balance}
.biglwa-lightbox-caption{color:#fff8f2;font:500 13px/1.6 system-ui;max-width:720px;white-space:normal;overflow-wrap:anywhere;text-align:left;margin:0;min-width:0;max-height:18dvh;overflow-y:auto}
#feedPageList>*{break-inside:avoid;min-width:0;width:100%;margin:0 0 18px}
@media (max-width:1560px){#feedPageList{column-count:4!important}}
@media (max-width:1180px){#feedPageList{column-count:3!important}}
@media (max-width:820px){#feedPageList{column-count:2!important}}
@media (max-width:520px){#feedPageList{column-count:1!important}}
/* Every card wears the same blood-orange rim and the same soft glow. The cards that read
   best were the orange ones, and the rest were left on an old per-position colour cycle
   where only every sixth card happened to land on orange, so the wall looked accidental. */
.biglwa-pin{--feed-card-rim:#a52a0c;--feed-card-shadow:3px 3px 0 var(--feed-card-rim),0 12px 25px -16px rgba(216,95,109,.35);position:relative;min-width:0;overflow:hidden;border:1px solid #dfd4ca;border-radius:14px;background:#f1e9e1;display:block;width:100%;
  box-shadow:var(--feed-card-shadow)}
.biglwa-pin::before{content:none}
/* Native BIG LWA cards wear one rainbow L-shaped shadow, not multiple colored glows. */
.biglwa-pin-post[data-shadow-kind="lwa"]{overflow:visible!important;box-shadow:none!important;isolation:isolate}
.biglwa-pin-post[data-shadow-kind="lwa"]::before{
 content:""!important;display:block!important;position:absolute;inset:0;
 transform:translate(3px,3px);border-radius:14px;
 background:conic-gradient(#f36b79,#f2cd39,#58aa70,#4530bb,#f36b79);
 clip-path:polygon(100% 0,100% 100%,0 100%,0 calc(100% - 3px),calc(100% - 3px) calc(100% - 3px),calc(100% - 3px) 0);
 z-index:-1;pointer-events:none
}
#biglwaFeedHero .biglwa-feed-needs-sync{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-height:76px;border-radius:8px;background:#ede7e1;color:#61564c!important;font:700 10px/1.4 system-ui;text-decoration:none!important}
#biglwaFeedHero .biglwa-feed-needs-sync span{font:24px/1 Georgia,serif}
#biglwaFeedHero .biglwa-feed-resync{display:block;margin:8px 0 0;padding:7px 10px;border:1px solid #b9a499;border-radius:9px;background:#f6e9e1;color:#513d38;font:700 10px/1.2 system-ui;cursor:pointer}
#biglwaFeedHero .biglwa-feed-sync-note{display:block;margin:4px 0;font:10px/1.3 system-ui;color:#786e67}
#biglwaOrbitDrafts{border:1px solid #dfd4ca!important;border-radius:20px!important;background:#eee6de!important;box-shadow:3px 3px 0 #a74b59,0 12px 30px rgba(55,42,34,.06)!important}
#biglwaOrbitDrafts .biglwa-draft-card{border:1px solid #dfd4ca!important;background:#f1e9e1!important;box-shadow:3px 3px 0 #b66b7b!important}
#biglwaOrbitDrafts .biglwa-draft-card[data-draft-source="pinterest"]{box-shadow:3px 3px 0 #e60023!important}
#biglwaOrbitDrafts .biglwa-draft-card[data-draft-source="instagram"]{box-shadow:3px 3px 0 #f36b21!important}
#biglwaOrbitDrafts .biglwa-draft-card[data-draft-source="tiktok"]{box-shadow:3px 3px 0 #772dcc!important}
#biglwaOrbitDrafts .biglwa-draft-card[data-draft-source="facebook"]{box-shadow:3px 3px 0 #1877f2!important}
/* A member's post keeps its own shape: the picture fills the column width at its true
   height and no caption sits on the card. The menu
   may drop below a short wide picture, so the card lets it escape and the picture itself
   is rounded instead of relying on the card to clip it. */
.biglwa-pin-post{overflow:hidden}
.biglwa-pin::before{border-radius:14px 14px 0 0}
/* A card carries a single + that opens a small tray underneath it, so a picture can be sent
   to a board, a project or the map without leaving the page. Boards and projects are the same
   local lists the module pages read, and the map is the same pin list map-app.html writes, so
   anything added here shows up in those places immediately. */
/* The + sits centred under the picture on every card. Cards that borrow .module-list-item
   used to land it in the second column of a two-column grid, which put it hard against the
   right edge while every other card had it centred underneath. */
.biglwa-send{display:flex;justify-content:center;align-items:center;width:100%;padding:6px 0 8px;background:rgba(var(--aura-rgb,216,95,109),.09)}
.biglwa-send-toggle{width:26px;height:26px;border:1px solid rgba(var(--aura-rgb,216,95,109),.35);border-radius:50%;
  background:#fffdf9;color:rgb(var(--aura-rgb,216,95,109));font:800 17px/1 system-ui;cursor:pointer}
.biglwa-send-toggle:hover{background:rgba(var(--aura-rgb,216,95,109),.14)}
.biglwa-send-tray{display:none;gap:8px;padding:4px 10px 10px;background:rgba(var(--aura-rgb,216,95,109),.09);
  border-top:1px solid rgba(var(--aura-rgb,216,95,109),.2)}
.biglwa-send[data-open="1"] .biglwa-send-tray{display:flex;flex-wrap:wrap}
.biglwa-send-tray button,.biglwa-send-tray input{border:1px solid rgba(var(--aura-rgb,216,95,109),.3);border-radius:999px;
  padding:5px 10px;background:#fffdf9;color:#3a332f;font:700 10px/1.2 system-ui;cursor:pointer}
.biglwa-send-tray button:hover{background:rgba(var(--aura-rgb,216,95,109),.14)}
.biglwa-send-tray input{flex:1;min-width:150px;cursor:text;font-weight:600}
.biglwa-send-tray .biglwa-send-status{width:100%;font:600 9px/1.4 system-ui;color:#6b605a}
/* An archived card is in colour but greyed back, so the Archive wall reads as stored rather
   than published. */
.biglwa-pin-post.is-archived{filter:grayscale(1);opacity:.82}
.biglwa-feed-hero-row{grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:760px){.biglwa-feed-hero-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.bliglwa-pin-img{display:block;width:100%;height:auto;background:#efe7dd;border-radius:0}
/* Every card, single or multi-photo, takes its height from the picture it is showing, so the
   rim and shadow always end on the image instead of on a fixed frame. Single pictures already
   did this with height:auto; a slideshow was pinned to 4/3 with object-fit:cover, which is
   why some posts grew with their image and some were cropped to a fixed shape. The frame now
   follows the ratio of whichever photo is on show and contains it instead of cutting it. */
.biglwa-instagram-actions,.biglwa-instagram-browser-actions{order:2}
.biglwa-instagram-tabs,.biglwa-instagram-browser-tabs{order:1;margin-right:auto}
.biglwa-pin-body{padding:11px 13px 13px}
.biglwa-pin-body small{display:block;font:600 11px/1.4 system-ui;letter-spacing:.03em;text-transform:uppercase;color:#8a7a6c}
.biglwa-pin-empty{padding:15px}
.biglwa-pin-link{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px 12px;color:#302b28;text-decoration:none;border-top:1px solid #dfd4ca}
.biglwa-pin-link b{display:block;font:700 10px/1.35 system-ui;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.biglwa-pin-link small{display:block;margin-top:3px;font:600 8px/1.3 system-ui;color:#8b8179;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.biglwa-pin-link span{flex:none;border:1px solid #d8cec5;border-radius:999px;padding:5px 8px;font:700 8px/1 system-ui;color:#4f4742;background:#fffdf9}
/* Three actions sit in the top-right corner of every post the feed manages: green opens
   the picture large, yellow hides the post from the wall without removing it, and red
   deletes it. */
.biglwa-post-actions{position:absolute;top:8px;right:8px;z-index:8;display:flex;gap:4px}
.biglwa-post-actions button{width:20px;height:20px;border:1px solid rgba(255,255,255,.7);border-radius:50%;color:#fff;display:grid;place-items:center;font:800 9px/1 system-ui;cursor:pointer;box-shadow:0 2px 7px rgba(24,16,14,.24);transition:transform .15s ease,filter .15s ease}
.biglwa-post-actions button:hover{transform:translateY(-1px);filter:brightness(1.08)}
.biglwa-post-actions [data-post-delete]{background:#bd3f47}.biglwa-post-actions [data-post-archive]{background:#d1ad2f;color:#302719}.biglwa-post-actions [data-post-enlarge]{background:#4e8f61}
/* Instagram-imported cards get a tiny browser-window header. The strip is intentionally
   much thinner than the card itself: aura tint, three small traffic-light controls at right,
   and carousel tabs that sit in the same strip like browser tabs. */
/* Instagram uses one shared card treatment for both persisted Feed imports and the
   live Orbit cards. The live renderer no longer carries its own competing stylesheet. */
/* These cards borrow .module-list-item, which is a two-column row meant for a small
   label and a value. Left as a grid, the picture went into the first column and the
   send tray into the second, so the rim shadow was drawn around a shape the card
   no longer had and read as if it belonged to the card above. A media card is a
   single block: the picture, then the tray underneath it. */
.biglwa-instagram-card,.instagram-feed-item{
  display:block!important;grid-template-columns:none!important;align-items:stretch!important;
  width:100%!important;max-width:100%!important;margin:0 0 18px!important;padding:0!important;
  background:rgba(var(--aura-rgb,216,95,109),.09)!important;
  border-color:rgba(var(--aura-rgb,216,95,109),.2)!important;
  box-shadow:var(--feed-card-shadow,3px 3px 0 var(--feed-card-rim,var(--orbit-rim,#f36b21)),0 12px 24px -16px rgba(216,95,109,.3))!important;
  border-radius:11px!important;overflow:hidden!important
}
.biglwa-instagram-card .biglwa-instagram-browser-strip,
.instagram-feed-item .biglwa-instagram-strip{
  height:15px!important;padding:1px 4px!important;gap:3px;
  box-sizing:border-box;display:flex;align-items:center;
  background:rgba(var(--aura-rgb,216,95,109),.17)!important;border:0!important;
  border-radius:10px 10px 0 0;position:relative;z-index:8
}
.biglwa-instagram-browser-tabs,.biglwa-instagram-tabs{
  display:flex;align-items:flex-end;gap:2px;min-width:0;height:12px;margin-right:auto
}
.biglwa-instagram-browser-tab,.biglwa-instagram-tab{
  height:11px;min-width:14px;padding:0 4px;border:0;
  border-radius:4px 4px 1px 1px;background:rgba(255,255,255,.22);
  color:rgba(75,45,20,.78);font:800 6px/11px system-ui;cursor:pointer
}
.biglwa-instagram-browser-tab.is-active,.biglwa-instagram-tab.is-active{
  height:12px;background:#fff3e2;color:#5a4c46;
  box-shadow:0 -1px 0 rgba(255,255,255,.5)
}
.biglwa-instagram-browser-actions,.biglwa-instagram-actions{
  display:flex;align-items:center;gap:3px;margin-left:auto
}
.biglwa-instagram-browser-actions button,
.biglwa-instagram-actions button,
.biglwa-instagram-actions a{
  width:8px!important;height:8px!important;min-width:8px!important;
  padding:0!important;border:0!important;border-radius:50%!important;
  display:block!important;color:transparent!important;font-size:0!important;
  line-height:0!important;cursor:pointer;box-shadow:none!important
}
.biglwa-instagram-browser-actions [data-post-delete],
.biglwa-instagram-actions button:nth-child(1){background:#bd3f47}
.biglwa-instagram-browser-actions [data-post-archive],
.biglwa-instagram-actions button:nth-child(2){background:#d1ad2f}
.biglwa-instagram-browser-actions [data-post-enlarge],
.biglwa-instagram-actions a{background:#4e8f61}
.biglwa-instagram-card .biglwa-slide,
.instagram-feed-item img,.instagram-feed-item video{
  border-radius:0!important;background:#c7c7c7
}
.biglwa-instagram-card .biglwa-slide>img{border-radius:0!important}
.biglwa-instagram-browser-actions button:hover,
.biglwa-instagram-actions button:hover,
.biglwa-instagram-actions a:hover{filter:brightness(1.08);transform:translateY(-1px)}
/* The source is told by the orange card treatment instead of an extra label. */
.biglwa-pin-src{display:none}
/* A post with more than one photo becomes a slideshow moving on by itself, with dots and
   arrows so it is still readable and pausable by hand. The frame holds one fixed shape for
   the whole life of the card: it starts at 4/5 and is measured once, from the first photo,
   when that photo arrives. Every picture then fills that fixed frame and is contained
   inside it, so advancing the slideshow cannot resize the card, cannot push the column
   around underneath the reader, and cannot leave a card sitting past its own ratio.
   The starting ratio is also why a picture that fails to load changes nothing: the frame
   is already the right size and simply stays empty. */
.biglwa-slide{position:relative;width:100%;aspect-ratio:4/5;min-height:120px;background:#efe7dd;overflow:hidden;border-radius:15px 15px 0 0}
.biglwa-slide>img{opacity:0;transition:opacity .45s ease}
.biglwa-slide>img.is-on{opacity:1}
.biglwa-slide-dot{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;gap:5px;z-index:3}
.biglwa-slide-dot i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.55);
  box-shadow:0 0 0 1px rgba(24,16,14,.35);pointer-events:none}
.biglwa-slide-dot i.is-on{background:#fff;box-shadow:0 0 0 1px rgba(24,16,14,.6)}
.biglwa-slide-btn{position:absolute;top:50%;transform:translateY(-50%);z-index:3;
  width:28px;height:28px;border:0;border-radius:50%;background:rgba(24,16,14,.5);color:#fff;
  font:700 15px/1 system-ui;cursor:pointer;opacity:0;transition:opacity .2s ease}
.biglwa-slide:hover .biglwa-slide-btn,.biglwa-slide:focus-within .biglwa-slide-btn{opacity:1}
.biglwa-slide-btn.prev{left:6px}
.biglwa-slide-btn.next{right:6px}
.biglwa-slide-count{position:absolute;right:8px;top:8px;z-index:6;padding:3px 8px;border-radius:999px;
  background:rgba(24,16,14,.55);color:#fff;font:700 9px/1.5 system-ui;letter-spacing:.05em}
/* A single picture still pushes the card to its own height, because that shape is the
   picture's own and it is known before anything is drawn. A slideshow cannot: its shape
   would otherwise change every time a photo with a different ratio came on, which is what
   made cards drift while the page was being scrolled. So a slideshow frame is measured
   once and held, and its pictures are contained inside that shape. */
.biglwa-pin-img,.instagram-feed-item img,.instagram-feed-item video{
  display:block;width:100%;height:auto;max-height:none;aspect-ratio:auto;object-fit:contain
}
/* A saved video plays in place as a video, with its poster standing in until it is asked
   to. It is given a quiet frame so a transparent or very short file cannot look broken. */
.biglwa-pin-img[data-feed-video]{
  background:#171310;min-height:140px;max-height:72vh;width:100%;border-radius:8px
}
.biglwa-slide>img{display:block;position:absolute;inset:0;width:100%;height:100%;max-height:none;aspect-ratio:auto;object-fit:contain;z-index:1}
/* Someone who has asked their system for less motion gets a slideshow that holds still. */
@media (prefers-reduced-motion:reduce){.biglwa-slide>img{transition:none}}
#biglwaFeedPicker{display:none}
.biglwa-pick{position:relative;display:inline-flex;align-items:center;gap:8px;cursor:pointer;
  border:1px dashed rgba(80,70,64,.4);border-radius:12px;padding:12px 14px;font:600 13px/1 system-ui;color:#5a4f47}
.biglwa-pick:hover{background:#fff6ec}
.biglwa-thumb{width:100%;border-radius:12px;margin-top:10px;display:block}
.biglwa-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px;margin-top:10px}
.biglwa-thumbs .biglwa-thumb{margin-top:0;aspect-ratio:1/1;overflow:hidden;background:#efe7dd}
.biglwa-thumbs .biglwa-thumb img{width:100%;height:100%;object-fit:cover;display:block;border-radius:12px}
#biglwaFeedStatus{font:600 12px/1.5 system-ui;margin:9px 0 0;min-height:1em}
/* The preview strip sits front and centre above the board: four pictures in a single row,
   wider than a card so it reads as a header rather than another item in the feed. */
.biglwa-feed-hero{margin:0 0 20px;padding:14px;border:1px solid rgba(80,70,64,.16);border-radius:18px;
  background:linear-gradient(180deg,#fffdf9,#fff6ec);box-shadow:0 12px 28px -18px rgba(48,43,40,.4)}
.biglwa-feed-hero[hidden]{display:none}
.biglwa-feed-hero-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 3px 11px}
.biglwa-feed-hero-head h3{margin:0;font:700 12px/1.3 system-ui;letter-spacing:.05em;text-transform:uppercase;color:#6f645c}
.biglwa-feed-hero-head span{font:600 10px/1.3 system-ui;color:#9b8a7c}
.biglwa-feed-hero-grid{display:grid;gap:12px}
.biglwa-feed-hero-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.biglwa-feed-hero-row a,.biglwa-feed-hero-row>div,.biglwa-feed-hero-row button{position:relative;display:block;overflow:hidden;
  aspect-ratio:4/3;border-radius:14px;background:#efe7dd;text-decoration:none;
  border:1px solid rgba(80,70,64,.14);box-shadow:0 8px 18px -12px var(--accent,#c1355a)}
.biglwa-feed-hero-row img{width:100%;height:100%;object-fit:cover;display:block}
.biglwa-feed-hero-preview{cursor:zoom-in;width:100%;padding:0;appearance:none;font:inherit}
.biglwa-feed-hero-preview:focus-visible{outline:3px solid #6e477b;outline-offset:2px}
.biglwa-feed-hero-count{position:absolute;left:8px;top:8px;z-index:2;padding:3px 8px;border-radius:999px;
  background:rgba(24,16,14,.55);color:#fff;font:700 9px/1.5 system-ui;letter-spacing:.04em}
.biglwa-feed-hero-empty{display:grid;place-items:center;aspect-ratio:4/3;border-radius:14px;
  border:1px dashed rgba(80,70,64,.28);background:rgba(255,255,255,.5);
  font:600 10px/1.4 system-ui;color:#9b8a7c;text-align:center;padding:8px}
/* Matched on the row as well as the class, so the dashed edge wins against the border the
   shared tile rule sets. Without the second selector the slot renders as a solid card and
   reads as a real post with a broken picture. */
.biglwa-feed-hero-row>.biglwa-feed-hero-empty{border-style:dashed}
@media (max-width:760px){.biglwa-feed-hero-row{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* The enlarged view. The picture keeps its own shape inside the bounds of the viewport,
   a straight link opens the full-size image, and arrow keys or the on-screen arrows
   move between the photos of a multi-photo post. */
.biglwa-lightbox{position:fixed;inset:0;z-index:9000;background:rgba(22,15,12,.86);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px}
.biglwa-lightbox-close{position:absolute;top:14px;right:14px;z-index:2;width:38px;height:38px;border:0;
  border-radius:50%;background:rgba(24,16,14,.6);color:#fff;font:700 20px/1 system-ui;cursor:pointer}
.biglwa-lightbox-close:hover{background:#1d1613}
.biglwa-lightbox-stage{position:relative;display:grid;place-items:center;width:100%;max-width:min(960px,92vw)}
.biglwa-lightbox-stage img{display:block;max-width:100%;max-height:72vh;object-fit:contain;border-radius:10px;
  box-shadow:0 24px 60px -24px rgba(0,0,0,.7)}
.biglwa-lightbox-video-stage{width:auto;max-width:min(92vw,100%)}
.biglwa-lightbox-video{display:block;width:auto!important;height:auto!important;max-width:min(92vw,100%)!important;max-height:76dvh!important;object-fit:contain;background:#171310;border:1px solid #b78a65;border-radius:6px;box-shadow:3px 3px 0 #a52a0c}
.biglwa-lightbox-embed-stage{width:min(900px,92vw)}
.biglwa-lightbox-count{position:absolute;left:10px;top:10px;z-index:2;padding:4px 10px;border-radius:999px;
  background:rgba(24,16,14,.6);color:#fff;font:700 11px/1.5 system-ui;letter-spacing:.05em}
.biglwa-lightbox-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:40px;height:40px;
  border:0;border-radius:50%;background:rgba(24,16,14,.55);color:#fff;font:700 20px/1 system-ui;cursor:pointer}
.biglwa-lightbox-arrow:hover{background:#1d1613}
.biglwa-lightbox-arrow.prev{left:12px}
.biglwa-lightbox-arrow.next{right:12px}
.biglwa-lightbox-meta{display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap;justify-content:center;
  max-width:min(740px,90vw);color:#fff8f2}
.biglwa-lightbox-meta .biglwa-lightbox-caption{color:inherit;margin:0;flex:1 1 auto}
.biglwa-lightbox-view{padding:6px 8px;border-radius:5px;font:650 12px/1.4 system-ui;
  text-decoration:underline;text-underline-offset:3px;color:#fff8f2;background:#241e1be0;flex:none}
.biglwa-lightbox-view:hover,.biglwa-lightbox-view:focus-visible{background:#443c38;color:white}
@media (max-width:640px){.biglwa-lightbox-stage img{max-height:62vh}}
.biglwa-photo-map{max-width:100%;font:600 12px/1.4 system-ui;color:#fff8f2}
.biglwa-photo-map summary{cursor:pointer;border:1px solid #e3c6b7;border-radius:6px;padding:7px 10px;background:#3a1019;color:inherit}
.biglwa-photo-map[open]{flex:1 1 100%;padding:8px;border:1px solid #bd8c96;border-radius:8px;background:#27060e}
.biglwa-photo-map form{display:flex;flex-wrap:wrap;align-items:end;gap:7px;margin:8px 0 0}
.biglwa-photo-map label{display:grid;gap:3px;flex:1 1 190px}
.biglwa-photo-map input{width:100%;min-width:0;padding:8px;border-radius:5px;background:#fff7eb;color:#302524;border:1px solid #bd8c96}
.biglwa-photo-map button{padding:8px;border:1px solid #bd8c96;border-radius:5px;background:#6d1428;color:#fff7eb;cursor:pointer}
.biglwa-photo-map button[hidden]{display:none!important}
.biglwa-photo-map small{flex:1 1 100%;font-weight:400}
.biglwa-lightbox:has(.biglwa-photo-map[open]){overflow:auto;justify-content:flex-start}
.biglwa-lightbox:has(.biglwa-photo-map[open]) .biglwa-lightbox-stage img{max-height:48vh}

/* Hybrid of Pinterest's airy masonry and Instagram's compact post chrome.
   All sources share shape, placement, accessibility and action positions. */
#feedPageList .biglwa-pin-post,
#feedPageList .biglwa-instagram-card,
#feedPageList .pinterest-feed-item{
  position:relative!important;display:inline-block!important;vertical-align:top!important;
  box-sizing:border-box!important;width:100%!important;min-width:0!important;
  padding:0!important;margin:0 0 19px!important;border-radius:15px!important;
  border:1px solid #e4d4c8!important;background:#fff8ef!important;
  box-shadow:var(--feed-card-shadow,4px 5px 0 var(--feed-card-rim,#bc3548),0 13px 27px -17px #4b3934a1)!important;
  overflow:visible!important;isolation:isolate
}
#feedPageList .biglwa-unified-media{overflow:hidden;border-radius:14px 14px 0 0;min-height:0;background:#e7ddd2;line-height:0}
#feedPageList .biglwa-unified-media>img,
#feedPageList .biglwa-unified-media>.biglwa-pin-img{width:100%!important;height:auto!important;max-height:none!important;object-fit:cover!important;display:block!important;aspect-ratio:auto!important;border-radius:14px 14px 0 0!important}
#feedPageList .biglwa-unified-media .biglwa-slide{border-radius:14px 14px 0 0}
#feedPageList .biglwa-unified-media .biglwa-slide>img{object-fit:cover!important}
#feedPageList .biglwa-unified-source{position:absolute;left:9px;top:9px;z-index:7;
  border:1px solid #fff9e8ab;border-radius:20px;padding:5px 9px;
  color:#fffdf7;background:rgba(40,30,29,.76);backdrop-filter:blur(6px);
  font:750 9px/1.1 ui-monospace,monospace;letter-spacing:.04em;pointer-events:none}
#feedPageList .biglwa-card-options{position:absolute!important;top:auto!important;bottom:8px!important;right:8px!important;
  z-index:15!important;display:block!important;width:auto!important;min-width:0!important;
  margin:0!important;padding:0!important;background:transparent!important;border:0!important;
  box-shadow:none!important;overflow:visible!important}
#feedPageList .biglwa-card-options>summary{list-style:none;cursor:pointer;width:34px;height:34px;
  display:grid;place-items:center;border:1px solid #fffdf3b5;border-radius:11px;
  color:#fff9ee;background:rgba(39,29,29,.83);font:800 24px/1 system-ui;
  letter-spacing:0;backdrop-filter:blur(8px)}
#feedPageList .biglwa-card-options>summary::-webkit-details-marker{display:none}
.biglwa-feed-boards-icon{display:block;flex:none;pointer-events:none;color:inherit}
#feedPageList .biglwa-card-options>summary:hover,#feedPageList .biglwa-card-options>summary:focus-visible{
  background:#a2394b;outline:2px solid #f5daba;outline-offset:1px}
#feedPageList .biglwa-card-options .biglwa-send-tray{
  display:none;position:absolute;top:auto;bottom:40px;right:0;z-index:20;min-width:195px;max-width:min(250px,82vw);
  width:max-content;flex-direction:column;align-items:stretch;gap:5px;box-sizing:border-box;
  border:1px solid #c8b0a1;border-radius:12px;padding:9px;background:#fffbf4;
  color:#40322d;box-shadow:0 12px 23px #35251c42}
#feedPageList .biglwa-card-options[open] .biglwa-send-tray{display:flex!important}
#feedPageList .biglwa-card-options .biglwa-send-tray button,
#feedPageList .biglwa-card-options .biglwa-send-tray a{display:block;text-align:left;
  width:100%;min-width:0;padding:8px 10px;border-radius:7px;border:0;
  background:#f4e9df;color:#3c302d;font:700 11px/1.2 system-ui;text-decoration:none}
#feedPageList .biglwa-card-options .biglwa-send-tray button:hover,
#feedPageList .biglwa-card-options .biglwa-send-tray a:hover{background:#f3ced2}
#feedPageList .biglwa-card-options .biglwa-send-tray input{width:100%;min-width:0;box-sizing:border-box;
  border:1px solid #d1bcb1;border-radius:7px;padding:8px;font:500 11px/1.3 system-ui}
#feedPageList .biglwa-card-options .biglwa-send-status{white-space:normal}
#feedPageList .biglwa-send-toggle{display:none!important}
#feedPageList .biglwa-instagram-browser-strip{display:none!important}
#feedPageList .biglwa-post-actions{display:none!important}
#feedPageList .pinterest-feed-item{--feed-card-rim:#e60023}
@media(max-width:520px){#feedPageList .biglwa-card-options .biglwa-send-tray{max-width:min(220px,87vw)}}

`;
function installStyle() {
if (document.getElementById("biglwaFeedStyle")) return;
const style = document.createElement("style");
style.id = "biglwaFeedStyle";
style.textContent = STYLE + "\n/* MyFeed mass selection: the source/app label becomes a checkbox on hover or focus.\n   Touch devices keep the checkbox exposed so selection does not require hover. */\n#feedPageList .biglwa-unified-source.is-selectable{\n position:absolute!important;top:9px!important;left:9px!important;z-index:12!important;\n display:flex!important;align-items:center!important;justify-content:center!important;\n min-width:27px!important;min-height:25px!important;padding:4px 7px!important;\n border:1px solid rgba(255,255,255,.8)!important;border-radius:5px!important;\n background:rgba(35,22,24,.78)!important;color:#fff!important;\n box-shadow:0 2px 8px #160b0c55!important;cursor:pointer!important;pointer-events:auto!important;touch-action:manipulation!important;\n}\n#feedPageList .biglwa-unified-source.is-selectable .biglwa-source-app-name{display:block!important}\n#feedPageList .biglwa-unified-source.is-selectable input{display:none!important;width:17px!important;height:17px!important;margin:0!important;accent-color:#ef8b98!important;cursor:pointer!important}\n#feedPageList .biglwa-pin-post:hover .biglwa-unified-source.is-selectable .biglwa-source-app-name,\n#feedPageList .biglwa-pin-post:focus-within .biglwa-unified-source.is-selectable .biglwa-source-app-name{display:none!important}\n#feedPageList .biglwa-pin-post:hover .biglwa-unified-source.is-selectable input,\n#feedPageList .biglwa-pin-post:focus-within .biglwa-unified-source.is-selectable input{display:block!important}\n#feedPageList .biglwa-unified-source.is-selectable:has(input:checked){background:#7c243b!important;border-color:#ffd9dc!important}\n@media(hover:none){\n #feedPageList .biglwa-unified-source.is-selectable .biglwa-source-app-name{display:none!important}\n #feedPageList .biglwa-unified-source.is-selectable input{display:block!important}\n}\n.biglwa-myfeed-bulk-toolbar{\n display:grid;gap:8px;margin:0 0 16px;padding:12px 14px;\n border:1px dashed rgba(var(--aura-rgb,216,95,109),.72);\n background:rgba(38,20,24,.94);color:#fff4e8;border-radius:5px;\n box-shadow:3px 3px 0 rgba(var(--aura-rgb,216,95,109),.25);\n}\n.biglwa-myfeed-bulk-toolbar[hidden]{display:none!important}\n.biglwa-myfeed-bulk-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.biglwa-myfeed-bulk-head strong{font:700 13px/1.2 system-ui,sans-serif}\n.biglwa-myfeed-bulk-head span{font:500 10px/1.35 system-ui,sans-serif;color:#e2c5c0}\n.biglwa-myfeed-bulk-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}\n.biglwa-myfeed-bulk-actions button,.biglwa-myfeed-bulk-actions input{\n min-height:32px;padding:6px 10px;border:1px solid rgba(var(--aura-rgb,216,95,109),.68);\n border-radius:3px;background:rgba(255,248,239,.96);color:#352328;\n font:700 10px/1.2 system-ui,sans-serif;cursor:pointer;\n}\n.biglwa-myfeed-bulk-actions button:hover:not(:disabled){background:#f2cbd0}\n.biglwa-myfeed-bulk-actions button:disabled{opacity:.4;cursor:not-allowed}\n.biglwa-myfeed-bulk-actions button.is-secondary{background:transparent;color:#fff0e5}\n.biglwa-myfeed-bulk-actions input{flex:1 1 165px;min-width:145px;cursor:text}\n.biglwa-myfeed-bulk-status{min-height:14px;color:#f4d9d5;font:600 10px/1.4 system-ui,sans-serif}\n" + "\n/* Orbit imports are account drafts until the member explicitly publishes them. */\n#biglwaOrbitDrafts{margin:0 0 18px;padding:16px;border:1px solid rgba(80,70,64,.16);border-radius:18px;background:#fffdf9;box-shadow:0 10px 24px -18px rgba(48,43,40,.35)}\n#biglwaOrbitDrafts[hidden]{display:none}\n.biglwa-drafts-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:12px}\n.biglwa-drafts-head h3{margin:0;font:700 13px/1.2 system-ui;color:#2f2a27}\n.biglwa-drafts-head p{margin:4px 0 0;max-width:650px;font:500 10px/1.45 system-ui;color:#81766f}\n.biglwa-drafts-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}\n.biglwa-draft-card{position:relative;display:grid;gap:7px;padding:8px;border:1px solid #dfd6cd;border-radius:13px;background:#fff;cursor:pointer}\n.biglwa-draft-card input{position:absolute;left:9px;top:9px;z-index:2;width:17px;height:17px;accent-color:#c1355a}\n.biglwa-draft-card img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:9px;background:#eee7df}\n.biglwa-draft-card b{display:block;font:700 10px/1.35 system-ui;color:#302b28;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}\n.biglwa-draft-card small{display:block;margin-top:3px;font:600 9px/1.3 system-ui;color:#8b8179}\n@media(max-width:760px){.biglwa-drafts-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.biglwa-drafts-head{align-items:flex-start;flex-direction:column}}\n";
document.head.appendChild(style);
}
/* Responsive owner-only draft rail and constrained original-provider player. */
const importedMediaStyle=document.createElement('style');
importedMediaStyle.id='biglwaExternalOrbitMediaStyle';
importedMediaStyle.textContent=
'#biglwaOrbitDrafts .biglwa-draft-fallback{display:grid;place-items:center;min-height:120px;background:#d9d0c6;color:#3a2927;border-radius:8px;font-size:28px}'+
'#biglwaOrbitDrafts .biglwa-draft-card a{display:inline-block;margin-top:5px;color:#71334b;font-size:11px}'+
'#feedPageList .biglwa-source-video{position:relative;width:100%;aspect-ratio:9/16;max-height:580px;overflow:hidden;background:#181219;border-radius:8px}'+
'#feedPageList .biglwa-source-video iframe{width:100%;height:100%;border:0;display:block}';
if(!document.getElementById(importedMediaStyle.id))document.head.appendChild(importedMediaStyle);
let refs;
async function firebase() {
if (!refs) {
const [{ initializeApp, getApps }, store, { getAuth }] = await Promise.all([
import("https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"),
import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js"),
import("https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js")
]);
const app = getApps()[0] || initializeApp({
apiKey: "AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY",
authDomain: "biglwa.firebaseapp.com",
projectId: "biglwa",
appId: "1:83232670555:web:e04927b20458390b3b507e"
});
refs = {
db: store.getFirestore(app),
auth: getAuth(app),
doc: store.doc, getDoc: store.getDoc, deleteDoc: store.deleteDoc,
addDoc: store.addDoc, collection: store.collection, query: store.query, orderBy: store.orderBy,
limit: store.limit, where: store.where, getDocs: store.getDocs, serverTimestamp: store.serverTimestamp,
writeBatch:store.writeBatch, updateDoc: store.updateDoc, setDoc: store.setDoc
};
}
return refs;
}
function say(text, tone) {
const node = document.getElementById("biglwaFeedStatus");
if (!node) return;
node.textContent = text || "";
node.style.color = tone === "bad" ? "#a53332" : tone === "good" ? "#3f6b4a" : "#6b5f56";
}
function when(iso) {
const then = Date.parse(iso || "");
if (!then) return "";
const mins = Math.round((Date.now() - then) / 60000);
if (mins < 1) return "just now";
if (mins < 60) return mins + " min ago";
const hours = Math.round(mins / 60);
if (hours < 24) return hours + " hr ago";
return new Date(then).toLocaleDateString();
}
let posts = [];
let draftPosts = [];
let draftTrayOpen = false;
let feedSort = "latest";
let feedAppFilter = "all";
const selectedPostIds = new Set();
let bulkToolbar = null;
function sortedFeed(list){
const rows=[...list];
const activity=item=>["likeCount","likes","saveCount","saves","commentCount","views"].reduce((n,key)=>n+Math.max(0,Number(item[key])||0),0);
const dailyKey=item=>{let v=2166136261;for(const c of new Date().toISOString().slice(0,10)+":"+String(item.id||""))v=Math.imul(v^c.charCodeAt(0),16777619);return v>>>0};
return rows.sort((a,b)=>{
const ap=Number(a.myFeedPinnedAt)||0,bp=Number(b.myFeedPinnedAt)||0;
if(Boolean(ap)!==Boolean(bp))return bp?1:-1;
if(ap&&bp&&ap!==bp)return ap-bp;
if(feedSort==="popular"){const d=activity(b)-activity(a);if(d)return d;}
if(feedSort==="daily"){const d=dailyKey(a)-dailyKey(b);if(d)return d;}
const diff=postTimeMs(b)-postTimeMs(a);
return (feedSort==="oldest"?-diff:diff)||String(a.id||"").localeCompare(String(b.id||""));
});
}
let loading = false;
let drawnOn = null;
let drawnSignature = null;
let instagramHydrating = false;
// The public wall is shared; the Studio thumbnail must be account-owned only.
let studioOwnerUid='';
let studioOwnPosts=[];
/* Ordering and the owner fields are read consistently with orbit-posts.js. Sorting on the
   raw source string mis-ordered Instagram's epoch-seconds timestamps and put the newest
   card in the wrong place, which is what made the most recent Instagram card look like it
   had not uploaded. */
function postTimeMs(post) {
const parse = window.__biglwaOrbitPosts?.sourceTimeMs;
if (typeof parse === "function") {
return parse(post.sourceCreatedAt) || parse(post.sourceCreatedAtMs) || timestampMs(post.createdAt);
}
return timestampMs(post.createdAt || post.sourceCreatedAt);
}
// Published Aura is read only from the author's public directory look, not another
// account's private customization record or the viewer's chosen color.
const publicAuraCache=new Map();
async function fillPublicAuthorAuras(store,records){
const origins=new Set();
for(const post of records){
if(!(post?.orbitImported===true||(post?.source==='biglwa'&&post?.sourceUrl)))continue;
if(safeAura(post.authorAuraColor||post.auraColor))continue;
const name=String(post.usernameLower||post.username||'').replace(/^@/,'').toLowerCase();
if(/^[a-z0-9._-]{5,24}$/.test(name))origins.add(name);
}
const names=[...origins].slice(0,24);
await Promise.allSettled(names.map(async name=>{
const cached=publicAuraCache.get(name);
if(cached&&Date.now()-cached.at<120000)return;
try{
const doc=await store.getDoc(store.doc(store.db,'usernames',name));
publicAuraCache.set(name,{color:safeAura(doc.data()?.look?.auraColor),at:Date.now()});
}catch{publicAuraCache.set(name,{color:'',at:Date.now()})}
}));
for(const post of records){
if(safeAura(post.authorAuraColor||post.auraColor))continue;
const name=String(post.usernameLower||post.username||'').replace(/^@/,'').toLowerCase();
const aura=publicAuraCache.get(name)?.color;
if(aura)post.authorAuraColor=aura;
}
}
async function loadPosts() {
if (loading) return posts;
loading = true;
try {
const { db, auth, collection, query, where, limit, getDocs } = await firebase();
const user = auth.currentUser;
if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode')){
posts=[];draftPosts=[];studioOwnPosts=[];studioOwnerUid='';
return [];
}
let rootPosts = [];
let profilePosts = [];
let rootComplete=false;
if(user)try {
const publicSnap = await getDocs(query(collection(db, "posts"), where("uid", "==", user.uid),where("state", "==", "approved"), limit(FEED_SIZE)));
rootComplete=publicSnap.docs.length<FEED_SIZE&&publicSnap.metadata?.fromCache===false;
rootPosts = publicSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
} catch (error) {
console.error("BIGLWA collective feed root load:", error);
}
if (user) {
try {
const profileSnap = await getDocs(collection(db, "users", user.uid, "posts"));
profilePosts = profileSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
/* Exact recovery path for a connected Instagram account whose first restore
           happened before the account Feed persistence module was ready. */
const instagram = window.__biglwaInstagramOrbit;
const hasInstagram = profilePosts.some((p) => p.orbitImported && String(p.source || "").toLowerCase() === "instagram");
if (rootComplete && auth.currentUser?.uid===user.uid && !hasInstagram && !rootPosts.some((p) => p.orbitImported && String(p.source || "").toLowerCase() === "instagram")
&& instagram?.state?.connected && Array.isArray(instagram.state.media) && instagram.state.media.length && !instagramHydrating
&& typeof instagram.restore === "function") {
instagramHydrating = true;
try { await instagram.restore(); } catch (error) {
console.warn("BIGLWA Instagram feed hydration:", error);
} finally {
instagramHydrating = false;
}
const refreshed = await getDocs(collection(db, "users", user.uid, "posts"));
profilePosts = refreshed.docs.map((d) => ({ id: d.id, ...d.data() }));
}
const profileApproved = profilePosts.filter((p) => p.uid===user.uid && p.state === "approved");
const rootIds = new Set(rootPosts.map((p) => p.id));
// Merge the local view only. A capped or failed query cannot prove a post was deleted.
for (const profilePost of profileApproved) {
if (rootIds.has(profilePost.id)) continue;
rootIds.add(profilePost.id);
rootPosts.push(profilePost);
}
} catch (error) {
console.warn("BIGLWA account post load:", error);
}
}
// Never use public /posts as the owner Studio thumbnail. Private Studio
// previews can only draw from the signed-in UID's account posts.
if(user && auth.currentUser?.uid!==user.uid){studioOwnerUid='';studioOwnPosts=[];posts=[];draftPosts=[];return [];}
studioOwnerUid=user?.uid||'';
studioOwnPosts=user?profilePosts.filter(p=>p.uid===user.uid&&p.state==='approved')
.sort((a,b)=>postTimeMs(b)-postTimeMs(a)).slice(0,FEED_SIZE):[];
// Resolve member Aura provenance from publicly shared author looks, keeping
// the card's own author color rather than borrowing the current viewer's.
await fillPublicAuthorAuras({db,doc:(await firebase()).doc,getDoc:(await firebase()).getDoc},rootPosts);
posts = rootPosts
.filter((p) => user && p.uid===user.uid && p.state === "approved")
.sort((a, b) => postTimeMs(b) - postTimeMs(a))
.slice(0, FEED_SIZE);
draftPosts = [];
if (user) {
const draftSnap = await getDocs(query(
collection(db, "posts"),
where("uid", "==", user.uid),
where("state", "==", "draft"),
limit(40)
));
if(auth.currentUser?.uid!==user.uid||window.__biglwaPublicStorageView){posts=[];studioOwnerUid="";studioOwnPosts=[];draftPosts=[];return [];}
draftPosts = draftSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
.sort((a, b) => timestampMs(b.updatedAt || b.createdAt) - timestampMs(a.updatedAt || a.createdAt));
}
} catch (error) {
console.error("BIGLWA feed load:", error);
posts = [];studioOwnPosts=[];
draftPosts = [];
} finally {
loading = false;
}
renderPosts(true);
renderDraftPanel();
renderHero(true);
return posts;
}
function timestampMs(value) {
if (!value) return 0;
if (typeof value.toMillis === "function") return value.toMillis();
const parsed = Date.parse(value);
return Number.isFinite(parsed) ? parsed : 0;
}
/* Studio's picture reel shuffles real published photographs; it never uses
   defaults or edits the underlying feed order and account data. */
const HERO_SLOTS = 1;
const HERO_ROTATION_MS = 30000;
const HERO_GLOBE_STILL='/assets/loading-globe-matched-still-20261129.gif';
const HERO_GLOBE_LOOP='/assets/loading-globe-rotating-slow-20261129.gif';
function setHeroGlobeLoading(anchor,loading){
const globe=anchor?.querySelector('.biglwa-feed-world-mark img');
if(!globe)return;
const animate=Boolean(loading&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const src=animate?HERO_GLOBE_LOOP:HERO_GLOBE_STILL;
globe.classList.toggle('is-rotating',animate);
if(globe.getAttribute('src')!==src)globe.src=src;
}
/* Film preview is a contact sheet for PHOTOGRAPHS, not video posters.
   Other Feed cards remain mixed-media and keep their existing video behavior.
   Imported Orbit photos must still use their durable managed R2 media URLs. */
const heroPhotoUrl = post => {
if (!post) return "";
const valid=pictureUrls(post);
if (!valid.length) return "";
const items=Array.isArray(post.mediaItems)?post.mediaItems.filter(Boolean):[];
if (items.length) {
const pictures=items.filter(piece=>piece.isPicture!==false &&
!/^video/i.test(String(piece.mediaType||piece.type||piece.kind||"")) &&
!looksLikeVideoFile(piece.url));
if (!pictures.length) return "";
const candidates=pictures.flatMap(piece=>[piece.url,piece.thumbnailUrl,orbitUrlFromKey(piece.key)]);
return candidates.find(url=>url&&valid.includes(url)) ||
(post.orbitImported?valid.find(managedOrbitUrl)||"":"");
}
const declaredType=String(post.mediaType||post.type||post.kind||"").toLowerCase();
if (post.isVideo===true || /^video|^reel|^clip/.test(declaredType) ||
playableVideo(post) || (post.sourceHostedMedia===true&&
['tiktok','youtube'].includes(String(post.source||'').toLowerCase())))return "";
return valid[0]||"";
};
let heroOn = null;
let heroSignature = null;
let heroSelectedKeys = [];
let heroOwnerKey = null;
let heroRotationTimer=0;
let heroLastPhotoId='';
const heroFailedUrls = new Set();
const heroPostKey = post => String(post.id||'')+':'+heroPhotoUrl(post);
/* Shuffle a copy of approved photo posts; prefer unseen pictures between
   rotations when a member has enough, with no fixed four-photo default. */
function shuffleHeroPosts(pool, previous=[]) {
const unique=[...new Map(pool.map(post=>[heroPostKey(post),post])).values()];
for(let i=unique.length-1;i>0;i--){
const j=Math.floor(Math.random()*(i+1));
[unique[i],unique[j]]=[unique[j],unique[i]];
}
if(previous.length&&unique.length>HERO_SLOTS){
const old=new Set(previous);
const unseen=unique.filter(post=>!old.has(heroPostKey(post)));
const seen=unique.filter(post=>old.has(heroPostKey(post)));
unique.splice(0,unique.length,...unseen,...seen);
}
let selected=unique.slice(0,HERO_SLOTS);
if(previous.length&&selected.length>1&&
selected.every((post,index)=>heroPostKey(post)===previous[index])){
selected=[...selected.slice(1),selected[0]];
}
return selected;
}
function armHeroRotation(anchor,count){
clearTimeout(heroRotationTimer);heroRotationTimer=0;
if(!anchor?.isConnected||count<2)return;
heroRotationTimer=setTimeout(()=>{
heroRotationTimer=0;if(!anchor.isConnected)return;
if(document.hidden||anchor.hidden||!anchor.getClientRects().length||anchor.contains(document.activeElement)||anchor.querySelector('.is-photo-loading')){armHeroRotation(anchor,count);return;}
renderHero(true,true);
},HERO_ROTATION_MS);
}
function renderHero(force,rotate=false) {
const anchor = document.getElementById("biglwaFeedHero");
if (!anchor) {clearTimeout(heroRotationTimer);heroRotationTimer=0;return;}
/* The class lives on the markup in the module page, but it is asserted here as well so
     the strip is still a panel if that markup is ever built without it. */
anchor.classList.add("biglwa-feed-hero","biglwa-feed-world-preview");
/* Owner Studio uses only that signed-in member's approved account posts.
     Visitor previews use only the viewed profile's approved posts. */
const isPublicProfile=Boolean(window.__biglwaPublicStorageView);
const verifiedUid=String(window.BigLWAAccountStorage?.uid||identity()?.uid||'');
const previewPosts=isPublicProfile?[]:(verifiedUid&&studioOwnerUid===verifiedUid?studioOwnPosts:[]);
const ownerKey=(isPublicProfile?'public:':'owner:')+(isPublicProfile?String(window.__biglwaViewedProfile?.uid||''):verifiedUid);
if(heroOwnerKey!==ownerKey){clearTimeout(heroRotationTimer);heroRotationTimer=0;heroOwnerKey=ownerKey;heroSelectedKeys=[];heroFailedUrls.clear();heroLastPhotoId='';if(!isPublicProfile&&verifiedUid)try{heroLastPhotoId=sessionStorage.getItem('biglwaMyFeedLastPhoto:'+verifiedUid)||''}catch{}}
const storedPosts=previewPosts.filter(post=>!isSponsoredPost(post)&&post.state==='approved'&&heroPhotoUrl(post)&&!heroFailedUrls.has(heroPhotoUrl(post)));
const requiresSync=previewPosts.some(post=>post.orbitImported&&
['instagram','pinterest'].includes(String(post.source||'').toLowerCase())&&!pictureUrls(post).length);
// No member-published pictures? Never display fixed sample photographs.
// Keep the restoration prompt if the account's Orbit photos need syncing.
anchor.hidden=isPublicProfile||!verifiedUid;
if(anchor.hidden){
clearTimeout(heroRotationTimer);heroRotationTimer=0;heroOn=null;heroSignature=null;heroSelectedKeys=[];anchor.replaceChildren();
return;
}
const viewedUid=isPublicProfile?String(window.__biglwaViewedProfile?.uid||''):verifiedUid;
const signature=viewedUid+'|'+(isPublicProfile?'public':'owner')+'|'+
String(requiresSync)+'|'+storedPosts.map(p=>p.id+':'+p.state+':'+heroPhotoUrl(p)+':'+(p.caption||'')+':'+p.source+':'+p.sourceUrl).join('|');
const sameContent=anchor===heroOn&&signature===heroSignature;
if(sameContent&&(!rotate||storedPosts.length<2)){if(!heroRotationTimer)armHeroRotation(anchor,storedPosts.length);return;}
heroOn=anchor;
heroSignature=signature;
// Film previews change without reordering posts in MyFeed or altering storage.
const byKey=new Map(storedPosts.map(post=>[heroPostKey(post),post]));
const retained=rotate?[]:heroSelectedKeys.map(key=>byKey.get(key)).filter(Boolean);
const previous=heroSelectedKeys.length?heroSelectedKeys:storedPosts.filter(p=>String(p.id)===heroLastPhotoId).map(heroPostKey);
const slots=retained.length?retained.slice(0,HERO_SLOTS):shuffleHeroPosts(storedPosts,previous);
heroSelectedKeys=slots.map(heroPostKey);
if(slots[0]){heroLastPhotoId=String(slots[0].id||'');try{sessionStorage.setItem('biglwaMyFeedLastPhoto:'+verifiedUid,heroLastPhotoId)}catch{}}
let heroSource='';
const cards = slots.map((post) => {
const provider=/^https?:\/\/(?:www\.)?pinterest\.[^/]+\/pin\//i.test(String(post.sourceUrl||''))?'pinterest':String(post.source||'biglwa').toLowerCase();
const src = accentOf(provider);
const caption = (post.caption || "").trim();
const first = heroPhotoUrl(post);
const thumbnail=String(post.thumbnailUrl||'');
const displayImage=thumbnail.startsWith(orbitMediaBase+'/media/feed-image-variant/')?
thumbnail:first;
if (!first) {
return '<div class="biglwa-feed-hero-empty biglwa-feed-needs-sync" style="--accent:' + src.accent + '">' +
'<span role="img" aria-label="Image waiting for storage">▧</span><small>Image needs sync</small></div>';
}
heroSource='pulled from '+String(SOURCES[provider]?.label||provider).toLowerCase();
return '<button type="button" class="biglwa-feed-hero-preview is-photo-loading" aria-busy="true" style="--accent:' + src.accent + '" aria-label="Preview ' + esc(caption || "feed picture") + '">' +
'<img src="' + esc(displayImage) + '" alt="' + esc(caption || "Feed picture") + '" loading="eager" decoding="async">' + '<span class="biglwa-feed-photo-loading" aria-hidden="true"></span>' +
'</button>';
});
anchor.innerHTML='<div class="biglwa-feed-world-stage" aria-label="MyFeed photo preview">'+
'<div class="biglwa-feed-world-mark" aria-hidden="true"><img src="'+HERO_GLOBE_STILL+'" alt="" width="328" height="299" decoding="async"></div>'+
'<span class="biglwa-feed-world-lights" aria-hidden="true"><i></i><i></i><i></i></span>'+
'<div class="biglwa-feed-world-card">'+(cards.length?cards.join(""):'<div class="biglwa-feed-hero-empty">'+(requiresSync?'Image needs sync':'Your photos go here')+'</div>')+'</div>'+(heroSource?'<small class="biglwa-feed-world-source">'+esc(heroSource)+'</small>':'')+'</div>'+
(requiresSync?'<button type="button" class="biglwa-feed-resync" data-feed-resync>↻ Restore imported photos</button><small class="biglwa-feed-sync-note" role="status">Reconnect Orbit if the original service no longer allows image downloads.</small>':'');
const globe=anchor.querySelector('.biglwa-feed-world-mark img');
globe?.addEventListener('error',()=>setHeroGlobeLoading(anchor,false),{once:true});
setHeroGlobeLoading(anchor,Boolean(anchor.querySelector('.is-photo-loading')));
anchor.querySelectorAll('.biglwa-feed-hero-preview').forEach((button,index)=>{
button.addEventListener('click',()=>{
const post=slots[index];if(!post)return;
const selected=heroPhotoUrl(post);
openLightbox(post,Math.max(0,slideUrls(post).indexOf(selected)));
});
});
anchor.querySelectorAll('.biglwa-feed-world-card img').forEach((img,index)=>{
const button=img.closest('button'),started=performance.now();let settled=false,timeout=0;
const finish=ok=>{
if(settled)return;settled=true;clearTimeout(timeout);
if(!img.isConnected||heroOwnerKey!==ownerKey)return;
if(!ok){heroFailedUrls.add(heroPhotoUrl(slots[index]));heroSignature=null;queueMicrotask(()=>renderHero(true));return;}
const reveal=()=>{if(img.isConnected&&heroOwnerKey===ownerKey){button?.classList.remove('is-photo-loading');button?.setAttribute('aria-busy','false');setHeroGlobeLoading(anchor,Boolean(anchor.querySelector('.is-photo-loading')))}};
if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)reveal();else setTimeout(reveal,Math.max(0,1000-(performance.now()-started)));
};
img.addEventListener('load',()=>finish(true),{once:true});img.addEventListener('error',()=>finish(false),{once:true});
timeout=setTimeout(()=>finish(false),12000);if(img.complete)finish(img.naturalWidth>0);
});
armHeroRotation(anchor,storedPosts.length);
}
let repairingFeedImages=false;
document.addEventListener('click',async event=>{
const trigger=event.target.closest('[data-feed-resync]');
if(!trigger||repairingFeedImages)return;
repairingFeedImages=true;trigger.disabled=true;trigger.textContent='Syncing account images…';
const status=document.querySelector('#biglwaFeedHero .biglwa-feed-sync-note');
try{
const instagram=window.__biglwaInstagramOrbit;
const pinterest=window.__biglwaPinterest;
const attempted=[];
if(instagram?.state?.connected&&typeof instagram.restore==='function'){
attempted.push('Instagram');await instagram.restore();
}
if(pinterest?.state?.connected&&typeof pinterest.syncAllBoards==='function'){
attempted.push('Pinterest');await pinterest.syncAllBoards();
}
if(!attempted.length)throw Error('Connect Instagram or Pinterest in Orbit first.');
await loadPosts();
if(status)status.textContent=attempted.join(' & ')+' synced. Media copies will appear if the source allowed download.';
}catch(error){if(status)status.textContent=error?.message||'Images could not be copied. Reconnect Orbit and retry.';}
finally{repairingFeedImages=false;if(trigger.isConnected){trigger.disabled=false;trigger.textContent='↻ Restore imported photos';}}
});
/* Redrawing the list on every call would drop hover and focus state and pull the reader
   out of a card they are on, so the markup is only rebuilt when the posts or the viewer
   actually differ. A newly rendered feed route is a new list and still gets drawn. */
/* The + and its tray are pure markup so the card stays a string template, but the tray is
   built with the post's own picture and caption so the reader can see what they are sending. */
/* One unified top-right menu for Instagram, Pinterest and all Collective cards.
   No floating + below the image: actions remain one click away in the menu. */
function sendBar(post, managed = false) {
return sendBarMarkup(managed, post?.sourceUrl || '', Boolean(post?.veveLocation));
}
function sendBarMarkup(managed = false, sourceUrl = '', sharedPlace = false) {
return '<details class="biglwa-send biglwa-card-options" data-open="0">' +
'<summary aria-label="More options for this Collective Feed card" title="More actions">⊞</summary>' +
'<div class="biglwa-send-tray" role="group" aria-label="Post options">' +
'<button type="button" data-send-to="boards">Save to Boards</button>' +
'<button type="button" data-send-to="projects">Add to Projects</button>' +
(managed ? '<button type="button" data-send-to="veve">✦ Send to Veve</button><button type="button" data-send-to="shop">Sell in Shop</button>' : '') +
'<input type="text" data-send-map-field placeholder="Place or map coordinates" aria-label="Place or map coordinates">' +
'<button type="button" data-send-map>Pin on my map</button>' +
(managed ? '<button type="button" data-send-to="share-place">Share place on Veve</button>' +
(sharedPlace ? '<button type="button" data-send-to="hide-place">Remove Veve location</button>' : '') : '') +
(managed ?
'<button type="button" data-post-enlarge>View full media</button>' +
'<button type="button" data-post-archive>Archive this post</button>' +
'<button type="button" data-post-delete>Remove from Feed</button>'
: '') +
(sourceUrl ? '<a href="' + esc(sourceUrl) + '" target="_blank" rel="noopener noreferrer">Original post ↗</a>' : '') +
'<span class="biglwa-send-status" data-send-status role="status" aria-live="polite"></span>' +
'</div></details>';
}
/* Live source cards, such as the connected Instagram ones, are not in `posts`, so they
   hand their own picture record in here. That lets the same + tray sit under every card on
   the wall instead of only under the saved posts. */
const sentCards = new Map();
function registerSendCard(card) {
if (!card || !card.dataset || !card.dataset.postId) return;
sentCards.set(card.dataset.postId, card.dataset.sendRecord ? JSON.parse(card.dataset.sendRecord) : null);
}
function postForCard(card) {
if (!card || !card.dataset || !card.dataset.postId) return null;
return posts.find((p) => p.id === card.dataset.postId)
|| sentCards.get(card.dataset.postId)
|| null;
}
function sendStatus(tray, message) {
const out = tray && tray.querySelector("[data-send-status]");
if (out) out.textContent = message;
}
/* Boards and projects are the same local lists the module pages read and write, and a map pin
   is the same record map-app.html stores, so a picture added here is already in those places
   when the tray reports it is saved. No page change is involved. */
function readLocalList(key) {
try {
const value = JSON.parse(localStorage.getItem(key) || "[]");
return Array.isArray(value) ? value : [];
} catch { return []; }
}
function writeLocalList(key, value) {
localStorage.setItem(key, JSON.stringify(value));
}
/* An address typed into the card is turned into coordinates here, so pinning a place does not
   need the map page or its search box. Photon is the same geocoder map-app.html already uses. */
async function geocodeAddress(query) {
const coordinates=/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(query);
if(coordinates){
const lat=Number(coordinates[1]),lng=Number(coordinates[2]);
if(Math.abs(lat)>90||Math.abs(lng)>180)throw Error('Enter valid latitude and longitude.');
return {lat,lng,label:query};
}
const url = "https://photon.komoot.io/api/?limit=1&q=" + encodeURIComponent(query);
const response = await fetch(url);
if (!response.ok) throw new Error("The address could not be looked up.");
const data = await response.json();
const feature = data && data.features && data.features[0];
if (!feature || !feature.geometry) throw new Error("No place matched that address.");
const coords = feature.geometry.coordinates;
const properties = feature.properties || {};
return {
lat: Number(coords[1]),
lng: Number(coords[0]),
label: [properties.name, properties.city, properties.country].filter(Boolean).join(", ")
};
}
function feedPhotoPin(pins,post,picture,place,address,newId,now){
 const existing=pins.find(p=>p?.postId===post.id&&p.photo===picture&&!p.publishedId&&p.visibility!=='public');
 return {...existing,id:existing?.id||newId,postId:post.id,title:String(place.label||address).slice(0,180),address:String(place.label||address).slice(0,180),detail:String(post.caption||'Photo from MyFeed').split('\n')[0].slice(0,240),category:'Memory',visibility:'private',lat:place.lat,lng:place.lng,photo:picture,sourceUrl:post.sourceUrl||'',createdAt:existing?.createdAt||now,updatedAt:now};
}
async function saveFeedPhotoPin(post,picture,address){
 const owner=identity()?.uid,storage=window.BigLWAAccountStorage;
 if(!owner||!storage||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own Studio to save a photo on Map.');
 if(!post?.id||!slideUrls(post).includes(picture)||!/^https:\/\//i.test(picture))throw Error('This photo cannot be mapped.');
 await storage.ready;
 const verify=()=>{if(identity()?.uid!==owner||storage.uid!==owner||!storage.isReady||window.__biglwaPublicStorageView)throw Error('Account changed or private storage is unavailable. Try again.')};
 verify();
 if(!address.trim())throw Error('Enter a place or coordinates.');
 const place=await geocodeAddress(address.trim());verify();
 if(!Number.isFinite(place.lat)||!Number.isFinite(place.lng)||Math.abs(place.lat)>90||Math.abs(place.lng)>180)throw Error('Invalid location returned. Try another place.');
 let pins;try{pins=JSON.parse(localStorage.getItem('biglwaMapPins')||'[]');if(!Array.isArray(pins))throw Error()}catch{throw Error('Existing map pins could not be read; no changes were made.')}
 const pin=feedPhotoPin(pins,post,picture,place,address,crypto.randomUUID(),new Date().toISOString());
 localStorage.setItem('biglwaMapPins',JSON.stringify([pin,...pins.filter(p=>p?.id!==pin.id)]));
 document.dispatchEvent(new CustomEvent('biglwa:map-pin-added',{detail:pin}));
 document.querySelector('#biglwaStudioMiniMap')?.contentWindow?.postMessage({type:'biglwa:map-preview-refresh'},location.origin);
 void storage.flush().catch(()=>{});
 return pin;
}
async function sendPostTo(post, destination, tray, address) {
if(destination==='shop'){
 try{
  const {auth}=await firebase();await auth.authStateReady();
  const uid=auth.currentUser?.uid;
  if(!uid||post.uid!==uid||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode')||window.BigLWAAccountStorage?.uid!==uid)throw Error('Only your own MyFeed photos can be added to Shop.');
  if(post.state!=='approved')throw Error('Publish this photo to MyFeed first.');
  const photos=[...new Set(pictureUrls(post).filter(url=>/^https:\/\//i.test(url)&&!looksLikeVideoFile(url)))];
  if(!photos.length||playableVideo(post)&&post.mediaType==='video')throw Error('Choose a photo post with an available cloud image.');
  const items=readLocalList('biglwaModule_closet');
  if(items.some(row=>row.source==='myfeed'&&row.postId===post.id)){sendStatus(tray,'This photo is already in your Shop listings.');return}
  const title=String(post.caption||'MyFeed photo').split('\n')[0].slice(0,80)||'MyFeed photo';
  items.unshift({id:crypto.randomUUID(),title,meta:'MyFeed · listing draft',photo:photos[0],photos,postId:post.id,source:'myfeed',listing:{title,sale:'Fixed price',description:String(post.caption||'').slice(0,1200)},state:'draft'});
  writeLocalList('biglwaModule_closet',items);
  sendStatus(tray,'Added to Shop as a listing draft. Set a price and sale details in Shop.');
  window.dispatchEvent(new CustomEvent('biglwa:shop-listings-updated'));
 }catch(error){sendStatus(tray,error.message||'Unable to create a Shop listing.')}
 return;
}
if(destination==='share-place'||destination==='hide-place'){
try{
const {db,auth,doc,writeBatch}=await firebase();
if(!post?.uid||post.uid!==auth.currentUser?.uid)throw Error('Open your own post to change its shared location.');
let place=null;
if(destination==='share-place'){
if(post.state!=='approved'||post.visibility==='private')throw Error('Publish this media before sharing its place on Veve.');
const address=tray.querySelector('[data-send-map-field]').value.trim();
const pin=readLocalList('biglwaMapPins').find(row=>row.postId===post.id);
if(!address&&!pin)throw Error('Enter a place or pin this post on your map first.');
const selected=address?await geocodeAddress(address):pin;
place={label:String(selected.label||selected.title||address).slice(0,180),lat:selected.lat,lng:selected.lng};
if(!window.confirm('Share '+place.label+' with this post on Veve?'))return;
}
const batch=writeBatch(db),patch=place?{veveLocation:place,veveFeatured:true,veveOptOut:false}:{veveLocation:null};
batch.update(doc(db,'posts',post.id),patch);
batch.set(doc(db,'users',post.uid,'posts',post.id),{uid:post.uid,...patch},{merge:true});
await batch.commit();Object.assign(post,patch);
const remove=tray.querySelector('[data-send-to="hide-place"]');
if(remove)remove.hidden=!place;
else if(place){const button=document.createElement('button');button.type='button';button.dataset.sendTo='hide-place';button.textContent='Remove Veve location';tray.querySelector('[data-send-to="share-place"]').after(button)}
sendStatus(tray,place?'Place shared on Veve.':'Veve location removed.');
document.dispatchEvent(new CustomEvent('biglwa:feed-ready'));
}catch(error){sendStatus(tray,error.message)}
return;
}
// A discovery selection is a flag on this SAME published record.
// No copy, state change, archiving or deletion from the Collective Feed.
if(destination==='veve'){
if(!post?.id||post.state!=='approved'){sendStatus(tray,'Publish the post to Collective Feed before sending it to Veve.');return}
try{
const {db,auth,doc,updateDoc,setDoc}=await firebase();
const uid=auth.currentUser?.uid;
if(!uid||post.uid!==uid)throw Error('Only the post owner can send it to Veve.');
sendStatus(tray,'Checking whether this photo is already on Veve…');
const guard=window.__biglwaOrbitPosts?.assertVevePhotoUnique;
if(typeof guard!=='function')throw new Error('Veve duplicate checking is still loading. No post was made; retry shortly.');
await guard({...post,id:post.id});
sendStatus(tray,'Sending to Veve…');
const patch={veveFeatured:true,veveOptOut:false};
await updateDoc(doc(db,'posts',post.id),patch);
try{
await setDoc(doc(db,'users',uid,'posts',post.id),patch,{merge:true});
}catch(error){console.warn('Veve profile mirror could not update:',error)}
Object.assign(post,patch);
sendStatus(tray,'Sent to Veve. Your post remains on Collective Feed.');
document.dispatchEvent(new CustomEvent('biglwa:feed-ready'));
}catch(error){sendStatus(tray,error?.message||'Could not send this post to Veve.');if(error?.code==='veve-photo-duplicate'||error?.code==='veve-photo-check-failed')window.alert(error.message)}
return;
}
const picture = slideUrls(post)[0] || "";
const caption = (post.caption || "").trim();
const label = caption ? caption.split("\n")[0].slice(0, 60) : "Picture from Collective Feed";
if (destination === "map") {
if (!address) { sendStatus(tray, "Type a place or address to pin."); return; }
sendStatus(tray, "Looking up that address…");
try {
const pin=await saveFeedPhotoPin(post,picture,address);
sendStatus(tray, "Pinned privately on your map at " + pin.title + ".");
if (tray) tray.dataset.open = "0";
} catch (error) {
sendStatus(tray, error.message || "That address could not be pinned.");
}
return;
}
if (destination === "projects" && picture && typeof window.__biglwaProjectCanvas?.addFeedImage === "function") {
try {
window.__biglwaProjectCanvas.addFeedImage(picture, label);
sendStatus(tray, "Added image to your Projects canvas.");
if (tray) tray.dataset.open = "0";
} catch (error) {
sendStatus(tray, error?.message || "Could not add image to Projects.");
}
return;
}
const key = destination === "projects" ? "biglwaModule_projects" : "biglwaModule_boards";
const items = readLocalList(key);
const title = destination === "projects" ? label : (caption ? label : "Collective Feed picture");
items.unshift({
title,
meta: [picture, post.sourceUrl || ""].filter(Boolean).join(" · "),
photo: picture,
sourceUrl: post.sourceUrl || "",
date: new Date().toLocaleDateString()
});
writeLocalList(key, items);
sendStatus(tray, "Saved to your " + (destination === "projects" ? "projects" : "boards") + ".");
document.dispatchEvent(new CustomEvent("biglwa:" + destination + "-updated"));
if (tray) tray.dataset.open = "0";
}
async function publishDraft(postId) {
/* Publishing went through its own two-path write that skipped the Archive entirely, so a
     draft promoted to the Collective Feed was missing from the account's Archive until the
     next reconnect happened to rewrite it. setOrbitState owns the approved transition and
     updates the canonical record, the profile index, and the Archive together. */
const orbit = window.__biglwaOrbitPosts;
if (typeof orbit?.setOrbitState !== "function") throw new Error("The feed is still loading. Try again in a moment.");
return orbit.setOrbitState(postId, "approved");
}
/* A card that has no picture at all, and no thumbnail to stand in for one, is not worth
   putting on the wall. It is left out rather than drawn as an empty frame. */
function usablePost(post) {
return pictureUrls(post).length > 0 || Boolean(playableVideo(post)) ||
(post?.sourceHostedMedia===true && /^https:\/\//.test(String(post.sourceUrl||"")));
}
function guardFeedPictures(list) {
list.querySelectorAll("img[data-feed-media]").forEach(img => {
if(img.dataset.feedGuarded)return;
img.dataset.feedGuarded="1";
const card=img.closest(".biglwa-pin-post");
const post=card&&posts.find(row=>String(row.id)===String(card.dataset.postId));
const alternatives=[
img.dataset.feedFallback,
...(post?.mediaItems||[]).flatMap(piece=>[piece?.key&&piece?.url,piece?.url,piece?.thumbnailUrl]),
...(post?.imageUrls||[]),post?.imageUrl
].filter(url=>typeof url==="string" && /^(https?:\/\/|data:image\/|blob:)/i.test(url) && !looksLikeVideoFile(url));
const seen=new Set([img.getAttribute("src")||""]);
img.addEventListener("error",()=>{
const next=alternatives.find(url=>!seen.has(url));
if(next){
seen.add(next);img.src=next;img.dataset.feedPreview=next;
const record=img.closest("[data-send-record]");
if(record)retargetFeedRecord(record,next);
return;
}
const fallback=document.createElement("div");
fallback.className="biglwa-unavailable-media";
fallback.setAttribute("role","status");
fallback.textContent="Image unavailable — original source may have expired.";
img.replaceWith(fallback);
card?.classList.add("biglwa-image-unavailable");
});
if(img.complete && img.naturalWidth===0) img.dispatchEvent(new Event("error"));
});
}
/* When a saved card falls back to its thumbnail, the tray record is corrected so what gets
   sent on to a board, a project or the map is the picture that actually renders. */
function retargetFeedRecord(card, url) {
const raw = card.dataset.sendRecord;
if (!raw) return;
try {
const data = JSON.parse(raw);
data.imageUrls = [url];
card.dataset.sendRecord = JSON.stringify(data).replace(/"/g, "&quot;");
if (typeof registerSendCard === "function") registerSendCard(card);
} catch (error) {
console.warn("BIGLWA feed: could not correct a card picture", error);
}
}
/* Account imports are saved as private drafts. This is the actual user-visible
   publishing queue; older code loaded draftPosts but never drew this panel. */
function renderDraftPanel(){
const panel=document.getElementById("biglwaOrbitDrafts"),toggle=document.getElementById("feedOrbitDraftToggle");
if(!panel)return;
const drafts=sortedFeed(draftPosts.filter(p=>p.state==="draft" && (String(p.source||"").toLowerCase()!=="pinterest" || p.pinterestOrigin==="created")));
if(toggle){
toggle.disabled=!drafts.length;
toggle.setAttribute("aria-expanded",String(draftTrayOpen&&!!drafts.length));
toggle.textContent=(draftTrayOpen?"Hide":"View")+" imports ready to post"+(drafts.length?" ("+drafts.length+")":"");
}
panel.hidden=!draftTrayOpen||!drafts.length;
if(panel.hidden){panel.replaceChildren();return}
const safe=url=>{try{const u=new URL(String(url||""));return u.protocol==="https:"?u.href:""}catch{return""}};
panel.innerHTML='<div class="biglwa-drafts-head"><div><h3>private imports · ready to post</h3>'+
'<p>Saved to your Big LWA profile for review. Choose what to publish; nothing goes live automatically.</p></div>'+
'<button class="module-action" type="button" data-orbit-publish-selected>Post selected to Collective Feed ↗</button></div>'+
'<div class="biglwa-drafts-grid">'+drafts.slice(0,60).map(post=>{
const image=safe(thumbnailFor(post)||pictureUrls(post)[0]||post.thumbnailUrl);
const source=String(post.source||"biglwa").toLowerCase().replace(/[^a-z0-9_-]/g,"");
const caption=String(post.caption||post.linkTitle||"Imported post"),original=safe(post.sourceUrl);
return '<label class="biglwa-draft-card" data-draft-source="'+esc(source)+'"><input type="checkbox" data-orbit-draft-check value="'+esc(post.id)+'" aria-label="Select '+esc(caption.slice(0,75))+'">'+
(image?'<img src="'+esc(image)+'" loading="lazy" alt="">':'<span class="biglwa-draft-fallback" aria-hidden="true">▶</span>')+
'<div><b>'+esc(caption.slice(0,120))+'</b><small>'+esc(source)+' · private draft</small>'+
(original?'<a href="'+esc(original)+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">View original ↗</a>':'')+'</div><button type="button" data-draft-pin="'+esc(post.id)+'">Pin on my map</button><small data-send-status role="status"></small></label>';
}).join("")+'</div>';
}
function renderPosts(force) {
const list = document.getElementById("feedPageList");
if (!list) return;
const me = identity()?.uid;
const signature = feedSort + ":" + feedAppFilter + "@" + posts.map((p) => p.id + ":" + pictureUrls(p).join(",") + ":" + (p.caption || "") + ":" + (p.createdAt || "") + ":" + (p.myFeedPinnedAt||"")).join("|") + "@" + (me || "")
;
if (!force && list === drawnOn && signature === drawnSignature) return;
drawnOn = list;
drawnSignature = signature;
list.querySelectorAll(".biglwa-pin-post").forEach((node) => node.remove());
stopSlideshows(true);
ensureBulkToolbar(list);
let discovery=list.parentElement?.querySelector('[data-empty-myfeed]');
if(!posts.length&&!window.__biglwaPublicStorageView){
if(!discovery){discovery=document.createElement('button');discovery.type='button';discovery.className='module-action';discovery.dataset.emptyMyfeed='';discovery.textContent='View Veve';discovery.onclick=()=>window.BigLWAVeve?.previewBelow(discovery);list.after(discovery)}
return;
}
if(discovery?.nextElementSibling?.classList.contains('veve-empty-preview'))discovery.nextElementSibling.remove();
discovery?.remove();
const scoped=posts.filter(usablePost).filter(post=>{
if(isSponsoredPost(post))return false;
if(feedAppFilter==='all')return true;
const source=String(post.source||'').toLowerCase();
if(feedAppFilter==='pinterest')return source==='pinterest'||/https?:\/\/(?:www\.)?pinterest\./i.test(String(post.sourceUrl||''));
return source===feedAppFilter;
});
const selectableIds=new Set(scoped.filter(post=>me&&post.uid===me).map(post=>post.id));
for(const id of [...selectedPostIds])if(!selectableIds.has(id))selectedPostIds.delete(id);
const html = sortedFeed(scoped).map((post) => {
const src = accentOf(post.source);
void src;
/* Counted before drawing, because a post with thirteen photos is a stack rather than
       a slideshow and should settle on one picture instead of drawing thirteen tabs. */
const everyPhoto = pictureUrls(post);
const urls = everyPhoto.slice(0, MAX_SLIDES);
const isStack = everyPhoto.length >= MANY_PHOTOS;
const managed = Boolean(me && post.uid === me);
// Some old imported Pinterest cards were stored with an Instagram label.
// The canonical pin URL establishes their visible origin without rewriting owner data.
const pinOrigin=/^https?:\/\/(?:www\.)?pinterest\.[^/]+\/pin\//i.test(String(post.sourceUrl||''));
const displaySource=pinOrigin?'pinterest':String(post.source||'biglwa').toLowerCase();
const isInstagram = displaySource === "instagram";
const shown = isStack ? urls.slice(0, 1) : urls;
/* The saved picture is preferred, and the link thumbnail is the way back if it is gone.
       A post with neither cannot be offered as a card, so it is left off the wall. */
const fallbackSrc = thumbnailFor(post);
const ownerPreview=typeof fallbackSrc==='string'&&
fallbackSrc.startsWith(orbitMediaBase+'/media/feed-image-variant/');
const gridSrc=ownerPreview?fallbackSrc:shown[0];
const gridFallback=ownerPreview?shown[0]:fallbackSrc;
const playable = playableVideo(post);
const soleVideo = playable && (!Array.isArray(post.mediaItems)||post.mediaItems.length<=1);
const sourceVideoId=String(post.sourcePostId||"");
const tiktokEmbed=post.sourceHostedMedia===true&&providerSafeTikTok(post)&&/^\d{6,25}$/.test(sourceVideoId)
? 'https://www.tiktok.com/embed/v2/'+sourceVideoId : '';
const externalVideo=tiktokEmbed && !playable
? '<div class="biglwa-source-video"><iframe title="TikTok video from '+esc(post.sourceUsername||'connected account')+'" src="'+esc(tiktokEmbed)+'" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>'
: '';
const image = externalVideo || (soleVideo
? '<video class="biglwa-pin-img" data-feed-video src="'+esc(playable)+'"'+(shown[0]||fallbackSrc?' poster="'+esc(shown[0]||fallbackSrc)+'"':'')+' muted playsinline preload="none" controls data-viewport-autoplay loop></video>'
: !shown.length
? '<div class="biglwa-pin-empty"><small>Media</small></div>'
: shown.length === 1
? looksLikeVideoFile(shown[0])
? '<video class="biglwa-pin-img" data-feed-video src="' + esc(shown[0]) + '"' +
(fallbackSrc ? ' poster="' + esc(fallbackSrc) + '"' : "") +
' muted playsinline preload="none" controls></video>'
: '<img class="biglwa-pin-img" data-feed-media src="' + esc(gridSrc) + '"' +
(gridFallback && gridFallback !== gridSrc ? ' data-feed-fallback="' + esc(gridFallback) + '"' : "") +
' data-feed-preview="' + esc(shown[0] || fallbackSrc) + '" alt="' + esc(String(post.caption||'Collective feed media').slice(0,160)) + '" loading="lazy" decoding="async">'
: slideshow(shown, "Collective feed media"));
// Pinterest-imported media is a normal visual card. Even historical records
// mislabeled as Instagram must not show a bulky "Shared link" footer.
const pinSource=/^https?:\/\/(?:www\.)?pinterest\.[^/]+\/pin\//i.test(String(post.sourceUrl||''))||String(post.source||'').toLowerCase()==='pinterest';
const link = !pinSource && !isInstagram && !["facebook","pinterest"].includes(String(post.source||"").toLowerCase()) && !playable && !shown.length && !externalVideo && post.sourceUrl ? '<a class="biglwa-pin-link" data-post-link href="' + esc(post.sourceUrl) + '" target="_blank" rel="noopener noreferrer"><span><b>' + esc(post.linkTitle || "Shared link") + '</b><small>' + esc(post.sourceUrl) + '</small></span><span>open</span></a>' : "";
// Carousels are controlled directly on their photo: dots below, arrows on hover.
// Numbered browser tabs belong to the retired feed header and are not rendered.
// Use the same card header for every source; slideshow arrow controls
// still work without the Instagram-only traffic-light header.
const browserStrip = '';
const provider=displaySource;
const sourceLabel=provider==='instagram'?'Instagram':provider==='pinterest'?'Pinterest':provider.charAt(0).toUpperCase()+provider.slice(1);
const shadow=postShadow(post,managed,displaySource);
return '<article class="biglwa-pin biglwa-pin-post' + (isInstagram ? ' biglwa-instagram-card' : '') + (displaySource === "tiktok" ? ' biglwa-tiktok-card' : '') + (displaySource === "facebook" ? ' biglwa-facebook-card' : '') + (displaySource === "pinterest" ? ' pinterest-feed-item biglwa-pinterest-card' : '') + '" data-shadow-kind="' + shadow.kind + '" style="--feed-card-rim:' + shadow.rim + ';--feed-card-shadow:' + shadow.shadow + '" data-post-id="' + esc(post.id) + '" data-feed-owned="' + (managed?'1':'0') + '">' +
'<div class="biglwa-unified-media">' + browserStrip + image + "</div>" + link +
'<label class="biglwa-unified-source'+(managed?' is-selectable':'')+'" aria-label="Source: '+esc(sourceLabel)+'">'+
'<span class="biglwa-source-app-name">'+esc(sourceLabel)+'</span>'+
(managed?'<input type="checkbox" data-myfeed-select="'+esc(post.id)+'" aria-label="Select '+esc(sourceLabel)+' post" '+(selectedPostIds.has(post.id)?'checked':'')+'>':'')+
'</label>' +
sendBar(post, managed) +
"</article>";
}).join("");
list.insertAdjacentHTML("afterbegin", html);
startSlideshows(list);
guardFeedPictures(list);
}
function providerSafeTikTok(post){
try{const url=new URL(String(post.sourceUrl||""));return url.protocol==="https:"&&
["www.tiktok.com","tiktok.com","m.tiktok.com"].includes(url.hostname)}
catch{return false}
}
/* A multi-photo post is drawn as a stack of pictures inside one frame shaped like the
   first one. Only the active one is visible, so the card keeps the same height and the
   same column width as a single picture. The arrows and dots are real controls, so the
   slideshow can also be moved by hand or by keyboard rather than only on its own timer. */
function slideshow(urls, alt) {
const frames = urls.map((url, i) =>
'<img src="' + esc(url) + '" alt="' + esc(alt) + '" loading="lazy"' + (i ? ' aria-hidden="true"' : "") +
(i ? "" : ' class="is-on"') + ">").join("");
const dots = urls.map((_, i) =>
'<button type="button" class="biglwa-slide-pip' + (i ? '' : ' is-on') + '" data-slide-index="' + i +
'" aria-label="Show photo ' + (i + 1) + ' of ' + urls.length + '" aria-current="' + (i ? 'false' : 'true') + '"></button>').join('');
return '<div class="biglwa-slide" data-biglwa-slideshow aria-roledescription="carousel" aria-label="' +
esc(alt) + '">' + frames +
'<div class="biglwa-slide-dot" role="group" aria-label="Carousel positions">' + dots + "</div>" +
'<button type="button" class="biglwa-slide-btn prev" data-slide-step="-1" aria-label="Previous photo">&#8249;</button>' +
'<button type="button" class="biglwa-slide-btn next" data-slide-step="1" aria-label="Next photo">&#8250;</button>' +
"</div>";
}
/* Every running slideshow is tracked so a redraw cannot leave a timer pointing at pictures
   that are no longer on the page. Each one stops itself when it is scrolled out of view, when
   the reader hovers or focuses it, and when the tab is hidden, and it never starts moving on
   its own for a reader who has asked their system for reduced motion. */
const running = new Set();
const calmMotion = () => {
try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
catch { return false; }
};
function stopSlideshows(dispose = false) {
// Hold using each controller so its own timer pointer is reset too.
// Clearing raw interval IDs left stale pointers and caused duplicate
// slideshow listeners every time the browser tab became visible.
document.querySelectorAll('[data-biglwa-slideshow]').forEach(frame=>{
frame._biglwaSlideController?.hold();
if(dispose){frame._biglwaSlideController?.disconnect?.();delete frame._biglwaSlideController;}
});
for(const timer of running)clearInterval(timer);
running.clear();
}
function startSlideshows(root) {
for (const frame of (root || document).querySelectorAll("[data-biglwa-slideshow]")) {
if(frame._biglwaSlideController){
if(!document.hidden)frame._biglwaSlideController.play();
continue;
}
const photos = Array.from(frame.querySelectorAll("img"));
const dots = Array.from(frame.querySelectorAll(".biglwa-slide-dot button"));
const count = frame.querySelector(".biglwa-slide-count");
if (photos.length < 2) continue;
/* The frame is measured once, from the first photo, and then left alone for good. It
       used to grow to whatever picture was on show, so every slide change resized the card
       and shoved everything below it along, which is what made the wall drift while being
       scrolled. A first photo that never arrives simply leaves the frame at the ratio the
       stylesheet gives it, so a picture that fails to load cannot change the card's shape
       either. Later photos are measured, never applied. */
let at = 0;
let shaped = frame.style.aspectRatio !== "";
const shapeFrom = (img) => {
if (shaped) return;
const w = img.naturalWidth, h = img.naturalHeight;
if (!w || !h) return;
shaped = true;
frame.style.aspectRatio = w + " / " + h;
};
if (photos[0].complete && photos[0].naturalWidth) shapeFrom(photos[0]);
photos.forEach((img, i) => {
if (i > 0) return;
img.addEventListener("load", () => shapeFrom(img), { once: true });
img.addEventListener("error", () => { shaped = true; }, { once: true });
});
const show = (next) => {
at = (next + photos.length) % photos.length;
photos.forEach((img, i) => {
img.classList.toggle("is-on", i === at);
if (i === at) img.removeAttribute("aria-hidden");
else img.setAttribute("aria-hidden", "true");
});
dots.forEach((dot, i) => {
dot.classList.toggle("is-on", i === at);
dot.setAttribute("aria-current", i === at ? "true" : "false");
});
if (count) count.textContent = at + 1 + " / " + photos.length;
};
const hold = () => {
if (!timer) return;
clearInterval(timer);
running.delete(timer);
timer = null;
};
const play = () => {
if (timer || !inView || document.hidden || calmMotion() || !frame.isConnected) return;
timer = setInterval(() => show(at + 1), SLIDE_MS);
running.add(timer);
};
let timer = null;
let inView = typeof IntersectionObserver !== "function";
frame._biglwaSlideController={hold,play};
frame.addEventListener("click", (event) => {
const step = event.target.closest("[data-slide-step]");
const pip = event.target.closest("[data-slide-index]");
if (!step && !pip) return;
event.preventDefault();event.stopPropagation();
show(pip ? Number(pip.dataset.slideIndex) : at + Number(step.dataset.slideStep));
});
/* Hovering or tabbing into a card means the reader is looking at it, so it holds still. */
frame.addEventListener("mouseenter", hold);
frame.addEventListener("mouseleave", play);
frame.addEventListener("focusin", hold);
frame.addEventListener("keydown", event=>{
if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
event.preventDefault();event.stopPropagation();hold();
show(at+(event.key==='ArrowRight'?1:-1));
});
frame.addEventListener("focusout", (event) => { if (!frame.contains(event.relatedTarget)) play(); });
show(0);
play();
/* Off-screen cards are not watched: a wall of forty posts would otherwise run forty
       timers for pictures nobody is looking at. */
if (typeof IntersectionObserver === "function") {
const seen = new IntersectionObserver((entries) => {
for (const entry of entries) { inView=entry.isIntersecting; inView ? play() : hold(); }
}, { rootMargin: "120px" });
seen.observe(frame);
frame._biglwaSlideController.disconnect=()=>seen.disconnect();
}
}
}
/* The tab being hidden should not leave pictures turning in the background. */
if (typeof document !== "undefined") {
document.addEventListener("visibilitychange", () => {
if (document.hidden) stopSlideshows();
else startSlideshows(document);
});
}
/* The image is uploaded before the post is written, so a record is never created for a
   picture that failed to store. A stale image left behind by a failed write is removed
   through the same route rather than orphaned in the bucket. */
async function uploadImage(file, user) {
if (!IMAGE_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG, WebP, or GIF.");
if (file.size > MAX_BYTES) throw new Error("That image is larger than the 8 MB limit.");
const response = await fetch(WORKER + "/media/feed-image", {
method: "POST",
headers: { Authorization: "Bearer " + (await user.getIdToken()), "Content-Type": file.type },
body: file
});
const payload = await response.json().catch(() => ({}));
if (!response.ok) {
if (response.status === 404) throw new Error("Photo storage is not deployed yet. Please try again later.");
throw new Error(payload.error || "That image could not be uploaded.");
}
return payload;
}
async function removeImage(key, uid) {
try {
const { auth } = await firebase();
const user = auth.currentUser;
if (!user || !key) return;
await fetch(WORKER + "/media/feed-image/" + encodeURIComponent(uid || user.uid) + "/" + key.split("/").pop(), {
method: "DELETE", headers: { Authorization: "Bearer " + (await user.getIdToken()) }
});
} catch { /* the post is what matters; a leftover file is harmless */ }
}
async function submit(form) {
const data = new FormData(form);
const url = String(data.get("url") || "").trim();
const caption = String(data.get("caption") || "").trim().slice(0,500);
const picker = document.getElementById("biglwaFeedPicker");
const file = picker?.files?.[0] || null;
if (!url && !file) { say("Add a link or a photo first.", "bad"); return; }
const submitButton = form.querySelector('button[type="submit"]');
if (submitButton) submitButton.disabled = true;
say("Saving your post…");
try {
const publisher = window.__biglwaCollectivePublish;
if (!publisher?.createFeedDraft) throw new Error("The collective feed uploader is still loading. Try again in a moment.");
const draft = await publisher.createFeedDraft({ url, blob: file || null, caption });
await publishDraft(draft.id);
form.reset();
document.getElementById("biglwaFeedThumbs")?.remove();
say("Posted to the Collective Feed.", "good");
await loadPosts();
} catch (error) {
console.error("BIGLWA feed post:", error);
say(error.message || "That post could not be published.", "bad");
} finally {
if (submitButton) submitButton.disabled = false;
}
}
/* Post media comes from a link or photo. The optional account-backed caption
   stays off the image; it appears in its expanded viewer. */
function upgradeComposer(form) {
if (!form || form.dataset.bigUpgrade) return;
form.dataset.bigUpgrade = "1";
const picker = document.getElementById("biglwaFeedPicker");
if (picker) {
picker.addEventListener("change", (event) => {
document.getElementById("biglwaFeedThumbs")?.remove();
const file = event.target.files?.[0];
if (!file) return;
const strip = document.createElement("div");
strip.id = "biglwaFeedThumbs";
strip.className = "biglwa-thumbs";
const cell = document.createElement("span");
cell.className = "biglwa-thumb";
const img = document.createElement("img");
img.alt = "";
img.src = URL.createObjectURL(file);
cell.appendChild(img);
strip.appendChild(cell);
form.appendChild(strip);
say("Photo selected · it will be attached to the post.");
});
}
form.addEventListener("submit", (event) => {
event.preventDefault();
submit(form);
});
}
/* Yellow hides the post from the wall but keeps the record and its photos. The author can
   always change `state`, so no rules change is needed. The list stops drawing posts whose
   state is "archived" both here and in loadPosts. */
async function archivePost(post, action) {
action.disabled = true;
try {
/* Every card goes through orbit-posts.js, not just imported ones. This used to branch
       on post.orbitImported and hand-roll the write for everything else, which updated
       /posts and the profile index but never the Archive, so a Studio or link post could
       be hidden from the feed and be missing from the Archive at the same time. */
const orbit = window.__biglwaOrbitPosts;
if (typeof orbit?.setOrbitState !== "function") throw new Error("The feed is still loading. Try again in a moment.");
await orbit.setOrbitState(post.id, "archived");
posts = posts.filter((p) => p.id !== post.id);
renderPosts(true);
renderHero(true);
say("Post archived and moved to Archive.", "good");
window.dispatchEvent(new CustomEvent("biglwa:orbit-state-changed", { detail: { id: post.id, state: "archived" } }));
} catch (error) {
action.disabled = false;
say(error.message || "That post could not be archived.", "bad");
}
}
/* Owner-only MyFeed selection. Bulk actions use the same persistence helpers
   as the existing single-card controls. */
function ensureBulkToolbar(list){
 const host=list?.parentElement;if(!host)return null;
 if(!bulkToolbar||!bulkToolbar.isConnected){
  bulkToolbar=document.createElement('section');
  bulkToolbar.className='biglwa-myfeed-bulk-toolbar';
  bulkToolbar.setAttribute('aria-label','Selected MyFeed actions');
  bulkToolbar.innerHTML=
   '<div class="biglwa-myfeed-bulk-head"><strong data-myfeed-selected-count>0 selected</strong><span>Pin up to 3 · actions apply to your selected posts</span></div>'+
   '<div class="biglwa-myfeed-bulk-actions">'+
   '<button type="button" data-bulk-action="pin">Pin selected</button>'+
   '<button type="button" data-bulk-action="unpin">Unpin selected</button>'+
   '<button type="button" data-bulk-action="archive">Archive</button>'+
   '<button type="button" data-bulk-action="delete">Delete</button>'+
   '<button type="button" data-bulk-action="veve">Post to Veve</button>'+
   '<button type="button" data-bulk-action="boards">Board</button>'+
   '<button type="button" data-bulk-action="projects">Projects</button>'+
   '<button type="button" data-bulk-action="shop">Shop listing</button>'+
   '<input type="text" data-bulk-map-address placeholder="Place or coordinates" aria-label="Place or coordinates for selected map pins">'+
   '<button type="button" data-bulk-action="map">Map</button>'+
   '<button type="button" data-bulk-action="clear" class="is-secondary">Clear</button>'+
   '</div><small class="biglwa-myfeed-bulk-status" data-send-status role="status" aria-live="polite"></small>';
  bulkToolbar.addEventListener('click',async event=>{
   const button=event.target.closest('[data-bulk-action]');if(!button)return;
   const action=button.dataset.bulkAction;
   if(action==='clear'){selectedPostIds.clear();renderPosts(true);updateBulkToolbar();return}
   const uid=identity()?.uid;
   const selected=[...selectedPostIds].map(id=>posts.find(post=>post.id===id)).filter(post=>post&&post.uid===uid&&post.state==='approved');
   if(!selected.length){sendStatus(bulkToolbar,'Select at least one of your published posts.');return}
   const setBusy=busy=>bulkToolbar.querySelectorAll('button,input').forEach(node=>{node.disabled=busy});
   setBusy(true);
   try{
    if(action==='pin'||action==='unpin'){await updateSelectedPins(selected,action==='pin');return}
    if(action==='archive'){
     for(const post of selected)await archivePost(post,button);
     selectedPostIds.clear();renderPosts(true);renderHero(true);
     sendStatus(bulkToolbar,selected.length+' post'+(selected.length===1?'':'s')+' moved to Archive.');
     return;
    }
    if(action==='delete'){
     if(!window.confirm('Remove '+selected.length+' selected post'+(selected.length===1?'':'s')+' from Collective Feed? They will remain in Archive for 30 days before deletion.'))return;
     for(const post of selected)await deletePost(post,button,true);
     selectedPostIds.clear();renderPosts(true);renderHero(true);
     sendStatus(bulkToolbar,selected.length+' post'+(selected.length===1?'':'s')+' removed from Feed.');
     return;
    }
    if(!['veve','boards','projects','shop','map'].includes(action))return;
    const address=action==='map'?bulkToolbar.querySelector('[data-bulk-map-address]').value.trim():'';
    if(action==='map'&&!address){sendStatus(bulkToolbar,'Enter a place or coordinates first.');return}
    for(const post of selected)await sendPostTo(post,action,bulkToolbar,address);
    if(action!=='map')sendStatus(bulkToolbar,selected.length+' selected post'+(selected.length===1?'':'s')+' processed for '+({veve:'Veve',boards:'Boards',projects:'Projects',shop:'Shop'}[action])+'.');
    selectedPostIds.clear();renderPosts(true);
   }catch(error){sendStatus(bulkToolbar,error?.message||'The selected action could not be completed.')}
   finally{setBusy(false);updateBulkToolbar()}
  });
  list.before(bulkToolbar);
 }else if(bulkToolbar.parentElement!==host)list.before(bulkToolbar);
 updateBulkToolbar();
 return bulkToolbar;
}
function updateBulkToolbar(){
 if(!bulkToolbar?.isConnected)return;
 const count=selectedPostIds.size;
 bulkToolbar.hidden=count===0;
 const label=bulkToolbar.querySelector('[data-myfeed-selected-count]');
 if(label)label.textContent=count+' selected';
 const pinnedOutside=posts.filter(post=>Number(post.myFeedPinnedAt)>0&&!selectedPostIds.has(post.id)).length;
 const selectedUnpinned=[...selectedPostIds].map(id=>posts.find(post=>post.id===id)).filter(post=>post&&!Number(post.myFeedPinnedAt)).length;
 const canPin=count>0&&pinnedOutside+selectedUnpinned<=3;
 const pin=bulkToolbar.querySelector('[data-bulk-action="pin"]');
 if(pin){pin.disabled=!canPin;pin.title=canPin?'Pin selected posts at the top of MyFeed':'MyFeed supports 3 pinned posts. Unpin another post first.'}
 const unpin=bulkToolbar.querySelector('[data-bulk-action="unpin"]');
 if(unpin)unpin.disabled=count===0||!([...selectedPostIds].some(id=>Number(posts.find(post=>post.id===id)?.myFeedPinnedAt)>0));
}
async function updateSelectedPins(selected,shouldPin){
 const {db,auth,doc,writeBatch}=await firebase();await auth.authStateReady();
 const uid=auth.currentUser?.uid;
 if(!uid||uid!==identity()?.uid||window.BigLWAAccountStorage?.uid!==uid||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own signed-in Studio to pin MyFeed posts.');
 if(selected.some(post=>post.uid!==uid||post.state!=='approved'))throw Error('Only your published MyFeed posts can be pinned.');
 if(shouldPin){
  const selectedIds=new Set(selected.map(post=>post.id));
  const alreadyPinned=posts.filter(post=>Number(post.myFeedPinnedAt)>0&&!selectedIds.has(post.id)).length;
  if(alreadyPinned+selected.length>3)throw Error('MyFeed has room for 3 pinned posts. Unpin one before adding these.');
 }
 const batch=writeBatch(db),now=Date.now(),patches=[];
 selected.forEach((post,index)=>{
  const patch=shouldPin?{myFeedPinned:true,myFeedPinnedAt:Number(post.myFeedPinnedAt)||now+index}:{myFeedPinned:false,myFeedPinnedAt:null};
  batch.set(doc(db,'posts',post.id),{uid,...patch},{merge:true});
  batch.set(doc(db,'users',uid,'posts',post.id),{uid,...patch},{merge:true});
  patches.push([post,patch]);
 });
 await batch.commit();
 for(const [post,patch] of patches)Object.assign(post,patch);
 selectedPostIds.clear();
 renderPosts(true);renderHero(true);
 sendStatus(bulkToolbar,shouldPin?selected.length+' post'+(selected.length===1?'':'s')+' pinned to the top of MyFeed.':selected.length+' selected pin'+(selected.length===1?' removed':'s removed')+'.');
}
/* Red removes the post and every picture it carries. Earlier only the first key was
   cleared, so a multi-photo post left its other files behind; the whole list goes now. */
async function deletePost(post, action, confirmed = false) {
if (!confirmed&&!window.confirm("Remove this post from the Collective Feed? It will stay in your Archive for 30 days before deletion.")) return;
action.disabled = true;
try {
const orbit = window.__biglwaOrbitPosts;
if (typeof orbit?.setOrbitState !== "function") throw new Error("The feed is still loading. Try again in a moment.");
await orbit.setOrbitState(post.id, "pending_delete");
posts = posts.filter((p) => p.id !== post.id);
renderPosts(true);
renderHero(true);
say("Removed from Collective Feed. Your Archive now shows a 30-day deletion warning.", "good");
window.dispatchEvent(new CustomEvent("biglwa:orbit-state-changed", { detail: { id: post.id, state: "pending_delete" } }));
} catch (error) {
action.disabled = false;
say(error.message || "That post could not be scheduled for deletion.", "bad");
}
}
/* Green opens the post large. A link opens whichever picture is showing at full size. */
let lightbox = null;
function openLightbox(post, index) {
closeLightbox();
const playable=playableVideo(post);
let embedded='';
if(!playable&&post?.sourceUrl){
try{
const u=new URL(post.sourceUrl);
if(['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(u.hostname)){
const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname.startsWith('/shorts/')?u.pathname.split('/')[2]:u.searchParams.get('v');
if(/^[A-Za-z0-9_-]{11}$/.test(id||''))embedded='https://www.youtube-nocookie.com/embed/'+id;
}else if(['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(u.hostname)){
const id=u.pathname.match(/\/video\/(\d{9,25})/)?.[1];if(id)embedded='https://www.tiktok.com/player/v1/'+id;
}else if(['instagram.com','www.instagram.com'].includes(u.hostname)){
const m=u.pathname.match(/^\/(reel|p|tv)\/([A-Za-z0-9_-]+)\/?/);
if(m&&(m[1]!=='p'||post.isVideo===true||(post.mediaItems||[]).some(x=>x?.isPicture===false||/^video/i.test(x?.mediaType||''))))embedded='https://www.instagram.com/'+m[1]+'/'+m[2]+'/embed/';
}
}catch{}
}
if(embedded){
const caption=String(post.caption||'').trim(),instagramEmbed=embedded.includes('instagram.com/');
const box=document.createElement('div');box.className='biglwa-lightbox';
box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
box.setAttribute('aria-label','Preview source on Big LWA');
box.innerHTML='<button type="button" class="biglwa-lightbox-close" data-lightbox-close aria-label="Close">×</button>'+
'<div class="biglwa-lightbox-stage biglwa-lightbox-embed-stage"><iframe title="In-page post preview" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'+
'<div class="biglwa-lightbox-meta">'+(caption?'<p class="biglwa-lightbox-caption">'+esc(caption.slice(0,2000))+'</p>':'')+
'<a class="biglwa-lightbox-view" href="'+esc(post.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Original source ↗</a></div>';
const frame=box.querySelector('iframe');
frame.style.cssText='display:block;width:'+(instagramEmbed?'min(420px,92vw)':'min(900px,92vw)')+';height:min(76dvh,650px);border:1px solid #b78a65;border-radius:6px;background:#fff;box-shadow:3px 3px 0 #a52a0c';
frame.src=embedded;
box.addEventListener('click',event=>{if(event.target===box||event.target.closest('[data-lightbox-close]'))closeLightbox()});
document.body.append(box);lightbox={box,urls:[],index:0};
document.documentElement.style.overflow='hidden';box.querySelector('button')?.focus({preventScroll:true});
import('/viewer-comments-20261201.js?v=20261220-stitch-video-comments-1').then(m=>{if(lightbox?.box===box)m.mountViewerComments(box,post,{source:post.uid===identity()?.uid})}).catch(()=>{});
return;
}
if(playable&&(!Array.isArray(post.mediaItems)||post.mediaItems.length<=1)){
const caption=String(post.caption||'').trim();
const box=document.createElement('div');box.className='biglwa-lightbox';
box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
box.setAttribute('aria-label','Watch video in Big LWA');
box.innerHTML='<button type="button" class="biglwa-lightbox-close" data-lightbox-close aria-label="Close">×</button>'+
'<div class="biglwa-lightbox-stage biglwa-lightbox-video-stage"><video class="biglwa-lightbox-video" controls autoplay playsinline preload="metadata"'+
(thumbnailFor(post)?' poster="'+esc(thumbnailFor(post))+'"':'')+'></video></div>'+
'<div class="biglwa-lightbox-meta">'+(caption?'<p class="biglwa-lightbox-caption">'+esc(caption.slice(0,2000))+'</p>':'')+
(post.sourceUrl?'<a class="biglwa-lightbox-view" href="'+esc(post.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Original source ↗</a>':'')+'</div>';
const vid=box.querySelector('video');vid.src=playable;
vid.addEventListener('loadedmetadata',()=>{vid.dataset.orientation=vid.videoHeight>vid.videoWidth?'portrait':'landscape'});
box.addEventListener('click',event=>{if(event.target===box||event.target.closest('[data-lightbox-close]'))closeLightbox()});
document.body.append(box);lightbox={box,urls:[playable],index:0};
document.documentElement.style.overflow='hidden';box.querySelector('button')?.focus({preventScroll:true});
import('/viewer-comments-20261201.js?v=20261220-stitch-video-comments-1').then(m=>{if(lightbox?.box===box)m.mountViewerComments(box,post,{source:post.uid===identity()?.uid})}).catch(()=>{});
return;
}
const urls = slideUrls(post);
if (!urls.length) return;
const caption = String(post.caption || '').trim();
const many = urls.length > 1;
const box = document.createElement("div");
box.className = "biglwa-lightbox";
box.setAttribute("role", "dialog");
box.setAttribute("aria-modal", "true");
box.setAttribute("aria-label", "Show photo");
box.innerHTML =
'<button type="button" class="biglwa-lightbox-close" data-lightbox-close aria-label="Close">&#215;</button>' +
'<div class="biglwa-lightbox-stage">' +
'<img src="" alt="">' +
'<span class="biglwa-lightbox-count"></span>' +
(many
? '<button type="button" class="biglwa-lightbox-arrow prev" data-lightbox-step="-1" aria-label="Previous photo">&#8249;</button>' +
'<button type="button" class="biglwa-lightbox-arrow next" data-lightbox-step="1" aria-label="Next photo">&#8250;</button>'
: "") +
"</div>" +
'<div class="biglwa-lightbox-meta">' +
(caption?'<p class="biglwa-lightbox-caption">'+esc(caption.slice(0,500))+'</p>':'')+
'<a class="biglwa-lightbox-view" target="_blank" rel="noopener noreferrer">View full size</a>' +
"</div>";
document.body.appendChild(box);
lightbox = { box, urls, index: 0 };
if(identity()?.uid&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')){
 const meta=box.querySelector('.biglwa-lightbox-meta'),panel=document.createElement('details');panel.className='biglwa-photo-map';
 panel.innerHTML='<summary>⌖ Map this photo</summary><form><label>Place or coordinates<input required maxlength="240" placeholder="e.g. Los Angeles, CA" autocomplete="off"></label><button type="submit">Save privately</button><button type="button" data-open-photo-map hidden>View on Map →</button><small role="status">Only the location you enter is looked up. Your photo and pin stay private unless you share them.</small></form>';
 meta.append(panel);
 const form=panel.querySelector('form'),field=panel.querySelector('input'),save=panel.querySelector('[type=submit]'),open=panel.querySelector('[data-open-photo-map]'),status=panel.querySelector('small');let saved=null;
 panel._photoChanged=()=>{saved=null;open.hidden=true;status.textContent='Only the location you enter is looked up. Your photo and pin stay private unless you share them.'};
 form.addEventListener('submit',async e=>{e.preventDefault();if(save.disabled||lightbox?.box!==box)return;const picture=urls[lightbox.index];save.disabled=true;status.textContent='Finding your place…';
 try{const pin=await saveFeedPhotoPin(post,picture,field.value);if(lightbox?.box!==box||urls[lightbox.index]!==picture)return;saved={pin,uid:identity()?.uid};status.textContent='Saved privately · '+pin.title;open.hidden=false}catch(error){status.textContent=error.message||'Could not save this photo.'}finally{save.disabled=false}});
 open.onclick=()=>{if(!saved||saved.uid!==identity()?.uid||saved.uid!==window.BigLWAAccountStorage?.uid)return;const route=window.openBIGLWAModule||window.BigLWAOpenModule;if(typeof route!=='function'){status.textContent='Map is not ready. Your pin is saved; open Map from Studio.';return}window.__biglwaPhotoMapFocus={uid:saved.uid,id:saved.pin.id};closeLightbox();route('map')};
}

import('/viewer-comments-20261201.js?v=20261220-stitch-video-comments-1').then(m=>{if(lightbox?.box===box)m.mountViewerComments(box,post,{source:post.uid===identity()?.uid})}).catch(()=>{});
const img = box.querySelector("img");
const go = (next) => {
if (!lightbox) return;
lightbox.index = (next + urls.length) % urls.length;
const url = urls[lightbox.index];
box.querySelector(".biglwa-photo-map")?._photoChanged?.();
img.src = url;
img.alt = "Collective feed media (" + (lightbox.index + 1) + "/" + urls.length + ")";
box.querySelectorAll("[data-lightbox-step]").forEach((button) => {
button.disabled = !many;
button.style.display = many ? "" : "none";
});
const count = box.querySelector(".biglwa-lightbox-count");
count.textContent = (lightbox.index + 1) + " / " + urls.length;
count.hidden = !many;
const view = box.querySelector(".biglwa-lightbox-view");
view.href = url;
const meta=box.querySelector('.biglwa-lightbox-meta');meta.querySelector('[data-sticker-suggestion]')?.remove();
if(!meta.querySelector('[data-make-sticker]')){const button=document.createElement('button');button.type='button';button.dataset.makeSticker='1';button.textContent='Make sticker';button.onclick=()=>import('/creative-sticker-shelf-20261129.js').then(()=>window.BigLWAStickerShelf.cropImage(img,{source:view.href}));meta.append(button);}
import('/creative-sticker-shelf-20261129.js').then(()=>{if(box.isConnected&&img.src===url)return window.BigLWAStickerShelf.cropImage(img,{source:url,suggest:true,host:meta})}).catch(()=>{});
};
box.addEventListener("click", (event) => {
const step = event.target.closest("[data-lightbox-step]");
if (step) { go(lightbox.index + Number(step.dataset.lightboxStep)); return; }
if (event.target === box || event.target.closest("[data-lightbox-close]")) closeLightbox();
});
go(index || 0);
box.querySelector(".biglwa-lightbox-close").focus({ preventScroll: true });
document.documentElement.style.overflow = "hidden";
}
function closeLightbox() {
if (!lightbox) return;
lightbox.box.remove();
lightbox = null;
document.documentElement.style.overflow = "";
}
/* Wires the composer and the three card actions exactly once per rendered feed, and only
   when the element is a new one. The route re-renders its markup on every visit, so
   identity of the element is what tells a fresh form from one that is already wired. */
let wiredList = null;
async function wire(list, form) {
installStyle();
if (!list) return;
if (form) upgradeComposer(form);
const toggle=document.getElementById("feedOrbitDraftToggle");
if(toggle&&!toggle.dataset.bigWired){
toggle.dataset.bigWired="1";
toggle.addEventListener("click",()=>{
draftTrayOpen=!draftTrayOpen;
renderDraftPanel();
if(draftTrayOpen)document.getElementById("biglwaOrbitDrafts")?.scrollIntoView?.({block:"nearest",behavior:"smooth"});
});
}
const sort=document.getElementById("biglwaFeedSort");
if(sort&&!sort.dataset.bigWired){
sort.dataset.bigWired="1";sort.value=feedSort;
sort.addEventListener("change",()=>{
if(!["latest","oldest","popular","daily"].includes(sort.value))return;
feedSort=sort.value;renderDraftPanel();renderPosts(true);
});
}
const appFilter=document.getElementById('biglwaFeedAppFilter');
if(appFilter&&!appFilter.dataset.bigWired){
appFilter.dataset.bigWired='1';appFilter.value=feedAppFilter;
appFilter.addEventListener('change',()=>{
const allowed=new Set(['all','instagram','pinterest','facebook','tiktok','youtube','snapchat','tumblr','x','biglwa']);
if(!allowed.has(appFilter.value))return;
feedAppFilter=appFilter.value;renderPosts(true);
});
}
// A pasted TikTok URL is recognized without uploading its video bytes to a
// third-party extractor. The member must explicitly save their private draft.
const pasted=document.getElementById('feedComposerUrl');
if(pasted&&!pasted.dataset.bigTikTokDetect){
pasted.dataset.bigTikTokDetect='1';
pasted.addEventListener('change',()=>{
let link;
try{link=new URL(pasted.value.trim())}catch{return}
if(!['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(link.hostname))return;
if(!/^\/@[a-zA-Z0-9._-]{1,80}\/video\/\d{9,25}\/?$/.test(link.pathname))return;
const input=document.querySelector('#tiktokFeedVideoLink');
if(input){input.value=link.href;input.focus();const importer=input.closest('[data-tiktok-public-import]');if(importer){importer.hidden=false;importer.scrollIntoView({block:'nearest'});}}
});
}
renderDraftPanel();
const draftPanel = document.getElementById("biglwaOrbitDrafts");
if (draftPanel && !draftPanel.dataset.bigWired) {
draftPanel.dataset.bigWired = "1";
draftPanel.addEventListener("click", async (event) => {
const pin=event.target.closest('[data-draft-pin]');
if(pin){
event.preventDefault();
const post=draftPosts.find(row=>row.id===pin.dataset.draftPin&&row.uid===identity()?.uid);
const address=post&&window.prompt('Place or coordinates for your private map');
if(address?.trim())await sendPostTo(post,'map',pin.closest('.biglwa-draft-card'),address.trim());
return;
}
const bulk = event.target.closest("[data-orbit-publish-selected]");
if (!bulk) return;
const ids = Array.from(draftPanel.querySelectorAll("[data-orbit-draft-check]:checked")).map((input) => input.value);
if (!ids.length) { say("Choose at least one imported post.", "bad"); return; }
bulk.disabled = true;
try {
for (const id of ids) await publishDraft(id);
say(ids.length + (ids.length === 1 ? " post" : " posts") + " added to the collective feed.", "good");
await loadPosts();
} catch (error) {
say(error.message || "Those posts could not be published.", "bad");
} finally {
bulk.disabled = false;
}
});
}
if (list !== wiredList) {
wiredList = list;
list.addEventListener('change',event=>{
 const check=event.target.closest('[data-myfeed-select]');if(!check)return;
 if(check.checked)selectedPostIds.add(check.dataset.myfeedSelect);else selectedPostIds.delete(check.dataset.myfeedSelect);
 updateBulkToolbar();
});
list.addEventListener("click", (event) => {
const instaTab = event.target.closest("[data-instagram-slide]");
if (instaTab) {
const card = instaTab.closest(".biglwa-instagram-card");
const post = card && posts.find((p) => p.id === card.dataset.postId);
const index = Number(instaTab.dataset.instagramSlide);
const frame = card && card.querySelector("[data-biglwa-slideshow]");
if (post && frame && Number.isInteger(index)) {
const photos = Array.from(frame.querySelectorAll("img"));
const dots = Array.from(frame.querySelectorAll(".biglwa-slide-dot i"));
const count = frame.querySelector(".biglwa-slide-count");
if (photos[index]) {
photos.forEach((img, i) => img.classList.toggle("is-on", i === index));
dots.forEach((dot, i) => dot.classList.toggle("is-on", i === index));
if (count) count.textContent = (index + 1) + " / " + photos.length;
card.querySelectorAll("[data-instagram-slide]").forEach((tab) => tab.classList.toggle("is-active", tab === instaTab));
}
}
return;
}
const sendToggle = event.target.closest("[data-send-toggle]");
if (sendToggle) {
const tray = sendToggle.closest(".biglwa-send");
if (tray) tray.dataset.open = tray.dataset.open === "1" ? "0" : "1";
return;
}
const sendTo = event.target.closest("[data-send-to]");
if (sendTo) {
const post = postForCard(sendTo.closest("[data-post-id]"));
if (post) sendPostTo(post, sendTo.dataset.sendTo, sendTo.closest(".biglwa-send"));
return;
}
const sendMap = event.target.closest("[data-send-map]");
if (sendMap) {
const field = sendMap.closest(".biglwa-send-tray").querySelector("[data-send-map-field]");
const post = postForCard(sendMap.closest("[data-post-id]"));
if (post && field) sendPostTo(post, "map", sendMap.closest(".biglwa-send"), field.value.trim());
return;
}
const action = event.target.closest("[data-post-enlarge],[data-post-archive],[data-post-delete]");
if (action) {
const card = action.closest(".biglwa-pin-post");
const post = card && posts.find((p) => p.id === card.dataset.postId);
if (!post) return;
if (action.hasAttribute("data-post-enlarge")) openLightbox(post, 0);
else if (action.hasAttribute("data-post-archive")) archivePost(post, action);
else if (action.hasAttribute("data-post-delete")) deletePost(post, action);
return;
}
const card = event.target.closest(".biglwa-pin-post");
if (!card || !event.target.closest("img,.biglwa-pin-empty")) return;
const post = posts.find((p) => p.id === card.dataset.postId);
if (post) openLightbox(post, 0);
});
if (!window.__biglwaMenuCloser) {
window.__biglwaMenuCloser = true;
/* A single shared handler gives the lightbox one Escape key and its own arrows. */
document.addEventListener("keydown", (event) => {
if (event.key === "Escape") closeLightbox();
if (!lightbox) return;
if(event.target?.closest?.('.biglwa-viewer-comments,.biglwa-photo-map,input,textarea,select,[contenteditable=true]'))return;
if (event.key === "ArrowLeft") {
const prev = lightbox.box.querySelector("[data-lightbox-step='-1']");
if (prev) prev.click();
}
if (event.key === "ArrowRight") {
const next = lightbox.box.querySelector("[data-lightbox-step='1']");
if (next) next.click();
}
});
}
}
renderPosts();
}
/* The feed is a route the studio renders on demand, so the composer does not exist yet when
   this module starts and nothing further would ever arrive to wake it. Watching for the
   form is what makes the picture picker turn up when the feed is opened.

   The observer is deliberately narrow. It fires on every mutation, including the ones this
   module makes itself when it draws a card, so it must not do any work unless it is looking
   at a form it has not seen before. Otherwise drawing a post triggers a load, which draws a
   post, and the feed never stops. */
let seenForm = null;
function observeFeed() {
const tick = () => {
const form = document.getElementById("feedComposer");
if (!form || form === seenForm) return;
seenForm = form;
wire(document.getElementById("feedPageList"), form);
if (identity()) loadPosts();
};
new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true });
tick();
}
let orbitImportRefreshTimer=0;
window.addEventListener("biglwa:orbit-imported", event => {
if(event.detail?.source==="tiktok"&&event.detail?.state==="draft")draftTrayOpen=true;
// OAuth imports may contain 100 videos. Refresh Collective Feed once after
// the batch instead of issuing a new Firestore query for every single post.
clearTimeout(orbitImportRefreshTimer);
orbitImportRefreshTimer=setTimeout(loadPosts,340);
});
document.addEventListener('biglwa:tiktok-collective-synced',()=>{
clearTimeout(orbitImportRefreshTimer);
loadPosts();
});
document.addEventListener('biglwa:tiktok-draft-ready',()=>{draftTrayOpen=true;loadPosts()});
window.addEventListener("biglwa:instagram-restored", () => { loadPosts(); });
function watch() {
const form = document.getElementById("feedComposer");
if (form && form !== seenForm) {
seenForm = form;
wire(document.getElementById("feedPageList"), form);
}
if (typeof window.BIGLWAFeedMount === "function") {
/* Source cards join the same masonry. The marker keeps the shared mount from
       treating our own cards as a source that failed to render. */
window.BIGLWAFeedMount("Feed posts", "biglwa-pin-post", () => renderPosts());
}
}
/* The composer and the masonry are set up the moment the module evaluates. None of that
   needs an account: a visitor should see the same feed, and waiting on the identity to
   resolve is what previously left the picture picker missing for a signed-out reader.
   Only the parts that read or write posts wait for the account. */
installStyle();
observeFeed();
let booted = false;
export async function startFeed() {
/* account-boot also starts this, so starting twice must not leave two observers and
     two sets of listeners fighting over the same list. */
if (booted) return window.__biglwaFeed;
booted = true;
// Keep the chosen preview until Studio reloads; failed or removed photos are replaced.
startIdentity();
onIdentityChange((who) => {
selectedPostIds.clear();
watch();
if (who) {
if(studioOwnerUid!==who.uid){studioOwnerUid='';studioOwnPosts=[];renderHero(true);}
loadPosts();
} else {
studioOwnerUid='';studioOwnPosts=[];
posts = [];
draftPosts = [];
renderPosts(true);
renderHero(true);
}
});
watch();
if (identity()) await loadPosts();
window.__biglwaFeed = { loadPosts, renderPosts, renderHero, refresh: loadPosts, sendBarMarkup, registerSendCard,
linkedMedia(raw){
const key=value=>{try{const u=new URL(value);return u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+(u.hostname.endsWith('youtube.com')?'?v='+u.searchParams.get('v'):'')}catch{return ''}};
const post=[...posts,...draftPosts].find(p=>(p.state==='approved'||p.uid===identity()?.uid)&&p.sourceUrl&&key(p.sourceUrl)===key(raw));
if(!post)return null;
const video=playableVideo(post);
if(video)return {url:video,kind:'video'};
if(post.mediaType==='video'||post.videoUrl||post.source==='tiktok')return null;
const image=pictureUrls(post)[0];return image?{url:image,kind:'image'}:null;
},
previewPost(id){const post=posts.find(p=>String(p.id)===String(id));if(post){openLightbox(post,0);return true}return false;}
};
/* The connected source cards render before this module finishes booting, so they are told
     the wall is ready and they can add their own + tray then. */
document.dispatchEvent(new CustomEvent("biglwa:feed-ready"));
return window.__biglwaFeed;
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startFeed, { once: true });
else startFeed();
export default startFeed;
window.addEventListener('biglwa:public-profile-ready',()=>{setTimeout(()=>loadPosts(),100)});
