/* Shared BIG LWA Important-page family navigation.
 * Presentation only: leave policy language, publication dates and owner data intact.
 */
(()=>{'use strict';
 if(window.__biglwaPolicyFamily20261116)return;window.__biglwaPolicyFamily20261116=true;
 const pages=[['legal','LWA & Order'],['about','About'],['privacy','Privacy'],['terms','Terms'],['rights','Rights & Likeness'],['affidavit','Good Faith']];
 function mount(){
  const active=location.pathname.split('/').filter(Boolean)[0]||'';
  if(!pages.some(([id])=>id===active))return;
  const shell=document.querySelector('.policy-page .policy-shell');
  const legal=document.body.classList.contains('legal-index');
  const about=document.body.classList.contains('about-site');
  if(!shell&&!legal&&!about)return;
  if(document.querySelector('.policy-family-nav'))return;
  const nav=document.createElement('nav');
  nav.className='policy-family-nav';nav.setAttribute('aria-label','LWA and Order page family');
  for(const [id,title] of pages){
   const link=document.createElement('a');link.href='/'+id+'/';link.textContent=title;
   if(id===active)link.setAttribute('aria-current','page');
   nav.appendChild(link);
  }
  const header=shell?shell.querySelector('.policy-top'):document.querySelector('body>header');
  if(!header)return;
  header.classList.add('policy-family-header');
  const right=document.createElement('div');right.className='policy-family-header-right';
  const back=header.querySelector('.policy-back')||(legal?header.querySelector('a:last-child'):null);
  right.append(nav);
  if(back&&!back.classList.contains('login-brand')){back.classList.add('policy-family-back');right.append(back);}
  header.append(right);
  if(legal){
   const brand=header.querySelector('.login-brand');
   if(brand&&!brand.querySelector('.biglwa-policy-emblem')){
    const crest=document.createElement('span');crest.className='biglwa-policy-emblem';crest.setAttribute('aria-hidden','true');brand.replaceChildren(crest);
   }
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();