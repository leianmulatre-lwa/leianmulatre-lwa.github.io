/* BIG LWA Studio — stable free-placement Pinterest columns, Oct 2026.
 * Never use a CSS grid track to infer a card's own height.
 * Each visible widget is measured at its final column width and positioned
 * below the preceding card in that column. Collapsed cards are included.
 * Dragging changes saved coordinates only, not the widget's mounted DOM. */
(()=>{'use strict';
 if(window.__biglwaSpatialDragV3)return;
 window.__biglwaSpatialDragV3=true;
 const APP='#studioApp',GAP=14,MIN_HEIGHT=46;
 const own=()=>String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'').trim();
 const isPreview=()=>document.documentElement.classList.contains('biglwa-preview-mode');
 const mayEdit=()=>isPreview()?!!window.BigLWAPreviewArrangement?.mayArrange?.():!!own()&&window.__biglwaPublicStorageView!==true;
 const mayLayout=()=>mayEdit()||(isPreview()&&!!window.BigLWAPreviewArrangement?.active?.());
 const savePlacement=parent=>{if(isPreview()){if(!mayEdit())return false;return window.BigLWAPreviewArrangement?.save?.({positions:Object.fromEntries(cards(parent).map(el=>[el.dataset.widgetId,el.dataset.biglwaGridPosition]).filter(([,p])=>p))});}return window.BigLWAStudioLayout?.save?.();};
 const findParent=()=>document.querySelector(APP+' .masonry');
 function syncBodyEdges(parent){
  const main=parent?.closest('.main'),hero=main?.querySelector(':scope > .hero');
  if(!document.body.classList.contains('biglwa-sidebar-hidden')||!main||!hero){
   if(parent?.dataset.biglwaHeroEdgeSync==='1'){
    for(const property of ['margin-left','margin-right','width','max-width'])parent.style.removeProperty(property);
    delete parent.dataset.biglwaHeroEdgeSync;
   }
   return;
  }
  const mainRect=main.getBoundingClientRect(),heroRect=hero.getBoundingClientRect();
  const mainStyle=getComputedStyle(main),heroStyle=getComputedStyle(hero);
  const px=(style,property)=>Math.max(0,parseFloat(style.getPropertyValue(property))||0);
  const contentLeft=mainRect.left+px(mainStyle,'border-left-width')+px(mainStyle,'padding-left');
  const contentRight=mainRect.right-px(mainStyle,'border-right-width')-px(mainStyle,'padding-right');
  const heroLeft=heroRect.left+px(heroStyle,'border-left-width')+px(heroStyle,'padding-left');
  const heroRight=heroRect.right-px(heroStyle,'border-right-width')-px(heroStyle,'padding-right');
  const left=Math.max(0,heroLeft-contentLeft),right=Math.max(0,contentRight-heroRight);
  const gutters=Math.max(0,left+right);
  parent.style.setProperty('margin-left',left+'px','important');
  parent.style.setProperty('margin-right',right+'px','important');
  parent.style.setProperty('width','calc(100% - '+gutters+'px)','important');
  parent.style.setProperty('max-width','calc(100% - '+gutters+'px)','important');
  parent.dataset.biglwaHeroEdgeSync='1';
 }
 const raf=callback=>typeof requestAnimationFrame==='function'?requestAnimationFrame(callback):setTimeout(callback,0);
 const columns=()=>{
  const matches=query=>typeof window.matchMedia==='function'&&window.matchMedia(query).matches;
  const parent=findParent(),available=parent?.clientWidth||parent?.getBoundingClientRect().width||0;
  // Portrait phones have room for two compact Body widgets. The old 468px
  // threshold forced almost every phone into one column even after the rail
  // stopped reserving width; keep a safety floor for genuinely narrow embeds.
  if(matches('(pointer:coarse) and (orientation:portrait) and (max-width:700px)'))
   return available>=194?2:1;
  if(document.documentElement.classList.contains('biglwa-ios')){
   // Match the CSS 3 x 208px + 2 x 8px threshold; use actual available width.
   if(available>=640&&matches('(orientation:landscape)'))return 3;
   return available>=468?2:1;
  }
  return matches('(max-width:620px)')?1:matches('(max-width:980px)')?2:4;
 };
 const widePolitique=el=>el?.id==='politc'&&el.classList.contains('widget-is-expanded');
 const rowMode=count=>count>=2&&document.documentElement.classList.contains('biglwa-ios')&&typeof window.matchMedia==='function'&&window.matchMedia('(orientation:landscape)').matches;
 const standalone=el=>el?.matches?.('[data-sv-standalone],[data-sv-paper]');
 const cardKey=el=>el.dataset.widgetId||'standalone:'+String(el.dataset.svStandalone||el.dataset.svPaper||'');
 const isCard=el=>!!(el?.dataset?.widgetId||standalone(el))&&el.parentElement?.matches(APP+' .masonry');
 const shown=el=>isCard(el)&&!el.hidden&&!el.classList.contains('widget-is-minimized')
  &&getComputedStyle(el).display!=='none';
 const cards=parent=>[...parent.children].filter(shown);
 // Store standalone stationery placement privately, independently for desktop and mobile.
 const standaloneKey=()=> 'biglwaStandalonePlacementV1:'+own()+':'+(document.documentElement.classList.contains('biglwa-ios')||window.matchMedia('(max-width:980px), (pointer:coarse)').matches?'mobile':'desktop');
 const standaloneSlots=()=>{try{return JSON.parse(localStorage.getItem(standaloneKey())||'{}')||{}}catch{return {}}};
 const slot=el=>{
  const raw=standalone(el)?(!isPreview()&&own()?standaloneSlots()[cardKey(el)]:''):el.dataset.biglwaGridPosition;
  const match=/^(\d+):(\d+)$/.exec(raw||'');
  if(!match)return null;
  const row=Number(match[1]),col=Number(match[2]);
  return row>=1&&row<=999&&col>=1&&col<=6?{row,col}:null;
 };
 const measured=el=>{
  // offsetHeight is untransformed and unaffected by hover scaling.
  // scrollHeight ensures content cannot paint outside the measured card.
  const rect=el.getBoundingClientRect();
  return Math.max(MIN_HEIGHT,Math.ceil(el.offsetHeight||0),
   Math.ceil(el.scrollHeight||0),Math.ceil(rect.height||0));
 };
 let drag=null,queued=false,observedParent=null,observer=null,resize=null,observedCards=new Set(),width=0,recentHandleTap=null,heroTapCandidate=null;
 const note=message=>{const el=document.querySelector('#biglwaStudioOrderStatus');if(el)el.textContent=message};
 const canPin=()=>!isPreview()&&!!own()&&window.__biglwaPublicStorageView!==true;
 const pinStyle=document.createElement('style');pinStyle.id='biglwa-widget-pin-style';
 pinStyle.textContent='#studioApp .widget-drag-handle.is-pinned{background:rgba(47,128,237,.13)!important;border:1px solid rgba(47,128,237,.55)!important;color:#2f80ed!important}#studioApp .widget-drag-handle.is-pinned>svg:first-child{opacity:0!important}#studioApp .widget-drag-handle>.studio-widget-pin-glyph{position:absolute!important;inset:0!important;display:grid!important;place-items:center!important;width:100%!important;height:100%!important;pointer-events:none!important}#studioApp .widget-drag-handle>.studio-widget-pin-glyph svg{display:block!important;width:14px!important;height:14px!important}';
 if(!document.getElementById(pinStyle.id))document.head.append(pinStyle);
 const syncPinnedVisual=widget=>{
  const handle=widget?.querySelector?.(':scope>[data-studio-drag-handle]');if(!handle)return;
  const pinned=widget.dataset.studioPinned==='true';handle.classList.toggle('is-pinned',pinned);
  let marker=handle.querySelector(':scope>.studio-widget-pin-glyph');
  if(pinned&&!marker){marker=document.createElement('span');marker.className='studio-widget-pin-glyph';marker.setAttribute('aria-hidden','true');marker.innerHTML='<svg viewBox="0 0 18 18" fill="none"><path d="M6 1.8h6l-.7 4.1 2.1 2.3v1.2H4.6V8.2l2.1-2.3L6 1.8Z" fill="#2F80ED" stroke="#1764C5" stroke-width=".7" stroke-linejoin="round"/><path d="M9 9.4v6.3" stroke="#1764C5" stroke-width="1.8" stroke-linecap="round"/></svg>';handle.append(marker)}
  else if(!pinned)marker?.remove();
  const label=widget.dataset.widgetLabel||widget.dataset.widgetId||'widget';
  handle.title=pinned?'Pinned · double-tap to unpin':'Drag to move · double-tap to pin';
  handle.setAttribute('aria-label',pinned?'Unpin '+label:'Move '+label+' · double-tap to pin');
 };
 const syncPinnedVisuals=()=>document.querySelectorAll(APP+' [data-widget-id]').forEach(syncPinnedVisual);
 const toggleWidgetPin=widget=>{
  if(!canPin()||!widget?.dataset?.widgetId)return;
  const next=widget.dataset.studioPinned!=='true';
  if(next)widget.dataset.studioPinned='true';else delete widget.dataset.studioPinned;
  syncPinnedVisual(widget);window.BigLWAStudioLayout?.save?.();
  note((widget.dataset.widgetLabel||widget.dataset.widgetId)+(next?' pinned.':' unpinned.'));
 };
 document.addEventListener('biglwa:widget-pins-applied',syncPinnedVisuals);
 document.addEventListener('biglwa:widget-controls-ready',syncPinnedVisuals);

 const schedule=()=>{if(queued)return;queued=true;raf(()=>{queued=false;layout()})};
 // Read saved coordinates in row-major order without rewriting them during
 // orientation changes. Assign columns in reading order; each column packs independently.
 const rowOrder=(parent)=>cards(parent).map((el,index)=>({el,index,pos:slot(el)}))
  .sort((a,b)=>(a.pos?.row??1000000)-(b.pos?.row??1000000)||(a.pos?.col??1000000)-(b.pos?.col??1000000)||a.index-b.index);
 const rowsFor=(parent,count)=>{
  const order=rowOrder(parent),rows=[];
  for(let i=0;i<order.length;i+=count)rows.push(order.slice(i,i+count));
  return rows;
 };
 // Maintain a deterministic plan across ResizeObserver/media loads. Height
 // decides only the vertical offset, never which column contains a widget.
 let planOwner='',plans=new WeakMap();
 const bucketsFor=(parent,count)=>{
  if(planOwner!==own()){planOwner=own();plans=new WeakMap()}
  const visible=cards(parent);
  // Rebuild the same plan from saved slots and stable DOM order on every pass.
  // Do not let a widget's early mount order become its permanent column.
  let parentPlans=plans.get(parent);if(!parentPlans){parentPlans=new Map();plans.set(parent,parentPlans)}
  const previous=parentPlans.get(count)||new Map(),next=new Map(previous);
  const buckets=Array.from({length:count},()=>[]),unassigned=[];
  visible.forEach((el,index)=>{
   const pos=slot(el),key=cardKey(el),raw=el.dataset.biglwaGridPosition||'',cached=previous.get(key);
   const item={el,index,row:pos?.row??1000000+index,raw,key};
   if(pos){buckets[(pos.col-1)%count].push(item);return}
   unassigned.push(item);
  });
  buckets.forEach(items=>items.sort((a,b)=>a.row-b.row||a.index-b.index));
  // First-time widgets join the least populated column, not the shortest
  // measured one: changing text, media, or collapse height cannot reshuffle.
  const guide=parent.querySelector(':scope > .manifesto-card.is-skeleton-open');
  const reserve=!!guide&&getComputedStyle(guide).display!=='none'&&count>1;
  const stationery=reserve?unassigned.filter(item=>standalone(item.el)):[];
  for(const item of unassigned.filter(item=>!stationery.includes(item))){
   let chosen=0;
   for(let i=1;i<count;i++)if(buckets[i].length<buckets[chosen].length)chosen=i;
   buckets[chosen].push(item);
  }
  // New stationery begins to the right of the pinned Key. Existing cards in that
  // column are packed below it, preserving their relative order and saved slots.
  if(stationery.length)buckets[1].unshift(...stationery.reverse());
  // If four cards are visible on desktop, all four tracks must be occupied.
  // Migrate only what is necessary, taking the bottom card from a donor
  // without reordering the DOM or persisting any automatic movement.
  if(visible.length>=count&&count>1){
   for(let col=0;col<count;col++)if(!buckets[col].length){
    let donor=-1;
    for(let j=0;j<count;j++)if(buckets[j].length>1&&(donor<0||buckets[j].length>=buckets[donor].length))donor=j;
    if(donor>=0)buckets[col].push(buckets[donor].pop());
   }
  }
  buckets.forEach((items,col)=>items.forEach(item=>next.set(item.key,{col,raw:item.raw})));
  parentPlans.set(count,next);
  return buckets;
 };
 const watch=parent=>{
  if(observedParent===parent)return;
  observer?.disconnect();resize?.disconnect();observedCards.clear();
  observedParent=parent;
  width=parent.getBoundingClientRect().width;
  if(typeof ResizeObserver==='function'){
   resize=new ResizeObserver(entries=>{
    // The parent height changes during every layout; only WIDTH matters.
    if(entries.some(entry=>entry.target!==parent)){schedule();return}
    const next=parent.getBoundingClientRect().width;
    if(Math.abs(next-width)>1){width=next;schedule()}
   });
   resize.observe(parent);
   const main=parent.closest('.main'),hero=main?.querySelector(':scope > .hero');
   if(main)resize.observe(main);
   if(hero)resize.observe(hero);
  }
  observer=new MutationObserver(records=>{
   if(records.some(r=>(r.type==='childList'&&r.target===parent)||
    (r.type==='attributes'&&r.target.parentElement===parent)))schedule();
  });
  observer.observe(parent,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-widget-id','data-biglwa-grid-position','hidden']});
 };
 function resetLayout(parent){
  parent.classList.remove('biglwa-free-layout');
  delete parent.dataset.studioBodyColumns;
  parent.style.removeProperty('height');
  for(const el of [...parent.children].filter(el=>isCard(el)||el.matches?.('.manifesto-card'))){
   for(const key of ['position','left','top','width','grid-row-start','grid-row-end','grid-column-start','grid-column-end'])
    el.style.removeProperty(key);
  }
 }
 function layout(){
  const parent=findParent();
  if(!parent)return;
  syncBodyEdges(parent);
  watch(parent);
  if(parent.hasAttribute('data-sv-slide')||parent.hasAttribute('data-sv-icons')){if(parent.classList.contains('biglwa-free-layout'))resetLayout(parent);return;}
  if(!mayLayout()){if(parent.classList.contains('biglwa-free-layout'))resetLayout(parent);return;}
  // The module router hides Studio's masonry while other pages are open.
  // Never measure its 0px hidden box or write stale widths back into widgets.
  // A route-close event below schedules fresh measurements after Studio returns.
  const main=parent.closest('.main');
  if(main?.classList.contains('module-view')||!(parent.clientWidth||parent.getBoundingClientRect().width)||
     getComputedStyle(parent).display==='none')return;
  const count=columns(),rowPacked=rowMode(count);
  const expanded=cards(parent).find(widePolitique);
  const enabled=!!expanded||count===4||rowPacked||!!parent.querySelector(':scope > [data-widget-id][data-biglwa-grid-position],:scope > [data-sv-standalone],:scope > [data-sv-paper]');
  if(!enabled){if(parent.classList.contains('biglwa-free-layout'))resetLayout(parent);return}
  parent.classList.add('biglwa-free-layout');
  parent.dataset.studioBodyColumns=String(count);
  const total=Math.max(1,parent.clientWidth||parent.getBoundingClientRect().width||960);
  const columnWidth=Math.max(90,(total-GAP*(count-1))/count);
  const hasStationery=cards(parent).some(standalone);
  const packRows=rowPacked&&!expanded&&!hasStationery;
  const groups=packRows?rowsFor(parent,count):bucketsFor(parent,count);
  const span=expanded?Math.min(2,count):1;
  // Width must be set BEFORE measuring height. The previous implementation
  // measured from self-referential grid-row spans and caused stacked overlays.
  for(const el of cards(parent)){
   el.style.setProperty('position','absolute','important');
   el.style.setProperty('width',(el===expanded?span*columnWidth+(span-1)*GAP:columnWidth)+'px','important');
   if(el===expanded){el.style.setProperty('right','auto','important');el.style.setProperty('bottom','auto','important');el.style.setProperty('z-index','auto','important');el.style.setProperty('overflow','visible','important')}
   else if(el.id==='politc'){for(const prop of ['right','bottom','z-index','overflow'])el.style.removeProperty(prop)}
   el.style.setProperty('box-sizing','border-box','important');
   el.style.removeProperty('grid-row-start');
   el.style.removeProperty('grid-row-end');
   el.style.removeProperty('grid-column-start');
   el.style.removeProperty('grid-column-end');
   if(resize&&!observedCards.has(el)){observedCards.add(el);resize.observe(el)}
  }
  const guide=parent.querySelector(':scope > .manifesto-card.is-skeleton-open');
  let guideHeight=0;
  if(guide&&getComputedStyle(guide).display!=='none'){
   guide.style.setProperty('position','absolute','important');
   guide.style.setProperty('width',columnWidth+'px','important');
   guide.style.setProperty('left','0px','important');guide.style.setProperty('top','0px','important');
   // A scrollable Skeleton Key only reserves its PAINTED height; accordion
   // scrollHeight includes hidden content and would push widgets far away.
   guideHeight=Math.max(MIN_HEIGHT,Math.ceil(guide.offsetHeight||0),
    Math.ceil(guide.getBoundingClientRect().height||0))+GAP;
   if(resize&&!observedCards.has(guide)){observedCards.add(guide);resize.observe(guide)}
  }
  if(drag)return;
  let maxHeight=Math.max(0,guideHeight-GAP);
  if(expanded){
   const home=groups.findIndex(items=>items.some(item=>item.el===expanded));
   const start=Math.max(0,Math.min(home,count-span));
   const tops=Array(count).fill(0);tops[0]=guideHeight;
   const queues=groups.map(items=>items.slice());
   const place=(el,col,top)=>{el.style.setProperty('left',col*(columnWidth+GAP)+'px','important');el.style.setProperty('top',top+'px','important');return top+measured(el)+GAP};
   // Place the preceding cards in the original column, then use any fitting
   // space in the neighboring column before reserving both tracks.
   while(queues[home].length&&queues[home][0].el!==expanded)tops[home]=place(queues[home].shift().el,home,tops[home]);
   queues[home].shift();
   for(let col=start;col<start+span;col++)if(col!==home){
    while(queues[col].length&&tops[col]+measured(queues[col][0].el)+GAP<=tops[home])tops[col]=place(queues[col].shift().el,col,tops[col]);
   }
   const top=Math.max(...tops.slice(start,start+span));
   const bottom=place(expanded,start,top);
   for(let col=start;col<start+span;col++)tops[col]=bottom;
   queues.forEach((items,col)=>items.forEach(({el})=>{tops[col]=place(el,col,tops[col])}));
   maxHeight=Math.max(maxHeight,...tops.map(top=>Math.max(0,top-GAP)));
  }else if(packRows){
   const tops=Array(count).fill(0);tops[0]=guideHeight;
   groups.forEach(items=>{
    items.forEach(({el},col)=>{
     el.style.setProperty('left',col*(columnWidth+GAP)+'px','important');
     el.style.setProperty('top',tops[col]+'px','important');
     tops[col]+=measured(el)+GAP;
    });
   });
   maxHeight=Math.max(maxHeight,...tops.map(top=>Math.max(0,top-GAP)));
  }else groups.forEach((items,col)=>{
   let top=col===0?guideHeight:0;
   const left=col*(columnWidth+GAP);
   items.forEach(({el})=>{
    const height=measured(el);
    el.style.setProperty('left',left+'px','important');
    el.style.setProperty('top',top+'px','important');
    // No fixed widget height: actual content and yellow collapse determine it.
    top+=height+GAP;
   });
   maxHeight=Math.max(maxHeight,Math.max(0,top-GAP));
  });
  parent.style.setProperty('height',Math.ceil(maxHeight)+'px','important');
  for(const el of [...observedCards])
   if(!el.isConnected||el.parentElement!==parent||(!shown(el)&&el!==guide)){
    resize?.unobserve(el);observedCards.delete(el);
   }
 }
 const selection=(parent,x,y,moving)=>{
  const count=columns(),bounds=parent.getBoundingClientRect();
  const col=Math.max(0,Math.min(count-1,Math.floor((x-bounds.left)/Math.max(1,bounds.width)*count)));
  if(rowMode(count)&&!cards(parent).some(standalone)){
   const rows=rowsFor(parent,count);
   const column=rows.map(items=>items[col]).filter(Boolean);
   let row=column.findIndex(({el})=>{const r=el.getBoundingClientRect();return y<r.top+r.height/2});
   if(row<0)row=column.length;
   const target=column[row]?.el,order=rowOrder(parent).filter(v=>v.el!==moving);
   const index=target===moving?Math.min(row*count+col,order.length):target?order.findIndex(v=>v.el===target):Math.min(row*count+col,order.length);
   const top=target?.getBoundingClientRect().top??(column.length?column[column.length-1].el.getBoundingClientRect().bottom+GAP:bounds.top);
   return {col,index:Math.max(0,index),siblings:order,rowPacked:true,top};
  }
  const siblings=bucketsFor(parent,count)[col].filter(v=>v.el!==moving);
  let index=siblings.findIndex(({el})=>{
   const r=el.getBoundingClientRect();
   return y<r.top+r.height/2;
  });
  if(index<0)index=siblings.length;
  return {col,index,siblings};
 };
 const setDropPreview=(a)=>{
  const box=a.parent.getBoundingClientRect();
  const count=columns(),gap=GAP,w=Math.max(90,(box.width-gap*(count-1))/count);
  const {col,index,siblings}=a.selection;
  const next=siblings[index]?.el.getBoundingClientRect();
  const prev=siblings[index-1]?.el.getBoundingClientRect();
  const top=a.selection.rowPacked?a.selection.top:next?next.top:prev?prev.bottom+gap:box.top;
  a.target.style.left=(box.left+col*(w+gap))+'px';
  a.target.style.top=top+'px';
  a.target.style.width=w+'px';
  // The target is ALWAYS as tall as the real moving widget.
  a.target.style.height=a.height+'px';
 };
 const paintDrag=a=>{
  if(drag!==a)return;
  a.framePending=false;
  a.ghost.style.setProperty('translate',(a.x+window.scrollX-a.startX)+'px '+(a.y+window.scrollY-a.startY)+'px','important');
  a.selection=selection(a.parent,a.x,a.y,a.widget);
  if(!isPreview()&&!standalone(a.widget))window.BigLWAViews?.hover(a);
  setDropPreview(a);
 };
 const move=e=>{
  const a=drag;if(!a||a.pointerId!==e.pointerId)return;
  e.preventDefault();
  const samples=e.getCoalescedEvents?.();const latest=samples?.length?samples[samples.length-1]:e;
  a.x=latest.clientX;a.y=latest.clientY;
  if(Math.hypot(a.x-a.startClientX,a.y-a.startClientY)>8)recentHandleTap=null;
  if(!a.framePending){a.framePending=true;raf(()=>paintDrag(a))}
 };
 const down=e=>{
  if(!mayEdit()||e.button!==0||drag)return;
  const handle=e.target.closest?.('[data-studio-drag-handle]');
  const widget=handle?.closest?.('[data-widget-id],[data-sv-standalone],[data-sv-paper]');
  if(!handle||!widget)return;
  const now=performance.now(),prior=recentHandleTap;
  const sameTap=!!prior&&prior.handle===handle&&prior.widget===widget&&now-prior.time<420&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<28;
  if(sameTap&&canPin()){
   e.preventDefault();e.stopImmediatePropagation();recentHandleTap=null;toggleWidgetPin(widget);return;
  }
  if(widget.dataset.studioPinned==='true'){
   recentHandleTap=canPin()?{handle,widget,time:now,x:e.clientX,y:e.clientY}:null;
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  recentHandleTap=null;
  if(isPreview()&&standalone(widget))return;
  const parent=widget.parentElement;
  if(parent?.matches?.(APP+' .hero-widget-rail')&&canPin()){
   heroTapCandidate={handle,widget,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false};
   return;
  }
  if(!parent?.matches?.(APP+' .masonry')||parent.hasAttribute('data-sv-slide')||parent.hasAttribute('data-sv-icons')||!shown(widget)||widePolitique(widget))return;
  if(e.target.closest?.('input,textarea,select'))return;
  e.preventDefault();e.stopImmediatePropagation();
  layout();
  const r=widget.getBoundingClientRect(),height=measured(widget);
  const ghost=widget;
  const restore=['height','translate','z-index','transition','pointer-events'].map(k=>[k,widget.style.getPropertyValue(k),widget.style.getPropertyPriority(k)]);
  widget.classList.add('biglwa-spatial-ghost');
  for(const [k,v] of Object.entries({height:height+'px','z-index':'100000',transition:'none','pointer-events':'none'}))widget.style.setProperty(k,v,'important');
  const target=document.createElement('div');
  target.className='biglwa-spatial-target';target.setAttribute('aria-hidden','true');
  document.body.appendChild(target);
  parent.classList.add('biglwa-spatial-dragging');
  drag={handle,widget,parent,ghost,restore,target,height,startX:e.clientX+window.scrollX,startY:e.clientY+window.scrollY,
   startClientX:e.clientX,startClientY:e.clientY,pointerId:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top,
   selection:selection(parent,e.clientX,e.clientY,widget)};
  try{handle.setPointerCapture?.(e.pointerId)}catch{}
  drag.x=e.clientX;drag.y=e.clientY;paintDrag(drag);
 };
 const cleanup=()=>{
  const a=drag;drag=null;if(!a)return null;
  window.BigLWAViews?.cancel();
  a.target.remove();
  a.widget.classList.remove('biglwa-spatial-ghost');
  for(const [key,value,priority] of a.restore){if(value)a.widget.style.setProperty(key,value,priority);else a.widget.style.removeProperty(key)}
  a.parent.classList.remove('biglwa-spatial-dragging');
  try{a.handle.releasePointerCapture?.(a.pointerId)}catch{}
  return a;
 };
 const commit=a=>{
  const count=columns();
  if(rowMode(count)&&!cards(a.parent).some(standalone)){
   const order=rowOrder(a.parent).filter(item=>item.el!==a.widget);
   order.splice(a.selection.index,0,{el:a.widget});
   order.forEach(({el},i)=>{const pos=(Math.floor(i/count)+1)+':'+(i%count+1);if(el.dataset.biglwaGridPosition!==pos)el.dataset.biglwaGridPosition=pos});
   layout();savePlacement(a.parent);
   note((a.widget.dataset.widgetLabel||a.widget.dataset.widgetId)+' moved to position '+(a.selection.index+1)+'.');
   return;
  }
  const groups=bucketsFor(a.parent,count).map(list=>list.filter(item=>item.el!==a.widget));
  // Explicit moves are authoritative; invalidate projected columns before reflow.
  plans.get(a.parent)?.delete(count);
  groups[a.selection.col].splice(a.selection.index,0,{el:a.widget});
  const privateSlots=standaloneSlots();let changedStandalone=false;
  groups.forEach((list,c)=>list.forEach(({el},index)=>{
   // Slot migration: old sparse (row,col) values are compacted by column.
   // Each card keeps its node, iframe, player, event handlers and current data.
   const pos=(index+1)+':'+(c+1);
   if(standalone(el)){if(!isPreview()&&own()){privateSlots[cardKey(el)]=pos;changedStandalone=true;}return;}
   if(el.dataset.biglwaGridPosition!==pos)el.dataset.biglwaGridPosition=pos;
  }));
  if(changedStandalone)try{localStorage.setItem(standaloneKey(),JSON.stringify(privateSlots))}catch{note('Unable to save stationery placement.');return;}
  layout();
  savePlacement(a.parent);
  note((a.widget.dataset.widgetLabel||a.widget.dataset.widgetId)+' moved to column '+(a.selection.col+1)+', position '+(a.selection.index+1)+'.');
 };
 const up=(e,cancel=false)=>{
  if(!drag||drag.pointerId!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();
  const tapDistance=Math.hypot(e.clientX-drag.startClientX,e.clientY-drag.startClientY);
  if(!cancel&&tapDistance<8){
   const tapped=cleanup();if(tapped&&canPin())recentHandleTap={handle:tapped.handle,widget:tapped.widget,time:performance.now(),x:e.clientX,y:e.clientY};
   schedule();return;
  }
  recentHandleTap=null;
  if(!cancel){drag.x=e.clientX;drag.y=e.clientY;paintDrag(drag)}
  const grouped=!isPreview()&&!standalone(drag.widget)&&window.BigLWAViews?.drop(drag,cancel);
  const a=cleanup();
  if(grouped){schedule();return}
  const box=a.parent.getBoundingClientRect();
  if(!cancel&&mayEdit()&&e.clientX>=box.left-28&&e.clientX<=box.right+28&&e.clientY>=box.top-25&&e.clientY<=box.bottom+200)
   commit(a);
  schedule();
 };
 window.addEventListener('pointerdown',down,true);
 window.addEventListener('pointermove',move,true);
 window.addEventListener('pointermove',e=>{
  const candidate=heroTapCandidate;if(!candidate||candidate.pointerId!==e.pointerId)return;
  candidate.x=e.clientX;candidate.y=e.clientY;
  if(Math.hypot(candidate.x-candidate.startX,candidate.y-candidate.startY)>8){candidate.moved=true;recentHandleTap=null}
 },true);
 window.addEventListener('pointerup',e=>{
  const candidate=heroTapCandidate;if(!candidate||candidate.pointerId!==e.pointerId)return;
  heroTapCandidate=null;
  if(!candidate.moved&&canPin())recentHandleTap={handle:candidate.handle,widget:candidate.widget,time:performance.now(),x:e.clientX,y:e.clientY};
 },true);
 window.addEventListener('pointercancel',e=>{if(heroTapCandidate?.pointerId===e.pointerId)heroTapCandidate=null},true);
 window.addEventListener('pointerup',e=>up(e),true);
 window.addEventListener('pointercancel',e=>up(e,true),true);
 window.addEventListener('blur',()=>{if(drag){cleanup();schedule()}});
 window.addEventListener('resize',schedule,{passive:true});
 window.addEventListener('biglwa:studio-collapse-applied',schedule);
 window.addEventListener('biglwa:preview-arrangement-mode',()=>{if(drag&&!mayEdit())cleanup();schedule()});
 window.addEventListener('biglwa:public-mirror-ready',schedule);
 window.addEventListener('biglwa:public-profile-ended',schedule);
 window.addEventListener('biglwa:skeleton-layout-changed',schedule);
 window.addEventListener('biglwa:customization-remote',schedule);
 window.addEventListener('biglwa:account-storage-status',schedule);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
 // Observe the Studio mount, too: the account may hydrate after DOMContentLoaded.
 const lifecycle=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.(APP+' , .masonry, [data-widget-id]')||n.querySelector?.('.masonry')))))schedule()});
 lifecycle.observe(document.documentElement,{childList:true,subtree:true});
 const pinMountObserver=new MutationObserver(syncPinnedVisuals);pinMountObserver.observe(document.documentElement,{childList:true,subtree:true});
 for(const delay of [0,250,900,1800])setTimeout(syncPinnedVisuals,delay);
 // Module navigation changes visibility and available width without a window
 // resize; always recalculate on return with the same saved card positions.
 document.addEventListener('biglwa:module-close',schedule);
 document.addEventListener('biglwa:module-open',schedule);
 window.addEventListener('pageshow',schedule);
 window.addEventListener('popstate',schedule);
 // Some media previews resize after loading, without changing their parent.
 document.addEventListener('load',e=>{
  if(e.target.closest?.(APP+' .masonry'))schedule();
 },true);
 if(document.readyState==='loading')
  document.addEventListener('DOMContentLoaded',schedule,{once:true});
 else schedule();
})();
