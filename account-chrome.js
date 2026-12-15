/* BIGLWA identity chrome
 * Paints the signed-in member's name and picture onto the places the studio repeats them:
 * the top-right chip, the big profile avatar, and the small card avatar.
 *
 * A previewing visitor must see the profile they are looking at rather than their own
 * account, so the preview can hold an override and hand it back when the preview ends.
 */
import { identity, onIdentityChange } from "./account-identity.js";

const CHROME_KEYS = ["biglwa-preview-identity"];
let headerIndex=0,headerOwner='',legalRows=[],legalOwner='',legalLoading=false,headerTimer=0,legalChecked=0;
const headerSources=[[/sport|espn/i,'stream',''],[/pew|public opinion|project 2025|epstein|legislat|polit|legal|law|civic/i,'politc','/assets/politc-nyame-baatanpa.svg'],[/calendar|event/i,'calendar',''],[/orbit|tiktok|instagram|social/i,'orbit',''],[/music|tune|radio/i,'music',''],[/stream|tv/i,'stream',''],[/board|pinterest/i,'boards',''],[/journal|diary/i,'diary',''],[/myfeed|feed/i,'feed',''],[/project/i,'projects',''],[/aura/i,'aura','/Sunsum.webp']];
const headerGlyph={politc:'⚖',calendar:'▦',orbit:'◎',music:'♫',stream:'◌',boards:'⊞',diary:'▱',feed:'↔',projects:'✣',aura:'✺',logs:'✉'};
function headerSource(source){const found=headerSources.find(([pattern])=>pattern.test(source));return found?{key:found[1],asset:found[2]}:{key:'logs',asset:'/assets/mail-symbol.svg'};}
function headerWidgetAvailable(key){if(key==='logs')return true;const widget=document.querySelector('#studioApp [data-widget-id="'+key+'"],#studioApp #'+key);return !!widget&&!widget.hidden&&!widget.classList.contains('widget-is-docked')&&!widget.classList.contains('widget-is-minimized');}
function updateHeaderLegal(uid){if(!uid||legalLoading||(legalOwner===uid&&Date.now()-legalChecked<300000))return;legalLoading=true;legalOwner=uid;legalChecked=Date.now();fetch('/assets/discovery/civic-law.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Legal feed unavailable');return r.json()}).then(data=>{if(identity()?.uid!==uid||headerOwner!==uid)return;const feeds=Object.entries(data.recap||{}).map(([source,feed])=>(feed.rows||[]).filter(row=>row.title&&row.url).slice(0,3).map(row=>({...row,title:source+' · '+row.title,source})));
const law=(data.scopes?.US?.rows||[]).filter(row=>row.title&&row.url).slice(0,3).map(row=>({title:'Law Review · '+row.title,source:'Politique',url:row.url,detail:row.publisher||row.source||'Law review'}));
const resources=[{title:'Public opinion · explore Pew research',source:'Pew Research Center',url:'https://www.pewresearch.org/publications/',detail:'Research resource, not a breaking headline'},{title:'Project 2025 · implementation tracker',source:'Project 2025',url:'https://www.project2025.observer/',detail:'Independent community tracker; review methodology and underlying sources'},{title:'Epstein files · DOJ public disclosure library',source:'Epstein files',url:'https://www.justice.gov/epstein',detail:'Official source directory; inclusion in records does not imply wrongdoing'},{title:'Legislation · bills and congressional actions',source:'Legislation',url:'https://www.congress.gov/',detail:'Official legislative resource'},{title:'Sports · ESPN highlights and analysis',source:'ESPN Sports',url:'https://www.youtube.com/@espn',detail:'Original publisher channel; not a live game'}];
legalRows=[];for(let i=0;i<3;i++)for(const group of [law,...feeds])if(group[i])legalRows.push(group[i]);legalRows.push(...resources);paintAccountHeader();}).catch(()=>{if(legalOwner===uid)legalOwner=''}).finally(()=>{legalLoading=false});}
export function headerPresentation({publicView,viewed,owner,updates=[],index=0}){
  // Public preview is read-only: it names the profile being viewed, never the
  // visitor's own Aura or account recap. The signed-in Studio keeps its
  // established greeting while newer recaps still rotate in the value cell.
  if(publicView){const name=clean(viewed?.name)||clean(viewed?.username).replace(/^@/,'')||'there';return {label:'Looking at ',value:name,key:'',asset:''};}
  const member=!!clean(owner?.uid);
  if(!member)return {label:'',value:'',key:'',asset:''};
  const greeting={label:'Good to see you,',value:clean(owner?.name)||'',key:'',asset:''};
  const items=[greeting,...updates.filter(item=>clean(item.title)).map(item=>({label:clean(item.source)||'Logs',value:clean(item.title),...headerSource(item.source||'Logs')}))];
  return items[index%items.length];
}
// The account header is rebuilt during the recap rotation. Keep its two cells
// independent of legacy header rules and inherited day-mode text colors.
function pinRecapLayout(recap,text,symbol){
  const set=(el,rules)=>{if(el)for(const [name,value] of Object.entries(rules))if(el.style.getPropertyValue(name)!==value||el.style.getPropertyPriority(name)!=='important')el.style.setProperty(name,value,'important');};
  set(recap,{'grid-template-columns':'minmax(0, 1fr) 18px','grid-template-rows':'1fr','direction':'ltr','align-items':'center','gap':'6px','color':'#fff8ef','background-color':'#2d1019','opacity':'1'});
  set(text,{'grid-column':'1','grid-row':'1','order':'0','position':'static','inset':'auto','transform':'none','translate':'none','margin':'0','text-align':'right','color':'#fff8ef','-webkit-text-fill-color':'#fff8ef','opacity':'1','font-weight':'700','text-shadow':'0 1px 2px #19060c'});
  set(symbol,{'grid-column':'2','grid-row':'1','order':'1','position':'static','inset':'auto','transform':'none','translate':'none','margin':'0','color':'#fff8ef','opacity':'1'});
  for(const asset of symbol?.querySelectorAll('img,svg')||[])set(asset,{'filter':'brightness(0) invert(1)','position':'static','inset':'auto','transform':'none','translate':'none','margin':'0'});
  if(recap){if(!recap.hidden)set(recap,{'display':'grid'});else recap.style.removeProperty('display');}
}

