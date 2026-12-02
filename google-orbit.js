(function () {
'use strict';
if (window.__biglwaGoogleOrbit) { return; }

var CLIENT_ID = '208529705083-q6hlebsrlt1n5i78ubtubf1nrg9gv488.apps.googleusercontent.com';
// Keep Google access to the two read-only feeds Orbit actually shows.
// Drive metadata was a restricted scope used only for a three-item preview;
// it is now a saved public profile link instead of an OAuth connection.
var SCOPES = [
'https://www.googleapis.com/auth/youtube.readonly',
'https://www.googleapis.com/auth/calendar.readonly'
].join(' ');
var tokenClient = null;
var accessToken = '';
var loadingPromise = null;
var expiryTimer = null;
var state = { connected: false, uid: '', expiresAt: 0, calendar: [], youtube: null, error: '' };
function currentUid(){return String(window.__biglwaIdentity?.uid||window.BigLWAAccountStorage?.uid||'').trim();}
function hasActiveToken(){return Boolean(accessToken&&state.connected&&state.uid&&
state.uid===currentUid()&&state.expiresAt>Date.now()+1500);}
function expireGoogleSession(message){
if(expiryTimer){window.clearTimeout(expiryTimer);expiryTimer=null;}
accessToken='';state.connected=false;state.uid='';state.expiresAt=0;
state.calendar=[];state.youtube=null;
state.error=message||'';
render();
document.dispatchEvent(new CustomEvent('biglwa:google-state'));
}

function one(selector, root) { return (root || document).querySelector(selector); }
function all(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }
function escapeText(value) {
return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
});
}

function showStatus(message) {
var toast = one('#biglwaGoogleOrbitStatus');
if (!toast) {
toast = document.createElement('div');
toast.id = 'biglwaGoogleOrbitStatus';
toast.setAttribute('role', 'status');
toast.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:12000;max-width:330px;padding:11px 14px;border:1px solid rgba(80,70,64,.2);border-radius:12px;background:rgba(250,247,241,.96);box-shadow:0 12px 34px rgba(0,0,0,.14);font:600 11px/1.4 system-ui;color:#302b28';
document.body.appendChild(toast);
}
toast.textContent = message;
window.clearTimeout(showStatus.timer);
showStatus.timer = window.setTimeout(function () { if (toast.parentNode) { toast.parentNode.removeChild(toast); } }, 6000);
}

function loadGoogleIdentity() {
if (window.google && window.google.accounts && window.google.accounts.oauth2) { return Promise.resolve(); }
if (loadingPromise) { return loadingPromise; }
loadingPromise = new Promise(function (resolve, reject) {
var prior = one('script[data-biglwa-google-identity]');
if (prior) {
prior.addEventListener('load', resolve, { once: true });
prior.addEventListener('error', reject, { once: true });
return;
}
var script = document.createElement('script');
script.src = 'https://accounts.google.com/gsi/client';
script.async = true;
script.defer = true;
script.setAttribute('data-biglwa-google-identity', '1');
script.onload = resolve;
script.onerror = function () { reject(new Error('Google Identity Services could not load.')); };
document.head.appendChild(script);
});
return loadingPromise;
}

