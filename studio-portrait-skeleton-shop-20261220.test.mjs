import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const pwa=read('biglwa-pwa.css'),onboarding=read('studio-onboarding.js'),shop=read('studio-shop.js'),shopCss=read('studio-shop.css'),defaults=read('studio-default-images-20261029.js'),defaultsCss=read('studio-default-images-20261029.css');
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
 assert.match(shell,/max-height:min\(420px,55vh\)!important;overflow:hidden!important;/);
 assert.match(shell,/max-height:calc\(\s*min\(420px,55vh\)\s*-\s*52px\)!important;\s*overflow-x:hidden!important;\s*overflow-y:auto!important;/);
 assert.doesNotMatch(shell,/\.manifesto-card\.is-skeleton-open::before/,'expanded card has no decorative left-dot pseudo-element');
 assert.doesNotMatch(shell,/radial-gradient\(circle at 6px 6px,#e35d67/,'three decorative dots are removed');
 assert.doesNotMatch(shell,/#275368f7|#143545fa/);
});
test('Skeleton Key runtime keeps the minimized title card and login paper material',()=>{
 const loginStyle=onboarding.lastIndexOf('Login-card treatment for Skeleton Key');
 assert.ok(loginStyle>=0,'login-card Skeleton Key treatment exists');
 assert.match(onboarding.slice(loginStyle),/max-height:min\(420px,55vh\)!important;\s*overflow:hidden!important;/);
 assert.match(onboarding.slice(loginStyle),/max-height:calc\(\s*min\(420px,55vh\)\s*-\s*52px\)!important;\s*overflow-x:hidden!important;\s*overflow-y:auto!important;/);
 assert.doesNotMatch(onboarding.slice(loginStyle),/\.manifesto-card\.is-skeleton-open[^\\n]*::before/,'expanded card does not draw three dots');
 assert.ok(onboarding.includes('<details class="skeleton-public-record"><summary>Public record · big law</summary>'),'public record begins as a collapsed disclosure');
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

test('Shop preview and catalogue feature the free banner stitch, Aether, Nether, and Burn Book',()=>{
 for(const item of ['Aether Portal','Nether Portal','Burn Book','aether-portal','nether-portal','burn-book'])assert(shop.includes(item),item);
 assert.match(shop,/part==='widget'\?'Body · all widget designs'/);
 assert.match(shop,/const bodyTargets=\[\.\.\.all\.keys\(\)\]/);
 assert.match(shop,/id==='orbit'\?\['orbit\/orbit-light','orbit\/orbit-dark','orbit\/aether-portal','orbit\/nether-portal'\]/);
 assert.match(shop,/id==='diary'\?\['diary\/burn-book'\]/);
 assert.match(shop,/Head · profile/);
 assert.match(shop,/Neck · shortcuts/);
 assert.match(shop,/shopArtwork\[style\]/);
 assert.match(defaults,/function shopPreview\(\)/);
 assert.match(defaults,/shopPreview\(\)/);
 assert.match(defaults,/journal-burn-book-night-20261118\.avif/);
 assert.match(defaultsCss,/shop-studio-thumbnail-grid/);
 assert.match(shopCss,/shop-banner-stitch-preview/);
});

test('Shop widget preview shows one Head, one Neck, one Body card or up to three actual Closet listings',()=>{
 assert.ok(defaults.includes("name:'Head',detail:'Profile · banner stitch'"),'Head has one representative preview');
 assert.ok(defaults.includes("name:'Neck',detail:'Shortcuts · stationery'"),'Neck has one representative preview');
 assert.ok(defaults.includes("name:'Body',detail:'Widget finishes · Orbit & Diary'"),'Body has one representative preview');
 assert.ok(defaults.includes("biglwaShopLastViewV1"),'Preview follows the per-account last Shop view');
 assert.ok(defaults.includes("saved.slice(0,3)"),'Closet preview is capped at the latest three saved/listed entries');
 assert.ok(defaults.includes("LISTING DRAFT"),'Drafts stay visibly labeled');
 assert.ok(defaults.includes("Your first three saved or listed pieces will appear here"),'Empty Closet has an honest ready state');
 assert.match(defaultsCss,/shop-studio-thumbnail-listing-grid/);
 assert.ok(defaultsCss.includes('#studioApp #closet .shop-studio-thumbnail-media-group{'));
 assert.ok(defaultsCss.includes('grid-template-columns:minmax(0,1fr)!important;'));
 assert.ok(defaults.includes("const anchor=card.querySelector('.sub')||card.querySelector('.card-head')||card;"));
 assert.ok(defaults.includes("if(strip.dataset.previewKey===previewKey){placeStrip();return;}"));

});

test('Skeleton Key is owner-only and hidden throughout public preview',()=>{
 const preview=read('studio-preview.js'),repair=read('profile-preview-repair.js');
 assert.match(preview,/node\.dataset\.biglwaPublicVisible='0';node\.hidden=true;node\.inert=true/);
 assert.match(preview,/restoreSkeletonKey\(\);/);
 assert.doesNotMatch(preview,/\nrevealSkeletonKey\(\);/);
 assert.match(repair,/card\.dataset\.biglwaPublicVisible='0';card\.hidden=true;card\.inert=true/);
});
test('mobile portrait Head uses aligned compact cards and Body widgets stretch to grid tracks',()=>{
 const css=read('studio-profile-banner-balance-20261120.css');
 assert.match(css,/padding-top:8px!important/);
 assert.match(css,/grid-auto-rows:164px!important/);
 assert.match(css,/align-items:stretch!important/);
});


test('portrait widget pages no longer reserve the Skeleton Key rail width and the rail remains full-height',()=>{
 const shortcut=read('studio-shortcut-aura.js');
 assert.match(shortcut,/home\.main\.module-view/);
 assert.match(shortcut,/margin-right:var\(--ios-right,0px\)!important/);
 assert.match(shortcut,/aside\.sidebar[\s\S]*?bottom:0!important/);
 assert.match(shortcut,/height:calc\(100dvh/);
 assert.match(shortcut,/max-height:none!important/);
 assert.match(shortcut,/overflow-x:hidden!important;overflow-y:auto!important/);
});
