// Build all favicon sizes from the approved, opaque, square stage artwork.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const revision='20261210-pixel-stage-1';
export function installFaviconAssets(root,destination,files){
 const source=path.join(root,'assets/brand/favicon-stage.webp');
 const brand=path.join(destination,'assets/brand');
 fs.mkdirSync(brand,{recursive:true});
 const targets=new Map([
  [128,path.join(brand,'favicon.png')],
  [180,path.join(destination,'apple-touch-icon.png')],
  [192,path.join(brand,'pwa-192.png')],
  [512,path.join(brand,'pwa-512.png')],
  ...[16,32,48,64].map(size=>[size,path.join(brand,'favicon-'+size+'.png')])
 ]);
 execFileSync('python3',[path.join(root,'scripts/performance/render-favicons.py'),source,
  ...Array.from(targets,([size,target])=>size+':'+target)],{timeout:150000,stdio:'inherit'});
 const icons=new Map();
 for(const [size,target] of targets){
  const png=fs.readFileSync(target);
  if(png.readUInt32BE(16)!==size||png.readUInt32BE(20)!==size||png[25]!==2)throw Error('Invalid opaque favicon: '+target);
  icons.set(size,png);
 }
 const large=icons.get(512);
 const images=[16,32,48,64].map(size=>({size,png:icons.get(size)}));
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