/* Search recap is a visual placeholder only: never set the input value or
 * intercept clicks, keyboard focus, or Lwazi's own placeholder updates. */
function paintSearchRecap(model, enabled, sourceIcon){
  const input=document.querySelector('#studioApp .topbar #globalSearch'),wrap=input?.closest('.search-wrap');
  if(!wrap)return false;
  let overlay=wrap.querySelector('.biglwa-search-recap');
  if(!enabled||!model.value){
    delete wrap.dataset.searchRecap;
    if(overlay){overlay._recapObserver?.disconnect();overlay.remove();}
    return false;
  }
  if(!document.getElementById('biglwaSearchRecapStyle')){
    const style=document.createElement('style');style.id='biglwaSearchRecapStyle';
    style.textContent=`
#studioApp .topbar .search-wrap[data-search-recap="true"] .biglwa-search-recap{position:absolute!important;display:none!important;pointer-events:none!important;overflow:hidden!important;min-width:0!important;z-index:2;align-items:center;color:#38252a;font:600 clamp(11px,1.05vw,14px)/1.3 system-ui,sans-serif}
html body.night-mode #studioApp .topbar .search-wrap .biglwa-search-recap{color:#fff2e9}
html body #studioApp#studioApp#studioApp#studioApp#studioApp#studioApp#studioApp .topbar.topbar .search-wrap[data-search-recap="true"]:not(:hover):not(:focus-within):has(#globalSearch:placeholder-shown) .biglwa-search-recap{display:flex!important}
html body #studioApp#studioApp#studioApp#studioApp#studioApp#studioApp#studioApp .topbar.topbar .search-wrap[data-search-recap="true"]:not(:hover):not(:focus-within) #globalSearch:placeholder-shown::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;opacity:0!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-row{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important;min-width:0!important;width:100%!important;pointer-events:none!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-copy{position:static!important;inset:auto!important;transform:none!important;order:1!important;display:block!important;flex:1 1 0!important;width:auto!important;max-width:100%!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;min-width:0!important;margin:0!important;padding:0!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-mark{position:static!important;inset:auto!important;transform:none!important;order:0!important;display:grid!important;place-items:center!important;align-self:center!important;flex:0 0 22px!important;width:22px!important;min-width:22px!important;max-width:22px!important;height:22px!important;margin:0!important;padding:0!important;overflow:hidden!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-mark:empty{display:none!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-mark[data-recap-politics]{translate:0 3px!important}
#studioApp#studioApp .topbar .search-wrap .biglwa-search-recap-mark :is(img,svg){position:static!important;inset:auto!important;display:block!important;width:20px!important;height:20px!important;min-width:0!important;max-width:20px!important;max-height:20px!important;object-fit:contain!important;margin:0!important;transform:none!important;translate:none!important}
html body.night-mode #studioApp .biglwa-search-recap-mark :is(img,svg){filter:brightness(0) invert(1)!important}
`;
    document.head.append(style);
  }
  if(!overlay){
    overlay=document.createElement('span');overlay.className='biglwa-search-recap';overlay.setAttribute('aria-hidden','true');
    if(getComputedStyle(wrap).position==='static')wrap.style.position='relative';
    wrap.append(overlay);
    const place=()=>{
      const a=input.getBoundingClientRect(),b=wrap.getBoundingClientRect(),c=getComputedStyle(input);
      const gap=8;
      let left=a.left+(parseFloat(c.paddingLeft)||0)+gap;
      let right=a.right-(parseFloat(c.paddingRight)||0)-gap;
      // Desktop controls may be absolutely positioned over the input; mobile
      // controls are real flex cells. Reserve whichever bounds are tighter.
      for(const control of wrap.querySelectorAll('.bl-lwazi-button,.search-icon,.bl-voice-button,.bl-camera-button,.bl-search-clear')){
        const rect=control.getBoundingClientRect();
        if(!rect.width||!rect.height||rect.bottom<=a.top||rect.top>=a.bottom)continue;
        if(rect.left+rect.width/2<a.left+a.width/2)left=Math.max(left,rect.right+gap);
        else right=Math.min(right,rect.left-gap);
      }
      const top=a.top-b.top-wrap.clientTop;
      overlay.style.left=(left-b.left-wrap.clientLeft)+'px';overlay.style.top=top+'px';
      overlay.style.width=Math.max(0,right-left)+'px';
      overlay.style.height=a.height+'px';
    };
    overlay._recapPlace=place;
    if(typeof ResizeObserver==='function'){overlay._recapObserver=new ResizeObserver(place);overlay._recapObserver.observe(input);overlay._recapObserver.observe(wrap);}
  }
  overlay._recapPlace?.();
  wrap.dataset.searchRecap='true';
  const copy=model.key?model.value:[model.label,model.value].filter(Boolean).join(', ');
  const signature=JSON.stringify([model.key,copy]);
  if(overlay.dataset.signature!==signature){
    const previous=overlay.firstElementChild;
    const row=document.createElement('span');row.className='biglwa-search-recap-row';
    const text=document.createElement('span');text.className='biglwa-search-recap-copy';text.textContent=copy;
    const mark=document.createElement('span');mark.className='biglwa-search-recap-mark';if(model.key==='politc')mark.dataset.recapPolitics='true';
    if(model.key)mark.append(...Array.from(sourceIcon.childNodes,n=>n.cloneNode(true)));
    row.append(mark,text);
    overlay.replaceChildren(row);overlay.dataset.signature=signature;
    if(previous&&typeof row.animate==='function'&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      const old=previous;old.style.position='absolute';old.style.insetInline='0';overlay.prepend(old);
      const outgoing=old.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(-100%)',opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});
      outgoing.onfinish=()=>old.remove();
      row.animate([{transform:'translateY(100%)',opacity:0},{transform:'translateY(0)',opacity:1}],{duration:320,easing:'ease-out'});
    }
  }
  return true;
}

