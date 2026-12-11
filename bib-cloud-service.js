// BIB: private, on-demand Hyperbeam Chromium sessions. No browsing history stored.
// Provider sessions must have a server-enforced absolute timeout.
const ENGINE='https://engine.hyperbeam.com/v0/vm';
const MAX_SECONDS=600, DAILY_GLOBAL=10, DAILY_MEMBER=2;
function publicTarget(value){
  const raw=String(value||'').trim();if(!raw||raw.length>2048)return null;
  try{const u=new URL(raw),h=u.hostname.toLowerCase().replace(/\.$/,'');
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||
      !h.includes('.')||h.includes(':')||/^\d+(?:\.\d+){3}$/.test(h)||
      /(?:^|\.)(?:localhost|local|internal|lan|home|test|invalid|onion)$/.test(h)||
      /(?:^|\.)(?:biglwa\.com|workers\.dev)$/.test(h))return null;
    return u.href;
  }catch{return null}
}
async function provider(env,method,id='',body){
  return fetch(ENGINE+(id?'/'+encodeURIComponent(id):''),{
    method,headers:{Authorization:'Bearer '+env.HYPERBEAM_API_KEY,'Content-Type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)
  });
}
const validId=id=>/^[a-f0-9-]{36}$/i.test(String(id||''));
export async function bibRoute(request,env,{user,json,preflight,allowed}){
  if(request.method==='OPTIONS')return preflight(request,env);
  const send=(data,status=200)=>json(data,status,request,env);
  if(!allowed(request,env))return send({error:'Origin not allowed.'},403);
  const path=new URL(request.url).pathname,db=env.BIGLWA_ACCOUNT_DB;
  const ready=env.BIB_ENABLED==='true'&&Boolean(env.HYPERBEAM_API_KEY)&&Boolean(db);
  if(path==='/bib/health'&&request.method==='GET'){
    let schema=false;if(ready)try{await db.prepare('SELECT reservation FROM bib_sessions LIMIT 1').first();schema=true}catch{}
    return send({enabled:ready&&schema,maxSeconds:MAX_SECONDS});
  }
  if(!ready&&path!=='/bib/end')return send({error:'BIB cloud browser is not enabled yet.'},503);
  if(!db||!env.HYPERBEAM_API_KEY)return send({error:'BIB is unavailable.'},503);
  if(request.method!=='POST')return send({error:'Method not allowed.'},405);
  const uid=await user(request,env);if(!uid)return send({error:'Sign in to BIG LWA first.'},401);
  const payload=await request.json().catch(()=>null);if(!payload||typeof payload!=='object')return send({error:'Invalid request.'},400);
  if(path==='/bib/end'){
    const id=String(payload.sessionId||'');if(!validId(id))return send({error:'Invalid session.'},400);
    const row=await db.prepare('SELECT session_id FROM bib_sessions WHERE uid=? AND session_id=?').bind(uid,id).first();
    if(!row)return send({error:'Session not found.'},404);
    const response=await provider(env,'DELETE',id).catch(()=>null);
    if(!response||(!response.ok&&response.status!==404))return send({error:'Browser will expire automatically.'},502);
    await db.prepare('UPDATE bib_sessions SET ended=1 WHERE uid=? AND session_id=?').bind(uid,id).run();
    return send({ok:true});
  }
  if(path!=='/bib/start')return send({error:'Not found.'},404);
  const url=publicTarget(payload.url);if(!url)return send({error:'Enter a public HTTP or HTTPS website.'},400);
  const now=Date.now(),day=new Date(now).toISOString().slice(0,10),reservation=crypto.randomUUID();
  // One atomic INSERT bounds concurrent requests, including across Worker isolates.
  const slot=await db.prepare('INSERT INTO bib_sessions (reservation,uid,day,expires_at) SELECT ?,?,?,? WHERE (SELECT count(*) FROM bib_sessions WHERE day=?) < ? AND (SELECT count(*) FROM bib_sessions WHERE day=? AND uid=?) < ? AND NOT EXISTS (SELECT 1 FROM bib_sessions WHERE uid=? AND ended=0 AND expires_at>?)')
    .bind(reservation,uid,day,now+(MAX_SECONDS+60)*1000,day,DAILY_GLOBAL,day,uid,DAILY_MEMBER,uid,now).run();
  if(!slot.meta?.changes)return send({error:'BIB beta limit reached, or you already have an active browser. Try later.'},429);
  let id='';
  try{
    const response=await provider(env,'POST','',{start_url:url,kiosk:false,webgl:true,fps:24,width:1280,height:720,timeout:{absolute:MAX_SECONDS,inactive:180,offline:90},touch_gestures:{swipe:true,pinch:true}});
    if(!response.ok)throw Error('Provider unavailable');
    const data=await response.json();id=data.session_id;
    if(!validId(id))throw Error('Invalid provider session');
    const embed=new URL(data.embed_url);
    if(embed.protocol!=='https:'||!embed.hostname.endsWith('.hyperbeam.com')||embed.username||embed.password)throw Error('Invalid provider embed');
    await db.prepare('UPDATE bib_sessions SET session_id=? WHERE reservation=?').bind(id,reservation).run();
    return send({sessionId:id,embedUrl:embed.href,expiresAt:Date.now()+MAX_SECONDS*1000});
  }catch{
    if(validId(id))await provider(env,'DELETE',id).catch(()=>{});
    // Keep failed reservations counted; ambiguous network failures could still incur usage.
    return send({error:'Cloud browser could not start. Try the original website instead.'},502);
  }
}
