/* BIGLWA public studio preview
 * A signed-out visitor who opens biglwa.com/<username> gets a read-only look at
 * that member's studio. Browsing stays open, profile music keeps playing, and
 * anything that would change or personalise the space asks for an account first.
 */
import { showPreviewIdentity, clearPreviewIdentity } from "./account-chrome.js?v=20261116-journal-cover&assetresume=20261129-2";
import { identity, onIdentityChange } from "./account-identity.js";
const PREVIEW_RESERVED = new Set([
  "studio","login","privacy","terms","rights","photo-booth","map-app",
  "bootstrap-v2","base-v1","index","404","favicon","assets",
  "about","affidavit","data-deletion","settings","logout","arcade","archive","tools"
]);
const PREVIEW_PATH = /^\/([a-z0-9._-]{5,24})\/?$/;
/* A dotted username (sam.kalina) is a valid member address. Only file-like paths
   are rejected so /theme.css or /app.js never open a profile preview. */
const PREVIEW_FILE = /\.(?:html?|js|mjs|css|json|map|txt|xml|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp4|webm|pdf|webmanifest)$/i;
const APPEARANCE_KEYS = ["biglwaWidgetStyle","biglwaWallpaperSettings","biglwaDockedWidgetsV3","biglwaWidgetOrder"];
const ownerAppearanceKey=key=>{const uid=window.BigLWAAccountStorage?.uid||identity()?.uid;return uid && ["biglwaWidgetStyle","biglwaWallpaperSettings"].includes(key)?key+":"+uid:key};

const preview = {
  username:"",
  path:"",
  profile:null,
  active:false,
  signedIn:false,
  snapshot:null,
  timer:0,
  checking:false,
  lastCheck:0,
  promptOpen:false,
  lastReason:"",
  abort:null,
  bannerObserver:null,
  openModule:null
};

const $ = (sel,root=document)=>root.querySelector(sel);
/* GitHub Pages uses 404.html as the SPA fallback. It now loads the root shell
   without changing the requested URL, so this value captures the real entry path
   before deferred scripts run. */
const PREVIEW_REQUESTED=new URLSearchParams(location.search).get('preview')==='1'||window.__biglwaEntryPreview===true;
const ENTRY_PATH=(()=>{
  if(window.__biglwaEntryPath) return window.__biglwaEntryPath;
  try{
    const route=new URLSearchParams(location.search).get("route");
    if(route) return "/"+String(route).replace(/^\/+/,"");
  }catch{}
  return location.pathname;
})();
const entryPath = ()=>ENTRY_PATH;
const normalizeSegment = path=>{
  try{return decodeURIComponent(String(path||"")).replace(/^\/+|\/+$/g,"").toLowerCase()}catch{return ""}
};
function isPublicProfilePath(path){
  const segment=normalizeSegment(path);
  if(!segment || PREVIEW_RESERVED.has(segment) || PREVIEW_FILE.test(segment)) return false;
  return PREVIEW_PATH.test("/"+segment);
}
const pathUsername = (path=entryPath())=>isPublicProfilePath(path)?normalizeSegment(path):"";
/* The signed-in shell evaluates this before its own auth callbacks so a public
   profile address survives showStudio()'s history rewrite. */
window.__biglwaIsPublicProfilePath=isPublicProfilePath;
const clean = v=>String(v==null?"":v).trim();
/* One number grammar shared with the Studio strip and Skeleton Key. */
const formatMetric=(kind,value)=>{
  if(typeof window.__biglwaFormatMetric==='function')return window.__biglwaFormatMetric(kind,value);
  if(value===null||value===undefined||value===''||!Number.isFinite(Number(value))||Number(value)<0)return '—';
  const amount=Number(value),trim=v=>String(Math.round(v*10)/10).replace(/\.0$/,'');
  if(kind==='followers')return amount>=1e6?trim(amount/1e6)+'m+':new Intl.NumberFormat().format(amount);
  if(kind==='reach'||kind==='likes'){
    if(amount>=1e6)return trim(amount/1e6)+'m+';
    if(amount>=1000)return trim(amount/1000)+'k+';
  }
  return new Intl.NumberFormat().format(amount);
};

async function waitFor(test,timeout=20000){
  const started=Date.now();
  while(Date.now()-started<timeout){
    let value=null;
    try{value=test()}catch{}
    if(value) return value;
    await new Promise(resolve=>setTimeout(resolve,60));
  }
  return null;
}

const directory = ()=>window.BigLWAUserDirectory||null;
const studioApp = ()=>document.getElementById("studioApp");
const loginPage = ()=>document.getElementById("loginPage");

function showStudioScreen(){
  const app=studioApp();
  if(!app) return false;
  ["loginPage","privacyPage","termsPage","rightsPage"].forEach(id=>{
    const page=document.getElementById(id);
    if(page) page.classList.remove("is-active");
  });
  app.classList.add("is-active");
  document.body.classList.add("biglwa-identity-ready");
  return true;
}

function showLoginScreen(){
  const app=studioApp(),login=loginPage();
  if(app) app.classList.remove("is-active");
  if(login) login.classList.add("is-active");
  if(!login) return;
  const tabs={create:"#createTab",signin:"#signInTab"};
  $(tabs[preview.nextMode||"create"]||"#createTab",login)?.click();
  preview.nextMode="";
  setTimeout(()=>$("#loginEmail",login)?.focus(),60);
}

function renderAuraCopy(text){
  const copy=$("#studioApp .aura-card p");
  if(!copy) return;
  /* Same fallback the studio uses, so a member without aura text never shows the guest's. */
  const source=clean(text)||"Focused\nbut dreaming.";
  const lines=source.split(/\n+/).map(line=>line.trim()).filter(Boolean);
  if(!lines.length) return;
  copy.replaceChildren();
  const lead=document.createElement("strong");
  lead.textContent=lines.shift();
  copy.appendChild(lead);
  if(lines.length) copy.appendChild(document.createElement("br"),document.createTextNode(lines.join(" ")));
}