function googleApi(url) {
if(!hasActiveToken())return Promise.reject(new Error('Google session unavailable. Reconnect in Orbit.'));
var token=accessToken;
return fetch(url, { headers: { Authorization: 'Bearer ' + token } }).then(function (response) {
if(token!==accessToken)throw new Error('Google account changed.');
if (response.ok) { return response.json(); }
if(response.status===401)expireGoogleSession('Google authorization expired. Reconnect in Orbit.');
return response.text().then(function (body) { throw new Error('Google API ' + response.status + ': ' + body.slice(0, 180)); });
});
}

  async function searchVideos(q){
    q=String(q||'').trim().slice(0,120);if(!q||!hasActiveToken())return [];
    const official=/sponge\s*bob/i.test(q)?'UCx27Pkk8plpiosF14qXq-VA':/boondocks|adult swim|rick and morty|aqua teen|smiling friends|robot chicken/i.test(q)?'UCgPClNr5VSYC3syrDUIlzLw':/cartoon network|adventure time|regular show|steven universe|courage the cowardly dog|powerpuff girls|gumball|ben 10/i.test(q)?'UCMsgXPD3wzzt8RxHJmXH7hQ':/pok[eé]mon/i.test(q)?'UCFctpiB_Hnlk3ejWfHqSm6Q':null;
    const query=(live,channel)=>new URLSearchParams({part:'snippet',type:'video',maxResults:'12',safeSearch:'moderate',videoEmbeddable:'true',q,...(channel?{channelId:channel}:{}),...(live?{eventType:'live'}:{})});
    const live=await googleApi('https://www.googleapis.com/youtube/v3/search?'+query(true,official));
    const rows=live.items||[];if(rows.length<4)rows.push(...((await googleApi('https://www.googleapis.com/youtube/v3/search?'+query(false))).items||[]));
    const ids=[...new Set(rows.map(x=>x.id?.videoId).filter(x=>/^[\w-]{11}$/.test(x||'')))];if(!ids.length)return [];
    const result=await googleApi('https://www.googleapis.com/youtube/v3/videos?'+new URLSearchParams({part:'snippet,status,liveStreamingDetails',id:ids.join(',')}));
    return (result.items||[]).filter(x=>x.status?.embeddable===true&&x.status?.privacyStatus==='public'&&x.status?.containsSyntheticMedia!==true&&x.snippet?.liveBroadcastContent!=='upcoming'&&!/\b(?:ai[- ]generated|ai[- ]art|ai[- ]music)\b/i.test(x.snippet?.title+' '+x.snippet?.description)).map(x=>({provider:'youtube',videoId:x.id,title:x.snippet.title,creator:x.snippet.channelTitle,live:x.snippet.liveBroadcastContent==='live'&&!!x.liveStreamingDetails?.actualStartTime&&!x.liveStreamingDetails?.actualEndTime,preferred:!!official&&x.snippet.channelId===official})).sort((a,b)=>Number(b.preferred&&b.live)-Number(a.preferred&&a.live)||Number(b.live)-Number(a.live)||Number(b.preferred)-Number(a.preferred));
  }
  function loadData() {
    var now = encodeURIComponent(new Date().toISOString());
    return Promise.allSettled([
      googleApi('https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5&singleEvents=true&orderBy=startTime&timeMin=' + now),
      googleApi('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true')
    ]).then(function (results) {
      if (results[0].status === 'fulfilled') { state.calendar = results[0].value.items || []; }
      if (results[1].status === 'fulfilled') { state.youtube = (results[1].value.items || [])[0] || null; }
      if(!hasActiveToken())throw new Error('Google authorization expired. Reconnect in Orbit.');
      if(results.every(function(r){return r.status==='rejected'}))
        throw new Error('Google granted access, but no Google services responded. Check API permissions and reconnect.');
      render();
      // YouTube subscriberCount can arrive after the initial OAuth event.
      // Refresh audience observations only after channel stats actually load.
      document.dispatchEvent(new CustomEvent('biglwa:google-state'));
    });
  }
