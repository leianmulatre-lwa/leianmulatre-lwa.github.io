import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{broadcast} from './worker.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const env={DB:{prepare(sql){const s=db.prepare(sql);return {bind(...args){return {run:()=>({meta:s.run(...args)}),all:()=>({results:s.all(...args)})}}}}}};
async function api(user,path,body={},targetEnv=env){
 const req=new Request('https://example.test/'+path,{method:'POST',headers:{Origin:'https://biglwa.com',Authorization:user?'Bearer '+user:''},body:JSON.stringify(body)});
 const r=await worker.fetch(req,targetEnv);return [r.status,await r.json()];
}
test('Lounge account boundaries and inbox',async t=>{
 const json=data=>Response.json(data);
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('accounts:lookup'))return json({users:[{localId:JSON.parse(options.body).idToken,emailVerified:true}]});
  if(url.includes('moderationAdmins'))return json({});
  if(url.includes('/users/'))return json({fields:{communityProfile:{mapValue:{fields:{age:{stringValue:url.includes('minor')?'Under 18':'18–24'},roles:{arrayValue:{values:[{stringValue:'Student'}]}},location:{stringValue:'Private location'}}}}}});
  if(url.includes('/me?'))return json({id:'1',username:'alice'});
  if(url.includes('/conversations?'))return json({data:[{id:'authorized',participants:{data:[{id:'1',username:'alice'},{id:'recipient-1',username:'bob'}]}}]});
  if(url.includes('/authorized?'))return json({messages:{data:[{id:'incoming-1',message:'hello',from:{username:'bob'}},{id:'outgoing-1',message:'hi back',from:{username:'alice'}}]}});\n  if(String(url).endsWith('/1/messages')){assert.equal(options.method,'POST');assert.deepEqual(JSON.parse(options.body),{recipient:{id:'recipient-1'},message:{text:'Reply from BIG LWA'}});return json({recipient_id:'recipient-1',message_id:'sent-1'});}
  throw Error('unexpected request');
 });
 env.OAUTH_SESSIONS={get:async key=>key.startsWith('firebase:')?'session':{firebaseUid:'alice',accessToken:'mock',expiresAt:Date.now()+60000}};
 const b={channel:'music',body:'New record',aura:'#aa2233'};
 assert.equal((await api('','read',b))[0],401);
 assert.equal((await api('minor','read',b))[0],403);
 assert.equal((await api('alice','send',b))[1].items[0].mine,true);
 assert.equal((await api('alice','send',b))[0],429);
 assert.equal((await api('bob','read',{channel:'stream'}))[1].items.length,0);
 const [,data]=await api('bob','read',b);
 assert.equal(data.items[0].mine,false);assert.equal(data.items[0].aura,b.aura);
 assert.doesNotMatch(JSON.stringify(data),/alice|Private location/);
 assert.equal((await api('bob','remove',{...b,id:1}))[1].items.length,1);
 assert.equal((await api('bob','report',{...b,id:1}))[0],200);
 assert.equal((await api('bob','reviews'))[0],403);
 assert.equal((await api('alice','remove',{...b,id:1}))[1].items.length,0);
 assert.equal((await api('bob','instagram'))[0],403);
 assert.equal((await api('alice','instagram'))[1].threads[0].name,'bob');
 assert.equal((await api('alice','instagram',{thread:'unknown'}))[0],404);
 const [,threadData]=await api('alice','instagram',{thread:'authorized'});\n assert.equal(threadData.messages[0].body,'hello');\n assert.equal(threadData.messages[0].mine,false);\n assert.equal(threadData.messages[1].mine,true);\n const [sentStatus,sentData]=await api('alice','instagram',{thread:'authorized',message:'Reply from BIG LWA'});\n assert.equal(sentStatus,200);assert.equal(sentData.sent,true);assert.equal(sentData.messageId,'sent-1');\n assert.equal((await api('alice','instagram',{thread:'unknown',message:'No thread'}))[0],404);\n assert.equal((await api('alice','instagram',{thread:'authorized',message:'x'.repeat(1001)}))[0],400);
});
test('inbox failures explain what to do instead of a generic outage',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('accounts:lookup'))return Response.json({users:[{localId:JSON.parse(options.body).idToken,emailVerified:true}]});
  throw TypeError('Invalid redirect value. Use "follow" or "manual".');
 });
 const dbOnly={DB:env.DB};
 const [unconfigured,unconfiguredBody]=await api('alice','instagram',{},dbOnly);
 assert.equal(unconfigured,503);
 assert.match(unconfiguredBody.error,/not configured/);
 const missing={DB:env.DB,OAUTH_SESSIONS:{get:async()=>null}};
 const [missingStatus,missingBody]=await api('alice','instagram',{},missing);
 assert.equal(missingStatus,403);
 assert.match(missingBody.error,/Reconnect Instagram in Orbit/);
 const expired={DB:env.DB,OAUTH_SESSIONS:{get:async key=>key.startsWith('firebase:')?'session':{firebaseUid:'alice',accessToken:'mock',expiresAt:Date.now()-1}}};
 const [expiredStatus,expiredBody]=await api('alice','instagram',{},expired);
 assert.equal(expiredStatus,403);
 assert.match(expiredBody.error,/Reconnect Instagram in Orbit/);
 const reachable={DB:env.DB,OAUTH_SESSIONS:{get:async key=>key.startsWith('firebase:')?'session':{firebaseUid:'alice',accessToken:'mock',expiresAt:Date.now()+60000}}};
 const [offlineStatus,offlineBody]=await api('alice','instagram',{},reachable);
 assert.equal(offlineStatus,503);
 assert.match(offlineBody.error,/Instagram is not responding/);
 assert.doesNotMatch(offlineBody.error,/Service unavailable/);
});
test('only current or near-future public broadcasts qualify',()=>{
 const details={startTimestamp:new Date(Date.now()+60000).toISOString()};
 const parse=()=>broadcast('var ytInitialPlayerResponse = '+JSON.stringify({videoDetails:{channelId:'UC6pGDc4bFGD1_36IKv3FnYg',videoId:'abcdefghijk'},microformat:{playerMicroformatRenderer:{liveBroadcastDetails:details}}})+';</script>');
 assert.equal(parse().live,false);details.isLiveNow=true;assert.equal(parse().live,true);
 details.endTimestamp='ended';assert.equal(parse(),undefined);
});
