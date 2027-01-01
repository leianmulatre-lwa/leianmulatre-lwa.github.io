/* Self-contained Worker helper functions; parity checked against media-derivative-policy.mjs. */
const PREVIEW_BYTES_MAX=512*1024;
const PREVIEW_WIDTH=480;
const PREVIEW_MIME='image/webp';
const ORIGINAL_TYPES=new Set(['image/jpeg','image/png','image/webp']);
function validOriginalName(name){
 return typeof name==='string'&&/^[0-9]{9,15}-[A-Za-z0-9_-]{12,80}\.(?:jpg|jpeg|png|webp)$/.test(name);
}
function originalKey(uid,name){
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(String(uid)))throw Error('Invalid account scope.');
 if(!validOriginalName(name))throw Error('Invalid original media name.');
 return 'feed-images/'+uid+'/'+name;
}
function derivativeKey(uid,name){
 originalKey(uid,name);
 return 'feed-image-variants/'+uid+'/'+name+'.w'+PREVIEW_WIDTH+'.webp';
}
function looksLikeWebp(bytes){
 if(!bytes||bytes.byteLength<16)return false;
 const b=new Uint8Array(bytes.buffer||bytes,bytes.byteOffset||0,Math.min(bytes.byteLength,16));
 return b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&
        b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80;
}
function verifyParent(parent,uid){
 return !!parent&&parent.customMetadata?.uid===uid&&
        ORIGINAL_TYPES.has(String(parent.httpMetadata?.contentType||'').toLowerCase());
}
const INSTAGRAM_AUTHORIZE_URL = 'https://www.instagram.com/oauth/authorize';
const INSTAGRAM_TOKEN_URL = 'https://api.instagram.com/oauth/access_token';
const INSTAGRAM_GRAPH_URL = 'https://graph.instagram.com';
const INSTAGRAM_API_VERSION = 'v27.0';
const OAUTH_SCOPES = 'instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_insights';
const SESSION_TTL = 60 * 60 * 24 * 60; // align storage with valid long-lived Instagram access tokens
// A phone can spend minutes at Meta's consent screen and switch between Safari and the
// installed app. Ten minutes matches Pinterest/TikTok and survives that trip; the old
// two-minute handoff expired before many members got back to BIG LWA.
const OAUTH_RETURN_TTL = 600;
const FIREBASE_WEB_API_KEY = 'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY';

const instagramWorker = {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      console.error('BIGLWA Instagram Worker:', error);
      return json({ error: 'Instagram service error. Please try again.' }, 500, request, env);
    }
  }
};

async function route(request, env) {
  assertEnvironment(env);
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return corsPreflight(request, env);
  if (url.pathname === '/' || url.pathname === '/health') {
    return json({ ok: true, service: 'BIGLWA Instagram API' }, 200, request, env);
  }
  if (url.pathname === '/account-sync/health' && request.method === 'GET') return accountSyncHealth(request, env);
  if (url.pathname === '/account-sync/state' && request.method === 'GET') return accountSyncState(request, env);
  if (url.pathname === '/account-sync/save' && request.method === 'POST') return accountSyncSave(request, env);
  if (url.pathname === '/account-sync/retry' && request.method === 'POST') return accountSyncRetry(request, env);
  if (url.pathname === '/oauth/bind' && request.method === 'POST') return createBindTicket(request, env);
  if (url.pathname === '/oauth/start' && request.method === 'GET') return startOAuth(url, env);
  if (url.pathname === '/oauth/callback' && request.method === 'GET') return finishOAuth(url, env);
  if (url.pathname === '/session/exchange' && request.method === 'POST') return exchangeHandoff(request, env);
  if (url.pathname === '/session/account' && request.method === 'GET') return accountSession(request, env);
  if (url.pathname === '/instagram/profile' && request.method === 'GET') return proxyProfile(request, env);
  if (url.pathname === '/instagram/insights' && request.method === 'GET') return proxyInsights(request, env);
  if (url.pathname === '/instagram/media' && request.method === 'GET') return proxyMedia(request, env);
  if (url.pathname === '/instagram/comments' && request.method === 'GET') return proxyViewerComments(request, env);
  if (url.pathname === '/instagram/disconnect' && request.method === 'POST') return disconnect(request, env);
  if (url.pathname === '/meta/webhook') return webhook(request, env, url);
  if (url.pathname === '/instagram-deauthorize' && request.method === 'POST') return deauthorize(request, env);
  if (url.pathname === '/data-deletion' && request.method === 'POST') return dataDeletion(request, env, url);
  return json({ error: 'Not found' }, 404, request, env);
}

function assertEnvironment(env) {
  const missing = ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET', 'SITE_URL', 'STATE_SECRET', 'OAUTH_SESSIONS']
    .filter((name) => !env[name]);
  if (missing.length) throw new Error('Missing Worker bindings: ' + missing.join(', '));
}

/* Meta compares the redirect URI against the value registered in the app dashboard as an
   exact string, so it is kept in a secret instead of being pinned to a hostname in code.
   The default covers the current worker; set INSTAGRAM_REDIRECT_URI when the worker moves,
   and the exact value the Worker will send is reported by /media/health so a stale
   registration is visible without reading source. */
const DEFAULT_INSTAGRAM_REDIRECT_URI = 'https://biglwa-instagram-api.leianmulatre-284.workers.dev/oauth/callback';

/* The studio is the site root. /studio is only a stub that forwards to /?route=studio and
   rebuilds the query from scratch, so the single-use handoff code that carries the new
   connection was silently dropped and the member landed back on an unconnected site with
   nothing to show for it. Every return path goes to the root so the handoff survives. */
function studioUrl(env, view) {
  const target = new URL(env.SITE_URL || 'https://biglwa.com');
  target.pathname = '/studio';
  if (view) target.searchParams.set('view', view);
  return target.toString();
}

function redirectUri(env) {
  const value = (env.INSTAGRAM_REDIRECT_URI || DEFAULT_INSTAGRAM_REDIRECT_URI).trim();
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('INSTAGRAM_REDIRECT_URI is not a valid URL. Set it to the exact redirect URI registered in Meta.');
  }
  if (parsed.protocol !== 'https:') throw new Error('INSTAGRAM_REDIRECT_URI must use https, which Instagram requires.');
  /* Return the trimmed original rather than parsed.href: normalising could rewrite the
     string and break Meta's exact match, which is the failure this is meant to prevent. */
  return value;
}

/* Health output is diagnostic and must not itself fail, so a bad secret is reported
   rather than thrown when it is only being displayed. */
function safeRedirectUri(env) {
  try {
    return redirectUri(env);
  } catch (error) {
    return 'invalid: ' + error.message;
  }
}

/* The ticket is minted with the member's Firebase token before leaving BIG LWA, so a
   callback that lands in iOS Safari (a different storage container from the installed
   app) can still bind the Instagram grant to the right account. It is opaque, single-use,
   never a Firebase token, and dies with the OAuth return. */
async function createBindTicket(request, env) {
  requireOrigin(request, env);
  const header = request.headers.get('Authorization') || '';
  const idToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const uid = await firebaseUidFromToken(idToken, env);
  if (!uid) return json({ error: 'Sign in to BIG LWA before connecting Instagram.' }, 401, request, env);
  const body=await request.json().catch(()=>({}));
  const slot=body?.slot===2?2:1;
  const ticket = randomToken(32);
  await env.OAUTH_SESSIONS.put('bind:' + ticket, JSON.stringify({ uid, slot, createdAt: Date.now() }), { expirationTtl: OAUTH_RETURN_TTL });
  return json({ ticket, slot }, 200, request, env);
}

async function startOAuth(url, env) {
  const requestedReturn = url.searchParams.get('return_to') || studioUrl(env, 'orbit');
  const returnTo = safeReturnUrl(requestedReturn, env);
  const nonce = randomToken(32);
  const state = nonce + '.' + bytesToBase64Url(await hmac(env.STATE_SECRET, nonce));
  let firebaseUid = '', slot=1;
  const bind = String(url.searchParams.get('bind') || '').trim();
  if (/^[A-Za-z0-9_-]{43}$/.test(bind)) {
    const binding = await env.OAUTH_SESSIONS.get('bind:' + bind, 'json');
    await env.OAUTH_SESSIONS.delete('bind:' + bind);
    if (binding?.uid) {firebaseUid = String(binding.uid);slot=binding.slot===2?2:1;}
  }
  if(url.searchParams.get('slot')==='2'&&(!firebaseUid||slot!==2))return redirectError(returnTo,'Second Instagram account requires a fresh BIG LWA authorization.');
  await env.OAUTH_SESSIONS.put('state:' + state, JSON.stringify({ returnTo, createdAt: Date.now(), firebaseUid, slot }), { expirationTtl: OAUTH_RETURN_TTL });
  const authorization = new URL(INSTAGRAM_AUTHORIZE_URL);
  authorization.searchParams.set('client_id', env.INSTAGRAM_APP_ID);
  authorization.searchParams.set('redirect_uri', redirectUri(env));
  authorization.searchParams.set('response_type', 'code');
  authorization.searchParams.set('state', state);
  authorization.searchParams.set('scope', OAUTH_SCOPES+(firebaseUid&&url.searchParams.get('comments')==='1'?',instagram_business_manage_comments':''));
  if(slot===2)authorization.searchParams.set('force_authentication','1');
  // Do not force the user to log in to Instagram on every primary reconnection.
  return Response.redirect(authorization.toString(), 302);
}

async function finishOAuth(url, env) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');
  if (!state) return redirectError(env.SITE_URL, 'Instagram returned no security state.');
  const stateParts = state.split('.');
  if (stateParts.length !== 2 || !timingSafeEqual(base64UrlToBytes(stateParts[1]), await hmac(env.STATE_SECRET, stateParts[0]))) {
    return redirectError(env.SITE_URL, 'Instagram returned an invalid security state.');
  }
  const stateKey = 'state:' + state;
  const saved = await env.OAUTH_SESSIONS.get(stateKey, 'json');
  await env.OAUTH_SESSIONS.delete(stateKey);
  if (!saved) return redirectError(env.SITE_URL, 'Instagram connection expired. Please try again.');
  if (error || !code) return redirectError(saved.returnTo, 'Instagram authorization was cancelled.');

  const form = new FormData();
  form.set('client_id', env.INSTAGRAM_APP_ID);
  form.set('client_secret', env.INSTAGRAM_APP_SECRET);
  form.set('grant_type', 'authorization_code');
  form.set('redirect_uri', redirectUri(env));
  form.set('code', code.replace(/#_$/, ''));
  const tokenResponse = await fetch(INSTAGRAM_TOKEN_URL, { method: 'POST', body: form });
  const shortToken = await tokenResponse.json();
  if (!tokenResponse.ok || !shortToken.access_token) throw new Error('Instagram token exchange failed.');

  const exchange = new URL(INSTAGRAM_GRAPH_URL + '/access_token');
  exchange.searchParams.set('grant_type', 'ig_exchange_token');
  exchange.searchParams.set('client_secret', env.INSTAGRAM_APP_SECRET);
  exchange.searchParams.set('access_token', shortToken.access_token);
  const longResponse = await fetch(exchange.toString());
  const longToken = await longResponse.json();
  const longLived = longResponse.ok && !!longToken.access_token;
  const accessToken = longLived ? longToken.access_token : shortToken.access_token;
  /* A short-lived token lasts about an hour. Recording it as a 30-day session let a
     member believe they were still connected long after Instagram had expired the
     credential, which surfaced later as an unexplained feed failure. */
  const expiresIn = Number((longLived ? longToken.expires_in : shortToken.expires_in) || 3600);
  const sessionId = randomToken(32);
  const userId = String(shortToken.user_id || '');
  const session = { accessToken, userId, slot:saved.slot===2?2:1, longLived, createdAt: Date.now(), expiresAt: Date.now() + expiresIn * 1000 };
  if(session.slot===2&&!saved.firebaseUid)return redirectError(saved.returnTo,'Sign in to BIG LWA to add another Instagram account.');
  await env.OAUTH_SESSIONS.put('session:' + sessionId, JSON.stringify(session), { expirationTtl: Math.min(expiresIn, SESSION_TTL) });
  if (saved.firebaseUid && !await bindSessionToFirebase(env, sessionId, saved.firebaseUid, session.expiresAt)) {
    await env.OAUTH_SESSIONS.delete('session:'+sessionId);
    return redirectError(saved.returnTo,'This Instagram account is already connected in the other slot, or authorization could not be verified. Switch accounts in Instagram and retry.');
  }
  if (userId) await env.OAUTH_SESSIONS.put('user:' + userId, sessionId, { expirationTtl: Math.min(expiresIn, SESSION_TTL) });
  const handoff = randomToken(24);
  await env.OAUTH_SESSIONS.put('handoff:' + handoff, sessionId, { expirationTtl: OAUTH_RETURN_TTL });
  const destination = new URL(saved.returnTo);
  destination.searchParams.set('instagram_handoff', handoff);
  return Response.redirect(destination.toString(), 302);
}

const igBinding=(uid,slot)=>'firebase:'+uid+(slot===2?':2':'');
async function bindSessionToFirebase(env, sessionId, firebaseUid, expiresAt) {
  const current = await env.OAUTH_SESSIONS.get('session:' + sessionId, 'json');
  if (!current || (current.firebaseUid && current.firebaseUid !== firebaseUid)) return false;
  const slot=current.slot===2?2:1;
  const binding=igBinding(firebaseUid,slot);
  const otherId=await env.OAUTH_SESSIONS.get(igBinding(firebaseUid,slot===2?1:2));
  const other=otherId?await env.OAUTH_SESSIONS.get('session:'+otherId,'json'):null;
  if(other?.userId&&current.userId===other.userId)return false;
  if(slot===2&&(!current.userId||!firebaseUid))return false;
  const priorId=await env.OAUTH_SESSIONS.get(binding);
  const ttl = Math.min(Math.max(60, Math.ceil((Number(expiresAt || current.expiresAt) - Date.now()) / 1000)), SESSION_TTL);
  current.firebaseUid = firebaseUid;
  await env.OAUTH_SESSIONS.put('session:' + sessionId, JSON.stringify(current), { expirationTtl: ttl });
  await env.OAUTH_SESSIONS.put(binding, sessionId, { expirationTtl: ttl });
  if(priorId&&priorId!==sessionId){const prior=await env.OAUTH_SESSIONS.get('session:'+priorId,'json');if(prior?.firebaseUid===firebaseUid)await env.OAUTH_SESSIONS.delete('session:'+priorId);}
  return true;
}

async function exchangeHandoff(request, env) {
  requireOrigin(request, env);
  const body = await request.json().catch(() => ({}));
  const handoff = String(body.handoff || '');
  if (!handoff) return json({ error: 'Missing handoff code.' }, 400, request, env);
  const firebaseUid = await firebaseUidFromToken(String(body.firebaseIdToken || ''), env);
  const key = 'handoff:' + handoff;
  const sessionId = await env.OAUTH_SESSIONS.get(key);
  await env.OAUTH_SESSIONS.delete(key);
  if (!sessionId) return json({ error: 'Instagram handoff expired. Please reconnect.' }, 401, request, env);
  const bound = firebaseUid ? await bindSessionToFirebase(env, sessionId, firebaseUid) : false;
  const current = await env.OAUTH_SESSIONS.get('session:' + sessionId, 'json');
  // A pre-bound ticket only satisfies a return without a token. When a token is
  // present it must belong to that same member, never merely to somebody signed in.
  const persisted = firebaseUid ? bound : !!current?.firebaseUid;
  if (!persisted) return json({ error: 'Instagram is linked to a different BIG LWA account.' }, 403, request, env);
  return json({ session: sessionId, persisted, slot:current?.slot===2?2:1 }, 200, request, env);
}

async function firebaseUidFromToken(idToken, env) {
  if (!idToken) return '';
  try {
    const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(FIREBASE_WEB_API_KEY), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
    });
    const body = await response.json().catch(() => ({}));
    const user = body.users && body.users[0];
    return user && user.localId ? String(user.localId) : '';
  } catch (_) { return ''; }
}

// Keep Instagram's *provider* session alive where Meta permits it. This is
// wholly separate from Firebase and does not create, change or end Big LWA auth.
// Long-lived Instagram Login tokens become refreshable after 24h, while still
// valid. An inaccessible Meta endpoint leaves the existing grant untouched.
async function refreshInstagramSession(env, id, current) {
  if (!current || !current.accessToken || current.expiresAt <= Date.now()) return current;
  const now=Date.now();
  const fourteenDays=14 * 24 * 60 * 60 * 1000;
  const oneDay=24 * 60 * 60 * 1000;
  if(!(current.longLived || (current.longLived == null && current.expiresAt-Number(current.createdAt||now)>2*oneDay)) || current.expiresAt-now>fourteenDays ||
      now-Number(current.lastRefreshAt||current.createdAt||now)<oneDay) return current;
  try{
    const url=new URL(INSTAGRAM_GRAPH_URL+'/refresh_access_token');
    url.searchParams.set('grant_type','ig_refresh_token');
    url.searchParams.set('access_token',current.accessToken);
    const response=await fetch(url.toString());
    const payload=await response.json().catch(()=>({}));
    if(!response.ok||!payload.access_token||Number(payload.expires_in)<=0)
      return current;
    const next={...current,accessToken:payload.access_token,
      expiresAt:now+Number(payload.expires_in)*1000,lastRefreshAt:now,longLived:true};
    const seconds=Math.min(SESSION_TTL,Math.max(60,Math.ceil((next.expiresAt-now)/1000)));
    await env.OAUTH_SESSIONS.put('session:'+id,JSON.stringify(next),{expirationTtl:seconds});
    if(next.firebaseUid){const key=igBinding(next.firebaseUid,next.slot);if(await env.OAUTH_SESSIONS.get(key)===id)await env.OAUTH_SESSIONS.put(key,id,{expirationTtl:seconds});}
    if(next.userId)await env.OAUTH_SESSIONS.put('user:'+next.userId,id,{expirationTtl:seconds});
    return next;
  }catch(error){
    console.warn('Instagram token refresh temporarily unavailable:',error);
    return current;
  }
}

async function accountSession(request, env) {
  requireOrigin(request, env);
  const header = request.headers.get('Authorization') || '';
  const idToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const uid = await firebaseUidFromToken(idToken, env);
  if (!uid) return json({ error: 'Firebase account session required.' }, 401, request, env);
  const slot=new URL(request.url).searchParams.get('slot')==='2'?2:1;
  const sessionId = await env.OAUTH_SESSIONS.get(igBinding(uid,slot));
  if (!sessionId) return json({ connected: false, slot }, 200, request, env);
  const session = await env.OAUTH_SESSIONS.get('session:' + sessionId, 'json');
  if (!session || session.firebaseUid!==uid || (session.slot===2?2:1)!==slot || session.expiresAt < Date.now()) {
    return json({ connected: false, needsReconnect: true, slot }, 200, request, env);
  }
  // A provider refresh never invalidates the logged-in Firebase identity.
  await refreshInstagramSession(env,sessionId,session);
  return json({ connected: true, session: sessionId, slot }, 200, request, env);
}

async function sessionFromRequest(request, env) {
  const header = request.headers.get('Authorization') || '';
  const sessionId = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!sessionId) return null;
  const session = await env.OAUTH_SESSIONS.get('session:' + sessionId, 'json');
  if (!session || session.expiresAt < Date.now()) return null;
  const refreshed=await refreshInstagramSession(env,sessionId,session);
  return { id: sessionId, ...refreshed };
}

function versionedInstagramGraphPath(path) {
  const value = String(path || '/');
  // Instagram paging URLs may already include the Graph version. Preserve it;
  // add the pinned version to first-page and relative endpoint paths only.
  const versionSegment = value.split('/')[1] || '';
  if (/^v[0-9]+[.][0-9]+$/.test(versionSegment)) return value;
  return '/' + INSTAGRAM_API_VERSION + (value.startsWith('/') ? value : '/' + value);
}

async function graph(path, session, fields) {
  const url = new URL(INSTAGRAM_GRAPH_URL + versionedInstagramGraphPath(path));
  if (fields) url.searchParams.set('fields', fields);
  url.searchParams.set('access_token', session.accessToken);
  const response = await fetch(url.toString());
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) {
    /* Instagram explains itself in the error body: an unsupported field, a token that
       needs a permission, or an expired login each come back with a specific message.
       Discarding it for a generic string left the feed failing silently with no way to
       tell a bad field from a dead session. */
    const detail = body && body.error && (body.error.message || body.error.error_user_msg);
    const error = new Error(detail ? 'Instagram: ' + detail : 'Instagram returned ' + response.status + ' for this request.');
    error.status = response.status || 502;
    error.instagramCode = body && body.error && body.error.code;
    throw error;
  }
  return body;
}

async function proxyProfile(request, env) {
  requireOrigin(request, env);
  const session = await sessionFromRequest(request, env);
  if (!session) return json({ error: 'Instagram session expired.' }, 401, request, env);
  /* Only the fields the feed actually reads. An unsupported field fails the whole
     request, and album children are never used here. */
  const profile = await graph('/me', session, 'id,user_id,username');
  const optional=await Promise.allSettled([
    graph('/me',session,'name,profile_picture_url'),
    graph('/me',session,'followers_count,follows_count,media_count')
  ]);
  for(const result of optional)if(result.status==='fulfilled'&&(!result.value.id||String(result.value.id)===String(profile.id)))Object.assign(profile,result.value);
  if(profile.follows_count!==undefined&&profile.follows_count!==null)profile.following_count=profile.follows_count;
  const statsResult=optional[1];
  const followingError=profile.follows_count!=null?'':statsResult.status==='rejected'
    ?String(statsResult.reason?.message||'Meta did not return account statistics.').slice(0,220)
    :'Meta returned the profile but omitted follows_count for this connection.';
  profile.syncStatus={
    identity:'verified',
    profile:optional[0].status==='fulfilled'?'synced':'unavailable',
    stats:profile.followers_count!=null||profile.follows_count!=null?'synced':'unavailable',
    followers:profile.followers_count!=null?'available':'unavailable',
    following:profile.follows_count!=null?'available':'unavailable',
    followingError,
    apiVersion:INSTAGRAM_API_VERSION
  };
  return json(profile, 200, request, env);
}

// Member-only Instagram professional account insights. Never export access tokens
// or mistake an unavailable Meta metric for a zero.
async function proxyInsights(request, env) {
  requireOrigin(request,env);
  const session=await sessionFromRequest(request,env);
  if(!session)return json({error:'Instagram session expired.'},401,request,env);
  const now=new Date(),month=now.toISOString().slice(0,7);
  const since=Math.floor(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)/1000);
  const until=Math.floor(now.getTime()/1000);
  const results={},errors=[];
  // Separate requests isolate a currently unsupported metric from available ones.
  for(const metric of ['reach','views','total_interactions']){
    try{
      const args=new URLSearchParams({metric,period:'day',
        metric_type:'total_value',since:String(since),until:String(until)});
      const data=await graph('/me/insights?'+args.toString(),session);
      const item=(Array.isArray(data.data)?data.data:[]).find(row=>row.name===metric);
      const value=item?.total_value?.value;
      if(value!==null&&value!==undefined&&Number.isFinite(Number(value))&&Number(value)>=0)
        results[metric]=Number(value);
    }catch(error){
      errors.push(metric+': '+String(error.message||'unavailable').slice(0,180));
    }
  }
  return json({month,period:'month_to_date',checkedAt:now.toISOString(),
    metrics:results,unavailable:errors,permission:'instagram_business_manage_insights'},200,request,env);
}

// Read source comments only for the authenticated member's own imported media.
async function proxyViewerComments(request,env){
  requireOrigin(request,env);
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
  const uid=await firebaseUidFromToken(token,env);
  if(!uid)return json({error:'Sign in to continue.'},401,request,env);
  const id=new URL(request.url).searchParams.get('post')||'';
  if(!/^[A-Za-z0-9_-]{1,160}$/.test(id))return json({error:'Invalid post.'},400,request,env);
  const base='https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/';
  const headers={Authorization:'Bearer '+token};
  let response=await fetch(base+'users/'+encodeURIComponent(uid)+'/posts/'+encodeURIComponent(id),{headers});
  if(response.status===404)response=await fetch(base+'posts/'+encodeURIComponent(id),{headers});
  if(!response.ok)return json({error:'Imported post is unavailable.'},404,request,env);
  const fields=(await response.json()).fields||{};
  const mediaId=fields.sourcePostId?.stringValue||'';
  if(fields.uid?.stringValue!==uid||fields.source?.stringValue?.toLowerCase()!=='instagram'||!/^\d{8,30}$/.test(mediaId))return json({error:'This is not your imported Instagram post.'},403,request,env);
  const sessionId=await env.OAUTH_SESSIONS.get('firebase:'+uid);
  const saved=sessionId&&await env.OAUTH_SESSIONS.get('session:'+sessionId,'json');
  if(!saved||saved.firebaseUid!==uid||saved.expiresAt<Date.now())return json({error:'Reconnect Instagram in Orbit.'},401,request,env);
  const session=await refreshInstagramSession(env,sessionId,saved);
  try{
    // Meta's Instagram Comment `from` object is the source of commenter username and IGSID.
    const params=new URLSearchParams({fields:'id,text,from,timestamp',limit:'50'});
    const cursor=new URL(request.url).searchParams.get('cursor')||'';
    if(cursor&&cursor.length<500)params.set('after',cursor);
    const data=await graph('/'+mediaId+'/comments?'+params,session);
    return json({items:(data.data||[]).map(c=>({id:String(c.id||''),username:String(c.from?.username||c.username||''),instagramUserId:String(c.from?.id||''),text:String(c.text||''),createdAt:Date.parse(c.timestamp)||0})),cursor:data.paging?.next?data.paging?.cursors?.after||null:null,checkedAt:Date.now()},200,request,env);
  }catch(error){return json({error:'Instagram comments unavailable. Check instagram_business_manage_comments approval and reconnect with that permission.'},403,request,env)}
}
async function proxyMedia(request, env) {
  requireOrigin(request, env);
  const session = await sessionFromRequest(request, env);
  if (!session) return json({ error: 'Instagram session expired.' }, 401, request, env);

  /* Instagram returns /me/media in pages. Orbit should import the complete synced
     library, not just the first page returned by Graph. Follow every cursor until
     Instagram says there is no next page. */
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}';
  const allMedia = [];
  let nextPath = '/me/media?fields=' + encodeURIComponent(fields);

  while (nextPath) {
    const page = await graph(nextPath, session);
    if (Array.isArray(page.data)) allMedia.push(...page.data);

    const next = page.paging && page.paging.next;
    if (!next) {
      nextPath = '';
    } else {
      const parsed = new URL(next);
      /* Never carry Instagram's access token from the paging URL back through our
         application. The server-side session token is the only credential used here. */
      parsed.searchParams.delete('access_token');
      nextPath = parsed.pathname + parsed.search;
    }
  }

  return json({ data: allMedia }, 200, request, env);
}

