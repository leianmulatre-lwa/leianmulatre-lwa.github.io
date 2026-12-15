/* BIGLWA section-aware scroll assistant: no wheel/touch hijacking. */
(()=>{
'use strict';
if(window.BigLWAScrollAssistant)return;
const qs=(sel,root=document)=>[...root.querySelectorAll(sel)];
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
let root=null,prev=null,next=null,label=null,frame=0,dirty=true,items=[],positions=[],observedWorkspace=null,observedWidth=NaN,observedHeight=NaN,layoutObserver=null,previousTarget=null,nextTarget=null;
function targets(){
 const workspace=document.querySelector('#studioApp.is-active #moduleWorkspace:not([hidden])');
 let nodes=workspace
  ?qs('#moduleWorkspaceBody > .module-heading h1,#moduleWorkspaceBody > .module-heading h2,#moduleWorkspaceBody > section[id] > h2,#moduleWorkspaceBody > .module-grid > section[id] > h2',workspace)
  :document.querySelector('#studioApp')?[]:qs('main > section[id] > .section-head > h2,main > section[id] > h2,main > section[id] > h1');
 const seen=new Set();
 return nodes.filter(node=>{
  const section=node.closest('section[id]')||node.closest('.module-heading');
  if(!section||seen.has(section)||!node.isConnected||node.closest('[hidden],[aria-hidden="true"]')||node.getBoundingClientRect().height<=0)return false;
  seen.add(section);return true;
 });
}
function jump(el){
 if(!el?.isConnected)return;
 const top=Math.max(0,window.scrollY+el.getBoundingClientRect().top-86);
 window.scrollTo({top,behavior:reduced()?'instant':'smooth'});
}
function update(){
 frame=0;
 if(!root)return;
 if(dirty){dirty=false;items=targets();const y=window.scrollY;positions=items.map(el=>y+el.getBoundingClientRect().top);}
 if(items.length<2){previousTarget=null;nextTarget=null;if(!root.hidden)root.hidden=true;return}
 const threshold=window.scrollY+95;
 let current=0;for(let i=0;i<positions.length;i++)if(positions[i]<=threshold)current=i;
 const previousIndex=Math.max(0,current-1),nextIndex=Math.min(items.length-1,current+1);
 const atStart=threshold<=positions[0],atEnd=current>=items.length-1;
 if(prev.disabled!==atStart)prev.disabled=atStart;if(next.disabled!==atEnd)next.disabled=atEnd;
 previousTarget=items[previousIndex];nextTarget=items[nextIndex];
 const title='Next: '+String(nextTarget?.textContent||'section').trim().slice(0,70);if(next.title!==title)next.title=title;
 const text='Sections '+(current+1)+' / '+items.length;
 if(label.textContent!==text)label.textContent=text;
 if(root.hidden)root.hidden=false;
}
let last=0;
function schedule(){
 if(frame)return;
 const now=performance.now();
 const wait=Math.max(0,120-(now-last));
 frame=wait?setTimeout(()=>{frame=0;last=performance.now();update()},wait):requestAnimationFrame(()=>{frame=0;last=performance.now();update()});
}
function invalidate(){
 dirty=true;
 const ws=document.querySelector('#moduleWorkspace:not([hidden])')||(!document.querySelector('#studioApp')?document.querySelector('main'):null);
 if(ws!==observedWorkspace){
  layoutObserver?.disconnect();observedWorkspace=ws;observedWidth=NaN;observedHeight=NaN;
  if(ws)layoutObserver?.observe(ws);
 }
 schedule();
}
function mount(){
 if(root)return;
 const css=document.createElement('style');css.id='biglwaScrollAssistantCSS';
 css.textContent=[
 'html{scroll-padding-top:86px;scroll-behavior:smooth}',
 '#moduleWorkspace .module-heading,main h1,main h2,main h3{scroll-margin-top:86px}',
 '.biglwa-scroll-assistant{position:fixed;right:clamp(9px,2vw,22px);bottom:clamp(12px,3vh,27px);z-index:9100;display:flex;align-items:center;gap:5px;padding:6px;border:1px solid rgba(89,63,70,.26);border-radius:13px;background:rgba(255,251,246,.96);color:#503944;box-shadow:0 7px 20px rgba(35,17,23,.18);font:700 10px/1.2 system-ui}',
 '.biglwa-scroll-assistant[hidden]{display:none!important}',
 '.biglwa-scroll-assistant span{padding:3px 6px;white-space:nowrap}',
 '.biglwa-scroll-assistant button{display:grid;place-items:center;width:29px;height:29px;border:1px solid #cbb6bd;border-radius:7px;background:#f4e5e8;color:#603c51;cursor:pointer;font:900 17px/1 system-ui}',
 '.biglwa-scroll-assistant button:disabled{opacity:.32;cursor:default}',
 '.biglwa-scroll-assistant button:not(:disabled):hover{background:#e9d0dd}',
 '.biglwa-scroll-assistant button:focus-visible{outline:2px solid #7b4774;outline-offset:2px}',
 '@media(max-width:640px){.biglwa-scroll-assistant{bottom:10px;right:8px;padding:4px}}',
 '@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}}'
 ].join('\n');document.head.append(css);
 root=document.createElement('nav');root.className='biglwa-scroll-assistant';root.hidden=true;
 root.setAttribute('aria-label','Smooth navigation between page headings');
 prev=document.createElement('button');prev.type='button';prev.textContent='↑';prev.setAttribute('aria-label','Previous heading');
 next=document.createElement('button');next.type='button';next.textContent='↓';next.setAttribute('aria-label','Next heading');
 label=document.createElement('span');label.textContent='Sections';root.append(prev,label,next);document.body.append(root);
 prev.onclick=()=>jump(previousTarget);next.onclick=()=>jump(nextTarget);
 if(typeof ResizeObserver==='function')layoutObserver=new ResizeObserver(entries=>{
  const rect=entries[0]?.contentRect;if(!rect)return;
  const width=rect.width,height=rect.height;
  // First notification follows the initial measurement. It is not a resize.
  if(!Number.isFinite(observedWidth)||!Number.isFinite(observedHeight)){
   observedWidth=width;observedHeight=height;return;
  }
  if(Math.abs(width-observedWidth)>.5||Math.abs(height-observedHeight)>.5){
   observedWidth=width;observedHeight=height;invalidate();
  }
 });
 const headingSelector='.module-heading,section[id],#moduleWorkspace,#moduleWorkspaceBody,main';
 new MutationObserver(records=>{
  if(records.some(r=>!root.contains(r.target)&&(r.target.matches?.(headingSelector)||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(headingSelector)||n.querySelector?.('.module-heading,section[id]'))))))invalidate();
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','data-module-key']});
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',invalidate,{passive:true});
 document.addEventListener('biglwa:module-open',invalidate);
 document.addEventListener('biglwa:module-close',invalidate);
 window.addEventListener('popstate',invalidate);
 document.fonts?.ready?.then(invalidate);invalidate();
}
window.BigLWAScrollAssistant={refresh:invalidate};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
else mount();
})();