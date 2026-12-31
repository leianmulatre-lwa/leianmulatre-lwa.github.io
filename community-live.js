// Public rooms and the private, on-demand Instagram reader never share a composer.
(()=>{
'use strict';
if(window.BigLWACommunityLive)return;
window.BigLWACommunityLive=true;
const $=(s,n=document)=>n.querySelector(s);
function el(tag,text,cls){
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
}
function btn(text,fn){
 const b=el('button',text);b.type='button';b.onclick=e=>{e.stopPropagation();fn(b)};return b;
}
const owner=()=>!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode')&&(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid);
let auth;
async function request(path,body={},uid=owner()){
 if(!uid)throw Error('Sign in to your own Studio first.');
 if(!auth){
  const [app,sdk]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
  auth=sdk.getAuth(app.getApps()[0]);
  sdk.onAuthStateChanged(auth,user=>{
   document.querySelectorAll('[data-community-owner]').forEach(n=>{if(n.dataset.communityOwner!==user?.uid)n.remove()});
  });
 }
 await auth.authStateReady();
 const current=()=>auth.currentUser?.uid===uid&&owner()===uid;
 if(!current())throw Error('Sign in again.');
 const token=await auth.currentUser.getIdToken();
 const r=await fetch('https://biglwa-lounge.leianmulatre-284.workers.dev/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(13000)});
 const data=await r.json();
 if(!current())throw Error('Account changed.');
 if(!r.ok)throw Error(data.error||'Try again.');
 return data;
}
function instagram(){
 const uid=owner(),d=el('dialog',null,'cl-inbox'),list=el('section'),external=el('a','Reply on Instagram ↗');
 d.dataset.communityOwner=uid;external.href='https://www.instagram.com/direct/inbox/';external.target='_blank';external.rel='noopener noreferrer';
 const head=el('header');head.append(el('h2','Instagram DMs'),btn('Close',()=>d.close()));
 d.append(head,el('p','Recent conversations · read only'),list,external);
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 async function load(thread){
  list.replaceChildren(el('p','Loading Instagram…'));
  try{
   const data=await request('instagram',{thread},uid);
   list.replaceChildren();
   if(thread)list.append(btn('← Inbox',()=>load()));
   for(const t of data.threads||[])list.append(btn(t.name,()=>load(t.id)));
   for(const m of data.messages||[]){
    const p=el('p');p.append(el('strong',m.name+' '),el('span',m.body));list.append(p);
   }
   if(!(data.messages||data.threads)?.length)list.append(el('p','No recent messages returned.'));
  }catch(e){list.replaceChildren(el('p',e.message),btn('Try again',()=>load()))}
 }
 load();
}
const titles={'MVPTGNGiI-4':'Lofi Girl · synthwave','kBNaBktShA4':'Rain & thunder','_RdBYV6TLV0':'Courage the Cowardly Dog','eE1L08hNdW8':'Gravity Falls','Q0zx1vpTghg':'Community live 01','DuUUTvBihaU':'Community live 04'};
function lounge(root){
 const uid=owner();
 if(!uid||!window.BigLWACommunityProfile?.canUseLounge())return;
 const box=$('.lounge-im',root);if(!box)return;
 const log=$('#roomChat',box),form=$('#roomForm',box),input=$('textarea[name="text"]',form),send=$('button[type="submit"]',form),title=$('.lounge-im-title h2',box),bar=$('.lounge-im-menubar',box),notice=$('.lounge-im-actions small',form);
 if(!log||!form||!input||!send||!title||!bar||!notice)return;
 const privateSubmit=form.onsubmit,privateTitle=title.textContent,privatePlaceholder=input.placeholder,privateMessages=Array.from(log.childNodes).map(n=>n.cloneNode(true));
 const nav=el('nav',null,'lounge-public-nav'),events=el('details',null,'lounge-live-events'),eventList=el('div'),stage=el('div',null,'lounge-live-stage'),status=el('small',null,'lounge-chat-status'),switcher=el('div',null,'lounge-chat-switch');
 events.append(el('summary','Live rooms & screenings'),eventList);
 const publicButton=btn('Public chat',()=>select(channel||'lounge',channelName||'#Lounge',channelVideo)),privateButton=btn('Groupchat',()=>window.BigLWASocial?.openGroupChat?.());
 switcher.append(publicButton,privateButton);const draftButton=btn('Saved drafts',enterPrivate);draftButton.hidden=true;switcher.append(draftButton);bar.replaceChildren(switcher);
 nav.setAttribute('aria-label','Public Lounge channels');status.setAttribute('role','status');
 bar.after(nav,events,stage);form.after(status);
 box.dataset.communityOwner=uid;box.dataset.loungeUnified='true';box.classList.add('lounge-unified');
 let privateMode=true,privateText=input.value,channelName='',channelVideo=null;
 function modeUI(isPrivate){
  privateMode=isPrivate;box.dataset.chatMode=isPrivate?'private':'public';
  publicButton.setAttribute('aria-pressed',String(!isPrivate));draftButton.setAttribute('aria-pressed',String(isPrivate));
  const loungeButton=$('#loungeReturn',form);if(loungeButton)loungeButton.setAttribute('aria-pressed',String(!isPrivate&&channel==='lounge'));
  nav.hidden=events.hidden=stage.hidden=isPrivate;
  log.setAttribute('aria-label',isPrivate?'Private draft messages':'Public Lounge messages');
  if(isPrivate)log.removeAttribute('role');else log.setAttribute('role','log');
  input.maxLength=isPrivate?1200:400;input.setAttribute('aria-label',isPrivate?'Message draft':'Public message');
  send.textContent=isPrivate?'Save draft':'Send';notice.textContent=isPrivate?'Private · saved in this browser':'Public to adult Lounge members · Last 24 hours shown. Posts are stored until removed.';
 }
 function enterPrivate(){
  if(busy||privateMode)return;
  drafts.set(channel,input.value);revision++;last='';modeUI(true);
  title.textContent=privateTitle;input.value=privateText;input.placeholder=privatePlaceholder;status.textContent='';log.replaceChildren(...privateMessages.map(n=>n.cloneNode(true)));
 }
 let channel='',revision=0,last='',busy=false,loading=false;
 const muted=new Set(),drafts=new Map(),active=()=>box.isConnected&&owner()===uid&&window.BigLWACommunityProfile?.canUseLounge();
 function show(items){
  const key=JSON.stringify(items);
  if(last===key)return;
  const end=!last||log.scrollTop+log.clientHeight>=log.scrollHeight-32;
  last=key;log.replaceChildren();
  for(const m of items){
   if(muted.has(m.author))continue;
   const row=el('article'),who=el(/^@[a-z0-9._-]{1,40}$/i.test(m.name||'')?'a':'strong',m.name),when=el('time',new Date(m.created).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));
   if(who.tagName==='A'){who.href='/'+encodeURIComponent(m.name.slice(1));who.className='lounge-profile-link';}row.className='lounge-public-message';row.style.setProperty('--sender',/^#[0-9a-f]{6}$/i.test(m.aura||'')?m.aura:'#702940');
   const actions=el('details');actions.append(el('summary','Options'));
   actions.append(btn(m.mine?'Delete':'Report',async b=>{
    if(m.mine&&!confirm('Delete this message for everyone?'))return;
    b.disabled=true;
    try{await request(m.mine?'remove':'report',{channel,id:m.id},uid);if(!m.mine)b.textContent='Reported';else refresh()}
    catch(e){b.disabled=false;status.textContent=e.message}
   }));
   if(!m.mine)actions.append(btn('Mute here',()=>{muted.add(m.author);last='';show(items)}));
   row.append(who,when,actions,el('p',m.body));log.append(row);
  }
  if(!log.childElementCount)log.append(el('p','No recent messages. Start the conversation.'));
  if(end)log.scrollTop=log.scrollHeight;
 }
 async function refresh(){
  if(!active()||privateMode||busy||document.hidden)return;
  const seq=++revision;
  try{const data=await request('read',{channel},uid);if(active()&&!privateMode&&revision===seq){show(data.items||[]);status.textContent=''}}
  catch(e){if(active()&&!privateMode&&revision===seq){last='';status.textContent=e.message;log.replaceChildren(el('p','Could not load this conversation.'),btn('Retry',refresh))}}
 }
 function contrast(){
  const hex=window.BigLWAViews?.aura?.()||'#d85f6d';
  input.style.setProperty('--accent',hex);
  const lum=[1,3,5].reduce((sum,i,k)=>sum+[.2126,.7152,.0722][k]*Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2),0);
  input.classList.toggle('cl-light',lum<.2);
 }
 input.onfocus=input.oninput=contrast;contrast();
 function select(id,name,video){
  if(busy)return;
  if(privateMode)privateText=input.value;else drafts.set(channel,input.value);
  channel=id;modeUI(false);input.value=drafts.get(id)||'';channelName=name;channelVideo=video||null;last='';revision++;
  title.textContent=name+' · Instant Message';input.placeholder='Message '+name;status.textContent='';stage.replaceChildren();log.replaceChildren(el('p','Loading messages…'));
  for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.channel===id));
  if(video){
   const frame=el('iframe');frame.title=name;frame.allowFullscreen=true;
   frame.src=video.twitch?'https://player.twitch.tv/?channel='+encodeURIComponent(video.id)+'&parent='+location.hostname+'&autoplay=false':'https://www.youtube-nocookie.com/embed/'+video.id;
   stage.append(frame);
  }
  refresh();
 }
 for(const name of ['Lounge','Music','Culture','Stream']){
  const id=name.toLowerCase(),b=btn('#'+name,()=>select(id,'#'+name));b.dataset.channel=id;nav.append(b);
 }
 function topics(){
  for(const card of root.querySelectorAll('.room-trend-item:not([data-chat-ready])')){
   const name=$('strong',card)?.textContent;
   if(!name||!/^(?:Culture (?:spotlight|editorial|anniversary)|Recent story)/.test($('small',card)?.textContent))continue;
   const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,70);
   card.dataset.chatReady='1';card.append(btn('Discuss in Lounge',()=>{select('topic-'+slug,name);box.scrollIntoView({block:'start'})}));
  }
 }
 const observer=new MutationObserver(topics);observer.observe($('#roomTrendSources',root)||root,{childList:true,subtree:true});topics();
 async function scan(){
  if(!active()||document.hidden||loading)return;
  loading=true;
  const [live,upcoming,member]=await Promise.allSettled([fetch('https://api.biglwa.com/stream/live-status',{cache:'no-store',signal:AbortSignal.timeout(8500)}).then(r=>r.json()),request('events',{},uid),window.StudioLinks?.live()]);
  loading=false;if(!active())return;
  const choices=new Map();
  if(live.value?.expiresAt>Date.now())for(const key of live.value.live||[]){
   const [provider,id]=key.split(':');
   if(provider==='youtube'&&titles[id])choices.set(id,{id,title:titles[id],live:true});
   if(provider==='twitch'&&/^\w{1,25}$/.test(id))choices.set(id,{id,title:id,twitch:true,live:true});
  }
  for(const v of upcoming.value?.events||[])if(/^[-\w]{11}$/.test(v.id))choices.set(v.id,v);
  for(const v of member.value||[])choices.set(v.id,{...v,title:(v.creator?v.creator+' · ':'')+v.title});
  eventList.replaceChildren();
  for(const v of choices.values())eventList.append(btn((v.live?'● Live · ':new Date(v.start).toLocaleString()+' · ')+v.title,()=>select('live-'+v.id,v.title,v)));
  if(!choices.size)eventList.textContent=live.value?.live?'No confirmed live rooms right now.':'Live schedule unavailable.';
  if(upcoming.status==='rejected')eventList.append(el('small',' Crunchyroll schedule unavailable.'));
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!active()||busy||!input.value.trim())return;
  if(privateMode){privateSubmit?.call(form,e);privateMessages.splice(0,privateMessages.length,...Array.from(log.childNodes).map(n=>n.cloneNode(true)));privateText=input.value;return;}
  busy=true;revision++;send.disabled=input.disabled=true;
  try{
   const data=await request('send',{channel,body:input.value,aura:window.BigLWAViews?.aura?.()||'#d85f6d'},uid);
   if(active()){input.value='';status.textContent='';show(data.items);log.scrollTop=log.scrollHeight}
  }catch(e){status.textContent=e.message}
  finally{busy=false;send.disabled=input.disabled=false;input.focus()}
 };
 box.addEventListener('biglwa:open-public-lounge',()=>select('lounge','#Lounge'));
 if(box.dataset.initialDraft==='true'){modeUI(true);title.textContent=privateTitle;input.placeholder=privatePlaceholder;}else select('lounge','#Lounge');
 const pending=window.__biglwaPendingLoungeTopic;
 let requested=null;
 if(pending&&pending.uid===uid&&/^topic-[a-z0-9-]{1,70}$/.test(pending.channel||'')){
  requested={channel:pending.channel,name:String(pending.name||'Topic chat').slice(0,100)};
  window.__biglwaPendingLoungeTopic=null;
 }else{
  const params=new URLSearchParams(location.search),slug=params.get('topic')||'';
  if(/^[a-z0-9-]{1,70}$/.test(slug)){
   requested={channel:'topic-'+slug,name:slug==='h3-podcast'?'H3 Podcast · Join the Tea':slug.replace(/-/g,' ')};
   params.delete('topic');const query=params.toString();
   try{history.replaceState(history.state,'',location.pathname+(query?'?'+query:'')+location.hash)}catch{}
  }
 }
 if(requested)select(requested.channel,requested.name);
 scan();
 const timer=setInterval(()=>{if(!active()){clearInterval(timer);clearInterval(check);observer.disconnect();box.remove();return}refresh()},10000),check=setInterval(scan,60000);
}
window.BigLWAOpenTopicRoom=function(slug,name){
 slug=String(slug||'').toLowerCase();
 if(!/^[a-z0-9-]{1,70}$/.test(slug))return false;
 const uid=owner();
 if(uid){
  try{
   localStorage.setItem('biglwaRoomTabV1:'+uid,'lounge');
   localStorage.setItem('biglwaActiveRoomV2:'+uid,'lounge');
  }catch{}
  window.__biglwaPendingLoungeTopic={uid,channel:'topic-'+slug,name:String(name||'Topic chat').slice(0,100)};
 }
 window.openBIGLWAModule?.('rooms');
 return Boolean(uid);
};
function mount(){
 if(!owner())return;
 const room=$('.room-lounge-mode');if(room&&!$('[data-lounge-unified]',room))lounge(room);
 const intro=$('.room-pixel-mode p');
 if(intro?.textContent.includes('Real-time member chat is not enabled'))intro.textContent='Open Lounge for public channels, live broadcasts and Groupchat.';
 for(const host of document.querySelectorAll('#socialConnect,[data-social-mail] aside,#biglwaMessengerPackages')){
  if($('.cl-actions',host))continue;
  const bar=el('div',null,'cl-actions');
  if(host.id==='socialConnect')bar.append(btn('Messages',()=>window.BigLWASocial.openMessages()));
  bar.append(btn('Instagram DMs',instagram));host.prepend(bar);
 }
}
let queued=false;
function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;mount()})}}
document.addEventListener('biglwa:community-profile-updated',schedule);
const targets='.room-lounge-mode,.room-pixel-mode,#socialConnect,[data-social-mail],#biglwaMessengerPackages,.messenger-head';
new MutationObserver(rs=>{
 if(rs.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(targets)||n.querySelector(targets)))))schedule();
}).observe(document.documentElement,{childList:true,subtree:true});
for(const event of ['biglwa:identity-updated','biglwa:account-storage-status','pageshow'])window.addEventListener(event,()=>{
 document.querySelectorAll('[data-community-owner]').forEach(n=>{if(n.dataset.communityOwner!==owner())n.remove()});schedule();
});
schedule();
})();
