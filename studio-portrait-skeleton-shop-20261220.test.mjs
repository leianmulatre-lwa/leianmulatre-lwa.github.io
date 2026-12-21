import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const pwa=read('biglwa-pwa.css'),onboarding=read('studio-onboarding.js'),shop=read('studio-shop.js'),shopCss=read('studio-shop.css');
test('portrait mode reclaims the right gutter and keeps two Body columns',()=>{
 assert.match(pwa,/margin-right:var\(--ios-right,0px\)!important/);
 assert.match(pwa,/display:grid!important;\s*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 assert.match(pwa,/manifesto-card\.is-skeleton-open[\s\S]*?grid-column:1\/-1!important/);
 assert.match(pwa,/hero-widget-rail\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 assert.match(pwa,/biglwa-profile-scoreboard\{[\s\S]*?position:relative!important/);
 assert.match(pwa,/profile-identity-rail>\.profile-avatar\{[\s\S]*?width:min\(100%,82px\)!important/);
});
test('Skeleton Key uses the login paper treatment and flows to the document bottom',()=>{
 const loginStyle=onboarding.lastIndexOf('Login-card treatment for Skeleton Key'),oldCap=onboarding.indexOf('max-height:min(620px,76vh)!important');
 assert.ok(loginStyle>oldCap,'expanded-window override follows the previous height cap');
 assert.match(onboarding.slice(loginStyle),/max-height:none!important;overflow:visible!important/);
 assert.match(onboarding,/background:linear-gradient\(145deg,#fffaf2 0%,#f8eee5 100%\)!important/);
 assert.match(onboarding,/border:1px dashed #b9a79e!important/);
 assert.match(onboarding,/is-skeleton-collapsed/);
 assert.match(onboarding,/manifesto-card\\.is-skeleton-open\\.is-skeleton-collapsed/);
 assert.match(onboarding,/login-card material/);
});
test('Profile banner stitch is managed in Shop, not Skeleton Key UI preferences',()=>{
 assert.match(shop,/shop-profile-stitch/);assert.match(shop,/bannerSelect\.id='lwaProfileBannerStitch'/);
 assert.match(shop,/saveBannerPreference\(bannerSelect\.value,bannerStatus\)/);assert.match(shop,/No\. 2 pencil/);
 assert.match(shop,/Profile banner stitch/);assert.match(shop,/window\.setInterval\(\(\)=>/);
 assert.doesNotMatch(shop,/const prefs=document\.querySelector\('#biglwaSkeletonHub \.lwa-ui-prefs'\)/);
 assert.match(shopCss,/\.shop-style-showroom/);assert.match(shopCss,/shop-profile-stitch/);
});
