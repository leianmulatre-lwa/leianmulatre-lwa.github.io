const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY",
  authDomain: "biglwa.firebaseapp.com",
  projectId: "biglwa",
  appId: "1:83232670555:web:e04927b20458390b3b507e"
};

let dbPromise;
let authPromise;

async function getFirebase(){
  if(!authPromise || !dbPromise){
  const [{initializeApp,getApps},{getFirestore},{getAuth,onAuthStateChanged}]=await Promise.all([
  import("https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"),
  import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js"),
  import("https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js")
  ]);
  const app=getApps()[0]||initializeApp(FIREBASE_CONFIG);
  dbPromise=Promise.resolve(getFirestore(app));
  authPromise=Promise.resolve(getAuth(app));
  }
  return {db:await dbPromise,auth:await authPromise};
}

const normalize=v=>String(v||"").trim().replace(/^@/,"").toLowerCase();
const clean=v=>String(v||"").trim();
const safeNumber=(v,fallback=0)=>{const n=Number(v);return Number.isFinite(n)?n:fallback};
const safeText=(v,max=64)=>clean(v).slice(0,max);
const safePhotoPosition=value=>{
  const axis=v=>Math.min(100,Math.max(0,safeNumber(v,50)));
  return {x:axis(value?.x),y:axis(value?.y)};
};

const SOCIAL_HOSTS={
  facebook:["facebook.com","www.facebook.com","fb.com","www.fb.com"],
  threads:["threads.com","www.threads.com","threads.net","www.threads.net"],
  instagram:["instagram.com","www.instagram.com"],
  tiktok:["tiktok.com","www.tiktok.com"],
  pinterest:["pinterest.com","www.pinterest.com"],
  youtube:["youtube.com","www.youtube.com","m.youtube.com"],
  x:["x.com","www.x.com","twitter.com","www.twitter.com"],
  snapchat:["snapchat.com","www.snapchat.com"],
  twitch:["twitch.tv","www.twitch.tv"],
  deviantart:["deviantart.com","www.deviantart.com"],
  tumblr:["tumblr.com","www.tumblr.com"]
};

function localUsername(){
  let saved=null;
  try{const uid=window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid; if(uid)saved=JSON.parse(localStorage.getItem("biglwaOwnProfileV1:"+uid)||"null")}catch{}
  const username=clean(document.getElementById("loginUsername")?.value)||clean(saved?.username);
  return validUsername(username)?normalize(username):"";
}

function validUsername(value){
  const username=normalize(value);
  return username.length>=5 && username.length<=24 && /^[a-z0-9._-]+$/.test(username);
}

async function claimUsername(username,user){
  const {db}=await getFirebase();
  const {doc,getDoc,runTransaction,serverTimestamp}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const ref=doc(db,"usernames",username);
  return runTransaction(db,async tx=>{
  const existing=await tx.get(ref);
  if(existing.exists() && existing.data()?.uid!==user.uid){
  throw new Error("That username is already taken.");
  }
  tx.set(ref,{
  username,
  usernameLower:username,
  uid:user.uid,
  name:clean(user.displayName),
  url:"/"+encodeURIComponent(username),
  updatedAt:serverTimestamp()
  },{merge:true});
  return true;
  });
}

const cleanFlags=value=>[...new Set(String(value||'').match(/(?:[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F3}\uFE0F?\u200D[\u{1F308}\u26A7]\uFE0F?|\u{1F3F4}[\u{E0061}-\u{E007A}]+\u{E007F}|\u{1F3F4}|\u{1F3F3}\uFE0F?|\u{1F6A9})/gu)||[])].slice(0,12).join(' ');
async function syncAccountProfile(profile={},options={}){
  const username=normalize(profile.username);
  try{
  if(!validUsername(username))throw Error("Use 5–24 letters, numbers, periods, underscores or hyphens for your username.");
  const {db,auth}=await getFirebase();
  await auth.authStateReady();
  const user=auth.currentUser;
  if(!user)throw Error("Sign in to save your profile.");
  const {doc,getDoc,setDoc,deleteDoc,deleteField,runTransaction,serverTimestamp}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");

  const userRef=doc(db,"users",user.uid);
  await runTransaction(db,async tx=>{
  const previous=(await tx.get(userRef)).data()||{};
  const previousUsername=normalize(previous.usernameLower||previous.username);
  const oldRef=previousUsername&&previousUsername!==username?doc(db,"usernames",previousUsername):null;
  const old=oldRef?await tx.get(oldRef):null;
  const newRef=doc(db,"usernames",username);
  const existing=await tx.get(newRef);
  if(existing.exists() && existing.data()?.uid!==user.uid){
  throw new Error("That username is already taken.");
  }
  const privateMode=previous.accountVisibility==='private';
  const explicit=Object.prototype.hasOwnProperty.call(profile,'chosenName');
  const chosenName=safeText(explicit?profile.chosenName:previous.chosenName,60);
  const requestedAudience=explicit?profile.chosenNameAudience:previous.chosenNameAudience;
  const chosenNameAudience=chosenName&&['private','selected','public'].includes(requestedAudience)?requestedAudience:'private';
  const names=chosenNameAudience==='selected'?[...new Set((Array.isArray(explicit?profile.chosenNamePeople:previous.chosenNamePeople)?(explicit?profile.chosenNamePeople:previous.chosenNamePeople):[]).map(normalize).filter(Boolean))]:[];
  if(names.length>20||names.some(name=>!validUsername(name)))throw Error('Choose up to 20 valid BIG LWA usernames.');
  const selected=[];for(const name of names){const person=await tx.get(doc(db,'usernames',name));const id=person.data()?.uid;if(!id)throw Error('A selected account could not be found: @'+name);if(id!==user.uid&&!selected.includes(id))selected.push(id)}
  const previousIds=Array.isArray(previous.chosenNameViewerIds)?previous.chosenNameViewerIds.filter(id=>typeof id==='string'):[];
  const location=safeText(profile.location===undefined?previous.location:profile.location,80);
  const ordinaryName=clean(profile.name)||clean(previous.name)||clean(user.displayName);
  const publicName=chosenName?(!privateMode&&chosenNameAudience==='public'?chosenName:''):ordinaryName;
  if(existing.data()?.publicRecordPublished&&existing.data()?.publicRecordFields?.includes('name')&&((existing.data()?.name||'')!==publicName||previous.chosenName!==chosenName&&!!chosenName))throw Error('Unpublish your existing public record in Skeleton Key before changing your name or name audience.');
  for(const id of previousIds)if(!selected.includes(id))tx.delete(doc(db,'users',user.uid,'chosenNameViewers',id));
  for(const id of selected)tx.set(doc(db,'users',user.uid,'chosenNameViewers',id),{name:chosenName});
  tx.set(newRef,{
  accountVisibility:privateMode?'private':'public',
  publicRoles:!privateMode&&previous.communityProfile?.showRoles!==false&&Array.isArray(previous.communityProfile?.roles)?previous.communityProfile.roles.filter(x=>typeof x==='string').slice(0,3):[],
  username,
  usernameLower:username,
  name:publicName,
  uid:user.uid,
  url:"/"+encodeURIComponent(username),
  bio:privateMode?deleteField():clean(profile.bio),
  representing:privateMode?deleteField():cleanFlags(profile.representing??previous.representing),
  location:privateMode?deleteField():location,
  website:privateMode?deleteField():clean(profile.website),
  mood:privateMode?deleteField():clean(profile.mood),
  moodStyle:privateMode?deleteField():clean(profile.moodStyle),
  auraText:clean(profile.auraText),
  updatedAt:serverTimestamp()
  },{merge:true});
  tx.set(userRef,{
  uid:user.uid,
  usernameLower:username,
  email:user.email||"",
  name:ordinaryName,
  chosenName,chosenNameAudience,chosenNamePeople:names,chosenNameViewerIds:selected,
  username,
  bio:clean(profile.bio),
  representing:cleanFlags(profile.representing??previous.representing),
  location,
  website:clean(profile.website),
  mood:clean(profile.mood),
  moodStyle:clean(profile.moodStyle),
  auraText:clean(profile.auraText),
  updatedAt:serverTimestamp()
  },{merge:true});
  if(old?.exists() && old.data()?.uid===user.uid)tx.delete(oldRef);
  });
  return true;
  }catch(err){
  console.warn("[BIGLWA] Firebase account sync unavailable:",err);
  if(options.throwErrors) throw err;
  return false;
  }
}

