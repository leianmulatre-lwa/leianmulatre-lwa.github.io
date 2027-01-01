// Tool Pages: Workshop first, then local file intake; the kind of file is worked out
// and the conversions that suit it are offered. Anything that cannot be done
// inside a browser is offered as a link out instead of pretending otherwise.
import './lwazi-tool-catalog-20261202.js?v=1';
const MAX_LOCAL_FILE_BYTES=500*1024*1024;
const MEMORY_HEAVY_TRANSCODE=125*1024*1024;
const ONLINE_TOOLS = [
{name:'CloudConvert',best:'Almost anything to almost anything',url:'https://cloudconvert.com/'},
{name:'Zamzar',best:'One-off odd formats, including archives and documents',url:'https://www.zamzar.com/'},
{name:'Convertio',best:'Documents, images and audio in bulk',url:'https://convertio.co/'},
{name:'EzGIF',best:'GIFs, video to GIF, and image repair',url:'https://ezgif.com/'},
{name:'HandBrake',best:'Proper video compression and encoding',url:'https://handbrake.fr/'},
{name:'TinyPNG',best:'PNG and JPEG made much smaller, losslessly where possible',url:'https://tinypng.com/'},
{name:'VectorMagic',best:'SVG, EPS and AI artwork to PNG or PDF',url:'https://vectormagic.com/'},
{name:'iLovePDF',best:'PDF page work: merge, split, rotate, repair',url:'https://www.ilovepdf.com/'}
];
const ONLINE_BY_KIND = {
archive:{label:'Archives',note:'Opening and rebuilding zip, rar and 7z files needs a server-side tool.',tools:['CloudConvert','Zamzar','Convertio']},
document:{label:'Documents',note:'Word, Pages, PowerPoint and PDF work is done by a hosted converter.',tools:['CloudConvert','Zamzar','iLovePDF','Convertio']},
font:{label:'Fonts',note:'Font files are converted by a hosted converter.',tools:['CloudConvert','Zamzar']},
video:{label:'Video',note:'A hosted encoder is faster and handles more codecs than a browser can.',tools:['HandBrake','CloudConvert','EzGIF']},
audio:{label:'Audio',note:'A hosted converter handles rarer codecs and metadata.',tools:['CloudConvert','Zamzar','Convertio']},
image:{label:'Images',note:'A hosted converter handles exotic formats and colour profiles.',tools:['CloudConvert','VectorMagic','TinyPNG','EzGIF']},
unknown:{label:'Anything else',note:'Choose an external service if you need another format. Nothing is uploaded automatically.',tools:['CloudConvert','Zamzar','Convertio']}
};
const VIDEO_OPS = {
gif:{label:'Animated GIF · first 10 s',ext:'gif',type:'image/gif',args:()=>['-t','10','-an','-vf','fps=12,scale=480:-2:flags=lanczos','-loop','0']},
flac:{label:'FLAC audio',ext:'flac',type:'audio/flac',args:()=>['-vn','-c:a','flac']},
opus:{label:'Opus audio',ext:'opus',type:'audio/ogg',args:()=>['-vn','-c:a','libopus','-b:a','128k']},
m4a:{label:'M4A audio',ext:'m4a',type:'audio/mp4',args:()=>['-vn','-c:a','aac','-b:a','192k']},
mp4:{label:'MP4 video',ext:'mp4',type:'video/mp4',args:()=>['-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart']},
mov:{label:'MOV video',ext:'mov',type:'video/quicktime',args:()=>['-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k']},
webm:{label:'WebM video',ext:'webm',type:'video/webm',args:()=>['-c:v','libvpx-vp9','-crf','34','-b:v','0','-deadline','realtime','-cpu-used','5','-c:a','libopus','-b:a','128k']},
mp3:{label:'MP3 audio only',ext:'mp3',type:'audio/mpeg',args:()=>['-vn','-c:a','libmp3lame','-b:a','192k']},
wav:{label:'WAV audio only',ext:'wav',type:'audio/wav',args:()=>['-vn','-c:a','pcm_s16le']},
compress:{label:'Smaller MP4 (720p)',ext:'mp4',type:'video/mp4',args:()=>['-vf','scale=-2:720','-c:v','libx264','-preset','veryfast','-crf','30','-c:a','aac','-b:a','128k','-movflags','+faststart']},
shrink:{label:'Smaller MP4 (480p)',ext:'mp4',type:'video/mp4',args:()=>['-vf','scale=-2:480','-c:v','libx264','-preset','veryfast','-crf','32','-c:a','aac','-b:a','96k','-movflags','+faststart']}
};
const AUDIO_OPS = {
flac:VIDEO_OPS.flac,opus:VIDEO_OPS.opus,
mp3:{label:'MP3 192 kbps',ext:'mp3',type:'audio/mpeg',args:()=>['-c:a','libmp3lame','-b:a','192k']},
small:{label:'MP3 96 kbps (smaller)',ext:'mp3',type:'audio/mpeg',args:()=>['-c:a','libmp3lame','-b:a','96k']},
wav:{label:'WAV lossless',ext:'wav',type:'audio/wav',args:()=>['-c:a','pcm_s16le']},
m4a:{label:'M4A (AAC 256k)',ext:'m4a',type:'audio/mp4',args:()=>['-c:a','aac','-b:a','256k']},
ogg:{label:'OGG Vorbis',ext:'ogg',type:'audio/ogg',args:()=>['-c:a','libvorbis','-q:a','5']}
};
const IMAGE_TARGETS = {
jpeg:{label:'JPEG',mime:'image/jpeg',ext:'jpg'},
png:{label:'PNG',mime:'image/png',ext:'png'},
webp:{label:'WebP',mime:'image/webp',ext:'webp'}
};
const SIGNATURES = [
{kind:'image',ext:['png'],test:b=>b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47},
{kind:'image',ext:['jpg','jpeg'],test:b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff},
{kind:'image',ext:['gif'],test:b=>b.slice(0,3).reduce((s,n)=>s+String.fromCharCode(n),'')==='GIF'},
{kind:'image',ext:['webp'],test:b=>b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='RIFF'&&b.slice(8,12).reduce((s,n)=>s+String.fromCharCode(n),'')==='WEBP'},
{kind:'video',ext:['mp4','m4v','mov','3gp'],test:b=>b.slice(4,8).reduce((s,n)=>s+String.fromCharCode(n),'')==='ftyp'},
{kind:'audio',ext:['mp3'],test:b=>b.slice(0,3).reduce((s,n)=>s+String.fromCharCode(n),'')==='ID3'||(b[0]===0xff&&(b[1]&0xe0)===0xe0)},
{kind:'audio',ext:['wav'],test:b=>b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='RIFF'&&b.slice(8,12).reduce((s,n)=>s+String.fromCharCode(n),'')==='WAVE'},
{kind:'audio',ext:['flac'],test:b=>b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='fLaC'},
{kind:'audio',ext:['ogg','oga','opus'],test:b=>b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='OggS'},
{kind:'archive',ext:['zip'],test:b=>b.slice(0,2).reduce((s,n)=>s+String.fromCharCode(n),'')==='PK'},
{kind:'archive',ext:['gz','tar'],test:b=>b[0]===0x1f&&b[1]===0x8b},
{kind:'archive',ext:['rar'],test:b=>b.slice(0,7).reduce((s,n)=>s+String.fromCharCode(n),'')==='Rar!'},
{kind:'archive',ext:['7z'],test:b=>b.slice(0,2).reduce((s,n)=>s+String.fromCharCode(n),'')==='7z'},
{kind:'document',ext:['pdf'],test:b=>b.slice(0,5).reduce((s,n)=>s+String.fromCharCode(n),'')==='%PDF-'},
{kind:'document',ext:['doc','docx','odt','rtf'],test:b=>b.slice(0,2).reduce((s,n)=>s+String.fromCharCode(n),'')==='PK'||b.slice(0,5).reduce((s,n)=>s+String.fromCharCode(n),'')==='{\\rtf'},
{kind:'font',ext:['ttf','otf','woff','woff2'],test:b=>b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='wOFF'||b[0]===0x00&&b[1]===0x01&&b[2]===0x00&&b[3]===0x00||b.slice(0,4).reduce((s,n)=>s+String.fromCharCode(n),'')==='OTTO'}
];
const BY_EXTENSION = {
mp4:'video',m4v:'video',mov:'video',webm:'video',mkv:'video',avi:'video',mpg:'video',mpeg:'video',wmv:'video',flv:'video','3gp':'video',
mp3:'audio',wav:'audio',m4a:'audio',aac:'audio',ogg:'audio',oga:'audio',opus:'audio',flac:'audio',wma:'audio',aiff:'audio',
png:'image',jpg:'image',jpeg:'image',webp:'image',gif:'image',bmp:'image',avif:'image',heic:'image',tiff:'image',tif:'image',svg:'image',
zip:'archive',rar:'archive','7z':'archive',gz:'archive',tar:'archive',
pdf:'document',doc:'document',docx:'document',odt:'document',rtf:'document',ppt:'document',pptx:'document',xls:'document',xlsx:'document',
ttf:'font',otf:'font',woff:'font',woff2:'font'
};
const FFMPEG_JS = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js';
const FFMPEG_CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd';
function escapeHtml(value){
return String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function baseName(name){
return String(name||'file').replace(/\.[^.]+$/,'');
}
function readBytes(file,count){
return new Promise((resolve,reject)=>{
const reader=new FileReader();
reader.onload=()=>resolve(new Uint8Array(reader.result));
reader.onerror=()=>reject(reader.error||new Error('Could not read that file.'));
reader.readAsArrayBuffer(file.slice(0,count));
});
}
async function sniff(file){
const name=(file.name||'').toLowerCase();
const ext=(name.split('.').pop()||'').split(/[?#]/)[0];
let kind=BY_EXTENSION[ext]||(/^(image|video|audio)\//.test(file.type||'')?file.type.split('/')[0]:null);
try{
const head=await readBytes(file,16);
for(const sig of SIGNATURES){
let hit=false;
try{hit=sig.test(head)}catch(error){hit=false}
if(hit){kind=sig.kind;break}
}
}catch(error){/* the extension is enough to carry on */}
if((kind==='video'||kind==='audio')&&name.endsWith('.m4a'))kind='audio';
if(kind==='archive'&&['pptx','docx','xlsx','odt'].includes(ext))kind='document';
if(!kind&&['csv','tsv','json','txt','md'].includes(ext))kind='document';
return {ext,kind:kind||'unknown'};
}
function probeImage(file){
if(typeof createImageBitmap!=='function')return Promise.resolve(null);
return createImageBitmap(file).then(bitmap=>{const out={width:bitmap.width,height:bitmap.height};bitmap.close&&bitmap.close();return out}).catch(()=>null);
}
function probeMedia(file,kind){
return new Promise(resolve=>{
const url=URL.createObjectURL(file);
const el=document.createElement(kind==='video'?'video':'audio');
let settled=false;
const done=value=>{if(settled)return;settled=true;URL.revokeObjectURL(url);resolve(value)};
el.preload='metadata';
el.onloadedmetadata=()=>done({
width:el.videoWidth||null,
height:el.videoHeight||null,
seconds:isFinite(el.duration)?Math.round(el.duration):null
});
el.onerror=()=>done(null);
setTimeout(()=>done(null),8000);
el.src=url;
});
}
function sizeText(bytes){
if(!isFinite(bytes))return 'unknown size';
const units=['bytes','KB','MB','GB'];
let value=bytes,index=0;
while(value>=1024&&index<units.length-1){value/=1024;index++}
return (index===0?value:Math.round(value*10)/10)+' '+units[index];
}
function durationText(seconds){
if(!isFinite(seconds)||seconds<=0)return '';
const m=Math.floor(seconds/60),s=Math.round(seconds%60);
return m+' min '+(s<10?'0':'')+s+' s';
}
function loadScript(src){
return new Promise((resolve,reject)=>{
if(document.querySelector('script[data-ffmpeg-js]'))return resolve();
const el=document.createElement('script');
el.src=src;el.async=true;el.dataset.ffmpegJs='1';
el.onload=()=>resolve();
el.onerror=()=>reject(new Error('The conversion engine could not be downloaded.'));
document.head.appendChild(el);
});
}
async function blobUrl(url,type){
const response=await fetch(url);
if(!response.ok)throw new Error('The conversion engine could not be downloaded.');
return URL.createObjectURL(await response.blob());
}
let enginePromise=null;
function engine(){
if(enginePromise)return enginePromise;
enginePromise=(async()=>{
await loadScript(FFMPEG_JS);
const Ctor=window.FFmpegWASM&&window.FFmpegWASM.FFmpeg;
if(!Ctor)throw new Error('The conversion engine did not start.');
const ff=new Ctor();
const core=await blobUrl(FFMPEG_CORE+'/ffmpeg-core.js','text/javascript');
const wasm=await blobUrl(FFMPEG_CORE+'/ffmpeg-core.wasm','application/wasm');
try{
await ff.load({coreURL:core,wasmURL:wasm});
}catch(error){
/* Newer builds split the worker out; without this the engine never starts on some browsers. */
const worker=await blobUrl('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js','text/javascript');
await ff.load({coreURL:core,wasmURL:wasm,classWorkerURL:worker});
}
return ff;
})().catch(error=>{enginePromise=null;throw error});
return enginePromise;
}
async function runEngine(file,op,onProgress){
const ff=await engine();
const job=crypto.randomUUID();
const input=job+'-input-'+(file.name||'file').replace(/[^\w.-]/g,'_');
const output=job+'-output.'+op.ext;
const listener=({progress})=>{if(onProgress&&isFinite(progress))onProgress(Math.max(0,Math.min(1,progress)))};
ff.on('progress',listener);
try{
await ff.writeFile(input,new Uint8Array(await file.arrayBuffer()));
const code=await ff.exec(['-i',input,...op.args(),output]);
if(code&&code!==0)throw new Error('The conversion did not finish cleanly.');
const data=await ff.readFile(output);
const bytes=data instanceof Uint8Array?data:new Uint8Array(data);
return new File([bytes],baseName(file.name)+'-converted.'+op.ext,{type:op.type});
}finally{
await Promise.all([ff.deleteFile(input).catch(()=>{}),ff.deleteFile(output).catch(()=>{})]);
ff.off('progress',listener);
}
}
async function convertImage(file,target,quality){
const bitmap=await createImageBitmap(file).catch(()=>null);
if(!bitmap)throw new Error('This image could not be opened.');
const canvas=document.createElement('canvas');
canvas.width=bitmap.width;canvas.height=bitmap.height;
const ctx=canvas.getContext('2d');
ctx.drawImage(bitmap,0,0);
bitmap.close&&bitmap.close();
const blob=await new Promise(resolve=>canvas.toBlob(resolve,target.mime,quality));
if(!blob)throw new Error('This image could not be re-encoded.');
return new File([blob],baseName(file.name)+'.'+target.ext,{type:target.mime});
}
async function compressPdf(file){
const mod=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js');
const doc=await mod.PDFDocument.load(await file.arrayBuffer());
const out=await doc.save({useObjectStreams:true});
return new File([out],baseName(file.name)+'-compressed.pdf',{type:'application/pdf'});
}
async function audioToWav(file){
const ctx=new (window.AudioContext||window.webkitAudioContext)();
const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
const channels=buffer.numberOfChannels,frames=buffer.length,rate=buffer.sampleRate;
const block=2,data=new ArrayBuffer(44+frames*channels*block),view=new DataView(data);
const ascii=(offset,text)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))};
ascii(0,'RIFF');view.setUint32(4,36+frames*channels*block,true);ascii(8,'WAVE');
ascii(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);
view.setUint32(24,rate,true);view.setUint32(28,rate*channels*block,true);view.setUint16(32,channels*block,true);view.setUint16(34,16,true);
ascii(36,'data');view.setUint32(40,frames*channels*block,true);
const samples=[];
for(let c=0;c<channels;c++)samples.push(buffer.getChannelData(c));
let offset=44;
for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){const s=Math.max(-1,Math.min(1,samples[c][i]));view.setInt16(offset,s<0?s*0x8000:s*0x7fff,true);offset+=2}
ctx.close();
return new File([data],baseName(file.name)+'.wav',{type:'audio/wav'});
}
let tableLibrary;
async function convertTable(file,format){
 if(file.size>10*1024*1024)throw Error('Choose a table up to 10 MB.');
 if(!window.Papa){
  tableLibrary??=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='/vendor/converters/papaparse-5.5.3.js';
   script.onload=resolve;script.onerror=()=>{tableLibrary=null;reject(Error('Could not load the table converter.'))};document.head.append(script);
  });
  await tableLibrary;
 }
 const text=await file.text();
 let rows;
 if(/\.json$/i.test(file.name)){
  rows=JSON.parse(text);
  if(!Array.isArray(rows)||!rows.length||!rows.every(r=>r&&typeof r==='object'&&Array.isArray(r)===Array.isArray(rows[0])&&Object.values(r).every(v=>v===null||typeof v!=='object')))throw Error('Use a JSON array of flat records or rows.');
  if(!Array.isArray(rows[0])){
   const fields=[...new Set(rows.flatMap(r=>Object.keys(r)))];
   if(fields.length*rows.length>1000000)throw Error('Table too large.');
   rows=[fields,...rows.map(r=>fields.map(k=>Object.hasOwn(r,k)?r[k]:''))];
  }
 }else{
  const parsed=window.Papa.parse(text,{delimiter:/\.tsv$/i.test(file.name)?'\t':',',skipEmptyLines:true});
  if(parsed.errors.length)throw Error('Check the table quotes and separators.');
  rows=parsed.data;
 }
 const data=format==='json'?JSON.stringify(rows,null,2):window.Papa.unparse(rows,{delimiter:format==='tsv'?'\t':',',escapeFormulae:true});
 return new File([data],baseName(file.name)+'.'+format,{type:format==='json'?'application/json':format==='tsv'?'text/tab-separated-values':'text/csv'});
}
async function documentText(file){
 if(file.size>20*1024*1024)throw Error('Choose a document under 20 MB.');
 const {unzipSync}=await import('/vendor/converters/fflate-0.8.2.mjs');
 let total=0;
 const parts=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
  if(!/^(word\/document|ppt\/slides\/slide\d+|content)\.xml$/.test(entry.name))return false;
  total+=entry.originalSize;if(total>16000000)throw Error('Document text too large.');return true;
 }});
 const text=Object.keys(parts).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(key=>{
  const xml=new TextDecoder().decode(parts[key]);
  if(/<!DOCTYPE/i.test(xml))throw Error('Unsupported document markup.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  return [...doc.getElementsByTagNameNS('*','p')].map(n=>n.textContent).join('\n');
 }).join('\n\n');
 if(!text.trim())throw Error('No readable paragraphs found.');
 return new File([text],baseName(file.name)+'.txt',{type:'text/plain'});
}
export async function convertLinkedMedia(file,kind,format){
if(file.size>MEMORY_HEAVY_TRANSCODE)throw Error('Choose a file under 125 MB for browser conversion.');
if(format==='zip'){
 const {zip}=await import('/vendor/converters/fflate-0.8.2.mjs');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const name=file.name.replace(/[/\\]/g,'_');
 const output=await new Promise((resolve,reject)=>zip({[name]:bytes},{level:5},(err,data)=>err?reject(err):resolve(data)));
 return new File([output],file.name+'.zip',{type:'application/zip'});
}
if(format==='txt')return documentText(file);
if(['csv','tsv','json'].includes(format))return convertTable(file,format);
if(format==='pdf'&&kind==='document')return compressPdf(file);
if(format==='pdf'&&kind==='image'){
 const {PDFDocument}=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js');
 const pdf=await PDFDocument.create(),png=await convertImage(file,IMAGE_TARGETS.png,1);
 const image=await pdf.embedPng(await png.arrayBuffer()),page=pdf.addPage([image.width,image.height]);
 page.drawImage(image);return new File([await pdf.save()],baseName(file.name)+'.pdf',{type:'application/pdf'});
}
if(kind==='image'&&IMAGE_TARGETS[format])return convertImage(file,IMAGE_TARGETS[format],.92);
if(kind==='audio'&&format==='wav')return audioToWav(file);
const height=kind==='video'&&/^mp4-(2160|1440|1080|720|480|360|240|144)$/.test(format)?Number(format.slice(4)):0;
const op=height?{...VIDEO_OPS.mp4,args:()=>['-vf',"scale=-2:'min(ih,"+height+")'",...VIDEO_OPS.mp4.args()]}:(kind==='audio'?AUDIO_OPS:kind==='video'?VIDEO_OPS:{})[format];
if(!op)throw Error('Choose a format for this media type.');
const output=await runEngine(file,op);
return height?new File([output],baseName(file.name)+'-'+height+'p.mp4',{type:'video/mp4'}):output;
}
function toolLinks(names){
return names.map(name=>ONLINE_TOOLS.find(tool=>tool.name===name)).filter(Boolean);
}
export function mountToolsStudio(root,helper){
const download=helper&&helper.downloadBlob?helper.downloadBlob:(blob,name)=>{
const a=document.createElement('a');
a.href=URL.createObjectURL(blob);a.download=name;
document.body.appendChild(a);a.click();
setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},0);
};
let current=null, intakeGeneration=0, previewURL='';
let busy=false;
let activeTrimmer=null;
let activeImageAdjuster=null;
let trimmerImport=null;
let craftApi=null;
async function loadTrimmer(){
if(!trimmerImport)trimmerImport=import('./tools-video-trim.js?v=20261014-local-trim-1').catch(error=>{trimmerImport=null;throw error});
return trimmerImport;
}
if(!document.getElementById('biglwaToolsTrimCss')){
const style=document.createElement('style');style.id='biglwaToolsTrimCss';
style.textContent='.tool-trim-area{margin:16px 0;padding:15px;border:1px solid #bdaba0;border-radius:13px;background:#faf5ec}.tool-trim-area h3{margin:0 0 8px;font:700 20px Georgia,serif}.tool-trim-timeline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:10px 0}.tool-trim-timeline label{display:grid;gap:5px;min-width:0;font:700 12px system-ui}.tool-trim-timeline input{width:100%;box-sizing:border-box;padding:9px;border:1px solid #bfa99a;border-radius:7px;background:#fff}.tool-trim-area [data-trim-status]{font:600 11px/1.45 system-ui}.tool-trim-area .tool-actions{display:flex;flex-wrap:wrap;gap:8px}.tool-trim-area [data-trim-preview]:focus-visible,.tool-trim-area [data-trim-export]:focus-visible{outline:3px solid #b05769;outline-offset:2px}@media(max-width:500px){.tool-trim-timeline{grid-template-columns:1fr}}';
document.head.appendChild(style);
}
if(!document.getElementById('lwaziFollowCheckLaunchCss')){
 const style=document.createElement('style');style.id='lwaziFollowCheckLaunchCss';
 style.textContent='.lwazi-followcheck-card{padding:17px 20px;margin-bottom:16px}.lwazi-followcheck-row{display:flex;align-items:center;justify-content:space-between;gap:18px}.lwazi-followcheck-copy{min-width:0}.lwazi-followcheck-kicker{display:block;margin-bottom:6px;font:700 9px/1.3 system-ui;letter-spacing:.16em;text-transform:uppercase;opacity:.7}.lwazi-followcheck-copy h2{margin:0 0 5px;font:400 23px Georgia,serif}.lwazi-followcheck-copy p{margin:0;max-width:650px;font:12px/1.55 system-ui;opacity:.78}.lwazi-followcheck-row .module-action{flex:none;text-decoration:none}@media(max-width:620px){.lwazi-followcheck-row{align-items:flex-start;flex-direction:column}.lwazi-followcheck-row .module-action{width:100%;text-align:center}}';
 document.head.appendChild(style);
}
root.innerHTML=\`
    <section class="module-card wide lwazi-followcheck-card" aria-label="Lwazi social utility">
      <div class="lwazi-followcheck-row">
        <div class="lwazi-followcheck-copy">
          <small class="lwazi-followcheck-kicker">L’WAZI · SOCIAL UTILITY · BETA</small>
          <h2>FollowCheck</h2>
          <p>Compare an Instagram export, find accounts that do not follow you back, and keep a review queue. Your export and review history stay in this browser. Unfollowing is completed manually in Instagram.</p>
        </div>
        <a class="module-action" href="/tools/followcheck/">Open FollowCheck ↗</a>
      </div>
    </section>
    <section class="module-card wide" id="craftSuite" aria-label="BIG LWA creative workshop"><p role="status">Opening the BIG LWA workshop…</p></section>
    <section class="tool-intake">
      <div class="tool-drop" id="toolDrop" tabindex="0" role="button" aria-label="Drop a file here or choose one">
        <strong>Drop a file here · rotate, crop & filter images</strong>
        <span>Video, audio, images, PDFs, archives, documents, anything.</span>
        <em>BIGLWA works out what it is and offers the conversions that suit it. Files up to 500 MB are accepted locally; large video trimming does not upload.</em>
        <button class="module-action" type="button" id="toolPick">Choose a file</button>
        <input id="toolFile" type="file" multiple hidden><img id="toolDroppedImage" alt="Selected local image" hidden style="display:none;max-width:100%;max-height:320px;object-fit:contain;border-radius:8px">
      </div>
      <div class="tool-actions"><a class="module-action ghost" id="toolCloudConvert" href="https://cloudconvert.com/" target="_blank" rel="noopener noreferrer">Open CloudConvert ↗</a><span class="tool-note">External converter. Select your file there to upload it.</span></div>
      <div class="tool-status" id="toolStatus">Nothing loaded yet.</div>
      <div class="tool-progress" id="toolProgress" hidden><span id="toolProgressBar"></span><em id="toolProgressText"></em></div>
    </section>
    <label class="tool-note"><input type="checkbox" id="toolAccountCopy"> Also save converted files privately to my account (up to 32 MB each)</label><section class="tool-result" id="toolResult"></section>
    <section class="tool-groups" id="toolGroups"></section>
    <section class="module-card wide tool-directory">
      <details id="toolDirectoryFold"><summary>Tool directory <span>Browse all tools ▾</span></summary>
      <p>External web tools may require uploads; desktop tools run separately. Check provider terms. If uploading, your file leaves this device.</p>
      <div class="tool-directory-grid" id="toolDirectoryGrid"></div></details>
      <label class="tool-directory-search">Find a tool for your task<input id="toolDirectoryQuery" type="search" placeholder="e.g. MP4 to MP3, merge PDF, make a GIF" autocomplete="off"></label>
      <div id="toolDirectoryMatch" aria-live="polite"></div>
    </section>
    <section class="module-card wide tool-links">
      <h2>Media from a link</h2>
      <p>Paste a link, choose a format and save available media.</p>
      <form class="module-form two" id="toolLinkForm">
        <input class="module-input" name="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="Paste a media or file link…">
        <button class="module-action" type="submit">Convert / download</button>
        <label class="tool-link-auto"><input type="checkbox" name="autoSave" checked> Auto-save direct files</label><label class="tool-link-format">Preferred format <select name="format"><option value="original">Original</option><option value="mp3">MP3</option><option value="mp4">MP4</option><option value="wav">WAV</option><option value="webm">WebM</option><option value="png">PNG</option><option value="jpeg">JPG</option><option value="m4a">M4A</option><option value="flac">FLAC</option><option value="opus">OPUS</option><option value="ogg">OGG</option><option value="mov">MOV</option><option value="webp">WEBP</option><option value="pdf">PDF</option><option value="zip">ZIP</option></select></label>
      </form>
      <div class="module-status" id="toolLinkStatus">No media selected.</div>
      <div id="toolLinkDownloads"></div><div class="tool-link-preview" id="toolLinkPreview" aria-live="polite"></div>
      <p class="tool-note">Convert and save files you have permission to use. No ad required.</p>
    </section>`;
