/* BIGLWA Studio -> Collective Feed
 * Every upload starts as a private Firestore draft. The member explicitly posts it from Feed.
 *
 * This file used to write /posts and users/{uid}/posts itself and stop there, so anything
 * created here never reached the Archive and the owner fields came from
 * window.__biglwaIdentity, which is empty on a cold load and produced cards with no
 * attributable owner. Both writes now go through orbit-posts.js, which owns the definition
 * of a post write and keeps the canonical record and the per-owner indexes in one batch.
 */
const FIREBASE_CONFIG={apiKey:"AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY",authDomain:"biglwa.firebaseapp.com",projectId:"biglwa",appId:"1:83232670555:web:e04927b20458390b3b507e"};
const WORKER="https://biglwa-instagram-api.leianmulatre-284.workers.dev";
let refs;
async function firebase(){if(!refs){const [{initializeApp,getApps},store,{getAuth}]=await Promise.all([import("https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"),import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js"),import("https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js")]);const app=getApps()[0]||initializeApp(FIREBASE_CONFIG);refs={auth:getAuth(app),db:store.getFirestore(app),doc:store.doc,getDoc:store.getDoc,setDoc:store.setDoc,serverTimestamp:store.serverTimestamp};}return refs}
const clean=v=>String(v==null?"":v).trim();

async function photoContentHash(blob){
 if(!(blob instanceof Blob)||!blob.size||!globalThis.crypto?.subtle)return "";
 try{const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()));return "sha256:"+Array.from(digest).map(byte=>byte.toString(16).padStart(2,"0")).join("")}catch{return ""}
}


/* orbit-posts.js is a separate module instance, reached through the handle it publishes.
   Wait briefly rather than assuming document order, then fail loudly instead of silently
   writing a second, divergent copy of the post. */
async function postWriter(){
  for(let i=0;i<60;i++){
    const writer=window.__biglwaOrbitPosts?.savePostRecords;
    if(typeof writer==="function") return writer;
    await new Promise(r=>setTimeout(r,50));
  }
  throw new Error("The feed is still loading. Try again in a moment.");
}

let previewCapability=null;
function previewServiceReady(){
 if(previewCapability)return previewCapability;
 previewCapability=fetch(WORKER+'/media/health',{
  credentials:'omit',signal:AbortSignal.timeout?.(2400)
 }).then(async response=>{
  if(!response.ok)return false;
  const data=await response.json().catch(()=>({}));
  return data.configured===true&&Array.isArray(data.methods)&&
   data.methods.some(name=>String(name).startsWith('POST /media/feed-image-variant'));
 }).catch(()=>false);
 return previewCapability;
}
async function uploadBlob(blob){if(!(blob instanceof Blob)||!blob.size)throw new Error("Choose or capture an image first.");const {auth}=await firebase(),user=auth.currentUser;if(!user)throw new Error("Sign in before uploading to the collective feed.");const token=await user.getIdToken();
  try{const {optimizeUpload}=await import('/media-renditions.js?v=20261130-fullres2');blob=await optimizeUpload(blob)}catch{}
  const previewSupported=previewServiceReady();const type=clean(blob.type)||"image/jpeg";const res=await fetch(WORKER+"/media/feed-image",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":type},body:blob});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"The image could not be uploaded.");
  if(await previewSupported)try{
   const {uploadFeedPreview}=await import('./media-renditions.js?v=20261130-fullres2');
   const variant=await uploadFeedPreview(blob,data,{worker:WORKER,token});
   if(variant?.url)data.thumbnailUrl=variant.url;
  }catch(error){
   // Original upload remains authoritative; never fail a post if preview fails.
   console.info('[BIG LWA] Preview unavailable; full-resolution image remains saved.',error?.message||error);
  }
  return data}
/* A social network may block automated previews. Keep its original user
 * link usable without claiming that BIG LWA copied or verified the content.
 * Unknown domains still use the existing guarded Worker and fail normally. */
function knownSocialProvider(host){
 const pairs=[
  ['instagram',['instagram.com']],['tiktok',['tiktok.com']],
  ['snapchat',['snapchat.com']],['facebook',['facebook.com','fb.watch']],
  ['pinterest',['pinterest.com','pin.it']],['x',['x.com','twitter.com']],
  ['tumblr',['tumblr.com']],['youtube',['youtube.com','youtu.be']],
  ['spotify',['spotify.com']],['soundcloud',['soundcloud.com']],
  ['twitch',['twitch.tv']],['goodreads',['goodreads.com']],
  ['letterboxd',['letterboxd.com']],['depop',['depop.com']],
  ['imdb',['imdb.com']],['vsco',['vsco.co']],['bereal',['bere.al']],
  ['threads',['threads.net']],['discord',['discord.com','discord.gg']],
  ['reddit',['reddit.com']],['bandcamp',['bandcamp.com']],
  ['drive',['drive.google.com','docs.google.com']],['calendar',['calendar.google.com']],
  ['google',['google.com']],['substack',['substack.com']],
  ['xbox',['xbox.com','xboxlive.com']],['whatsapp',['whatsapp.com','wa.me']],
  ['telegram',['telegram.org','t.me']],['vimeo',['vimeo.com']]
 ];
 return pairs.find(([,hosts])=>hosts.some(domain=>host===domain||host.endsWith('.'+domain)))?.[0]||'';
}
async function linkPreview(url){
 const value=clean(url);
 if(!/^https:\/\//i.test(value))throw new Error('Use a full HTTPS link.');
 const parsed=new URL(value);
 if(parsed.username||parsed.password||parsed.port)throw new Error('Links containing credentials or custom ports are not supported.');
 const host=parsed.hostname.toLowerCase();
 if(host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||
    /^(127\.|10\.|192\.168\.|169\.254\.)/.test(host)||host==='::1'||host==='0.0.0.0')
   throw new Error('That link cannot be previewed.');
 const provider=knownSocialProvider(host);
 try{
  const {auth}=await firebase();
  if(!auth.currentUser)throw new Error('Sign in before importing a link.');
  const res=await fetch(WORKER+'/media/link-preview',{method:'POST',
   headers:{'Content-Type':'application/json','Authorization':'Bearer '+(await auth.currentUser.getIdToken())},
   body:JSON.stringify({url:value})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||'The link preview could not be loaded.');
  return {...data,provider:provider||String(data.provider||'')};
 }catch(error){
  if(!provider)throw error;
  // Source link is still useful even when its OG image is blocked.
  return {url:value,title:provider.charAt(0).toUpperCase()+provider.slice(1)+' link',
    imageUrl:'',siteName:host,provider,previewUnavailable:true};
 }
}


async function createFeedDraft({url,blob,caption}={}){const {auth,serverTimestamp}=await firebase();const user=auth.currentUser;if(!user)throw new Error("Sign in to post to the collective feed.");const identity=window.__biglwaIdentity||{};const link=clean(url);if(!link&&!blob)throw new Error("Add a link or choose a photo.");let preview=null;if(link)preview=await linkPreview(link);let imageUrl="",imageKey=null,imageThumbnail="",photoHash="";if(blob){photoHash=await photoContentHash(blob);const uploaded=await uploadBlob(blob);imageUrl=uploaded.url||"";imageKey=uploaded.key||null;imageThumbnail=uploaded.thumbnailUrl||"";}const id="feed_"+crypto.randomUUID().replace(/-/g,"");const now=Date.now();const data={uid:user.uid,username:clean(identity.username),usernameLower:clean(identity.usernameLower||identity.username).replace(/^@/,"").toLowerCase(),authorName:clean(identity.name||identity.username||user.displayName||""),caption:clean(caption).slice(0,500),imageUrl:imageUrl||preview?.imageUrl||null,imageKey:imageKey||null,imageUrls:(imageUrl?[imageUrl]:preview?.imageUrl?[preview.imageUrl]:[]),imageKeys:imageKey?[imageKey]:[],photoContentHash:photoHash||null,mediaItems:imageUrl?[{index:0,url:imageUrl,key:imageKey||null,thumbnailUrl:imageThumbnail||imageUrl}]:[],source:"biglwa",sourcePostId:id,sourceUrl:link||null,thumbnailUrl:imageThumbnail||preview?.imageUrl||imageUrl||null,linkTitle:preview?.title||"",mediaType:imageUrl||preview?.imageUrl?"IMAGE":"LINK",orbitImported:false,studioImported:false,state:"draft",archiveState:"saved",sourceCreatedAtMs:now,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};const saved=await (await postWriter())(user.uid,id,data,{archiveState:"saved"});return {id,...saved}}

async function createStudioDraft({source,title,caption,blob,sourceUrl,sourcePostId}={}){const {auth,db,doc,getDoc,serverTimestamp}=await firebase();await auth.authStateReady();const user=auth.currentUser;if(!user)throw new Error("Sign in to upload to the collective feed.");const identity=window.__biglwaIdentity||{};let imageUrl="",imageKey=null,imageThumbnail="",photoHash="";if(blob){photoHash=await photoContentHash(blob);const uploaded=await uploadBlob(blob);imageUrl=uploaded.url||"";imageKey=uploaded.key||null;imageThumbnail=uploaded.thumbnailUrl||"";}let sharedPhotos=[];if(sourcePostId){if(source!=='closet'||typeof sourcePostId!=='string'||sourcePostId.includes('/'))throw Error('Invalid source photo.');const snap=await getDoc(doc(db,'posts',sourcePostId));const post=snap.data();photoHash=clean(post?.photoContentHash)||photoHash;if(!post||post.uid!==user.uid||post.state!=='approved'||auth.currentUser?.uid!==user.uid)throw Error('Only your own published MyFeed photos may be listed.');if(/video/i.test(post.mediaType||'')||post.videoUrl)throw Error('Choose an image post.');sharedPhotos=[...new Set([...(post.imageUrls||[]),post.imageUrl,...(post.mediaItems||[]).filter(m=>!(/video/i.test(m.type||m.mediaType||''))).map(m=>m.url)].filter(u=>typeof u==='string'&&/^https:\/\//i.test(u)&&!(/\.(mp4|webm|mov)(?:[?#]|$)/i.test(u))))].slice(0,12);if(!sharedPhotos.length)throw Error('The original photo is no longer available.');imageUrl=sharedPhotos[0];imageThumbnail=imageUrl;}const id="studio_"+crypto.randomUUID().replace(/-/g,"");const now=Date.now();const data={uid:user.uid,username:clean(identity.username),usernameLower:clean(identity.usernameLower||identity.username).replace(/^@/,"").toLowerCase(),authorName:clean(identity.name||identity.username||user.displayName||""),caption:clean(caption),imageUrl:imageUrl||null,imageKey:imageKey||null,imageUrls:sharedPhotos.length?sharedPhotos:imageUrl?[imageUrl]:[],imageKeys:imageKey?[imageKey]:[],photoContentHash:photoHash||null,mediaItems:sharedPhotos.length?sharedPhotos.map((url,index)=>({index,url,key:null,thumbnailUrl:url})):imageUrl?[{index:0,url:imageUrl,key:imageKey||null,thumbnailUrl:imageThumbnail||imageUrl}]:[],thumbnailUrl:imageThumbnail||imageUrl||null,source:clean(source||"studio").toLowerCase(),sourcePostId:id,sourceUrl:clean(sourceUrl)||null,linkTitle:clean(title)||"",mediaType:imageUrl?"IMAGE":"TEXT",orbitImported:false,studioImported:true,state:"draft",archiveState:"saved",sourceCreatedAtMs:now,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};const saved=await (await postWriter())(user.uid,id,data,{archiveState:"saved"});return {id,...saved}}
window.__biglwaCollectivePublish={createStudioDraft,createFeedDraft,uploadBlob,linkPreview};