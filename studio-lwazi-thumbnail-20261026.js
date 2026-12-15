/* BIG LWA Studio — horizontal, accessible Lwazi Workshop carousel.
   One continuous native-scrolling row of six real editor tiles, repeated once
   for a seamless loop. Browser artwork is decorative; controls stay clickable. */
(()=>{'use strict';
 if(window.__biglwaLwaziCarouselV4)return;
 window.__biglwaLwaziCarouselV4=true;
 const BLOCKS=[
  {name:'sqwibblR',id:'image-desk',icon:'/assets/bigapps/icons/sqwibblR.png?v=20261026-original-stitch-1'},
  {name:'visualizr',id:'visualizr',icon:'/assets/bigapps/icons/visualizr.png?v=20261026-stitched-v-2'},
  {name:'lightR',id:'photocraft',icon:'/assets/bigapps/icons/lightR.png?v=20261026-original-stitch-1'},
  {name:'paintR',id:'vectorcraft',icon:'/assets/bigapps/icons/paintR.png?v=20261026-original-stitch-1'},
  {name:'keyframeR',id:'effectcraft',icon:'/assets/bigapps/icons/keyframeR.png?v=20261026-original-stitch-1'},
  {name:'fileR',id:'pdfcraft',icon:'/assets/bigapps/icons/fileR.png?v=20261026-original-stitch-1'}
 ];
 const $=(selector,root=document)=>root.querySelector(selector);
 function openModule(key){
   if(typeof window.openBIGLWAModule==='function')return window.openBIGLWAModule(key);
   if(typeof window.BigLWAOpenModule==='function')return window.BigLWAOpenModule(key);
   $('#studioApp [data-sidebar-route="'+key+'"],#studioApp [data-open="'+key+'"]')?.click();
 }
 function openApp(app){
   if(app.id==='visualizr'){openModule('projects');return;}
   // Do not guess at the native editor's availability or race its manifest.
   const target=app.id;
   let finished=false;
   const cleanup=()=>document.removeEventListener('biglwa:craft-ready',onReady);
   function openIfReady(){
     if(typeof window.BigLWACraftLaunch!=='function')return false;
     if(window.BigLWACraftLaunch(target)){finished=true;cleanup();return true;}
     cleanup();finished=true;return false;
   }
   function onReady(){openIfReady();}
   document.addEventListener('biglwa:craft-ready',onReady);
   openModule('tools');
   // Allow a mounted Workshop to signal readiness before presenting errors.
   setTimeout(()=>{
     if(finished)return;
     const button=$('#studioApp #craftSuite [data-craft-open="'+target+'"]');
     if(button&&!button.disabled){button.click();finished=true;cleanup();}
   },650);
   setTimeout(()=>{
     if(finished)return;
     finished=true;cleanup();
     const status=$('#studioApp #craftInstallStatus');
     if(status)status.textContent='Workshop is unavailable or still loading. Use the R app tiles to review available engines.';
   },8500);
 }
 window.BigLWAOpenCraftApp=function(id){
   const app=BLOCKS.find(item=>item.id===id||item.name.toLowerCase()===String(id||'').toLowerCase());
   if(!app)return false;
   openApp(app);return true;
 };
 function tile(app,duplicate=false){
   const el=document.createElement('button');
   el.type='button';el.className='arcade-game-tile lwazi-block-tile';
   el.dataset.lwaziApp=app.id;
   el.setAttribute('aria-label','Open '+app.name+' in Lwazi');
   if(duplicate){el.tabIndex=-1;el.setAttribute('aria-hidden','true');}
   const image=document.createElement('img');
   image.src=app.icon;image.alt='';image.loading=duplicate?'lazy':'eager';
   image.decoding='async';image.width=160;image.height=160;
   const name=document.createElement('span');
   name.className='lwazi-block-name';name.textContent=app.name;
   el.append(image,name);
   el.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openApp(app)});
   return el;
 }
 function mount(){
   const card=$('#studioApp #tools')||$('#studioApp article.card[data-widget="tools"]');
   if(!card)return;
   if($('.lwazi-cabinet-thumb [data-lwazi-carousel-version="4"]',card))return;
   const existing=$('.lwazi-cabinet-thumb',card);
   if(existing)existing.remove(); // retire only the old thumbnail, not Workshop.
   const frame=document.createElement('div');
   frame.className='lwazi-cabinet-thumb';
   frame.setAttribute('role','group');
   frame.setAttribute('aria-label','Lwazi Workshop: choose an app from the animated carousel');
   const viewport=document.createElement('div');
   viewport.className='arcade-library-viewport';
   viewport.dataset.lwaziCarouselVersion='4';
   viewport.tabIndex=0;
   viewport.setAttribute('role','region');
   viewport.setAttribute('aria-label','Lwazi creative apps — horizontal carousel; use arrow keys or swipe');
   const track=document.createElement('div');
   track.className='arcade-track lwazi-horizontal-track';
   BLOCKS.forEach(app=>track.appendChild(tile(app)));
   BLOCKS.forEach(app=>track.appendChild(tile(app,true)));
   viewport.appendChild(track);
   // Native scrolling keeps swipes, trackpad and keyboard access functional.
   // A second identical set makes continuous motion seamless.
   let pausedUntil=0,hovered=false,visible=typeof IntersectionObserver!=='function',previous=0,fraction=0,rafId=0,cycle=0,watch=null;
   const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
   const measureCycle=()=>{const original=track.children[0],repeat=track.children[BLOCKS.length];cycle=original&&repeat?Math.max(0,repeat.offsetLeft-original.offsetLeft):0;};
   const cycleLength=()=>cycle;
   function shift(delta){
     pausedUntil=performance.now()+4000;
     const cycle=cycleLength();
     let next=viewport.scrollLeft+delta;
     if(cycle>0){if(next>=cycle)next-=cycle;if(next<0)next+=cycle;}
     viewport.scrollLeft=next;
   }
   viewport.addEventListener('keydown',event=>{
     if(event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return;
     event.preventDefault();event.stopPropagation();
     shift((event.key==='ArrowRight'?1:-1)*Math.max(75,viewport.clientWidth*.55));
   });
   viewport.addEventListener('pointerenter',()=>{hovered=true;});
   viewport.addEventListener('pointerleave',()=>{hovered=false;wake();});
   viewport.addEventListener('pointercancel',()=>{hovered=false;wake();});
   viewport.addEventListener('focusout',()=>queueMicrotask(wake));
   viewport.addEventListener('scroll',()=>{
     const cycle=cycleLength();
     if(cycle>0 && viewport.scrollLeft>=cycle)viewport.scrollLeft-=cycle;
   },{passive:true});
   if(typeof IntersectionObserver==='function'){
     watch=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);if(!viewport.isConnected){dispose();return}if(visible){measureCycle();wake()}else sleep();},{threshold:.01});
     watch.observe(viewport);
   }
   function sleep(){if(rafId)cancelAnimationFrame(rafId);rafId=0;previous=0}
   function wake(){if(rafId||!viewport.isConnected)return;if(!visible||document.hidden||reducedMotion?.matches)return;rafId=requestAnimationFrame(animate)}
   function animate(now){
     rafId=0;if(!viewport.isConnected){dispose();return}
     if(!visible||document.hidden||reducedMotion?.matches){sleep();return}
     const dt=previous?Math.min(160,now-previous):0;previous=now;
     const keyboardFocus=viewport.contains(document.activeElement);
     if(!hovered&&!keyboardFocus&&cycle>0){
       if(now>pausedUntil){
         fraction+=dt*.012;const pixels=Math.floor(fraction);fraction-=pixels;
         if(pixels){viewport.scrollLeft+=pixels;if(viewport.scrollLeft>=cycle)viewport.scrollLeft-=cycle}
       }
       rafId=requestAnimationFrame(animate);
       return;
     }
     previous=0;
   }
   const resized=typeof ResizeObserver==='function'?new ResizeObserver(()=>{measureCycle();wake()}):null;
   const visibilityChanged=()=>{if(document.hidden||reducedMotion?.matches)sleep();else wake()};
   function dispose(){sleep();watch?.disconnect();resized?.disconnect();removal.disconnect();document.removeEventListener('visibilitychange',visibilityChanged);reducedMotion?.removeEventListener?.('change',visibilityChanged)}
   const removal=new MutationObserver(()=>{if(!viewport.isConnected)dispose()});
   removal.observe(card,{childList:true,subtree:true});
   document.addEventListener('visibilitychange',visibilityChanged);reducedMotion?.addEventListener?.('change',visibilityChanged);
   resized?.observe(track);resized?.observe(viewport);
   requestAnimationFrame(()=>{measureCycle();wake()});
   frame.appendChild(viewport);
   const nav=document.createElement('nav');
   nav.className='lwazi-carousel-controls';
   nav.setAttribute('aria-label','Browse creative tools');
   for(const [direction,label,glyph] of [[-1,'Previous creative tools','‹'],[1,'Next creative tools','›']]){
     const button=document.createElement('button');
     button.type='button';button.textContent=glyph;
     button.setAttribute('aria-label',label);
     button.addEventListener('click',event=>{
       event.preventDefault();event.stopPropagation();
       shift(direction*Math.max(75,viewport.clientWidth*.60));
     });
     nav.appendChild(button);
   }
   frame.appendChild(nav);

   function hitbox(cls,description){
     const el=document.createElement('button');
     el.type='button';el.className=cls;el.setAttribute('aria-label',description);
     el.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openModule('tools')});
     return el;
   }
   frame.append(hitbox('lwazi-cabinet-marquee','Open complete Lwazi Workshop'),
                hitbox('lwazi-cabinet-open','Open complete Lwazi Workshop'));
   const heading=[...card.children].find(el=>el.matches('.biglwa-card-heading-row,.card-head,.card-heading-row,.card-header,.widget-heading'));
   if(heading)heading.insertAdjacentElement('afterend',frame);
   else card.appendChild(frame);
 }
 let scheduled=false;
 function schedule(){
   if(scheduled)return;
   scheduled=true;
   requestAnimationFrame(()=>{scheduled=false;mount()});
 }
 function start(){
   mount();
   const app=$('#studioApp')||document.body;
   new MutationObserver(schedule).observe(app,{subtree:true,childList:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
 else start();
})();
