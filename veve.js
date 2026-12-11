/* Veve — Big LWA's opt-in discovery wall.
 * Public posts are queried from Firestore; there is no fabricated engagement,
 * rented advertisement or unauthorized private Orbit/Sqwib/room content. */
(()=>{
  if(window.BigLWAVeve)return;
  const CDN='https://www.gstatic.com/firebasejs/12.18.0/';
  const groups=['politc','photos','sqwibs','pinterest','rooms','games','books','cinema','closet','mcm','ads'];
  const names={photos:'collective photos',sqwibs:'sqwib',pinterest:'pinterest vibe',rooms:'the lounge',politc:'politc',mcm:'mcm',games:'arcade',books:'books',cinema:'movies & stream',closet:'closet',ads:'sponsored'};
  const route={rooms:'rooms',politc:'politc',mcm:'calendar',games:'games',books:'library',cinema:'stream',closet:'closet',pinterest:'boards',photos:'feed',sqwibs:'notes'};
  const e=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl=v=>{try{const p=new URL(String(v||''));return p.protocol==='https:'?p.href:''}catch{return ''}};
  const time=x=>typeof x==='number'?x:(x?.toMillis?.()||Date.parse(x||'')||0);
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const order=arr=>[...new Set(arr.filter(x=>groups.includes(x)))].concat(groups.filter(x=>!arr.includes(x)));
  const defaults={sections:groups,enabled:groups.filter(x=>x!=='ads'),sort:'latest'};
  // DeviantArt's public Deviations RSS is CORS-enabled. Read it directly in
  // the browser: no product credentials, token exchange or new server route.
  const DA_FEED='https://backend.deviantart.com/rss.xml?q=dailydeviation&order=5&limit=8';
  const DA_DAILY_PAGE='https://www.deviantart.com/dailydeviations';
  const daDecode=value=>String(value??'')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"')
    .replace(/&#(?:39|0x27);/gi,"'").replace(/&#38;/g,'&').replace(/&amp;/g,'&');
  const daText=(xml,tag)=>{
    const match=String(xml).match(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag+'>','i'));
    return match?daDecode(match[1]).trim():'';
  };
  const daAttr=(xml,tag,name)=>{
    const match=String(xml).match(new RegExp('<'+tag+'\\b[^>]*\\b'+name+'="([^"]*)"','i'));
    return match?daDecode(match[1]).trim():'';
  };
  const daHttps=value=>{
    try{const url=new URL(String(value||''));return url.protocol==='https:'?url.href:''}
    catch{return ''}
  };
  function parseDeviantArtDaily(xml){
    const rows=[];
    for(const item of String(xml||'').matchAll(/<item>([\s\S]*?)<\/item>/gi)){
      const block=item[1];
      if(daText(block,'media:rating').toLowerCase()!=='nonadult')continue;
      const url=daHttps(daText(block,'link'));
      if(!/^https:\/\/(?:www\.)?deviantart\.com\//i.test(url))continue;
      const thumbs=[...block.matchAll(/<media:thumbnail\b[^>]*\burl="([^"]*)"/gi)].map(m=>daDecode(m[1]));
      const image=daHttps(daAttr(block,'media:content','url')||
        thumbs.find(x=>/w_300|h_900/i.test(x))||thumbs[thumbs.length-1]||'');
      if(!image)continue;
      const credits=[...block.matchAll(/<media:credit\b[^>]*>([\s\S]*?)<\/media:credit>/gi)]
        .map(m=>daDecode(m[1]).trim()).filter(Boolean);
      const author=credits.find(value=>!/^https?:/i.test(value))||'DeviantArt artist';
      const title=daText(block,'media:title')||daText(block,'title')||'Daily Deviation';
      const width=Number(daAttr(block,'media:content','width')||daAttr(block,'media:thumbnail','width'))||0;
      const height=Number(daAttr(block,'media:content','height')||daAttr(block,'media:thumbnail','height'))||0;
      const ratio=width>0&&height>0?width/height:0;
      rows.push({
        id:'deviantart:'+(url.match(/\/art\/[^/"\s]+-(\d+)/i)?.[1]||rows.length+1),
        source:'deviantart',title:title.slice(0,180),author:author.slice(0,120),
        url,image,ratio:ratio>=.35&&ratio<=3?ratio:0,
        published:Date.parse(daText(block,'pubDate'))||0
      });
    }
    return rows;
  }
  let daCache=[],daCachedAt=0,daPending=null,daLastAttempt=0;
  async function deviantArtDaily(limit=8,force=false){
    const count=clamp(Number(limit)||8,0,12);
    if(!force&&daCache.length&&Date.now()-daCachedAt<300000)return daCache.slice(0,count);
    if(daPending)return (await daPending).slice(0,count);
    daLastAttempt=Date.now();daPending=(async()=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),9000);
      try{
        const response=await fetch(DA_FEED,{signal:controller.signal,mode:'cors',credentials:'omit',cache:'no-store'});
        if(!response.ok)throw Error('DeviantArt feed '+response.status);
        const parsed=parseDeviantArtDaily(await response.text());
        if(!parsed.length)throw Error('No eligible Daily Deviations returned');
        daCache=parsed;
        daCachedAt=Date.now();
        return daCache;
      }finally{clearTimeout(timer)}
    })().catch(error=>{daCachedAt=0;throw error}).finally(()=>{daPending=null});
    return (await daPending).slice(0,count);
  }
  const INTEREST_TERMS={
    'Style & fashion':['fashion','style','outfit','designer','runway','model','wardrobe','streetwear','couture'],
    'Music':['music','song','album','artist','record','sound','concert','rap','r&b','dj'],
    'Visual art':['art','artwork','drawing','illustration','painting','gallery','artist'],
    'Photography':['photo','camera','portrait','film photo','photography'],
    'Film & television':['film','movie','cinema','series','television','tv','animation'],
    'Games':['game','gaming','arcade','puzzle','playthrough'],
    'Books & literature':['book','literature','author','novel','read','poetry'],
    'Writing & poetry':['writing','poem','poetry','writing prompt','story','journal','sqwib'],
    'Politics & civic life':['politics','election','civic','candidate','policy','organizing'],
    'History':['history','historical','archive','heritage'],
    'Education':['education','school','learning','study','university'],
    'Culture & heritage':['culture','heritage','community','tradition','diaspora'],
    'Technology':['technology','tech','ai','computer','software','coding'],
    'Design':['design','graphic','interface','architecture','typography'],
    'Beauty':['beauty','makeup','skin','nails','hair'],
    'Sports':['sports','basketball','football','soccer','athlete','nba'],
    'Food':['food','recipe','cooking','restaurant','baking'],
    'DIY & making':['diy','craft','maker','tutorial','handmade','build'],
    'Comedy':['comedy','joke','funny','humor','meme'],
    'Nature':['nature','outdoors','plants','environment','animal']
  };
  const readingPicks=[
    ['84','Frankenstein','Mary Shelley'],
    ['23','Narrative of the Life of Frederick Douglass','Frederick Douglass'],
    ['1342','Pride and Prejudice','Jane Austen']
  ].map(([number,title,author])=>({
    id:'gutenberg:'+number,kind:'book',title,author,
    url:'https://www.gutenberg.org/ebooks/'+number,source:'Project Gutenberg'
  }));
  readingPicks.push({id:'isbn:9780807047408',kind:'book',title:'White Fragility',author:'Robin DiAngelo',url:'https://www.penguinrandomhouse.com/books/566247/white-fragility-by-robin-diangelo/',source:'Publisher · editorial reading pick',detail:'Explore the author’s account of white defensiveness alongside Black scholarship.',external:true},{id:'gutenberg:408',kind:'book',title:'The Souls of Black Folk',author:'W. E. B. Du Bois',url:'https://www.gutenberg.org/ebooks/408',source:'Project Gutenberg',detail:'Race, citizenship and double consciousness.'});
  const state={items:[],sqwibs:[],resqwibs:[],daily:[],interests:[],sensitivity:'general',loadError:'',prefs:null,uid:'',loading:false,mounted:null,renderGen:0,showSettings:false,active:'all',sourceCounts:new Map(),initialReady:false,loadStage:'Connecting to public collections…'};
  let firebasePromise=null;
  async function fb(){
    if(!firebasePromise)firebasePromise=Promise.all([
      import(CDN+'firebase-app.js'),import(CDN+'firebase-auth.js'),import(CDN+'firebase-firestore.js')
    ]).then(([a,b,f])=>{
      const app=a.getApps()[0];if(!app)throw Error('BIG LWA account services are still loading.');
      return {auth:b.getAuth(app),db:f.getFirestore(app),...f};
    }).catch(err=>{firebasePromise=null;throw err});
    const f=await firebasePromise;await f.auth.authStateReady();return f;
  }
  function localKey(){return 'biglwaVevePreferences:v1:'+(state.uid||'guest')}
  function validPrefs(p){
    const settings=p&&typeof p==='object'?p:{};
    return {
      sections:order(Array.isArray(settings.sections)?settings.sections:defaults.sections),
      enabled:[...new Set(Array.isArray(settings.enabled)?settings.enabled.filter(x=>groups.includes(x)).concat(Array.isArray(settings.sections)&&!settings.sections.includes('cinema')?['cinema']:[]):defaults.enabled)],
      sort:['latest','popular','daily','for-you'].includes(settings.sort)?settings.sort:'latest'
    };
  }
  async function restorePrefs(){
    try{const f=await fb();state.uid=f.auth.currentUser?.uid||''}catch{state.uid=''}
    let local;try{local=JSON.parse(localStorage.getItem(localKey())||'null')}catch{}
    state.prefs=validPrefs(local);
    if(state.uid){
      try{
        const f=await fb(),snap=await f.getDoc(f.doc(f.db,'users',state.uid));
        if(snap.exists()){
          const owned=snap.data(),intro=owned.lwaOnboarding||{};
          state.interests=Array.isArray(intro.interests)?intro.interests.filter(v=>INTEREST_TERMS[v]).slice(0,12):[];
          state.sensitivity=['general','mature','permitted'].includes(intro.sensitivity)?intro.sensitivity:'general';
          if(owned.vevePrefs){
            state.prefs=validPrefs(owned.vevePrefs);
            localStorage.setItem(localKey(),JSON.stringify(state.prefs));
          }else if(state.interests.length&&(!local||!local.sort)){
            state.prefs.sort='for-you'; // Explicit choices seed the first discovery sort.
          }
        }
      }catch{/* Local choices remain usable while account preferences are unavailable. */}
    }
  }
  async function savePrefs(){
    state.prefs=validPrefs(state.prefs);
    try{localStorage.setItem(localKey(),JSON.stringify(state.prefs))}catch{}
    if(!state.uid)return 'Saved on this device. Sign in to sync preferences.';
    try{
      const f=await fb();
      if(f.auth.currentUser?.uid!==state.uid)throw Error('Account changed.');
      await f.setDoc(f.doc(f.db,'users',state.uid),{vevePrefs:state.prefs},{merge:true});
      return 'Veve preferences saved to your Big LWA account.';
    }catch{return 'Saved on this device. Account syncing is unavailable right now.'}
  }
  function score(p){
    const keys=['likeCount','likes','saves','saveCount','resqwibCount','commentCount','views'];
    return keys.reduce((n,key)=>n+Math.max(0,Number(p[key])||0),0);
  }
  const sensitivityRank={general:0,mature:1,permitted:2};
  function allowedPost(p){
    const label=String(p?.contentRating||p?.sensitivity||p?.contentWarning||'').toLowerCase();
    const risk=p?.isSensitive===true||p?.isMature===true||['mature','sensitive','violence','strong-themes'].includes(label)?1:0;
    // Explicit/age-gated content is not made eligible just by selecting a preference.
    if(p?.ageRestricted===true||p?.adultOnly===true||['adult','explicit','nsfw','18+'].includes(label))return false;
    return risk<=sensitivityRank[state.sensitivity||'general'];
  }
  function affinity(p){
    if(!state.interests.length)return 0;
    const tags=Array.isArray(p?.tags)?p.tags.join(' '):String(p?.tags||'');
    const topics=Array.isArray(p?.topics)?p.topics.join(' '):String(p?.topics||'');
    const words=[p?.title,p?.caption,p?.description,p?.category,tags,topics,p?.hashtags].filter(Boolean).join(' ').toLowerCase();
    return state.interests.reduce((total,interest)=>{
      const terms=INTEREST_TERMS[interest]||[];
      return total+(terms.some(term=>new RegExp('(?:^|[^a-z])'+term.replace(/[.*+?^{}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z])','i').test(words))?1:0);
    },0);
  }
  function rank(list){
    const sort=state.prefs?.sort||'latest';
    return [...list].filter(allowedPost).sort((a,b)=>{
      if(sort==='for-you'&&state.interests.length){const delta=affinity(b)-affinity(a);if(delta)return delta;}

      if(sort==='popular'){const delta=score(b)-score(a);if(delta)return delta;}
      if(sort==='daily'){
        const day=new Date().toISOString().slice(0,10);
        const hash=x=>{let h=2166136261;for(const c of day+String(x.id||'')){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0;};
        return hash(a)-hash(b);
      }
      const dateDiff=time(b.createdAt||b.sourceCreatedAt)-time(a.createdAt||a.sourceCreatedAt);
      return dateDiff||String(a.id||'').localeCompare(String(b.id||''));
    });
  }
  // Collapse repeat imports only when owner, source media and provenance agree.
  // Two accounts repinning the same image are independent contributions.
  // Distinct Board and original Pin records are kept if the source confirms both.
  function uniquePublicPhotos(rows){
    const seen=new Set(),output=[];
    const pinId=post=>{
      const id=String(post.sourcePostId||'').trim();
      if(/^\d{6,25}$/.test(id))return id;
      try{
        const u=new URL(post.sourceUrl||'');
        if(!/(^|\.)pinterest\./.test(u.hostname))return '';
        return u.pathname.match(/^\/pin\/(\d{6,25})(?:\/|$)/)?.[1]||'';
      }catch{return ''}
    };
    for(const post of rows){
      if(String(post.source||'').toLowerCase()!=='pinterest'){output.push(post);continue}
      const owner=String(post.uid||'').trim(),pid=pinId(post);
      const fingerprint=String(post.sourceImageFingerprint||'');
      const origin=post.pinterestOriginVerified===true&&['created','board'].includes(post.pinterestOrigin)?
        post.pinterestOrigin:'unknown';
      const media=/^pinimg:[a-f0-9]{16,64}$/.test(fingerprint)?fingerprint:'';
      const key=owner&&(pid||media)?owner+'|'+origin+'|'+(media||'pin:'+pid):'';
      if(key&&seen.has(key))continue;
      if(key)seen.add(key);
      output.push(post);
    }
    return output;
  }
  function loadProgress(stage){
    state.loadStage=stage;
    document.dispatchEvent(new CustomEvent('biglwa:veve-load-state',{detail:{stage,ready:state.initialReady,loading:state.loading}}));
  }
  let inFlightLoad=null, publicCursor=null, publicHasMore=false, publicPagePending=null;
  const publicPageSize=48;
  async function nextPublicPage(reset=false){
    if(publicPagePending)return publicPagePending;
    if(!reset&&!publicHasMore)return false;
    publicPagePending=(async()=>{
      const f=await fb();
      const constraints=[f.where('state','==','approved'),f.where('veveFeatured','==',true),f.where('veveOptOut','==',false)];
      if(!reset&&publicCursor)constraints.push(f.startAfter(publicCursor));
      const rows=await f.getDocs(f.query(f.collection(f.db,'posts'),...constraints,f.limit(publicPageSize)));
      publicCursor=rows.docs[rows.docs.length-1]||null;
      publicHasMore=rows.docs.length===publicPageSize;
      const incoming=rows.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.state==='approved'&&p.visibility!=='private'&&p.veveOptOut!==true);
      const byId=new Map((reset?[]:state.items).map(p=>[p.id,p]));
      for(const post of incoming)byId.set(post.id,post);
      state.items=uniquePublicPhotos([...byId.values()]);
      state.sourceCounts=new Map();
      for(const p of state.items){
        if(String(p.source||'').toLowerCase()!=='pinterest')continue;
        const key=String(p.sourcePostId||p.sourceUrl||'').trim(),owner=String(p.uid||'').trim();
        if(key&&owner){if(!state.sourceCounts.has(key))state.sourceCounts.set(key,new Set());state.sourceCounts.get(key).add(owner);}
      }
      return rows.docs.length>0;
    })();
    try{return await publicPagePending}finally{publicPagePending=null}
  }
  async function load(force=false){
    // Repeated feed-ready / route events must await the same request.
    // Otherwise the later refresh paints an empty wall and discards the
    // earlier result due to its generation counter.
    if(inFlightLoad)return inFlightLoad;
    if(!force&&state.lastCheckedAt&&Date.now()-state.lastCheckedAt<60000){state.loading=false;return;}
    inFlightLoad=(async()=>{
    state.loading=true;state.loadError='';
    loadProgress('Loading public posts…');
    try{
      if(publicPagePending)await publicPagePending.catch(()=>{});
      await nextPublicPage(true);
    }catch(err){publicCursor=null;publicHasMore=false;state.items=[];state.loadError='Collective photos could not load: '+(err?.message||'Try refreshing');}
    loadProgress('Loading public Sqwidz…');
    try{
      if(window.BigLWASqwibs){
        const pub=await window.BigLWASqwibs.publicSqwibs(70).catch(()=>[]);
        const fresh=await window.BigLWASocial?.veve?.().catch(()=>[])||[];
        state.sqwibs=pub.concat(fresh);
        const resh=pub.some(p=>p.allowResqwib===true)?await window.BigLWASqwibs.publicResqwibs().catch(()=>[]):[];
        state.resqwibs=resh.filter(r=>pub.some(p=>p.id===r.sourceId&&p.allowResqwib===true));
      }else{state.sqwibs=[];state.resqwibs=[]}
    }catch(err){state.sqwibs=[];state.resqwibs=[];state.loadError+=(state.loadError?' ':'')+'Sqwib discovery is not available until its security rules are published.';}
    loadProgress('Loading DeviantArt daily deviations…');
    try{state.daily=await deviantArtDaily(8,force)}catch{state.daily=daCache.slice(0,8);state.loadError+=(state.loadError?' ':'')+'Daily Deviations source unavailable'+(state.daily.length?' · showing last fetched art.':'.');}
    state.lastCheckedAt=Date.now();
    state.loading=false;
    loadProgress('Arranging your Veve…');
    })();
    try{return await inFlightLoad}finally{inFlightLoad=null}
  }
  const videoFile=x=>/\.(mp4|webm|m4v|mov)(?:\?|#|$)/i.test(String(x||''));
  function video(post){
    const pieces=Array.isArray(post.mediaItems)?post.mediaItems:[];
    return [post.videoUrl,post.video_url,post.mediaUrl,...pieces.filter(x=>x&&(x.isPicture===false||/^video/i.test(x.mediaType||x.type||''))).map(x=>x.url),
      ...(Array.isArray(post.imageUrls)?post.imageUrls:[])].map(safeUrl).find(x=>videoFile(x))||'';
  }
  // Match Collective Feed's managed Orbit key resolution, not just imageUrl.
  // Only already approved public posts are passed into these renderers.
  const orbitBase='https://biglwa-instagram-api.leianmulatre-284.workers.dev';
  const orbitFromKey=key=>{
    const clean=String(key||'').replace(/^orbit\//,'');
    return /^[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(clean)?orbitBase+'/media/orbit/'+clean:'';
  };
  function picture(post){
    const pieces=Array.isArray(post.mediaItems)?post.mediaItems:[];
    const urls=[
      ...pieces.flatMap(x=>x?[x.url,x.thumbnailUrl,orbitFromKey(x.key)]:[]),
      ...(Array.isArray(post.imageUrls)?post.imageUrls:[]),
      ...(Array.isArray(post.imageKeys)?post.imageKeys.map(orbitFromKey):[]),
      post.imageUrl,orbitFromKey(post.imageUrlKey),post.thumbnailUrl
    ];
    const usable=urls.map(safeUrl).filter(x=>x&&!videoFile(x));
    // Instagram/Pinterest Orbit imports must use the durable copy, not a
    // short-lived provider CDN URL that looks valid but fails when displayed.
    if(post?.orbitImported&&['instagram','pinterest'].includes(String(post.source||'').toLowerCase())){
      const managed=usable.find(x=>{
        try{const u=new URL(x);return u.origin===orbitBase&&/^\/media\/orbit\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(u.pathname)}
        catch{return false}
      });
      return managed||'';
    }
    return usable[0]||'';
  }
  function videoEmbed(post){
    const link=safeUrl(post.sourceUrl||post.permalink||'');
    try{
      const u=new URL(link);
      if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)){
        const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname.startsWith('/shorts/')?u.pathname.split('/')[2]:u.searchParams.get('v');
        if(/^[a-zA-Z0-9_-]{11}$/.test(id||''))return 'https://www.youtube-nocookie.com/embed/'+id;
      }
      if(u.hostname==='www.tiktok.com'||u.hostname==='tiktok.com'||u.hostname==='m.tiktok.com'){
        const m=u.pathname.match(/\/video\/(\d{9,25})/);
        if(m)return 'https://www.tiktok.com/player/v1/'+m[1];
      }
      if(u.hostname==='www.instagram.com'||u.hostname==='instagram.com'){
        const m=u.pathname.match(/^\/(reel|p|tv)\/([A-Za-z0-9_-]+)\/?/);
        if(m&&(m[1]!=='p'||post.isVideo===true||(post.mediaItems||[]).some(x=>x?.isPicture===false||/^video/i.test(x?.mediaType||''))))return 'https://www.instagram.com/'+m[1]+'/'+m[2]+'/embed/';
      }
      if(u.hostname==='vimeo.com'){
        const id=u.pathname.split('/').filter(Boolean)[0];
        if(/^\d+$/.test(id||''))return 'https://player.vimeo.com/video/'+id;
      }
    }catch{}
    return '';
  }
  function usage(post){
    if(String(post.source||'').toLowerCase()!=='pinterest')return '';
    const ids=state.sourceCounts.get(String(post.sourcePostId||post.sourceUrl||''))?.size||0;
    // Counts are based on the loaded public sample, not a claim about all members.
    return ids>=10?(Math.floor(ids/10)*10)+'+ public accounts':ids>0?'under 10 public accounts':'';
  }
  function sectionBar(key,extra=''){
    return '<div class="veve-section-heading"><h2>'+e(names[key])+'</h2>'+extra+'</div>';
  }
  function boardPin(post){
    if(String(post.source||'').toLowerCase()!=='pinterest')return null;
    const source=String(post.sourcePostId||'').trim();
    const url=safeUrl(post.sourceUrl||post.permalink);
    const linked=url.match(/^https:\/\/(?:www\.)?pinterest\.com\/pin\/(\d{6,25})\/?(?:[?#].*)?$/i)?.[1];
    const id=linked||(/^\d{6,25}$/.test(source)?source:'');
    return id?{id,url:'https://www.pinterest.com/pin/'+id+'/'}:null;
  }
  function photoMarkup(post,section){
    const url=picture(post),direct=video(post),embed=videoEmbed(post),src=String(post.source||'BIG LWA').toLowerCase();
    if(!url&&!direct&&!embed)return '';
    if(post.aiGenerated===true||/\b(?:ai[- ]generated|ai[- ]art|made with midjourney)\b/i.test(String(post.caption||post.title||'')))return '';
    const label=src==='deviantart'?'DeviantArt':src==='pinterest'?'Pinterest':src==='instagram'?'Instagram':src==='tiktok'?'TikTok':src==='facebook'?'Facebook':src==='youtube'?'YouTube':'Big LWA';
    const caption=String(post.caption||post.title||'').slice(0,240);
    const clip=Boolean(direct||embed),single=(Array.isArray(post.mediaItems)?post.mediaItems.length<=1:true);
    const ratio=Number(post.aspectRatio||post.videoAspectRatio||0);
    const match=single&&(!ratio||ratio>.15&&ratio<5);
    // Resolve media dimensions before interpolating them into the card markup.
    // Accessing a later const here used to abort the entire public media wall.
    const displayRatio=Number(post.aspectRatio||post.imageAspectRatio||
      (Number(post.imageWidth)>0&&Number(post.imageHeight)>0?Number(post.imageWidth)/Number(post.imageHeight):0));
    const validRatio=Number.isFinite(displayRatio)&&displayRatio>=.35&&displayRatio<=3;
    const videoMarkup=direct&&match
      ?'<video class="veve-inline-video" src="'+e(direct)+'" '+(url?'poster="'+e(url)+'" ':'')+'data-viewport-autoplay muted loop playsinline controls preload="none"></video>'
      :url?'<img src="'+e(url)+'"'+(validRatio?' data-media-aspect="'+displayRatio+'"':'')+' loading="lazy" decoding="async" alt="'+e(caption||'Published collective media')+'">':
         '<div class="veve-video-fallback">Video preview</div>';
    const sourceKind=src==='pinterest'&&post.pinterestOriginVerified===true&&
      ['created','board'].includes(post.pinterestOrigin)?post.pinterestOrigin:'unknown';
    return '<article class="veve-tile veve-photo" data-veve-origin="'+e(src)+'" data-veve-pin-kind="'+e(sourceKind)+'" data-veve-post="'+e(post.id)+'">'+
      '<div class="veve-photo-frame"'+(validRatio?' style="--lwa-image-aspect:'+displayRatio+'"':'')+'>'+videoMarkup+
      '<span class="veve-provider">'+e(label)+'</span>'+
      '<span class="veve-lights"><button type="button" data-veve-view="'+e(post.id)+'" aria-label="Enlarge or play media" title="View in Veve"></button></span>'+
      '</div>'+
      (url&&boardPin(post)?
       '<button type="button" class="veve-pin-board-action" data-veve-save-board="'+e(post.id)+'" aria-label="Save to board" title="Save to board">⊞</button>':'')+
      '</article>';
  }
  function sqwibMarkup(p,reshared=false){
    if(p.id.startsWith('sz_'))return '<article class="veve-tile veve-note" data-veve-sqwib="'+e(p.id)+'"><div class="veve-note-head"><span>Sqwidz · @'+e(p.username)+'</span></div>'+window.BigLWASocial.mediaMarkup(p)+'<p>'+e(p.text.slice(0,900))+'</p><button type="button" data-veve-open-sqwidz="'+e(p.id)+'">Open Sqwib · reply, float, fish ↗</button></article>';
    const allowed=p.allowResqwib===true,own=state.uid&&p.uid===state.uid;
    const iResqwibbed=!!state.uid&&state.resqwibs.some(r=>r.uid===state.uid&&r.sourceId===p.id);
    return '<article class="veve-tile veve-note" data-veve-sqwib="'+e(p.id)+'">'+
      '<div class="veve-note-head"><span>sqwib · public</span>'+(reshared?'<b>resqwibbed</b>':'')+'</div>'+
      '<p>'+e(String(p.text||'').slice(0,1200))+'</p>'+
      '<div class="veve-note-actions">'+
      (allowed&&!own?'<button type="button" data-veve-reshare="'+e(p.id)+'" aria-label="'+(iResqwibbed?'Undo resqwib':'Resqwib this note')+'">↻ '+(iResqwibbed?'undo resqwib':'resqwib')+'</button>':
       own?'<span>your sqwib</span>':'<span>resqwibs disabled by author</span>')+'</div></article>';
  }
  function quickCard(kind,title,detail,destination,footer=''){
    return '<article class="veve-tile veve-resource veve-resource-'+e(kind)+'"><span class="veve-eyebrow">'+e(kind)+'</span>'+
      '<h3>'+e(title)+'</h3><p>'+e(detail)+'</p>'+
      (destination?'<button type="button" class="veve-card-hit" data-veve-route="'+e(destination)+'" aria-label="Explore '+e(title)+' in Big LWA"></button>':'')+
      (footer?'<small>'+e(footer)+'</small>':'')+'</article>';
  }
  function nextFederalElection(){
    const now=new Date();let year=now.getFullYear();
    if(year%2!==0)year++;
    const election=y=>{
      const d=new Date(y,10,1,12,0,0);
      const firstMonday=1+((1-d.getDay()+7)%7);
      return new Date(y,10,firstMonday+1,12,0,0);
    };
    let date=election(year);
    if(now>date)date=election(year+=2);
    const days=Math.max(0,Math.ceil((date-now)/86400000));
    return {days,label:date.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})};
  }
  function dailyPosts(){return state.daily.map(item=>({id:item.id,source:'deviantart',title:item.title,caption:item.title+' · by '+item.author,author:item.author,imageUrl:item.image,sourceUrl:item.url,aspectRatio:item.ratio,sourceCreatedAt:item.published,category:'visual art',dailyDeviation:true}));}
  function findPhoto(id){return [...state.items,...dailyPosts()].find(p=>String(p.id)===String(id));}
  function blocks(key){
    if(key==='photos'){
      const available=rank(state.items).filter(p=>picture(p)||video(p)||videoEmbed(p));
      const art=rank(dailyPosts()).slice(0,8);
      const photos=[...available.filter(p=>p.veveFeatured===true),...available.filter(p=>p.veveFeatured!==true)];
      const positions=art.map((_,i)=>Math.floor((i+1)*photos.length/(art.length+1)));
      for(let i=art.length-1;i>=0;i--)photos.splice(positions[i],0,art[i]);
      return photos.length?photos.map(p=>photoMarkup(p,key)).join(''):quickCard('photos','Your collective is taking shape','Only actually published images appear here. Private Orbit imports and drafts remain in Archive.','feed');
    }
    if(key==='pinterest'){
      const rows=rank(state.items).filter(p=>String(p.source||'').toLowerCase()==='pinterest'&&picture(p));
      return rows.length?rows.map(p=>photoMarkup(p,key)).join(''):quickCard('pinterest','A Pinterest-inspired discovery wall','Connect Pinterest in Orbit and publish chosen Pins before they can appear here.','boards');
    }
    if(key==='sqwibs'){
      const allowed=new Map(state.sqwibs.map(p=>[p.id,p]));
      const notes=rank(state.sqwibs).map(p=>sqwibMarkup(p));
      const reshares=state.resqwibs.slice(0,8).map(r=>allowed.get(r.sourceId)).filter(p=>p?.allowResqwib&&allowedPost(p)).map(p=>sqwibMarkup(p,true));
      return notes.concat(reshares).join('')||quickCard('sqwib','No public Sqwibs yet','Write a private Sqwib, then explicitly publish it and decide whether resqwibing is allowed.','notes');
    }
    if(key==='rooms')return quickCard('lounge','the lounge','Browse the room list and join a conversation. Current room messages are local prototypes, not verified live streams.','rooms','Live status will appear only when real room synchronization is available.');
    if(key==='politc'){
      const accountability=quickCard('hunting-season','WANTED · corporate accountability','Follow documented corporate ownership, lobbying and consumer ethics in Hunting Season.','politc','Public records · no personal targeting')+quickCard('cunting-season','WANTED · community changemakers','Discover community organizers, researchers and public-interest initiatives in Cunting Season.','politc','Editorial spotlight');
      const x=nextFederalElection();
      return accountability+quickCard('politc',x.days+' days until the next U.S. federal general election',x.label+' · Election dates and eligibility vary by jurisdiction. See politc for resources.','politc');
    }
    if(key==='mcm'){
      const posts=rank(state.items).filter(p=>String(p.source||'').toLowerCase()==='mcm'&&picture(p));
      return posts.map(p=>photoMarkup(p,key)).join('')||quickCard('mcm','mcm community picks','Find MCM nominations in Calendar.','calendar');
    }
    if(key==='games')return [
      {label:'2048',id:'2048',image:'/assets/arcade/2048.svg',description:'Merge matching tiles to reach 2048.'},
      {label:'crossword',id:'crossword',image:'/assets/arcade/crossword.svg',description:'Fill the grid from the clues.'},
      {label:'culture quiz',id:'culture',image:'/assets/culture-quiz-cubes.png',description:'Explore the culture quiz in Arcade.'}
    ].map(game=>
      '<article class="veve-tile veve-game">'+
      '<button class="veve-game-cover" type="button" data-veve-game="'+e(game.id)+'" aria-label="Play '+e(game.label)+' in Big LWA">'+
      '<img loading="lazy" decoding="async" src="'+e(game.image)+'" alt="" aria-hidden="true">'+
      '<span class="veve-game-cover-title">'+e(game.label)+'</span>'+
      '</button>'+
      '<div class="veve-game-info"><span class="veve-eyebrow">arcade · playable here</span>'+
      '<h3>'+e(game.label)+'</h3><p>'+e(game.description)+'</p>'+
      '<button type="button" data-veve-game="'+e(game.id)+'">Play here ▶</button></div></article>').join('')+['Papers, Please','1979 Revolution: Black Friday','Never Alone (Kisima Inŋitchuŋa)'].map((title,i)=>'<article class="veve-tile veve-resource"><span class="veve-eyebrow">editorial game pick</span><h3>'+e(title)+'</h3><p>'+e(['Borders, bureaucracy and moral choices.','Political upheaval through an interactive historical narrative.','Iñupiat storytelling and cultural knowledge.'][i])+'</p><a href="https://store.steampowered.com/search/?term='+encodeURIComponent(title)+'" target="_blank" rel="noopener noreferrer">Find game ↗</a></article>').join('');
    if(key==='books'){
      return readingPicks.map(book=>{
        const saved=Boolean(window.__biglwaLibraryCatalog?.hasTitle(book));
        return '<article class="veve-tile veve-book"><div class="veve-book-header">'+
          '<span class="veve-eyebrow">'+e(book.external?'editorial reading pick':'public-domain reading pick')+'</span>'+
          '<button class="veve-bookmark" type="button" data-veve-bookmark="'+e(book.id)+'" aria-pressed="'+saved+'" aria-label="Bookmark '+e(book.title)+' in Library" title="'+(saved?'Saved to Library':'Save to Library')+'">'+
          '<svg aria-hidden="true" width="17" height="19" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 2.5h12v17l-6-4-6 4z"/></svg></button></div>'+
          '<h3>'+e(book.title)+'</h3><p>'+e(book.author)+'</p>'+(book.detail?'<p>'+e(book.detail)+'</p>':'')+(book.external?'<a href="'+e(book.url)+'" target="_blank" rel="noopener noreferrer">Publisher / reading options ↗</a>':'<button type="button" data-veve-reader="'+e(book.url)+'">Preview reading ↗</button>')+'</article>';
      }).join('');
    }
    if(key==='cinema')return cinemaRows().map(cinemaMarkup).join('');
    if(key==='closet')return quickCard('closet','community closet','Browse your closet space. Member listings are not treated as publicly available until their owners choose to publish them.','closet');
    if(key==='ads')return quickCard('sponsored','No sponsored placements','Veve will identify paid placements clearly. Nothing is labeled as sponsored until a genuine approved campaign exists.',null);
    return '';
  }

  // Reviewed chart selections, not a live IMDb ranking or paid placements.
  const cinemaPicks=[
    {id:'cinema:getout',title:'Get Out',year:'2017',source:'BIG LWA editorial · race and horror',credit:'Universal Pictures',videoId:'sRfnevzM9kQ',color:'history'},
    {id:'cinema:darwin',title:"Darwin's Nightmare",year:'2004',source:'BIG LWA editorial · globalization',color:'history'},
    {id:'cinema:13th',title:'13th',year:'2016',source:'BIG LWA editorial · criminal justice',color:'history'},
    {id:'cinema:hunger',title:'The Hunger Games: Sunrise on the Reaping',year:'2026',source:'IMDb chart pick · Nov 30, 2026',credit:'Lionsgate Movies',videoId:'fS35YSjopjE',color:'imdb'},
    {id:'cinema:odyssey',title:'The Odyssey',year:'2026',source:'IMDb chart pick · Nov 30, 2026',credit:'Universal Pictures',videoId:'f_bKjZeJBBI',color:'imdb'},
    {id:'cinema:st5',title:'Stranger Things 5',year:'2025',source:'Stream · television',credit:'Netflix',videoId:'PssKpzB0Ah0',color:'stream'},
    {id:'cinema:baldwin',title:'I Am Not Your Negro',year:'2016',source:'Historical / classroom cinema',credit:'Magnolia Pictures',videoId:'rNUYdgIyaPM',color:'history'},
    {id:'cinema:metropolis',title:'Metropolis',year:'1927',source:'Film history / classroom cinema',credit:'Kino Lorber',videoId:'7PFNr-1svDk',color:'history'},
    {id:'cinema:moonlight',title:'Moonlight',year:'2016',source:'Film studies / classroom cinema',credit:'A24',videoId:'9NJj12tJzqc',color:'history'}
  ];
  const filmTitle=value=>String(value||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function cinemaRows(){
    const account=window.BigLWAAccountStorage;
    const own=!!state.uid&&account?.uid===state.uid&&!document.documentElement.classList.contains('biglwa-preview-mode')&&!window.BigLWAStudioPreview?.state?.()?.active;
    const saved=own?(window.__biglwaLibraryCatalog?.privateMovies?.(state.uid)||[]):[];
    const personal=saved.slice(0,5).map(item=>{
      const match=cinemaPicks.find(p=>filmTitle(p.title)===filmTitle(item.title)&&(!item.year||p.year===String(item.year)));
      return {...match,id:'library:'+item.id,title:item.title,year:String(item.year||match?.year||''),source:'Your Library · private',color:'library',private:true,videoId:match?.videoId||'',credit:match?.credit||''};
    });
    const used=new Set(personal.map(p=>filmTitle(p.title)+'|'+p.year));
    return [...personal,...cinemaPicks.filter(p=>!used.has(filmTitle(p.title)+'|'+p.year))];
  }
  function cinemaMarkup(item){
    const image=/^[\w-]{11}$/.test(item.videoId||'')?'https://i.ytimg.com/vi/'+item.videoId+'/mqdefault.jpg':'';
    return '<article class="veve-tile veve-cinema" data-cinema-color="'+e(item.color)+'"><button type="button" class="veve-film-case" data-veve-cinema="'+e(item.id)+'" aria-haspopup="dialog" aria-label="Open trailer for '+e(item.title)+'"><span class="veve-case-spine" aria-hidden="true"></span><span class="veve-case-cap" aria-hidden="true"><img src="/assets/loading-blocks-pixel-20261029.png" alt="" width="24" height="24"></span><span class="veve-case-face"><span class="veve-case-art">'+(image?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+e(image)+'" alt="">':'')+'<span class="veve-case-play" aria-hidden="true">▶</span></span><strong>'+e(item.title)+'</strong><small>'+e(item.year||'Film')+' · '+e(image?'Official trailer':'Find trailer')+'</small></span></button><span class="veve-case-source">'+e(item.source)+'</span></article>';
  }
  function showCinemaTrailer(item,videoId,credit){
    if(!/^[\w-]{11}$/.test(videoId||''))return;
    const d=viewDialog(),stage=d.querySelector('#vevePreviewStage');
    stage.replaceChildren();
    const frame=document.createElement('iframe');frame.className='veve-embed-landscape';frame.title=item.title+' · trailer';
    frame.src='https://www.youtube-nocookie.com/embed/'+videoId+'?autoplay=1&rel=0';
    frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    const shell=document.createElement('div');shell.className='veve-embed-shell veve-embed-landscape';shell.append(frame);stage.append(shell);
    d.querySelector('#vevePreviewCaption').hidden=false;
    d.querySelector('#vevePreviewProvider').textContent=(credit||'Trailer source')+' · '+item.source;
    d.querySelector('#vevePreviewCaptionText').textContent=item.title+(item.year?' ('+item.year+')':'')+' · Trailer. Playback is subject to the publisher’s embedding permissions.';
    const original=d.querySelector('#vevePreviewOriginal');original.href='https://www.youtube.com/watch?v='+videoId;original.hidden=false;
    if(!d.open)d.showModal();
  }
  async function openCinema(item){
    if(!item)return;
    if(/^[\w-]{11}$/.test(item.videoId||'')){showCinemaTrailer(item,item.videoId,item.credit);return}
    const d=viewDialog(),stage=d.querySelector('#vevePreviewStage');stage.replaceChildren();
    const status=document.createElement('p');status.textContent='Finding an official trailer for '+item.title+'…';stage.append(status);
    d.querySelector('#vevePreviewCaption').hidden=true;const original=d.querySelector('#vevePreviewOriginal');original.hidden=true;
    if(!d.open)d.showModal();
    const matches=await (window.BigLWAStreamGuide?.findTrailerCandidates?.(item.title,item.year)||Promise.resolve([])).catch(()=>[]);
    if(!d.open||!status.isConnected)return;
    status.textContent=matches.length?'Choose the matching trailer from its publisher.':'No matching trailer was returned. You can search the original provider.';
    for(const match of matches){const b=document.createElement('button');b.type='button';b.className='veve-trailer-choice';b.textContent=match.title+' · '+match.creator;b.onclick=()=>showCinemaTrailer(item,match.videoId,match.creator);stage.append(b)}
    const search=document.createElement('a');search.href='https://www.youtube.com/results?search_query='+encodeURIComponent(item.title+' '+item.year+' official trailer');search.target='_blank';search.rel='noopener noreferrer';search.textContent='Search official trailers on YouTube ↗';stage.append(search);
  }

  function settingsMarkup(){
    if(!state.showSettings)return '';
    const p=state.prefs||validPrefs(null);
    return '<div class="veve-settings"><div class="veve-settings-title"><h2>shape your veve</h2><p>Arrange sections and choose what appears. Changes follow your account when syncing is available.</p></div>'+
      '<div class="veve-settings-grid">'+p.sections.map((key,i)=>
        '<div class="veve-setting-row"><label><input type="checkbox" data-veve-enabled="'+e(key)+'" '+(p.enabled.includes(key)?'checked':'')+'><span>'+e(names[key])+'</span></label>'+
        '<div class="veve-move"><button type="button" data-veve-move="'+e(key)+'" data-dir="-1" '+(i===0?'disabled':'')+' aria-label="Move '+e(names[key])+' earlier">↑</button>'+
        '<button type="button" data-veve-move="'+e(key)+'" data-dir="1" '+(i===p.sections.length-1?'disabled':'')+' aria-label="Move '+e(names[key])+' later">↓</button></div></div>'
      ).join('')+'</div><p class="veve-settings-note">Private drafts and archive-only media are never shared by changing these options.</p></div>';
  }
  const pan={delay:15,running:false,frame:0,grid:null,groups:[],scroller:null,last:0,elapsed:0,carry:0,lastInput:Date.now(),prompt:false};
  const reducedMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function panGrid(){return state.mounted?.querySelector('.veve-masonry')}
  function panVisible(grid){return !!grid?.isConnected&&grid.getClientRects().length>0&&document.visibilityState==='visible'&&!grid.closest('[hidden],[inert],[aria-hidden="true"]')&&!document.querySelector('dialog[open]')&&!state.showSettings}
  function panScroller(grid){for(let el=grid.parentElement;el&&el!==document.body;el=el.parentElement){if(/auto|scroll|overlay/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+8)return el}return document.scrollingElement||document.documentElement}
  function panViewport(scroller){return scroller===document.scrollingElement||scroller===document.documentElement?{top:0,bottom:window.innerHeight}:scroller.getBoundingClientRect()}
  function panGroups(grid){const cols=new Map();for(const tile of grid.children){if(!tile.matches('.veve-tile'))continue;const rect=tile.getBoundingClientRect(),x=Math.round(rect.left/4)*4;const group=cols.get(x)||[];group.push(tile);cols.set(x,group)}return [...cols.entries()].sort((a,b)=>a[0]-b[0]).map(([,tiles])=>tiles.sort((a,b)=>a.offsetTop-b.offsetTop))}

  function panStatus(){
   const root=state.mounted;if(!root)return;
   const b=root.querySelector('[data-veve-pan]'),p=root.querySelector('.veve-pan-prompt'),d=root.querySelector('[data-veve-pan-delay]');
   if(b){b.textContent=pan.running?'Ⅱ Pause pan':'▷ Start pan';b.setAttribute('aria-pressed',String(pan.running));b.disabled=reducedMotion()}
   if(d){d.value=String(pan.delay);d.disabled=reducedMotion()}
   if(p)p.hidden=!pan.prompt||pan.running||reducedMotion();
  }
  function stopPan(){
   if(pan.frame)cancelAnimationFrame(pan.frame);pan.frame=0;pan.running=false;pan.prompt=false;pan.lastInput=Date.now();
   for(const group of pan.groups)for(const tile of group)tile.style.removeProperty('--veve-pan-shift');
   pan.grid?.classList.remove('veve-is-panning');pan.grid=null;pan.groups=[];pan.scroller=null;panStatus();
  }
  function panTick(now){
   if(!pan.running||!panVisible(pan.grid)||reducedMotion()){stopPan();return}
   const dt=Math.max(0,Math.min(.05,(now-pan.last)/1000));pan.last=now;pan.elapsed+=dt;
   const sc=pan.scroller,view=panViewport(sc),remaining=Math.min(sc.scrollHeight-sc.clientHeight-sc.scrollTop,pan.grid.getBoundingClientRect().bottom-view.bottom);
   if(remaining<=2){stopPan();return}
   pan.carry+=dt*27;const step=Math.min(Math.floor(pan.carry),remaining);if(step>0){sc.scrollTop+=step;pan.carry-=step}
   // A gentle, bounded column parallax on top of the shared scroll.
   const mid=(pan.groups.length-1)/2;
   pan.groups.forEach((group,i)=>{const speed=(i%2===0?1:-1)*(3+Math.abs(i-mid)*2),shift=Math.max(-110,Math.min(110,-pan.elapsed*speed));for(const tile of group)tile.style.setProperty('--veve-pan-shift',shift.toFixed(2)+'px')});
   pan.frame=requestAnimationFrame(panTick);
  }

  function canPan(){
   const grid=panGrid();if(reducedMotion()||!panVisible(grid)||document.hasFocus?.()===false)return null;
   const scroller=panScroller(grid),view=panViewport(scroller),remaining=Math.min(scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop,grid.getBoundingClientRect().bottom-view.bottom);
   if(remaining<=24||grid.getBoundingClientRect().top>=view.bottom)return null;return {grid,scroller};
  }
  function startPan(){
   const t=canPan();if(!t){stopPan();return}
   pan.grid=t.grid;pan.groups=panGroups(t.grid);pan.scroller=t.scroller;pan.last=performance.now();pan.elapsed=0;pan.carry=0;pan.running=true;pan.prompt=false;
   pan.grid.classList.add('veve-is-panning');panStatus();pan.frame=requestAnimationFrame(panTick);
  }
  function idlePan(){
   if(pan.running)return;
   if(!pan.delay||!canPan()){if(pan.prompt){pan.prompt=false;panStatus()}pan.lastInput=Date.now();return}
   if(!pan.prompt&&Date.now()-pan.lastInput>=pan.delay*1000){pan.prompt=true;panStatus()}
  }
  function bindPan(){
   const input=ev=>{
    if(ev.target?.closest?.('.veve-pan-prompt,.veve-pan-control'))return;
    if(ev.type==='scroll'&&pan.running)return;
    if(pan.running){stopPan();return}
    pan.lastInput=Date.now();
    if(pan.prompt&&['pointerdown','touchstart','wheel','keydown','scroll'].includes(ev.type)){pan.prompt=false;panStatus()}
   };
   for(const event of ['scroll','wheel','touchstart','pointerdown','pointermove','keydown','focusin'])document.addEventListener(event,input,{capture:true,passive:true});
   document.addEventListener('visibilitychange',stopPan);window.addEventListener('blur',stopPan);window.addEventListener('resize',stopPan);
   window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',stopPan);
   // Route-scoped polling is started by mount(), not on application boot.
  }
  bindPan();
  let scrollObserver=null, scrollEpoch=0, scrollBusy=false, scrollCards=[], scrollSeen=new Set();
  const batchSize=24, maxRenderedTiles=96, maxHistory=2;
  let pastWindows=[],futureWindows=[];
  const veveGrid=()=>state.mounted?.querySelector('.veve-masonry');
  const atWindowLimit=()=> (veveGrid()?.children.length||0)>=maxRenderedTiles;
  const gridMarkup=grid=>{stopPan();return [...grid.children].map(node=>node.outerHTML)};
  function switchWindow(markup){const grid=veveGrid();if(!grid)return;stopPan();grid.innerHTML=markup.join('');grid.scrollIntoView({block:'start',behavior:'instant'});scrollStatus();}
  function previousWindow(){const grid=veveGrid();if(!grid||!pastWindows.length||scrollBusy)return;futureWindows.unshift(gridMarkup(grid));switchWindow(pastWindows.pop());bindInfiniteVeve();}
  function tileKey(markup){
    const node=document.createElement('template');node.innerHTML=markup;
    const tile=node.content.firstElementChild;
    return tile?.dataset.vevePost?'post:'+tile.dataset.vevePost:markup;
  }
  function canFetchPublic(){return publicHasMore&&['all','photos','pinterest','mcm'].includes(state.active)&&state.prefs.enabled.some(k=>['photos','pinterest','mcm'].includes(k));}
  function scrollStatus(){
    const footer=state.mounted?.querySelector('[data-veve-scroll-status]');
    if(!footer)return;
    const more=futureWindows.length>0||scrollCards.length>0||canFetchPublic();
    const previous=state.mounted?.querySelector('[data-veve-previous]');if(previous){previous.hidden=!pastWindows.length;previous.disabled=scrollBusy;}
    footer.hidden=state.loading;footer.disabled=scrollBusy||!more;
    footer.textContent=scrollBusy?'Loading more public inspiration…':more?(atWindowLimit()||futureWindows.length?'Next collection →':'Scroll for more inspiration'):'You’re all caught up.';
  }
  function appendVeveBatch(){
    const grid=state.mounted?.querySelector('.veve-masonry');if(!grid)return;
    const sc=panScroller(grid),view=panViewport(sc);
    const anchor=[...grid.children].find(n=>n.getBoundingClientRect().bottom>view.top&&n.getBoundingClientRect().top<view.bottom);
    const before=anchor?.getBoundingClientRect().top;
    const batch=scrollCards.splice(0,Math.min(batchSize,Math.max(0,maxRenderedTiles-grid.children.length)));
    for(const markup of batch)scrollSeen.add(tileKey(markup));
    grid.insertAdjacentHTML('beforeend',batch.join(''));
    if(anchor&&Number.isFinite(before)){const shift=anchor.getBoundingClientRect().top-before;if(Math.abs(shift)>1)sc.scrollTop+=shift;}
    if(pan.running)pan.groups=panGroups(grid);
  }
  async function moreVeve(explicit=false){
    if(scrollBusy||state.loading||!state.mounted?.isConnected||state.mounted.closest('[hidden],[inert]'))return;
    if(!explicit&&(atWindowLimit()||futureWindows.length))return;
    const grid=veveGrid();if(!grid)return;
    if(futureWindows.length){pastWindows.push(gridMarkup(grid));if(pastWindows.length>maxHistory)pastWindows.shift();switchWindow(futureWindows.shift());bindInfiniteVeve();return;}
    if(!scrollCards.length&&!canFetchPublic())return;
    const epoch=scrollEpoch;scrollBusy=true;scrollStatus();
    try{
      if(!scrollCards.length&&canFetchPublic()){
        await nextPublicPage();
        if(epoch!==scrollEpoch)return;
        scrollCards=buildTiles().filter(markup=>!scrollSeen.has(tileKey(markup)));
      }
      if(epoch===scrollEpoch&&scrollCards.length){if(atWindowLimit()){pastWindows.push(gridMarkup(grid));if(pastWindows.length>maxHistory)pastWindows.shift();stopPan();grid.replaceChildren();appendVeveBatch();grid.scrollIntoView({block:'start',behavior:'instant'});}else appendVeveBatch();}
    }catch(error){
      if(epoch===scrollEpoch){publicHasMore=false;say('More public posts could not load. Refresh to retry.');}
    }finally{
      if(epoch===scrollEpoch){scrollBusy=false;scrollStatus();const marker=state.mounted?.querySelector('[data-veve-scroll-status]');if(marker&&scrollObserver){scrollObserver.unobserve(marker);if(!atWindowLimit()&&!futureWindows.length&&(scrollCards.length||canFetchPublic()))scrollObserver.observe(marker);}}
    }
  }
  function bindInfiniteVeve(){
    scrollObserver?.disconnect();scrollObserver=null;
    const marker=state.mounted?.querySelector('[data-veve-scroll-status]');
    if(!marker)return;
    scrollStatus();
    if(typeof IntersectionObserver==='function'){
      scrollObserver=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))moreVeve();},{rootMargin:'500px 0px'});
      if(!atWindowLimit()&&!futureWindows.length&&(scrollCards.length||canFetchPublic()))scrollObserver.observe(marker);
    }
  }
  function buildTiles(){
    if(!state.prefs)state.prefs=validPrefs(null);
    const ordered=state.prefs.sections.filter(k=>state.prefs.enabled.includes(k)&&(state.active==='all'||state.active===k));
    // CSS columns flow top-to-bottom before moving right. Appending all photos
    // and then all resource cards made the resources stack in the last column.
    // Weave public photos and non-image cards into one stable account layout,
    // without changing the sort order of the photos themselves.
    const tileNodes=(markup)=>{
      const template=document.createElement('template');
      template.innerHTML=markup;
      return [...template.content.children].filter(n=>n.matches('article.veve-tile')).map(n=>n.outerHTML);
    };
    const seen=new Set(),images=[],extras=[];
    for(const key of ordered){
      const tiles=tileNodes(blocks(key));
      for(const tile of tiles){
        const pid=tile.match(/data-veve-post="([^"]+)"/)?.[1]||'';
        if(pid&&seen.has(pid))continue;
        if(pid)seen.add(pid);
        (tile.includes('class="veve-tile veve-photo"')?images:extras).push(tile);
      }
    }
    // Never reshuffle convenience areas because the date changed.
    // Account and section choices determine stable positions.
    const salt=String(state.uid||'guest')+'|'+ordered.join(',');
    let seed=[...salt].reduce((n,c)=>((n*31+c.charCodeAt(0))>>>0),2166136261);
    const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
    const mixedExtras=[...extras];
    const mixed=[];
    if(!images.length)mixed.push(...mixedExtras);
    else {
      // Spread resources into predictable slots with fixed minimal jitter.
      // Keep the photo order consistent with Sort while avoiding resource clusters.
      const positions=[];
      for(let k=0;k<mixedExtras.length;k++){
        const ideal=(k+1)*(images.length+1)/(mixedExtras.length+1);
        const target=Math.max(0,Math.min(images.length,Math.round(ideal+(random()-.5)*1.3)));
        positions.push(target);
      }
      positions.sort((a,b)=>a-b);
      let cursor=0;
      for(let i=0;i<=images.length;i++){
        while(cursor<positions.length&&positions[cursor]===i)mixed.push(mixedExtras[cursor++]);
        if(i<images.length)mixed.push(images[i]);
      }
    }
    return mixed;
  }
  function draw(){
    const root=state.mounted;if(!root?.isConnected)return;
    if(pan.running)stopPan();
    scrollEpoch++;scrollBusy=false;scrollSeen=new Set();pastWindows=[];futureWindows=[];scrollCards=buildTiles();
    const first=scrollCards.splice(0,batchSize);
    for(const markup of first)scrollSeen.add(tileKey(markup));
    const sectionHtml='<section class="veve-section"><div class="veve-masonry">'+
      first.join('')+'</div><button type="button" data-veve-previous hidden style="margin:8px auto" aria-label="Previous collection">← Previous collection</button><button type="button" data-veve-scroll-status class="veve-source-status" style="display:block;margin:16px auto;min-height:32px;background:transparent;border:0;color:inherit" aria-live="polite">Scroll for more inspiration</button></section>';
    const select=['for-you','latest','popular','daily'].map(k=>'<option value="'+k+'" '+(state.prefs.sort===k?'selected':'')+'>'+ 
       ({'for-you':'for you · chosen interests',latest:'most recent',popular:'most activity',daily:'daily mix'}[k])+'</option>').join('');
    const scope=['all',...state.prefs.sections.filter(k=>state.prefs.enabled.includes(k))];
    // The Studio route already owns the accessible Veve heading and subtitle.
    // Render only the feed controls below it; retain the intro for standalone mounts.
    const hasRouteHeading=!!root.closest('.module-workspace[data-module-key="veve"]')?.querySelector('.module-heading');
    root.innerHTML='<div class="veve-top">'+(hasRouteHeading?'':'<div class="veve-intro"><span>BIG LWA · DISCOVERY</span><h1>veve</h1>'+
      '<p>A collective of public ideas, photos, culture and communities. You choose the way it flows.</p></div>')+
      '<div class="veve-toolbar"><label>Sort<select id="veveSort">'+select+'</select></label>'+
      '<label>Show<select id="veveScope">'+scope.map(k=>'<option value="'+e(k)+'" '+(state.active===k?'selected':'')+'>'+e(k==='all'?'everything':names[k])+'</option>').join('')+'</select></label>'+
      '<button type="button" data-veve-settings aria-expanded="'+state.showSettings+'">⚙ customize</button>'+
      '<button type="button" data-veve-refresh aria-label="Refresh discovery feed">↻ refresh</button></div></div>'+
      '<div class="veve-message" id="veveMessage" role="status">'+e(state.loadError||
        (state.prefs.sort==='popular'&&!state.items.some(p=>score(p)>0)
          ?'No verified engagement counts yet — showing the most recent published posts instead.'
          :'Public content only · no inferred follower activity or fabricated trends'))+'</div><small class="veve-source-status">Feed checked '+(state.lastCheckedAt?e(new Date(state.lastCheckedAt).toLocaleString()):'not yet')+' · Daily Deviations '+(daCachedAt?e(new Date(daCachedAt).toLocaleString()):'not yet available')+' · '+state.items.length+' public posts · '+state.daily.length+' daily artworks</small>'+
      settingsMarkup()+
      '<div class="veve-pan-control"><label>Idle invitation <select data-veve-pan-delay aria-label="Idle time before pan invitation"><option value="0">Off</option><option value="15">15 sec</option><option value="30">30 sec</option><option value="60">60 sec</option></select></label><button type="button" data-veve-pan aria-pressed="false">Start pan</button></div>'+
      '<aside class="veve-pan-prompt" hidden aria-label="Panning invitation"><strong>Explore hands-free?</strong><small>Let the columns drift at different speeds.</small><div><button type="button" data-veve-pan-start>Turn on panning</button><button type="button" data-veve-pan-later>Not now</button></div></aside>'+
      (sectionHtml||'<div class="veve-empty">Nothing is selected. Open Customize to bring back sections.</div>');
    panStatus();bindInfiniteVeve();
  }
  function say(message){const el=state.mounted?.querySelector('#veveMessage');if(el)el.textContent=String(message);}
  async function reportVeveAI(p,b){
        if(!p||b.disabled)return;
        if(!confirm('Flag this as suspected AI-generated content for human review?'))return;
        b.disabled=true;try{const f=await fb(),user=f.auth.currentUser;if(!user)throw Error('Sign in to flag content.');
          const response=await fetch('https://biglwa-instagram-api.leianmulatre-284.workers.dev/stream/content-report',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},body:JSON.stringify({id:String(p.id),source:String(p.source||'veve'),url:safeUrl(p.sourceUrl||p.permalink),reason:'suspected-ai'})});
          if(!response.ok)throw Error('Report could not be saved. Try again.');b.textContent='Flagged for review';const status=b.closest('dialog')?.querySelector('#vevePreviewStatus');if(status)status.textContent='Report received for review.';say('Report received for review.');
        }catch(error){b.disabled=false;const status=b.closest('dialog')?.querySelector('#vevePreviewStatus');if(status)status.textContent=error.message;say(error.message)}return;
  }
  function viewDialog(){
    let d=document.querySelector('#biglwaVevePreview');
    if(!d){
      d=document.createElement('dialog');d.id='biglwaVevePreview';
      d.setAttribute('aria-label','Veve media viewer');
      d.innerHTML='<button type="button" data-veve-close aria-label="Close preview">×</button>'+
        '<div class="veve-viewer-media"><div id="vevePreviewStage"></div></div>'+
        '<div class="veve-viewer-side"><section id="vevePreviewCaption" aria-label="Full post caption" hidden><span id="vevePreviewProvider"></span><p id="vevePreviewCaptionText"></p></section>'+
        '<a id="vevePreviewOriginal" class="veve-source-credit" target="_blank" rel="noopener noreferrer" hidden>View original ↗</a>'+
        '<section id="vevePreviewActions" hidden><span id="vevePreviewUsage"></span><div class="veve-viewer-action-buttons"><button type="button" id="vevePreviewSave">Save to board</button><button type="button" id="vevePreviewReport">Flag suspected AI</button></div><p id="vevePreviewStatus" role="status" aria-live="polite"></p></section></div>';
      d.addEventListener('click',ev=>{if(ev.target===d||ev.target.closest('[data-veve-close]'))d.close()});
      d.addEventListener('close',()=>{delete d.dataset.privateBoardPreview;d.querySelector('#vevePreviewStage').replaceChildren();d.querySelector('.biglwa-viewer-comments')?.remove();d.classList.remove('biglwa-comment-view');d.querySelector('#vevePreviewActions').hidden=true;d.querySelector('#vevePreviewCaption').hidden=true;d.querySelector('#vevePreviewOriginal').hidden=true;d.querySelector('#vevePreviewOriginal').textContent='View original ↗';d.querySelector('#vevePreviewStatus').textContent=''});
      document.body.append(d);
    }
    return d;
  }
  function saveDialog(){
    let dialog=document.querySelector('#biglwaVeveSaveBoard');
    if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='biglwaVeveSaveBoard';
    dialog.className='veve-save-board-dialog';
    dialog.innerHTML='<form method="dialog" class="veve-save-board-form">'+
      '<header><h3>save to a board</h3><button type="submit" value="cancel" aria-label="Close">×</button></header>'+
      '<p>Save this public Pinterest Pin privately in your BIG LWA collection, not on Pinterest.</p>'+
      '<p id="veveBoardUsage"></p><div id="veveBoardAlready"></div><label>Choose board<select id="veveBoardTarget"></select></label>'+
      '<label>Or make a new board<input id="veveBoardNewName" maxlength="100" placeholder="New board name (optional)"></label>'+
      '<div class="veve-save-board-actions"><button type="submit" value="cancel">Cancel</button>'+
        '<button type="button" data-veve-commit-board>Save pin</button></div>'+
      '<p role="status" class="veve-save-board-status" aria-live="polite"></p></form>';
    document.body.append(dialog);
    return dialog;
  }
  async function openBoardSaver(post){
    const api=window.__biglwaPinterest;
    if(!api?.saveVevePin||!api?.loadSaved)throw Error('Boards are still starting. Open Boards once, then try again.');
    const pin=boardPin(post);
    if(!pin)throw Error('This discovery item has no usable Pinterest Pin reference.');
    const dlg=saveDialog(),select=dlg.querySelector('#veveBoardTarget');
    const submit=dlg.querySelector('[data-veve-commit-board]'),feedback=dlg.querySelector('.veve-save-board-status');
    feedback.textContent='Loading your saved boards…';submit.disabled=true;
    dlg.querySelector('#veveBoardUsage').textContent=usage(post)?usage(post)+' using this Pin (public discovery sample).':'';
    dlg.querySelector('#veveBoardAlready').replaceChildren();
    dlg.querySelector('#veveBoardNewName').value='';
    dlg.showModal();
    try{
      await api.loadSaved();
      if(!dlg.open)return;
      const boards=api.veveSavedBoards(pin.id);
      const already=boards.filter(b=>b.containsPin).map(b=>b.title);
      dlg.querySelector('#veveBoardAlready').textContent=already.length?'Already in your boards: '+already.join(', '):'Not yet saved to your boards.';
      select.replaceChildren();
      const options=[{id:'default_saved',title:'Saved'},...boards.filter(b=>b.id!=='default_saved')];
      for(const board of options){const opt=document.createElement('option');opt.value=board.id;opt.textContent=board.title;select.append(opt)}
      feedback.textContent='Your saved boards stay private by default.';
      submit.disabled=false;
      submit.onclick=async()=>{
        if(submit.disabled)return;
        submit.disabled=true;feedback.textContent='Saving to BIG LWA…';
        try{
          const name=dlg.querySelector('#veveBoardNewName').value.trim();
          const target=name?(await api.createVeveBoard(name)).id:select.value;
          const result=await api.saveVevePin({
            pinId:pin.id,url:pin.url,image:picture(post),title:String(post.title||post.caption||'Pinterest Pin')
          },target);
          feedback.textContent=result.already?'Already in '+result.board+'.':'Saved to '+result.board+'!';
          say(feedback.textContent);
          setTimeout(()=>{if(dlg.open)dlg.close()},900);
        }catch(error){feedback.textContent=error.message||'Could not save Pin.';submit.disabled=false}
      };
    }catch(error){feedback.textContent=error.message||'Could not load your boards.';submit.disabled=false}
  }
  function openMedia(post){
    const d=viewDialog(),target=d.querySelector('#vevePreviewStage'),link=safeUrl(post.sourceUrl||post.permalink);
    const direct=video(post),embed=videoEmbed(post),still=picture(post);
    target.replaceChildren();
    let el;
    if(direct){
      el=document.createElement('video');el.src=direct;el.controls=true;el.autoplay=true;el.playsInline=true;el.poster=still||'';el.preload='metadata';
    }else if(embed){
      el=document.createElement('iframe');el.src=embed+(embed.includes('?')?'&':'?')+'autoplay=1';el.title='Video preview';
      const provider=String(new URL(embed).hostname).toLowerCase();
      const vertical=provider.includes('instagram.com')||provider.includes('tiktok.com');
      el.className=vertical?'veve-embed-portrait':'veve-embed-landscape';
      if(provider.includes('instagram.com')&&/\/p\//.test(embed))el.className='veve-embed-square';
      el.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';el.allowFullscreen=true;el.referrerPolicy='strict-origin-when-cross-origin';
    }else if(still){
      el=document.createElement('img');el.src=still;el.alt='Full-size post preview';
    }else{
      el=document.createElement('p');el.textContent='This provider does not supply an embeddable preview.';
    }
    if(el.tagName==='IFRAME'){
      const shell=document.createElement('div');
      shell.className='veve-embed-shell '+el.className;
      shell.appendChild(el);target.append(shell);
    }else target.append(el);
    const caption=post.dailyDeviation?[String(post.title||'').trim(),post.author?'by '+String(post.author).trim():''].filter(Boolean).join('\n'):String(post.caption??post.title??post.description??'').trim();
    const panel=d.querySelector('#vevePreviewCaption');
    panel.hidden=!caption;
    d.querySelector('#vevePreviewCaptionText').textContent=caption;
    d.querySelector('#vevePreviewProvider').textContent=String(post.source||'BIG LWA')+' · full caption';
    const original=d.querySelector('#vevePreviewOriginal');original.hidden=!link;if(link)original.href=link;original.textContent=String(post.source||'').toLowerCase()==='pinterest'?'Original Pinterest Pin ↗':'View original ↗';
    const actions=d.querySelector('#vevePreviewActions'),count=d.querySelector('#vevePreviewUsage'),save=d.querySelector('#vevePreviewSave'),report=d.querySelector('#vevePreviewReport');
    actions.hidden=false;const sample=usage(post);count.hidden=!sample;count.textContent=sample?sample+' using this Pin':'';count.title=sample?'Based on the loaded public discovery sample, not a platform-wide save count.':'';
    const status=d.querySelector('#vevePreviewStatus');status.textContent='';
    save.hidden=!boardPin(post);save.onclick=()=>openBoardSaver(post).catch(error=>{status.textContent=error.message||'Could not open Boards.'});
    report.disabled=false;report.textContent='Flag suspected AI';report.onclick=()=>reportVeveAI(post,report);
    d.showModal();
    import('/viewer-comments-20261201.js?v=2').then(m=>{if(d.open&&target.contains(el))m.mountViewerComments(d,post)}).catch(()=>{});
  }
  function openGame(kind){
    // Use exactly the existing Arcade cabinet emulator, including its controls
    // and same-origin puzzles, rather than a second unstyled Veve iframe.
    if(!['2048','crossword','culture'].includes(kind))return;
    window.__biglwaArcadeRequestedGame=kind;
    window.openBIGLWAModule?.('games');
    // When Arcade is already mounted, openModule may reuse it.
    window.dispatchEvent(new CustomEvent('biglwa:arcade-request-game',{detail:{kind}}));
  }
  let listenersInstalled=false;
  function bind(){
    if(listenersInstalled)return;listenersInstalled=true;
    document.addEventListener('biglwa:sqwib-published',()=>{state.lastCheckedAt=0;if(state.mounted?.isConnected)refresh(true)});
    document.addEventListener('biglwa:sqwib-reshared',()=>{state.lastCheckedAt=0;if(state.mounted?.isConnected)refresh(true)});
    document.addEventListener('biglwa:feed-ready',()=>{if(state.mounted?.isConnected)refresh()});
    window.addEventListener('biglwa:discovery-preferences-updated',event=>{
      state.interests=Array.isArray(event.detail?.interests)?event.detail.interests.filter(v=>INTEREST_TERMS[v]):[];
      state.sensitivity=['general','mature','permitted'].includes(event.detail?.sensitivity)?event.detail.sensitivity:'general';
      if(state.interests.length&&state.prefs?.sort==='latest')state.prefs.sort='for-you';
      if(state.mounted?.isConnected){draw();savePrefs()}
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState!=='visible'||state.loading||!state.mounted?.isConnected)return;
      if(Date.now()-(state.lastCheckedAt||0)<300000)return;
      refresh(true).catch(()=>{});
    });
  }
  // Passive tabs must not poll hundreds of documents every five minutes.
  // Keep manual refresh, return-to-tab and refresh after recent interaction.
  let lastInput=0;
  for(const event of ['pointerdown','keydown','wheel','touchmove']){
    document.addEventListener(event,e=>{if(state.mounted?.contains(e.target))lastInput=Date.now()},{passive:true,capture:true});
  }
  let idleTimer=0,refreshTimer=0,mountObserver=null;
  function clearVeveTimers(){
    if(idleTimer)clearInterval(idleTimer);if(refreshTimer)clearInterval(refreshTimer);
    idleTimer=refreshTimer=0;
  }
  function checkVeveMount(){
    const root=state.mounted;
    if(!root?.isConnected){
      clearVeveTimers();mountObserver?.disconnect();mountObserver=null;
      if(root){stopPan();state.mounted=null;state.renderGen++;scrollEpoch++;scrollBusy=false;scrollObserver?.disconnect();scrollObserver=null;scrollCards=[];scrollSeen.clear();pastWindows=[];futureWindows=[];if(!inFlightLoad&&!publicPagePending){state.items=[];state.sourceCounts.clear();state.lastCheckedAt=0;publicCursor=null;publicHasMore=false;}}
      return;
    }
    if(document.hidden||root.closest('[hidden],[inert]')){clearVeveTimers();stopPan();return;}
    if(!idleTimer)idleTimer=setInterval(idlePan,500);
    if(!refreshTimer)refreshTimer=setInterval(()=>{
      if(Date.now()-lastInput<60000&&document.visibilityState==='visible'&&state.mounted?.getClientRects().length&&!state.loading&&!scrollBusy&&scrollSeen.size<=batchSize&&!state.mounted.closest('[hidden]')&&!document.querySelector('dialog[open]')&&Date.now()-(state.lastCheckedAt||0)>=300000)refresh(true).catch(()=>{});
    },60000);
  }
  function watchVeveMount(){
    mountObserver?.disconnect();
    mountObserver=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'||r.removedNodes.length))checkVeveMount();
    });
    for(let node=state.mounted;node;node=node.parentElement){
      mountObserver.observe(node,{childList:true,attributes:true,attributeFilter:['hidden','inert']});
    }
    checkVeveMount();
  }
  document.addEventListener('visibilitychange',checkVeveMount);
  document.addEventListener('biglwa:module-close',()=>queueMicrotask(checkVeveMount));
  document.addEventListener('biglwa:module-open',()=>queueMicrotask(checkVeveMount));
  async function refresh(force=false){
    const generation=++state.renderGen;
    say('Refreshing public discovery…');
    await load(force);
    if(state.renderGen===generation){
      draw();
      state.initialReady=true;
      loadProgress(state.loadError?'Feed available · some sources could not load.':'Public collections ready.');
    }
  }
  async function mount(root){
    if(!root)return;
    if(state.mounted!==root)stopPan();
    state.mounted=root;state.initialReady=false;state.loading=true;bind();watchVeveMount();
    loadProgress('Connecting to public collections…');
    root.innerHTML='<p class="veve-loading" role="status">Opening Veve · loading public collections…</p>';
    state.active='all';
    try{
      await restorePrefs();
      draw();await refresh();
    }catch(error){
      // Never strand an owner behind the curtain if an unexpected rendering
      // error occurs. Surface the failure inside Veve and allow browsing.
      state.loading=false;state.initialReady=true;
      state.loadError=String(error?.message||'Veve could not finish opening.');
      loadProgress('Veve needs attention. You can still browse.');
      try{draw()}catch{root.innerHTML='<p role="alert">Veve could not load. Refresh to try again.</p>'}
    }
    if(state.mounted!==root||!root.isConnected||root.dataset.veveBound)return;
    root.dataset.veveBound='1';
    root.addEventListener('change',async ev=>{
      const t=ev.target;
      if(t.matches('[data-veve-pan-delay]')){stopPan();pan.delay=[0,15,30,60].includes(Number(t.value))?Number(t.value):15;panStatus();return}
      if(t.id==='veveSort'){state.prefs.sort=t.value;draw();say(await savePrefs());return}
      if(t.id==='veveScope'){state.active=t.value;draw();return}
      if(t.matches('[data-veve-enabled]')){
        const key=t.dataset.veveEnabled;
        const arr=new Set(state.prefs.enabled);
        if(t.checked)arr.add(key);else arr.delete(key);
        state.prefs.enabled=[...arr];draw();say(await savePrefs());
      }
    });
    root.addEventListener('click',async ev=>{
      const previewImage=ev.target.closest('.veve-photo-frame img,.veve-video-fallback,.veve-photo[data-veve-origin="deviantart"] .veve-photo-frame');
      if(previewImage){
        const id=previewImage.closest('[data-veve-post]')?.dataset.vevePost;
        const p=findPhoto(id);
        if(p)openMedia(p);return;
      }
      const b=ev.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-veve-open-sqwidz')){window.openBIGLWAModule?.('notes');const pin=b.dataset.veveOpenSqwidz;history.replaceState(history.state,'','/studio/notes?pin='+encodeURIComponent(pin));return}
      if(b.hasAttribute('data-veve-save-board')){
        const p=state.items.find(item=>String(item.id)===String(b.dataset.veveSaveBoard));
        if(p){try{await openBoardSaver(p)}catch(error){say(error.message||'Could not open Boards.')}}
        return;
      }
      if(b.hasAttribute('data-veve-view')){
        const p=findPhoto(b.dataset.veveView);
        if(p)openMedia(p);return;
      }
      if(b.hasAttribute('data-veve-cinema')){await openCinema(cinemaRows().find(item=>item.id===b.dataset.veveCinema));return}
      if(b.hasAttribute('data-veve-game')){openGame(b.dataset.veveGame);return}
      if(b.hasAttribute('data-veve-bookmark')){
        const book=readingPicks.find(item=>item.id===b.dataset.veveBookmark);
        if(!book||b.disabled)return;
        b.disabled=true;
        try{
          const account=window.BigLWAAccountStorage,catalog=window.__biglwaLibraryCatalog;
          if(!account||!catalog?.addTitle)throw Error('Library is still loading. Try again in a moment.');
          await account.ready;
          if(!account.uid)throw Error('Sign in to save books to your Library.');
          const added=catalog.addTitle(book);
          root.querySelectorAll('[data-veve-bookmark]').forEach(button=>{
            if(button.dataset.veveBookmark===book.id){
              button.setAttribute('aria-pressed','true');
              button.title='Saved to Library';
            }
          });
          say(added?'Added '+book.title+' to your Library shelf.':book.title+' is already in your Library.');
        }catch(error){say(error.message||'Could not bookmark this book.')}
        finally{b.disabled=false;}
        return;
      }
      if(b.hasAttribute('data-veve-reader')){
        const d=viewDialog(),stage=d.querySelector('#vevePreviewStage');stage.replaceChildren();
        const frame=document.createElement('iframe');frame.className='veve-reading-frame';frame.title='Public-domain book preview';
        frame.src=b.dataset.veveReader;stage.append(frame);
        d.querySelector('#vevePreviewCaption').hidden=true;
        const original=d.querySelector('#vevePreviewOriginal');original.hidden=false;original.href=frame.src;d.showModal();const id=String(b.dataset.veveReader).match(/(?:ebooks\/|files\/|pg)(\d+)/)?.[1];if(id)import('/viewer-comments-20261201.js?v=2').then(m=>{if(d.open&&stage.contains(frame))m.mountViewerComments(d,{id:'gutenberg:'+id},{kind:'book'})}).catch(()=>{});return;
      }
      if(b.hasAttribute('data-veve-route')){window.openBIGLWAModule?.(b.dataset.veveRoute);return}
      if(b.hasAttribute('data-veve-pan-start')){startPan();return}
      if(b.hasAttribute('data-veve-pan-later')){stopPan();return}
      if(b.hasAttribute('data-veve-pan')){if(pan.running)stopPan();else startPan();return}
      if(b.hasAttribute('data-veve-previous')){previousWindow();return}
      if(b.hasAttribute('data-veve-scroll-status')){await moreVeve(true);return}
      if(b.hasAttribute('data-veve-refresh')){await refresh(true);return}
      if(b.hasAttribute('data-veve-settings')){state.showSettings=!state.showSettings;draw();return}
      if(b.hasAttribute('data-veve-move')){
        const p=state.prefs.sections,key=b.dataset.veveMove,n=p.indexOf(key),to=n+Number(b.dataset.dir);
        if(n>=0&&to>=0&&to<p.length){[p[n],p[to]]=[p[to],p[n]];draw();say(await savePrefs())}
        return;
      }
      if(b.hasAttribute('data-veve-reshare')){
        b.disabled=true;
        try{
          const id=b.dataset.veveReshare;
          const already=state.resqwibs.some(r=>r.uid===state.uid&&r.sourceId===id);
          if(already)await window.BigLWASqwibs.undoResqwib(id);
          else await window.BigLWASqwibs.resqwib(id);
          say(already?'Resqwib removed.':'Resqwibbed with author permission.');
        }
        catch(err){b.disabled=false;say(err?.message||'Could not resqwib.')}
      }
    });
  }
  async function searchMedia(query){
    await restorePrefs();await load();
    const match=window.BigLWADiscoveryCatalog?.score;
    return state.items.filter(allowedPost).map(post=>({post,score:match?match(post,query):0}))
      .filter(row=>row.score>0).sort((a,b)=>b.score-a.score||time(b.post.createdAt)-time(a.post.createdAt)).slice(0,24)
      .map(({post})=>({id:String(post.id),title:String(post.title||post.caption||'Published media').slice(0,180),
        image:picture(post),video:!!(video(post)||videoEmbed(post)),source:String(post.source||'Veve')})).filter(p=>p.image||p.video);
  }
  async function previewBelow(button){
    if(button.nextElementSibling?.classList.contains('veve-empty-preview')){button.nextElementSibling.remove();button.setAttribute('aria-expanded','false');return}
    const panel=document.createElement('section');panel.className='veve-empty-preview';panel.setAttribute('aria-label','Veve discovery');button.after(panel);button.setAttribute('aria-expanded','true');
    panel.textContent='Loading Veve…';
    try{await restorePrefs();await load()}catch{}
    if(!panel.isConnected)return;
    const items=state.items.filter(allowedPost).slice(0,3);
    panel.replaceChildren();
    for(const post of items){
      const img=document.createElement('img'),action=document.createElement('button');action.type='button';
      img.src=picture(post);img.alt=post.caption||'Open Veve media';img.loading='lazy';img.decoding='async';img.width=96;img.height=110;img.style.objectFit='cover';
      action.append(img);action.onclick=()=>openMedia(post);panel.append(action);
    }
    if(!items.length)for(const book of readingPicks.slice(0,3)){
      const link=document.createElement('a');link.href=book.url;link.textContent=book.title;link.target='_blank';link.rel='noopener noreferrer';panel.append(link);
    }
    const open=document.createElement('button');open.type='button';open.textContent='Open Veve';open.onclick=()=>window.BigLWAOpenModule?.('veve');panel.append(open);
  }
  for(const event of ['biglwa:public-profile-ready','biglwa:identity-updated','biglwa:account-storage-status'])window.addEventListener(event,()=>{const d=document.querySelector('#biglwaVevePreview[data-private-board-preview]');if(d?.open)d.close()});
  window.BigLWAVeve=Object.freeze({mount,refresh,searchMedia,previewBelow,
    deviantArtDaily,
    async inspirationPhotos(limit=24){
      await restorePrefs();await load();
      return rank(state.items).filter(p=>picture(p)&&!video(p)&&!videoEmbed(p)).slice(0,Math.min(48,Math.max(1,Number(limit)||24))).map(p=>({id:String(p.id),title:String(p.title||p.caption||'Veve image').slice(0,180),image:picture(p),source:String(p.source||'BIG LWA')}));
    },
    openDailyArtwork(id){const post=daCache.find(p=>p.id===id);if(post)openMedia({id:post.id,source:'deviantart',title:post.title,author:post.author,imageUrl:post.image,sourceUrl:post.url,dailyDeviation:true});},
    openPrivateBoardPhoto(id){
      const row=window.__biglwaPinterest?.workshopPhotos?.().find(p=>p.id===id);
      if(!row||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))return;
      const d=viewDialog(),target=d.querySelector('#vevePreviewStage'),img=document.createElement('img');
      d.dataset.privateBoardPreview='1';img.src=row.image;img.alt=row.title||'Saved board image';img.referrerPolicy='no-referrer';target.replaceChildren(img);
      d.querySelector('.biglwa-viewer-comments')?.remove();d.classList.remove('biglwa-comment-view');
      d.querySelector('#vevePreviewCaption').hidden=false;d.querySelector('#vevePreviewProvider').textContent='Pinterest · your private boards';
      d.querySelector('#vevePreviewCaptionText').textContent=row.title||'Saved Pin';
      const link=d.querySelector('#vevePreviewOriginal');link.hidden=!safeUrl(row.url);if(!link.hidden)link.href=safeUrl(row.url);else link.removeAttribute('href');link.textContent='View original ↗';
      d.querySelector('#vevePreviewActions').hidden=true;if(!d.open)d.showModal();
    },
    interests:()=>state.interests.slice(),
    loadInterests:async()=>{await restorePrefs();return state.interests.slice()},
    openPost(id){const post=findPhoto(id);if(post&&allowedPost(post))openMedia(post)},
    status(){return {ready:state.initialReady,loading:state.loading,stage:state.loadStage,
      error:state.loadError,postCount:state.items.length,notesCount:state.sqwibs.length,
      deviantArtCount:state.daily.length,mounted:!!state.mounted?.isConnected}}
  });
})();
