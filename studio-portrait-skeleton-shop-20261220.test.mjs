import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const pwa=read('biglwa-pwa.css'),onboarding=read('studio-onboarding.js'),shop=read('studio-shop.js'),shopCss=read('studio-shop.css');
test('hidden and collapsed portrait rails release the full mobile canvas with two Body columns',()=>{
 assert.match(pwa,/body:is\(\.sidebar-collapsed,\.biglwa-sidebar-hidden\)/);
 assert.match(pwa,/remove the main canvas rail reservation/);
 assert.match(pwa,/margin-right:0!important/);
 assert.match(pwa,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 assert.match(pwa,/manifesto-card\.is-skeleton-open\{\s*grid-column:1\/-1!important/);
 assert.match(pwa,/hero-widget-rail,\.mobile-dock,\.hero-action-bar/);
 assert.match(pwa,/profile-identity-rail>\.profile-avatar\{[\s\S]*?width:min\(100%,82px\)!important/);
});
test('Skeleton Key source shell uses login-card paper rather than Frutiger Aero',()=>{
 const start=shopCss.indexOf('Skeleton Key: login-card paper shell');
 const end=shopCss.indexOf('Shop + Closet live in the module heading',start);
 assert.ok(start>=0&&end>start,'source shell is replaced in the cascade-owning stylesheet');
 const shell=shopCss.slice(start,end);
 assert.match(shell,/background:linear-gradient\(145deg,#fffaf2 0%,#f8eee5 100%\)!important/);
 assert.match(shell,/border:1px dashed #b9a79e!important/);
 assert.match(shell,/box-shadow:inset 0 0 0 4px rgba\(255,255,255,\.56\)!important/);
 assert.match(shell,/max-height:none!important;overflow:visible!important/);
 assert.doesNotMatch(shell,/#275368f7|#143545fa/);
});
test('Skeleton Key runtime keeps the minimized title card and login paper material',()=>{
 const loginStyle=onboarding.lastIndexOf('Login-card treatment for Skeleton Key'),oldCap=onboarding.indexOf('max-height:min(620px,76vh)!important');
 assert.ok(loginStyle>oldCap,'expanded-window override follows the previous height cap');
 assert.match(onboarding.slice(loginStyle),/max-height:none!important;overflow:visible!important/);
 assert.match(onboarding,/is-skeleton-collapsed/);
 assert.ok(onboarding.includes('.manifesto-card.is-skeleton-open.is-skeleton-collapsed'));
 assert.match(onboarding,/login-card material/);
});
test('Profile banner stitch is managed in Shop, not Skeleton Key UI preferences',()=>{
 assert.match(shop,/shop-profile-stitch/);assert.match(shop,/bannerSelect\.id='lwaProfileBannerStitch'/);
 assert.match(shop,/saveBannerPreference\(bannerSelect\.value,bannerStatus\)/);assert.match(shop,/No\. 2 pencil/);
 assert.match(shop,/Profile banner stitch/);assert.match(shop,/window\.setInterval\(\(\)=>/);
 assert.doesNotMatch(shop,/const prefs=document\.querySelector\('#biglwaSkeletonHub \.lwa-ui-prefs'\)/);
 assert.match(shopCss,/\.shop-style-showroom/);assert.match(shopCss,/shop-profile-stitch/);
});

test('embedded Portfolio sound control receives taps instead of opening the parent card',()=>{
 const viewsCss=read('studio-views.css'),views=read('studio-views.js');
 assert.match(viewsCss,/\.sv-portfolio-media-cell \.sv-video-sound\{pointer-events:auto!important/);
 const sound=views.slice(views.indexOf('function soundControl('),views.indexOf('function coverMedia('));
 assert.match(sound,/video\.muted=!video\.muted/);assert.match(sound,/e=>e\.stopPropagation\(\)/);
});
test('Skeleton Key removes left decorative dots, centers the pin, and wraps mobile content',()=>{
 assert.match(shopCss,/\.manifesto-card\.is-skeleton-open::before\{content:none!important;display:none!important;background:none!important\}/);
 assert.match(shopCss,/\.manifesto-card\.is-skeleton-open \.skeleton-pin-marker\{left:50%!important;right:auto!important;transform:translateX\(-50%\)!important\}/);
 assert.match(shopCss,/#biglwaSkeletonHub :is\(p,small,span,label,button,a,li,summary,strong,h2,input,textarea,select,details,section,div\)\{min-width:0!important;max-width:100%!important/);
});