function applyIdentity(data){
  const card=$("#studioApp .profile-card");
  if(!card || !data) return false;
  const display=$(".profile-display-name",card),handle=$(".profile-name-line h1",card),bio=$(".bio",card),meta=$(".meta-row",card);
  const name=clean(data.name)||clean(data.username);
  if(display && name) display.textContent=name;
  if(handle && data.username) handle.textContent="@"+clean(data.username).replace(/^@/,"");
  if(bio && data.bio!=null) bio.textContent=clean(data.bio);
  let flags=$(".profile-representing",card);if(!flags){flags=document.createElement("div");flags.className="profile-representing";bio?.after(flags)}flags.textContent=data.accountVisibility==="private"?"":clean(data.representing);flags.hidden=!flags.textContent;flags.setAttribute("aria-label","Representing "+flags.textContent);
  if(meta && data.location!=null){
    const spot=$("span",meta);
    if(spot) spot.textContent=clean(data.location)?"⌖ "+clean(data.location):"";
    const rail=$(".profile-rail-location",card);
    if(rail) rail.textContent=clean(data.location);
  }
  if(meta && data.website!=null){
    const link=$("a",meta),site=clean(data.website);
    if(link){ link.textContent=site; link.href=site?(/^https?:\/\//.test(site)?site:"https://"+site):"#"; link.classList.toggle("is-empty",!site); }
  }
  const moodCard=$("#weeklyMoodCard",card);
  if(moodCard && data.mood!=null){
    const value=$(".weekly-mood-value",moodCard);
    if(value) value.textContent=clean(data.mood)||"#keepitcute";
    moodCard.dataset.moodPreview=clean(data.mood)?"0":"1";
    if(clean(data.moodStyle)) moodCard.dataset.moodStyle=clean(data.moodStyle);
  }
  if(data.auraText!=null) renderAuraCopy(data.auraText);
  // Preserve only the owner's explicitly public aggregate observations.
  const stats=data.publicStats;
  const cardStats=$(".stats",card);
  if(cardStats){
    // The static shell predates the Likes field. Reuse the shared strip builder
    // so public profiles keep the same rows (and preview-aware values) as Studio.
    try{window.__biglwaSyncProfileMetrics?.()}catch{}
    for(const kind of ['followers','connections','reach','likes']){
      const field=$('[data-profile-stat="'+kind+'"]',cardStats);
      if(!field)continue;
      const value=stats?.[kind];
      const displayed=formatMetric(kind,value);
      const primary=field.querySelector('b,strong');
      if(primary)primary.textContent=displayed;
      else{
        const text=field.firstChild;
        if(text?.nodeType===3)text.textContent=displayed+' ';
      }
      field.dataset.publicAggregate=displayed;
      field.title=stats?.observedAt?'Last published account observation '+stats.observedAt.slice(0,10):'Unavailable until this member publishes verified counts';
    }
  }
  const rank=$(".real-rank strong",card);
  if(rank)rank.textContent=stats?.realRank||'Chopped';
  const photo=data.profilePhotoUrl||'';
  const profileAvatar=$(".profile-avatar",card);
  if(profileAvatar&&/^https:\/\/biglwa-instagram-api\./.test(photo)){
    profileAvatar.style.backgroundImage='url("'+photo+'")';
    profileAvatar.style.backgroundSize='cover';
    const placement=data.profilePhotoPosition||{x:50,y:50};
    const axis=v=>Math.min(100,Math.max(0,Number.isFinite(Number(v))?Number(v):50));
    profileAvatar.style.backgroundPosition=axis(placement.x)+'% '+axis(placement.y)+'%';
  }
  const welcome=$("#studioApp .welcome strong");
  if(welcome && name) welcome.textContent=name.charAt(0).toUpperCase()+name.slice(1);
  const avatar=$("#studioApp .mini-avatar");
  const avatarPhoto=data.avatarUrl||data.profilePhotoUrl||data.profilePhoto?.url||"";
  if(avatar && name){
    // The fallback initial belongs only to a profile without a photo.
    // A late public-profile hydration must not paint a letter over an image.
    if(avatarPhoto)avatar.textContent="";
    else if(!avatar.classList.contains("has-photo"))avatar.textContent=name.charAt(0).toUpperCase();
  }
  /* The top-right chip repeats the viewer's own name, so a previewing visitor sees their
     own account labelled on somebody else's studio. Paint the profile being looked at. */
  showPreviewIdentity({
    name,
    username: data.username,
    avatarUrl: data.avatarUrl || data.profilePhotoUrl || data.profilePhoto?.url || ""
  });
  document.body.classList.add("biglwa-identity-ready");
  return true;
}

/* The public social links, drawn as a row of buttons under the profile details.
 *
 * These are the visitor's way in, so they are the only part of a connection that is ever
 * published: an address on the provider's own site, nothing more. The addresses have
 * already been checked by the reader in firebase-directory.js, so anything reaching here is
 * an https link on a host we recognise, and the markup is built from nodes rather than a
 * string so a value can never turn into markup.
 *
 * The links leave the site, so unlike everything else on a preview they are allowed to open
 * somewhere new. They say so on the label rather than surprising someone with a tab. */
const SOCIAL_ACCENT={
  instagram:"#f36b21",
  tiktok:"#772dcc",
  pinterest:"#e60023",
  x:"#151515",
  snapchat:"#e8c600",
  tumblr:"#213752"
};

function renderSocials(data){
  const card=$("#studioApp .profile-card");
  if(!card||!data) return false;
  // Public Orbit owns the external connection list, not the banner's identity row.
  const old=$(".biglwa-social-row",card);if(old)old.remove();
  const links=Array.isArray(data.socials)?data.socials:[];
  window.__biglwaPublicOrbitLinks=links;
  return !!links.length;
  let row=$(".biglwa-social-row",card);
  /* An empty set clears the row rather than leaving a stale one behind: the same card is
     reused if the viewer navigates from one profile to another. */
  if(!links.length){
    if(row) row.remove();
    return false;
  }
  if(!row){
    row=document.createElement("div");
    row.className="biglwa-social-row";
    row.setAttribute("aria-label","Elsewhere on the web");
    const anchor=$(".meta-row",card)||$(".bio",card);
    if(anchor) anchor.after(row); else card.append(row);
  }
  /* Rebuilt only when the set actually differs, so this does not reset focus every time
     the preview re-asserts itself. */
  const signature=links.map(l=>l.id+":"+l.url).join("|")+":"+clean(data.username);
  if(row.dataset.signature===signature) return true;
  row.dataset.signature=signature;
  row.textContent="";
  for(const link of links){
    const anchor=document.createElement("a");
    anchor.className="biglwa-social";
    anchor.href=link.url;
    anchor.target="_blank";
    anchor.rel="noopener noreferrer";
    anchor.style.setProperty("--accent",SOCIAL_ACCENT[link.id]||"#8a7a6c");
    anchor.dataset.source=link.id;
    const label=document.createElement("span");
    label.className="biglwa-social-label";
    label.textContent=link.label;
    const handle=document.createElement("small");
    handle.textContent=link.handle||link.url.replace(/^https:\/\/www\./,"").replace(/\/$/,"");
    anchor.append(label,handle);
    row.append(anchor);
  }
  return true;
}

function localProfile(){
  let saved=null;
  try{const uid=window.BigLWAAccountStorage?.uid||identity()?.uid; if(uid)saved=JSON.parse(localStorage.getItem("biglwaOwnProfileV1:"+uid)||"null")}catch{}
  saved=saved&&typeof saved==="object"?saved:{};
  /* The signed-in account wins over the device-wide slot, otherwise signing in as one
     member and then another leaves the first member's name on the studio. */
  const live=identity();
  if(live) return { ...saved, username:live.username||"", name:live.name||"", avatarUrl:live.avatarUrl||"" };
  return saved;
}

function snapshotAppearance(){
  if(preview.snapshot)return; // Do not overwrite the owner's original snapshot on late repaint.
  const snap={};
  APPEARANCE_KEYS.forEach(key=>{ try{snap[key]=localStorage.getItem(ownerAppearanceKey(key))}catch{} });
  preview.snapshot=snap;
}

function restoreAppearance(){
  const snap=preview.snapshot;
  if(!snap) return;
  APPEARANCE_KEYS.forEach(key=>{
    try{
      if(snap[key]==null) localStorage.removeItem(ownerAppearanceKey(key));
      else localStorage.setItem(ownerAppearanceKey(key),snap[key]);
    }catch{}
  });
  preview.snapshot=null;
  /* The previewed member's wallpaper is not ours, so drop it before going back. */
  preview.paintedMedia=false;
  window.BIGLWAStudioAppearance?.apply?.();
  window.BIGLWAStudioAppearance?.clearMedia?.();
}

function applyLook(look){
  // A visitor sees only the published palette. Never inherit the device's
  // signed-in owner theme when a public profile has no customized appearance.
  const published=look&&typeof look==='object'?look:{};
  const mirror=published.appearance||{},settings=published.wallpaper||{},media=published.wallpaperMedia||null;
  const appearance={
    color:mirror.widgetColor||'#faf7f1',
    radius:mirror.widgetRadius||16,
    opacity:mirror.widgetOpacity==null?84:mirror.widgetOpacity,
    blur:mirror.widgetBlur==null?18:mirror.widgetBlur,
    finish:mirror.widgetFinish||'classic',depth:mirror.widgetDepth||0,shadowAngle:mirror.widgetShadowAngle??90,
    aura:mirror.auraColor||'#d85f6d'
  };
  const wallpaper={
    fit:settings.fit||'cover',
    position:settings.position||'center',
    blur:settings.blur==null?0:settings.blur,
    overlay:settings.overlay==null?0:settings.overlay
  };
  const scoreApp=document.querySelector('#studioApp');
  if(scoreApp){
    const ink=String(mirror.scoreboardTextColor||'').toLowerCase()==='#ffffff'?'#ffffff':'';
    scoreApp.dataset.scoreboardInkMode=ink==='#ffffff'?'white':'aura';
    scoreApp.dataset.scoreboardView=['compact','hidden'].includes(mirror.scoreboardView)?mirror.scoreboardView:'full';
    scoreApp.style.removeProperty('--biglwa-score-ink');
    const board=scoreApp.querySelector('.biglwa-profile-scoreboard');
    if(board)board.dataset.scoreboardPlate=mirror.scoreboardPlate==='clear'?'clear':'maroon';
  }
  snapshotAppearance();
  // Remove the last browser's media before using the owner's published image.
  if(!media?.url)window.BIGLWAStudioAppearance?.clearMedia?.();
  window.BIGLWAStudioAppearance?.apply?.({appearance,wallpaper,media});
}

/* Owner preview is authorized by the UID on the published profile, not by
   whichever username string happened to hydrate first on this browser. */
function isOwnerPreview(){
  const mine=identity()||window.__biglwaIdentity;
  return PREVIEW_REQUESTED && !!mine?.uid && !!preview.profile?.uid &&
    mine.uid===preview.profile.uid;
}
function synchronizeOwnerPreview(){
  if(!preview.active)return;
  const self=isOwnerPreview();
  const old=document.documentElement.classList.contains('biglwa-owner-self-preview');
  document.documentElement.classList.toggle('biglwa-owner-self-preview',self);
  if(old!==self){
    window.dispatchEvent(new CustomEvent('biglwa:preview-owner-state',{detail:{active:true,owner:self}}));
  }
}
onIdentityChange(()=>synchronizeOwnerPreview());
window.addEventListener('biglwa:session-verified',synchronizeOwnerPreview);

/* ---------- banner ---------- */
const PREVIEW_CSS = `
.biglwa-preview-banner{position:sticky;top:0;left:0;right:0;z-index:100000;display:flex;align-items:center;gap:12px;padding:9px 14px;background:rgba(23,23,23,.96);color:#fbf8f2;font:500 12px/1.3 Inter,ui-sans-serif,system-ui,sans-serif;box-shadow:0 10px 30px rgba(20,14,12,.24);backdrop-filter:blur(6px)}
.biglwa-preview-banner p{margin:0;display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.biglwa-preview-banner strong{font-weight:700;font-size:12px}
.biglwa-preview-banner p span{color:#c9c2ba;font-size:11px}
.biglwa-preview-dot{width:9px;height:9px;border-radius:50%;background:#ef5f78;box-shadow:0 0 0 4px rgba(239,95,120,.22);flex:none}
.biglwa-preview-actions{display:flex;align-items:center;gap:7px;flex:none}
.biglwa-preview-actions button{border:1px solid rgba(251,248,242,.28);border-radius:999px;background:transparent;color:#fbf8f2;padding:6px 12px;font:700 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
.biglwa-preview-actions button:hover{background:rgba(251,248,242,.12)}
.biglwa-preview-actions .biglwa-preview-join{background:#ef5f78;border-color:#ef5f78;color:#fff}
.biglwa-preview-actions .biglwa-preview-join:hover{background:#e04a66}
.biglwa-preview-actions .biglwa-preview-close{border:0;font-size:15px;line-height:1;padding:4px 8px;text-transform:none;letter-spacing:0}
/* The banner is in normal flow, so everything below it already sits lower. Only the
   sticky chrome needs the measured height. */
/* Account for the real sticky header's stronger #studioApp selector.
   The announcement occupies document flow ONCE, rather than sitting over the
   nav or generating an additional artificial padding band. */
/* Real owner chrome is position:fixed and #studioApp reserves its height.
   The banner is in normal flow ABOVE the app; do not change the bar to sticky,
   or both its fixed-header padding and its sticky flow create a blank strip. */
html.biglwa-preview-mode #studioApp{
 padding-top:var(--biglwa-dock-top,64px)!important;
 margin-top:0!important;
}
html.biglwa-preview-mode #studioApp .topbar{
 position:fixed!important;top:var(--biglwa-preview-banner-h,0px)!important;
 left:0!important;right:0!important;margin:0!important;padding-top:0!important;
 box-sizing:border-box!important;overflow:visible!important;
 z-index:160!important
}
html.biglwa-preview-mode #studioApp .page-wallpaper{
 top:0!important;left:0!important;
 min-height:100%!important;
}
html.biglwa-preview-mode #studioApp .main{margin-left:0!important;width:100%!important;min-width:0!important}
@media(max-width:900px){
 html.biglwa-preview-mode #studioApp .page-wallpaper{
  top:0!important
 }
}
html.biglwa-preview-mode .policy-top{top:var(--biglwa-preview-banner-h,0px)!important}
/* An explicitly private member shows only identity/banner, avatar, Aura, music and Guest Check.
   These restrictions complement owner-only Firestore rules; styling alone is not a
   substitute for protecting privately stored documents. */
html.biglwa-preview-mode.biglwa-preview-private #studioApp .masonry,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .sidebar,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .hero-action-bar,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .studio-primary-actions,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .module-workspace,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .profile-card .bio,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .profile-card .meta-row,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .profile-card .biglwa-social-row,
html.biglwa-preview-mode.biglwa-preview-private #studioApp .profile-card #weeklyMoodCard{
  display:none!important;
}
html.biglwa-preview-mode.biglwa-preview-private #studioApp .hero-widget-rail>.hero-widget:not(.aura-card):not(.music-card):not(.guest-check-card){
  display:none!important;
}
html.biglwa-preview-mode.biglwa-preview-private #studioApp .hero-widget-rail{
  display:grid!important;grid-template-columns:minmax(0,1fr)!important;
}
html.biglwa-preview-mode.biglwa-preview-private #studioApp .hero{
  min-height:0!important;
}
/* Visitor view: nothing that implies the visitor owns this studio. */
html.biglwa-preview-mode #studioApp .widget-window-controls,
html.biglwa-preview-mode #studioApp .widget-drag-handle,
html.biglwa-preview-mode #studioApp .minimized-widget-dock,
html.biglwa-preview-mode #studioApp [data-studio-drag-handle],
html.biglwa-preview-mode #studioApp #editProfileBtn,
html.biglwa-preview-mode #studioApp #biglwaOwnerPreviewButton,
html.biglwa-preview-mode #studioApp [data-open-widget-settings],
html.biglwa-preview-mode #studioApp [data-expand-widget],
html.biglwa-preview-mode #studioApp [data-minimize-widget],
html.biglwa-preview-mode #studioApp [data-dock-widget],
html.biglwa-preview-mode #studioApp [data-rearrange-widget],
html.biglwa-preview-mode #studioApp [data-restore-widget],
html.biglwa-preview-mode #studioApp [data-add-shortcut],
html.biglwa-preview-mode #studioApp [data-remove-shortcut],
html.biglwa-preview-mode #studioApp [data-open-guest],
html.biglwa-preview-mode #studioApp .customize-heading button{display:none!important}
/* Public viewing is a read-only portfolio, not the visitor's editable workspace. */
html.biglwa-preview-mode #studioApp .sidebar,
html.biglwa-preview-mode #studioApp .hero-action-bar,
html.biglwa-preview-mode #studioApp #saveSidebarShortcuts,
html.biglwa-preview-mode #studioApp .sidebar-shortcut-save,
html.biglwa-preview-mode #studioApp .sidebar-shortcuts,
html.biglwa-preview-mode #studioApp [data-public-owner-only]{display:none!important}
/* Keep useful visitor shortcuts, not the owner's private editing controls. */
html.biglwa-preview-mode:not(.biglwa-preview-private) #studioApp .hero .mobile-dock.hero-action-bar{
 display:flex!important;flex-wrap:wrap!important;align-items:center!important;
 gap:7px!important;min-height:48px!important;padding:8px 10px!important;
 box-sizing:border-box!important
}
html.biglwa-preview-mode #studioApp .hero .mobile-dock.hero-action-bar > :not(.biglwa-visitor-shortcuts){display:none!important}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts{
 display:flex!important;gap:0!important;align-items:center;justify-content:center!important;
 width:100%;min-width:0
}
html.biglwa-preview-mode #studioApp .hero .mobile-dock.hero-action-bar{
 display:flex!important;justify-content:center!important;align-items:center!important;
 min-height:60px!important;height:60px!important;
 padding:5px 9px!important
}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts button{
 flex:0 0 auto!important;min-width:125px;min-height:43px;cursor:pointer;
 border:1px solid #aa8b8d;border-radius:9px;
 background:#fff8f0;color:#553b46;
 font:700 11px/1.2 system-ui;white-space:nowrap
}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts button:is(:hover,:focus-visible){
 background:#f4d7cc;outline:2px solid #ce6b80;outline-offset:1px
}
html.biglwa-preview-mode #studioApp #connect{display:none!important}
html.biglwa-preview-mode #studioApp .profile-card .biglwa-social-row{display:none!important}
html.biglwa-preview-mode #studioApp .profile-card{overflow:visible!important}
html.biglwa-preview-mode #studioApp .profile-card .profile-copy{min-width:0!important}
html.biglwa-preview-mode #studioApp .real-rank{z-index:1!important}
/* Keep the page heading and avatar away from the preview notice and topbar. */
html.biglwa-preview-mode #studioApp .hero{scroll-margin-top:calc(var(--biglwa-preview-banner-h,54px) + 70px)}
html.biglwa-preview-mode #studioApp .studio-brand-row,
html.biglwa-preview-mode #studioApp .topbar{overflow:visible!important}
html.biglwa-preview-mode #studioApp [data-profile-stat] [data-public-hidden]{display:none!important}
html.biglwa-preview-mode #studioApp #diary .diary-page{position:relative!important;min-height:135px!important}
html.biglwa-preview-mode #studioApp #diary .diary-page img{display:block!important;opacity:1!important;visibility:visible!important}
html.biglwa-preview-mode #studioApp #diary .biglwa-public-journal-initial{
 position:absolute!important;
 inset:auto!important;left:50%!important;top:37%!important;
 transform:translate(-50%,-50%) rotate(-2deg)!important;
 width:64px!important;height:64px!important;max-width:20%!important;
 padding:0!important;margin:0!important;z-index:9;
 display:grid!important;place-items:center!important;
 font:400 clamp(34px,4.4vw,60px)/1 "CS Bergamot Stitched",Georgia,serif;
 color:#171018;text-shadow:0 1px #fff8ef;pointer-events:none
}
html.biglwa-preview-mode #studioApp #boards .pinterest-board-grid,
html.biglwa-preview-mode #studioApp #boards [data-pn-connect],
html.biglwa-preview-mode #studioApp #boards .pn-orbit-connect{display:none!important}
.biglwa-prompt-backdrop{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;padding:20px;background:rgba(28,20,18,.52);backdrop-filter:blur(3px)}
.biglwa-prompt-card{width:min(430px,100%);border-radius:20px;background:#fbf8f2;color:#171717;padding:24px 22px 18px;box-shadow:0 26px 70px rgba(20,14,12,.34);border:1px solid rgba(23,23,23,.08)}
.biglwa-prompt-card h3{margin:0 0 8px;font:700 19px/1.2 "CS Bergamot Stitched",Georgia,serif}
.biglwa-prompt-card p{margin:0 0 16px;font:400 13px/1.55 Inter,ui-sans-serif,system-ui,sans-serif;color:#4c443f}
.biglwa-prompt-handle{font:700 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#a2958c}
.biglwa-prompt-card .biglwa-prompt-handle{display:block;margin-bottom:9px}
.biglwa-prompt-actions{display:flex;flex-wrap:wrap;gap:8px}
.biglwa-prompt-actions button{border-radius:999px;padding:10px 16px;font:700 11px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;border:1px solid rgba(23,23,23,.16);background:transparent;color:#171717}
.biglwa-prompt-actions .biglwa-prompt-join{background:#171717;border-color:#171717;color:#fbf8f2}
.biglwa-prompt-actions .biglwa-prompt-join:hover{background:#ef5f78;border-color:#ef5f78}
.biglwa-prompt-actions .biglwa-prompt-skip{margin-left:auto;border:0;color:#8d837c;text-transform:none;letter-spacing:0}
.biglwa-social-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.biglwa-social{display:inline-flex;flex-direction:column;gap:1px;padding:7px 12px;border-radius:12px;
  text-decoration:none;background:#fffaf3;border:1px solid rgba(80,70,64,.16);
  border-left:3px solid var(--accent,#8a7a6c);
  box-shadow:0 8px 18px -14px var(--accent,#8a7a6c)}
.biglwa-social:hover{background:#fff4e8}
.biglwa-social:focus-visible{outline:3px solid var(--accent,#8a7a6c)}
.biglwa-social-label{font:600 12px/1.3 system-ui;color:#2f2a27}
.biglwa-social small{font:500 11px/1.3 system-ui;color:#8a7a6c;max-width:180px;overflow:hidden;
  text-overflow:ellipsis;white-space:nowrap}
html.biglwa-preview-mode #studioApp .masonry > :is(.card,article,[data-widget-id]):not([data-biglwa-public-visible="1"]){display:none!important}
html.biglwa-preview-mode #studioApp :is(#moduleWorkspace,.module-workspace){display:none!important}
html.biglwa-preview-mode #studioApp .real-rank :is(.rank-label,strong,.rank-next){color:#000!important;opacity:1!important}
`;

function ensureStyles(){
  if($("#biglwaPreviewStyles")) return;
  const style=document.createElement("style");
  style.id="biglwaPreviewStyles";
  style.textContent=PREVIEW_CSS;
  document.head.appendChild(style);
}

function measureBanner(){
  const banner=$("#biglwaPreviewBanner");
  if(!banner) return;
  const height=Math.round(banner.getBoundingClientRect().height);
  document.documentElement.style.setProperty("--biglwa-preview-banner-h",height+"px");
}

function buildBanner(){
  ensureStyles();
  let banner=$("#biglwaPreviewBanner");
  if(banner) banner.remove();
  const handle="@"+(preview.profile?.username||preview.username);
  banner=document.createElement("div");
  banner.id="biglwaPreviewBanner";
  banner.className="biglwa-preview-banner";
  banner.setAttribute("role","status");
  banner.innerHTML='<span class="biglwa-preview-dot" aria-hidden="true"></span>'+
    "<p><strong>Previewing "+handle+"'s studio</strong><span>Look around. Making it yours takes a free BIGLWA account.</span></p>"+
    '<div class="biglwa-preview-actions">'+
      '<button type="button" class="biglwa-preview-join" data-preview-join>Create account</button>'+
      '<button type="button" data-preview-signin>Sign in</button>'+
      '<button type="button" class="biglwa-preview-close" data-preview-leave aria-label="Leave preview">×</button>'+
    '</div>';
  document.body.prepend(banner);
  measureBanner();
  if(window.ResizeObserver){
    preview.bannerObserver?.disconnect();
    preview.bannerObserver=new ResizeObserver(measureBanner);
    preview.bannerObserver.observe(banner);
  }
  if(new URLSearchParams(location.search).has('preview')){
    const close=banner.querySelector('[data-preview-leave]');
    close?.setAttribute('title','Exit owner preview');
  }
  banner.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(!button) return;
    if(button.hasAttribute("data-preview-leave")&&new URLSearchParams(location.search).has('preview')){
      location.assign('/studio');return;
    }
    if(button.hasAttribute("data-preview-join")){ leaveToAuth("create"); return; }
    if(button.hasAttribute("data-preview-signin")){ leaveToAuth("signin"); return; }
    if(button.hasAttribute("data-preview-leave")){ standDown(); history.replaceState({},"","/"); showLoginScreen(); }
  });
}

