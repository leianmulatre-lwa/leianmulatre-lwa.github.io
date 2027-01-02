import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');const code=read('profile-role-stickers-20261127.js');
test('safe geometry and account normalization',()=>{new vm.Script(code);const extract=name=>code.match(new RegExp('function '+name+'\\([^\\n]+'))[0];const ctx=vm.createContext({Math,Number,Object});vm.runInContext("const assets={Founder:'founder.png'};const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));"+extract('normalize')+'\n'+extract('overlap')+'\n'+extract('fit'),ctx);assert.equal(vm.runInContext("fit(100,100,48,[{x:0,y:0,w:100,h:100}],{x:.5,y:.5})",ctx),null);assert.ok(vm.runInContext("fit(180,100,48,[{x:0,y:0,w:70,h:100}],{x:.1,y:.5}).x>=70",ctx));assert.equal(vm.runInContext("normalize({Founder:{surface:'banner',x:5,y:-2}}).Founder.x",ctx),1);assert.equal(vm.runInContext("Object.keys(normalize({Founder:{surface:'bad',x:0,y:0}})).length",ctx),0)});
test('all exact sticker assets and account loaders present',()=>{for(const name of ['producer','student','writer','director','creator','stylisy','founder','researcher'])assert.ok(existsSync(new URL('./'+name+'.png',import.meta.url)));for(const p of ['index.html','studio/index.html','404.html','live-studio-shell.html'])assert.ok(read(p).includes('profile-role-stickers-20261127.js'));for(const p of ['account-storage-policy.js','cloudflare-worker-instagram.js'])assert.ok(read(p).includes('biglwaRoleStickerPositionsV1'));});

test('profile role stickers are paused until folder placement is ready',()=>{
 const css=read('profile-role-stickers-20261127.css');
 assert.match(code,/const PROFILE_ROLE_STICKERS_ENABLED=false/);
 assert.match(code,/if\(!PROFILE_ROLE_STICKERS_ENABLED\)\{clear\(\);return\}/);
 assert.match(code,/if\(!PROFILE_ROLE_STICKERS_ENABLED\)\{all\('\.lwa-sticker-case'\)/);
 assert.match(code,/if\(!PROFILE_ROLE_STICKERS_ENABLED\)\{closeTray\(\);return\}/);
 assert.match(code,/all\('\.biglwa-community-badge\.lwa-role-has-sticker'\)/);
 assert.match(css,/\.lwa-role-sticker-layer[\s\S]*?display:none!important/);
 assert.match(css,/\.lwa-sticker-case,/);
 assert.doesNotMatch(code,/localStorage\.removeItem\(KEY\)/,'existing sticker positions are preserved for a future folder implementation');
 for(const p of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(p);
  assert.match(html,/profile-role-stickers-20261127\.js\?[^"']*paused=20270101-1/);
  assert.match(html,/profile-role-stickers-20261127\.css\?[^"']*paused=20270101-1/);
 }
});
