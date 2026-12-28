(()=>{
'use strict';
if(window.__biglwaPolitcLiveNews20261228)return;
window.__biglwaPolitcLiveNews20261228=true;
const dataUrl='/assets/discovery/ground-news-latest.json';
let cached=null,loading=null;
const safeUrl=value=>{try{const url=new URL(String(value||''),location.origin);return (url.protocol==='https:'&&url.origin!==location.origin)||(url.origin===location.origin&&url.pathname.startsWith('/'))?url.href:''}catch{return ''}};
const text=(value,max=1400)=>String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const el=(tag,cls,copy)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(copy)node.textContent=copy;return node};
async function load(force=false){
 if(cached&&!force)return cached;
 if(loading&&!force)return loading;
 loading=(async()=>{
  const response=await fetch(dataUrl+(force?'?refresh='+Date.now():''),{cache:force?'no-store':'default',credentials:'omit'});
  if(!response.ok)throw Error('News feed unavailable');
  const data=await response.json();cached=data&&typeof data==='object'?data:{editorial:[],stories:[]};return cached;
 })().finally(()=>{loading=null});
 return loading;
}
function dateLabel(value){
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
 return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(date);
}
function listOfStories(data){
 const editorial=Array.isArray(data?.editorial)?data.editorial:[];
 const live=Array.isArray(data?.stories)?data.stories:[];
 const seen=new Set(),rows=[];
 for(const row of [...editorial,...live]){
  const key=text(row.id||row.title,200).toLowerCase();if(!key||seen.has(key))continue;seen.add(key);
  const editorialSource=editorial.includes(row),stamp=new Date(row.updatedAt||row.publishedAt||row.scrapedAt||0).getTime();
  const breaking=editorialSource&&Number.isFinite(stamp)&&Date.now()-stamp>=0&&Date.now()-stamp<72*60*60*1000;
  rows.push({...row,_editorial:editorialSource,_breaking:breaking});
 }
 rows.sort((a,b)=>Number(b._breaking)-Number(a._breaking)||new Date(b.updatedAt||b.publishedAt||b.scrapedAt||0)-new Date(a.updatedAt||a.publishedAt||a.scrapedAt||0));
 return rows.slice(0,12);
}
function coverage(row){
 const values=[row.leftPercent,row.centerPercent,row.rightPercent];
 if(!values.every(v=>Number.isFinite(Number(v))))return null;
 const sum=values.reduce((a,b)=>a+Number(b),0);if(sum<=0||sum>115)return null;
 return values.map(v=>Math.max(0,Math.min(100,Number(v))));
}
function makeStoryCard(row){
 const card=el('article','politc-news-story');
 if(row._breaking)card.classList.add('is-breaking');
 card.append(el('div','politc-news-kicker',row._breaking?'BREAKING · SOURCE ROUNDUP':row._editorial?'EDITORIAL SOURCE ROUNDUP':'GROUND NEWS · COVERAGE CLUSTER'));
 card.append(el('h4','',text(row.title,230)));
 card.append(el('p','politc-news-summary',text(row.summary||row.coverageProfile||'Open the source links for current reporting.',1200)));
 const imageUrl=safeUrl(row.imageUrl);
 if(imageUrl){const image=el('img','politc-news-image');image.src=imageUrl;image.alt=text(row.title,180);image.loading='lazy';image.decoding='async';card.append(image);if(row.imageAttribution)card.append(el('small','politc-news-date',text(row.imageAttribution,160)))}
 if(row.isBlindspot&&row.blindspotFor)card.append(el('small','politc-news-blindspot','Ground News Blindspot · '+text(row.blindspotFor,35)+' coverage'));
 const date=text(row.updatedAt||row.publishedAt||row.scrapedAt,80);
 if(date)card.append(el('small','politc-news-date',(row.updatedAt?'Updated ':'Published ')+dateLabel(date)));
 const split=coverage(row);
 if(split){
  const wrap=el('div','politc-coverage'),bar=el('div','politc-coverage-bar');
  for(const [name,value] of [['Left',split[0]],['Center',split[1]],['Right',split[2]]]){
   const part=el('span','politc-coverage-'+name.toLowerCase());part.style.width=value+'%';part.title=name+' · '+Math.round(value)+'%';bar.append(part);
  }
  const counts=[row.leftSourceCount,row.centerSourceCount,row.rightSourceCount].map(v=>Number.isFinite(Number(v))?Number(v):null);
  let legend='Ground News coverage split · Left '+Math.round(split[0])+'% · Center '+Math.round(split[1])+'% · Right '+Math.round(split[2])+'%';
  if(counts.every(v=>v!==null))legend+=' · '+counts.join(' / ')+' rated sources';
  wrap.append(bar,el('small','',legend),el('small','politc-news-disclaimer','Coverage labels describe Ground News ratings, not factual accuracy or source quality.'));
  if(row.coverageProfile)wrap.append(el('small','politc-news-disclaimer',text(row.coverageProfile,180)));
  card.append(wrap);
 }
 const distribution=[];
 for(const [label,values] of [['Factuality',row.factualityDistribution],['Ownership',row.ownershipDistribution]]){
  if(values&&typeof values==='object'){
   const parts=Object.entries(values).filter(([,v])=>Number(v)>0).map(([k,v])=>k.replace(/([A-Z])/g,' $1')+' '+Number(v)).slice(0,5);
   if(parts.length)distribution.push(label+': '+parts.join(' · '));
  }
 }
 if(distribution.length)card.append(el('small','politc-news-disclaimer',distribution.join('  |  ')));
 const tags=[...(Array.isArray(row.interests)?row.interests:[]),...(Array.isArray(row.places)?row.places:[])].map(v=>text(v,60)).filter(Boolean).slice(0,7);
 if(tags.length)card.append(el('small','politc-news-disclaimer',tags.join(' · ')));
 const actions=el('div','politc-news-actions'),primary=safeUrl(row.storyUrl||row.url);
 if(primary){const a=el('a','politc-news-link','Open coverage cluster ↗');a.href=primary;a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}
 const sources=Array.isArray(row.sources)?row.sources.slice(0,8):[];
 for(const source of sources){
  const url=safeUrl(source.url||source.articleUrl||source.link);if(!url)continue;
  const outlet=text(source.outlet||source.source||source.name||'Source',50);
  const label=[outlet,source.bias,source.factuality].filter(Boolean).join(' · ');
  const a=el('a','politc-news-source',label+' ↗');
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.title=text(source.title||row.title,180);actions.append(a);
 }
 if(actions.childElementCount)card.append(actions);
 if(row._editorial)card.append(el('small','politc-news-disclaimer','BIG LWA source roundup. Statements from governments remain attributed; this page does not independently verify claims.'));
 return card;
}
function createGovMap(){
 const section=el('section','politc-gov-map'),head=el('div','politc-gov-map-heading');
 head.append(el('div','politc-news-kicker','HOW TO FOLLOW PUBLIC POWER'),el('h3','','Government information map'),el('p','','Start with the institution that creates, carries out, reviews or publishes the action. These are navigation routes, not endorsements.'));
 const grid=el('div','politc-gov-branches');
 const branches=[
  {title:'Executive',copy:'President, departments and agencies',links:[['White House','https://www.whitehouse.gov/'],['USA.gov agencies','https://www.usa.gov/agency-index']]},
  {title:'Legislative',copy:'Congress, bills, hearings and oversight',links:[['Congress.gov','https://www.congress.gov/'],['Committee hearings','https://www.congress.gov/committees']]},
  {title:'Judicial',copy:'Courts, opinions and case records',links:[['Supreme Court','https://www.supremecourt.gov/'],['Federal courts','https://www.uscourts.gov/']]},
  {title:'Public records',copy:'Published rules, reports and documents',links:[['GovInfo','https://www.govinfo.gov/'],['Federal Register','https://www.federalregister.gov/']]}
 ];
 for(const branch of branches){
  const item=el('article','politc-gov-branch');item.append(el('h4','',branch.title),el('p','',branch.copy));
  const links=el('div','politc-gov-links');
  for(const [label,url] of branch.links){const a=el('a','',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}
  item.append(links);grid.append(item);
 }
 const footer=el('div','politc-gov-map-footer'),columbia=el('a','','Columbia Journalism School · GovInfo 101 ↗');
 columbia.href='https://blogs.library.columbia.edu/journalism/2014/02/govinfo101/';columbia.target='_blank';columbia.rel='noopener noreferrer';
 footer.append(columbia,el('small','','An original BIG LWA navigation guide. It does not reproduce the referenced print map.'));
 section.append(head,grid,footer);return section;
}
function renderDesk(board){
 if(board.querySelector('.politc-news-desk'))return;
 const desk=el('section','politc-news-desk');desk.setAttribute('aria-label','Breaking news and coverage');
 const head=el('header','politc-news-head'),intro=el('div','');
 intro.append(el('div','politc-news-kicker','POLITQUE · NEWS DESK'),el('h2','','Breaking news & coverage'),el('p','','Follow developing stories, compare what outlets are reporting, and trace decisions back to the public record.'));
 const status=el('p','politc-news-status','Loading source-linked reporting…');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const refresh=el('button','politc-news-refresh','Refresh news ↻');refresh.type='button';
 head.append(intro,status,refresh);
 const cards=el('div','politc-news-grid'),gov=createGovMap();desk.append(head,cards,gov);
 const anchor=board.querySelector('.politc-grid');if(anchor)board.insertBefore(desk,anchor);else board.prepend(desk);
 async function draw(force=false){
  status.textContent='Checking the latest source-linked coverage…';refresh.disabled=true;
  try{
   const data=await load(force),rows=listOfStories(data);cards.replaceChildren();
   rows.forEach(row=>cards.append(makeStoryCard(row)));
   if(!rows.length)cards.append(el('p','politc-news-status','No story clusters are available yet. Check the linked reporting desks below.'));
   const time=data.generatedAt?dateLabel(data.generatedAt):'';
   status.textContent=(data.status==='live'?'Ground News snapshot':'Editorial fallback · Apify connection pending')+(time?' · refreshed '+time:'');
   updateStudioThumbnail(data);
  }catch{
   cards.replaceChildren(el('p','politc-news-status','The news snapshot could not be refreshed. Use the public reporting links and try again.'));
   status.textContent='News snapshot unavailable · source links remain available below.';
  }finally{refresh.disabled=false}
 }
 refresh.addEventListener('click',()=>draw(true));void draw();
}
function updateStudioThumbnail(data){
 const card=document.querySelector('#studioApp .masonry #politc, #studioApp .masonry [data-widget-id="politc"], #studioApp .masonry [data-widget-id="politique"], #studioApp .masonry [data-widget-label="Politque"], #studioApp .masonry [data-widget-label="Politique"]');
 if(!card)return;
 const rows=listOfStories(data),row=rows.find(item=>item._breaking)||rows[0];if(!row)return;
 const link=el('a','politc-breaking-thumbnail');
 link.href='#politc';link.setAttribute('aria-label','Open Politque: '+text(row.title,180));
 const fresh=Boolean(row._breaking);
 link.append(el('span','politc-breaking-thumbnail-label',fresh?'BREAKING · NEWS DESK':'NEWS DESK · LATEST'));
 link.append(el('strong','',text(row.title,110)));
 link.append(el('small','','Source-linked · '+dateLabel(row.updatedAt||row.publishedAt||row.scrapedAt)));
 link.addEventListener('click',event=>{
  event.preventDefault();
  const route=document.querySelector('#studioApp [data-open="politc"],#studioApp [data-widget-route="politc"],#studioApp [data-sidebar-route="politc"],#studioApp [data-open="politique"]');
  if(route)route.click();else{location.hash='politc';window.__biglwaOpenSearchRoute?.('politc')}
 });
 const previous=card.querySelector('.politc-breaking-thumbnail');
 if(previous)previous.replaceWith(link);
 else{
  const anchor=card.querySelector('.sub')||card.querySelector('.card-body')||card;
  anchor.insertAdjacentElement('afterend',link);
 }
}
function refresh(){
 const workspace=document.querySelector('#studioApp #moduleWorkspace[data-module-key="politc"]');
 const body=workspace?.querySelector('#moduleWorkspaceBody'),board=body?.querySelector('.politc-board');
 if(board)renderDesk(board);
 load().then(updateStudioThumbnail).catch(()=>{});
}
const observer=new MutationObserver(refresh);
function boot(){
 const root=document.querySelector('#studioApp')||document.body;
 observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-module-key','hidden']});
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();