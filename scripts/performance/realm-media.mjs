import fs from 'node:fs';
import path from 'node:path';
// Build a same-origin manifest from actual uploaded Realm media; no GitHub
// credentials, directory listing or external request is needed at runtime.
export function installRealmMedia(root,destination){
 const entries=[],limit=25*1024*1024;
 const dirs=base=>fs.existsSync(base)?fs.readdirSync(base,{withFileTypes:true}).filter(e=>e.isDirectory()&&/^realm$/i.test(e.name)).map(e=>path.join(base,e.name)):[];
 const roots=[...dirs(root),...dirs(path.join(root,'assets'))];
 function visit(folder){
  for(const item of fs.readdirSync(folder,{withFileTypes:true})){
   if(item.name.startsWith('.')||item.isSymbolicLink())continue;
   const file=path.join(folder,item.name);
   if(item.isDirectory()){visit(file);continue}
   if(!item.isFile())continue;
   const ext=path.extname(item.name).toLowerCase();
   const type=/^\.(jpg|jpeg|png|webp|gif|avif)$/.test(ext)?'image':/^\.(mp4|webm)$/.test(ext)?'video':'';
   if(!type||fs.statSync(file).size>limit)continue;
   const relative=path.relative(root,file),parts=relative.split(path.sep);
   const target=path.join(destination,relative);
   fs.mkdirSync(path.dirname(target),{recursive:true});
   if(!fs.existsSync(target))fs.copyFileSync(file,target);
   entries.push({type,url:'/'+parts.map(encodeURIComponent).join('/')});
  }
 }
 roots.forEach(visit);
 entries.sort((a,b)=>a.url.localeCompare(b.url));
 fs.writeFileSync(path.join(destination,'realm-media.json'),JSON.stringify({version:1,media:entries},null,2)+'\n');
 return entries;
}