async function disconnect(request, env) {
  requireOrigin(request, env);
  const session = await sessionFromRequest(request, env);
  if (session) {
    await env.OAUTH_SESSIONS.delete('session:' + session.id);
    if (session.userId) await env.OAUTH_SESSIONS.delete('user:' + session.userId);
    if (session.firebaseUid) {const key=igBinding(session.firebaseUid,session.slot);if(await env.OAUTH_SESSIONS.get(key)===session.id)await env.OAUTH_SESSIONS.delete(key);}
  }
  return json({ ok: true }, 200, request, env);
}

async function webhook(request, env, url) {
  if (request.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    if (mode === 'subscribe' && env.WEBHOOK_VERIFY_TOKEN && token === env.WEBHOOK_VERIFY_TOKEN) {
      return new Response(challenge || '', { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }
  if (request.method === 'POST') {
    const raw = await request.text();
    const signature = request.headers.get('x-hub-signature-256') || '';
    if (!(await validMetaSignature(raw, signature, env.INSTAGRAM_APP_SECRET))) return new Response('Forbidden', { status: 403 });
    return new Response('EVENT_RECEIVED', { status: 200 });
  }
  return new Response('Method not allowed', { status: 405 });
}

async function deauthorize(request, env) {
  const form = await request.formData();
  const payload = await parseSignedRequest(String(form.get('signed_request') || ''), env.INSTAGRAM_APP_SECRET);
  if (payload && payload.user_id) {
    const sessionId = await env.OAUTH_SESSIONS.get('user:' + payload.user_id);
    if (sessionId) await env.OAUTH_SESSIONS.delete('session:' + sessionId);
    await env.OAUTH_SESSIONS.delete('user:' + payload.user_id);
  }
  return json({ ok: true }, 200, request, env);
}

async function dataDeletion(request, env, url) {
  const form = await request.formData();
  const payload = await parseSignedRequest(String(form.get('signed_request') || ''), env.INSTAGRAM_APP_SECRET);
  const confirmationCode = randomToken(16);
  if (payload && payload.user_id) {
    const sessionId = await env.OAUTH_SESSIONS.get('user:' + payload.user_id);
    if (sessionId) await env.OAUTH_SESSIONS.delete('session:' + sessionId);
    await env.OAUTH_SESSIONS.delete('user:' + payload.user_id);
  }
  return json({ url: env.SITE_URL + '/data-deletion?code=' + confirmationCode, confirmation_code: confirmationCode }, 200, request, env);
}

async function parseSignedRequest(value, secret) {
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const expected = await hmac(secret, parts[1]);
  if (!timingSafeEqual(base64UrlToBytes(parts[0]), expected)) return null;
  try { return JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1]))); } catch { return null; }
}

async function validMetaSignature(body, header, secret) {
  if (!header.startsWith('sha256=')) return false;
  const expected = await hmac(secret, body);
  return timingSafeEqual(hexToBytes(header.slice(7)), expected);
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
}

function randomToken(size) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

function bytesToBase64Url(bytes) {
  let value = '';
  bytes.forEach((byte) => { value += String.fromCharCode(byte); });
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function hexToBytes(value) {
  if (!/^[0-9a-f]+$/i.test(value) || value.length % 2) return new Uint8Array();
  return Uint8Array.from(value.match(/.{2}/g), (pair) => parseInt(pair, 16));
}

function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left[index] ^ right[index];
  return mismatch === 0;
}

function safeReturnUrl(value, env) {
  try {
    const candidate = new URL(value);
    const site = new URL(env.SITE_URL);
    return candidate.origin === site.origin ? candidate.toString() : studioUrl(env, 'orbit');
  } catch { return studioUrl(env, 'orbit'); }
}

function redirectError(destination, message) {
  const url = new URL(destination);
  url.searchParams.set('instagram_error', message);
  return Response.redirect(url.toString(), 302);
}

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin') || '';
  const siteOrigin = new URL(env.SITE_URL).origin;
  // Both official first-party domains are legitimate; the OAuth callback
  // returns to the same one that held the browser's PKCE verifier.
  const trusted = new Set([siteOrigin, 'https://biglwa.com', 'https://www.biglwa.com']);
  return trusted.has(origin) ? origin : '';
}

function requireOrigin(request, env) {
  if (!allowedOrigin(request, env)) throw new Error('Origin not allowed.');
}

function corsPreflight(request, env) {
  const origin = allowedOrigin(request, env);
  if (!origin) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

function json(body, status, request, env) {
  const origin = allowedOrigin(request, env);
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (origin) Object.assign(headers, corsHeaders(origin));
  return new Response(JSON.stringify(body), { status, headers });
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Instagram-Session, X-Pinterest-Session, X-Orbit-Provider',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Vary': 'Origin'
  };
}

/* TikTok Login Kit Web. Uses the existing OAUTH_SESSIONS KV binding.
 * Set the production TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Cloudflare.
 * Register https://api.biglwa.com/tiktok/callback under Login Kit > Web. Tokens
 * stay in KV, never in browser responses.
 */
export default {
  async fetch(request, env) {
    // Branch previews must never initiate OAuth against production callbacks or
    // read/write production Firebase accounts before test providers are configured.
    if (env.BIGLWA_PREVIEW === 'true') {
      const health = ['/', '/health'].includes(new URL(request.url).pathname);
      return Response.json(health
        ? {ok:true,environment:'preview',socialLoginEnabled:false}
        : {error:'Social login and account data are disabled in this isolated preview.'},
        {status:health?200:503,headers:{'Cache-Control':'no-store'}});
    }
    if (new URL(request.url).pathname.startsWith('/social/')) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{const {socialRoute}=await import('./social-service.js');return await socialRoute(request,config,{user:mediaUser,json,preflight:corsPreflight,allowed:allowedOrigin})}
      catch(error){return json({error:error.publicMessage||'Social service is unavailable.'},error.status||500,request,config)}
    }
    if (new URL(request.url).pathname.startsWith('/facebook-personal/')) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{return await facebookPersonalRoute(request,config)}
      catch(error){return json({error:'Facebook authorization could not be completed.'},502,request,config)}
    }
    if (/^\/(?:x|tumblr|snapchat|threads|twitch|discord|deviantart)\//.test(new URL(request.url).pathname)) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      return handleAdditionalOrbit(request,config,mediaUser);
    }
    if (new URL(request.url).pathname.startsWith('/sqwip/')) {
      const config = { ...env, SITE_URL: env.SITE_URL || 'https://biglwa.com' };
      try { return await sqwipRoute(request, config); }
      catch (error) { return json({ error: error.publicMessage || 'Sqwip script storage is unavailable.' }, error.status || 500, request, config); }
    }
    if (new URL(request.url).pathname.startsWith('/stream/')) {
      const config = { ...env, SITE_URL: env.SITE_URL || 'https://biglwa.com' };
      try { return await streamRoute(request, config); }
      catch (error) { return json({ error: error.publicMessage || 'Stream service is unavailable. Please try again.' }, error.status || 500, request, config); }
    }
    if (new URL(request.url).pathname.startsWith('/media/profile-state')) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{const {mediaStateRoute}=await import('./profile-media-state.js');return await mediaStateRoute(request,config,{user:mediaUser,json,preflight:corsPreflight,allowed:allowedOrigin})}
      catch(error){return json({error:error.publicMessage||'Profile media could not be loaded.'},error.status||500,request,config)}
    }
    if (new URL(request.url).pathname.startsWith('/media/public-record')) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{const {publicRecordRoute}=await import('./public-record.js');return await publicRecordRoute(request,config,{user:mediaUser,json,preflight:corsPreflight,allowed:allowedOrigin})}
      catch(error){return json({error:error.publicMessage||'Public record service is unavailable.'},error.status||500,request,config)}
    }
    if (new URL(request.url).pathname.startsWith('/media/portfolio/')) {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{const {portfolioRoute}=await import('./portfolio-media.js');return await portfolioRoute(request,config,{user:mediaUser,json,preflight:corsPreflight,allowed:allowedOrigin})}
      catch(error){return json({error:error.publicMessage||'Portfolio service unavailable.'},error.status||500,request,config)}
    }
    if (new URL(request.url).pathname.startsWith('/media/')) {
      const config = { ...env, SITE_URL: env.SITE_URL || 'https://biglwa.com' };
      try { return await mediaRoute(request, config); }
      catch (error) { return json({ error: error.publicMessage || 'Media service error. Please try again.' }, error.status || 500, request, config); }
    }
    if (new URL(request.url).pathname === '/auth/handle-login' && request.method === 'POST') {
      return handleLogin(request, env);
    }
    if (new URL(request.url).pathname === '/mail/auth-email' && request.method === 'POST') {
      return mailAuthEmail(request, env);
    }
    if (new URL(request.url).pathname === '/pinterest/saved') {
      const config={...env,SITE_URL:env.SITE_URL||'https://biglwa.com'};
      try{return await pnSavedRoute(request,config);}
      catch(error){return json({error:error.publicMessage||'Could not update saved collections.'},error.status||502,request,config);}
    }
    if (new URL(request.url).pathname.startsWith('/pinterest/')) {
      const config = { ...env, SITE_URL: env.SITE_URL || 'https://biglwa.com' };
      try { return await pnRoute(request, config); }
      catch (error) { return json({ error: error.publicMessage || 'Pinterest connection failed. Please try again.' }, error.status || 502, request, config); }
    }
    if (!new URL(request.url).pathname.startsWith('/tiktok/')) return instagramWorker.fetch(request, env);
    env = { ...env, SITE_URL: env.SITE_URL || 'https://biglwa.com' };
    try { return await ttRoute(request, env); }
    catch (error) { return json({ error: error.publicMessage || 'TikTok service could not complete the request. Please reconnect.' }, error.status || 502, request, env); }
  },
  // A queued Firestore mirror must keep retrying after the tab is closed. The
  // cron trigger calls this directly, so no secret is sent over HTTP.
  async scheduled(_controller, env, ctx) {
    if (env.BIGLWA_PREVIEW === 'true' || !accountSyncDb(env) || !env.FIREBASE_SERVICE_ACCOUNT) return;
    ctx.waitUntil(accountSyncRunMirror(env, '').catch(error => {
      console.warn('Account sync scheduled mirror:', error);
    }));
  }
};
function ttFail(message, status = 400) { const error = new Error(message); error.publicMessage = message; error.status = status; throw error; }
function ttCallback(request, env) {
  // The registered redirect URI is fixed. Deriving it from the incoming host let a
  // workers.dev or preview request start an OAuth flow that TikTok would reject
  // at the token exchange, so always prefer the configured production origin.
  try {
    const configured = String(env?.NEW_ORBIT_CALLBACK_ORIGIN || '').trim();
    if (configured) {
      const origin = new URL(configured);
      if (origin.protocol === 'https:' && origin.hostname && !origin.username && !origin.password)
        return new URL('/tiktok/callback', origin.origin).href;
    }
  } catch {}
  return new URL('/tiktok/callback', request.url).href;
}
function ttReturnUrl(raw, env) {
  // Keep browser PKCE verifier on the same trusted host that launched OAuth.
  const fallback=studioUrl(env,'orbit');
  try{
    if(!raw)return fallback;
    const page=new URL(raw);
    if(page.protocol!=='https:' || !['biglwa.com','www.biglwa.com'].includes(page.hostname) || page.port) return fallback;
    if(!['/','/studio','/studio/'].includes(page.pathname))return fallback;
    page.hash='';page.pathname='/studio';page.search='?view=orbit';
    return page.href;
  }catch{return fallback;}
}
function ttCookie(request) { return (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith('__Host-tt_oauth='))?.slice(16) || ''; }
function ttRedirect(location, cookie) { return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Set-Cookie': '__Host-tt_oauth=' + cookie + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + (cookie ? 600 : 0) } }); }
async function ttToken(env, params) {
  // TikTok Login Kit Web requires application/x-www-form-urlencoded.
  // Keep values and keys explicit; secrets are never logged or reflected.
  const body = new URLSearchParams();
  body.set('client_key', String(env.TIKTOK_CLIENT_KEY||'').trim());
  body.set('client_secret', String(env.TIKTOK_CLIENT_SECRET||'').trim());
  body.set('grant_type', String(params.grant_type||''));
  if (params.grant_type === 'authorization_code') {
    if (!params.code || !params.redirect_uri) ttFail('TikTok authorization data is incomplete. Restart from Orbit.', 400);
    body.set('code', String(params.code));
    body.set('redirect_uri', String(params.redirect_uri));
  } else if (params.grant_type === 'refresh_token') {
    if (!params.refresh_token) ttFail('TikTok refresh authorization is missing. Reconnect from Orbit.', 401);
    body.set('refresh_token', String(params.refresh_token));
  } else ttFail('Unsupported TikTok token grant.', 400);
  const response = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
    body
  });
  const token = await response.json().catch(() => ({}));
  if (!response.ok || !token.access_token) {
    /* TikTok names the reason precisely: an invalid client_key/secret, a redirect URI
       that is not the one registered, or a scope the app has not been granted all look
       identical from the outside. Guessing a single cause sent people to the wrong
       setting, so report what TikTok actually said. */
    const code = token.error_code ?? (token.error && typeof token.error === 'object' ? token.error.code : token.error);
    const detail = token.error_description || (token.error && typeof token.error === 'object' ? token.error.message : '');
    const reason = detail || (code ? 'TikTok reported ' + code : 'TikTok returned HTTP ' + response.status + '.');
    // TikTok's log_id lets support identify the failed exchange without
    // disclosing the one-time authorization code or client secret.
    const logId = /^[A-Za-z0-9_-]{8,100}$/.test(String(token.log_id||'')) ? String(token.log_id) : '';
    ttFail('TikTok rejected this connection — ' + reason + (code ? ' (code ' + code + ')' : '') + (logId ? ' · TikTok log ID: '+logId : ''), 502);
  }
  return token;
}
async function ttSave(env, id, token) {
  const ttl = Math.max(60, Math.min(Number(token.refresh_expires_in || token.expires_in || 86400), 31536000));
  const saved = { ...token, expiresAt: Date.now() + Number(token.expires_in || 86400) * 1000 };
  await env.OAUTH_SESSIONS.put('tt:session:' + id, JSON.stringify(saved), { expirationTtl: ttl });
  return saved;
}
async function ttRoute(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (request.method === 'OPTIONS') return corsPreflight(request, env);
  const missing = ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'OAUTH_SESSIONS'].filter(k => !env[k]);
  if (path === '/tiktok/health') return json({ ok: !missing.length, missing, callback: ttCallback(request, env), version: 'tiktok-5', statsAppEnabled:env.TIKTOK_USER_STATS_APPROVED==='true', profileAppEnabled:env.TIKTOK_USER_PROFILE_APPROVED==='true', secondaryAccounts:true, basicProfileOnly:env.TIKTOK_VIDEO_LIST_APPROVED!=='true', publicEmbedAvailable:true }, missing.length ? 503 : 200, request, env);
  // Public posts have an official TikTok oEmbed route that does not require
  // video.list or another TikTok OAuth flow. Require BIG LWA membership, accept
  // only exact TikTok public post URLs, and never return embed HTML/scripts.
  if (path === '/tiktok/oembed' && request.method === 'GET') {
    if (!allowedOrigin(request,env)) ttFail('Origin not allowed.',403);
    const authorization=request.headers.get('Authorization')||'';
    const uid=await firebaseUidFromToken(authorization.startsWith('Bearer ')?authorization.slice(7).trim():'',env);
    if (!uid) ttFail('Sign in to BIG LWA to save TikTok links.',401);
    let post;
    try{post=new URL(url.searchParams.get('url')||'')}catch{ttFail('Paste a full TikTok video URL.',422)}
    const match=post.pathname.match(/^\/@[A-Za-z0-9._-]{1,80}\/video\/(\d{10,30})\/?$/);
    if(post.protocol!=='https:'||!['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(post.hostname)||post.port||!match)
      ttFail('Paste a public tiktok.com/@creator/video/123... link.',422);
    const sourceUrl='https://www.tiktok.com'+post.pathname.replace(/\/$/,'');
    const target='https://www.tiktok.com/oembed?url='+encodeURIComponent(sourceUrl);
    let response;
    try{response=await fetch(target,{headers:{Accept:'application/json'},redirect:'error'})}
    catch{ttFail('TikTok embed metadata is unavailable; try again later.',502)}
    if(!response.ok)ttFail('TikTok cannot embed this post. It may be private, removed or unavailable.',response.status===404?404:502);
    const data=await response.json().catch(()=>({}));
    if(data.provider_name!=='TikTok'||typeof data.title!=='string')ttFail('TikTok did not return valid public post metadata.',502);
    const thumbnail=String(data.thumbnail_url||'');
    let cover='';
    try{const t=new URL(thumbnail);if(t.protocol==='https:')cover=t.href}catch{}
    return json({id:match[1],share_url:sourceUrl,title:data.title.slice(0,500),
      cover_image_url:cover,author_name:String(data.author_name||'').slice(0,100),
      embed_url:'https://www.tiktok.com/player/v1/'+match[1],
      publiclyEmbedded:true},200,request,env);
  }
  if (missing.length) ttFail('Add these Cloudflare Worker settings: ' + missing.join(', '), 503);
  if (path === '/tiktok/start' && request.method === 'GET') {
    const challenge = url.searchParams.get('challenge') || '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(challenge)) ttFail('Start TikTok connection from Orbit.', 400);
    const state = randomToken(32), browser = randomToken(32);
    const returnTo=ttReturnUrl(url.searchParams.get('return_to'),env);
    const slot=url.searchParams.get('slot')==='2'?2:1;
    await env.OAUTH_SESSIONS.put('tt:state:' + state, JSON.stringify({ browser, challenge, callback: ttCallback(request, env), returnTo,slot }), { expirationTtl: 600 });
    const dest = new URL('https://www.tiktok.com/v2/auth/authorize/');
    // Request optional statistics only when the TikTok developer app is
    // approved for user.info.stats. A connected basic profile alone must not
    // result in a fabricated zero audience.
    const approved=['user.info.basic'];
    if(env.TIKTOK_VIDEO_LIST_APPROVED==='true')approved.push('video.list');
    if(env.TIKTOK_USER_STATS_APPROVED==='true')approved.push('user.info.stats');
    if(env.TIKTOK_USER_PROFILE_APPROVED==='true')approved.push('user.info.profile');
    dest.search = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, response_type: 'code',
      scope:approved.join(','), redirect_uri: ttCallback(request, env), state }).toString();
    // TikTok Login Kit: show authorization instead of silently reusing the first account.
    if(slot===2)dest.searchParams.set('disable_auto_auth','1');
    return ttRedirect(dest.href, browser);
  }
  if (path === '/tiktok/callback' && request.method === 'GET') {
    const state = url.searchParams.get('state') || '';
    if (!state) return json({ ok: true, message: 'TikTok callback is installed. Start the connection from Orbit.', start: new URL('/tiktok/start', request.url).href }, 200, request, env);
    const saved = await env.OAUTH_SESSIONS.get('tt:state:' + state, 'json');
    if (!saved || !ttCookie(request) || saved.browser !== ttCookie(request)) ttFail('TikTok login expired or was opened in another browser. Start again from Orbit.', 400);
    await env.OAUTH_SESSIONS.delete('tt:state:' + state);
    const destination = new URL(ttReturnUrl(saved.returnTo,env));
    if (url.searchParams.has('error') || !url.searchParams.get('code')) {
      const providerError=(url.searchParams.get('error_description')||url.searchParams.get('error')||'').slice(0,180);
      destination.searchParams.set('tiktok_error', providerError?'TikTok authorization failed: '+providerError:'TikTok authorization was cancelled or denied. Please try again.');
      return ttRedirect(destination.href, '');
    }
    let token;
    try {
      token = await ttToken(env, { grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: saved.callback });
    } catch (error) {
      // Do not strand people on a JSON response at the secret-bearing callback URL.
      // A failed code cannot be reused; return to Orbit to start a fresh attempt.
      destination.searchParams.set('tiktok_error', (error.publicMessage || 'TikTok authorization could not be completed.').slice(0,450));
      return ttRedirect(destination.href, '');
    }
    const id = randomToken(32), handoff = randomToken(32);
    await ttSave(env, id, token);
    await env.OAUTH_SESSIONS.put('tt:handoff:' + handoff, JSON.stringify({ id, challenge: saved.challenge,slot:saved.slot===2?2:1 }), { expirationTtl: 600 });
    destination.searchParams.set('tiktok_handoff', handoff);
    return ttRedirect(destination.href, '');
  }
  if (!allowedOrigin(request, env)) ttFail('Origin not allowed.', 403);
  if (path === '/tiktok/session/account' && request.method === 'GET') {
    const header=request.headers.get('Authorization')||'';
    const uid=await firebaseUidFromToken(header.startsWith('Bearer ')?header.slice(7).trim():'',env);
    if(!uid)return json({error:'Sign in to Big LWA first.'},401,request,env);
    const id=await env.OAUTH_SESSIONS.get('tt:firebase:'+uid+(url.searchParams.get('slot')==='2'?':2':''));
    const session=id?await env.OAUTH_SESSIONS.get('tt:session:'+id,'json'):null;
    // An expired access token remains recoverable if its refresh grant is valid.
    // The profile route refreshes the access token after account restoration.
    return json(session&&(session.expiresAt>Date.now()||!!session.refresh_token)
      ?{connected:true,session:id,slot:session.slot===2?2:1}:{connected:false,slot:url.searchParams.get('slot')==='2'?2:1},200,request,env);
  }
  if (path === '/tiktok/session' && request.method === 'POST') {
    const body = await request.json();
    const handoff = String(body.handoff || '');
    if (!/^[A-Za-z0-9_-]{43}$/.test(handoff)) ttFail('Invalid TikTok handoff.', 400);
    const key = 'tt:handoff:' + handoff, saved = await env.OAUTH_SESSIONS.get(key, 'json');
    if (!saved) ttFail('TikTok connection expired. Please reconnect.', 401);
    const challenge = bytesToBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(body.verifier || '')))));
    if (challenge !== saved.challenge) ttFail('Reconnect TikTok from the same browser tab.', 401);
    const firebaseUid = await firebaseUidFromToken(String(body.firebaseIdToken || ''), env);
    if(!firebaseUid)ttFail('Sign in to Big LWA to finish connecting TikTok.',401);
    const entry=await env.OAUTH_SESSIONS.get('tt:session:'+saved.id,'json');
    if(!entry)ttFail('TikTok authorization expired. Please reconnect.',401);
    const slot=saved.slot===2?2:1;
    const binding='tt:firebase:'+firebaseUid+(slot===2?':2':'');
    const otherId=await env.OAUTH_SESSIONS.get('tt:firebase:'+firebaseUid+(slot===1?':2':''));
    const other=otherId?await env.OAUTH_SESSIONS.get('tt:session:'+otherId,'json'):null;
    if(other?.open_id&&entry.open_id===other.open_id){await env.OAUTH_SESSIONS.delete('tt:session:'+saved.id);await env.OAUTH_SESSIONS.delete(key);ttFail('This TikTok account is already connected in the other slot. Switch accounts on TikTok and try again.',409);}
    const previousId=await env.OAUTH_SESSIONS.get(binding);
    await env.OAUTH_SESSIONS.put('tt:session:'+saved.id,JSON.stringify({...entry,firebaseUid,slot}),{expirationTtl:Math.max(60,Math.min(Number(entry.refresh_expires_in||86400),31536000))});
    await env.OAUTH_SESSIONS.put(binding,saved.id,{expirationTtl:Math.max(60,Math.min(Number(entry.refresh_expires_in||86400),31536000))});
    if(previousId&&previousId!==saved.id){
      const prior=await env.OAUTH_SESSIONS.get('tt:session:'+previousId,'json');
      if(prior?.firebaseUid===firebaseUid)await env.OAUTH_SESSIONS.delete('tt:session:'+previousId);
    }
    await env.OAUTH_SESSIONS.delete(key);
    return json({ session: saved.id, persisted: true,slot }, 200, request, env);
  }
  const id = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  let session = /^[A-Za-z0-9_-]{43}$/.test(id) ? await env.OAUTH_SESSIONS.get('tt:session:' + id, 'json') : null;
  if (!session) ttFail('TikTok session expired. Please reconnect.', 401);
  if (path === '/tiktok/disconnect' && request.method === 'POST') {
    if(session.firebaseUid){const binding='tt:firebase:'+session.firebaseUid+(session.slot===2?':2':'');if(await env.OAUTH_SESSIONS.get(binding)===id)await env.OAUTH_SESSIONS.delete(binding);}
    await env.OAUTH_SESSIONS.delete('tt:session:' + id);
    return json({ ok: true }, 200, request, env);
  }
  if (request.method !== 'GET' || !['/tiktok/profile', '/tiktok/videos'].includes(path)) ttFail('Not found.', 404);
  if (session.expiresAt < Date.now() + 60000) {
    if (!session.refresh_token) ttFail('TikTok session expired. Please reconnect.', 401);
    const previous=session;
    session = await ttSave(env, id, await ttToken(env, { grant_type: 'refresh_token', refresh_token: session.refresh_token }));
    if(previous.firebaseUid){
      session.firebaseUid=previous.firebaseUid;session.slot=previous.slot===2?2:1;
      await env.OAUTH_SESSIONS.put('tt:session:'+id,JSON.stringify(session),{expirationTtl:Math.max(60,Math.min(Number(session.refresh_expires_in||86400),31536000))});
    }
  }
  const videos = path === '/tiktok/videos';
  if(videos&&!String(session.scope||'').split(/[\s,]+/).includes('video.list'))
    return json({videos:[],videoPermissionPending:true,publicEmbedAvailable:true},200,request,env);
  const headers={Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'};
  if(videos){
    // TikTok's Display API returns only 20 posts per call. Read up to 100
    // without losing the source cursor or duplicating posts on reconnect.
    const collected=[],seen=new Set();
    let cursor,hasMore=false,partialError='';
    for(let page=0;page<5;page++){
      const payload={max_count:20};
      if(cursor!==undefined)payload.cursor=cursor;
      const response=await fetch('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,cover_image_url,share_url,embed_link,create_time', {
        method:'POST',headers,body:JSON.stringify(payload)
      });
      const body=await response.json().catch(()=>({}));
      if(!response.ok||(body.error&&body.error.code!=='ok')){
        const code=String(body.error?.code||response.status).slice(0,60);
        if(!collected.length)ttFail('TikTok video.list returned '+code+'. Check Display API approval and authorization.',502);
        partialError='TikTok stopped after '+collected.length+' videos ('+code+').';break;
      }
      for(const row of Array.isArray(body.data?.videos)?body.data.videos:[]){
        if(row?.id&&!seen.has(String(row.id))){seen.add(String(row.id));collected.push(row)}
      }
      hasMore=body.data?.has_more===true;
      const next=body.data?.cursor;
      if(!hasMore||next==null||String(next)===String(cursor))break;
      cursor=next;
    }
    return json({videos:collected,hasMore,cursor:hasMore?cursor:null,
      partialError,videoPermissionPending:false},200,request,env);
  }
  const grants=String(session.scope||'').split(/[\s,]+/);
  const scoped=grants.includes('user.info.stats'),profileScoped=grants.includes('user.info.profile');
  async function readFields(fields){
    try{const response=await fetch('https://open.tiktokapis.com/v2/user/info/?fields='+fields,{method:'GET',headers});
      const body=await response.json().catch(()=>({}));
      return {ok:response.ok&&(!body.error||body.error.code==='ok')&&!!body.data?.user,user:body.data?.user||{},code:String(body.error?.code||response.status)};
    }catch{return {ok:false,user:{},code:'network_error'}}
  }
  const basic=await readFields('open_id,display_name,avatar_url');
  if(!basic.ok||!basic.user.open_id)ttFail('TikTok could not return your profile. Check user.info.basic access for this app.',502);
  const [identity,stats]=await Promise.all([
    profileScoped?readFields('open_id,username,profile_deep_link'):Promise.resolve(null),
    scoped?readFields('open_id,follower_count,following_count,likes_count,video_count'):Promise.resolve(null)
  ]);
  const valid=result=>result?.ok&&result.user.open_id===basic.user.open_id;
  const profile={...basic.user};
  if(valid(identity))Object.assign(profile,identity.user);
  if(valid(stats))Object.assign(profile,stats.user);
  profile.syncStatus={identity:'verified',profile:!profileScoped?'not_granted':valid(identity)?'synced':'unavailable',
    stats:!scoped?'not_granted':valid(stats)&&profile.follower_count!=null?'synced':'unavailable',
    statsAppEnabled:env.TIKTOK_USER_STATS_APPROVED==='true',statsError:stats&&!valid(stats)?stats.code:undefined};
  return json(profile,200,request,env);
}


