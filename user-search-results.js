/* BIGLWA discovery search and Lwazi Studio assistant. */
(function(){
  try{
    function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
    function plainSnippet(s){var el=document.createElement('textarea');el.innerHTML=String(s||'').replace(/<[^>]*>/g,' ');return el.value.replace(/\s+/g,' ').trim()}
    function localUsers(q){var out=[];try{var v=JSON.parse(localStorage.getItem('biglwaUserDirectory')||'[]');if(Array.isArray(v))out=out.concat(v)}catch(e){}if(Array.isArray(window.__biglwaUsers))out=out.concat(window.__biglwaUsers);var seen={};return out.filter(function(u){var key=String(u&&u.username||'').toLowerCase();if(seen[key]||!key||/private/i.test(String(u.accountVisibility||u.visibility||u.privacy||'')))return false;if(String(u.username||u.name||'').toLowerCase().indexOf(q)==-1)return false;seen[key]=1;return true}).slice(0,8)}
    async function searchUsers(q){var hits=[];try{if(window.BigLWAUserDirectory&&window.BigLWAUserDirectory.searchUsers)hits=await window.BigLWAUserDirectory.searchUsers(q)}catch(e){}if(!hits.length)hits=localUsers(q);return hits.slice(0,8)}
    var pendingSourceJSON=new Map(),sourceJSONCache=new Map();
    function fetchJSON(url){
      var key=String(url||''),cached=sourceJSONCache.get(key);
      if(cached&&cached.expires>Date.now()){sourceJSONCache.delete(key);sourceJSONCache.set(key,cached);return Promise.resolve(cached.value)}
      if(cached)sourceJSONCache.delete(key);
      if(pendingSourceJSON.has(key))return pendingSourceJSON.get(key);
      var work=(async function(){
        var controller=new AbortController(),stop=setTimeout(function(){controller.abort()},5200);
        try{
          var response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer'});
          if(!response.ok)throw Error('Search source unavailable');
          return await response.json();
        }finally{clearTimeout(stop)}
      })();
      if(pendingSourceJSON.size<40)pendingSourceJSON.set(key,work);
      return work.then(function(value){
        if(pendingSourceJSON.get(key)===work)pendingSourceJSON.delete(key);
        if(!/action=parse|\/page\/html\//i.test(key)){
          sourceJSONCache.set(key,{value,expires:Date.now()+90000});
          while(sourceJSONCache.size>36)sourceJSONCache.delete(sourceJSONCache.keys().next().value);
        }
        return value;
      },function(error){if(pendingSourceJSON.get(key)===work)pendingSourceJSON.delete(key);throw error});
    }
    var sourceLibraryPromise=fetchJSON('/lwazi-source-library-v02.json?v=20261114-risk-context-v3').catch(function(){return null});
    function sourceLibraryMatches(library,q){if(!library||!Array.isArray(library.public_sources))return [];var needle=String(q||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();var stop={what:1,when:1,where:1,which:1,whose:1,can:1,could:1,would:1,should:1,help:1,explore:1,search:1,lwazi:1,please:1,about:1,with:1,from:1,that:1,there:1,these:1,those:1,does:1,have:1,more:1,just:1,thing:1,things:1,find:1,show:1,into:1,look:1};var words=needle.split(' ').filter(function(w){return w.length>2&&!stop[w]});if(!words.length)return [];return library.public_sources.map(function(source){var hay=[source.title,source.creator,source.topic,source.role,source.usage,source.notes].join(' ').toLowerCase();var score=words.reduce(function(total,word){return total+(hay.indexOf(word)!==-1?1:0)},0)+(hay.indexOf(needle)!==-1?4:0);return {source:source,score:score}}).filter(function(item){return item.score>0}).sort(function(a,b){return b.score-a.score||String(a.source.id).localeCompare(String(b.source.id))}).slice(0,6).map(function(item){return item.source})}
    function sourceLibraryCard(source){var access=String(source.access||'Public source').replace(/_/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase()});return '<article class="bl-search-card bl-source-card"><div class="bl-search-card-body"><span class="bl-search-kicker">'+esc(/official|government|clinical|medical|legal|regulator/i.test(String(source.role||'')+' '+String(source.topic||''))?'Official or clinical reference':'Community and academic research')+'</span><h3>'+esc(source.title||'Research source')+'</h3><p class="bl-search-muted">'+esc(source.creator||'Community or academic source')+' \u00b7 '+esc(access)+'</p><p>'+esc(source.usage||source.topic||'')+'</p><a class="bl-search-go" href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">Open source &#8594;</a></div></article>'}
    async function searchWikipedia(q){var data=await fetchJSON('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q)+'&srlimit=18&format=json&origin=*');return (data.query&&data.query.search||[]).slice(0,18)}
    async function searchBooks(q){var data=await fetchJSON('https://openlibrary.org/search.json?q='+encodeURIComponent(q)+'&limit=18&fields=key,title,author_name,first_publish_year,cover_i,isbn,ratings_average,ratings_count,id_goodreads');return (data.docs||[]).map((item,index)=>({item,index})).sort((a,b)=>(b.item.cover_i?2:b.item.isbn?.[0]?1:0)-(a.item.cover_i?2:a.item.isbn?.[0]?1:0)||a.index-b.index).slice(0,18).map(x=>x.item)}
    async function searchSongs(q){var data=await fetchJSON('https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&entity=song&limit=18');return (data.results||[]).filter(function(s){return s.trackName&&s.artistName}).slice(0,18)}
    async function wikipediaImages(items){
      if(!items.length)return {};
      var out={},ids=items.map(x=>Number(x.pageid)).filter(x=>Number.isSafeInteger(x)&&x>0),titles=items.map(x=>x.title);
      try{
        var data=await fetchJSON('https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=700&pilicense=free&redirects=1&format=json&origin=*'+(ids.length===items.length?'&pageids='+ids.join('|'):'&titles='+encodeURIComponent(titles.join('|'))));
        Object.values(data.query?.pages||{}).forEach(page=>{var image=page.thumbnail?.source;if(!/^https:\/\/upload\.wikimedia\.org\//i.test(image||''))return;var item=items.find(x=>Number(x.pageid)===Number(page.pageid)||x.title===page.title);if(item)out[item.title]=image;out[page.title]=image});
      }catch{}
      await Promise.all(items.filter(x=>!out[x.title]&&!/\bmay refer to\b/i.test(plainSnippet(x.snippet))).slice(0,8).map(async item=>{try{
        var d=await fetchJSON('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(item.title.replace(/ /g,'_')));
        var src=d.thumbnail?.source;if(d.type!=='disambiguation'&&/^https:\/\/upload\.wikimedia\.org\//i.test(src||''))out[item.title]=src;
      }catch{}}));
      return out;
    }

    // Reuse L'wazi's public-figure source without opening the search UI.
    const stereoPortraitCache=new Map();
    window.BigLWAArtistPortrait=async function(name){
      const key=String(name||'').trim().toLowerCase();
      if(!key||/^(add artist|unknown artist|choose a published track|artist|—)$/.test(key))return '';
      if(stereoPortraitCache.has(key))return stereoPortraitCache.get(key);
      const task=(async()=>{
        const musician=/singer|musician|rapper|songwriter|band|recording artist|composer|music producer|vocalist|musical artist|music group|record producer/i;
        const normalize=s=>String(s||'').toLowerCase().replace(/\s*\([^)]*\)$/,'').trim();
        // Resolve stage-name redirects first, and verify the resulting biography.
        const direct=await fetchJSON('https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=180&exintro=1&explaintext=1&exchars=600&titles='+encodeURIComponent(name)+'&format=json&origin=*').catch(()=>null);
        for(const p of Object.values(direct?.query?.pages||{})){
          if(p.thumbnail?.source&&musician.test(p.extract||'')&&/^https:\/\/upload\.wikimedia\.org\//.test(p.thumbnail.source))return p.thumbnail.source;
        }
        const summary=await fetchJSON('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(String(name).trim().replace(/ /g,'_'))).catch(()=>null);
        if(summary?.type!=='disambiguation'&&musician.test([summary?.description,summary?.extract].join(' '))&&/^https:\/\/upload\.wikimedia\.org\//.test(summary?.thumbnail?.source||''))return summary.thumbnail.source;
        const rows=await searchWikipedia(name+' musician');
        const hit=rows.find(w=>normalize(w.title)===key);
        if(!hit)return '';
        const data=await fetchJSON('https://en.wikipedia.org/w/api.php?action=query&prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=180&exintro=1&explaintext=1&exchars=600&titles='+encodeURIComponent(hit.title)+'&format=json&origin=*');
        const url=Object.values(data?.query?.pages||{}).find(p=>p.thumbnail&&musician.test(p.extract||''))?.thumbnail?.source||'';
        return /^https:\/\/upload\.wikimedia\.org\//.test(url)?url:'';
      })().catch(()=>{stereoPortraitCache.delete(key);return ''});
      if(stereoPortraitCache.size>=64)stereoPortraitCache.delete(stereoPortraitCache.keys().next().value);
      stereoPortraitCache.set(key,task);task.then(url=>{if(!url&&stereoPortraitCache.get(key)===task)stereoPortraitCache.delete(key)});return task;
    };
    const trackArtCache=new Map();
    window.BigLWATrackArtwork=async function(artist,title){const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),a=normalize(artist),t=normalize(title);if(!a||!t||/^(unknown artist|add artist)$/.test(a))return '';const key=a+'|'+t;if(trackArtCache.has(key))return trackArtCache.get(key);const data=await fetchJSON('https://itunes.apple.com/search?entity=song&limit=12&term='+encodeURIComponent(artist+' '+title)).catch(()=>({results:[]}));const row=(data.results||[]).find(x=>normalize(x.artistName)===a&&normalize(x.trackName)===t);const url=String(row?.artworkUrl100||'');if(/^https:\/\/[^/]*mzstatic\.com\//i.test(url)){if(trackArtCache.size>=64)trackArtCache.delete(trackArtCache.keys().next().value);trackArtCache.set(key,url);return url}return ''};
    window.dispatchEvent(new Event('biglwa:artist-portrait-ready'));
    var widgetRoutes={
      journal:'diary',diary:'diary',stream:'stream',videos:'stream',calendar:'calendar',orbit:'orbit',feed:'feed','my feed':'feed','myfeed':'feed',
      connect:'connect',camera:'camera','photo booth':'camera',booth:'camera',archive:'archive',library:'library',
      books:'library',bookiniz:'library',games:'games','arcade':'games',closet:'closet',clothes:'closet',
      trophies:'trophies',rooms:'rooms',room:'room',boards:'boards',projects:'projects',notes:'notes',
      map:'map',learn:'learn',politics:'politic','did you know':'didyouknow',tools:'tools',
      'lwazi games':'games','my journal':'diary'
    };
    function normalizeCommand(raw){return String(raw||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim()}
    function routeCommand(raw){var text=normalizeCommand(raw);if(text==='take me to journal'||text==='open journal'||text==='go to journal'||text==='show my journal')return 'diary';var match=null;Object.keys(widgetRoutes).forEach(function(alias){if(!match&&(text==='take me to '+alias||text==='open '+alias||text==='go to '+alias||text===alias+' open'||text==='show me '+alias||text==='show '+alias))match=widgetRoutes[alias]});if(match)return match;if(/(^|\s)(journal|diary)(\s|$)/.test(text))return 'diary';return null}
    window.__biglwaOpenSearchRoute=goRoute;
    window.__biglwaOpenSearchCategory=function(category){openPanel(category,{preferredCategory:category});return true};
    function close(){}
    function goRoute(route){close();var control=document.querySelector('[data-open="'+route+'"],button[data-widget-route="'+route+'"],a[href="#'+route+'"]');if(control){control.click();return}window.location.hash=route;setTimeout(function(){var el=document.getElementById(route)||document.querySelector('[data-widget-route="'+route+'"]');if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'center'})},80)}

    var panel=null;
    var activeHistoryId=null;
    var lwaziMode='off';
    try{var previousMode=sessionStorage.getItem('biglwa:lwazi:mode:v1');if(['npc','deep'].includes(previousMode))lwaziMode=previousMode}catch(e){}
    window.__biglwaLwaziMode=lwaziMode;
    window.__biglwaLwaziDeepThinking=lwaziMode==='deep';
    function historyService(){return window.BigLWALwaziHistory||null}
    function syncLwaziMode(){
      window.__biglwaLwaziMode=lwaziMode;
      window.__biglwaLwaziDeepThinking=lwaziMode==='deep';
      document.body.classList.toggle('bl-lwazi-deep-active',lwaziMode==='deep');
      var icon=document.querySelector('#studioApp .bl-lwazi-button');
      if(icon){
        icon.setAttribute('aria-pressed',lwaziMode==='off'?'false':'true');
        icon.setAttribute('aria-label',lwaziMode==='off'?'Choose L’wazi answer mode or search directory':'L’wazi answer mode: '+lwaziMode.toUpperCase());
        icon.title=lwaziMode==='off'?'L’wazi · search only':'L’wazi · '+(lwaziMode==='npc'?'NPC':'Deep');
      }
      document.querySelectorAll('#studioApp .bl-lwazi-mode-menu [data-lwazi-mode]').forEach(function(el){
        el.setAttribute('aria-checked',el.dataset.lwaziMode===lwaziMode?'true':'false');
      });
    }
    // One dropdown owner for the search bar. Update both panels and ARIA together.
    function setSearchDropdown(wrap,next){
      if(!wrap)return;
      var menu=wrap.querySelector('.bl-lwazi-mode-menu'),history=wrap.querySelector('.bl-lwazi-history-popover');
      if(menu)menu.hidden=next!=='mode';
      if(history)history.hidden=next!=='history';
      wrap.querySelector('.bl-lwazi-button')?.setAttribute('aria-expanded',next==='mode'?'true':'false');
      wrap.dataset.blSearchDropdown=next||'';
    }
    function onKey(e){if(e.key==='Escape'){
      var wrap=document.getElementById('globalSearch')?.closest('.search-wrap');
      if(wrap?.dataset.blSearchDropdown){setSearchDropdown(wrap,'');e.preventDefault();e.stopPropagation();return}
      close()
    }}
    close=function(){setSearchDropdown(document.getElementById('globalSearch')?.closest('.search-wrap'),'');if(!panel)return;lwaziVoice.stop();panel._githubRequest?.abort();if(layoutObserver)layoutObserver.disconnect();if(layoutRailObserver)layoutRailObserver.disconnect();panel.remove();panel=null;document.body.classList.remove('bl-search-is-open');var search=document.getElementById('globalSearch');if(search)search.setAttribute('aria-expanded','false');document.removeEventListener('keydown',onKey,true)};
    function mount(q){close();panel=document.createElement('aside');panel.className='bl-search-panel';panel.id='bl-studio-search-results';panel.setAttribute('role','region');panel.setAttribute('aria-label','Lwazi discovery search');var search=document.getElementById('globalSearch');var anchor=(search&&search.closest('header'))||search&&search.closest('[role="banner"]')||document.querySelector('#studioApp>header')||search&&search.parentElement||document.body.firstElementChild;if(anchor&&anchor.parentNode)anchor.insertAdjacentElement('afterend',panel);else document.body.insertBefore(panel,document.body.firstElementChild);document.body.classList.add('bl-search-is-open');observeSearchLayout();if(window.__biglwaLwaziSearchUi)window.__biglwaLwaziSearchUi.bind(panel);if(window.BigLWAMusicDiscovery)window.BigLWAMusicDiscovery.attachSearch(panel);if(window.BigLWADiscoveryExtras)window.BigLWADiscoveryExtras.attach(panel);if(search){search.setAttribute('aria-controls',panel.id);search.setAttribute('aria-expanded','true')}document.addEventListener('keydown',onKey,true)}
    function internalButton(label,route){return '<button type="button" class="bl-search-go bl-search-route'+(label==='Open in Library'?' bl-search-primary-action':'')+'" data-lwazi-route="'+esc(route)+'">'+esc(label)+' &#8599;</button>'}

    // Public source metadata only. Never infer gender, race or ancestry from names,
    // photographs, skin tone or a general biography search match.
    async function publicFigureMetadata(items){
      const ids=items.map(w=>Number(w.pageid)).filter(n=>Number.isSafeInteger(n)&&n>0);
      if(!ids.length)return {};
      try{
        const pages=await fetchJSON('https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&pageids='+ids.join('|')+'&format=json&origin=*');
        const refs=Object.values(pages.query?.pages||{}).filter(p=>/^Q\d+$/.test(p.pageprops?.wikibase_item||''));
        if(!refs.length)return {};
        const info=await fetchJSON('https://www.wikidata.org/w/api.php?action=wbgetentities&ids='+[...new Set(refs.map(p=>p.pageprops.wikibase_item))].join('|')+'&props=claims&format=json&origin=*');
        const out={};
        const values=(e,key)=>(e?.claims?.[key]||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value?.id).filter(Boolean);
        for(const page of refs){
          const e=info.entities?.[page.pageprops.wikibase_item],human=values(e,'P31').includes('Q5'),gender=values(e,'P21');
          out[page.pageid]={human,woman:human&&gender.length>0&&gender.every(v=>v==='Q6581072'||v==='Q1052281')};
        }
        return out;
      }catch{return {}}
    }
    // Editorially selected public youth stories; not an ancestry classification.
    function herstoryYouthStories(query,all){
      const stories=[{title:'Tay-K · Taymor McIntyre',tags:/\btay[\s-]?k\b|\btaymor\b|\bmcintyre\b|\bjuvenile\b|\byouth\b|\bincarceration\b|\brap\b|\bprison\b/i,summary:'A rapper prosecuted as an adult for conduct at age 16 and convicted of murder in 2019, with another murder conviction in 2025. His story invites scrutiny of youth sentencing, development, media incentives and rehabilitation while recognizing the victims and their families.',url:'https://apnews.com/article/c8b40c3c8209dfc01fed6de3f281c30b',source:'Associated Press · youth justice'}];
      return stories.filter(x=>all||x.tags.test(query)).map(x=>'<article class="bl-search-card bl-public-poster bl-herstory-editorial"><div class="bl-search-card-body"><span class="bl-search-kicker">Herstory · '+esc(x.source)+'</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.summary)+'</p><a class="bl-search-go bl-search-primary-action" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Read original story ↗</a></div></article>');
    }

    function bookCover(b){if(b.cover_i)return 'https://covers.openlibrary.org/b/id/'+encodeURIComponent(b.cover_i)+'-M.jpg?default=false';if(b.isbn&&b.isbn[0])return 'https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(b.isbn[0])+'-M.jpg?default=false';return ''}
    function userCard(u){
      var handle=String(u.username||'').replace(/^@/,''),privateProfile=u.accountVisibility==='private',name=privateProfile?handle:String(u.name||handle);
      var initials=name.trim().split(/\s+/).map(function(part){return part[0]}).join('').slice(0,2).toUpperCase();
      function hex(value){return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value||''))?String(value):''}
      function clamp(value,fallback,min,max){var n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback}
      var look=!privateProfile&&u.look&&typeof u.look==='object'?u.look:{},appearance=look.appearance&&typeof look.appearance==='object'?look.appearance:{},wallpaper=look.wallpaper&&typeof look.wallpaper==='object'?look.wallpaper:{};
      var aura=hex(appearance.auraColor)||(!privateProfile&&hex(u.auraColor))||'#7777a9';
      var plate=hex(appearance.widgetColor)||(!privateProfile&&hex(u.bannerColor))||'#f5ece5';
      var radius=clamp(appearance.widgetRadius??u.bannerRadius,12,0,40);
      var opacity=clamp(appearance.widgetOpacity,100,0,100),blur=clamp(appearance.widgetBlur,0,0,30),depth=clamp(appearance.widgetDepth,0,0,100);
      var angle=clamp(appearance.widgetShadowAngle,90,0,359),finish=['classic','liquid','frosted','frutiger','block'].includes(appearance.widgetFinish)?appearance.widgetFinish:'classic';
      var rad=angle*Math.PI/180,shadowX=(Math.cos(rad)*depth/18).toFixed(2),shadowY=(Math.sin(rad)*depth/18).toFixed(2);
      var wallpaperFit=['cover','contain','fill'].includes(wallpaper.fit)?wallpaper.fit:'cover';
      var wallpaperPosition=/^(?:center|top|bottom|left|right)(?:\s+(?:center|top|bottom|left|right))?$|^\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%$/i.test(String(wallpaper.position||''))?wallpaper.position:'center';
      var rgb=plate.length===4?plate.slice(1).split('').map(function(x){return parseInt(x+x,16)}):plate.slice(1).match(/../g).map(function(x){return parseInt(x,16)});
      var lum=rgb.map(function(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});
      var ink=(.2126*lum[0]+.7152*lum[1]+.0722*lum[2])>.179?'#171514':'#fff6ed';
      var style='--person-aura:'+aura+';--person-plate:'+plate+';--person-ink:'+ink+';--person-radius:'+radius+'px;--person-widget-color:'+plate+';--person-widget-opacity:'+opacity+'%;--person-widget-blur:'+blur+'px;--person-widget-depth:'+Math.round(depth/20)+'px;--person-widget-shadow-x:'+shadowX+'px;--person-widget-shadow-y:'+shadowY+'px;--person-widget-finish:'+finish+';--person-wallpaper-zoom:'+clamp(wallpaper.zoom,1,.5,3)+';--person-wallpaper-blur:'+clamp(wallpaper.blur,0,0,24)+'px;--person-wallpaper-overlay:'+(clamp(wallpaper.overlay,0,0,100)/100)+';--person-wallpaper-fit:'+wallpaperFit+';--person-wallpaper-position:'+wallpaperPosition;
      var photo=privateProfile?'':String(u.profilePhotoUrl||''),pos=u.profilePhotoPosition||{};
      var position=[pos.x,pos.y].map(function(n){return (Number.isFinite(n)?Math.max(0,Math.min(100,n)):50)+'%'}).join(' ');
      var image=/^https:\/\/(?:api\.biglwa\.com|biglwa-instagram-api\.leianmulatre-284\.workers\.dev)\/media\/profile-photo\//.test(photo)?'<img src="'+esc(photo)+'" style="object-position:'+position+'" alt="" loading="lazy" decoding="async" onerror="this.hidden=true">':'';
      var wallpaperMedia=!privateProfile&&look.wallpaperMedia&&typeof look.wallpaperMedia==='object'?look.wallpaperMedia:null;
      var wallpaperUrl=String(wallpaperMedia?.url||'').trim(),wallpaperKind=wallpaperMedia?.kind==='video'?'video':'image';
      var validWallpaper=/^https:\/\/(?:api\.biglwa\.com|biglwa-instagram-api\.leianmulatre-284\.workers\.dev)\/media\/wallpaper\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(wallpaperUrl);
      var wallpaperMarkup=validWallpaper?(wallpaperKind==='video'?'<span class="bl-profile-wallpaper-layer" aria-hidden="true"><video src="'+esc(wallpaperUrl)+'" muted loop playsinline preload="none" onerror="this.hidden=true"></video></span>':'<span class="bl-profile-wallpaper-layer" aria-hidden="true"><img src="'+esc(wallpaperUrl)+'" alt="" loading="lazy" decoding="async" onerror="this.hidden=true"></span>'):'';
      var roles=!privateProfile&&Array.isArray(u.publicRoles)?u.publicRoles.filter(r=>typeof r==='string'&&r.length<=32).slice(0,3):[];
      var roleMarkup=roles.length?'<div class="bl-profile-result-roles" aria-label="Community roles" style="display:flex;flex-wrap:wrap;gap:3px;margin:4px 0">'+roles.map(function(r){return '<span style="font:600 10px system-ui;border:1px solid currentColor;border-radius:4px;padding:2px 5px">'+esc(r)+'</span>'}).join('')+'</div>':'';
      var href='/'+encodeURIComponent(handle);
      var selfUid=String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||''),selfHandle=String(window.__biglwaIdentity?.username||'').replace(/^@/,'').toLowerCase();
      var own=!!(selfUid&&u.uid&&String(u.uid)===selfUid)||!!(selfHandle&&selfHandle===handle.toLowerCase());
      var connected=(window.BigLWASocial?.people||[]).some(function(p){return (u.uid&&p.uid===u.uid)||String(p.username||'').toLowerCase()===handle.toLowerCase()});
      var boo=own?'':connected?'<span class="bl-boo-connected">Boo ✓</span>':'<button class="bl-boo-request" type="button" data-bl-boo="'+esc(handle)+'" data-bl-boo-uid="'+esc(u.uid||'')+'" aria-label="Send Boo request to @'+esc(handle)+'"><span class="bl-boo-mark" aria-hidden="true">'+sectionSymbol('People')+'</span><span class="bl-boo-label">Boo request</span></button>';
      var connectIcon='<span class="bl-profile-connect-icon" role="img" aria-label="Connect" title="Connect"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><path d="M10.5 13.5a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07l-1.22 1.22"/><path d="M13.5 10.5a5 5 0 0 0-7.07 0l-2.12 2.12a5 5 0 0 0 7.07 7.07l1.22-1.22"/></svg></span>';
      return '<article class="bl-search-card bl-user-card bl-profile-banner-result" data-widget-finish="'+finish+'" style="'+esc(style)+'">'+wallpaperMarkup+'<span class="bl-profile-widget-glaze" aria-hidden="true"></span>'+connectIcon+'<span class="bl-profile-emblem" role="img" aria-label="BIG LWA member"></span><div class="bl-search-card-media bl-person-photo"><span aria-hidden="true">'+esc(initials)+'</span>'+image+'</div><div class="bl-search-card-body"><h3>@'+esc(handle)+'</h3>'+(name.toLowerCase()!==handle.toLowerCase()?'<p class="bl-profile-result-name">'+esc(name)+'</p>':'')+(!privateProfile&&u.bio?'<p class="bl-profile-result-bio">'+esc(String(u.bio).slice(0,180))+'</p>':'')+roleMarkup+'<a class="bl-search-go bl-profile-result-link" href="'+esc(href)+'" aria-label="View @'+esc(handle)+' profile">View profile &#8594;</a>'+boo+'<span class="bl-boo-status" role="status"></span></div></article>';
    }
    function bookCard(b){
      var cover=bookCover(b),fallback=b.cover_i&&b.isbn?.[0]?'https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(b.isbn[0])+'-M.jpg?default=false':'',meta=(b.author_name||[]).slice(0,2).join(', ')+(b.first_publish_year?' · '+b.first_publish_year:'');
      var score=Number(b.ratings_average),count=Number(b.ratings_count),goodreadsId=(Array.isArray(b.id_goodreads)?b.id_goodreads:[]).find(function(id){return /^\d+$/.test(String(id))});
      var goodreadsUrl=goodreadsId?'https://www.goodreads.com/book/show/'+encodeURIComponent(goodreadsId):'https://www.goodreads.com/search?q='+encodeURIComponent([b.title,(b.author_name||[])[0]].filter(Boolean).join(' '));
      var rating='<p class="bl-book-rating">'+(Number.isFinite(score)&&score>0&&score<=5&&Number.isFinite(count)&&count>0?'<span title="'+esc(count+' Open Library ratings')+'"><span class="bl-book-rating-star" aria-hidden="true">★</span> '+esc(score.toFixed(1))+'/5 · Open Library</span>':'')+'<a href="'+esc(goodreadsUrl)+'" target="_blank" rel="noopener noreferrer">Goodreads ↗</a></p>';
      var path=String(b.key||'');
      var libraryUrl=/^\/(?:works|books)\/[a-zA-Z0-9_-]+$/.test(path)?'https://openlibrary.org'+path:'';
      var libraryQuery=encodeURIComponent([b.title,(b.author_name||[])[0]].filter(Boolean).join(' '));
      return '<article class="bl-search-card bl-media-card bl-search-book'+(cover?'':' bl-book-no-cover')+'"'+
        ' data-bl-book-key="'+esc(path)+'" data-bl-book-title="'+esc(b.title||'Untitled')+
        '" data-bl-book-author="'+esc((b.author_name||[]).slice(0,3).join(', '))+
        '" data-bl-book-year="'+esc(b.first_publish_year||'')+
        '" data-bl-book-cover="'+esc(cover)+'"'+
        (libraryUrl?' data-bl-destination="'+esc(libraryUrl)+'"':'')+'>'+
        '<div class="bl-book-jacket" tabindex="0" aria-label="Preview book cover"><span class="bl-book-spine" aria-hidden="true"></span>'+'<span class="bl-book-cover-placeholder" aria-hidden="true">'+esc(b.title||'Untitled')+'</span>'+(cover?'<img class="bl-search-card-media" src="'+esc(cover)+'" data-bl-image-fallback="'+esc(fallback)+'" alt="Cover of '+esc(b.title||'this book')+'" loading="lazy" decoding="async">':'')+'</div>'+
        '<div class="bl-search-card-body"><span class="bl-search-kicker veve-eyebrow">Book</span><h3>'+esc(b.title||'Untitled')+'</h3>'+
        '<p class="bl-search-muted">'+esc(meta)+'</p>'+rating+(window.StudioLinks?.find(b.title,'book',b.author_name?.[0])||'')+
        '<button type="button" class="bl-search-go bl-search-route bl-search-primary-action" data-lwazi-route="library" data-lwazi-book-open="1">Open in Library &#8599;</button>'+ '<div class="bl-book-library-links"><a class="bl-search-go" target="_blank" rel="noopener noreferrer" href="https://search.worldcat.org/search?q='+libraryQuery+'">Find at a library ↗</a><a class="bl-search-go" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/public+library+near+me/">Nearby libraries ↗</a></div>'+
        '</div></article>';
    }
    function songCard(s){
      var originalArt=String(s.artworkUrl100||''),art=originalArt.replace(/100x100bb(?=\.(?:jpg|png|webp)(?:\?|$))/i,'600x600bb');
      var original=String(s.trackViewUrl||'');
      var songUrl=/^https:\/\/(?:music|itunes)\.apple\.com\//i.test(original)?original:'';
      var preview=String(s.previewUrl||'');
      var previewUrl=/^https:\/\/(?:audio(?:-ssl)?\.itunes\.apple\.com|[a-z0-9-]+\.mzstatic\.com)\//i.test(preview)?preview:'';
      var title=String(s.trackName||'Untitled');
      var artist=String(s.artistName||'Unknown artist');
      var attrs=' data-bl-song-title="'+esc(title)+'" data-bl-song-artist="'+esc(artist)+'"'+
        (previewUrl?' data-bl-song-preview="'+esc(previewUrl)+'"':'');
      return '<article class="bl-search-card bl-media-card bl-search-song"'+attrs+'>'+
        '<span class="bl-vinyl-record" aria-hidden="true"><span class="bl-vinyl-label"'+(art?' style="background-image:url(&quot;'+esc(art)+'&quot;)"':'')+'></span></span>'+
        '<div class="bl-vinyl-sleeve">'+
        (art?'<img class="bl-search-card-media" src="'+esc(art)+'" data-bl-image-fallback="'+esc(originalArt)+'" alt="" loading="lazy" decoding="async">':'<div class="bl-search-card-media bl-media-placeholder" aria-hidden="true">♫</div>')+
        '<div class="bl-search-card-body"><span class="bl-search-kicker veve-eyebrow">Song</span><h3>'+esc(title)+'</h3>'+
        '<p class="bl-search-muted">'+esc(artist)+(s.collectionName?' · '+esc(s.collectionName):'')+'</p></div></div>'+
        (songUrl?'<a class="bl-search-go bl-search-primary-action bl-vinyl-cover-link" href="'+esc(songUrl)+'" target="_blank" rel="noopener noreferrer" aria-label="'+
          (previewUrl?'Play preview of ':'Open ')+esc(title)+' by '+esc(artist)+(previewUrl?' in BIG LWA':' in Apple Music')+'">'+
          (previewUrl?'Play preview ▶':'Open song ↗')+'</a>':
          (previewUrl?'<button type="button" class="bl-search-go bl-search-primary-action bl-vinyl-cover-link" aria-label="Play preview of '+esc(title)+' by '+esc(artist)+'">Play preview ▶</button>':''))+
        '</article>';
    }
    function publicSqwibCard(p,u){var username=String(u.username||'').replace(/^@/,'');return '<article class="bl-search-card bl-sqwib-card"><div class="bl-search-card-body"><span class="bl-search-kicker">Public Sqwidz · @'+esc(username)+'</span><p>'+esc(String(p.text||'').slice(0,420))+'</p><a class="bl-search-go" href="'+esc(u.url||('/'+encodeURIComponent(username)))+'">View public profile &#8594;</a></div></article>'}
    async function publicUserPosts(users){if(!users.length||!window.BigLWASqwibs||typeof window.BigLWASqwibs.publicSqwibs!=='function')return [];var visible=users.filter(function(u){return !/private/i.test(String(u.accountVisibility||u.visibility||u.privacy||''))});if(!visible.length)return [];var posts=await window.BigLWASqwibs.publicSqwibs(90);var cards=[];posts.forEach(function(p){if(p.visibility!=='public'||!p.text)return;var u=visible.find(function(u){return (u.uid&&p.uid&&String(u.uid)===String(p.uid))||(p.username&&String(p.username).toLowerCase()===String(u.username||'').toLowerCase())});if(u&&cards.length<8)cards.push(publicSqwibCard(p,u))});return cards}
    function wikiCard(w,image,type){var title=String(w.title||'');var original='https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replace(/\s+/g,'_'));return '<article class="bl-search-card bl-media-card bl-search-wikipedia'+(type==='person'||type==='politics'||type==='research'?' bl-public-poster bl-archive-portrait':'')+'">'+(image?'<img class="bl-search-card-media" src="'+esc(image)+'" alt="'+esc(title)+'" loading="lazy" decoding="async">':'<div class="bl-search-card-media bl-media-placeholder">'+esc(type==='movie'?'Cinema':'Research')+'</div>')+'<div class="bl-search-card-body"><span class="bl-search-kicker">'+esc(type==='movie'?'Film, history & culture':type==='politics'?'Politics & public life':type==='person'?'Public figure · biography':'Research & culture')+'</span><h3>'+esc(title)+'</h3><p>'+esc(plainSnippet(w.snippet))+'</p><button type="button" class="bl-search-go bl-search-primary-action" data-lwa-wiki="'+esc(title)+'">Read in Lwapedia &#8599;</button><a class="bl-search-go" href="'+esc(original)+'" target="_blank" rel="noopener noreferrer">Original Wikipedia page ↗</a></div></article>'}
    function simpleCard(type,title,meta,body,image,route){return '<article class="bl-search-card bl-media-card">'+(image?'<img class="bl-search-card-media" src="'+esc(image)+'" alt="'+esc(title)+'" loading="lazy">':'<div class="bl-search-card-media bl-media-placeholder">'+esc(type)+'</div>')+'<div class="bl-search-card-body"><span class="bl-search-kicker">'+esc(type)+'</span><h3>'+esc(title)+'</h3>'+ (meta?'<p class="bl-search-muted">'+esc(meta)+'</p>':'')+(body?'<p>'+esc(body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim())+'</p>':'')+internalButton('Open in '+route.replace(/^./,function(c){return c.toUpperCase()}),route)+'</div></article>'}
    function lwaziSiteCard(title,description,url){
      return '<article class="bl-search-card bl-source-card bl-lwazi-site-card"><div class="bl-search-card-body"><span class="bl-search-kicker">BIG LWA · LWA & Order</span><h3>'+esc(title)+'</h3><p>'+esc(description)+'</p><a class="bl-search-go bl-search-primary-action" href="'+esc(url)+'">Read more &#8599;</a></div></article>';
    }
    function sectionId(title){return 'bl-section-'+String(title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
    // Search links stay local until clicked. Request repository data only on GitHub selection.
    // Simple Icons v13. Inline marks avoid requests to either service until a reader opens.
    function directoryLogo(kind){
      return kind==='reddit'?'<svg class="bl-provider bl-reddit-logo" width="22" height="22" fill="#ff4500" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg>':'<svg class="bl-provider bl-github-logo" width="22" height="22" fill="currentColor" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
    }
    function directoryLink(raw){
      let url;
      try{url=new URL(raw)}catch{return}
      if(!/^https?:$/.test(url.protocol))return;
      if(/^(?:(?:old|www|new|m)\.)?reddit\.com$/.test(url.hostname)){
        const m=url.pathname.match(/^\/r\/([\w]{1,21})(?:\/comments\/([a-z0-9]+)(?:\/([\w%-]+)(?:\/([a-z0-9]+))?)?)?\/?$/i);
        if(m)return {kind:'reddit',name:m[1],path:m[2]?url.pathname:''};
      }
      if(/^(?:www\.)?github\.com$/.test(url.hostname)){
        const m=url.pathname.match(/^\/([\w-]+\/[\w.-]+)(?:\/(?:issues|pull)\/(\d+))?\/?$/);
        if(m&&!/^(search|topics|orgs|settings|users|features)\//.test(m[1]))return {kind:'github',name:m[1],issue:m[2]};
      }
    }
    function readerWindow(kind,title){
      document.querySelector('dialog.bl-resource[open]')?.close();
      const dlg=document.createElement('dialog');
      dlg.className='bl-resource';dlg.setAttribute('aria-label',title);
      dlg.innerHTML='<header>'+directoryLogo(kind)+'<strong>'+esc(title)+'</strong><button type="button" aria-label="Close reader">×</button></header><main></main>';
      const abort=new AbortController();
      dlg.addEventListener('close',()=>{abort.abort();dlg.remove()},{once:true});
      dlg.querySelector('button').onclick=()=>dlg.close();
      dlg.addEventListener('keydown',e=>e.stopPropagation());
      document.body.append(dlg);dlg.showModal();
      return {body:dlg.querySelector('main'),signal:abort.signal};
    }
    function outside(url,label){
      return '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
    }

    function openLwapedia(title){
      const pageTitle=String(title||'').trim().slice(0,180);
      if(!pageTitle)return;
      document.querySelector('dialog.bl-resource[open]')?.close();
      const dlg=document.createElement('dialog');dlg.className='bl-resource bl-lwapedia';
      dlg.setAttribute('aria-label','Lwapedia · '+pageTitle);
      dlg.innerHTML='<header><span class="bl-lwapedia-mark" aria-hidden="true">L</span><strong>Lwapedia · '+esc(pageTitle)+'</strong><button type="button" aria-label="Close Lwapedia">×</button></header><main><p role="status">Opening article…</p></main>';
      const abort=new AbortController(),main=dlg.querySelector('main');
      dlg.addEventListener('close',()=>{abort.abort();dlg.remove()},{once:true});
      dlg.querySelector('header button').onclick=()=>dlg.close();
      dlg.addEventListener('keydown',e=>e.stopPropagation());
      dlg.addEventListener('click',event=>{
        const internal=event.target.closest('a[data-lwa-wiki]');
        if(internal){event.preventDefault();openLwapedia(internal.dataset.lwaWiki);}
      });
      document.body.append(dlg);dlg.showModal();
      const source='https://en.wikipedia.org/wiki/'+encodeURIComponent(pageTitle.replace(/\s+/g,'_'));
      const history='https://en.wikipedia.org/w/index.php?title='+encodeURIComponent(pageTitle.replace(/\s+/g,'_'))+'&action=history';
      const safeTags=new Set(['div','p','h2','h3','h4','h5','ul','ol','li','blockquote','table','thead','tbody','tfoot','tr','th','td','dl','dt','dd','pre','code','strong','b','em','i','br','hr','small','figure','figcaption','span']);
      const skipTags=new Set(['script','style','noscript','svg','math','form','input','button','iframe','video','audio','sup']);
      function safeAppend(node,parent){
        if(abort.signal.aborted)return;
        if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.nodeValue||''));return}
        if(node.nodeType!==Node.ELEMENT_NODE)return;
        const tag=node.tagName.toLowerCase();
        if(skipTags.has(tag)||/mw-editsection|reference|navbox|metadata|ambox|hatnote|toc|reflist|shortdescription/i.test(String(node.className||'')))return;
        if(tag==='a'){
          const href=node.getAttribute('href')||'';
          let url;try{url=new URL(href,'https://en.wikipedia.org')}catch{return}
          if(url.hostname==='en.wikipedia.org'&&url.pathname.startsWith('/wiki/')){
            const linked=decodeURIComponent(url.pathname.slice(6)).replace(/_/g,' ');
            if(linked&&!/^(?:Special|Help|File|Category|Template|Wikipedia|Portal):/i.test(linked)){
              const a=document.createElement('a');a.href='#lwapedia';a.dataset.lwaWiki=linked;a.title='Read '+linked+' in Lwapedia';
              node.childNodes.forEach(child=>safeAppend(child,a));parent.append(a);return;
            }
          }
          if(url.protocol==='https:'){
            const a=document.createElement('a');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';
            node.childNodes.forEach(child=>safeAppend(child,a));parent.append(a);return;
          }
          return;
        }
        if(tag==='img'){
          const raw=node.getAttribute('src')||node.getAttribute('data-src')||'';
          try{const url=new URL(raw,'https://en.wikipedia.org');if(url.protocol==='https:'&&/(^|\.)wikimedia\.org$/.test(url.hostname)){const img=document.createElement('img');img.src=url.href;img.alt=String(node.getAttribute('alt')||'');img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';parent.append(img)}}catch{}
          return;
        }
        if(!safeTags.has(tag)){node.childNodes.forEach(child=>safeAppend(child,parent));return}
        const el=document.createElement(tag);
        if(tag==='th'||tag==='td'){const span=Number(node.getAttribute('colspan'));if(span>1&&span<=8)el.colSpan=span}
        node.childNodes.forEach(child=>safeAppend(child,el));parent.append(el);
      }
      (async()=>{
        try{
          const url='https://en.wikipedia.org/w/api.php?action=parse&page='+encodeURIComponent(pageTitle)+'&prop=text&disableeditsection=1&disablelimitreport=1&formatversion=2&format=json&origin=*';
          const response=await fetch(url,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
          if(!response.ok)throw Error('Wikipedia did not return this article.');
          const data=await response.json(),article=data.parse;
          if(!article?.text)throw Error('No readable article text was returned.');
          if(abort.signal.aborted)return;
          const doc=new DOMParser().parseFromString(article.text,'text/html');
          const content=doc.querySelector('.mw-parser-output')||doc.body;
          content.querySelectorAll('script,style,noscript,nav,form,table.navbox,.mw-editsection,sup.reference,.reflist,.metadata,.ambox,.hatnote,.toc,.shortdescription').forEach(el=>el.remove());
          const attribution=document.createElement('section');attribution.className='bl-lwapedia-attribution';
          const credit=document.createElement('p');credit.textContent='Reading view · article text from Wikipedia contributors';attribution.append(credit);
          const license=document.createElement('small');license.textContent='Available under Creative Commons Attribution–ShareAlike 4.0 (CC BY-SA 4.0). BIG LWA adds this reading interface and internal links. Check the original article and its citations for context.';attribution.append(license);
          const references=document.createElement('p');
          references.innerHTML='<a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Original article ↗</a> · <a href="'+esc(history)+'" target="_blank" rel="noopener noreferrer">Article history & contributors ↗</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0 ↗</a>';
          attribution.append(references);
          const articleNode=document.createElement('article');articleNode.className='bl-lwapedia-article';
          content.childNodes.forEach(node=>safeAppend(node,articleNode));
          main.replaceChildren(attribution,articleNode);
          dlg.querySelector('header strong').textContent='Lwapedia · '+article.title;
        }catch(error){
          if(abort.signal.aborted)return;
          const message=document.createElement('p');message.setAttribute('role','alert');message.textContent=error.message||'Lwapedia could not open this article.';
          const link=document.createElement('a');link.href=source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Read original article on Wikipedia ↗';
          main.replaceChildren(message,link);
        }
      })();
    }
    window.__biglwaOpenLwapedia=openLwapedia;

    async function helpfulness(box,name,signal){
      const endpoint='https://biglwa-community-ratings.leianmulatre-284.workers.dev/r/'+name.toLowerCase();
      box.innerHTML='<strong>How helpful is r/'+esc(name)+'?</strong><p role="status">Loading ratings…</p><div class="bl-votes"></div><small>1 · Not helpful &nbsp; · &nbsp; 5 · Very helpful</small>';
      const msg=box.querySelector('p'),row=box.querySelector('div');
      let auth,member;
      async function refresh(method='GET',score){
        row.querySelectorAll('button').forEach(b=>b.disabled=true);
        try{
          const headers={};
          if(member){
            if(auth.currentUser?.uid!==member.uid)throw Error('Account changed. Reopen this community.');
            headers.Authorization='Bearer '+await member.getIdToken();
          }
          if(score)headers['Content-Type']='application/json';
          const response=await fetch(endpoint,{method,headers,body:score?JSON.stringify({score}):undefined,signal,cache:'no-store',redirect:'error',credentials:'omit'});
          const result=await response.json();
          if(!response.ok)throw Error(result.error||'Ratings unavailable.');
          if(signal.aborted||member&&member.uid!==auth.currentUser?.uid)return;
          const {average,votes,mine}=result;
          msg.textContent=(votes?average.toFixed(1)+' / 5 · '+votes+' BIG LWA rating'+(votes===1?'':'s'):'No ratings yet')+(mine?' · Your rating '+mine+'/5':member?'':' · Sign in to BIG LWA with a verified email to rate.');
          row.replaceChildren();
          for(const n of [1,2,3,4,5,...(mine?[0]:[])]){
            const b=document.createElement('button');b.type='button';b.textContent=n||'Remove';
            if(n){b.setAttribute('aria-label',n+' out of 5');b.setAttribute('aria-pressed',String(mine===n))}
            b.disabled=!member;b.onclick=()=>refresh(n?'PUT':'DELETE',n);row.append(b);
          }
        }catch(e){
          if(signal.aborted)return;
          msg.textContent=e.message+' Reopen to retry.';
          row.querySelectorAll('button').forEach(b=>b.disabled=!member);
        }
      }
      try{
        const [app,sdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
        if(app.getApps().length){
          auth=sdk.getAuth(app.getApps()[0]);await auth.authStateReady();
          if(signal.aborted)return;
          member=auth.currentUser?.emailVerified?auth.currentUser:null;
          const stop=sdk.onAuthStateChanged(auth,user=>{if(member&&member.uid!==user?.uid)box.closest('dialog')?.close()});
          signal.addEventListener('abort',stop,{once:true});
        }
      }catch{}
      if(!signal.aborted)refresh();
    }
    function readReddit({name,path},term=''){
      const {body,signal}=readerWindow('reddit',name?'r/'+name:'Reddit');
      const target=path?'https://www.reddit.com'+path:name?'https://www.reddit.com/r/'+name+'/':'https://www.reddit.com/search/?'+new URLSearchParams({q:term});
      body.innerHTML=(path?'<iframe title="Reddit post or comment" referrerpolicy="no-referrer" src="https://embed.reddit.com'+esc(path)+'?showmedia=true&amp;showtitle=true&amp;depth=2"></iframe>':'')+
        '<p>'+outside(target,path?'Join the conversation on Reddit':name?'Browse r/'+name:'Find posts on Reddit')+'</p>'+
        (path?'<small>Sign in on Reddit to reply or see the full thread. Some posts cannot be embedded.</small>':'')+
        (name?'<section class="bl-helpful"></section>':'')+
        '<form><label>Read a public post or comment, or rate a community<input required placeholder="Reddit permalink or r/community" maxlength="2048"></label><button>Open</button><small role="status"></small></form>';
      if(name)helpfulness(body.querySelector('section'),name,signal);
      body.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        const raw=e.target.querySelector('input').value.trim();
        const ref=directoryLink(raw.replace(/^\/?r\//i,'https://www.reddit.com/r/'));
        if(ref?.kind==='reddit')readReddit(ref);
        else e.target.querySelector('small').textContent='Use a full reddit.com/r/… link or r/community.';
      };
    }
    async function readGithub({name,issue,query}){
      const {body,signal}=readerWindow('github',name?name+(issue?' #'+issue:''):'Issues · '+query);
      const repo='/repos/'+name,thread=repo+'/issues/'+issue;
      const url=name?'https://github.com/'+name+(issue?'/issues/'+issue:''):'https://github.com/search?'+new URLSearchParams({q:query,type:'issues'});
      body.innerHTML='<div role="status">Loading GitHub…</div><section></section><p>'+outside(url,'Open on GitHub')+'</p>';
      const status=body.firstChild,list=body.querySelector('section');
      async function get(path,raw=false){
        const r=await fetch('https://api.github.com'+path,{signal,credentials:'omit',headers:{Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'}});
        if(!r.ok)throw Error(String(r.status));
        return raw?r.text():r.json();
      }
      function entry(label,text){
        const item=document.createElement('article');
        item.innerHTML='<strong>'+esc(label)+'</strong><pre>'+esc(String(text||'').slice(0,48000))+'</pre>';list.append(item);
      }
      try{
        if(issue){
          const post=await get(thread);entry(post.title+' · @'+post.user.login,post.body);
          status.textContent=post.comments+' comments';
          let page=1;
          const more=document.createElement('button');more.textContent='More comments';
          more.onclick=async()=>{
            more.disabled=true;
            try{
              const comments=await get(thread+'/comments?per_page=20&page='+page);
              comments.forEach(c=>entry('@'+c.user.login,c.body));
              if(page++*20<post.comments&&comments.length)list.append(more);else more.remove();
            }catch{status.textContent='Comments unavailable. Try GitHub.'}
            finally{more.disabled=false}
          };
          if(post.comments)await more.onclick();
        }else{
          const rows=name?await get(repo+'/issues?per_page=12'):(await get('/search/issues?'+new URLSearchParams({q:query,per_page:'15'}))).items;
          status.textContent=rows.length?'Issues & pull requests':'No matching threads.';
          rows.forEach(item=>{
            const ref=directoryLink(item.html_url);if(ref?.kind!=='github'||!ref.issue)return;
            const b=document.createElement('button');b.className='bl-thread';b.textContent=(name?'':ref.name+' · ')+'#'+ref.issue+' '+item.title+' · '+item.comments+' replies';b.onclick=()=>readGithub(ref);list.append(b);
          });
          if(name){
            const read=document.createElement('button');read.textContent='Read README';list.prepend(read);
            read.onclick=async()=>{read.disabled=true;try{const text=await get(repo+'/readme',true);list.replaceChildren();status.textContent='README';entry(name,text)}catch{read.textContent='README unavailable'}};
          }
        }
      }catch{status.textContent='GitHub could not load this resource. Try the original link.'}
    }
    let civicSocialRequest;
    document.addEventListener('toggle',async event=>{
      const details=event.target;
      if(!details.open||!details.matches?.('.politc-poster.is-record > details.politc-poster-context')||details.querySelector('.bl-poster-links'))return;
      const heading=details.parentElement.querySelector(':scope > strong'),subject=heading?.textContent.trim();if(!subject)return;
      const links=document.createElement('div');links.className='bl-poster-links';links.setAttribute('aria-label','Published social profiles');
      const status=document.createElement('small');status.textContent='Checking published social profiles…';links.append(status);details.append(links);
      const allowed={'instagram.com':'Instagram','facebook.com':'Facebook','x.com':'X','twitter.com':'X','youtube.com':'YouTube','tiktok.com':'TikTok','threads.net':'Threads','bsky.app':'Bluesky'};
      const found=new Map();
      function add(raw){try{const u=new URL(raw),label=allowed[u.hostname.replace(/^www\./,'')];if(label&&u.protocol==='https:'&&!u.username&&!u.password&&!found.has(label)&&u.pathname.length>1)found.set(label,u.href)}catch{}}
      for(const a of details.querySelectorAll('a[href]'))add(a.href);
      try{
       civicSocialRequest ||= fetch('/assets/discovery/civic-law.json',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('unavailable');return r.json()}).catch(()=>({}));
       const data=await civicSocialRequest;
       const key=subject.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
       const record=data.social?.[key],district=heading.dataset.trackerDistrict;
       if(record&&(!district||record.district===district))for(const url of record.urls||[])add(url);
      }catch{}
      if(!details.isConnected)return;
      status.textContent=found.size?'Published public profiles':'No verified social profiles available for this record.';
      for(const [label,url] of found){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label+' ↗';links.append(a)}
    },true);
    document.addEventListener('click',event=>{
      const b=event.target.closest?.('[data-bl-reader]');if(!b)return;
      event.preventDefault();event.stopPropagation();
      const ref=directoryLink(b.dataset.blReader);
      if(ref?.kind==='reddit')readReddit(ref);
      else if(ref?.kind==='github')readGithub(ref);
      else if(b.dataset.blReader==='reddit')readReddit({},b.dataset.term);
      else readGithub({query:b.dataset.term});
    },true);
    function directoryCard(kind,kicker,title,summary,url,action,term=''){
      const local=kicker==='Reddit · Community'||action==='View repository';
      const reader=local?url:kind==='github'&&title==='Issues'?'github':kind==='reddit'&&['Posts','Comments','Communities'].includes(title)?'reddit':'';
      const label=kind==='github'?'Read threads':local?'Read & rate':title==='Communities'?'Rate an r/…':'Read a link';
      const launch=reader?'<button type="button" class="bl-search-go bl-search-primary-action" data-bl-reader="'+esc(reader)+'" data-term="'+esc(term)+'">'+label+'</button>':'';
      return '<article class="bl-search-card bl-directory-card bl-directory-'+kind+'" data-bl-destination="'+esc(url)+'">'+
        '<div class="bl-search-card-body"><span class="bl-search-kicker">'+esc(kicker)+'</span>'+
        '<h3>'+esc(title)+'</h3><p>'+esc(summary)+'</p>'+
        '<div class="bl-directory-actions">'+launch+'<a class="bl-search-go'+(reader?'':' bl-search-primary-action')+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(reader?'Original':action)+' ↗</a></div></div></article>';
    }
    function redditDirectory(q){
      const cards=[],match=q.match(/^\/?r\/([a-z0-9_]{1,21})(?:\s+(.+))?$/i);
      const term=match?.[2]||match?.[1]||q;
      const communities=[
        ['Music',/\bmusic|album|song|guitar|playlist|hip hop|jazz/i],
        ['WeAreTheMusicMakers',/produc(tion|er)|beatmaking|mixing|songwriting|recording/i],
        ['Art',/\bart\b|artwork|painting|drawing/i],['Design',/design|typography|poster|branding/i],
        ['photography',/photo|camera|lens/i],['movies',/movie|cinema|film/i],
        ['books',/book|novel|author|reading/i],['writing',/writing|poetry|fiction|storytelling/i],
        ['learnprogramming',/programming|coding|python|javascript|software/i],['webdev',/web dev|html|css|react\b|javascript/i],
        ['AskHistorians',/history|historical|revolution/i],['science',/science|biology|physics|climate/i],
        ['UCLA',/\bucla\b/i],['minnesota',/minnesota|minneapolis|rochester mn/i],['Haiti',/haiti|kreyòl|kreyol/i]
      ];
      const within=name=>{
        const root='https://www.reddit.com/r/'+name+'/';
        const browse=match&&!match[2];
        cards.push(directoryCard('reddit','Reddit · Community','r/'+name,browse?'Browse this subreddit on Reddit.':'Search this community for “'+term+'”.',browse?root:root+'search/?'+new URLSearchParams({q:term,restrict_sr:'1'}),browse?'Visit community':'Search r/'+name));
      };
      if(match)within(match[1]);
      for(const [type,label,detail] of [['link','Posts','Find discussions and recommendations'],['sr','Communities','Find subreddits by topic'],['comment','Comments','Look through replies and conversations'],['user','People','Look up public Reddit profiles']]){
        cards.push(directoryCard('reddit','Reddit search',label,detail+' for “'+term+'”.','https://www.reddit.com/search/?'+new URLSearchParams({q:term,type}),'Search Reddit',term));
      }
      if(!match)communities.filter(([,pattern])=>pattern.test(q)).slice(0,4).forEach(([name])=>within(name));
      return cards;
    }
    function githubDirectory(q,state){
      const cards=state.rows.map(item=>{
        const stats=[item.language,'★ '+Number(item.stargazers_count||0).toLocaleString(),item.license?.spdx_id].filter(x=>x&&x!=='NOASSERTION').join(' · ');
        return directoryCard('github',stats,item.full_name,(item.description||'Public repository on GitHub.').slice(0,180),'https://github.com/'+item.full_name,'View repository');
      });
      for(const [type,title] of [['repositories','Repositories'],['issues','Issues'],['discussions','Discussions'],['users','People & organizations']]){
        const info=type==='repositories'&&state.message?state.message:'Search GitHub '+title.toLowerCase()+' for “'+q+'”.';
        cards.push(directoryCard('github','GitHub search',title,info,'https://github.com/search?'+new URLSearchParams({q,type}),'Search GitHub',q));
      }
      return cards;
    }
    async function repositoryMatches(q,current){
      const controller=new AbortController();
      current._githubRequest=controller;
      const timeout=setTimeout(()=>controller.abort(),7500);
      try{
        const response=await fetch('https://api.github.com/search/repositories?'+new URLSearchParams({q,per_page:'10'}),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if(!response.ok)throw Error('Repository search unavailable');
        const data=await response.json();
        return data.items.filter(item=>/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(item?.full_name||'')&&!item.private).slice(0,10);
      }finally{clearTimeout(timeout);delete current._githubRequest}
    }
    function sectionSymbol(title){
      if(title==='Reddit'||title==='GitHub')return directoryLogo(title.toLowerCase());
      const route=/^all$/i.test(title)?'veve':/images?/i.test(title)?'feed':/politic|politque/i.test(title)?'politc':/research/i.test(title)?'tools':/stream|video/i.test(title)?'stream':/people|users/i.test(title)?'connect':/books|herstory/i.test(title)?'library':/sqwidz/i.test(title)?'notes':/songs/i.test(title)?'music':/place|map/i.test(title)?'map':/games?/i.test(title)?'games':/widget/i.test(title)?'studio':null;
      if(route&&window.BigLWADiscoveryExtras?.symbol){const art=window.BigLWADiscoveryExtras.symbol(route);return /^herstory$/i.test(title)?'<span class="bl-herstory-symbol">'+art+'</span>':art;}
      if(/^all$/i.test(title))return '<span class="bl-veve-symbol" aria-hidden="true">✺</span>';
      if(/^images?$/i.test(title))return '<img src="/assets/feed-symbol-generated.png" alt="" loading="lazy">';
      if(/^herstory$/i.test(title))return '<span class="bl-herstory-symbol" aria-hidden="true">'+sectionSymbol('Books')+'</span>';
      var type=/jobs?|career/i.test(title)?'tools':/image/i.test(title)?'feed':/politic|politque/i.test(title)?'politc':/research/i.test(title)?'research':/book/i.test(title)?'library':/stream|video|cinema/i.test(title)?'stream':/sqwidz/i.test(title)?'notes':/user|people/i.test(title)?'connect':/song/i.test(title)?'music':/place|map/i.test(title)?'map':/games?/i.test(title)?'games':/widget/i.test(title)?'studio':'archive';
      if(type==='politc')return '<img src="/assets/politc-nyame-baatanpa.svg" alt="" loading="lazy">';
      if(type==='research')return '<img src="/assets/tools-hand-eye.svg" alt="" loading="lazy">';
      var selectors=[
        '#studioApp .sidebar-navigation-row[data-sidebar-route-row="'+type+'"] .sidebar-route-icon',
        '#studioApp .sidebar-widget-restore-row[data-shortcut-row="'+type+'"] .sidebar-route-icon',
        '#studioApp [data-sidebar-route-row="'+type+'"] .sidebar-route-icon',
        '#studioApp #'+type+' .card-head .card-icon',
        '#studioApp #'+type+' .card-icon',
        '#studioApp [data-shortcut-row="'+type+'"] .sidebar-route-icon'
      ];
      if(type==='veve')selectors.push('#studioApp [data-open="veve"] .card-icon');
      for(var i=0;i<selectors.length;i++){
        var source=document.querySelector(selectors[i]);if(!source)continue;
        var artwork=source.matches('svg,img')?source:source.querySelector('svg,img');
        if(artwork)return artwork.outerHTML;
        var fallback=source.textContent.trim();if(fallback&&fallback.length<4)return esc(fallback);
      }
      var fallback={veve:'✺',stream:'▶',connect:'✣',library:'▥',notes:'▤',music:'♫',map:'⌖',studio:'▦',archive:'▤'};
      return fallback[type]||'◉';
    }
    var layoutObserver=null,layoutRailObserver=null,fitFrame=0;
    function fitSearchPanel(){
      if(!panel||!panel.parentElement||panel.hidden||panel.closest('[hidden]'))return;
      var parent=panel.parentElement.getBoundingClientRect(),rail=document.querySelector('#studioApp .sidebar');
      var bounds=rail&&rail.getBoundingClientRect();
      var visible=!!(rail&&bounds&&getComputedStyle(rail).visibility!=='hidden'&&getComputedStyle(rail).display!=='none'&&bounds.width>0);
      // Widget-style responsive gutter: use the *current* Skeleton Key edge,
      // not the fixed search field position. Collapsing the rail gives space back.
      var side=visible&&bounds.height>bounds.width;
      var rightSide=side&&bounds.left>parent.left+parent.width/2;
      var safeX=side&&!rightSide?bounds.right+12:parent.left+12;
      var left=Math.max(12,Math.ceil(safeX-parent.left));
      var right=rightSide?Math.max(12,Math.ceil(parent.right-bounds.left+12)):12;
      if(panel.style.getPropertyValue('--bl-search-left')!==left+'px')panel.style.setProperty('--bl-search-left',left+'px');
      if(panel.style.getPropertyValue('--bl-search-right')!==right+'px')panel.style.setProperty('--bl-search-right',right+'px');
    }
    function scheduleFit(){
      if(fitFrame||!panel||!panel.parentElement)return;
      fitFrame=requestAnimationFrame(function(){fitFrame=0;fitSearchPanel()});
    }
    function observeSearchLayout(){
      fitSearchPanel();
      if(layoutObserver)layoutObserver.disconnect();
      if(layoutRailObserver)layoutRailObserver.disconnect();
      var rail=document.querySelector('#studioApp .sidebar');
      if(window.ResizeObserver){layoutObserver=new ResizeObserver(scheduleFit);layoutObserver.observe(panel.parentElement);if(rail)layoutObserver.observe(rail)}
      if(window.MutationObserver&&rail){
        layoutRailObserver=new MutationObserver(scheduleFit);
        layoutRailObserver.observe(rail,{attributes:true,attributeFilter:['class','style','aria-expanded','data-state']});
      }
    }
    window.addEventListener('resize',scheduleFit,{passive:true});
    window.addEventListener('biglwa:desktop-toolbar-side',scheduleFit);
    new MutationObserver(scheduleFit).observe(document.body,{attributes:true,attributeFilter:['class']});
    function section(title,cards,category){if(!cards||!cards.length)return '';var ui=window.__biglwaLwaziSearchUi;var markup=cards.map(function(card,i){return ui&&ui.decorateCard?ui.decorateCard(card,i,title):card});var sid=sectionId(title);var compact=/^(BigLWA users|Games|Stream videos|Veve video vibes|Cinema & video|WLA · Movies & series|Politics & public life|Public figures|Public Figures & Politics|Herstory|Research & culture|Books|Songs)$/.test(title);return '<section class="bl-search-section'+(compact?' bl-compact-reel':'')+'" data-bl-category="'+esc(category||'research')+'" id="'+sid+'"><div class="bl-reel-heading"><h2><span class="bl-search-section-icon" aria-hidden="true">'+(title==='BigLWA users'?'<span class="bl-profile-section-emblem" aria-hidden="true"></span>':sectionSymbol(title))+'</span>'+esc(title)+'</h2><div class="bl-reel-arrows"><button type="button" data-bl-reel-step="-1" aria-label="Previous '+esc(title)+'" aria-controls="'+sid+'-reel" disabled>‹</button><span class="bl-reel-count" aria-hidden="true"></span><button type="button" data-bl-reel-step="1" aria-label="More '+esc(title)+'" aria-controls="'+sid+'-reel">›</button></div></div><div class="bl-search-grid bl-search-reel" id="'+sid+'-reel" role="region" aria-label="'+esc(title)+' results" tabindex="0"'+(cards.length===1?' data-bl-single="true"':'')+'>'+markup.join('')+'</div></section>'}
    // Replaceable speech output. A future trusted voice adapter implements
    // start(text,{onEnd,onError}) and returns {pause,resume,stop}. No uploaded
    // code, model weights, or voice credentials are executed in the browser.
    function createLwaziVoice(){
      let provider=null,active=null,serial=0;
      function chunks(text){
        const out=[];let rest=String(text||'').trim();
        while(rest.length){let cut=Math.min(220,rest.length);if(cut<rest.length){const part=rest.slice(0,cut);const sentence=Math.max(part.lastIndexOf('. '),part.lastIndexOf('! '),part.lastIndexOf('? '),part.lastIndexOf('\n'));const space=part.lastIndexOf(' ');cut=sentence>70?sentence+1:space>0?space:cut}out.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trimStart()}
        return out.filter(Boolean);
      }
      const native={
        start(text,{onEnd,onError}){
          const synth=window.speechSynthesis,Utterance=window.SpeechSynthesisUtterance;
          if(!synth||!Utterance)throw Error('Speech playback is unavailable on this browser.');
          const lang=document.documentElement.lang||navigator.language||'en-US',voices=synth.getVoices().filter(v=>v.localService===true);
          const voice=voices.find(v=>v.lang===lang)||voices.find(v=>v.lang.split('-')[0]===lang.split('-')[0])||voices.find(v=>v.default)||voices[0];
          if(!voice)throw Error('No local speech voice is available yet. Enable a device voice and try again.');
          const queue=chunks(text);let stopped=false,utter=null;
          function next(){if(stopped)return;if(!queue.length){onEnd();return}utter=new Utterance(queue.shift());utter.voice=voice;utter.lang=voice.lang;utter.rate=.95;utter.onend=next;utter.onerror=e=>{if(!stopped){stopped=true;onError(Error('Speech playback interrupted: '+(e.error||'unknown error')))}};synth.speak(utter)}
          next();
          return {pause:()=>synth.pause(),resume:()=>synth.resume(),stop(){stopped=true;if(utter){utter.onend=null;utter.onerror=null}synth.cancel()}};
        }
      };
      function stop(){serial++;const prior=active;active=null;if(prior){try{prior.session?.stop()}catch{}prior.notify('idle','')}}
      function play(text,notify){
        stop();const id=serial;const job={session:null,notify,state:'playing'};active=job;notify('playing','Reading aloud');
        const finish=(error)=>{if(serial!==id||active!==job)return;active=null;notify('idle',error?String(error.message||error):'')};
        try{job.session=(provider||native).start(text,{onEnd:()=>finish(),onError:finish});if(!job.session||typeof job.session.stop!=='function')throw Error('Invalid voice adapter.');}catch(e){finish(e)}
      }
      function toggle(text,notify){
        if(active?.notify!==notify){play(text,notify);return}
        const job=active;
        try{if(job.state==='playing'){if(typeof job.session?.pause!=='function'){stop();return}job.session.pause();job.state='paused';notify('paused','Paused')}
        else{if(typeof job.session?.resume!=='function'){stop();return}job.session.resume();job.state='playing';notify('playing','Reading aloud')}}catch(e){stop();notify('idle',String(e.message||e))}
      }
      window.addEventListener('pagehide',stop);
      return Object.freeze({play,toggle,stop,chunks,registerProvider(adapter){if(adapter!==null&&typeof adapter?.start!=='function')throw Error('Voice adapter needs start(text, callbacks).');stop();provider=adapter}});
    }
    const lwaziVoice=window.BigLWALwaziVoice||(window.BigLWALwaziVoice=createLwaziVoice());
    let lwaziAutoRead=false;
    function attachLwaziVoice(host,body,autoplay=false){
      if(!host||!body)return;
      host.querySelector(':scope > .bl-lwazi-voice-controls')?.remove();
      const spoken=String(body.innerText||body.textContent||'').replace(/^\s*L’wazi\s*·\s*/,'').trim();
      if(!spoken||/^(?:Thinking…|L’wazi is thinking…)$/i.test(spoken))return;
      const controls=document.createElement('div');controls.className='bl-lwazi-voice-controls';
      const play=document.createElement('button'),stop=document.createElement('button'),status=document.createElement('span');
      play.type=stop.type='button';play.textContent='🔊 Listen';play.setAttribute('aria-label','Read L’wazi response aloud');
      stop.textContent='■ Stop';stop.hidden=true;status.setAttribute('role','status');
      const notify=(state,message)=>{play.textContent=state==='playing'?'Ⅱ Pause':state==='paused'?'▶ Resume':'🔊 Listen';play.setAttribute('aria-label',state==='playing'?'Pause reading':state==='paused'?'Resume reading':'Read L’wazi response aloud');stop.hidden=state==='idle';status.textContent=message||''};
      play.onclick=()=>lwaziVoice.toggle(spoken,notify);stop.onclick=()=>lwaziVoice.stop();controls.append(play,stop,status);host.append(controls);
      if(autoplay&&lwaziAutoRead)lwaziVoice.play(spoken,notify);
    }
    function lwaziInline(raw){
      var source=String(raw||''),out='',from=0;
      var tokens=/\*\*([^*\n]+)\*\*|__([^_\n]+)__|(?<!\*)\*([^*\n]+)\*(?!\*)|(?<!_)_([^_\n]+)_(?!_)|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
      var hit;
      while((hit=tokens.exec(source))){
        out+=esc(source.slice(from,hit.index));
        if(hit[1]!=null||hit[2]!=null)out+='<strong>'+esc(hit[1]||hit[2])+'</strong>';
        else if(hit[3]!=null||hit[4]!=null)out+='<em>'+esc(hit[3]||hit[4])+'</em>';
        else if(hit[5]!=null)out+='<code>'+esc(hit[5])+'</code>';
        else if(hit[6]!=null){
          var href='';try{var u=new URL(hit[7]);if(/^https?:$/.test(u.protocol))href=u.href}catch(e){}
          out+=href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(hit[6])+'</a>':esc(hit[0]);
        }
        from=tokens.lastIndex;
      }
      return out+esc(source.slice(from));
    }
    function renderAnswer(target,value){
      if(!target)return;
      var raw=String(value==null?'':typeof value==='object'?(value.answer||value.text||'No answer available.'):value).replace(/\r\n?/g,'\n');
      var parts=[],block=[],items=[],listType='',startAt=1;
      function flushList(){if(items.length){parts.push('<'+listType+(listType==='ol'&&startAt!==1?' start="'+startAt+'"':'')+'>'+items.map(function(line){return '<li>'+lwaziInline(line)+'</li>'}).join('')+'</'+listType+'>');items=[];listType=''}}
      function flushBlock(){if(block.length){parts.push('<p>'+block.map(lwaziInline).join('<br>')+'</p>');block=[]}}
      raw.split('\n').forEach(function(line){
        var heading=line.match(/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/);
        var boldHeading=line.match(/^\s*\*\*([^*\n]+)\*\*\s*$/);
        if(heading||boldHeading){flushBlock();flushList();var level=heading?Math.min(6,heading[1].length+2):3;parts.push('<h'+level+' class="bl-lwazi-md-heading">'+lwaziInline(heading?heading[2]:boldHeading[1])+'</h'+level+'>');return}
        var item=line.match(/^\s*(?:([-*+•])|(\d+)[.)])\s+(.+)$/);
        if(item){flushBlock();var kind=item[2]?'ol':'ul';if(listType!==kind){flushList();listType=kind;startAt=Number(item[2]||1)}items.push(item[3]);return}
        flushList();
        if(!line.trim()){flushBlock();return}
        block.push(line);
      });
      flushBlock();flushList();
      target.innerHTML=parts.join('')||'<p></p>';
    }
    function renderThreadReply(node,value){renderAnswer(node,value);var prefix=document.createElement('strong');prefix.className='bl-lwazi-turn-prefix';prefix.textContent='L’wazi · ';node.prepend(prefix)}

    function renderLwaziPhotoPreview(host,query,items,images){
      if(!host||!Array.isArray(items)||!images)return;
      var placeIntent=/\b(?:where|place|places|near|nearby|visit|travel|trip|restaurant|cafe|coffee|hotel|museum|gallery|park|beach|landmark|shop|store|city|neighborhood|directions)\b/i.test(query);
      var photos=items.filter(function(w){return w&&w.title&&typeof images[w.title]==='string'&&/^https:\/\/upload\.wikimedia\.org\//i.test(images[w.title])}).slice(0,3);
      if(!photos.length){host.hidden=true;host.replaceChildren();return}
      var gallery=document.createElement('div');gallery.className='bl-lwazi-photo-grid';
      photos.forEach(function(w){
        var article=document.createElement('article');article.className='bl-lwazi-photo-card';
        var img=document.createElement('img');img.src=images[w.title];img.alt='Image related to '+w.title;img.loading='lazy';img.decoding='async';
        var details=document.createElement('details');details.className='bl-lwazi-photo-details';
        var summary=document.createElement('summary');summary.textContent=placeIntent?'Details & review links':'About this image';details.append(summary);
        var info=document.createElement('p');info.textContent=plainSnippet(w.snippet||'').slice(0,200)||'See the encyclopedia article for background.';details.append(info);
        var source=document.createElement('a');source.href='https://en.wikipedia.org/wiki/'+encodeURIComponent(w.title.replace(/\s+/g,'_'));source.target='_blank';source.rel='noopener noreferrer';source.textContent='Wikipedia article ↗';details.append(source);
        if(placeIntent){
          var note=document.createElement('p');note.textContent='Ratings and reviews are not imported into BIG LWA yet. These are optional source links.';details.append(note);
          [['Google Maps reviews','https://www.google.com/maps/search/?api=1&query='],['Yelp reviews','https://www.yelp.com/search?find_desc=']].forEach(function(pair){
            var link=document.createElement('a');link.href=pair[1]+encodeURIComponent(w.title);link.target='_blank';link.rel='noopener noreferrer';link.textContent=pair[0]+' ↗';details.append(link);
          });
        }
        var name=document.createElement('strong');name.textContent=w.title;
        article.append(img,name,details);gallery.append(article);
      });
      var heading=document.createElement('h3');heading.textContent=placeIntent?'Places & photos':'Related photos';
      var note=document.createElement('p');note.className='bl-lwazi-photo-credit';note.textContent='Image previews via Wikipedia / Wikimedia Commons. Open details here without leaving BIG LWA.';
      host.replaceChildren(heading,gallery,note);host.hidden=false;
    }



    function creatorSiteIntent(q){
      return /\b(?:big\s*lwa|leian\s+(?:mulatre|stanley)|@leian\b)\b/i.test(q)||/\b(?:who (?:made|created|built|designed) (?:you|this (?:site|website|app|platform)|l['’]?wazi)|your (?:creator|founder))\b/i.test(q);
    }
    async function creatorPublicMedia(){
      const directory=window.BigLWAUserDirectory;
      if(!directory?.loadPublicProfile)return [];
      const profile=await directory.loadPublicProfile('leian');
      if(!profile?.uid||profile.accountVisibility!=='public')return [];
      const [app,f]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')]);
      const db=f.getFirestore(app.getApps().find(a=>a.options?.projectId==='biglwa'));
      const snapshot=await f.getDocs(f.query(f.collection(db,'posts'),f.where('uid','==',profile.uid),f.where('state','==','approved'),f.where('veveFeatured','==',true),f.where('veveOptOut','==',false),f.limit(12)));
      const cards=[];
      for(const d of snapshot.docs){
        const p=d.data();if(p.uid!==profile.uid||p.state!=='approved'||p.veveFeatured!==true||p.veveOptOut!==false||p.myFeedOptOut===true||p.visibility==='private')continue;
        const raw=p.thumbnailUrl||p.coverImageUrl||p.imageUrl||p.imageUrls?.[0]||'';
        let photo='';try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password)photo=u.href}catch{}
        if(!photo)continue;
        cards.push('<article class="bl-lwazi-photo-card"><a href="/leian" aria-label="View creator profile"><img src="'+esc(photo)+'" alt="'+esc(String(p.caption||'Public MyFeed media').slice(0,100))+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a><strong>'+esc(String(p.caption||'From public MyFeed').slice(0,100))+'</strong></article>');
        if(cards.length>=3)break;
      }
      return cards;
    }

    function wantsResearchSources(question){
      var q=String(question||'').toLowerCase().trim();
      return /\b(?:citations?|cite|bibliograph(?:y|ies)|peer[- ]reviewed|fact[- ]check(?:ing)?|verify|verification)\b/.test(q)||
        /\b(?:find|show|give|provide|list|link|look up|pull|include|use)\b.{0,70}\b(?:sources?|references?|studies|papers?|research|evidence)\b/.test(q)||
        /\b(?:research|investigate|analy[sz]e)\s+(?:the|this|these|those|my|our|a|an|into|on|about|how|why|whether|what)\b/.test(q)||
        /^(?:what|which|where)\b.{0,45}\b(?:sources?|citations?|references?|evidence)\b/.test(q);
    }
    var lwaziConversationCount=0;
    function conversationIntent(q){
      var clean=String(q||'').toLowerCase().trim().replace(/’/g,"'").replace(/[?!.;,]+$/g,'').replace(/\s+/g,' ');
      if(/^(?:hi|hello|hey|hey there|yo|good morning|good afternoon|good evening|what's up|wassup)$/.test(clean)){
        var greetings=['Hey. I’m L’wazi. What’s on your mind?','Hey, welcome in. What are we thinking about today?'];
        return {kind:'greeting',reply:greetings[(lwaziConversationCount++)%greetings.length]};
      }
      if(/^(?:how (?:are|r) (?:you|u|ya)(?: doing)?|how (?:you|u|ya) doing|how's it going|how is it going|how do you feel|you good|hru)$/.test(clean)){
        var checkins=['Running on code and curiosity. How are you doing?','Functioning, questioning, and resisting the urge to over-explain. You good?'];
        return {kind:'greeting',reply:checkins[(lwaziConversationCount++)%checkins.length]};
      }
      if(/^(?:who (?:made|created|built|designed) (?:you|l'?wazi|this|big ?lwa|this site|this website|this app|this platform)|who is your (?:creator|founder)|who built big ?lwa)$/.test(clean)){
        return {kind:'identity',reply:'If you mean BIG LWA and me: Leian built this world. L’wazi is a small piece of Leian’s politicized body, translated into software. If you meant a song, image, or something else, tell me which one and I’ll follow the credits.'};
      }
      if(/^(?:who are you|what are you|what is l'?wazi|tell me about yourself|tell me about l'?wazi)$/.test(clean)){
        var identities=[
          'I’m L’wazi: a bit of code, a lot of questions, and an intentionally political point of view. Leian made me for BIG LWA. I’m not a person hiding in the machine, but I can help you think, find, and make things.',
          'A caricature of a Black man’s conscience inside a machine? That’s one way to describe the character. More precisely, I’m L’wazi—Leian’s authored AI voice for BIG LWA. Curious, critical, and definitely software.'
        ];
        return {kind:'identity',reply:identities[(lwaziConversationCount++)%identities.length]};
      }
      if(/\bonika\b.*\bburgers?\b/.test(clean)){
        return {kind:'popculture',reply:'Onika = she. Burgers = ate. I see you brought the internet with you.'};
      }
      return null;
    }

    function explainModelFailure(error){
      var message=String(error&&error.message||error||'').toLowerCase();
      if(/external ai was not enabled/.test(message))return 'External AI was not enabled for this session. Discovery and Studio navigation still work.';
      if(/authentication_required|sign in to big lwa first|lwazi api: 401/.test(message))return 'L’wazi’s AI pilot needs a BIG LWA sign-in before it can answer. Discovery still works.';
      if(/pilot_access_denied|lwazi api: 403/.test(message))return 'L’wazi’s AI pilot is currently restricted to approved testers. The search results below remain available.';
      if(/pilot_access_not_configured/.test(message))return 'L’wazi’s AI pilot access hasn’t been configured yet. Discovery still works.';
      if(/pilot_binding_missing|lwazi_pilot_unavailable|upstream_health_failed|lwazi api: 502|lwazi api: 503/.test(message))return 'L’wazi’s AI connection is temporarily unavailable. Search results and Studio navigation are still available.';
      if(/shared_free_quota_exhausted|quota|neurons|lwazi api: 429/.test(message))return 'L’wazi has reached its free AI allowance for now. Search and Studio navigation are still available.';
      if(/free_model_unavailable|free_models_cooling_down|free_model_requires_paid_plan|free_ai_binding_missing|free_inference_not_enabled/.test(message))return 'L’wazi’s free AI model could not serve this request. Search results are still available below.';
      if(/provider timed out|aborterror|the operation was aborted|timed out/.test(message))return 'L’wazi’s live model took too long to answer, so I stopped waiting. You can still use the search results below.';
      return '';
    }

    var browserSessionPromise=null;
    function fastLwaziResponse(q){
      var context=typeof window!=='undefined'?window.BigLWACriticalContext?.lookup(q):null;
      if(context)return context.answer;
      var social=conversationIntent(q);
      if(social)return social.reply;
      var resource=typeof window!=='undefined'?window.BigLWADiscoveryExtras?.resourceAnswer?.(q):null;if(resource)return resource;
      if(/^(?:what is\s+)?2\s*\+\s*2\s*\??$/i.test(String(q||'').trim()))return '4';
      return null;
    }
    async function askLwazi(q,sources,onPartial){
      var fast=fastLwaziResponse(q);if(fast)return fast;
      var hooks=[window.__biglwaAskLwazi,window.BigLWA&&window.BigLWA.askLwazi].filter(function(fn){return typeof fn==='function'});
      var hookIssue=null;
      if(hooks.length){
        try{
          var libraryForHook=window.__biglwaLwaziDeepThinking?await Promise.race([sourceLibraryPromise,new Promise(function(resolve){setTimeout(function(){resolve(null)},120)})]):null;
          var hookController=new AbortController();
          var hookStop,hookTimeout=new Promise(function(_,reject){hookStop=setTimeout(function(){hookController.abort();reject(Error('Lwazi provider timed out'))},window.__biglwaLwaziDeepThinking?100000:70000)});
          var external;
          try{external=await Promise.race([Promise.resolve().then(function(){return hooks[0](q,sources,libraryForHook&&libraryForHook.critical_reasoning,onPartial,{mode:window.__biglwaLwaziDeepThinking?'deep':'auto',signal:hookController.signal})}),hookTimeout])}
          finally{clearTimeout(hookStop)}
          if(external)return String(external.answer||external);
        }catch(e){hookIssue=e;console.warn('[Lwazi] Provider hook unavailable:',e)}
      }
      var config=window.__biglwaLwaziConfig||{};
      if(config.apiUrl){
        var controller=new AbortController(),stop=setTimeout(function(){controller.abort()},18000);
        try{
          var providerResponse=await fetch(config.apiUrl,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({question:q,context:sources,models:config.models||['latest-fast'],reasoning:{charter:'lwazi-v2'}})});
          if(providerResponse.ok){var providerData=await providerResponse.json();var providerAnswer=providerData.answer||providerData.message||providerData.output_text;if(providerAnswer)return String(providerAnswer)}
        }catch(e){console.warn('[Lwazi] Secure provider endpoint unavailable:',e)}
        finally{clearTimeout(stop)}
      }
      var knownFailure=explainModelFailure(hookIssue);
      if(knownFailure)return knownFailure;
      if(hookIssue)return 'L’wazi could not get a response from its live model. Search results are ready below.';
      if(!window.__biglwaEnableBrowserLwazi)return 'L’wazi’s live AI connection is unavailable on this page. Discovery and Studio navigation still work.';
      try{
        var lm=(window.LanguageModel)||(window.ai&&window.ai.languageModel);
        if(lm&&typeof lm.create==='function'){
          var policyLibrary=await Promise.race([sourceLibraryPromise,new Promise(function(resolve){setTimeout(function(){resolve(null)},180)})]);var charter=policyLibrary&&policyLibrary.critical_reasoning;
          var session=await (browserSessionPromise||(browserSessionPromise=lm.create({systemPrompt:'You are L’wazi, an AI assistant authored by Leian inside BIG LWA, with a distinct, grounded voice. You are not Leian or a person and have no personal lived racial experience. Be a source-grounded, Black-centered and community-accountable research assistant. Answer directly and humanely. Favor evidence over agreement. Apply the individual, social and political body lenses when useful, protect privacy and never invent sources. Write with warmth, wit and natural cultural fluency, not forced slang. Respond to casual conversation as conversation; understand pop-culture references when recognizable. When asked who made you or this site, credit Leian and point to BIG LWA LWA & Order pages. Do not force unrelated book, film or music search results.'+(charter?'\nUse this research method: '+JSON.stringify({three_bodies:charter.three_bodies,argument_rules:charter.argument_rules}):'')}).catch(function(error){browserSessionPromise=null;throw error})));
          var answer=await Promise.race([session.prompt(q+'\n\nDiscovery references (not verified full text):\n'+sources.map(function(s){return s.title+': '+s.snippet+(s.url?' | '+s.url:'')}).join('\n')),new Promise(function(_,reject){setTimeout(function(){reject(Error('Browser model timed out'))},15000)})]);
          if(answer)return String(answer);
        }
        if(lm&&typeof lm==='object'&&typeof lm.prompt==='function'){var quick=await lm.prompt(q);if(quick)return String(quick)}
      }catch(e){console.warn('[Lwazi] Browser AI unavailable:',e)}
      if(sources.length)return 'Here are public discovery links for “'+q+'” (not verified full texts): '+sources.slice(0,3).map(function(s){return s.title+' — '+String(s.snippet||'').replace(/<[^>]+>/g,' ').slice(0,180)}).join('; ')+'. I could not verify their full text.';
      return 'L’wazi’s AI is temporarily unavailable. Discovery and Studio navigation still work.';
    }

    async function openPanel(raw,options){
      var q=String(raw==null?'':raw).trim().replace(/^@/,'').replace(/^ask lwazi\s*/i,'').trim();if(!q)return;
      const direct=directoryLink(q.replace(/^(reddit|github):\s*/i,''));
      if(direct)return direct.kind==='reddit'?readReddit(direct):readGithub(direct);
      if(/^\/?r\/[\w]{1,21}(?:\s|$)/i.test(q))q='reddit: '+q;
      else if(/^\/r(?:\s|$)/i.test(q))q='reddit: '+q.replace(/^\/r\s*/i,'').trim();
      if(/^reddit:\s*$/i.test(q))q='reddit: all';
      options=options||{};
      var history=historyService(),saved=options.historyId&&history?.read().find(function(item){return item.id===options.historyId});
      if(saved&&saved.q!==q)saved=null;
      if(saved&&options.restore){
        lwaziMode=['npc','deep'].includes(saved.mode)?saved.mode:'off';syncLwaziMode();
      }
      const scoped=q.match(/^(reddit|github):\s*(.*)$/i);
      if(scoped&&!scoped[2]&&scoped[1].toLowerCase()!=='reddit'){document.getElementById('globalSearch')?.focus();return}
      if(scoped&&window.BigLWALinkTools?.parse(scoped[2]))return openPanel(scoped[2]);
      if(scoped)options={...options,preferredCategory:scoped[1].toLowerCase()};
      var isFileLink=Boolean(window.BigLWALinkTools?.parse(q));
      var historyId=isFileLink?null:(saved?.id||history?.add(q,lwaziMode)||null);
      activeHistoryId=historyId;
      var storedTurns=!options.modeChange&&saved&&Array.isArray(saved.turns)?saved.turns.slice():[];
      var submitInput=document.getElementById('globalSearch');
      if(submitInput){submitInput.value=q;submitInput.dataset.blSubmitted='1'}
      var navCommand=window.BigLWANavigationCommands?.resolve(q);
      if(!isFileLink&&navCommand&&window.BigLWANavigationCommands.navigate(navCommand)){close();return}
      var route=!isFileLink&&routeCommand(q);if(route){goRoute(route);return}
      mount(q);var current=panel;var clean=String(scoped?scoped[2]:q).replace(/^@/,'').trim();
      if(!scoped){
        if(window.BigLWALinkTools?.renderForQuery(current,clean))return;
        var mathResult=window.BigLWAMath?.solve(clean)||null;
      }
      panel.innerHTML='<div class="bl-search-head"><article class="bl-lwazi-answer" role="status" aria-live="polite" hidden><div class="bl-lwazi-answer-body">L’wazi is thinking…</div></article><button type="button" class="bl-search-close" aria-label="Close search results">&#10005;</button></div><section class="bl-lwazi-conversation" aria-label="Continue talking with L’wazi" hidden><p class="bl-lwazi-conversation-label">Continue this conversation with L’wazi</p><div class="bl-lwazi-conversation-turns" role="log" aria-live="polite"></div><form class="bl-lwazi-continue-form"><input class="bl-lwazi-continue-input" type="text" maxlength="450" aria-label="Follow up with L’wazi" placeholder="Ask a follow-up…" autocomplete="off"><button class="bl-lwazi-continue-send" type="submit">Send ↗</button></form></section><nav class="bl-search-category-nav" aria-label="Search result categories"><button type="button" data-bl-match="all"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('All')+'</span>All</button><button type="button" data-bl-match="users"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('People')+'</span>People</button><button type="button" data-bl-match="sqwidz"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Sqwidz')+'</span>Sqwidz</button><button type="button" data-bl-match="books"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Books')+'</span>Books</button><button type="button" data-bl-match="songs"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Songs')+'</span>Songs</button><button type="button" data-bl-match="research"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Research')+'</span>Research</button><button type="button" data-bl-match="politics"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Politics')+'</span>Figures & Politics</button><button type="button" data-bl-match="stream"><span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol('Stream')+'</span>Stream</button></nav><div class="bl-search-loading">Finding people, books, songs and sources…</div>';
      panel.querySelector('.bl-search-close').addEventListener('click',close);
      if(mathResult){
        var mathCard=document.createElement('div');mathCard.className='bl-lwazi-math-answer';
        mathCard.setAttribute('role','status');
        var mathLabel=document.createElement('small');mathLabel.textContent='Instant math · '+mathResult.detail;
        var mathValue=document.createElement('strong');mathValue.textContent=mathResult.result;
        var mathCopy=document.createElement('button');mathCopy.type='button';mathCopy.textContent='Copy';
        mathCopy.setAttribute('aria-label','Copy math answer');
        mathCopy.addEventListener('click',function(){navigator.clipboard?.writeText(mathResult.result).catch(function(){})});
        mathCard.append(mathLabel,mathValue,mathCopy);
        current.querySelector('.bl-search-head')?.insertBefore(mathCard,current.querySelector('.bl-search-close'));
      }
      var aiActive=lwaziMode!=='off'&&!mathResult&&!options.imageOnly;
      var criticalContext=!options.imageOnly?window.BigLWACriticalContext?.lookup(clean):null;
      var answerArea=current.querySelector('.bl-lwazi-answer');
      var answerBody=current.querySelector('.bl-lwazi-answer-body');
      var photoPreview=document.createElement('section');photoPreview.className='bl-lwazi-inline-preview';photoPreview.setAttribute('aria-label','Related pictures and place details');photoPreview.hidden=true;answerArea.after(photoPreview);
      var threadArea=current.querySelector('.bl-lwazi-conversation');
      var turnArea=current.querySelector('.bl-lwazi-conversation-turns');
      var followForm=current.querySelector('.bl-lwazi-continue-form');
      answerArea.hidden=!aiActive&&!criticalContext;threadArea.hidden=!aiActive;
      if(criticalContext){
        if(!aiActive){
          answerArea.setAttribute('aria-label','Research context and safety');
          renderAnswer(answerBody,criticalContext.answer);
        }
        const sources=document.createElement('nav');
        sources.className='bl-lwazi-critical-sources';
        sources.setAttribute('aria-label','Evidence on this topic');
        const prefix=document.createElement('strong');
        prefix.textContent='Research & context: ';
        sources.append(prefix);
        criticalContext.sources.forEach(function(source){
          const a=document.createElement('a');
          a.href=source.url;a.textContent=source.name;a.target='_blank';
          a.rel='noopener noreferrer';sources.append(a);
        });
        answerArea.append(sources);
      }
      const voicePref=document.createElement('label');voicePref.className='bl-lwazi-auto-voice';const voiceToggle=document.createElement('input');voiceToggle.type='checkbox';voiceToggle.checked=lwaziAutoRead;voiceToggle.addEventListener('change',()=>{lwaziAutoRead=voiceToggle.checked;if(!lwaziAutoRead)lwaziVoice.stop()});voicePref.append(voiceToggle,document.createTextNode(' Read new replies aloud'));threadArea.querySelector('.bl-lwazi-conversation-label')?.after(voicePref);
      var turns=storedTurns;
      if(aiActive&&!turns.length)turns=[{role:'user',text:clean}];
      function persistTurns(){
        if(historyId)history?.update(historyId,{mode:lwaziMode,turns:turns});
      }
      var threaded=turns.length>2;
      function showTurns(autoplay=false){
        lwaziVoice.stop();
        if(!turnArea)return;
        turnArea.replaceChildren();
        if(threaded)threadArea.after(photoPreview);else answerArea.after(photoPreview);
        answerArea.hidden=!aiActive||threaded;
        if(!threaded){
          if(turns.at(-1)?.role==='assistant'){renderAnswer(answerBody,turns.at(-1).text);attachLwaziVoice(answerArea,answerBody,autoplay);}
          return;
        }
        turns.forEach(function(turn,index){
          var card=document.createElement('div');
          card.className='bl-lwazi-turn';
          card.dataset.role=turn.role;
          card.dataset.latest=String(index===turns.length-1&&turn.role==='assistant');
          if(turn.role==='assistant'){renderThreadReply(card,turn.text);attachLwaziVoice(card,card,autoplay&&index===turns.length-1);}
           else card.textContent='You · '+turn.text;
          turnArea.appendChild(card);
        });
        turnArea.scrollTop=turnArea.scrollHeight;
      }
      if(aiActive){
        if(storedTurns.length)showTurns();
        else persistTurns();
      }
      followForm.addEventListener('submit',async function(event){
        event.preventDefault();
        if(!aiActive||panel!==current)return;
        var input=followForm.querySelector('.bl-lwazi-continue-input');
        var send=followForm.querySelector('.bl-lwazi-continue-send');
        var follow=String(input.value||'').trim().slice(0,450);
        if(!follow||send.disabled)return;
        input.value='';
        var prior=turns.slice(-6).map(function(t){return (t.role==='user'?'User: ':'L’wazi: ')+t.text.slice(0,220)}).join('\n');
        var fullPrompt=('You are L’wazi inside BIG LWA. Reply to the latest user conversationally, with wit, warmth, personality, and a little playful confidence when it fits; no corporate chatbot filler or forced slang. Be precise and acknowledge uncertainty.\n'+prior+'\nUser: '+follow+'\nL’wazi:').slice(-1500);
        threaded=true;
        turns.push({role:'user',text:follow},{role:'assistant',text:'Thinking…'});
        turns=turns.slice(-12);
        showTurns();persistTurns();
        send.disabled=true;
        var liveTurn=turns.at(-1);
        try{
          var quick=fastLwaziResponse(follow);
          var response=quick||await askLwazi(fullPrompt,[],function(partial){
            if(panel!==current||turns.at(-1)!==liveTurn)return;
            liveTurn.text=String(partial||'');
            var last=turnArea.lastElementChild;
            if(last){renderThreadReply(last,liveTurn.text);turnArea.scrollTop=turnArea.scrollHeight}
          });
          if(panel!==current||turns.at(-1)!==liveTurn)return;
          liveTurn.text=String(response||'No answer available.');
        }catch(e){
          if(panel!==current||turns.at(-1)!==liveTurn)return;
          liveTurn.text=explainModelFailure(e)||'That reply did not come through. Ask me again.';
        }finally{
          if(panel===current){persistTurns();showTurns(true);send.disabled=false;input.focus();
             if(/\b(?:where|places?|nearby|visit|travel|museum|gallery|restaurant|cafe|park|hotel|beach|show.*(?:photo|picture|image)|tell me about)\b/i.test(follow)){
               searchWikipedia(follow).then(function(items){return wikipediaImages(items).catch(function(){return {}}).then(function(images){return {items:items,images:images}})}).then(function(data){
                 if(panel===current&&current.isConnected)renderLwaziPhotoPreview(photoPreview,follow,data.items,data.images);
               }).catch(function(){});
             }
           }
        }
      });
      if(options.imageOnly||mathResult){
        current.querySelector('.bl-search-category-nav')?.setAttribute('hidden','');
        current.querySelector('.bl-search-loading')?.remove();
        return;
      }
      var extraTabs=[['images','Images'],['places','Places & Maps'],['herstory','Herstory'],['widgets','Widgets'],['games','Games']];
      extraTabs.unshift(['reddit','Reddit'],['github','GitHub']);
      var extraNav=panel.querySelector('.bl-search-category-nav');
      extraTabs.forEach(function(tab){
        var b=document.createElement('button');b.type='button';b.dataset.blMatch=tab[0];
        b.innerHTML='<span class="bl-search-tab-symbol" aria-hidden="true">'+sectionSymbol(tab[1])+'</span>'+tab[1];
        extraNav.appendChild(b);
      });
      const repos={requested:false,rows:[],message:''};
      function requestRepositories(){
        if(repos.requested)return;
        repos.requested=true;repos.message='Finding public repositories…';
        repositoryMatches(clean,current).then(rows=>{
          repos.rows=rows;repos.message=rows.length?'':'No public repositories matched this search.';
        }).catch(()=>{repos.message='Repository previews are unavailable. Search directly on GitHub.'}).finally(()=>{
          if(panel===current&&current.isConnected)renderDiscovery(discoveryParts);
        });
      }
      var activeCategory='all';
      function activateCategory(category,fromClick){
        activeCategory=category;
        if(panel!==current)return;
        if(category==='github')requestRepositories();
        var tab=extraNav.querySelector('[data-bl-match="'+category+'"]');
        extraNav.querySelectorAll('button[data-bl-match]').forEach(function(b){
          var active=b===tab;b.classList.toggle('is-active',active);
          if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
        });
        if((fromClick||options.preferredCategory===category)&&tab&&tab!==extraNav.firstElementChild){
          const bounds=extraNav.getBoundingClientRect(),rect=tab.getBoundingClientRect();
          if(rect.right>bounds.right||rect.left<bounds.left)extraNav.scrollLeft+=rect.left-bounds.left-8;
        }
        var sections=Array.from(current.querySelectorAll('.bl-search-section'));
        var named={users:'BigLWA users',sqwidz:'Public Sqwidz',books:'Books',songs:'Songs',politics:'Public Figures & Politics',herstory:'Herstory',widgets:'Studio widgets',places:'Places & Maps'};
        var sectionName=named[category];
        const herstoryEmpty=current.querySelector('.bl-herstory-empty');if(herstoryEmpty)herstoryEmpty.hidden=category!=='herstory';
        var matches=sections.filter(function(section){
          if(section.id===sectionId('SoundCloud'))return category==='songs';
          if(category==='all')return true;
          return category==='songs'?(' '+(section.getAttribute('data-bl-category')||'')+' ').includes(' songs '):sectionName?section.id===sectionId(sectionName):
            (' '+(section.getAttribute('data-bl-category')||'')+' ').includes(' '+category+' ');
        });
        sections.forEach(function(section){section.style.display=matches.includes(section)?'':'none'});
        window.__biglwaLwaziSearchUi?.syncReels?.(current);
        current.querySelectorAll('.bl-lwazi-map-promo').forEach(function(promo){promo.hidden=category!=='songs'});
        if(fromClick&&matches.length)matches[0].scrollIntoView({behavior:'smooth',block:'nearest'});
        if(fromClick&&['reddit','github','songs','widgets','places','stream','herstory','images','games'].includes(category)){
          renderDiscovery(discoveryParts);
        }
      }
      extraNav.addEventListener('click',function(event){
        var b=event.target.closest('button[data-bl-match]');
        if(b&&extraNav.contains(b))activateCategory(b.dataset.blMatch,true);
      });
      activateCategory(options.preferredCategory||'all',false);
      window.__biglwaOpenSearchCategory=function(category){
        if(panel===current){
          activateCategory(category,true);return true;
        }
        openPanel(category,{preferredCategory:category});return true;
      };


      if(aiActive&&/\b(eligib|financial aid|fafsa|medic|healthcare|medical|clinical|gender affirming|insurance|benefits)\b/i.test(clean)){var note=document.createElement('p');note.className='bl-search-guidance';note.textContent='Requirements and care guidance can change. Confirm current eligibility with the relevant agency, and medical questions with current clinical sources; community guidance adds important context.';current.querySelector('.bl-lwazi-answer').appendChild(note)}
      var lc=clean.toLowerCase();
      var conversation=conversationIntent(clean);
      var isSocialGreeting=lwaziMode!=='off'&&!!(conversation&&(conversation.kind==='greeting'||conversation.kind==='identity'));
      var immediate=lwaziMode==='off'?null:conversation?conversation.reply:fastLwaziResponse(clean);
      if(immediate){var instantBox=current.querySelector('.bl-lwazi-answer-body');if(instantBox)renderAnswer(instantBox,immediate)}
      var userPromise=(isSocialGreeting?Promise.resolve([]):searchUsers(lc)).catch(function(){return []});
      var postPromise=userPromise.then(publicUserPosts).catch(function(){return []});
      var songPromise=(isSocialGreeting?Promise.resolve([]):searchSongs(clean)).then(function(items){return items.map(songCard)}).catch(function(){return []});
      var bookPromise=(isSocialGreeting?Promise.resolve([]):searchBooks(clean)).then(function(items){return items.map(bookCard)}).catch(function(){return []});
      var wikiDataPromise=(isSocialGreeting?Promise.resolve([]):searchWikipedia(clean)).catch(function(){return []});
       var wikiDetailsPromise=wikiDataPromise.then(function(items){return Promise.all([wikipediaImages(items),publicFigureMetadata(items)]).then(function([images,metadata]){return {items:items,images:images,metadata:metadata}})}).catch(function(){return {items:[],images:{}}});
       var wikiPromise=wikiDetailsPromise.then(function(data){return data.items.map(function(w){var facts=w.title+' '+plainSnippet(w.snippet);var type=/\b(politician|senator|prime minister|president of|governor of)\b/i.test(facts)?'politics':/\b(?:born|was an?|is an?)\b[^.]{0,100}\b(?:actor|actress|singer|rapper|musician|artist|writer|author|poet|activist|scientist|athlete|director|journalist|lawyer|philosopher|historian|educator|politician)\b|\b(?:actor|actress|singer|rapper|musician|artist|writer|author|poet|activist|scientist|athlete|journalist|philosopher|historian)\s*\(born\b/i.test(facts)?'person':/\b(film|movie|cinema|television series)\b/i.test(facts)?'movie':/\b(political|electoral|government|court|parliament|legislature)\b/i.test(facts)?'politics':'research';var person=data.metadata?.[w.pageid];if(person?.human&&type==='research')type='person';return {type:type,image:!!data.images[w.title],woman:!!person?.woman,html:wikiCard(w,data.images[w.title],type)}})}).catch(function(){return []});
       if(aiActive&&creatorSiteIntent(clean)){
        photoPreview.hidden=false;
        photoPreview.innerHTML='<h3>BIG LWA · Creator & contact</h3><p><a href="/leian-mulatre/">Leian Mulatre / Leian Stanley</a> · <a href="/about/">About BIG LWA</a> · <a href="/leian">Studio profile</a></p><p><a href="https://www.instagram.com/leianstanley/" target="_blank" rel="noopener noreferrer">Instagram ↗</a> · <a href="mailto:leian@biglwa.com">leian@biglwa.com</a></p><div class="bl-lwazi-photo-grid" data-creator-media></div>';
        creatorPublicMedia().then(function(cards){if(panel!==current||!current.isConnected)return;var grid=photoPreview.querySelector('[data-creator-media]');if(grid)grid.innerHTML=cards.join('')||'<p>No publicly shared MyFeed media available.</p>'}).catch(function(){if(panel===current){var grid=photoPreview.querySelector('[data-creator-media]');if(grid)grid.textContent='Public MyFeed media unavailable.'}});
       }else if(aiActive){wikiDetailsPromise.then(function(data){if(panel!==current||!current.isConnected)return;renderLwaziPhotoPreview(photoPreview,clean,data.items,data.images)})}
      var libraryPromise=isSocialGreeting?Promise.resolve([]):sourceLibraryPromise.then(function(library){return sourceLibraryMatches(library,clean)}).catch(function(){return []});
       var needsResearchSources=lwaziMode!=='off'&&wantsResearchSources(clean);
       var sourcePreparation=needsResearchSources?Promise.all([libraryPromise,Promise.race([wikiDataPromise,new Promise(function(resolve){setTimeout(function(){resolve([])},1200)})])]):Promise.resolve([[],[]]);
       var answerPromise=lwaziMode==='off'||(options.restore&&storedTurns.length)?null:immediate?Promise.resolve(immediate):sourcePreparation.then(function(parts){var sources=parts[0].map(function(source){return {title:source.title,snippet:String(source.creator||'')+' · '+String(source.topic||'')+' · '+String(source.usage||source.notes||''),url:String(source.url||'')}});parts[1].slice(0,3).forEach(function(w){sources.push({title:w.title,snippet:String(w.snippet||'').replace(/<[^>]+>/g,''),url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(String(w.title||'').replace(/\s+/g,'_'))})});return askLwazi(clean,sources,function(partial){if(panel!==current||!current.isConnected)return;var answerBox=current.querySelector('.bl-lwazi-answer-body');if(answerBox)renderAnswer(answerBox,partial)})});

      var discoveryParts=Array.from({length:10},()=>[]),discoveryCompleted=0;
      var catalogPromise=window.BigLWADiscoveryCatalog?.load().then(function(data){return data.stories})||Promise.resolve([]);
      var vibePromise=isSocialGreeting?Promise.resolve([]):window.BigLWAVeve?.searchMedia(clean).catch(function(){return []})||Promise.resolve([]);

      var wlaPromise=isSocialGreeting?Promise.resolve([]):Promise.resolve(window.BigLWAStreamGuide?.searchWla?.(clean)||[]).catch(function(){return []});
      var cinemaPromise=isSocialGreeting?Promise.resolve([]):Promise.resolve(window.BigLWAStreamGuide?.searchDiscoveryVideos?.(clean)||[]).catch(()=>[]);
      function sourceJobCard(job){
        if(!job||!/^https:\/\//i.test(String(job.url||'')))return '';
        var original=String(job.url||'');
        return '<article class="bl-search-card bl-search-job" data-bl-destination="'+esc(original)+'">'+
          '<div class="bl-search-card-body"><span class="bl-search-kicker veve-eyebrow">Jobs · '+esc(job.source||'Source')+'</span>'+
          '<h3>'+esc(job.title||'Untitled role')+'</h3>'+
          '<p>'+esc(job.company||'Employer')+' · '+esc(job.location||'Location not listed')+'</p>'+
          (job.postedAt?'<p class="bl-search-muted">Posted '+esc(job.postedAt)+'</p>':'')+
          '<button type="button" data-werk-preview-url="'+esc(original)+'">Preview in Werk Window</button>'+ 
          '<a class="bl-search-go bl-search-primary-action" href="'+esc(original)+'" target="_blank" rel="noopener noreferrer">Original posting ↗</a>'+
          '</div></article>';
      }

      panel.addEventListener('click',function(event){const button=event.target.closest('[data-lwa-wiki]');if(button&&panel.contains(button))openLwapedia(button.dataset.lwaWiki)});
      function renderDiscovery(parts){
        if(panel!==current||!current.isConnected)return;
         var wikiCards=parts[2],figures=wikiCards.filter(x=>x.type==='politics'||x.type==='person').sort((a,b)=>Number(b.image)-Number(a.image)).map(x=>x.html),general=wikiCards.filter(x=>x.type==='research').sort((a,b)=>Number(b.image)-Number(a.image)).map(x=>x.html),women=wikiCards.filter(x=>x.woman&&(x.type==='person'||x.type==='politics')).sort((a,b)=>Number(b.image)-Number(a.image)).map(x=>x.html);
         var herstory=[...women,...(isSocialGreeting?[]:herstoryYouthStories(clean,activeCategory==='herstory')),...(window.BigLWADiscoveryExtras?.herstoryCards(parts[6],clean,activeCategory==='herstory')||[])];
         var firstParty=conversation&&isSocialGreeting?section('About BIG LWA',[
           lwaziSiteCard('About BIG LWA','Meet the project, the people, and the ideas behind this Studio.','/about/'),
           lwaziSiteCard('Privacy at BIG LWA','What privacy and agency mean here.','/privacy/')
         ],'all studio identity'):'';
         var hairModels=window.BigLWAHairVisuals?.markup(clean)||'';
         var extras=window.BigLWADiscoveryExtras;
         const cinemaCards=!extras?[]:parts[9].length?extras.videoCards(clean,false,parts[9]):extras.videoCards(clean,activeCategory==='stream');
         var html=firstParty+(hairModels?section('Hair visual models',[hairModels],'hair images research'):'' )+section('BigLWA users',parts[0].map(userCard),'people users images') +section('Public Figures & Politics',figures,'people politics history images')+section('Public Sqwidz',parts[4],'sqwidz social posts')+section('Books',parts[1],'books images')+section('Songs',parts[5],'songs music videos audio')+(activeCategory==='songs'&&window.BigLWADiscoveryExtras?window.BigLWADiscoveryExtras.placePromo():'')+(activeCategory==='songs'&&!isSocialGreeting&&window.BigLWAMusicDiscovery?section('SoundCloud',[window.BigLWAMusicDiscovery.searchMarkup(clean)],'songs music soundcloud'):'') +section('Cinema & video',cinemaCards,'stream videos movies images')+section('Herstory',herstory,'herstory')+section('Research & culture',general,'research history');
        if(extras){
          const matchingFeatures=extras.discoveryIntentCards?.(clean)||[];
          if(matchingFeatures.length)html=section('Explore this in BIG LWA',matchingFeatures,'all studio widgets games stream politics research places maps')+html;
          const matchingTools=extras.toolIntentCards?.(clean)||[];
          if(matchingTools.length)html=section('Free tools & creative alternatives',matchingTools,'all studio widgets games')+html;
          html+=section('Veve image vibes',extras.mediaCards(parts[7].filter(function(p){return !p.video})),'images');
          html+=section('Veve video vibes',extras.mediaCards(parts[7].filter(function(p){return p.video})),'stream videos');

          // Cinema & video already combines remote and catalog results.
          html=section('WLA · Movies & series',extras.wlaCards?.(parts[8])||[],'stream videos movies images')+html;
          if(activeCategory==='widgets')html+=section('Studio widgets',extras.widgetCards(),'widgets studio');
          html+=section('Games',extras.gameCards?.(clean,activeCategory==='games')||[],'games');
          if(activeCategory==='places')html+=section('Places & Maps',extras.placeCards(),'places maps');
        }
        const resourceCards=window.BigLWADiscoveryExtras?.resourceCards?.(clean)||[];if(resourceCards.length)html=section('L’wazi · free resources',resourceCards,'all research books tools widgets')+html;
        html+=section('Community-centered research sources',parts[3].map(sourceLibraryCard),'research politics');
        if(activeCategory==='reddit')html+=section('Reddit',redditDirectory(clean),'reddit');
        if(activeCategory==='github')html+=section('GitHub',githubDirectory(clean,repos),'github');
        var resultArea=current.querySelector('.bl-search-discovery');
        if(!resultArea){
          var loading=current.querySelector('.bl-search-loading');
          if(loading){resultArea=document.createElement('div');resultArea.className='bl-search-discovery';loading.replaceWith(resultArea)}
        }
        if(resultArea){
          if(activeCategory==='herstory'&&!herstory.length&&!isSocialGreeting)html+='<p class="bl-herstory-empty">No verified Herstory matches yet. Try a woman’s name, youth justice or another topic.</p>';
          const offsets=new Map(Array.from(resultArea.querySelectorAll('.bl-search-reel'),r=>[r.id,r.scrollLeft]));
          const next=document.createElement('template');
          next.innerHTML=html||(isSocialGreeting?'':discoveryCompleted>=10?'<p class="bl-search-empty">No public results found.</p>':'');
          const existing=new Map(Array.from(resultArea.children,n=>[n.id,n]));
          let cursor=resultArea.firstElementChild;
          for(const node of [...next.content.children]){
           const prior=node.id&&existing.get(node.id),markup=node.outerHTML;
           const keep=prior&&prior._lwaSource===markup;
           const target=keep?prior:node;
           if(!keep)target._lwaSource=markup;
           if(cursor!==target)resultArea.insertBefore(target,cursor);
           cursor=target.nextElementSibling;
          }
          while(cursor){const n=cursor;cursor=cursor.nextElementSibling;n.remove()}
          resultArea.querySelectorAll('.bl-search-reel').forEach(r=>{if(offsets.has(r.id))r.scrollLeft=offsets.get(r.id)});
        }if(window.__biglwaLwaziSearchUi)window.__biglwaLwaziSearchUi.refresh(current);
        activateCategory(activeCategory,false);
        window.__biglwaLwaziSearchUi?.syncReels?.(current);
        panel.querySelectorAll('.bl-book-jacket').forEach(function(jacket){if(jacket._bookBound)return;jacket._bookBound=true;const open=function(e){e.preventDefault();e.stopPropagation();const c=jacket.closest('.bl-search-book');if(!c)return;import('/viewer-comments-20261201.js?v=1').then(m=>m.openBookComments({id:c.dataset.blBookKey,title:c.dataset.blBookTitle,author:c.dataset.blBookAuthor,cover:c.dataset.blBookCover})).catch(()=>{})};jacket.addEventListener('click',open);jacket.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')open(e)})});
        panel.querySelectorAll('[data-lwazi-route]').forEach(function(button){if(button._routeBound)return;button._routeBound=true;button.addEventListener('click',function(){
          if(button.dataset.lwaziBookOpen==='1'){
            var card=button.closest('.bl-search-book');
            if(window.BigLWABookHandoff?.openCard(card))return;
          }
          if(button.dataset.lwaziGame){var kind='title:'+button.dataset.lwaziGame.toLowerCase();window.__biglwaArcadeRequestedGame=kind;goRoute('games');window.dispatchEvent(new CustomEvent('biglwa:arcade-request-game',{detail:{kind:kind}}));return;}
          goRoute(button.dataset.lwaziRoute);
        })});
      }
      if(activeCategory==='reddit'||activeCategory==='github')renderDiscovery(discoveryParts);
      [userPromise,bookPromise,wikiPromise,libraryPromise,postPromise,songPromise,catalogPromise,vibePromise,wlaPromise,cinemaPromise].forEach(function(job,i){
        Promise.resolve(job).then(function(found){
          discoveryParts[i]=Array.isArray(found)?found:[];
        }).catch(function(){discoveryParts[i]=[]}).finally(function(){
          discoveryCompleted++;
          if(!current._discoveryFrame)current._discoveryFrame=requestAnimationFrame(()=>{current._discoveryFrame=0;renderDiscovery(discoveryParts)});
        });
      });
      if(answerPromise)answerPromise.then(function(answer){
        if(panel!==current||!current.isConnected)return;
        var text=String(answer==null?'No answer available.':answer);
        turns.push({role:'assistant',text:text});
        turns=turns.slice(-12);persistTurns();showTurns(true);
      }).catch(function(error){
        if(panel!==current||!current.isConnected)return;
        if(answerBody)renderAnswer(answerBody,explainModelFailure(error)||'L’wazi could not finish that answer. Try again.');
      });
    }
    window.__biglwaUserCards=openPanel;window.__biglwaUserCardsClose=close;
    function boothSearchSymbol(){
      var source=document.querySelector('#studioApp #camera .card-head .card-icon')||
        document.querySelector('#studioApp [data-sidebar-route-row="camera"] .sidebar-route-icon')||
        document.querySelector('#studioApp [data-shortcut-row="camera"] .sidebar-route-icon');
      var artwork=source&&(source.matches('img,svg')?source:source.querySelector('img,svg'));
      var symbol=artwork?artwork.outerHTML:(source&&source.textContent.trim().slice(0,3))||'◉';
      return '<span class="bl-booth-symbol" aria-hidden="true">'+symbol+'</span>';
    }
    function installLwaziButton(){
      var search=document.getElementById('globalSearch');if(!search)return;
      var wrap=search.closest('.search-wrap')||search.parentNode;if(!wrap)return;
      if(!search.dataset.linkPasteBound){search.dataset.linkPasteBound='1';search.addEventListener('paste',()=>setTimeout(()=>{const value=search.value.trim();if(/^https?:\/\/\S+$/i.test(value)&&(directoryLink(value)||window.BigLWALinkTools?.parse(value)))openPanel(value)},0))}
      search.__biglwaSearchBound=1;
      if(wrap.tagName&&wrap.tagName.toLowerCase()==='label'){
        var div=document.createElement('div');div.className=wrap.className;div.style.cssText=wrap.style.cssText;
        while(wrap.firstChild)div.appendChild(wrap.firstChild);wrap.replaceWith(div);wrap=div;
      }
      wrap.classList.add('bl-search-ready');
      if(!wrap.dataset.blSearchTapBound){
        wrap.dataset.blSearchTapBound='1';
        wrap.addEventListener('click',function(event){
          if(event.target===wrap&&search.isConnected&&!search.disabled){
            search.focus({preventScroll:true});
          }
        });
      }
      wrap.querySelectorAll('.search-icon').forEach(function(icon){icon.remove()});
      if(!wrap.querySelector('.bl-lwazi-button')){
        var button=document.createElement('button');button.type='button';button.className='bl-lwazi-button';
        button.setAttribute('aria-label','Choose L’wazi answer mode or search directory');button.setAttribute('aria-pressed','false');button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');button.title='L’wazi · search only';
        button.innerHTML='<span class="bl-lwazi-stitch" aria-hidden="true"><svg class="bl-lwazi-ring" viewBox="0 0 36 36" focusable="false"><defs><linearGradient id="bl-lwazi-stitch-rainbow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d75671"/><stop offset=".2" stop-color="#e2b34c"/><stop offset=".4" stop-color="#4c9f66"/><stop offset=".6" stop-color="#398bb5"/><stop offset=".8" stop-color="#8e63b4"/><stop offset="1" stop-color="#d75671"/></linearGradient></defs><circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#bl-lwazi-stitch-rainbow)" stroke-width="2.2" stroke-dasharray="3.2 2.1" stroke-linecap="round"/></svg><img class="bl-lwazi-glyph" src="/assets/tools-hand-eye.svg" alt=""></span>';
        button.onclick=function(event){
          event.preventDefault();event.stopPropagation();
          var menu=wrap.querySelector('.bl-lwazi-mode-menu');
          if(!menu)return;
          setSearchDropdown(wrap,menu.hidden?'mode':'');
        };
        wrap.appendChild(button);
      }
      if(!wrap.querySelector('.bl-lwazi-mode-menu')){
        var menu=document.createElement('div');menu.className='bl-lwazi-mode-menu';menu.hidden=true;
        menu.setAttribute('role','menu');menu.setAttribute('aria-label','L’wazi answer modes and search directories');
        menu.innerHTML='<p>L’wazi answers</p>'+
          '<button type="button" role="menuitemradio" data-lwazi-mode="off" aria-checked="true">Search only<small>Results, no AI answer</small></button>'+
          '<button type="button" role="menuitemradio" data-lwazi-mode="npc" aria-checked="false">NPC<small>Quick conversation and replies</small></button>'+
          '<button type="button" role="menuitemradio" data-lwazi-mode="deep" aria-checked="false">Deep<small>More detailed reasoning</small></button>'+
          '<p>Search directories</p><button type="button" role="menuitem" data-directory="reddit">'+directoryLogo('reddit')+'Reddit<small>Posts, communities and comments</small></button>'+
          '<button type="button" role="menuitem" data-directory="github">'+directoryLogo('github')+'GitHub<small>Repositories, issues and people</small></button>';
        menu.addEventListener('click',function(event){
          const directory=event.target.closest('button[data-directory]')?.dataset.directory;
          if(directory){
            setSearchDropdown(wrap,'');
            const term=search.value.replace(/^(reddit|github):\s*/i,'').trim();
            search.value=directory+': '+term;
            if(term)openPanel(search.value);else{search.dataset.blSubmitted='0';close();search.focus()}
            return;
          }
          var option=event.target.closest('button[data-lwazi-mode]');
          if(!option)return;
          var selected=option.dataset.lwaziMode;
          if(!['off','npc','deep'].includes(selected))return;
          lwaziMode=selected;
          try{sessionStorage.setItem('biglwa:lwazi:mode:v1',selected)}catch(e){}
          syncLwaziMode();setSearchDropdown(wrap,'');
          var query=search.value.trim();
          if(query)openPanel(query,{historyId:activeHistoryId,modeChange:true});
          else search.focus();
        });
        wrap.appendChild(menu);
      }
      syncLwaziMode();
      if(!wrap.querySelector('.bl-voice-button')){
        var mic=document.createElement('button');mic.type='button';mic.className='bl-voice-button';
        mic.setAttribute('aria-label','Dictate search with microphone');mic.setAttribute('aria-pressed','false');mic.title='Voice to text';
        mic.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>';
        var Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
        if(!Speech){mic.disabled=true;mic.title='Voice dictation is not supported by this browser';mic.setAttribute('aria-label',mic.title)}
        else{
          var recognition=null,original='';
          function stop(){if(recognition){try{recognition.stop()}catch(e){}}}
          mic.onclick=function(e){e.stopPropagation();if(mic.getAttribute('aria-pressed')==='true'){stop();return}
            try{
              recognition=new Speech();recognition.lang=(document.documentElement.lang||navigator.language||'en-US');
              recognition.continuous=false;recognition.interimResults=true;recognition.maxAlternatives=1;
              original=search.value.trim();mic.setAttribute('aria-pressed','true');mic.classList.add('is-listening');
              recognition.onresult=function(event){var transcript='';for(var i=0;i<event.results.length;i++)transcript+=event.results[i][0].transcript;
                search.value=(original?original+' ':'')+transcript.trim();search.dispatchEvent(new Event('input',{bubbles:true}));
              };
              recognition.onerror=function(event){mic.title=event.error==='not-allowed'?'Microphone permission denied':'Voice input unavailable: '+event.error};
              recognition.onend=function(){mic.setAttribute('aria-pressed','false');mic.classList.remove('is-listening');search.focus();recognition=null};
              recognition.start();
            }catch(error){mic.setAttribute('aria-pressed','false');mic.classList.remove('is-listening');mic.title='Voice input unavailable'}
          };
        }
        wrap.appendChild(mic);
      }
      if(!wrap.querySelector('.bl-camera-button')){
        var camera=document.createElement('button');camera.type='button';camera.className='bl-camera-button';camera.title='Search by image';camera.setAttribute('aria-label','Search by image');
        camera.innerHTML=boothSearchSymbol();
        var picker=document.createElement('input');picker.type='file';picker.accept='image/*';picker.hidden=true;picker.className='bl-search-file-input';picker.style.setProperty('display','none','important');picker.setAttribute('aria-label','Choose image to search');wrap.appendChild(picker);
        camera.onclick=function(e){e.stopPropagation();picker.click()};
        picker.addEventListener('change',function(){var file=picker.files&&picker.files[0];if(!file)return;
          if(!/^image\//.test(file.type)||file.size>10*1024*1024){alert('Choose an image under 10 MB.');picker.value='';return}
          var url=URL.createObjectURL(file);openPanel('Search by image',{imageOnly:true});var host=panel;
          var block=document.createElement('div');block.className='bl-image-search-preview';
          var img=document.createElement('img');img.src=url;img.alt='Image selected for search';
          var msg=document.createElement('p');msg.textContent='Image selected. Nothing is uploaded until you choose Analyze image.';
          var run=document.createElement('button');run.type='button';run.className='bl-search-image-run';run.textContent='Analyze image';block.append(img,msg,run);host?.querySelector('.bl-search-head')?.after(block);
          run.onclick=async function(){var hook=window.__biglwaAskLwaziImage||window.BigLWA?.askLwaziImage;
            if(typeof hook!=='function'){msg.textContent='Image recognition needs a connected vision-capable L’wazi service. This image stays on your device.';return}
            run.disabled=true;msg.textContent='Analyzing image…';
            try{
              var context=search.value==='Search by image'?'Describe this image, including any visible text or figures.':search.value.trim();
              var result=await hook(file,context);
              if(panel===host){
                var answer=host.querySelector('.bl-lwazi-answer');
                if(answer)answer.hidden=false;
                renderAnswer(host.querySelector('.bl-lwazi-answer-body'),result?.answer||result);attachLwaziVoice(answer,host.querySelector('.bl-lwazi-answer-body'),true);
              }
              msg.textContent='Image analyzed using L’wazi’s free-allowance vision model.';
            }catch(e){
              var reason=String(e?.message||'');
              msg.textContent=/cancelled/i.test(reason)?'Image analysis cancelled; your image was not sent.':
                /quota|429/i.test(reason)?'The free vision allowance is used up for now. Try again after it resets.':
                /401|403|Sign in/i.test(reason)?'Sign in to BIG LWA to analyze this image.':
                'L’wazi could not analyze this image. Try a JPG or PNG image.';
            }finally{run.disabled=false}
          };
          host?.querySelector('.bl-search-close')?.addEventListener('click',function(){URL.revokeObjectURL(url);picker.value=''},{once:true});
        });
        wrap.appendChild(camera);
      }
      var boothButton=wrap.querySelector('.bl-camera-button');
      if(boothButton){
        var latestBoothSymbol=boothSearchSymbol();
        if(boothButton.innerHTML!==latestBoothSymbol)boothButton.innerHTML=latestBoothSymbol;
      }
      if(!wrap.querySelector('.bl-search-clear')){
        var clear=document.createElement('button');clear.type='button';clear.className='bl-search-clear';clear.title='Clear search';clear.setAttribute('aria-label','Clear search');clear.textContent='×';
        clear.onclick=function(e){e.stopPropagation();search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));close();search.focus()};wrap.appendChild(clear);
      }
      if(!wrap.querySelector('.bl-lwazi-history-popover')){
        var historyBox=document.createElement('div');
        historyBox.className='bl-lwazi-history-popover';historyBox.hidden=true;
        historyBox.setAttribute('role','region');historyBox.setAttribute('aria-label','Recent L’wazi searches');
        wrap.appendChild(historyBox);
      }
      if(!search.__blLwaziHistoryBound){
        search.__blLwaziHistoryBound=true;
        var historyBox=wrap.querySelector('.bl-lwazi-history-popover');
        function showHistory(event){
          if(!historyBox)return;
          // iOS can deliver a late focus event after tapping the mode icon.
          // Only an explicit input tap or edit should displace that menu.
          if(event?.type==='focus'&&wrap.dataset.blSearchDropdown==='mode')return;
          setSearchDropdown(wrap,'history');
          var service=historyService();
          var query=String(search.value||'').trim().toLowerCase();
          var entries=(service?.read()||[]).filter(function(entry){
            return !query||entry.q.toLowerCase().includes(query);
          }).slice(0,14);
          historyBox.replaceChildren();
          var head=document.createElement('div');head.className='bl-lwazi-history-head';
          var label=document.createElement('strong');label.textContent='Recent searches';
          var settings=document.createElement('a');settings.href='/settings/#discoveryPreferences';
          settings.textContent='Manage history';head.append(label,settings);historyBox.append(head);
          var lastMonth='';
          entries.forEach(function(entry){
            var month=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(new Date(entry.at));
            if(month!==lastMonth){
              var marker=document.createElement('p');marker.className='bl-lwazi-history-month';marker.textContent=month;
              historyBox.append(marker);lastMonth=month;
            }
            var row=document.createElement('button');row.type='button';row.className='bl-lwazi-history-item';
            var title=document.createElement('strong');title.textContent=entry.q;
            var mode=document.createElement('small');mode.textContent=entry.mode==='deep'?'Deep':entry.mode==='npc'?'NPC':'Search';
            row.append(title,mode);
            row.addEventListener('click',function(){
              setSearchDropdown(wrap,'');
              openPanel(entry.q,{historyId:entry.id,restore:true});
            });
            historyBox.append(row);
          });
          if(!entries.length){
            var empty=document.createElement('p');empty.className='bl-lwazi-history-empty';
            empty.textContent=query?'No matching previous searches.':'Your recent searches will appear here.';
            historyBox.append(empty);
          }
        }
        // Focus synchronously inside the trusted tap, before history rendering can change layout.
        wrap.addEventListener('click',function(event){
          if(!window.matchMedia?.('(pointer:coarse), (max-width:720px)').matches)return;
          if(event.target===search||event.target===wrap||event.target.closest?.('.search-icon')){search.focus({preventScroll:true});}
        },true);
        search.addEventListener('pointerdown',function(){
          if(window.matchMedia?.('(pointer:coarse), (max-width:720px)').matches)search.focus({preventScroll:true});
          if(search.dataset.blSubmitted==='1'){
            search.value='';search.dataset.blSubmitted='0';close();
          }
          showHistory();
        });
        search.addEventListener('focus',function(event){if(wrap.dataset.blSearchDropdown==='mode')return;if(search.dataset.blSubmitted==='1'){
          search.value='';search.dataset.blSubmitted='0';close();
        }showHistory(event)});
        search.addEventListener('input',showHistory);
        wrap.addEventListener('keydown',function(event){
          if(event.key==='Escape'&&wrap.dataset.blSearchDropdown){
            var mode=wrap.dataset.blSearchDropdown==='mode';setSearchDropdown(wrap,'');event.preventDefault();event.stopPropagation();
            if(mode)wrap.querySelector('.bl-lwazi-button')?.focus({preventScroll:true});
          }
        });
        document.addEventListener('pointerdown',function(event){
          if(!wrap.contains(event.target)){
            setSearchDropdown(wrap,'');
          }
        });
        window.addEventListener('biglwa:lwazi-history-changed',function(){
          if(wrap.dataset.blSearchDropdown==='history'&&!historyBox.hidden)showHistory();
        });
      }
      if(!wrap.querySelector('.bl-lwazi-math-preview')){
        var live=document.createElement('button');live.type='button';
        live.className='bl-lwazi-math-preview';live.hidden=true;
        live.setAttribute('aria-label','Open instant calculation');
        live.addEventListener('click',function(){
          if(search.value.trim())openPanel(search.value.trim());
          live.hidden=true;
        });
        wrap.appendChild(live);
        search.addEventListener('input',function(){
          var result=window.BigLWAMath?.solve(search.value);
          live.hidden=!result;
          if(result){
            live.textContent='= '+result.result+' · Instant math';
            setSearchDropdown(wrap,'');
          }
        });
      }
      if(!search.__blLwaziEnterBound){
        search.__blLwaziEnterBound=true;
        search.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();var q=search.value.trim();if(q)openPanel(q);}},true);
      }
    }
    var installFrame=0;
    function scheduleInstall(){if(installFrame)return;installFrame=requestAnimationFrame(function(){installFrame=0;installLwaziButton()})}
    installLwaziButton();setTimeout(scheduleInstall,500);window.addEventListener('load',scheduleInstall);new MutationObserver(scheduleInstall).observe(document.documentElement,{childList:true,subtree:true});
    var style=document.createElement('style');
    style.textContent='.bl-search-panel{position:relative;z-index:800;box-sizing:border-box;width:100%;margin:0;padding:18px 24px 22px;border-bottom:1px solid #d9d0c6;background:#fffaf3;color:#272321;box-shadow:0 14px 30px rgba(30,18,14,.14)}.bl-search-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.bl-search-assistant{font:800 10px/1 system-ui;text-transform:uppercase;letter-spacing:.16em;color:#a84a5d}.bl-search-head h1{margin:5px 0 12px;font:400 24px/1 Georgia,serif}.bl-search-close,.bl-search-submit,.bl-search-command,.bl-search-route{border:1px solid #d9d0c6;border-radius:10px;background:#fff;color:#342d29;cursor:pointer}.bl-search-close{width:34px;height:34px}.bl-search-query{display:flex;gap:8px;max-width:980px}.bl-search-query input{flex:1;min-width:0;border:1px solid #d9d0c6;border-radius:11px;padding:10px 12px;background:white;color:inherit;font:14px system-ui}.bl-search-submit{padding:0 16px;font-weight:700}.bl-lwazi-answer{margin:14px 0 0;padding:14px 16px;border:1px solid rgba(168,74,93,.25);border-radius:14px;background:linear-gradient(135deg,#fff5f7,#fffaf3);max-width:980px}.bl-lwazi-answer-body{margin-top:6px;font-size:14px;line-height:1.55}.bl-search-loading,.bl-search-empty{padding:22px 0;color:#81766e}.bl-search-section{margin-top:16px}.bl-search-section h2{margin:0 0 9px;font:800 12px/1 system-ui;text-transform:uppercase;letter-spacing:.08em;color:#756a62}.bl-search-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;max-width:1180px}.bl-search-card{display:flex;box-sizing:border-box;min-height:116px;border:1px solid #e4dbd0;border-radius:14px;background:rgba(255,255,255,.82);overflow:hidden}.bl-search-card-media{width:82px;min-width:82px;height:116px;object-fit:cover;background:#efe4dc}.bl-media-placeholder{display:grid;place-items:center;min-height:116px;text-align:center;padding:8px;box-sizing:border-box;font:800 12px/1.2 system-ui;color:#806d62;background:linear-gradient(145deg,#f0ddd4,#e7edf1)}.bl-avatar{display:grid;place-items:center;width:52px;min-width:52px;height:52px;margin:12px 0 12px 12px;border-radius:15px;font:800 17px/1 Georgia;background:linear-gradient(145deg,#f4d0d7,#ddd8f2)}.bl-search-card-body{display:flex;flex-direction:column;gap:4px;padding:12px 14px;min-width:0}.bl-search-card h3{margin:0;font-size:14px;line-height:1.25}.bl-search-card p{margin:2px 0;font-size:12px;line-height:1.42;color:#574f49}.bl-search-kicker{font:800 9px/1 system-ui;text-transform:uppercase;letter-spacing:.12em;color:#9a5c68}.bl-search-muted{color:#81766e!important}.bl-search-go{margin-top:auto;padding-top:8px;border:0;background:transparent;font-weight:700;font-size:12px;color:#8b4051;text-decoration:none;text-align:left}.bl-search-route{padding:7px 9px;margin-top:auto;width:max-content}.bl-lwazi-button,.bl-voice-button{position:absolute;top:50%;width:32px;height:32px;transform:translateY(-50%);display:grid;place-items:center;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;z-index:5}.bl-lwazi-button{right:7px}.bl-voice-button{right:45px}.bl-voice-button.is-listening{color:#b73752;background:rgba(220,64,90,.12);box-shadow:0 0 0 2px rgba(220,64,90,.28)}.bl-voice-button:disabled{opacity:.42;cursor:not-allowed}.bl-lwazi-button:focus-visible,.bl-voice-button:focus-visible{outline:2px solid #9a3854;outline-offset:1px}.bl-lwazi-button img{width:28px;height:30px;object-fit:contain}.search-wrap{position:relative;min-width:0!important}.search-wrap #globalSearch{box-sizing:border-box;min-width:0!important;width:100%!important;padding-right:89px!important}.bl-search-panel{box-shadow:none!important;border-radius:0!important;position:relative!important;overflow:visible!important;z-index:2!important}.bl-search-is-open #studioApp .masonry{position:relative}.bl-sqwib-card .bl-search-card-body{width:100%}.bl-search-guidance{margin:10px 0 0;color:#675b5b;font-size:12px;line-height:1.5}@media(max-width:700px){.bl-search-panel{padding:14px}.bl-search-head h1{font-size:21px}.bl-search-grid{grid-template-columns:1fr}.bl-search-card-media{width:72px;min-width:72px}.bl-lwazi-button{right:5px}.bl-voice-button{right:42px}.search-wrap #globalSearch{padding-right:82px!important}}body.night-mode .bl-search-panel{background:#241f1d;border-color:#4a423c;color:#f2ece6}body.night-mode .bl-search-card{background:#322c29;border-color:#514a45}body.night-mode .bl-search-card p{color:#d9cfc5}body.night-mode .bl-search-query input,body.night-mode .bl-search-close,body.night-mode .bl-search-submit,body.night-mode .bl-search-route{background:#37302d;border-color:#514a45;color:#f1ebe5}body.night-mode .bl-lwazi-answer{background:#34292b;border-color:#684650}';
    var lwaziUiStyle=document.createElement('style');
    lwaziUiStyle.textContent="\n/* Search follows the header like Google; the rail cannot cover the result canvas. */\n.bl-search-panel{display:flex!important;flex-direction:column!important;box-sizing:border-box!important;max-width:100%!important;padding:8px 22px 25px var(--bl-search-left,22px)!important;overflow:visible!important}\n.bl-search-panel>.bl-search-category-nav{order:-3!important}\n.bl-search-panel>.bl-lwazi-answer{order:-2!important}\n.bl-search-panel>.bl-search-head{order:-1!important}\n.bl-search-panel>.bl-search-loading,.bl-search-panel>.bl-search-empty,.bl-search-panel>.bl-search-section,.bl-search-panel>.bl-search-guidance{order:1!important}\n.bl-search-category-nav{display:flex!important;align-items:stretch!important;flex-wrap:nowrap!important;gap:0!important;width:100%!important;max-width:100%!important;min-width:0!important;overflow-x:auto!important;overflow-y:hidden!important;margin:0 0 13px!important;padding:0!important;border:0!important;border-bottom:1px solid rgba(125,112,102,.19)!important;scrollbar-width:thin}\n.bl-search-category-nav button{position:relative!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 auto!important;gap:7px!important;box-sizing:border-box!important;height:43px!important;min-height:43px!important;padding:2px 13px 5px!important;border:0!important;border-bottom:3px solid transparent!important;border-radius:0!important;background:transparent!important;color:inherit!important;font:500 12px/1.2 system-ui!important;white-space:nowrap!important;cursor:pointer!important}\n.bl-search-category-nav button+button::before{content:'';position:absolute;left:0;top:14px;width:1px;height:13px;background:rgba(119,108,100,.22)}\n.bl-search-category-nav button.is-active{border-bottom-color:rgba(var(--aura-rgb,183,75,98),.95)!important;color:inherit!important;font-weight:700!important}\n.bl-search-category-nav button:focus-visible{outline:2px solid rgba(var(--aura-rgb,183,75,98),.78)!important;outline-offset:-3px!important}\n.bl-search-category-nav .bl-search-tab-symbol{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 21px!important;width:21px!important;height:21px!important;min-width:21px!important;margin:0!important;line-height:1!important;font-size:17px!important;vertical-align:middle!important}\n.bl-search-category-nav .bl-search-tab-symbol img,.bl-search-category-nav .bl-search-tab-symbol svg{display:block!important;position:static!important;width:19px!important;height:19px!important;max-width:19px!important;max-height:19px!important;min-width:0!important;min-height:0!important;object-fit:contain!important;flex:0 0 auto!important}\n.bl-search-section-icon{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:21px!important;height:21px!important;margin-right:7px!important;vertical-align:middle!important}\n.bl-search-section-icon svg,.bl-search-section-icon img{width:19px!important;height:19px!important;max-width:19px!important;max-height:19px!important;object-fit:contain!important}\n.bl-search-section h2{display:flex!important;align-items:center!important;font-size:12px!important;line-height:1.25!important;margin-bottom:8px!important}\n.bl-lwazi-answer{margin:0 0 12px!important;padding:10px 13px!important;max-width:min(100%,1100px)!important}\n.bl-lwazi-answer-body{font-size:13px!important;line-height:1.45!important}\n.bl-search-head{margin:5px 0 2px!important}\n.bl-search-head h1{font-size:22px!important;margin:3px 0 8px!important}\n.bl-search-close{width:30px!important;height:30px!important;min-width:30px!important}\n.search-wrap #globalSearch::-webkit-search-cancel-button{-webkit-appearance:none!important;appearance:none!important;display:none!important}\n.bl-search-clear{position:absolute!important;right:4px!important;top:50%!important;width:30px!important;height:30px!important;transform:translateY(-50%)!important;border:0!important;border-radius:50%!important;background:transparent!important;color:#2585ad!important;font-size:20px!important;line-height:1!important;z-index:7!important;cursor:pointer!important}\n.bl-camera-button,.bl-file-button{right:42px!important}\n.bl-lwazi-button{right:82px!important;width:36px!important;height:36px!important}\n.bl-voice-button{right:124px!important}\n.search-wrap #globalSearch{padding-right:164px!important}\n.bl-lwazi-stitch{position:relative!important;display:grid!important;place-items:center!important;width:36px!important;height:36px!important;border-radius:50%!important;background:#fff8ef!important;isolation:isolate!important}\n.bl-lwazi-ring{position:absolute!important;inset:0!important;width:36px!important;height:36px!important;overflow:visible!important}\n.bl-lwazi-glyph{position:relative!important;display:block!important;width:19px!important;height:25px!important;max-width:19px!important;max-height:25px!important;border:0!important;border-radius:0!important;background:transparent!important;object-fit:contain!important}\nbody.night-mode .bl-search-category-nav button{background:transparent!important;color:#eee5df!important}\nbody.night-mode .bl-lwazi-stitch{background:#f8eee7!important}\n@media(max-width:700px){.bl-search-panel{padding-right:12px!important;padding-bottom:16px!important}.bl-search-category-nav button{height:39px!important;min-height:39px!important;padding:2px 10px 4px!important;font-size:11px!important;gap:5px!important}.bl-search-category-nav .bl-search-tab-symbol{width:19px!important;height:19px!important;flex-basis:19px!important}.bl-search-category-nav .bl-search-tab-symbol svg,.bl-search-category-nav .bl-search-tab-symbol img{width:17px!important;height:17px!important}.search-wrap #globalSearch{padding-right:144px!important}.bl-voice-button{right:108px!important}.bl-lwazi-button{right:70px!important}.bl-camera-button{right:34px!important}.bl-search-clear{right:2px!important;width:26px!important}}\n\n/* Search input controls: Lwazi leads; mic, Booth and clear align like Google. */\n#studioApp .search-wrap.bl-search-ready .search-icon{display:none!important;visibility:hidden!important}\n#studioApp .search-wrap.bl-search-ready{position:relative!important}\n#studioApp .search-wrap.bl-search-ready #globalSearch{padding-left:42px!important;padding-right:128px!important}\n#studioApp .search-wrap.bl-search-ready .bl-lwazi-button{left:9px!important;right:auto!important;top:50%!important;width:36px!important;height:36px!important;transform:translateY(-50%)!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important}\n#studioApp .search-wrap.bl-search-ready .bl-voice-button{left:auto!important;right:84px!important;top:50%!important;width:30px!important;height:30px!important;transform:translateY(-50%)!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important}\n#studioApp .search-wrap.bl-search-ready .bl-camera-button{position:absolute!important;left:auto!important;right:45px!important;top:50%!important;width:30px!important;height:30px!important;transform:translateY(-50%)!important;display:grid!important;place-items:center!important;padding:0!important;border:0!important;border-radius:50%!important;outline:0!important;box-shadow:none!important;background:transparent!important;color:inherit!important;cursor:pointer!important;z-index:6!important}\n#studioApp .search-wrap.bl-search-ready .bl-booth-symbol{display:grid!important;place-items:center!important;width:22px!important;height:22px!important;margin:0!important;font:500 22px/1 system-ui,sans-serif!important;white-space:nowrap!important}\n#studioApp .search-wrap.bl-search-ready .bl-booth-symbol img,#studioApp .search-wrap.bl-search-ready .bl-booth-symbol svg{position:static!important;display:block!important;width:21px!important;height:21px!important;max-width:21px!important;max-height:21px!important;object-fit:contain!important}\n#studioApp .search-wrap.bl-search-ready .bl-search-clear{left:auto!important;right:7px!important;top:50%!important;width:30px!important;height:30px!important;transform:translateY(-50%)!important}\n#studioApp .search-wrap.bl-search-ready .bl-camera-button:focus-visible{outline:2px solid rgba(var(--aura-rgb,183,75,98),.9)!important;outline-offset:1px!important}\n@media(max-width:700px){#studioApp .search-wrap.bl-search-ready #globalSearch{padding-left:42px!important;padding-right:112px!important}#studioApp .search-wrap.bl-search-ready .bl-lwazi-button{left:5px!important}#studioApp .search-wrap.bl-search-ready .bl-voice-button{right:76px!important}#studioApp .search-wrap.bl-search-ready .bl-camera-button{right:40px!important}#studioApp .search-wrap.bl-search-ready .bl-search-clear{right:3px!important;width:26px!important}}\n";
    lwaziUiStyle.textContent+="\n/* Lwazi discovery v3: stable symbols, no duplicated introduction, flat answer. */\n.bl-search-panel>.bl-search-category-nav{order:-3!important}\n.bl-search-panel>.bl-search-head{order:-2!important;display:flex!important;justify-content:flex-end!important;min-height:30px!important;margin:1px 0 0!important}\n.bl-search-panel>.bl-lwazi-answer{order:-1!important}\n.bl-lwazi-answer{border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;padding:0 0 8px!important;margin:0 0 9px!important;max-width:100%!important}\n.bl-lwazi-answer-body{margin-top:5px!important;max-width:1060px!important;font-size:14px!important;line-height:1.6!important}\nbody.night-mode .bl-lwazi-answer{background:transparent!important;border:0!important}\n.bl-search-category-nav{align-items:center!important;min-height:48px!important}\n.bl-search-category-nav button{height:44px!important;min-height:44px!important;align-items:center!important;padding:0 12px!important;line-height:1.25!important}\n.bl-search-category-nav .bl-search-tab-symbol{display:inline-flex!important;align-self:center!important;position:relative!important;top:0!important;transform:none!important;height:23px!important;min-height:23px!important;width:23px!important;flex:0 0 23px!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important}\n.bl-search-category-nav .bl-search-tab-symbol>svg,\n.bl-search-category-nav .bl-search-tab-symbol>img,\n.bl-search-category-nav .bl-search-tab-symbol>span{position:static!important;inset:auto!important;margin:0!important;transform:none!important;vertical-align:middle!important;max-width:20px!important;max-height:20px!important;object-fit:contain!important}\n.bl-search-category-nav .bl-veve-symbol{display:inline-grid!important;place-items:center!important;font-size:21px!important;line-height:1!important;color:inherit}\n.bl-search-category-nav .bl-herstory-symbol{display:inline-grid!important;place-items:center!important;transform:rotate(90deg)!important;line-height:1!important}\n.bl-search-category-nav .bl-search-tab-symbol .bl-herstory-symbol{transform:rotate(90deg)!important;transform-origin:center center!important;}\n.bl-search-category-nav .bl-herstory-symbol>svg,.bl-search-category-nav .bl-herstory-symbol>img{display:block!important;width:19px!important;height:19px!important;object-fit:contain!important}\n.bl-search-section[data-bl-category~=\"herstory\"] .bl-media-card{flex-direction:row!important;align-items:stretch!important}\n.bl-search-section[data-bl-category~=\"herstory\"] .bl-media-card .bl-search-card-media{width:112px!important;min-width:112px!important;height:auto!important;min-height:116px!important;object-fit:cover!important}\n#studioApp .search-wrap.bl-search-ready .bl-lwazi-button[aria-pressed=\"true\"] .bl-lwazi-stitch{background:rgb(var(--aura-rgb,183,75,98))!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.24),0 0 0 2px rgba(var(--aura-rgb,183,75,98),.23)!important}\n#studioApp .search-wrap.bl-search-ready .bl-lwazi-button[aria-pressed=\"true\"] .bl-lwazi-glyph{filter:brightness(0) invert(1)!important}\n#studioApp .search-wrap.bl-search-ready .bl-lwazi-button[aria-pressed=\"true\"] .bl-lwazi-ring{filter:brightness(1.2)!important}\n@media(max-width:700px){.bl-search-category-nav button{height:41px!important;min-height:41px!important;padding:0 10px!important}.bl-search-category-nav .bl-search-tab-symbol{flex-basis:20px!important;width:20px!important;height:20px!important}}\n";
    document.head.appendChild(style);
    lwaziUiStyle.textContent+="\n/* Mobile search: controls occupy real layout cells instead of covering the input.\n   Keep the desktop header and the existing history/mode popovers unchanged. */\n@media (pointer:coarse), (max-width:720px){\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready{\n  display:flex!important;align-items:center!important;justify-content:flex-start!important;\n  position:relative!important;z-index:8!important;isolation:isolate;overflow:visible!important;\n  min-width:0!important;width:100%!important;max-width:100%!important;\n  gap:2px!important;padding:0 3px!important;box-sizing:border-box!important;pointer-events:auto!important;touch-action:manipulation;\n }\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>input#globalSearch{\n  order:1!important;position:relative!important;inset:auto!important;z-index:2!important;\n  display:block!important;flex:1 1 0!important;width:0!important;min-width:0!important;max-width:none!important;\n  padding:0 3px!important;margin:0!important;height:100%!important;max-height:none!important;min-height:36px!important;\n  font-size:16px!important;box-sizing:border-box!important;pointer-events:auto!important;touch-action:auto!important;\n  user-select:text!important;-webkit-user-select:text!important;\n }\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>:is(.bl-lwazi-button,.bl-voice-button,.bl-camera-button,.bl-search-clear){\n  position:relative!important;inset:auto!important;transform:none!important;margin:0!important;\n  flex:0 0 30px!important;width:30px!important;min-width:30px!important;max-width:30px!important;\n  height:38px!important;min-height:38px!important;max-height:44px!important;\n  z-index:3!important;pointer-events:auto!important;touch-action:manipulation;\n }\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>.bl-lwazi-button{order:0!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>.bl-voice-button{order:2!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>.bl-camera-button{order:3!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>.bl-search-clear{order:4!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>:is(.bl-lwazi-button,.bl-voice-button,.bl-camera-button,.bl-search-clear) :is(svg,img,span){pointer-events:none!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready::before,\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready::after{pointer-events:none!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready:focus-within{z-index:12!important}\n #studioApp#studioApp .topbar #lwaProfileLoading{pointer-events:none!important}\n #studioApp#studioApp .topbar .studio-brand-row{overflow:hidden!important}\n}\n@media(max-width:560px){\n #studioApp#studioApp .topbar:has(.search-wrap.bl-search-ready){\n  grid-template-columns:50px minmax(0,1fr) auto!important;gap:4px!important;\n }\n #studioApp#studioApp .topbar .top-actions{min-width:0!important;gap:3px!important}\n #studioApp#studioApp .topbar .top-actions .welcome{display:none!important}\n #studioApp#studioApp .topbar .top-actions .studio-weather{max-width:28px!important;overflow:hidden!important;margin:0!important}\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready>:is(.bl-lwazi-button,.bl-voice-button,.bl-camera-button,.bl-search-clear){\n  flex-basis:26px!important;width:26px!important;min-width:26px!important;max-width:26px!important;\n }\n #studioApp#studioApp .topbar .search-wrap.bl-search-ready .bl-lwazi-stitch{max-width:26px!important;max-height:26px!important}\n}\n";
    lwaziUiStyle.textContent+=' #studioApp #bl-studio-search-results{padding-right:var(--bl-search-right,22px)!important}';
    lwaziUiStyle.textContent+=' #studioApp .search-wrap:not([data-bl-search-dropdown="mode"])>.bl-lwazi-mode-menu,#studioApp .search-wrap:not([data-bl-search-dropdown="history"])>.bl-lwazi-history-popover{display:none!important}';
    document.head.appendChild(lwaziUiStyle);
  }catch(e){console.warn('[BIGLWA] discovery search unavailable:',e)}
})();