async function searchVideos(q){
q=String(q||'').trim().slice(0,120);if(!q||!hasActiveToken())return [];
const official=/sponge\s*bob/i.test(q)?'UCx27Pkk8plpiosF14qXq-VA':/boondocks|adult swim|rick and morty|aqua teen|smiling friends|robot chicken/i.test(q)?'UCgPClNr5VSYC3syrDUIlzLw':/cartoon network|adventure time|regular show|steven universe|courage the cowardly dog|powerpuff girls|gumball|ben 10/i.test(q)?'UCMsgXPD3wzzt8RxHJmXH7hQ':/pok[eé]mon/i.test(q)?'UCFctpiB_Hnlk3ejWfHqSm6Q':null;
const query=(live,channel)=>new URLSearchParams({part:'snippet',type:'video',maxResults:'12',safeSearch:'moderate',videoEmbeddable:'true',q,...(channel?{channelId:channel}:{}),...(live?{eventType:'live'}:{})});
const live=await googleApi('https://www.googleapis.com/youtube/v3/search?'+query(true,official));
const rows=live.items||[];rows.push(...((await googleApi('https://www.googleapis.com/youtube/v3/search?'+query(false))).items||[]));
const ids=[...new Set(rows.map(x=>x.id?.videoId).filter(x=>/^[\w-]{11}$/.test(x||'')))];if(!ids.length)return [];
const result=await googleApi('https://www.googleapis.com/youtube/v3/videos?'+new URLSearchParams({part:'snippet,status,liveStreamingDetails',id:ids.join(',')}));
return (result.items||[]).filter(x=>x.status?.embeddable===true&&x.status?.privacyStatus==='public'&&x.status?.containsSyntheticMedia!==true&&x.snippet?.liveBroadcastContent!=='upcoming'&&!/\b(?:ai[- ]generated|ai[- ]art|ai[- ]music)\b/i.test(x.snippet?.title+' '+x.snippet?.description)).map(x=>({provider:'youtube',videoId:x.id,title:x.snippet.title,creator:x.snippet.channelTitle,thumbnail:x.snippet.thumbnails?.medium?.url||'',live:x.snippet.liveBroadcastContent==='live'&&!!x.liveStreamingDetails?.actualStartTime&&!x.liveStreamingDetails?.actualEndTime,preferred:!!official&&x.snippet.channelId===official})).sort((a,b)=>Number(b.preferred&&b.live)-Number(a.preferred&&a.live)||Number(b.live)-Number(a.live)||Number(b.preferred)-Number(a.preferred));
}
function loadData() {
var now = encodeURIComponent(new Date().toISOString());
return Promise.allSettled([
googleApi('https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5&singleEvents=true&orderBy=startTime&timeMin=' + now),
googleApi('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true')
]).then(function (results) {
if (results[0].status === 'fulfilled') { state.calendar = results[0].value.items || []; }
if (results[1].status === 'fulfilled') { state.youtube = (results[1].value.items || [])[0] || null; }
if(!hasActiveToken())throw new Error('Google authorization expired. Reconnect in Orbit.');
if(results.every(function(r){return r.status==='rejected'}))
throw new Error('Google granted access, but no Google services responded. Check API permissions and reconnect.');
render();
// YouTube subscriberCount can arrive after the initial OAuth event.
// Refresh audience observations only after channel stats actually load.
document.dispatchEvent(new CustomEvent('biglwa:google-state'));
});
}