/* ── Big LWA Stream editorial system ──────────────────────────────────────────
   Original video stays hosted on YouTube; R2 keeps private review requests.
   No request becomes public programming until a verified moderator approves it.
   Audio/radio stations are discoverable external links, not rebroadcast here. */
const STREAM_REQUEST_PREFIX = 'stream/requests/';
const STREAM_APPROVED_PREFIX = 'stream/approved/';
const STREAM_CATEGORIES = ['podcast','lwa-tv','live'];
function streamFail(message, status=400) {
  const error=new Error(message);error.publicMessage=message;error.status=status;throw error;
}
function streamTrim(value,limit=160) { return String(value==null?'':value).trim().slice(0,limit); }
function streamVideoId(value) {
  let url;
  try { url=new URL(String(value||'')); } catch { return ''; }
  if(url.protocol!=='https:')return '';
  const host=url.hostname.toLowerCase();
  let id='';
  if(host==='youtu.be') id=url.pathname.split('/')[1]||'';
  else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)) {
    if(url.pathname==='/watch')id=url.searchParams.get('v')||'';
    else if(/^\/(shorts|live|embed)\/[^/]+/.test(url.pathname))id=url.pathname.split('/')[2]||'';
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id)?id:'';
}
function streamOwnerKey(uid,id) {return STREAM_REQUEST_PREFIX+uid+'/'+id+'.json';}
async function streamObjects(bucket,prefix,max=100) {
  const list=await bucket.list({prefix,limit:Math.min(1000,max)});
  const files=(list.objects||[]).slice(0,max);
  const values=await Promise.all(files.map(async file=>{
    try {const obj=await bucket.get(file.key);return obj?await obj.json():null;}catch{return null;}
  }));
  return values.filter(Boolean);
}
async function streamEditor(request,user,env) {
  const header=request.headers.get('Authorization')||'';
  const token=header.startsWith('Bearer ')?header.slice(7).trim():'';
  // Reuse the existing Firestore moderationAdmins owner-lookup rule;
  // credentials never enter R2 or become publicly readable.
  const endpoint='https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/moderationAdmins/'+encodeURIComponent(user.uid);
  const response=await fetch(endpoint,{headers:{Authorization:'Bearer '+token}});
  if(!response.ok)streamFail('Stream editorial access required.',403);
  const doc=await response.json().catch(()=>({}));
  if(doc.fields?.active?.booleanValue===false)streamFail('Stream editorial access required.',403);
  return true;
}
function streamPublic(item) {
  return {id:item.id,title:item.title,category:item.category,videoId:item.videoId,
    youtubeUrl:item.youtubeUrl,scheduledAt:item.scheduledAt,creditedCreator:item.creditedCreator||''};
}
// Fixed public catalog only; credentials never reach the browser.
const STREAM_TWITCH=['hasanabi','pokimane','qtcinderella','kaicenat','fuslie'];
const STREAM_YOUTUBE=['MVPTGNGiI-4','kBNaBktShA4','Q0zx1vpTghg','_RdBYV6TLV0','eE1L08hNdW8','DuUUTvBihaU'];
let streamLiveCache=null,streamLivePending=null,streamTwitchToken=null;
async function streamLiveStatus(env){
  if(streamLiveCache?.expiresAt>Date.now())return streamLiveCache;
  if(streamLivePending)return streamLivePending;
  streamLivePending=(async()=>{
    const checkedAt=Date.now(),live=[];
    await Promise.allSettled([
      (async()=>{
        if(!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)return;
        if(!streamTwitchToken||streamTwitchToken.expires<=Date.now()){
          const response=await fetch('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'}),signal:AbortSignal.timeout(3000)});
          if(!response.ok)return;const data=await response.json();if(!data.access_token)return;
          streamTwitchToken={value:data.access_token,expires:Date.now()+Math.max(0,Number(data.expires_in)-60)*1000};
        }
        const query=new URLSearchParams();for(const channel of STREAM_TWITCH)query.append('user_login',channel);
        const response=await fetch('https://api.twitch.tv/helix/streams?'+query,{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+streamTwitchToken.value},signal:AbortSignal.timeout(3000)});
        if(!response.ok){if(response.status===401)streamTwitchToken=null;return;}
        const data=await response.json();
        for(const item of data.data||[])if(item.type==='live'&&STREAM_TWITCH.includes(item.user_login))live.push('twitch:'+item.user_login);
      })(),
      (async()=>{
        if(!env.YOUTUBE_API_KEY)return;
        const query=new URLSearchParams({part:'snippet,liveStreamingDetails,status',id:STREAM_YOUTUBE.join(','),key:env.YOUTUBE_API_KEY});
        const response=await fetch('https://www.googleapis.com/youtube/v3/videos?'+query,{signal:AbortSignal.timeout(4500)});
        if(!response.ok)return;const data=await response.json();
        for(const item of data.items||[])if(STREAM_YOUTUBE.includes(item.id)&&item.snippet?.liveBroadcastContent==='live'&&item.liveStreamingDetails?.actualStartTime&&!item.liveStreamingDetails.actualEndTime&&item.status?.embeddable===true)live.push('youtube:'+item.id);
      })()
    ]);
    return streamLiveCache={live,checkedAt,expiresAt:checkedAt+45000};
  })().finally(()=>{streamLivePending=null});
  return streamLivePending;
}
const streamSearchCache=new Map();
const streamSearchInFlight=new Map();
// Public YouTube search metadata only; no playback extraction or auth bypass.
async function streamPublicMusicSearch(q){
 const target='https://www.youtube.com/results?'+new URLSearchParams({search_query:q});
 const response=await fetch(target,{headers:{Accept:'text/html','Accept-Language':'en-US,en;q=0.8'},redirect:'error',signal:AbortSignal.timeout(6500)});
 if(!response.ok)return {items:[],available:false};
 const html=await response.text();if(html.length>6000000)return {items:[],available:false};
 const marker=/\bytInitialData\s*=\s*/.exec(html);if(!marker)return {items:[],available:false};
 const start=html.indexOf('{',marker.index+marker[0].length);if(start<0)return {items:[],available:false};
 let depth=0,quoted=false,escaped=false,end=start;
 for(;end<html.length;end++){const ch=html[end];if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue}if(ch==='"')quoted=true;else if(ch==='{')depth++;else if(ch==='}'&&--depth===0){end++;break}}
 let root;try{root=JSON.parse(html.slice(start,end))}catch{return {items:[],available:false}}
 const text=x=>String(x?.simpleText||x?.runs?.map(r=>r.text||'').join('')||'');
 const rows=[],seen=new Set(),stack=[root];let visited=0;
 while(stack.length&&rows.length<12&&visited++<100000){const node=stack.pop();if(!node||typeof node!=='object')continue;const v=node.videoRenderer;
  if(v&&/^[A-Za-z0-9_-]{11}$/.test(v.videoId||'')&&!seen.has(v.videoId)&&v.lengthText&&!v.upcomingEventData){const title=text(v.title),creator=text(v.ownerText||v.shortBylineText),duration=text(v.lengthText).split(':').map(Number);if(title&&!/\b(?:ai[- ]generated|ai[- ]music|made with (?:suno|udio))\b/i.test(title)){seen.add(v.videoId);rows.push({provider:'youtube',videoId:v.videoId,title,creator,live:false,durationSeconds:duration.every(Number.isFinite)?duration.reduce((a,b)=>a*60+b,0):null,thumbnail:'https://i.ytimg.com/vi/'+v.videoId+'/mqdefault.jpg',url:'https://www.youtube.com/watch?v='+v.videoId,source:'YouTube public search',embedUnconfirmed:true})}}
  const children=Object.values(node);for(let i=children.length-1;i>=0;i--)if(children[i]&&typeof children[i]==='object')stack.push(children[i]);
 }
 return {items:rows,available:true};
}
async function streamSearch(request,env){
 const q=new URL(request.url).searchParams.get('q')?.trim().slice(0,120);
 if(!q||q.length<2)streamFail('Enter a video or creator to search.');
 const music=new URL(request.url).searchParams.get('kind')==='music';
 const k=(music?'music:':'')+q.toLowerCase(),cached=streamSearchCache.get(k);
 if(cached?.expires>Date.now())return cached.value;
 if(streamSearchInFlight.has(k))return streamSearchInFlight.get(k);
 if(streamSearchInFlight.size>=8)streamFail('Search is busy. Try again shortly.',429);
 const task=(async()=>{
 const items=[],providers={youtube:'not configured',twitch:'not configured'};
 const official=/sponge\s*bob/i.test(q)?'UCx27Pkk8plpiosF14qXq-VA':/boondocks|adult swim|rick and morty|aqua teen|smiling friends|robot chicken/i.test(q)?'UCgPClNr5VSYC3syrDUIlzLw':/cartoon network|adventure time|regular show|steven universe|courage the cowardly dog|powerpuff girls|gumball|ben 10/i.test(q)?'UCMsgXPD3wzzt8RxHJmXH7hQ':/pok[eé]mon/i.test(q)?'UCFctpiB_Hnlk3ejWfHqSm6Q':null;
 const disclosedAI=/\b(?:ai[- ]generated|ai[- ]art|ai[- ]music|made with (?:suno|udio|midjourney))\b/i;
 await Promise.allSettled([
 (async()=>{if(!env.YOUTUBE_API_KEY)return;providers.youtube='unavailable';
 const search=async (live,channel)=>{const params=new URLSearchParams({part:'snippet',type:'video',videoEmbeddable:'true',safeSearch:'moderate',maxResults:'12',q,key:env.YOUTUBE_API_KEY,...(channel?{channelId:channel}:{}),...(live?{eventType:'live'}:{})});
 const r=await fetch('https://www.googleapis.com/youtube/v3/search?'+params,{signal:AbortSignal.timeout(5000)});if(!r.ok)return [];providers.youtube='available';return (await r.json()).items||[]};
 const rows=music?await search(false):await search(true,official);if(!music)rows.push(...await search(false));
 const ids=[...new Set(rows.map(x=>x.id?.videoId).filter(x=>/^[\w-]{11}$/.test(x||'')))];if(!ids.length)return;
 const params=new URLSearchParams({part:'snippet,status,liveStreamingDetails,contentDetails',id:ids.join(','),key:env.YOUTUBE_API_KEY});
 const res=await fetch('https://www.googleapis.com/youtube/v3/videos?'+params,{signal:AbortSignal.timeout(4500)});if(!res.ok)return;
 for(const x of (await res.json()).items||[]){const n=x.snippet||{},l=x.liveStreamingDetails||{};if(x.status?.embeddable!==true||x.status?.privacyStatus!=='public'||x.status?.containsSyntheticMedia===true||disclosedAI.test(n.title+' '+n.description))continue;
 const live=n.liveBroadcastContent==='live'&&!!l.actualStartTime&&!l.actualEndTime;
 if(n.liveBroadcastContent==='upcoming')continue;
 const preferred=!!official&&n.channelId===official;
 const d=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(x.contentDetails?.duration||'');
 items.push({provider:'youtube',videoId:x.id,title:n.title,creator:n.channelTitle,durationSeconds:d?Number(d[1]||0)*3600+Number(d[2]||0)*60+Number(d[3]||0):null,live,preferred,thumbnail:n.thumbnails?.medium?.url||'',url:'https://www.youtube.com/watch?v='+x.id});
 }
 })(),
 (async()=>{if(music||!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)return;providers.twitch='unavailable';
 if(!streamTwitchToken||streamTwitchToken.expires<=Date.now()){const r=await fetch('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,client_secret:env.TWITCH_CLIENT_SECRET,grant_type:'client_credentials'}),signal:AbortSignal.timeout(3000)});if(!r.ok)return;const t=await r.json();if(!t.access_token)return;streamTwitchToken={value:t.access_token,expires:Date.now()+Math.max(0,Number(t.expires_in)-60)*1000}}
 const headers={'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+streamTwitchToken.value};
 const query=new URLSearchParams({query:q,live_only:'true',first:'8'});const r=await fetch('https://api.twitch.tv/helix/search/channels?'+query,{headers,signal:AbortSignal.timeout(4000)});if(!r.ok)return;providers.twitch='available';
 for(const x of (await r.json()).data||[]){if(!x.is_live||!/^[a-z0-9_]{2,25}$/i.test(x.broadcaster_login||'')||disclosedAI.test(x.title||''))continue;items.push({provider:'twitch',twitchChannel:x.broadcaster_login,title:x.title||x.display_name,creator:x.display_name,live:true,url:'https://www.twitch.tv/'+x.broadcaster_login,thumbnail:x.thumbnail_url||''})}
 const games=await fetch('https://api.twitch.tv/helix/search/categories?'+new URLSearchParams({query:q,first:'4'}),{headers,signal:AbortSignal.timeout(3500)});
 if(games.ok){const game=(await games.json()).data?.[0];if(game?.id){
 const live=await fetch('https://api.twitch.tv/helix/streams?'+new URLSearchParams({game_id:game.id,first:'8'}),{headers,signal:AbortSignal.timeout(3500)});
 if(live.ok)for(const x of (await live.json()).data||[]){if(x.type!=='live'||!/^[a-z0-9_]{2,25}$/i.test(x.user_login||'')||disclosedAI.test(x.title||'')||items.some(i=>i.twitchChannel===x.user_login))continue;items.push({provider:'twitch',twitchChannel:x.user_login,title:x.title,creator:x.user_name,live:true,url:'https://www.twitch.tv/'+x.user_login})}
 }}

 })()]);
 if(music&&!items.some(x=>x.provider==='youtube'))try{const publicResult=await streamPublicMusicSearch(q);items.push(...publicResult.items);if(publicResult.available)providers.youtube='public search';}catch{}
 items.sort((a,b)=>Number(b.preferred&&b.live)-Number(a.preferred&&a.live)||Number(b.live)-Number(a.live)||Number(b.preferred)-Number(a.preferred)||Number(b.provider==='youtube')-Number(a.provider==='youtube'));
 const value={items:items.slice(0,20),providers,checkedAt:Date.now()};if(streamSearchCache.size>=100)streamSearchCache.delete(streamSearchCache.keys().next().value);streamSearchCache.set(k,{value,expires:Date.now()+45000});return value;
 })().finally(()=>streamSearchInFlight.delete(k));streamSearchInFlight.set(k,task);return task;
}
async function streamRoute(request,env) {
  if(request.method==='OPTIONS')return corsPreflight(request,env);
  if(!allowedOrigin(request,env))streamFail('Origin not allowed.',403);
  const path=new URL(request.url).pathname;
  if(path==='/stream/live-status'&&request.method==='GET')return json(await streamLiveStatus(env),200,request,env);
  if(path==='/stream/search'&&request.method==='GET'){await mediaUser(request,env);return json(await streamSearch(request,env),200,request,env);}
  if(path==='/stream/content-report'&&request.method==='POST'){
    const user=await mediaUser(request,env),bucket=mediaBucket(env),data=await request.json().catch(()=>({}));
    const id=streamTrim(data.id,160),source=streamTrim(data.source,32),url=streamTrim(data.url,800),note=streamTrim(data.note,500);
    if(!id||!source||data.reason!=='suspected-ai')streamFail('Invalid content report.');
    const key='content-reports/'+user.uid+'/'+await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source+':'+id)).then(b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join(''))+'.json';
    await bucket.put(key,JSON.stringify({id,source,url,note,reason:'suspected-ai',status:'pending',reporter:user.uid,createdAt:new Date().toISOString()}),{httpMetadata:{contentType:'application/json'}});
    return json({ok:true,status:'pending'},200,request,env);
  }
  if(path==='/stream/content-report'&&request.method==='GET'){const user=await mediaUser(request,env);await streamEditor(request,user,env);return json({items:await streamObjects(mediaBucket(env),'content-reports/',160)},200,request,env);}
  const bucket=mediaBucket(env);
  if(path==='/stream/health'&&request.method==='GET')
    return json({ok:true,service:'Big LWA Stream',requests:env.STREAM_REQUESTS_ENABLED==='true',scheduled:true},200,request,env);
  if(path==='/stream/programming'&&request.method==='GET') {
    const published=await streamObjects(bucket,STREAM_APPROVED_PREFIX,160);
    return json({items:published.filter(x=>x.status==='approved'&&x.videoId&&x.scheduledAt)
      .map(streamPublic).sort((a,b)=>String(a.scheduledAt).localeCompare(String(b.scheduledAt)))},200,request,env);
  }
  // Requests are a FUTURE feature. The API must reject POST even if an older
  // cached frontend or client attempts to use the old submission form.
  if(path==='/stream/requests'&&request.method==='POST'&&env.STREAM_REQUESTS_ENABLED!=='true')
    streamFail('Creator programming requests are coming in a future release.',403);
  if(!['/stream/requests','/stream/editorial'].includes(path))streamFail('Not found.',404);
  if(!['GET','POST'].includes(request.method))streamFail('Not found.',404);
  const user=await mediaUser(request,env);
  if(path==='/stream/requests'&&request.method==='GET') {
    const own=await streamObjects(bucket,STREAM_REQUEST_PREFIX+user.uid+'/',80);
    return json({items:own.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,40)},200,request,env);
  }
  if(path==='/stream/requests'&&request.method==='POST') {
    if(Number(request.headers.get('Content-Length')||0)>12000)streamFail('Submission is too large.',413);
    const data=await request.json().catch(()=>({}));
    const title=streamTrim(data.title,110);
    const videoId=streamVideoId(data.youtubeUrl);
    const category=streamTrim(data.category,16);
    const note=streamTrim(data.note,550);
    const creditedCreator=streamTrim(data.creditedCreator,80);
    const timePreference=streamTrim(data.timePreference,100);
    const rights=streamTrim(data.rights,20);
    if(title.length<4||!videoId||!STREAM_CATEGORIES.includes(category))
      streamFail('Add a title, valid YouTube video link and programming category.');
    if(!['my-video','nomination'].includes(rights))
      streamFail('Please say whether you own the video or are nominating someone else.');
    const own=await streamObjects(bucket,STREAM_REQUEST_PREFIX+user.uid+'/',80);
    if(own.filter(x=>Date.now()-Date.parse(x.createdAt)<86400000).length>=5)
      streamFail('You can submit up to five programming requests per day.',429);
    const id=randomToken(12), now=new Date().toISOString();
    const entry={id,uid:user.uid,title,videoId,category,note,creditedCreator,timePreference,
      rights,status:'pending',youtubeUrl:'https://www.youtube.com/watch?v='+videoId,createdAt:now};
    await bucket.put(streamOwnerKey(user.uid,id),JSON.stringify(entry),{
      httpMetadata:{contentType:'application/json'},
      customMetadata:{kind:'stream-submission',status:'pending'}
    });
    return json({ok:true,id,status:'pending',message:'Sent for editorial review. No airtime is guaranteed.'},201,request,env);
  }
  await streamEditor(request,user,env);
  if(request.method==='GET') {
    const all=await streamObjects(bucket,STREAM_REQUEST_PREFIX,160);
    return json({items:all.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))},200,request,env);
  }
  const data=await request.json().catch(()=>({}));
  const uid=streamTrim(data.uid,128),id=streamTrim(data.id,64);
  const decision=streamTrim(data.decision,12);
  if(!/^[\w-]{4,128}$/.test(uid)||!/^[A-Za-z0-9_-]{12,64}$/.test(id)||!['approved','declined'].includes(decision))
    streamFail('Invalid review request.');
  const original=await bucket.get(streamOwnerKey(uid,id));
  if(!original)streamFail('Submission not found.',404);
  const entry=await original.json();
  if(entry.uid!==uid||entry.id!==id)streamFail('Submission mismatch.',409);
  const scheduledAt=decision==='approved'?new Date(String(data.scheduledAt||'')) : null;
  if(decision==='approved'&&(!Number.isFinite(scheduledAt?.valueOf())||scheduledAt.valueOf()<Date.now()-3600000||
    scheduledAt.valueOf()>Date.now()+366*86400000))
    streamFail('Choose a valid future programming date and time.');
  const updated={...entry,status:decision,scheduledAt:decision==='approved'?scheduledAt.toISOString():null,
    reviewedAt:new Date().toISOString(),reviewer:user.uid};
  await bucket.put(streamOwnerKey(uid,id),JSON.stringify(updated),{httpMetadata:{contentType:'application/json'}});
  const publishedKey=STREAM_APPROVED_PREFIX+id+'.json';
  if(decision==='approved'){
    await bucket.put(publishedKey,JSON.stringify(updated),{httpMetadata:{contentType:'application/json'}});
  } else await bucket.delete(publishedKey);
  return json({ok:true,id,status:decision},200,request,env);
}

function pnFail(message, status = 400) { const error = new Error(message); error.publicMessage = message; error.status = status; throw error; }
function pnCallback(request) { return new URL('/pinterest/callback', request.url).href; }
/* Keep the OAuth return on the very same first-party origin where the user
   started. PIN PKCE verifier lives in sessionStorage and does not cross from
   www.biglwa.com to biglwa.com. Never permit third-party redirect origins. */
function pnSafeReturnTo(value, env) {
  const fallback = studioUrl(env, 'orbit');
  if (!value) return fallback;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['biglwa.com', 'www.biglwa.com'].includes(url.hostname) || url.port) return fallback;
    if (!['/', '/studio', '/studio/boards'].includes(url.pathname)) return fallback;
    url.hash = '';
    url.pathname = '/studio';
    url.search = '?view=orbit';
    return url.href;
  } catch { return fallback; }
}

