// Age is kept out of profile payloads, search, localStorage and public cards.
const base='https://biglwa-booth-safety.leianmulatre-284.workers.dev';
async function request(path,body={}){
 const [{getAuth},{getApps}]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js')]);
 const app=getApps()[0],user=app&&getAuth(app).currentUser;
 if(!user||window.__biglwaPublicStorageView||document.documentElement.classList.contains('biglwa-preview-mode'))throw Error('Sign in to your own profile first.');
 const token=await user.getIdToken();
 const result=await fetch(base+path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await result.json();
 if(!result.ok)throw Error(data.error||'Age settings unavailable.');
 if(getAuth(app).currentUser?.uid!==user.uid)throw Error('Account changed. Reopen your profile.');
 return data;
}
export function ageEditor(host){
 if(!host?.isConnected||host.querySelector('.booth-age'))return;
 const box=document.createElement('details');box.className='booth-age';
 box.innerHTML='<summary>Birth date · private</summary><p>Your date stays off your public profile. You can change it three times after setup. Later changes and changes from under 18 to adult need admin approval.</p><label>Date of birth <input type="date" autocomplete="off" disabled></label> <button type="button" class="module-action" disabled>Save birth date</button><p role="status"></p>';
 host.append(box);
 const input=box.querySelector('input'),save=box.querySelector('button'),status=box.querySelector('[role=status]');
 let state,ticket=0;
 function update(){
  const crosses=state?.dob&&!state.adult&&input.value&&ageAtInput(input.value)>=18;
  save.textContent=state?.changes>=3||crosses?'Request admin review':'Save birth date';
  save.disabled=input.disabled||!input.value||input.value===state?.dob||!input.validity.valid;
 }
 async function sync(write){
  const id=++ticket;save.disabled=input.disabled=true;status.textContent=write?'Saving…':'Checking your account…';
  try{
   const next=await request(write?'/save':'/age',write?{dob:input.value,revision:state.revision}:{});
   if(id!==ticket||!box.open)return;
   state=next;input.value=state.dob;input.disabled=state.pending;
   status.textContent=state.pending?'Awaiting admin review. Your current date is unchanged.':(write?'Saved. ':'')+(3-state.changes)+' of 3 changes remaining.';
   update();
  }catch(error){if(id===ticket){status.textContent=error.message+' Close and reopen to reload.';input.value=''}}
 }
 input.max=new Date().toISOString().slice(0,10);
 input.addEventListener('input',update);
 box.addEventListener('toggle',()=>{if(box.open)sync(false);else{ticket++;state=null;input.value='';status.textContent=''}});
 save.addEventListener('click',()=>sync(true));
}
function ageAtInput(dob){
 const today=new Date().toISOString().slice(0,10);
 return Number(today.slice(0,4))-Number(dob.slice(0,4))-Number(today.slice(5)<dob.slice(5));
}
export async function reviews(host){
 if(!host?.isConnected||host.querySelector('.booth-reviews'))return;
 const panel=document.createElement('section');panel.className='module-card wide booth-reviews';host.append(panel);
 safetyReports(panel);
 const title=document.createElement('h2');title.textContent='Birth date corrections';panel.append(title);
 const status=document.createElement('p');status.setAttribute('role','status');panel.append(status);
 try{
  const {items}=await request('/reviews');status.textContent=items.length?'Check account evidence before approving.':'No pending corrections.';
  for(const item of items){
   const line=document.createElement('p');line.textContent=item.uid+' · '+item.dob+' → '+item.pending+' ';panel.append(line);
   for(const action of ['approve','reject']){
    const button=document.createElement('button');button.className='module-action';button.type='button';button.textContent=action==='approve'?'Approve':'Reject';line.append(button);
    button.onclick=async()=>{
     for(const b of line.querySelectorAll('button'))b.disabled=true;
     try{await request('/decision',{uid:item.uid,revision:item.revision,action});line.remove();status.textContent='Decision saved.'}
     catch(e){status.textContent=e.message;for(const b of line.querySelectorAll('button'))b.disabled=false}
    };
   }
  }
 }catch(e){status.textContent=e.message}
}
// Local moderation rehearsal only. Never infer ethnicity from a name, portrait or voice.
export function screenLanguage(raw){
 const text=String(raw).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f\u200b-\u200f]/g,'').replace(/(?<=[a-z])!(?=[a-z])|1/g,'i').replace(/3/g,'e').replace(/0/g,'o').replace(/@/g,'a').replace(/\$/g,'s');
 const slur=/\b(?:n[\W_]*i[\W_]*g[\W_]*g[\W_]*(?:[ae][\W_]*r|a|uh)s?|fag(?:got)?s?|kikes?|chinks?|spics?|trann(?:y|ies))\b/i;
 const threat=/\b(?:kill|lynch|exterminate|gas|shoot) (?:all |those |the |every )?(?:black people|blacks|jews|muslims|immigrants|asians|gay people|trans people|you|yourself)\b/;
 if(threat.test(text))return 'block';
 if(!slur.test(text))return 'clear';
 if(/\b(?:you|your|ur|u|yall|stupid|dirty|hate|die|kill|shut up|go back|filthy|disgusting)\b/.test(text)||text.trim().split(/\s+/).length===1)return 'block';
 return 'review';
}
export function rehearsal(host){
 if(!host?.isConnected||host.querySelector('.booth-rehearsal'))return;
 const panel=document.createElement('section');panel.className='booth-rehearsal';
 panel.innerHTML='<h3>Safety check · 18+ only</h3><p data-age role="status">Checking age settings…</p><p>Matching is off. Your camera and microphone tests stay on this device. A saved birthday alone cannot verify your age.</p><details><summary>Try the language filter privately</summary><p>English preview. This test can miss abuse or flag a quotation. No samples are saved or sent.</p><label>Sample message <input maxlength="350" class="module-input" autocomplete="off" spellcheck="false"></label><button type="button" class="module-action" hidden>Test speech on this device</button><p role="status" data-verdict></p></details>';
 host.querySelector('.video-booth-checks').before(panel);
 const age=panel.querySelector('[data-age]'),input=panel.querySelector('input'),button=panel.querySelector('button'),details=panel.querySelector('details'),verdict=panel.querySelector('[data-verdict]');
 request('/age').then(data=>{
  age.textContent=!data.dob?'Add your private birth date in Edit profile.':
   data.pending?'Age correction awaiting review.':
   !data.adult?'Under 18 · matching unavailable.':
   data.verified!==true?'Birth date on file, but independent 18+ verification is not active. Matching stays off.':
   data.matching!==true?'18+ verification is recorded, but the moderated calling service is not live yet.':
   '18+ verified. Matching can open when you opt in.';
 }).catch(()=>{age.textContent='Age could not be confirmed. Matching unavailable.'});
 function check(text){
  const level=screenLanguage(text);
  verdict.textContent=!text?'':level==='block'?'Blocked · targeted abuse or a threat.':level==='review'?'Hold for context review.':'No flagged phrase in this sample.';
  return level;
 }
 input.oninput=()=>check(input.value);
 preferences(panel);
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 let recognizer;
 function stop(){const r=recognizer;recognizer=null;r?.abort();button.textContent='Test speech on this device'}
 details.ontoggle=async()=>{
  if(!details.open){stop();input.value='';verdict.textContent='';return}
  if(Speech?.available&&'processLocally' in Speech.prototype){
   try{button.hidden=await Speech.available({langs:['en-US'],processLocally:true})!=='available'}catch{button.hidden=true}
  }
  if(button.hidden)verdict.textContent='On-device English speech recognition unavailable. Try a typed sample.';
 };
 button.onclick=()=>{
  if(recognizer){stop();return}
  const r=new Speech();recognizer=r;r.lang='en-US';r.processLocally=true;r.continuous=false;
  if(r.processLocally!==true){stop();return}
  r.onresult=e=>{if(recognizer===r)check(e.results[0][0].transcript)};
  r.onerror=()=>{if(recognizer===r)verdict.textContent='Local speech test unavailable.'};
  r.onend=()=>{if(recognizer===r){recognizer=null;button.textContent='Test speech on this device'}};
  try{r.start();button.textContent='Stop speech test'}catch{stop();verdict.textContent='Local speech test unavailable.'}
 };
 const observer=new MutationObserver(()=>{if(!host.isConnected||host.hidden){stop();details.open=false;observer.disconnect();panel.remove()}});
 observer.observe(document.body,{childList:true,subtree:true});observer.observe(host,{attributes:true,attributeFilter:['hidden']});
}

