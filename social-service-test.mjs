import assert from 'node:assert/strict';
import {socialRoute} from './social-service.js';
const data=new Map();let version=0,current='alice',quota=false;
const bucket={async put(key,value,options={}){const old=data.get(key);if(options.onlyIf?.etagMatches&&old?.etag!==options.onlyIf.etagMatches)return null;if(options.onlyIf?.etagDoesNotMatch==='*'&&old)return null;const record={value,etag:String(++version),httpMetadata:options.httpMetadata};data.set(key,record);return record},async get(key){const o=data.get(key);return o?{etag:o.etag,httpMetadata:o.httpMetadata,size:o.value.byteLength||o.value.length,body:o.value,json:async()=>JSON.parse(o.value)}:null},async delete(key){data.delete(key)},async list({prefix,limit=1000,cursor}){let keys=[...data.keys()].filter(x=>x.startsWith(prefix)).sort();if(cursor)keys=keys.filter(x=>x>cursor);const result=keys.slice(0,limit);return {objects:result.map(key=>({key})),truncated:keys.length>limit,cursor:result.at(-1)}}};
const oldFetch=globalThis.fetch;
globalThis.fetch=async url=>{if(quota)return Response.json({error:'quota'},{status:429});const path=new URL(url).pathname,kind=path.split('/').at(-2),id=decodeURIComponent(path.split('/').at(-1));if(kind==='usernames'){if(!['alice','bob','eve'].includes(id))return Response.json({}, {status:404});return Response.json({fields:{uid:{stringValue:id},username:{stringValue:id},name:{stringValue:id}}})}if(kind==='sqwibs')return Response.json({fields:{uid:{stringValue:'bob'},text:{stringValue:'legacy'},visibility:{stringValue:'public'},allowResqwib:{booleanValue:true}}});return Response.json({fields:{username:{stringValue:id},name:{stringValue:id},peopleConnections:{mapValue:{fields:{bob:{mapValue:{fields:{username:{stringValue:'bob'},name:{stringValue:'Bob'}}}}}}}}})};
const helpers={user:async()=>({uid:current}),json:(d,status)=>Response.json(d,{status}),preflight:()=>new Response(null,{status:204}),allowed:r=>r.headers.get('Origin')==='https://biglwa.com'};
async function call(path,body,origin='https://biglwa.com'){return socialRoute(new Request('https://api.biglwa.com/social/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin},...(body===undefined?{}:{body:JSON.stringify(body)})}),{WALLPAPER_BUCKET:bucket},helpers).then(r=>r.json())}
try{
 await assert.rejects(call('posts',undefined,'https://evil.test'),/Origin/);
 const created=await call('posts',{text:'A public thought #art',allowResqwib:true,veve:false});const id=created.post.id;assert.equal(created.post.uid,'alice');
 current='bob';await call('post/'+id+'/float',{enabled:true});await call('post/'+id+'/ink',{enabled:true});let details=await call('post/'+id);assert.equal(details.counts.float,0);assert.equal(details.counts.ink,1);assert.equal(details.mine.vote,'ink');
 await call('post/'+id+'/reply',{text:'a reply'});await call('post/'+id+'/fish',{enabled:true});assert.equal((await call('fish')).items.length,1);
 current='eve';assert.equal((await call('fish')).items.length,0);await assert.rejects(call('post/'+id+'/remove',{}),/author controls/);
 current='bob';await call('messages',{to:'alice',text:'Private hello'});assert.equal((await call('messages?to=alice')).items[0].text,'Private hello');
 current='alice';assert.equal((await call('messages?to=bob')).items[0].text,'Private hello');assert.equal((await call('inbox')).items[0].uid,'bob');
 current='eve';assert.equal((await call('messages?to=bob')).items.length,0);assert.equal((await call('inbox')).items.length,0);
 current='alice';await call('post/'+id+'/remove',{});assert.equal((await call('posts')).items.length,0);await assert.rejects(call('post/'+id),/unavailable/);
 current='bob';assert.equal((await call('fish')).items.length,0,'Withdrawn text is excluded from bookmarks');
 await call('post/legacy-id/reply',{text:'Legacy replies work'});assert.equal((await call('post/legacy-id')).replies.length,1);
 await call('presence',{online:true});current='alice';let roster=await call('presence',{online:true});assert.equal(roster.people.length,0);assert.equal(roster.outgoing[0].uid,'bob');await assert.rejects(call('friends/respond',{uid:'bob',action:'accept'}),/Only the recipient/);current='eve';await assert.rejects(call('friends/respond',{uid:'alice',action:'accept'}),/Only the recipient/);current='bob';assert.equal((await call('friends')).incoming[0].uid,'alice');await call('friends/respond',{uid:'alice',action:'accept'});current='alice';roster=await call('presence',{online:true});assert.deepEqual(roster.online,['bob']);assert.equal(roster.people[0].username,'bob');quota=true;assert.deepEqual((await call('presence',{online:true})).online,['bob']);assert.equal((await call('friends')).people[0].uid,'bob');assert.equal((await call('friends',{username:'bob'})).status,'accepted');await assert.rejects(call('friends',{username:'never-verified'}),/backup directory/);quota=false;
 // Reproduce an accepted Boo whose directory and own profile caches have expired.
 for(const key of [...data.keys()])if(key.startsWith('social-v1/identity/'))data.delete(key);
 quota=true;current='alice';
 await assert.rejects(call('messages',{to:'bob',toUid:'eve',text:'wrong recipient'}),/lookup is temporarily/);
 await assert.rejects(call('messages',{to:'eve',toUid:'eve',text:'unknown member'}),/lookup is temporarily/);
 assert.equal((await call('messages?to=bob&toUid=bob')).person.uid,'bob');
 await call('messages',{to:'bob',toUid:'bob',text:'Offline directory delivery'});
 current='bob';assert.equal((await call('messages?to=alice&toUid=alice')).items[0].text,'Offline directory delivery');
 current='eve';await assert.rejects(call('messages?to=alice&toUid=alice'),/lookup is temporarily/);
 current='alice';assert.equal((await call('messages?to=bob')).person.uid,'bob');
 // Guest Check remains usable for accepted Boos even with Firebase quota and
 // no admin credentials; strangers cannot exploit a permissive fallback.
 const requestId=String(9999999999999-Date.now()).padStart(13,'0')+'_'+crypto.randomUUID();
 current='alice';assert.equal((await call('guest-check?owner=bob&username=bob')).canWrite,true);
 await call('guest-check',{owner:'bob',username:'bob',note:'love ya',emoji:'💐',requestId});
 await call('guest-check',{owner:'bob',username:'bob',note:'love ya',emoji:'💐',requestId});
 const ledger=await call('guest-check-public?owner=bob');assert.equal(ledger.items.length,1);assert.equal(ledger.items[0].note,'love ya');assert.equal(ledger.items[0].authorUid,undefined);
 current='eve';await assert.rejects(call('guest-check',{owner:'bob',username:'bob',note:'unauthorized'}),/cannot be verified/);
 current='alice';await assert.rejects(call('guest-check',{owner:'bob',username:'eve',note:'wrong handle'}),/cannot be verified/);
 quota=false;await assert.rejects(call('guest-check',{owner:'bob',username:'eve',note:'wrong handle'}),/identity changed/);
 await assert.rejects(call('messages',{to:'bob',toUid:'eve',text:'mismatched live handle'}),/username has changed/);
 await assert.rejects(call('posts',{text:'x',kind:'video',media:'javascript:alert(1)'}),/HTTPS/);
 await assert.rejects(call('posts',{text:'x'.repeat(30001),kind:'essay'}),/30,000/);

 const raw=new Uint8Array([137,80,78,71,13,10,26,10]);
 const uploaded=await socialRoute(new Request('https://api.biglwa.com/social/upload',{method:'POST',headers:{Origin:'https://biglwa.com','Content-Type':'image/png'},body:raw}),{WALLPAPER_BUCKET:bucket},helpers).then(r=>r.json());
 assert(uploaded.asset);const asset=uploaded.asset;
 current='eve';await assert.rejects(call('posts',{text:'steal upload',kind:'photo',asset}),/this account/);
 current='alice';const photo=(await call('posts',{text:'photo caption',kind:'photo',asset})).post;
 const publicImage=await socialRoute(new Request('https://api.biglwa.com/social/post/'+photo.id+'/media'),{WALLPAPER_BUCKET:bucket},{...helpers,user:()=>{throw Error('No auth needed for published binary')}});
 assert.equal(publicImage.status,200);assert.equal(publicImage.headers.get('Content-Type'),'image/png');
 await call('post/'+photo.id+'/remove',{});await assert.rejects(socialRoute(new Request('https://api.biglwa.com/social/post/'+photo.id+'/media'),{WALLPAPER_BUCKET:bucket},helpers),/unavailable/);
 // Bookiniz is a subset of existing Boos; Kin Sqwibs never enter the public feed.
 current='alice';await call('presence',{online:true});
 assert.deepEqual((await call('bookiniz')).uids,[]);
 await assert.rejects(call('bookiniz',{uid:'eve',enabled:true}),/Boos first/);
 await call('bookiniz',{uid:'bob',enabled:true});
 assert.deepEqual((await call('bookiniz')).uids,['bob']);
 const privateKin=(await call('kin-sqwibs',{text:'Family-only update',audience:'bookiniz'})).post;
 const friendsKin=(await call('kin-sqwibs',{text:'For every boo',audience:'boos'})).post;
 assert.equal((await call('posts')).items.some(p=>p.id===privateKin.id),false);
 current='bob';assert.deepEqual(await call('audience?owner=alice'),{ok:true,boo:true,bookini:true});
 assert.equal((await call('kin-sqwibs?owner=alice')).items.length,2);
 await assert.rejects(call('kin-sqwibs/remove',{id:privateKin.id}),/own Kin Sqwibs/);
 current='eve';assert.equal((await call('kin-sqwibs?owner=alice')).items.length,0);
 assert.equal((await call('audience?owner=alice')).bookini,false);
 current='alice';await call('bookiniz',{uid:'bob',enabled:false});
 current='bob';assert.equal((await call('kin-sqwibs?owner=alice')).items.length,1);
 assert.equal((await call('kin-sqwibs?owner=alice')).items[0].id,friendsKin.id);
 current='alice';await call('kin-sqwibs/remove',{id:privateKin.id});await call('kin-sqwibs/remove',{id:friendsKin.id});
 assert.equal((await call('kin-sqwibs')).items.length,0);
 current='alice';await assert.rejects(call('groups',{name:'Not a Boo',members:['bob','eve']}),/accepted Boos/);
 await call('friends',{username:'eve'});current='eve';await call('friends/respond',{uid:'alice',action:'accept'});current='alice';
 const group=(await call('groups',{name:'Our IM',members:['bob','eve']})).group;
 const gp='groups/'+group.id+'/messages';await call(gp,{text:'private group hello'});
 current='bob';assert.equal((await call('groups')).items[0].id,group.id);assert.equal((await call(gp)).items[0].text,'private group hello');
 await call('groups/'+group.id+'/leave',{});await assert.rejects(call(gp),/private/);await assert.rejects(call(gp,{text:'not allowed'}),/private/);
 current='eve';assert.equal((await call(gp)).items.length,1);current='alice';
 console.log('PASS social backend: private DMs and bookmarks, verified authors, votes, legacy replies, withdrawals, presence and input limits');
}finally{globalThis.fetch=oldFetch}
