/* BIG LWA public-source snapshot adapter. Original parser, not TokPortal code.
 * Reads publicly cached profile pages only, never private/login resources.
 * An external snapshot is NOT authentication or proof of ownership.
 */
const ALLOWED=new Set(['https://biglwa.com','https://www.biglwa.com']);
function answer(data,status=200,origin='',ttl=3600){
 const h={'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age='+ttl,'Vary':'Origin',
 'X-Content-Type-Options':'nosniff'};
 if(ALLOWED.has(origin)){h['Access-Control-Allow-Origin']=origin;h['Access-Control-Allow-Methods']='GET,OPTIONS';}
 return new Response(JSON.stringify(data),{status,headers:h});
}
const count=s=>{
 const m=String(s??'').trim().match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(?:\s*([kmb]))?$/i);
 if(!m)return null;const n=Number(m[1].replace(/,/g,'')),scale={k:1000,m:1e6,b:1e9}[m[2]?.toLowerCase()]||1;
 return Number.isSafeInteger(Math.round(n*scale))?Math.round(n*scale):null;
};
function parsePublicProfile(html,handle){
 const without=String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
 .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ')
 .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,' ').replace(/\s+/g,' ').trim();
 const segment=without.match(/Profile metrics\s+([\s\S]{0,3000})/i)?.[1]||without;
 const metric=label=>{
  const match=segment.match(new RegExp('(?:^|\\b)'+label+'\\s*[:·-]?\\s*([\\d,.]+\\s*[KMB]?)\\b','i'));
  return match?count(match[1].trim()):null;
 };
 const followers=metric('Followers'),following=metric('Following'),likes=metric('Total\\s+likes')??metric('Likes');
 // Metrics are available only on TokPortal's cached, username-specific result page.
 // Never guess follower counts from its landing/search page or an unrelated handle.
 const video=segment.match(/(?:Total\s+)?videos\s*[:·-]?\s*([\d,]+)/i);
 const engagement=segment.match(/Engagement\s+rate\s*[:·-]?\s*([\d.]+)%/i);
 // Require the profile heading or author's label to identify this handle.
 const observed=without.toLowerCase();
 const normalizedHandle=handle.replaceAll('.', '\\.');
 const textMatch=new RegExp('(?:^|\\s)@\\s*'+normalizedHandle+'(?=\\s|$)','i').test(observed);
 const rawTitle=String(html).match(/<title\b[^>]*>([^<]{1,180})<\/title>/i)?.[1]?.trim()||'';
 const titleMatch=rawTitle.toLowerCase().startsWith(handle.toLowerCase()+' – tiktok performances');
 if((!textMatch&&!titleMatch)||followers===null)return null;
 const rawDate=without.match(/(?:Scraped|Last update:)\s*(\d{1,2}\/\d{1,2}\/\d{4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/i)?.[1]||'';
 return {handle,matchedHandle:true,followers,following,likes,videoCount:video?count(video[1]):null,
  engagementRate:engagement?Number(engagement[1]):null,sourceObservedAt:rawDate||null,
  source:'TokPortal public profile checker',authentication:'external_public_data'};
}

/* Read only public profile hydration with an exact username match. */
function parseTikTokPublicStats(html,handle){
 const target=handle.toLowerCase();
 const numeric=v=>v===null||v===undefined||v===''?null:Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
 const result=(user,stats)=>{
  if(String(user?.uniqueId||user?.unique_id||'').toLowerCase()!==target||!stats)return null;
  const followers=numeric(stats.followerCount??stats.follower_count);
  if(followers===null)return null;
  return {handle,matchedHandle:true,followers,following:numeric(stats.followingCount??stats.following_count),likes:numeric(stats.heartCount??stats.heart??stats.likes_count),videoCount:numeric(stats.videoCount??stats.video_count),sourceObservedAt:new Date().toISOString(),source:'TikTok public profile',authentication:'external_public_data'};
 };
 const scripts=[...String(html).matchAll(/<script\b[^>]*\bid=["'](?:SIGI_STATE|__UNIVERSAL_DATA_FOR_REHYDRATION__)["'][^>]*>([\s\S]*?)<\/script>/gi)].slice(0,3);
 for(const [,body] of scripts){
  if(body.length>2500000)continue;
  try{
   const d=JSON.parse(body);
   const info=d?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
   const found=result(info?.user,info?.statsV2)||result(info?.user,info?.stats);if(found)return found;
   const module=d.UserModule;
   for(const [key,user] of Object.entries(module?.users||{})){
    const found=result(user,module.stats?.[key]||module.stats?.[user.uniqueId]||user.stats);if(found)return found;
   }
  }catch{}
 }
 return parseTikTokPublicMetadata(html,handle);
}
function parseTikTokPublicMetadata(html,handle){
 const attrs=tag=>Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>[m[1].toLowerCase(),m[2]??m[3]]));
 const decode=s=>String(s||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#64;/g,'@').replace(/&nbsp;/g,' ');
 const tags=[...String(html).matchAll(/<(?:meta|link)\b[^>]*>/gi)].slice(0,200).map(m=>attrs(m[0]));
 const meta=key=>decode(tags.find(t=>String(t.name||t.property||'').toLowerCase()===key)?.content);
 const canonical=decode(tags.find(t=>String(t.rel||'').toLowerCase()==='canonical')?.href)||meta('og:url');
 const identity=canonical.match(/^https:\/\/(?:(?:www|m)\.)?tiktok\.com\/@([a-z0-9._]{2,40})\/?$/i);
 if(!identity||identity[1].toLowerCase()!==handle.toLowerCase())return null;
 const description=meta('og:description')||meta('description');
 const title=meta('og:title')||decode(String(html).match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1]);
 const safe=handle.replaceAll('.','\\.');
 if(!new RegExp('(?:^|[^\\w.])@'+safe+'(?![\\w.])','i').test(title+' '+description))return null;
 const metric=label=>count(description.match(new RegExp('(?:^|[.·;!\\s])([0-9][0-9,.]*\\s*[KMB]?)\\s+'+label+'\\b','i'))?.[1]);
 const followers=metric('followers');if(followers===null)return null;
 return {handle,matchedHandle:true,followers,following:metric('following'),likes:metric('likes'),videoCount:metric('videos'),sourceObservedAt:new Date().toISOString(),source:'TikTok public profile metadata',authentication:'external_public_data',rounded:/[0-9]\s*[KMB]\s+(?:followers|likes|following)/i.test(description)};
}
// TikTok's documented creator embed publishes the profile's public totals.
 // Read only the requested creator record, never video authors or recommendations.
function parseCreatorEmbedStats(html,handle){
 const raw=String(html).match(/<script\b[^>]*\bid=["']__FRONTITY_CONNECT_STATE__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
 if(!raw||raw.length>2500000)return null;
 try{
  const d=JSON.parse(raw),records=d?.source?.data;
  const record=Object.entries(records||{}).find(([key])=>key.replace(/\/$/,'').toLowerCase()==='/embed/@'+handle.toLowerCase())?.[1];
  const user=record?.userInfo;
  if(!user||String(user.uniqueId||'').toLowerCase()!==handle.toLowerCase()||user.privateAccount===true||user.isPrivate===true)return null;
  const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
  const followers=numeric(user.followerCount);if(followers===null)return null;
  return {handle,matchedHandle:true,followers,following:numeric(user.followingCount),likes:numeric(user.heartCount??user.heart),videoCount:numeric(user.videoCount),sourceObservedAt:new Date().toISOString(),source:'TikTok public creator embed',authentication:'external_public_data',rounded:true};
 }catch{return null}
}
async function creatorEmbedStats(handle){
 const sourceUrl='https://www.tiktok.com/embed/@'+encodeURIComponent(handle);
 try{
  const response=await fetch(sourceUrl,{method:'GET',redirect:'error',headers:{Accept:'text/html'},cf:{cacheTtlByStatus:{'200-299':300,'400-599':60},cacheEverything:true}});
  if(!response.ok||!String(response.headers.get('Content-Type')||'').includes('text/html')||Number(response.headers.get('Content-Length')||0)>3000000)return null;
  const stats=parseCreatorEmbedStats((await response.text()).slice(0,3000000),handle);
  return stats?{available:true,...stats,sourceUrl,checkedAt:new Date().toISOString()}:null;
 }catch{return null}
}
// Render the same public creator card only when plain HTTP did not return it.
 // No login, anti-bot workaround, arbitrary URLs, or model-generated metrics.
async function renderedCreatorStats(handle,env,ctx,request){
 if(!env?.PROFILE_BROWSER?.quickAction||!env?.PROFILE_RENDER_LIMIT)return null;
 const sourceUrl='https://www.tiktok.com/embed/@'+encodeURIComponent(handle);
 const cacheKey=new Request(new URL('/__public_creator_stats_v4/'+handle.toLowerCase(),request.url).href);
 try{
  const cached=await caches.default.match(cacheKey);
  if(cached){const data=await cached.json();return data.available?{...data,handle}:null;}
  const allowed=await env.PROFILE_RENDER_LIMIT.limit({key:'public-profile-render'});
  if(!allowed.success)return null;
  const result=await env.PROFILE_BROWSER.quickAction('content',{url:sourceUrl,gotoOptions:{timeout:12000,waitUntil:'domcontentloaded'},rejectResourceTypes:['image','media','font']});
  if(!result.ok)return null;
  const body=(await result.text()).slice(0,3000000);
  let html=body;try{const wrapper=JSON.parse(body);if(typeof wrapper.result==='string')html=wrapper.result}catch{}
  const stats=parseCreatorEmbedStats(html,handle);
  const data=stats?{available:true,...stats,sourceUrl,checkedAt:new Date().toISOString()}:{available:false};
  ctx.waitUntil(caches.default.put(cacheKey,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age='+(stats?21600:600)}})).catch(()=>{}));
  return stats?data:null;
 }catch{return null}
}
async function directPublicStats(handle){
 const sourceUrl='https://www.tiktok.com/@'+encodeURIComponent(handle);
 try{
  const response=await fetch(sourceUrl,{method:'GET',redirect:'error',headers:{Accept:'text/html'},cf:{cacheTtl:1800,cacheEverything:true}});
  if(!response.ok||!String(response.headers.get('Content-Type')||'').includes('text/html')||Number(response.headers.get('Content-Length')||0)>3000000)return null;
  const stats=parseTikTokPublicStats((await response.text()).slice(0,3000000),handle);
  return stats?{available:true,...stats,sourceUrl,checkedAt:new Date().toISOString()}:null;
 }catch{return null}
}

/* Public Snapchat Spotlight preview links; signed URLs remain source-hosted
 * and are not copied into BIG LWA storage. Exact source handle match required. */
function parsePublicSnapchat(html,handle){
 const text=String(html||'');
 const title=text.match(/<title[^>]*>([^<]{1,100})<\/title>/i)?.[1]?.trim()||'';
 if(!new RegExp('^'+handle.replaceAll('.', '\\.')+"'s Story$",'i').test(title))return null;
 const profile='https://story.snapchat.com/add/@'+handle,items=[];
 const re=/<video\b[^>]*\bsrc="([^"]{10,3000})"/gi;
 let match;
 while((match=re.exec(text))&&items.length<12){
   const url=match[1].replace(/&amp;/g,'&');
   if(!/^https:\/\/cf-st\.sc-cdn\.net\/[a-zA-Z0-9/_?=&.%:-]+$/.test(url))continue;
   if(!items.some(x=>x.mediaUrl===url))items.push({
     kind:'Spotlight',mediaUrl:url,sourceUrl:profile,
     external:true,verifiedFromProvider:false
   });
 }
 return {handle,matchedHandle:true,items,source:'Storyclone public Spotlight index',
  sourceUrl:'https://o.storyclone.com/u/'+encodeURIComponent(handle)+'/'};
}


/* First-party public source discovery. No calls to a third-party viewer's
 * protected /api.php, no cookies, private account data or bot challenges.
 * TikTok may withhold the public hydration payload; fail visibly then.
 */
function parseTikTokPublicPosts(html,handle){
 const posts=[],seen=new Set(),target=handle.toLowerCase(),limit=30;
 const scripts=[...String(html).matchAll(/<script\b[^>]*\bid=["'](?:SIGI_STATE|__UNIVERSAL_DATA_FOR_REHYDRATION__|__NEXT_DATA__)["'][^>]*>([\s\S]*?)<\/script>/gi)].slice(0,4);
 let traversed=0;
 const inspect=root=>{
  const stack=[root],visited=new Set();
  while(stack.length&&traversed++<12000&&posts.length<limit){
   const node=stack.pop();
   if(!node||typeof node!=='object'||visited.has(node))continue;visited.add(node);
   if(Array.isArray(node)){for(const row of node.slice(0,220))stack.push(row);continue}
   const id=String(node.id||node.video_id||'');
   const author=String(node.author?.uniqueId||node.author?.unique_id||
     node.authorInfo?.user?.uniqueId||node.authorInfo?.uniqueId||
     node.authorUniqueId||'').replace(/^@/,'');
   if(/^\d{12,25}$/.test(id)&&author.toLowerCase()===target&&!seen.has(id)){
    seen.add(id);
    const title=String(node.desc||node.title||'').slice(0,480);
    const cover=String(node.video?.cover||node.video?.dynamicCover||node.cover||'');
    let coverImageUrl='';
    try{const u=new URL(cover);if(u.protocol==='https:'&&!u.username&&!u.password)coverImageUrl=u.href}catch{}
    posts.push({id,handle,sourceUrl:'https://www.tiktok.com/@'+handle+'/video/'+id,
      title,coverImageUrl,source:'TikTok public profile'});
   }
   for(const [k,value] of Object.entries(node)){
    if(value&&typeof value==='object'&&k!=='video'&&k!=='stats'&&k!=='music'&&k!=='challenges')stack.push(value);
   }
  }
 };
 for(const [,serialized] of scripts){
  if(serialized.length>2500000)continue;
  try{inspect(JSON.parse(serialized.replace(/&quot;/g,'"').replace(/&amp;/g,'&')))}catch{}
 }
 return posts;
}
export {parsePublicProfile,parsePublicSnapchat,parseTikTokPublicStats,parseTikTokPublicMetadata,parseCreatorEmbedStats};
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),origin=request.headers.get('Origin')||'';
 if(request.method==='OPTIONS')return answer({ok:true},204,origin,0);
 if(request.method!=='GET')return answer({error:'GET only'},405,origin,0);
 if(url.pathname==='/health')return answer({ok:true,adapter:'public-tiktok-snapshot-v5'},200,origin,120);
 const publicPosts=url.pathname.match(/^\/tiktok\/([a-zA-Z0-9._]{2,40})\/posts\/?$/);
 if(publicPosts){
  const handle=publicPosts[1],sourceUrl='https://www.tiktok.com/@'+handle;
  try{
   const response=await fetch(sourceUrl,{headers:{Accept:'text/html'},
    method:'GET',redirect:'error',cf:{cacheTtl:900,cacheEverything:true}});
   const type=String(response.headers.get('Content-Type')||'');
   if(!response.ok||!type.includes('text/html'))throw Error('Public source unavailable');
   if(Number(response.headers.get('Content-Length')||0)>3000000)throw Error('Response too large');
   const html=(await response.text()).slice(0,3000000);
   const posts=parseTikTokPublicPosts(html,handle);
   return answer({available:posts.length>0,handle,matchedHandle:posts.length>0,
    items:posts,sourceUrl,checkedAt:new Date().toISOString(),
    message:posts.length?'Public TikTok posts found for @'+handle:
     'No verifiable public video records returned by TikTok.'},200,origin,posts.length?900:300);
  }catch{return answer({available:false,handle,items:[],sourceUrl,
   message:'TikTok did not return public profile data accessible to the importer.'},200,origin,300)}
 }
 const snapMatch=url.pathname.match(/^\/snapchat\/([a-zA-Z0-9._]{2,40})\/?$/);
 if(snapMatch){
  const handle=snapMatch[1],source='https://o.storyclone.com/u/'+encodeURIComponent(handle)+'/';
  try{
   const res=await fetch(source,{method:'GET',redirect:'error',
    headers:{Accept:'text/html'},cf:{cacheTtl:900,cacheEverything:true}});
   if(!res.ok||!String(res.headers.get('Content-Type')||'').includes('text/html'))
    return answer({available:false,handle,sourceUrl:source,message:'Public Snapchat index unavailable.'},200,origin,300);
   if(Number(res.headers.get('Content-Length')||0)>2000000)throw Error('Large response');
   const parsed=parsePublicSnapchat((await res.text()).slice(0,2000000),handle);
   if(!parsed)return answer({available:false,handle,sourceUrl:source,message:'Public page username did not match.'},200,origin,300);
   return answer({available:parsed.items.length>0,...parsed,checkedAt:new Date().toISOString()},200,origin,300);
  }catch{
   return answer({available:false,handle,sourceUrl:source,message:'Public Snapchat source unavailable.'},200,origin,300);
  }
 }
 const match=url.pathname.match(/^\/tiktok\/([a-zA-Z0-9._]{2,40})\/?$/);
 if(!match)return answer({error:'Unknown public profile route'},404,origin,120);
 const handle=match[1];const key=handle.toLowerCase();
 let saved=null;
 try{const item=await env?.PROFILE_OBSERVATIONS?.get(key,'json');if(item?.available&&item.matchedHandle&&String(item.handle).toLowerCase()===key&&Number.isSafeInteger(item.followers)&&item.followers>=0&&Number.isFinite(Date.parse(item.sourceObservedAt)))saved=item;}catch{}
 const reply=async data=>{
  if(data?.available&&data.matchedHandle&&String(data.handle).toLowerCase()===key){
   try{if(data.sourceObservedAt&&env?.PROFILE_OBSERVATIONS)await env.PROFILE_OBSERVATIONS.put(key,JSON.stringify(data),{expirationTtl:2592000});}catch{}
   return answer(data,200,origin,300);
  }
  return answer(saved?{...saved,handle,isLastKnown:true}:data,200,origin,120);
 };
 if(saved&&Date.now()-Date.parse(saved.sourceObservedAt)>=0&&Date.now()-Date.parse(saved.sourceObservedAt)<21600000)return answer({...saved,handle},200,origin,300);
 const upstream='https://www.tokportal.com/tool/tiktok-profile-analytics-checker/'+encodeURIComponent(handle);
 const direct=await directPublicStats(handle);if(direct)return reply(direct);
 const embed=await creatorEmbedStats(handle);if(embed)return reply(embed);
 const rendered=await renderedCreatorStats(handle,env,ctx,request);if(rendered)return reply(rendered);
 try{
  const response=await fetch(upstream,{method:'GET',redirect:'follow',headers:{Accept:'text/html'},
   cf:{cacheTtlByStatus:{'200-299':900,'400-599':60},cacheEverything:true}});
  if(!response.ok)return reply({available:false,handle,source:upstream,message:'No publicly indexed snapshot returned.'});
  const type=response.headers.get('Content-Type')||'';
  if(!type.includes('text/html'))throw Error('Not HTML');
  const length=Number(response.headers.get('Content-Length')||0);
  if(length>3000000)throw Error('Response too large');
  const html=(await response.text()).slice(0,3000000);
  const snapshot=parsePublicProfile(html,handle);
  if(!snapshot){
   // Only expose non-sensitive parser flags; do not copy source HTML, cookies
   // or hidden provider material to BIG LWA clients.
   const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
     .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
     .replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
   return reply({available:false,handle,source:upstream,message:'No readable public counts for this profile.',
     diagnostics:{pageBytes:html.length,publicTitle:(html.match(/<title[^>]*>([^<]{1,140})<\/title>/i)?.[1]||'').slice(0,140),hasUsername:visible.toLowerCase().includes('@'+handle.toLowerCase()),
       hasMetrics:/Profile metrics/i.test(visible),hasFollowers:/Followers\s*[\d,]+/i.test(visible)}});
  }
  return reply({available:true,...snapshot,sourceUrl:upstream,checkedAt:new Date().toISOString()});
 }catch(error){
  return reply({available:false,handle,source:upstream,message:'External source unavailable.',reason:['Response too large','Not HTML'].includes(error?.message)?error.message:'Fetch blocked'});
 }
}};
