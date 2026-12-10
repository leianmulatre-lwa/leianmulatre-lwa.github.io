/* BIGLWA Orbit connections
 *
 * Mirrors every connected Orbit source onto the member's own account so the connection
 * is visible and manageable from Settings and on their profile, rather than existing
 * only inside the browser that authorised it.
 *
/* Only public profile details are written. The provider session is a bearer credential
 * equivalent to a password: putting it in Firestore would place it behind a read rule
 * that governs more than just this member, so it stays in local storage. If that is lost,
 * the member reconnects; nothing is exposed by losing it.
 *
 * A connection recorded on the account outlives the device that made it. That is the
 * point of storing it: another device shows the connection and can be re-authorised, but
 * it must never treat its own missing local credential as a reason to erase the record.
 */
import { identity, onIdentityChange, startIdentity } from "./account-identity.js";

const WORKER = "https://api.biglwa.com";

const SOURCES = [
  {
    id: "instagram",
    label: "Instagram",
    sessionKey: "biglwaInstagramSession",
    profile: "/instagram/profile",
    client: "__biglwaInstagramOrbit",
    read: (p) => ({
      username: p.username,
      sourceUserId: p.id||p.user_id,
      name: p.name,
      avatarUrl: p.profile_picture_url,
      followers: p.followers_count,
      mediaCount: p.media_count,
      link: p.username ? "https://www.instagram.com/" + encodeURIComponent(p.username) + "/" : "https://www.instagram.com/"
    })
  },
  {
    id: "tiktok",
    label: "TikTok",
    sessionKey: "biglwaTikTokSession",
    profile: "/tiktok/profile",
    client: "__biglwaTikTokOrbit",
    read: (p) => ({
      username: p.username || '',
      sourceUserId: p.open_id,
      name: p.display_name,
      avatarUrl: p.avatar_url,
      followers: p.follower_count,
      following: p.following_count,
      mediaCount: p.video_count,
      likes: p.likes_count,
      link: p.username ? "https://www.tiktok.com/@" + encodeURIComponent(p.username) : "https://www.tiktok.com/"
    })
  },
  {
    id: "pinterest",
    label: "Pinterest",
    sessionKey: "biglwaPinterestSession",
    profile: "/pinterest/profile",
    boardsUrl: "/pinterest/boards",
    client: "__biglwaPinterest",
    read: (p) => ({
      username: p.username,
      name: p.business_name || p.username,
      avatarUrl: p.profile_image,
      followers: p.follower_count,
      monthlyViews: p.monthly_views,
      link: p.username ? "https://www.pinterest.com/" + encodeURIComponent(p.username) + "/" : "https://www.pinterest.com/"
    })
  }
];

const clean = (v) => String(v == null ? "" : v).trim();
const editId = () => String(globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2));

/* Both the other sources keep their credential in local storage, and Pinterest now does
   too, but a session left behind by an older build is still worth finding. */
function readSession(key, accountUid) {
  // The Pinterest session is bound to a Firebase UID; never read another person's
  // credential from the previous global browser-storage slot.
  const uid = accountUid || identity()?.uid;
  const scoped = ["biglwaPinterestSession","biglwaTikTokSession","biglwaInstagramSession"].includes(key)
    ? (uid ? key + ":" + uid : "")
    : key;
  if (!scoped) return "";
  for (const store of [localStorage, sessionStorage]) {
    try { const value = store.getItem(scoped); if (value) return value; }
    catch { /* storage disabled */ }
  }
  return "";
}
async function recoverInstagramSession(uid) {
  try{
    const {auth}=await firebase();
    await auth.authStateReady();
    if(!uid||auth.currentUser?.uid!==uid)return "";
    const firebaseIdToken=await auth.currentUser.getIdToken();
    const response=await fetch(WORKER+"/session/account",{
      headers:{Authorization:"Bearer "+firebaseIdToken}
    });
    if(!response.ok)return "";
    const body=await response.json().catch(()=>({}));
    if(!body?.connected||!body.session)return "";
    try{localStorage.setItem("biglwaInstagramSession:"+uid,body.session)}catch{}
    return body.session;
  }catch{return ""}
}
async function recoverTikTokSession(uid) {
  try{
    const {auth}=await firebase();
    await auth.authStateReady();
    if(!uid||auth.currentUser?.uid!==uid)return "";
    const token=await auth.currentUser.getIdToken();
    const response=await fetch(WORKER+"/tiktok/session/account",{headers:{Authorization:"Bearer "+token}});
    if(!response.ok)return "";
    const data=await response.json();
    if(!data?.connected||!data.session)return "";
    try{localStorage.setItem("biglwaTikTokSession:"+uid,data.session)}catch{}
    return data.session;
  }catch{return ""}
}
async function recoverPinterestSession(uid) {
  try {
    const { auth } = await firebase();
    await auth.authStateReady();
    if (!uid || auth.currentUser?.uid !== uid) return "";
    const token = await auth.currentUser.getIdToken();
    const result = await fetch(WORKER + "/pinterest/session/account", {
      headers: { Authorization: "Bearer " + token }
    });
    if (!result.ok) return "";
    const payload = await result.json();
    if (!payload?.connected || !payload.session) return "";
    try { localStorage.setItem("biglwaPinterestSession:" + uid, payload.session); } catch { }
    return payload.session;
  } catch (error) {
    console.warn("Pinterest account recovery:", error);
    return "";
  }
}