function paintAccountHeader(advance=false){const trigger=document.querySelector('#profileMenuBtn'),welcome=trigger?.querySelector('.welcome');if(!welcome)return;const publicView=!!window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'),owner=identity(),viewed=window.__biglwaViewedProfile||previewOverride,uid=clean(owner?.uid);if(headerOwner!==uid){headerOwner=uid;headerIndex=0;legalRows=[];legalOwner='';legalChecked=0;}if(advance&&!publicView&&uid){headerIndex++;}const logs=!publicView&&uid?((window.BIGLWAActivity?.read?.()||[]).filter(item=>item.notified!==false&&item.title).slice(-12).reverse()):[];if(!publicView&&uid)updateHeaderLegal(uid);const updates=[];if(!publicView&&uid){for(let i=0;i<Math.max(logs.length,legalRows.length);i++){if(logs[i])updates.push(logs[i]);if(legalRows[i])updates.push(legalRows[i]);}}const model=headerPresentation({publicView,member:!!uid,viewed,owner,updates,index:headerIndex});let label=welcome.querySelector('.biglwa-header-caption'),value=welcome.querySelector('strong'),icon=welcome.querySelector('.biglwa-header-source');
if(!label||!value||!icon){
 welcome.replaceChildren();label=document.createElement('span');label.className='biglwa-header-caption';
 value=document.createElement('strong');icon=document.createElement('span');icon.className='biglwa-header-source';
 icon.setAttribute('aria-hidden','true');welcome.append(label,value,icon);
}
let searchIcon=welcome._biglwaSearchRecapSource;
if(!searchIcon){
 searchIcon=document.createElement('span');searchIcon.className='biglwa-header-source';
 searchIcon.setAttribute('aria-hidden','true');welcome._biglwaSearchRecapSource=searchIcon;
}
if(label.textContent!==model.label)label.textContent=model.label;
label.hidden=!model.label||!!model.key;
welcome.dataset.recap=String(!!model.key);
const selected=!publicView&&model.key?updates.find(item=>clean(item.title)===model.value&&headerSource(item.source||'Logs').key===model.key):null;
welcome.dataset.recapSource=selected?clean(selected.source||'Logs'):'';
welcome.dataset.recapTitle=selected?model.value:'';
welcome.dataset.recapDetail=selected?clean(selected.detail||''):'';
let sourceUrl='';
if(selected){try{const u=new URL(selected.url||selected.href||'');if(u.protocol==='https:'&&!u.username&&!u.password)sourceUrl=u.href}catch{}}
welcome.dataset.recapUrl=sourceUrl;
if(value.textContent!==model.value)value.textContent=model.value;
value.hidden=!model.value;welcome.title=[model.label,model.value].filter(Boolean).join(' · ');
if(searchIcon.dataset.key!==model.key){
 searchIcon.dataset.key=model.key;searchIcon.replaceChildren();
 if(model.key){
  const original=document.querySelector('#studioApp #'+model.key+' .card-icon img,#studioApp #'+model.key+' .card-icon svg');
  if(original){const copy=original.cloneNode(true);copy.removeAttribute('id');searchIcon.append(copy)}
  else if(model.asset){const img=document.createElement('img');img.src=model.asset;img.alt='';searchIcon.append(img)}
  else searchIcon.textContent=headerGlyph[model.key]||'✉';
 }
}
icon.textContent='•••';
icon.hidden=false;
icon.style.fontSize='9px';icon.style.letterSpacing='1.5px';icon.style.lineHeight='1';icon.style.whiteSpace='nowrap';
const recap=document.getElementById('biglwaRecapButton');
const searchDocked=paintSearchRecap(model,!!uid&&!publicView,searchIcon);
const docked=!searchDocked&&!!recap&&!publicView&&!!model.key&&!!model.value;
welcome.dataset.externalRecap=String(searchDocked||docked);
if(recap){
 recap.hidden=!docked;
 const text=recap.querySelector('.biglwa-recap-text'),symbol=recap.querySelector('.biglwa-recap-icon');
 if(text&&text.textContent!==model.value)text.textContent=model.value;
 if(symbol&&symbol.dataset.key!==model.key){symbol.dataset.key=model.key;symbol.replaceChildren(...Array.from(searchIcon.childNodes,n=>n.cloneNode(true)))}
 pinRecapLayout(recap,text,symbol);
 recap.title=docked?model.value:'';
 recap.setAttribute('aria-label',docked?'Read recap: '+model.value:'Read recap source');
}
trigger.setAttribute('aria-label',uid?'Open your account menu':(model.value||'Public profile'));}


