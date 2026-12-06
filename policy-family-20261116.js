/* Shared BIG LWA Important-page family navigation.
 * Presentation only: leave policy language, publication dates and owner data intact.
 */
(()=>{'use strict';
 if(window.__biglwaPolicyFamily20261116)return;window.__biglwaPolicyFamily20261116=true;
 const pages=[['legal','LWA & Order'],['about','About'],['privacy','Privacy'],['terms','Terms'],['rights','Rights & Likeness'],['affidavit','Good Faith']];

 // Resolve only the existing authenticated account's locally saved Aura. Never
 // guess a UID from storage or carry another member's color into a public page.
 async function hydrateAura(){
  try{
   const [apps,authSdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
   const app=apps.getApps().find(a=>a.name==='[DEFAULT]')||apps.initializeApp({
  apiKey: "AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY",
  authDomain: "biglwa.firebaseapp.com",
  projectId: "biglwa",
  appId: "1:83232670555:web:e04927b20458390b3b507e"
});
   const auth=authSdk.getAuth(app);
   const paint=user=>{
    document.documentElement.style.removeProperty('--policy-aura');
    if(!user?.uid)return;
    try{const color=JSON.parse(localStorage.getItem('biglwaWidgetStyle:'+user.uid)||'null')?.aura;
     if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))document.documentElement.style.setProperty('--policy-aura',color);
    }catch{}
   };
   await auth.authStateReady();paint(auth.currentUser);authSdk.onAuthStateChanged(auth,paint);
  }catch{/* Signed-out or offline: use the normal public-page accent. */}
 }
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
  void hydrateAura();
  if(legal){
   const brand=header.querySelector('.login-brand');
   if(brand&&!brand.querySelector('.biglwa-policy-emblem')){
    const crest=document.createElement('span');crest.className='biglwa-policy-emblem';crest.setAttribute('aria-hidden','true');brand.replaceChildren(crest);
   }
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();