#!/usr/bin/env node
/* BIG LWA guarded public release packager.
   node scripts/performance/build-public-site.mjs --dry-run
   node scripts/performance/build-public-site.mjs --build
   Does not rewrite tracked files. Cleans only its generated dist/public directory.
*/
import fs from 'node:fs';
import {entryDelivery} from './entry-delivery.mjs';
import {gunzipSync} from 'node:zlib';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {installFaviconAssets} from './favicon-assets.mjs';
import {installOrbitIdleArt} from './orbit-idle-art.mjs';
import {installRealmMedia,isRealmMediaPath} from './realm-media.mjs';
import {findDuplicateRealmRootCopies} from './duplicate-realm-media.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const destination=path.join(root,'dist','public');
const build=process.argv.includes('--build');
const dry=process.argv.includes('--dry-run');
if(build===dry)throw Error('Choose exactly one of --dry-run or --build');
const neverPublic=['.git/','node_modules/','dist/','.github/','docs/','seo-audits/','qa/','evals/','scripts/','third_party/','screenshots/'];
const mirrors=['www-tokportal-com/','igexport-com/','ssstik-io/','igcomment-com/','o-storyclone-com/'];
const excludeFiles=new Set(['.gitignore','.firebaserc','AGENTS.md','README.md','wrangler.toml','CITATION.cff']);
const isTestSource=p=>/(?:^|\/)(?:[^/]+\.test\.mjs|[^/]+-test\.mjs|test_[^/]+\.py)$/.test(p);
const list=[];
function walk(dir=''){
 for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
  const rel=path.join(dir,entry.name).split(path.sep).join('/');
  if(neverPublic.some(p=>rel===p.slice(0,-1)||rel.startsWith(p)))continue;
  if(entry.isSymbolicLink())continue;
  if(entry.isDirectory())walk(rel);
  else if(entry.isFile())list.push({path:rel,size:fs.statSync(path.join(root,rel)).size});
 }
}
walk();
const duplicateRealmRootCopies=findDuplicateRealmRootCopies(list,relative=>
 createHash('sha256').update(fs.readFileSync(path.join(root,relative))).digest('hex'));
const duplicateRealmRootSet=new Set(duplicateRealmRootCopies);
const duplicateRealmRootBytes=list.filter(file=>duplicateRealmRootSet.has(file.path)).reduce((sum,file)=>sum+file.size,0);
const isMirror=p=>mirrors.some(m=>p.startsWith(m));
const runtime=list.filter(f=>!isMirror(f.path)&&!isTestSource(f.path)&&/\.(?:html|js|css|json|svg|mjs)$/i.test(f.path));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const mirrorReferences=[];
for(const prefix of mirrors){
 const rootName=prefix.slice(0,-1);
 const references=runtime.filter(f=>{
  const text=read(f.path);
  return text.includes('/'+prefix)||text.includes('"'+prefix)||text.includes("'"+prefix);
 }).map(f=>f.path).slice(0,12);
 if(references.length)mirrorReferences.push({prefix:rootName,referencedFrom:references});
}
const retained=new Set(mirrorReferences.map(r=>r.prefix+'/'));
const final=list.filter(f=>{
 if(excludeFiles.has(f.path)||isTestSource(f.path)||duplicateRealmRootSet.has(f.path))return false;
 return !isMirror(f.path)||mirrors.some(m=>f.path.startsWith(m)&&retained.has(m));
});
const included=new Set(final.map(f=>f.path));
const originallyPresent=new Set(list.map(f=>f.path));
const essential=['index.html','studio/index.html','404.html','CNAME','robots.txt','sitemap.xml',
  'public-records/index.json','public-records/sitemap.xml',
 'legal/index.html','about/index.html','privacy/index.html','terms/index.html',
 'rights/index.html','affidavit/index.html','map-app.html',
 'assets/studio-defaults/map-bikini-bottom-fallback.webp',
 'Animated Vintage Red Curtain Grid.gif','Vintage Velvet Curtain Loop.gif',
 'studio-loading-super8-20261128.js','studio-loading-super8-20261128.css',
 'assets/orbit/better-aether-portal.gif','assets/orbit/841666uly00b1(2).gif',
 'assets/orbit/aether-portal-still.png','assets/orbit/nether-portal-still.png',
 // Never ship the Games rotator without its original image collection.
 'games bg/098fd5e1084e9f1d04223dcaa42387b9.jpg',
 'games bg/3unsgny5oup81.jpg',
 'games bg/860645.png',
 'games bg/ce4cuf5c0pp51.png',
 'games bg/games bg.jpg',
 'games bg/gta-homepage-icon.avif',
 'games bg/playstation_background_by_wintendo558_dhfen5k-fullview.jpg',
 'games bg/xbox-360-nxe-wallpapers-ai-upscaled-v0-aavwiqz5oup81.jpg'];