function removeBanner(){
  preview.bannerObserver?.disconnect();
  preview.bannerObserver=null;
  document.documentElement.style.removeProperty("--biglwa-preview-banner-h");
  $("#biglwaPreviewBanner")?.remove();
}

/* ---------- account prompt ---------- */
function promptCopy(reason){
  const handle="@"+(preview.profile?.username||preview.username);
  return {
    handle:reason,
    body:"You are browsing "+handle+"'s studio as a guest. Create a free account to "+reason.toLowerCase()+" and make the space your own."
  };
}

function openPrompt(reason){
  if(!preview.active || preview.promptOpen) return;
  closePrompt(true);
  preview.lastReason=reason||"";
  preview.promptOpen=true;
  const copy=promptCopy(reason);
  let backdrop=$("#biglwaPrompt");
  if(!backdrop){
    backdrop=document.createElement("div");
    backdrop.id="biglwaPrompt";
    document.body.appendChild(backdrop);
  }
  backdrop.className="biglwa-prompt-backdrop";
  backdrop.innerHTML='<div class="biglwa-prompt-card" role="dialog" aria-modal="true" aria-labelledby="biglwaPromptTitle">'+
    '<span class="biglwa-prompt-handle">'+copy.handle+'</span>'+
    '<h3 id="biglwaPromptTitle">Create an account to continue</h3>'+
    '<p>'+copy.body+'</p>'+
    '<div class="biglwa-prompt-actions">'+
      '<button type="button" class="biglwa-prompt-join" data-prompt-join>Create account</button>'+
      '<button type="button" data-prompt-signin>Sign in</button>'+
      '<button type="button" class="biglwa-prompt-skip" data-prompt-skip>Not now</button>'+
    '</div></div>';
  backdrop.addEventListener("click",event=>{
    if(event.target===backdrop){ closePrompt(); return; }
    const button=event.target.closest("button");
    if(!button) return;
    if(button.hasAttribute("data-prompt-join")) leaveToAuth("create");
    else if(button.hasAttribute("data-prompt-signin")) leaveToAuth("signin");
    else closePrompt();
  });
  $("[data-prompt-join]",backdrop)?.focus();
}

