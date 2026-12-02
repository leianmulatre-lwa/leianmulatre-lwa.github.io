import test from 'node:test';
import assert from 'node:assert/strict';
import {PREVIEW_BYTES_MAX,PREVIEW_WIDTH,originalKey,derivativeKey,looksLikeWebp,
 validOriginalName,verifyParent} from './media-derivative-policy.mjs';
import {originalUploadName} from './media-renditions.js';
const uid='u123456789abcdefghijklmnopqrstuv';
const name='1763320000000-aBcDeFgHiJkLmNoPqRsTuV.jpg';

test('variant keys belong to exactly one owner and one original',()=>{
 assert.equal(originalKey(uid,name),'feed-images/'+uid+'/'+name);
 assert.equal(derivativeKey(uid,name),'feed-image-variants/'+uid+'/'+name+'.w'+PREVIEW_WIDTH+'.webp');
 assert.equal(originalUploadName({key:uid+'/'+name}),name);
 assert.equal(PREVIEW_BYTES_MAX,512*1024);
 assert.equal(validOriginalName('../secret.jpg'),false);
 assert.throws(()=>originalKey('../other',name));
 assert.throws(()=>derivativeKey(uid,'secret.jpg'));
});

test('variant uploads require the owner and a real photo',()=>{
 const good={customMetadata:{uid},httpMetadata:{contentType:'image/jpeg'}};
 assert.equal(verifyParent(good,uid),true);
 assert.equal(verifyParent(good,'someone-else'),false);
 assert.equal(verifyParent({...good,httpMetadata:{contentType:'video/mp4'}},uid),false);
 assert.equal(verifyParent(null,uid),false);
});

test('reject WebP content type spoofing',()=>{
 const header=Uint8Array.from([82,73,70,70,50,0,0,0,87,69,66,80,86,80,56,32]);
 assert.equal(looksLikeWebp(header),true);
 assert.equal(looksLikeWebp(header.buffer),true);
 assert.equal(looksLikeWebp(new Uint8Array(16)),false);
 assert.equal(looksLikeWebp(new Uint8Array(4)),false);
});

test('GIF and already compressed or small files retain original bytes',async()=>{
 const {optimizeUpload}=await import('./media-renditions.js');
 for(const type of ['image/gif','video/mp4','image/webp','image/jpeg']){
  const file=new Blob([new Uint8Array(type==='image/jpeg'?100:80000)],{type});
  assert.strictEqual(await optimizeUpload(file),file);
 }
});
test('full-res compressor skips excessive dimensions and APNG, serializes decodes, keeps dimensions and frees canvases',async()=>{
 const {optimizeUpload}=await import('./media-renditions.js');
 const make=(w,h,animated=false)=>{const bytes=new Uint8Array(80000),v=new DataView(bytes.buffer);v.setUint32(0,0x89504e47);v.setUint32(4,0x0d0a1a0a);v.setUint32(8,13);v.setUint32(12,0x49484452);v.setUint32(16,w);v.setUint32(20,h);v.setUint32(33,0);v.setUint32(37,animated?0x6163544c:0x49444154);return new Blob([bytes],{type:'image/png'})};
 let calls=0,active=0,max=0,closed=0;const canvases=[];
 const old=globalThis.createImageBitmap,oldCanvas=globalThis.OffscreenCanvas;
 globalThis.createImageBitmap=async()=>{calls++;active++;max=Math.max(max,active);return {width:1000,height:800,close(){closed++;active--}}};
 globalThis.OffscreenCanvas=class{constructor(w,h){assert.equal(w,1000);assert.equal(h,800);this.width=w;this.height=h;canvases.push(this)}getContext(){return {drawImage(){}}}async convertToBlob(){return new Blob([new Uint8Array(1000)],{type:'image/webp'})}};
 try{
  for(const file of [make(9000,9000),make(1000,800,true)])assert.strictEqual(await optimizeUpload(file),file);
  assert.equal(calls,0);
  const result=await Promise.all([optimizeUpload(make(1000,800)),optimizeUpload(make(1000,800))]);
  assert(result.every(x=>x.type==='image/webp'&&x.size===1000));assert.equal(max,1);assert.equal(closed,2);assert(canvases.every(x=>x.width===1&&x.height===1));
 }finally{if(old)globalThis.createImageBitmap=old;else delete globalThis.createImageBitmap;if(oldCanvas)globalThis.OffscreenCanvas=oldCanvas;else delete globalThis.OffscreenCanvas}
});
