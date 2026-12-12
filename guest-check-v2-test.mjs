/* Guest Check must never turn unauthenticated previews into a private note reader/writer. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8');
const client=read('guest-check-v2.js'),style=read('guest-check-v2.css'),
 rules=read('firestore.rules'),landing=read('public-profile-landing.js'),
 preview=read('studio-preview.js'),entry=read('index.html'),loading=read('studio-loading-consistency-20261026.css');
assert.doesNotThrow(()=>new Script(client),'Guest Check client parses');
assert.match(client,/month:'2-digit',day:'2-digit',year:'2-digit'/,'Guest Check dates use compact numeric month/day/year');
assert.match(style,/guest-check-mark/,'Guest Check card has a dedicated check mark');
assert.match(style,/white-space:nowrap!important;word-break:keep-all!important/,'Guest Check dates cannot wrap into neighboring columns');
assert.match(client,/document\.addEventListener\('click',[\s\S]*?\.guest-check-card/,'Guest Check card surface opens the shared ledger');
assert.match(landing,/preview\.setAttribute\('role','button'\)/,'Public Guest Check surface is keyboard-operable');
assert.doesNotMatch(landing,/make\('button','Open Guest Check'/,'No extra Open Guest Check CTA is created');

assert.match(entry,/guest-check-v2\.js\?v=/,'Live shell must include member Guest Check');
assert.match(entry,/guest-check-v2\.css\?v=/,'Live shell must include notebook presentation');
assert.match(client,/if\(!user\?\.uid\)throw Error\('Sign in to leave a Guest Check/,'Signed-out visitors cannot submit');
assert.match(client,/form.hidden=!signedIn/,'Visitor composer hidden without a member account');
assert.match(client,/guestCheckPermission/,'Owner preference persisted');
assert.match(client,/Boos &amp; Bookiniz only/,'Guest Check matches accepted connections');
assert.match(client,/guestRequest\(f,t,\{note:message/);
assert.match(read('social-service.js'),/grant\.boo\|\|\(modeVerified&&mode==='anyone'\)/);
assert.match(read('social-service.js'),/guest-check-public/);
assert.match(read('social-service.js'),/onlyIf:\{etagDoesNotMatch:'\*'\}/);
assert.match(client,/Check-in saved\. The ledger could not refresh yet/);
assert.match(rules,/archiveFriends/,'Server checks approved connects from owner record');
assert.match(client,/f\.where\('visibility','==','public'\)/,'Preview only queries published entries');
assert.match(rules,/match \/guestCheckEntries\/\{ownerUid\}\/entries\/\{entryId\}/,'Dedicated public Guest Check records');
assert.match(rules,/request\.resource\.data\.authorUid == request\.auth\.uid/,'Writer UID validated by Firebase');
assert.match(rules,/request\.auth\.uid in get\(/,'Connects-only enforced on server');
assert.match(rules,/allow update: if false/,'No visitor can overwrite previous guest notes');
assert.match(landing,/BigLWAGuestCheck\?\.summary\?\./,'Public Studio uses real published ledger');
assert.match(landing,/BigLWAGuestCheck\?\.open\?\./,'Preview opens the same real Guest Check');
const dom=new JSDOM('<main id="studioApp"><div class="guest-check-card"><button data-open-guest><span></span></button><div class="guest-check-sheet"></div><button class="biglwa-public-guest-open"></button></div><button data-open-guest></button><form><input></form></main>');
const app=dom.window.document.querySelector('main');
const gate=new Script('('+preview.slice(preview.indexOf('function gateReason('),preview.indexOf('function stopEvent(',preview.indexOf('function gateReason(')))+')')
 .runInNewContext({mayArrange:()=>false,studioApp:()=>app});
for(const selector of ['[data-open-guest] span','.guest-check-sheet','.biglwa-public-guest-open']){
 assert.equal(gate(app.querySelector(selector),'click'),'',selector+' opens the published ledger');
}
assert.equal(gate(app.querySelector(':scope > [data-open-guest]'),'click'),'leave a message');
assert.equal(gate(app.querySelector('input'),'click'),'post in modules');
dom.window.close();
assert.match(style,/moduleWorkspace\[data-module-key="notes"\] \.module-heading/,'Sqwidz title below back button');
assert.match(style,/#biglwaStartupScreen \.biglwa-startup-logo/,'Startup logo has transparent backing');
assert.match(loading,/--lwa-loading-hero-height:clamp\(275px,43vh,355px\)/,'Existing bottom-half masking retained');
assert.doesNotMatch(entry,/#fcebd7/,'Old plaque removed from both startup render variants');
console.log('PASS guest check authentication, permission source, server-enforced connects, read-only previews, Sqwidz spacing, transparent stitched logo');