function closePrompt(silent){
  const backdrop=$("#biglwaPrompt");
  if(backdrop) backdrop.remove();
  preview.promptOpen=false;
  if(silent) return;
}

/* ---------- interaction gate ---------- */
function gateReason(target,kind){
  if(!target || !target.closest) return "";
  if(target.closest("#biglwaPreviewBanner,#biglwaPrompt")) return "";
  /* Profile music stays free for guests. Its file pickers are rendered inside the
     profile editor, and the card's play button opens them programmatically. */
  if(target.closest(".music-card,.music-file-actions,#studioTrackInput,#studioCoverInput")) return "";
  /* Published Orbit planets are outbound profile links. Never intercept them
     with a Connect/signup prompt or launch the visitor's own OAuth. */
  if(target.closest('#orbitGrid [data-public-orbit-href]'))return "";
  if(target.closest("[data-orbit-save],[data-orbit-open],[data-orbit-path],[data-orbit-auth],[data-orbit-app],#calOrbit,.module-orbit")) return "connect accounts";
  const app=studioApp();
  if(!app || !app.contains(target)) return "";
  if(target.closest('[data-open],[data-sidebar-route],[data-module-launch],[data-open-module],.hero-action-bar a[href^="#"]'))return 'open this read-only widget';
  const widgetControl=target.closest("[data-expand-widget],[data-open-widget-settings],[data-minimize-widget],[data-dock-widget],[data-rearrange-widget],[data-restore-widget],[data-add-shortcut],[data-remove-shortcut],[data-studio-drag-handle]");
  if(widgetControl) return "enlarge and arrange widgets";
  // The new public Guest Check is read-only for anonymous visitors; its own
  // dialog independently enforces Firebase authentication before adding notes.
  if(target.closest('#studioApp .guest-check-card [data-open-guest],#studioApp .guest-check-card .guest-check-sheet,#studioApp .guest-check-card .biglwa-public-guest-open'))return "";
  if(target.closest("[data-open-guest]")) return "leave a message";
  if(target.closest("#editProfileBtn,[data-profile-editor-tab],[data-profile-editor-pane],.profile-editor")) return "edit profiles";
  const form=target.closest("form");
  if(form){
    if(kind==="focus") return "leave a message";
    return "post in modules";
  }
  if(target.closest("[contenteditable]")) return "edit widgets";
  if(kind==="focus" && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName||"")) return "fill in details";
  return "";
}

