import assert from 'node:assert/strict';
import {entryDelivery} from './entry-delivery.mjs';
import {runInNewContext} from 'node:vm';
const source='<script>function showStudio(user){throw Error("seed")}</script><script src="/studio-views.js?v=1"></script><script src="/login-entry-menu-20261205.js?v=3"></script><link rel="stylesheet" href="/guest-check-v2.css"><img src="/test.webp">';
function render(uid='',isReady=true,pathname='/',search='',hash='',preview=false){
 const window={BigLWAAccountStorage:{uid,isReady},__biglwaPublicStorageView:preview};
 window.top=window.self=window;
 const html=runInNewContext('('+entryDelivery.toString()+')(source)',{window,location:{pathname,search,hash},source});
 return {window,html};
}
for(const args of [['alice'],['',false],['',true,'/leian'],['',true,'/','?route=leian'],['',true,'/','','#auth'],['',true,'/','','',true]])assert.equal(render(...args).html,source);
for(const path of ['/','/studio','/studio/']){
 const {html,window}=render('',true,path);
 assert.doesNotMatch(html,/studio-views|guest-check/);
 assert.match(html,/defer src="\/login-entry-menu/);
 assert.match(html,/loading="lazy"/);
 assert.equal(window.__biglwaIntentPreview,true);
 let reloaded=0;
 runInNewContext(html.split('</script>')[0].slice(8)+';showStudio({uid:"alice"})',{location:{reload(){reloaded++}}});
 assert.equal(reloaded,1);
}
console.log('PASS anonymous entry filtering, account transition, protected and deep-linked routes');