export async function saveProfile(profile,options={}){
  return syncAccountProfile(profile,options);
}

// Update only location, not a stale copy of the rest of the profile.
async function saveProfileLocation(value){
  if(window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own Studio first.');
  const location=safeText(value,80);
  const {db,auth}=await getFirebase();await auth.authStateReady();
  const user=auth.currentUser;if(!user)throw Error('Sign in to save your location.');
  const {doc,runTransaction,serverTimestamp,deleteField}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  await runTransaction(db,async tx=>{
    const ref=doc(db,"users",user.uid),snap=await tx.get(ref);
    if(!snap.exists())throw Error('Save your profile first.');
    const data=snap.data(),username=normalize(data.usernameLower||data.username);
    if(!validUsername(username))throw Error('Save your profile username first.');
    const publicRef=doc(db,"usernames",username),publicSnap=await tx.get(publicRef);
    if(publicSnap.exists()&&publicSnap.data()?.uid!==user.uid)throw Error('Profile identity changed. Reload Studio.');
    tx.set(ref,{location,updatedAt:serverTimestamp()},{merge:true});
    if(publicSnap.exists())tx.set(publicRef,{location:data.accountVisibility==='private'?deleteField():location,updatedAt:serverTimestamp()},{merge:true});
  });
  if(auth.currentUser?.uid!==user.uid)throw Error('Account changed. Reload Studio.');
  try{const key="biglwaOwnProfileV1:"+user.uid;const old=JSON.parse(localStorage.getItem(key)||"{}");localStorage.setItem(key,JSON.stringify({...old,location}));}catch{}
  const remote=window.__biglwaRemoteCustomization;
  if(remote?.uid===user.uid)window.__biglwaRemoteCustomization={...remote,profile:{...remote.profile,location}};
  window.dispatchEvent(new CustomEvent('biglwa:profile-location-saved',{detail:{uid:user.uid,location}}));
  return location;
}

async function privatePreset(user,key,changes){
  if(!user)throw Error('Sign in to save Studio settings.');
  const response=await fetch('https://biglwa-studio-presets.leianmulatre-284.workers.dev/'+key,{
  method:changes?'PUT':'GET',cache:'no-store',headers:{Authorization:'Bearer '+await user.getIdToken(),...(changes?{'Content-Type':'application/json'}:{})},
  ...(changes?{body:JSON.stringify(changes)}:{})
  });
  if(!response.ok)throw Error(response.status===409?'This preset changed on another device. Reopen it before saving.':'Private preset storage is unavailable. Try again.');
  if((await getFirebase()).auth.currentUser?.uid!==user.uid)throw Error('Account changed. Reopen Studio.');
  return response.json();
}
let lookWriteQueue=Promise.resolve(),lookEpoch=0;const confirmedLooks=new Map(),repairedPublicLayouts=new Set(),repairedPublicStyles=new Set();
async function saveCustomizations(custom={}){
  if(document.documentElement.classList.contains('biglwa-preview-mode')||window.__biglwaPublicStorageView)return false;
  try{
  const {db,auth}=await getFirebase();await auth.authStateReady();const user=auth.currentUser;if(!user)return false;
  if(!custom.session && Object.keys(custom).every(key=>['layout','appearance','wallpaper'].includes(key))){
  const patch=JSON.parse(JSON.stringify(custom));lookEpoch++;
  const task=lookWriteQueue.catch(()=>{}).then(async()=>{
  if((await getFirebase()).auth.currentUser?.uid!==user.uid)throw Error('Account changed. Reopen Studio.');
  for(let attempt=0;attempt<3;attempt++){
  const prior=await privatePreset(user,'look'),next={...prior.value};
  for(const key of Object.keys(patch))next[key]={...next[key],...patch[key]};
  if(patch.layout?.updatedAtMs && prior.value?.layout?.updatedAtMs>patch.layout.updatedAtMs)throw Error('A newer desktop layout was saved on another device.');
  if(patch.layout?.mobile?.updatedAtMs && prior.value?.layout?.mobile?.updatedAtMs>patch.layout.mobile.updatedAtMs)throw Error('A newer mobile layout was saved on another device.');
  try{await privatePreset(user,'look',{revision:prior.revision,value:next})}catch(error){if(attempt<2&&/preset changed on another device/i.test(error.message))continue;throw error}
  lookEpoch++;confirmedLooks.set(user.uid,next);
  const remote=window.__biglwaRemoteCustomization;
  window.__biglwaRemoteCustomization={...(remote?.uid===user.uid?remote:{}),uid:user.uid,customization:{...(remote?.uid===user.uid?remote.customization:{}),...next}};
  const publicSaved=await savePublicLook(next);
  if(!publicSaved)console.warn('[BIGLWA] Private settings saved; public appearance mirror requires retry.');
  return true;
  }
  throw Error('Account settings changed repeatedly. Please retry.');
  });
  lookWriteQueue=task;return await task;
  }
  const {doc,runTransaction,serverTimestamp}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const ref=doc(db,'users',user.uid);
  const customization=await runTransaction(db,async tx=>{
  const snap=await tx.get(ref),existing=snap.data()?.customization||{},next={...existing};
  for(const key of ['appearance','wallpaper','layout','session'])if(custom[key]&&typeof custom[key]==='object')next[key]={...(existing[key]||{}),...custom[key]};
  tx.set(ref,{customization:next,updatedAt:serverTimestamp()},{merge:true});return next;
  });
  // Session-only legacy writes must not replace the newer private appearance/layout preset.
  const mirrorTask=lookWriteQueue.catch(()=>{}).then(async()=>{if(auth.currentUser?.uid!==user.uid)return false;const privateLook=await privatePreset(user,'look');return savePublicLook({...customization,...privateLook.value,session:customization.session});});lookWriteQueue=mirrorTask;await mirrorTask;return true;
  }catch(err){console.warn('[BIGLWA] Customization sync unavailable:',err);return false;}
}

function sanitizeLayout(raw,includeMobile=true){
 const value=raw&&typeof raw==='object'?raw:{},order={};
 const cleanIds=items=>Array.isArray(items)?[...new Set(items.filter(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)&&!['manifesto','skeleton','skeleton-key','skeletonKey'].includes(x)))].slice(0,80):[];
 for(const key of ['heroWidgetRail','biglwaStudioMasonry'])if(value.order?.[key])order[key]=cleanIds(value.order[key]);
 const positions={},upperVariants={};
 for(const [id,pos] of Object.entries(value.positions||{})){
  if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||!/^\d+:\d+$/.test(String(pos)))continue;
  const [row,col]=String(pos).split(':').map(Number);if(row>=1&&row<=60&&col>=1&&col<=6)positions[id]=row+':'+col;
 }
 for(const id of ['music','aura','avatar','guest-check'])if(['square','long','wide'].includes(value.upperVariants?.[id]))upperVariants[id]=value.upperVariants[id];
 const navigation=Array.isArray(value.navigation)?cleanIds(value.navigation).filter(id=>id!=='create'&&id!=='rights').slice(0,8):[];
 const folderColor=c=>/^#[a-f0-9]{6}$/i.test(String(c))?String(c):'auto';
 const folderName=n=>String(n||'Folder').trim().slice(0,48)||'Folder';
 const used=new Set(),shortcutUsed=new Set();
 const widgetFolders=Array.isArray(value.widgetFolders)?value.widgetFolders.slice(0,24).flatMap(g=>{
  const members=cleanIds(g?.members).filter(k=>!used.has(k));if(g?.standalone||!members.length)return [];members.forEach(k=>used.add(k));
  return [{name:folderName(g.name),color:folderColor(g.color),members,folded:g.folded===true,closed:g.closed===true,...(g.archived===true?{archived:true}:{})}];
 }):[];
 const shortcutFolders=Array.isArray(value.shortcutFolders)?value.shortcutFolders.slice(0,8).flatMap(g=>{
  const members=cleanIds(g).filter(k=>navigation.includes(k)&&!shortcutUsed.has(k));if(members.length<2)return [];members.forEach(k=>shortcutUsed.add(k));return [members];
 }):[];
 const folderStyles={};for(const group of shortcutFolders){const k=group[0],style=value.folderStyles?.[k];if(style&&typeof style==='object')folderStyles[k]={name:folderName(style.name),color:folderColor(style.color)};}
 return {...(includeMobile&&value.mobile&&typeof value.mobile==='object'?{mobile:sanitizeLayout(value.mobile,false)}:{}),order,positions,pinned:cleanIds(value.pinned),docked:cleanIds(value.docked),redDocked:cleanIds(value.redDocked),collapsed:cleanIds(value.collapsed),upperVariants,...(Array.isArray(value.navigation)?{navigation}:{}),...(Array.isArray(value.widgetFolders)?{widgetFolders}:{}),...(Array.isArray(value.shortcutFolders)?{shortcutFolders}:{}),...(value.folderStyles?{folderStyles}:{}),...(Number.isFinite(Number(value.updatedAtMs))?{updatedAtMs:Number(value.updatedAtMs)}:{})};
}
function sanitizeHighlightEdits(raw){
  if(!raw||typeof raw!=="object")return {version:1,imported:{},custom:[]};
  const cover=value=>{
  const u=String(value||"").trim();
  if(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,36000}$/.test(u))return u;
  if(/^\/assets\/highlights\/[\w.-]{1,180}$/.test(u))return u;
  try{const x=new URL(u);return x.protocol==="https:"&&!x.username&&!x.password&&x.href.length<1300?x.href:""}catch{return ""}
  };
  const media=value=>{
  const u=cover(value);
  return u.startsWith("https://")?u:"";
  };
  const keep=entry=>({
  title:safeText(entry?.title,48),cover:cover(entry?.cover),
  zoom:Math.max(.5,Math.min(3,Number(entry?.zoom)||1.12)),
  x:Math.max(0,Math.min(100,entry?.x==null||!Number.isFinite(Number(entry.x))?50:Number(entry.x))),y:Math.max(0,Math.min(100,entry?.y==null||!Number.isFinite(Number(entry.y))?50:Number(entry.y))),
  hidden:!!entry?.hidden,
  order:Array.isArray(entry?.order)?[...new Set(entry.order.filter(i=>Number.isInteger(i)&&i>=0&&i<100))].slice(0,50):null,
  added:Array.isArray(entry?.added)?entry.added.slice(0,12).flatMap(item=>{
  const url=media(item?.mediaUrl);
  return url?[{kind:item.kind==="video"?"video":"image",mediaUrl:url}]:[];
  }):[]
  });
  const imported={};
  for(const [key,value] of Object.entries(raw.imported||{})){
  if(/^\d{1,2}$/.test(key)&&Number(key)<24)imported[key]=keep(value);
  }
  const custom=Array.isArray(raw.custom)?raw.custom.slice(0,8).map(value=>({
  ...keep(value),id:safeText(value?.id,70).replace(/[^\w-]/g,"")
  })):[];
  return {version:1,imported,custom};
}
function sanitizePreviewArrangement(raw){
 const value=raw&&typeof raw==='object'?raw:{},clean=sanitizeLayout(value);
 return {...(value.positions&&typeof value.positions==='object'?{positions:clean.positions}:{}),...(Array.isArray(value.navigation)?{navigation:clean.navigation||[]}:{})};
}
async function savePreviewArrangement(expectedUid,patch){
 try{
  const {db,auth}=await getFirebase();await auth.authStateReady();const user=auth.currentUser;
  if(!expectedUid||user?.uid!==expectedUid)return false;
  const sdk=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const account=(await sdk.getDoc(sdk.doc(db,'users',user.uid))).data()||{};
  const username=normalize(account.usernameLower||account.username);if(!username)return false;
  return await sdk.runTransaction(db,async tx=>{
   const ref=sdk.doc(db,'usernames',username),snap=await tx.get(ref),existing=snap.data();
   if(auth.currentUser?.uid!==expectedUid||existing?.uid!==expectedUid)return false;
   const next={...sanitizePreviewArrangement(existing.previewArrangement),...sanitizePreviewArrangement(patch)};
   tx.update(ref,{previewArrangement:next,updatedAt:sdk.serverTimestamp()});return true;
  });
 }catch(error){console.warn('[BIGLWA] Preview arrangement save failed:',error.message);return false;}
}
async function repairPublicLayout(user,layout){
 try{
  const {db,auth}=await getFirebase();if(auth.currentUser?.uid!==user.uid)return false;
  const sdk=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const account=(await sdk.getDoc(sdk.doc(db,'users',user.uid))).data()||{};
  const username=normalize(account.usernameLower||account.username);if(!username||account.accountVisibility==='private')return false;
  const ref=sdk.doc(db,'usernames',username);
  return await sdk.runTransaction(db,async tx=>{
   const snap=await tx.get(ref);const existing=snap.data();if(auth.currentUser?.uid!==user.uid||existing?.uid!==user.uid||existing.accountVisibility==='private')return false;
   const next=sanitizeLayout(layout),published=existing.look?.layout;
   if(JSON.stringify(sanitizeLayout(published))===JSON.stringify(next))return true;
   // Replace a legacy or older public layout. Only patch missing folders when the
   // published copy is already at least as new as the owner's device snapshot.
   const latest=Number(next.updatedAtMs)||0,prior=Number(published?.updatedAtMs)||0;
   const replace=!Array.isArray(published?.navigation)||latest>prior||((latest===prior)&&JSON.stringify(sanitizeLayout(published))!==JSON.stringify(next)&&Object.keys(next.order||{}).length>0);
   if(!replace){
    const patch={...published};let changed=false;if(next.mobile&&Number(next.mobile.updatedAtMs||0)>Number(published?.mobile?.updatedAtMs||0)){patch.mobile=next.mobile;changed=true;}for(const key of ['widgetFolders','shortcutFolders','folderStyles'])if(!Object.hasOwn(published,key)&&Object.hasOwn(next,key)){patch[key]=next[key];changed=true;}
    if(!changed)return true;tx.update(ref,{'look.layout':patch,updatedAt:sdk.serverTimestamp()});return true;
   }
   const merged={...next};if(published?.mobile&&Number(published.mobile.updatedAtMs||0)>Number(next.mobile?.updatedAtMs||0))merged.mobile=sanitizeLayout(published.mobile,false);tx.update(ref,{'look.layout':merged,updatedAt:sdk.serverTimestamp()});return true;
  });
 }catch(error){console.warn('[BIGLWA] Public layout backfill:',error.message);return false;}
}
async function refreshPublicLayout(layout){
 try{
  const {auth}=await getFirebase();await auth.authStateReady();
  const user=auth.currentUser;if(!user)return false;
  return await repairPublicLayout(user,layout);
 }catch(error){console.warn('[BIGLWA] Public layout refresh:',error.message);return false}
}
async function repairPublicStyle(user,appearance){
 try{
  const {db,auth}=await getFirebase();if(auth.currentUser?.uid!==user.uid||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return false;
  const sdk=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const account=(await sdk.getDoc(sdk.doc(db,'users',user.uid))).data()||{};
  const username=normalize(account.usernameLower||account.username);if(!username||account.accountVisibility==='private')return false;
  const patch={},hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
  for(const [source,target] of [['color','widgetColor'],['aura','auraColor']])if(hex(appearance[source]))patch[target]=appearance[source];
  for(const [source,target] of [['radius','widgetRadius'],['opacity','widgetOpacity'],['blur','widgetBlur'],['depth','widgetDepth']])if(appearance[source]!=null&&appearance[source]!==''&&Number.isFinite(Number(appearance[source])))patch[target]=Math.max(0,Math.min(100,Number(appearance[source])));
  if(['classic','liquid','frosted','frutiger','block'].includes(appearance.finish))patch.widgetFinish=appearance.finish;
  if(['on','off','auto'].includes(appearance.profileBannerStitch))patch.profileBannerStitch=appearance.profileBannerStitch;
  if(['dark','light'].includes(appearance.theme))patch.theme=appearance.theme;
  if(appearance.shadowAngle!=null&&Number.isFinite(Number(appearance.shadowAngle)))patch.widgetShadowAngle=((Math.round(Number(appearance.shadowAngle))%360)+360)%360;
  return await sdk.runTransaction(db,async tx=>{
   const ref=sdk.doc(db,'usernames',username),existing=(await tx.get(ref)).data();
   if(auth.currentUser?.uid!==user.uid||existing?.uid!==user.uid||existing.accountVisibility==='private'||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return false;
   const changed=Object.entries(patch).filter(([key,value])=>existing.look?.[key]!==value);
   if(changed.length)tx.update(ref,{...Object.fromEntries(changed.map(([key,value])=>['look.'+key,value])),updatedAt:sdk.serverTimestamp()});
   return true;
  });
 }catch(error){console.warn('[BIGLWA] Public style backfill:',error.message);return false}
}
async function savePublicLook(custom={}){
  try{
  const {db,auth}=await getFirebase();
  const user=auth.currentUser;
  if(!user)return false;
  const sdk=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const account=(await sdk.getDoc(sdk.doc(db,'users',user.uid))).data()||{};
  const username=normalize(account.usernameLower||account.username);
  if(!username)return false;
  const {doc,setDoc,serverTimestamp}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const legacy=account.customization||{};
  custom={...legacy,...custom,appearance:{...legacy.appearance,...custom.appearance},wallpaper:{...legacy.wallpaper,...custom.wallpaper}};
  const appearance=(custom&&typeof custom.appearance==="object"&&custom.appearance)||{};
  const wallpaper=(custom&&typeof custom.wallpaper==="object"&&custom.wallpaper)||{};
  const look={
  widgetColor:safeText(appearance.color,32),
  widgetRadius:safeNumber(appearance.radius,16),
  widgetOpacity:safeNumber(appearance.opacity,100),
  widgetBlur:safeNumber(appearance.blur,0),
  widgetFinish:['classic','liquid','frosted','frutiger','block'].includes(appearance.finish)?appearance.finish:'classic',
  widgetDepth:Math.max(0,Math.min(100,safeNumber(appearance.depth,0))),
  widgetShadowAngle:((Math.round(safeNumber(appearance.shadowAngle,90))%360)+360)%360,
  auraColor:safeText(appearance.aura,32),
  scoreboardTextColor:String(appearance.scoreboardTextColor||'').toLowerCase()==='#ffffff'?'#ffffff':'',
  scoreboardPlate:appearance.scoreboardPlate==='clear'?'clear':'maroon',
  profileBannerStitch:['on','off'].includes(appearance.profileBannerStitch)?appearance.profileBannerStitch:'auto',
  ...(['dark','light'].includes(appearance.theme)?{theme:appearance.theme}:{}),
  scoreboardView:['compact','hidden'].includes(appearance.scoreboardView)?appearance.scoreboardView:'full',
  layout:account.accountVisibility==='private'?{}:sanitizeLayout(custom.layout),
  highlights:account.accountVisibility==='private'?{version:1,imported:{},custom:[]}:sanitizeHighlightEdits(custom.session?.highlightEdits),
  wallpaper:{
  zoom:Math.min(3,Math.max(.5,safeNumber(wallpaper.zoom,1))),
  fit:safeText(wallpaper.fit,16),
  position:safeText(wallpaper.position,32),
  blur:safeNumber(wallpaper.blur,0),
  overlay:safeNumber(wallpaper.overlay,0)
  }
  };
  if(auth.currentUser?.uid!==user.uid)return false;
  await setDoc(doc(db,"usernames",username),{uid:user.uid,look,updatedAt:serverTimestamp()},{merge:true});
  return true;
  }catch(err){
  console.warn("[BIGLWA] Public look mirror unavailable:",err);
  return false;
  }
}

function readSocials(raw){
  if(!raw||typeof raw!=="object")return [];
  return Object.entries(raw).flatMap(([id,entry])=>{
  if(!entry||typeof entry!=="object")return [];
  const url=safeText(entry.url,300);
  if(!url||!SOCIAL_HOSTS[id])return [];
  let parsed;
  try{parsed=new URL(url)}catch{return []}
  if(parsed.protocol!=="https:")return [];
  const host=parsed.hostname.toLowerCase();
  if(!SOCIAL_HOSTS[id].includes(host)&&!((id==='tumblr'&&host.endsWith('.tumblr.com'))||(id==='snapchat'&&host.endsWith('.snapchat.com'))))return [];
  const tumblrRoot=id==='tumblr'&&host.endsWith('.tumblr.com')&&host!=='www.tumblr.com';
  if((!parsed.pathname||parsed.pathname==='/')&&!tumblrRoot)return [];
  return [{
  id,
  label:safeText(entry.label,32)||id,
  handle:safeText(entry.handle,64),
  url:parsed.href
  }];
  }).slice(0,8);
}

async function publishJournal(rawText,viewable){
  const {db,auth}=await getFirebase();
  await auth.authStateReady();
  const user=auth.currentUser;
  if(!user)throw new Error('Sign in before changing Journal visibility.');
  const username=localUsername();
  if(!username)throw new Error('Save a username to share your Journal.');
  const ownerSnap=await (await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js")).getDoc(
  (await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js")).doc(db,'users',user.uid));
  if(viewable&&ownerSnap.data()?.accountVisibility==='private')throw new Error('Turn off Private Account before making Journal public.');
  const text=String(rawText||'').trim();
  if(viewable&&!text)throw new Error('Write a Journal entry before sharing it.');
  if(text.length>12000)throw new Error('Public Journal exceeds 12,000 characters.');
  const {doc,setDoc,getDoc,deleteField,serverTimestamp}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const profileRef=doc(db,'usernames',username);
  const existing=await getDoc(profileRef);
  if(!existing.exists()||existing.data()?.uid!==user.uid)
  throw new Error('Your public username could not be verified. Save profile details and retry.');
  await setDoc(profileRef,{journalVisibility:viewable?'public':'private',
  publicJournal:viewable?text:deleteField(),updatedAt:serverTimestamp()},{merge:true});
  return {viewable:!!viewable,username,text:viewable?text:''};
}

// Only explicitly published posts are guest-readable. Never query private account posts.
const photoReads=new Map();
async function loadPublicFeedPhotos(profile){
 const uid=String(profile?.uid||'');
 if(!uid||profile.accountVisibility==='private'||profile.widgetAudience?.['privacy-reset-20261204']!=='private'||profile.widgetAudience?.feed!=='everyone')return [];
 // Booth and MyFeed often request the same set during the same paint.
 // Each caller still passes its own visibility check. Forget settled reads.
 if(photoReads.has(uid))return photoReads.get(uid);
 const pending=readPublishedPhotos(uid);
 photoReads.set(uid,pending);
 try{return await pending}finally{photoReads.delete(uid)}
}
async function readPublishedPhotos(uid){
 const {db}=await getFirebase();
 const {collection,query,where,limit,getDocs}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
 const snap=await getDocs(query(collection(db,'posts'),where('uid','==',uid),where('state','==','approved'),where('veveFeatured','==',true),where('veveOptOut','==',false),limit(100)));
 const base='https://biglwa-instagram-api.leianmulatre-284.workers.dev';
 const orbitKey=k=>{const v=String(k||'').replace(/^orbit\//,'');return v.startsWith(uid+'/')&&/^[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(v)?base+'/media/orbit/'+v:''};
 const url=v=>{try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password&&!/\.(mp4|webm|mov|m3u8)(?:$|\?)/i.test(u.href)?u.href:''}catch{return ''}};
 const seen=new Set();
 return snap.docs.flatMap(doc=>{
  const p=doc.data();
  if(p.uid!==uid||p.state!=='approved'||p.veveFeatured!==true||p.veveOptOut!==false||p.myFeedOptOut===true||p.visibility==='private'||p.isVideo===true||/^(video|reel|clip)/i.test(String(p.mediaType||p.kind||p.type||'')))return [];
  const parts=Array.isArray(p.mediaItems)?p.mediaItems.filter(Boolean):[];
  const candidates=parts.length?parts.filter(x=>x.isPicture!==false&&!/^video/i.test(String(x.mediaType||x.type||x.kind||''))).flatMap(x=>[orbitKey(x.key),x.url]):[...(Array.isArray(p.imageKeys)?p.imageKeys.map(orbitKey):[]),orbitKey(p.imageUrlKey),...(Array.isArray(p.imageUrls)?p.imageUrls:[]),p.imageUrl];
  const urls=candidates.map(url).filter(Boolean),managed=p.orbitImported&&['instagram','pinterest'].includes(String(p.source||'').toLowerCase());
  return urls.filter(x=>!managed||x.startsWith(base+'/media/orbit/'+uid+'/')).filter(x=>{if(seen.has(x))return false;seen.add(x);return true}).map(src=>({src,source:safeText(p.source||'BIG LWA',32)}));
 }).slice(0,60);
}
async function mergePublicMedia(data){
  if(data.uid){try{const response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-state/'+encodeURIComponent(data.uid),{cache:'no-store',signal:AbortSignal.timeout(6000)});if(response.ok){const media=await response.json();if(media.uid===data.uid){if(media.photoKnown)data.profilePhotoUrl=media.profilePhotoUrl;if(media.profilePhotoPosition)data.profilePhotoPosition=media.profilePhotoPosition;if(media.wallpaperKnown)data.look={...(data.look||{}),wallpaperMedia:media.wallpaperMedia};data.widgetAudience=media.widgetAudience||{}}}}catch{}}
}

const PUBLIC_RECORD_FIELDS=['name','bio','location','website','mood','profilePhotoUrl'];
function publicRecordAllow(data){
  return data.publicRecordPublished===true&&Array.isArray(data.publicRecordFields)?data.publicRecordFields:null;
}
function publicRecordAllows(data,key){
  const allow=publicRecordAllow(data);
  return !!allow&&(allow.includes(key)||(key==='profilePhotoUrl'&&allow.includes('photo')));
}
function applyPublicRecordVisibility(data){
  if(!publicRecordAllow(data))return;
  for(const key of PUBLIC_RECORD_FIELDS)if(!publicRecordAllows(data,key))data[key]='';
}
function normalizePublicRecordImages(list,max=6){
  return (Array.isArray(list)?list.slice(0,max):[]).map(image=>typeof image==='string'?{url:clean(image),caption:''}:{url:clean(image?.url),caption:safeText(image?.caption,120)}).filter(image=>/^https:\/\//.test(image.url));
}
function chosenPublicRecordImages(data){
  return publicRecordAllows(data,'images')?normalizePublicRecordImages(data.publicRecordImages,6):[];
}
async function fetchPublicRecordImages(username){
  try{
  const response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/public-record/'+encodeURIComponent(username),{cache:'no-store',signal:AbortSignal.timeout(4000)});
  if(!response.ok)return [];
  const data=await response.json(),record=data?.record||data||{};
  return normalizePublicRecordImages(record.chosenImages||record.publicRecordImages||record.images,6);
  }catch{return []}
}

async function loadPublicProfile(rawUsername){
  const username=normalize(rawUsername);
  if(!validUsername(username))return null;
  try{
  const {db,auth}=await getFirebase();
  const {doc,getDocFromServer:getDoc}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  // Visibility and viewer grants must never fall back to offline snapshots.
  const snap=await getDoc(doc(db,"usernames",username));
  if(!snap.exists())return null;
  const data={...(snap.data()||{})};
  await mergePublicMedia(data);
  applyPublicRecordVisibility(data);
  // The grant is a separate per-viewer document, never part of public directory data.
  try{
    // A viewer-specific chosen-name grant is optional; never hold the public profile open for it.
    const granted=await Promise.race([(async()=>{await auth.authStateReady();const viewer=auth.currentUser;if(!viewer||!data.uid||viewer.uid===data.uid)return null;const grant=await getDoc(doc(db,'users',data.uid,'chosenNameViewers',viewer.uid));return grant.exists()&&auth.currentUser?.uid===viewer.uid?{viewerUid:viewer.uid,name:safeText(grant.data()?.name,60)}:null})(),new Promise(resolve=>setTimeout(()=>resolve(null),2500))]);
    if(granted?.name&&auth.currentUser?.uid===granted.viewerUid)data.name=granted.name;
  }catch{}
  const chosenImages=chosenPublicRecordImages(data);
  const look=data.look&&typeof data.look==="object"?data.look:null;
  return {
  uid:clean(data.uid),
  widgetAudience:data.widgetAudience||{},
  previewArrangement:data.accountVisibility==='private'?{}:sanitizePreviewArrangement(data.previewArrangement),
  accountVisibility:data.accountVisibility==='private'?'private':'public',
  username:clean(data.username)||username,
  name:clean(data.name),
  bio:clean(data.bio),
  representing:data.accountVisibility==='private'?'':cleanFlags(data.representing),
  location:clean(data.location),
  website:clean(data.website),
  mood:clean(data.mood),
  moodStyle:clean(data.moodStyle),
  auraText:clean(data.auraText),
  profilePhotoUrl:/^https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/profile-photo\//.test(String(data.profilePhotoUrl||''))?String(data.profilePhotoUrl):'',
  profilePhotoPosition:safePhotoPosition(data.profilePhotoPosition),
  chosenImages,
  studioAvatarPublic:(()=>{
  const avatar=data.studioAvatarPublic,url=String(avatar?.url||'');
  const owned= /^https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/(?:profile-photo|feed-image)\//.test(url);
  const sona=avatar?.type==='sona360' && /^https:\/\/(?:www\.)?360sona\.com\/(?:w\/[a-zA-Z0-9_-]{4,64}|s\/[a-zA-Z0-9_-]{12})\/?(?:[?#].*)?$/.test(url);
  if(!avatar||!['minecraft','mii','imvu','bitmoji','sona360'].includes(avatar.type)||!(owned||sona))return null;
  return {type:avatar.type,url,...(avatar.type==='minecraft'?{slim:avatar.slim===true}:{})};
  })(),
  publicStats:data.accountVisibility==='private'?null:(data.publicStats&&typeof data.publicStats==='object'?{
  followers:Number.isFinite(data.publicStats.followers)&&data.publicStats.followers>=0?data.publicStats.followers:null,
  likes:Number.isFinite(data.publicStats.likes)&&data.publicStats.likes>=0?data.publicStats.likes:null,
  reach:Number.isFinite(data.publicStats.reach)&&data.publicStats.reach>=0?data.publicStats.reach:null,
  connections:Number.isFinite(data.publicStats.connections)&&data.publicStats.connections>=0?data.publicStats.connections:null,
  realRank:safeText(data.publicStats.realRank,48)||'Chopped',
  observedAt:safeText(data.publicStats.observedAt,40)
  }:null),
  url:clean(data.url)||("/"+encodeURIComponent(username)),
  socials:readSocials(data.socials),
  archiveVisibility:data.archiveVisibility==='friends'?'friends':'private',
  journalVisibility:data.journalVisibility==='public'?'public':'private',
  publicJournal:data.journalVisibility==='public'?String(data.publicJournal||'').slice(0,12000):'',
  look:look?{
  layout:data.accountVisibility==='private'?{}:sanitizeLayout(look.layout),
  highlights:data.accountVisibility==='private'?{version:1,imported:{},custom:[]}:sanitizeHighlightEdits(look.highlights),
  appearance:{
  widgetColor:clean(look.widgetColor),
  widgetRadius:safeNumber(look.widgetRadius,0),
  widgetOpacity:safeNumber(look.widgetOpacity,100),
  widgetBlur:safeNumber(look.widgetBlur,0),
  widgetFinish:['classic','liquid','frosted','frutiger','block'].includes(look.widgetFinish)?look.widgetFinish:'classic',
  widgetDepth:Math.max(0,Math.min(100,safeNumber(look.widgetDepth,0))),
  widgetShadowAngle:((Math.round(safeNumber(look.widgetShadowAngle,90))%360)+360)%360,
  auraColor:clean(look.auraColor),
  scoreboardTextColor:String(look.scoreboardTextColor||'').toLowerCase()==='#ffffff'?'#ffffff':'',
  scoreboardPlate:look.scoreboardPlate==='clear'?'clear':'maroon',
  profileBannerStitch:['on','off'].includes(look.profileBannerStitch)?look.profileBannerStitch:'auto',
  theme:['dark','light'].includes(look.theme)?look.theme:'',
  scoreboardView:['compact','hidden'].includes(look.scoreboardView)?look.scoreboardView:'full'
  },
  wallpaper:{
  zoom:Math.min(3,Math.max(.5,safeNumber(look.wallpaper?.zoom,1))),
  fit:clean(look.wallpaper&&look.wallpaper.fit),
  position:clean(look.wallpaper&&look.wallpaper.position),
  blur:safeNumber(look.wallpaper&&look.wallpaper.blur,0),
  overlay:safeNumber(look.wallpaper&&look.wallpaper.overlay,0)
  },
  wallpaperMedia:(()=>{
  const media=look.wallpaperMedia;
  if(!media||typeof media!=="object")return null;
  const url=clean(media.url);
  if(!url||clean(media.state)!=="approved")return null;
  if(!/^https:\/\/biglwa-instagram-api\.leianmulatre-284\.workers\.dev\/media\/wallpaper\//.test(url))return null;
  return {url,kind:clean(media.kind)==="video"?"video":"image"};
  })()
  }:null
  };
  }catch(err){
  console.warn("[BIGLWA] Public profile unavailable:",err);
  return null;
  }
}

async function loadProfile(){
  try{
  const {db,auth}=await getFirebase();
  const user=auth.currentUser;
  if(!user)return null;
  const {doc,getDoc}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const snap=await getDoc(doc(db,"users",user.uid));
  if(!snap.exists())return null;
  const data=snap.data()||{};
  return {
  uid:user.uid,
  profile:{
  representing:cleanFlags(data.representing),
  name:clean(data.name),
  chosenName:safeText(data.chosenName,60),chosenNameAudience:['public','selected','private'].includes(data.chosenNameAudience)?data.chosenNameAudience:'private',chosenNamePeople:Array.isArray(data.chosenNamePeople)?data.chosenNamePeople:[],
  username:clean(data.usernameLower||data.username),
  bio:clean(data.bio),
  location:clean(data.location),
  website:clean(data.website),
  mood:clean(data.mood),
  moodStyle:clean(data.moodStyle),
  auraText:clean(data.auraText)
  },
  customization:(data.customization&&typeof data.customization==="object")?data.customization:{},
  updatedAt:data.updatedAt||null
  };
  }catch(err){
  console.warn("[BIGLWA] Profile download unavailable:",err);
  throw err;
  }
}

async function downloadAccountToDevice(){
  if(window.__biglwaPublicStorageView)return false;
  window.__biglwaAccountHydrated=false;
  try{
  const {auth}=await getFirebase();
  if(!auth.currentUser){window.__biglwaAccountHydrated=false;window.__biglwaRemoteCustomization=null;return false;}
  const owner=auth.currentUser.uid;
  const user=auth.currentUser;
  await lookWriteQueue.catch(()=>{});const epoch=lookEpoch;
  const [legacy,backup]=await Promise.allSettled([loadProfile(),privatePreset(user,'look')]);
  let remote=legacy.value;
  if(backup.value?.value){
  const customization={...remote?.customization};
  for(const [key,value] of Object.entries(backup.value.value))customization[key]={...customization[key],...value};
  remote={...remote,uid:owner,customization};
  }
  if(auth.currentUser?.uid!==owner)return false;
  const confirmed=confirmedLooks.get(owner);
  if(confirmed&&(epoch!==lookEpoch||backup.status==='rejected'))remote={...remote,uid:owner,customization:{...remote?.customization,...confirmed}};
  if(epoch!==lookEpoch&&!confirmed)return false;
  if(remote&&typeof remote==="object"&&remote.uid===owner){
  window.__biglwaRemoteCustomization=remote;
  window.dispatchEvent(new CustomEvent("biglwa:customization-remote",{detail:remote}));
  }
  window.__biglwaAccountHydrated=true;
  if(backup.status==='fulfilled'&&remote?.customization?.appearance&&auth.currentUser?.uid===owner&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')){
   const style=remote.customization.appearance,stamp=owner+':'+JSON.stringify(style);
   if(!repairedPublicStyles.has(stamp)){
    repairedPublicStyles.add(stamp);
    const repairEpoch=lookEpoch;
    const task=lookWriteQueue.catch(()=>{}).then(()=>repairEpoch===lookEpoch?repairPublicStyle(user,style):false);
    lookWriteQueue=task;void task.then(ok=>{if(!ok)repairedPublicStyles.delete(stamp)}).catch(()=>repairedPublicStyles.delete(stamp));
   }
  }
  // Repair the old truncated public layout from the confirmed owner-only preset.
  // Never publish during another member's preview or from an anonymous session.
  if(backup.status==='fulfilled'&&remote?.customization?.layout&&auth.currentUser?.uid===owner&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')){
   const repairKey=owner+':'+JSON.stringify(sanitizeLayout(remote.customization.layout));
   if(!repairedPublicLayouts.has(repairKey)){repairedPublicLayouts.add(repairKey);void repairPublicLayout(user,remote.customization.layout).then(ok=>{if(!ok)repairedPublicLayouts.delete(repairKey)}).catch(()=>repairedPublicLayouts.delete(repairKey));}
  }
  return !!remote;
  }catch(err){
  console.warn("[BIGLWA] Account download skipped:",err);
  window.__biglwaAccountHydrated=false;
  return false;
  }
}

export async function searchUsers(rawQuery){
  const q=normalize(rawQuery);
  if(!q)return [];
  try{
  const [{collection,query,orderBy,startAt,endAt,limit,getDocs}]=await Promise.all([
  import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js")
  ]);
  const {db}=await getFirebase();
  const snap=await getDocs(query(
  collection(db,"usernames"),
  orderBy("usernameLower"),
  startAt(q),
  endAt(q+"\uf8ff"),
  limit(8)
  ));
  return Promise.all(snap.docs.map(async d=>{
  const x=d.data()||{};
  const visible=x.accountVisibility!=='private';
  if(visible){await mergePublicMedia(x);applyPublicRecordVisibility(x);}
  const chosenImages=visible&&publicRecordAllows(x,'images')?await fetchPublicRecordImages(x.username||d.id):[];
  // Public search cards mirror only the sanitized, account-published look.
  // mergePublicMedia has already attached wallpaper media only from the approved media-state record.
  const rawLook=visible&&x.look&&typeof x.look==="object"?x.look:{};
  const safeColor=value=>/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value||''))?String(value):'';
  const finite=(value,fallback,min,max)=>Math.max(min,Math.min(max,safeNumber(value,fallback)));
  const appearance={
  widgetColor:safeColor(rawLook.widgetColor),
  widgetRadius:finite(rawLook.widgetRadius,16,0,40),
  widgetOpacity:finite(rawLook.widgetOpacity,100,0,100),
  widgetBlur:finite(rawLook.widgetBlur,0,0,30),
  widgetFinish:['classic','liquid','frosted','frutiger','block'].includes(rawLook.widgetFinish)?rawLook.widgetFinish:'classic',
  widgetDepth:finite(rawLook.widgetDepth,0,0,100),
  widgetShadowAngle:((Math.round(safeNumber(rawLook.widgetShadowAngle,90))%360)+360)%360,
  auraColor:safeColor(rawLook.auraColor),
  theme:['dark','light'].includes(rawLook.theme)?rawLook.theme:''
  };
  const rawWallpaper=rawLook.wallpaper&&typeof rawLook.wallpaper==="object"?rawLook.wallpaper:{};
  const wallpaperPosition=safeText(rawWallpaper.position||'center',32);
  const wallpaper={
  zoom:finite(rawWallpaper.zoom,1,.5,3),
  fit:['cover','contain','fill'].includes(rawWallpaper.fit)?rawWallpaper.fit:'cover',
  position:/^(?:center|top|bottom|left|right)(?:\s+(?:center|top|bottom|left|right))?$|^\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%$/i.test(wallpaperPosition)?wallpaperPosition:'center',
  blur:finite(rawWallpaper.blur,0,0,24),
  overlay:finite(rawWallpaper.overlay,0,0,100)
  };
  const rawMedia=rawLook.wallpaperMedia&&typeof rawLook.wallpaperMedia==="object"?rawLook.wallpaperMedia:null;
  const mediaUrl=String(rawMedia?.url||'').trim();
  const wallpaperMedia=rawMedia&&rawMedia.state==='approved'&&/^https:\/\/(?:biglwa-instagram-api\.leianmulatre-284\.workers\.dev|api\.biglwa\.com)\/media\/wallpaper\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(mediaUrl)
    ?{url:mediaUrl,kind:rawMedia.kind==='video'?'video':'image'}:null;
  return {
  profilePhotoUrl:visible?x.profilePhotoUrl||'':'',
  auraColor:appearance.auraColor,
  bannerColor:visible?safeText(x.look?.widgetColor,32):'',
  bannerRadius:visible?safeNumber(x.look?.widgetRadius,12):null,
  look:visible?{appearance,wallpaper,wallpaperMedia}:null,
  accountVisibility:visible?'public':'private',
  publicRoles:visible&&Array.isArray(x.publicRoles)?x.publicRoles.filter(v=>typeof v==='string').slice(0,3):[],
  profilePhotoPosition:safePhotoPosition(x.profilePhotoPosition),
  chosenImages,
  username:x.username||d.id,name:x.name||"",url:x.url||("/"+encodeURIComponent(x.username||d.id)),bio:x.accountVisibility==='private'?'':x.bio||"",location:x.accountVisibility==='private'?'':x.location||"",website:x.accountVisibility==='private'?'':x.website||"",mood:x.accountVisibility==='private'?'':x.mood||"",moodStyle:x.accountVisibility==='private'?'':x.moodStyle||""};
  }));
  }catch(err){
  console.warn("[BIGLWA] Firebase username search unavailable:",err);
  return [];
  }
}

async function autoSyncSignedInAccount(){
  try{
  const {auth}=await getFirebase();
  const user=auth.currentUser;
  if(!user)return;
  const loginUsername=document.getElementById("loginUsername");
  let saved=null;
  try{const uid=window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid;if(uid===user.uid)saved=JSON.parse(localStorage.getItem("biglwaOwnProfileV1:"+uid)||"null")}catch{}
  const username=clean(loginUsername?.value)||clean(saved?.username);
  if(!validUsername(username))return;
  await syncAccountProfile({
  username,
  name:clean(saved?.name)||clean(user.displayName),
  bio:saved?.bio,
  location:saved?.location,
  website:saved?.website,
  mood:saved?.mood,
  moodStyle:saved?.moodStyle,
  auraText:saved?.auraText
  });
  }catch(err){
  console.warn("[BIGLWA] Automatic account sync skipped:",err);
  }
}

async function loadArchiveForUsername(rawUsername){
  const username=normalize(rawUsername);
  if(!validUsername(username))return [];
  try{
  const {db,auth}=await getFirebase();await auth.authStateReady();
  // Archives only allow the owner or an approved signed-in friend.
  const viewer=auth.currentUser?.uid;
  if(!viewer)return [];
  const {doc,getDoc,collection,getDocs,query,where}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const directorySnap=await getDoc(doc(db,"usernames",username));
  if(!directorySnap.exists())return [];
  const uid=clean(directorySnap.data()?.uid);
  if(!uid)return [];
  const ref=collection(db,"users",uid,"archive");
  if(auth.currentUser?.uid!==viewer)return [];
  let snap;
  if(auth.currentUser?.uid===uid)snap=await getDocs(ref);
  else{
  try{snap=await getDocs(ref)}catch{snap=await getDocs(query(ref,where('state','==','approved')))}
  }
  if(auth.currentUser?.uid!==viewer)return [];
  return snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.sourceCreatedAt||"").localeCompare(String(a.sourceCreatedAt||"")));
  }catch(err){
  console.warn("[BIGLWA] Archive unavailable:",err);
  return [];
  }
}

async function ownAccountContext(){
 const {db,auth}=await getFirebase();await auth.authStateReady();
 const owner=auth.currentUser?.uid;if(!owner)throw Error('Sign in to manage your connections.');
 const fire=await import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js');
 return {db,auth,owner,fire,ref:fire.doc(db,'users',owner)};
}
async function getAccountOverview(){
 const c=await ownAccountContext(),snapshot=await c.fire.getDoc(c.ref);
 if(c.auth.currentUser?.uid!==c.owner)throw Error('Account changed. Try again.');
 const data=snapshot.data()||{};let roster=null;
 try{const token=await c.auth.currentUser.getIdToken();const response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/social/friends',{headers:{Authorization:'Bearer '+token},cache:'no-store'});if(response.ok){const value=await response.json();if(Array.isArray(value.people)&&Array.isArray(value.incoming)&&Array.isArray(value.outgoing))roster=value}}catch{}
 if(c.auth.currentUser?.uid!==c.owner)throw Error('Account changed. Try again.');
 return {uid:c.owner,peopleConnections:roster?Object.fromEntries(roster.people.map(p=>[p.uid,p])):null,friendRequests:roster?{incoming:roster.incoming,outgoing:roster.outgoing}:null,analyticsMonths:data.analyticsMonths||{},connections:data.connections||{},orbitConnectedProfiles:data.orbitConnectedProfiles||{},realRank:data.realRank||null};
}
async function addPerson(username){
 const c=await ownAccountContext(),name=normalize(username);if(!/^[a-z0-9._-]{1,30}$/.test(name))throw Error('Invalid username.');
 const token=await c.auth.currentUser.getIdToken();let response,result;
 try{response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/social/friends',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({username:name})});result=await response.json()}
 catch{throw Error('Connection service is unavailable. Check your connection and try again.')}
 if(!response.ok||!['accepted','outgoing','incoming'].includes(result?.status))throw Error(result?.error||'Friend request service is updating. Try again.');
 if(c.auth.currentUser?.uid!==c.owner)throw Error('Account changed. Try again.');return {...await getAccountOverview(),requestStatus:result.status};
}
async function recordAnalyticsMonth(month,snapshot){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>new Date().toISOString().slice(0,7))throw Error('Invalid analytics month.');
 const c=await ownAccountContext();
 const amount=v=>Number.isFinite(v)&&v>=0?v:null;
 const date=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():'';
 const inMonth=v=>!!v&&v.slice(0,7)===month;
 const sources=(snapshot.sources||[]).slice(0,12).map(s=>{
  const audience=date(s.audienceObservedAt??s.lastCheckedAt),following=date(s.followingObservedAt??s.audienceObservedAt??s.lastCheckedAt),likes=date(s.likesObservedAt??s.lastCheckedAt),tracker=date(s.monthlyStatObservedAt),views=date(s.monthlyViewsObservedAt??s.lastCheckedAt);
  return {id:String(s.id).slice(0,24),slot:s.slot===2?2:1,handle:String(s.handle||'').slice(0,80),accountKey:String(s.accountKey||s.sourceUserId||'').slice(0,80),
   followers:inMonth(audience)?amount(s.followers):null,following:inMonth(following)?amount(s.following):null,likes:inMonth(likes)?amount(s.likes):null,
   monthlyViews:inMonth(views)?amount(s.monthlyViews):null,monthlyInteractions:inMonth(views)?amount(s.monthlyInteractions):null,monthlyStat:inMonth(tracker)?amount(s.monthlyStat):null,
   monthlyStatLabel:String(s.monthlyStatLabel||'').slice(0,60),lastCheckedAt:date(s.lastCheckedAt),audienceObservedAt:audience,followingObservedAt:following,likesObservedAt:likes,monthlyStatObservedAt:tracker,monthlyViewsObservedAt:views,
   source:String(s.source||'').slice(0,120),reach:s.reach?.month===month&&s.reach?.metric==='reach'&&amount(s.reach.value)!==null?{month,metric:'reach',value:s.reach.value}:null};
 }).filter(s=>[s.followers,s.following,s.likes,s.monthlyViews,s.monthlyInteractions,s.monthlyStat,s.reach?.value].some(v=>v!=null));
 return c.fire.runTransaction(c.db,async tx=>{
  const account=await tx.get(c.ref);if(c.auth.currentUser?.uid!==c.owner)throw Error('Account changed. Try again.');
  const previous=account.data()?.analyticsMonths?.[month]||{},merged=[...(previous.sources||[])];
  for(const row of sources){
   const publicKey=(key,handle)=>!key||key.startsWith('tracker:')||key.toLowerCase()===String(handle||'').toLowerCase();
   const index=merged.findIndex(old=>old.id===row.id&&(old.accountKey&&row.accountKey&&old.accountKey===row.accountKey||old.handle&&row.handle&&old.handle.toLowerCase()===row.handle.toLowerCase()&&(!old.accountKey||!row.accountKey||old.accountKey.startsWith('tracker:')||row.accountKey.startsWith('tracker:')||row.id==='tiktok'&&(publicKey(old.accountKey,old.handle)||publicKey(row.accountKey,row.handle)))));
   if(index<0){merged.push(row);continue}
   const old=merged[index],next={...old,...row,accountKey:(row.accountKey.startsWith('tracker:')||row.id==='tiktok'&&publicKey(row.accountKey,row.handle))&&old.accountKey&&!publicKey(old.accountKey,old.handle)?old.accountKey:row.accountKey};
   for(const [field,stamp] of [['followers','audienceObservedAt'],['following','followingObservedAt'],['likes','likesObservedAt'],['monthlyViews','monthlyViewsObservedAt'],['monthlyInteractions','monthlyViewsObservedAt'],['monthlyStat','monthlyStatObservedAt']]){
    const oldDate=date(old[stamp]||(field==='following'?old.audienceObservedAt:'')||(['followers','following','likes','monthlyViews','monthlyInteractions'].includes(field)?old.lastCheckedAt:''));
    if(row[field]===null||(amount(old[field])!==null&&inMonth(oldDate)&&oldDate>row[stamp])){next[field]=old[field]??null;next[stamp]=oldDate;if(field==='monthlyStat')next.monthlyStatLabel=old.monthlyStatLabel||''}
   }
   if(!row.reach)next.reach=old.reach||null;
   next.lastCheckedAt=[date(old.lastCheckedAt),row.lastCheckedAt].sort().at(-1)||'';
   merged[index]=next;
  }
  const data={sources:merged.slice(0,24),connections:snapshot.connections==null?(previous.connections??null):Math.max(0,Number(snapshot.connections)||0),observedAt:new Date().toISOString()};
  tx.set(c.ref,{analyticsMonths:{[month]:data}},{merge:true});return data;
 });
}

async function profileLocker(slot, value, expectedRevision, owner){
  const {db,auth}=await getFirebase();
  if(!owner || auth.currentUser?.uid!==owner || window.__biglwaPublicStorageView ||
  document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Open your own Studio to use your locker.');
  if(!Number.isInteger(slot)||slot<1||slot>4)throw Error('Choose a locker from 1 to 4.');
  const user=auth.currentUser,key='locker-'+slot;
  if(value!==undefined)return privatePreset(user,key,{revision:expectedRevision,value});
  const stored=await privatePreset(user,key);
  if(stored.value)return {revision:stored.revision,preset:stored.value};
  try{
  const {doc,getDocFromServer}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js");
  const old=(await getDocFromServer(doc(db,'users',owner,'studioState','profileLocker'+slot))).data();
  return {revision:0,preset:old?.value?JSON.parse(old.value):null};
  }catch(error){
  if(!/resource-exhausted|quota|unavailable/i.test(error.code+' '+error.message))throw error;
  return {revision:0,preset:null,legacyUnavailable:true};
  }
}
window.BigLWAUserDirectory={loadPublicFeedPhotos,saveProfileLocation,profileLocker,getAccountOverview,addPerson,recordAnalyticsMonth,saveProfile,searchUsers,syncAccountProfile,saveCustomizations,loadProfile,loadPublicProfile,loadArchiveForUsername,publishJournal,refreshPublicLayout,savePreviewArrangement};

(async()=>{
  try{
  const {auth}=await getFirebase();
  const {onAuthStateChanged}=await import("https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js");
  onAuthStateChanged(auth,()=>setTimeout(async()=>{
  try{await downloadAccountToDevice()}catch(error){console.warn('Account restore failed:',error)}
  },0));
  }catch(err){
  console.warn("[BIGLWA] Firebase auth bridge unavailable:",err);
  }
  window.dispatchEvent(new CustomEvent("biglwa:user-directory-ready"));
})();