// Only the matching service can supply these facts. No browser-entered age or
// language rehearsal can establish eligibility. There is no signaling route.
export function eligiblePair(a,b,policy){
 if(!policy?.relayOnly||!policy?.moderationReady||!policy?.verifiedAdults||!a?.uid||!b?.uid||a.uid===b.uid)return false;
 if(![a,b].every(p=>p.verifiedAdult===true&&p.optIn===true&&p.active===true&&p.suspended===false&&Array.isArray(p.blocked)&&Array.isArray(p.interests)))return false;
 if(a.blocked.includes(b.uid)||b.blocked.includes(a.uid))return false;
 return a.interests.some(tag=>interests.includes(tag)&&b.interests.includes(tag));
}
export function allowReconnect(a,b,session,policy){
 return eligiblePair(a,b,policy)&&session?.ended===true&&session.reported===false&&session.participants?.length===2&&
  [a,b].every(p=>p.reconnect===true&&session.participants.includes(p.uid)&&session.requests?.includes(p.uid));
}
const interests=['Animation','Art','Books','Fashion','Film','Games','Music','Sports','Technology','Travel'];
function preferences(panel){
 const uid=window.StudioVault?.owner();
 if(!uid)return;
 let touched=false;
 const prefs=document.createElement('form');prefs.className='booth-preferences';
 prefs.innerHTML='<h3>Shared interests</h3><div></div><label><input type="checkbox" name="reconnect"> Allow past matches to request a reconnect</label><small>Both people must agree. Blocked or reported matches cannot reconnect. There are no live matches yet.</small><button class="module-action">Save preferences</button><small role="status"></small>';
 for(const tag of interests){
  const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.name='topic';c.value=tag;l.append(c,tag);prefs.querySelector('div').append(l);
 }
 prefs.oninput=()=>{touched=true};
 window.StudioVault.api(uid,'/preferences').then(prior=>{
  if(touched||!prefs.isConnected)return;
  for(const c of prefs.querySelectorAll('[name=topic]'))c.checked=prior.interests.includes(c.value);
  prefs.elements.reconnect.checked=prior.reconnect===true;
 }).catch(()=>{if(!touched)prefs.querySelector('[role=status]').textContent='Preferences unavailable. Check your connection.'});
 prefs.onsubmit=async e=>{
  e.preventDefault();const s=prefs.querySelector('[role=status]');
  try{
   if(window.StudioVault.owner()!==uid||window.BigLWAAccountStorage?.uid!==uid)throw Error('Sign in again.');
   touched=true;await window.StudioVault.api(uid,'/preferences','PUT',JSON.stringify({interests:new FormData(prefs).getAll('topic'),reconnect:prefs.elements.reconnect.checked}));
   s.textContent='Preferences saved privately to your account.';
  }catch(err){s.textContent=err.message}
 };
 const report=document.createElement('details');
 report.innerHTML='<summary>Report a Booth safety issue</summary><form class="booth-preferences"><select aria-label="Report reason" name="reason"><option>Hate speech</option><option>Privacy</option><option>Harassment</option><option>Other</option></select><textarea name="note" maxlength="800" required placeholder="What happened? Leave out private contact information."></textarea><small>Sent to moderators with your account ID. No camera or microphone recording is attached.</small><button class="module-action">Send report</button><p role="status"></p></form>';
 report.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,s=f.querySelector('[role=status]'),button=f.querySelector('button');button.disabled=true;
  try{await window.StudioVault.api(uid,'/report','POST',JSON.stringify(Object.fromEntries(new FormData(f))));s.textContent='Report received.';f.reset()}
  catch(err){s.textContent=err.message}finally{button.disabled=false}
 };
 panel.append(prefs,report);
}
function safetyReports(panel){
 const uid=window.StudioVault?.owner();if(!uid)return;
 const button=document.createElement('button'),list=document.createElement('section');
 button.type='button';button.className='module-action';button.textContent='Review Booth reports';let cursor='';
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const data=await window.StudioVault.api(uid,'/reviews?cursor='+encodeURIComponent(cursor));
   for(const r of data.reports){const p=document.createElement('p');p.textContent=new Date(r.time).toLocaleString()+' · '+r.uid+' · '+r.reason+' · '+r.note;list.append(p)}
   if(!data.reports.length)list.textContent='No Booth reports.';
   cursor=data.cursor;button.hidden=!cursor;button.textContent='More reports';
  }catch(e){button.textContent=e.message}finally{button.disabled=false}
 };
 panel.append(list,button);
}
