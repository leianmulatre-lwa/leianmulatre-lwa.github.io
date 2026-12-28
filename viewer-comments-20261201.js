/* Shared account-authenticated comments in full-size post and book viewers. */
const BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev/';
let sdk;
async function auth(){if(!sdk)sdk=Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]).then(([a,f])=>({a:f.getAuth(a.getApps()[0]),f}));const {a,f}=await sdk;await a.authStateReady();return {a,f,user:a.currentUser}}
async function request(path,data){const {user}=await auth();if(!user)throw Error('Sign in to read and leave comments.');const uid=user.uid;const response=await fetch(BASE+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+await user.getIdToken(),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});const result=await response.json();if((await auth()).user?.uid!==uid)throw Error('Account changed. Reopen this preview.');if(!response.ok)throw Error(result.error||'Comments are unavailable.');return result}
function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function style(){if(document.getElementById('biglwa-viewer-comments-css'))return;const e=node('style');e.id='biglwa-viewer-comments-css';e.textContent=`
.biglwa-comment-view{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(280px,360px)!important;gap:12px!important;align-items:center!important;justify-content:center!important;padding:24px max(18px,3vw)!important;box-sizing:border-box;overflow:auto!important}
.biglwa-lightbox.biglwa-comment-view{width:min(1440px,96vw);max-width:96vw;max-height:94dvh;grid-template-columns:minmax(0,1fr) minmax(280px,360px)!important}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{width:100%!important;max-width:100%!important}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{grid-column:1;grid-row:2;width:100%;max-width:100%;box-sizing:border-box;align-items:flex-start;justify-content:space-between;gap:8px 12px;padding:10px 12px;background:#fff8ef;color:#34262a;border:1px dashed #b87972;border-radius:5px;box-shadow:3px 3px 0 #a52a0c;text-align:left}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta .biglwa-lightbox-caption{flex:1 1 100%;max-width:100%;max-height:14dvh;overflow:auto;color:inherit;margin:0;white-space:pre-wrap}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta .biglwa-lightbox-view{color:#52202c;background:#f2e2d5;border:1px solid #b87972;border-radius:4px}
.biglwa-comment-view>.biglwa-lightbox-stage,.biglwa-comment-view>#vevePreviewStage,.biglwa-comment-view>.bl-book-full-stage{grid-column:1;grid-row:1;min-width:0;width:100%!important;max-width:100%!important}
.biglwa-comment-view>.biglwa-lightbox-stage img{max-height:76dvh;max-width:100%;object-fit:contain}
.biglwa-comment-view>.biglwa-lightbox-meta,.biglwa-comment-view>#vevePreviewCaption,.biglwa-comment-view>#vevePreviewOriginal{grid-column:1}
#biglwaVevePreview.biglwa-comment-view{width:min(1100px,95vw)!important;max-width:95vw!important}
#biglwaVevePreview.biglwa-comment-view:not([open]),#biglwaBookCommentPreview:not([open]){display:none!important}
.biglwa-viewer-comments{grid-column:2;grid-row:1 / span 5;align-self:center;display:flex;flex-direction:column;min-width:0;min-height:250px;max-height:82dvh;height:min(650px,82dvh);background:#fff8ef;color:#34262a;border:1px dashed #b87972;border-radius:5px;box-shadow:3px 3px 0 #a52a0c;padding:14px;box-sizing:border-box;text-align:left;font:13px/1.45 system-ui;overflow:hidden}
.biglwa-viewer-comments h3{font:700 21px Georgia,serif;margin:0 0 4px}.biglwa-viewer-comments p{margin:5px 0;overflow-wrap:anywhere}.biglwa-viewer-comments small{opacity:.75}.biglwa-comment-tabs{display:flex;gap:5px;flex-wrap:wrap;margin:9px 0}
.biglwa-viewer-comments button{font:600 12px system-ui;padding:7px 9px;border:1px solid #92847c;border-radius:5px;background:transparent;color:inherit;cursor:pointer}.biglwa-comment-tabs button[aria-pressed=true]{background:#2c2926;color:white}
.biglwa-comment-list{flex:1;overflow:auto;min-height:0}.biglwa-comment-item{padding:9px 0;border-bottom:1px solid #a191822f}.biglwa-comment-item header{display:flex;justify-content:flex-start;align-items:center;gap:9px;min-width:0}.biglwa-comment-item p{white-space:pre-wrap;margin:6px 0 2px 40px}.biglwa-comment-item time{font-size:10px;opacity:.65;margin-left:auto;white-space:nowrap}.biglwa-comment-item button{padding:3px 5px;font-size:10px}.biglwa-comment-replies{margin:7px 0 0 39px;padding-left:10px;border-left:2px solid #b87972}.biglwa-comment-reply-context{font-size:11px;color:#7c3446;font-weight:700}.biglwa-comment-reply-cancel{align-self:flex-start}
.biglwa-comment-avatar{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;box-sizing:border-box;border:1px solid #b87972;border-radius:50%;background:linear-gradient(145deg,#741b31,#e3a16e);color:#fff8ef;font:750 11px/1 system-ui;overflow:hidden;text-transform:uppercase}
.biglwa-comment-avatar img{display:block;width:100%;height:100%;object-fit:cover}
.biglwa-comment-author{min-width:0;max-width:190px;overflow:hidden;text-overflow:ellipsis;color:#5b2634;font-weight:750;text-decoration:none;white-space:nowrap}
.biglwa-comment-author:hover{text-decoration:underline;text-underline-offset:3px}
.biglwa-comment-compose{display:flex;flex-direction:column;gap:6px;margin-top:10px}.biglwa-comment-compose textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:48px;background:#fffaf4;color:#28221f;border:1px solid #aa9b90;border-radius:5px;padding:8px;font:13px system-ui}.biglwa-viewer-comments [hidden]{display:none!important}.biglwa-comment-status{font-size:11px;min-height:14px}
body.night-mode .biglwa-viewer-comments{background:#242229;color:#f6eee7;border-color:#655a58}body.night-mode .biglwa-comment-compose textarea{background:#332f34;color:#f6eee7}
#biglwaBookCommentPreview{width:min(900px,94vw);max-width:94vw;max-height:94dvh;background:#1b1614;color:white;border:0;border-radius:10px}#biglwaBookCommentPreview::backdrop{background:#17120fd9}.bl-book-full-stage{text-align:center}.bl-book-full-stage img{max-width:100%;max-height:64dvh;object-fit:contain}.bl-book-full-close{position:absolute;right:8px;top:8px;z-index:3}
@media(max-width:700px){.biglwa-comment-view{grid-template-columns:minmax(0,1fr)!important;gap:10px!important;padding:45px 12px 18px!important;align-content:start!important}.biglwa-comment-view>.biglwa-lightbox-stage,.biglwa-comment-view>#vevePreviewStage,.biglwa-comment-view>.bl-book-full-stage{grid-column:1;grid-row:auto}.biglwa-comment-view>.biglwa-lightbox-meta,.biglwa-comment-view>#vevePreviewCaption,.biglwa-comment-view>#vevePreviewOriginal{grid-row:auto}.biglwa-viewer-comments{grid-column:1;grid-row:auto;align-self:start;width:100%;height:340px;max-height:none}.biglwa-comment-view>.biglwa-lightbox-stage img{max-height:53dvh}}
@media(max-width:700px){.biglwa-lightbox.biglwa-comment-view{width:min(96vw,620px);max-width:96vw;max-height:96dvh;padding:42px 12px 16px!important;grid-template-columns:minmax(0,1fr)!important;align-content:start}.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{grid-column:1;grid-row:1;min-height:0}.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{grid-column:1;grid-row:2}.biglwa-lightbox.biglwa-comment-view .biglwa-viewer-comments{grid-column:1;grid-row:3;width:100%;height:min(44dvh,360px);max-height:44dvh;min-height:180px}.biglwa-lightbox.biglwa-comment-view .biglwa-lightbox-video{max-height:52dvh!important;max-width:88vw!important}}

/* MyFeed desktop viewer: image, comments and footer share one continuous frame. */
.biglwa-lightbox.biglwa-comment-view{
 display:grid!important;position:fixed!important;inset:0!important;margin:auto!important;
 width:min(1360px,94vw)!important;max-width:94vw!important;height:min(880px,88dvh)!important;
 max-height:88dvh!important;min-height:0!important;
 grid-template-columns:minmax(0,1fr) minmax(320px,390px)!important;
 grid-template-rows:minmax(0,1fr) auto!important;
 gap:0!important;padding:0!important;align-items:stretch!important;align-content:stretch!important;
 justify-content:stretch!important;overflow:hidden!important;
 background:#fff8ef!important;color:#34262a!important;
 border:1px dashed #b87972!important;border-radius:8px!important;
 box-shadow:0 0 0 100vmax rgba(22,15,12,.86),4px 4px 0 #a52a0c,0 24px 70px rgba(0,0,0,.42)!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{
 grid-column:1!important;grid-row:1!important;display:grid!important;place-items:center!important;
 width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;
 min-width:0!important;min-height:0!important;box-sizing:border-box!important;padding:14px!important;
 background:#211a19!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage img{
 display:block!important;max-width:100%!important;max-height:calc(88dvh - 100px)!important;
 border-radius:0!important;box-shadow:none!important;object-fit:contain!important
}
.biglwa-lightbox.biglwa-comment-view .biglwa-lightbox-video{
 max-width:100%!important;max-height:calc(88dvh - 100px)!important;border-radius:0!important;box-shadow:none!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
 grid-column:2!important;grid-row:1!important;align-self:stretch!important;
 display:flex!important;width:auto!important;height:100%!important;max-height:none!important;min-height:0!important;
 box-sizing:border-box!important;margin:0!important;padding:18px 16px!important;
 border:0!important;border-left:1px dashed #b87972!important;border-radius:0!important;
 box-shadow:none!important;background:transparent!important;color:inherit!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-list{min-height:0!important}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
 grid-column:1/-1!important;grid-row:2!important;display:flex!important;
 width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;
 margin:0!important;padding:12px 16px!important;gap:8px 14px!important;
 align-items:center!important;justify-content:flex-start!important;flex-wrap:wrap!important;
 border:0!important;border-top:1px dashed #b87972!important;border-radius:0!important;
 box-shadow:none!important;background:#fff8ef!important;color:#34262a!important;text-align:left!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta .biglwa-lightbox-caption{
 flex:1 1 48%!important;min-width:160px!important;max-width:100%!important;max-height:12dvh!important;
 overflow:auto!important;color:inherit!important;margin:0!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta .biglwa-lightbox-view{
 color:#52202c!important;background:#f2e2d5!important;border:1px solid #b87972!important;border-radius:4px!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view{
 background:#242229!important;color:#f6eee7!important;border-color:#655a58!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
 background:#242229!important;color:#f6eee7!important;border-color:#655a58!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
 border-color:#655a58!important;background:transparent!important;color:#f6eee7!important
}
@media(max-width:700px){
 .biglwa-lightbox.biglwa-comment-view{
  width:min(96vw,620px)!important;max-width:96vw!important;height:94dvh!important;max-height:94dvh!important;
  grid-template-columns:minmax(0,1fr)!important;
  grid-template-rows:minmax(150px,1fr) minmax(170px,34dvh) auto!important;
  overflow:hidden!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{
  grid-column:1!important;grid-row:1!important;min-height:150px!important;padding:8px!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage img{
  max-width:100%!important;max-height:42dvh!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
  grid-column:1!important;grid-row:2!important;width:100%!important;height:auto!important;
  min-height:170px!important;max-height:none!important;padding:12px!important;
  border:0!important;border-top:1px dashed #b87972!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
  grid-column:1!important;grid-row:3!important;max-height:22dvh!important;overflow:auto!important;
  padding:9px 12px!important
 }
 .biglwa-lightbox.biglwa-comment-view .biglwa-lightbox-video{max-height:42dvh!important}
}


/* MyFeed fit-to-photo frame: the media defines the left column's actual size. */
.biglwa-lightbox.biglwa-comment-view{
 width:max-content!important;height:auto!important;min-width:0!important;
 max-width:94vw!important;max-height:90dvh!important;
 grid-template-columns:fit-content(calc(94vw - 390px)) minmax(320px,390px)!important;
 grid-template-rows:minmax(0,1fr) auto!important;
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{
 justify-self:start!important;align-self:stretch!important;
 width:max-content!important;max-width:calc(94vw - 390px)!important;
 height:auto!important;min-width:0!important;min-height:0!important;
 padding:0!important;background:#211a19!important;
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage img{
 display:block!important;width:auto!important;height:auto!important;
 max-width:100%!important;max-height:78dvh!important;
 object-fit:contain!important;border-radius:0!important;box-shadow:none!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage .biglwa-lightbox-video{
 display:block!important;width:auto!important;height:auto!important;
 max-width:100%!important;max-height:78dvh!important;border-radius:0!important;box-shadow:none!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
 width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;
 align-self:stretch!important;box-sizing:border-box!important;
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
 background:#fff8ef!important;color:#34262a!important;
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta [data-make-sticker]{
 display:inline-flex!important;align-items:center!important;justify-content:center!important;
 flex:0 0 auto!important;min-width:126px!important;min-height:36px!important;
 padding:8px 13px!important;box-sizing:border-box!important;
 border:1px dashed rgba(var(--aura-rgb,216,95,109),.9)!important;
 border-radius:5px!important;
 background:rgb(var(--aura-rgb,216,95,109))!important;
 color:var(--aura-button-ink,#231316)!important;
 -webkit-text-fill-color:var(--aura-button-ink,#231316)!important;
 font:750 12px/1.2 system-ui,sans-serif!important;
 text-shadow:none!important;opacity:1!important;white-space:nowrap!important;
 box-shadow:2px 2px 0 rgba(105,35,48,.45)!important;cursor:pointer!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta [data-make-sticker]:hover{
 filter:brightness(1.06)!important;transform:translateY(-1px)
}
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map{
 display:block!important;flex:0 0 auto!important;max-width:100%!important
}
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary{
 display:inline-flex!important;align-items:center!important;justify-content:center!important;
 gap:7px!important;min-height:36px!important;box-sizing:border-box!important;
 list-style:none!important;cursor:pointer!important;
}
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary::-webkit-details-marker{display:none!important}
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary::marker{content:""!important}
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary::before,
.biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary::after{content:none!important;display:none!important}

/* Shared BIG LWA surface key: paper Skeleton Key in day mode, pixel curtain at night. */
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
 background:#fff8ef!important;color:#34262a!important;
 border:1px dashed rgba(var(--aura-rgb,216,95,109),.72)!important;
 border-left:1px dashed rgba(var(--aura-rgb,216,95,109),.72)!important;
 border-radius:0!important;box-shadow:inset 0 5px 0 rgba(var(--aura-rgb,216,95,109),.14)!important;
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments :is(h3,p,small,strong,label,time){
 color:inherit!important;-webkit-text-fill-color:currentColor!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-author{color:#6f3045!important}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments button{
 min-height:30px!important;padding:6px 9px!important;
 border:1px dashed rgba(var(--aura-rgb,216,95,109),.82)!important;border-radius:5px!important;
 background:rgba(var(--aura-rgb,216,95,109),.12)!important;color:#4b2431!important;
 -webkit-text-fill-color:currentColor!important;font:700 11px/1.2 system-ui,sans-serif!important;
 box-shadow:1px 1px 0 rgba(105,35,48,.24)!important;text-shadow:none!important;opacity:1!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-tabs button[aria-pressed=true],
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-compose button{
 background:rgb(var(--aura-rgb,216,95,109))!important;color:var(--aura-button-ink,#231316)!important;
 -webkit-text-fill-color:var(--aura-button-ink,#231316)!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-compose textarea{
 border:1px dashed rgba(var(--aura-rgb,216,95,109),.78)!important;border-radius:5px!important;
 background:#fffaf4!important;color:#28221f!important
}
.biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
 background:#fff8ef!important;color:#34262a!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view{
 background:#242229!important;color:#f6eee7!important;border-color:rgba(var(--aura-rgb,216,95,109),.6)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
 background-color:#45080e!important;
 background-image:
  repeating-linear-gradient(0deg,#00000024 0 2px,#d42c3324 2px 4px),
  repeating-linear-gradient(90deg,#00000026 0 3px,#ef526218 3px 6px),
  linear-gradient(90deg,#3d090f 0%,#5c121c 8%,#6a1520 13%,#4d0b13 19%,#37080e 25%,#5b111b 32%,#6b1520 38%,#480a12 45%,#36080e 50%,#5c121c 58%,#6a141f 64%,#480a12 71%,#37080e 76%,#5b111b 83%,#6a1520 89%,#490b13 96%,#3d090f 100%)!important;
 background-size:4px 4px,6px 6px,100% 100%!important;
 background-position:center top!important;background-repeat:repeat,repeat,no-repeat!important;
 color:#fff3ec!important;border-color:rgba(var(--aura-rgb,216,95,109),.62)!important;
 box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments :is(h3,p,small,strong,label,time,.biglwa-comment-author){
 color:#fff3ec!important;-webkit-text-fill-color:currentColor!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments button{
 background:rgba(255,243,236,.08)!important;color:#fff3ec!important;
 -webkit-text-fill-color:currentColor!important;border-color:rgba(var(--aura-rgb,216,95,109),.72)!important;
 box-shadow:1px 1px 0 rgba(0,0,0,.3)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-tabs button[aria-pressed=true],
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-compose button{
 background:rgb(var(--aura-rgb,216,95,109))!important;color:var(--aura-button-ink,#231316)!important;
 -webkit-text-fill-color:var(--aura-button-ink,#231316)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments .biglwa-comment-compose textarea{
 background:#211a22!important;color:#fff3ec!important;border-color:rgba(var(--aura-rgb,216,95,109),.72)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
 background:#242229!important;color:#f6eee7!important;border-top-color:rgba(var(--aura-rgb,216,95,109),.55)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta .biglwa-lightbox-view{
 color:#fff3ec!important;background:#38232b!important;border-color:rgba(var(--aura-rgb,216,95,109),.72)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta [data-make-sticker]{
 color:var(--aura-button-ink,#231316)!important;-webkit-text-fill-color:var(--aura-button-ink,#231316)!important
}
body.night-mode .biglwa-lightbox.biglwa-comment-view .biglwa-photo-map>summary{
 color:#fff3ec!important;background:#3a1019!important;border:1px dashed rgba(var(--aura-rgb,216,95,109),.86)!important
}
@media(max-width:700px){
 .biglwa-lightbox.biglwa-comment-view{
  width:min(96vw,620px)!important;max-width:96vw!important;height:auto!important;
  max-height:94dvh!important;grid-template-columns:minmax(0,1fr)!important;
  grid-template-rows:auto minmax(180px,34dvh) auto!important;overflow:auto!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage{
  width:100%!important;max-width:100%!important;max-height:45dvh!important;
  justify-self:stretch!important;padding:8px!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage img,
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-stage .biglwa-lightbox-video{
  max-height:43dvh!important;max-width:100%!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-viewer-comments{
  grid-column:1!important;grid-row:2!important;height:auto!important;min-height:180px!important;
  border-left:0!important;border-top:1px dashed rgba(var(--aura-rgb,216,95,109),.72)!important
 }
 .biglwa-lightbox.biglwa-comment-view>.biglwa-lightbox-meta{
  grid-column:1!important;grid-row:3!important;flex-wrap:wrap!important;
  justify-content:flex-start!important;max-height:24dvh!important;overflow:auto!important
 }
}

`;document.head.append(e)}
export function detachViewerComments(host){host.querySelector('.biglwa-viewer-comments')?.remove();host.classList.remove('biglwa-comment-view')}
export function mountViewerComments(host,post,{source=false,kind='post'}={}){
 if(!host?.isConnected)return;detachViewerComments(host);style();
 const raw=String(post?.id||'');const id=kind==='book'?raw.replace(/^ol:\/works\//,'').replace(/^\/(works|books)\//,''):raw;
 const supported=kind==='book'?/^(OL\d+[WM]|gutenberg:\d+)$/.test(id):/^[A-Za-z0-9_-]{1,160}$/.test(id);
 const provider=source&&String(post.source||'').toLowerCase()==='instagram';
 const panel=node('aside','','biglwa-viewer-comments');panel.setAttribute('aria-label','Comments');host.classList.add('biglwa-comment-view');(host.querySelector('.veve-viewer-side')||host).append(panel);
 const title=node('h3',kind==='book'?'Book discussion':'Comments'),context=node('small','BIG LWA community'),tabs=node('div','','biglwa-comment-tabs'),list=node('div','','biglwa-comment-list'),status=node('p','','biglwa-comment-status');status.setAttribute('role','status');
 const form=node('form','','biglwa-comment-compose'),input=node('textarea'),send=node('button','Post comment');input.maxLength=1000;input.required=true;input.placeholder='Leave a comment…';input.setAttribute('aria-label','Comment');send.type='submit';form.append(input,send);form.hidden=true;
 const local=node('button','BIG LWA'),remote=node('button','Instagram'),refresh=node('button','Refresh'),more=node('button','Older comments'),grant=node('button','Authorize Instagram comments');grant.type='button';grant.hidden=true;grant.onclick=async()=>{grant.disabled=true;try{const data=await request('oauth/bind',{});if(!data.ticket)throw Error('Could not start authorization.');location.assign(BASE+'oauth/start?comments=1&bind='+encodeURIComponent(data.ticket)+'&return_to='+encodeURIComponent(location.origin+'/studio?view=orbit&orbit_return=1'))}catch(e){status.textContent=e.message;grant.disabled=false}};for(const b of [local,remote,refresh,more])b.type='button';tabs.append(local);if(provider)tabs.append(remote);tabs.append(refresh);more.hidden=true;panel.append(title,context,tabs,list,more,status,grant,form);
 let mode=provider?'source':'local',generation=0,cursor=null,viewerUid='',busy=false,replyTo='',loadedItems=[];
 const replyContext=node('div','','biglwa-comment-reply-context'),cancelReply=node('button','Cancel reply','biglwa-comment-reply-cancel');cancelReply.type='button';cancelReply.hidden=true;cancelReply.onclick=()=>{replyTo='';replyContext.textContent='';cancelReply.hidden=true;input.placeholder='Leave a comment…'};form.prepend(replyContext,cancelReply);
 function add(item,where){
 const article=node('article','','biglwa-comment-item'),header=node('header'),username=String(item.username||''),validHandle=/^[A-Za-z0-9._]{1,30}$/.test(username);
 const avatar=node('span',username.replace(/[^A-Za-z0-9]/g,'').slice(0,2)||'IG','biglwa-comment-avatar');
 const picture=String(item.profilePictureUrl||'');let safePicture='';
 try{const u=new URL(picture);if(u.protocol==='https:')safePicture=u.href}catch{}
 if(where==='source'&&safePicture){const img=node('img');img.src=safePicture;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';avatar.replaceChildren(img)}
 let author;
 if(where==='source'&&validHandle){author=node('a','@'+username,'biglwa-comment-author');author.href='https://www.instagram.com/'+encodeURIComponent(username)+'/';author.target='_blank';author.rel='noopener noreferrer';author.setAttribute('aria-label','Open Instagram profile for @'+username)}
 else author=node('strong',where==='source'?(username?'@'+username:'Instagram user'):'@'+(username||'member'),'biglwa-comment-author');
 const time=node('time',item.createdAt?new Date(item.createdAt).toLocaleDateString():'');
 header.append(avatar,author,time);article.append(header,node('p',String(item.text||'')));
 if(where==='local'){const reply=node('button','Reply');reply.type='button';reply.disabled=!!item.replyTo;if(item.replyTo)reply.title='Replies attach to the original comment';reply.onclick=()=>{replyTo=String(item.id||'');replyContext.textContent='Replying to @'+(item.username||'member');cancelReply.hidden=false;input.placeholder='Write a reply…';input.focus()};article.append(reply);if(item.uid===viewerUid){const del=node('button','Delete');del.type='button';del.onclick=async()=>{if(!confirm('Delete your comment?'))return;try{await request('social/viewer-comments',{kind,id,action:'delete',commentId:item.id});if(panel.isConnected)load()}catch(e){status.textContent=e.message}};article.append(del)}}
 return article
}
 async function load(append=false){panel.dataset.commentState='loading';const run=++generation,where=mode;if(!append){list.replaceChildren();cursor=null;loadedItems=[];replyTo='';replyContext.textContent='';cancelReply.hidden=true;input.placeholder='Leave a comment…'}form.hidden=true;more.hidden=true;grant.hidden=true;status.textContent='Loading comments…';local.setAttribute('aria-pressed',String(where==='local'));remote.setAttribute('aria-pressed',String(where==='source'));context.textContent=where==='source'?'Original Instagram comments · read only':'BIG LWA community';
 try{if(!supported)throw Error('Discussion is not available for this item yet.');const query=new URLSearchParams(where==='source'?{post:id}:{kind,id});if(append&&cursor)query.set('cursor',cursor);const data=await request((where==='source'?'instagram/comments?':'social/viewer-comments?')+query);if(!panel.isConnected||generation!==run)return;panel.dataset.commentState='ready';viewerUid=data.viewerUid||'';if(where==='local'){context.textContent=data.visibility==='private'?'Private to your account · not published':'BIG LWA community';form.hidden=false}if(!append){list.replaceChildren();loadedItems=[]}loadedItems.push(...(data.items||[]));if(where==='local'){const byId=new Map(loadedItems.map(item=>[String(item.id),{...item,replies:[]} ])),roots=[];for(const item of byId.values()){const parentId=String(item.replyTo||'');if(parentId&&byId.has(parentId)&&parentId!==String(item.id))byId.get(parentId).replies.push(item);else roots.push(item)}roots.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));for(const root of roots){root.replies.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));const article=add(root,where);if(root.replies.length){const replies=node('div','','biglwa-comment-replies');for(const child of root.replies)replies.append(add(child,where));article.append(replies)}list.append(article)}}else for(const item of data.items||[])list.append(add(item,where));if(!list.children.length)list.append(node('p','No comments yet.'));cursor=data.cursor||null;more.hidden=!cursor;status.textContent=where==='source'?'Synced just now.':''}catch(e){if(panel.isConnected&&generation===run){panel.dataset.commentState='unavailable';status.textContent=e.message;grant.hidden=where!=='source'}}}
 local.onclick=()=>{mode='local';load()};remote.onclick=()=>{mode='source';load()};refresh.onclick=()=>load();more.onclick=()=>load(true);
 form.onsubmit=async e=>{e.preventDefault();if(busy||mode!=='local')return;busy=true;send.disabled=true;try{await request('social/viewer-comments',{kind,id,text:input.value,replyTo:replyTo||undefined});if(panel.isConnected){input.value='';replyTo='';replyContext.textContent='';cancelReply.hidden=true;input.placeholder='Leave a comment…';load()}}catch(error){status.textContent=error.message}finally{busy=false;send.disabled=false}};
 auth().then(({a,f,user})=>{if(!panel.isConnected)return;const initial=user?.uid;const unsubscribe=f.onAuthStateChanged(a,next=>{if(!panel.isConnected){unsubscribe();return}if(next?.uid!==initial){generation++;list.replaceChildren();input.value='';form.hidden=true;more.hidden=true;grant.hidden=true;status.textContent='Account changed. Reopen this preview.'}});const observer=new MutationObserver(()=>{if(!panel.isConnected){unsubscribe();observer.disconnect()}});observer.observe(document.body,{childList:true,subtree:true})}).catch(()=>{});
 load();
}
export function openBookComments(book){style();document.getElementById('biglwaBookCommentPreview')?.remove();const d=node('dialog');d.id='biglwaBookCommentPreview';const stage=node('section','','bl-book-full-stage'),close=node('button','×','bl-book-full-close');close.type='button';close.setAttribute('aria-label','Close');close.onclick=()=>d.close();if(book.cover){const img=node('img');img.src=book.cover;img.alt='Cover of '+book.title;stage.append(img)}stage.append(node('h2',book.title),node('p',book.author));d.append(close,stage);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();mountViewerComments(d,{id:book.id},{kind:'book'})}