async function calendarEvents(start, end) {
if (!hasActiveToken()) throw new Error('Connect Google Calendar in Orbit.');
var token = accessToken, events = [], pageToken = '';
do {
var url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
url.search = new URLSearchParams({timeMin:start,timeMax:end,singleEvents:'true',orderBy:'startTime',maxResults:'2500',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', ...(pageToken ? {pageToken:pageToken} : {})}).toString();
var response = await fetch(url.href, {headers:{Authorization:'Bearer '+token}});
if (token !== accessToken || !state.connected) throw new Error('Google account changed. Reopen Calendar.');
if (!response.ok) {
if (response.status === 401) expireGoogleSession('Google Calendar access expired. Reconnect in Orbit.');
throw new Error(response.status===401?'Google session expired. Reconnect in Orbit.':'Google Calendar could not load. Check Calendar access in Orbit and try again.');
}
var data=await response.json();events.push(...(data.items||[]));pageToken=data.nextPageToken||'';
} while(pageToken);
return events.filter(function(e){return e.status!=='cancelled'});
}

function connect() {
if(!currentUid()){showStatus('Sign in to BIG LWA first, then connect Google from Orbit.');return;}
loadGoogleIdentity().then(function () {
if (!tokenClient) {
tokenClient = window.google.accounts.oauth2.initTokenClient({
client_id: CLIENT_ID,
scope: SCOPES,
callback: function (response) {
if (response.error) {
state.error = response.error;
showStatus('Google connection failed: ' + response.error);
render();
return;
}
if(!response.access_token){state.error='Google did not return an access token.';render();return;}
if(!currentUid()){state.error='Sign in to BIG LWA first.';render();return;}
accessToken = response.access_token;
state.uid=currentUid();
state.expiresAt=Date.now()+Math.max(60,Math.min(3600,Number(response.expires_in)||3600))*1000;
state.connected=true;
if(expiryTimer)window.clearTimeout(expiryTimer);
expiryTimer=window.setTimeout(function(){
if(Date.now()>=state.expiresAt-1500)expireGoogleSession('Google session expired. Reconnect to continue using Calendar and YouTube.');
},Math.max(1000,state.expiresAt-Date.now()-1000));
render();
document.dispatchEvent(new CustomEvent('biglwa:google-state'));
state.error = '';
showStatus('Google Orbit connected. Loading Calendar and YouTube...');
loadData().then(function () {
if(hasActiveToken())showStatus('Google authorized. Calendar and YouTube status updated in Orbit.');
}).catch(function (error) {
state.error = error.message;
showStatus(error.message);
render();
});
}
});
}
tokenClient.requestAccessToken({ prompt: state.connected ? '' : 'consent' });
}).catch(function (error) {
state.error = error.message;
showStatus(error.message);
render();
});
}

function disconnect() {
function done() {
expireGoogleSession('');
showStatus('Google Orbit disconnected.');
}
if (accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
window.google.accounts.oauth2.revoke(accessToken, done);
} else { done(); }
}

function preview(kind) {
if (!state.connected) { return ''; }
if (kind === 'calendar') {
return state.calendar.slice(0, 3).map(function (item) { return '<li>' + escapeText(item.summary || 'Untitled event') + '</li>'; }).join('');
}
if (kind === 'youtube' && state.youtube) {
return '<li>' + escapeText((state.youtube.snippet && state.youtube.snippet.title) || 'YouTube channel') + '</li><li>' + escapeText((state.youtube.statistics && state.youtube.statistics.subscriberCount) || '0') + ' subscribers</li>';
}
return '';
}

function ensureFacebook() {
var grid = one('#orbitGrid');
if (!grid || one('[data-orbit-app="facebook"]', grid)) { return; }
var tile = document.createElement('button');
tile.type = 'button';
tile.setAttribute('data-orbit-app', 'facebook');
tile.innerHTML = '<span class="orbit-glyph">FB</span><b>Facebook</b><small>Link</small>';
grid.appendChild(tile);
}

// Planetary is an alternate entrance to the full Orbit layout, not a
// disclosure control that removes planets and changes the widget's geometry.
function ensurePlanetary(){
var grid=one('#orbitGrid');
if(!grid)return;
var card=grid.closest('#orbit');if(!card)return;
var obsolete=one('#orbitPlanetaryShelf',card);
if(obsolete){
// Earlier versions moved real planets under an invisible shelf.
// Return them to their home before dropping the old layout.
all('[data-orbit-app]',obsolete).forEach(function(tile){grid.appendChild(tile)});
obsolete.remove();
}
all('[data-orbit-oauth-pending]',grid).forEach(function(tile){tile.remove()});
var pill=one('#orbitPlanetaryToggle',card);
if(!pill){
pill=document.createElement('button');
pill.type='button';pill.id='orbitPlanetaryToggle';
grid.after(pill);
}
pill.textContent='View planetary ↗';
pill.removeAttribute('aria-expanded');
pill.removeAttribute('aria-controls');
pill.setAttribute('aria-label','View all Orbit planets and connected accounts');
pill.title='Open the full Orbit page';
}

function render() {
try {
// A visitor must never inherit the viewer's Google auth badge or data.
if(document.documentElement?.classList?.contains('biglwa-preview-mode')){
document.body?.classList?.remove('google-orbit-connected');
return;
}
// The Studio preview has a fixed, owner-selected set of eight planets.
// Do not automatically append the old Facebook tile from the Google helper.
ensurePlanetary();
['youtube', 'calendar'].forEach(function (kind) {
all('[data-orbit-app="' + kind + '"]').forEach(function (tile) {
tile.setAttribute('aria-label', (state.connected ? 'View connected ' : 'Connect ') + kind);
var small = one('small', tile);
if (small) { small.textContent = state.connected ? 'Connected' : 'Connect'; }
tile.classList.toggle('orbit-connected', state.connected);
});
all('[data-orbit-path="' + kind + '"]').forEach(function (input) {
var row = input.closest('.module-orbit-row');
// The full Orbit OAuth card already has its provider Connect button.
// A saved public YouTube link must not add a duplicate Google button.
if(row && row.classList.contains('is-oauth'))return;
var actions = row ? one('.module-actions', row) : null;
if (!actions) { return; }
var button = one('[data-google-orbit-connect="' + kind + '"]', actions);
if (!button) {
button = document.createElement('button');
button.type = 'button';
button.className = 'module-action';
button.setAttribute('data-google-orbit-connect', kind);
actions.insertBefore(button, actions.firstChild);
}
button.textContent = state.connected ? 'Connected' : 'Connect Google';
button.setAttribute('aria-pressed', state.connected ? 'true' : 'false');
});
all('[data-google-orbit-card="' + kind + '"]').forEach(function (card) {
var list = one('ul', card);
if (list) { list.innerHTML = preview(kind) || '<li>' + (state.connected ? 'No recent items found.' : 'Not connected') + '</li>'; }
});
});
document.body.classList.toggle('google-orbit-connected', state.connected);
} catch (error) { window.console.error('BIGLWA Orbit render isolated:', error); }
}

document.addEventListener('click', function (event) {
var target = event.target && event.target.closest ? event.target : null;
if (!target) { return; }
var planetaryToggle=target.closest('#orbitPlanetaryToggle');
if(planetaryToggle){
event.preventDefault();event.stopImmediatePropagation();
if(typeof window.openBIGLWAModule==='function')window.openBIGLWAModule('orbit');
else window.location.assign('/studio/orbit');
return;
}
var tile = target.closest('[data-orbit-app="youtube"],[data-orbit-app="calendar"],[data-google-orbit-connect]');
if (tile) {
if(document.documentElement?.classList?.contains('biglwa-preview-mode'))return;
event.preventDefault();
event.stopImmediatePropagation();
connect();
return;
}
if (target.closest('[data-google-orbit-disconnect]')) { event.preventDefault(); disconnect(); return; }
if (target.closest('[data-open="orbit"]')) { window.setTimeout(render, 0); }
}, true);

  document.addEventListener('biglwa:module-open', render);
  document.addEventListener('biglwa:session-verified',function(){
    if(state.uid&&state.uid!==currentUid())expireGoogleSession('Google is disconnected from the previous BIG LWA account.');
  });
  window.__biglwaGoogleOrbit = { connect: connect, disconnect: disconnect, state: state,
    hasActiveToken:hasActiveToken,searchVideos:searchVideos, render: render, calendarEvents: calendarEvents };
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', render, { once: true }); }
  else { render(); }
document.addEventListener('biglwa:module-open', render);
document.addEventListener('biglwa:session-verified',function(){
if(state.uid&&state.uid!==currentUid())expireGoogleSession('Google is disconnected from the previous BIG LWA account.');
});
window.__biglwaGoogleOrbit = { connect: connect, disconnect: disconnect, state: state,
hasActiveToken:hasActiveToken,searchVideos:searchVideos, render: render, calendarEvents: calendarEvents };
if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', render, { once: true }); }
else { render(); }
}());