function pnCookie(request) { return (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith('__Host-pn_oauth='))?.slice(16) || ''; }
function pnRedirect(location, cookie) { return new Response(null, { status: 302, headers: { Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Set-Cookie': '__Host-pn_oauth=' + cookie + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + (cookie ? 600 : 0) } }); }
async function pnToken(env, params) {
  const response = await fetch('https://api.pinterest.com/v5/oauth/token', {
    method: 'POST', headers: { Authorization: 'Basic ' + btoa(env.PINTEREST_APP_ID + ':' + env.PINTEREST_APP_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params)
  });
  const token = await response.json().catch(() => ({}));
  if (!response.ok || !token.access_token) {
    const detail = token.message || token.error_description || (token.error && typeof token.error === 'object' ? token.error.message : '');
    pnFail('Pinterest rejected this connection — ' + (detail || 'HTTP ' + response.status + '.'), 502);
  }
  return token;
}
function pnSessionLifetime(session) {
  const until = Number(session?.refreshExpiresAt || session?.expiresAt || 0);
  if (!until) return 86400;
  return Math.max(60, Math.min(31536000, Math.ceil((until - Date.now()) / 1000)));
}
async function pnSave(env, id, token, previous) {
  const now = Date.now();
  const refreshExpiresAt = previous?.refreshExpiresAt || (now + Number(token.refresh_token_expires_in || token.expires_in || 86400) * 1000);
  const saved = {
    ...token,
    expiresAt: now + Number(token.expires_in || 86400) * 1000,
    refreshExpiresAt,
    ...(previous?.firebaseUid ? { firebaseUid: previous.firebaseUid } : {}),
    ...(previous?.pinCovers ? { pinCovers: previous.pinCovers } : {})
  };
  const ttl = pnSessionLifetime(saved);
  await env.OAUTH_SESSIONS.put('pn:session:' + id, JSON.stringify(saved), { expirationTtl: ttl });
  // Refreshing a Pinterest token must not discard the binding to its BIG LWA owner.
  if (saved.firebaseUid) await env.OAUTH_SESSIONS.put('pn:firebase:' + saved.firebaseUid, id, { expirationTtl: ttl });
  return saved;
}
async function pnBindSession(env, id, session, uid) {
  if (!uid) pnFail('Sign in to BIG LWA before connecting Pinterest.', 401);
  if (session.firebaseUid && session.firebaseUid !== uid) pnFail('This Pinterest connection belongs to a different BIG LWA account.', 403);
  // Only one active Pinterest authorization is associated with each BIG LWA user.
  // On reconnect, revoke the previous session so an older browser cannot revive it.
  const previousId = await env.OAUTH_SESSIONS.get('pn:firebase:' + uid);
  if (previousId && previousId !== id) {
    const previous = await env.OAUTH_SESSIONS.get('pn:session:' + previousId, 'json');
    if (previous?.firebaseUid === uid) await env.OAUTH_SESSIONS.delete('pn:session:' + previousId);
  }
  session.firebaseUid = uid;
  const ttl = pnSessionLifetime(session);
  await env.OAUTH_SESSIONS.put('pn:session:' + id, JSON.stringify(session), { expirationTtl: ttl });
  await env.OAUTH_SESSIONS.put('pn:firebase:' + uid, id, { expirationTtl: ttl });
  return { session: id, connected: true, persisted: true };
}

/* Pinterest's board list carries a name and a pin count but no dependable cover picture, so a
 * board grid can only be given real photos by asking for each board's first Pin. The
 * browser cannot do that itself: it would mean six extra calls on every page open against a
 * rate limit the app shares, and the results are the same every time. So it is done here,
 * once per session, and kept on the session record until the connection changes.
 *
 * Results are deliberately partial-tolerant. A board that is empty, private, or fails for
 * any reason is simply left without a cover, because one unhappy board must not cost the
 * reader the other five. */
const PN_COVER_LIMIT = 12;
const PN_COVER_TTL = 6 * 60 * 60 * 1000;

function pnPinImage(pin) {
  if (!pin) return '';
  const images = pin?.media?.images || pin?.media?.items?.[0]?.images || pin?.images || {};
  const candidates = [
    images['600x'], images['400x300'], images['237x'], images.originals,
    images.original, ...Object.values(images),
    pin.image_url, pin.imageUrl, pin.image?.url, pin.media?.cover_image_url,
    pin.media?.image_url, pin.thumbnail_url, pin.media_url
  ];
  for (const item of candidates) {
    const raw = typeof item === 'string' ? item : item?.url || item?.src;
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      if (url.protocol === 'https:' && (host === 'i.pinimg.com' || host.endsWith('.pinimg.com'))) {
        return url.href;
      }
    } catch { /* Ignore invalid candidates. */ }
  }
  return '';
}

async function pnBoardCovers(request, env, session, id) {
  const raw = String(new URL(request.url).searchParams.get('ids') || '');
  const wanted = [...new Set(raw.split(',').map((value) => value.trim()).filter((value) => /^\d{1,20}$/.test(value)))].slice(0, PN_COVER_LIMIT);
  if (!wanted.length) return { covers: {}, missing: [] };

  const cached = session.pinCovers && Date.now() - Number(session.pinCovers.at || 0) < PN_COVER_TTL ? session.pinCovers.map || {} : {};
  const covers = {};
  const missing = [];
  for (const boardId of wanted) {
    if (cached[boardId]) { covers[boardId] = cached[boardId]; continue; }
    missing.push(boardId);
  }
  if (missing.length) {
    /* Sequential rather than parallel: the limit here exists to be gentle with Pinterest,
       and six covers arriving a second apart looks the same as six arriving together. */
    for (const boardId of missing) {
      const response = await fetch('https://api.pinterest.com/v5/boards/' + boardId + '/pins?page_size=3', {
        headers: { Authorization: 'Bearer ' + session.access_token }
      });
      if (!response.ok) continue;
      const data = await response.json().catch(() => ({}));
      const images=(data.items||[]).slice(0,3).map(pnPinImage).filter(Boolean);
      if(images.length){
        const cover={url:images[0],images};
        covers[boardId]=cover;
        cached[boardId]=cover;
      }
    }
    session.pinCovers = { at: Date.now(), map: cached };
    await env.OAUTH_SESSIONS.put('pn:session:' + id, JSON.stringify(session), { expirationTtl: pnSessionLifetime(session) });
  }
  return { covers, missing: missing.filter((boardId) => !covers[boardId]) };
}
/* Big LWA user-owned collections are separate from Pinterest boards.
 * Current Pinterest OAuth grant is read-only. These collections are saved in
 * account-scoped R2, never sent to Pinterest without a future write grant. */
function pnSanitizeSavedLibrary(raw){
  const input=Array.isArray(raw?.boards)?raw.boards:[];
  if(input.length>40)pnFail('Maximum 40 saved collections.',413);
  const seen=new Set();let all=0;
  const boards=input.map(board=>{
    const id=String(board?.id||'').trim();
    const title=String(board?.title||'').trim().slice(0,100);
    if(!/^[a-zA-Z0-9_-]{3,80}$/.test(id)||!title||seen.has(id))pnFail('Invalid or duplicate saved collection.',400);
    seen.add(id);
    const rawPins=Array.isArray(board.pins)?board.pins:[];
    if(rawPins.length>400)pnFail('Maximum 400 Pins per collection.',413);
    const ids=new Set();const pins=[];
    for(const p of rawPins){
      const pinId=String(p?.id||'').trim();
      if(!/^\d{6,25}$/.test(pinId)||ids.has(pinId))continue;
      ids.add(pinId);
      const pinTitle=String(p.title||'Pinterest Pin').slice(0,300);
      const src=String(p.image||'');
      let image='';
      try{
        const parsed=new URL(src);
        if(parsed.protocol==='https:'&&(parsed.hostname==='i.pinimg.com'||parsed.hostname.endsWith('.pinimg.com')))image=parsed.href;
      }catch{}
      pins.push({id:pinId,title:pinTitle,image,url:'https://www.pinterest.com/pin/'+pinId+'/'});
    }
    all+=pins.length;
    return {id,title,pins};
  });
  if(all>1200)pnFail('Maximum 1,200 saved Pins across collections.',413);
  return {version:1,boards};
}
async function pnSavedRoute(request,env){
  if(request.method==='OPTIONS')return corsPreflight(request,env);
  if(!allowedOrigin(request,env))pnFail('Origin not allowed.',403);
  if(!['GET','POST'].includes(request.method))pnFail('Unsupported action.',405);
  const user=await mediaUser(request,env);
  const bucket=mediaBucket(env);
  const key='pinterest/saved/'+user.uid+'/library.json';
  if(request.method==='GET'){
    const stored=await bucket.get(key);
    const saved=stored?await stored.json().catch(()=>null):null;
    return json({ok:true,library:pnSanitizeSavedLibrary(saved)},200,request,env);
  }
  const length=Number(request.headers.get('Content-Length')||0);
  if(length>350000)pnFail('Saved collections exceed storage size.',413);
  const raw=await request.text();
  if(raw.length>350000)pnFail('Saved collections exceed storage size.',413);
  let data;try{data=JSON.parse(raw)}catch{pnFail('Invalid saved-collection data.',400)}
  const library=pnSanitizeSavedLibrary(data);
  await bucket.put(key,JSON.stringify(library),{
    httpMetadata:{contentType:'application/json; charset=utf-8',cacheControl:'private, no-store'},
    customMetadata:{uid:user.uid,kind:'biglwa-pinterest-saved'}
  });
  return json({ok:true,library},200,request,env);
}
async function pnRoute(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (request.method === 'OPTIONS') return corsPreflight(request, env);
  const missing = ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET', 'OAUTH_SESSIONS'].filter(k => !env[k]);
  if (path === '/pinterest/health') return json({ ok: !missing.length, missing, callback: pnCallback(request), version: 'pinterest-2' }, missing.length ? 503 : 200, request, env);
  if (missing.length) pnFail('Add these Cloudflare Worker settings: ' + missing.join(', '), 503);
  if (path === '/pinterest/start' && request.method === 'GET') {
    const challenge = url.searchParams.get('challenge') || '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(challenge)) pnFail('Start Pinterest connection from Orbit.', 400);
    const state = randomToken(32), browser = randomToken(32);
    const returnTo = pnSafeReturnTo(url.searchParams.get('return_to'), env);
    await env.OAUTH_SESSIONS.put('pn:state:' + state, JSON.stringify({ browser, challenge, callback: pnCallback(request), returnTo }), { expirationTtl: 600 });
    const dest = new URL('https://www.pinterest.com/oauth/');
    dest.search = new URLSearchParams({ client_id: env.PINTEREST_APP_ID, response_type: 'code', scope: 'boards:read,pins:read,user_accounts:read', redirect_uri: pnCallback(request), state }).toString();
    return pnRedirect(dest.href, browser);
  }
  if (path === '/pinterest/callback' && request.method === 'GET') {
    const state = url.searchParams.get('state') || '';
    if (!state) return json({ ok: true, message: 'Pinterest callback is installed. Start the connection from Orbit.', start: new URL('/pinterest/start', request.url).href }, 200, request, env);
    const saved = await env.OAUTH_SESSIONS.get('pn:state:' + state, 'json');
    if (!saved || !pnCookie(request) || saved.browser !== pnCookie(request)) pnFail('Pinterest login expired or was opened in another browser. Start again from Orbit.', 400);
    await env.OAUTH_SESSIONS.delete('pn:state:' + state);
    const destination = new URL(pnSafeReturnTo(saved.returnTo, env));
    if (url.searchParams.has('error') || !url.searchParams.get('code')) {
      destination.searchParams.set('pinterest_error', 'Pinterest authorization was cancelled or denied. Please try again.');
      return pnRedirect(destination.href, '');
    }
    const token = await pnToken(env, { grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: saved.callback });
    const id = randomToken(32), handoff = randomToken(32);
    await pnSave(env, id, token);
    await env.OAUTH_SESSIONS.put('pn:handoff:' + handoff, JSON.stringify({ id, challenge: saved.challenge }), { expirationTtl: 600 });
    destination.searchParams.set('pinterest_handoff', handoff);
    return pnRedirect(destination.href, '');
  }
  if (!allowedOrigin(request, env)) pnFail('Origin not allowed.', 403);
  if (path === '/pinterest/session' && request.method === 'POST') {
    const body = await request.json();
    const handoff = String(body.handoff || '');
    if (!/^[A-Za-z0-9_-]{43}$/.test(handoff)) pnFail('Invalid Pinterest handoff.', 400);
    const key = 'pn:handoff:' + handoff, saved = await env.OAUTH_SESSIONS.get(key, 'json');
    if (!saved) pnFail('Pinterest connection expired. Please reconnect.', 401);
    const challenge = bytesToBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(body.verifier || '')))));
    if (challenge !== saved.challenge) pnFail('Reconnect Pinterest from the same browser tab.', 401);
    const uid = await firebaseUidFromToken(String(body.firebaseIdToken || ''), env);
    if (!uid) pnFail('Sign in to BIG LWA to finish connecting Pinterest.', 401);
    const existing = await env.OAUTH_SESSIONS.get('pn:session:' + saved.id, 'json');
    if (!existing) pnFail('Pinterest connection expired. Please reconnect.', 401);
    const linked = await pnBindSession(env, saved.id, existing, uid);
    await env.OAUTH_SESSIONS.delete(key);
    return json(linked, 200, request, env);
  }
  // Recover an existing Pinterest connection from the verified BIG LWA account on any device.
  if (path === '/pinterest/session/account' && request.method === 'GET') {
    const header = request.headers.get('Authorization') || '';
    const uid = await firebaseUidFromToken(header.startsWith('Bearer ') ? header.slice(7).trim() : '', env);
    if (!uid) pnFail('Sign in to BIG LWA to restore Pinterest.', 401);
    const id = await env.OAUTH_SESSIONS.get('pn:firebase:' + uid);
    if (!id) return json({ connected: false }, 200, request, env);
    const existing = await env.OAUTH_SESSIONS.get('pn:session:' + id, 'json');
    if (!existing || existing.firebaseUid !== uid || (existing.expiresAt < Date.now() && !existing.refresh_token)) {
      await env.OAUTH_SESSIONS.delete('pn:firebase:' + uid);
      return json({ connected: false }, 200, request, env);
    }
    return json({ connected: true, session: id }, 200, request, env);
  }
  if (path === '/pinterest/session/claim' && request.method === 'POST') {
    const header = request.headers.get('Authorization') || '';
    const id = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(id)) pnFail('Pinterest session expired. Please reconnect.', 401);
    const existing = await env.OAUTH_SESSIONS.get('pn:session:' + id, 'json');
    if (!existing) pnFail('Pinterest session expired. Please reconnect.', 401);
    const body = await request.json().catch(() => ({}));
    const uid = await firebaseUidFromToken(String(body.firebaseIdToken || ''), env);
    if (!uid) pnFail('Sign in to BIG LWA to restore Pinterest.', 401);
    return json(await pnBindSession(env, id, existing, uid), 200, request, env);
  }

  const id = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  let session = /^[A-Za-z0-9_-]{43}$/.test(id) ? await env.OAUTH_SESSIONS.get('pn:session:' + id, 'json') : null;
  if (!session) pnFail('Pinterest session expired. Please reconnect.', 401);
  if (path === '/pinterest/disconnect' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const firebaseUid = await firebaseUidFromToken(String(body.firebaseIdToken || ''), env);
    if (!firebaseUid || (session.firebaseUid && session.firebaseUid !== firebaseUid)) pnFail('Sign in to the linked BIG LWA account to disconnect Pinterest.', 403);
    await env.OAUTH_SESSIONS.delete('pn:session:' + id);
    await env.OAUTH_SESSIONS.delete('pn:firebase:' + firebaseUid);
    return json({ ok: true }, 200, request, env);
  }

  const match = path.match(/^\/pinterest\/boards\/(\d+)\/pins$/);
  const covers = path === '/pinterest/board-covers';
  if (request.method !== 'GET' || (!match && !covers && !['/pinterest/profile', '/pinterest/boards', '/pinterest/pins'].includes(path))) pnFail('Not found.', 404);
  if (session.expiresAt < Date.now() + 60000) {
    if (!session.refresh_token) pnFail('Pinterest session expired. Please reconnect.', 401);
    const fresh = await pnToken(env, { grant_type: 'refresh_token', refresh_token: session.refresh_token });
    if (!fresh.refresh_token) fresh.refresh_token = session.refresh_token;
    session = await pnSave(env, id, fresh, session);
  }
  if (covers) return json(await pnBoardCovers(request, env, session, id), 200, request, env);
  const endpoint = match ? '/boards/' + match[1] + '/pins' : path === '/pinterest/boards' ? '/boards' : path === '/pinterest/pins' ? '/pins' : '/user_account';
  const target = new URL('https://api.pinterest.com/v5' + endpoint);
  if (endpoint !== '/user_account') {
    target.searchParams.set('page_size', '25');
    // Owner-created Pins are different from saved/repinned board content.
    // Never infer authorship from the board: only Pinterest's token-owned /pins
    // listing, excluding repins, is eligible for a BIG LWA profile draft.
    if (endpoint === '/pins') { target.searchParams.set('pin_filter','exclude_repins');target.searchParams.set('include_protected_pins','false'); }
    const bookmark = url.searchParams.get('bookmark');
    if (bookmark) { if (bookmark.length > 4096) pnFail('Invalid page.', 400); target.searchParams.set('bookmark', bookmark); }
  }
  const response = await fetch(target.href, { headers: { Authorization: 'Bearer ' + session.access_token } });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) pnFail('Pinterest session expired. Please reconnect.', 401);
    if (response.status === 429) pnFail('Pinterest is limiting requests. Please try again later.', 429);
    pnFail('Pinterest could not return this content. Check that this account has access to the trial app and selected board.', response.status === 403 ? 403 : 502);
  }
  return json(data, 200, request, env);
}

/* ---------------------------------------------------------------------------
 * Account media (wallpapers) on R2.
 *
 * Set an R2 bucket binding named WALLPAPER_BUCKET on this Worker, pointing at the
 * existing bucket: wallpaper-bucket (account 284c464d6001dfdc30197132be75a680).
 * The S3 endpoint is for the dashboard and the AWS CLI only; the Worker reads R2
 * through this binding, so no access keys are ever needed in the browser.
 *
 * Members upload with their Firebase ID token; the Worker verifies the token with
 * Google, then stores the bytes under the caller's own uid. Firestore keeps the
 * review state, so a file held for moderation is never linked from a profile and its
 * key is a random 128-bit name that cannot be guessed.
 *
 *   GET    /media/health
 *   POST   /media/wallpaper?kind=image|video&state=pending|approved
 *   GET    /media/wallpaper/<uid>/<file>
 *   DELETE /media/wallpaper/<uid>/<file>
 *   POST   /media/profile-photo
 *   GET    /media/profile-photo/<uid>/<file>
 *   DELETE /media/profile-photo/<uid>/<file>
 *   POST   /media/orbit-import
 *   GET    /media/orbit/<uid>/<file>
 */
const MEDIA_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MEDIA_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MEDIA_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const MEDIA_MAX_IMAGE = 30 * 1024 * 1024;
const MEDIA_MAX_VIDEO = 120 * 1024 * 1024;
/* A profile picture is shown in a 34-106px circle, so it needs a far smaller ceiling than
   a wallpaper and is never a video. */
const MEDIA_MAX_PHOTO = 8 * 1024 * 1024;
const MEDIA_FOLDERS = { wallpaper: 'wallpapers', 'profile-photo': 'profile-photos', 'feed-image': 'feed-images', 'feed-image-variant': 'feed-image-variants', orbit: 'orbit' };

function mediaFail(message, status = 400) { const error = new Error(message); error.publicMessage = message; error.status = status; throw error; }

/* Sqwip screenplays belong ONLY to the authenticated BIG LWA user.
 * The cloud document is not stored in /posts or public R2 media URLs. */
const SQWIP_TYPES = new Set(['scene','action','character','dialogue','parenthetical','transition','shot']);
function sqwipCleanLibrary(data) {
  const input=Array.isArray(data?.documents)?data.documents:[];
  if(input.length>36) mediaFail('Sqwip library exceeds 36 scripts.',413);
  const docs=input.map(script=>{
    if(!/^[A-Za-z0-9_-]{3,128}$/.test(String(script?.id||'')))mediaFail('Invalid screenplay ID.');
    const blocks=Array.isArray(script.blocks)?script.blocks:[];
    if(blocks.length>1500)mediaFail('A screenplay exceeds 1500 elements.',413);
    return {
      id:String(script.id),title:String(script.title||'Untitled Screenplay').slice(0,130),
      author:String(script.author||'').slice(0,100),
      updatedAt:Number(script.updatedAt)||Date.now(),
      blocks:blocks.map(line=>{
        if(!/^[A-Za-z0-9_-]{3,128}$/.test(String(line?.id||'')))mediaFail('Invalid screenplay element.');
        const type=String(line.type||'action');
        if(!SQWIP_TYPES.has(type))mediaFail('Unsupported screenplay element.');
        const text=String(line.text||'');
        if(text.length>15000)mediaFail('A screenplay element is too long.',413);
        return {id:String(line.id),type,text};
      })
    };
  });
  const selected=String(data?.selectedId||'');
  const deletedIds=Array.isArray(data?.deletedIds)?data.deletedIds.filter(id=>/^[A-Za-z0-9_-]{3,128}$/.test(String(id))).slice(0,200):[];
  return {version:1,selectedId:docs.some(d=>d.id===selected)?selected:(docs[0]?.id||''),documents:docs.filter(doc=>!deletedIds.includes(doc.id)),deletedIds};
}
async function sqwipRoute(request,env) {
  if(request.method==='OPTIONS')return corsPreflight(request,env);
  if(!allowedOrigin(request,env))mediaFail('Origin not allowed.',403);
  if(new URL(request.url).pathname!=='/sqwip/library')mediaFail('Not found.',404);
  if(!['GET','POST'].includes(request.method))mediaFail('Unsupported request.',405);
  const user=await mediaUser(request,env);
  const key='sqwip/'+user.uid+'/library.json';
  const bucket=mediaBucket(env);
  if(request.method==='GET'){
    const object=await bucket.get(key);
    if(!object)return json({ok:true,library:{version:1,selectedId:'',documents:[],deletedIds:[]}},200,request,env);
    const saved=await object.json().catch(()=>null);
    return json({ok:true,library:sqwipCleanLibrary(saved)},200,request,env);
  }
  const length=Number(request.headers.get('content-length')||0);
  if(length>1500000)mediaFail('Screenplay library exceeds the 1.5 MB storage limit.',413);
  const raw=await request.text();
  if(raw.length>1500000)mediaFail('Screenplay library exceeds the 1.5 MB storage limit.',413);
  let submitted;
  try{submitted=JSON.parse(raw)}catch{mediaFail('Invalid screenplay JSON.')}
  const library=sqwipCleanLibrary(submitted);
  const encoded=JSON.stringify(library);
  if(encoded.length>1500000)mediaFail('Screenplay library exceeds the 1.5 MB storage limit.',413);
  await bucket.put(key,encoded,{
    httpMetadata:{contentType:'application/json; charset=utf-8',cacheControl:'private, no-store'},
    customMetadata:{uid:user.uid,kind:'sqwip-screenplays'}
  });
  return json({ok:true,count:library.documents.length},200,request,env);
}

function mediaBucket(env) {
  const bucket = env.WALLPAPER_BUCKET || env.MEDIA_BUCKET || env.R2_BUCKET;
  if (!bucket) mediaFail('Media storage is not configured on this Worker yet.', 503);
  return bucket;
}

function mediaBucketReady(env) { return !!(env.WALLPAPER_BUCKET || env.MEDIA_BUCKET || env.R2_BUCKET); }

/* Verify Firebase ID tokens against Firebase Auth itself. The generic Google
 * OAuth tokeninfo endpoint is not the right verifier for Firebase Auth ID tokens. */
async function mediaUser(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) mediaFail('Sign in to use account media.', 401);
  const apiKey = String(env.FIREBASE_API_KEY || 'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY').trim();
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token })
  });
  if (!response.ok) mediaFail('Your session expired. Sign in again to use account media.', 401);
  const payload = await response.json().catch(() => ({}));
  const info = Array.isArray(payload.users) ? payload.users[0] : null;
  const projectId = String(env.FIREBASE_PROJECT_ID || 'biglwa').trim();
  if (!info || !String(info.localId || '').trim()) mediaFail('That sign-in is not from this account system.', 403);
  if (projectId !== 'biglwa') mediaFail('That sign-in is not from this account system.', 403);
  const uid = String(info.localId || '').trim();
  if (info.disabled === true) mediaFail('That account cannot store media.', 403);
  if (info.emailVerified === false) mediaFail('Verify your email before saving account media.', 403);
  return { uid, email: String(info.email || '') };
}

function mediaSegment(pathname) {
  const match = /^\/media\/(wallpaper|profile-photo|feed-image|feed-image-variant|orbit)(?:\/|$)/.exec(pathname);
  return match ? match[1] : '';
}

function mediaKeyParts(pathname) {
  const segment = mediaSegment(pathname);
  if (!segment) mediaFail('Media not found.', 404);
  const parts = pathname.replace(/^\/media\/[^/]+\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length !== 2 || !parts[0] || !parts[1]) mediaFail('Media not found.', 404);
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(parts[0]) || !/^[A-Za-z0-9._-]{1,120}$/.test(parts[1])) mediaFail('Media not found.', 404);
  return { uid: parts[0], name: parts[1], key: MEDIA_FOLDERS[segment] + '/' + parts[0] + '/' + parts[1] };
}

