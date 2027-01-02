import { showPreviewIdentity, clearPreviewIdentity } from "./account-chrome.js?v=20261116-journal-cover&assetresume=20261129-2&headerpulse=20261207-1&recapSource=20261208-1&recapDock=20261211-3&greeting=20261215-1";
import { identity, onIdentityChange } from "./account-identity.js";
const PREVIEW_RESERVED = new Set([
"studio","login","privacy","terms","rights","photo-booth","map-app",
"bootstrap-v2","base-v1","index","404","favicon","assets",
"about","affidavit","data-deletion","settings","logout","arcade","archive","tools"
]);
const PREVIEW_PATH = /^\/([a-z0-9._-]{5,24})\/?$/;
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
checking:false,
lastCheck:0,
promptOpen:false,
lastReason:"",
abort:null,
bannerObserver:null,
openModule:null,
wrappedModule:null,
lifecycle:null,
frame:0,
reasons:new Set(),
settleTimers:[],
bannerHeight:0,
lookSignature:"",
mirrorSignature:"",
geometrySignature:"",
widgetSignature:"",
forceWidgetSync:false,
socialsSignature:"",
archiveAllowed:null,
archiveRestore:[],
guestDecorated:false,
guestRestore:null,
skeletonRevealed:false,
skeletonKey:null
};
const $ = (sel,root=document)=>root.querySelector(sel);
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
window.__biglwaIsPublicProfilePath=isPublicProfilePath;
const clean = v=>String(v==null?"":v).trim();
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
  if(bio) bio.textContent=clean(data.bio);
  let flags=$(".profile-representing",card);if(!flags){flags=document.createElement("div");flags.className="profile-representing";bio?.after(flags)}flags.textContent=data.accountVisibility==="private"?"":clean(data.representing);flags.hidden=!flags.textContent;flags.setAttribute("aria-label","Representing "+flags.textContent);
  if(meta){
    const spot=$("span",meta);
    if(spot) spot.textContent=clean(data.location)?"⌖ "+clean(data.location):"";
    const rail=$(".profile-rail-location",card);
    if(rail) rail.textContent=clean(data.location);
  }
  if(meta){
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
  renderAuraCopy(data.auraText);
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
    uid:data.uid,
    name,
    username: data.username,
    avatarUrl: data.avatarUrl || data.profilePhotoUrl || data.profilePhoto?.url || ""
  });
  document.body.classList.add("biglwa-identity-ready");
  return true;
}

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
$(".biglwa-social-row",card)?.remove();
const links=Array.isArray(data.socials)?data.socials:[];
const signature=links.map(l=>[l?.id,l?.url,l?.label,l?.handle].join(":")).join("|")+":"+clean(data.username);
if(signature!==preview.socialsSignature){
preview.socialsSignature=signature;
window.__biglwaPublicOrbitLinks=links;
}
return !!links.length;
}
function localProfile(){
let saved=null;
try{const uid=window.BigLWAAccountStorage?.uid||identity()?.uid; if(uid)saved=JSON.parse(localStorage.getItem("biglwaOwnProfileV1:"+uid)||"null")}catch{}
saved=saved&&typeof saved==="object"?saved:{};
const live=identity();
if(live) return { ...saved, username:live.username||"", name:live.name||"", avatarUrl:live.avatarUrl||"" };
return saved;
}
function snapshotAppearance(){
if(preview.snapshot)return; // Do not overwrite the owner's original snapshot on late repaint.
const snap={};
APPEARANCE_KEYS.forEach(key=>{ try{snap[key]=localStorage.getItem(ownerAppearanceKey(key))}catch{} });
snap.nightMode=document.body.classList.contains('night-mode');preview.snapshot=snap;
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
document.body.classList.toggle('night-mode',!!snap.nightMode);preview.snapshot=null;
preview.lookSignature="";
preview.paintedMedia=false;
window.BIGLWAStudioAppearance?.clearPreviewAppearance?.();
window.BIGLWAStudioAppearance?.apply?.();
window.BIGLWAStudioAppearance?.clearMedia?.();
}
function confirmedOwnerStyle(){
 const remote=window.__biglwaRemoteCustomization;
 return isOwnerPreview()&&remote?.uid===preview.profile?.uid?remote.customization?.appearance:null;
}
function previewStyle(look){
 const mirror=look?.appearance||{};
 const style={color:mirror.widgetColor||'#faf7f1',radius:mirror.widgetRadius??16,opacity:mirror.widgetOpacity??84,blur:mirror.widgetBlur??0,finish:mirror.widgetFinish||'classic',depth:mirror.widgetDepth??0,shadowAngle:mirror.widgetShadowAngle??90,aura:mirror.auraColor||'#d85f6d'};
 // Owner preview may use their own confirmed account style when the public mirror is stale.
 // A visitor never uses their own cache to style another profile.
 if(isOwnerPreview()){
  const uid=preview.profile.uid,remote=window.__biglwaRemoteCustomization;
  let local=null;try{local=JSON.parse(localStorage.getItem('biglwaWidgetStyle:'+uid)||'null')}catch{}
  const saved=remote?.uid===uid?remote.customization?.appearance:null;
  for(const key of Object.keys(style)){if(local?.[key]!=null)style[key]=local[key];if(saved?.[key]!=null)style[key]=saved[key]}
 }
 return style;
}
function applyLook(look){
const published=look&&typeof look==='object'?look:{};
const mirror=published.appearance||{},settings=published.wallpaper||{},media=published.wallpaperMedia||null;
const appearance=previewStyle(published);
const ownStyle=isOwnerPreview()&&window.__biglwaRemoteCustomization?.uid===preview.profile?.uid?window.__biglwaRemoteCustomization.customization?.appearance:null;
// Appearance can hydrate after the profile. Only repaint when the published
// palette, wallpaper or confirmed owner style actually changed.
const signature=JSON.stringify([published,appearance,ownStyle]);
if(signature===preview.lookSignature) return;
preview.lookSignature=signature;
snapshotAppearance();
const theme=ownStyle?.theme||mirror.theme;document.body.classList.toggle('night-mode',theme==='dark');
const wallpaper={zoom:settings.zoom??1,fit:settings.fit||'cover',position:settings.position||'center',blur:settings.blur??0,overlay:settings.overlay??0};
const scoreApp=document.querySelector('#studioApp');
if(scoreApp){
const stitch=ownStyle?.profileBannerStitch??mirror.profileBannerStitch;scoreApp.dataset.profileBannerStitch=['on','off'].includes(stitch)?stitch:'auto';
const ink=String(mirror.scoreboardTextColor||'').toLowerCase()==='#ffffff'?'#ffffff':'';
scoreApp.dataset.scoreboardInkMode=ink==='#ffffff'?'white':'aura';
scoreApp.dataset.scoreboardView=['compact','hidden'].includes(mirror.scoreboardView)?mirror.scoreboardView:'full';
scoreApp.style.removeProperty('--biglwa-score-ink');
const board=scoreApp.querySelector('.biglwa-profile-scoreboard');
if(board)board.dataset.scoreboardPlate=mirror.scoreboardPlate==='clear'?'clear':'maroon';
}
snapshotAppearance();
if(!media?.url)window.BIGLWAStudioAppearance?.clearMedia?.();
window.BIGLWAStudioAppearance?.apply?.({appearance,wallpaper,media});
}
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
window.dispatchEvent(new Event('biglwa:preview-arrangement-mode'));
window.dispatchEvent(new CustomEvent('biglwa:preview-owner-state',{detail:{active:true,owner:self}}));
}
}
// Public positions are independent; Studio still controls membership and docking.
function mergePreviewArrangement(base={},custom={}){
 const removed=new Set([...(base.docked||[]),...(base.redDocked||[])]);
 const members=new Set([...(base.order?.biglwaStudioMasonry||[]),...Object.keys(base.positions||{})]);
 const positions={...base.positions};
 for(const [id,pos] of Object.entries(custom.positions||{})){
  if(removed.has(id)||(members.size&&!members.has(id))||!/^[A-Za-z0-9_-]{1,80}$/.test(id)||!/^\d+:\d+$/.test(String(pos)))continue;
  const [r,col]=String(pos).split(':').map(Number);if(r>=1&&r<=60&&col>=1&&col<=6)positions[id]=pos;
 }
 for(const id of removed)delete positions[id];
 const source=Array.isArray(base.navigation)?base.navigation:[];
 const navigation=Array.isArray(custom.navigation)&&source.length?[...new Set([...custom.navigation.filter(k=>source.includes(k)),...source])]:base.navigation;
 return {...base,positions,docked:[...removed],...(Array.isArray(navigation)?{navigation}:{})};
}
const effectivePublicLayout=()=>{const layout=preview.profile?.look?.layout||{};const mobile=window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches;return mergePreviewArrangement(mobile?(layout.mobile||{...layout,positions:{}}):layout,mobile?{}:preview.profile?.previewArrangement||{});};
const mayArrange=()=>!window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches&&preview.active&&isOwnerPreview()&&preview.profile?.accountVisibility!=='private'&&!document.documentElement.classList.contains('biglwa-preview-owner-guest')&&window.top===window.self;
let arrangementQueue=Promise.resolve();
function saveArrangement(patch){
 if(!mayArrange())return false;
 const profile=preview.profile,uid=profile.uid;
 profile.previewArrangement={...profile.previewArrangement,...patch};
 const status=document.querySelector('#previewArrangementStatus');if(status)status.textContent='Saving preview layout…';
 arrangementQueue=arrangementQueue.catch(()=>{}).then(async()=>{
  if(!preview.active||!isOwnerPreview()||preview.profile?.uid!==uid)return;
  const ok=await window.BigLWAUserDirectory?.savePreviewArrangement?.(uid,patch);
  if(preview.profile?.uid!==uid)return;
  if(status?.isConnected)status.textContent=ok?'Preview layout saved':'Preview layout not saved · retry by moving again';
 });
 return true;
}
window.BigLWAPreviewArrangement={mayArrange,save:saveArrangement,active:()=>preview.active&&!!preview.profile?.previewArrangement?.positions};
function ownerSelfLayout(){
if(!isOwnerPreview())return null;
const local=window.BigLWAStudioLayout?.ownerSnapshot?.()??window.BigLWAStudioLayout?.snapshot?.();
const remoteSource=window.__biglwaRemoteCustomization;
const remoteLayout=remoteSource?.uid===preview.profile?.uid?remoteSource.customization?.layout:null;
const remote=window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches?(remoteLayout?.mobile||null):remoteLayout;
const usable=value=>!!value&&typeof value==='object'&&((Array.isArray(value.navigation)&&value.navigation.length>0)||(Array.isArray(value.widgetFolders)&&value.widgetFolders.length>0));
if(usable(local)&&usable(remote))return Number(local.updatedAtMs||0)>=Number(remote.updatedAtMs||0)?local:remote;
if(usable(local))return local;
if(usable(remote))return remote;
return local&&typeof local==='object'?local:(remote&&typeof remote==='object'?remote:null);
}
let publishedOwnerLayout='';
function publishOwnerLayout(){
if(!isOwnerPreview()||window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches)return;
const layout=ownerSelfLayout();if(!layout)return;
const signature=JSON.stringify([layout.navigation||[],layout.widgetFolders||[],layout.shortcutFolders||[],layout.folderStyles||{},layout.order||{},layout.positions||{},layout.docked||[],layout.redDocked||[],layout.collapsed||[]]);
if(signature===publishedOwnerLayout)return;
publishedOwnerLayout=signature;
Promise.resolve(window.BigLWAUserDirectory?.refreshPublicLayout?.(layout)).then(ok=>{if(!ok)publishedOwnerLayout='';}).catch(()=>{publishedOwnerLayout='';});
}
function syncOwnerLayout(profile){
if(!profile)return null;
const layout=ownerSelfLayout();if(!layout)return null;
if(!profile.look||typeof profile.look!=='object')profile.look={};
const mobile=window.matchMedia?.('(max-width:900px), (pointer:coarse)').matches;
profile.look.layout=mobile?{...(profile.look.layout||{}),mobile:layout}:{...(profile.look.layout||{}),...layout};
return profile.look.layout;
}

