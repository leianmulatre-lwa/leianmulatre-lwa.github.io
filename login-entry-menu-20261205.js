/* BIG LWA game-style entry menu. Existing auth form and public-preview privacy remain authoritative. */
(()=>{
'use strict';
const page=document.getElementById('loginPage');
const shell=page?.querySelector('.login-shell');
const form=document.getElementById('loginCard');
if(!shell||!form||document.getElementById('biglwaEntryMenu'))return;
const params=new URLSearchParams(location.search);
// A public Studio can briefly activate the legacy login route while auth resolves.
// Never mount a second full Studio inside that hidden login page.
if(window.__biglwaPublicEntryHandle||window.top!==window.self||params.has('preview'))return;
const plainRoot=location.pathname==='/'&&!location.search&&!location.hash;
const style=document.createElement('style');
style.textContent=`
html body #loginPage #loginCard #loginSubmit{position:relative!important;border-radius:7px!important;border:1px solid #782837!important;outline:1px dashed #782837!important;outline-offset:-5px!important;box-shadow:inset 0 0 0 2px #fff5!important;min-height:44px!important}
html body #loginPage #loginCard #loginSubmit:focus-visible{outline:2px solid #782837!important;outline-offset:2px!important}

 #loginPage.lwa-entry{--entry-duration:620ms;--entry-ease:cubic-bezier(.22,.72,.20,1);--entry-fade:360ms}
#loginPage.lwa-entry .login-shell{display:grid!important;grid-template-columns:1fr!important;place-items:center!important;min-height:100vh!important;min-height:100svh!important;padding:0!important;overflow:hidden!important;isolation:isolate!important;background:#27060e url('/assets/login-curtain-film-grain-v2.webp') center/cover no-repeat!important}
#loginPage.lwa-entry .login-shell::after,#loginPage.lwa-entry .login-curtain-bg,#loginPage.lwa-entry .login-stage{display:none!important}
#loginPage.lwa-entry .login-panel-wrap{display:flex!important;position:absolute!important;z-index:6;inset:0 0 0 auto!important;width:min(100%,540px)!important;height:100%!important;overflow:auto!important;flex-direction:column!important;align-items:center!important;justify-content:safe center!important;padding:24px 20px!important;box-sizing:border-box!important;background:var(--login-paper,#fffaf6)!important;transform:translateX(101%);visibility:hidden;pointer-events:none;transition:transform var(--entry-duration) var(--entry-ease),visibility 0s linear var(--entry-duration)}
#loginPage.lwa-entry.lwa-entry-auth .login-panel-wrap{transform:translateX(0);visibility:visible;pointer-events:auto;transition:transform var(--entry-duration) var(--entry-ease),visibility 0s}
#loginPage.lwa-entry .login-public-tail{min-height:0!important;padding:0!important;background:#27060e!important}
#loginPage.lwa-entry .login-public-tail::before,#loginPage.lwa-entry .login-supporters{display:none!important}
#loginPage.lwa-entry .login-public-footer{padding-top:8px!important;padding-bottom:8px!important}
#biglwaEntryMenu{position:relative;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(32px,8vh,90px);width:min(90vw,560px);padding:32px 16px 60px;box-sizing:border-box}
#biglwaEntryMenu .lwa-entry-brand{width:min(100%,177px);color:#f7eee2;text-align:center;font:400 clamp(16px,3vw,37px)/1 "CS Bergamot Stitched",Georgia,serif;margin:0}
#biglwaEntryMenu .lwa-entry-brand img{display:block;width:100%;height:auto;image-rendering:pixelated}
#biglwaEntryMenu .lwa-entry-brand{height:130px;display:grid;place-items:center;position:relative}
#biglwaEntryMenu .lwa-entry-brand::before{content:"";display:block;width:100%;height:100%;background:#fffaf4;-webkit-mask-image:var(--biglwa-stitched-crest-mask);mask-image:var(--biglwa-stitched-crest-mask);-webkit-mask-position:center;mask-position:center;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:contain;mask-size:contain;mask-mode:luminance}
#biglwaEntryMenu .lwa-entry-brand img{position:absolute;inset:0;margin:auto;opacity:0;pointer-events:none}
#biglwaEntryMenu .lwa-entry-brand::before,#biglwaEntryMenu .lwa-entry-brand img{transition:opacity var(--entry-fade) ease}
#loginPage[data-entry-scene=studio] #biglwaEntryMenu .lwa-entry-brand::before{opacity:0}
#loginPage[data-entry-scene=studio] #biglwaEntryMenu .lwa-entry-brand img{opacity:1}
#biglwaEntryMenu .lwa-entry-brand img[hidden]{display:none}
#loginPage[data-entry-scene=studio] #biglwaEntryMenu .lwa-entry-brand:has(img[hidden])::before{opacity:1}
@media(max-width:700px){#biglwaEntryMenu .lwa-entry-brand{height:110px}}
#biglwaEntryMenu [data-entry=studio]:is(:hover,:focus-visible){background:#ffe2a0;color:#26191c;box-shadow:0 2px 0 #17050a}
#biglwaEntryScene .lwa-entry-pending{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);display:none;color:#fff4df;background:#230811d9;border:1px solid #c6a372;padding:7px 12px;font:600 12px system-ui,sans-serif}
#loginPage.lwa-entry[data-entry-scene=studio] .lwa-entry-studio[data-ready="0"]~.lwa-entry-pending{display:block}
#biglwaEntryMenu .lwa-entry-choices{display:grid;gap:15px;width:min(100%,340px)}
#biglwaEntryMenu .lwa-entry-explore{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:7px 13px;width:min(100%,440px);margin-top:calc(-1 * clamp(32px,8vh,90px) + 12px);padding:0 8px;color:#f8e9de;font:500 10px/1.35 system-ui,sans-serif;text-align:center}
#biglwaEntryMenu .lwa-entry-explore>span{flex:0 0 100%;color:#dfc9bc;font:600 9px/1.2 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
#biglwaEntryMenu .lwa-entry-explore a{min-height:30px;display:inline-flex;align-items:center;padding:4px 2px;color:inherit;text-decoration:none;border-bottom:1px solid rgba(255,244,233,.32)}
#biglwaEntryMenu .lwa-entry-explore a:hover,#biglwaEntryMenu .lwa-entry-explore a:focus-visible{color:#ffe2a0;border-color:#ffe2a0;outline:none}
#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-explore{display:none!important}

#biglwaEntryMenu .lwa-entry-choice{box-sizing:border-box;display:grid;place-items:center;min-height:48px;width:100%;padding:10px 18px;border:1px dashed #a32436;border-radius:7px;outline:1px solid #a32436;outline-offset:2px;background:#ded6c9;color:#26191c;box-shadow:0 2px 0 #17050a;font:400 22px/1.2 "CS Bergamot Stitched",Georgia,serif!important;text-align:center;text-decoration:none;cursor:pointer;transition:background 200ms ease,color 200ms ease,box-shadow 200ms ease}
#biglwaEntryMenu .lwa-entry-beta{font-family:"Times New Roman",Times,serif!important;font-weight:400;font-style:normal;font-size:inherit;white-space:nowrap}
#biglwaEntryMenu .lwa-entry-choice[data-entry=femsculin]{border-color:#d65a93;outline-color:#d65a93}
#biglwaEntryMenu .lwa-entry-choice:is(:hover,:focus-visible,[aria-pressed=true]){background:#7f263b;color:#fff4e9;box-shadow:0 2px 0 #17050a;outline-offset:2px}
/* Curtain depth is independent of the interactive menu and auth form. */
#biglwaEntryCurtain{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;perspective:950px}
#biglwaEntryCurtain .lwa-curtain-plane{position:absolute;inset:-9%;background:url('/assets/login-curtain-film-grain-v2.webp') center/cover no-repeat;transform:translate3d(var(--curtain-x,0px),var(--curtain-y,0px),0) rotateX(var(--curtain-rx,0deg)) rotateY(var(--curtain-ry,0deg)) scale(1.025);transform-origin:center;backface-visibility:hidden}
#biglwaEntryCurtain[data-moving="true"] .lwa-curtain-plane{will-change:transform}
@media(prefers-reduced-motion:reduce){#biglwaEntryCurtain .lwa-curtain-plane{transform:none!important;will-change:auto!important}}
#biglwaEntryScene{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;clip-path:inset(0 0 0 0);transition:clip-path var(--entry-duration) var(--entry-ease)}
#biglwaEntryScene .lwa-entry-studio,#biglwaEntryScene .lwa-entry-mag{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity var(--entry-fade) ease,visibility 0s linear var(--entry-fade)}
#biglwaEntryScene .lwa-entry-studio iframe{position:absolute;left:0;top:calc(-1 * var(--entry-header-crop,0px));width:100%;height:calc(100% + var(--entry-header-crop,0px));border:0;pointer-events:none;visibility:hidden;opacity:0;transition:none}
#biglwaEntryScene .lwa-entry-studio[data-ready="1"] iframe{visibility:visible;opacity:1;transition:opacity var(--entry-fade) ease}
#biglwaEntryScene .lwa-entry-studio{transform:translate3d(var(--entry-x,0px),var(--entry-y,0px),0) scale(1.012);transform-origin:center;backface-visibility:hidden}
@media(prefers-reduced-motion:reduce){#biglwaEntryScene .lwa-entry-studio{transform:none!important}}

#biglwaEntryScene .lwa-entry-studio::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,#14080a42 0%,#16050c55 45%,#14060c32 100%)}
#biglwaEntryScene .lwa-entry-mag{display:grid;place-items:center;background:radial-gradient(ellipse at 50% 35%,#9c3853,#471326 60%,#230811);text-align:center;color:#f8e9de}
#biglwaEntryScene .lwa-entry-mag strong{position:absolute;top:12%;left:0;right:0;font:400 clamp(52px,13vw,190px)/1 "CS Bergamot Stitched",Georgia,serif;letter-spacing:-.04em;opacity:.38}
#biglwaEntryScene .lwa-entry-mag span{position:absolute;bottom:13%;left:0;right:0;font:normal 400 clamp(8.75px,1.75vw,25.2px)/1.1 "Times New Roman",Times,serif!important;font-style:normal!important;letter-spacing:normal}
#loginPage.lwa-entry[data-entry-scene=studio] .lwa-entry-studio,#loginPage.lwa-entry[data-entry-scene=femsculin] .lwa-entry-mag{opacity:1;visibility:visible;transition:opacity var(--entry-fade) ease,visibility 0s}
#biglwaEntryScene .lwa-entry-studio{background:#191417 url('/assets/tv-no-signal.svg') center/cover no-repeat}
#biglwaEntryScene .lwa-entry-studio[data-ready="0"]::after{background:#16050c22}
#biglwaEntryMenu{transition:transform var(--entry-duration) var(--entry-ease),opacity var(--entry-fade) ease,top var(--entry-duration) var(--entry-ease)}
/* A stable menu box slides on the compositor instead of switching positioning mode. */

#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{position:absolute!important;inset:0 auto 0 0!important;width:50%!important;max-width:none!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;transform:none!important;z-index:8!important;gap:clamp(24px,6vh,64px)}
@media(min-width:701px){#loginPage.lwa-entry .login-shell{position:relative!important}#loginPage.lwa-entry #biglwaEntryMenu{position:absolute!important;inset:auto!important;left:50%!important;top:50%!important;width:min(46vw,560px)!important;transform:translate3d(-50%,-50%,0)!important}#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{inset:auto!important;left:50%!important;top:50%!important;width:min(46vw,560px)!important;transform:translate3d(calc(-50% - 25vw),-50%,0)!important;gap:clamp(32px,8vh,90px)}}
/* Keep the curtain/menu on the left, the live Studio and credential card on the right. */
#loginPage.lwa-entry.lwa-entry-auth .login-shell{position:relative!important;min-height:100svh!important}
#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryScene{clip-path:inset(0 0 0 50%)}
#loginPage.lwa-entry .login-shell>.login-panel-wrap{z-index:10!important;min-height:0!important;max-height:none!important;background:transparent!important;opacity:1!important;transform:translateX(101%)!important;width:50%!important;max-width:none!important;position:absolute!important}
#loginPage.lwa-entry.lwa-entry-auth .login-shell>.login-panel-wrap{transform:translateX(0)!important;visibility:visible!important;pointer-events:auto!important;overflow-y:auto!important;justify-content:safe center!important}
#loginPage.lwa-entry.lwa-entry-auth #loginCard{display:block!important;visibility:visible!important;opacity:1!important;flex:none!important;width:min(450px,100%)!important;background:rgba(250,247,241,.96)!important;color:#302329!important;backdrop-filter:blur(8px)!important;box-shadow:0 14px 48px #1a071780!important;border-radius:10px!important}
#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu [data-entry=studio]{background:#7f263b;color:#fff4e9}
@media(max-width:700px){#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{position:absolute!important;inset:0 0 auto 0!important;width:100%!important;height:145px!important;padding:10px 12px!important;gap:6px!important;justify-content:center!important;background:#27060eb8}#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-brand{height:63px!important;width:125px!important}#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-choices{grid-template-columns:repeat(3,minmax(0,1fr));width:min(100%,450px);gap:9px}#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-choice{font-size:16px!important;min-height:48px!important;padding:6px 3px!important}#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryScene{clip-path:inset(145px 0 0 0)}#loginPage.lwa-entry.lwa-entry-auth .login-shell>.login-panel-wrap{inset:145px 0 0 0!important;width:100%!important;height:calc(100% - 145px)!important;padding:16px!important;justify-content:safe center!important}}
#loginPage.lwa-entry-auth #loginCard{max-width:100%!important;box-sizing:border-box!important}
#biglwaEntryBack{display:block;align-self:flex-start;width:max-content;max-width:100%;margin:8px 0 10px auto;padding:6px 0;border:0!important;border-radius:7px;background:transparent!important;color:var(--login-ink,#523b42);font:600 12px system-ui;cursor:pointer;box-shadow:none!important;text-decoration:none}
#biglwaEntryBack:hover{text-decoration:underline;text-underline-offset:3px}
#biglwaEntryBack:focus-visible,#biglwaEntryMenu .lwa-entry-choice:focus-visible{outline:2px solid currentColor!important;outline-offset:3px}
@media(max-width:700px){#biglwaEntryMenu{gap:clamp(35px,12vh,85px);padding:25px 12px 50px}#biglwaEntryMenu .lwa-entry-choice{min-height:50px}#biglwaEntryScene .lwa-entry-mag span{bottom:17%}}
@media(prefers-reduced-motion:reduce){#biglwaEntryMenu,#biglwaEntryMenu *,#biglwaEntryMenu .lwa-entry-brand::before,#biglwaEntryScene,#biglwaEntryScene *,#loginPage.lwa-entry .login-panel-wrap{transition:none!important}}
`;
style.textContent+=`
/* Stable shell-relative entry geometry. No viewport-width translation can push the menu off its half. */
#loginPage.lwa-entry .login-shell{position:relative!important;width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important}
#loginPage.lwa-entry #loginCard::before{position:static!important;inset:auto!important;display:block!important;width:72px!important;height:54px!important;min-height:0!important;margin:0 auto 3px!important;transform:none!important;translate:none!important;-webkit-mask-size:contain!important;mask-size:contain!important;-webkit-mask-position:center!important;mask-position:center!important;flex:none!important}
#loginPage.lwa-entry #loginCard #loginSubmit,#loginPage.lwa-entry #loginCard .login-tab{border-radius:7px!important}
@media(min-width:701px),(orientation:landscape) and (min-width:560px){
 #loginPage.lwa-entry #biglwaEntryMenu{position:absolute!important;inset:auto!important;left:50%!important;top:50%!important;width:min(46%,560px)!important;max-width:100%!important;height:auto!important;transform:translate3d(-50%,-50%,0)!important;transition:left var(--entry-duration) var(--entry-ease),opacity var(--entry-fade) ease!important}
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{left:25%!important;transform:translate3d(-50%,-50%,0)!important;background:transparent!important}
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryScene{clip-path:inset(0 0 0 50%)!important}
 #loginPage.lwa-entry.lwa-entry-auth .login-shell>.login-panel-wrap{inset:0 0 0 auto!important;width:50%!important;height:100%!important;padding:12px!important;justify-content:safe center!important}
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu .lwa-entry-choices{grid-template-columns:1fr!important;max-width:100%!important}
}
@media(orientation:landscape) and (max-height:520px){
 #loginPage.lwa-entry #biglwaEntryMenu{gap:12px!important;padding:10px!important}
 #loginPage.lwa-entry #biglwaEntryMenu .lwa-entry-brand{height:66px!important;width:125px!important}
 #loginPage.lwa-entry #biglwaEntryMenu .lwa-entry-choices{gap:8px!important}
 #loginPage.lwa-entry #biglwaEntryMenu .lwa-entry-choice{min-height:48px!important;padding:5px 8px!important;font-size:17px!important}

}
`;
/* The curtain is a real foreground plane, not a mask on the preview.
   Keep its texture and pointer parallax independent from the travelling edge. */
style.textContent+=`
#loginPage.lwa-entry{--entry-duration:760ms;--entry-ease:cubic-bezier(.22,.72,.20,1)}
#loginPage.lwa-entry #biglwaEntryCurtain{z-index:2!important;transform:translate3d(0,0,0);transition:none;box-shadow:10px 0 22px -8px rgba(15,3,7,.66);will-change:transform}
#loginPage.lwa-entry:is(.lwa-entry-auth,.lwa-entry-closing) #biglwaEntryCurtain{transition:transform var(--entry-duration) var(--entry-ease)}
/* Hover previews crossfade above the stationary curtain; only auth changes its position. */
#loginPage.lwa-entry:not(.lwa-entry-auth):not(.lwa-entry-closing) #biglwaEntryScene{z-index:3!important}
#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryScene,#loginPage.lwa-entry.lwa-entry-closing #biglwaEntryScene{z-index:1!important}
#loginPage.lwa-entry #biglwaEntryCurtain .lwa-curtain-plane{animation:lwaCurtainDrift 16s ease-in-out infinite;animation-play-state:paused}
#loginPage.lwa-entry.is-active #biglwaEntryCurtain .lwa-curtain-plane{animation-play-state:running}
@keyframes lwaCurtainDrift{0%,100%{translate:0 0}50%{translate:2px -1px}}
#loginPage.lwa-entry #biglwaEntryScene .lwa-entry-studio{transform:none!important;will-change:auto!important}
@media(prefers-reduced-motion:reduce){#loginPage.lwa-entry #biglwaEntryCurtain .lwa-curtain-plane{animation:none!important;translate:none!important}}
#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryCurtain{transform:translate3d(-50%,0,0)}
#loginPage.lwa-entry #biglwaEntryScene,#loginPage.lwa-entry.lwa-entry-auth #biglwaEntryScene{clip-path:none!important;transition:none!important}
#loginPage.lwa-entry.lwa-entry-closing .lwa-entry-studio{opacity:1!important;visibility:visible!important;transition:none!important}
#loginPage.lwa-entry.lwa-entry-closing #biglwaEntryCurtain{transform:translate3d(-100%,0,0)!important}
/* Stage the foreground offscreen before changing layers. Hover alone never moves it. */
#loginPage.lwa-entry.lwa-entry-staging #biglwaEntryCurtain{transform:translate3d(-100%,0,0)!important;transition:none!important;box-shadow:none!important}
#loginPage.lwa-entry #loginCard .login-card-lights{position:absolute!important;top:17px!important;right:20px!important;left:auto!important;inset-inline-start:auto!important;inset-inline-end:20px!important;justify-content:flex-end!important}
html body #loginPage#loginPage.lwa-entry #loginCard#loginCard #loginSubmit.login-submit{border-radius:7px!important;border:1px dashed #9f2c3b!important;outline:1px solid #9f2c3b!important;outline-offset:2px!important;background:#ded6c9!important;color:#302329!important;box-shadow:0 2px 0 #17050a38!important;min-height:44px!important;font:400 22px/1.2 "CS Bergamot Stitched",Georgia,serif!important;text-shadow:none!important}
html body #loginPage#loginPage.lwa-entry #loginCard#loginCard #loginSubmit.login-submit:is(:hover,:focus-visible):not(:disabled){background:#7f263b!important;color:#fff4e9!important}
html body #loginPage#loginPage.lwa-entry #loginCard#loginCard #loginSubmit.login-submit:focus-visible{outline:2px solid #7f263b!important;outline-offset:3px!important}
@media(max-width:700px) and (orientation:portrait), (max-width:559px){
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryCurtain{transform:translate3d(0,calc(-100% + 145px),0)}
 #loginPage.lwa-entry:is(.lwa-entry-staging,.lwa-entry-closing) #biglwaEntryCurtain{transform:translate3d(-100%,calc(-100% + 145px),0)!important}
 #loginPage.lwa-entry #biglwaEntryCurtain{box-shadow:0 9px 18px -6px rgba(15,3,7,.6)}
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{background:transparent!important}
}
@media(prefers-reduced-motion:reduce){#loginPage.lwa-entry #biglwaEntryCurtain,#loginPage.lwa-entry:is(.lwa-entry-auth,.lwa-entry-closing) #biglwaEntryCurtain{transition:none!important;will-change:auto!important}}
`;
style.textContent+=`
/* Animate only compositor properties: no left/top layout animation during the curtain slide. */
@media(min-width:701px),(orientation:landscape) and (min-width:560px){
 #loginPage.lwa-entry #biglwaEntryMenu{left:50%!important;transition:transform var(--entry-duration) var(--entry-ease),opacity var(--entry-fade) ease!important;will-change:transform}
 #loginPage.lwa-entry.lwa-entry-auth #biglwaEntryMenu{left:50%!important;transform:translate3d(calc(-50% - 25vw),-50%,0)!important}
}
#loginPage.lwa-entry #biglwaEntryCurtain .lwa-curtain-plane{will-change:transform;backface-visibility:hidden}
#loginPage.lwa-entry .login-shell>.login-panel-wrap{will-change:transform;backface-visibility:hidden}
#loginPage.lwa-entry #loginCard :is(button,a[href],input:not([type=checkbox])),#loginPage.lwa-entry #biglwaEntryBack{min-height:48px!important;min-width:48px!important;box-sizing:border-box}
#loginPage.lwa-entry #loginCard a[href]{display:inline-flex;align-items:center;justify-content:center}
#loginPage.lwa-entry.lwa-entry-auth #loginCard{backdrop-filter:none!important;background:rgba(250,247,241,.98)!important;padding:18px 18px 10px!important;container-type:inline-size}
#loginPage.lwa-entry #loginCard .login-card-head{padding:0!important;min-height:0!important;margin:0 0 9px!important;display:flex!important;justify-content:center!important;align-items:center!important;text-align:center!important;gap:0!important}
 #loginPage.lwa-entry #loginCard .login-card-head>div:not(.login-card-lights){width:100%;text-align:center}
#loginPage.lwa-entry #loginCard #loginTitle{font-size:clamp(21px,7cqi,29px)!important;line-height:1.1!important}
#loginPage.lwa-entry #loginCard #loginSubtitle{margin:2px 0 0}
#loginPage.lwa-entry #loginCard .login-tabs{border-radius:7px!important;margin:0 0 8px!important;gap:3px;padding:2px!important;min-height:0!important;align-items:center}
#loginPage.lwa-entry #loginCard .login-tabs .login-tab{padding:3px 4px!important;border:1px dashed transparent;min-height:36px!important;height:36px!important;line-height:1.2!important;box-sizing:border-box!important}
 @media(max-width:700px),(pointer:coarse){#loginPage.lwa-entry #loginCard .login-tabs .login-tab{min-height:44px!important;height:44px!important}}
#loginPage.lwa-entry #loginCard .login-tab.active{border-color:#956e66}
#loginPage.lwa-entry #loginCard .login-field{margin:8px 0!important}
#loginPage.lwa-entry #loginCard .login-field span{margin-bottom:3px!important}
#loginPage.lwa-entry #loginCard .login-field input{border-radius:7px!important;font-size:16px}
#loginPage.lwa-entry #loginCard .login-username-help{margin:0!important;line-height:1.3}
#loginPage.lwa-entry #loginCard #loginSubmit{margin-top:4px!important;padding:6px 10px!important}
#loginPage.lwa-entry #loginCard .login-under{margin:4px 0 0!important;gap:5px;flex-wrap:wrap}
#loginPage.lwa-entry #loginMessage{min-height:0;margin:0 0 6px}
#loginPage.lwa-entry #loginMessage:empty{margin:0}
#loginPage.lwa-entry #loginCard .login-privacy{margin:0!important;padding-top:7px!important;font-size:10px;color:#655850;line-height:1.35}
#loginPage.lwa-entry #loginCard .login-policy-links{display:flex;align-items:center;gap:3px;justify-content:center;text-align:center}
#loginPage.lwa-entry #loginCard #biglwaEntryBack{margin:0!important;font-size:11px}
@container (max-width:300px){
 #loginPage.lwa-entry #loginCard .login-card-head{padding:0!important}
 #loginPage.lwa-entry #loginCard .login-policy-links{gap:1px}
}
@media(prefers-reduced-motion:reduce){#loginPage.lwa-entry #biglwaEntryMenu,#loginPage.lwa-entry #biglwaEntryCurtain .lwa-curtain-plane,#loginPage.lwa-entry .login-shell>.login-panel-wrap{will-change:auto!important;transition:none!important}}
`;

style.textContent+=`\n/* Reuse the real login supporters section already created by policy-card-cohesion.js.
   The dark legal footer is the hover target; the existing carousel lifts above it. */
#loginPage.lwa-entry .login-public-tail{
  position:relative!important;
  z-index:12!important;
  isolation:isolate!important;
  overflow:visible!important;
}
#loginPage.lwa-entry .login-public-tail::before{display:none!important}
#loginPage.lwa-entry .login-supporters{
  display:block!important;
  position:absolute!important;
  inset:auto 0 calc(100% - 1px) 0!important;
  z-index:30!important;
  box-sizing:border-box!important;
  width:100%!important;
  max-width:none!important;
  margin:0!important;
  padding:12px clamp(16px,4vw,54px) 13px!important;
  background:rgba(35,4,16,.97)!important;
  border-top:1px solid rgba(255,236,226,.18)!important;
  box-shadow:0 -9px 24px rgba(15,1,8,.24)!important;
  visibility:hidden!important;
  opacity:0!important;
  pointer-events:none!important;
  transform:translate3d(0,10px,0)!important;
  transition:opacity 220ms ease,transform 320ms cubic-bezier(.22,.72,.20,1),visibility 0s linear 320ms!important;
}
#loginPage.lwa-entry .login-public-tail:is(:hover,:focus-within) .login-supporters{
  visibility:visible!important;
  opacity:1!important;
  pointer-events:auto!important;
  transform:translate3d(0,0,0)!important;
  transition:opacity 220ms ease,transform 320ms cubic-bezier(.22,.72,.20,1),visibility 0s!important;
}
#loginPage.lwa-entry .login-supporters .supporter-heading{margin-bottom:8px!important}
@media(prefers-reduced-motion:reduce){
  #loginPage.lwa-entry .login-supporters{
    transition:none!important;
    transform:none!important;
  }
}\n`;\ndocument.head.append(style);
const scene=document.createElement('div');scene.id='biglwaEntryScene';scene.setAttribute('aria-hidden','true');
scene.innerHTML='<div class="lwa-entry-studio" data-ready="0"></div><div class="lwa-entry-mag"><strong>femsculin</strong><span>magazine coming soon</span></div><span class="lwa-entry-pending">Connecting to public Studio…</span>';
const menu=document.createElement('section');menu.id='biglwaEntryMenu';menu.setAttribute('aria-label','BIG LWA main menu');
menu.innerHTML='<h1 class="lwa-entry-brand" aria-label="BIG LWA"><img src="/assets/brand/entry-logo-20261205.webp" alt="BIG LWA" width="256" height="84" fetchpriority="high" decoding="async"></h1><nav class="lwa-entry-choices" aria-label="Main menu"><button type="button" class="lwa-entry-choice" data-entry="studio"><span>Studio <span class="lwa-entry-beta">(beta)</span></span></button><button type="button" class="lwa-entry-choice" data-entry="femsculin" aria-pressed="false">femsculin</button><a class="lwa-entry-choice" data-entry="about" href="/about/">About</a></nav>';
const explore=document.createElement('nav');explore.className='lwa-entry-explore';explore.setAttribute('aria-label','Explore BIG LWA');
explore.innerHTML='<span>Explore</span><a href="/discover/">Discover</a><a href="/online-games/">Games</a><a href="/fare-checker/">Routes</a><a href="/live-shows/">Live shows</a><a href="/free-knowledge/">Knowledge</a><a href="/free-tools/">Free tools</a>';
menu.append(explore);

const studio=menu.querySelector('[data-entry=studio]'),mag=menu.querySelector('[data-entry=femsculin]');
const logo=menu.querySelector('.lwa-entry-brand img');logo.addEventListener('error',()=>{logo.hidden=true},{once:true});
const bg=scene.querySelector('.lwa-entry-studio');
const back=document.createElement('button');back.type='button';back.id='biglwaEntryBack';back.textContent='← Main menu';
const actions=form.querySelector('.login-under');
if(actions)actions.append(back);
else form.append(back);
// Keep the original policy anchors, prose and handlers together in one tap row.
const privacy=form.querySelector('.login-privacy');
const terms=privacy?.querySelector(':scope > a');
if(terms){
 const links=document.createElement('span');links.className='login-policy-links';
 while(terms.nextSibling)links.append(terms.nextSibling);
 links.prepend(terms);privacy.append(links);
}
const curtain=document.createElement('div');curtain.id='biglwaEntryCurtain';curtain.setAttribute('aria-hidden','true');
const plane=document.createElement('div');plane.className='lwa-curtain-plane';curtain.append(plane);
shell.append(curtain,scene,menu);
page.classList.add('lwa-entry');
const panel=form.closest('.login-panel-wrap');function authPanel(open){panel?.toggleAttribute('inert',!open);panel?.setAttribute('aria-hidden',String(!open));menu.removeAttribute('inert');menu.setAttribute('aria-hidden','false');studio.setAttribute('aria-expanded',String(open));page.classList.toggle('lwa-entry-auth',open);}authPanel(false);
let frame=null,check=0,pinned=false,lastPointer='',warmTimer=0,closeTimer=0;
function finishClose(){if(closeTimer){clearTimeout(closeTimer);closeTimer=0}if(page.classList.contains('lwa-entry-closing'))page.classList.remove('lwa-entry-closing')}
menu.addEventListener('pointerdown',e=>{lastPointer=e.pointerType||'mouse'},{passive:true});
/* Orbit-style normalized pointer coordinates with eased, bounded depth.
   Never move the controls or capture a scrolling finger; use local tilt on phones. */
const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
let curtainX=0,curtainY=0,targetX=0,targetY=0,curtainRAF=0,lastMotionFrame=0,tiltBaseline=null,tiltRequested=false;
const touchMotion=window.matchMedia?.('(pointer: coarse)');
const curtainVisible=()=>page.classList.contains('is-active')&&!document.querySelector('#studioApp.is-active')&&!document.hidden&&!motionPreference?.matches;
function paintCurtain(){
 plane.style.setProperty('--curtain-x',(curtainX*3.5*2.4).toFixed(3)+'px');
 plane.style.setProperty('--curtain-y',(curtainY*2*2.4).toFixed(3)+'px');
 plane.style.setProperty('--curtain-rx',(-curtainY*.12).toFixed(3)+'deg');
 plane.style.setProperty('--curtain-ry',(curtainX*.18).toFixed(3)+'deg');
 // Never move the Studio or magazine preview with the curtain.
}
function stopCurtain(){
 if(curtainRAF)cancelAnimationFrame(curtainRAF);curtainRAF=0;
 lastMotionFrame=0;targetX=targetY=curtainX=curtainY=0;paintCurtain();curtain.dataset.moving='false';
}
function stepCurtain(now){
 curtainRAF=0;if(!curtainVisible()){stopCurtain();return}
 const dt=lastMotionFrame?Math.min(48,Math.max(1,now-lastMotionFrame)):16.67;lastMotionFrame=now;
 const ease=1-Math.exp(-dt/230);
 curtainX+=(targetX-curtainX)*ease;curtainY+=(targetY-curtainY)*ease;
 const settling=Math.abs(targetX-curtainX)+Math.abs(targetY-curtainY)>.001;
 if(!settling){curtainX=targetX;curtainY=targetY}
 paintCurtain();if(curtain.dataset.moving!==String(settling))curtain.dataset.moving=String(settling);
 if(settling)curtainRAF=requestAnimationFrame(stepCurtain);else lastMotionFrame=0;
}
function wakeCurtain(){if(!curtainRAF)curtainRAF=requestAnimationFrame(stepCurtain)}
function centerCurtain(){targetX=targetY=0;if(curtainVisible())wakeCurtain();else stopCurtain()}
shell.addEventListener('pointermove',event=>{
 if(event.pointerType==='touch')return;
 if(!curtainVisible()){centerCurtain();return}
 const bounds=shell.getBoundingClientRect();if(bounds.width<1||bounds.height<1)return;
 // The preview and login card are stationary, even when the pointer is over them.
 if(page.classList.contains('lwa-entry-auth')){
  const portrait=(bounds.width<560)||(bounds.width<=700&&window.innerHeight>=bounds.width);
  if(portrait?event.clientY>bounds.top+145:event.clientX>bounds.left+bounds.width/2){centerCurtain();return}
 }else if(page.dataset.entryScene!=='curtain'&&page.dataset.entryScene){centerCurtain();return}

 targetX=Math.max(-1,Math.min(1,2*(event.clientX-bounds.left)/bounds.width-1));
 targetY=Math.max(-1,Math.min(1,2*(event.clientY-bounds.top)/bounds.height-1));
 wakeCurtain();
},{passive:true,capture:true});
for(const name of ['pointerleave','pointercancel'])shell.addEventListener(name,event=>{if(event.pointerType!=='touch')centerCurtain()},{passive:true});
function phoneTilt(event){
 if(!touchMotion?.matches||!curtainVisible()||!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
 const angle=window.screen?.orientation?.angle??window.orientation??0;
 if(!tiltBaseline||tiltBaseline.angle!==angle)tiltBaseline={beta:event.beta,gamma:event.gamma,angle};
 const rad=angle*Math.PI/180,x=event.gamma-tiltBaseline.gamma,y=((event.beta-tiltBaseline.beta+540)%360)-180;
 const clamp=v=>Math.max(-1,Math.min(1,v/25));
 targetX=clamp(x*Math.cos(rad)+y*Math.sin(rad));targetY=clamp(y*Math.cos(rad)-x*Math.sin(rad));wakeCurtain();
}
window.addEventListener('deviceorientation',phoneTilt,{passive:true});
window.addEventListener('orientationchange',()=>{tiltBaseline=null;centerCurtain()},{passive:true});
shell.addEventListener('click',()=>{
 if(!touchMotion?.matches||!curtainVisible()||tiltRequested||typeof window.DeviceOrientationEvent?.requestPermission!=='function')return;
 tiltRequested=true;
 try{Promise.resolve(window.DeviceOrientationEvent.requestPermission()).catch(()=>{});}catch{}
},{capture:true,passive:true});
window.addEventListener('blur',stopCurtain);window.addEventListener('pagehide',stopCurtain);
document.addEventListener('visibilitychange',()=>{tiltBaseline=null;if(document.hidden)stopCurtain()});
motionPreference?.addEventListener?.('change',stopCurtain);
new MutationObserver(()=>{if(!curtainVisible())stopCurtain()}).observe(page,{attributes:true,attributeFilter:['class','data-entry-scene']});

const isLogin=()=>page.classList.contains('is-active')&&!document.querySelector('#studioApp.is-active');
const authOpen=()=>page.classList.contains('lwa-entry-auth');
function cancelWarm(){if(warmTimer){clearTimeout(warmTimer);warmTimer=0}}
function dispose(){cancelWarm();clearInterval(check);check=0;bg.dataset.ready='0';frame?.remove();frame=null}
function inspect(){
 if(!frame||!isLogin()){dispose();return}
 try{
  const w=frame.contentWindow,d=w.document,profile=w.__biglwaViewedProfile;
  const ready=d.documentElement.classList.contains('biglwa-preview-mode')&&!d.documentElement.classList.contains('biglwa-startup-protected')&&d.querySelector('#studioApp.is-active')&&!d.documentElement.classList.contains('biglwa-preview-private')&&String(profile?.username||'').toLowerCase()==='leian'&&/^\/leian\/?$/.test(w.location.pathname);
  if(ready){
   const bar=d.querySelector('#studioApp .topbar'),banner=d.getElementById('biglwaPreviewBanner');
   const crop=Math.max(0,Math.ceil(bar?.getBoundingClientRect().bottom||banner?.getBoundingClientRect().bottom||0));
   // Crop both navigation bars only in the inert login background, not the real public Studio.
   const offset=crop+'px';if(frame.style.getPropertyValue('--entry-header-crop')!==offset)frame.style.setProperty('--entry-header-crop',offset);
  }
  const readyValue=ready?'1':'0';if(bg.dataset.ready!==readyValue)bg.dataset.ready=readyValue;
  if(ready)for(const media of d.querySelectorAll('video,audio')){if(!media.muted)media.muted=true;if(!media.paused)media.pause()}
 }catch(_){bg.dataset.ready='0'}
}
function preload(){
 cancelWarm();
 if(frame||!isLogin())return;
 frame=document.createElement('iframe');frame.title='Live public Studio preview';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('inert','');frame.referrerPolicy='same-origin';frame.setAttribute('allow',"autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'");
 frame.loading='eager';frame.addEventListener('load',inspect);
 frame.src='/leian?preview=1&entryBackdrop=1';
 bg.append(frame);check=setInterval(inspect,400);
}
// Let the root menu paint before warming the public preview. Studio hover/focus
// still loads it immediately. Never speculatively fetch on constrained links.
function queuePreload(){
 // A full preview reads the public directory and widgets. Wait for intent
 // on the signed-out production shell, including after pageshow.
 if(window.__biglwaIntentPreview)return;
 // The real shell also emits pageshow while the privacy gate is pending.
 // Do not compete with authentication or open a hidden Studio on touch-only devices.
 if(document.documentElement.classList.contains('biglwa-startup-protected')||
    window.matchMedia?.('(hover: none)')?.matches||navigator.connection?.saveData)return;
 if(!plainRoot){preload();return}
 if(frame||warmTimer||!isLogin()||document.hidden||navigator.connection?.saveData||/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||''))return;
 warmTimer=setTimeout(()=>{warmTimer=0;if(!document.hidden)preload()},450);
}
function show(kind){
 if(!isLogin()||page.classList.contains('lwa-entry-closing')||(authOpen()&&kind!=='studio'))return;
 page.dataset.entryScene=kind||'curtain';mag.setAttribute('aria-pressed',String(kind==='femsculin'&&pinned));
 // Keep one public preview warm until leaving the login menu, not until pointerleave.
 if(kind==='studio'){preload();inspect()}else queuePreload();
}
for(const control of menu.querySelectorAll('[data-entry]')){
 const kind=control.dataset.entry;
 control.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(kind==='about'?'curtain':kind)});
 control.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){pinned=false;show('curtain')}});
 control.addEventListener('focus',()=>show(kind==='about'?'curtain':kind));
 control.addEventListener('blur',()=>{pinned=false;show('curtain')});
}
studio.addEventListener('click',()=>{
 if(authOpen())return;
 finishClose();pinned=true;show('studio');
 // Move the curtain entirely offscreen while it is still behind the hover
 // scene. Commit that starting pose before revealing the foreground layer.
 // Both the card and the leading curtain edge then share the same easing.
 page.classList.add('lwa-entry-staging');
 curtain.getBoundingClientRect();
 authPanel(true);
 page.classList.remove('lwa-entry-staging');
 requestAnimationFrame(()=>{if(authOpen())document.getElementById('loginEmail')?.focus({preventScroll:true})});
});
mag.addEventListener('click',e=>{finishClose();if(authOpen()){authPanel(false);pinned=true;show('femsculin');return}if(lastPointer==='mouse'&&e.detail>0){pinned=false;show('femsculin');return}pinned=!pinned;show(pinned?'femsculin':'curtain')});
shell.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&!e.target.closest?.('[data-entry]')&&page.dataset.entryScene!=='curtain'){pinned=false;show('curtain')}},{passive:true});
shell.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){pinned=false;show('curtain')}},{passive:true});
window.addEventListener('blur',()=>{pinned=false;show('curtain')});
back.addEventListener('click',()=>{
 finishClose();page.classList.add('lwa-entry-closing');authPanel(false);pinned=false;
 page.dataset.entryScene='curtain';mag.setAttribute('aria-pressed','false');
 studio.focus({preventScroll:true});centerCurtain();
 // Keep the public preview painted while the curtain retracts left and the card
 // exits right. Once finished, reset the full curtain behind the scene and fade
 // the preview away without a second moving edge.
 if(motionPreference?.matches)finishClose();else closeTimer=setTimeout(finishClose,820);
});
curtain.addEventListener('transitionend',e=>{if(e.target===curtain&&e.propertyName==='transform'&&page.classList.contains('lwa-entry-closing'))finishClose()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isLogin()){if(authOpen()){back.click();return;}pinned=false;show('curtain');mag.blur()}});
new MutationObserver(()=>{if(!page.classList.contains('is-active')){finishClose();dispose();pinned=false;page.dataset.entryScene='curtain';if(page.classList.contains('lwa-entry-auth'))authPanel(false)}else if(isLogin()){queuePreload()}else{dispose()}}).observe(page,{attributes:true,attributeFilter:['class']});
window.addEventListener('pagehide',dispose);
window.addEventListener('pageshow',queuePreload);
window.addEventListener('biglwa:startup-revealed',queuePreload,{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelWarm();else queuePreload()});
queuePreload();
})();
