import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{isLive} from './worker.mjs';
import {eligiblePair,allowReconnect,screenLanguage} from '../../booth-safety-20261203.js';
test('private Booth and project saves, retry, account separation, deletion',async t=>{
 const objects=new Map();
 const env={FILES:{
  async put(key,bytes,opts){if(objects.has(key))return null;const obj={key,body:bytes,size:bytes.byteLength,customMetadata:opts.customMetadata,etag:'1',arrayBuffer:async()=>bytes};objects.set(key,obj);return obj},
  async head(key){return objects.get(key)},async get(key){return objects.get(key)},async delete(key){objects.delete(key)},
  async list({prefix}){return {objects:[...objects.values()].filter(x=>x.key.startsWith(prefix))}}
 }};
 t.mock.method(globalThis,'fetch',async(_,opts)=>Response.json({users:[{emailVerified:true,localId:JSON.parse(opts.body).idToken}]}));
 const id=Date.now()+'-'+crypto.randomUUID(),jpg=new Uint8Array([255,216,255,3]);
 const api=(uid,method='GET',area='booth',body=undefined,file=id)=>worker.fetch(new Request('https://vault.test/file?area='+area+'&id='+file+'&name=test.jpg',{method,headers:{Origin:'https://biglwa.com',Authorization:uid?'Bearer '+uid:'','Content-Length':String(body?.byteLength||0)},body}),env);
 assert.equal((await api('')).status,401);
 assert.equal((await api('member','PUT','booth',new Uint8Array([1]))).status,400);
 assert.equal((await api('member','PUT','booth',jpg)).status,200);
 assert.equal((await api('member','PUT','booth',jpg)).status,200);
 assert.equal((await api('member','PUT','booth',new Uint8Array([255,216,255,4]))).status,409);
 assert.equal((await api('other')).status,404);
 assert.equal((await api('member','GET','tools')).status,404);
 assert.equal((await api('member','PUT','tools',new Uint8Array([1,2]))).status,200);
 assert.equal((await (await api('member','GET','booth',undefined,'')).json()).files.length,1);
 assert.deepEqual(new Uint8Array(await (await api('member')).arrayBuffer()),jpg);
 await api('member','DELETE');assert.equal((await api('member')).status,404);
 assert.equal((await api('member','GET','tools')).status,200);
});
test('matching stays closed without verification, relay and consent',()=>{
 const policy={relayOnly:true,moderationReady:true,verifiedAdults:true};
 const a={uid:'a',interests:['Books'],blocked:[],suspended:false,active:true,verifiedAdult:true,optIn:true,reconnect:true},b={...a,uid:'b'};
 const session={participants:['a','b'],requests:['a','b'],ended:true,reported:false};
 assert.equal(eligiblePair(a,b),false);assert.equal(eligiblePair(a,b,{...policy,relayOnly:false}),false);
 assert.equal(eligiblePair(a,{...b,verifiedAdult:false},policy),false);
 assert.equal(allowReconnect(a,b,session,policy),true);
 assert.equal(allowReconnect(a,b,{...session,requests:['a']},policy),false);
 assert.equal(allowReconnect(a,b,{...session,reported:true},policy),false);
 assert.equal(allowReconnect(a,{...b,blocked:['a']},session,policy),false);
 assert.equal(screenLanguage('kill yourself'),'block');
});
test('a schedule is never proof of a live broadcast',()=>{
 const info={isLiveNow:false},check=()=>isLive('ytInitialPlayerResponse = '+JSON.stringify({videoDetails:{videoId:'a'},playabilityStatus:{status:'OK'},microformat:{playerMicroformatRenderer:{liveBroadcastDetails:info}}})+';</script>','a');
 assert.equal(check(),false);info.isLiveNow=true;assert.equal(check(),true);info.endTimestamp='ended';assert.equal(check(),false);
});