let refs;
async function firebase() {
  if (!refs) {
    const [{ initializeApp, getApps }, { getFirestore, doc, getDoc, setDoc, serverTimestamp }, { getAuth }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js")
    ]);
    const app = getApps()[0] || initializeApp({
      apiKey: "AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY",
      authDomain: "biglwa.firebaseapp.com",
      projectId: "biglwa",
      appId: "1:83232670555:web:e04927b20458390b3b507e"
    });
    refs = { db: getFirestore(app), auth: getAuth(app), doc, getDoc, setDoc, serverTimestamp };
  }
  return refs;
}

const listeners = [];
let current = {}, currentUid="";

export function onConnectionsChange(fn) {
  listeners.push(fn);
  fn(current);
}

function emit() {
  listeners.forEach((fn) => {
    try { fn(current); } catch { /* a listener must not stop the others */ }
  });
}

export function connections() { return current; }

export function connectedIds() {
  return SOURCES.filter((s) => current[s.id]).map((s) => s.id);
}

/* Pulls one source's profile through the Worker and stores the readable parts.
   The result says which of three things happened, because only one of them should remove
   the connection from the account:
     updated     the provider answered and the account accepted the record
     save-failed the provider answered, but the account write failed; keep the
                 local record visible while marking account sync as pending
     stale       the provider could not be reached, so the stored record is kept
     rejected    the provider refused the credential, so the connection is gone
   A device with no local credential never gets this far: it keeps what the account says
   and reports the connection as needing to be re-authorised here. */