let previewOverride = null;

const clean = (v) => String(v || "").trim();
const initial = (name) => Array.from(clean(name))[0]?.toLocaleUpperCase() || "";

function avatarTargets() {
  return [...document.querySelectorAll("#studioApp .mini-avatar, #studioApp .profile-avatar")];
}

export function renderAvatar(el, url, name) {
  if (!el) return;
  const letter = initial(name);
  const photo = clean(url);
  if(el.textContent !== (photo ? "" : letter))el.textContent = photo ? "" : letter;
  if(!photo)el.style.fontFamily='"CS Bergamot Stitched",Georgia,serif';
  if (photo) {
    el.style.backgroundImage = `url("${photo.replace(/"/g, "")}")`;
    el.style.backgroundSize = "cover";
    if(!el.style.backgroundPosition)el.style.backgroundPosition = "center";
    el.classList.add("has-photo");
    el.classList.remove("lwa-default-tv-avatar");
  } else {
    // One exact fallback image for the profile rail and top-right chip.
    // The owner's capital initial remains visible above the TV bars.
    el.style.backgroundImage = 'linear-gradient(rgba(10,7,13,.12),rgba(10,7,13,.4)),url("/assets/tv-no-signal.svg")';
    el.style.backgroundSize = "cover";
    el.style.backgroundPosition = "center";
    el.classList.remove("has-photo");
    el.classList.add("lwa-default-tv-avatar");
  }
  el.setAttribute("title", clean(name));
  el.setAttribute("aria-label", clean(name) + " profile picture");
}


