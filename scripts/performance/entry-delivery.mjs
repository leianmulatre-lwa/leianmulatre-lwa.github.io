// This function runs on the fully composed document before the HTML parser
// starts requesting subresources. Keep inline auth, signup and policy routing.
export function entryDelivery(html){
 const storage=window.BigLWAAccountStorage;
 const anonymous=window.top===window.self && !window.__biglwaPublicEntryHandle &&
   !window.__biglwaPublicStorageView && !location.search && !location.hash &&
   /^\/(?:studio\/?)?$/.test(location.pathname) && storage?.isReady===true && storage.uid==='';
 const keep=new Set([
  'studio-loading-super8-20261128.js','studio-loading-super8-20261128.css',
  'biglwa-pwa.js','biglwa-pwa.css','studio-asset-recovery-20261129.js',
  'privacy-consent-20261123.js','privacy-consent-20261123.css','ads-privacy-config-20261123.js',
  'ads-sponsor-20261123.css','stitched-crest.css','login-emblem-inline.css','login-stitch-polish.css',
  'brand-policy.css','assets/biglwa-dialog.css','login-entry-menu-20261205.js','handle-login-ui.js',
  'session-restore.js','policy-card-cohesion.js','external-link-policy-20261018.js'
 ]);
 // Skip entire inline programs, including any literal markup in JS strings.
 const tokens=/<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<(?:link|img)\b[^>]*>/gi;
 // Start the same directory module before the deferred widget scripts.
 // Its auth bridge skips private restore on public routes. Reuse only the
 // in-flight result for this navigation, never a persisted visibility grant.
 const handle=window.__biglwaPublicEntryHandle;
 if(handle&&window.__biglwaPublicStorageView){
  const src=html.match(/<script type="module" src="(\/firebase-directory\.js\?[^"]+)"/)?.[1];
  if(src){
   const result=import(src).then(()=>window.BigLWAUserDirectory.loadPublicProfile(handle)).catch(()=>null);
   window.__biglwaEntryLookup={handle,result};
  }
 }
 if(anonymous){
  window.__biglwaIntentPreview=true;
  // The account-storage observer reloads the full protected shell on UID
  // transition. Never display a partial member shell during that transition.
  if(!html.includes('function showStudio(user){'))return html;
  html=html.replace('function showStudio(user){','function showStudio(user){if(user)location.reload();return;');
  html=html.replace(tokens,tag=>{
   if(/^<img\b/i.test(tag))return /\bloading=/i.test(tag)?tag:tag.replace(/^<img/i,'<img loading="lazy" decoding="async"');
   const open=tag.slice(0,tag.indexOf('>')+1);
   if(/^<link/i.test(open)&&!open.includes('rel="stylesheet"'))return tag;
   const path=open.match(/\s(?:src|href)=["']\/([^"'?]+)/i)?.[1];
   if(!path)return tag;
   if(!keep.has(path))return '';
   if(path==='login-entry-menu-20261205.js')return tag.replace('<script ','<script defer ');
   return tag;
  });
 }
 return html;
}
