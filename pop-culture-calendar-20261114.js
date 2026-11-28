/* BIG LWA Calendar · Writer of Pop Culture metadata.
 * Post titles, excerpts, dates and featured images come from Writer of Pop
 * Culture's public WordPress.com metadata API for the selected date. The
 * dated January 20 anniversaries remain as a reviewed fallback when the API
 * is unavailable. Nothing here writes to Google Calendar or local storage,
 * and article excerpts stay short and attributed to their source. */
(()=>{
 'use strict';
 if(window.BigLWAPopCultureCalendar)return;
 const SOURCE='https://writerofpop.com/2020/01/20/this-day-in-pop-culture-for-january-20/';
 const HISTORY='https://writerofpop.com/this-day-in-pop-culture-history/';
 const API='https://public-api.wordpress.com/rest/v1.1/sites/writerofpop.com/posts/';
 const FIELDS='date,title,excerpt,URL,featured_image';
 const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const HOSTS=new Set(['writerofpop.com','www.writerofpop.com']);
 const IMAGE_HOSTS=new Set([...HOSTS,'i0.wp.com','i1.wp.com','i2.wp.com','i3.wp.com']);
 const ENTITIES={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…'};
 const codePoint=value=>Number.isFinite(value)&&value>0&&value<=0x10ffff?String.fromCodePoint(value):'';
 const decode=value=>String(value||'')
  .replace(/&#x([0-9a-f]+);/gi,(_,hex)=>codePoint(parseInt(hex,16)))
  .replace(/&#(\d+);/g,(_,num)=>codePoint(Number(num)))
  .replace(/&([a-z]+);/gi,(all,name)=>Object.prototype.hasOwnProperty.call(ENTITIES,name.toLowerCase())?ENTITIES[name.toLowerCase()]:all);
 const plain=value=>{
  const raw=value&&typeof value==='object'?(value.rendered||value.title||''):value;
  return decode(String(raw||'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
 };
 const safeUrl=(raw,hosts=HOSTS)=>{
  try{const url=new URL(String(raw||'').trim());return url.protocol==='https:'&&hosts.has(url.hostname)?url.href:''}catch{return ''}
 };
 const dateKey=value=>{const match=/^(\d{4}-\d{2}-\d{2})/.exec(String(value||''));return match?match[1]:''};
 const shortDate=key=>{
  try{return new Date(key+'T12:00:00').toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric'})}catch{return key}
 };

 // Reviewed fallback from the original owner-supplied January 20 article.
 const events=Object.freeze([
  {year:1954,title:'National Negro Network founded',description:'A pioneering Black-owned American radio network began on January 20, 1954.'},
  {year:1971,title:'Marvin Gaye · What’s Going On',description:'The article marks the single’s release and its commentary on police violence.'},
  {year:1982,title:'Ozzy Osbourne’s bat incident',description:'The singer’s notorious onstage bat incident occurred on January 20.'},
  {year:1986,title:'First federal Martin Luther King Jr. Day',description:'The United States observed the federal holiday for the first time. Future observances fall on the third Monday of January, not always January 20.'},
  {year:2006,title:'High School Musical premieres',description:'The Disney Channel movie premiered on January 20 and helped define a generation of teen musicals.'},
  {year:2008,title:'Breaking Bad debuts',description:'The American television drama began its run on January 20.'}
 ].map((e,i)=>Object.freeze({
  ...e,id:'writerofpop-0120-'+i,month:1,day:20,source:'Writer of Pop Culture',url:SOURCE,
  meta:e.year+' · Writer of Pop Culture',category:'pop-culture-history',readOnly:true,curated:true
 })));

 const live=new Map(),pending=new Map();
 function fallbackFor(key){
  const match=/^\d{4}-(\d{2})-(\d{2})$/.exec(String(key||''));if(!match)return [];
  const month=Number(match[1]),day=Number(match[2]);
  return events.filter(e=>e.month===month&&e.day===day).map(e=>({...e}));
 }
 function toRecord(post,key){
  const url=safeUrl(post?.URL);if(!url)return null;
  const title=plain(post.title).replace(/^Pop Culture Flashback:\s*/i,'').trim()||'This Day in Pop Culture';
  const excerpt=plain(post.excerpt),description=excerpt.length>240?excerpt.slice(0,239).trimEnd()+'…':excerpt;
  const published=dateKey(post.date)||key,slug=url.split('/').filter(Boolean).pop()||'article';
  return Object.freeze({
   id:'writerofpop-live-'+key+'-'+slug.toLowerCase().replace(/[^a-z0-9-]+/g,'-'),
   month:Number(key.slice(5,7)),day:Number(key.slice(8,10)),year:Number(published.slice(0,4)),
   title,description,source:'Writer of Pop Culture',sourceLabel:'Writer of Pop Culture',
   meta:'Writer of Pop Culture · '+shortDate(published),published,url,
   image:safeUrl(post.featured_image,IMAGE_HOSTS),sourcePage:HISTORY,
   category:'pop-culture-history',readOnly:true,writerOfPop:true
  });
 }
 async function fetchJson(url){
  const controller=typeof AbortController==='function'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),9000):null;
  try{
   const response=await fetch(url,{headers:{Accept:'application/json'},...(controller?{signal:controller.signal}:{})});
   if(!response.ok)throw Error('Writer of Pop Culture metadata unavailable ('+response.status+').');
   return await response.json();
  }finally{if(timer)clearTimeout(timer)}
 }
 async function fetchMetadata(key){
  let failed=false;
  const range=new URLSearchParams({number:'10',fields:FIELDS,after:key+'T00:00:00',before:key+'T23:59:59'});
  const rangeData=await fetchJson(API+'?'+range).catch(()=>{failed=true;return null});
  let posts=Array.isArray(rangeData?.posts)?rangeData.posts:[];
  if(!posts.length){
   const month=Number(key.slice(5,7)),day=Number(key.slice(8,10));
   const slug=MONTHS[month-1]?MONTHS[month-1]+'-'+day:'';
   if(slug){
    const params=new URLSearchParams({fields:FIELDS});
    const slugData=await fetchJson(API+'slug:this-day-in-pop-culture-for-'+slug+'?'+params).catch(()=>{failed=true;return null});
    if(slugData&&!slugData.code&&slugData.URL)posts=[slugData];
   }
  }
  if(!posts.length&&failed)throw Error('Writer of Pop Culture metadata unavailable.');
  return posts.map(post=>toRecord(post,key)).filter(Boolean);
 }
 function load(key){
  const normalized=String(key||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(normalized))return Promise.resolve([]);
  if(live.has(normalized))return Promise.resolve(live.get(normalized).rows);
  if(pending.has(normalized))return pending.get(normalized);
  const task=fetchMetadata(normalized)
   .then(rows=>{live.set(normalized,{ok:true,rows:Object.freeze(rows)});return rows})
   .catch(()=>{live.set(normalized,{ok:false,rows:[]});return []})
   .finally(()=>pending.delete(normalized));
  pending.set(normalized,task);
  return task;
 }
 function state(key){
  const normalized=String(key||'');
  if(pending.has(normalized))return 'loading';
  const cached=live.get(normalized);
  return cached?(cached.ok?'ready':'error'):'idle';
 }
 function onDay(key){
  const normalized=String(key||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(normalized))return [];
  const cached=live.get(normalized);
  const rows=cached?.ok?cached.rows:fallbackFor(normalized);
  return rows.map(e=>({...e,pop:true,readOnly:true}));
 }
 function forMonth(month){
  const match=/^\d{4}-(0[1-9]|1[0-2])$/.exec(String(month||''));if(!match)return [];
  const prefix=match[0]+'-',keys=[...live.keys()].filter(key=>key.startsWith(prefix));
  if(!keys.length)return events.filter(e=>e.month===Number(match[1])).map(e=>({...e}));
  return keys.flatMap(key=>live.get(key)?.ok?live.get(key).rows:[]).map(e=>({...e}));
 }
 window.BigLWAPopCultureCalendar=Object.freeze({
  onDay,forMonth,load,state,source:SOURCE,history:HISTORY,api:API,version:'2.0.0'
 });
})();
