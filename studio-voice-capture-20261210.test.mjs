import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
test('voice Journal handoff creates a private new page and preserves existing writing',async()=>{
 const dom=new JSDOM('<main id="studioApp"><div class="main"><article id="diary" class="card"></article></div></main>',{url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
 try{
 const w=dom.window,d=w.document;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.matchMedia=query=>({matches:false,media:query,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
 w.BigLWAAccountStorage={verifiedUid:'alice'};w.__biglwaIdentity={uid:'alice'};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 w.eval(read('writing-collections.js'));w.eval(read('module-pages.js'));w.openBIGLWAModule('diary');
 const form=d.getElementById('moduleWritingForm'),area=d.getElementById('moduleWritingArea');area.value='Previous private page';
 w.eval(read('studio-voice-capture-20261210.js'));w.BigLWAVoiceCapture.open();
 const dialog=d.getElementById('biglwaVoiceDialog');dialog.querySelector('textarea').value='New voice transcript';
 dialog.querySelector('[data-send=journal]').click();await new Promise(r=>setTimeout(r,20));
 assert.equal(dialog.open,false);assert.equal(area.value,'New voice transcript');
 const saved=JSON.parse(w.localStorage.getItem('biglwaWritingCollectionV1:alice:diary'));
 assert.equal(saved.entries.length,2);assert(saved.entries.some(e=>e.content==='Previous private page'));assert.equal(saved.entries.find(e=>e.id===saved.currentId).content,'New voice transcript');
 w.BigLWAAccountStorage.verifiedUid='bob';assert.throws(()=>form.biglwaCreateVoiceEntry('wrong account','alice'),/verified private/);
 }finally{dom.window.close()}
});
test('audio recording ends and offers a real MP3 conversion and original fallback',async()=>{
 const dom=new JSDOM('<body></body>',{url:'https://biglwa.com/studio',runScripts:'outside-only',pretendToBeVisual:true});
 try{
 const w=dom.window,d=w.document;w.BigLWAAccountStorage={verifiedUid:'alice'};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 let stopped=0,downloaded='',revoked=0;w.URL.createObjectURL=()=> 'blob:fixture';w.URL.revokeObjectURL=()=>revoked++;
 w.HTMLAnchorElement.prototype.click=function(){downloaded=this.download};
 Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop:()=>stopped++}]})}});
 w.MediaRecorder=class {static isTypeSupported(t){return t==='audio/mpeg'} constructor(stream,{mimeType}){this.mimeType=mimeType;this.state='inactive'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable({data:new w.Blob(['ID3test'],{type:'audio/mpeg'})});this.onstop()}};
 w.eval(read('studio-voice-capture-20261210.js'));w.BigLWAVoiceCapture.open();await new Promise(r=>setTimeout(r,10));
 const dialog=d.getElementById('biglwaVoiceDialog');dialog.querySelector('[data-stop]').click();
 assert.equal(stopped,1);assert.equal(dialog.querySelector('audio').hidden,false);
 dialog.querySelector('[data-save-mp3]').click();await new Promise(r=>setTimeout(r,10));assert.match(downloaded,/\.mp3$/);
 dialog.close();w.BigLWAVoiceCapture.open();assert.equal(dialog.querySelector('audio').hidden,false,'note survives closing the dialog');
 w.BigLWAAccountStorage.verifiedUid='bob';dialog.close();assert.equal(dialog.querySelector('audio').hidden,true);assert(revoked>0);
 const src=read('studio-voice-capture-20261210.js');assert.match(src,/convertLinkedMedia\(file,'audio','mp3'\)/);assert.match(src,/Save original audio/);
 }finally{dom.window.close()}
});

test('voice capture is a profile-menu action, not a hanging top-bar microphone',()=>{
 const source=read('studio-voice-capture-20261210.js');
 assert.match(source,/q\('#biglwaVoiceMenuAction'\)/);
 assert.match(source,/q\('#biglwaHangingMic'\)\?\.remove\(\)/);
 assert.doesNotMatch(source,/id='biglwaHangingMic'/);
 const menu=read('account-menu.js');
 assert.match(menu,/biglwaVoiceMenuAction/);
 assert.match(menu,/textContent='Voice capture'/);
 assert.match(menu,/window\.BigLWAVoiceCapture\?\.open/);
});
