/* BIG LWA · Politic research desk.
   Real in-place Wikimedia discovery and source-index navigation.
   WikiLeaks provides a directory, NOT an invented public CORS document API.
   Never inject third-party HTML into Studio. */
(() => {
 'use strict';
 const SOURCES=Object.freeze({
  wikipedia:{label:'Wikipedia',host:'en.wikipedia.org',description:'Community-edited encyclopedia; cross-check contested claims.'},
  wikisource:{label:'Wikisource',host:'en.wikisource.org',description:'Freely available original texts and historical documents.'},
  wikinews:{label:'Wikinews',host:'en.wikinews.org',description:'Community-authored news archive, not a live official wire.'}
 });
 const LEAKS=[
  {name:'WikiLeaks archive search',description:'Official advanced search and collection filters.',url:'https://wikileaks.org/search/advanced'},
  {name:'Diplomatic cables',description:'Published diplomatic correspondence; context and authenticity vary.',url:'https://wikileaks.org/plusd/'},
  {name:'Guantánamo Files',description:'Historic detention-related records; allegations need independent corroboration.',url:'https://wikileaks.org/gitmo/'},
  {name:'WikiLeaks publications',description:'Catalog of published collections, not an endorsement of claims.',url:'https://wikileaks.org/'}
 ];
 const ACCOUNTABILITY=[
  {name:'Who Funded Genocide · U.S. political money',description:'Searchable FEC-derived committees, members, spending and roll calls. The author is a third-party compiler; verify the filing and year.',url:'https://www.whofundedgenocide.com/'},
  {name:'Methodology, corrections and limitations',description:'Includes aggregation, amendments, source records, exclusions and privacy safeguards. A contribution alone does not prove beliefs, intent or culpability.',url:'https://www.whofundedgenocide.com/methodology.html'},
  {name:'Global funding and lobbying records',description:'Separate jurisdictions, evidence tiers and currencies. Do not combine unrelated years or currencies.',url:'https://followthemoney.archivegenocide.com/global/'},
  {name:'Federal Election Commission · original records',description:'Primary filings and transaction IDs are authoritative over third-party summaries.',url:'https://www.fec.gov/data/'}
 ];
 const OFFICIAL=[
  {name:'U.S. National Archives',description:'Federal records and archival catalogs',url:'https://www.archives.gov/research'},
  {name:'Congress.gov',description:'Bill text, sponsors, actions, and legislative records',url:'https://www.congress.gov/'},
  {name:'GovInfo',description:'Official federal publications and documents',url:'https://www.govinfo.gov/'},
  {name:'UN Digital Library',description:'UN documents, reports and voting records',url:'https://digitallibrary.un.org/'}
 ];
 const make=(tag,className,content)=>{
  const e=document.createElement(tag);
  if(className)e.className=className;
  if(content!==undefined)e.textContent=String(content);return e;
 };
 const sourceUrl=(host,title)=>'https://'+host+'/wiki/'+encodeURIComponent(String(title).replaceAll(' ','_'));
 const api=(host,params)=>{
  const u=new URL('https://'+host+'/w/api.php');
  Object.entries({action:'query',format:'json',origin:'*',...params}).forEach(([k,v])=>u.searchParams.set(k,String(v)));
  return u.href;
 };
 const getJSON=async(url,timeout=9500)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response.ok)throw Error('Source returned HTTP '+response.status);
   return await response.json();
  }finally{clearTimeout(timer);}
 };
 const stripMarkup=raw=>String(raw||'').slice(0,3000)
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ')
  .replace(/&amp;/gi,'&').replace(/&quot;/gi,'"')
  .replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
  .replace(/\s+/g,' ').trim().slice(0,390);
 function sourceLink(title,url){
  const a=make('a','politc-research-link',title+' ↗');a.href=url;a.target='_blank';
  a.rel='noopener noreferrer';return a;
 }
 let generation=0;
 const LEGAL=[
  {name:'Lawbrary · CourtListener',description:'Search U.S. court opinions and federal dockets.',url:'https://www.courtlistener.com/'},
  {name:'Legal Information Institute',description:'U.S. Constitution, statutes, regulations and legal explanations.',url:'https://www.law.cornell.edu/'},
  {name:'U.S. Supreme Court opinions',description:'Original opinions, orders and case materials.',url:'https://www.supremecourt.gov/opinions/opinions.aspx'},
  {name:'Congress.gov',description:'Federal bills, statutes and legislative history.',url:'https://www.congress.gov/'},
  {name:'Electronic Code of Federal Regulations',description:'Current federal regulations.',url:'https://www.ecfr.gov/'},
  {name:'GovInfo',description:'Official federal legal and government publications.',url:'https://www.govinfo.gov/'},
  {name:'Legal Services Corporation',description:'Find civil legal aid and local resources.',url:'https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help'}
 ];
 const quotes=[
  {text:'If there is no struggle, there is no progress.',author:'Frederick Douglass',work:'West India Emancipation speech, 1857',url:'https://home.nps.gov/frdo/learn/historyculture/thoughts-for-all-time.htm'},
  {text:'The problem of the Twentieth Century is the problem of the color-line.',author:'W. E. B. Du Bois',work:'The Souls of Black Folk, 1903',url:'https://avalon.law.yale.edu/20th_century/dubois_01.asp'},
  {text:'It is time to separate unchangeable morals from local manners.',author:'Mary Wollstonecraft',work:'A Vindication of the Rights of Woman, 1792',url:'https://www.gutenberg.org/cache/epub/3420/pg3420.html'}
 ];
 // Only the Stocks tab contacts the chart provider. Its script has no access to Studio's origin.
 function stockDesk(container,nav){
  const desk=make('section','politique-stocks');desk.id='politiqueStocks';
  desk.setAttribute('role','tabpanel');desk.setAttribute('aria-label','Stocks');
  const form=make('form','market-search'),ticker=make('input',''),submit=make('button','','View chart');
  ticker.setAttribute('aria-label','Ticker or exchange and ticker');ticker.placeholder='Ticker, e.g. NASDAQ:AMZN';
  ticker.required=true;ticker.maxLength=35;ticker.autocomplete='off';ticker.spellcheck=false;
  const picks=make('div','market-picks'),chart=make('div','market-frame'),note=make('p','market-status');
  note.setAttribute('role','status');
  const link=make('a','','Open chart on TradingView ↗');link.target='_blank';link.rel='noopener noreferrer';
  const info=make('p','','TradingView updates the chart while it’s open. Stock prices may be delayed. Check the latest bar time in the chart. Use the camera in the chart toolbar to take a snapshot.');
  form.append(ticker,submit);desk.append(make('h2','','Stocks'),form,picks,info,chart,note,link);nav.after(desk);
  const presets=[['S&P 500 ETF','AMEX:SPY'],['Amazon','NASDAQ:AMZN'],['Tesla','NASDAQ:TSLA'],['Meta','NASDAQ:META'],['Apple','NASDAQ:AAPL'],['Microsoft','NASDAQ:MSFT']];
  function show(value){
   const symbol=value.trim().toUpperCase();
   if(!/^(?:[A-Z0-9_]{1,15}:)?[A-Z0-9][A-Z0-9._-]{0,18}$/.test(symbol)){
    note.textContent='Enter a ticker such as AAPL or NASDAQ:AAPL.';ticker.focus();return;
   }
   container.dataset.stockSymbol=symbol;ticker.value=symbol;
   picks.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.symbol===symbol)));
   link.href='https://www.tradingview.com/chart/?symbol='+encodeURIComponent(symbol);
   const frame=make('iframe','');frame.title=symbol+' stock chart';frame.referrerPolicy='no-referrer';
   frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads');
   frame.setAttribute('allow','fullscreen');
   const config={symbol,interval:'15',timezone:'Etc/UTC',theme:'dark',style:'1',locale:'en',autosize:true,allow_symbol_change:false,save_image:true,hide_side_toolbar:true,hide_top_toolbar:false};
   // Use the chart provider's cross-origin iframe directly. Keep provider code outside Studio.
   const url=new URL('https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=en');
   url.hash=encodeURIComponent(JSON.stringify({...config,width:'100%',height:'100%',utm_source:'biglwa.com',utm_medium:'widget',utm_campaign:'advanced-chart','page-uri':'https://biglwa.com/studio?panel=politc'}));
   frame.src=url.href;
   chart.replaceChildren(frame);
   note.textContent=symbol+' · 15-minute bars · UTC · Chart requested at '+new Date().toISOString().slice(11,19)+' UTC';
  }
  for(const [name,symbol] of presets){
   const b=make('button','',name);b.type='button';b.dataset.symbol=symbol;b.onclick=()=>show(symbol);picks.append(b);
  }
  form.onsubmit=e=>{e.preventDefault();show(ticker.value)};
  show(container.dataset.stockSymbol||presets[0][1]);
 }
 function politiqueTabs(container,desk){
  const heading=container.querySelector('.module-heading');
  if(!heading)return;
  let rail=container.querySelector('.politique-section-rail');
  if(!rail){rail=make('div','politique-section-rail');heading.after(rail);}
  const tabTargets={politique:'politc-board',werk:'politcWerk',reading:'politcResearchDesk',boycotts:'politiqueBoycotts',stocks:'politiqueStocks'};
  let nav=container.querySelector('.politique-section-tabs');
  if(!nav){
   nav=make('nav','politique-section-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Politique sections');
   for(const [key,label] of [['politique','Politique'],['werk','Werk'],['reading','Reading Room'],['boycotts','Boycotts'],['stocks','Stocks']]){
    const b=make('button','',label);b.type='button';b.id='politcTab'+key[0].toUpperCase()+key.slice(1);
    b.dataset.politiqueSection=key;b.setAttribute('role','tab');b.setAttribute('aria-controls',tabTargets[key]);
    b.onclick=()=>select(key);nav.append(b);
   }
   heading.after(nav);
  }
  rail.append(nav);
  const sectionKey='biglwaPolitiqueSectionV1:'+encodeURIComponent(String(window.__biglwaIdentity?.uid||'guest'));
  const select=key=>{
   const allowed=['politique','werk','reading','boycotts','stocks'];
   const next=allowed.includes(key)?key:'politique';
   container.dataset.politiqueSection=next;
   try{localStorage.setItem(sectionKey,next)}catch{}
   const stocks=container.querySelector('#politiqueStocks');
   if(next==='stocks'){if(!stocks)stockDesk(container,nav)}else stocks?.remove();
   if(next==='boycotts')window.BigLWABoycotts?.mount(container);
   if(next==='werk')window.BigLWAPolitcWerk?.mount();
   if(next==='reading'){
    if(desk.parentElement!==container)container.insertBefore(desk,container.querySelector('.politc-board'));
    const fold=desk.querySelector('details');if(fold)fold.open=true;
   }
   nav.querySelectorAll('button').forEach(b=>{
    const selected=b.dataset.politiqueSection===next;
    b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
   });
   const panels={
    politique:container.querySelector('.politc-board'),
    werk:container.querySelector('#politcWerk'),
    reading:container.querySelector('#politcResearchDesk'),
    boycotts:container.querySelector('#politiqueBoycotts'),
    stocks:container.querySelector('#politiqueStocks')
   };
   const panel=panels[next];
   if(panel){
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby','politcTab'+next[0].toUpperCase()+next.slice(1));
   }
   const stockPanel=container.querySelector('#politiqueStocks');
   if(stockPanel){stockPanel.setAttribute('role','tabpanel');stockPanel.setAttribute('aria-labelledby','politcTabStocks')}
   const boycottPanel=container.querySelector('#politiqueBoycotts');
   if(boycottPanel){boycottPanel.setAttribute('role','tabpanel');boycottPanel.setAttribute('aria-labelledby','politcTabBoycotts')}
  };
  nav.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const buttons=[...nav.querySelectorAll('button')],i=buttons.indexOf(event.target);if(i<0)return;
   event.preventDefault();
   const j=event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
   buttons[j].click();buttons[j].focus();
  });
  let initial=container.dataset.politiqueSection||'';
  if(!initial)try{initial=localStorage.getItem(sectionKey)||'politique'}catch{initial='politique'}
  select(initial);
  let quoteCard=container.querySelector('.politique-daily-quote');
  if(!quoteCard){
   const q=make('aside','politique-daily-quote');q.setAttribute('aria-label','Daily quote');
   const d=new Date(),day=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000),item=quotes[day%quotes.length];
   const label=make('span','politique-quote-kicker','Daily quote');
   const quote=make('blockquote','politique-quote-text','“'+item.text+'”');quote.setAttribute('cite',item.url);
   const cite=make('a','politique-quote-citation','— '+item.author+' · '+item.work+' ↗');
   cite.href=item.url;cite.target='_blank';cite.rel='noopener noreferrer';
   cite.setAttribute('aria-label','Read source: '+item.author+', '+item.work);
   q.append(label,quote,cite);quoteCard=q;
  }
  rail.insertBefore(quoteCard,nav);
 }

 function mount(){
  const container=document.querySelector('#moduleWorkspace[data-module-key="politc"] #moduleWorkspaceBody,#moduleWorkspace[data-module-key="library"] #moduleWorkspaceBody');
  if(!container)return;const existing=container.querySelector('#politcResearchDesk');if(existing){window.BigLWAPolitcWerk?.mountReadingArchive(existing);return existing;}
  const desk=make('section','politc-research-desk');
  desk.id='politcResearchDesk';
  const inLibrary=!!container.closest('[data-module-key="library"]');
  desk.setAttribute('aria-label',inLibrary?'Reading Room and Lawbrary':'Politic research desk');
  const intro=make('div','politc-research-head');
  intro.append(make('div','politc-research-kicker',inLibrary?'LIBRARY · LAWBRARY · OPEN ARCHIVES':'POLITIC · OPEN ARCHIVES'),
   make('h2','', 'The Reading Room'),
   make('p','','Search, examine, and compare source material without leaving BIG LWA. Claims are not facts merely because they appear in an archive.'));
  const form=make('form','politc-research-form');
  const label=make('label','', 'Search the record');
  const input=make('input');input.type='search';input.name='q';input.maxLength=150;
  input.required=true;input.autocomplete='off';input.placeholder='A policy, person, movement, law, historical event…';
  label.append(input);
  const picker=make('label','', 'Collection');
  const select=make('select');select.name='provider';
  [
   ['wikipedia','Encyclopedia · Wikipedia'],
   ['wikisource','Primary texts · Wikisource'],
   ['wikinews','News archive · Wikinews'],
   ['wikileaks','Leaked archives · WikiLeaks index'],
   ['archivegenocide','ArchiveGenocide · record search (text only)'],
   ['whofundedgenocide','WhoFundedGenocide · funding datasets'],
   ['lawbrary','Lawbrary · legal research'],
   ['official','Official source directory']
  ].forEach(([value,labelText])=>{const o=make('option','',labelText);o.value=value;select.append(o);});
  picker.append(select);
  const submit=make('button','politc-research-search','Research here');submit.type='submit';
  form.append(label,picker,submit);
  const state=make('p','politc-research-status','Use Wikipedia or Wikisource to read source excerpts here. Other archives have clearly labeled source links.');
  state.setAttribute('role','status');
  const results=make('div','politc-research-results');
  results.id='politcResearchResults';
  const viewer=make('article','politc-research-reader');
  viewer.hidden=true;viewer.setAttribute('aria-label','Selected source reader');
  // Keep the archive in the top row like the completed Election Desk
  // and Results explorer; open to reveal the full working search and reader.
  const fold=make('details','politc-research-fold');
  const foldSummary=make('summary','politc-research-fold-summary');
  const foldButton=make('span','politc-research-fold-open','Explore archives ▾');
  foldSummary.append(intro,foldButton);
  const foldBody=make('div','politc-research-fold-body');
  foldBody.append(form,state,results,viewer);
  fold.append(foldSummary,foldBody);
  desk.append(fold);
  window.BigLWAPolitcWerk?.mountReadingArchive(desk);
  if(inLibrary){
   fold.open=true;desk.classList.add('reading-unified');
   select.prepend(new Option('Books · Open Library','book'),new Option('Movies · Wikidata','movie'),new Option('ARCHIVE.pdf · fashion & design','archivepdf'));
   select.value='book';input.placeholder='Search by title, author or subject';input.required=true;
   label.firstChild.textContent='Reading Room';submit.textContent='Search';
   intro.querySelector('h2').textContent='Reading Room';
  }
  const first=container.querySelector('.politc-board');
  if(first)container.insertBefore(desk,first);
  else if(inLibrary&&container.querySelector('.module-heading'))container.querySelector('.module-heading').after(desk);
  else container.insertBefore(desk,container.firstChild?.nextSibling||null);
  const display=(message)=>{state.textContent=message;};
  const resetReader=()=>{viewer.replaceChildren();viewer.hidden=true;};
  const cards=(rows,host)=>{
   results.replaceChildren();
   const list=make('div','politc-research-list');
   rows.forEach((entry,index)=>{
    const article=make('article','politc-research-item');
    const title=make('h3','',entry.title||'Untitled');
    const excerpt=make('p','',stripMarkup(entry.snippet));
    const actions=make('div','politc-research-actions');
    const read=make('button','', 'Read excerpt');read.type='button';
    read.addEventListener('click',()=>readRecord(host,entry.title,index));
    actions.append(read,sourceLink('Original '+SOURCES[select.value]?.label,sourceUrl(host,entry.title)));
    article.append(title,excerpt,actions);list.append(article);
   });
   results.append(list);
  };
  async function readRecord(host,title){
   const localGen=++generation;
   resetReader();viewer.hidden=false;
   viewer.append(make('p','','Reading source…'));
   display('Loading a source excerpt with attribution…');
   try{
    const data=await getJSON(api(host,{
     prop:'extracts|info',inprop:'url',explaintext:1,exchars:3800,
     titles:title,redirects:1
    }));
    if(localGen!==generation)return;
    const item=Object.values(data?.query?.pages||{})[0];
    const extract=String(item?.extract||'').trim().slice(0,3800);
    viewer.replaceChildren();
    viewer.append(make('span','politc-research-kicker',SOURCES[select.value]?.label+' · community-maintained source'),
     make('h3','',String(item?.title||title)),
     make('p','politc-research-excerpt',extract||'An extract is unavailable in this collection. Use Original source to inspect this record.'));
    const link=sourceLink('Original article, history, editors and licensing',
     sourceUrl(host,item?.title||title));
    viewer.append(link,make('p','politc-research-license',
     'Source: Wikimedia community contributors. Excerpt may be edited or shortened; the original page lists authors, revisions and reuse conditions.'));
    if(extract)window.BigLWASourceBrief?.mount(viewer,[{title:item?.title||title,url:sourceUrl(host,item?.title||title),snippet:extract}], 'Summarize this public record and distinguish the source’s claims from established facts.');
    display('Source excerpt loaded. Compare with primary records where claims are contested.');
    viewer.scrollIntoView({behavior:'smooth',block:'nearest'});
   }catch(error){
    if(localGen!==generation)return;
    viewer.replaceChildren(make('p','', 'Could not retrieve an in-page excerpt. You can still open the attributed original.'));
    viewer.append(sourceLink('Open original source',sourceUrl(host,title)));
    display('Reader unavailable; search results remain accessible.');
   }
  }
  async function wikiSearch(kind,q){
   const localGen=++generation,source=SOURCES[kind];
   resetReader();results.replaceChildren();
   display('Searching '+source.label+'…');submit.disabled=true;
   try{
    const data=await getJSON(api(source.host,{list:'search',srsearch:q,
     srnamespace:0,srlimit:8,srprop:'snippet|timestamp'}));
    if(localGen!==generation)return;
    const items=Array.isArray(data?.query?.search)?data.query.search:[];
    cards(items,source.host);
    display(items.length?items.length+' '+source.label+' results · select Read excerpt to stay on BIG LWA.':
     'No results in '+source.label+'. Try different search terms.');
   }catch(error){
    if(localGen!==generation)return;
    display(source.label+' could not be reached. Search is not cached or fabricated.');
   }finally{submit.disabled=false;}
  }
  async function archiveSearch(q){
   const localGen=++generation;
   resetReader();results.replaceChildren();
   const caveat=make('p','politc-research-note',
    'Content warning: original records may contain graphic images, including harm to children. BIG LWA displays text and source links only, never footage or thumbnails. Captions are collected from sources and have not been independently verified.');
   results.append(caveat);
   display('Searching ArchiveGenocide’s public, read-only records…');
   submit.disabled=true;
   try{
    const url=new URL('https://api.archivegenocide.com/v1/clips');
    url.searchParams.set('q',q.slice(0,150));
    url.searchParams.set('per_page','8');
    const data=await getJSON(url.href,10500);
    if(localGen!==generation)return;
    const rows=Array.isArray(data?.results)?data.results:[];
    const list=make('div','politc-research-list');
    for(const record of rows.slice(0,8)){
     if(!Number.isSafeInteger(Number(record?.id)))continue;
     const card=make('article','politc-research-item');
     const label=String(record.source_archive||'ArchiveGenocide record').slice(0,130);
     const caption=String(record.caption||'No caption available.').replace(/\s+/g,' ').slice(0,360);
     const posted=Number.isFinite(Date.parse(record.date))?new Date(record.date).toLocaleDateString('en-US'):'Date not supplied';
     card.append(make('h3','',label),make('p','',caption),
      make('p','',posted+' · Posted-date, not necessarily event date'));
     const destination='https://archivegenocide.com/v/'+Number(record.id)+'.html';
     card.append(sourceLink('View original record (may be graphic)',destination));
     list.append(card);
    }
    results.append(list);
    display(rows.length?
     'ArchiveGenocide record text · '+rows.length+' matches on this page · source captions, not verified findings.':
     'No matches in this archive query. Try a different term.');
   }catch{
    if(localGen!==generation)return;
    display('ArchiveGenocide API unavailable. No results were invented.');
    results.append(sourceLink('Open archive search and API documentation','https://archivegenocide.com/api-docs/'));
   }finally{submit.disabled=false;}
  }
  function directory(kind,q){
   ++generation;resetReader();results.replaceChildren();
   const pool=kind==='lawbrary'?LEGAL:kind==='wikileaks'?LEAKS:kind==='whofundedgenocide'?ACCOUNTABILITY:OFFICIAL;
   if(kind==='lawbrary'&&q){const search=sourceLink('Search court opinions for '+q,'https://www.courtlistener.com/?q='+encodeURIComponent(q)+'&type=o');results.append(search)}
   const matches=pool.filter(x=>!q||[x.name,x.description].join(' ').toLowerCase().includes(q.toLowerCase()));
   const chosen=matches.length?matches:pool;
   const note=make('p','politc-research-note',kind==='wikileaks'?
    'WikiLeaks: browse collection names here. Full-text search remains on its original website; this is not an unverified copy or an iframe bypass.':
    kind==='whofundedgenocide'?
    'WhoFundedGenocide is a third-party campaign-finance compilation, not a verdict about an individual or a religious group. These are dataset entry points, not invented live API results. Check FEC originals and the corrections policy.':
    kind==='lawbrary'?'Lawbrary: primary legal sources and legal research directories. Verify jurisdiction, date and later treatment of cases. This directory is not legal advice.':'These official institutions operate their own catalogs. Choose a source for original records.');
   results.append(note);
   const list=make('div','politc-research-list');
   chosen.forEach(entry=>{
    const card=make('article','politc-research-item');
    card.append(make('h3','',entry.name),make('p','',entry.description),sourceLink('Open official collection',entry.url));
    list.append(card);
   });
   results.append(list);
   display(matches.length?matches.length+' matching collections in the directory.':
    'No exact match in the curated directory. Showing every available archive.');
  }
  form.addEventListener('submit',event=>{
   event.preventDefault();
   const kind=select.value,q=input.value.trim().slice(0,150);
   if(inLibrary&&['book','movie','archivepdf'].includes(kind)){
    generation++;resetReader();results.replaceChildren();display('');
    if(kind==='archivepdf'){
     const matches=window.BigLWAPolitcWerk?.archiveMatches(q)||[];
     display(matches.length+' indexed references · ARCHIVE.pdf');
     const list=make('div','politc-research-list');
     for(const [name,brand,year,type,path] of matches){
      const card=make('article','politc-research-item');
      card.append(make('h3','',name),make('p','',[brand,year,type].join(' · ')),sourceLink('View original ↗','https://www.archivepdf.net/'+path));list.append(card);
     }
     results.append(list);
    }else{
     const catalog=container.querySelector('#librarySearch');
     if(!catalog){display('The catalog is still loading. Try again.');return}
     if(q.length<2){display('Enter at least two characters.');return}
     catalog.elements.kind.value=kind;catalog.elements.query.value=q;catalog.requestSubmit();
    }
    return;
   }
   if(!q&&kind!=='lawbrary')return;
   if(kind in SOURCES)wikiSearch(kind,q);
   else if(kind==='archivegenocide')archiveSearch(q);
   else directory(kind,q);
  });
  select.addEventListener('change',()=>{
   resetReader();results.replaceChildren();
   if(inLibrary){
    generation++;submit.disabled=false;container.dataset.catalogMode=select.value;
    if(['book','movie','archivepdf'].includes(select.value)){
     input.required=select.value!=='archivepdf';display('');return;
    }
   }
   if(['wikileaks','official','whofundedgenocide','lawbrary'].includes(select.value)){
    input.required=false;directory(select.value,input.value.trim());}
   else if(select.value==='archivegenocide'){
    input.required=true;
    display('ArchiveGenocide: enter search terms to view text metadata only. No images or video load here.');
   }else{
    input.required=true;display('Search '+SOURCES[select.value]?.label+' and read results directly in this panel.');
   }
  });
  // First tab always permits immediately opening a source after navigation.
  if(inLibrary){container.dataset.catalogMode='book';results.replaceChildren();display('')}
  else politiqueTabs(container,desk);
  return desk;
 }
 window.BigLWAPolitcResearch={mount};
 document.addEventListener('biglwa:module-open',event=>{
  if(['politc','library'].includes(event.detail?.key))mount();
 });
})();
/* Live Studio preview and local civic desk. All numbers are source-returned;
   local search is optional, city-level only, never voting residence or GPS. */