function stopEvent(event){
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}

function gateEvent(kind){
  return event=>{
    if(!preview.active || preview.promptOpen) return;
    const reason=gateReason(event.target,kind);
    if(!reason) return;
    stopEvent(event);
    openPrompt(reason);
  };
}

/* Typing into member-only fields, and shortcuts on widget controls, both need an account. */
function gateKeydown(event){
  if(!preview.active) return;
  if(event.key==="Escape"){
    if(preview.promptOpen){ stopEvent(event); closePrompt(); }
    return;
  }
  const typing=event.key.length===1 || event.key==="Backspace" || event.key==="Delete";
  if(!typing) return;
  const field=event.target?.closest?.("#studioApp input,#studioApp textarea,#studioApp select,#studioApp [contenteditable],.music-file-actions");
  const control=event.target?.closest?.("[data-expand-widget],[data-open-widget-settings],[data-minimize-widget],[data-dock-widget],[data-rearrange-widget],[data-restore-widget],[data-add-shortcut],[data-remove-shortcut],[data-studio-drag-handle]");
  const gated=field||control;
  if(!gated) return;
  const reason=gateReason(gated,field?"focus":"key");
  if(!reason) return;
  stopEvent(event);
  openPrompt(reason);
}

function bindGate(){
  unbindGate();
  preview.abort=new AbortController();
  const signal=preview.abort.signal;
  ["click","submit","focusin"].forEach(type=>window.addEventListener(type,gateEvent(type),{capture:true,signal}));
  window.addEventListener("keydown",gateKeydown,{capture:true,signal});
  guardOrbit();
}