onIdentityChange(()=>{preview.signedIn=!!identity()?.uid;synchronizeOwnerPreview();syncPreviewBannerMember();});
window.addEventListener('biglwa:session-verified',synchronizeOwnerPreview);
const PREVIEW_CSS = `
.biglwa-preview-banner{position:sticky;top:0;left:0;right:0;z-index:100000;display:flex;align-items:center;gap:12px;padding:9px 14px;background:rgba(23,23,23,.96);color:#fbf8f2;font:500 12px/1.3 Inter,ui-sans-serif,system-ui,sans-serif;box-shadow:0 10px 30px rgba(20,14,12,.24);backdrop-filter:blur(6px)}
.biglwa-preview-banner p{margin:0;display:flex;flex-direction:row;align-items:center;gap:10px;min-width:0;flex:1;flex-wrap:wrap}.biglwa-preview-banner p strong{order:1;white-space:nowrap}.biglwa-preview-banner p [data-preview-guest]{order:0}.biglwa-preview-banner p [data-preview-owner-note],.biglwa-preview-banner p #previewArrangementStatus{order:2}@media(max-width:650px){.biglwa-preview-banner{gap:6px;padding:6px 8px}.biglwa-preview-banner p{gap:3px 7px}.biglwa-preview-banner p span{font-size:9px}.biglwa-preview-banner p strong{font-size:10px}.biglwa-preview-banner .biglwa-preview-actions{gap:4px}.biglwa-preview-banner .biglwa-preview-actions button{padding:5px 7px;font-size:9px}}
.biglwa-preview-banner strong{font-weight:700;font-size:12px}
.biglwa-preview-banner [hidden]{display:none!important}
.biglwa-preview-banner p span{color:#c9c2ba;font-size:11px}
.biglwa-preview-dot{width:9px;height:9px;border-radius:50%;background:#ef5f78;box-shadow:0 0 0 4px rgba(239,95,120,.22);flex:none}
.biglwa-preview-actions{display:flex;align-items:center;gap:7px;flex:none}
.biglwa-preview-actions button{border:1px solid rgba(251,248,242,.28);border-radius:999px;background:transparent;color:#fbf8f2;padding:6px 12px;font:700 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
.biglwa-preview-actions button:hover{background:rgba(251,248,242,.12)}
.biglwa-preview-actions .biglwa-preview-join{background:#ef5f78;border-color:#ef5f78;color:#fff}
.biglwa-preview-actions .biglwa-preview-join:hover{background:#e04a66}
.biglwa-preview-actions .biglwa-preview-close{border:0;font-size:15px;line-height:1;padding:4px 8px;text-transform:none;letter-spacing:0}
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
html.biglwa-preview-mode #studioApp .sidebar,
html.biglwa-preview-mode #studioApp .hero-action-bar,
html.biglwa-preview-mode #studioApp #saveSidebarShortcuts,
html.biglwa-preview-mode #studioApp .sidebar-shortcut-save,
html.biglwa-preview-mode #studioApp .sidebar-shortcuts,
html.biglwa-preview-mode #studioApp [data-public-owner-only]{display:none!important}
html.biglwa-preview-mode:not(.biglwa-preview-private) #studioApp .hero .mobile-dock.hero-action-bar{
 display:flex!important;flex-wrap:wrap!important;align-items:center!important;
 gap:7px!important;min-height:48px!important;padding:8px 10px!important;
 box-sizing:border-box!important
}
html.biglwa-preview-mode #studioApp .hero .mobile-dock.hero-action-bar > :not(.biglwa-visitor-shortcuts){display:none!important}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts{
 display:grid!important;grid-template-columns:repeat(var(--preview-shortcut-count,9),minmax(0,1fr));gap:4px!important;align-items:center;
 width:100%;min-width:0;overflow-x:auto;scrollbar-width:none
}
html.biglwa-preview-mode #studioApp .hero .mobile-dock.hero-action-bar{
 display:flex!important;justify-content:center!important;align-items:center!important;
 min-height:60px!important;height:60px!important;
 padding:5px 9px!important
}
html.biglwa-preview-mode body #studioApp#studioApp .hero .biglwa-visitor-shortcuts button{
 box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:2px!important;
 min-width:0!important;width:100%!important;height:44px!important;min-height:0!important;padding:3px 5px!important;cursor:pointer;
 border:0!important;border-radius:9px!important;background:transparent!important;box-shadow:none!important;color:inherit!important;
 font:500 10px/1.15 system-ui!important;white-space:nowrap;overflow:hidden
}
html.biglwa-preview-mode body #studioApp#studioApp .hero .biglwa-visitor-shortcuts .studio-veve-launcher{
 background:rgb(var(--aura-rgb,216,95,109))!important;color:#fff!important
}
@media(max-width:580px){html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts{grid-template-columns:repeat(var(--preview-shortcut-count,9),minmax(44px,1fr))}}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts .hero-shortcut-icon{width:20px;height:20px;display:grid;place-items:center;flex:none}
html.biglwa-preview-mode #studioApp .biglwa-visitor-shortcuts .hero-shortcut-icon :is(img,svg){max-width:20px;max-height:20px}
html.biglwa-preview-mode body #studioApp#studioApp .hero .biglwa-visitor-shortcuts button:not(.studio-veve-launcher):is(:hover,:focus-visible){
 background:#ffffff18!important;outline:1px solid currentColor;outline-offset:-2px
}
html.biglwa-preview-mode.biglwa-owner-self-preview:not(.biglwa-preview-owner-guest):not(.biglwa-preview-private) body #studioApp#studioApp .masonry [data-studio-drag-handle]{display:grid!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;z-index:8;cursor:grab;touch-action:none}
html.biglwa-preview-mode.biglwa-owner-self-preview:not(.biglwa-preview-owner-guest) #studioApp .biglwa-visitor-shortcuts button:not(.studio-veve-launcher){cursor:grab;touch-action:none}
#studioApp .preview-neck-dragging{opacity:.55!important}
#studioApp .preview-neck-target{outline:2px dashed currentColor!important;outline-offset:-2px}
html.biglwa-preview-mode body #studioApp#studioApp .masonry>.widget-is-docked{display:none!important}
html.biglwa-preview-mode #studioApp #connect{display:none!important}
html.biglwa-preview-mode #studioApp .profile-card .biglwa-social-row{display:none!important}
html.biglwa-preview-mode #studioApp .profile-card{overflow:visible!important}
html.biglwa-preview-mode #studioApp .profile-card .profile-copy{min-width:0!important}
html.biglwa-preview-mode #studioApp .real-rank{z-index:1!important}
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
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .masonry > .manifesto-card,html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp #biglwaSkeletonHub{display:none!important;visibility:hidden!important;pointer-events:none!important}
/* The Skeleton Key hub lives inside the pink manifesto card. Keep the existing
   read-only hub visible in public preview without exposing owner settings. */
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .masonry > .manifesto-card[data-biglwa-public-visible="1"]{display:block!important;visibility:visible!important;pointer-events:auto!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp #biglwaSkeletonHub{display:grid!important;visibility:visible!important;pointer-events:auto!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .masonry > .manifesto-card[data-biglwa-public-visible="1"]{width:100%!important;min-height:230px!important;max-height:none!important;overflow:visible!important;position:relative!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .masonry > .manifesto-card[data-biglwa-public-visible="1"] > :not(.biglwa-skeleton-hub):not(.skeleton-pin-marker){display:none!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .manifesto-card[data-biglwa-public-visible="1"] .biglwa-skeleton-hub[hidden]{display:grid!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp #biglwaSkeletonHub.biglwa-skeleton-hub :is(.biglwa-tour-actions,.skeleton-quick-actions,.skeleton-settings,.skeleton-analytics-details,.skeleton-body-legend,.skeleton-body-setting,.skeleton-hint-setting,.lwa-ui-options,.skeleton-public-record){display:none!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp#studioApp #biglwaSkeletonHub#biglwaSkeletonHub > .skeleton-quick-actions{display:none!important}
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp .manifesto-card[data-biglwa-public-visible="1"] .skeleton-symbol-details[hidden]{display:block!important}
/* Keep the saved 206px upper-row height in preview despite the newer stereo cabinet clearance. */
html.biglwa-preview-mode body #studioApp#studioApp#studioApp#studioApp#studioApp#studioApp .music-card.stereo-music-widget{--stereo-top-clearance:0px!important;margin-top:0!important;height:var(--studio-upper-card-height,206px)!important;min-height:var(--studio-upper-card-height,206px)!important;max-height:var(--studio-upper-card-height,206px)!important}
/* veve.css forces its launcher on with two IDs; matching specificity here leaves
   the visitor shortcut as the only Veve control in a public preview. */
html.biglwa-preview-mode #studioApp #mobileCreate.studio-veve-launcher{display:none!important}
html.biglwa-preview-mode #studioApp :is(#moduleWorkspace,.module-workspace){display:none!important}
html.biglwa-preview-mode #studioApp .real-rank :is(.rank-label,strong,.rank-next){color:var(--widget-ink,#272321)!important;opacity:1!important}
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
if(height===preview.bannerHeight) return;
preview.bannerHeight=height;
document.documentElement.style.setProperty("--biglwa-preview-banner-h",height+"px");
}
function syncPreviewBannerMember(){
 const banner=$("#biglwaPreviewBanner");if(!banner)return;
 const member=!!identity()?.uid||preview.signedIn;
 banner.dataset.viewerMember=String(member);
 for(const el of banner.querySelectorAll('[data-preview-guest]'))el.hidden=member;
 const own=isOwnerPreview();const toggle=banner.querySelector('[data-preview-owner-toggle]');if(toggle){toggle.hidden=!own;const guest=document.documentElement.classList.contains('biglwa-preview-owner-guest');toggle.textContent=guest?'Edit visibility':'View as guest';toggle.setAttribute('aria-pressed',String(guest));}
 const status=banner.querySelector('#previewArrangementStatus');if(status)status.hidden=!own||document.documentElement.classList.contains('biglwa-preview-owner-guest');
 const note=banner.querySelector('[data-preview-owner-note]');if(note){note.hidden=!own;note.textContent=document.documentElement.classList.contains('biglwa-preview-owner-guest')?'Guest view · your editing controls are hidden.':'Owner preview · drag widgets or Neck shortcuts to arrange this public page.';}
 measureBanner();
}
function buildBanner(){
ensureStyles();
const handle="@"+(preview.profile?.username||preview.username);
let banner=$("#biglwaPreviewBanner");
if(banner){
const heading=$("p strong",banner);
const text="Previewing "+handle+"'s studio";
if(heading&&heading.textContent!==text)heading.textContent=text;
measureBanner();
syncPreviewBannerMember();
return;
}
banner=document.createElement("div");
banner.id="biglwaPreviewBanner";
banner.className="biglwa-preview-banner";
banner.setAttribute("role","status");
banner.innerHTML='<span class="biglwa-preview-dot" aria-hidden="true"></span>'+
"<p><strong>Previewing "+handle+"'s studio</strong><span data-preview-guest>Look around. Making it yours takes a free BIGLWA account.</span><span data-preview-owner-note hidden></span><span id='previewArrangementStatus' hidden role='status'></span></p>"+
'<div class="biglwa-preview-actions">'+
'<button type="button" data-preview-owner-toggle hidden>View as guest</button>'+
'<button type="button" class="biglwa-preview-join" data-preview-join data-preview-guest>Create account</button>'+
'<button type="button" data-preview-signin data-preview-guest>Sign in</button>'+
'<button type="button" class="biglwa-preview-close" data-preview-leave aria-label="Leave preview">×</button>'+
'</div>';
document.body.prepend(banner);
syncPreviewBannerMember();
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
if(button.hasAttribute('data-preview-owner-toggle')&&isOwnerPreview()){document.documentElement.classList.toggle('biglwa-preview-owner-guest');syncPreviewBannerMember();window.BigLWAProfileRepair?.paintOwnerPreviewControls?.();window.dispatchEvent(new Event('biglwa:preview-arrangement-mode'));return;}
if(button.hasAttribute("data-preview-leave")&&(!!identity()?.uid||preview.signedIn||new URLSearchParams(location.search).has('preview'))){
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
preview.bannerHeight=0;
document.documentElement.style.removeProperty("--biglwa-preview-banner-h");
$("#biglwaPreviewBanner")?.remove();
}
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
function gateReason(target,kind){
if(!target || !target.closest) return "";
if(target.closest("#biglwaPreviewBanner,#biglwaPrompt,#widgetAudienceDialog,#previewVisibilityList,.preview-owner-audience")) return "";
if(mayArrange()&&target.closest('#studioApp .masonry [data-studio-drag-handle]'))return '';
if(target.closest(".music-card,.music-file-actions,#studioTrackInput,#studioCoverInput")) return "";
if(target.closest('#orbitGrid [data-public-orbit-href]'))return "";
if(target.closest("[data-orbit-save],[data-orbit-open],[data-orbit-path],[data-orbit-auth],[data-orbit-app],#calOrbit,.module-orbit")) return "connect accounts";
const app=studioApp();
if(!app || !app.contains(target)) return "";
if(target.closest('[data-open],[data-sidebar-route],[data-module-launch],[data-open-module],.hero-action-bar a[href^="#"]'))return 'open this read-only widget';
const widgetControl=target.closest("[data-expand-widget],[data-open-widget-settings],[data-minimize-widget],[data-dock-widget],[data-rearrange-widget],[data-restore-widget],[data-add-shortcut],[data-remove-shortcut],[data-studio-drag-handle]");
if(widgetControl) return "enlarge and arrange widgets";
if(target.closest('#studioApp .guest-check-card,#studioApp #guestCheckWidget .biglwa-guest-v2-preview'))return "";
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
const ORBIT_KEYS = new Set(["orbit","orbits"]);
const ARCHIVE_KEYS = new Set(["archive"]);
function guardOrbit(){
const open=window.openBIGLWAModule;
if(typeof open!=="function" || preview.wrappedModule===open) return;
preview.openModule=open;
const wrapped=function(key,...rest){
const name=String(key||"").toLowerCase();
if(preview.active && ORBIT_KEYS.has(name)){
return open.call(this,key,...rest);
}
if(preview.active && !preview.signedIn && ARCHIVE_KEYS.has(name)){
openPrompt("view this Archive");
return;
}
return open.call(this,key,...rest);
};
preview.wrappedModule=wrapped;
window.openBIGLWAModule=wrapped;
}
function unbindGate(){
if(!preview.abort) return;
preview.abort.abort();
preview.abort=null;
if(preview.openModule){
window.openBIGLWAModule=preview.openModule;
preview.openModule=null;
preview.wrappedModule=null;
}
}
function standDown(){
if(!preview.active) return;
preview.active=false;
cancelScheduled();
unbindLifecycle();
window.__biglwaPublicStorageView=false;
window.__biglwaViewedProfile=null;$('#biglwaVisitorAdd')?.remove();$('#biglwaVisitorAddStatus')?.remove();
window.dispatchEvent(new CustomEvent('biglwa:public-profile-ended'));
unbindGate();
closePrompt(true);
removeBanner();
$('#studioApp .biglwa-visitor-shortcuts')?.remove();
studioApp()?.querySelectorAll('[data-biglwa-public-visible]').forEach(x=>{delete x.dataset.biglwaPublicVisible;if(x.matches('.manifesto-card')){x.hidden=false;x.inert=false;}});
restoreSkeletonKey();
restoreArchiveAccess();
restoreGuestCard();
document.documentElement.classList.remove("biglwa-preview-mode","biglwa-preview-private","biglwa-owner-self-preview","biglwa-preview-owner-guest");
restoreAppearance();
clearPreviewIdentity();
preview.socialsSignature="";
preview.widgetSignature="";
preview.mirrorSignature="";
preview.geometrySignature="";
preview.lookSignature="";
preview.signedIn=false;
preview.checking=false;
preview.lastCheck=0;
window.BigLWAUpperWidgets?.refresh?.();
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
preview.profile=null;
}
function leaveToAuth(mode){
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
if(profile&&preview.active){
const sameProfile=clean(profile.profile?.username||profile.username).toLowerCase()===clean(preview.username).toLowerCase();
preview.signedIn=true;syncPreviewBannerMember();paintVisitorAdd();
if(sameProfile&&!PREVIEW_REQUESTED) standDown();
}
}catch{}
preview.checking=false;
}
function installOwnerPreviewEntry(){
if(preview.active)return;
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
if(!nav){nav=document.createElement('nav');nav.className='biglwa-visitor-shortcuts';nav.setAttribute('aria-label','Explore this member’s public BIG LWA Studio');rail.append(nav);}
const labels={studio:'Studio',home:'Studio',politc:'Politique',politic:'Politique',tools:"L’wazi",calendar:'Calendar',map:'Map',projects:'Projects',diary:'Journal',notes:'Sqwidz',feed:'MyFeed',archive:'Archive',boards:'Boards',library:'Library',games:'Games',music:'Tunes',aura:'Aura',avatar:'Avatar',camera:'Booth',stream:'Stream',orbit:'Orbit',closet:'Shop',trophies:'Trophies',room:'Lounge',veve:'Veve'};
const layout=effectivePublicLayout();
const saved=Array.isArray(layout.navigation)?layout.navigation:[];
let keys=saved.filter(key=>Object.hasOwn(labels,key)&&key!=='veve').slice(0,8);
if(!keys.length){
const order=Array.isArray(layout.order?.biglwaStudioMasonry)?layout.order.biglwaStudioMasonry:[];
const cards=[...document.querySelectorAll('#studioApp .masonry > [data-widget-id]')].map(node=>node.dataset.widgetId||node.id);
const derived=[...order,...cards].filter(key=>Object.hasOwn(labels,key)&&key!=='veve');
keys=[...new Set(derived)].slice(0,8);
}
if(!keys.length)keys=['politc','tools','calendar','map','projects','diary','notes','feed'];
const groups=Array.isArray(layout.shortcutFolders)?layout.shortcutFolders:[],styles=layout.folderStyles||{};
const signature=JSON.stringify([keys,groups,styles]);if(nav.dataset.routes===signature)return;
nav.dataset.routes=signature;nav.replaceChildren();
function makeShortcut(key){
 const button=document.createElement('button');button.type='button';button.dataset.visitorRoute=key;button.dataset.shortcutRoute=key;if(key==='veve')button.classList.add('studio-veve-launcher');
 const symbol=(key==='studio'||key==='home')?'<img src="/assets/studio-tipi-symbol.svg?v=20261026-1" alt="">':window.BigLWAWidgetSymbols?.markup?.(key);if(symbol){const mark=document.createElement('span');mark.className='hero-shortcut-icon';mark.setAttribute('aria-hidden','true');mark.innerHTML=symbol;button.append(mark);}
 const label=document.createElement('span');label.className='hero-shortcut-label';label.textContent=key==='veve'?'veve':labels[key];button.append(label);
 button.setAttribute('aria-label','Explore '+labels[key]);
 button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(key==='veve'){window.openBIGLWAModule?.('veve');return;}if(key==='studio'||key==='home'){window.scrollTo({top:0,behavior:'smooth'});return;}const card=$('#studioApp [data-widget-route="'+key+'"]')||$('#studioApp #'+key);if(card){card.scrollIntoView({block:'center',behavior:'smooth'});return;}openPrompt('open this read-only widget');});
 return button;
}
const used=new Set(),items=[];
for(const key of keys){
 if(used.has(key))continue;
 const group=groups.find(g=>g.includes(key))?.filter(k=>keys.includes(k));
 if(!group||group.length<2){items.push(makeShortcut(key));continue}
 group.forEach(k=>used.add(k));const style=styles[group[0]]||{},name=style.name||group.map(k=>labels[k]).slice(0,2).join(' + ');
 const b=document.createElement('button');b.type='button';b.className='sv-shortcut';b.dataset.visitorFolder='1';b.dataset.previewFolderMembers=JSON.stringify(group);b.setAttribute('aria-label','Open folder '+name);
 const icon=window.BigLWAViews?.folder?.(style.color);if(icon)b.append(icon);const label=document.createElement('span');label.textContent=name;b.append(label);
 b.onclick=()=>{const dialog=document.createElement('dialog');dialog.className='sv-dialog sv-contents';dialog.setAttribute('aria-label',name);const title=document.createElement('h3');title.textContent=name;const list=document.createElement('div');list.className='sv-list';for(const k of group){const item=makeShortcut(k);item.addEventListener('click',()=>dialog.close(),true);list.append(item)}const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();dialog.append(title,list,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();};
 items.push(b);
}
items.splice(Math.ceil(items.length/2),0,makeShortcut('veve'));nav.append(...items);nav.style.setProperty('--preview-shortcut-count',String(items.length));
bindPreviewNeckDrag(nav);
}
function bindPreviewNeckDrag(nav){
 if(nav.dataset.previewDragBound)return;nav.dataset.previewDragBound='1';
 let drag=null,swallow=false;
 const eligible=b=>b&&b.parentElement===nav&&b.dataset.visitorRoute!=='veve';
 const keyList=b=>b.dataset.previewFolderMembers?JSON.parse(b.dataset.previewFolderMembers):[b.dataset.visitorRoute];
 nav.addEventListener('pointerdown',e=>{
  if(!mayArrange()||e.button!==0)return;const b=e.target.closest('button');if(!eligible(b))return;
  drag={b,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:null};try{b.setPointerCapture(e.pointerId)}catch{}
 });
 nav.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
  drag.moved=true;e.preventDefault();drag.b.classList.add('preview-neck-dragging');
  const target=[...nav.children].filter(eligible).filter(b=>b!==drag.b).find(b=>{const r=b.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
  drag.target?.classList.remove('preview-neck-target');drag.target=target||null;target?.classList.add('preview-neck-target');
 });
 function finish(e,cancel){
  if(!drag||e.pointerId!==drag.id)return;const a=drag;drag=null;a.b.classList.remove('preview-neck-dragging');a.target?.classList.remove('preview-neck-target');
  if(!a.moved)return;swallow=true;setTimeout(()=>swallow=false,350);
  if(cancel||!mayArrange()||!a.target)return;
  const items=[...nav.children].filter(eligible),from=items.indexOf(a.b),to=items.indexOf(a.target);if(from<0||to<0)return;
  items.splice(from,1);items.splice(to,0,a.b);
  if(saveArrangement({navigation:items.flatMap(keyList).filter(Boolean)})){delete nav.dataset.routes;decorateVisitorShortcuts();}
 }
 nav.addEventListener('pointerup',e=>finish(e,false));nav.addEventListener('pointercancel',e=>finish(e,true));
 nav.addEventListener('click',e=>{if(swallow){e.preventDefault();e.stopImmediatePropagation();swallow=false;}},true);
}
/* The hero action rail can be rebuilt after the preview settles. Watch only the
   Studio workspace and re-run the idempotent decoration when that rail returns;
   no timer reads layout while the preview is idle. */
function watchVisitorShortcutRail(){
preview.railObserver?.disconnect();
const app=studioApp();
if(!app)return;
const observer=new MutationObserver(()=>{
const rail=$('#studioApp .hero .mobile-dock.hero-action-bar');
if(rail&&!$('.biglwa-visitor-shortcuts',rail))scheduleEnforce('rail');
});
observer.observe(app,{childList:true,subtree:true});
preview.railObserver=observer;
}
function publicVisibilityKeys(){
const profile=preview.profile;
const visible=new Set(['skeleton']);
if(profile?.accountVisibility!=='private'){
if(profile.journalVisibility==='public')visible.add('diary');
if(profile.widgetAudience?.feed==='everyone')visible.add('feed');
if((profile.socials||[]).some(x=>x?.id==='pinterest'))visible.add('boards');
if((profile.socials||[]).length)visible.add('orbit');
if(profile.archiveVisibility==='public')visible.add('archive');
}
return visible;
}
const publicWidgetNodes=()=>{
const app=studioApp();
return app?[...app.querySelectorAll('.masonry > .card,.masonry > article,.masonry > [data-widget-id]')]:[];
};
function profileMirrorSignature(){
const p=preview.profile||{};
const socials=Array.isArray(p.socials)?p.socials.map(x=>[x?.id,x?.url,x?.label,x?.handle].join(':')).join('|'):'';
const look=p.look||{};
return JSON.stringify([
p.uid,p.username,p.name,p.auraText,p.accountVisibility,p.journalVisibility,p.archiveVisibility,
socials,p.publicStats||{},p.widgetAudience||{},
look.layout?JSON.stringify(look.layout):'',look.wallpaperMedia?.url||look.media?.url||'',
isOwnerPreview()?JSON.stringify(p.previewArrangement||{}):''
]);
}
function geometrySignature(){
return JSON.stringify([
window.innerWidth,preview.bannerHeight,window.BigLWAUpperWidgets?.status?.()||null,
[...publicVisibilityKeys()].sort()
]);
}
/* Replaced the old 700ms watchdog: preview work is coalesced into one frame and
   runs only after a real state, route, visibility or viewport change. */
function scheduleEnforce(reason="refresh"){
if(!preview.active)return;
preview.reasons.add(reason);
if(preview.frame)return;
preview.frame=requestAnimationFrame(()=>{
preview.frame=0;
if(!preview.active)return;
const reasons=[...preview.reasons];
preview.reasons.clear();
enforce(reasons);
});
}
function cancelScheduled(){
if(preview.frame)cancelAnimationFrame(preview.frame);
preview.frame=0;
preview.reasons.clear();
preview.settleTimers.forEach(timer=>clearTimeout(timer));
preview.settleTimers=[];
}
function bindLifecycle(){
unbindLifecycle();
preview.lifecycle=new AbortController();
const {signal}=preview.lifecycle;
window.addEventListener('resize',()=>scheduleEnforce('geometry'),{passive:true,signal});
window.addEventListener('orientationchange',()=>scheduleEnforce('geometry'),{passive:true,signal});
window.addEventListener('hashchange',()=>scheduleEnforce('route'),{signal});
window.addEventListener('popstate',standDown,{signal});
document.addEventListener('visibilitychange',()=>{
if(document.hidden)return;
measureBanner();checkSignedIn();scheduleEnforce('visible');
},{signal});
window.addEventListener('biglwa:studio-opened',()=>scheduleEnforce('studio'),{signal});
window.addEventListener('biglwa:studio-upper-state',()=>scheduleEnforce('geometry'),{signal});
window.addEventListener('biglwa:user-directory-ready',checkSignedIn,{signal});
document.addEventListener('biglwa:module-open',()=>scheduleEnforce('module'),{signal});
document.addEventListener('biglwa:module-close',()=>scheduleEnforce('module'),{signal});
document.addEventListener('biglwa:skeleton-layout-changed',()=>scheduleEnforce('geometry'),{signal});
window.addEventListener('pagehide',restoreAppearance,{once:true,signal});
watchVisitorShortcutRail();
}
function unbindLifecycle(){
preview.lifecycle?.abort();
preview.lifecycle=null;
preview.railObserver?.disconnect();
preview.railObserver=null;
}
function restoreArchiveAccess(){
preview.archiveRestore.forEach(({node,display,aria})=>{
if(!node)return;
node.style.display=display;
if(aria==null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',aria);
});
preview.archiveRestore=[];
preview.archiveAllowed=null;
}
function restoreGuestCard(){
const saved=preview.guestRestore;
if(!saved)return;
const action=$("[data-open-guest=check]",saved.card);
if(action){
if(saved.text!=null)action.textContent=saved.text;
if(saved.aria==null)action.removeAttribute('aria-label');else action.setAttribute('aria-label',saved.aria);
if(saved.title==null)action.removeAttribute('title');else action.setAttribute('title',saved.title);
}
if(saved.card){
if(saved.relationship==null)delete saved.card.dataset.profileRelationship;
else saved.card.dataset.profileRelationship=saved.relationship;
}
preview.guestRestore=null;
preview.guestDecorated=false;
}
/* Skeleton Key is a read-only symbol guide in public preview. It lives in the
   manifesto card, so preserve that card's original owner state for standDown(). */
function snapshotSkeletonKey(){
if(preview.skeletonKey)return;
const card=$('#studioApp .manifesto-card');if(!card)return;
const hub=$('#biglwaSkeletonHub',card),symbols=hub?$('.skeleton-symbol-details',hub):null;
preview.skeletonKey={
card,
classes:card.className,
publicVisible:card.dataset.biglwaPublicVisible,
hidden:card.hidden,
inert:card.inert,
hubHidden:hub?hub.hidden:undefined,
symbolsOpen:symbols?symbols.open:undefined,
ownerHidden:[]
};
}
function revealSkeletonKey(){
const card=$('#studioApp .manifesto-card');if(!card||preview.skeletonRevealed)return;
snapshotSkeletonKey();
card.dataset.biglwaPublicVisible='1';
card.hidden=false;
card.inert=false;
card.classList.remove('is-tutorial-dismissed','is-skeleton-collapsed');
card.classList.add('is-skeleton-open','biglwa-public-skeleton-key');
const hub=$('#biglwaSkeletonHub',card);
if(hub){
if(preview.skeletonKey?.hubHidden===undefined)preview.skeletonKey.hubHidden=hub.hidden;
hub.hidden=false;
// Newer remote stylesheets force owner actions on with !important; an inline
// important display is the only reliable way to keep preview read-only.
for(const node of hub.querySelectorAll(':scope > :is(.skeleton-quick-actions,.lwa-ui-options,.skeleton-public-record,.skeleton-analytics-details)')){
if(getComputedStyle(node).display==='none')continue;
preview.skeletonKey.ownerHidden.push({node,display:node.style.getPropertyValue('display'),priority:node.style.getPropertyPriority('display')});
node.style.setProperty('display','none','important');
}
const symbols=$('.skeleton-symbol-details',hub);
if(symbols&&!symbols.open){
symbols.open=true;
// The existing onboarding listener renders the real Studio symbols.
symbols.dispatchEvent(new Event('toggle'));
}
}
preview.skeletonRevealed=true;
}
function restoreSkeletonKey(){
const saved=preview.skeletonKey;if(!saved)return;
const card=saved.card?.isConnected?saved.card:$('#studioApp .manifesto-card');
if(card){
card.className=saved.classes;
if(saved.publicVisible===undefined)delete card.dataset.biglwaPublicVisible;
else card.dataset.biglwaPublicVisible=saved.publicVisible;
card.hidden=!!saved.hidden;
card.inert=!!saved.inert;
const hub=$('#biglwaSkeletonHub',card);
if(hub){
if(saved.hubHidden!==undefined)hub.hidden=saved.hubHidden;
const symbols=$('.skeleton-symbol-details',hub);
if(symbols&&saved.symbolsOpen!==undefined)symbols.open=saved.symbolsOpen;
}
}
for(const item of saved.ownerHidden||[]){
if(item.display)item.node.style.setProperty('display',item.display,item.priority);
else item.node.style.removeProperty('display');
}
preview.skeletonKey=null;
preview.skeletonRevealed=false;
}
function decorateArchiveAccess(){
const app=studioApp();
if(!app)return;
const allowed=preview.profile?.accountVisibility!=='private';
if(preview.archiveAllowed===allowed)return;
preview.archiveAllowed=allowed;
const nodes=app.querySelectorAll('[data-module-launch="archive"],[data-open-module="archive"],[data-widget-route="archive"],#archive');
nodes.forEach(node=>{
if(!preview.archiveRestore.some(x=>x.node===node))preview.archiveRestore.push({node,display:node.style.display||'',aria:node.getAttribute('aria-hidden')});
node.style.display=allowed?'':'none';
node.setAttribute('aria-hidden',allowed?'false':'true');
});
}
function decorateGuestCard(){
const card=$("#guestCheckWidget")||$("#studioApp .guest-check-card");
if(!card||preview.guestDecorated)return;
const action=$(".visitor-log-actions [data-open-guest=check]",card)||$("[data-open-guest=check]",card);
if(!action)return;
preview.guestRestore={card,relationship:card.dataset.profileRelationship,text:action.textContent,aria:action.getAttribute('aria-label'),title:action.getAttribute('title')};
card.dataset.profileRelationship="visitor";
if($(".visitor-log-actions",card)) action.textContent="Say you wuz here";
action.setAttribute("aria-label","Leave a Guest Check entry on this profile");
action.setAttribute("title","Leave a Guest Check entry on this profile");
preview.guestDecorated=true;
}
function syncPublicWidgets(){
const app=studioApp(),profile=preview.profile;
if(!preview.active||!app||!profile)return false;
const force=preview.forceWidgetSync===true;
preview.forceWidgetSync=false;
const nodes=publicWidgetNodes(),visible=publicVisibilityKeys();
const owner=isOwnerPreview();
const username=String(profile.username||profile.usernameLower||'').replace(/^@/,'').toLowerCase();
const desired=nodes.map(node=>{
const skeleton=node.classList.contains('manifesto-card');
let on;
if(skeleton)on=true;
else if(owner){
if(node.matches('[data-sv-standalone],[data-sv-paper]'))on=profile.accountVisibility==='public'&&node.matches('[data-sv-standalone][data-sv-public-portfolio]')&&node.dataset.svPublicPortfolio===username;
else on=true;
}else{
const key=String(node.id||node.dataset.widgetId||'').toLowerCase();
const publishedPortfolio=profile.accountVisibility==='public'&&node.matches('[data-sv-standalone][data-sv-public-portfolio]')&&node.dataset.svPublicPortfolio===username;
on=visible.has(key)||publishedPortfolio;
}
return {node,skeleton,on};
});
const shape=desired.map(item=>item.skeleton?'skeleton':String(item.node.id||item.node.dataset.widgetId||'')).join('|')+'|'+desired.map(item=>item.on?'1':'0').join('');
const signature=String(profile.uid||profile.username||'')+'|'+owner+'|'+[...visible].sort().join(',')+'|'+shape;
if(!force&&signature===preview.widgetSignature&&!preview.skeletonRevealed)return false;
preview.widgetSignature=signature;
desired.forEach(({node,skeleton,on})=>{
node.dataset.biglwaPublicVisible=on?'1':'0';
if(skeleton){node.dataset.biglwaPublicVisible='0';node.hidden=true;node.inert=true;node.classList.remove('biglwa-public-skeleton-key');}
});
restoreSkeletonKey();
// The saved layout is applied before this point; recompute the upper row with
// the final set of visible cards so every variation gets its proper span.
window.BigLWAUpperWidgets?.refresh?.();
return true;
}
let booAvatarObserver=null,booAvatarTarget=null;
function sizeVisitorAdd(avatar,button){if(!avatar||!button||!avatar.isConnected||!button.isConnected)return;const width=Math.floor(avatar.getBoundingClientRect().width);if(width>0&&button.style.getPropertyValue('--boo-avatar-width')!==width+'px')button.style.setProperty('--boo-avatar-width',width+'px');}
function paintVisitorAdd(){
 const profile=preview.profile,rail=$('#studioApp .profile-card .profile-identity-rail'),edit=$('#studioApp #editProfileBtn');
 const prior=$('#biglwaVisitorAdd');const own=isOwnerPreview()||!!(identity()?.uid&&identity().uid===profile?.uid);
 if(!preview.active||own||!profile?.username||!edit){booAvatarObserver?.disconnect();booAvatarTarget=null;prior?.remove();$('#biglwaVisitorAddStatus')?.remove();return}
 let button=prior;if(!button){button=document.createElement('button');button.type='button';button.id='biglwaVisitorAdd';button.className='primary-btn biglwa-visitor-add';edit.after(button);const note=document.createElement('small');note.id='biglwaVisitorAddStatus';note.setAttribute('role','status');button.after(note)}
 if(button.dataset.blBoo!==profile.username){button.dataset.blBoo=profile.username;button.dataset.blBooUid=profile.uid||'';button.textContent='Add Boo'}
 const social=window.BigLWASocial,state=social?.friendStatus(profile.username,profile.uid)||'none';
 if(button.dataset.sending!=='1'){const label=state==='accepted'?'Boo ✓':state==='outgoing'?'Request sent':state==='incoming'?'Respond to Boo Request':'Add Boo';if(button.textContent!==label)button.textContent=label;button.disabled=['accepted','outgoing'].includes(state)}
 if(!preview.signedIn){delete button.dataset.blBoo;button.onclick=()=>openPrompt('add this member as a Boo')}else{button.dataset.blBoo=profile.username;button.onclick=null}
 if(rail){const avatar=$('.profile-avatar',rail);if(avatar&&(button.parentElement!==rail||avatar.nextElementSibling!==button))avatar.after(button);if(avatar){sizeVisitorAdd(avatar,button);if(booAvatarTarget!==avatar&&typeof ResizeObserver==='function'){booAvatarObserver?.disconnect();booAvatarTarget=avatar;booAvatarObserver=new ResizeObserver(()=>sizeVisitorAdd(avatar,$('#biglwaVisitorAdd')));booAvatarObserver.observe(avatar);}}const note=$('#biglwaVisitorAddStatus');if(note&&button.nextElementSibling!==note)button.after(note);}
}
function enforce(reasons=[]){
if(!preview.active) return;
synchronizeOwnerPreview();syncPreviewBannerMember();paintVisitorAdd();
let layoutChanged=false;
if(isOwnerPreview()){
const before=JSON.stringify(preview.profile?.look?.layout||{});
syncOwnerLayout(preview.profile);
publishOwnerLayout();
layoutChanged=JSON.stringify(preview.profile?.look?.layout||{})!==before;
if(layoutChanged)window.BigLWAStudioLayout?.applyPublic?.(effectivePublicLayout());
}
// A read-only widget page remains open until its Back control is used.
if($('#moduleWorkspace')?.hidden)studioApp()?.querySelector('.main')?.classList.remove('module-view');
if(!document.getElementById('biglwaPreviewBanner'))buildBanner();
const app=studioApp();
if(!app) return;
const look=preview.profile?.look||{},mirror=look.appearance||{},ownerStyle=isOwnerPreview()&&window.__biglwaRemoteCustomization?.uid===preview.profile?.uid?window.__biglwaRemoteCustomization.customization?.appearance:null;
const theme=ownerStyle?.theme||mirror.theme;document.body.classList.toggle('night-mode',theme==='dark');
const stitch=ownerStyle?.profileBannerStitch??mirror.profileBannerStitch;app.dataset.profileBannerStitch=['on','off'].includes(stitch)?stitch:'auto';
window.BIGLWAStudioAppearance?.setPreviewAppearance?.(previewStyle(look));
window.BigLWAUpperWidgets?.applyPublic?.(effectivePublicLayout());
const live=pathUsername(location.pathname);
if(live && live!==preview.username){ standDown(); return; }
if(!live && location.pathname==="/studio"){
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
if(!field)return false;
const value=field.querySelector('b,strong');
return !!value&&value.textContent.trim()!==expected(kind);
});
if(nameDrift||auraDrift||statsDrift)applyIdentity(preview.profile);
renderSocials(preview.profile);
decorateArchiveAccess();
decorateGuestCard();
decorateVisitorShortcuts();
const widgetsChanged=syncPublicWidgets();
const mirrorSignature=profileMirrorSignature(),geometry=geometrySignature();
// The mirror event drives face sanitizing and the compact scoreboard. Dispatch
// only when the published profile, visible widgets or row geometry moved.
if(widgetsChanged||layoutChanged||mirrorSignature!==preview.mirrorSignature||geometry!==preview.geometrySignature||reasons.includes('profile')){
preview.mirrorSignature=mirrorSignature;
preview.geometrySignature=geometry;
window.BigLWAProfileRepair?.previewFaces?.(preview.profile);
window.dispatchEvent(new CustomEvent('biglwa:public-mirror-ready',{detail:{profile:preview.profile}}));
}
guardOrbit();
checkSignedIn();
}
function activate(profile){
cancelScheduled();
preview.profile=profile;
window.__biglwaViewedProfile=profile;
preview.socialsSignature="";
preview.widgetSignature="";
preview.mirrorSignature="";
preview.geometrySignature="";
preview.lookSignature="";
preview.archiveAllowed=null;
preview.guestDecorated=false;
preview.guestRestore=null;
preview.skeletonRevealed=false;
preview.username=profile.username||preview.username;
preview.path="/"+preview.username+(PREVIEW_REQUESTED?'?preview=1':'');
preview.title="@"+preview.username+"'s Studio - BIGLWA";
preview.active=true;
window.__biglwaPublicStorageView=true;
document.documentElement.classList.add("biglwa-preview-mode");
synchronizeOwnerPreview();
const selfPreview=isOwnerPreview();
if(selfPreview)syncOwnerLayout(profile);
studioApp()?.querySelector('.main')?.classList.remove('module-view');
document.documentElement.classList.toggle("biglwa-preview-private",profile.accountVisibility==='private');
showStudioScreen();
applyIdentity(profile);

renderSocials(profile);
applyLook(profile.look);
window.BigLWAStudioLayout?.applyPublic?.(effectivePublicLayout());
syncPublicWidgets();
buildBanner();
synchronizeOwnerPreview();
bindGate();
bindLifecycle();
document.title=preview.title;
enforce(['profile']);
// One immediate paint, then a few bounded settle passes for late layout/data
// hydration. No indefinite watchdog reads layout while the page is idle.
const settle=(delay,fn)=>preview.settleTimers.push(setTimeout(()=>{
if(preview.active&&preview.profile===profile)fn();
},delay));
settle(300,()=>scheduleEnforce('settle'));
settle(900,()=>{if(isOwnerPreview()){syncOwnerLayout(profile);if(!document.querySelector('.biglwa-spatial-dragging'))window.BigLWAStudioLayout?.applyPublic?.(effectivePublicLayout());}applyLook(profile.look);preview.forceWidgetSync=true;syncPublicWidgets();scheduleEnforce('settle')});
settle(1800,()=>scheduleEnforce('settle'));
settle(1200,checkSignedIn);
window.__biglwaPublicProfileBootReady={uid:profile.uid,username:profile.username};
window.dispatchEvent(new CustomEvent('biglwa:public-profile-ready',{detail:{uid:profile.uid,username:profile.username,profile}}));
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
const username=window.__biglwaPublicEntryHandle||pathUsername();
if(!username) return;
preview.username=username;
// A deliberately requested preview gets its top notice and read-only class
// immediately, so the startup privacy gate keeps the public shell visible
// while the directory and authenticated identity are still initializing.
if(PREVIEW_REQUESTED){
document.documentElement.classList.add('biglwa-preview-mode');
buildBanner();
}
const moved=()=>{const live=pathUsername(location.pathname);return !!live && live!==username;};
const dir=await waitFor(()=>window.BigLWAUserDirectory?.loadPublicProfile?window.BigLWAUserDirectory:null);
if(!dir || moved()){
if(PREVIEW_REQUESTED)document.documentElement.classList.remove('biglwa-preview-mode');
if(!moved())window.__biglwaRecoverPublicProfile?.();
return;
}
const early=window.__biglwaEntryLookup;
delete window.__biglwaEntryLookup;
const lookup=early?.handle===username?early.result:Promise.resolve().then(()=>dir.loadPublicProfile(username)).catch(()=>null);
let mine=identity()||window.__biglwaIdentity||null;
if(!mine&&(!window.BigLWAAccountStorage?.isReady||window.BigLWAAccountStorage.verifiedUid))try{mine=await Promise.race([dir.loadProfile(),new Promise(resolve=>setTimeout(()=>resolve(null),1500))])}catch{}
if(mine){
const mineUsername=clean(mine.profile?.username||mine.username).toLowerCase();
if(mineUsername===username.toLowerCase()&&!PREVIEW_REQUESTED&&window.BigLWAAccountStorage?.verifiedUid&&(mine.uid||mine.profile?.uid)===window.BigLWAAccountStorage.verifiedUid){location.replace('/studio');return;}
preview.signedIn=true;
}
let profile=null;
try{profile=await Promise.race([lookup,new Promise(resolve=>setTimeout(()=>resolve(null),18000))]);}catch(error){console.warn('[BIGLWA] Public profile lookup failed',error)}
if(moved()) return;
if(!profile || clean(profile.username).toLowerCase()!==username.toLowerCase() || !profile.uid){
// A failed lookup must not leave the signed-in owner visible under another handle.
if(studioApp())studioApp().classList.remove("is-active");
loginPage()?.classList.add("is-active");
noticeMissing(username);
if(window.__biglwaRecoverPublicProfile){window.__biglwaRecoverPublicProfile();return;}
if(PREVIEW_REQUESTED){
const banner=$('#biglwaPreviewBanner');
const heading=banner?.querySelector('p strong'),caption=banner?.querySelector('p span');
if(heading)heading.textContent='Preview unavailable for @'+username;
if(caption)caption.textContent='The account directory is temporarily unavailable. Your saved cloud media has not been deleted.';
}
return;
}
const app=await waitFor(()=>studioApp()&&$("#studioApp .profile-card")?studioApp():null);
if(!app || moved()){if(!moved())window.__biglwaRecoverPublicProfile?.();return;}
try{activate(profile)}catch(error){console.warn('[BIGLWA] Public widget rendering failed',error);window.__biglwaRecoverPublicProfile?.();}
}
window.BigLWAStudioPreview={
state:()=>({active:preview.active,username:preview.username,promptOpen:preview.promptOpen,lastReason:preview.lastReason}),
standDown,
prompt:reason=>openPrompt(reason||"use the studio")
};
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
else boot();