function mediaBlockedHost(host) {
  const value = String(host || '').toLowerCase();
  const privateIpv4 = /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|100\.64\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
  if (value.startsWith('[') && value.endsWith(']')) return mediaBlockedHost(value.slice(1, -1));
  if (value === 'localhost' || value.endsWith('.localhost') || value.endsWith('.local')) return true;
  if (value.includes(':')) {
    const normalized = value.replace(/^::ffff:/i, '');
    return value === '::' || value === '::1' || /^fe[89ab]/i.test(value) ||
      /^f[cd]/i.test(normalized) || privateIpv4.test(normalized);
  }
  // Numeric and hex hosts can resolve to loopback even without a dotted private IP.
  return privateIpv4.test(value) || /^(?:0x[0-9a-f]+|[0-9]+)$/i.test(value);
}
function mediaSafePreviewUrl(raw, base) {
  let target;
  try { target = base ? new URL(raw, base) : new URL(raw); } catch { mediaFail('Use a full http:// or https:// link.'); }
  if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) mediaFail('That link cannot be previewed.');
  if (mediaBlockedHost(target.hostname)) mediaFail('That link cannot be previewed.');
  return target;
}
async function mediaLinkPreview(request, env) {
  requireOrigin(request, env);
  await mediaUser(request, env);
  const body = await request.json().catch(() => ({}));
  const raw = String(body.url || '').trim();
  let target = mediaSafePreviewUrl(raw);
  let response = null;
  // Redirect targets are untrusted input too: revalidate every hop before following it.
  for (let hop = 0; hop < 5; hop++) {
    response = await fetch(target.toString(), { headers: { 'User-Agent': 'BIGLWA-Link-Preview/1.0' }, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location) mediaFail('The linked page redirected without a destination.', 502);
    target = mediaSafePreviewUrl(location, target);
    response = null;
  }
  if (!response) mediaFail('The linked page redirected too many times.', 502);
  if (!response.ok) mediaFail('The linked page could not be previewed.', 502);
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html')) {
    const part = target.pathname.split('/').filter(Boolean).pop() || '';
    let name = part;
    try { name = decodeURIComponent(part); } catch {}
    name = name.replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 240);
    return json({ url: target.toString(), title: name, imageUrl: '', siteName: target.hostname, description: '', author: '', provider: '', contentType }, 200, request, env);
  }
  const html = (await response.text()).slice(0, 1000000);
  const meta = (name) => {
    const safe = name.replace(/[.*+?^$\${}()|[\]\\]/g, '\\$&');
    const re1 = new RegExp('<meta[^>]+(?:property|name)=[\\\"\\\']' + safe + '[\\\"\\\'][^>]+content=[\\\"\\\']([^\\\"\\\']+)', 'i');
    const re2 = new RegExp('<meta[^>]+content=[\\\"\\\']([^\\\"\\\']+)[\\\"\\\'][^>]+(?:property|name)=[\\\"\\\']' + safe + '[\\\"\\\']', 'i');
    const match = html.match(re1) || html.match(re2);
    return match ? match[1].trim() : '';
  };
  const decode = (value) => value.replace(/&amp;/g, '&').replace(/&quot;/g, '\\"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const image = decode(meta('og:image') || meta('twitter:image'));
  const site = decode(meta('og:site_name')) || target.hostname;
  const description = decode(meta('og:description') || meta('twitter:description') || meta('description'));
  const title = decode(meta('og:title') || meta('twitter:title')) || decode(html.match(/<title[^>]*>([^<]+)/i)?.[1] || '') || target.hostname;
  let author = '', provider = site, thumbnail = '';
  if (/^(?:app\.)?milanote\.com$/i.test(target.hostname)) {
    try {
      const oe = await fetch('https://app.milanote.com/media-service/api/oembed?' + new URLSearchParams({ url: target.toString(), format: 'json' }), { headers: { 'User-Agent': 'BIGLWA-Link-Preview/1.0' }, signal: AbortSignal.timeout(4000) });
      if (oe.ok) {
        const data = await oe.json();
        author = String(data.author_name || '').slice(0, 120);
        provider = String(data.provider_name || site).slice(0, 120);
        thumbnail = String(data.thumbnail_url || '').slice(0, 2000);
      }
    } catch {}
  }
  return json({ url: target.toString(), title: title.slice(0, 240), imageUrl: (image || thumbnail).slice(0, 2000), siteName: site.slice(0, 120), description: description.slice(0, 240), author, provider, contentType }, 200, request, env);
}
// Profile music lives in the same R2 bucket as account media, but NEVER in
// Pinterest/Instagram session storage. Songs are private until their owner
// explicitly turns on public playback. Files are streamed to the browser.
const MUSIC_TYPES={
  'audio/mpeg':'mp3','audio/mp3':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac',
  'audio/ogg':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/webm':'webm',
  'audio/flac':'flac','audio/x-flac':'flac'
};
const MUSIC_LIMIT=75*1024*1024;
const MUSIC_PREFIX='profile-music/';
function musicSafe(value,length=100){return String(value||'').trim().slice(0,length)}
function musicId(value){return /^[A-Za-z0-9_-]{12,100}$/.test(value||'')}
// Store only public provider URLs, never provider audio or private share tokens.
function musicProviderLink(raw){
 try{const u=new URL(String(raw||''));if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const parts=u.pathname.split('/').filter(Boolean);
 if(!['soundcloud.com','www.soundcloud.com','m.soundcloud.com'].includes(u.hostname)||parts.length!==2||!parts.every(x=>/^[a-zA-Z0-9_-]{1,200}$/.test(x))||u.searchParams.has('secret_token'))return null;
 return 'https://soundcloud.com/'+parts.join('/');
 }catch{return null}
}
function musicMetadata(entry){return {
  id:entry.id,title:entry.title,artist:entry.artist,public:entry.public===true,
  createdAt:entry.createdAt,updatedAt:entry.updatedAt,
  size:entry.size,contentType:entry.contentType,...(entry.kind==='link'?{kind:'link',provider:'SoundCloud',sourceUrl:entry.sourceUrl}: {})
}}
async function musicRoute(request,env){
  const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean);
  const root='/media/profile-music';
  if(request.method==='OPTIONS')return corsPreflight(request,env);
  const method=request.method,bucket=mediaBucket(env);
  if(['POST','PATCH','DELETE'].includes(method)&&!allowedOrigin(request,env))
    mediaFail('Origin not allowed.',403);
  // POST binary track. Authenticate with Firebase; never read provider cookies.
  if(method==='POST'&&url.pathname===root){
    const user=await mediaUser(request,env);
    const mime=String(request.headers.get('content-type')||'').split(';')[0].toLowerCase();
    if(mime==='application/json'){
      const raw=await request.text();if(raw.length>4096)mediaFail('Song details are too large.',413);
      let values;try{values=JSON.parse(raw)}catch{mediaFail('Invalid song details.')}
      const sourceUrl=musicProviderLink(values?.url);if(!sourceUrl)mediaFail('Choose a public SoundCloud track link.');
      const prefix=MUSIC_PREFIX+user.uid+'/',listed=await bucket.list({prefix,limit:100});
      const records=listed.objects.filter(o=>o.key.endsWith('.json'));
      for(const obj of records){const old=await bucket.get(obj.key);const existing=old?await old.json().catch(()=>null):null;if(existing?.kind==='link'&&existing.sourceUrl===sourceUrl)return json({ok:true,track:musicMetadata(existing)},200,request,env);}
      if(records.length>=12)mediaFail('Your profile can contain up to 12 songs.',413);
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sourceUrl)),id='link_'+Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32),createdAt=Date.now();
      const item={id,kind:'link',sourceUrl,title:musicSafe(values.title)||'SoundCloud track',artist:musicSafe(values.artist)||'SoundCloud',public:false,createdAt,updatedAt:createdAt,size:0,contentType:'application/json'};
      await bucket.put(prefix+id+'.json',JSON.stringify(item),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},customMetadata:{uid:user.uid,kind:'profile-music-metadata'}});
      return json({ok:true,track:musicMetadata(item)},200,request,env);
    }
    if(!MUSIC_TYPES[mime])mediaFail('Choose a supported MP3, M4A, AAC, OGG, WAV or WebM audio file.');
    const declared=Number(request.headers.get('content-length')||0);
    if(declared>MUSIC_LIMIT)mediaFail('Audio uploads must be under 75 MB.',413);
    const prefix=MUSIC_PREFIX+user.uid+'/',existing=await bucket.list({prefix,limit:100});
    if(existing.objects.filter(o=>o.key.endsWith('.json')).length>=12)
      mediaFail('Your profile can contain up to 12 songs.',413);
    const bytes=await request.arrayBuffer();
    if(!bytes.byteLength||bytes.byteLength>MUSIC_LIMIT)mediaFail('Audio must be between 1 byte and 75 MB.',413);
    const id=randomToken(16),name=id+'.'+MUSIC_TYPES[mime],createdAt=Date.now();
    const item={id,title:musicSafe(url.searchParams.get('title'))||'Untitled track',
      artist:musicSafe(url.searchParams.get('artist'))||'Unknown artist',public:false,
      createdAt,updatedAt:createdAt,size:bytes.byteLength,contentType:mime,file:name};
    await bucket.put(prefix+name,bytes,{
      httpMetadata:{contentType:mime,cacheControl:'private, no-store'},
      customMetadata:{uid:user.uid,kind:'profile-music',trackId:id}
    });
    try{
      await bucket.put(prefix+id+'.json',JSON.stringify(item),{
        httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},
        customMetadata:{uid:user.uid,kind:'profile-music-metadata'}
      });
    }catch(error){await bucket.delete(prefix+name);throw error;}
    return json({ok:true,track:musicMetadata(item)},200,request,env);
  }
  if(parts[0]!=='media'||parts[1]!=='profile-music')mediaFail('Not found.',404);
  const uid=String(parts[2]||'');
  if(!/^[A-Za-z0-9_-]{2,128}$/.test(uid))mediaFail('Invalid profile.',404);
  const privateView=uid==='me';
  let viewer=null;
  if(privateView||method==='PATCH'||method==='DELETE'||(method==='GET'&&request.headers.has('Authorization'))){
    viewer=await mediaUser(request,env);
  }
  const ownerId=privateView?viewer.uid:uid;
  const owner=!!viewer&&viewer.uid===ownerId;
  if(method==='GET'&&parts.length===3){
    const listed=await bucket.list({prefix:MUSIC_PREFIX+ownerId+'/',limit:100});
    const tracks=[];
    for(const object of listed.objects.filter(item=>item.key.endsWith('.json')).slice(0,25)){
      const doc=await bucket.get(object.key);
      const data=doc?await doc.json().catch(()=>null):null;
      if(data?.id&&musicId(data.id)&&(data.public===true||owner)){
        const track=musicMetadata(data);
        track.url=data.kind==='link'?data.sourceUrl:url.origin+root+'/'+ownerId+'/'+data.id;
        tracks.push(track);
      }
    }
    tracks.sort((a,b)=>b.createdAt-a.createdAt);
    return json({ok:true,uid:ownerId,owner,tracks},200,request,env);
  }
  const id=String(parts[3]||'');
  if(!musicId(id)||parts.length!==4)mediaFail('Track not found.',404);
  const metadataKey=MUSIC_PREFIX+ownerId+'/'+id+'.json';
  const record=await bucket.get(metadataKey);
  const entry=record?await record.json().catch(()=>null):null;
  if(!entry||entry.id!==id)mediaFail('Track not found.',404);
  if(method==='PATCH'){
    if(!owner)mediaFail('You can edit only your own music.',403);
    const raw=await request.text();
    if(raw.length>3000)mediaFail('Invalid song details.',413);
    let values={};try{values=JSON.parse(raw)}catch{mediaFail('Invalid song details.')}
    if(values.title!==undefined)entry.title=musicSafe(values.title)||'Untitled track';
    if(values.artist!==undefined)entry.artist=musicSafe(values.artist)||'Unknown artist';
    if(values.public!==undefined)entry.public=values.public===true;
    entry.updatedAt=Date.now();
    await bucket.put(metadataKey,JSON.stringify(entry),{
      httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'},
      customMetadata:{uid:ownerId,kind:'profile-music-metadata'}
    });
    return json({ok:true,track:musicMetadata(entry)},200,request,env);
  }
  if(method==='DELETE'){
    if(!owner)mediaFail('You can remove only your own music.',403);
    await bucket.delete(entry.kind==='link'?metadataKey:[MUSIC_PREFIX+ownerId+'/'+entry.file,metadataKey]);
    return json({ok:true},200,request,env);
  }
  if(method==='GET'){
    if(!entry.public&&!owner)mediaFail('Track not available.',404);
    if(entry.kind==='link')return json({ok:true,track:musicMetadata(entry)},200,request,env);
    const audioKey=MUSIC_PREFIX+ownerId+'/'+entry.file;
    const range=request.headers.get('Range');
    let rangeOpt;
    if(range&&/^bytes=\d+-\d*$/.test(range)){
      const [,start,end]=/^bytes=(\d+)-(\d*)$/.exec(range)||[];
      const offset=Number(start);
      const length=end?Number(end)-offset+1:undefined;
      if(Number.isSafeInteger(offset)&&offset<entry.size&&
         (length===undefined||(Number.isSafeInteger(length)&&length>0)))
        rangeOpt={offset,...(length?{length}: {})};
    }
    const object=await bucket.get(audioKey,rangeOpt?{range:rangeOpt}:{});
    if(!object)mediaFail('Track file not found.',404);
    const headers=new Headers({
      'Content-Type':entry.contentType,'Accept-Ranges':'bytes',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
    });
    const origin=request.headers.get('Origin');
    if(origin&&allowedOrigin(request,env)){
      headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');
    }
    if(rangeOpt){
      const end=Math.min(entry.size-1,rangeOpt.offset+(rangeOpt.length||entry.size)-1);
      headers.set('Content-Range','bytes '+rangeOpt.offset+'-'+end+'/'+entry.size);
      headers.set('Content-Length',String(end-rangeOpt.offset+1));
    }else headers.set('Content-Length',String(entry.size));
    return new Response(object.body,{status:rangeOpt?206:200,headers});
  }
  mediaFail('Unsupported action.',405);
}

async function mediaRoute(request, env) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return corsPreflight(request, env);
  if (url.pathname === '/media/link-preview' && request.method === 'POST') return mediaLinkPreview(request, env);
  if(url.pathname.startsWith('/media/profile-music'))return musicRoute(request,env);
  const segment = mediaSegment(url.pathname);
  /* Lets the site confirm the binding is wired without signing anyone in. */
  if (url.pathname === '/media/health' && request.method === 'GET') {
    return json({
      ok: true,
      service: 'BIGLWA account media',
      bucket: 'wallpaper-bucket',
      configured: mediaBucketReady(env),
      /* Instagram rejects the connection when this does not match the app dashboard
         character for character, and that error surfaces only after the member has
         already clicked connect, so report the exact expected value here. */
      instagramRedirectUri: safeRedirectUri(env),
      methods: [
        'POST /media/wallpaper', 'GET /media/wallpaper/<uid>/<file>', 'DELETE /media/wallpaper/<uid>/<file>',
        'POST /media/profile-photo', 'GET /media/profile-photo/<uid>/<file>', 'DELETE /media/profile-photo/<uid>/<file>',
        'POST /media/profile-music', 'GET /media/profile-music/<uid>', 'PATCH /media/profile-music/<uid>/<trackId>', 'POST /media/feed-image-variant?original=<name>', 'GET /media/feed-image-variant/<uid>/<file>', 'POST /media/feed-image', 'GET /media/feed-image/<uid>/<file>', 'DELETE /media/feed-image/<uid>/<file>', 'POST /media/orbit-import (Instagram or Pinterest)', 'GET /media/orbit/<uid>/<file>'
      ]
    }, 200, request, env);
  }
  if (url.pathname === '/media/orbit-import' && request.method === 'POST') return orbitMediaImport(request, env);
  if(request.method==='POST'&&url.pathname.replace(/\/$/,'')==='/media/feed-image-variant')
    return mediaFeedImageVariantUpload(request,env,url);
  if(segment==='feed-image-variant'&&request.method==='DELETE')
    return json({error:'Delete the parent Feed image to remove its thumbnail.'},405,request,env);

  if (request.method === 'POST' && url.pathname.replace(/\/$/, '') === '/media/' + segment) {
    return mediaUpload(request, env, url, segment);
  }
  if (request.method === 'GET' && segment) return mediaServe(request, env, mediaKeyParts(url.pathname), segment);
  if (request.method === 'DELETE' && segment) return mediaDelete(request, env, mediaKeyParts(url.pathname));
  return json({ error: 'Not found' }, 404, request, env);
}


async function orbitMediaImport(request, env) {
  // Account identity comes solely from Firebase. A Pinterest grant failure
  // must not be reported as a failed BIG LWA login.
  const user = await mediaUser(request, env);
  const declaredProvider = String(request.headers.get('X-Orbit-Provider') || '').trim().toLowerCase();
  if (declaredProvider && !['pinterest', 'instagram'].includes(declaredProvider))
    mediaFail('Unrecognized Orbit source.', 400);
  const pinterestSessionId = String(request.headers.get('X-Pinterest-Session') || '').trim();
  const isPinterest = declaredProvider === 'pinterest' || (!declaredProvider && !!pinterestSessionId);
  const provider = isPinterest ? 'Pinterest' : 'Instagram';
  let orbitSessionId = isPinterest ? pinterestSessionId : String(request.headers.get('X-Instagram-Session') || '').trim();
  // Pinterest's UID-bound account session is authoritative, including when the
  // browser has lost its optional local cache. Never fall back to Instagram.
  if (isPinterest) {
    const linkedId = await env.OAUTH_SESSIONS.get('pn:firebase:' + user.uid);
    if (linkedId) orbitSessionId = linkedId;
    else if (!orbitSessionId) mediaFail('Reconnect Pinterest in Orbit. Your BIG LWA login is still active.', 401);
  }
  if (!orbitSessionId) mediaFail('Reconnect ' + provider + ' in Orbit. Your BIG LWA login is still active.', 401);
  let session = await env.OAUTH_SESSIONS.get((isPinterest ? 'pn:session:' : 'session:') + orbitSessionId, 'json');
  if (session?.firebaseUid && session.firebaseUid !== user.uid)
    mediaFail('The ' + provider + ' connection belongs to a different BIG LWA account.', 403);
  if (!session || !session.firebaseUid)
    mediaFail('Reconnect ' + provider + ' in Orbit. Your BIG LWA login is still active.', 401);
  if (isPinterest) {
    // Match the existing Pinterest profile/boards auto-refresh behavior on
    // the R2 media-import endpoint, too.
    if (session.expiresAt < Date.now() + 60000) {
      if (!session.refresh_token || (session.refreshExpiresAt && session.refreshExpiresAt <= Date.now()))
        mediaFail('Pinterest authorization expired. Reconnect Pinterest only; BIG LWA is still signed in.', 401);
      let fresh;
      try { fresh = await pnToken(env, { grant_type: 'refresh_token', refresh_token: session.refresh_token }); }
      catch { mediaFail('Pinterest refresh failed. Reconnect Pinterest in Orbit; your BIG LWA login is unchanged.', 401); }
      if (!fresh.refresh_token) fresh.refresh_token = session.refresh_token;
      session = await pnSave(env, orbitSessionId, fresh, session);
    }
    if (!session.access_token)
      mediaFail('Reconnect Pinterest in Orbit. Your BIG LWA login is still active.', 401);
  } else if (!session.accessToken || session.expiresAt < Date.now()) {
    mediaFail('Instagram authorization expired. Reconnect Instagram in Orbit; your BIG LWA login is unchanged.', 401);
  }

  const body = await request.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return json({ ok: true, imported: [], failed: [] }, 200, request, env);
  if (items.length > 300) mediaFail('That Orbit import is too large. Refresh Orbit and try again.', 413);

  const imported = [];
  const failed = [];
  for (const item of items) {
    const sourcePostId = String(item.sourcePostId || '').trim();
    const index = Number.isFinite(Number(item.index)) ? Number(item.index) : 0;
    const rawUrl = String(item.url || '').trim();
    const mediaType = String(item.mediaType || 'IMAGE').toUpperCase();
    if (!sourcePostId || !rawUrl) {
      failed.push({ sourcePostId, index, error: 'Missing Orbit media URL.' });
      continue;
    }

    let target;
    try { target = new URL(rawUrl); }
    catch { failed.push({ sourcePostId, index, error: provider + ' returned an invalid media URL.' }); continue; }

    if (target.protocol !== 'https:' || !(isPinterest ? isPinterestMediaHost(target.hostname) : isInstagramMediaHost(target.hostname))) {
      failed.push({ sourcePostId, index, error: provider + ' returned an unsupported media host.' });
      continue;
    }

    let response;
    try {
      response = await fetch(target.toString(), {
        redirect: isPinterest ? 'manual' : 'follow',
        headers: { 'User-Agent': 'BIGLWA-Orbit-Media/1.0' }
      });
      // Pinterest CDN only: never follow arbitrary redirects or send tokens to URLs.
      if (!isPinterest && !response.ok) {
        target.searchParams.set('access_token', session.accessToken);
        response = await fetch(target.toString(), {
          redirect: 'follow',
          headers: { 'User-Agent': 'BIGLWA-Orbit-Media/1.0' }
        });
      }
    } catch {
      failed.push({ sourcePostId, index, error: provider + ' image could not be retrieved.' });
      continue;
    }
    let finalUrl = '';
    try { finalUrl = new URL(response.url || target.toString()); } catch {
      finalUrl = null;
    }
    if (!response.ok || !finalUrl || !(isPinterest ? isPinterestMediaHost(finalUrl.hostname) : isInstagramMediaHost(finalUrl.hostname))) {
      failed.push({ sourcePostId, index, error: provider + ' would not provide this media file.' });
      continue;
    }

    const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!MEDIA_IMAGE_TYPES.includes(contentType) && (isPinterest || !MEDIA_VIDEO_TYPES.includes(contentType))) {
      failed.push({ sourcePostId, index, error: provider + ' returned an unsupported media type.' });
      continue;
    }

    const limit = MEDIA_VIDEO_TYPES.includes(contentType) ? MEDIA_MAX_VIDEO : MEDIA_MAX_IMAGE;
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared && declared > limit) {
      failed.push({ sourcePostId, index, error: 'This Orbit media file is too large for BIGLWA storage.' });
      continue;
    }

    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > limit) {
      failed.push({ sourcePostId, index, error: 'This Orbit media file could not be stored.' });
      continue;
    }

    const ext = MEDIA_EXTENSIONS[contentType] || (mediaType === 'VIDEO' ? 'mp4' : 'jpg');
    const fingerprint = await sha256Hex(provider.toLowerCase() + ':' + sourcePostId + ':' + index);
    const name = fingerprint.slice(0, 40) + '.' + ext;
    const key = MEDIA_FOLDERS.orbit + '/' + user.uid + '/' + name;
    await mediaBucket(env).put(key, bytes, {
      httpMetadata: { contentType, cacheControl: 'public, max-age=31536000, immutable' },
      customMetadata: {
        uid: user.uid,
        source: provider.toLowerCase(),
        sourcePostId,
        index: String(index),
        mediaType,
        originalUrl: rawUrl.slice(0, 1000)
      }
    });
    imported.push({
      sourcePostId,
      index,
      mediaType,
      contentType,
      key: user.uid + '/' + name,
      url: new URL('/media/orbit/' + encodeURIComponent(user.uid) + '/' + encodeURIComponent(name), request.url).toString()
    });
  }

  if (failed.length && !imported.length) {
    mediaFail('BIGLWA could not copy the ' + provider + ' images. Try again or reconnect Orbit.', 502);
  }
  return json({ ok: true, imported, failed }, 200, request, env);
}

function isPinterestMediaHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === 'i.pinimg.com' || (host.endsWith('.pinimg.com') && host.length > '.pinimg.com'.length);
}
function isInstagramMediaHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === 'instagram.com' || host.endsWith('.instagram.com')
    || host === 'cdninstagram.com' || host.endsWith('.cdninstagram.com')
    || host === 'fbcdn.net' || host.endsWith('.fbcdn.net')
    || host === 'fbsbx.com' || host.endsWith('.fbsbx.com')
    || host === 'facebook.com' || host.endsWith('.facebook.com');
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function mediaUpload(request, env, url, segment = 'wallpaper') {
  const user = await mediaUser(request, env);
  const bucket = mediaBucket(env);
  const contentType = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  /* The wallpaper is the only media that can be video and the only kind that waits for review. */
  const photo = segment !== 'wallpaper';
  const kind = !photo && url.searchParams.get('kind') === 'video' ? 'video' : 'image';
  const allowed = kind === 'video' ? MEDIA_VIDEO_TYPES : MEDIA_IMAGE_TYPES;
  if (!allowed.includes(contentType)) mediaFail('Choose a JPG, PNG, WebP, GIF, MP4, WebM, or MOV file.');
  const declared = Number(request.headers.get('Content-Length') || 0);
  const limit = photo ? MEDIA_MAX_PHOTO : kind === 'video' ? MEDIA_MAX_VIDEO : MEDIA_MAX_IMAGE;
  if (declared && declared > limit) mediaFail('That file is larger than the ' + Math.round(limit / 1024 / 1024) + ' MB limit for ' + (photo ? (segment === 'feed-image' ? 'feed images' : 'profile photos') : kind + 's') + '.', 413);
  const state = photo ? 'approved' : url.searchParams.get('state') === 'approved' ? 'approved' : 'pending';
  const body = await request.arrayBuffer();
  if (!body.byteLength) mediaFail('That file was empty.', 400);
  if (body.byteLength > limit) mediaFail('That file is larger than the ' + Math.round(limit / 1024 / 1024) + ' MB limit for ' + (photo ? (segment === 'feed-image' ? 'feed images' : 'profile photos') : kind + 's') + '.', 413);
  const createdAt = Date.now();
  const name = createdAt + '-' + randomToken(16) + '.' + MEDIA_EXTENSIONS[contentType];
  const key = MEDIA_FOLDERS[segment] + '/' + user.uid + '/' + name;
  await bucket.put(key, body, {
    httpMetadata: { contentType, cacheControl: (photo ? 'public, ' : 'private, ') + 'max-age=31536000, immutable' },
    customMetadata: { uid: user.uid, kind, state, name: String(url.searchParams.get('name') || '').slice(0, 120), createdAt: String(createdAt) }
  });
  if(state==='approved'&&['profile-photo','wallpaper'].includes(segment)){
    const {updateMediaState}=await import('./profile-media-state.js');
    await updateMediaState(bucket,user.uid,segment==='profile-photo'?{profilePhotoUrl:url.origin+'/media/profile-photo/'+user.uid+'/'+name,profilePhotoPosition:{x:50,y:50}}:{wallpaperMedia:{url:url.origin+'/media/wallpaper/'+user.uid+'/'+name,kind,state:'approved'}});
  }
  return json({
    ok: true,
    key: user.uid + '/' + name,
    kind, state, contentType, size: body.byteLength, createdAt,
    url: url.origin + '/media/' + segment + '/' + user.uid + '/' + name
  }, 200, request, env);
}

/* Optional owner-authorized, small WebP preview. An original is always
   retained unchanged. Private wallpapers/profile photos are NOT accepted here.
   No cross-account hash lookups, public indexes or external URL fetching. */