async function syncSource(source, uid) {
  // The account-linked Worker is authoritative for Instagram credentials;
  // local storage is only an optional per-device cache.
  let session=source.id==="instagram"
    ? await recoverInstagramSession(uid)
    : readSession(source.sessionKey,uid);
  if(!session && source.id==="instagram")session=readSession(source.sessionKey,uid);
  if (!session && source.id === "pinterest") session = await recoverPinterestSession(uid);
  if (!session && source.id === "tiktok") session = await recoverTikTokSession(uid);
  if (!session) return { outcome: "no-session" };
  let headers = { Authorization: "Bearer " + session };
  let profile;
  try {
    const response = await fetch(WORKER + source.profile, { headers });
    if([401,403].includes(response.status) && source.id==="instagram"){
      // Recheck the account instead of deleting its public connection merely
      // because a cached browser token or provider request expired.
      session=await recoverInstagramSession(uid);
      if(!session)return {outcome:"no-session"};
      headers={Authorization:"Bearer "+session};
      const retry=await fetch(WORKER+source.profile,{headers});
      if([401,403].includes(retry.status))return {outcome:"no-session"};
      if(!retry.ok)return {outcome:"stale"};
      profile=await retry.json();
    }else if (response.status === 401 && ["pinterest","tiktok"].includes(source.id)) {
      // A stale local credential is not proof that the account was disconnected.
      try { localStorage.removeItem(source.sessionKey + ":" + uid); } catch {}
      session = source.id==='tiktok'?await recoverTikTokSession(uid):await recoverPinterestSession(uid);
      if (!session) return { outcome: "no-session" };
      headers = { Authorization: "Bearer " + session };
      const retry = await fetch(WORKER + source.profile, { headers });
      if (retry.status === 401) {
        // Pinterest grant expiry requires reconnect, not removing the account link.
        try { localStorage.removeItem(source.sessionKey + ":" + uid); } catch {}
        return { outcome: "no-session" };
      }
      if (!retry.ok) return { outcome: "stale" };
      profile = await retry.json();
    } else {
      if (response.status === 401) return { outcome: "rejected" };
      if (!response.ok) return { outcome: "stale" };
      profile = await response.json();
    }
  } catch {
    /* A network blip must not delete a working connection. */
    return { outcome: "stale" };
  }
  if (!profile || typeof profile !== "object") return { outcome: "stale" };

  const details = source.read(profile);
  // A successful basic-profile call is not proof that a provider returned its
  // optional follower metrics. Reuse only this *same account's* last verified
  // value; missing fields must never become zero or erase an older count.
  const count = value => value!==null&&value!==undefined&&value!==''&&
    Number.isSafeInteger(Number(value))&&Number(value)>=0?Number(value):null;
  const old=current[source.id];
  // TikTok's stable open_id survives changes to the visible display name.
  const sameAccount=!!old&&(
    details.sourceUserId&&old.sourceUserId?clean(details.sourceUserId)===clean(old.sourceUserId):
    !!details.username&&clean(old.username).toLowerCase()===clean(details.username).toLowerCase()
  );
  const followers=count(details.followers);
  const preserved=sameAccount?count(old.stats?.followers):null;
  const stats = {
    followers: followers ?? preserved,
    following: count(details.following)??(sameAccount?count(old.stats?.following):null),
    mediaCount: count(details.mediaCount)??(sameAccount?count(old.stats?.mediaCount):null),
    likes: count(details.likes)??(sameAccount?count(old.stats?.likes):null),
    monthlyViews: source.id==='pinterest'?(count(details.monthlyViews)??(sameAccount?count(old.stats?.monthlyViews):null)):null,
    boards: sameAccount?count(old.stats?.boards):null,
    pins: sameAccount?count(old.stats?.pins):null
  };

  /* Pinterest does not put board or pin counts on the account, only on the boards list,
     and the count is the whole reason the connection is worth keeping. */
  if (source.boardsUrl) {
    try {
      const response = await fetch(WORKER + source.boardsUrl, { headers });
      if (response.ok) {
        const data = await response.json();
        const boards = Array.isArray(data) ? data : (data && data.items) || [];
        stats.boards = boards.length;
        stats.pins = boards.reduce((total, b) => total + (Number(b && b.pin_count) || 0), 0) || null;
      }
    } catch { /* the profile alone is still worth storing */ }
  }

  const record = {
    id: source.id,
    label: source.label,
    username: clean(details.username||(sameAccount?old.username:'')),
    sourceUserId: clean(details.sourceUserId||(sameAccount?old.sourceUserId:'')),
    name: clean(details.name),
    avatarUrl: clean(details.avatarUrl),
    link: clean((!details.username&&sameAccount?old.link:'')||details.link),
    stats,
    syncStatus:{identity:'verified',stats:followers!==null?'synced':preserved!==null?'last_known':profile.syncStatus?.stats||'unavailable'},
    connectedAt: sameAccount?old.connectedAt||new Date().toISOString():new Date().toISOString(),
    // lastCheckedAt tracks the account profile request, while countCheckedAt
    // tracks the most recent actual follower response (not a basic-only call).
    lastCheckedAt: new Date().toISOString(),
    countCheckedAt: followers!==null?new Date().toISOString():
      (sameAccount?String(old.countCheckedAt||old.lastCheckedAt||''):'')
  };
  const persisted = await write(uid, source.id, record);
  if (!persisted) {
    // The provider really answered, but the account did not accept the record.
    // Do not call this a complete connection: another device would see nothing.
    window.dispatchEvent(new CustomEvent("biglwa:orbit-connection-save-error", { detail: { source: source.id } }));
    return { outcome: "save-failed", record };
  }
  return { outcome: "updated", record };
}

async function write(uid, id, record) {
  if (!uid) return false;
  try {
    const { db, doc, setDoc, serverTimestamp } = await firebase();
    await setDoc(doc(db, "users", uid), { connections: { [id]: record }, updatedAt: serverTimestamp() }, { merge: true });
    return true;
  } catch (error) {
    console.warn("BIG LWA could not persist Orbit connection:", id, error);
    // Firestore quota is not a reason to lose a verified provider connection.
    // The durable Worker outbox keeps the same owner-only record until the
    // Firestore mirror catches up.
    const fallback = window.BigLWAAccountSync;
    if (fallback?.save) {
      const result = await fallback.save({ uid, scope: "user", path: "users/" + uid,
        value: { connections: { [id]: record } }, editId: editId() });
      if (result.ok || result.queued) return true;
    }
    return false;
  }
}