/* Every member's Journal cover gets their chosen display-name initial. */
function renderJournalCoverInitial(name){
  const cover=document.querySelector('#studioApp #diary .diary-page');
  if(!cover)return;
  const value=initial(name);
  let mark=cover.querySelector('.studio-journal-initial');
  if(!mark){
    mark=document.createElement('span');mark.className='studio-journal-initial';
    mark.setAttribute('aria-hidden','true');cover.append(mark);
  }
  if(mark.textContent!==value)mark.textContent=value;
}
export function renderIdentityChrome(profile) {
  // All account chrome entry points (including late account boot) respect the public view.
  const publicView=window.__biglwaPublicStorageView||document.documentElement.classList.contains("biglwa-preview-mode");
  const viewed=window.__biglwaViewedProfile;
  const who = publicView ? (viewed ? {...viewed,avatarUrl:viewed.avatarUrl||viewed.profilePhotoUrl||viewed.profilePhoto?.url||""} : previewOverride||{}) : (profile || identity() || {});
  const realName=clean(who.name);
  const username=clean(who.username).replace(/^@/,"");
  const name=realName && realName.toLowerCase()!==username.toLowerCase() ? realName : "";
  // No handle, logo or placeholder monogram can replace the member-chosen name.
  const avatarName=name;
  // Banner and top-right greeting must paint the exact same photo URL and
  // name initial; the @handle is a separate identifier, never the letter.
  avatarTargets().forEach((el) => renderAvatar(el, who.avatarUrl, avatarName));
  renderJournalCoverInitial(who.uid ? realName : "");
  paintAccountHeader();
  const avatar = document.querySelector(".profile-mini .mini-avatar");
  if (avatar) renderAvatar(avatar, who.avatarUrl, avatarName);
  const handle = document.querySelector(".profile-rail-username, .profile-name-line h1");
  if (handle && who.username) handle.textContent = "@" + clean(who.username).replace(/^@/, "");
}

/* Called while previewing somebody else's studio. */
export function showPreviewIdentity(profile) {
  previewOverride = profile ? { ...profile } : null;
  if (previewOverride) renderIdentityChrome(previewOverride);
}

export function clearPreviewIdentity() {
  previewOverride = null;
  renderIdentityChrome(identity());
}

export function isPreviewingIdentity() {
  return previewOverride !== null;
}

export function startChrome() {
  onIdentityChange(() => {
    if (!previewOverride) renderIdentityChrome(identity());
  });
  renderIdentityChrome(identity());
  if(!headerTimer){headerTimer=setInterval(()=>{if(!document.hidden)paintAccountHeader(true)},7000);for(const event of ['biglwa:studio-update','biglwa:public-profile-ready','biglwa:public-profile-ended','biglwa:public-mirror-ready','biglwa:session-verified'])window.addEventListener(event,()=>paintAccountHeader());}
  const seen=new WeakSet(avatarTargets());let pending=false;
  const selector='#studioApp,.profile-card,.profile-avatar,.mini-avatar,.profile-mini,.diary-page';
  function schedule(){
    if(pending)return;pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      if(document.documentElement.classList.contains('biglwa-preview-mode')&&!previewOverride)return;
      const viewed=window.__biglwaViewedProfile;
      const who=window.__biglwaPublicStorageView ? (viewed?{...viewed,avatarUrl:viewed.avatarUrl||viewed.profilePhotoUrl||viewed.profilePhoto?.url||""}:previewOverride||{}) : (previewOverride||identity()||{});
      if(!who.uid&&!previewOverride)return;
      for(const el of avatarTargets())if(!seen.has(el)){seen.add(el);renderAvatar(el,who.avatarUrl,who.name);}
      renderJournalCoverInitial(who.name);paintAccountHeader();
    });
  }
  new MutationObserver(records=>{
    if(records.some(record=>[...record.addedNodes].some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector)))))schedule();
  }).observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('pageshow',schedule);
  document.addEventListener('biglwa:module-close',schedule);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
  document.addEventListener("biglwa:identity-preview", () => { if (!previewOverride) renderIdentityChrome(identity()); });
}

export default { renderAvatar, renderIdentityChrome, showPreviewIdentity, clearPreviewIdentity, startChrome, isPreviewingIdentity, CHROME_KEYS };
