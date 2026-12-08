/* BIG LWA: optional analytics and personalization. NOT a Google-certified CMP. */
(function(){
'use strict';
if(window.BigLWAPrivacy)return;
// A decorative public Studio iframe is not an independent interactive page.
if(window.self!==window.top&&new URLSearchParams(location.search).get('entryBackdrop')==='1')return;
const KEY='biglwa:privacy-choices:v1';
const defaults=()=>({version:1,analytics:false,personalization:false,savedAt:null});
function get(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');return x&&x.version===1&&typeof x.analytics==='boolean'&&typeof x.personalization==='boolean'?x:defaults();}catch{return defaults();}}
function allowed(name){return (name==='analytics'||name==='personalization')&&get()[name]===true;}
let dialog,launcher;
const launcherSelector='[data-privacy-footer-launcher]';
function close(){if(dialog){if(dialog.open&&typeof dialog.close==='function')dialog.close();dialog.remove();dialog=null;}document.documentElement.classList.remove('biglwa-privacy-modal-open');launcher?.focus({preventScroll:true});}
function save(a,p){
  const value={version:1,analytics:a===true,personalization:p===true,savedAt:new Date().toISOString()};
  try{localStorage.setItem(KEY,JSON.stringify(value));}catch{}
  window.dispatchEvent(new CustomEvent('biglwa:privacy-changed',{detail:{analytics:allowed('analytics'),personalization:allowed('personalization')}}));
  close();return get();
}
function open(){
  if(dialog||!document.body)return;
  dialog=document.createElement('dialog');dialog.id='biglwaPrivacyChoices';dialog.setAttribute('aria-labelledby','biglwaPrivacyTitle');dialog.setAttribute('aria-describedby','biglwaPrivacyText');
  dialog.innerHTML='<section class="biglwa-privacy-panel" role="dialog" aria-modal="true" aria-labelledby="biglwaPrivacyTitle" aria-describedby="biglwaPrivacyText">'+
   '<p class="biglwa-privacy-kicker">BIG LWA · PRIVACY & DATA</p><h2 id="biglwaPrivacyTitle">Your data, your terms.</h2>'+
   '<p id="biglwaPrivacyText">BIG LWA uses cookies and similar storage to keep your Studio working. You choose whether to allow anything extra. Our free tools are available either way.</p>'+
   '<div class="biglwa-privacy-row"><div><strong>Keep BIG LWA working</strong><small>Remember your login, protect your account, and save your drafts and settings.</small></div><span>Always on</span></div>'+
   '<label class="biglwa-privacy-row"><span><strong>Help improve BIG LWA</strong><small>Allow this browser to count page visits, slow loads and errors. This information stays on your device and is never uploaded.</small></span><input type="checkbox" id="biglwaAllowAnalytics"></label>'+
   '<label class="biglwa-privacy-row"><span><strong>Make BIG LWA more you</strong><small>Save your permission for future optional features that tailor your experience to your preferences.</small></span><input type="checkbox" id="biglwaAllowPersonalization"></label>'+
   '<p><strong>We never sell your personal data or creative work.</strong></p>'+
   '<p class="biglwa-privacy-ad-note"><strong>No ads are active right now.</strong> These choices do not give permission for advertising. If ads are introduced, any required advertising consent will be requested separately.</p>'+
   '<div class="biglwa-privacy-actions"><button type="button" data-privacy-action="reject">Use essentials only</button><button type="button" data-privacy-action="save">Save my choices</button><button type="button" data-privacy-action="accept">Allow both</button></div>'+
   '<p class="biglwa-privacy-links">Change your choices anytime in <a href="/settings/#privacyControls">Settings</a>. <a href="/privacy/">Privacy policy</a> · <a href="/data-deletion/">Data deletion</a></p></section>';
  const c=get();dialog.querySelector('#biglwaAllowAnalytics').checked=c.analytics;dialog.querySelector('#biglwaAllowPersonalization').checked=c.personalization;
  dialog.addEventListener('click',e=>{
   const action=e.target.closest('[data-privacy-action]')?.dataset.privacyAction;
   if(!action)return;
   if(action==='reject')save(false,false);
   else if(action==='accept')save(true,true);
   else save(dialog.querySelector('#biglwaAllowAnalytics').checked,dialog.querySelector('#biglwaAllowPersonalization').checked);
  });
  document.body.append(dialog);document.documentElement.classList.add('biglwa-privacy-modal-open');dialog.addEventListener('cancel',e=>e.preventDefault());
  if(typeof dialog.showModal==='function'){dialog.showModal();}else{dialog.setAttribute('open','');}
  dialog.querySelector('[data-privacy-action="reject"]').focus({preventScroll:true});
}
function note(event){
  if(!allowed('analytics')||!['page-view','slow-load','ui-error'].includes(event))return false;
  try{
   const route=/^\/studio/.test(location.pathname)?'studio':/^\/settings/.test(location.pathname)?'settings':'public';
   const counters=JSON.parse(sessionStorage.getItem('biglwa:optional-diagnostics:v1')||'{}');
   const key=route+':'+event;counters[key]=Math.min(9999,Math.max(0,Number(counters[key])||0)+1);
   sessionStorage.setItem('biglwa:optional-diagnostics:v1',JSON.stringify(counters));return true;
  }catch{return false;}
}
function report(){if(!allowed('analytics'))return null;try{return JSON.parse(sessionStorage.getItem('biglwa:optional-diagnostics:v1')||'{}');}catch{return null;}}
function mountPrivacyLinks(){
 // Use the existing policy footer, not the fixed Skeleton Key sidebar.
 const targets=new Set(document.querySelectorAll('.site-policy-footer nav,.public-page-footer nav,footer nav[aria-label="Footer navigation"]'));
 const login=document.getElementById('loginPage');
 if(login&&!login.querySelector('.public-page-footer nav')){
   const links=login.querySelector('.login-explore-links,.policy-links');
   if(links)targets.add(links);
 }
 if(!targets.size){
   // Standalone public pages without a policy footer get a normal-flow link.
   const fallback=document.querySelector('footer')||document.querySelector('main')||document.body;
   if(fallback)targets.add(fallback);
 }
 for(const target of targets){
   if(target.querySelector(launcherSelector))continue;
   const link=document.createElement('button');link.type='button';
   link.className='biglwa-privacy-footer-link';link.dataset.privacyFooterLauncher='1';
   link.setAttribute('data-open-biglwa-privacy','');link.textContent='Privacy choices';
   target.append(link);
 }
}
function install(){
 if(!document.body)return;
 mountPrivacyLinks();
 // Existing footer and login nodes can be added by policy hydration later.
 let scheduled=false;
 const observer=new MutationObserver(records=>{
   if(scheduled||!records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches?.('footer,.site-policy-footer,.public-page-footer,.login-explore-links')||n.querySelector?.('footer,.site-policy-footer,.public-page-footer,.login-explore-links')))))return;
   scheduled=true;requestAnimationFrame(()=>{scheduled=false;mountPrivacyLinks();});
 });
 observer.observe(document.body,{childList:true,subtree:true});
 document.addEventListener('click',e=>{const trigger=e.target.closest?.('[data-open-biglwa-privacy]');if(trigger){e.preventDefault();launcher=trigger;open();}});
 // The auth-protected curtain hides every other body child. Wait until the
 // verified route is revealed instead of focusing a hidden privacy dialog.
 const ask=()=>{if(!get().savedAt)open();};
 if(document.documentElement.classList.contains('biglwa-startup-protected')){
   window.addEventListener('biglwa:startup-revealed',ask,{once:true});
 }else ask();
 if(allowed('analytics'))note('page-view');
}
window.BigLWAPrivacy=Object.freeze({get,allowed,save,open,note,report});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();