(()=>{
'use strict';
if(window.BigLWAPolitiquePulse)return;
window.BigLWAPolitiquePulse=true;
const $=(s,r=document)=>r.querySelector(s),el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const own=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')?String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||''):'';
const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const profileLocation=()=>{const uid=own();if(!uid)return '';const cached=read('biglwaOwnProfileV1:'+uid,{}),remote=window.__biglwaRemoteCustomization;return String(cached.location??(remote?.uid===uid?remote.profile?.location:'')??'').trim();};
const zipKey=uid=>'biglwaPolitiqueZipLocations:'+uid;
const selectedZipKey=uid=>'biglwaPolitiqueSelectedZipLocation:'+uid;
const savedZips=()=>{const uid=own(),rows=uid?read(zipKey(uid),[]):[];return Array.isArray(rows)?rows.filter(r=>r&&/^\d{5}$/.test(r.zip)&&typeof r.place==='string'&&cityOf(r.place)&&federalState(r.place)).slice(0,20):[];};
const zipId=r=>r.zip+'|'+r.place;
const location=()=>{const uid=own(),selected=uid?read(selectedZipKey(uid),''):'';return savedZips().find(r=>zipId(r)===selected)?.place||profileLocation();};
function locationPicker(compact=false){
 const rows=savedZips();if(!rows.length)return null;
 const label=el('label','politique-location-picker'+(compact?' politique-thumbnail-location':'')),select=el('select');
 label.append(el('span','politique-location-label',compact?'Location':'Local politics location'));select.setAttribute('aria-label','Local politics location');
 const initial=el('option','','Profile location'+(profileLocation()?' · '+profileLocation():''));initial.value='';select.append(initial);
 for(const row of rows){const option=el('option','',row.zip+' · '+row.place);option.value=zipId(row);select.append(option)}
 const uid=own();select.value=read(selectedZipKey(uid),'');if(select.selectedIndex<0)select.value='';
 select.addEventListener('change',()=>{if(uid!==own())return;write(selectedZipKey(uid),select.value);lastPlace='';tick();});
 label.append(select);return label;
}
const cityOf=value=>{const city=String(value||'').split(',')[0].trim();return /^[\p{L}][\p{L}\p{M} .’'-]{1,49}$/u.test(city)&&!/\b(street|avenue|road|lane|drive|court|boulevard|apt|unit)\b/i.test(city)?city:'';};
const optKey=uid=>'biglwaPolitiqueLocalOptIn:'+uid;
const link=(name,url)=>{const a=el('a','',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const trackerUrl='https://biglwa-politc-live.leianmulatre-284.workers.dev/politc';
const archiveSources=[['Epstein records · DOJ','https://www.justice.gov/epstein'],['ArchiveGenocide','https://archivegenocide.com/'],['Campaign-finance filings · FEC','https://www.fec.gov/data/']];
let national=null,nationalAttempt=0,nationalPending=false,local={key:'',rows:[],status:''},localAttempt=0,localPending='',lastUid='',lastPlace='';
const timeoutFetch=async(url)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);try{const res=await fetch(url,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('HTTP '+res.status);return await res.json();}finally{clearTimeout(t)}};
const stamp=value=>{const d=new Date(value);return Number.isFinite(+d)?d.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'Time unavailable';};
const validNational=d=>d?.version===1&&Number.isFinite(Date.parse(d.checkedAt))&&(d.congress?.state==='ok'||d.project2025?.state==='ok');
const refreshNational=async()=>{if(nationalPending||Date.now()-nationalAttempt<900000)return;nationalAttempt=Date.now();nationalPending=true;try{const d=await timeoutFetch(trackerUrl);if(!validNational(d))throw Error('No verified data');national=d;write('biglwaPolitcLastVerified',d);}catch{if(!national){const cached=read('biglwaPolitcLastVerified');if(validNational(cached))national=cached;}}finally{nationalPending=false;render();}};
const refreshLocal=async(force=false)=>{
 const uid=own(),place=location(),city=cityOf(place),key=uid&&city&&read(optKey(uid),false)===true?uid+'|'+place:'';
 if(!key){local={key:'',rows:[],status:''};return;}
 if(local.key!==key){local={key,rows:[],status:'Checking local coverage…'};localAttempt=0;}
 if(localPending===key||(!force&&Date.now()-localAttempt<900000))return;
 localAttempt=Date.now();localPending=key;render();
 try{
  const u=new URL('https://api.gdeltproject.org/api/v2/doc/doc');
  u.search=new URLSearchParams({query:'"'+city+'" (election OR "city council" OR mayor OR legislature OR "school board" OR "county board")',mode:'ArtList',format:'json',maxrecords:'12',timespan:'7d',sort:'DateDesc'});
  const data=await timeoutFetch(u);
  if(!Array.isArray(data?.articles))throw Error('Source response unavailable');
  const seen=new Set(),rows=[];
  for(const item of data.articles){
   try{const url=new URL(item.url);if(url.protocol!=='https:'||!item.title||seen.has(url.href))continue;seen.add(url.href);rows.push({title:String(item.title).slice(0,250),url:url.href,domain:String(item.domain||url.hostname).slice(0,100),seen:String(item.seendate||'')});}catch{}
   if(rows.length>=5)break;
  }
  if(own()+'|'+location()===key&&read(optKey(uid),false)===true)local={key,rows,status:rows.length?'Recent reporting mentioning '+city+' · verify jurisdiction in the original story.':'No matching coverage found in the last seven days.'};
 }catch{if(local.key===key)local={...local,status:'Local source temporarily unavailable. Try again later.'};}
 finally{if(localPending===key)localPending='';render();}
};
const seenStamp=v=>/^\d{8}T\d{6}Z$/.test(v)?stamp(v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6,8)+'T'+v.slice(9,11)+':'+v.slice(11,13)+':'+v.slice(13,15)+'Z'):'';
const stateNames='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|AS American Samoa|GU Guam|MP Northern Mariana Islands|PR Puerto Rico|VI U.S. Virgin Islands'.split('|');
function federalState(place){
 const parts=place.split(',').map(p=>p.trim()).filter(Boolean);
 if(parts.length>1&&/^(?:USA?|U\.S\.(?:A\.)?|United States(?: of America)?)$/i.test(parts.at(-1)))parts.pop();
 const region=parts.at(-1)||'';
 const state=stateNames.find(s=>s.slice(3).toLowerCase()===region.toLowerCase()||s.slice(0,2)===region.toUpperCase());
 return state?.slice(0,2)||'';
}
let mayors=null,mayorAttempt=0,mayorLoading=false;
async function refreshMayors(){
 if(mayorLoading||Date.now()-mayorAttempt<(mayors?21600000:300000))return;
 mayorAttempt=Date.now();mayorLoading=true;
 try{
  const data=await timeoutFetch('/politique-mayors.json?v='+Math.floor(Date.now()/21600000));
  if(Array.isArray(data?.rows)&&/^\d{4}-\d{2}-\d{2}$/.test(data.checked))mayors=data;
 }catch{/* Keep the dated roster on a transient failure. */}
 finally{mayorLoading=false;if(own())render()}
}
let governors=new Map(),governorAttempt=0,governorLoading=false;
 // Dated NGA incumbent roster, not the November election winners. Expire before
 // January term changes; a live, date-filtered roster remains the primary source.
 const governorSnapshotDate='2026-12-05',governorSnapshotExpiry='2027-01-01';
 const governorSnapshot=new Map("AL:Kay Ivey|AK:Mike Dunleavy|AS:Pula’ali’i Nikolao Pula|AZ:Katie Hobbs|AR:Sarah Huckabee Sanders|CA:Gavin Newsom|CO:Jared Polis|CT:Ned Lamont|DE:Matt Meyer|FL:Ron DeSantis|GA:Brian Kemp|GU:Lou Leon Guerrero|HI:Josh Green|ID:Brad Little|IL:JB Pritzker|IN:Mike Braun|IA:Kim Reynolds|KS:Laura Kelly|KY:Andy Beshear|LA:Jeff Landry|ME:Janet Mills|MD:Wes Moore|MA:Maura Healey|MI:Gretchen Whitmer|MN:Tim Walz|MS:Tate Reeves|MO:Mike Kehoe|MT:Greg Gianforte|NE:Jim Pillen|NV:Joe Lombardo|NH:Kelly Ayotte|NJ:Mikie Sherrill|NM:Michelle Lujan Grisham|NY:Kathy Hochul|NC:Josh Stein|ND:Kelly Armstrong|MP:David M. Apatang|OH:Mike DeWine|OK:Kevin Stitt|OR:Tina Kotek|PA:Josh Shapiro|PR:Jenniffer González-Colón|RI:Dan McKee|SC:Henry McMaster|SD:Larry Rhoden|TN:Bill Lee|TX:Greg Abbott|UT:Spencer Cox|VT:Phil Scott|VI:Albert Bryan|VA:Abigail Spanberger|WA:Bob Ferguson|WV:Patrick Morrisey|WI:Tony Evers|WY:Mark Gordon".split('|').map(entry=>{const [code,name]=entry.split(':');return [code,{name,checked:governorSnapshotDate,source:'https://www.nga.org/governors/'}]}));
 const verifiedGovernorPhotos={
 CA:{source:'https://www.gov.ca.gov/about/',fallbackImage:'https://www.gov.ca.gov/wp-content/uploads/2026/03/OFFICIAL-PORTRAIT.jpg',credit:'https://commons.wikimedia.org/wiki/File:Governor_of_California_Gavin_Newsom.jpg',image:'https://commons.wikimedia.org/wiki/Special:FilePath/Governor_of_California_Gavin_Newsom.jpg?width=180'},
 MN:{source:'https://mn.gov/governor/',credit:'https://commons.wikimedia.org/wiki/File:Governor_Tim_Walz_2026.jpg',image:'https://commons.wikimedia.org/wiki/Special:FilePath/Governor_Tim_Walz_2026.jpg?width=180'}
 };
 function governorRecord(state){
  const live=governors.get(state),dated=new Date().toISOString().slice(0,10)<governorSnapshotExpiry?governorSnapshot.get(state):null;
  const row=live||dated;if(!row)return null;
  const photo=dated?.name===row.name?verifiedGovernorPhotos[state]:null;
  return {...row,...(photo||{})};
 }

async function refreshGovernors(){
 if(governorLoading||Date.now()-governorAttempt<(governors.size?21600000:300000))return;
 governorLoading=true;governorAttempt=Date.now();
 try{
  // National roster request contains no user's location.
  const query='SELECT ?code ?holder ?holderLabel (SAMPLE(?photo) AS ?image) WHERE { ?state wdt:P31 wd:Q35657; wdt:P300 ?code; p:P6 ?statement. ?statement ps:P6 ?holder; wikibase:rank ?rank. FILTER(?rank != wikibase:DeprecatedRank) OPTIONAL { ?statement pq:P580 ?start. } OPTIONAL { ?statement pq:P582 ?end. } FILTER(!BOUND(?start) || ?start <= NOW()) FILTER(!BOUND(?end) || ?end > NOW()) OPTIONAL { ?holder wdt:P18 ?photo. } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } GROUP BY ?code ?holder ?holderLabel';
  const u=new URL('https://query.wikidata.org/sparql');u.search=new URLSearchParams({query,format:'json'});
  const data=await timeoutFetch(u);if(!Array.isArray(data?.results?.bindings))throw Error('Governor roster unavailable');
  const next=new Map(),ambiguous=new Set();
  for(const row of data.results.bindings){
   const code=row.code?.value?.match(/^US-([A-Z]{2})$/)?.[1],id=row.holder?.value?.match(/\/Q\d+$/)?.[0]?.slice(1),name=row.holderLabel?.value;
   if(!code||!id||!name||name===id)continue;
   const dated=new Date().toISOString().slice(0,10)<governorSnapshotExpiry?governorSnapshot.get(code):null;
   if(dated&&name.toLowerCase()!==dated.name.toLowerCase())continue;
   if(next.has(code)&&next.get(code).id!==id){ambiguous.add(code);continue;}
   let image='';try{const url=new URL(row.image?.value);if(url.hostname==='commons.wikimedia.org'&&url.pathname.startsWith('/wiki/Special:FilePath/')){url.protocol='https:';url.searchParams.set('width','180');image=url.href;}}catch{}
   next.set(code,{id,name,image,checked:new Date().toISOString()});
  }
  for(const code of ambiguous)next.delete(code);if(next.size)governors=next;
 }catch{}finally{governorLoading=false;if(own())render();}
}
function governorCard(place,compact=false){
 const state=federalState(place);if(!state||state==='DC')return null;
 const card=el('section','politique-mayor politique-governor'),row=governorRecord(state),copy=el('div','politique-mayor-copy');
 if(!row){copy.append(el('small','','Governor · '+state),governorLoading?el('small','','Looking up governor…'):link('Find governor’s office','https://www.usa.gov/state-governor'));card.append(copy);return card;}
 if(row.image){const img=el('img','politique-mayor-photo');img.src=row.image;img.alt='Portrait of '+row.name;img.width=72;img.height=88;img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{if(row.fallbackImage&&img.src!==row.fallbackImage){img.src=row.fallbackImage;return}img.remove()};if(row.credit){const photoLink=link('',row.credit);photoLink.setAttribute('aria-label','Photo source for '+row.name);photoLink.append(img);card.append(photoLink)}else card.append(img);}
 const source=row.source||'https://www.wikidata.org/wiki/'+row.id;
 copy.append(el('small','','Governor · '+state),link(row.name,source));
 const credit=el('small');credit.append(link((row.source?'Roster':'Wikidata')+' · '+row.checked.slice(0,10),source),' · ',link('Official office directory','https://www.usa.gov/state-governor'));
 if(row.image){const photo=new URL(row.image);photo.search='';credit.append(' · ',link('Photo / licensing',row.credit||photo.href.replace('/wiki/Special:FilePath/','/wiki/File:')));}
 if(!compact)copy.append(credit);card.append(copy);return card;
}
function localLeaders(place,compact=false){
 const pair=el('div','politique-local-leaders'+(compact?' politique-leaders-compact':''));pair.style.display='grid';pair.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%, 145px),1fr))';pair.style.gap='6px';
 const mayor=mayorCard(place,compact),governor=governorCard(place,compact);if(mayor)pair.append(mayor);if(governor)pair.append(governor);return pair.childElementCount?pair:null;
}
// Certified municipal results are distinct from the current-officeholder roster.
// Date the record and scope it to the city, not a user's voting address.
const mayorElections=[{
 city:'Los Angeles',state:'CA',electionDate:'2026-11-03',certifiedDate:'2026-11-27',termStarts:'2026-12-14',
 winner:'Nithya Raman',incumbent:'Karen Bass',winnerVotes:617168,incumbentVotes:506099,winnerPct:54.94,incumbentPct:45.06,
 results:'https://results.lavote.gov/text-results/4348',
 certification:'https://lacounty.gov/2026/11/27/certified-election-results-for-the-2026-general-election/',
 termSource:'https://clerk.lacity.gov/elections/municipal-elections/2026-general-information-municipal-candidates'
}];
const electionFor=place=>mayorElections.find(r=>federalState(place)===r.state&&cityOf(place).toLowerCase()===r.city.toLowerCase());
const localElectionDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const electionDate=value=>new Date(value+'T12:00:00Z').toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
function mayorElectionCard(place,compact=false){
 const r=electionFor(place);if(!r)return null;
 const beforeTerm=localElectionDay()<r.termStarts;
 const panel=el('section','politique-mayor-election');
 panel.setAttribute('aria-label','Latest certified mayoral election');
 const header=el('div','politique-election-heading');header.append(el('h4','','Latest mayoral election'),el('small','','Certified results'));
 panel.append(header,el('small','','Voted · '+electionDate(r.electionDate)+' · Certified '+electionDate(r.certifiedDate)));
 const incoming=el('div','politique-election-incoming');
 incoming.append(el('small','',beforeTerm?'Mayor-elect':'Elected mayor · scheduled term began'),el('strong','',r.winner),el('small','',(beforeTerm?'Takes office · ':'Term start · ')+electionDate(r.termStarts)));
 panel.append(incoming);
 for(const [name,votes,pct] of [[r.winner,r.winnerVotes,r.winnerPct],[r.incumbent,r.incumbentVotes,r.incumbentPct]]){
  const line=el('div','politique-election-result'),label=el('div','politique-election-result-label'),meter=el('div','politique-election-meter'),fill=el('span');
  label.append(el('span','',name),el('strong','',pct.toFixed(2)+'%'),el('small','',votes.toLocaleString('en-US')+' votes'));
  meter.setAttribute('aria-hidden','true');fill.style.width=pct+'%';meter.append(fill);line.append(label,meter);panel.append(line);
 }
 const sources=el('small','politique-election-sources');
 sources.append(link('Official results',r.results),' · ',link('Certification',r.certification),' · ',link('Term dates',r.termSource));
 panel.append(sources);return panel;
}
function mayorCard(place,compact=false){
 const city=cityOf(place),state=federalState(place);
 if(!city)return null;
 const card=el('section','politique-mayor');
 const normalize=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
 const key=state==='NY'&&/^(new york|nyc)$/i.test(city)?'new york city':normalize(city);
 const row=place.includes(',')&&state&&mayors?.rows.find(r=>federalState(r.state)===state&&normalize(r.city)===key);
 if(!row||Date.now()-Date.parse(row.checked||mayors.checked)>45*86400000){
  if(compact)return null;
  if(!place.includes(',')||!state)card.append(el('small','','Add a city and U.S. state to look up your mayor.'));
  else if(!mayors&&mayorLoading)card.append(el('small','','Looking up your mayor…'));
  else card.append(link('Find the mayor’s office for '+city+', '+state,'https://www.google.com/search?q='+encodeURIComponent(city+', '+state+' mayor official site:.gov')));
  return card;
 }
 const date=row.checked||mayors.checked;
 const text=el('div','politique-mayor-copy');
 const election=electionFor(place);
 const previous=election&&localElectionDay()>=election.termStarts&&row.name.toLowerCase()===election.incumbent.toLowerCase();
 text.append(el('small','',compact?(previous?'Previous mayor':'Mayor'):(previous?'Previous mayor · roster awaiting update':'Mayor')+' · '+row.city+', '+state),link(row.name,row.official||row.source));
 const credit=el('small','');
 credit.append(link('Roster · '+date,row.local?row.source:mayors.source));
 if(row.portrait||row.image){
  const img=el('img','politique-mayor-photo');
  img.alt='';img.width=72;img.height=88;img.loading='lazy';img.referrerPolicy='no-referrer';
  img.onerror=()=>img.remove();
  img.src=row.portrait?'/assets/mayors/'+row.portrait:row.image;
  card.append(img);
  if(row.credit)credit.append(' · ',link('Photo',row.credit));
 }
 if(!compact)text.append(credit);card.append(text);
 return card;
}
const districtChoices=new Map();
let federal=null,federalAttempt=0,federalLoading=false;
async function refreshFederal(){
 if(federalLoading||Date.now()-federalAttempt<(federal?21600000:300000))return;
 federalAttempt=Date.now();federalLoading=true;
 try{
  const data=await timeoutFetch('/politique-federal.json?v='+Math.floor(Date.now()/21600000));
  if(Array.isArray(data?.rows)&&/^\d{4}-\d{2}-\d{2}$/.test(data.asOf))federal=data;
 }catch{/* Retain the last dated snapshot and provide official directories. */}
 finally{federalLoading=false;if(own())render()}
}
const officialPortraits=new Map();
function officialPortrait(row,host){
 const id=String(row.wikidata||'');
 const fallback=String(row.id||'');
 const known= /^Q[1-9]\d*$/.test(id)?id:row.office==='prez'&&row.name==='Donald J. Trump'?'Q22686':row.office==='viceprez'&&row.name==='J.D. Vance'?'Q28935729':'';
 const img=el('img','politique-official-photo');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.width=48;img.height=58;img.hidden=true;host.prepend(img);
 function display(url,credit){if(!host.isConnected)return;img.src=url;img.hidden=false;img.onerror=()=>{img.hidden=true};const a=link('Photo source',credit);a.className='politique-portrait-credit';host.append(a)}
 const official=()=>{if(/^[A-Z][0-9]{6}$/.test(fallback))display('https://theunitedstates.io/images/congress/225x275/'+fallback+'.jpg','https://bioguide.congress.gov/search/bio/'+fallback)};
 if(!known){queueMicrotask(official);return}
 if(!officialPortraits.has(known)){
  const url='https://www.wikidata.org/w/api.php?action=wbgetclaims&entity='+known+'&property=P18&format=json&origin=*';
  const task=fetch(url,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{if(!r.ok)throw Error('Photo unavailable');return r.json()}).then(data=>{const claims=(data.claims?.P18||[]).filter(x=>x.rank!=='deprecated');const file=(claims.find(x=>x.rank==='preferred')||claims[0])?.mainsnak?.datavalue?.value;return typeof file==='string'&&file.length<300?file:''}).catch(()=>{officialPortraits.delete(known);return ''});officialPortraits.set(known,task);
 }
 officialPortraits.get(known).then(file=>{if(file)display('https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=144','https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file));else official()});
}
function civicMapPanel(){
 const box=el('details','politique-civic-map');box.append(el('summary','','Civic map · Senate delegations'));
 box.addEventListener('toggle',()=>{if(!box.open||box.querySelector('iframe'))return;const frame=el('iframe','politique-civic-frame');frame.title='Interactive civic map';frame.src='/civic-map.html';frame.loading='lazy';box.append(frame);const open=el('button','politique-brief-open','Open full Map →');open.type='button';open.onclick=()=>{const route=window.openBIGLWAModule||window.BigLWAOpenModule;if(typeof route==='function')route('map');else window.location.href='/map-app.html?civic=1'};box.append(open)});
 return box;
}
function federalOfficials(place){
 const panel=el('section','politique-officials'),state=federalState(place);
 const title=el('strong','','Federal officeholders'+(state?' · '+state:''));
 panel.append(title);
 const today=new Date().toISOString().slice(0,10);
 const rows=(federal?.rows||[]).filter(r=>r.end>today&&(!r.state||r.state===state));
 const directory='https://www.house.gov/representatives/find-your-representative';
 const senate='https://www.senate.gov/senators/';
 const whiteHouse='https://www.whitehouse.gov/administration/';
 if(!rows.length){
  panel.append(el('small','',!federalAttempt||federalLoading?'Loading officeholders…':'Roster unavailable. Check official directories.'),link('White House',whiteHouse),link('Senate',senate),link('House',directory));return panel;
 }
 function person(label,r){
  const row=el('div','politique-office');
  const url=r.state?'https://bioguide.congress.gov/search/bio/'+encodeURIComponent(r.id):whiteHouse;
  const copy=el('div','politique-office-copy');copy.append(el('small','',label),link(r.name,url));row.append(copy);officialPortrait(r,row);return row;
 }
 for(const [office,label] of [['prez','President'],['viceprez','Vice president'],['sen','U.S. Senator']]){
  for(const row of rows.filter(r=>r.office===office))panel.append(person(label,row));
 }
 const reps=rows.filter(r=>r.office==='rep').sort((a,b)=>a.district-b.district);
 if(!state)panel.append(el('small','','Add a U.S. state in Local politics to see members of Congress.'));
 else if(reps.length===1&&reps[0].district===0)panel.append(person(['AS','DC','GU','MP','VI'].includes(state)?'Delegate':state==='PR'?'Resident commissioner':'House · At large',reps[0]));
 else if(reps.length){
  const label=el('label','politique-district','U.S. House'),select=el('select');
  const storageKey='biglwaPolitiqueDistrict:'+own()+':'+state;
  const saved=districtChoices.has(storageKey)?districtChoices.get(storageKey):read(storageKey,null);
  select.add(new Option('Choose district',''));
  for(const r of reps)select.add(new Option(state+'–'+r.district+' · '+r.name,String(r.district)));
  const selected=reps.find(r=>r.district===saved);
  if(selected){select.value=String(saved);panel.append(person('House · '+state+'–'+saved,selected))}
  const account=own();
  select.onchange=()=>{
   if(!account||account!==own())return;
   const choice=select.value?Number(select.value):null;
   districtChoices.set(storageKey,choice);write(storageKey,choice);
   document.querySelectorAll('.politique-officials').forEach(node=>{
    const replacement=federalOfficials(location());
    node.replaceWith(replacement);
    if(node===panel)replacement.querySelector('select')?.focus({preventScroll:true});
   });
  };
  label.append(select);panel.append(label);
 }else panel.append(link('Senate directory',senate));
 const foot=el('small','politique-official-sources');
 foot.append(link('Find district',directory),' · ',link('Roster · '+federal.asOf,'https://github.com/unitedstates/congress-legislators'));
 panel.append(foot);return panel;
}
const appendNational=host=>{
 if(!national){host.append(el('p','',nationalAttempt&&!nationalPending?'National tracker data unavailable; open Politique for source links.':'Checking national trackers…'));return;}
 const c=national.congress,p=national.project2025;
 if(c?.state==='ok'&&c.house?.occupied&&c.senate?.occupied){
  const line=(name,ch)=>name+' · D '+ch.Democrat+' / R '+ch.Republican+' / other '+(Number(ch.Independent||0)+Number(ch.Other||0));
  host.append(link(line('House',c.house),'https://github.com/unitedstates/congress-legislators'),link(line('Senate',c.senate),'https://github.com/unitedstates/congress-legislators'));
 }
 if(p?.state==='ok'&&p.total>0)host.append(link('Project 2025 · '+p.weightedPct+'% weighted tracker progress','https://www.project2025.observer/en'));
 host.append(el('small','',(Date.now()-Date.parse(national.checkedAt)>900000?'Last verified (may be stale) · ':'Checked · ')+stamp(national.checkedAt)));const sources=el('details');sources.append(el('summary','','Other tracker sources · open for updates'));for(const [label,url] of archiveSources)sources.append(link(label,url));host.append(sources);
};
let briefing=null,briefingAttempt=0,briefingPending=false;
async function refreshBriefing(){
 if(briefingPending||Date.now()-briefingAttempt<900000)return;
 briefingPending=true;briefingAttempt=Date.now();
 try{const data=await timeoutFetch('/politique-briefing.json?v='+Math.floor(Date.now()/900000));
  if(data?.version===1&&Number.isFinite(Date.parse(data.checkedAt)))briefing=data;
 }catch{}finally{briefingPending=false;render()}
}
function briefingPanel(title){const panel=el('section','politique-brief-panel');panel.append(el('h3','',title));return panel}
function appendBriefRows(panel,rows,empty){
 if(!Array.isArray(rows)||!rows.length){panel.append(el('p','',empty));return}
 for(const row of rows.slice(0,3)){
  try{const url=new URL(row.url);if(url.protocol!=='https:')continue;
   const item=el('div','politique-brief-row');item.append(link(String(row.title).slice(0,240),url.href));
   const date=row.date&&Number.isFinite(Date.parse(row.date))?stamp(row.date):'';
   item.append(el('small','',[row.source,date].filter(Boolean).join(' · ')));panel.append(item);
  }catch{}
 }
}
let lawData=null,lawAttempt=0,lawPending=false,lawScope='local';
function fetchLaw(){
 if(lawPending||Date.now()-lawAttempt<(lawData?900000:60000))return;
 lawPending=true;lawAttempt=Date.now();
 timeoutFetch('/assets/discovery/civic-law.json').then(data=>{if(data?.scopes)lawData=data;}).catch(()=>{}).finally(()=>{lawPending=false;render();});
}
function lawReview(place,mini=false){
 const box=el('section','politique-law-review'+(mini?' politique-law-review--mini':''));
 const state=federalState(place),scope=mini?'local':lawScope,code=scope==='national'?'US':state;
 box.append(el('h3','','Law Review'));
 if(!mini){
  const label=el('label','','Edition'),select=el('select');
  for(const [value,title] of [['local','Local / state'+(state?' · '+state:'')],['national','National']]){const option=el('option','',title);option.value=value;select.append(option);}
  select.value=lawScope;select.addEventListener('change',()=>{lawScope=select.value;render();});label.append(select);box.append(label);
 }
 const data=code&&lawData?.scopes?.[code],rows=Array.isArray(data?.rows)?data.rows:[];
 box.append(el('small','',scope==='national'?'National legal analysis':state?'State legal analysis · '+state+' · not municipal ordinances':'Set a US location to see state law analysis'));
 if(data?.checkedAt)box.append(el('small','',' · Source checked '+String(data.checkedAt).slice(0,10)));
 if(rows.length){for(const row of rows.slice(0,mini?1:6)){
  let url;try{url=new URL(row.url);if(url.protocol!=='https:'||url.hostname!=='natlawreview.com'||!url.pathname.startsWith('/article/'))continue;}catch{continue;}
  const card=el('article');card.append(el('strong','',String(row.title||'Legal analysis').slice(0,240)));
  if(row.summary&&!mini)card.append(el('p','',String(row.summary).slice(0,360)));
  card.append(el('small','','National Law Review'+(row.date?' · '+row.date:'')),link('Read analysis ↗',url.href));box.append(card);
 }}else box.append(el('p','',lawPending?'Checking source…':'No verified articles available for this edition.'));
 box.append(el('small','','Legal commentary, not an official ruling or personal legal advice.'));
 if(!mini){const slug=state&&String(stateNames.find(row=>row.startsWith(state+' '))?.slice(3)||'').toLowerCase().replace(/\s+/g,'-');box.append(link('Browse source ↗',scope==='national'?'https://natlawreview.com/':slug?'https://natlawreview.com/jurisdiction/all-states/'+slug:'https://natlawreview.com/State-Law-News'));}
 return box;
}
function renderBriefing(host,place,city,enabled,active){
 const meta=el('div','politique-brief-meta');
 meta.append(el('strong','','CIVIC BRIEFING'),el('small','',briefing?.checkedAt?'Sources checked · '+stamp(briefing.checkedAt):briefingPending?'Checking sources…':'Source update unavailable'));
 const health=briefing?.sourceHealth;
 if(health){
  const labels=[['bills','GovInfo'],['records','Federal Register'],['headlines','GDELT']];
  const summary=labels.map(([key,label])=>{
   const state=health[key]?.state;
   return label+': '+(state==='fresh'?'current':state==='stale'?'last good copy · may be older':'unavailable');
  }).join(' · ');
  meta.append(el('small','politique-brief-source-health',summary));
 }
 const upper=el('div','politique-brief-upper'),localPanel=briefingPanel('Local politics'),federalPanel=briefingPanel('Federal officeholders');
 const picker=locationPicker();if(picker)localPanel.append(picker);const leaders=localLeaders(place);if(leaders)localPanel.append(leaders);else localPanel.append(el('p','','Set a profile city or add a ZIP code to see local officials.'));
 const election=mayorElectionCard(place,true);if(election)localPanel.append(election);
 if(city)localPanel.append(link('City & council records','https://www.google.com/search?q='+encodeURIComponent(place+' city council official government')));
 localPanel.append(link('Voter information','https://www.eac.gov/voters'));
 federalPanel.append(federalOfficials(place),civicMapPanel());upper.append(localPanel,federalPanel);
 const lower=el('div','politique-brief-lower'),news=briefingPanel('Top headlines'),bills=briefingPanel('Bills to watch'),records=briefingPanel('Public records'),civic=briefingPanel('Election & civic data');
 const headlines=active&&local.rows.length?local.rows.map(row=>({title:row.title,url:row.url,source:row.domain,date:row.seen?.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z')})):briefing?.headlines;
 appendBriefRows(news,headlines,'No verified headlines available.');
 if(!enabled&&city)news.append(el('small','','Local news is opt-in on the full Politique page.'));
 appendBriefRows(bills,briefing?.bills,'Latest bill publications unavailable.');
 bills.append(link('Browse bills & official actions ↗','https://www.congress.gov/'));
 appendBriefRows(records,briefing?.records,'Latest public records unavailable.');
 records.append(link('Federal Register ↗','https://www.federalregister.gov/'),link('Campaign finance filings ↗','https://www.fec.gov/data/'));
 civic.append(link('Election calendars & registration ↗','https://www.vote.gov/'),link('Congressional calendar ↗','https://www.congress.gov/calendars-and-schedules'));
 const tracker=el('details','politique-national');tracker.append(el('summary','','Political Pendulum & national data'));appendNational(tracker);civic.append(tracker);
 lower.append(news,bills,records,civic);
 const open=el('button','politique-brief-open','Open full Politique →');open.type='button';open.dataset.open='politc';
 host.replaceChildren(meta,upper,lawReview(place),lower,open);
}
function pulseCard(){
 const card=$('#studioApp #politc');if(!card||!own())return null;
 let host=$('.politique-studio-pulse',card);
 if(!host){host=el('div','politique-studio-pulse');const art=$('.biglwa-politc-title-art',card);if(art)art.after(host);else {const cta=$('.card-cta',card);if(cta)cta.before(host);else card.append(host);}}
 return host;
}
function localDesk(){
 const body=$('#moduleWorkspace[data-module-key="politc"] #moduleWorkspaceBody');if(!body)return null;
 let panel=$('#politiqueLocalDesk',body);
 if(panel)return panel;
 const nav=$('.politique-section-tabs',body);if(!nav)return null;
 const rail=nav.closest('.politique-section-rail');
 let panel=$('#politiqueLocalDesk',body);
 if(panel){
  // Repair already-mounted pages too, including Studio sessions whose module
  // was opened before this updated asset was loaded.
  if(rail&&panel.parentElement!==body)rail.after(panel);
  return panel;
 }
 panel=el('section','politique-local-desk');panel.id='politiqueLocalDesk';
 const title=el('h3','','Local politics'),desc=el('p','','Use the location saved in your profile. This is a news location, not a voting address.');
 const form=el('form','politique-local-form'),label=el('label','','City, state or region'),input=el('input');input.name='location';input.maxLength=80;input.placeholder='City, state';input.autocomplete='address-level2';input.value=profileLocation();label.append(input);
 const save=el('button','','Save profile location');save.type='submit';
 const note=el('small','','Saving updates your existing profile location, including its normal profile visibility. You can clear it here or in Edit profile.');
 const zipForm=el('form','politique-local-form'),zipLabel=el('label','','Add a U.S. ZIP code'),zipInput=el('input');zipInput.name='civicZip';zipInput.inputMode='numeric';zipInput.maxLength=5;zipInput.pattern='[0-9]{5}';zipInput.required=true;zipInput.placeholder='55901';zipLabel.append(zipInput);
 const addZip=el('button','','Add ZIP');addZip.type='submit';zipForm.append(zipLabel,addZip);
 const zipNote=el('small','','Follow up to 20 ZIP locations. Saved on this device for your account; only ZIPs you submit are sent to Zippopotam.us for lookup. ZIPs are postal areas, not voting or municipal boundaries.');
 const zipChoices=el('div','politique-zip-choices'),zipList=el('div','politique-zip-list'),zipStatus=el('p','politique-zip-status');zipStatus.setAttribute('role','status');
 function addLocation(uid,zip,place){
  if(uid!==own())return;
  const rows=savedZips(),entry={zip,place};
  if(!rows.some(r=>zipId(r)===zipId(entry))){if(rows.length>=20){zipStatus.textContent='Remove a saved location before adding another.';return;}rows.push(entry);write(zipKey(uid),rows);}
  write(selectedZipKey(uid),zipId(entry));zipInput.value='';zipChoices.replaceChildren();zipStatus.textContent='Location saved: '+zip+' · '+place;lastPlace='';tick();
 }
 zipForm.addEventListener('submit',async ev=>{
  ev.preventDefault();const uid=own(),zip=zipInput.value.trim();if(!uid||!/^\d{5}$/.test(zip))return;
  addZip.disabled=true;zipChoices.replaceChildren();zipStatus.textContent='Looking up ZIP…';
  try{
   const data=await timeoutFetch('https://api.zippopotam.us/us/'+zip);if(uid!==own())return;
   const places=[...new Set((Array.isArray(data?.places)?data.places:[]).map(p=>String(p['place name']||'')+', '+String(p['state abbreviation']||'')).filter(p=>cityOf(p)&&federalState(p)))];
   if(!places.length)throw Error('No matching location');
   if(places.length===1)addLocation(uid,zip,places[0]);else{zipStatus.textContent='Choose the city or postal locality to follow:';for(const place of places){const button=el('button','',place);button.type='button';button.addEventListener('click',()=>addLocation(uid,zip,place));zipChoices.append(button);}}
  }catch{if(uid===own())zipStatus.textContent='ZIP lookup unavailable or ZIP not found. Try again, or use the profile city.';}finally{addZip.disabled=false;}
 });
 const consent=el('label','politique-local-consent'),check=el('input');check.type='checkbox';check.checked=read(optKey(own()),false)===true;consent.append(check,document.createTextNode(' Show nearby civic news (shares only the city name with GDELT)'));
 const state=el('p','politique-local-status');state.setAttribute('role','status');
 const list=el('div','politique-local-results');
 const controls=el('div','politique-local-controls');
 form.append(label,save);controls.append(title,desc,form,note,zipForm,zipNote,zipStatus,zipChoices,zipList,consent,state,list);panel.append(controls);
 // The tabs live inside the two-column masthead rail. The local desk belongs
 // below that rail as a direct child of moduleWorkspaceBody, where its civic
 // two-column layout can use the full workspace width.
 if(rail)rail.after(panel);
 else {const board=$('.politc-board',body);if(board)body.insertBefore(panel,board);else body.append(panel);}
 window.BigLWAPolitcWerk?.mount();
 form.addEventListener('submit',async ev=>{
  ev.preventDefault();const uid=own(),value=input.value.trim();if(!uid){state.textContent='Sign in to save a location.';return;}
  if(value&&!cityOf(value)){state.textContent='Enter a city or region, not a street address.';return;}
  save.disabled=true;
  try{const saved=await window.BigLWAUserDirectory.saveProfileLocation(value);if(own()!==uid)return;input.value=saved;state.textContent='Profile location saved.';lastPlace='';tick();}
  catch(error){state.textContent=error?.message||'Location could not be saved.';}finally{save.disabled=false;}
 });
 check.addEventListener('change',()=>{const uid=own();if(!uid){check.checked=false;return;}write(optKey(uid),check.checked);localAttempt=0;void refreshLocal(true);render();});
 return panel;
}
function render(){
 const uid=own();if(!uid)return;
 const place=location(),city=cityOf(place),enabled=uid&&read(optKey(uid),false)===true,active=enabled&&local.key===uid+'|'+place;
 const host=pulseCard();
 const rosterKey=[uid,place,JSON.stringify(savedZips()),read(selectedZipKey(uid),''),governorLoading,governorRecord(federalState(place))?.checked||'',mayors?.checked||'',mayorLoading,federal?.asOf||'',!!federalAttempt&&!federalLoading,new Date().toISOString().slice(0,10),localElectionDay()].join('|');
 const tile=$('#studioApp #politc');if(tile)tile.classList.toggle('has-civic-location',Boolean(city));
 if(host){
  const expanded=tile?.classList.contains('widget-is-expanded');
  const key=JSON.stringify([lawData?.checkedAt,lawPending,lawScope,expanded,expanded?briefing?.checkedAt:null,expanded?briefingPending:null,rosterKey,national?.checkedAt,national?.congress?.state,national?.project2025?.state,nationalPending,nationalAttempt>0,national?Date.now()-Date.parse(national.checkedAt)>900000:false,place,enabled,active?(expanded?local.rows:local.rows[0]):null,active?local.status:'']);
  if(host.dataset.renderKey!==key){
   host.dataset.renderKey=key;
   if(expanded){renderBriefing(host,place,city,enabled,active)}else{
   const wasFederalOpen=host.querySelector('.politique-thumbnail-federal')?.open===true,wasNationalOpen=host.querySelector('.politique-national')?.open===true;
   const federalDetails=el('details','politique-thumbnail-federal');
   federalDetails.append(el('summary','','Federal officeholders'+(federalState(place)?' · '+federalState(place):'')));
   federalDetails.addEventListener('toggle',()=>{if(federalDetails.open&&!federalDetails.querySelector('.politique-officials'))federalDetails.append(federalOfficials(place));});
   host.replaceChildren(federalDetails);if(wasFederalOpen){federalDetails.open=true;federalDetails.append(federalOfficials(place));}
   const leaders=localLeaders(place,true);if(leaders)host.prepend(leaders);const picker=locationPicker(true);if(picker)host.prepend(picker);else if(city)host.prepend(el('small','politique-thumbnail-place',place));
   const trackers=el('details','politique-national');
   trackers.append(el('summary','','National updates & Pendulum'));appendNational(trackers);trackers.open=wasNationalOpen;host.append(trackers);
   if(active&&local.rows.length){const row=local.rows[0];host.append(el('small','','Local · '+city),link(row.title,row.url));}
   else if(city&&enabled)host.append(el('small','',active?local.status:'Local coverage is being checked.'));
   const open=el('button','politique-thumbnail-open',place?'Open Politique →':'Set your location →');open.type='button';open.dataset.open='politc';host.append(lawReview(place,true),open);
   }
  }
 }
 const desk=localDesk();if(!desk)return;
 const lawKey=JSON.stringify([place,lawScope,lawData?.checkedAt,lawPending]);
 if(desk.dataset.lawKey!==lawKey){desk.dataset.lawKey=lawKey;desk.querySelector('.politique-law-review')?.remove();desk.querySelector('.politique-local-controls')?.after(lawReview(place));}
 if(desk.dataset.roster!==rosterKey){
  desk.dataset.roster=rosterKey;
  desk.querySelector('.politique-local-leaders')?.remove();
  const leaders=localLeaders(place);if(leaders)desk.querySelector('.politique-local-controls h3').after(leaders);
  desk.querySelector('.politique-mayor-election')?.remove();const election=mayorElectionCard(place);if(election)(leaders||desk.querySelector('.politique-local-controls h3')).after(election);
  const zipList=$('.politique-zip-list',desk);if(zipList){
   zipList.replaceChildren();const picker=locationPicker();if(picker)zipList.append(picker);
   for(const row of savedZips()){const item=el('div','politique-local-item'),remove=el('button','','Remove');remove.type='button';remove.setAttribute('aria-label','Remove '+row.zip+' '+row.place);item.append(el('span','',row.zip+' · '+row.place),remove);zipList.append(item);remove.addEventListener('click',()=>{if(uid!==own())return;write(zipKey(uid),savedZips().filter(r=>zipId(r)!==zipId(row)));if(read(selectedZipKey(uid),'')===zipId(row))write(selectedZipKey(uid),'');lastPlace='';tick();});}
  }
  desk.querySelector('.politique-officials')?.remove();desk.append(federalOfficials(place));if(!desk.querySelector('.politique-civic-map'))desk.append(civicMapPanel());
  window.BigLWAPolitcWerk?.mount();
 }
 const input=$('input[name=location]',desk),check=$('input[type=checkbox]',desk),list=$('.politique-local-results',desk);
 const profilePlace=profileLocation();if(input!==document.activeElement&&input.dataset.savedPlace!==profilePlace){input.value=profilePlace;input.dataset.savedPlace=profilePlace;}
 check.checked=!!enabled;
 const key=JSON.stringify([uid,place,enabled,active?local.rows:[],active?local.status:'']);
 if(list.dataset.renderKey===key)return;
 list.dataset.renderKey=key;list.replaceChildren();
 if(enabled&&city){
  list.append(el('p','',active?local.status:'Checking local coverage…'));
  if(active)for(const row of local.rows){const item=el('div','politique-local-item');item.append(link(row.title,row.url),el('small','',row.domain+(seenStamp(row.seen)?' · Indexed '+seenStamp(row.seen):'')));list.append(item);}
 }
 if(place&&!city)list.append(el('p','','Use a city or region name to enable local news.'));
 if(city){
  const q=encodeURIComponent(place+' city council official government');
  list.append(link('Find local government & council records','https://www.google.com/search?q='+q),link('Election offices and voter information','https://www.eac.gov/voters'));
 }
}
function tick(){
 if(document.hidden)return;
 const uid=own(),place=location();
 if(uid!==lastUid||place!==lastPlace){lastUid=uid;lastPlace=place;local={key:'',rows:[],status:''};localAttempt=0;}
 const card=$('#studioApp #politc'),module=$('#moduleWorkspace[data-module-key="politc"]');
 const visible=node=>node&&node.getClientRects().length>0&&!node.closest('[hidden],.widget-is-minimized');
 if(!uid){
  if(card){$('.politique-studio-pulse',card)?.remove();card.classList.remove('has-civic-location')}
  const desk=$('#politiqueLocalDesk'),werk=desk?.querySelector('#politcWerk');if(werk)desk.after(werk);
  desk?.remove();window.BigLWAPolitcWerk?.mount();districtChoices.clear();return;
 }
 if(!visible(card)&&!visible(module))return;
 if(visible(card)&&card.classList.contains('widget-is-expanded'))void refreshBriefing();
 fetchLaw();
 void refreshFederal();
 if(cityOf(place)&&federalState(place)&&place.includes(','))void refreshMayors();
 if(federalState(place))void refreshGovernors();
 const cached=read('biglwaPolitcLastVerified');
 if(validNational(cached)&&(!national||Date.parse(cached.checkedAt)>Date.parse(national.checkedAt)))national=cached;
 render();
 if(visible(card)&&!visible(module)&&(!national||Date.now()-Date.parse(national.checkedAt)>900000))void refreshNational();
 void refreshLocal();
}
document.addEventListener('biglwa:module-open',()=>setTimeout(tick,0));
document.addEventListener('biglwa:module-close',()=>setTimeout(tick,0));
for(const event of ['biglwa:profile-location-saved','biglwa:customization-remote','biglwa:studio-update','pageshow'])window.addEventListener(event,()=>setTimeout(tick,0));
document.addEventListener('click',event=>{if(event.target.closest?.('#politc [data-expand-widget]'))setTimeout(tick,0)},true);
document.addEventListener('visibilitychange',tick);
setInterval(tick,5000);setTimeout(tick,0);
})();
