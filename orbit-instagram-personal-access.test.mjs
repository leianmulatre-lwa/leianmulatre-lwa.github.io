import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
import test from 'node:test';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const ig=read('instagram-orbit.js'),pages=read('module-pages.js');
test('default Instagram action stays in Orbit; each explicit sync needs a fresh verified ticket',async()=>{
 const start=ig.indexOf('  async function connect(options)'),end=ig.indexOf('  async function restore(',start);
 assert(start>=0&&end>start);
 const routes=[],redirects=[],notices=[];let minted=0,fail=false;const slots=[];
 const state={};
 const window={openBIGLWAModule:key=>routes.push(key),location:{origin:'https://biglwa.com',assign:url=>redirects.push(url)}};
 const connect=runInNewContext(ig.slice(start,end)+'\nconnect',{window,API:'https://api.biglwa.com',state,status:()=>{},orbitNotice:msg=>notices.push(msg),mintBindTicket:async slot=>{slots.push(slot);if(fail)throw Error('Account verification failed');return 'fresh-'+(++minted)}});
 await connect();await connect({professional:false});
 assert.deepEqual(routes,['orbit','orbit']);assert.equal(redirects.length,0);assert.equal(minted,0);
 fail=true;await assert.rejects(connect({professional:true}),/Account verification failed/);
 assert.equal(redirects.length,0);assert.equal(state.connecting,false);assert.equal(notices.length,1);
 fail=false;await connect({professional:true});
 assert.equal(redirects.length,1);assert.match(redirects[0],/\/oauth\/start\?return_to=/);
 assert.equal(new URL(redirects[0]).searchParams.get('bind'),'fresh-1');
 await connect({professional:true});assert.equal(redirects.length,1);
 state.connecting=false;await connect({professional:true});
 assert.equal(new URL(redirects[1]).searchParams.get('bind'),'fresh-2');
 state.connecting=false;await connect({professional:true,slot:2});
 assert.equal(new URL(redirects[2]).searchParams.get('slot'),'2');assert.equal(slots.at(-1),2);
});
test('personal links are explicitly distinct from authorized syncing',()=>{
 assert.doesNotThrow(()=>new Script(pages));assert.doesNotThrow(()=>new Script(ig));
 assert.match(pages,/Link via URL/);assert.match(pages,/Live sync · pro/);
 assert.match(pages,/Profile link saved · no automatic sync/);
 assert.match(pages,/does not verify ownership or sync media/);
 assert.match(pages,/await manager.save\(k,url\)/);
 assert.match(pages,/client.connect\(\{professional:true\}\)/);
 assert.match(ig,/biglwa:orbit-links-synced',render/);
 for(const shell of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const s=read(shell);for(const file of ['instagram-orbit.js','module-pages.js','politc-route-guard.js'])assert(s.includes(file+'?')&&s.match(new RegExp(file.replaceAll('.','\\.')+'\\?[^"\\x27<> ]*igpersonal=20261124-1')));
 }
});

test('secondary Instagram account uses separate server binding and UI actions',async()=>{
 const worker=read('cloudflare-worker-instagram.js');
 const start=worker.indexOf('const igBinding='),end=worker.indexOf('async function exchangeHandoff',start);
 assert(start>=0&&end>start);
 const records=new Map(),kv={get:async(key,format)=>{const v=records.get(key);return format==='json'&&v?JSON.parse(v):v||null},put:async(key,value)=>records.set(key,value),delete:async key=>records.delete(key)};
 const bind=runInNewContext(worker.slice(start,end)+'\nbindSessionToFirebase',{Date,Math,Number,SESSION_TTL:5184000});
 const env={OAUTH_SESSIONS:kv};
 const session=(id,userId,slot)=>records.set('session:'+id,JSON.stringify({userId,slot,expiresAt:Date.now()+3600000}));
 session('first','ig1',1);assert.equal(await bind(env,'first','member'),true);
 session('second','ig2',2);assert.equal(await bind(env,'second','member'),true);
 assert.equal(records.get('firebase:member'),'first');assert.equal(records.get('firebase:member:2'),'second');
 session('duplicate','ig1',2);assert.equal(await bind(env,'duplicate','member'),false);
 assert.equal(records.get('firebase:member:2'),'second');
 assert.equal(await bind(env,'second','another'),false);
 session('replacement','ig3',2);assert.equal(await bind(env,'replacement','member'),true);
 assert.equal(records.get('firebase:member'),'first');assert.equal(records.get('firebase:member:2'),'replacement');assert(!records.has('session:second'));
 assert.match(pages,/Connect another Instagram account/);assert.match(pages,/client.connect\(\{professional:true,slot:2\}\)/);
 assert.match(ig,/if\(result.slot===2\)\{restore\(\).catch/);
});