async function mediaFeedImageVariantUpload(request,env,url){
  const user=await mediaUser(request,env);
  const sourceName=String(url.searchParams.get('original')||'');
  if(!validOriginalName(sourceName))mediaFail('Invalid original Feed image name.',400);
  const bucket=mediaBucket(env);
  const parent=await bucket.head(originalKey(user.uid,sourceName));
  if(!verifyParent(parent,user.uid))mediaFail('Only your original Feed image can receive a preview.',403);
  const contentType=String(request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  if(contentType!==PREVIEW_MIME)mediaFail('Choose a WebP thumbnail.',415);
  const declared=Number(request.headers.get('Content-Length')||0);
  if(declared>PREVIEW_BYTES_MAX)mediaFail('Thumbnail exceeds 512 KB.',413);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength<16||bytes.byteLength>PREVIEW_BYTES_MAX)mediaFail('Invalid thumbnail size.',413);
  if(!looksLikeWebp(bytes))mediaFail('The thumbnail is not a WebP image.',415);
  const key=derivativeKey(user.uid,sourceName);
  await bucket.put(key,bytes,{
    httpMetadata:{contentType:PREVIEW_MIME,cacheControl:'public, max-age=31536000, immutable'},
    customMetadata:{uid:user.uid,kind:'feed-preview',original:sourceName,width:String(PREVIEW_WIDTH)}
  });
  return json({ok:true,key:user.uid+'/'+sourceName+'.w'+PREVIEW_WIDTH+'.webp',
    url:url.origin+'/media/feed-image-variant/'+user.uid+'/'+sourceName+'.w'+PREVIEW_WIDTH+'.webp',
    contentType:PREVIEW_MIME,width:PREVIEW_WIDTH,size:bytes.byteLength},200,request,env);
}

