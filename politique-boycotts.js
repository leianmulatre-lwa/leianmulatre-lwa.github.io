(()=>{
 'use strict';
 const sources=[
  ['Ethical Consumer','https://www.ethicalconsumer.org/ethicalcampaigns/boycotts'],
  ['Boycott Israel','https://boycott-israel.org/boycott.html']
 ];
 // Only connect a curated record to exact directory targets. Roles are separate from campaign claims.
 const associations=[
  ['curated-17','Elon Musk','Tesla','CEO and shareholder','https://ir.tesla.com/_flysystem/s3/sec/000110465926116700/tm267596-1_def14a-gen.pdf#page=78'],
  ['curated-17','Elon Musk','Twitter / X','Acquired Twitter in 2022','https://www.sec.gov/files/litigation/complaints/2025/comp26219.pdf#page=3'],
  ['curated-18','Jeff Bezos','Amazon','Founder','https://ir.aboutamazon.com/officers-and-directors/person-details/']
 ];
 const normalize=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  if(tag==='button')el.type='button';
  return el;
 }
 function link(label,url){
  const a=node('a',label+' ↗');
  if(/^https:\/\//.test(url)){a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
  return a;
 }
 let pending;
 function directory(){
  if(!pending)pending=fetch('/politique-campaigns.json',{cache:'no-cache'}).then(async r=>{
   if(!r.ok)throw Error();
   const lists=await r.json();
   if(!sources.every((_,i)=>lists[i]?.rows?.length))throw Error();
   return lists.flatMap(({checked,rows},source)=>rows.map(row=>{
    const person=associations.find(a=>a[2]===row.name);
    const keywords=normalize([row.name,row.category,row.company,row.organizer,row.country,row.alternative,person?.[1],row.company==='Amazon Web Services, Inc.'?'AWS':''].join(' '));
    return {...row,checked,source,person,keywords};
   })).sort((a,b)=>a.name.localeCompare(b.name));
  }).catch(e=>{pending=null;throw e});
  return pending;
 }
 function mark(row){
  if(!/^[a-z0-9][a-z0-9.-]*\.(png|jpg)$/i.test(row.logo))return null;
  const img=node('img',null,'bc-logo');
  img.alt='';img.loading='lazy';img.decoding='async';
  img.onerror=()=>img.remove();
  img.src='/assets/boycotts/'+row.logo;
  return img;
 }
 function card(row){
  const [name,url]=sources[row.source], el=node('article',null,'bc-card');
  const title=node('div',null,'bc-title'),logo=mark(row);
  if(logo)title.append(logo);
  title.append(node('h3',row.name));
  el.append(node('small',row.category),title);
  if(row.organizer){
   el.append(node('p',row.organizer+(row.started?' · Since '+row.started:'')));
   if(row.company&&row.company!==row.name)el.append(node('p',row.company));
   if(row.organizer==='StopToxicTwitter')el.append(node('p','This campaign asks advertisers to pause spending on X.'));
   if(row.link)el.append(link('Campaign',row.link));
  }else{
   el.append(node('p',[row.country,'Source impact rating · '+row.impact].filter(Boolean).join(' · ')));
   if(row.alternative)el.append(node('p','Suggested by Boycott Israel · '+row.alternative));
  }
  if(row.person)el.append(link(row.person[1]+' · '+row.person[3],row.person[4]));
  el.append(link(name+' · '+row.checked,url+(row.anchor?'#'+encodeURIComponent(row.anchor):'')));
  return el;
 }
 function mount(container){
  if(container.querySelector('#politiqueBoycotts'))return;
  const panel=node('section');panel.id='politiqueBoycotts';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-label','Boycotts');
  container.querySelector('.politique-section-tabs').after(panel);
  const intro=node('div',null,'bc-intro');
  intro.append(node('h2','Boycotts'),node('p','Find a company, app or campaign. Each directory sets its own criteria and ratings. Dates show when we checked each list.'));
  sources.forEach(([name,url])=>intro.append(link(name,url)));
  const filters=node('div',null,'bc-filters'),search=node('input'),reset=node('button','Clear filters');
  search.type='search';search.placeholder='Search companies, people or organizers';search.setAttribute('aria-label',search.placeholder);
  function select(label){
   const el=node('select');el.setAttribute('aria-label',label);el.add(new Option(label,''));return el;
  }
  const source=select('All sources'),category=select('All issues and sectors');
  sources.forEach(([name],i)=>source.add(new Option(name,String(i))));
  filters.append(search,source,category,reset);
  const count=node('p','Loading campaigns…'),grid=node('div',null,'bc-grid'),more=node('button','Show more');
  count.setAttribute('role','status');more.hidden=true;
  panel.append(intro,filters,count,grid,more);
  let rows=[],target='';
  function render(){
   if(!rows.length)return;
   const q=normalize(search.value);
   const matches=rows.filter(r=>(target?r.name===target:r.keywords.includes(q))&&(!category.value||category.value===r.category)&&(!source.value||source.value===String(r.source)));
   count.textContent=matches.length?matches.length+' campaign'+(matches.length===1?'':'s'):'No matching campaigns. Try another name or clear the filters.';
   grid.replaceChildren();
   function append(){
    const start=grid.childElementCount;
    matches.slice(start,start+18).forEach(row=>grid.append(card(row)));
    more.hidden=grid.childElementCount>=matches.length;
   }
   more.onclick=append;append();
  }
  function filter(name){
   target=name;search.value=name;source.value=category.value='';render();search.focus({preventScroll:true});
  }
  panel.addEventListener('campaign-target',event=>filter(event.detail));
  search.oninput=()=>{target='';render()};source.onchange=category.onchange=render;reset.onclick=()=>filter('');
  async function load(){
   count.textContent='Loading campaigns…';
   try{
    rows=await directory();
    [...new Set(rows.map(r=>r.category))].sort().forEach(c=>category.add(new Option(c,c)));
    render();
   }catch{
    count.textContent='Campaigns could not load. You can still visit either directory above. ';
    const retry=node('button','Retry');retry.onclick=load;count.append(retry);
   }
  }
  load();
 }
 async function decorate(container){
  const posters=new Set(associations.map(([id])=>container.querySelector('[data-politc-delete="'+id+'"]')?.closest('.politc-poster.is-record')));
  posters.delete(undefined);posters.delete(null);
  if(!posters.size)return;
  let rows;
  try{rows=await directory()}catch{return}
  for(const poster of posters){
   const details=poster.querySelector(':scope > details.politc-poster-context');
   if(!container.contains(poster)||!details||details.querySelector('.bc-related'))continue;
   const id=poster.querySelector('[data-politc-delete]').dataset.politcDelete;
   const person=poster.querySelector(':scope > strong')?.textContent.trim();
   const badges=node('div',null,'bc-badges'),box=node('section',null,'bc-related');
   badges.append(node('span','Boycotts'));
   box.append(node('h4','Boycott campaigns'));
   for(const [record,label,name,role,url] of associations){
    if(record!==id||person!==label)continue;
    const campaigns=rows.filter(r=>r.name===name),n=campaigns.length;
    if(!n)continue;
    const open=()=>{
     container.querySelector('.politique-section-tabs [data-politique-section="boycotts"]')?.click();
     const panel=container.querySelector('#politiqueBoycotts');
     panel?.dispatchEvent(new CustomEvent('campaign-target',{detail:name}));
     panel?.scrollIntoView({block:'start'});
    };
    const badge=node('button'),logo=mark(campaigns[0]);
    badge.onclick=open;
    if(logo)badge.append(logo);
    badge.append(document.createTextNode(name));
    badge.setAttribute('aria-label','View boycott campaigns for '+name);
    badges.append(badge);
    const button=node('button',name+' · '+n+' campaign'+(n===1?'':'s')+' →');
    button.onclick=open;
    box.append(button,link(role,url));
   }
   if(badges.childElementCount>1){
    details.before(badges);
    details.querySelector('summary').after(box);
   }
  }
 }
 window.BigLWABoycotts={mount,decorate};
 // Also handle a late script load or retry after a directory request failed.
 const current=document.querySelector('#moduleWorkspace[data-module-key="politc"] #moduleWorkspaceBody');
 if(current)decorate(current);
 document.addEventListener('toggle',event=>{
  if(event.target.open&&event.target.matches?.('.politc-poster.is-record > details.politc-poster-context')&&!event.target.querySelector('.bc-related')){
   const container=event.target.closest('#moduleWorkspaceBody');
   if(container)decorate(container);
  }
 },true);
})();
