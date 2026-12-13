// Covers TikTok's Connect button speaking up on insecure pages and reaching the
// /tiktok/start redirect with a valid PKCE challenge, mirroring how Pinterest now
// works.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFileSync } from "node:fs";

const tiktok = readFileSync(new URL("./tiktok-orbit.js", import.meta.url), "utf8");
const index = readFileSync(new URL("./index.html", import.meta.url), "utf8");

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}  ${extra}`); }
}

console.log("=== TIKTOK CONNECT DOES NOT DIE SILENTLY ===");
check("connect guards the secure context it needs for PKCE", tiktok.includes("if (!crypto.subtle) throw new Error('TikTok needs a secure page"));
check("health is still checked first", tiktok.includes("const health = await api('health');"));
check("the oauth start uses the stable Studio Orbit return route", tiktok.includes("location.assign(API + '/tiktok/start?challenge=' + encodeURIComponent(challenge) + '&return_to=' + encodeURIComponent(location.origin + '/studio?view=orbit&orbit_return=1'))"));
check("the verifier is remembered for the handoff", tiktok.includes("sessionStorage.setItem('tt_verifier', verifier)"));

console.log("\n=== THE NEW SCRIPT IS SERVED ===");
check("the TikTok script has a cache-busting version", /tiktok-orbit\.js\?v=/.test(index));

const worker = readFileSync(new URL('./cloudflare-worker-instagram.js',import.meta.url),'utf8');
const connections = readFileSync(new URL('./orbit-connections.js',import.meta.url),'utf8');
const pages = readFileSync(new URL('./module-pages.js',import.meta.url),'utf8');
check("base TikTok login stays basic until optional scopes are approved",
 worker.includes("const approved=['user.info.basic']")&&
 worker.includes("if(env.TIKTOK_VIDEO_LIST_APPROVED==='true')approved.push('video.list')")&&
 worker.includes("if(env.TIKTOK_USER_STATS_APPROVED==='true')approved.push('user.info.stats')"));
// Exercise the profile route with isolated provider responses for each grant.
async function profileWith(scope, statsUser, statsStatus = 200) {
  const requests = [];
  const session = {scope, expiresAt: Date.now() + 600000, access_token: 'fixture'};
  const env = {
    SITE_URL: 'https://biglwa.com', TIKTOK_CLIENT_KEY: 'fixture', TIKTOK_CLIENT_SECRET: 'fixture',
    OAUTH_SESSIONS: {get: async () => session}
  };
  const fetch = async resource => {
    const fields = new URL(resource).searchParams.get('fields');
    requests.push(fields);
    const stats = fields.includes('follower_count');
    return Response.json({data: {user: stats ? statsUser : {open_id: 'owner'}}},
      {status: stats ? statsStatus : 200});
  };
  const route = vm.runInNewContext(worker.replace('export default {', 'const handler = {') + '\nttRoute',
    {URL, Response, Date, fetch});
  const response = await route(new Request('https://worker.test/tiktok/profile', {
    headers: {Origin: env.SITE_URL, Authorization: 'Bearer ' + 'x'.repeat(43)}
  }), env);
  assert.equal(response.status, 200);
  return {profile: await response.json(), requests};
}
const basicOnly = await profileWith('user.info.basic');
assert.equal(basicOnly.requests.length, 1);
assert.equal(basicOnly.profile.syncStatus.stats, 'not_granted');
assert.equal(basicOnly.profile.follower_count, undefined);
for (const [user, status, expected] of [
  [{open_id: 'owner', follower_count: 0}, 200, 0],
  [{open_id: 'owner', follower_count: 12}, 200, 12],
  [{open_id: 'different', follower_count: 42}, 200, undefined],
  [{}, 503, undefined]
]) {
  const {profile} = await profileWith('user.info.basic,user.info.stats', user, status);
  assert.equal(profile.open_id, 'owner');
  assert.equal(profile.follower_count, expected);
  assert.equal(profile.syncStatus.stats, expected === undefined ? 'unavailable' : 'synced');
}
check("TikTok token request explicitly sends form encoding",
 worker.includes("'Content-Type':'application/x-www-form-urlencoded'")&&worker.includes("body.set('redirect_uri', String(params.redirect_uri))"));
check("token errors preserve TikTok support log ID but no secrets",
 worker.includes("TikTok log ID: ")&&worker.includes("token.log_id"));
check("failed code exchanges redirect back to Orbit instead of raw JSON",
 worker.includes("destination.searchParams.set('tiktok_error', (error.publicMessage")&&worker.includes("return ttRedirect(destination.href, '');"));
check("secure TikTok callback uses original trusted domain",
 worker.includes("const destination = new URL(ttReturnUrl(saved.returnTo,env))"));
check("TikTok returns meaningful provider error",
 worker.includes("url.searchParams.get('error_description')"));
check("handoff must attach to a verified Firebase user",
 worker.includes("if(!firebaseUid)ttFail('Sign in to Big LWA"));
check("TikTok account can restore its session across devices",
 worker.includes("path === '/tiktok/session/account'"));
check("session handoff includes Firebase ID token",
 tiktok.includes("handoff:pending.handoff,verifier,firebaseIdToken:token"));
check("frontend uses the account-bound handoff confirmation without a second KV read",
 tiktok.includes("!result.session||!result.persisted")&&
 tiktok.includes("initializing=finishConnection().finally")&&
 !tiktok.includes("verified.session!==result.session"));
check("TikTok session is tied to signed-in UID",
 tiktok.includes("KEY + ':' + authUid"));
check("Orbit updates from verified TikTok session",
 pages.includes("biglwa:tiktok-status")&&pages.includes("tt?.connected&&tt.uid"));
check("connection hub can recover TikTok session by Firebase UID",
 connections.includes("async function recoverTikTokSession(uid)")&&connections.includes('source.id === "tiktok"'));

check("TikTok-only myfeed panel is retired",tiktok.includes("function renderTikTokFeedImporter()")&&!tiktok.includes("Save to myfeed drafts")&&tiktok.includes("forEach(node=>node.remove())"));
check("TikTok inline videos use the official embedded player",tiktok.includes("data-tiktok-play-video")&&tiktok.includes("https://www.tiktok.com/player/v1/"));
check("expired browser TikTok sessions are not allowed to mask valid account sessions",
 tiktok.includes("async function recoverAccountSession(firebaseToken)")&&
 tiktok.includes("const expired=getSession();")&&
 tiktok.includes("save('');")&&
 tiktok.includes("const recovered=await recoverAccountSession(token);")&&
 tiktok.includes("if(!recovered||recovered===expired)"));
check("provider OAuth errors survive startup and remain visible in Orbit",
 tiktok.includes("lastError='';")&&
 tiktok.includes("status.dataset.tiktokMessage='1'")&&
 tiktok.includes("status.textContent='TikTok: '+message")&&
 tiktok.includes("if(!connected&&lastError)"));
check("user-specific stale TikTok handoffs are cleaned after expiry",
 tiktok.includes("sessionStorage.removeItem(PENDING_KEY)")&&
 tiktok.includes("sessionStorage.removeItem('tt_verifier')"));
for(const shell of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
 const html=readFileSync(new URL('./'+shell,import.meta.url),'utf8');
 check(shell+" loads the fixed TikTok recovery code",
  html.includes("tiktok-orbit.js?v=20261114-session-repair-2"));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

console.log("\n=== PUBLIC-PROFILE VIDEO IMPORT FALLBACK ===");
check("saving the primary TikTok profile URL retries discovery for the same signed-in Big LWA owner",
 tiktok.includes("window.addEventListener('biglwa:orbit-links-synced',event=>")&&
 tiktok.includes("detail.uid!==authUid")&&
 tiktok.includes("syncPublicTikTokPosts(true)"));
check("a saved profile URL is checked against an OAuth-verified username when available",
 tiktok.includes("claimed&&claimed.toLowerCase()!==linkedHandle.toLowerCase()")&&
 tiktok.includes("does not match the account authenticated by TikTok"));
check("public import is retried after an upstream fetch failure instead of being cached as complete",
 tiktok.indexOf("lastPublicLookup=key;publicLookupAt=Date.now()")>
 tiktok.indexOf("const imported=published+drafts"));
check("an empty video.list response also tries the safe public-profile import path",
 tiktok.includes("if(videoPermissionPending||!videos.length)")&&
 tiktok.includes("await syncPublicTikTokPosts(force)"));
check("limited-scope public imports stay drafts unless the provider handle is OAuth-verified",
 tiktok.includes("matchedAuthorizedTikTokPublicProfile:providerMatched")&&
 tiktok.includes("},{publishToCollective:providerMatched})"));
check("successful public imports tell MyFeed to open and refresh its draft tray",
 tiktok.includes("biglwa:tiktok-draft-ready")&&
 tiktok.includes("detail:{source:'tiktok',publicProfile:true,uid:owner,handle,imported,existing,failed}"));
check("the import result reports saved drafts, existing records and failed saves",
 tiktok.includes("public TikTok video(s) saved to MyFeed drafts")&&
 tiktok.includes("already saved")&&tiktok.includes("could not be saved to MyFeed"));
check("Orbit explains the public profile URL fallback when video.list is unavailable",
 pages.includes("Add your public TikTok profile with Link via URL to import publicly available videos into MyFeed drafts for review.")&&
 pages.includes("save them to your MyFeed drafts for review"));