/* Orbit holds the member's real connection settings, so it stays shut for guests even
   when a module page calls openModule() from inside its own closure. */
const ORBIT_KEYS = new Set(["orbit","orbits"]);
const ARCHIVE_KEYS = new Set(["archive"]);
function guardOrbit(){
  const open=window.openBIGLWAModule;
  if(typeof open!=="function" || preview.openModule===open) return;
  preview.openModule=open;
  const wrapped=function(key,...rest){
    const name=String(key||"").toLowerCase();
    // Opening another member's Orbit is allowed; profile-module-sharing supplies
    // a read-only list. OAuth, editing and connecting remain blocked by the gate.
    if(preview.active && ORBIT_KEYS.has(name)){
      return open.call(this,key,...rest);
    }
    if(preview.active && !preview.signedIn && ARCHIVE_KEYS.has(name)){
      openPrompt("view this Archive");
      return;
    }
    return open.call(this,key,...rest);
  };
  window.openBIGLWAModule=wrapped;
}

function unbindGate(){
  if(!preview.abort) return;
  preview.abort.abort();
  preview.abort=null;
  if(preview.openModule){
    window.openBIGLWAModule=preview.openModule;
    preview.openModule=null;
  }
}

/* ---------- lifecycle ---------- */
function standDown(){
  if(!preview.active) return;
  preview.active=false;
  window.__biglwaPublicStorageView=false;
  window.__biglwaViewedProfile=null;
  window.dispatchEvent(new CustomEvent('biglwa:public-profile-ended'));
  clearInterval(preview.timer);
  preview.timer=0;
  unbindGate();
  closePrompt(true);
  removeBanner();
  $('#studioApp .biglwa-visitor-shortcuts')?.remove();
  studioApp()?.querySelectorAll('[data-biglwa-public-visible]').forEach(x=>delete x.dataset.biglwaPublicVisible);
  document.documentElement.classList.remove("biglwa-preview-mode","biglwa-preview-private","biglwa-owner-self-preview");
  restoreAppearance();
  clearPreviewIdentity();
  const me=localProfile();
  applyIdentity({
    name:clean(me.name)||"BIGLWA",
    username:clean(me.username),
    bio:clean(me.bio),
    location:clean(me.location),
    website:clean(me.website),
    mood:clean(me.mood),
    moodStyle:clean(me.moodStyle),
    auraText:me.auraText!=null?clean(me.auraText):"Focused\nbut dreaming."
  });
}