/* ---------------------------------------------------------------------------
 * The public half.
 *
 * The account document is owner-only, so a visitor cannot see a member's connections from
 * there, and that is the right place for them: it holds counts, check times, and records
 * that outlive the device. A visitor should see the links and nothing else.
 *
 * So the links are mirrored into the already-public usernames document, and only the
 * links: a label, a handle, and an https address on the provider's own host. Counts, the
 * last-checked time, and the needs-reauth marker are all left behind. A visitor learns where
 * a member is, and nothing about how their account is wired.
 *
 * This is published rather than opt-in, because a link a member chose to put on their
 * profile is the whole point of a profile. A member who does not want a link on their
 * profile unlinks the account in Settings, which removes it here too.
 * ----------------------------------------------------------------------- */

/* A public link is only ever one of the provider hosts we already talk to. Anything else is
   dropped rather than echoed, so this mirror cannot become a way to publish an arbitrary
   address on someone's profile. */
const PUBLIC_HOSTS = {
  instagram: ["instagram.com", "www.instagram.com"],
  threads: ["threads.com", "www.threads.com", "threads.net", "www.threads.net"],
  tiktok: ["tiktok.com", "www.tiktok.com"],
  pinterest: ["pinterest.com", "www.pinterest.com"],
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com"],
  facebook: ["facebook.com", "www.facebook.com", "fb.com", "www.fb.com"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
  snapchat: ["snapchat.com", "www.snapchat.com"],
  twitch: ["twitch.tv", "www.twitch.tv"],
  deviantart: ["deviantart.com", "www.deviantart.com"],
  tumblr: ["tumblr.com", "www.tumblr.com"]
};

function publicLink(id, record) {
  const raw = clean(record && record.link);
  if (!raw) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const allowed=(PUBLIC_HOSTS[id]||[]).includes(host)
    || ((id==='tumblr' && host.endsWith('.tumblr.com')) || (id==='snapchat' && host.endsWith('.snapchat.com')));
  // A Tumblr subdomain's root is itself a valid public blog; other
  // provider roots are not account profiles.
  const tumblrBlogRoot=id==='tumblr'&&host.endsWith('.tumblr.com')&&host!=='www.tumblr.com';
  if(!allowed || ((!url.pathname || url.pathname==='/') && !tumblrBlogRoot))return null;
  return {
    id,
    label: clean(record.label) || id,
    handle: clean(record.username),
    url: url.href
  };
}

async function mirrorPublic(uid, records) {
  if (!uid) return;
  const fallback = window.BigLWAAccountSync;
  let accountData = null;
  let prior = {};
  let firestore = null;
  let fromDurable = false;
  try {
    firestore = await firebase();
    const account = await firestore.getDoc(firestore.doc(firestore.db, "users", uid));
    if (account.exists()) accountData = account.data();
  } catch { /* quota and offline errors are handled by the durable account state */ }
  if (!accountData && fallback?.state) {
    try {
      const state = await fallback.state();
      accountData = state?.user?.["users/" + uid]?.value || null;
      if (accountData) {
        const name = clean(accountData.usernameLower || accountData.username);
        prior = state?.public?.["usernames/" + name]?.value?.socials || {};
        fromDurable = true;
      }
    } catch { /* the public mirror remains a convenience */ }
  }
  if (!accountData) return;
  const username = clean(accountData.usernameLower || accountData.username);
  if (!username) return;

  const socials = {};
  // The Orbit profile tab saves manually selected links separately from OAuth.
  // Publish only provider-host links, not tokens, counts or account IDs.
  for (const [id, url] of Object.entries(accountData.orbitLinks || {})) {
    const link=publicLink(id,{link:url,label:id});
    if(link)socials[id]=link;
  }
  for (const [id, record] of Object.entries(accountData.orbitConnectedProfiles || {})) {
    const link=publicLink(id,record);
    if(link)socials[id]=link;
  }
  for (const [id, record] of Object.entries(records || {})) {
    // A provider that could not be saved to the owner's account must not be
    // published as if it were a durable connection.
    if (record?.accountSaveFailed) continue;
    const link = publicLink(id, record);
    if (link) socials[id] = link;
  }
  const sorted=value=>JSON.stringify(Object.keys(value).sort().map(key=>[key,value[key]?.url,value[key]?.handle,value[key]?.label]));
  if(sorted(prior)===sorted(socials))return;
  const writeDurable=async()=>{
    if (!fallback?.save) return false;
    const result = await fallback.save({ uid, scope: "public",
      path: "usernames/" + username, value: { socials }, editId: editId() });
    return !!(result.ok || result.queued);
  };
  const writeFirestore=async()=>{
    /* The public mirror is a convenience. Not being able to reach it must not disturb the
       connection itself, which has already been recorded on the account. */
    try {
      if (!firestore) firestore = await firebase();
      const ref=firestore.doc(firestore.db,"usernames",username);
      if (!Object.keys(prior).length) prior = (await firestore.getDoc(ref)).data()?.socials || {};
      if(sorted(prior)!==sorted(socials))await firestore.setDoc(ref,{socials,updatedAt:firestore.serverTimestamp()},{mergeFields:['socials','updatedAt']});
      return true;
    } catch { return false; }
  };
  // Firestore stays the first writer whenever it is readable. If its quota is
  // already exhausted, or the owner record only exists in D1, use the durable
  // outbox instead so the public link is not silently lost.
  if (fromDurable) { await writeDurable(); return; }
  if (await writeFirestore()) return;
  await writeDurable();
}

/* Reads what the account already records, so a connection made on another device is
   visible before this device has refreshed it from the provider. */
async function load(uid) {
  if(currentUid!==uid){current={};currentUid=uid;emit()}
  if (!uid) return;
  let stored = {};
  try {
    const { db, doc, getDoc } = await firebase();
    const snap = await getDoc(doc(db, "users", uid));
    stored = snap.exists() ? (snap.data().connections || {}) : {};
  } catch { stored=current; }
  if(currentUid!==uid)return;
  current = stored && typeof stored === "object" ? stored : {};
  emit();
  await refresh(uid);
}

let refreshing = null;
export function refresh(uid) {
  const who = uid || identity()?.uid;
  if (!who) return Promise.resolve(current);
  if (refreshing) return refreshing;
  refreshing = (async () => {
    for (const source of SOURCES) {
      const { outcome, record } = await syncSource(source, who);
      if(identity()?.uid!==who)break;
      const next = { ...current };
      if (outcome === "save-failed") {
        // Keep the verified provider details for this tab, but never claim the
        // account has them. The badge in Orbit says the save is still pending.
        next[source.id] = { ...record, accountSaveFailed: true };
      } else if (outcome === "updated") {
        next[source.id] = record;
      } else if (outcome === "rejected") {
        /* The provider itself said this credential is dead, so the account should stop
           advertising it. */
        delete next[source.id];
        clearStored(who, source.id);
      } else {
        /* "no-session" keeps what the account recorded: this device simply has not been
           authorised, which is not evidence the connection is gone. "stale" keeps the last
           known good record for the same reason. */
        if (next[source.id]) next[source.id] = { ...next[source.id], needsReauth: outcome === "no-session" || !!next[source.id].needsReauth };
      }
      current = next;
      emit();
    }
    /* Mirrored once per pass rather than per source: three links arriving separately would
       make a visitor's profile flicker through a half-published state. */
    if(identity()?.uid===who)await mirrorPublic(who, current);
    refreshing = null;
    return current;
  })();
  return refreshing;
}

/* Refresh a single newly authorized source immediately rather than waiting for
 * a full Instagram/TikTok/Pinterest pass already in progress. */
export async function refreshSource(id, uid) {
  const who = uid || identity()?.uid;
  const source = SOURCES.find(entry => entry.id === id);
  if (!who || !source) return { outcome: "no-session" };
  const { auth } = await firebase();
  await auth.authStateReady();
  if (auth.currentUser?.uid !== who) return { outcome: "no-session" };
  const result = await syncSource(source, who);
  if (auth.currentUser?.uid !== who) return { outcome: "no-session" };
  const next = { ...current };
  if (result.outcome === "save-failed") next[id] = { ...result.record, accountSaveFailed: true };
  else if (result.outcome === "updated") next[id] = result.record;
  else if (result.outcome === "rejected") {
    delete next[id];
    await clearStored(who, id);
  } else if (next[id]) {
    next[id] = { ...next[id], needsReauth: result.outcome === "no-session" || !!next[id].needsReauth };
  }
  current = next;
  emit();
  await mirrorPublic(who, next);
  return result;
}

/* Provider clients that do not use the main Worker profile routes (currently
   personal Facebook) still need their verified connection to land in the same
   account record as Instagram, TikTok and Pinterest. */
export async function recordProvider(uid, id, record) {
  const who = uid || identity()?.uid;
  if (!who || !record) return false;
  /* A refresh timer should not rewrite the same record forever. Verification time
     changes on every pass; everything that describes the connection does not. */
  const comparable = value => {
    if (!value) return "";
    const { lastVerifiedAt, ...rest } = value;
    return JSON.stringify(rest);
  };
  if (comparable(current[id]) === comparable(record)) return true;
  const saved = await write(who, id, record);
  if (!saved) {
    window.dispatchEvent(new CustomEvent("biglwa:orbit-connection-save-error", { detail: { source: id } }));
    return false;
  }
  current = { ...current, [id]: record };
  emit();
  await mirrorPublic(who, current);
  return true;
}

async function clearStored(uid, id) {
  try {
    const { db, doc, setDoc, serverTimestamp } = await firebase();
    await setDoc(doc(db, "users", uid), { connections: { [id]: null }, updatedAt: serverTimestamp() }, { merge: true });
  } catch {
    const fallback = window.BigLWAAccountSync;
    if (fallback?.save) void fallback.save({ uid, scope: "user", path: "users/" + uid,
      value: { connections: { [id]: null } }, editId: editId() });
  }
}

/* Forgets a connection on the account and this device. The provider is asked to end the
   grant as well, so the credential it was holding stops working even before the browser
   drops it, and then both copies of the session key are cleared. */
export async function forget(id) {
  const source = SOURCES.find((s) => s.id === id);
  /* Providers outside SOURCES (notably Facebook personal) manage their own
     session keys, but their account and public records must still be removed. */
  if (source) {
    const session = readSession(source.sessionKey);
    if (session) {
      try {
        const pinterestBody = id === "pinterest"
          ? JSON.stringify({ firebaseIdToken: await (await firebase()).auth.currentUser?.getIdToken() })
          : null;
        await fetch(WORKER + "/" + id + "/disconnect", {
          method: "POST",
          headers: { Authorization: "Bearer " + session, ...(pinterestBody ? { "Content-Type": "application/json" } : {}) },
          ...(pinterestBody ? { body: pinterestBody } : {})
        });
      } catch { /* the local copies are cleared regardless */ }
    }
    for (const store of [localStorage, sessionStorage]) {
      try {
        store.removeItem(source.sessionKey);
        if (["pinterest","tiktok","instagram"].includes(id) && identity()?.uid) store.removeItem(source.sessionKey + ":" + identity().uid);
      } catch { /* storage disabled */ }
    }
  }
  const who = identity()?.uid;
  if (who) await clearStored(who, id);
  const next = { ...current };
  delete next[id];
  current = next;
  emit();
  /* The visitor's copy has to go at the same time, or an unlinked account would keep
     appearing on the public profile until the next sign-in. */
  if (who) await mirrorPublic(who, current);
  return current;
}

let started = false;
export async function startConnections() {
  /* The studio starts this and the Settings page starts it again, so a second call must
     not register a second identity listener and load the account twice. */
  if (started) return current;
  started = true;
  startIdentity();
  const begin = (who) => load(who?.uid);
  onIdentityChange(begin);
  /* The Orbit page is a classic script and cannot import this module, so the connected
     accounts are published on the window for it to read and to subscribe to. */
  window.__biglwaConnections = { connections, onConnectionsChange, connectedIds, refresh, refreshSource, forget,
    recordProvider,
    publishPublicLinks:(forUid)=>mirrorPublic(forUid||identity()?.uid,current) };
  // Classic provider scripts load before this module finishes. Tell them when the
  // shared account writer is available so a verified connection can be retried.
  window.dispatchEvent(new CustomEvent('biglwa:orbit-connections-ready'));
  window.addEventListener('biglwa:orbit-links-synced',()=>{
    if(identity()?.uid)mirrorPublic(identity().uid,current).catch(()=>{});
  });
  return begin(identity());
}

export default { connections, onConnectionsChange, connectedIds, refresh, refreshSource, forget, recordProvider, startConnections };