async function mediaServe(request, env, { key }, segment) {
  const bucket = mediaBucket(env);
  const object = await bucket.get(key);
  if (!object) return json({ error: 'Media not found' }, 404, request, env);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  /* A feed image belongs to a public post, so a shared cache is welcome to keep it. A
     wallpaper and a profile photo are read through a signed-in session instead, and are
     left out of shared caches. The key holds a random token either way, so a cached copy
     cannot be guessed at. */
  headers.set('Cache-Control', ((segment === 'feed-image' || segment === 'feed-image-variant') ? 'public, ' : 'private, ') + 'max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('ETag', object.httpEtag);
  const range = request.headers.get('Range');
  if (range && /^bytes=/.test(range) && typeof object.range === 'function') {
    const parsed = object.range(range);
    if (parsed) {
      headers.set('Content-Range', parsed.range);
      headers.set('Content-Length', String(object.size));
      return new Response(parsed.body, { status: 206, headers });
    }
  }
  headers.set('Content-Length', String(object.size));
  return new Response(object.body, { status: 200, headers });
}

async function mediaDelete(request, env, { uid, key, name }) {
  const user = await mediaUser(request, env);
  if (user.uid !== uid) mediaFail('You can only remove your own media.', 403);
  const bucket = mediaBucket(env);
  await bucket.delete(key);
  // Owner requested deletion of the authentic Feed image; remove its
  // derived thumbnail as well, never leave a publicly cacheable orphan.
  if(key.startsWith('feed-images/')&&validOriginalName(name)){
    await bucket.delete(derivativeKey(user.uid,name));
  }
  return json({ ok: true, key }, 200, request, env);
}


/* BIG LWA additional Orbit OAuth — X, Tumblr, Snapchat Login Kit, Threads.
 * Read-only profile authorization. Firebase session identifies the owner before
 * authorization; all tokens remain server-side in OAUTH_SESSIONS KV.
 * Callback is https://api.biglwa.com/{provider}/callback.
 */
const PROVIDERS={
 discord:{id:'DISCORD_CLIENT_ID',secret:'DISCORD_CLIENT_SECRET',authorize:'https://discord.com/oauth2/authorize',token:'https://discord.com/api/v10/oauth2/token',scope:'identify'},
 deviantart:{id:'DEVIANTART_CLIENT_ID',secret:'DEVIANTART_CLIENT_SECRET',authorize:'https://www.deviantart.com/oauth2/authorize',token:'https://www.deviantart.com/oauth2/token',scope:'basic'},
 twitch:{id:'TWITCH_CLIENT_ID',secret:'TWITCH_CLIENT_SECRET',authorize:'https://id.twitch.tv/oauth2/authorize',token:'https://id.twitch.tv/oauth2/token',scope:''},
 x:{id:'X_CLIENT_ID',secret:'X_CLIENT_SECRET',authorize:'https://x.com/i/oauth2/authorize',
    token:'https://api.x.com/2/oauth2/token',scope:'users.read tweet.read offline.access'},
 tumblr:{id:'TUMBLR_CONSUMER_KEY',secret:'TUMBLR_CONSUMER_SECRET',authorize:'https://www.tumblr.com/oauth2/authorize',
    token:'https://api.tumblr.com/v2/oauth2/token',scope:'basic offline_access'},
 threads:{id:'THREADS_APP_ID',secret:'THREADS_APP_SECRET',authorize:'https://www.threads.com/oauth/authorize',
    token:'https://graph.threads.net/oauth/access_token',scope:'threads_basic'},
 snapchat:{id:'SNAPCHAT_CLIENT_ID',secret:'SNAPCHAT_CLIENT_SECRET',authorize:'https://accounts.snapchat.com/accounts/oauth2/auth',
    token:'https://accounts.snapchat.com/accounts/oauth2/token',
    scope:'https://auth.snapchat.com/oauth2/api/user.external_id https://auth.snapchat.com/oauth2/api/user.display_name https://auth.snapchat.com/oauth2/api/user.bitmoji.avatar'}
};
const WORKER_ORIGIN='https://api.biglwa.com';
// Return directly to BIG LWA's canonical Studio entry point. The legacy /studio
// stub may strip query parameters, including the X callback result.
const FINISH_URL='https://biglwa.com/?route=studio&view=orbit';
const SAFE_SITE=new Set(['https://biglwa.com','https://www.biglwa.com']);

function oaReply(body,status=200,request){
 const origin=request.headers.get('Origin')||'';
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
 if(SAFE_SITE.has(origin)){
   headers['Access-Control-Allow-Origin']=origin;
   headers['Access-Control-Allow-Methods']='GET, POST, DELETE, OPTIONS';
   headers['Access-Control-Allow-Headers']='Authorization,Content-Type';
 }
 return new Response(JSON.stringify(body),{status,headers});
}
function oaError(message,status=400){const err=new Error(message);err.publicMessage=message;err.status=status;throw err}
function oaB64url(bytes){
 let str='';for(const b of bytes)str+=String.fromCharCode(b);
 return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function oaRandom(len=32){return oaB64url(crypto.getRandomValues(new Uint8Array(len)))}
async function oaChallenge(text){
 return oaB64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
}
function oaCallback(provider,env){
 const host=String((provider==='x'?env.NEW_ORBIT_CALLBACK_ORIGIN:null)||WORKER_ORIGIN).trim();
 if(!/^https:\/\/(?:api\.biglwa\.com|biglwa-instagram-api\.leianmulatre-284\.workers\.dev)$/.test(host))
   oaError('Orbit callback origin must be a trusted BIG LWA Worker hostname.',500);
 return host+'/'+provider+'/callback';
}
function oaRedirect(provider,status,error){
 const uri=new URL(FINISH_URL);
 uri.searchParams.set('orbit_provider',provider);
 uri.searchParams.set('orbit_status',status);
 if(error)uri.searchParams.set('orbit_error',String(error).slice(0,180));
 return new Response(null,{status:302,headers:{
  Location:uri.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff'
 }});
}
function oaConfigured(env,provider){
 const c=PROVIDERS[provider];
 return [c.id,c.secret,'OAUTH_SESSIONS'].filter(key=>!env[key]);
}
// Classify X errors without reflecting raw error descriptions or secrets.
function oaXFailure(code,status=400,step='authorize'){
 const reason=String(code||'').toLowerCase();
 const hint=reason.includes('invalid_client')?'invalid_client: verify OAuth 2.0 Client ID, Client Secret and Web App type':
  reason.includes('redirect')?'redirect_uri_mismatch: register https://api.biglwa.com/x/callback exactly':
  reason.includes('invalid_scope')?'invalid_scope: check users.read, tweet.read, offline.access':
  reason.includes('invalid_grant')?'invalid_grant: code expired, reused, or PKCE verifier mismatch':
  reason.includes('access_denied')?'access_denied: member declined X access':
  reason.includes('unauthorized_client')?'unauthorized_client: check X OAuth 2.0 app settings':
  status===429?'rate_limited: retry after X rate limit':
  status===402?'api_access: check X API tier or available credits':
  status===401?'unauthorized: check X app credentials or token validity':
  'provider_error: check X OAuth app settings and API access';
 return 'X '+step+' failed (HTTP '+status+'): '+hint;
}
async function oaExchange(provider,code,verifier,env,callback){
 const c=PROVIDERS[provider],form=new URLSearchParams({
  grant_type:'authorization_code',code,redirect_uri:callback
 });
 // X's confidential-client flow authenticates with HTTP Basic, not a
 // duplicate client_id form credential. Public clients use client_id.
 if(provider!=='x')form.set('client_id',String(env[c.id]));
 const headers={'Content-Type':'application/x-www-form-urlencoded'};
 if(provider==='x'){
  form.set('code_verifier',verifier);
  headers.Authorization='Basic '+btoa(env[c.id]+':'+env[c.secret]);
 }else if(provider==='tumblr'||provider==='threads'||provider==='twitch'||provider==='discord'){
  form.set('client_secret',env[c.secret]);
 }else{
  form.set('client_secret',env[c.secret]);
  form.set('code_verifier',verifier);
 }
 const resp=await fetch(c.token,{method:'POST',headers,body:form});
 const result=await resp.json().catch(()=>({}));
 if(!resp.ok||!result.access_token){
  const code=String(result.error||result.errors?.[0]?.code||result.title||'authorization_error');
  if(provider==='x')oaError(oaXFailure(code,resp.status,'token exchange'),502);
  oaError(provider+' OAuth token request failed (HTTP '+resp.status+', '+code.replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,45)+'). Check registered callback and app credentials.',502);
 }
 if(provider==='threads'){
  const uri=new URL('https://graph.threads.net/access_token');
  uri.searchParams.set('grant_type','th_exchange_token');
  uri.searchParams.set('client_secret',String(env[c.secret]));
  const response=await fetch(uri,{headers:{Authorization:'Bearer '+result.access_token},redirect:'error'});
  const longLived=await response.json().catch(()=>({}));
  if(!response.ok||!longLived.access_token||!(Number(longLived.expires_in)>0))
   oaError('Threads could not extend your session. Try connecting again.',502);
  return longLived;
 }
 return result;
}
// Refresh server-side OAuth access without asking the member to connect again.
async function oaRefreshSaved(provider,saved,env,key){
 if(provider==='threads'){
  const remaining=Number(saved?.expiresAt)-Date.now();
  if(!saved?.accessToken||!(remaining>0&&remaining<7*86400000))return saved;
  try{
   const response=await fetch('https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token',{
    headers:{Authorization:'Bearer '+saved.accessToken},redirect:'error'
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.access_token||!(Number(result.expires_in)>0))return saved;
   const next={...saved,accessToken:result.access_token,expiresAt:Date.now()+Number(result.expires_in)*1000};
   await env.OAUTH_SESSIONS.put(key,JSON.stringify(next),{expirationTtl:7776000});
   return next;
  }catch{return saved}
 }
 if(!saved||!['x','tumblr','twitch','discord','deviantart'].includes(provider)||!saved.refreshToken||
    !saved.expiresAt||saved.expiresAt>Date.now()+60000)return saved;
 const conf=PROVIDERS[provider],form=new URLSearchParams({
  grant_type:'refresh_token',refresh_token:saved.refreshToken
 });
 if(provider!=='x')form.set('client_id',String(env[conf.id]));
 const headers={'Content-Type':'application/x-www-form-urlencoded'};
 if(provider==='x')headers.Authorization='Basic '+btoa(env[conf.id]+':'+env[conf.secret]);
 else form.set('client_secret',String(env[conf.secret]));
 try{
  const response=await fetch(conf.token,{method:'POST',headers,body:form});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.access_token)return saved;
  const next={...saved,accessToken:result.access_token,
   refreshToken:result.refresh_token||saved.refreshToken,
   expiresAt:Date.now()+Math.max(60,Number(result.expires_in)||2520)*1000};
  await env.OAUTH_SESSIONS.put(key,JSON.stringify(next),{expirationTtl:7776000});
  return next;
 }catch{return saved}
}
function oaPhoto(url){
 try{const parsed=new URL(String(url||''));return parsed.protocol==='https:'?parsed.href:''}catch{return ''}
}
async function oaProfile(provider,token,env){
 const headers={Authorization:'Bearer '+token,'Accept':'application/json',
  'User-Agent':'BIGLWA/1.0 (+https://biglwa.com; Tumblr OAuth integration)'};
 let endpoint,options={headers};
 if(provider==='discord'){
  endpoint='https://discord.com/api/v10/users/@me';
 }else if(provider==='deviantart'){
  endpoint='https://www.deviantart.com/api/v1/oauth2/user/whoami';
 }else if(provider==='twitch'){
  endpoint='https://api.twitch.tv/helix/users';
  headers['Client-Id']=String(env.TWITCH_CLIENT_ID);
 }else if(provider==='x'){
  endpoint='https://api.x.com/2/users/me?user.fields=name,username,profile_image_url,public_metrics';
 }else if(provider==='tumblr'){
  endpoint='https://api.tumblr.com/v2/user/info';
 }else if(provider==='threads'){
  endpoint='https://graph.threads.net/me?fields=id,username,threads_profile_picture_url';
 }else{
  endpoint='https://kit.snapchat.com/v1/me';
  options={method:'POST',headers:{...headers,'Content-Type':'application/json'},
   body:JSON.stringify({query:'query { me { externalId displayName bitmoji { avatar } } }'})};
 }
 const resp=await fetch(endpoint,options);
 const data=await resp.json().catch(()=>({}));
 if(!resp.ok){
  if(provider==='x'){
   const error=String(data.title||data.error||data.errors?.[0]?.type||data.errors?.[0]?.code||'profile_error');
   oaError(oaXFailure(error,resp.status,'profile lookup'),502);
  }
  oaError(provider+' authorized, but its profile API could not be read. Confirm the app has the requested permissions.',502);
 }
 if(provider==='discord'){
   const id=String(data.id||''),username=String(data.username||'');
   if(!/^\d{15,25}$/.test(id)||!username)oaError('Discord did not return an authorized identity.',502);
   const avatar=/^[a-z0-9_]+$/i.test(String(data.avatar||''))?'https://cdn.discordapp.com/avatars/'+id+'/'+data.avatar+'.png':'';
   return {id:'discord',sourceUserId:id,name:String(data.global_name||username).slice(0,100),username:username.slice(0,80),avatarUrl:avatar,link:''};
 }
 if(provider==='deviantart'){
   const id=String(data.userid||''),username=String(data.username||'');
   if(!id||!/^[a-z0-9-]{1,50}$/i.test(username))oaError('DeviantArt did not return an authorized artist.',502);
   return {id:'deviantart',sourceUserId:id,name:username,username,avatarUrl:oaPhoto(data.usericon),link:'https://www.deviantart.com/'+encodeURIComponent(username)};
 }
 if(provider==='twitch'){
   const u=data.data?.[0]||{},username=String(u.login||'').toLowerCase();
   if(!/^\d+$/.test(String(u.id||''))||!/^[a-z0-9_]{2,25}$/.test(username))oaError('Twitch did not return an authorized profile.',502);
   let followers=null;
   try{const response=await fetch('https://api.twitch.tv/helix/channels/followers?'+new URLSearchParams({broadcaster_id:String(u.id),first:'1'}),{headers,redirect:'error',signal:AbortSignal.timeout(5000)});
    if(response.ok){const count=(await response.json()).total;if(Number.isSafeInteger(count)&&count>=0)followers=count}
   }catch{}
   return {id:'twitch',sourceUserId:String(u.id),name:String(u.display_name||username).slice(0,100),username,avatarUrl:oaPhoto(u.profile_image_url),link:'https://www.twitch.tv/'+username,followers};
 }
 if(provider==='threads'){
   const username=String(data.username||'');
   if(!data.id||!/^[a-z0-9._]{1,30}$/i.test(username))oaError('Threads did not return an authorized profile.',502);
   return {id:'threads',sourceUserId:String(data.id),name:username,username,
    avatarUrl:oaPhoto(data.threads_profile_picture_url),link:'https://www.threads.com/@'+username};
 }
 if(provider==='x'){
   const u=data.data||{};
   if(!u.id||!u.username)oaError('X did not return an authorized profile.',502);
   return {id:'x',sourceUserId:String(u.id),name:String(u.name||u.username).slice(0,100),
    username:String(u.username).slice(0,80),avatarUrl:oaPhoto(u.profile_image_url),
    followers:u.public_metrics?.followers_count!=null&&Number.isSafeInteger(Number(u.public_metrics.followers_count))&&Number(u.public_metrics.followers_count)>=0?Number(u.public_metrics.followers_count):null,
    link:'https://x.com/'+encodeURIComponent(u.username)};
 }
 if(provider==='tumblr'){
   const u=data.response?.user||{};
   if(!u.name)oaError('Tumblr did not return an authorized account.',502);
   // Tumblr account names and blog names can differ. Orbit should display
   // the *primary blog* and link its canonical public profile, not the
   // account identifier or a custom domain that the profile mirror rejects.
   const accountName=String(u.name).slice(0,80);
   const sourceBlogs=Array.isArray(u.blogs)?u.blogs:[];
   const blogs=sourceBlogs.filter(b=>/^[A-Za-z0-9-]{1,80}$/.test(String(b?.name||'')))
     .slice(0,30).map(b=>({
       name:String(b.name),title:String(b.title||b.name).slice(0,100),
       primary:!!b.primary,link:'https://www.tumblr.com/'+encodeURIComponent(b.name)
     }));
   const primary=blogs.find(b=>b.primary)||blogs[0];
   const blogName=primary?.name||accountName;
   const original=sourceBlogs.find(b=>b?.name===blogName)||{};
   return {id:'tumblr',sourceUserId:accountName,sourceBlogName:blogName,
     username:blogName,name:String(primary?.title||blogName).slice(0,100),
     avatarUrl:oaPhoto(original.avatar_url),link:'https://www.tumblr.com/'+encodeURIComponent(blogName),
     followers:original.followers!=null&&Number.isSafeInteger(Number(original.followers))&&Number(original.followers)>=0?Number(original.followers):null,
     likes:u.likes!=null&&Number.isSafeInteger(Number(u.likes))&&Number(u.likes)>=0?Number(u.likes):null,
     blogCount:blogs.length,blogs};
 }
 const me=data.data?.me||data.data?.user||data.me||{};
 if(!me.externalId)oaError('Snapchat did not provide the requested Login Kit account identity.',502);
 const avatar=me.bitmoji?.avatar||me.bitmoji?.selfie||me.bitmojiAvatar||'';
 // Some Snapchat accounts are allowed to expose a public profileLink.
 // This is an OPTIONAL second request: restricted GraphQL fields must never
 // make a valid Login Kit identity fail or masquerade displayName as username.
 let publicLink='',publicHandle='';
 try{
  const optional=await fetch('https://kit.snapchat.com/v1/me',{
   method:'POST',headers:{...headers,'Content-Type':'application/json'},
   body:JSON.stringify({query:'query { me { profileLink } }'})
  });
  if(optional.ok){
   const payload=await optional.json().catch(()=>({}));
   const uri=new URL(String(payload.data?.me?.profileLink||''));
   const host=uri.hostname.toLowerCase().replace(/^www\./,'');
   const match=uri.pathname.match(/^\/(?:add\/@?|@)([A-Za-z0-9._]{2,40})\/?$/);
   if(uri.protocol==='https:'&&['snapchat.com','story.snapchat.com'].includes(host)&&match){
    publicHandle=match[1];publicLink='https://www.snapchat.com/add/'+publicHandle;
   }
  }
 }catch{} // Ordinary accounts may not have profileLink access.
 return {id:'snapchat',sourceUserId:String(me.externalId),name:String(me.displayName||'Snapchat account').slice(0,100),
  username:publicHandle,avatarUrl:oaPhoto(avatar),link:publicLink};
}
 
// Read-only import preview: API tokens stay in the Worker KV store.
// No imported text is published until the member selects it inside Sqwibz.
async function oaTextImports(provider,saved,env){
 if(!saved?.accessToken)oaError('Connect this account in Orbit before importing.',401);
 if(!saved.expiresAt||saved.expiresAt<=Date.now())
   oaError('This Orbit authorization expired. Reconnect the account.',401);
 if(!['x','tumblr'].includes(provider))
   oaError('This provider does not offer Sqwibz text imports.',422);
 const headers={Authorization:'Bearer '+saved.accessToken,Accept:'application/json',
  'User-Agent':'BIGLWA/1.0 (+https://biglwa.com; Tumblr OAuth integration)'};
 let uri;
 if(provider==='x'){
   if(saved.scopes&&!String(saved.scopes).split(/\s+/).includes('tweet.read'))
    oaError('X is connected for profile-only diagnostics. Reconnect with full X permissions to import posts.',403);
   const id=String(saved.profile?.sourceUserId||'');
   if(!/^\d{1,28}$/.test(id))oaError('X account identifier is missing. Reconnect X.',422);
   uri=new URL('https://api.x.com/2/users/'+id+'/tweets');
   uri.searchParams.set('max_results','30');
   uri.searchParams.set('exclude','retweets');
   uri.searchParams.set('tweet.fields','created_at');
 }else{
   const raw=String(saved.profile?.sourceBlogName||saved.profile?.username||'').trim();
   if(!/^[a-zA-Z0-9-]{1,80}$/.test(raw))oaError('Tumblr blog name missing. Reconnect Tumblr.',422);
   uri=new URL('https://api.tumblr.com/v2/blog/'+encodeURIComponent(raw)+'.tumblr.com/posts');
   uri.searchParams.set('limit','20');uri.searchParams.set('npf','true');
   // Tumblr documents API-key authorization for blog posts; keep key server-side.
   if(env.TUMBLR_CONSUMER_KEY)uri.searchParams.set('api_key',String(env.TUMBLR_CONSUMER_KEY));
 }
 const response=await fetch(uri.toString(),{headers});
 if(!response.ok){
   if(response.status===401||response.status===403)oaError(
     provider+' denied reading posts. Check your app authorization or API access.',response.status);
   if(response.status===402||response.status===429)oaError(
     provider+' API access or usage limit prevented imports.',response.status);
   oaError(provider+' posts are unavailable ('+response.status+').',502);
 }
 const data=await response.json().catch(()=>({}));
 const clean=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|quot|#39);/g,' ').replace(/\s+/g,' ').trim().slice(0,1200);
 let items=[];
 if(provider==='x'){
   items=(Array.isArray(data.data)?data.data:[]).filter(x=>(x?.id_string||x?.id)&&x?.text).map(x=>({
     id:String(x.id),provider,text:clean(x.text),createdAt:x.created_at||'',
     url:'https://x.com/'+encodeURIComponent(saved.profile?.username||'i')+'/status/'+encodeURIComponent(String(x.id))
   }));
 }else{
   items=(Array.isArray(data.response?.posts)?data.response.posts:[]).filter(x=>x?.id&&['text','quote','blocks'].includes(x.type)).map(x=>{
     const blocks=Array.isArray(x.content)?x.content.filter(b=>b?.type==='text').map(b=>b.text):[];
     const isText=blocks.length>0||x.type==='text'||x.type==='quote';
     if(!isText)return null;
     const text=clean(blocks.join('\n')||[x.title,x.text,x.body,x.quote,x.source].filter(Boolean).join(' '));
     if(!text)return null;
     let url='';
     try{const parsed=new URL(String(x.post_url||''));if(parsed.protocol==='https:')url=parsed.href}catch{}
     return {id:String(x.id_string||x.id),provider,text,createdAt:x.date||'',url};
   }).filter(Boolean);
 }
 return {provider,count:items.length,items:items.slice(0,30)};
}
 async function handleAdditionalOrbit(request,env,getFirebaseUser){
 const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean);
 const provider=parts[0],action=parts[1];
 if(!PROVIDERS[provider]||parts.length!==2)return oaReply({error:'Not found'},404,request);
 if(request.method==='OPTIONS'){
  const o=request.headers.get('Origin')||'';
  if(!SAFE_SITE.has(o))return new Response(null,{status:403});
  return new Response(null,{status:204,headers:{
   'Access-Control-Allow-Origin':o,'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS',
   'Access-Control-Allow-Headers':'Authorization,Content-Type','Cache-Control':'no-store','Vary':'Origin'
  }});
 }
 try{
  const c=PROVIDERS[provider];
  if(action==='health'&&request.method==='GET'){
   const missing=oaConfigured(env,provider);
   return oaReply({ok:missing.length===0,provider,configured:missing.length===0,missing,
    callback:oaCallback(provider,env)},200,request);
  }
  if(action==='callback'&&request.method==='GET'){
   const state=url.searchParams.get('state')||'';
   if(!/^[A-Za-z0-9_-]{32,100}$/.test(state))return oaRedirect(provider,'failed','Invalid authorization state.');
   const key='new-orbit:'+provider+':state:'+state;
   const saved=await env.OAUTH_SESSIONS.get(key,'json');
   if(saved)await env.OAUTH_SESSIONS.delete(key);
   if(!saved||Date.now()-saved.createdAt>600000)return oaRedirect(provider,'failed','Connection expired; retry from Orbit.');
   if(url.searchParams.get('error'))return oaRedirect(provider,'failed',
    provider==='x'?oaXFailure(url.searchParams.get('error'),400,'authorization'):'Authorization cancelled.');
   const code=url.searchParams.get('code')||'';
   if(!code)return oaRedirect(provider,'failed','No authorization code received.');
   const result=await oaExchange(provider,code,saved.verifier||'',env,oaCallback(provider,env));
   const profile=await oaProfile(provider,result.access_token,env);
   await env.OAUTH_SESSIONS.put('new-orbit:'+provider+':account:'+saved.uid,JSON.stringify({
     profile,scopes:saved.scopes||PROVIDERS[provider].scope,accessToken:result.access_token,refreshToken:result.refresh_token||'',
     expiresAt:Date.now()+Math.max(60,Number(result.expires_in)||3600)*1000,createdAt:Date.now(),...(provider==='twitch'?{validatedAt:Date.now()}: {})
   }),{expirationTtl:7776000});
   return oaRedirect(provider,'connected');
  }
  if(!['start','session','disconnect','imports','public-post'].includes(action))return oaReply({error:'Not found'},404,request);
  if(action==='start'&&request.method!=='POST')return oaReply({error:'POST required'},405,request);
  if(action==='session'&&request.method!=='GET')return oaReply({error:'GET required'},405,request);
  if(action==='imports'&&request.method!=='GET')return oaReply({error:'GET required'},405,request);
  if(action==='disconnect'&&request.method!=='POST')return oaReply({error:'POST required'},405,request);
  const user=await getFirebaseUser(request,env);
  if(!user?.uid)oaError('Sign in to BIG LWA before connecting.',401);
  // A public post can be saved as an attributed Sqwidz import even when X
  // OAuth is temporarily unavailable. This is opt-in, not timeline scraping.
  if(action==='public-post'&&provider==='x'&&request.method==='GET'){
   const raw=url.searchParams.get('url')||'';
   let post;
   try{post=new URL(raw)}catch{oaError('Paste a complete public X post URL.',422)}
   const match=post.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d{8,25})\/?$/);
   if(post.protocol!=='https:'||!['x.com','www.x.com','twitter.com','www.twitter.com'].includes(post.hostname)||post.port||!match)
     oaError('Use a public x.com/username/status/123... post URL.',422);
   const canonical='https://x.com/'+match[1]+'/status/'+match[2];
   const endpoint='https://publish.twitter.com/oembed?omit_script=true&url='+encodeURIComponent(canonical);
   let response;
   try{response=await fetch(endpoint,{headers:{Accept:'application/json'},redirect:'error'})}
   catch{oaError('X public post metadata is temporarily unavailable.',502)}
   if(!response.ok)oaError('X cannot embed this post. It may be private, unavailable or removed.',response.status===404?404:502);
   const data=await response.json().catch(()=>({}));
   const paragraph=String(data.html||'').match(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/i)?.[1]||'';
   const text=paragraph.replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,' ')
     .replace(/&(?:amp|lt|gt|quot|apos|#39);/g,' ').replace(/&#(\d+);/g,(_,n)=>{
       const code=Number(n);return code>=32&&code<=0x10ffff?String.fromCodePoint(code):' ';
     }).replace(/\s+/g,' ').trim().slice(0,1200);
   if(!text)oaError('X did not provide readable text for this public post.',422);
   return oaReply({provider:'x',count:1,publicLink:true,items:[{
     id:match[2],provider:'x',text,url:canonical,createdAt:'',
     authorName:String(data.author_name||match[1]).slice(0,100)
   }]},200,request);
  }

  const accountKey='new-orbit:'+provider+':account:'+user.uid;
  if(action==='session'){
   let saved=await oaRefreshSaved(provider,await env.OAUTH_SESSIONS.get(accountKey,'json'),env,accountKey);
   if(provider==='twitch'&&saved?.accessToken&&saved.expiresAt>Date.now()&&Date.now()-Number(saved.validatedAt||0)>=3600000){
    try{
     const response=await fetch('https://id.twitch.tv/oauth2/validate',{headers:{Authorization:'OAuth '+saved.accessToken},redirect:'error',signal:AbortSignal.timeout(5000)});
     if(response.status===401){saved={...saved,expiresAt:0,accessToken:'',refreshToken:''};await env.OAUTH_SESSIONS.put(accountKey,JSON.stringify(saved),{expirationTtl:7776000});}
     else if(response.ok){const check=await response.json();if(check.client_id!==env.TWITCH_CLIENT_ID||String(check.user_id)!==saved.profile?.sourceUserId)oaError('Twitch identity verification failed.',401);
      const profile=await oaProfile(provider,saved.accessToken,env);
      saved={...saved,profile,validatedAt:Date.now()};await env.OAUTH_SESSIONS.put(accountKey,JSON.stringify(saved),{expirationTtl:7776000});}
    }catch(error){if(error.status===401)throw error;}
   }
   const fresh=Boolean(saved?.expiresAt&&saved.expiresAt>Date.now());
   return oaReply({connected:!!saved,needsReauth:!!saved&&!fresh,profile:saved?.profile||null,
    scopes:saved?.scopes||PROVIDERS[provider].scope},200,request);
  }
  if(action==='imports'){
    if(['threads','twitch','discord','deviantart'].includes(provider))return oaReply({error:'This provider currently supports profile connections, not text imports.'},404,request);
    const saved=await oaRefreshSaved(provider,await env.OAUTH_SESSIONS.get(accountKey,'json'),env,accountKey);
    if(!saved)return oaReply({error:'Connect '+provider+' from Orbit before importing posts.'},401,request);
    const result=await oaTextImports(provider,saved,env);
    return oaReply(result,200,request);
  }
  if(action==='disconnect'){
   if(provider==='discord'){const saved=await env.OAUTH_SESSIONS.get(accountKey,'json');if(saved?.accessToken){try{await fetch('https://discord.com/api/v10/oauth2/token/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,client_secret:env.DISCORD_CLIENT_SECRET,token:saved.refreshToken||saved.accessToken}),signal:AbortSignal.timeout(5000)})}catch{}}}
   if(provider==='twitch'){const saved=await env.OAUTH_SESSIONS.get(accountKey,'json');if(saved?.accessToken){try{await fetch('https://id.twitch.tv/oauth2/revoke',{method:'POST',body:new URLSearchParams({client_id:env.TWITCH_CLIENT_ID,token:saved.accessToken}),signal:AbortSignal.timeout(5000)})}catch{}}}
   await env.OAUTH_SESSIONS.delete(accountKey);
   return oaReply({ok:true,connected:false},200,request);
  }
  const missing=oaConfigured(env,provider);
  if(missing.length)return oaReply({error:'Provider is not configured yet.',missing},503,request);
  // The optional reduced-scope X test isolates failures at the X consent
  // screen. It never changes normal full Connect X behavior.
  const probe=provider==='x'?await request.clone().json().catch(()=>({})):{};
  const profileOnly=probe?.mode==='profile-only';
  if(provider==='x'&&probe?.mode&&!['profile-only','full'].includes(probe.mode))
   return oaReply({error:'Invalid X authorization mode.'},422,request);
  const requestedScopes=profileOnly?'users.read':c.scope;
  const state=oaRandom(32),verifier=['x','snapchat','deviantart'].includes(provider)?oaRandom(48):'';
  const callback=oaCallback(provider,env);
  const auth=new URL(c.authorize);
  auth.searchParams.set('response_type','code');
  auth.searchParams.set('client_id',env[c.id]);
  auth.searchParams.set('redirect_uri',callback);
  auth.searchParams.set('scope',requestedScopes);
  auth.searchParams.set('state',state);
  if(['x','snapchat','deviantart'].includes(provider)){
   auth.searchParams.set('code_challenge_method','S256');
   auth.searchParams.set('code_challenge',await oaChallenge(verifier));
  }
  await env.OAUTH_SESSIONS.put('new-orbit:'+provider+':state:'+state,
   JSON.stringify({uid:user.uid,verifier,scopes:requestedScopes,createdAt:Date.now()}),{expirationTtl:600});
  // X documents OAuth scopes with RFC3986 %20 separators. URLSearchParams
  // emits form-style '+'; use explicit percent encoding for X authorization.
  const authorizeUrl=provider==='x'
    ?auth.href.replace(/([?&]scope=)[^&]*/,(_,head)=>head+encodeURIComponent(requestedScopes))
    :auth.href;
  return oaReply({ok:true,authorizeUrl,provider,scopeMode:profileOnly?'profile-only':'full'},200,request);
 }catch(error){
  if(action==='callback')return oaRedirect(provider,'failed',error.publicMessage||'Authorization failed; try again.');
  return oaReply({error:error.publicMessage||'Provider connection failed.',
    ...(error.status===503?{missing:oaConfigured(env,provider)}:{})},error.status||502,request);
 }
}


/* Separate personal Facebook Login for the user's NEW Meta app.
 * Does not reuse or mutate the existing FB SDK/Business Login app.
 * Register https://api.biglwa.com/facebook-personal/callback in Meta's
 * Valid OAuth Redirect URIs. Keep FACEBOOK_PERSONAL_APP_SECRET server-side.
 */
const FB_PERSONAL_APP_ID_DEFAULT='1578748363462175';
const FB_PERSONAL_CALLBACK='https://api.biglwa.com/facebook-personal/callback';
const FB_PERSONAL_GRAPH='https://graph.facebook.com/v25.0';
function fbpConfig(env){
 const id=String(env.FACEBOOK_PERSONAL_APP_ID||FB_PERSONAL_APP_ID_DEFAULT).trim();
 const missing=[];
 if(!/^\d{10,30}$/.test(id))missing.push('FACEBOOK_PERSONAL_APP_ID');
 if(!env.FACEBOOK_PERSONAL_APP_SECRET)missing.push('FACEBOOK_PERSONAL_APP_SECRET');
 if(!env.OAUTH_SESSIONS)missing.push('OAUTH_SESSIONS');
 return {id,missing};
}
function fbpEnd(status,message=''){
 const url=new URL('https://biglwa.com/studio?view=orbit');
 url.searchParams.set('facebook_login',status);
 if(message)url.searchParams.set('facebook_login_error',message.slice(0,130));
 return new Response(null,{status:302,headers:{Location:url.toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
async function facebookPersonalProfileLink(accessToken){
 try{
   const response=await fetch(FB_PERSONAL_GRAPH+'/me?fields=link',{headers:{Authorization:'Bearer '+accessToken}});
   const data=await response.json();
   if(!response.ok||!data.link)return '';
   const link=new URL(data.link);
   return link.protocol==='https:'&&['facebook.com','www.facebook.com','m.facebook.com'].includes(link.hostname)&&link.pathname!=='/'?link.href:'';
 }catch{return ''}
}
async function facebookPersonalRoute(request,env){
 const url=new URL(request.url);
 const action=url.pathname.slice('/facebook-personal/'.length);
 if(request.method==='OPTIONS')return corsPreflight(request,env);
 const config=fbpConfig(env);
 if(action==='health'&&request.method==='GET')
   return json({ok:config.missing.length===0,configured:config.missing.length===0,
     missing:config.missing,callback:FB_PERSONAL_CALLBACK,appId:config.id},200,request,env);
 if(action==='callback'&&request.method==='GET'){
   if(config.missing.length)return fbpEnd('failed','The new Facebook app is not configured yet.');
   const state=String(url.searchParams.get('state')||'');
   if(!/^[A-Za-z0-9_-]{32,100}$/.test(state))return fbpEnd('failed','Invalid OAuth state.');
   const key='facebook-personal:state:'+state;
   const saved=await env.OAUTH_SESSIONS.get(key,'json');
   if(saved)await env.OAUTH_SESSIONS.delete(key);
   if(!saved||!saved.uid||Date.now()-saved.createdAt>600000)
     return fbpEnd('failed','Connection expired. Retry from Orbit.');
   if(url.searchParams.get('error'))return fbpEnd('failed','Facebook authorization was cancelled.');
   const code=url.searchParams.get('code')||'';
   if(!code)return fbpEnd('failed','Facebook did not provide an authorization code.');
   try{
     const tokenUrl=new URL(FB_PERSONAL_GRAPH+'/oauth/access_token');
     tokenUrl.searchParams.set('client_id',config.id);
     tokenUrl.searchParams.set('client_secret',String(env.FACEBOOK_PERSONAL_APP_SECRET));
     tokenUrl.searchParams.set('redirect_uri',FB_PERSONAL_CALLBACK);
     tokenUrl.searchParams.set('code',code);
     const response=await fetch(tokenUrl.toString(),{headers:{Accept:'application/json'}});
     const token=await response.json().catch(()=>({}));
     if(!response.ok||!token.access_token)throw Error('Meta did not accept the authorization code.');
     const profileUrl=new URL(FB_PERSONAL_GRAPH+'/me');
     profileUrl.searchParams.set('fields','id,name,picture.width(200).height(200)');
     const meResponse=await fetch(profileUrl.toString(),{headers:{
       Authorization:'Bearer '+String(token.access_token),Accept:'application/json'
     }});
     const me=await meResponse.json().catch(()=>({}));
     if(!meResponse.ok||!me.id)throw Error('Meta did not return the authorized account.');
     const seconds=Math.max(60,Number(token.expires_in)||3600);
     const profile={id:'facebook',sourceUserId:String(me.id),name:String(me.name||'Facebook account').slice(0,100),
       avatarUrl:String(me.picture?.data?.url||'').slice(0,2048),link:await facebookPersonalProfileLink(token.access_token),verifiedFromProvider:true};
     await env.OAUTH_SESSIONS.put('facebook-personal:account:'+saved.uid,JSON.stringify({
       profile,accessToken:token.access_token,expiresAt:Date.now()+seconds*1000,createdAt:Date.now()
     }),{expirationTtl:7776000});
     return fbpEnd('connected');
   }catch(e){
     console.warn('New Facebook OAuth exchange failed:',e.message);
     return fbpEnd('failed','Facebook could not finish authorizing. Verify the Meta callback and app settings.');
   }
 }
 if(!['start','session','disconnect','media','hometown'].includes(action))
   return json({error:'Not found'},404,request,env);
 if((action==='start'||action==='disconnect')&&request.method!=='POST')
   return json({error:'POST required'},405,request,env);
 if(['session','media','hometown'].includes(action)&&request.method!=='GET')
   return json({error:'GET required'},405,request,env);
 // A browser signed into Facebook but not BIG LWA cannot claim another member's account.
 if(!allowedOrigin(request,env))return json({error:'Origin not allowed'},403,request,env);
 let user;
 try{user=await mediaUser(request,env)}
 catch{return json({error:'Sign in to BIG LWA before connecting Facebook.'},401,request,env)}
 const key='facebook-personal:account:'+user.uid;
 if(action==='session'){
   const session=env.OAUTH_SESSIONS?await env.OAUTH_SESSIONS.get(key,'json'):null;
   if(session?.profile&&!session.profile.link&&session.expiresAt>Date.now()&&Date.now()-(session.linkCheckedAt||0)>3600000){
     session.profile.link=await facebookPersonalProfileLink(session.accessToken);
     session.linkCheckedAt=Date.now();
     await env.OAUTH_SESSIONS.put(key,JSON.stringify(session),{expirationTtl:7776000});
   }
   return json({connected:!!session,needsReauth:!!session&&session.expiresAt<=Date.now(),
     profile:session?.profile||null},200,request,env);
 }
 if(action==='hometown'){
   const session=env.OAUTH_SESSIONS?await env.OAUTH_SESSIONS.get(key,'json'):null;
   if(!session||session.expiresAt<=Date.now())return json({error:'Reconnect Facebook Personal to import your hometown.'},401,request,env);
   try{
     const headers={Authorization:'Bearer '+session.accessToken};
     const response=await fetch(FB_PERSONAL_GRAPH+'/me?fields=hometown', {headers});
     const data=await response.json();
     if(!response.ok||data.error)return json({error:'Grant hometown access by reconnecting Facebook Personal. Meta approval may be required.'},403,request,env);
     if(!data.hometown?.id)return json({hometown:null,message:'Facebook has no hometown to import.'},200,request,env);
     const placeResponse=await fetch(FB_PERSONAL_GRAPH+'/'+encodeURIComponent(data.hometown.id)+'?fields=name,location',{headers});
     const place=await placeResponse.json();
     const lat=place.location?.latitude,lng=place.location?.longitude;
     if(!placeResponse.ok||typeof lat!=='number'||typeof lng!=='number'||Math.abs(lat)>90||Math.abs(lng)>180)
       return json({hometown:null,message:'Facebook shared '+String(data.hometown.name||'your hometown')+' without map coordinates. Add it using map search.'},200,request,env);
     return json({hometown:{name:String(data.hometown.name||place.name||'').slice(0,200),lat,lng}},200,request,env);
   }catch{return json({error:'Facebook hometown could not be loaded. Retry sync.'},502,request,env)}
 }
 if(action==='media'){
   const session=env.OAUTH_SESSIONS?await env.OAUTH_SESSIONS.get(key,'json'):null;
   if(!session||session.expiresAt<=Date.now())return json({error:'Reconnect Facebook Personal to sync your content.'},401,request,env);
   const graph=async(path,fields)=>{
     const target=new URL(FB_PERSONAL_GRAPH+'/me/'+path);
     target.searchParams.set('limit','20');
     if(fields)target.searchParams.set('fields',fields);
     if(path==='photos')target.searchParams.set('type','uploaded');
     const response=await fetch(target,{headers:{Authorization:'Bearer '+session.accessToken}});
     const body=await response.json();
     if(!response.ok||body.error)throw Error('Facebook could not read '+path+'. Reconnect and grant content access; the Meta app may require permission approval.');
     return Array.isArray(body.data)?body.data:[];
   };
   try{
     const permissions=await graph('permissions');
     const granted=new Set(permissions.filter(p=>p.status==='granted').map(p=>p.permission));
     const missing=['user_posts','user_photos'].filter(p=>!granted.has(p));
     const items=[],warnings=[];
     for(const [permission,path,fields] of [
       ['user_posts','posts','id,message,permalink_url,full_picture,created_time'],
       ['user_photos','photos','id,name,link,images,created_time']
     ]){
       if(!granted.has(permission))continue;
       try{
         const rows=await graph(path,fields);
         items.push(...rows.map(row=>({id:String(row.id),sourcePostId:String(row.id),
           sourceUrl:row.permalink_url||row.link||(path==='photos'?'https://www.facebook.com/photo/?fbid=':'https://www.facebook.com/')+encodeURIComponent(row.id),
           caption:row.message||row.name||'Facebook '+(path==='posts'?'post':'photo'),
           thumbnailUrl:row.full_picture||row.images?.[0]?.source||'',
           sourceCreatedAtMs:Date.parse(row.created_time)||0,
           sourceUsername:session.profile?.name||'',mediaType:path==='photos'?'IMAGE':'POST'})));
       }catch(error){warnings.push(error.message)}
     }
     return json({items,missing,warnings,limit:40},200,request,env);
   }catch(error){return json({error:error.message},502,request,env)}
 }
 if(action==='disconnect'){
   if(env.OAUTH_SESSIONS)await env.OAUTH_SESSIONS.delete(key);
   return json({ok:true,connected:false},200,request,env);
 }
 if(config.missing.length)
   return json({error:'New Facebook app setup is incomplete.',missing:config.missing},503,request,env);
 const state=randomToken(32);
 await env.OAUTH_SESSIONS.put('facebook-personal:state:'+state,JSON.stringify({
   uid:user.uid,createdAt:Date.now()
 }),{expirationTtl:600});
 const auth=new URL('https://www.facebook.com/v25.0/dialog/oauth');
 auth.searchParams.set('client_id',config.id);
 auth.searchParams.set('redirect_uri',FB_PERSONAL_CALLBACK);
 auth.searchParams.set('response_type','code');
 auth.searchParams.set('scope','public_profile,user_posts,user_photos,user_link,user_hometown');
 auth.searchParams.set('auth_type','rerequest');
 auth.searchParams.set('state',state);
 return json({ok:true,authorizeUrl:auth.toString()},200,request,env);
}

/* -------------------------------------------------------------------------
 * Durable account writes.
 *
 * Firestore is still the first writer. When its quota is exhausted, signed-in
 * members must not lose an edit. The Worker stores the accepted edit in D1,
 * keeps a snapshot in R2, and queues a Firestore mirror with revision checks.
 * Only the BIG LWA Firebase account that owns the document can write it; no
 * provider token is ever accepted by these routes.
 *
 * D1 schema (create once with `wrangler d1 execute`):
 *   CREATE TABLE IF NOT EXISTS account_sync_state (
 *     uid TEXT NOT NULL, scope TEXT NOT NULL, doc_path TEXT NOT NULL,
 *     revision INTEGER NOT NULL, edit_id TEXT, value_json TEXT NOT NULL,
 *     updated_at TEXT NOT NULL, PRIMARY KEY (uid, scope, doc_path));
 *   CREATE TABLE IF NOT EXISTS account_sync_mirror (
 *     id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL,
 *     scope TEXT NOT NULL, doc_path TEXT NOT NULL, patch_json TEXT NOT NULL,
 *     attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL,
 *     done INTEGER NOT NULL DEFAULT 0, last_error TEXT);
 * ----------------------------------------------------------------------- */
const ACCOUNT_SYNC_STUDIO_KEYS = new Set([
  'biglwaShopLooksV1','biglwaRoleStickerPositionsV1','biglwaReadingMemoryV1','biglwaShortcutFoldersV1','biglwaLibraryCatalogV1','biglwaMapPins','biglwaMapMode','biglwaDepopPath',
  'biglwaArchiveFilters','biglwaGamesPreview','biglwaCalendarView','biglwaCalendarSelected','biglwaCalendarLayoutV1',
  'biglwaCustomRooms','biglwaActiveRoom','biglwaPolitcNominationsV1',
  'biglwaPolitcVotingState','biglwaPolitcVotingZip','biglwaDYKIndex','biglwaDYKScore',
  'biglwaWorkshopSnapshotsV1','biglwaMusicPlaylistsV1','biglwaModule_projects','biglwaModule_closet',
  'biglwaModule_trophies','biglwaModule_calendar','biglwaModule_stream',
  'biglwaModule_connect','biglwaModule_library',
  'biglwaProjectCanvas','biglwaProjectZoom','biglwaStreamLastPlayedV1',
  'biglwaAvatarWidgetVisibility','biglwaProjectCanvas:v1','biglwaProjectZoom:v1',
  'biglwaAvatarWidgetVisibility:v2'
]);
const ACCOUNT_SYNC_USER_FIELDS = new Set([
  'connections','orbitConnectedProfiles','orbitProfilesUpdatedAt','orbitLinks','orbit',
  'usernameLower','username','name','profilePhoto','profilePhotoPosition',
  'pinterestBoardLocks','archiveVisibility','wallpaper','auraColor','aura','look',
  'feedVisibility','shareProfile','profileSharing','updatedAt'
]);
const ACCOUNT_SYNC_PUBLIC_FIELDS = new Set([
  'socials','profilePhotoUrl','profilePhotoPosition','archiveVisibility','look',
  'url','name','username','usernameLower','uid','updatedAt'
]);
const ACCOUNT_SYNC_DENY_FIELD = /(token|secret|session|credential|password|privatekey|apikey|accesskey)/i;
let accountSyncGoogleToken = { value: '', expiresAt: 0 };

function accountSyncDb(env) { return env.BIGLWA_ACCOUNT_DB || null; }
function accountSyncBucket(env) { return mediaBucketReady(env) ? mediaBucket(env) : null; }
function accountSyncNow() { return new Date().toISOString(); }
function accountSyncBytes(value) {
  try { return new TextEncoder().encode(JSON.stringify(value)).length; }
  catch (_) { return Infinity; }
}
function accountSyncBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function accountSyncBase64UrlText(text) {
  return accountSyncBase64Url(new TextEncoder().encode(text));
}
function accountSyncPemBytes(pem) {
  const base64 = String(pem || '')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
async function accountSyncServiceToken(env) {
  const now = Date.now();
  if (accountSyncGoogleToken.value && accountSyncGoogleToken.expiresAt > now + 60000) {
    return accountSyncGoogleToken.value;
  }
  if (!env.FIREBASE_SERVICE_ACCOUNT) throw new Error('Firestore mirror is not configured yet.');
  let serviceAccount;
  try { serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); }
  catch (_) { throw new Error('Firestore mirror credentials are invalid.'); }
  const issued = Math.floor(now / 1000);
  const header = accountSyncBase64UrlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = accountSyncBase64UrlText(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase.database',
    aud: 'https://oauth2.googleapis.com/token',
    iat: issued,
    exp: issued + 3600
  }));
  const unsigned = header + '.' + claims;
  let key;
  try {
    key = await crypto.subtle.importKey('pkcs8', accountSyncPemBytes(serviceAccount.private_key),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  } catch (_) { throw new Error('Firestore mirror credentials are invalid.'); }
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key,
    new TextEncoder().encode(unsigned));
  const form = new URLSearchParams();
  form.set('grant_type', 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  form.set('assertion', unsigned + '.' + accountSyncBase64Url(new Uint8Array(signature)));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.access_token) throw new Error('Firestore mirror credentials were refused.');
  accountSyncGoogleToken = {
    value: body.access_token,
    expiresAt: now + Math.max(60, (Number(body.expires_in) || 3600) - 60) * 1000
  };
  return accountSyncGoogleToken.value;
}
function accountSyncToFirestore(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value)
    ? { integerValue: String(value) } : { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(accountSyncToFirestore) } };
  if (typeof value === 'object') {
    const fields = {};
    for (const [key, item] of Object.entries(value)) fields[key] = accountSyncToFirestore(item);
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}
function accountSyncFromFirestore(value) {
  if (!value || typeof value !== 'object') return null;
  if ('stringValue' in value) return String(value.stringValue);
  if ('booleanValue' in value) return value.booleanValue === true;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return String(value.timestampValue);
  if ('mapValue' in value) return accountSyncFromFirestoreFields(value.mapValue?.fields || {});
  if ('arrayValue' in value) return (value.arrayValue?.values || []).map(accountSyncFromFirestore);
  return null;
}
function accountSyncFromFirestoreFields(fields) {
  const result = {};
  for (const [key, value] of Object.entries(fields || {})) result[key] = accountSyncFromFirestore(value);
  return result;
}
function accountSyncFirestoreUrl(projectId, path) {
  const encoded = String(path).split('/').map(encodeURIComponent).join('/');
  return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId) +
    '/databases/(default)/documents/' + encoded;
}
async function accountSyncFirestoreGet(path, token, env) {
  const response = await fetch(accountSyncFirestoreUrl(env.FIREBASE_PROJECT_ID || 'biglwa', path), {
    headers: { Authorization: 'Bearer ' + token }
  });
  if (!response.ok) return null;
  return response.json().catch(() => ({}));
}
async function accountSyncVerifyPublic(env, uid, username, currentUserRow) {
  const owner = String(currentUserRow.value?.usernameLower || currentUserRow.value?.username || '').toLowerCase();
  if (owner) return owner === String(username).toLowerCase();
  try {
    const token = await accountSyncServiceToken(env);
    const doc = await accountSyncFirestoreGet('users/' + uid, token, env);
    const data = accountSyncFromFirestoreFields(doc?.fields || {});
    return String(data.usernameLower || data.username || '').toLowerCase() === String(username).toLowerCase();
  } catch (_) { return false; }
}
async function accountSyncVerifyDeveloper(env, uid) {
  const token = await accountSyncServiceToken(env);
  const doc = await accountSyncFirestoreGet('developerAdmins/' + uid, token, env);
  return accountSyncFromFirestoreFields(doc?.fields || {}).active === true;
}

/* Handle sign-in. The public username directory maps @handle -> uid; the uid is
 * resolved to an email only with a Firebase Admin token, and the password is
 * checked by Firebase Auth itself. The browser never learns an email it did not
 * already own, and receives a short-lived custom token only after both checks.
 */
const HANDLE_LOGIN_AUDIENCE = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
function normalizeLoginHandle(value) {
  return String(value || '').trim().replace(/^@+/, '').toLowerCase();
}
function handleLoginKey(request) {
  return 'handlelogin:' + (request.headers.get('CF-Connecting-IP') || 'unknown');
}
async function handleLoginFailures(request, env, record = false) {
  const key = handleLoginKey(request);
  try {
    const current = Number((await env.OAUTH_SESSIONS.get(key)) || 0) || 0;
    if (record) await env.OAUTH_SESSIONS.put(key, String(current + 1), { expirationTtl: 900 });
    return current;
  } catch (_) { return 0; }
}
async function firebaseAdminUserByUid(env, token, uid) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' +
    encodeURIComponent(env.FIREBASE_PROJECT_ID || 'biglwa') + '/accounts:lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ localId: [uid] })
  });
  if (!response.ok) return null;
  const body = await response.json().catch(() => ({}));
  return (body.users || [])[0] || null;
}
async function createHandleCustomToken(env, uid, handle) {
  const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  const issued = Math.floor(Date.now() / 1000);
  const header = accountSyncBase64UrlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = accountSyncBase64UrlText(JSON.stringify({
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: HANDLE_LOGIN_AUDIENCE,
    iat: issued,
    exp: issued + 3600,
    uid,
    claims: { handle }
  }));
  const unsigned = header + '.' + claims;
  const key = await crypto.subtle.importKey('pkcs8', accountSyncPemBytes(serviceAccount.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key,
    new TextEncoder().encode(unsigned));
  return unsigned + '.' + accountSyncBase64Url(new Uint8Array(signature));
}
async function handleLogin(request, env) {
  if (!allowedOrigin(request, env)) return json({ error: 'Origin not allowed.' }, 403, request, env);
  const body = await request.json().catch(() => null);
  const handle = normalizeLoginHandle(body?.handle);
  const password = typeof body?.password === 'string' ? body.password : '';
  const mismatch = async () => {
    await handleLoginFailures(request, env, true);
    return json({ error: 'That handle and password did not match.' }, 401, request, env);
  };
  if (!/^[a-z0-9._-]{5,24}$/.test(handle) || !password) return mismatch();
  if ((await handleLoginFailures(request, env)) >= 10)
    return json({ error: 'Too many sign-in attempts. Wait a little, then try again.' }, 429, request, env);
  try {
    const token = await accountSyncServiceToken(env);
    const doc = await accountSyncFirestoreGet('usernames/' + handle, token, env);
    const uid = accountSyncFromFirestoreFields(doc?.fields || {}).uid;
    if (typeof uid !== 'string' || !uid) return mismatch();
    const account = await firebaseAdminUserByUid(env, token, uid);
    if (typeof account?.email !== 'string' || !account.email) return mismatch();
    const verified = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' +
      encodeURIComponent(FIREBASE_WEB_API_KEY), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password, returnSecureToken: true })
    });
    if (!verified.ok) return mismatch();
    const result = await verified.json().catch(() => ({}));
    if (result.localId !== uid) return mismatch();
    return json({ customToken: await createHandleCustomToken(env, uid, handle) }, 200, request, env);
  } catch (_) {
    return json({ error: 'Handle sign-in is unavailable. Try again in a moment.' }, 503, request, env);
  }
}
/* Member authentication mail. Firebase still creates and validates the secure
 * action link, but the Worker delivers the reviewed letter through the
 * BIG LWA Titan mailbox. This bypasses Firebase Auth's outbound mail quota
 * without requiring the paid Cloudflare Email Sending plan. */
