/* One account session and one connections roster for header, Connect, Logs and Sqwidz. */
(()=>{
'use strict';if(window.BigLWASocial)return;
const BASE='https://api.biglwa.com/social/';
const LEGACY_BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev/social/';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let sdk,identity='',people=[],online=[],inbox=[],incoming=[],outgoing=[],timer,refreshing=null,rosterError='',rosterReady=false;
async function auth(){if(!sdk)sdk=Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]).then(([a,f])=>{const account=f.getAuth(a.getApps()[0]);f.onAuthStateChanged(account,user=>{if(identity&&identity!==user?.uid){document.getElementById('biglwaGroupChat')?.close();identity='';people=[];online=[];inbox=[];incoming=[];outgoing=[];rosterReady=false;rosterError='';document.querySelectorAll('[data-social-private]').forEach(el=>{el._bookinizRun=null;el.replaceChildren()});document.querySelectorAll('[data-social-send]').forEach(el=>el.hidden=true);document.querySelectorAll('[data-social-mail]').forEach(el=>{delete el.dataset.recipient;delete el.dataset.recipientUid});paintPeople()}if(user)setTimeout(refresh,0)});return account});let a;try{a=await sdk}catch(e){sdk=null;throw e}await a.authStateReady();if(!a.currentUser)throw Error('Sign in to continue.');return a.currentUser}
async function request(path,body){
 const user=await auth(),uid=user.uid,token=await user.getIdToken();
 const options={method:body===undefined?'GET':'POST',cache:'no-store',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})};
 // Both addresses route to the same Worker. Only retry safe reads and
 // canonical pair creation (idempotent for an existing pending/accepted pair).
 const retryable=body===undefined||path==='friends'||path==='presence';
 async function attempt(base){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  try{return await fetch(base+path,{...options,signal:controller.signal})}finally{clearTimeout(timeout)}
 }
 let response;
 try{response=await attempt(BASE)}catch(error){
  if((await auth()).uid!==uid)throw Error('Account changed. Try again.');
  if(!retryable)throw Error('Could not reach BIG LWA. Check your connection and try again.');
  try{response=await attempt(LEGACY_BASE)}catch{throw Error('Could not reach BIG LWA. Check your connection and try again.')}
 }
 if((await auth()).uid!==uid)throw Error('Account changed. Try again.');
 let data;try{data=await response.json()}catch{throw Error('BIG LWA returned an unexpected response. Try again.')}
 if(!response.ok)throw Error(data.error||'Could not complete this update. Try again.');
 return data;
}
async function upload(file){if(file.size>25*1024*1024)throw Error('Choose a file up to 25 MB.');const user=await auth(),uid=user.uid,token=await user.getIdToken();try{const {optimizeUpload}=await import('/media-renditions.js?v=fullsize1');file=await optimizeUpload(file)}catch{}const response=await fetch(BASE+'upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':file.type},body:file});const data=await response.json();if(!response.ok)throw Error(data.error||'Upload failed.');if((await auth()).uid!==uid)throw Error('Account changed. Try again.');return data.asset}
const INSTAGRAM_INBOX_URL='https://biglwa-lounge.leianmulatre-284.workers.dev/instagram';
async function instagramRequest(body={}){
 const user=await auth(),uid=user.uid,token=await user.getIdToken();
 let response,data;
 try{
  response=await fetch(INSTAGRAM_INBOX_URL,{method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  data=await response.json();
 }catch(error){
  if(error?.name==='AbortError'||error?.name==='TimeoutError')throw Error('Instagram is taking too long to respond. Try again.');
  throw Error('Could not reach the Instagram inbox. Check your connection and try again.');
 }
 if((await auth()).uid!==uid)throw Error('Account changed. Try again.');
 if(!response.ok)throw Error(data?.error||'Instagram could not complete this request.');
 return data;
}
const say=(host,message)=>{const el=host.querySelector('[data-social-status]');if(el)el.textContent=message};
function personMarkup(person,action='message'){return '<button type="button" class="social-person" data-social-person="'+esc(person.username)+'" data-social-uid="'+esc(person.uid||'')+'" data-person-action="'+action+'"><span class="social-avatar">'+esc((person.name||person.username||'?').slice(0,1).toUpperCase())+'</span><span><strong>'+esc(person.name||person.username)+'</strong><small>@'+esc(person.username)+'</small></span>'+(online.includes(person.uid)?'<i class="online-dot" aria-label="Online"></i>':'')+'</button>'}
const matchesPerson=(p,name,uid)=>uid&&p.uid===uid||String(p.username||'').toLowerCase()===String(name||'').replace(/^@/,'').toLowerCase();
function friendStatus(name,uid){return people.some(p=>matchesPerson(p,name,uid))?'accepted':incoming.some(p=>matchesPerson(p,name,uid))?'incoming':outgoing.some(p=>matchesPerson(p,name,uid))?'outgoing':'none'}
function syncRequestButton(b){const status=friendStatus(b.dataset.blBoo||b.dataset.socialAdd,b.dataset.blBooUid);const label=b.querySelector('.bl-boo-label')||b;label.textContent=status==='accepted'?'Boo ✓':status==='outgoing'?'Request sent':status==='incoming'?'Respond to Boo Request':b.id==='biglwaVisitorAdd'?'Add Boo':'Boo Request';b.disabled=b.dataset.sending==='1'||status==='accepted'||status==='outgoing';b.setAttribute('aria-label',label.textContent+' · @'+(b.dataset.blBoo||b.dataset.socialAdd));}
function applyFriendResult(result){const p=result.person;if(!p?.uid)return;people=people.filter(x=>x.uid!==p.uid);incoming=incoming.filter(x=>x.uid!==p.uid);outgoing=outgoing.filter(x=>x.uid!==p.uid);if(result.status==='accepted')people.push(p);if(result.status==='incoming')incoming.push(p);if(result.status==='outgoing')outgoing.push(p);paintPeople()}
async function sendBoo(username){const handle=String(username||'').trim().replace(/^@/,'').toLowerCase();if(!handle)throw Error('Choose a BIG LWA member.');const result=await request('friends',{username:handle});if(!result.person?.uid||!['accepted','outgoing','incoming'].includes(result.status))throw Error('Boo Request service is unavailable. Try again.');applyFriendResult(result);void refresh(true);return result}
function paintPeople(){
 const button=document.getElementById('socialOnlineFriends');if(button){button.innerHTML='<i class="online-dot"></i><span>'+online.length+' friends online</span>';button.title='Open Boos in Logs';if(incoming.length)button.querySelector('span').textContent+=' · '+incoming.length+' Boo request'+(incoming.length===1?'':'s')}
 document.querySelectorAll('[data-social-friends]').forEach(el=>{el.innerHTML=people.map(p=>personMarkup(p)).join('')||'<p class="social-empty">'+esc(rosterError||(!rosterReady?'Loading Boos…':'No accepted Boos yet. Find a member to send a Boo Request.'))+'</p>'});
 document.querySelectorAll('#studioLogsDialog[open] [data-social-mail]').forEach(pane=>{const list=pane.querySelector('[data-social-bookiniz]');if(list&&!list.hidden)loadLogsBookiniz(pane)});
 document.querySelectorAll('[data-social-requests]').forEach(el=>{el.innerHTML='<h4>Received · '+incoming.length+'</h4>'+(incoming.map(p=>'<div class="social-result">'+personMarkup(p)+'<button type="button" data-friend-answer="accept" data-friend-uid="'+esc(p.uid)+'">Accept</button><button type="button" data-friend-answer="reject" data-friend-uid="'+esc(p.uid)+'">Decline</button></div>').join('')||'<p class="social-empty">'+esc(rosterError||(!rosterReady?'Loading requests…':'No received requests.'))+'</p>')+'<h4>Sent · '+outgoing.length+'</h4>'+(outgoing.map(p=>'<div class="social-result">'+personMarkup(p)+'<small>Request sent · pending</small></div>').join('')||'<p class="social-empty">No sent requests.</p>')});
 document.querySelectorAll('[data-mail-mode="requests"]').forEach(b=>{b.textContent='Boo Requests'+(incoming.length?' ('+incoming.length+')':'')});
 document.querySelectorAll('[data-social-add],[data-bl-boo]').forEach(syncRequestButton);
 window.dispatchEvent(new Event('biglwa:social-roster-updated'));
}
async function refresh(force=false){
 if(document.hidden&&!force)return;
 if(refreshing){if(!force)return refreshing;await refreshing;return refresh(true)}
 const run=async()=>{try{const user=await auth();if(identity!==user.uid){identity=user.uid;people=[];online=[];inbox=[];incoming=[];outgoing=[];rosterReady=false;rosterError='';document.querySelectorAll('[data-social-private]').forEach(el=>el.replaceChildren())}const expected=identity,presence=await request('presence',{online:true});if(identity!==expected)return;people=presence.people||[];online=presence.online||[];incoming=presence.incoming||[];outgoing=presence.outgoing||[];rosterReady=true;rosterError='';paintPeople()}catch(error){rosterError=error.message;paintPeople();const el=document.getElementById('socialOnlineFriends');if(el){el.textContent='Friends unavailable';el.title=error.message}}};
 refreshing=run();try{await refreshing}finally{refreshing=null}
}
function header(){const card=document.querySelector('#studioApp #connect');if(!card||document.getElementById('socialOnlineFriends'))return;const invite=[...card.querySelectorAll('button')].find(b=>/invite/i.test(b.textContent));const button=document.createElement('button');button.type='button';button.id='socialOnlineFriends';button.className='social-online';button.textContent='Friends';if(invite){let actions=invite.closest('.connect-status-actions');if(!actions){actions=document.createElement('div');actions.className='connect-status-actions';invite.before(actions);actions.append(invite)}actions.append(button)}else card.append(button);button.onclick=()=>openMessages(incoming.length?'requests':'friends');refresh();clearInterval(timer);timer=setInterval(()=>{
 refresh();const dialog=document.querySelector('#studioLogsDialog[open]'),pane=dialog?.querySelector('[data-social-mail]');
 if(pane?.dataset.provider==='instagram'){refreshInstagramInbox(pane).catch(()=>{});if(pane.dataset.instagramThread)refreshInstagramChat(pane).catch(()=>{})}
 else if(pane?.querySelector('[data-social-chat]'))refreshChat(dialog).catch(()=>{});
},30000)}
function openMessages(tab='messages',username='',uid=''){
 window.BIGLWAActivity?.open();const dialog=document.getElementById('studioLogsDialog');if(!dialog)return;
 dialog._showStudioMailTab?.('messages');mountMessages(dialog.querySelector('[data-studio-mail-pane="messages"]'));const pane=dialog.querySelector('[data-social-mail]');
 if(['friends','bookiniz','requests'].includes(tab))dialog.querySelector('[data-mail-mode="'+(tab==='bookiniz'?'bookiniz':'friends')+'"]')?.click();
 if(tab==='instagram')pane?.querySelector('[data-inbox-source="instagram"]')?.click();
 if(username)showChat(pane,username,uid);refresh(true);
}
async function find(host,query){const target=host.querySelector('[data-social-results]'),run=Symbol();target._findRun=run;const term=String(query||'').trim().replace(/^@/,'');if(term.length<2){target.textContent='Enter at least two characters.';return}target.textContent='Finding members…';try{const user=await auth();const results=(await request('find?q='+encodeURIComponent(term))).items;if(!host.isConnected||target._findRun!==run)return;target.innerHTML=results.filter(p=>p.uid!==user.uid).map(p=>'<div class="social-result">'+personMarkup(p)+'<button type="button" data-social-add="'+esc(p.username)+'">Boo Request</button><a href="/'+encodeURIComponent(p.username)+'">Profile ↗</a></div>').join('')||'<p>No matching members.</p>';paintPeople()}catch(e){if(target._findRun===run)target.textContent=e.message}}
function bindFind(host){host.querySelector('[data-social-find]')?.addEventListener('submit',e=>{e.preventDefault();find(host,e.target.querySelector('input').value)});host.addEventListener('click',async e=>{const answer=e.target.closest('[data-friend-answer]');if(answer){const row=answer.closest('.social-result'),buttons=row.querySelectorAll('[data-friend-answer]');buttons.forEach(b=>b.disabled=true);try{await request('friends/respond',{uid:answer.dataset.friendUid,action:answer.dataset.friendAnswer});const person=incoming.find(p=>p.uid===answer.dataset.friendUid);incoming=incoming.filter(p=>p.uid!==answer.dataset.friendUid);if(person&&answer.dataset.friendAnswer==='accept'&&!people.some(p=>p.uid===person.uid))people.push(person);paintPeople();await refresh(true);say(host,answer.dataset.friendAnswer==='accept'?'Boo Request accepted.':'Boo Request declined.')}catch(error){say(host,error.message);buttons.forEach(b=>b.disabled=false)}return}const add=e.target.closest('[data-social-add]');if(add){if(friendStatus(add.dataset.socialAdd)==='incoming'){openMessages('requests');return}add.dataset.sending='1';add.disabled=true;try{const result=await sendBoo(add.dataset.socialAdd);say(host,result.status==='accepted'?'Already connected.':result.status==='incoming'?'You have a Boo Request from this member.':'Boo Request sent. Waiting for acceptance.');if(result.status==='incoming')openMessages('requests')}catch(error){say(host,error.message)}finally{delete add.dataset.sending;syncRequestButton(add)}return}const person=e.target.closest('[data-social-person]');if(person){if(host.matches('[data-social-mail]'))showChat(host,person.dataset.socialPerson,person.dataset.socialUid);else openMessages('messages',person.dataset.socialPerson,person.dataset.socialUid)}})}
document.addEventListener('click',async e=>{const button=e.target.closest('[data-bl-boo]');if(!button||button.disabled)return;e.preventDefault();e.stopPropagation();const status=button.closest('.bl-user-card')?.querySelector('.bl-boo-status');const sayCard=message=>{if(status)status.textContent=message;else if(button.id==='biglwaVisitorAdd'){const note=document.getElementById('biglwaVisitorAddStatus');if(note)note.textContent=message}};if(friendStatus(button.dataset.blBoo,button.dataset.blBooUid)==='incoming'){openMessages('requests');return}button.dataset.sending='1';button.disabled=true;sayCard('Sending Boo Request…');try{const result=await sendBoo(button.dataset.blBoo);sayCard(result.status==='accepted'?'Already connected.':result.status==='incoming'?'You have an incoming Boo Request.':'Boo Request sent.');if(result.status==='incoming')openMessages('requests')}catch(error){sayCard(error.message)}finally{delete button.dataset.sending;syncRequestButton(button)}},true);
// AOL-inspired IM window, shared by Connect and Lounge. No group messages are stored in browser storage.
function openGroupChat(){
 const existing=document.getElementById('biglwaGroupChat');if(existing?.open)return;
 const dialog=document.createElement('dialog');dialog.id='biglwaGroupChat';dialog.className='biglwa-aim-group';
 dialog.innerHTML='<header class="aim-title"><strong>BIG LWA · Groupchat</strong><button type="button" data-group-close aria-label="Close groupchat">×</button></header><div class="aim-group-layout"><aside><button type="button" data-group-new>＋ New group</button><div data-group-list></div></aside><section><div data-group-main>Choose a group or start one with your Boos.</div><form data-group-send hidden><textarea maxlength="2000" required aria-label="Group message" placeholder="Type a message…"></textarea><button type="submit">Send IM</button></form><p data-group-status role="status"></p></section></div>';
 document.body.append(dialog);dialog.showModal();
 let selected='',epoch=0,poll,closed=false;
 const $=s=>dialog.querySelector(s),status=m=>{$('[data-group-status]').textContent=m},form=$('[data-group-send]'),main=$('[data-group-main]');
 const reset=()=>{selected='';epoch++;form.hidden=true;form.reset();main.replaceChildren();status('')};
 const profileLink=(name)=>{const a=document.createElement('a');a.textContent='@'+name;a.href='/'+encodeURIComponent(name);return a};
 async function loadGroups(){try{const data=await request('groups');if(closed)return;const list=$('[data-group-list]');list.replaceChildren();for(const g of data.items||[]){const b=document.createElement('button');b.type='button';b.textContent=g.name;b.onclick=()=>select(g.id);list.append(b)}if(!list.childElementCount)list.textContent='No groups yet.'}catch(e){status(e.message)}}
 async function read(id,seq){try{const data=await request('groups/'+id+'/messages');if(closed||epoch!==seq||selected!==id)return;
  const heading=document.createElement('h3');heading.textContent=data.group.name;
  const names=document.createElement('p');names.className='aim-members';for(const p of data.group.members){if(names.childNodes.length)names.append(' · ');names.append(profileLink(p.username))}
  const leave=document.createElement('button');leave.type='button';leave.textContent='Leave group';leave.onclick=async()=>{if(!confirm('Leave this group?'))return;try{await request('groups/'+id+'/leave',{});reset();await loadGroups()}catch(e){status(e.message)}};
  const log=document.createElement('div');log.className='aim-message-log';log.setAttribute('role','log');for(const m of [...data.items].reverse()){const p=document.createElement('p');p.append(profileLink(m.username),': '+m.text);log.append(p)}
  const previous=main.querySelector('.aim-message-log');const atEnd=!previous||previous.scrollTop+previous.clientHeight>=previous.scrollHeight-24;const scroll=previous?.scrollTop||0;
  main.replaceChildren(heading,names,leave,log);log.scrollTop=atEnd?log.scrollHeight:scroll;status('');
 }catch(e){if(!closed&&epoch===seq)status(e.message)}}
 function select(id){reset();selected=id;form.hidden=false;main.textContent='Loading group…';read(id,epoch)}
 $('[data-group-new]').onclick=async()=>{reset();const run=epoch;main.textContent='Loading Boos…';try{await refresh(true);if(closed||epoch!==run)return;main.replaceChildren();const create=document.createElement('form');const name=document.createElement('input');name.required=true;name.maxLength=60;name.placeholder='Group name';name.setAttribute('aria-label','Group name');create.append(name);
  const note=document.createElement('p');note.textContent='Choose at least two accepted Boos. They can leave at any time.';create.append(note);
  for(const p of people){const label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=p.uid;label.append(c,' '+(p.name||p.username)+' (@'+p.username+')');create.append(label)}
  const b=document.createElement('button');b.textContent='Start group';create.append(b);create.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{const members=[...create.querySelectorAll('input:checked')].map(x=>x.value);const result=await request('groups',{name:name.value,members});if(closed||epoch!==run)return;await loadGroups();select(result.group.id)}catch(e){status(e.message)}finally{b.disabled=false}};main.append(create)
 }catch(e){status(e.message)}};
 form.onsubmit=async e=>{e.preventDefault();const id=selected,seq=epoch,input=form.querySelector('textarea'),button=form.querySelector('button');if(!id||!input.value.trim())return;button.disabled=true;try{await request('groups/'+id+'/messages',{text:input.value});if(!closed&&epoch===seq){input.value='';await read(id,seq)}}catch(e){status(e.message)}finally{button.disabled=false}};
 $('[data-group-close]').onclick=()=>dialog.close();dialog.onclose=()=>{closed=true;clearInterval(poll);dialog.remove()};
 const closeOnAccount=()=>dialog.close();window.addEventListener('biglwa:identity-updated',closeOnAccount,{once:true});dialog.addEventListener('close',()=>window.removeEventListener('biglwa:identity-updated',closeOnAccount),{once:true});
 poll=setInterval(()=>{if(selected&&!document.hidden)read(selected,epoch)},10000);loadGroups();
}
const findMarkup='<form data-social-find class="social-find"><input aria-label="Find user" placeholder="Find user · @username" required maxlength="30"><button type="submit">Find</button></form><div data-social-results></div>';
function mountConnect(host){if(!host||host.querySelector('#socialConnect'))return;const section=document.createElement('section');section.id='socialConnect';host.querySelectorAll('form.connect-user-search').forEach(el=>el.remove());section.className='module-card social-connect connect-user-search';section.innerHTML='<h2>Find user</h2>'+findMarkup+'<h3>Boo Requests</h3><div data-social-requests data-social-private></div><h3>Your Boos</h3><div data-social-friends data-social-private></div><p data-social-status role="status"></p>';host.querySelector('.module-heading')?.after(section);if(!section.isConnected)host.prepend(section);bindFind(section);paintPeople();refresh()}
function mountMessages(host){
 if(!host||host.querySelector('[data-social-mail]'))return;
 host.innerHTML='<div data-social-mail class="social-mail"><aside><h3 class="logs-column-title">Messages</h3><nav class="social-inbox-sources" aria-label="Message source"><button type="button" data-inbox-source="biglwa" aria-pressed="true">Messages</button><button type="button" data-inbox-source="instagram" aria-pressed="false">Instagram DMs</button></nav><div data-social-find-wrap>'+findMarkup+'</div><div data-social-conversations data-social-private></div><div data-instagram-conversations data-social-private hidden></div></aside><section class="social-conversation"><div data-social-chat data-social-private aria-live="polite"><p class="social-empty">Choose a Boo, Bookini or member to start a conversation.</p></div><form data-social-send hidden><label class="sr-only" for="socialMessageText">Message</label><textarea id="socialMessageText" rows="2" maxlength="2000" placeholder="Message…" required></textarea><button type="submit">Send ↑</button></form><p data-social-status role="status"></p></section><section class="logs-connect-rail" aria-label="Connect"><div class="logs-connect-heading"><h3 class="logs-column-title"><span class="logs-connect-mark" aria-hidden="true">⌘</span>Connect</h3><nav aria-label="Your connections"><button type="button" data-mail-mode="friends" aria-pressed="true">Boo</button><button type="button" data-mail-mode="bookiniz" aria-pressed="false">Bookiniz</button></nav></div><div data-social-boo-pane><div data-social-requests data-social-private></div><div data-social-friends data-social-private></div></div><div data-social-bookiniz data-social-private hidden></div></section></div>';
 const pane=host.firstElementChild,heading=pane.querySelector('.logs-connect-heading'),dialog=host.closest('#studioLogsDialog'),header=dialog?.querySelector('.visitor-dialog-head');
 if(header)header.insertBefore(heading,header.querySelector('.visitor-dialog-close'));
 const mark=heading.querySelector('.logs-connect-mark'),original=document.querySelector('#studioApp #connect .biglwa-card-heading-row .card-icon,#studioApp #connect .card-head .card-icon,#studioApp #connect .studio-symbol-mark,#studioApp #connect .card-icon');
 if(original){const copy=original.cloneNode(true);copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));mark.replaceChildren(copy)}
 bindFind(pane);paintPeople();
 heading.querySelectorAll('[data-mail-mode]').forEach(b=>b.onclick=()=>{
  heading.querySelectorAll('[data-mail-mode]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
  pane.querySelector('[data-social-boo-pane]').hidden=b.dataset.mailMode!=='friends';
  pane.querySelector('[data-social-bookiniz]').hidden=b.dataset.mailMode!=='bookiniz';
  if(b.dataset.mailMode==='bookiniz')loadLogsBookiniz(pane);if(b.dataset.mailMode==='friends')refresh(true);
 });
 pane.querySelectorAll('[data-inbox-source]').forEach(b=>b.onclick=()=>{
  pane._dmSelection=Symbol();pane._dmReady=false;delete pane.dataset.recipient;delete pane.dataset.recipientUid;delete pane.dataset.instagramThread;
  const form=pane.querySelector('[data-social-send]');form.hidden=true;form.reset();
  pane.querySelector('[data-social-chat]').innerHTML='<p class="social-empty">'+(b.dataset.inboxSource==='instagram'?'Choose an Instagram conversation to view messages and reply.':'Choose a Boo, Bookini or member to start a conversation.')+'</p>';
  say(pane,'');setInboxSource(pane,b.dataset.inboxSource,true);
 });
 pane.querySelector('[data-instagram-conversations]').addEventListener('click',e=>{const row=e.target.closest('[data-instagram-thread]');if(row)showInstagramChat(pane,row.dataset.instagramThread)});
 pane.querySelector('[data-social-send]').onsubmit=async e=>{
  e.preventDefault();const input=e.target.querySelector('textarea'),button=e.target.querySelector('button'),selection=pane._dmSelection;if(!pane._dmReady)return;
  button.disabled=true;say(pane,'Sending…');
  try{
   if(pane.dataset.provider==='instagram'){
    const thread=pane.dataset.instagramThread;if(!thread)throw Error('Choose an Instagram conversation first.');
    const result=await instagramRequest({thread,message:input.value});if(!result.sent)throw Error('Instagram did not confirm that the message was sent.');
    if(pane._dmSelection===selection){input.value='';say(pane,'Sent to @'+(result.recipient?.username||'your Instagram conversation'));await refreshInstagramChat(pane).catch(error=>say(pane,error.message))}
    await refreshInstagramInbox(pane).catch(()=>{});
   }else{
    const to=pane.dataset.recipient,toUid=pane.dataset.recipientUid;if(!to)return;
    await request('messages',{to,...(toUid?{toUid}:{}),text:input.value});
    if(pane._dmSelection===selection){input.value='';say(pane,'Sent');await refreshChat(pane).catch(()=>{})}await refreshInbox(pane).catch(()=>{});
   }
  }catch(error){if(pane._dmSelection===selection)say(pane,error.message)}
  finally{if(pane._dmSelection===selection)button.disabled=!pane._dmReady}
 };
 setInboxSource(pane,'biglwa',false);refreshInbox(pane).catch(e=>say(pane,e.message));refresh(true);
}
async function loadLogsBookiniz(pane){const target=pane.querySelector('[data-social-bookiniz]');if(!target)return;const run=Symbol();target._bookinizRun=run;target.textContent='Loading Bookiniz…';try{const user=await auth(),uid=user.uid;const {uids=[]}=await request('bookiniz');if(!pane.isConnected||target._bookinizRun!==run||target.hidden||identity!==uid||(await auth()).uid!==uid)return;const allowed=new Set(uids);target.innerHTML=people.filter(p=>allowed.has(p.uid)).map(p=>personMarkup(p)).join('')||'<p class="social-empty">No Bookiniz yet. Choose your inner circle in Connect.</p>'}catch(e){if(pane.isConnected&&target._bookinizRun===run&&!target.hidden)target.textContent=e.message}}
async function refreshInbox(pane){
 const data=await request('inbox');inbox=data.items.sort((a,b)=>b.updatedAt-a.updatedAt);
 if(!pane.isConnected)return;
 pane.querySelector('[data-social-conversations]').innerHTML=inbox.map(p=>personMarkup(p)).join('')||'<p class="social-empty">No DMs yet. Choose a Boo or Bookini, or find a member.</p>';
}
function setInboxSource(pane,source,load=true){
 const instagram=source==='instagram';pane.dataset.provider=instagram?'instagram':'biglwa';
 pane.querySelectorAll('[data-inbox-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.inboxSource===(instagram?'instagram':'biglwa'))));
 pane.querySelector('[data-social-find-wrap]').hidden=instagram;
 pane.querySelector('[data-social-conversations]').hidden=instagram;
 pane.querySelector('[data-instagram-conversations]').hidden=!instagram;
 const input=pane.querySelector('[data-social-send] textarea');input.maxLength=instagram?1000:2000;input.placeholder=instagram?'Message on Instagram…':'Message…';
 if(load){if(instagram)refreshInstagramInbox(pane).catch(e=>say(pane,e.message));else refreshInbox(pane).catch(e=>say(pane,e.message))}
}
function displayTime(value){const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}
async function refreshInstagramInbox(pane){
 const target=pane.querySelector('[data-instagram-conversations]'),run=Symbol();target._instagramRun=run;
 target.innerHTML='<p class="social-empty">Loading Instagram DMs…</p>';
 const data=await instagramRequest({});
 if(!pane.isConnected||pane.dataset.provider!=='instagram'||target._instagramRun!==run)return;
 pane.dataset.instagramAccount=data.account?.username||'';
 const threads=data.threads||[];
 target.innerHTML=threads.map(thread=>'<button type="button" class="social-instagram-thread '+(pane.dataset.instagramThread===thread.id?'is-active':'')+'" data-instagram-thread="'+esc(thread.id)+'" aria-pressed="'+String(pane.dataset.instagramThread===thread.id)+'"><span class="social-instagram-avatar">'+esc((thread.username||thread.name||'?').slice(0,1).toUpperCase())+'</span><span class="social-instagram-copy"><strong>'+esc(thread.name||thread.username||'Conversation')+'</strong><small>@'+esc(thread.username||'Instagram member')+'</small></span><time>'+esc(displayTime(thread.time))+'</time></button>').join('')||'<p class="social-empty">No Instagram conversations yet. Reconnect your professional account in Orbit if you expected messages here.</p>';
}
async function showInstagramChat(pane,thread){
 if(!pane||!thread)return;setInboxSource(pane,'instagram',false);
 const selection=pane._dmSelection=Symbol();pane._dmReady=false;pane.dataset.instagramThread=thread;
 const form=pane.querySelector('[data-social-send]'),input=form.querySelector('textarea');form.hidden=false;form.querySelector('button').disabled=true;input.maxLength=1000;
 pane.querySelector('[data-social-chat]').textContent='Opening Instagram conversation…';say(pane,'');
 try{await refreshInstagramChat(pane)}catch(error){if(pane._dmSelection===selection)say(pane,error.message)}
}
async function refreshInstagramChat(pane){
 const thread=pane.dataset.instagramThread,selection=pane._dmSelection;if(!thread)return;
 const data=await instagramRequest({thread});
 if(!pane.isConnected||pane._dmSelection!==selection||pane.dataset.provider!=='instagram'||pane.dataset.instagramThread!==thread)return;
 const person=data.recipient||{},username=person.username||'Instagram member',chat=pane.querySelector('[data-social-chat]');
 pane._dmReady=true;pane.querySelector('[data-social-send] button').disabled=false;
 const profile=username!=='Instagram member'?' <a class="social-instagram-profile" href="https://www.instagram.com/'+encodeURIComponent(username)+'/" target="_blank" rel="noopener noreferrer">Open Instagram ↗</a>':'';
 chat.innerHTML='<header><span class="social-instagram-avatar">'+esc(username.slice(0,1).toUpperCase())+'</span><span class="social-instagram-heading"><strong>'+esc(username)+'</strong><small>Instagram · Direct Messages</small></span>'+profile+'</header><div class="social-bubbles instagram-bubbles" role="log" aria-label="Instagram conversation">'+(data.messages||[]).map(m=>'<article class="social-bubble instagram-bubble '+(m.mine?'mine':'')+'"><p>'+esc(m.body||'Media · open Instagram to view')+'</p><time>'+esc(displayTime(m.time))+'</time></article>').join('')+'</div>';
 chat.querySelector('.social-bubbles')?.lastElementChild?.scrollIntoView({block:'nearest'});
}
async function showChat(pane,username,uid=''){
 if(!pane)return;setInboxSource(pane,'biglwa',false);
 const selection=pane._dmSelection=Symbol();pane._dmReady=false;pane.dataset.recipient=username;pane.dataset.recipientUid=uid;delete pane.dataset.instagramThread;
 const form=pane.querySelector('[data-social-send]'),input=form.querySelector('textarea');form.hidden=false;input.maxLength=2000;form.querySelector('button').disabled=true;
 pane.querySelector('[data-social-chat]').textContent='Opening @'+username+'…';say(pane,'');
 try{await refreshChat(pane)}catch(e){if(pane._dmSelection===selection)say(pane,e.message)}
}
async function refreshChat(host){const pane=host.matches?.('[data-social-mail]')?host:host.querySelector('[data-social-mail]');if(!pane?.dataset.recipient)return;const username=pane.dataset.recipient,toUid=pane.dataset.recipientUid,selection=pane._dmSelection,chat=pane.querySelector('[data-social-chat]'),query='messages?to='+encodeURIComponent(username)+(toUid?'&toUid='+encodeURIComponent(toUid):''),data=await request(query);if(pane._dmSelection!==selection||pane.dataset.recipient!==username||!pane.isConnected)return;pane._dmReady=true;pane.querySelector('[data-social-send] button').disabled=false;chat.innerHTML='<header><a href="/'+encodeURIComponent(data.person.username)+'">'+esc(data.person.name||data.person.username)+'</a><small>@'+esc(data.person.username)+'</small></header><div class="social-bubbles">'+data.items.reverse().map(m=>'<article class="social-bubble '+(m.uid===identity?'mine':'')+'"><p>'+esc(m.text)+'</p><time>'+esc(new Date(m.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))+'</time></article>').join('')+'</div>'+(data.cursor?'<button type="button" data-older-messages>Older messages</button>':'');chat.querySelector('.social-bubbles')?.lastElementChild?.scrollIntoView({block:'nearest'});const older=chat.querySelector('[data-older-messages]');if(older)older.onclick=async()=>{older.disabled=true;try{const previous=await request(query+'&cursor='+encodeURIComponent(data.cursor));if(pane._dmSelection!==selection||!pane.isConnected)return;chat.querySelector('.social-bubbles').insertAdjacentHTML('afterbegin',previous.items.reverse().map(m=>'<article class="social-bubble '+(m.uid===identity?'mine':'')+'"><p>'+esc(m.text)+'</p><time>'+esc(new Date(m.createdAt).toLocaleString())+'</time></article>').join(''));older.remove()}catch(e){say(pane,e.message);older.disabled=false}}}
function mediaMarkup(p){if(!p.media)return '';const src=esc(p.media);let u;try{u=new URL(p.media)}catch{return ''}const youtube=['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(u.hostname);if(youtube){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).at(-1);if(/^[\w-]{11}$/.test(id||''))return '<iframe class="sqz-media '+(p.portrait?'portrait':'')+'" src="https://www.youtube.com/embed/'+id+'" title="'+esc(p.text.slice(0,80))+'" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>'}
 if(p.kind==='photo')return '<img class="sqz-media '+(p.portrait?'portrait':'')+'" src="'+src+'" alt="'+esc(p.text.slice(0,150))+'" loading="lazy">';if(p.kind==='audio')return '<audio class="sqz-media" controls preload="none" src="'+src+'"></audio>';if(p.kind==='video'||(p.kind==='live'&&/\.(mp4|webm|m3u8)(\?|$)/i.test(p.media)))return '<video class="sqz-media '+(p.portrait?'portrait':'')+'" controls playsinline preload="none" src="'+src+'"></video>';return '<a href="'+src+'" target="_blank" rel="noopener noreferrer">Open '+esc(p.kind)+' stream ↗</a>'}
function postMarkup(p){return '<article class="sqz-post" data-sqz-id="'+esc(p.id)+'"><header><a href="/'+encodeURIComponent(p.username||'')+'">@'+esc(p.username||'member')+'</a><time>'+esc(new Date(p.createdAt?.toMillis?.()||p.createdAt||Date.now()).toLocaleDateString())+'</time><small>'+esc(p.kind||'sqwib')+'</small></header>'+mediaMarkup(p)+(p.kind==='essay'&&p.text.length>1000?'<p class="sqz-writing">'+esc(p.text.slice(0,1000))+'</p><details class="sqz-long-read"><summary>Continue reading</summary><p class="sqz-writing">'+esc(p.text.slice(1000))+'</p></details>':'<p class="sqz-writing">'+esc(p.text)+'</p>')+'<footer><button data-sqz-action="float" title="Float · upvote">↑ Float</button><button data-sqz-action="ink" title="Ink · downvote">↓ Ink</button><button data-sqz-action="reply">↩ Reply</button><button data-sqz-action="resqwib" '+(!p.allowResqwib?'disabled title="Resqwibs disabled by author"':'')+'>↻ Resqwib</button><button data-sqz-action="fish">🐟 Fish</button><button data-sqz-action="share">↗ Share</button>'+(p.uid===identity&&p.id.startsWith('sz_')?'<button data-sqz-action="remove">Withdraw</button>':'')+'</footer><div data-sqz-detail></div></article>'}
async function allPosts(){const fresh=await request('posts');let old=[];try{old=await window.BigLWASqwibs?.publicSqwibs(60)||[]}catch{}return {items:[...fresh.items,...old].sort((a,b)=>(b.createdAt?.toMillis?.()||b.createdAt||0)-(a.createdAt?.toMillis?.()||a.createdAt||0)),cursor:fresh.cursor}}
async function mountSqwidz(host,{mediaOnly=false,streamMode=false}={}){if(!host||host.querySelector('[data-sqz-root]'))return;const root=document.createElement('section');root.dataset.sqzRoot='';root.className='sqz-root'+(streamMode?' sqz-stream-mode':'');root.innerHTML='<div class="sqz-title">'+(mediaOnly?'<h2>Sqwidz</h2>':'')+'<span>write · float · connect</span><button type="button" data-sqz-refresh>↻ Refresh</button></div>'+((mediaOnly||streamMode)?'<button type="button" data-open="notes">Write a Sqwib ↗</button>':'<form data-sqz-compose class="sqz-compose"><div><label>Format<select name="kind"><option value="sqwib">Sqwib</option><option value="essay">Long form</option><option value="photo">Photo</option><option value="video">Video</option><option value="audio">Audio</option><option value="live">Live stream</option></select></label><button type="button" data-sqz-watch>Open in Stream ↗</button></div><label class="sr-only">Your Sqwib</label><textarea name="text" aria-label="Your Sqwib" maxlength="1200" rows="3" placeholder="What’s floating around?" required></textarea><label data-sqz-link hidden>Media link<input name="media" type="url" placeholder="HTTPS image, video, audio, YouTube or live link"></label><label data-sqz-file>Attach media · photo, video or audio · up to 25 MB<input name="file" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4"></label><div><label><input type="checkbox" name="portrait" checked> Phone format</label><label><input type="checkbox" name="allowResqwib" checked> Allow resqwibs</label><label><input type="checkbox" name="veve"> Show on Veve</label><button type="submit">Publish Sqwib</button></div><small>Notes save privately. Publish Sqwib shares a public copy; your working note stays here.</small></form>')+'<nav class="sqz-tabs" aria-label="Sqwidz timeline"><button data-sqz-filter="all" aria-pressed="true">Latest</button><button data-sqz-filter="following">Friends</button><button data-sqz-filter="essay">Long form</button><button data-sqz-filter="media">Watch</button><button data-sqz-filter="fish">Fished</button></nav><div class="sqz-layout"><div><p data-social-status role="status">Loading Sqwidz…</p><div data-sqz-feed></div><button type="button" data-sqz-more hidden>Load more</button></div><aside><h3>Trending topics</h3><small>From recent public Sqwidz</small><div data-sqz-topics></div></aside></div>';const heading=host.querySelector('.module-heading');if(heading)heading.after(root);else host.prepend(root);
 root.querySelector('[data-open="notes"]')?.addEventListener('click',()=>window.openBIGLWAModule?.('notes'));
 let items=[],cursor=null,filter=mediaOnly?'media':'all',topic='',fish=new Set();
 const draw=()=>{const shown=items.filter(p=>(!topic||p.text.toLowerCase().includes('#'+topic))&&(filter==='following'?people.some(x=>x.uid===p.uid):filter==='essay'?p.kind==='essay':filter==='media'?['photo','video','audio','live'].includes(p.kind):filter==='fish'?fish.has(p.id):true));root.querySelector('[data-sqz-feed]').innerHTML=shown.map(postMarkup).join('')||'<p class="social-empty">Nothing here yet. Start the conversation with a Sqwib.</p>';const tags=new Map();items.forEach(p=>{new Set((p.text.match(/#[\p{L}\p{N}_]{2,40}/gu)||[]).map(x=>x.slice(1).toLowerCase())).forEach(t=>tags.set(t,(tags.get(t)||0)+1))});root.querySelector('[data-sqz-topics]').innerHTML=[...tags].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([t,n])=>'<button type="button" data-sqz-topic="'+esc(t)+'">#'+esc(t)+' <small>'+n+' sqwib'+(n===1?'':'s')+'</small></button>').join('')||'<p>Topics appear as members post with #tags.</p>';root.querySelector('[data-sqz-more]').hidden=!cursor;
 if(streamMode)root.dispatchEvent(new CustomEvent('biglwa:sqwidz-rendered',{bubbles:true}));};
 const load=async()=>{try{const result=await allPosts();items=result.items;cursor=result.cursor;if(!root.isConnected)return;draw();say(root,'')}catch(e){say(root,e.message)}};
 root.querySelector('[data-sqz-refresh]').onclick=load;
 const form=root.querySelector('[data-sqz-compose]');if(form){
 const notebook=host.querySelector('#diaryWritingSection'),original=host.querySelector('#moduleWritingForm'),area=host.querySelector('#moduleWritingArea');
 if(notebook&&original&&area){
  const sidebar=notebook.querySelector('.writing-collection-sidebar');
  const generated=form.querySelector('textarea[name="text"]');
  area.name='text';area.setAttribute('aria-label','Your Sqwib');area.placeholder='What’s floating around?';
  generated.replaceWith(area);
  const dateline=original.querySelector('.writing-collection-dateline');if(dateline)area.before(dateline);
  const actions=original.querySelector('.module-actions'),save=original.querySelector('#moduleWritingSave');
  if(save){save.type='button';save.textContent='Save private note';save.addEventListener('click',()=>original.dispatchEvent(new Event('submit',{cancelable:true})));}
  if(actions){actions.querySelector('[data-sqwib-control="publish"]')?.remove();actions.querySelector('.sqwib-permission')?.remove();form.append(actions)}
  const saveStatus=original.querySelector('#moduleWritingStatus');if(saveStatus)form.append(saveStatus);
  original.remove();
  form.before(notebook);notebook.append(form);
  notebook.classList.add('sqz-unified-writing');
  if(sidebar)notebook.prepend(sidebar);
  const screenplay=host.querySelector('#sqwipWritingSection');if(screenplay)notebook.after(screenplay);
  const versions=host.querySelector('.diary-section-nav');if(versions&&!versions.closest('.module-heading'))host.querySelector('.module-heading')?.append(versions);
  const oldGrid=host.querySelector('.module-grid');if(oldGrid&&!oldGrid.contains(notebook))oldGrid.remove();
 }
form.prepend(root.querySelector('.sqz-title'));form.elements.file.onchange=()=>{const file=form.elements.file.files[0];if(!file)return;const kind=file.type.split('/')[0];if(['image','video','audio'].includes(kind)){form.elements.kind.value=kind==='image'?'photo':kind;form.elements.kind.onchange()}};form.elements.kind.onchange=()=>{const kind=form.elements.kind.value;form.elements.text.maxLength=kind==='essay'?30000:1200;form.querySelector('[data-sqz-link]').hidden=['sqwib','essay'].includes(kind);form.querySelector('[data-sqz-file]').hidden=false;form.elements.file.accept='image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav,audio/ogg,audio/webm,audio/mp4'};form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type="submit"]');button.disabled=true;say(root,'Publishing…');try{let asset='';if(['photo','video','audio'].includes(form.elements.kind.value)&&form.elements.file.files[0]){say(root,'Uploading your file…');asset=await upload(form.elements.file.files[0])}await request('posts',{asset,kind:form.elements.kind.value,text:form.elements.text.value,media:['sqwib','essay'].includes(form.elements.kind.value)?'':form.elements.media.value,portrait:form.elements.portrait.checked,allowResqwib:form.elements.allowResqwib.checked,veve:form.elements.veve.checked});form.elements.media.value='';form.elements.file.value='';await load();document.dispatchEvent(new CustomEvent('biglwa:sqwib-published'));say(root,'Published to Sqwidz'+(form.elements.veve.checked?' and Veve.':'.'))}catch(error){say(root,error.message)}finally{button.disabled=false}};root.querySelector('[data-sqz-watch]').onclick=()=>{window.openBIGLWAModule?.('stream');requestAnimationFrame(()=>document.querySelector('[data-stream-heading-tab="sqwibz"]')?.click())}}
 root.querySelector('[data-sqz-more]').onclick=async e=>{e.target.disabled=true;try{const page=await request('posts?cursor='+encodeURIComponent(cursor));items.push(...page.items);cursor=page.cursor;draw()}catch(error){say(root,error.message)}finally{e.target.disabled=false}};
 root.addEventListener('click',async e=>{const tab=e.target.closest('[data-sqz-filter]');if(tab){filter=tab.dataset.sqzFilter;topic='';if(filter==='fish'){try{const saved=(await request('fish')).items;fish=new Set(saved.map(x=>x.id));for(const item of saved){if(!items.some(p=>p.id===item.id))items.push(item)}}catch(error){say(root,error.message)}}root.querySelectorAll('[data-sqz-filter]').forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));draw();return}const tag=e.target.closest('[data-sqz-topic]');if(tag){topic=tag.dataset.sqzTopic===topic?'':tag.dataset.sqzTopic;draw();return}const button=e.target.closest('[data-sqz-action]');if(!button)return;const card=button.closest('[data-sqz-id]'),p=items.find(x=>x.id===card.dataset.sqzId),action=button.dataset.sqzAction,detail=card.querySelector('[data-sqz-detail]');button.disabled=true;try{if(action==='share'){await navigator.clipboard.writeText(location.origin+'/studio/notes?pin='+encodeURIComponent(p.id));say(root,'Sqwib link copied.');return}const data=await request('post/'+p.id);if(action==='reply'){detail.innerHTML='<div class="sqz-replies">'+data.replies.reverse().map(r=>'<article><b>@'+esc(r.username)+'</b><p>'+esc(r.text)+'</p></article>').join('')+'</div><form data-sqz-reply><textarea aria-label="Reply" maxlength="2000" rows="2" required placeholder="Reply…"></textarea><button type="submit">Reply</button></form>';detail.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const submit=ev.target.querySelector('button');submit.disabled=true;try{await request('post/'+p.id+'/reply',{text:ev.target.querySelector('textarea').value});detail.innerHTML='<p>Reply posted.</p>'}catch(error){say(root,error.message)}finally{submit.disabled=false}};return}if(action==='remove'){if(!confirm('Withdraw this Sqwib from public view?'))return;await request('post/'+p.id+'/remove',{});await load();return}const enabled=action==='fish'?!data.mine.fish:action==='resqwib'?!data.mine.resqwib:data.mine.vote!==action;await request('post/'+p.id+'/'+action,{enabled});button.setAttribute('aria-pressed',String(enabled));if(action==='float'||action==='ink')card.querySelectorAll('[data-sqz-action="float"],[data-sqz-action="ink"]').forEach(t=>t.setAttribute('aria-pressed',String(t===button&&enabled)));say(root,(enabled?{float:'Floated.',ink:'Inked.',fish:'Fished · saved privately.',resqwib:'Resqwibbed.'}[action]:'Removed.'));}catch(error){say(root,error.message)}finally{button.disabled=false}});
 await load();const wanted=new URL(location.href).searchParams.get('pin');if(wanted&&!items.some(x=>x.id===wanted)&&/^[\w-]{2,120}$/.test(wanted)){try{const one=await request('post/'+wanted);items.unshift(one.post);draw()}catch(e){say(root,e.message)}}if(wanted)root.querySelector('[data-sqz-id="'+CSS.escape(wanted)+'"]')?.scrollIntoView({block:'center'});
 if(typeof IntersectionObserver!=='undefined'){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(!entry.isIntersecting)entry.target.pause()}));root.querySelectorAll('video,audio').forEach(el=>observer.observe(el))}
}
window.BigLWASocial={openGroupChat,request,mountMessages,mountConnect,mountSqwidz,openMessages,refresh,mediaMarkup,postMarkup,async veve(){const [posts,shares]=await Promise.all([request('posts'),request('reshares')]);const visible=posts.items.filter(p=>p.veve===true),known=new Set(visible.map(p=>p.id));for(const share of shares.items.slice(0,30)){if(known.has(share.sourceId))continue;try{const {post}=await request('post/'+encodeURIComponent(share.sourceId));if(post.allowResqwib){visible.push({...post,reshared:true});known.add(post.id)}}catch{}}return visible},friendStatus,sendBoo,get people(){return people}};
window.dispatchEvent(new Event('biglwa:social-ready'));
document.addEventListener('biglwa:module-open',e=>{const body=document.getElementById('moduleWorkspaceBody');if(e.detail?.key==='connect')mountConnect(body);if(e.detail?.key==='notes'){mountSqwidz(body);const heading=body?.querySelector('.module-heading h1');if(heading)heading.textContent='Sqwidz'}/* Stream mounts its own Sqwidz feed ONLY inside the Sqwidz channel's monitor. */});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});document.addEventListener('biglwa:account-ready',refresh);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',header,{once:true});else header();setTimeout(header,1000);setTimeout(header,3500);setTimeout(()=>{const key=/\/studio\/(notes|stream|connect)/.exec(location.pathname)?.[1];if(key)document.dispatchEvent(new CustomEvent('biglwa:module-open',{detail:{key}}))},1200);
})();

/* Late-mounted Connect extension. Keep existing DMs/Sqwidz intact. */
(()=>{if(document.querySelector('script[data-bookiniz-connect]'))return;const css=document.createElement('link');css.rel='stylesheet';css.href='/bookiniz-connect.css?v=20261211-retro-ig-1';document.head.append(css);const script=document.createElement('script');script.src='/bookiniz-connect.js?v=20261211-retro-ig-1';script.defer=true;script.dataset.bookinizConnect='1';document.head.append(script)})();
