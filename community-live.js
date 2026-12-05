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
 const box=el('section',null,'module-card wide cl-chat'),nav=el('nav'),events=el('div',null,'cl-events'),stage=el('div'),title=el('h2'),log=el('div',null,'cl-log'),form=el('form'),input=el('input'),send=el('button','Send'),status=el('small'),notice=el('small');
 box.dataset.communityOwner=uid;nav.setAttribute('aria-label','Lounge channels');log.setAttribute('role','log');status.setAttribute('role','status');
 input.required=true;input.maxLength=400;input.autocomplete='off';input.setAttribute('aria-label','Public message');send.type='submit';
 form.append(input,send);notice.textContent='Public to adult Lounge members · Last 24 hours shown. Posts are stored until removed.';
 box.append(el('small','LOUNGE   /   PUBLIC CHAT'),nav,events,stage,title,log,form,status,notice);root.prepend(box);
 let channel='',revision=0,last='',busy=false,loading=false;
 const muted=new Set(),drafts=new Map(),active=()=>box.isConnected&&owner()===uid&&window.BigLWACommunityProfile?.canUseLounge();
 function show(items){
  const key=JSON.stringify(items);
  if(last===key)return;
  const end=!last||log.scrollTop+log.clientHeight>=log.scrollHeight-32;
  last=key;log.replaceChildren();
  for(const m of items){
   if(muted.has(m.author))continue;
   const row=el('article'),who=el('strong',m.name),when=el('time',new Date(m.created).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));
   row.style.setProperty('--sender',m.aura);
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
  if(!active()||busy||document.hidden)return;
  const seq=++revision;
  try{const data=await request('read',{channel},uid);if(active()&&revision===seq){show(data.items);status.textContent=''}}
  catch(e){if(revision===seq)status.textContent=e.message}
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
  drafts.set(channel,input.value);input.value=drafts.get(id)||'';channel=id;last='';revision++;
  title.textContent=name;input.placeholder='Message '+name;status.textContent='';stage.replaceChildren();log.replaceChildren(el('p','Loading messages…'));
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
  events.replaceChildren();
  for(const v of choices.values())events.append(btn((v.live?'● Live · ':new Date(v.start).toLocaleString()+' · ')+v.title,()=>select('live-'+v.id,v.title,v)));
  if(!choices.size)events.textContent=live.value?.live?'No confirmed live rooms right now.':'Live schedule unavailable.';
  if(upcoming.status==='rejected')events.append(el('small',' Crunchyroll schedule unavailable.'));
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!active()||busy||!input.value.trim())return;
  busy=true;revision++;send.disabled=input.disabled=true;
  try{
   const data=await request('send',{channel,body:input.value,aura:window.BigLWAViews.aura()},uid);
   if(active()){input.value='';status.textContent='';show(data.items);log.scrollTop=log.scrollHeight}
  }catch(e){status.textContent=e.message}
  finally{busy=false;send.disabled=input.disabled=false;input.focus()}
 };
 select('lounge','#Lounge');scan();
 const timer=setInterval(()=>{if(!active()){clearInterval(timer);clearInterval(check);observer.disconnect();box.remove();return}refresh()},10000),check=setInterval(scan,60000);
}
function mount(){
 if(!owner())return;
 const room=$('.room-lounge-mode');if(room&&!$('.cl-chat',room))lounge(room);
 const intro=$('.room-pixel-mode p');
 if(intro?.textContent.includes('Real-time member chat is not enabled'))intro.textContent='Open Lounge for public channels, live broadcasts and private drafts.';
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
