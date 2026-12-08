import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const realmFolder=/^(?:minecraft[ _-]*)?realm(?:[ _-]*(?:info|media|files|preview|previews))?$/i;
export const isRealmMediaPath=relative=>{const parts=relative.split('/');return parts.slice(0,-1).some(p=>realmFolder.test(p))&&!parts.some(p=>p.startsWith('.')||['node_modules','dist'].includes(p))&&/\.(jpg|jpeg|png|webp|gif|avif|mp4|webm|mov|m4v)$/i.test(relative)};
// Only explicit Realm media folders and supported media types are published.
// Use tracked paths in the deployment checkout, including nested/case-varied folders.
export function installRealmMedia(root,destination,{maxBytes=25*1024*1024}={}){
 const entries=[];
 let files=[];
 try{files=execFileSync('git',['-C',root,'ls-files','-z'],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean)}
 catch{
  const walk=dir=>{for(const item of fs.readdirSync(dir,{withFileTypes:true})){if(item.name.startsWith('.')||item.isSymbolicLink()||['node_modules','dist'].includes(item.name))continue;const file=path.join(dir,item.name);if(item.isDirectory())walk(file);else if(item.isFile())files.push(path.relative(root,file).split(path.sep).join('/'))}};
  walk(root);
 }
 for(const relative of [...new Set(files)].sort()){
  const parts=relative.split('/');
  if(!isRealmMediaPath(relative))continue;
  const file=path.join(root,...parts),ext=path.extname(file).toLowerCase();
  if(!fs.existsSync(file)||!fs.lstatSync(file).isFile())continue;
  const type=/^\.(jpg|jpeg|png|webp|gif|avif)$/.test(ext)?'image':/^\.(mp4|webm|mov|m4v)$/.test(ext)?'video':'';
  if(!type)continue;
  let published=relative;
  if(type==='video'&&(ext==='.mov'||ext==='.m4v'||fs.statSync(file).size>maxBytes)){
   published='assets/realm-preview/'+createHash('sha256').update(relative).digest('hex').slice(0,16)+'.mp4';
   const target=path.join(destination,published);fs.mkdirSync(path.dirname(target),{recursive:true});
   try{
    execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',file,'-map','0:v:0','-map','0:a:0?','-c:a','aac','-b:a','96k','-vf','scale=960:-2','-c:v','libx264','-preset','fast','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',target],{timeout:180000});
    if(fs.statSync(target).size>maxBytes)throw Error('preview exceeds host limit');
   }catch(error){fs.rmSync(target,{force:true});console.warn('Realm video could not be packaged:',relative,error.message);continue}
  }else{
   if(fs.statSync(file).size>maxBytes){console.warn('Realm media exceeds host limit:',relative);continue}
   const target=path.join(destination,...parts);fs.mkdirSync(path.dirname(target),{recursive:true});if(!fs.existsSync(target))fs.copyFileSync(file,target);
  }
  entries.push({type,url:'/'+published.split('/').map(encodeURIComponent).join('/'),name:path.basename(relative,path.extname(relative))});
 }
 fs.writeFileSync(path.join(destination,'realm-media.json'),JSON.stringify({version:1,media:entries},null,2)+'\n');
 console.warn('Realm gallery:',entries.length,'media assets');
 return entries;
}
