(()=>{'use strict';
if(window.BigLWAVoiceCapture)return;
const q=(s,r=document)=>r.querySelector(s),uid=()=>window.BigLWAAccountStorage?.verifiedUid||'',own=()=>!!uid()&&!window.__biglwaPublicStorageView&&!document.documentElement.classList.contains('biglwa-preview-mode');
const css=document.createElement('style');css.textContent='#biglwaHangingMic{position:relative;display:grid;place-items:center;align-self:stretch;flex:0 0 42px;width:42px;min-width:42px;padding:0 3px!important;border:0!important;background:transparent!important;cursor:pointer;box-shadow:none!important}#biglwaHangingMic svg{height:52px;max-height:100%;width:26px;max-width:100%;align-self:start;transform-origin:50% 0;filter:drop-shadow(0 1px 2px #0009)}#biglwaHangingMic:hover svg{animation:biglwaMicSwing .7s ease-in-out}@keyframes biglwaMicSwing{0%,100%{transform:rotate(0)}30%{transform:rotate(8deg)}70%{transform:rotate(-5deg)}}#biglwaVoiceDialog{width:min(440px,calc(100vw - 24px));max-height:85vh;overflow:auto;border:1px solid #ba8b75;border-radius:8px;padding:18px;background:#301018;color:#fff7eb;font:14px/1.45 system-ui}#biglwaVoiceDialog::backdrop{background:#18080db0}#biglwaVoiceDialog header{display:flex;justify-content:space-between;align-items:center}#biglwaVoiceDialog textarea{box-sizing:border-box;width:100%;min-height:100px;padding:9px;resize:vertical;background:#fff6eb;color:#321019;border-radius:4px}#biglwaVoiceDialog button{background:#4d252d;color:#fff7eb;border:1px dashed #d2a38f;border-radius:4px;padding:8px;cursor:pointer}#biglwaVoiceDialog .voice-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:10px}#biglwaVoiceDialog button:disabled{opacity:.55;cursor:default}@media(prefers-reduced-motion:reduce){#biglwaHangingMic:hover svg{animation:none}}@media(max-width:720px){#biglwaHangingMic{width:23px;min-width:23px;flex-basis:23px}#biglwaHangingMic svg{height:40px}}';document.head.append(css);
let dialog,recognition=null,sessionUid='',recording=false;
let capture=null,clip=null,clipUrl='',savedClip=false,converting=false,epoch=0;
const active=()=>own()&&uid()===sessionUid&&!!sessionUid;
function release(stream){stream?.getTracks().forEach(track=>track.stop())}
function refreshAudio(){
 if(!dialog)return;
 const audio=q('[data-voice-audio]',dialog),available=!!clip;
 audio.hidden=!available;
 if(available&&audio.getAttribute('src')!==clipUrl)audio.src=clipUrl;
 if(!available)audio.removeAttribute('src');
 q('[data-save-mp3]',dialog).disabled=converting||!available||!!capture;
 q('[data-save-original]',dialog).hidden=!available;
 q('[data-listen]',dialog).disabled=!!capture||converting;
 q('[data-stop]',dialog).disabled=!capture&&!recording;
}
function clearClip(){if(clipUrl)URL.revokeObjectURL(clipUrl);clip=null;clipUrl='';savedClip=false;refreshAudio()}
function reset(){epoch++;try{recognition?.abort()}catch{}recognition=null;recording=false;const c=capture;capture=null;if(c){clearTimeout(c.timer);try{if(c.rec?.state!=='inactive')c.rec?.stop()}catch{}release(c.stream);c.resolve?.()}clearClip();converting=false;if(dialog)q('textarea',dialog).value='';sessionUid='';refreshAudio()}
function stop(){
 try{recognition?.stop()}catch{}recording=false;
 const c=capture;if(!c){refreshAudio();return Promise.resolve()}
 c.stopped=true;clearTimeout(c.timer);
 if(c.rec&&c.rec.state!=='inactive'){try{c.rec.stop()}catch{release(c.stream);capture=null;c.resolve()}}
 else{release(c.stream);capture=null;c.resolve()}
 refreshAudio();return c.done;
}
async function recordAudio(){
 if(!active()||capture||!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder!=='function')return;
 const c={epoch,parts:[],stopped:false,stream:null,rec:null,timer:0};c.done=new Promise(resolve=>c.resolve=resolve);capture=c;refreshAudio();
 try{
  c.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false});
  if(c.stopped||capture!==c||!active()||c.epoch!==epoch){release(c.stream);c.resolve();return}
  const type=['audio/mpeg','audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported?.(t));
  c.rec=type?new MediaRecorder(c.stream,{mimeType:type}):new MediaRecorder(c.stream);
  c.rec.ondataavailable=e=>{if(e.data?.size)c.parts.push(e.data)};
  c.rec.onstop=()=>{
   clearTimeout(c.timer);release(c.stream);
   if(capture===c){capture=null;if(active()&&epoch===c.epoch&&c.parts.length){
    clearClip();clip=new Blob(c.parts,{type:c.rec.mimeType||c.parts[0].type||'audio/webm'});clipUrl=URL.createObjectURL(clip);
    if(dialog.open)status('Voice note ready. Play it back, save an MP3, or send your words to Journal.');
   }refreshAudio()}c.resolve();
  };
  c.rec.onerror=()=>{if(capture===c){status('Recording interrupted. You can still use the transcript.');void stop()}};
  c.rec.start(1000);c.timer=setTimeout(()=>{if(capture===c)void stop()},300000);
  status('Recording voice note · up to 5 minutes. Your browser may process speech online.');
 }catch(e){release(c.stream);if(capture===c){capture=null;refreshAudio();status('Audio recording unavailable. You can still type or transcribe your words.')}c.resolve()}
}
function originalFile(blob){const mime=blob.type.split(';')[0],ext=({'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav','audio/webm':'webm'})[mime]||'audio';return new File([blob],'BIGLWA-voice-note-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext,{type:blob.type})}
function download(file){const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
async function saveAudio(mp3){
 if(!active()||converting)return;const started=epoch;await stop();if(!active()||started!==epoch||!clip){status('Record a voice note first.');return}
 const source=clip;converting=true;refreshAudio();
 try{
  let file=originalFile(source);
  if(mp3&&!['audio/mpeg','audio/mp3'].includes(file.type.split(';')[0])){
   status('Converting to MP3 on your device…');
   const tools=await import('/tools-studio.js?v=20261128-download-transfer-2&quickconvert=20261201-2&universal=20261203-1&daily=20261206-1');
   file=await tools.convertLinkedMedia(file,'audio','mp3');
  }
  if(!active()||started!==epoch||clip!==source)return;
  if(mp3){if(file.type!=='audio/mpeg'&&file.type!=='audio/mp3')throw Error('MP3 encoder did not return audio.');file=new File([file],originalFile(source).name.replace(/\.[^.]+$/,'.mp3'),{type:'audio/mpeg'})}
  download(file);savedClip=true;status(mp3?'MP3 voice note ready to save to your device.':'Original recording ready to save to your device.');
 }catch(e){if(active()&&started===epoch)status('MP3 conversion unavailable. Your recording is intact — try again or save the original audio.')}
 finally{if(started===epoch){converting=false;refreshAudio()}}
}
function field(selector,text){const el=q(selector);if(!el)return false;el.value=el.value?el.value+'\n'+text:text;el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();return true}
function search(text,category){if(category&&typeof window.__biglwaOpenSearchCategory==='function')window.__biglwaOpenSearchCategory(category);const input=q('#globalSearch');if(!input)return false;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));return true}
function status(t){q('[data-voice-status]',dialog).textContent=t}
function listen(){if(!active()||capture||converting)return;if(clip&&!savedClip&&!window.confirm('Replace this unsaved voice recording?'))return;clearClip();void recordAudio();const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){status('Speech recognition is unavailable here. You can still record audio or type your transcript.');return}try{recognition?.abort()}catch{};const rec=new Speech();recognition=rec;rec.lang=navigator.language||'en-US';rec.continuous=false;rec.interimResults=true;const area=q('textarea',dialog),prior=area.value.trim();
 rec.onstart=()=>{if(recognition===rec&&active()){recording=true;refreshAudio();status('Listening… speak now. Your browser may process speech online.')}};
 rec.onresult=e=>{if(recognition!==rec||!dialog.open||uid()!==sessionUid)return;let words='';for(let i=0;i<e.results.length;i++)words+=e.results[i][0].transcript;area.value=((prior?prior+' ':'')+words.trim()).slice(0,8000)};
 rec.onerror=e=>{if(recognition===rec)status('Microphone: '+(e.error==='not-allowed'?'permission denied. Type your transcript or allow microphone access.':e.error+'. You can type instead.'))};
 rec.onend=()=>{if(recognition===rec){recording=false;refreshAudio();if(q('[data-voice-status]',dialog).textContent.startsWith('Listening'))status(capture?'Transcript ready. Audio is still recording; press Stop.':'Review the transcript and choose a destination.')}};
 try{rec.start()}catch{status('Could not start microphone. Type your transcript instead.')}
}
async function send(kind){const text=q('textarea',dialog).value.trim();if(!text){status('Speak or type something first.');return}if(!own()||uid()!==sessionUid){status('Account changed. Open your own Studio to continue.');return}const started=epoch;await stop();if(!active()||started!==epoch)return;
 if(kind==='journal'){
  try{
   if(!q('#moduleWorkspace[data-module-key="diary"]:not([hidden]) #moduleWritingForm'))window.openBIGLWAModule?.('diary');
   const form=q('#moduleWorkspace[data-module-key="diary"] #moduleWritingForm'),area=form?.querySelector('#moduleWritingArea');
   if(!form?.biglwaCreateVoiceEntry||!area)throw Error('Journal is not ready. Your transcript is still here.');
   form.biglwaCreateVoiceEntry(text,sessionUid);
   dialog.close();area.focus({preventScroll:true});area.scrollIntoView?.({block:'nearest'});return;
  }catch(e){status(e.message||'Journal entry could not be saved.');return}
 }
 if(kind==='sticky'){window.openBIGLWAModule?.('notes');if(!field('#moduleWritingArea',text)){status('Writing tool is unavailable. Copy the transcript instead.');return}dialog.close();return}
 if(kind==='check'){if(!window.BigLWAGuestCheck?.open){status('Guest Check is unavailable.');return}dialog.close();await window.BigLWAGuestCheck.open();const el=q('.biglwa-guest-v2-form [name=note]');if(el&&!el.closest('form').hidden){el.value=text;el.dispatchEvent(new Event('input',{bubbles:true}));el.focus()}return}
 if(kind==='feed'){window.openBIGLWAModule?.('feed');const t=q('#feedComposerToggle');if(t?.getAttribute('aria-expanded')==='false')t.click();if(field('#feedComposerCaption',text)){dialog.close();return}}
 if(kind==='song'||kind==='search'){dialog.close();if(!search(text,kind==='song'?'music':null)){dialog.showModal();status('Lwazi search is not ready. Copy your transcript.')}return}
 if(kind==='copy'){try{await navigator.clipboard.writeText(text);status('Transcript copied.')}catch{q('textarea',dialog).select();status('Select and copy the transcript.')}return}
}
function open(){if(!own()||dialog?.open)return;if(sessionUid&&sessionUid!==uid())reset();sessionUid=uid();if(!dialog){dialog=document.createElement('dialog');dialog.id='biglwaVoiceDialog';dialog.innerHTML='<header><strong>voice notes</strong><button type="button" data-close aria-label="Close microphone">×</button></header><p data-voice-status role="status">Click the mic to listen.</p><textarea maxlength="8000" aria-label="Editable transcript" placeholder="Your words appear here…"></textarea><audio data-voice-audio controls hidden preload="metadata" style="width:100%;margin-top:8px"></audio><div class="voice-actions"><button type="button" data-listen>Record again</button><button type="button" data-stop>Stop recording</button><button type="button" data-save-mp3 disabled>Save voice note · MP3</button><button type="button" data-save-original hidden>Save original audio</button><button type="button" data-send="song">Profile song · search</button><button type="button" data-send="journal">Journal entry</button><button type="button" data-send="search">Lwazi search</button><button type="button" data-send="sticky">Sticky note · Sqwib</button><button type="button" data-send="check">Guest Check draft</button><button type="button" data-send="feed">MyFeed draft</button><button type="button" data-send="copy">Copy transcript</button></div><small>Nothing is published automatically. Audio recording and MP3 conversion stay on your device; browser speech recognition may send audio to its speech service.</small>';document.body.append(dialog);dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-close'))dialog.close();else if(b.hasAttribute('data-listen'))listen();else if(b.hasAttribute('data-stop'))void stop();else if(b.hasAttribute('data-save-mp3'))void saveAudio(true);else if(b.hasAttribute('data-save-original'))void saveAudio(false);else if(b.dataset.send)void send(b.dataset.send)});dialog.addEventListener('close',()=>{void stop();try{recognition?.abort()}catch{}recognition=null;recording=false;if(!active())reset();refreshAudio()})}
 dialog.showModal();refreshAudio();if(clip||capture||q('textarea',dialog).value.trim()){status('Your previous voice note is here. Save it or record again.');}else listen()
}
function mount(){if(sessionUid&&!active())reset();const recap=q('#biglwaRecapButton'),profile=q('#profileMenuBtn');if(!profile||!own()){q('#biglwaHangingMic')?.remove();if(dialog?.open)dialog.close();return}const target=recap&&recap.parentNode===profile.parentNode?recap:profile;let b=q('#biglwaHangingMic');if(!b){b=document.createElement('button');b.id='biglwaHangingMic';b.type='button';b.title='Voice capture';b.setAttribute('aria-label','Open voice capture and start listening');b.innerHTML=`<svg viewBox="0 0 26 52" aria-hidden="true" fill="none">
 <defs><linearGradient id="lwaMicChrome">
  <stop stop-color="#686369"/><stop offset=".26" stop-color="#fff8e9"/><stop offset=".54" stop-color="#b9b6b4"/><stop offset=".8" stop-color="#817d82"/><stop offset="1" stop-color="#f6ede3"/>
 </linearGradient></defs>
 <path stroke="#282026" stroke-width="3" d="M13 0v18"/><path stroke="#ebe0d6" d="M12.5 0v17"/>
 <g fill="url(#lwaMicChrome)" stroke="#372a30">
  <rect x="10" y="14" width="6" height="10" rx="2"/>
  <rect x="3" y="21" width="20" height="29" rx="9"/>
 </g>
 <path stroke="#2e252b" stroke-width="2" stroke-linecap="round" d="M9 26h8M7 30h12M7 34h12M7 38h12M8 42h10M11 46h4"/>
 <path stroke="#fffcf4" d="M13 24v20"/>
</svg>`;b.onclick=open}if(b.parentNode!==target.parentNode||b.nextElementSibling!==target)target.before(b)}
let scheduled=false;function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;mount()})}
new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});for(const e of ['biglwa:session-verified','biglwa:identity-updated','biglwa:public-profile-ready'])window.addEventListener(e,schedule);window.addEventListener('pagehide',reset);window.BigLWAVoiceCapture={open};mount();
})();