const directory=window.BigLWAToolCatalog,fold=root.querySelector('#toolDirectoryFold'),query=root.querySelector('#toolDirectoryQuery'),grid=root.querySelector('#toolDirectoryGrid'),matches=root.querySelector('#toolDirectoryMatch');
const redraw=()=>{const q=query.value.trim(),ranked=directory.rank(q,{all:true});matches.innerHTML=q?(ranked.length?directory.card(ranked[0],0):directory.fallback(q)):'';grid.innerHTML=(q?ranked.slice(1):directory.tools).map((t,i)=>directory.card(t,i+1)).join('');fold.querySelector('summary span').textContent=q?(ranked.length>1?(ranked.length-1)+' more matches ▾':'No additional matches ▾'):'Browse all tools ▾';};
query.addEventListener('input',redraw);redraw();
// Independently load creative editors; file conversions and video trim still
// work even when the external ArtCraft release build is unavailable.
import('./tools-craft.js?v=20261116-symbol-workshop-1&tour=20261117-1&sections=20261117-1&faceicon=20261117-1&deviantart=20261128-1&compact=20261202-2&daily=20261206-1')
.then(mod=>mod.mountCraftSuite(root.querySelector('#craftSuite')))
.then(api=>{craftApi=api})
.catch(error=>{
console.warn('BIG LWA Workshop integration:',error);
const el=root.querySelector('#craftSuite');
if(el)el.innerHTML='<h2>the workshop</h2><p>The creative editor could not load. <a href="https://getartcraft.com/apps" target="_blank" rel="noopener noreferrer">GetArtCraft apps ↗</a></p>';
});
const statusEl=root.querySelector('#toolStatus');
const resultEl=root.querySelector('#toolResult');
const groupsEl=root.querySelector('#toolGroups');
const progressEl=root.querySelector('#toolProgress');
const barEl=root.querySelector('#toolProgressBar');
const textEl=root.querySelector('#toolProgressText');
const input=root.querySelector('#toolFile');
const drop=root.querySelector('#toolDrop');
root.querySelector('#toolPick').addEventListener('click',()=>input.click());
drop.addEventListener('click',event=>{if(event.target===drop||event.target.tagName==='STRONG'||event.target.tagName==='SPAN'||event.target.tagName==='EM')input.click()});
drop.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();input.click()}});
input.addEventListener('change',()=>{if(input.files&&input.files[0]){const file=input.files[0];input.value='';handle(file)}});
['dragenter','dragover'].forEach(type=>drop.addEventListener(type,event=>{event.preventDefault();drop.classList.add('is-over')}));
['dragleave','drop'].forEach(type=>drop.addEventListener(type,event=>{event.preventDefault();drop.classList.remove('is-over')}));
drop.addEventListener('drop',event=>{
const file=event.dataTransfer&&event.dataTransfer.files&&event.dataTransfer.files[0];
if(file)handle(file);
});
let linkRequest=0;
root.querySelector('#toolLinkForm').addEventListener('submit',async event=>{
event.preventDefault();
const request=++linkRequest;
const formData=new FormData(event.target),link=String(formData.get('url')||'').trim(),autoSave=formData.get('autoSave')==='on',preferredFormat=String(formData.get('format')||'original');
const note=root.querySelector('#toolLinkStatus'),preview=root.querySelector('#toolLinkPreview');
preview.replaceChildren();
const downloads=root.querySelector('#toolLinkDownloads');downloads.querySelector('.bl-link-close')?.click();downloads.replaceChildren();
if(!link){note.textContent='Paste a link first.';return}
note.textContent='Checking your link…';
if(!window.BigLWALinkTools){
try{await import('/lwazi-link-tools-20261114.js?v=20261114-link-inspector-v1&provider=20261201-1&transfer=20261128-2&workshop=20261128-3&quickconvert=20261201-2&release=20261202-4&studioRestore=20261203-1&songmatch=20261203-1&universal=20261203-1&playmatch=20261203-1')}catch{}
}
if(request!==linkRequest||!root.isConnected)return;
if(!window.BigLWALinkTools){note.textContent='Download tools could not load. Please refresh and try again.';return}
const url=window.BigLWALinkTools.parse(link);
if(!url){note.textContent='That needs to be a full link starting with https://';return}
if(url.protocol!=='https:'||url.username||url.password||url.port){
note.textContent='Use a secure https:// media link.';return
}
if(!window.BigLWALinkTools.renderForQuery(downloads,url.href,{inline:true,autoSave,preferredFormat})){note.textContent='The download tool could not read this link.';return;}
if(window.BigLWALinkTools.resolveMedia(url)){
note.textContent=autoSave?'Preparing your available file…':'Choose a format or resolution below.';return;
}
if(window.BigLWALinkTools.soundcloudSource?.(url)){note.textContent='SoundCloud audio';return;}
const service=window.BigLWALinkTools.converterFor?.(url);
if(service){note.textContent=service.platform+' · original player or external converter';return;}
const host=url.hostname.toLowerCase();
let embed='',label='';
if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(host)){
const id=host==='youtu.be'?url.pathname.slice(1):url.pathname.startsWith('/shorts/')?url.pathname.split('/')[2]:url.searchParams.get('v');
if(/^[A-Za-z0-9_-]{11}$/.test(id||'')){embed='https://www.youtube-nocookie.com/embed/'+id;label='YouTube'}
}else if(['tiktok.com','www.tiktok.com','m.tiktok.com'].includes(host)){
const id=url.pathname.match(/^\/@[A-Za-z0-9._-]{1,80}\/video\/(\d{10,30})\/?$/)?.[1];
if(id){embed='https://www.tiktok.com/player/v1/'+id;label='TikTok'}
}else if(['soundcloud.com','www.soundcloud.com'].includes(host)){
if(/^\/[^/]+\/[^/]+/.test(url.pathname)){embed='https://w.soundcloud.com/player/?url='+encodeURIComponent(url.href);label='SoundCloud'}
}
if(!embed){
note.textContent=autoSave?'Checking available files…':'Choose a conversion below.';
return;
}
const frame=document.createElement('iframe');
frame.title=label+' media preview';frame.loading='lazy';
frame.referrerPolicy='strict-origin-when-cross-origin';
frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
frame.style.cssText='display:block;width:100%;height:'+ (label==='SoundCloud'?'145px':'240px')+';max-height:76vh;border:0;border-radius:12px';
frame.src=embed;
const original=document.createElement('a');
original.href=url.href;original.target='_blank';original.rel='noopener noreferrer';
original.textContent='Open original on '+label+' ↗';
original.className='module-action ghost';
preview.append(frame,original);
note.textContent='Previewing '+label+' · playback is provided by the original source.';
});
root.querySelector('#toolLinkForm input').addEventListener('paste',()=>setTimeout(()=>{const form=root.querySelector('#toolLinkForm');if(form?.querySelector('input')?.value.trim())form.requestSubmit()},0));
function setProgress(fraction,text){
if(fraction==null){progressEl.hidden=true;return}
progressEl.hidden=false;
barEl.style.width=Math.round(fraction*100)+'%';
textEl.textContent=text;
}
async function save(file,label,owner){
download(file,file.name);
statusEl.textContent='Download started for '+file.name+' — '+sizeText(file.size)+'.';
resultEl.innerHTML='<div class="tool-done"><b>'+escapeHtml(label)+'</b><span>'+escapeHtml(file.name)+' · '+sizeText(file.size)+'</span></div>';
if(root.querySelector('#toolAccountCopy')?.checked){
 const receipt=document.createElement('p');receipt.setAttribute('role','status');resultEl.append(receipt);
 if(window.StudioVault)await window.StudioVault.save(owner,'tools',file,file.name,receipt);
 else receipt.textContent='Private storage unavailable. Keep the download.';
}
}
async function run(label,job){
if(busy)return;
busy=true;
statusEl.textContent=label+'…';
setProgress(0,label);
const started=Date.now();
try{
const owner=window.StudioVault?.owner();
const out=await job(progress=>setProgress(progress,label+'…'));
setProgress(1,label+' done');
await save(out,label,owner);
}catch(error){
statusEl.textContent=label+' did not work: '+(error&&error.message?error.message:'unknown problem');
console.error('BIGLWA Tools — '+label+' failed:',error);
setProgress(null);
root.querySelector('#toolGroups').querySelectorAll('button').forEach(button=>{button.disabled=false});
}finally{
busy=false;
setTimeout(()=>setProgress(null),900);
console.log(label+' took '+((Date.now()-started)/1000).toFixed(1)+'s');
}
}
function operationButtons(entries){
return entries.map(entry=>{
const {op,label}=entry;
return '<button class="module-action" type="button" data-op="'+escapeHtml(op)+'">'+escapeHtml(label)+'</button>';
}).join('');
}
async function handle(file){
if(!file)return;
const generation=++intakeGeneration;
const dropImage=root.querySelector('#toolDroppedImage');
if(previewURL){URL.revokeObjectURL(previewURL);previewURL=''}
dropImage.hidden=true;dropImage.style.display='none';dropImage.removeAttribute('src');
if(file.size>MAX_LOCAL_FILE_BYTES){
statusEl.textContent='File too large: '+sizeText(file.size)+'. Maximum: 500 MB per file. Nothing was uploaded.';
resultEl.innerHTML='';groupsEl.replaceChildren();return;
}
activeTrimmer?.dispose();activeTrimmer=null;
activeImageAdjuster?.dispose?.();activeImageAdjuster=null;
current=file;
statusEl.textContent='Looking at '+file.name+' ('+sizeText(file.size)+')…';
resultEl.innerHTML='';
const found=await sniff(file);
if(generation!==intakeGeneration||!root.isConnected)return;
const kind=found.kind;
if(kind==='image'){previewURL=URL.createObjectURL(file);dropImage.src=previewURL;dropImage.hidden=false;dropImage.style.display='block';}
const meta=[];
meta.push('Recognised as '+kind);
meta.push(sizeText(file.size));
if(found.ext)meta.push('.'+found.ext);
let extra={};
if(kind==='image'){
extra=await probeImage(file)||{};
if(extra.width)meta.push(extra.width+' × '+extra.height+' px');
}else if(kind==='video'||kind==='audio'){
extra=await probeMedia(file,kind)||{};
if(extra.width)meta.push(extra.width+' × '+extra.height+' px');
if(extra.seconds)meta.push(durationText(extra.seconds));
}
if(generation!==intakeGeneration||!root.isConnected)return;
statusEl.textContent=file.name+' — '+meta.join(' · ');
const online=ONLINE_BY_KIND[kind]||ONLINE_BY_KIND.unknown;
const links=toolLinks(online.tools.filter(n=>n!=='CloudConvert'));
const cloud=root.querySelector('#toolCloudConvert');
cloud.href='https://cloudconvert.com/'+(/^(mp4|mp3|mov|mkv|wav|flac|webm|png|jpg|pdf|docx|xlsx|pptx|csv|zip)$/.test(found.ext)?found.ext+'-converter':'');
let local=[];
if(kind==='video')local=[
{op:'mp4',label:'MP4 video'},
{op:'mov',label:'MOV video'},
{op:'mp3',label:'MP3 audio only'},
{op:'wav',label:'WAV audio only'},
{op:'compress',label:'Compress to 720p'},
{op:'shrink',label:'Compress to 480p'},
{op:'webm',label:'WebM video'}
];
else if(kind==='audio')local=[
{op:'mp3',label:'MP3 192 kbps'},
{op:'small',label:'MP3 96 kbps'},
{op:'m4a',label:'M4A'},
{op:'wav',label:'WAV lossless'},
{op:'browserwav',label:'WAV lossless (fast, browser decoder)'},
{op:'ogg',label:'OGG'}
];
else if(kind==='image')local=[
...(['image/jpeg','image/png'].includes(file.type)?[{op:'optimize',label:'Optimize at original resolution'}]:[]),
{op:'jpeg',label:'JPEG'},
{op:'png',label:'PNG'},
{op:'webp',label:'WebP'},
{op:'webp-small',label:'WebP, smaller file'},
{op:'jpeg-small',label:'JPEG, smaller file'}
];
else if(kind==='document'&&/\.pdf$/i.test(file.name))local=[{op:'pdf',label:'Compress PDF'}];
else if(kind==='audio'&&/\.pdf$/i.test(file.name))local=[];
if(kind==='video')local.push(...['gif','m4a','flac','opus'].map(op=>({op,label:VIDEO_OPS[op].label})));
if(kind==='audio')local.push({op:'flac',label:'FLAC'},{op:'opus',label:'Opus'});
if(kind==='image')local.push({op:'pdf',label:'PDF'});
if(['csv','tsv','json'].includes(found.ext))local.push(...['csv','tsv','json'].filter(x=>x!==found.ext).map(op=>({op,label:op.toUpperCase()})));
if(['docx','pptx','odt'].includes(found.ext))local.push({op:'txt',label:'Extract text'});
if(file.size<=MEMORY_HEAVY_TRANSCODE&&found.ext!=='zip')local.push({op:'zip',label:'Save as ZIP'});
let localHtml='';
if(kind==='video'||kind==='audio'){
localHtml='<p class="tool-note">Local conversion uses FFmpeg inside the browser, not an upload. Files over 125 MB may exceed available memory during full conversion. Use Trim video below or a desktop tool for large re-encoding; 500 MB is the local selection/trim limit, not a full conversion guarantee.</p>'+
'<div class="tool-actions" data-kind="'+kind+'">'+operationButtons(local)+'</div>';
}else if(kind==='image'){
localHtml='<p class="tool-note">Image conversions are drawn and re-encoded in this tab, so nothing is uploaded.</p>'+
'<div class="tool-actions" data-kind="image"><button class="module-action" type="button" data-lwa-edit-image>✎ Edit in BIG LWA sqwibblR</button>'+operationButtons(local)+'</div>';
}else if(local.length){
localHtml='<div class="tool-actions" data-kind="'+kind+'">'+operationButtons(local)+'</div>';
}
groupsEl.innerHTML=
'<section class="module-card wide tool-group"><h2>'+escapeHtml(file.name)+'</h2>'+
'<div class="tool-facts">'+meta.map(fact=>'<span>'+escapeHtml(fact)+'</span>').join('')+'</div>'+
localHtml+
(kind==='video'?'<section id="biglwaVideoTrim" class="tool-trim-area" aria-label="Trim selected video"><p role="status">Preparing trim…</p></section>':'')+
'<h3>Or use a converter online</h3><p class="tool-note">'+escapeHtml(online.note)+'</p>'+
'<div class="tool-actions">'+links.map(link=>'<a class="module-action ghost" href="'+link.url+'" target="_blank" rel="noopener nofollow">'+escapeHtml(link.name)+'</a>').join('')+'</div></section>';
if(kind==='image'){
// Native Lwazi Tool Drop photo controls are in the same file intake.
const pane=document.createElement('section');
pane.id='lwaPhotoAdjustPanel';
pane.setAttribute('aria-label','Rotate, crop and filter the selected image');
const container=groupsEl.querySelector('.tool-group');
if(container){resultEl.append(pane);}
try{
const {mountImageAdjuster}=await import('./tools-image-adjust-20261116.js?v=20261116-image-controls-1&intake=20261128-3');
if(generation!==intakeGeneration||current!==file||!pane.isConnected)return;
activeImageAdjuster=mountImageAdjuster(pane,file,{download});
}catch(error){
pane.textContent='Image adjustments could not load. Image conversions above still work.';
console.warn('[BIG LWA] Image adjustments unavailable:',error);
}
}
if(kind==='video'){
try{
const {mountVideoTrimmer}=await loadTrimmer();
if(current!==file)return;
activeTrimmer=mountVideoTrimmer(groupsEl.querySelector('#biglwaVideoTrim'),file,{
download,
onStatus:message=>{if(statusEl)statusEl.textContent=file.name+' · '+message},
onProgress:value=>setProgress(value,'Trimming video…')
});
}catch(error){
const area=groupsEl.querySelector('#biglwaVideoTrim');
if(area)area.textContent='Trim tools could not load: '+(error.message||'reload and retry.');
}
}
const editImage=groupsEl.querySelector('[data-lwa-edit-image]');
if(editImage)editImage.addEventListener('click',()=>{
if(!craftApi?.editFile?.(file)){
statusEl.textContent='The Workshop is still opening. Use sqwibblR below, or select this photo again.';
return;
}
statusEl.textContent='Opened '+file.name+' in your BIG LWA sqwibblR. The file stays in this browser.';
root.querySelector('#craftSuite')?.scrollIntoView({behavior:'smooth',block:'start'});
});
groupsEl.querySelectorAll('button[data-op]').forEach(button=>{
button.addEventListener('click',()=>{
const key=button.dataset.op;
const kindAttr=button.parentElement.dataset.kind;
const label=button.textContent;
if(['txt','pdf','zip','csv','tsv','json'].includes(key))return run(label,()=>convertLinkedMedia(file,kind,key));
if(kindAttr==='image'){
if(key==='optimize')return run(label,async progress=>{
const {optimizeUpload}=await import('/media-renditions.js?v=fullsize1');
const out=await optimizeUpload(file);progress(1);return out;
});
if(key==='webp-small')return run(label,async progress=>{progress(0.4);const out=await convertImage(file,IMAGE_TARGETS.webp,0.72);progress(1);return out});
if(key==='jpeg-small')return run(label,async progress=>{progress(0.4);const out=await convertImage(file,IMAGE_TARGETS.jpeg,0.72);progress(1);return out});
const target=IMAGE_TARGETS[key];
return run(label,async progress=>{progress(0.4);const out=await convertImage(file,target,0.92);progress(1);return out});
}
if(key==='browserwav'){
/* The browser's own decoder handles a few codecs the FFmpeg build lacks, and needs
             no 30 MB engine download, so it stays available as a second way to get a WAV. */
return run(label,async progress=>{progress(0.35);const out=await audioToWav(file);progress(1);return out});
}
const table=kindAttr==='video'?VIDEO_OPS:AUDIO_OPS;
const op=table[key];
if(!op)return;
if(file.size>MEMORY_HEAVY_TRANSCODE){
statusEl.textContent='This '+sizeText(file.size)+' file was accepted for preview/trim, but full FFmpeg conversion exceeds the safer 125 MB in-browser threshold and could crash the tab. Try Trim video above or HandBrake for full conversion.';
return;
}
return run(label,progress=>runEngine(file,op,progress));
});
});
}
return {handle};
}