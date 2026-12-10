import assert from 'node:assert/strict';
import {handleAdditionalOrbit} from './new-orbit-oauth.js';
const kv=new Map(),env={TWITCH_CLIENT_ID:'test-client',TWITCH_CLIENT_SECRET:'test-secret',OAUTH_SESSIONS:{put:async(k,v)=>kv.set(k,JSON.parse(v)),get:async k=>kv.get(k),delete:async k=>kv.delete(k)}};
const request=(path,method='GET')=>new Request('https://api.biglwa.com/twitch/'+path,{method,headers:{Origin:'https://biglwa.com'}});
const owner=async()=>({uid:'owner-test'}),other=async()=>({uid:'other-test'});
const missing=await handleAdditionalOrbit(request('health'),{},owner);assert.equal((await missing.json()).configured,false);
const denied=await handleAdditionalOrbit(request('start','POST'),env,async()=>null);assert.equal(denied.status,401);
const start=await handleAdditionalOrbit(request('start','POST'),env,owner);const u=new URL((await start.json()).authorizeUrl);
assert.equal(u.origin,'https://id.twitch.tv');assert.equal(u.searchParams.get('redirect_uri'),'https://api.biglwa.com/twitch/callback');assert.ok(u.searchParams.get('state'));assert(!u.href.includes('test-secret'));
const savedFetch=globalThis.fetch;
globalThis.fetch=async(target,opts)=>{
 if(String(target).endsWith('/oauth2/token')){assert.equal(opts.body.get('client_secret'),'test-secret');assert.equal(opts.body.get('redirect_uri'),'https://api.biglwa.com/twitch/callback');return Response.json({access_token:'test-access',refresh_token:'test-refresh',expires_in:3600});}
 if(String(target).endsWith('/helix/users')){assert.equal(opts.headers['Client-Id'],'test-client');return Response.json({data:[{id:'123',login:'testuser',display_name:'Test'}]});}
 if(String(target).includes('/channels/followers?'))return Response.json({total:42});
 if(String(target).endsWith('/oauth2/revoke'))return new Response(null,{status:200});
 throw Error('Unexpected provider endpoint');
};
try{
 const callback=await handleAdditionalOrbit(request('callback?state='+u.searchParams.get('state')+'&code=test'),env,owner);
 assert.match(callback.headers.get('Location'),/orbit_status=connected/);
 const result=await (await handleAdditionalOrbit(request('session'),env,owner)).json();assert.equal(result.profile.followers,42);assert.equal(result.profile.username,'testuser');assert(!JSON.stringify(result).includes('test-access'));assert(!JSON.stringify(result).includes('test-refresh'));
 assert.equal((await (await handleAdditionalOrbit(request('session'),env,other)).json()).connected,false);
 const replay=await handleAdditionalOrbit(request('callback?state='+u.searchParams.get('state')+'&code=test'),env,owner);assert.match(replay.headers.get('Location'),/orbit_status=failed/);
 await handleAdditionalOrbit(request('disconnect','POST'),env,owner);assert.equal((await (await handleAdditionalOrbit(request('session'),env,owner)).json()).connected,false);
}finally{globalThis.fetch=savedFetch}
console.log('PASS Twitch credentials, owner-bound state, callback, profile total, no token disclosure, replay and disconnect');