const MAILROOM_ACTIONS = new Set(['verify', 'reset']);
function mailRelayEnabled(env) {
  return env.MAILROOM_WORKER_DELIVERY === 'true' &&
    !!env.MAILROOM_SMTP_USER && !!env.MAILROOM_SMTP_PASSWORD;
}
async function mailFirebaseAccountFromToken(idToken) {
  if (!idToken) return null;
  try {
    const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
      encodeURIComponent(FIREBASE_WEB_API_KEY), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
    });
    if (!response.ok) return null;
    const body = await response.json().catch(() => ({}));
    const user = (body.users || [])[0];
    if (!user || !user.localId) return null;
    return { uid: String(user.localId), email: String(user.email || '') };
  } catch (_) { return null; }
}
async function mailRateLimit(env, uid, type) {
  const key = 'mailauth:' + uid + ':' + type;
  try {
    const saved = await env.OAUTH_SESSIONS.get(key, 'json');
    const now = Date.now();
    const attempts = (Array.isArray(saved?.timestamps) ? saved.timestamps : [])
      .map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > now - 15 * 60 * 1000);
    if (attempts.length >= 3) return false;
    attempts.push(now);
    await env.OAUTH_SESSIONS.put(key, JSON.stringify({ timestamps: attempts }), { expirationTtl: 900 });
    return true;
  } catch (_) { return false; }
}
async function mailActionLink(env, token, email, type) {
  const requestType = type === 'verify' ? 'VERIFY_EMAIL' : 'PASSWORD_RESET';
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' +
    encodeURIComponent(env.FIREBASE_PROJECT_ID || 'biglwa') + '/accounts:sendOobCode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    // Firebase generates the secure link and returns it; it does not send mail.
    body: JSON.stringify({ requestType, email, returnOobLink: true })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || typeof body.oobLink !== 'string' || !body.oobLink)
    throw new Error('Firebase did not create an action link.');
  return body.oobLink;
}
async function mailPublishedTemplate(env, token, type) {
  const { requireApprovedCopy } = await import('./mailroom-worker-mail.mjs');
  const doc = await accountSyncFirestoreGet('developerMailPublished/' + type, token, env);
  const published = accountSyncFromFirestoreFields(doc?.fields || {});
  return requireApprovedCopy(type, published);
}
async function mailAuthEmail(request, env) {
  if (!allowedOrigin(request, env)) return json({ error: 'Origin not allowed.' }, 403, request, env);
  if (!mailRelayEnabled(env))
    return json({ error: 'Mailroom SMTP delivery is not configured yet.' }, 503, request, env);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !MAILROOM_ACTIONS.has(body.type))
    return json({ error: 'Unsupported email action.' }, 400, request, env);
  const header = request.headers.get('Authorization') || '';
  const idToken = /^Bearer [A-Za-z0-9_.-]+$/.test(header) ? header.slice(7) : '';
  if (!idToken) return json({ error: 'Sign in again to send this email.' }, 401, request, env);
  let stage = 'firebase session';
  try {
    const session = await mailFirebaseAccountFromToken(idToken);
    if (!session || !session.email) return json({ error: 'Sign in again to send this email.' }, 401, request, env);
    stage = 'service token';
    const token = await accountSyncServiceToken(env);
    stage = 'admin account';
    const admin = await firebaseAdminUserByUid(env, token, session.uid);
    if (!admin || admin.email !== session.email || admin.disabled === true)
      return json({ error: 'That account cannot receive Mailroom email.' }, 403, request, env);
    if (body.type === 'verify' && admin.emailVerified === true)
      return json({ status: 'already_verified', kind: 'verify' }, 200, request, env);
    const providers = Array.isArray(admin.providerUserInfo)
      ? admin.providerUserInfo.map((entry) => String(entry.providerId || '')) : [];
    if (body.type === 'reset' && !providers.includes('password'))
      return json({ error: 'This account does not use an email-and-password sign-in.' }, 400, request, env);
    stage = 'rate limit';
    if (!await mailRateLimit(env, session.uid, body.type))
      return json({ error: 'Too many email requests. Wait a little, then try again.' }, 429, request, env);
    stage = 'approved letter, action link, profile';
    const [template, actionUrl, profileDoc] = await Promise.all([
      mailPublishedTemplate(env, token, body.type),
      mailActionLink(env, token, session.email, body.type),
      accountSyncFirestoreGet('users/' + session.uid, token, env)
    ]);
    stage = 'composition';
    const profile = accountSyncFromFirestoreFields(profileDoc?.fields || {});
    const { composeMessage } = await import('./services/mailroom/compose.mjs');
    const letter = composeMessage({
      id: body.type,
      account: { email: session.email, displayName: String(admin.displayName || '') },
      profile, template, mode: 'auth', actionUrl
    });
    stage = 'SMTP configuration';
    const { mailSmtpConfig, createSmtpMessage } = await import('./mailroom-worker-mail.mjs');
    const { sendSmtpMail } = await import('./mailroom-worker-smtp.mjs');
    const config = mailSmtpConfig(env);
    stage = 'SMTP delivery';
    await sendSmtpMail(config, createSmtpMessage({ ...letter, from: config.from }));
    return json({ status: 'accepted_by_smtp', kind: body.type }, 202, request, env);
  } catch (error) {
    console.warn('Mailroom auth email failed at ' + stage + ':', String(error?.message || error).slice(0, 300));
    return json({ error: 'Mailroom could not send that email. Please try again.' }, 503, request, env);
  }
}
async function accountSyncUser(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return token ? firebaseUidFromToken(token, env) : '';
}
async function accountSyncStateRow(db, uid, scope, path) {
  const row = await db.prepare(
    'SELECT revision,edit_id,value_json,updated_at FROM account_sync_state ' +
    'WHERE uid=? AND scope=? AND doc_path=? LIMIT 1').bind(uid, scope, path).first();
  if (!row) return { revision: 0, editId: '', value: {}, updatedAt: '' };
  let value = {};
  try { value = JSON.parse(row.value_json || '{}'); } catch (_) {}
  return { revision: Number(row.revision) || 0, editId: String(row.edit_id || ''), value,
    updatedAt: String(row.updated_at || '') };
}
function accountSyncCleanPatch(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('An account backup write must be a set of fields.');
  }
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (!allowed.has(key)) throw new Error('That account field cannot be synced: ' + key);
    if (ACCOUNT_SYNC_DENY_FIELD.test(key)) throw new Error('Credentials cannot be synced to an account.');
    if (accountSyncBytes(item) > 450000) throw new Error('That account edit is too large to sync.');
    clean[key] = item;
  }
  if (!Object.keys(clean).length) throw new Error('That account write was empty.');
  return clean;
}
async function accountSyncValidate(entry, uid, env, currentUserRow) {
  if (!entry || typeof entry !== 'object') throw new Error('That account write was not valid.');
  const scope = String(entry.scope || '');
  const path = String(entry.path || '');
  const editId = String(entry.editId || '');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(editId)) throw new Error('That account edit has no valid id.');
  let base = null;
  if (entry.baseRevision !== null && entry.baseRevision !== undefined && entry.baseRevision !== '') {
    base = Number(entry.baseRevision);
    if (!Number.isSafeInteger(base) || base < 0) throw new Error('That account edit has an invalid revision.');
  }
  if (scope === 'studioState') {
    const key = path.startsWith('studioState/') ? path.slice('studioState/'.length) : '';
    if (!ACCOUNT_SYNC_STUDIO_KEYS.has(key)) throw new Error('That private collection cannot be synced.');
    const value = entry.value;
    if (value !== null && (typeof value !== 'string' || new TextEncoder().encode(value).length > 500000)) {
      throw new Error('That private collection is too large or not text.');
    }
    return { scope, path, editId, base, kind: 'studio', raw: value };
  }
  if (scope === 'user') {
    if (path !== 'users/' + uid) throw new Error('An account can only write its own document.');
    const patch = accountSyncCleanPatch(entry.value, ACCOUNT_SYNC_USER_FIELDS);
    patch.updatedAt = accountSyncNow();
    return { scope, path, editId, base, kind: 'user', patch };
  }
  if (scope === 'public') {
    const match = /^usernames\/([A-Za-z0-9._-]{5,24})$/.exec(path);
    if (!match) throw new Error('That public profile name is not valid.');
    if (!(await accountSyncVerifyPublic(env, uid, match[1], currentUserRow))) {
      throw new Error('That public profile name does not belong to this account.');
    }
    const patch = accountSyncCleanPatch(entry.value, ACCOUNT_SYNC_PUBLIC_FIELDS);
    patch.uid = uid;
    patch.usernameLower = match[1].toLowerCase();
    patch.updatedAt = accountSyncNow();
    return { scope, path, editId, base, kind: 'public', patch };
  }
  if (scope === 'developer') {
    if (!/^developerMailTemplates\/[A-Za-z0-9_-]{1,80}$/.test(path)) {
      throw new Error('That developer draft is not valid.');
    }
    if (!(await accountSyncVerifyDeveloper(env, uid))) {
      throw new Error('Developer access is required for this write.');
    }
    const patch = accountSyncCleanPatch(entry.value, new Set([
      'id','subject','preheader','greeting','body','buttonText','closing','signature',
      'revision','updatedAt','updatedBy'
    ]));
    patch.updatedBy = uid;
    patch.updatedAt = accountSyncNow();
    return { scope, path, editId, base, kind: 'developer', patch };
  }
  throw new Error('That account backup scope is not supported.');
}
function accountSyncSnapshotKey(uid, scope, path) {
  return 'account-sync/' + uid + '/' + scope + '/' + encodeURIComponent(path) + '.json';
}
async function accountSyncSnapshotExists(env, uid, scope, path) {
  const bucket = accountSyncBucket(env);
  if (!bucket) return false;
  return !!(await bucket.head(accountSyncSnapshotKey(uid, scope, path)));
}
async function accountSyncSnapshot(env, uid, scope, path, document) {
  const bucket = accountSyncBucket(env);
  if (!bucket) return false;
  await bucket.put(accountSyncSnapshotKey(uid, scope, path), JSON.stringify(document), {
    httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: 'private, no-store' },
    customMetadata: { uid, scope, revision: String(document.revision) }
  });
  return true;
}
async function accountSyncMirrorOnce(env, row, db) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) return { done: false, error: 'Firestore mirror is not configured yet.' };
  if (row.scope === 'public' && db) {
    const ownerRow = await accountSyncStateRow(db, row.uid, 'user', 'users/' + row.uid);
    const username = row.path.slice('usernames/'.length);
    if (!(await accountSyncVerifyPublic(env, row.uid, username, ownerRow))) {
      return { done: false, error: 'Profile ownership changed; this mirror was not applied.' };
    }
  }
  const token = await accountSyncServiceToken(env);
  const url = new URL(accountSyncFirestoreUrl(env.FIREBASE_PROJECT_ID || 'biglwa', row.path));
  for (const key of Object.keys(row.patch || {})) url.searchParams.append('updateMask.fieldPaths', key);
  const response = await fetch(url.toString(), {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(row.patch || {})
      .map(([key, value]) => [key, accountSyncToFirestore(value)])) })
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const message = String(body.error?.message || body.error || response.statusText || 'Firestore mirror failed.');
    if (/quota|RESOURCE_EXHAUSTED/i.test(message)) {
      return { done: false, error: 'Firestore quota is exhausted; mirror will retry.' };
    }
    return { done: false, error: message.slice(0, 400) };
  }
  return { done: true };
}
async function accountSyncHealth(request, env) {
  requireOrigin(request, env);
  const db = accountSyncDb(env);
  let pending = null;
  if (db) {
    try {
      const row = await db.prepare('SELECT COUNT(*) AS count FROM account_sync_mirror WHERE done=0').first();
      pending = Number(row?.count || 0);
    } catch (error) { pending = 'schema missing: ' + error.message; }
  }
  return json({ ok: true, service: 'BIGLWA Account Sync', d1: !!db,
    r2: !!accountSyncBucket(env), firestoreMirror: !!env.FIREBASE_SERVICE_ACCOUNT,
    pending }, 200, request, env);
}
async function accountSyncState(request, env) {
  requireOrigin(request, env);
  const uid = await accountSyncUser(request, env);
  if (!uid) return json({ error: 'Sign in to read your account backup.' }, 401, request, env);
  const db = accountSyncDb(env);
  if (!db) return json({ error: 'Durable account storage is not configured on this Worker yet.' }, 503, request, env);
  const result = await db.prepare(
    'SELECT scope,doc_path,revision,value_json,updated_at FROM account_sync_state WHERE uid=?').bind(uid).all();
  const state = {};
  for (const row of (result.results || [])) {
    let value = {};
    try { value = JSON.parse(row.value_json || '{}'); } catch (_) {}
    (state[row.scope] ||= {})[row.doc_path] = {
      revision: Number(row.revision) || 0, value, updatedAt: String(row.updated_at || '')
    };
  }
  return json({ ok: true, uid, state }, 200, request, env);
}
async function accountSyncSave(request, env) {
  requireOrigin(request, env);
  const uid = await accountSyncUser(request, env);
  if (!uid) return json({ error: 'Sign in to save to your account.' }, 401, request, env);
  const db = accountSyncDb(env);
  if (!db) return json({ error: 'Durable account storage is not configured on this Worker yet.' }, 503, request, env);
  const entry = await request.json().catch(() => ({}));
  let validated;
  try {
    const currentUserRow = await accountSyncStateRow(db, uid, 'user', 'users/' + uid);
    validated = await accountSyncValidate(entry, uid, env, currentUserRow);
  } catch (error) { return json({ error: error.message }, 400, request, env); }
  const current = await accountSyncStateRow(db, uid, validated.scope, validated.path);
  if (current.editId === validated.editId) {
    const pending = await db.prepare(
      'SELECT 1 FROM account_sync_mirror WHERE uid=? AND scope=? AND doc_path=? AND done=0 LIMIT 1')
      .bind(uid, validated.scope, validated.path).first();
    let snapshot = false;
    try { snapshot = await accountSyncSnapshotExists(env, uid, validated.scope, validated.path); }
    catch (error) { console.warn('Account sync R2 snapshot check:', error); }
    return json({ ok: true, revision: current.revision, mirrored: !pending,
      snapshot, duplicate: true, queued: !!pending }, 200, request, env);
  }
  if (validated.base !== null && current.revision > validated.base) {
    return json({ ok: false, code: 'conflict', revision: current.revision,
      error: 'A newer cloud revision exists. Reload and retry.' }, 409, request, env);
  }
  // The first backup write often follows a successful Firestore write whose
  // revision D1 has never seen. Adopt that revision as the baseline instead of
  // refusing the edit with a false conflict.
  const revision = Math.max(current.revision, Number(validated.base) || 0) + 1;
  const patch = validated.kind === 'studio'
    ? { value: validated.raw, revision, editId: validated.editId, updatedAt: accountSyncNow() }
    : validated.patch;
  const value = { ...current.value, ...patch };
  const updatedAt = accountSyncNow();
  await db.batch([
    db.prepare('INSERT INTO account_sync_state (uid,scope,doc_path,revision,edit_id,value_json,updated_at) ' +
      'VALUES (?,?,?,?,?,?,?) ON CONFLICT(uid,scope,doc_path) DO UPDATE SET ' +
      'revision=excluded.revision,edit_id=excluded.edit_id,value_json=excluded.value_json,updated_at=excluded.updated_at')
      .bind(uid, validated.scope, validated.path, revision, validated.editId, JSON.stringify(value), updatedAt),
    db.prepare('INSERT INTO account_sync_mirror (uid,scope,doc_path,patch_json,next_at,last_error) ' +
      'VALUES (?,?,?,?,?,?)')
      .bind(uid, validated.scope, validated.path, JSON.stringify(patch), Date.now(), '')
  ]);
  let snapshot = false;
  try { snapshot = await accountSyncSnapshot(env, uid, validated.scope, validated.path,
    { uid, scope: validated.scope, path: validated.path, revision, value, updatedAt }); }
  catch (error) { console.warn('Account sync R2 snapshot:', error); }
  const queueRow = await db.prepare(
    'SELECT id FROM account_sync_mirror WHERE uid=? AND scope=? AND doc_path=? AND done=0 ORDER BY id DESC LIMIT 1')
    .bind(uid, validated.scope, validated.path).first();
  let mirrored = false;
  let mirrorError = '';
  try {
    const result = await accountSyncMirrorOnce(env,
      { uid, scope: validated.scope, path: validated.path, patch, revision }, db);
    mirrored = !!result.done;
    mirrorError = result.error || '';
  } catch (error) { mirrorError = error.message; }
  if (queueRow) {
    if (mirrored) {
      await db.prepare('UPDATE account_sync_mirror SET done=1,last_error=NULL WHERE id=?')
        .bind(queueRow.id).run();
    } else {
      await db.prepare('UPDATE account_sync_mirror SET attempts=attempts+1,next_at=?,last_error=? WHERE id=?')
        .bind(Date.now() + 5 * 60 * 1000, String(mirrorError || 'Mirror queued.').slice(0, 400), queueRow.id).run();
    }
  }
  return json({ ok: true, revision, mirrored, queued: !mirrored, snapshot,
    mirrorError, mirrorQueued: !mirrored }, 200, request, env);
}
async function accountSyncEnsureSnapshot(env, db, row) {
  try {
    if (await accountSyncSnapshotExists(env, row.uid, row.scope, row.doc_path)) return;
    const state = await db.prepare(
      'SELECT revision,value_json,updated_at FROM account_sync_state WHERE uid=? AND scope=? AND doc_path=?')
      .bind(row.uid, row.scope, row.doc_path).first();
    if (!state) return;
    let value = {};
    try { value = JSON.parse(state.value_json || '{}'); } catch (_) {}
    await accountSyncSnapshot(env, row.uid, row.scope, row.doc_path, {
      uid: row.uid, scope: row.scope, path: row.doc_path,
      revision: Number(state.revision) || 0, value, updatedAt: String(state.updated_at || '')
    });
  } catch (error) { console.warn('Account sync queued R2 snapshot:', error); }
}
async function accountSyncRunMirror(env, uid) {
  const db = accountSyncDb(env);
  if (!db || !env.FIREBASE_SERVICE_ACCOUNT) return { retried: 0, pending: 0 };
  const allOwners = !uid;
  const query = allOwners
    ? 'SELECT * FROM account_sync_mirror WHERE done=0 AND next_at<=? ORDER BY id LIMIT 100'
    : 'SELECT * FROM account_sync_mirror WHERE uid=? AND done=0 AND next_at<=? ORDER BY id LIMIT 25';
  const result = allOwners
    ? await db.prepare(query).bind(Date.now()).all()
    : await db.prepare(query).bind(uid, Date.now()).all();
  let retried = 0;
  for (const row of (result.results || [])) {
    let patch = {};
    try { patch = JSON.parse(row.patch_json || '{}'); } catch (_) {}
    let outcome;
    try {
      outcome = await accountSyncMirrorOnce(env,
        { uid: row.uid, scope: row.scope, path: row.doc_path, patch }, db);
    } catch (error) { outcome = { done: false, error: error.message }; }
    if (outcome.done) {
      await accountSyncEnsureSnapshot(env, db, row);
      await db.prepare('UPDATE account_sync_mirror SET done=1,last_error=NULL WHERE id=?').bind(row.id).run();
      retried += 1;
    } else {
      const attempts = Number(row.attempts || 0) + 1;
      const nextAt = Date.now() + Math.min(60 * 60 * 1000, 5 * 60 * 1000 * (2 ** Math.min(attempts, 5)));
      await db.prepare('UPDATE account_sync_mirror SET attempts=?,next_at=?,last_error=? WHERE id=?')
        .bind(attempts, nextAt, String(outcome.error || 'Mirror queued.').slice(0, 400), row.id).run();
    }
  }
  const pendingRow = allOwners
    ? await db.prepare('SELECT COUNT(*) AS count FROM account_sync_mirror WHERE done=0').first()
    : await db.prepare('SELECT COUNT(*) AS count FROM account_sync_mirror WHERE uid=? AND done=0').bind(uid).first();
  return { retried, pending: Number(pendingRow?.count || 0) };
}
async function accountSyncRetry(request, env) {
  const uid = await accountSyncUser(request, env);
  const cronSecret = String(request.headers.get('x-account-sync-secret') || '');
  const cron = !uid && !!env.ACCOUNT_SYNC_CRON_SECRET && cronSecret === env.ACCOUNT_SYNC_CRON_SECRET;
  // A Worker-to-Worker cron call has no browser Origin; everything else must
  // come from the official BIG LWA site.
  if (!cron) requireOrigin(request, env);
  if (!uid && !cron) return json({ error: 'Sign in to retry account sync.' }, 401, request, env);
  const db = accountSyncDb(env);
  if (!db) return json({ error: 'Durable account storage is not configured on this Worker yet.' }, 503, request, env);
  const result = await accountSyncRunMirror(env, cron ? '' : uid);
  return json({ ok: true, ...result }, 200, request, env);
}