function leaveToAuth(mode){
  // Return to the same public profile after signup/sign-in; never persist a
  // new visitor's identity, full map, or someone else's profile content.
  try{
    if(preview.username)sessionStorage.setItem('biglwaPublicProfileReturnV1',JSON.stringify({
      path:'/'+preview.username,createdAt:Date.now()
    }));
  }catch{}
  standDown();
  preview.nextMode=mode;
  history.replaceState({},"","/");
  showLoginScreen();
}
window.addEventListener('biglwa:session-verified',()=>{
  try{
    const raw=sessionStorage.getItem('biglwaPublicProfileReturnV1');if(!raw)return;
    const next=JSON.parse(raw),dest=String(next.path||'');
    if(Date.now()-Number(next.createdAt)>45*60*1000||!/^\/[a-z0-9._-]{5,24}$/.test(dest)){
      sessionStorage.removeItem('biglwaPublicProfileReturnV1');return;
    }
    const current=String(window.__biglwaIdentity?.username||'').toLowerCase();
    if(!window.__biglwaIdentity?.uid||!current)return;
    sessionStorage.removeItem('biglwaPublicProfileReturnV1');
    if(dest.slice(1)!==current&&location.pathname!==dest)location.assign(dest);
  }catch{try{sessionStorage.removeItem('biglwaPublicProfileReturnV1')}catch{}}
});

async function checkSignedIn(){
  if(!preview.active || preview.signedIn || preview.checking) return;
  if(Date.now()-preview.lastCheck<4000) return;
  preview.checking=true;
  preview.lastCheck=Date.now();
  try{
    const profile=await directory()?.loadProfile?.();
    if(profile){
      const sameProfile=clean(profile.profile?.username||profile.username).toLowerCase()===clean(preview.username).toLowerCase();
      preview.signedIn=true;
      if(sameProfile&&!PREVIEW_REQUESTED) standDown();
    }
  }catch{}
  preview.checking=false;
}

/* The live router treats every /name route as the signed-in owner, so label the guest
   affordance correctly while the account gate keeps the action itself closed. */
/* Public shortcut desk: the same rail becomes read-only profile navigation,
   and never leaves a useless translucent empty panel behind. */
function installOwnerPreviewEntry(){
  if(preview.active)return;
  // Preview now belongs in the account dropdown, not beneath Edit Profile.
  const button=null;
  if(!button||$('#biglwaOwnerPreviewButton'))return;
  const mine=clean(identity()?.username||localProfile()?.username).toLowerCase().replace(/^@/,'');
  if(!/^[a-z0-9._-]{5,24}$/.test(mine))return;
  const link=document.createElement('a');
  link.id='biglwaOwnerPreviewButton';
  link.textContent='Preview profile';
  link.href='/'+encodeURIComponent(mine)+'?preview=1';
  link.title='See the read-only public Studio exactly as a visitor sees it';
  link.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:28px;margin:6px 0 0;padding:5px 12px;border:1px solid #ac7781;border-radius:14px;background:#fff8ef;color:#583444;font:700 11px system-ui;text-decoration:none';
  button.insertAdjacentElement('afterend',link);
}
function decorateVisitorShortcuts(){
  const rail=$('#studioApp .hero .mobile-dock.hero-action-bar');
  if(!rail||preview.profile?.accountVisibility==='private')return;
  let nav=$('.biglwa-visitor-shortcuts',rail);
  if(nav)return;
  nav=document.createElement('nav');
  nav.className='biglwa-visitor-shortcuts';
  nav.setAttribute('aria-label','Explore this member’s public BIG LWA Studio');
  const button=document.createElement('button');
  button.type='button';button.textContent='Veve';
  button.setAttribute('aria-label','Explore this member’s public Veve');
  button.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    window.openBIGLWAModule?.('veve');
  });
  nav.append(button);
  rail.append(nav);
}
function decorateArchiveAccess(){
  const app=studioApp();
  if(!app)return;
  const allowed=preview.profile?.accountVisibility!=='private';
  const nodes=app.querySelectorAll('[data-module-launch="archive"],[data-open-module="archive"],[data-widget-route="archive"],#archive');
  nodes.forEach(node=>{
    if(!node.dataset.archiveOriginalDisplay) node.dataset.archiveOriginalDisplay=node.style.display||'';
    node.style.display=allowed?'': 'none';
    node.setAttribute('aria-hidden',allowed?'false':'true');
  });
}

function decorateGuestCard(){
  const card=$("#guestCheckWidget")||$("#studioApp .guest-check-card");
  if(!card) return;
  card.dataset.profileRelationship="visitor";
  const action=$(".visitor-log-actions [data-open-guest=check]",card)||$("[data-open-guest=check]",card);
  if(!action) return;
  if($(".visitor-log-actions",card)) action.textContent="Say you wuz here";
  action.setAttribute("aria-label","Leave a Guest Check entry on this profile");
  action.setAttribute("title","Leave a Guest Check entry on this profile");
}

