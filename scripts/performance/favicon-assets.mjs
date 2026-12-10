// Build all favicon sizes from the approved, opaque, square stage artwork.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const revision='20261210-pixel-stage-1';
export function installFaviconAssets(root,destination,files){
 const source=path.join(root,'assets/brand/favicon-stage.webp');
 const brand=path.join(destination,'assets/brand');
 fs.mkdirSync(brand,{recursive:true});
 const render=(size,target)=>{
  execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',source,'-vf','scale='+size+':'+size+':flags=lanczos','-frames:v','1','-threads','1','-pix_fmt','rgb24',target],{timeout:30000});
  const png=fs.readFileSync(target);
  if(png.readUInt32BE(16)!==size||png.readUInt32BE(20)!==size||png[25]!==2)throw Error('Invalid opaque favicon: '+target);
  return png;
 };
 render(128,path.join(brand,'favicon.png'));
 render(180,path.join(destination,'apple-touch-icon.png'));
 render(192,path.join(brand,'pwa-192.png'));
 const large=render(512,path.join(brand,'pwa-512.png'));
 const images=[16,32,48,64].map(size=>({size,png:render(size,path.join(brand,'favicon-'+size+'.png'))}));
 const header=Buffer.alloc(6+16*images.length);
 header.writeUInt16LE(1,2);header.writeUInt16LE(images.length,4);
 let offset=header.length;
 images.forEach(({size,png},i)=>{
  const p=6+i*16;header[p]=size;header[p+1]=size;
  header.writeUInt16LE(1,p+4);header.writeUInt16LE(24,p+6);
  header.writeUInt32LE(png.length,p+8);header.writeUInt32LE(offset,p+12);offset+=png.length;
 });
 fs.writeFileSync(path.join(destination,'favicon.ico'),Buffer.concat([header,...images.map(x=>x.png)]));
 fs.writeFileSync(path.join(destination,'biglwa-pwa-icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,'+large.toString('base64')+'"/></svg>');
 // Retain the established paths for old bookmarks; version the icon and
 // manifest URLs so browsers do not keep the previous artwork indefinitely.
 for(const file of files){
  if(!file.endsWith('.html'))continue;
  const target=path.join(destination,file);
  if(!fs.existsSync(target))continue;
  const before=fs.readFileSync(target,'utf8');
  const after=before.replace(/(href="\/(?:favicon\.ico|assets\/brand\/favicon\.png|apple-touch-icon\.png|biglwa\.webmanifest))(?:\?[^"]*)?"/g,'$1?v='+revision+'"');
  if(after!==before)fs.writeFileSync(target,after);
 }
}