const missingEssential=essential.filter(p=>!included.has(p));
const missingRefs=[];
const preexistingMissingRefs=[];
const pathRe=/(?:src|href)\s*=\s*["'](\/[^"'<>\s]+?\.(?:js|css|html))(?:\?[^"']*)?["']/gi;
for(const f of final){
 if(!/\.(?:html|js)$/i.test(f.path))continue;
 const src=read(f.path);let match;
 while((match=pathRe.exec(src))){
  const dep=match[1].replace(/^\/+/,'');
  if(!included.has(dep)&&!included.has(dep.replace(/\/$/,'')+'/index.html')){
   const issue={from:f.path,dependency:dep};
   if(originallyPresent.has(dep)||originallyPresent.has(dep.replace(/\/$/,'')+'/index.html'))missingRefs.push(issue);
   else preexistingMissingRefs.push(issue);
  }
 }
}
const excluded=list.filter(f=>!included.has(f.path));
const report={
 kind:'public-release-packager-v1',mode:build?'build':'dry-run',
 includedFiles:final.length,includedBytes:final.reduce((sum,f)=>sum+f.size,0),
 excludedFiles:excluded.length,excludedBytes:excluded.reduce((sum,f)=>sum+f.size,0),
 mirrorReferences,duplicateRealmRootCopies,duplicateRealmRootBytes,missingEssential,missingRefs:missingRefs.slice(0,50),
 preexistingMissingRefs:preexistingMissingRefs.slice(0,30),
 restoredEditorsIncluded:included.has('bigapps/manifest.json'),
 warning:'Static references are not a complete runtime dependency graph. Signed-in browser testing is required before production.'
};
if(missingEssential.length||missingRefs.length){
 console.error(JSON.stringify(report,null,2));
 throw Error('Release packaging refused: required route or reference is missing.');
}
if(build){
 if(destination!==path.resolve(root,'dist/public'))throw Error('Unsafe artifact destination');
 fs.rmSync(destination,{recursive:true,force:true});
 for(const f of final){
  if(isRealmMediaPath(f.path))continue; // Realm publisher owns original and transcoded files.
  const target=path.join(destination,f.path);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(path.join(root,f.path),target);
 }
 // Bundle the actual access gate in the generated shell. A failed secondary
 // request must never strand the curtain or cause a bypass of the UID checks.
 // Package the five fixed gzip fragments with the base loader, retaining
 // the original files for older open tabs. Validate before publishing.
 const zipped=[1,2,3,4,5].map(i=>read('site-'+i+'.txt').trim()).join('');
 if(!gunzipSync(Buffer.from(zipped,'base64')).toString().includes('id="loginCard"'))throw Error('Invalid Studio bundle');
 const loader=read('base-v1.html').replace(/const p=\["\/site-1\.txt[\s\S]*?const bin=Uint8Array.from/,()=> 'const b64='+JSON.stringify(zipped)+';const bin=Uint8Array.from');
 if(!loader.includes('const b64="'+zipped+'"'))throw Error('Base loader anchor changed');
 const bootVersion=createHash('sha256').update(loader).digest('hex').slice(0,16);
 fs.writeFileSync(path.join(destination,'base-v1.html'),loader);
 const gate=read('studio-account-boundary-20261019.js');
 if(!gate.trim()||/<\/script/i.test(gate))throw Error('Invalid inline Studio gate');
 const literal=JSON.stringify(gate).replaceAll('<','\\u003c');
 for(const file of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const target=path.join(destination,file);
  const source=fs.readFileSync(target,'utf8');
  const tag=/<script async src="\/studio-account-boundary-20261019\.js\?[^"]+">/g;
  if(source.match(tag)?.length!==1)throw Error('Expected one Studio gate in '+file);
  // The shell builds a second document with String.replace. Preserve literal
  // dollar signs in the embedded program through that second replacement.
  const bundled=source.replace(tag,()=>"<script data-studio-boundary>'+"
    +literal.replaceAll('$',()=> '$$')+"+'");
  let versioned=bundled;
  for(const script of ['studio-voice-capture-20261210.js','login-entry-menu-20261205.js','module-pages.js','studio-appearance.js','ui-coherence.js','studio-preview.js','veve.js','firebase-directory.js','studio-views.js','public-profile-landing.js','account-boot.js','section-scroll-assistant-20261020.js','studio-lwazi-thumbnail-20261026.js','orbit-space-20261114.js']){
   const revision=createHash('sha256').update(read(script)).digest('hex').slice(0,12);
   const href=new RegExp('src="/'+script.replaceAll('.','\\.')+'\\?[^"]+"','g');
   if(versioned.match(href)?.length!==1)throw Error('Missing or duplicate '+script+' in '+file);
   versioned=versioned.replace(href,url=>url.slice(0,-1)+'&revision='+revision+'"');
  }
  for(const asset of ['profile-preview-repair.css','profile-preview-repair.js','studio-views.css','studio-spatial-drag-20261029.js','writing-collections.js','studio-myfeed-filmstrip-20261029.css','account-storage.js','privacy-consent-20261123.css','studio-alignment-20261020.css','studio-type-politc-20261015.css','pinterest-created-feed-20261016.css']){
   const revision=createHash('sha256').update(read(asset)).digest('hex').slice(0,12);
   versioned=versioned.replaceAll(asset+'?v=',asset+'?revision='+revision+'&v=');
  }
  const hook='    return html;\n  };\n  // Fetch independent startup';
  if(!versioned.includes(hook))throw Error('Missing entry delivery hook '+file);
  versioned=versioned.replace(hook,()=> '    html=('+entryDelivery.toString()+')(html);\n'+hook)
   .replace('/base-v1.html?v=20261209-startup-recovery-4','/base-v1.html?v='+bootVersion)
   .replace(bootVersion+"','default'",bootVersion+"','force-cache'")
   .replace('<head>','<head><link rel="preconnect" href="https://www.gstatic.com" crossorigin><link rel="modulepreload" href="https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"><link rel="modulepreload" href="https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js"><link rel="preload" href="/assets/fonts/cs-bergamot-stitched.otf?v=20260912-display-1" as="font" type="font/otf" crossorigin>')
   .replace('as="image" href="/assets/login-curtain-film-grain-v2.webp?', 'as="image" fetchpriority="high" href="/assets/login-curtain-film-grain-v2.webp?');
  new Script(versioned.match(/<script>\s*(\(async\(\)=>\{try\{[\s\S]*?)<\/script>/i)[1]);
  fs.writeFileSync(target,versioned);
 }
 // Refresh the consent assets for every packaged entry, including policy routes.
 const consentRevision=createHash('sha256').update(read('privacy-consent-20261123.js')).update(read('privacy-consent-20261123.css')).digest('hex').slice(0,12);
 for(const file of final.filter(f=>f.path.endsWith('.html'))){
  const target=path.join(destination,file.path);
  if(!fs.existsSync(target))continue;
  const before=fs.readFileSync(target,'utf8');
  const after=before.replace(/(privacy-consent-20261123\.(?:js|css)\?)([^"'\s<>\\]*)/g,(all,asset,query)=>asset+query+'&voiceRevision='+consentRevision);
  if(after!==before)fs.writeFileSync(target,after);
 }
 const socialRevision=createHash('sha256').update(read('social-hub.js')).digest('hex').slice(0,12);
 for(const file of final.filter(f=>f.path.endsWith('.html'))){
  const target=path.join(destination,file.path);
  if(!fs.existsSync(target))continue;
  const before=fs.readFileSync(target,'utf8');
  const after=before.replace(/(social-hub\.js\?)([^"'\s<>\\]*)/g,(all,asset,query)=>asset+query+'&dmRevision='+socialRevision);
  if(after!==before)fs.writeFileSync(target,after);
 }
 const guestRevision=createHash('sha256').update(read('guest-check-v2.js')).digest('hex').slice(0,12);
 for(const file of final.filter(f=>f.path.endsWith('.html'))){
  const target=path.join(destination,file.path);if(!fs.existsSync(target))continue;
  const before=fs.readFileSync(target,'utf8');
  const after=before.replace(/(guest-check-v2\.js\?)([^"'\s<>\\]*)/g,(all,asset,query)=>asset+query+'&guestRevision='+guestRevision);
  if(after!==before)fs.writeFileSync(target,after);
 }
 installFaviconAssets(root,destination,final.map(file=>file.path));
 installOrbitIdleArt(destination, final.map(file=>file.path));
 installRealmMedia(root,destination);
 if(process.env.GITHUB_ACTIONS==='true'){
  try{execFileSync('python3',[path.join(root,'scripts/transit/build_gtfs.py'),path.join(destination,'data/transit')],{stdio:'inherit',timeout:150000});}catch(error){console.warn('Transit schedule build unavailable.',error.message)}
  try{
   const briefing=await import('../politique/briefing.mjs');
   await briefing.refresh(path.join(destination,'politique-briefing.json'));
  }catch(error){console.warn('Civic briefing unavailable.',error.message)}
  try{
   const federal=await import('../politique/federal.mjs');
   await federal.refresh(path.join(destination,'politique-federal.json'));
  }catch(error){console.warn('Keeping dated federal roster.',error.message)}
  try{
   const {default:mayors}=await import('../politique/mayors.cjs');
   await mayors.refresh(path.join(destination,'politique-mayors.json'));
  }catch(error){console.warn('Keeping dated mayor roster.',error.message)}
  try{
   const {default:campaigns}=await import('../politique/campaigns.cjs');
   await campaigns.refresh(path.join(destination,'politique-campaigns.json'));
  }catch(error){console.warn('Using checked-in campaign metadata.',error.message)}
 }
 fs.writeFileSync(path.join(destination,'release-inventory.json'),
  JSON.stringify({schema:1,commit:process.env.GITHUB_SHA||null,fileCount:final.length,bytes:report.includedBytes,restoredEditorsIncluded:report.restoredEditorsIncluded},null,2)+'\n');
}
console.log(JSON.stringify(report,null,2));