// Only explicitly shared Studio modules appear on another member's profile.
function syncPublicWidgets(){
  const app=studioApp(),profile=preview.profile;
  if(!preview.active||!app||!profile)return;
  const visible=new Set();
  if(profile.accountVisibility!=='private'){
    if(profile.journalVisibility==='public')visible.add('diary');
    if((profile.socials||[]).some(x=>x?.id==='pinterest'))visible.add('boards');
    if((profile.socials||[]).length)visible.add('orbit');
    if(profile.archiveVisibility==='public')visible.add('archive');
  }
  app.querySelectorAll('.masonry > .card,.masonry > article,.masonry > [data-widget-id]').forEach(node=>{
    const key=String(node.id||node.dataset.widgetId||'').toLowerCase();
    node.dataset.biglwaPublicVisible=visible.has(key)?'1':'0';
  });
}
function enforce(){
  if(!preview.active) return;
  synchronizeOwnerPreview();
  // A saved full-page route may finish restoring after the public profile.
  // It must not hide the permitted public widgets beneath a hidden workspace.
  studioApp()?.querySelector('.main')?.classList.remove('module-view');
  if(!document.getElementById('biglwaPreviewBanner'))buildBanner();
  const app=studioApp();
  if(!app) return;
  const live=pathUsername(location.pathname);
  if(live && live!==preview.username){ standDown(); return; }
  if(!live && location.pathname==="/studio"){
    // The signed-in shell can rewrite the address bar to /studio while this
    // preview is still hydrating. That is not a visitor navigation, so keep the
    // profile (and its preview banner) and restore the public address below.
    preview.lastCheck=0;
    checkSignedIn();
  }
  if(!app.classList.contains("is-active") || loginPage()?.classList.contains("is-active")) showStudioScreen();
  if(location.pathname+location.search!==preview.path) history.replaceState({},"",preview.path);
  if(preview.title && document.title!==preview.title) document.title=preview.title;
  const name=clean(preview.profile?.name)||clean(preview.profile?.username);
  const shown=$("#studioApp .profile-display-name");
  const nameDrift=!!(shown && name && clean(shown.textContent)!==name);
  const lead=clean(preview.profile?.auraText).split(/\n+/)[0]||"Focused";
  const aura=$("#studioApp .aura-card p");
  const auraDrift=!!(aura && clean(aura.textContent).indexOf(lead)!==0);
  const metrics=preview.profile?.publicStats;
  const expected=kind=>formatMetric(kind,metrics?.[kind]);
  const statsDrift=['followers','connections','reach','likes'].some(kind=>{
    const field=$('#studioApp [data-profile-stat="'+kind+'"]');
    if(!field)return true;
    const shown=field.querySelector('b');
    return !!shown&&shown.textContent.trim()!==expected(kind);
  });
  if(nameDrift||auraDrift||statsDrift)applyIdentity(preview.profile);
  renderSocials(preview.profile);
  decorateArchiveAccess();
  decorateGuestCard();
  decorateVisitorShortcuts();
  syncPublicWidgets();
  window.BigLWAProfileRepair?.previewFaces?.(preview.profile);
  window.dispatchEvent(new CustomEvent('biglwa:public-mirror-ready',{detail:{profile:preview.profile}}));
  guardOrbit();
  checkSignedIn();
}

function activate(profile){
  preview.profile=profile;
  window.__biglwaViewedProfile=profile;
  preview.username=profile.username||preview.username;
  preview.path="/"+preview.username+(PREVIEW_REQUESTED?'?preview=1':'');
  preview.title="@"+preview.username+"'s Studio - BIGLWA";
  preview.active=true;
  window.__biglwaPublicStorageView=true;
  document.documentElement.classList.add("biglwa-preview-mode");
  synchronizeOwnerPreview();
  // A saved full-page route may finish restoring after the public profile.
  // It must not hide the permitted public widgets beneath a hidden workspace.
  studioApp()?.querySelector('.main')?.classList.remove('module-view');
  document.documentElement.classList.toggle("biglwa-preview-private",profile.accountVisibility==='private');
  showStudioScreen();
  applyIdentity(profile);
  // Announce the public profile owner, never the viewer's own Firebase UID.
  window.dispatchEvent(new CustomEvent('biglwa:public-profile-ready',{detail:{uid:profile.uid,username:profile.username,profile}}));
  renderSocials(profile);
  applyLook(profile.look);
  window.BigLWAStudioLayout?.applyPublic?.(profile.look?.layout);
  syncPublicWidgets();
  window.BigLWAProfileRepair?.previewFaces?.(preview.profile);
  buildBanner();
  synchronizeOwnerPreview();

  setTimeout(()=>{if(preview.active&&preview.profile===profile){applyLook(profile.look);syncPublicWidgets();}},900);
  bindGate();
  window.addEventListener("pagehide",restoreAppearance,{once:true});
  document.title=preview.title;
  enforce();
  preview.timer=setInterval(enforce,700);
  window.addEventListener("popstate",standDown);
  document.addEventListener("biglwa:user-directory-ready",checkSignedIn);
  setTimeout(checkSignedIn,1200);
}

function noticeMissing(username){
  const message=$("#loginMessage");
  if(message){
    message.textContent="We could not find @"+username+" on BIGLWA. Check the spelling, or make an account and claim it.";
  }
}

document.addEventListener('biglwa:session-verified',()=>setTimeout(installOwnerPreviewEntry,300));
document.addEventListener('biglwa:studio-opened',()=>setTimeout(installOwnerPreviewEntry,150));
document.addEventListener('DOMContentLoaded',()=>setTimeout(installOwnerPreviewEntry,500));
async function boot(){
  const username=pathUsername();
  if(!username) return;
  preview.username=username;
  // A deliberately requested preview gets its top notice immediately, even
  // while the directory and authenticated identity are still initializing.
  if(PREVIEW_REQUESTED)buildBanner();
  const moved=()=>{const live=pathUsername(location.pathname);return !!live && live!==username;};
  const dir=await waitFor(()=>window.BigLWAUserDirectory?.loadPublicProfile?window.BigLWAUserDirectory:null);
  if(!dir || moved()) return;
  let mine=identity()||window.__biglwaIdentity||null;
  if(!mine)try{mine=await Promise.race([dir.loadProfile(),new Promise(resolve=>setTimeout(()=>resolve(null),1500))])}catch{}
  if(mine){
    const mineUsername=clean(mine.profile?.username||mine.username).toLowerCase();
    // The account owner may explicitly request the visitor view. Only ordinary
    // self-navigation bypasses preview; ?preview=1 must activate read-only mode.
    if(mineUsername===username.toLowerCase()&&!PREVIEW_REQUESTED) return;
    /* A signed-in member can still preview a friend's profile. Only the matching
       username is treated as the owner; otherwise keep preview mode active. */
    preview.signedIn=true;
  }
  const profile=await Promise.race([dir.loadPublicProfile(username),new Promise(resolve=>setTimeout(()=>resolve(null),10000))]);
  if(moved()) return;
  if(!profile){
    noticeMissing(username);
    if(PREVIEW_REQUESTED){
      const banner=$('#biglwaPreviewBanner');
      const heading=banner?.querySelector('p strong'),caption=banner?.querySelector('p span');
      if(heading)heading.textContent='Preview unavailable for @'+username;
      if(caption)caption.textContent='The account directory is temporarily unavailable. Your saved cloud media has not been deleted.';
    }
    return;
  }
  const app=await waitFor(()=>studioApp()&&$("#studioApp .profile-card")?studioApp():null);
  if(!app || moved()) return;
  activate(profile);
}

window.BigLWAStudioPreview={
  state:()=>({active:preview.active,username:preview.username,promptOpen:preview.promptOpen,lastReason:preview.lastReason}),
  standDown,
  prompt:reason=>openPrompt(reason||"use the studio")
};

if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
else boot();
