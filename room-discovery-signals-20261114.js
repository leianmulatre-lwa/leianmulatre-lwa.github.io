/* BIG LWA Room topic discovery — source-attributed, never fabricated rankings.
 * Culture dates use the existing sourced calendar; editorial headlines are not trend rankings.
 * Instagram tags reflect only the signed-in member's connected media; no private
 * content is published. X and Instagram links are outbound live searches, NOT
 * claims that a topic trends on those platforms. */
(()=>{
 'use strict';
 if(window.BigLWARoomSignals)return;
 const iso=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
 const clean=value=>String(value||'').replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,55);
 const queryLinks=(term)=>({
   x:'https://x.com/search?q='+encodeURIComponent(term)+'&f=live',
   instagram:'https://www.instagram.com/explore/tags/'+encodeURIComponent(term.replace(/^#/,'').toLowerCase().replace(/\s+/g,''))+'/'
 });
 function isOwner(){
  const uid=String(window.__biglwaIdentity?.uid||'').trim();
  return Boolean(uid)&&!document.documentElement.classList.contains('biglwa-preview-mode')&&!window.__biglwaPublicStorageView;
 }
 function fromInstagram(){
  if(!isOwner())return [];
  const state=window.__biglwaInstagramOrbit?.state;
  if(!state?.connected||!Array.isArray(state.media))return [];
  const counts=new Map(),cutoff=Date.now()-10*86400000;
  state.media.slice(0,80).forEach(item=>{
    const created=new Date(item.timestamp||item.created_time||item.createdAt||0).valueOf();
    if(!Number.isFinite(created)||created<cutoff||created>Date.now()+86400000)return;
    const tags=[...String(item.caption||'').matchAll(/#([\p{L}\p{N}_]{3,32})/gu)]
      .map(m=>clean(m[1])).filter(Boolean);
    new Set(tags).forEach(tag=>counts.set(tag,(counts.get(tag)||0)+1));
  });
  return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([tag,count])=>({
    title:'#'+tag,kind:'Connected Instagram',detail:count+' recent post'+(count===1?'':'s')+' in your own synced media · not a global trend',
    url:queryLinks(tag).instagram,links:queryLinks(tag)
  }));
 }
 const curated=[
  {title:'Black music & cultural history',kind:'Culture spotlight',detail:'Explore music, art and community history.',url:'https://nmaahc.si.edu/explore',links:queryLinks('Black music history')},
  {title:'Independent film & new voices',kind:'Culture spotlight',detail:'Film, directors and independent storytelling.',url:'https://www.sundance.org/',links:queryLinks('independent film')},
  {title:'Fashion, design & visual culture',kind:'Culture spotlight',detail:'Collections, exhibitions and creative history.',url:'https://www.metmuseum.org/about-the-met/collection-areas/the-costume-institute',links:queryLinks('fashion design')},
  {title:'Sounds from the diaspora',kind:'Culture spotlight',detail:'Music and cultural traditions from around the world.',url:'https://folkways.si.edu/',links:queryLinks('diaspora music')}
 ];
 const desks={
 science:['Science','https://www.nasa.gov/news/'],sports:['Sports','https://www.bbc.com/sport'],art:['Art & design','https://hyperallergic.com/'],music:['Music','https://www.npr.org/music/'],world:['International','https://www.aljazeera.com/'],culture:['Culture','https://nmaahc.si.edu/explore'],screen:['Screen','https://www.sundance.org/']
 };
 const sourceDesk={'awis':'science','aises':'science','ncwit':'science','nasa':'science','bbc-science':'science','bbc-sports':'sports','bbc-world':'world','bbc-africa':'world','bbc-caribbean':'world','bbc-asia':'world','bbc-art':'art','npr-music':'music','hyperallergic':'art','aljazeera-world':'world'};
 function decodeTitle(value){return String(value||'').replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|quot|apos|lt|gt|nbsp|lsquo|rsquo|ldquo|rdquo));/gi,(m,d,h,n)=>{if(n)return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”'}[n.toLowerCase()]||m;const code=d?Number(d):parseInt(h,16);return code>0&&code<=0x10ffff&&!(code>=0xd800&&code<=0xdfff)?String.fromCodePoint(code):m}).replace(/<[^>]*>/g,'').trim()}
 function deskFor(item){return item.desk||(/film|screen|cinema/i.test(item.title)?'screen':/music|sounds/i.test(item.title)?'music':/fashion|art &|design/i.test(item.title)?'art':'culture')}
 async function load(){
  const now=new Date(),today=iso(now),tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);
  const items=[];
  for(const [day,label] of [[today,'Today'],[iso(tomorrow),'Tomorrow']]){
    for(const e of window.BigLWAPopCultureCalendar?.onDay?.(day)||[]){
      if(!/^https:\/\//i.test(e.url||''))continue;
      items.push({title:String(e.title||'').slice(0,140),kind:'Culture anniversary',detail:label+' · '+e.year+' · '+e.source,url:e.url,links:queryLinks(e.title),date:day});
    }
  }
  try{
    const u='https://public-api.wordpress.com/rest/v1.1/sites/writerofpop.com/posts/?number=5&fields=title,URL,date';
    const res=await fetch(u,{credentials:'omit',signal:AbortSignal.timeout(4500)});
    if(res.ok){const data=await res.json();for(const p of (data.posts||[]).slice(0,4)){
      const link=new URL(p.URL);if(link.protocol!=='https:'||!['writerofpop.com','www.writerofpop.com'].includes(link.hostname))continue;
      const title=decodeTitle(p.title).slice(0,140);
      if(!title)continue;const date=new Date(p.date);if(!Number.isFinite(date.valueOf())||date>Date.now()+86400000||Date.now()-date.valueOf()>30*86400000)continue;
      items.push({title,kind:'Culture editorial',detail:date.toLocaleDateString(undefined,{month:'short',day:'numeric'})+' · Writer of Pop Culture',url:link.href,links:queryLinks(title)});
    }}
  }catch{/* A missing news feed must not invent recent stories. */}
  try{
   const catalog=await window.BigLWADiscoveryCatalog?.load?.();
   const seen=new Set();const stories=(catalog?.stories||[]).filter(row=>sourceDesk[row.sourceId]&&Number.isFinite(Date.parse(row.publishedAt))&&Date.parse(row.publishedAt)<=Date.now()+3600000&&Date.now()-Date.parse(row.publishedAt)<14*86400000);
   const counts={};
   for(const row of stories){const desk=sourceDesk[row.sourceId];if((counts[desk]||0)>=8||seen.has(row.url))continue;const title=decodeTitle(row.title).slice(0,180);if(!title||!/^https:\/\//i.test(row.url||''))continue;seen.add(row.url);counts[desk]=(counts[desk]||0)+1;items.push({title,desk,kind:'Recent story',detail:new Date(row.publishedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})+' · '+row.source,url:row.url,links:queryLinks(title)});}
  }catch{}
  items.push(...fromInstagram().slice(0,3).map(x=>({...x,desk:'culture'})),...curated);
  for(const [desk,[label,url]] of Object.entries(desks)){if(!items.some(x=>deskFor(x)===desk))items.push({desk,title:label+' · explore sources',kind:'Source directory',detail:'No recent headlines verified in this desk yet.',url,links:queryLinks(label)});}
  return items.map(x=>({...x,title:decodeTitle(x.title),desk:deskFor(x)}));
 }
 window.BigLWARoomSignals=Object.freeze({load,queryLinks,fromInstagram,version:'1.0.0'});
})();
