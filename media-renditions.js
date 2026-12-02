/* BIG LWA responsive Feed image variant: preserves original bytes and metadata.
 * Works only for member-selected, directly uploaded nonanimated JPEG/PNG/WebP
 * photos. Never decodes remote social URLs or strips the stored original.
 */
export const PREVIEW_EDGE=480;
export const MAX_PREVIEW_BYTES=512*1024;
const SUPPORTED=new Set(['image/jpeg','image/png','image/webp']);

export async function makeFeedPreview(source,{maxEdge=PREVIEW_EDGE,quality=.76}={}){
 if(!(source instanceof Blob)||!SUPPORTED.has(source.type)||source.size<70000)return null;
 if(typeof createImageBitmap!=='function')return null;
 if(source.type==='image/png'){const dims=await stillDimensions(source);if(!dims||dims.width*dims.height>MAX_PIXELS)return null;}
 if(source.type==='image/webp'){
  const bytes=new Uint8Array(await source.slice(0,30).arrayBuffer());
  if(bytes.length>=21&&String.fromCharCode(...bytes.slice(12,16))==='VP8X'&&(bytes[20]&2))return null;
 }
 let bitmap=null;
 try{
  bitmap=await createImageBitmap(source,{imageOrientation:'from-image'});
  const w=bitmap.width,h=bitmap.height;
  if(!(w>0&&h>0&&w<=24000&&h<=24000))return null;
  const edge=Math.min(PREVIEW_EDGE,Math.max(96,Math.round(maxEdge)));
  const factor=Math.min(1,edge/Math.max(w,h));
  const width=Math.max(1,Math.round(w*factor)),height=Math.max(1,Math.round(h*factor));
  let blob=null;
  if(typeof OffscreenCanvas==='function'){
   const canvas=new OffscreenCanvas(width,height);
   canvas.getContext('2d',{alpha:true})?.drawImage(bitmap,0,0,width,height);
   blob=await canvas.convertToBlob({type:'image/webp',quality});
  }else if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   canvas.getContext('2d',{alpha:true})?.drawImage(bitmap,0,0,width,height);
   blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
  }
  if(!blob||blob.type!=='image/webp'||blob.size<16||
     blob.size>MAX_PREVIEW_BYTES||blob.size>=source.size*.90)return null;
  return {blob,width,height,sourceBytes:source.size,previewBytes:blob.size};
 }catch{return null}
 finally{bitmap?.close?.()}
}

export function originalUploadName(uploaded){
 const key=String(uploaded?.key||'');
 const name=key.split('/').pop();
 if(!/^[0-9]{9,15}-[A-Za-z0-9_-]{12,80}\.(?:jpg|jpeg|png|webp)$/.test(name||''))return '';
 return name;
}
export async function uploadFeedPreview(source,uploaded,{worker,token}={}){
 const name=originalUploadName(uploaded);
 if(!name||!token||!/^https:\/\/[A-Za-z0-9._-]+$/.test(String(worker||'')))return null;
 const rendition=await makeFeedPreview(source);
 if(!rendition)return null;
 try{
  const response=await fetch(worker+'/media/feed-image-variant?original='+encodeURIComponent(name),{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'image/webp'},
   body:rendition.blob
  });
  if(!response.ok)return null;
  const result=await response.json();
  const url=new URL(String(result?.url||''));
  if(url.origin!==worker||!url.pathname.startsWith('/media/feed-image-variant/'))return null;
  return {...rendition,url:url.href,key:result.key};
 }catch{return null}
}

// Full-resolution compression, serialized across all upload surfaces.
const MAX_PIXELS=24000000,MAX_INPUT=32*1024*1024;
const queueKey=Symbol.for('biglwa.media.optimize.queue');
async function stillDimensions(file){
 if(file.type==='image/png'){
  const head=new DataView(await file.slice(0,33).arrayBuffer());
  if(head.byteLength<33||head.getUint32(0)!==0x89504e47||head.getUint32(4)!==0x0d0a1a0a||head.getUint32(12)!==0x49484452)return null;
  const width=head.getUint32(16),height=head.getUint32(20);
  for(let offset=8,chunks=0;chunks<128&&offset+12<=file.size;chunks++){
   const b=new DataView(await file.slice(offset,offset+8).arrayBuffer());
   const size=b.getUint32(0),kind=b.getUint32(4);
   if(offset+12+size>file.size||kind===0x6163544c)return null;
   if(kind===0x49444154)return {width,height};
   offset+=12+size;
  }
  return null;
 }
 if(file.type==='image/jpeg'){
  const b=new DataView(await file.slice(0,512*1024).arrayBuffer());
  if(b.byteLength<4||b.getUint16(0)!==0xffd8)return null;
  for(let p=2;p+4<=b.byteLength;){
   if(b.getUint8(p++)!==255)return null;
   while(p<b.byteLength&&b.getUint8(p)===255)p++;
   if(p>=b.byteLength)return null;
   const marker=b.getUint8(p++);if(marker===0xda||marker===0xd9||p+2>b.byteLength)return null;
   if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
   const len=b.getUint16(p);if(len<2||p+len>b.byteLength)return null;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&len>=7)return {height:b.getUint16(p+3),width:b.getUint16(p+5)};
   p+=len;
  }
 }
 return null;
}
async function compressStill(file){
 let bitmap=null,img=null,objectUrl=null,canvas=null;
 try{
  const dims=await stillDimensions(file);
  if(!dims||!dims.width||!dims.height||dims.width*dims.height>MAX_PIXELS)return file;
  if(typeof createImageBitmap==='function')try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{}
  if(!bitmap&&typeof Image==='function'&&typeof URL.createObjectURL==='function'){
   objectUrl=URL.createObjectURL(file);img=new Image();img.src=objectUrl;await img.decode();
  }
  const width=bitmap?.width||img?.naturalWidth,height=bitmap?.height||img?.naturalHeight;
  if(!width||!height||width*height>MAX_PIXELS||!((width===dims.width&&height===dims.height)||(width===dims.height&&height===dims.width)))return file;
  let blob;
  if(typeof OffscreenCanvas==='function'){
   canvas=new OffscreenCanvas(width,height);
   const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return file;
   ctx.drawImage(bitmap||img,0,0);
   blob=await canvas.convertToBlob({type:'image/webp',quality:.94});
  }else if(typeof document!=='undefined'){
   canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return file;
   ctx.drawImage(bitmap||img,0,0);
   blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.94));
  }
  if(blob?.type!=='image/webp'||!blob.size||blob.size>=file.size*.90)return file;
  return typeof File==='function'?new File([blob],(file.name||'image').replace(/\.[^.]+$/,'')+'.webp',{type:blob.type,lastModified:file.lastModified||Date.now()}):blob;
 }catch{return file}finally{
  bitmap?.close?.();
  if(canvas){canvas.width=1;canvas.height=1}
  if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}
export async function optimizeUpload(file){
 if(!(file instanceof Blob)||!['image/png','image/jpeg'].includes(file.type)||file.size<70000||file.size>MAX_INPUT)return file;
 const prior=globalThis[queueKey]||Promise.resolve();
 const job=prior.catch(()=>{}).then(()=>compressStill(file));
 globalThis[queueKey]=job.then(()=>undefined,()=>undefined);
 return job;
}
