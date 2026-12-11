// Loaded only when BIB opens, never during Studio startup.
const API='https://api.biglwa.com/bib';
function target(value){
  try{let v=String(value||'').trim();if(!v)return '';if(!/^[a-z][a-z\d+.-]*:/i.test(v))v='https://'+v;
    const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';
  }catch{return ''}
}
export function mountBIB(root,initial=''){
  if(!root?.isConnected)return ()=>{};
  const ctl=new AbortController(),opt={signal:ctl.signal};let disposed=false,session=null,frame=null,expiry=0,busy=false,unsubscribe=null;
  root.innerHTML='<style>.bib-shell{display:grid;gap:10px;color:inherit}.bib-tools{display:flex;gap:7px;flex-wrap:wrap;align-items:center}.bib-tools input{flex:1;min-width:180px;padding:10px;background:#fff9ee;color:#261921;border:1px solid #8c6971;border-radius:4px}.bib-tools button,.bib-tools a{padding:8px 12px;border:1px dashed #b98c98;border-radius:4px;background:#44232e;color:#fff4ea;text-decoration:none;cursor:pointer;font:inherit}.bib-tools button:disabled{opacity:.5;cursor:default}.bib-screen{min-height:300px;height:min(72vh,720px);display:grid;place-items:center;border:1px solid #a87986;border-radius:5px;background:#20151d;color:#fff5ec;overflow:hidden}.bib-screen iframe{display:block;width:100%;height:100%;border:0}.bib-screen p{padding:18px;text-align:center}.bib-status{font-size:13px;margin:0}.bib-tools a[hidden]{display:none}@media(max-width:560px){.bib-screen{height:65dvh}.bib-tools input{flex-basis:100%}}</style><section class="bib-shell"><div class="bib-tools"><input type="url" inputmode="url" autocomplete="off" spellcheck="false" aria-label="Website address" placeholder="Enter a website"><button type="button" data-start>Start browser</button><button type="button" data-end disabled>End session</button><button type="button" data-full disabled>Fullscreen</button><a data-original data-bib-external target="_blank" rel="noopener noreferrer" hidden>Open original ↗</a></div><p class="bib-status" role="status" aria-live="polite">Cloud browser · private temporary session. No BIG LWA browsing history is saved.</p><div class="bib-screen"><p>Enter a web address to launch Chromium inside BIG LWA.</p></div><small>Beta: sessions run remotely for up to 10 minutes. Use the browser’s own address bar and navigation once connected. Do not enter sensitive credentials during the beta.</small></section>';
  const $=q=>root.querySelector(q),input=$('input'),start=$('[data-start]'),end=$('[data-end]'),full=$('[data-full]'),original=$('[data-original]'),status=$('.bib-status'),screen=$('.bib-screen');
  input.value=target(initial);let token='';
  function fallback(){const u=target(input.value);original.hidden=!u;if(u)original.href=u;else original.removeAttribute('href');}
  fallback();
  const message=s=>{if(!disposed)status.textContent=s};
  function placeholder(s){if(disposed)return;const p=document.createElement('p');p.textContent=s;screen.replaceChildren(p)}
  async function auth(){
    const [apps,a]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')]);
    const app=apps.getApps()[0];if(!app)throw Error('Sign in to BIG LWA first.');
    const instance=a.getAuth(app);await instance.authStateReady();const u=instance.currentUser;if(!u)throw Error('Sign in to BIG LWA first.');
    if(disposed)throw Error('Browser closed.');
    if(!unsubscribe)unsubscribe=a.onAuthStateChanged(instance,next=>{if(next?.uid!==u.uid)dispose()});
    return u.getIdToken();
  }
  const release=(s,jwt)=>s&&jwt?fetch(API+'/end',{method:'POST',headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({sessionId:s.sessionId}),keepalive:true}).catch(()=>{}):Promise.resolve();
  function stop(note='Session ended.'){
    clearTimeout(expiry);expiry=0;const old=session;session=null;if(frame){frame.remove();frame=null;}
    void release(old,token);if(disposed)return;
    end.disabled=true;full.disabled=true;start.disabled=busy;placeholder('No active cloud browser.');message(note);
  }
  function dispose(){if(disposed)return;disposed=true;stop();ctl.abort();unsubscribe?.();unsubscribe=null;}
  async function launch(){
    if(disposed||busy||session)return;
    const url=target(input.value);if(!url){message('Enter a valid HTTP or HTTPS website.');return;}
    input.value=url;fallback();busy=true;start.disabled=true;message('Connecting to cloud Chromium…');
    let created=null;
    try{
      token=await auth();if(disposed)return;
      const response=await fetch(API+'/start',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({url}),signal:AbortSignal.timeout(35000)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(data.error||'Cloud browser is unavailable.');
      created=data;
      if(disposed){void release(created,token);return;}
      const u=new URL(data.embedUrl);if(u.protocol!=='https:'||!u.hostname.endsWith('.hyperbeam.com'))throw Error('Invalid remote browser.');
      if(!data.sessionId||!Number.isFinite(data.expiresAt))throw Error('Invalid remote session.');
      session=data;frame=document.createElement('iframe');frame.title='BIB remote Chromium browser';frame.referrerPolicy='no-referrer';frame.allow='autoplay; fullscreen; clipboard-write; gamepad';frame.allowFullscreen=true;frame.src=u.href;screen.replaceChildren(frame);
      end.disabled=false;full.disabled=false;message('Cloud browser connected · use its built-in tabs and address bar.');
      expiry=setTimeout(()=>stop('Session time limit reached.'),Math.max(0,data.expiresAt-Date.now()));
    }catch(e){if(created)void release(created,token);message(e.message||'Unable to connect. Open original if needed.');placeholder('Cloud browser unavailable. The original website remains accessible.');}
    finally{busy=false;if(!disposed)start.disabled=Boolean(session);}
  }
  input.addEventListener('input',fallback,opt);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void launch()}},opt);
  start.addEventListener('click',launch,opt);end.addEventListener('click',()=>stop(),opt);full.addEventListener('click',()=>screen.requestFullscreen?.().catch(()=>message('Fullscreen unavailable.')),opt);
  window.addEventListener('pagehide',dispose,opt);
  fetch(API+'/health',{cache:'no-store',signal:ctl.signal}).then(r=>r.ok?r.json():null).then(d=>{if(!d?.enabled&&!disposed&&!session&&!busy)message('Cloud browser service is not enabled yet. Open original is available.')}).catch(()=>{});
  return dispose;
}
