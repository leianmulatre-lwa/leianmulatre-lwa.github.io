(()=>{
  const $=(selector,root=document)=>root.querySelector(selector);
  const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const ORDER_KEY='biglwaWidgetOrderV2';
  const GUEST_KEY='biglwaGuestChecksLocalV1';
  const LEGACY_NOTE_KEY='biglwaVisitorNotesLocal';
  const ACTIVITY_KEY='biglwaStudioActivityV1';
  const ACTIVITY_READ_KEY='biglwaStudioActivityReadAt';
  const MEDIA_DB='biglwa-studio-experience-v1';
  const MEDIA_STORE='records';
  // Legacy browser media/guest records are shared-device unsafe. Never read them by default.
  const verifiedOwner=()=>String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'').trim();
  const privateKey=(key)=>{const uid=verifiedOwner();return uid?key+':'+uid:''};
  const guestKey=()=>{const target=String(window.__biglwaViewedProfile?.uid||verifiedOwner()).trim();return target?'biglwaGuestChecksLocalV2:'+target:''};
  const musicKey=()=>{const uid=verifiedOwner();if(!uid)throw Error('Sign in before using local Studio media.');return 'music:'+uid};

  const FULL_WIDGET_ROUTES=new Set(['create','calendar','orbit','feed','connect','camera','diary','stream','library','archive','closet','trophies','rooms','room','boards','notes','projects','games','learn','didyouknow','map','tools']);
  const STUDIO_ICONS={
    teepee:'<img class="studio-symbol-image biglwa-nav-tipi" src="/assets/studio-tipi-symbol.svg?v=20261026-1" alt="" aria-hidden="true">',
    hanger:'<span class="studio-symbol-mark studio-hanger-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/closet-symbol.png?v=20260925-closet-restore-2" alt="" width="1254" height="1254" loading="eager" decoding="async"></span>',
    projects:'<span class="studio-symbol-mark studio-projects-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/projects-symbol.png?v=20260914-projects-1" alt="" width="1254" height="1254" loading="eager" decoding="async"></span>',
    feed:'<span class="studio-symbol-mark studio-feed-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/feed-symbol-generated.png?v=20260914-feed-1" alt="" width="377" height="280" loading="eager" decoding="async"></span>',
    diary:'<span class="studio-symbol-mark studio-diary-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/diary-symbol-generated.png?v=20260914-symbol-cutover-1" alt="" width="282" height="347" loading="eager" decoding="async"></span>',
    check:'<span class="studio-symbol-mark studio-check-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/did-you-know-symbol-generated.png?v=20260914-symbol-cutover-1" alt="" width="407" height="375" loading="eager" decoding="async"></span>',
    quickNotes:'<span class="studio-symbol-mark studio-quick-notes-symbol" aria-hidden="true"><img class="studio-symbol-image" src="/assets/quick-notes-symbol-generated.png?v=20260914-quick-notes-1" alt="" width="375" height="413" loading="eager" decoding="async"></span>',
    mail:'<svg class="visitor-mail-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="14" stroke="currentColor" stroke-width="1.8"/><rect x="7.5" y="10.5" width="17" height="12" rx="1.5" stroke="currentColor" stroke-width="1.8"/><path d="m8.5 11.5 7.5 6 7.5-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    logout:'<img class="studio-logout-icon" src="/assets/logout.png?v=20260916-logout-1" alt="" width="64" height="64" aria-hidden="true">'
  };
  let musicUrl='';
  let coverUrl='';
  let musicRestored=false;
  let musicRestoredFor='';
  let musicRestorePending=false;

  function ensureStyles(){
    let style=$('#biglwa-studio-experience-style');
    if(!style){style=document.createElement('style');style.id='biglwa-studio-experience-style';document.head.appendChild(style)}
    style.textContent=`
      /* Keep the profile editor and the three small widgets in one calm composition. */
      #studioApp .hero{grid-template-columns:minmax(0,1fr) minmax(286px,326px)!important;grid-template-rows:auto auto!important;grid-auto-flow:row!important;gap:16px 18px!important;align-items:start!important;align-content:start!important;padding:40px 16px 34px!important}
      #studioApp .hero>.profile-card{grid-column:1!important;grid-row:1!important;align-self:start!important;min-height:282px!important}
      #studioApp .hero-widget-rail{grid-column:2!important;grid-row:1!important;display:grid!important;grid-template-columns:1fr!important;gap:12px!important;align-content:start!important;min-width:0!important}
      #studioApp .hero-widget-rail>.music-card,#studioApp .hero-widget-rail>.aura-card,#studioApp .hero-widget-rail>.guest-check-card{position:relative!important;inset:auto!important;width:100%!important;min-width:0!important;max-width:none!important;height:auto!important;min-height:118px!important;max-height:none!important;margin:0!important;padding:16px 18px!important;box-sizing:border-box!important;overflow:visible!important}
      #studioApp .hero-widget-rail>.guest-check-card{min-height:150px!important}
      #studioApp .hero>.hero-action-bar{grid-column:1/-1!important;grid-row:2!important;margin:4px 0 0!important}
      #studioApp .profile-card.profile-is-editing{min-height:430px!important}
      #studioApp.profile-editor-wallpaper .profile-card.profile-is-editing{min-height:520px!important}
      #studioApp .profile-card #wallpaperPanel{max-height:480px!important;scrollbar-gutter:stable!important}
      #studioApp .profile-card #wallpaperPanel .panel-title,#studioApp .profile-editor-actions{background-color:transparent!important}
      #studioApp .profile-card #wallpaperPanel .panel-title{background-image:linear-gradient(to bottom,var(--widget-bg,rgba(250,247,241,.84)) 72%,transparent)!important;color:var(--widget-ink,#171717)!important}
      #studioApp .profile-editor-actions{background-image:linear-gradient(to top,var(--widget-bg,rgba(250,247,241,.84)) 76%,transparent)!important;color:var(--widget-ink,#171717)!important}
      #studioApp .profile-card .profile-identity-rail{box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;padding:20px 16px!important}
      #studioApp .profile-card .profile-identity-rail>.profile-avatar{flex:0 0 auto!important;margin:0 auto!important;position:relative!important;left:10px!important}
      #studioApp .profile-card .profile-identity-rail>#editProfileBtn{flex:0 0 auto!important;width:120px!important;max-width:120px!important;margin:0 auto!important}
      #studioApp .profile-card .profile-identity-rail>.profile-rail-location{flex:0 0 auto!important;width:120px!important;margin:0 auto!important;text-align:center!important;line-height:1.25!important}
      #studioApp .profile-card .profile-identity-rail>.weekly-mood-card{order:4!important;box-sizing:border-box;width:120px;min-height:58px;margin:2px auto 0;padding:9px 10px;border:1px solid rgba(var(--aura-rgb,216,95,109),.24);border-radius:12px;background:rgba(255,255,255,.42);color:var(--widget-ink,#171717);text-align:left;overflow:hidden}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-identity-rail{align-items:center!important;justify-content:flex-start!important;gap:10px!important;padding:18px 16px!important}
      #studioApp .weekly-mood-card>span,#studioApp .weekly-mood-card>strong{display:block}
      #studioApp .weekly-mood-card>span{margin-bottom:5px;font:750 7px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--widget-muted,#77716b)}
      #studioApp .weekly-mood-card>strong{font:600 11px/1.2 Georgia,"Times New Roman",serif;overflow-wrap:anywhere}
      #studioApp .profile-card .profile-identity-rail>.weekly-mood-card[data-mood-style="diary"]{border:1px solid #d4cec2!important;border-radius:3px!important;background-color:#fffdf5!important;background-image:linear-gradient(90deg,transparent 0 13px,rgba(201,67,83,.62) 13px 14px,transparent 14px),repeating-linear-gradient(to bottom,transparent 0 14px,rgba(78,137,176,.34) 14px 15px)!important;color:#292522!important;box-shadow:0 3px 0 rgba(72,56,36,.12)!important;transform:none!important}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="diary"]>span{padding-left:8px;color:#a63f51!important;font-family:"Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="diary"]>strong{padding-left:8px;font-family:"Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif;font-weight:800}
      #studioApp .profile-card .profile-identity-rail>.weekly-mood-card[data-mood-style="widget"]{border:1px solid rgba(var(--aura-rgb,216,95,109),.34)!important;border-radius:var(--widget-radius,16px)!important;background:var(--widget-bg,rgba(250,247,241,.84))!important;color:var(--widget-ink,#171717)!important;box-shadow:0 9px 22px rgba(var(--aura-rgb,216,95,109),.2),inset 0 0 0 1px rgba(255,255,255,.22)!important;backdrop-filter:blur(var(--widget-blur,8px));transform:none!important}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="widget"]>span{color:rgb(var(--aura-rgb,216,95,109))!important}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="widget"]>strong{font-family:"CS Bergamot Stitched",Georgia,"Times New Roman",serif;font-weight:400}
      #studioApp .profile-card .profile-identity-rail>.weekly-mood-card[data-mood-style="qwiky-note"]{position:relative;border:0!important;border-radius:1px 1px 13px 1px!important;background:linear-gradient(145deg,#fff7a8 0,#f3d75f 78%,#d8b943 100%)!important;color:#352d20!important;box-shadow:3px 4px 0 rgba(72,56,36,.18)!important;transform:rotate(-1.8deg)!important}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="qwiky-note"]>span{color:#77601c!important;font-family:"Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif}
      #studioApp .profile-card .weekly-mood-card[data-mood-style="qwiky-note"]>strong{font-family:"Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif;font-weight:800}
      #studioApp .profile-song-editor-mount{display:grid;gap:8px;margin:9px 0 12px;padding:11px;border:1px solid rgba(var(--aura-rgb,216,95,109),.22);border-radius:12px;background:rgba(var(--aura-rgb,216,95,109),.06)}
      #studioApp .profile-song-editor-wait{font:9px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      #studioApp .profile-song-editor-mount:has(.music-file-actions) .profile-song-editor-wait{display:none}
      #studioApp .profile-song-editor-mount .music-file-actions{display:flex!important;flex-wrap:wrap!important;gap:6px!important;margin:0!important}
      #studioApp .profile-song-editor-mount .music-meta-editor{display:grid!important;grid-template-columns:1fr 1fr;gap:7px;margin:0;padding:9px 0 0;border-top:1px solid rgba(70,58,52,.12)}
      #studioApp .profile-song-editor-mount button{border:1px solid rgba(70,58,52,.18);border-radius:999px;background:rgba(255,255,255,.56);color:inherit;padding:7px 10px;font:700 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer}
      #studioApp .profile-song-editor-mount .music-meta-editor label{display:grid;gap:4px;font:750 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase}
      #studioApp .profile-song-editor-mount .music-meta-editor input{box-sizing:border-box;min-width:0;width:100%;padding:8px 9px;border:1px solid rgba(70,58,52,.18);border-radius:8px;background:rgba(255,255,255,.62);color:inherit;font:11px/1.25 Inter,ui-sans-serif,system-ui,sans-serif;text-transform:none;letter-spacing:0}
      #studioApp .profile-song-editor-mount .music-meta-editor button{grid-column:1/-1;justify-self:start}
      #studioApp .profile-song-editor-mount .music-status{margin:0!important}
      #studioApp .profile-aura-text-label{display:grid!important;gap:5px!important;font:700 9px/1.2 Inter,ui-sans-serif,system-ui,sans-serif!important;letter-spacing:.06em;text-transform:uppercase}
      #studioApp .profile-aura-text-label textarea{box-sizing:border-box;width:100%;padding:9px;border:1px solid rgba(80,70,64,.22);border-radius:9px;background:rgba(255,255,255,.65);color:inherit;font:12px/1.4 Georgia,"Times New Roman",serif;text-transform:none;letter-spacing:0;resize:vertical}

      #studioApp .hero-widget-rail>.customizable-widget,#studioApp .masonry>.card:not(.manifesto-card){position:relative!important}
      #studioApp .widget-window-controls{top:13px!important;right:14px!important;left:auto!important;bottom:auto!important;position:absolute!important}
      #studioApp .widget-drag-handle{position:absolute!important;top:13px!important;right:auto!important;left:50%!important;z-index:6!important;display:grid!important;place-items:center!important;width:23px!important;height:18px!important;margin:0!important;padding:0!important;border:0!important;border-radius:6px!important;background:rgba(55,47,43,.08)!important;color:var(--widget-muted,#746e68)!important;cursor:grab!important;touch-action:none!important;line-height:1!important;transform:translateX(-50%)!important}
      #studioApp .widget-drag-handle:active{cursor:grabbing!important}
      #studioApp .widget-drag-handle svg{width:12px;height:12px;display:block}
      #studioApp .widget-drag-handle:focus-visible{outline:2px solid rgb(var(--aura-rgb,216,95,109));outline-offset:2px}
      #studioApp .widget-dragging-active{z-index:100000!important;pointer-events:none!important;transition:none!important}#studioApp .widget-dragging-active *{pointer-events:none!important}
      #studioApp .widget-drop-target{outline:2px solid rgb(var(--aura-rgb,216,95,109))!important;outline-offset:3px!important}
      #studioApp .hero-widget-rail .card-kicker{padding-right:100px!important;margin-bottom:10px!important}

      #studioApp .hero-widget-rail>.music-card.stereo-music-widget{min-height:226px!important;padding:11px!important;border:1px solid #0d0d0d!important;border-radius:15px!important;background:linear-gradient(145deg,#2f3131 0%,#171818 48%,#292a2a 100%)!important;color:#e8ece6!important;box-shadow:inset 0 0 0 2px #454747,inset 0 -8px 18px rgba(0,0,0,.34),0 10px 24px rgba(28,20,18,.18)!important;overflow:hidden!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
      #studioApp .music-card.stereo-music-widget>.card-kicker{position:relative!important;z-index:3!important;width:max-content!important;margin:0 0 7px 4px!important;padding:3px 7px!important;border:1px solid #555!important;border-radius:3px!important;background:#171818!important;color:#b8bdb6!important;font:800 7px/1 Inter,ui-sans-serif,system-ui,sans-serif!important;letter-spacing:.15em!important;text-transform:uppercase!important;box-shadow:inset 0 1px rgba(255,255,255,.06)!important}
      #studioApp .music-card.stereo-music-widget>.widget-window-controls{top:10px!important;right:11px!important}
      #studioApp .music-card.stereo-music-widget>.widget-drag-handle{top:9px!important;background:rgba(255,255,255,.08)!important;color:#aeb4ad!important}
      #studioApp .music-card .stereo-shell{display:grid;gap:7px}
      #studioApp .music-card .stereo-tuner{position:relative;height:26px;display:flex;align-items:center;justify-content:center;padding:0 27px;border:2px solid #626666;border-radius:4px;background:linear-gradient(#050706,#0a0d0a);box-shadow:inset 0 0 0 1px #111,inset 0 0 13px rgba(87,255,112,.07);overflow:hidden;color:#81ef87;font:700 7px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;text-shadow:0 0 5px rgba(102,255,119,.45)}
      #studioApp .music-card .stereo-tuner::before{content:"";position:absolute;left:18px;right:18px;bottom:6px;height:1px;background:repeating-linear-gradient(90deg,#4fe35e 0 1px,transparent 1px 10px);opacity:.72}
      #studioApp .music-card .stereo-tuner::after{content:"";position:absolute;left:58%;top:3px;bottom:3px;width:2px;background:#ff6a31;box-shadow:0 0 5px #ff6a31}
      #studioApp .music-card .stereo-tuner-label{white-space:nowrap}
      #studioApp .music-card .stereo-center{container-type:inline-size}
      #studioApp .music-card .stereo-center .stereo-tuner-label{font-size:clamp(4px,3.5cqi,9px)!important;white-space:nowrap!important}
      #studioApp .music-card.stereo-music-widget.studio-upper-square{--stereo-speaker-width:18%;--stereo-dial-height:16px;--stereo-deck-height:42px}
      #studioApp .music-card.stereo-music-widget.studio-upper-square .stereo-center .stereo-control-deck{grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-template-rows:repeat(2,minmax(0,1fr))!important}
      #studioApp .music-card .stereo-artist-art{z-index:0!important}
      #studioApp .music-card .stereo-time-scale{position:relative;z-index:2}
      #studioApp .music-card .stereo-face{display:grid;grid-template-columns:54px minmax(0,1fr) 54px;gap:7px;align-items:center}
      #studioApp .music-card .stereo-speaker{position:relative;aspect-ratio:1;border:3px solid #767a79;border-radius:50%;background:radial-gradient(circle at center,#121313 0 17%,transparent 18%),radial-gradient(circle,#111 0 1.2px,transparent 1.5px) 0 0/6px 6px,#272929;box-shadow:inset 0 0 0 3px #202222,inset 0 0 15px #000,0 1px 0 rgba(255,255,255,.12)}
      #studioApp .music-card .stereo-speaker::after{content:"";position:absolute;inset:33%;border:1px solid #777;border-radius:50%;background:#323434;box-shadow:inset 0 0 7px #000}
      #studioApp .music-card .stereo-display{position:relative;min-width:0;height:83px;padding:8px 8px 6px;border:2px solid #656a65;border-radius:8px;background:radial-gradient(ellipse at 50% 46%,rgba(39,91,51,.34),transparent 74%),#061109;box-shadow:inset 0 0 0 2px #101610,inset 0 0 20px rgba(83,255,110,.08),0 1px 0 rgba(255,255,255,.08);overflow:hidden;color:#9cff9e;text-shadow:0 0 6px rgba(115,255,127,.35)}
      #studioApp .music-card .stereo-display::after{content:"";position:absolute;inset:0;z-index:4;pointer-events:none;background:repeating-linear-gradient(to bottom,rgba(255,255,255,.018) 0 1px,transparent 1px 3px),linear-gradient(90deg,rgba(80,255,98,.02),transparent 28%,rgba(80,255,98,.025) 70%,transparent);mix-blend-mode:screen}
      #studioApp .music-card .stereo-now-playing{position:relative;z-index:2;margin-bottom:4px;text-align:center;color:#75df80;font:800 6px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase}
      #studioApp .music-card .music-row{position:relative;z-index:2;display:flex!important;align-items:center!important;gap:6px!important;min-width:0!important}
      #studioApp .music-card .album-art{position:relative!important;overflow:hidden!important;isolation:isolate!important;flex:0 0 27px!important;width:27px!important;height:27px!important;border:1px solid rgba(132,255,143,.35)!important;border-radius:3px!important;display:grid!important;place-items:center!important;background:#0a170d!important;color:#84ef8b!important;font-size:12px!important;box-shadow:inset 0 0 8px rgba(86,255,104,.08)!important}
      #studioApp .music-card .album-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:2;filter:saturate(.72) contrast(1.08) brightness(.86)}
      #studioApp .music-card .album-art.has-cover>span{opacity:0}
      #studioApp .music-card .music-copy{min-width:0;flex:1}
      #studioApp .music-card .music-copy strong,#studioApp .music-card .music-copy span{display:block!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #studioApp .music-card .music-copy strong{color:#afffb0!important;font:800 11px/1.15 ui-monospace,SFMono-Regular,Menlo,monospace!important;letter-spacing:.02em!important;text-shadow:0 0 6px rgba(110,255,125,.34)}
      #studioApp .music-card .music-copy span{margin-top:2px!important;color:#75d97d!important;font:7px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace!important}
      #studioApp .music-card .stereo-eq{position:relative;z-index:2;height:13px;margin:5px 1px 0;display:flex;align-items:end;gap:2px}
      #studioApp .music-card .stereo-eq i{display:block;flex:1;min-width:2px;border-radius:1px 1px 0 0;background:#63ed70;box-shadow:0 0 3px rgba(91,255,106,.35)}
      #studioApp .music-card .stereo-eq i:nth-child(1){height:35%}#studioApp .music-card .stereo-eq i:nth-child(2){height:70%}#studioApp .music-card .stereo-eq i:nth-child(3){height:48%}#studioApp .music-card .stereo-eq i:nth-child(4){height:88%}#studioApp .music-card .stereo-eq i:nth-child(5){height:56%}#studioApp .music-card .stereo-eq i:nth-child(6){height:30%}#studioApp .music-card .stereo-eq i:nth-child(7){height:64%}#studioApp .music-card .stereo-eq i:nth-child(8){height:42%}#studioApp .music-card .stereo-eq i:nth-child(9){height:76%}#studioApp .music-card .stereo-eq i:nth-child(10){height:26%}
      #studioApp .music-card.stereo-music-widget .stereo-eq i{transform-origin:50% 100%!important}
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i{animation:biglwa-eq-wave .75s ease-in-out infinite}
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i:nth-child(2n){animation-duration:.6s}
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i:nth-child(3n){animation-duration:.9s;animation-delay:.12s}
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i:nth-child(4n){animation-delay:.24s}
      @keyframes biglwa-eq-wave{0%,100%{transform:scaleY(.13)}25%{transform:scaleY(.83)}53%{transform:scaleY(.26)}76%{transform:scaleY(1.08)}}
      /* Tiny true-audio waveform sits just above the progress rail. */
      #studioApp .music-card.stereo-music-widget .stereo-eq{height:11px!important;min-height:11px!important;margin:2px 1px 0!important;align-items:end!important;overflow:hidden!important}
      #studioApp .music-card.stereo-music-widget .stereo-eq i{height:100%!important;min-height:0!important;animation:none!important;transform:scaleY(.07);transform-origin:50% 100%;transition:transform .08s linear;will-change:transform}
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i,
      #studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i:nth-child(n){animation:none!important}
      #studioApp .music-card .stereo-eq{height:22px!important;min-height:15px!important;align-items:end!important}
      #studioApp .music-card .stereo-eq i{height:85%!important;transform:scaleY(.18);will-change:transform}
      #studioApp .music-card .stereo-eq i:nth-child(3n){height:100%!important}
      #studioApp .music-card .stereo-eq i:nth-child(4n){height:70%!important}
      #studioApp .music-card .stereo-time-scale{position:relative;z-index:2;display:flex;align-items:center;gap:6px;width:100%;margin-top:5px;white-space:nowrap}
      #studioApp .music-card .stereo-time-scale span{color:#81ef87;font:700 8px/1 ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums;text-shadow:0 0 3px #162b1b}
      #studioApp .music-card .stereo-time-scale .progress{flex:1 1 auto;min-width:12px;width:auto!important;margin:0!important}
      #studioApp .music-card .stereo-time-scale .progress:focus-visible{outline:2px solid #a4ffac;outline-offset:2px}
      @media(prefers-reduced-motion:reduce){#studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i{animation:none!important;transform:scaleY(.45)!important}}
      #studioApp .music-card.stereo-music-widget .stereo-eject{
        width:30px!important;height:27px!important;min-width:30px!important;
        display:inline-grid!important;place-items:center!important;padding:0!important;
        border:1px solid #4c5652!important;border-radius:5px!important;
        background:linear-gradient(#454e4b,#212726)!important;color:#a7efae!important;
        font:700 18px/1 system-ui!important;cursor:pointer!important;box-shadow:inset 0 1px 0 #ffffff1e!important;
      }
      #studioApp .music-card.stereo-music-widget .stereo-eject:focus-visible{
        outline:2px solid #baffc0!important;outline-offset:2px!important;
      }
      #studioApp .music-card.stereo-music-widget .stereo-control-deck{
        grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto!important;
      }
      #studioApp .music-card .stereo-control-deck{display:grid;grid-template-columns:1fr auto 1fr;gap:7px;align-items:center;padding:0 58px}
      #studioApp .music-card .stereo-faux-button,#studioApp .music-card #playBtn{height:25px!important;min-width:36px!important;padding:0 9px!important;border:1px solid #090909!important;border-radius:4px!important;background:linear-gradient(#484b4b,#202222)!important;color:#cbd0ca!important;box-shadow:inset 0 1px rgba(255,255,255,.13),0 2px 0 #090909!important;font:800 10px/1 system-ui!important}
      #studioApp .music-card #playBtn{min-width:46px!important;color:#8fff93!important;text-shadow:0 0 6px rgba(100,255,110,.65)!important}
      #studioApp .music-card .stereo-faux-button{display:grid;place-items:center;font-size:9px}
      #studioApp .music-card .music-file-actions{display:flex;gap:6px;margin-top:10px}
      #studioApp .music-card .music-file-actions button,#studioApp .visitor-log-actions button,#guestCheckDialog button,#studioLogsDialog button{border:1px solid rgba(70,58,52,.16);border-radius:999px;background:rgba(255,255,255,.52);color:inherit;padding:6px 9px;font:650 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer}
      #studioApp .music-card .music-file-actions button:hover,#studioApp .visitor-log-actions button:hover{background:rgba(255,255,255,.82)}
      #studioApp .music-card .music-status{min-height:13px;margin:6px 0 0;font:9px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      #studioApp .music-card .music-meta-editor{display:none;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(70,58,52,.12)}
      #studioApp .music-card .music-meta-editor.is-open{display:grid}
      #studioApp .music-card .music-meta-editor label{display:grid;gap:3px;font:700 7px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #studioApp .music-card .music-meta-editor input{min-width:0;border:1px solid rgba(70,58,52,.16);border-radius:7px;background:rgba(255,255,255,.5);color:inherit;padding:6px 7px;font:10px/1.2 Inter,ui-sans-serif,system-ui,sans-serif}
      #studioApp .music-card .music-meta-editor button{grid-column:1/-1;justify-self:start}
      #studioApp .music-card .stereo-display .progress{position:relative;z-index:2;cursor:pointer!important;height:4px!important;margin:5px 1px 0!important;border:1px solid rgba(110,231,121,.22)!important;border-radius:999px!important;overflow:hidden!important;background:#102215!important}
      #studioApp .music-card.stereo-music-widget .progress i{background:#6af076!important;box-shadow:0 0 5px rgba(106,240,118,.6)!important}

      #studioApp .guest-check-card{--mail-accent:rgb(var(--aura-rgb,216,95,109));overflow:hidden!important}
      #studioApp .guest-check-card>.card-kicker{padding-right:56px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #studioApp .visitor-log-intro>div{min-width:0!important}
      #studioApp .visitor-log-intro strong,#studioApp .visitor-log-intro span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #studioApp .visitor-log-actions{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;gap:6px!important}
      #studioApp .visitor-log-actions button{white-space:nowrap!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important}
      #studioApp .guest-check-card .widget-window-controls{z-index:12!important}
      #studioApp .guest-check-card .visitor-log-actions{position:relative!important;z-index:2!important}
      #studioApp .visitor-log-intro{display:block;margin:2px 0 10px}
      #studioApp .visitor-log-intro strong{display:block;font:700 13px/1.1 Georgia,"Times New Roman",serif}
      #studioApp .visitor-log-intro span{display:block;margin-top:3px;font:9px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      #studioApp .visitor-log-actions{display:flex;gap:6px;flex-wrap:wrap}
      #studioApp .visitor-log-actions button:first-child{background:var(--mail-accent);color:var(--aura-button-ink,#fff);border-color:transparent}
      #studioApp .visitor-log-count{margin-top:7px;font:8px/1.3 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      #studioApp .hero-widget-rail>.guest-check-card{position:relative;display:block!important;min-height:216px!important;padding:0!important;border-radius:var(--widget-radius,16px)!important;overflow:hidden!important}
      #studioApp .guest-check-card>.card-kicker{display:none!important}
      #studioApp .guest-check-card>.widget-window-controls{position:absolute!important;right:13px!important;top:12px!important;z-index:7!important;margin:0!important}
      #studioApp .guest-check-card>.widget-drag-handle{top:10px!important;z-index:7!important}
      #studioApp .guest-check-sheet{position:absolute;inset:0;box-sizing:border-box;width:100%;height:100%;min-height:216px;margin:0!important;padding:36px 12px 10px;border:0!important;border-radius:inherit;background:#fffaf0;box-shadow:inset 0 7px 0 rgba(var(--aura-rgb,216,95,109),.78),inset 0 10px 0 rgba(var(--aura-rgb,216,95,109),.18);color:#2d2824;overflow:hidden;cursor:pointer}
      #studioApp .guest-check-sheet::before{content:none}
      #studioApp .guest-check-sheet::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(255,255,255,.26),transparent 28%,rgba(69,47,37,.025));mix-blend-mode:multiply}
      #studioApp .guest-check-sheet-head{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) 62px 48px;align-items:stretch;margin:0;padding:0;border-top:2px solid rgba(78,137,176,.62);border-bottom:2px solid rgba(78,137,176,.62);font:800 7px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#665851}
      #studioApp .guest-check-sheet-head>span{display:flex;align-items:center;min-width:0;height:25px;padding:0 7px;overflow:hidden;white-space:nowrap}
      #studioApp .guest-check-sheet-head>span+span{justify-content:center;border-left:2px solid rgba(126,73,145,.76);padding:0 3px;color:#714776}
      #studioApp .guest-check-lines{position:relative;z-index:2;height:112px;margin:0;overflow:hidden;background:rgba(255,253,245,.34)}
      #studioApp .guest-check-lines-track{display:flex;flex-direction:column;will-change:transform}
      #studioApp .guest-check-line{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) 62px 48px;align-items:stretch;height:28px;min-height:28px;padding:0;overflow:hidden;border-bottom:1px solid rgba(78,137,176,.42);color:#3c332e;font:700 9px/1.05 "Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif;white-space:nowrap}
      #studioApp .guest-check-entry{display:flex;align-items:center;min-width:0;padding:0 7px;overflow:hidden;text-overflow:ellipsis}
      #studioApp .guest-check-date,#studioApp .guest-check-gift{display:flex;align-items:center;justify-content:center;min-width:0;padding:0 3px;border-left:2px solid rgba(126,73,145,.76);color:#714776;font:700 7px/1 Inter,ui-sans-serif,system-ui,sans-serif;text-align:center}
      #studioApp .guest-check-gift{font-size:13px}
      #studioApp .guest-check-line em{font-weight:500;color:#756861}
      #studioApp .guest-check-lines.is-filled .guest-check-lines-track{animation:biglwa-guest-lines-scroll 14s linear infinite}
      @keyframes biglwa-guest-lines-scroll{0%,8%{transform:translateY(0)}92%,100%{transform:translateY(-50%)}}
      /* Keep every card symbol and stitched heading on the same optical baseline. */
      #studioApp .masonry>.card>.card-icon,#studioApp .hero-widget-rail>.card>.card-icon{display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;position:relative!important;top:0!important;transform:none!important;margin:0 9px 0 0!important;line-height:1!important}
      #studioApp .masonry>.card>h2,#studioApp .masonry>.card>h3,#studioApp .hero-widget-rail>.card>h2,#studioApp .hero-widget-rail>.card>h3{display:inline-flex!important;align-items:center!important;vertical-align:middle!important;margin-top:0!important;line-height:1!important}
      #studioApp .card .studio-symbol-mark{display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;position:relative!important;top:0!important;transform:none!important;line-height:1!important}
      #studioApp .card .studio-symbol-image{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;object-position:center!important}
      #studioApp #feed .card-icon.studio-image-icon,#studioApp #diary .card-icon.studio-image-icon,#studioApp #learn .card-icon.studio-image-icon,#studioApp #notes .card-icon.studio-image-icon{width:28px!important;height:26px!important}
      #studioApp #projects .card-icon.studio-projects-mark,#studioApp #games .card-icon.games-chess-only-mark{width:28px!important;height:26px!important}
      #studioApp #closet .card-icon{width:28px!important;height:26px!important}
      #studioApp .card .card-icon svg,#studioApp .card .card-icon img{max-width:100%!important;max-height:100%!important}
      #studioApp .card .card-icon{display:inline-flex!important;align-items:center!important;justify-content:center!important;vertical-align:middle!important;line-height:1!important;position:relative!important;top:0!important;transform:none!important;margin-right:9px!important}
      /* Optical baseline correction for the taller/narrower supplied marks. */
      #studioApp #closet .card-icon,#studioApp #diary .card-icon,#studioApp #projects .card-icon,#studioApp #games .card-icon{transform:translateY(4px)!important}
      /* Use a real shared header row: each mark is centered beside its title. */
      #studioApp .biglwa-card-heading-row{display:flex!important;align-items:center!important;gap:10px!important;min-height:30px!important;margin:0 0 8px!important}
      #studioApp .biglwa-card-heading-row>.card-icon{flex:0 0 28px!important;width:28px!important;height:28px!important;margin:0!important;transform:none!important;align-self:center!important}
      #studioApp .biglwa-card-heading-row>h2{flex:0 0 auto!important;margin:0!important;line-height:1!important;align-self:center!important}

      #studioApp #closet .card-icon .studio-symbol-mark,#studioApp #diary .card-icon .studio-symbol-mark,#studioApp #projects .card-icon .studio-symbol-mark,#studioApp #games .card-icon .games-chess-mark{transform:translateY(0)!important}

      #studioApp #diary .diary-page{position:relative!important;display:block!important;min-height:210px!important;aspect-ratio:3/2!important;padding:0!important;border:1px solid rgba(73,52,33,.18)!important;border-radius:10px!important;background:#fffdf4!important;box-shadow:0 7px 18px rgba(73,52,33,.14)!important;overflow:hidden!important}
      #studioApp #diary .diary-page img{display:block!important;width:100%!important;height:100%!important;min-height:210px!important;object-fit:cover!important;object-position:center!important;transform:scale(1.04)!important}
      #studioApp #diary .diary-page::before,#studioApp #diary .diary-page::after{content:none!important}

      #studioApp #games .games-library{position:relative;margin:12px 0 4px;padding:18px 18px 102px;border:9px solid #1c100e;border-radius:29px 29px 17px 17px;background:linear-gradient(90deg,#281310 0,#5e3327 12%,#754836 49%,#5b3025 87%,#25120f 100%);clip-path:none;box-shadow:inset 0 0 0 3px rgba(255,215,141,.14),inset 0 -76px 0 rgba(20,11,10,.55),inset 14px 0 18px rgba(0,0,0,.24),inset -14px 0 18px rgba(0,0,0,.24),0 21px 34px rgba(38,25,19,.24);overflow:hidden}
      #studioApp #games .arcade-folder-depth{--folder-front:#f1c451;position:relative;isolation:isolate;overflow:hidden;margin:-4px 8px 16px;padding:38px 5px 5px;border:5px solid #160e0c;border-radius:18px 18px 10px 10px;background:linear-gradient(145deg,#a87631 0%,#78491f 72%);clip-path:none;box-shadow:inset 0 0 0 3px rgba(255,255,255,.08),0 7px 0 #140d0b,0 12px 20px rgba(0,0,0,.28)}
      #studioApp #games .arcade-folder-depth::before{content:"";position:absolute;left:0;top:0;z-index:1;width:58%;height:54px;background:var(--folder-front);clip-path:polygon(0 0,73% 0,86% 73%,100% 73%,100% 100%,0 100%);box-shadow:inset 0 0 0 3px rgba(255,255,255,.18),0 4px 9px rgba(45,23,12,.2)}
      #studioApp #games .arcade-folder-depth::after{content:"";position:absolute;inset:-24%;z-index:5;pointer-events:none;background:repeating-radial-gradient(circle at 25% 30%,rgba(255,255,255,.38) 0 1px,transparent 1px 4px),repeating-radial-gradient(circle at 75% 65%,rgba(47,9,18,.3) 0 1px,transparent 1px 5px),repeating-linear-gradient(to bottom,rgba(255,255,255,.07) 0 1px,rgba(20,8,7,.1) 2px 3px);opacity:.2;animation:biglwa-arcade-static .42s steps(2,end) infinite}
      #studioApp #games .games-arcade-brand{position:relative;z-index:2;isolation:isolate;overflow:visible;min-height:96px;margin:0;padding:0;border:0;border-radius:11px 11px 6px 6px;background:var(--folder-front);clip-path:none;box-shadow:inset 0 0 0 3px rgba(255,255,255,.24),0 -3px 8px rgba(49,25,13,.22)}
      #studioApp #games .games-arcade-brand::before{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:radial-gradient(circle,#fff5ad 0 2.4px,#e8bc4c 2.7px 4px,transparent 4.3px) left 7px center/13px 18px repeat-y,radial-gradient(circle,#fff5ad 0 2.4px,#e8bc4c 2.7px 4px,transparent 4.3px) right 7px center/13px 18px repeat-y}
      #studioApp #games .games-arcade-brand::after{content:none}
      #studioApp #games .games-arcade-brand img{position:absolute;z-index:2;display:block;height:auto!important;object-fit:contain;object-position:center;margin:0!important}
      #studioApp #games .games-arcade-brand img:first-child{left:50%;top:54%;width:min(26%,118px)!important;transform:translate(-50%,-50%)}
      #studioApp #games .games-arcade-brand img:last-child{top:-28px;right:4%;width:min(39%,190px)!important;mix-blend-mode:normal!important;filter:drop-shadow(0 3px 2px rgba(28,12,8,.34))}
      #studioApp #games .arcade-library-viewport{isolation:isolate;height:230px!important;padding:10px!important;border:12px solid #171313!important;border-radius:13px!important;background:#030606!important;clip-path:none!important;outline:5px solid rgba(46,20,16,.72);outline-offset:0;box-shadow:inset 0 22px 27px rgba(0,0,0,.82),inset 18px 0 24px rgba(0,0,0,.7),inset -18px 0 24px rgba(0,0,0,.7),inset 0 -16px 22px rgba(0,0,0,.62),0 8px 0 #0d0908,0 15px 22px rgba(0,0,0,.3)!important;-webkit-mask-image:none!important;mask-image:none!important}
      #studioApp #games .arcade-library-viewport::after{content:"";position:absolute;inset:0;z-index:8;border-radius:2px;pointer-events:none;background:linear-gradient(to bottom,rgba(0,0,0,.62),transparent 13%,transparent 86%,rgba(0,0,0,.52)),linear-gradient(to right,rgba(0,0,0,.5),transparent 10%,transparent 90%,rgba(0,0,0,.5));box-shadow:inset 0 0 26px 10px rgba(0,0,0,.44),inset 0 0 3px 1px rgba(102,225,229,.18)}
      #studioApp #games .games-library::before{content:none}
      #studioApp #games .games-library::after{content:none}
      #studioApp #games .arcade-control-deck{position:absolute;left:20px;right:20px;bottom:14px;z-index:4;display:flex;align-items:end;justify-content:center;gap:21px;height:66px;background:transparent;overflow:visible}
      #studioApp #games .arcade-control-deck::before{content:"";position:absolute;inset:0;z-index:0;border-top:4px solid #170d0b;border-radius:15px 15px 11px 11px;background:linear-gradient(180deg,#85513d 0%,#744332 54%,#5d352b 100%);box-shadow:inset 0 5px 8px rgba(255,220,164,.11),inset 0 -5px 8px rgba(12,6,5,.18);filter:drop-shadow(0 -4px 0 #180d0b) drop-shadow(0 6px 3px rgba(0,0,0,.24));pointer-events:none}
      #studioApp #games .arcade-joystick{--stick:#dd5c70;position:relative;bottom:18px;z-index:2;display:block;width:38px;height:61px;filter:drop-shadow(0 5px 2px rgba(0,0,0,.35))}
      #studioApp #games .arcade-joystick::before{content:"";position:absolute;left:50%;top:20px;width:7px;height:31px;border-radius:5px;background:linear-gradient(90deg,#171313,#555,#151111);transform:translateX(-50%)}
      #studioApp #games .arcade-joystick::after{content:"";position:absolute;left:50%;top:0;width:27px;height:27px;border-radius:50%;background:radial-gradient(circle at 36% 27%,rgba(255,255,255,.58),transparent 24%),var(--stick);box-shadow:inset -4px -5px 7px rgba(0,0,0,.22),0 0 0 2px rgba(17,10,9,.58);transform:translateX(-50%)}
      #studioApp #games .arcade-joystick>i{position:absolute;left:50%;bottom:5px;width:35px;height:13px;border:3px solid #140c0a;border-radius:50%;background:#281714;transform:translateX(-50%);box-shadow:inset 0 2px 0 rgba(255,255,255,.1)}
      #studioApp #games .arcade-joystick.is-yellow{--stick:#efc548}#studioApp #games .arcade-joystick.is-red{--stick:rgb(var(--aura-rgb,216,95,109))}#studioApp #games .arcade-joystick.is-green{--stick:#5ca975}
      @keyframes biglwa-arcade-static{0%{transform:translate(0,0)}25%{transform:translate(4%,-3%)}50%{transform:translate(-3%,4%)}75%{transform:translate(2%,3%)}100%{transform:translate(-2%,-2%)}}

      #studioApp .card h2,#studioApp .card h3,#studioApp .profile-card .profile-display-name,#studioApp .profile-card .profile-name-line h1,#studioApp .profile-card .real-rank strong,#studioApp .panel-title strong{font-family:"CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;font-weight:400!important;letter-spacing:.01em!important;text-transform:lowercase!important}
      #studioApp .aura-card .aura-orb{animation:biglwa-aura-wobble 5.8s cubic-bezier(.45,.05,.55,.95) infinite;transform-origin:50% 50%;will-change:transform}
      @keyframes biglwa-aura-wobble{0%,100%{transform:translate3d(0,0,0) scale(1) rotate(0deg)}18%{transform:translate3d(4px,-3px,0) scale(1.055) rotate(-2.2deg)}42%{transform:translate3d(-3px,2px,0) scale(.965) rotate(1.8deg)}67%{transform:translate3d(3px,3px,0) scale(1.042) rotate(-1.4deg)}84%{transform:translate3d(-2px,-1px,0) scale(.985) rotate(1deg)}}
      @media(prefers-reduced-motion:reduce){#studioApp .aura-card .aura-orb,#studioApp #games .arcade-folder-depth::after,#studioApp .guest-check-lines-track{animation:none!important}}
    @media(prefers-reduced-motion:reduce){#studioApp .music-card.stereo-music-widget.is-playing .stereo-eq i{animation:none!important}}

      #guestCheckDialog,#studioLogsDialog{width:min(560px,calc(100vw - 28px));max-height:min(720px,calc(100vh - 28px));padding:0;border:1px solid rgba(73,59,52,.18);border-radius:20px;background:#f8f2ec;color:#201d1b;box-shadow:0 28px 90px rgba(28,17,13,.34);overflow:auto}
      #guestCheckDialog::backdrop,#studioLogsDialog::backdrop{background:rgba(24,17,15,.54);backdrop-filter:blur(8px)}
      #guestCheckDialog .visitor-dialog-head,#studioLogsDialog .visitor-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:20px 22px 13px;border-bottom:1px solid rgba(73,59,52,.12)}
      #guestCheckDialog .visitor-dialog-head h2,#studioLogsDialog .visitor-dialog-head h2{margin:0;font:700 24px/1 Georgia,"Times New Roman",serif}
      #guestCheckDialog .visitor-dialog-head p,#studioLogsDialog .visitor-dialog-head p{margin:6px 0 0;font:12px/1.45 Inter,ui-sans-serif,system-ui,sans-serif;color:#766e68}
      #guestCheckDialog .visitor-dialog-close,#studioLogsDialog .visitor-dialog-close{width:31px;height:31px;padding:0;display:grid;place-items:center;font-size:18px}
      #guestCheckDialog .visitor-dialog-tabs{display:flex;gap:6px;padding:12px 22px 0}
      #guestCheckDialog .visitor-dialog-tabs button[aria-selected="true"]{background:rgb(var(--aura-rgb,216,95,109));border-color:transparent;color:var(--aura-button-ink,#fff)}
      #guestCheckDialog .visitor-dialog-pane{padding:15px 22px 22px}
      #guestCheckDialog .visitor-dialog-pane[hidden]{display:none}
      #guestCheckDialog label{display:grid;gap:5px;margin-bottom:10px;font:750 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #guestCheckDialog input,#guestCheckDialog textarea{box-sizing:border-box;width:100%;border:1px solid rgba(73,59,52,.18);border-radius:10px;background:rgba(255,255,255,.72);color:inherit;padding:10px 11px;font:12px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;resize:vertical}
      #guestCheckDialog .visitor-dialog-primary{background:#1d1b1a;color:#fff;border-color:#1d1b1a;padding:9px 14px}
      #guestCheckDialog .visitor-form-note,#guestCheckDialog .visitor-form-status{margin:8px 0 0;font:10px/1.45 Inter,ui-sans-serif,system-ui,sans-serif;color:#766e68}
      #guestCheckDialog .visitor-own-profile-state{margin:0 0 13px;padding:11px 12px;border:1px solid rgba(var(--aura-rgb,216,95,109),.22);border-radius:11px;background:rgba(var(--aura-rgb,216,95,109),.07);font:11px/1.45 Inter,ui-sans-serif,system-ui,sans-serif;color:#615852}
      #guestCheckDialog .visitor-own-profile-state[hidden]{display:none}
      #guestCheckDialog .visitor-note-list{display:grid;gap:7px;margin-top:13px}
      #guestCheckDialog .visitor-note-item{padding:10px 11px;border:1px solid rgba(73,59,52,.11);border-radius:10px;background:rgba(255,255,255,.46);font:13px/1.4 Georgia,"Times New Roman",serif}
      #guestCheckDialog .visitor-note-item small{display:block;margin-top:4px;font:9px/1.3 Inter,ui-sans-serif,system-ui,sans-serif;color:#837a73}
      #guestCheckDialog .encryption-readiness{display:grid;grid-template-columns:30px 1fr;gap:8px;align-items:center;margin:0 0 12px;padding:9px 10px;border:1px solid rgba(var(--aura-rgb,216,95,109),.25);border-radius:11px;background:rgba(var(--aura-rgb,216,95,109),.07)}
      #guestCheckDialog .encryption-readiness svg{width:25px;height:25px;color:rgb(var(--aura-rgb,216,95,109))}
      #guestCheckDialog .encryption-readiness strong,#guestCheckDialog .encryption-readiness span{display:block}
      #guestCheckDialog .encryption-readiness strong{font:700 10px/1.2 Inter,ui-sans-serif,system-ui,sans-serif}
      #guestCheckDialog .encryption-readiness span{margin-top:2px;font:9px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;color:#766e68}
      #guestCheckDialog .guest-gift-label{margin:2px 0 7px;font:750 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #guestCheckDialog .guest-gift-picker{display:grid;grid-template-columns:repeat(8,minmax(38px,1fr));gap:6px;margin-bottom:13px}
      #guestCheckDialog .guest-gift-picker label{display:block;margin:0;letter-spacing:0;text-transform:none}
      #guestCheckDialog .guest-gift-picker input{position:absolute;opacity:0;pointer-events:none}
      #guestCheckDialog .guest-gift-picker span{display:grid;place-items:center;min-height:38px;border:1px solid rgba(73,59,52,.14);border-radius:10px;background:rgba(255,255,255,.58);font-size:20px;cursor:pointer}
      #guestCheckDialog .guest-gift-picker input:checked+span{border-color:rgb(var(--aura-rgb,216,95,109));box-shadow:0 0 0 2px rgba(var(--aura-rgb,216,95,109),.16)}
      #guestCheckDialog .guest-check-entry-form{display:grid;gap:11px}
      #guestCheckDialog .guest-check-form-row{display:grid;grid-template-columns:minmax(0,1fr) 78px 62px;border-top:2px solid rgba(78,137,176,.68);border-bottom:2px solid rgba(78,137,176,.68);background:#fffaf0;color:#2d2824}
      #guestCheckDialog .guest-check-form-main{display:grid;grid-template-rows:1fr 1fr;min-width:0}
      #guestCheckDialog .guest-check-form-row label,#guestCheckDialog .guest-check-form-date{display:grid;align-content:start;gap:3px;min-width:0;margin:0;padding:8px 10px;font:800 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #guestCheckDialog .guest-check-form-main label+label{border-top:1px solid rgba(78,137,176,.42)}
      #guestCheckDialog .guest-check-form-date,#guestCheckDialog .guest-check-form-gift{border-left:2px solid rgba(126,73,145,.76);text-align:center}
      #guestCheckDialog .guest-check-form-date{place-items:start center;color:#714776}
      #guestCheckDialog .guest-check-form-date time{margin-top:10px;font-size:10px;letter-spacing:0}
      #guestCheckDialog .guest-check-form-row input,#guestCheckDialog .guest-check-form-row select{min-width:0;width:100%;margin:0;padding:3px 0;border:0!important;border-radius:0!important;outline:0;background:transparent!important;color:#2d2824!important;font:700 13px/1.3 "Comic Sans MS","Arial Rounded MT Bold",system-ui,sans-serif;text-transform:none;letter-spacing:0;resize:none}
      #guestCheckDialog .guest-check-form-row input:focus{box-shadow:inset 0 -2px 0 rgb(var(--aura-rgb,216,95,109))}
      #guestCheckDialog .guest-check-form-row select{margin-top:7px;text-align:center;font-size:21px;cursor:pointer}
      #guestCheckDialog .guest-check-entry-form .visitor-dialog-primary{justify-self:start}
      #studioLogsDialog .studio-log-list{display:grid;gap:8px;padding:15px 22px 22px}
      #studioLogsDialog .studio-log-item{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:10px;align-items:start;padding:11px 12px;border:1px solid rgba(73,59,52,.12);border-radius:12px;background:rgba(255,255,255,.48)}
      #studioLogsDialog .studio-log-dot{width:9px;height:9px;margin-top:3px;border-radius:50%;background:rgb(var(--aura-rgb,216,95,109))}
      #studioLogsDialog .studio-log-item.is-private .studio-log-dot{background:#8d837c}
      #studioLogsDialog .studio-log-item strong,#studioLogsDialog .studio-log-item span{display:block}
      #studioLogsDialog .studio-log-item strong{font:700 12px/1.25 Inter,ui-sans-serif,system-ui,sans-serif}
      #studioLogsDialog .studio-log-item span{margin-top:3px;font:10px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;color:#766e68}
      #studioLogsDialog .studio-log-item time{font:9px/1.2 Inter,ui-sans-serif,system-ui,sans-serif;color:#8a817a;white-space:nowrap}
      #studioLogsDialog .studio-log-empty{padding:24px 22px 28px;color:#766e68;font:12px/1.5 Inter,ui-sans-serif,system-ui,sans-serif;text-align:center}
      #studioLogsDialog .studio-mail-tabs{display:flex;gap:6px;padding:12px 22px 0}
      #studioLogsDialog .studio-mail-tabs button{border:1px solid rgba(73,59,52,.14);border-radius:999px;background:rgba(255,255,255,.45);color:inherit;padding:7px 11px;font:700 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer}
      #studioLogsDialog .studio-mail-tabs button[aria-selected="true"]{border-color:transparent;background:rgb(var(--aura-rgb,216,95,109));color:var(--aura-button-ink,#fff)}
      #studioLogsDialog .studio-mail-pane[hidden]{display:none}
      #studioLogsDialog .studio-message-pane{padding:16px 22px 22px}
      #studioLogsDialog .studio-message-pane label{display:grid;gap:5px;margin-bottom:11px;font:750 9px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #studioLogsDialog .studio-message-pane input,#studioLogsDialog .studio-message-pane textarea{box-sizing:border-box;width:100%;padding:10px 11px;border:1px solid rgba(73,59,52,.18);border-radius:10px;background:rgba(255,255,255,.72);color:inherit;font:12px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;text-transform:none;letter-spacing:0;resize:vertical}
      #studioLogsDialog .studio-message-pane button{border:0;border-radius:999px;background:#1d1b1a;color:#fff;padding:9px 14px;font:700 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer}
      #studioLogsDialog .studio-message-status{min-height:14px;margin:8px 0 0;color:#766e68;font:10px/1.4 Inter,ui-sans-serif,system-ui,sans-serif}

      #studioApp .sidebar-theme-btn .biglwa-theme-icon{display:none!important}
      #studioApp .sidebar-theme-btn img{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;filter:brightness(0)!important;mix-blend-mode:normal!important}
      #studioApp #studioNotificationsBtn .visitor-mail-icon{width:20px;height:20px;display:block}
      #studioApp #studioSignOut .studio-logout-icon{display:block;width:22px;height:22px;object-fit:contain}
      #studioApp #studioSignOut,#studioApp #studioNotificationsBtn{display:grid;place-items:center;width:30px;height:30px;padding:0}
      #studioApp #studioNotificationsBtn .notif-dot[hidden]{display:none!important}
      #studioApp .profile-card.profile-is-editing{display:grid!important;grid-template-columns:minmax(150px,184px) minmax(0,1fr)!important;width:100%!important;min-height:540px!important;max-height:none!important;padding:0!important;overflow:hidden!important}
      #studioApp .profile-card.profile-is-editing .profile-identity-rail{grid-column:1!important;grid-row:1!important;align-self:stretch!important;padding:22px 18px!important;border-right:1px solid rgba(62,50,45,.12)!important;background:rgba(var(--aura-rgb,216,95,109),.05)!important}
      #studioApp .profile-card:not(.profile-is-editing) #wallpaperPanel{display:none!important}
      #studioApp .profile-card.profile-is-editing #wallpaperPanel.profile-inline-editor{position:static!important;inset:auto!important;grid-column:2!important;grid-row:1!important;display:block!important;visibility:visible!important;opacity:1!important;align-self:stretch!important;width:auto!important;min-width:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:22px 26px 24px!important;overflow:visible!important;transform:none!important;pointer-events:auto!important;border:0!important;border-radius:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;z-index:auto!important}
      #studioApp .profile-card.profile-is-editing #wallpaperPanel .panel-title{position:static!important;margin:0 0 12px!important;padding:0 0 12px!important;border-bottom:1px solid rgba(73,59,52,.12)!important;background:none!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-tabs{display:flex!important;flex-wrap:wrap!important;gap:7px!important;margin-bottom:16px!important;padding-bottom:12px!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-tabs button{min-height:32px!important;padding:8px 12px!important;font-size:10px!important}
      #studioApp .profile-card.profile-is-editing #wallpaperPanel .customize-section h3{font-size:17px!important}
      #studioApp .profile-card.profile-is-editing #wallpaperPanel .customize-section p{font-size:12px!important;line-height:1.45!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-grid label{font-size:11px!important;line-height:1.35!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-grid input,#studioApp .profile-card.profile-is-editing .profile-editor-grid textarea,#studioApp .profile-card.profile-is-editing select{font-size:12px!important;line-height:1.35!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-actions{position:static!important;display:grid!important;grid-template-columns:minmax(0,1fr) auto auto!important;align-items:center!important;gap:8px!important;margin:0 0 18px!important;padding:0 0 15px!important;border-top:0!important;border-bottom:1px solid rgba(73,59,52,.12)!important;background:none!important;background-image:none!important;visibility:visible!important;opacity:1!important}
      #studioApp .profile-card.profile-is-editing .profile-editor-actions button{display:inline-flex!important;visibility:visible!important;opacity:1!important;align-items:center!important;justify-content:center!important;width:auto!important;min-width:104px!important;min-height:36px!important;margin:0!important;padding:10px 14px!important}
      #studioApp .profile-card.profile-is-editing #saveProfileBtn{background:rgb(var(--aura-rgb,216,95,109))!important;color:var(--aura-button-ink,#fff)!important;border:0!important}
      #studioApp .profile-card.profile-is-editing #cancelProfileBtn{background:rgba(255,255,255,.48)!important;color:var(--widget-ink,#272321)!important;border:1px solid rgba(73,59,52,.16)!important}
      body.night-mode #studioApp .profile-card.profile-is-editing #cancelProfileBtn{background:#302c2a!important;border-color:#514a45!important;color:#eee7e0!important}
      #studioApp .profile-update-privacy{display:flex!important;align-items:flex-start!important;gap:8px!important;width:auto!important;min-width:0!important;margin:0!important;font:600 10px/1.35 Inter,ui-sans-serif,system-ui,sans-serif!important;color:var(--widget-muted,#6f6862)!important}
      #studioApp .profile-update-privacy input{width:15px!important;height:15px!important;margin:0!important;accent-color:rgb(var(--aura-rgb,216,95,109))!important}
      #studioApp .hero-action-bar a[href="#home"]>.studio-teepee-icon,#studioApp .hero-action-bar a[href="#home"]>.hero-shortcut-icon>.biglwa-nav-tipi{display:block;width:22px;height:22px;margin:0 auto 2px;object-fit:contain}
      #studioApp .studio-symbol-mark{display:grid;place-items:center;overflow:hidden;flex:0 0 auto}
      #studioApp .studio-symbol-source{display:block;width:100%;height:100%;overflow:visible;filter:none}\n      #studioApp .studio-symbol-image{display:block;width:100%;height:100%;object-fit:contain;filter:none}
      #studioApp[data-widget-ink-tone="light"] .studio-symbol-source,#studioApp[data-widget-ink-tone="light"] .studio-symbol-image{filter:invert(1)}
      #studioApp .sidebar .studio-symbol-source,#studioApp .sidebar .studio-symbol-image{filter:none}
      body.night-mode #studioApp .sidebar .studio-symbol-source,body.night-mode #studioApp .sidebar .studio-symbol-image{filter:invert(1)}
      #studioApp .hero-action-bar .studio-feed-symbol{width:29px;height:21px;margin:0 auto 2px}
      #studioApp .hero-action-bar .studio-diary-symbol{width:23px;height:23px;margin:0 auto 2px}
      #studioApp .sidebar .nav-item>.studio-quick-notes-symbol{width:22px!important;height:22px!important}
      #studioApp #feed .card-icon.studio-image-icon,#studioApp #diary .card-icon.studio-image-icon,#studioApp #learn .card-icon.studio-image-icon,#studioApp #notes .card-icon.studio-image-icon{display:inline-grid!important;place-items:center;width:30px;height:27px;font-size:0!important;overflow:visible}
      #studioApp #feed .studio-feed-symbol{width:32px;height:24px}
      #studioApp #diary .studio-diary-symbol{width:27px;height:27px}
      #studioApp #learn .studio-check-symbol{width:29px;height:27px}
      #studioApp #notes .studio-quick-notes-symbol{width:27px;height:27px}
      #studioApp #projects .card-icon.studio-hanger-mark{display:inline-grid!important;width:26px;height:26px;place-items:center;font-size:0!important}
      #studioApp #projects .card-icon.studio-projects-mark{display:inline-grid!important;width:26px;height:26px;place-items:center;font-size:0!important}
      #studioApp #projects .studio-projects-symbol{display:inline-grid;width:26px;height:26px;place-items:center}
      #studioApp #closet .studio-hanger-symbol{display:inline-grid;width:25px;height:25px;place-items:center}
      #studioApp #closet .card-icon .studio-hanger-icon{display:block;width:25px;height:25px}
      #studioApp #archive .card-icon.archive-horizontal-mark{font-family:Georgia,"Times New Roman",serif;font-size:24px;line-height:1}
      #studioApp #games .card-icon.games-chess-only-mark{display:inline-grid!important;width:26px;height:26px;place-items:center;font-size:0!important}
      #studioApp #games .games-chess-mark{font:22px/1 Georgia,"Times New Roman",serif}
      #studioApp #games .quiz>.games-block-mark{display:block;width:82%;height:auto;max-height:120px;margin:0 auto 12px;border-radius:7px;object-fit:contain;object-position:center;box-shadow:0 2px 5px rgba(31,24,21,.14);mix-blend-mode:multiply}
      #studioApp #games .games-preview-picker,#studioApp #games .games-external-preview{display:none!important}
      #studioApp #games .games-block-mark{border:0!important;outline:0!important;box-shadow:none!important}
      #studioApp #games .games-preview-picker{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;margin:0 0 10px;padding:8px 9px;border:1px solid rgba(70,58,52,.14);border-radius:9px;background:rgba(255,255,255,.36)}
      #studioApp #games .games-preview-picker label{display:grid;gap:4px;min-width:0;font:700 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
      #studioApp #games .games-preview-picker select{width:100%;min-width:0;border:1px solid rgba(70,58,52,.16);border-radius:7px;background:rgba(255,255,255,.62);color:inherit;padding:6px 8px;font:11px/1.2 Inter,ui-sans-serif,system-ui,sans-serif}
      #studioApp #games .games-preview-library-note{max-width:116px;font:8px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b);text-align:right}
      #studioApp #games .games-external-preview{margin:0 0 8px;padding:18px 16px;border:1px solid rgba(var(--aura-rgb,216,95,109),.2);border-radius:10px;background:color-mix(in srgb,var(--widget-bg,rgba(250,247,241,.84)) 72%,transparent);text-align:center}
      #studioApp #games .games-external-preview[hidden],#studioApp #games .games-block-mark[hidden]{display:none!important}
      #studioApp #games .games-preview-kicker{display:block;margin-bottom:7px;font:750 8px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:.12em;color:var(--widget-muted,#77716b)}
      #studioApp #games .games-external-preview h3{margin:0;font:700 22px/1.05 Georgia,"Times New Roman",serif;color:var(--widget-ink,#171717)}
      #studioApp #games .games-external-preview p{margin:7px auto 12px;max-width:300px;font:11px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      #studioApp #games .games-external-preview a{display:inline-block;padding:7px 11px;border-radius:999px;background:rgb(var(--aura-rgb,216,95,109));color:var(--aura-button-ink,#fff);font:700 10px/1 Inter,ui-sans-serif,system-ui,sans-serif;text-decoration:none}
      #studioApp #games .games-preview-coming-soon{display:inline-block;font:10px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;color:var(--widget-muted,#77716b)}
      @media(max-width:560px){#studioApp #games .games-preview-picker{grid-template-columns:1fr}#studioApp #games .games-preview-library-note{max-width:none;text-align:left}}

      body.night-mode #studioApp #games .games-block-mark{mix-blend-mode:normal;filter:contrast(1.08)}

      body.night-mode #studioApp{color:var(--widget-ink,#f5eee7)!important}
      body.night-mode #studioApp .profile-card,body.night-mode #studioApp .music-card,body.night-mode #studioApp .aura-card,body.night-mode #studioApp .guest-check-card,body.night-mode #studioApp .mobile-dock.hero-action-bar,body.night-mode #studioApp .masonry .card:not(.manifesto-card){background:var(--widget-bg,rgba(250,247,241,.84))!important;border-color:rgba(var(--aura-rgb,216,95,109),.18)!important;color:var(--widget-ink,#171717)!important;box-shadow:0 18px 45px rgba(0,0,0,.25)!important}
      body.night-mode #studioApp .profile-card .profile-identity-rail{background:color-mix(in srgb,var(--widget-ink,#171717) 4%,transparent)!important;border-color:rgba(var(--aura-rgb,216,95,109),.14)!important}
      body.night-mode #studioApp .profile-card .profile-name-line h1,body.night-mode #studioApp .profile-card .bio,body.night-mode #studioApp .profile-card .stats b,body.night-mode #studioApp .card-kicker{color:var(--widget-ink,#171717)!important}
      #studioApp .profile-card #wallpaperPanel{background:transparent!important;color:var(--widget-ink,#171717)!important}
      #studioApp .profile-card #wallpaperPanel .panel-title{background-image:linear-gradient(to bottom,var(--widget-bg,rgba(250,247,241,.84)) 72%,transparent)!important;color:var(--widget-ink,#171717)!important}
      #studioApp .profile-editor-actions{background-image:linear-gradient(to top,var(--widget-bg,rgba(250,247,241,.84)) 76%,transparent)!important;color:var(--widget-ink,#171717)!important}
      body.night-mode #studioApp #wallpaperPanel input,body.night-mode #studioApp #wallpaperPanel textarea,body.night-mode #studioApp #wallpaperPanel select,body.night-mode #studioApp .music-meta-editor input{background:#292625!important;border-color:#514b47!important;color:#f5eee7!important;color-scheme:dark}
      body.night-mode #studioApp .profile-editor-tabs button,body.night-mode #studioApp .music-file-actions button,body.night-mode #studioApp .visitor-log-actions button{background:rgba(255,255,255,.07)!important;border-color:rgba(255,255,255,.13)!important;color:#eee6df!important}
      body.night-mode #studioApp .widget-drag-handle{background:rgba(55,47,43,.10)!important;border-color:rgba(82,72,64,.14)!important;color:#5f5852!important}
      body.night-mode #studioApp .music-card.stereo-music-widget>.widget-drag-handle{background:rgba(255,255,255,.08)!important;border-color:transparent!important;color:#aeb4ad!important}
      body.night-mode #studioApp .visitor-log-actions button:first-child{background:rgb(var(--aura-rgb,216,95,109))!important;color:var(--aura-button-ink,#fff)!important}
      body.night-mode #guestCheckDialog,body.night-mode #studioLogsDialog{background:#252220;color:#f5eee7;border-color:rgba(255,255,255,.13);color-scheme:dark}
      body.night-mode #guestCheckDialog .visitor-dialog-head,body.night-mode #guestCheckDialog .visitor-note-item,body.night-mode #studioLogsDialog .visitor-dialog-head,body.night-mode #studioLogsDialog .studio-log-item{border-color:rgba(255,255,255,.1)}
      body.night-mode #guestCheckDialog input,body.night-mode #guestCheckDialog textarea{background:#302c2a;border-color:#514a45;color:#f5eee7}
      body.night-mode #guestCheckDialog .visitor-dialog-head p,body.night-mode #guestCheckDialog .visitor-form-note,body.night-mode #guestCheckDialog .visitor-form-status,body.night-mode #guestCheckDialog .encryption-readiness span,body.night-mode #guestCheckDialog .visitor-note-item small,body.night-mode #studioLogsDialog .visitor-dialog-head p,body.night-mode #studioLogsDialog .studio-log-item span,body.night-mode #studioLogsDialog .studio-log-item time{color:#bbb1a9}
      body.night-mode #guestCheckDialog .visitor-own-profile-state{color:#d8cec6}
      body.night-mode #guestCheckDialog .visitor-note-item,body.night-mode #studioLogsDialog .studio-log-item{background:rgba(255,255,255,.04)}

      /* Compact the profile banner and top widget rail without changing their content. */
      #studioApp:not(.profile-editor-wallpaper) .hero>.profile-card:not(.profile-is-editing){height:286px!important;min-height:286px!important;max-height:286px!important;grid-template-columns:150px minmax(0,1fr)!important;gap:16px!important;padding:12px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-identity-rail{gap:7px!important;padding:8px 12px!important;justify-content:center!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-avatar{left:5px!important;width:124px!important;height:124px!important;border-radius:16px!important;font-size:56px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) #editProfileBtn{width:110px!important;max-width:110px!important;min-height:30px!important;padding:7px 10px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-rail-location{width:118px!important;font-size:10px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-identity-rail>.weekly-mood-card{width:118px!important;min-height:52px!important;margin-top:0!important;padding:8px 9px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-copy{padding:30px 22px 60px 0!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .profile-name-line h1{font-size:28px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .bio{font-size:14px!important;line-height:1.3!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .meta-row{margin-bottom:9px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .stats{padding-top:8px!important}
      #studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .real-rank{left:166px!important;right:24px!important;bottom:13px!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.music-card,#studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card,#studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.guest-check-card{height:184px!important;min-height:184px!important;max-height:184px!important;overflow:hidden!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.music-card,#studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card{padding:14px 16px!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card{display:grid!important;grid-template-columns:96px minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;column-gap:14px!important;align-items:center!important;align-content:center!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card .card-kicker{grid-column:1/-1!important;margin:0 0 2px!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card.widget-is-minimized,#studioApp .hero-widget-rail>.guest-check-card.widget-is-minimized{display:none!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card .aura-orb{width:84px!important;height:84px!important;margin:0!important;grid-row:2!important;grid-column:1!important}
      #studioApp:not(.profile-editor-wallpaper) .hero-widget-rail>.aura-card p{font-size:15px!important;line-height:1.12!important;margin:0!important;grid-row:2!important;grid-column:2!important;align-self:center!important}
      #studioApp:not(.profile-editor-wallpaper) .guest-check-sheet{min-height:184px!important;padding:34px 12px 8px!important}
      #studioApp:not(.profile-editor-wallpaper) .guest-check-lines{height:112px!important}

      /* Mood style changes preview directly on the existing card beneath the profile picture. */
      #studioApp .weekly-mood-card[data-mood-style="qwiky-note"]::after{content:"";position:absolute;right:0;bottom:0;width:15px;height:15px;background:linear-gradient(135deg,rgba(255,255,255,.1) 0 49%,#c6a944 50% 100%);clip-path:polygon(100% 0,100% 100%,0 100%)}

      /* Sidebar and account actions stay legible in both appearance modes. */
      #studioApp .profile-card .real-rank strong,body.night-mode #studioApp .profile-card .real-rank strong{color:#211e1c!important;-webkit-text-fill-color:#211e1c!important;text-shadow:none!important}
      #studioApp .profile-card .real-rank strong{font-size:21px!important;line-height:1.05!important;letter-spacing:.01em!important}
      #studioApp #studioSignOut .studio-logout-icon{filter:brightness(0)!important}
      body.night-mode #studioApp #studioSignOut .studio-logout-icon{filter:brightness(0) invert(1)!important}
      body.night-mode #studioApp .sidebar,body.night-mode #studioApp .sidebar button,body.night-mode #studioApp .sidebar a{color:#f4eee8!important}
      body.night-mode #studioApp .sidebar .sidebar-route-icon>img,body.night-mode #studioApp .sidebar .sidebar-route-icon img,body.night-mode #studioApp .sidebar .studio-symbol-image,body.night-mode #studioApp .sidebar .studio-symbol-source,body.night-mode #studioApp .sidebar-theme-btn img{filter:brightness(0) invert(1)!important}
      body.night-mode #studioApp .card h2,body.night-mode #studioApp .card h3{font-family:"CS Bergamot Stitched",Georgia,"Times New Roman",serif!important;font-synthesis:none!important;text-shadow:none!important}
      body.night-mode #studioLogsDialog .studio-mail-tabs button{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.13)}
      body.night-mode #studioLogsDialog .studio-mail-tabs button[aria-selected="true"]{background:rgb(var(--aura-rgb,216,95,109))}
      body.night-mode #studioLogsDialog .studio-message-pane input,body.night-mode #studioLogsDialog .studio-message-pane textarea{background:#302c2a;border-color:#514a45;color:#f5eee7}

      @media(max-width:1020px){#studioApp .hero{grid-template-columns:minmax(0,1fr) 284px!important;padding-left:16px!important;padding-right:16px!important}}
      @media(max-width:900px){#studioApp .hero{grid-template-columns:1fr!important;grid-template-rows:auto auto auto!important;padding:62px 12px 34px!important}#studioApp .hero>.profile-card{grid-column:1!important;grid-row:1!important}#studioApp .hero-widget-rail{grid-column:1!important;grid-row:2!important;grid-template-columns:repeat(3,minmax(0,1fr))!important}#studioApp .hero>.hero-action-bar{grid-column:1!important;grid-row:3!important}#studioApp .hero-widget-rail>.music-card,#studioApp .hero-widget-rail>.aura-card,#studioApp .hero-widget-rail>.guest-check-card{min-height:132px!important}}
      @media(max-width:700px){#studioApp .hero-widget-rail{grid-template-columns:1fr!important}#studioApp .hero-widget-rail>.music-card,#studioApp .hero-widget-rail>.aura-card,#studioApp .hero-widget-rail>.guest-check-card{height:auto!important;min-height:150px!important;max-height:none!important}#studioApp:not(.profile-editor-wallpaper) .hero>.profile-card:not(.profile-is-editing){height:auto!important;min-height:286px!important;max-height:none!important;grid-template-columns:120px minmax(0,1fr)!important}#studioApp:not(.profile-editor-wallpaper) .profile-card:not(.profile-is-editing) .real-rank{left:18px!important;right:18px!important}#studioApp .profile-card.profile-is-editing{grid-template-columns:1fr!important;min-height:0!important;overflow:hidden!important}#studioApp .profile-card.profile-is-editing .profile-identity-rail{grid-column:1!important;grid-row:1!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;gap:9px!important;padding:14px!important;border-right:0!important;border-bottom:1px solid rgba(62,50,45,.12)!important}#studioApp .profile-card.profile-is-editing #wallpaperPanel.profile-inline-editor{grid-column:1!important;grid-row:2!important;padding:18px 16px 22px!important}#studioApp .profile-card.profile-is-editing .profile-editor-actions{grid-template-columns:1fr 1fr!important}#studioApp .profile-card.profile-is-editing .profile-update-privacy{grid-column:1/-1!important}#studioApp .profile-card.profile-is-editing .profile-editor-actions button{width:100%!important;min-width:0!important}#guestCheckDialog .guest-gift-picker{grid-template-columns:repeat(5,minmax(38px,1fr))}}
      @media(min-width:901px){#studioApp .hero.biglwa-hero-2w{grid-template-columns:minmax(0,1fr) 278px!important;column-gap:18px!important;align-items:start!important;min-height:440px!important}#studioApp .hero.biglwa-hero-2w>.profile-card:not(.profile-is-editing){grid-column:1!important;grid-row:1!important;width:100%!important;align-self:stretch!important;height:auto!important;min-height:286px!important;max-height:none!important}#studioApp .hero.biglwa-hero-2w>.hero-action-bar{grid-column:1/-1!important;grid-row:2!important}#studioApp .hero.biglwa-hero-2w .hero-widget-rail{grid-column:2!important;grid-row:1!important;grid-template-columns:minmax(0,1fr)!important;grid-auto-rows:min-content!important;align-content:start!important;gap:12px!important;width:278px!important}#studioApp .hero.biglwa-hero-2w .hero-widget-rail>.music-card,#studioApp .hero.biglwa-hero-2w .hero-widget-rail>.aura-card,#studioApp .hero.biglwa-hero-2w .hero-widget-rail>.guest-check-card{width:auto!important;min-width:0!important}}
      @media(min-width:901px){#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w{grid-template-columns:minmax(0,1fr) 278px!important;column-gap:18px!important;align-items:start!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .hero-widget-rail{grid-column:2!important;grid-row:1!important;grid-template-columns:minmax(0,1fr)!important;align-content:start!important;gap:0!important;width:278px!important;align-self:center!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w>.hero-action-bar{grid-column:1/-1!important;grid-row:2!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .profile-card:not(.profile-is-editing){height:auto!important;min-height:224px!important;max-height:none!important;row-gap:0!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .profile-card:not(.profile-is-editing) .profile-avatar{width:106px!important;height:106px!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .profile-card:not(.profile-is-editing) .profile-copy{padding:24px 24px 16px 0!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .profile-card:not(.profile-is-editing) .real-rank{position:static!important;left:auto!important;right:auto!important;bottom:auto!important;max-width:none!important;margin:12px 0 0!important;padding:9px 0 0!important;row-gap:3px!important;border-top:1px solid rgba(62,50,45,.10)!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .profile-card:not(.profile-is-editing) .real-rank-explanation{margin-top:1px!important}}
      @media(max-width:900px) and (min-width:561px){#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w{grid-template-columns:minmax(0,1fr) 210px!important;grid-template-rows:auto auto!important;column-gap:14px!important;align-items:start!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .hero-widget-rail{grid-column:2!important;grid-row:1!important;grid-template-columns:minmax(0,1fr)!important;align-content:start!important;gap:0!important;width:100%!important;align-self:center!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .hero-widget-rail>.music-card,#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .hero-widget-rail>.aura-card{grid-row:auto!important;width:100%!important;height:112px!important;min-height:112px!important;max-height:112px!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w .hero-widget-rail>.guest-check-card{grid-row:auto!important;width:100%!important;min-height:216px!important}#studioApp:not(.profile-editor-wallpaper) .hero.biglwa-hero-1w>.hero-action-bar{grid-column:1/-1!important;grid-row:2!important}}
      @media(prefers-reduced-motion:reduce){#studioApp .widget-dragging-active{transform:none!important}}
    `;
  }

  function openDatabase(){
    return new Promise((resolve,reject)=>{
      if(!('indexedDB'in window)){reject(new Error('Browser storage is unavailable.'));return}
      const request=indexedDB.open(MEDIA_DB,1);
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(MEDIA_STORE))request.result.createObjectStore(MEDIA_STORE,{keyPath:'id'})};
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Could not open media storage.'));
    });
  }

  async function dbGet(id){
    const db=await openDatabase();
    try{return await new Promise((resolve,reject)=>{const request=db.transaction(MEDIA_STORE,'readonly').objectStore(MEDIA_STORE).get(id);request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error)})}
    finally{db.close()}
  }

  async function dbPut(record){
    const db=await openDatabase();
    try{await new Promise((resolve,reject)=>{const tx=db.transaction(MEDIA_STORE,'readwrite');tx.objectStore(MEDIA_STORE).put(record);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('The save was interrupted.'))})}
    finally{db.close()}
  }

  function viewingOwnProfile(){
    const app=$('#studioApp');
    if(!app)return true;
    const relationship=(app.dataset.profileRelationship||document.body.dataset.profileRelationship||'').toLowerCase();
    if(['visitor','other','guest'].includes(relationship))return false;
    if(['self','owner','own'].includes(relationship))return true;
    const ownerId=app.dataset.profileOwnerUid||app.dataset.profileOwnerId||document.body.dataset.profileOwnerUid||document.body.dataset.profileOwnerId||'';
    const viewerId=app.dataset.viewerUid||app.dataset.viewerId||document.body.dataset.viewerUid||document.body.dataset.viewerId||'';
    if(ownerId&&viewerId)return ownerId===viewerId;
    /* The current Studio route is the signed-in member's own profile. Default to self
       until a public profile explicitly supplies a relationship or both user ids. */
    return true;
  }

  function syncGuestPermissions(card=$('#guestCheckWidget')){
    const own=viewingOwnProfile();
    if(card){
      card.dataset.profileRelationship=own?'self':'visitor';
      const publicAction=$('.visitor-log-actions [data-open-guest="check"]',card);
      if(publicAction){
        publicAction.textContent=own?'View check-ins':'Say you wuz here';
        publicAction.setAttribute('aria-label',own?'View Guest Check entries on your profile':'Leave a Guest Check entry on this profile');
      }
    }
    const dialog=$('#guestCheckDialog');
    if(!dialog)return own;
    const publicTab=$('[data-visitor-tab="public"]',dialog),form=$('#visitorPublicForm',dialog),ownState=$('#visitorOwnProfileState',dialog);
    if(publicTab)publicTab.textContent=own?'Public notes':'Public note';
    if(form)form.hidden=own;
    if(ownState)ownState.hidden=!own;
    dialog.dataset.profileRelationship=own?'self':'visitor';
    return own;
  }

  function ensureGuestCheck(){
    const app=$('#studioApp'),hero=$('.hero',app);if(!app||!hero)return null;
    let card=$('#guestCheckWidget',app);
    if(!card){
      card=document.createElement('section');
      card.id='guestCheckWidget';card.className='guest-check-card glass small-card customizable-widget';
      card.dataset.widgetId='guest-check';card.dataset.widgetLabel='Guest Check';card.dataset.widgetRoute='guest-check';
    }
    if(card.dataset.guestGridLayout!=='4'){
      card.dataset.guestGridLayout='4';
      card.innerHTML='<div class="guest-check-sheet" data-open-guest="check" role="button" tabindex="0" aria-label="Open Guest Check"><div class="guest-check-receipt-title" aria-hidden="true">Guest Check</div><div class="guest-check-receipt-meta" aria-hidden="true">BIG LWA · VISITOR COPY</div><div class="guest-check-sheet-head" aria-hidden="true"><span>who wuz here? · note</span><span>date</span><span>emoji</span></div><div class="guest-check-lines" aria-label="Recent Guest Check signatures"><div class="guest-check-lines-track"></div></div></div>';
    }
    $(':scope > .card-kicker',card)?.remove();
    $('[data-open-guest="direct"]',card)?.remove();
    $('.mailbox-mark',card)?.remove();
    syncGuestPermissions(card);
    updateGuestCount(card);
    return card;
  }

  function ensureHeroRail(){
    const app=$('#studioApp'),hero=$('.hero',app);if(!app||!hero)return;
    let rail=$('#heroWidgetRail',hero);
    if(!rail){rail=document.createElement('aside');rail.id='heroWidgetRail';rail.className='hero-widget-rail';rail.setAttribute('aria-label','Studio profile widgets');const profile=$('.profile-card',hero);profile?.insertAdjacentElement('afterend',rail)}
    const guest=ensureGuestCheck();
    const cards=[$('.aura-card',app),$('.music-card',app),guest].filter(Boolean);
    const pair=$('#biglwaAuraAvatarPair',rail);
    // The Aura and Avatar cards share one pair slot; do not pull Aura back out
    // into the rail on reload when the pair was built by Avatar Studio.
    cards.forEach(card=>{
      if(card.classList.contains('aura-card')&&pair){
        if(card.parentNode!==pair)pair.prepend(card);
      }else if(card.parentNode!==rail)rail.appendChild(card);
    });
    restoreOrder(rail);
    const applyHeroLayout=()=>{
      const visible=$$('.aura-card,.music-card,.guest-check-card',rail).filter(card=>getComputedStyle(card).display!=='none').length;
      hero.classList.toggle('biglwa-hero-2w',visible===2);
      hero.classList.toggle('biglwa-hero-1w',visible===1);
    };
    applyHeroLayout();
    if(rail.dataset.biglwaRailWatch==='1')return;
    rail.dataset.biglwaRailWatch='1';
    new MutationObserver(applyHeroLayout).observe(rail,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
  }

  function widgetLabel(widget){return widget.dataset.widgetLabel||$('.card-kicker,h2,h1',widget)?.textContent?.trim()||'widget'}

  function greenControl(widget){
    const id=widget.dataset.widgetId||widget.id||'widget';
    // Legacy label:'Enlarge Aura widget' is now shared by all window lights.
    return {attribute:'data-expand-widget="'+id+'"',label:'Maximize widget'};
  }

  function ensureControls(){
    $$('#studioApp .hero-widget-rail>.customizable-widget,#studioApp .masonry>.card:not(.manifesto-card)').forEach((widget,index)=>{
      if(!widget.dataset.widgetId){
        const canonicalId=widget.classList.contains('music-card')?'music':widget.classList.contains('aura-card')?'aura':widget.classList.contains('guest-check-card')?'guest-check':null;
        widget.dataset.widgetId=canonicalId||widget.id||`studio-widget-${index+1}`;
      }
      if(!widget.dataset.widgetLabel)widget.dataset.widgetLabel=widgetLabel(widget);
      let controls=$(':scope>.widget-window-controls',widget);
      if(!controls){controls=document.createElement('div');controls.className='widget-window-controls';widget.prepend(controls)}
      if(!$('.window-light.green',controls)){const green=greenControl(widget);controls.insertAdjacentHTML('afterbegin',`<button class="window-light green" type="button" ${green.attribute} aria-label="${green.label}" title="${green.label}"></button><button class="window-light yellow" type="button" data-minimize-widget="${widget.dataset.widgetId}" aria-label="Minimize ${widget.dataset.widgetLabel}"></button><button class="window-light red" type="button" data-dock-widget="${widget.dataset.widgetId}" aria-label="Move ${widget.dataset.widgetLabel} to toolbar"></button>`)}
      if(widget.matches('.music-card,.aura-card')){
        const green=$('.window-light.green',controls);
        if(green){
          green.removeAttribute('data-open');
          green.removeAttribute('data-open-widget-settings');
          green.setAttribute('data-expand-widget',widget.dataset.widgetId);
          green.title=green.getAttribute('aria-disabled')==='true'?'Widget already maximized':'Maximize widget';
          green.setAttribute('aria-label',green.title);
        }
      }
      let handle=$('[data-studio-drag-handle]',widget);
      if(!handle){
        handle=document.createElement('button');handle.type='button';handle.className='widget-drag-handle';handle.dataset.studioDragHandle='1';handle.setAttribute('aria-label',`Move ${widget.dataset.widgetLabel}`);handle.title='Drag to reorder';handle.innerHTML='<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="3" cy="3" r="1" fill="currentColor"/><circle cx="9" cy="3" r="1" fill="currentColor"/><circle cx="3" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="9" r="1" fill="currentColor"/></svg>';
      }
      if(handle.parentElement!==widget)widget.prepend(handle);
    });
  }

  function readOrders(){try{return JSON.parse(localStorage.getItem(ORDER_KEY)||'{}')}catch{return{}}}
  function saveOrder(parent){
    if(!parent?.id)return;
    // One authoritative layout writer. The old V2 key never synced to the
    // account and fought with ui-coherence restoring a different saved order.
    if(window.BigLWAStudioLayout?.save){
      window.BigLWAStudioLayout.save();return;
    }
    const order=readOrders();
    order[parent.id]=[...parent.children].filter(child=>child.dataset?.widgetId).map(child=>child.dataset.widgetId);
    try{localStorage.setItem(ORDER_KEY,JSON.stringify(order))}catch{}
  }
  function restoreOrder(parent){
    if(!parent?.id)return;
    // ui-coherence runs before Studio Experience and restores the account's
    // v4 snapshot. Never reapply an unrelated v2 order during a later reload.
    if(window.BigLWAStudioLayout)return;
    const ids=readOrders()[parent.id];if(!Array.isArray(ids))return;
    ids.forEach(id=>{const child=[...parent.children].find(item=>item.dataset?.widgetId===id);if(child)parent.appendChild(child)});
  }

  function bindDragging(){
    const app=$('#studioApp');if(!app||app.dataset.studioDirectDrag==='1')return;app.dataset.studioDirectDrag='1';
    let state=null;
    const clear=()=>{if(!state)return;const {widget,translation,priority}=state;
      if(translation)widget.style.setProperty('translate',translation,priority);else widget.style.removeProperty('translate');
      widget.classList.remove('widget-dragging-active');$$('.widget-drop-target',state.parent).forEach(item=>item.classList.remove('widget-drop-target'));try{state.handle.releasePointerCapture(state.pointerId)}catch{}state=null};
    app.addEventListener('pointerdown',event=>{
      const handle=event.target.closest('[data-studio-drag-handle]');if(!handle)return;
      const widget=handle.closest('[data-widget-id]'),parent=widget?.parentElement;if(!widget||!parent||(!parent.matches('#heroWidgetRail,.masonry')))return;
      if(state||event.button!==0)return;
      event.preventDefault();
      state={handle,widget,parent,pointerId:event.pointerId,x:event.pageX,y:event.pageY,
        translation:widget.style.getPropertyValue('translate'),priority:widget.style.getPropertyPriority('translate')};
      widget.classList.add('widget-dragging-active');
      try{handle.setPointerCapture(event.pointerId)}catch{}
    });
    // Keep rail cards in their original grid slot until release so media and dimensions stay stable.
    const preview=event=>{
      if(!state||event.pointerId!==state.pointerId)return;
      state.widget.style.setProperty('translate', (event.pageX-state.x)+'px '+(event.pageY-state.y)+'px','important');
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-widget-id]');
      state.target?.classList.remove('widget-drop-target');state.target=null;
      if(!target||target===state.widget||target.parentElement!==state.parent)return;
      state.target=target;target.classList.add('widget-drop-target');
      const rect=target.getBoundingClientRect(),horizontal=getComputedStyle(state.parent).gridTemplateColumns.split(' ').length>1;
      state.before=horizontal?event.clientX<rect.left+rect.width/2:event.clientY<rect.top+rect.height/2;
    };
    app.addEventListener('pointermove',preview);
    app.addEventListener('pointerup',event=>{
      if(!state||event.pointerId!==state.pointerId)return;
      preview(event);
      const {widget,target,parent,before}=state;clear();
      if(!target)return;
      const next=before?target:target.nextSibling;
      if(next===widget||next===widget.nextSibling)return;
      if(parent.moveBefore)parent.moveBefore(widget,next);else parent.insertBefore(widget,next);
      saveOrder(parent);
    });
    app.addEventListener('pointercancel',clear);
    window.addEventListener('blur',clear);
    app.addEventListener('keydown',event=>{
      const handle=event.target.closest('[data-studio-drag-handle]');if(event.altKey||!handle||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;
      const widget=handle.closest('[data-widget-id]'),parent=widget?.parentElement;if(!widget||!parent)return;
      const previous=['ArrowUp','ArrowLeft'].includes(event.key),sibling=previous?widget.previousElementSibling:widget.nextElementSibling;if(!sibling?.dataset?.widgetId)return;
      event.preventDefault();parent.insertBefore(widget,previous?sibling:sibling.nextSibling);saveOrder(parent);handle.focus();
    });
  }

  function revokeMusicUrls(){if(musicUrl){URL.revokeObjectURL(musicUrl);musicUrl=''}if(coverUrl){URL.revokeObjectURL(coverUrl);coverUrl=''}}
  function setMusicStatus(message){const status=$('#studioMusicStatus');if(status)status.textContent=message}
  function formatTime(value){if(!Number.isFinite(value)||value<0)return '0:00';const minutes=Math.floor(value/60),seconds=Math.floor(value%60);return `${minutes}:${String(seconds).padStart(2,'0')}`}

  function applyMusicRecord(record){
    window.BigLWALinkedStereo?.stop();
    const audio=$('#studioAudio'),art=$('#studioAlbumArt'),image=$('img',art),title=$('#studioMusicTitle'),artist=$('#studioMusicArtist');if(!audio||!record)return;
    audio.pause();revokeMusicUrls();audio.removeAttribute('src');audio.load();
    if(record.audioBlob){musicUrl=URL.createObjectURL(record.audioBlob);audio.src=musicUrl}
    if(record.coverBlob&&image){coverUrl=URL.createObjectURL(record.coverBlob);image.src=coverUrl;image.hidden=false;art.classList.add('has-cover')}
    else if(image){image.hidden=true;image.removeAttribute('src');art.classList.remove('has-cover')}
    if(title)title.textContent=record.title||record.fileName?.replace(/\.[^.]+$/,'')||'Your track';
    if(artist)artist.textContent=record.artist||'Add artist';
    const titleInput=$('#studioTrackTitle'),artistInput=$('#studioTrackArtist');if(titleInput)titleInput.value=record.title||record.fileName?.replace(/\.[^.]+$/,'')||'Your track';if(artistInput)artistInput.value=record.artist||'Add artist';
    setMusicStatus(record.audioBlob?'Ready · saved on this device':'Choose an audio file to play.');
  }

  async function restoreMusic(){
    if(document.documentElement.classList.contains('biglwa-preview-mode')||!viewingOwnProfile())return;
    const uid=verifiedOwner();
    if(!uid){musicRestored=false;musicRestoredFor='';return;}
    if((musicRestored&&musicRestoredFor===uid)||musicRestorePending)return;
    musicRestorePending=true;
    try{
      const record=await dbGet('music:'+uid);
      // A delayed IndexedDB response cannot overwrite a different member's player.
      if(verifiedOwner()!==uid)return;
      if(window.BigLWALinkedStereo?.state?.())return;
      if(record)applyMusicRecord(record);else setMusicStatus('Choose a track or replace the cover.');
      musicRestored=true;musicRestoredFor=uid;
    }catch{setMusicStatus('Music storage is unavailable. Check browser storage and try again.');}
    finally{musicRestorePending=false;}
  }

  async function updateMusic(patch){
    const owner=verifiedOwner(),id=musicKey();
    const current=await dbGet(id)||{id},next={...current,...patch,id,updatedAt:Date.now()};
    await dbPut(next);
    const saved=await dbGet(id);
    if(!saved||saved.updatedAt!==next.updatedAt||!saved.id)throw Error('Local song save could not be verified.');
    if(owner!==verifiedOwner())throw Error('The signed-in account changed during the save.');
    musicRestored=true;musicRestoredFor=owner;
    applyMusicRecord(saved);
    if(patch.audioBlob){
      setMusicStatus('Saved on this device · checking private account backup…');
      window.dispatchEvent(new CustomEvent('biglwa:music-local-upload',{detail:{file:patch.audioBlob,title:saved.title||'Your track',artist:saved.artist||'Unknown artist'}}));
    }else setMusicStatus('Saved track details on this device.');
    return saved;
  }

  function upgradeMusic(){
    const card=$('#studioApp .music-card');if(!card||card.dataset.realPlayer==='1')return;card.dataset.realPlayer='1';
    const row=$('.music-row',card),art=$('.album-art',card),copy=row?.children?.[1],play=$('#playBtn',card),progress=$('.progress',card),progressBar=$('#musicProgress',card);if(!row||!art||!copy||!play||!progress||!progressBar)return;
    card.classList.add('stereo-music-widget');
    const shell=document.createElement('div');shell.className='stereo-shell';
    const tuner=document.createElement('button');tuner.type='button';tuner.className='stereo-tuner';tuner.setAttribute('aria-label','Tune FM radio or browse stations');tuner.setAttribute('aria-haspopup','dialog');tuner.title='Tune live radio · frequency or station name';tuner.innerHTML='<span class="stereo-tuner-label">FM&nbsp;&nbsp;88 · 92 · 96 · 100 · 104 · 108</span>';
    const face=document.createElement('div');face.className='stereo-face';
    const leftSpeaker=document.createElement('div');leftSpeaker.className='stereo-speaker';leftSpeaker.setAttribute('aria-hidden','true');
    const display=document.createElement('div');display.className='stereo-display';
    const rightSpeaker=document.createElement('div');rightSpeaker.className='stereo-speaker';rightSpeaker.setAttribute('aria-hidden','true');
    const nowPlaying=document.createElement('div');nowPlaying.className='stereo-now-playing';nowPlaying.textContent='now playing';
    const eq=document.createElement('div');eq.className='stereo-eq';eq.setAttribute('aria-hidden','true');eq.innerHTML='<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';
    const timeScale=document.createElement('div');timeScale.className='stereo-time-scale';
    const elapsed=document.createElement('span');elapsed.className='stereo-time-elapsed';elapsed.textContent='0:00';
    const durationLabel=document.createElement('span');durationLabel.className='stereo-time-duration';durationLabel.textContent='0:00';
    timeScale.append(eq,elapsed,progress,durationLabel);
    const deck=document.createElement('div');deck.className='stereo-control-deck';
    const rewind=document.createElement('button');rewind.type='button';rewind.className='stereo-skip-button stereo-rewind';rewind.textContent='◀◀';rewind.title='Back 10 seconds';rewind.setAttribute('aria-label','Rewind 10 seconds');
    const forward=document.createElement('button');forward.type='button';forward.className='stereo-skip-button stereo-forward';forward.textContent='▶▶';forward.title='Forward 10 seconds';forward.setAttribute('aria-label','Forward 10 seconds');
    const eject=document.createElement('button');eject.type='button';eject.className='stereo-eject';eject.id='studioMusicEject';
    eject.textContent='⏏';eject.setAttribute('aria-label','Eject current track and choose a different song');eject.title='Replace track';
    const kicker=$('.card-kicker',card);
    if(kicker)kicker.insertAdjacentElement('afterend',shell);else card.prepend(shell);
    // The tuner, screen and transport are physically contained in the middle bay.
    const center=document.createElement('div');center.className='stereo-center';
    shell.append(face);face.append(leftSpeaker,center,rightSpeaker);
    for(const bay of [leftSpeaker,rightSpeaker])for(let i=0;i<2;i++){const driver=document.createElement('span');driver.className='stereo-driver';bay.append(driver)}center.append(tuner,display,deck);display.append(nowPlaying,row,timeScale);deck.append(rewind,play,forward,eject);
    // Inline geometry is the contract for this assembly, including older Studio shells.
    // Cosmetic styles, speaker materials and playback animation remain in their original CSS.
    const geometry=(node,props)=>Object.entries(props).forEach(([key,value])=>node.style.setProperty(key,value,'important'));
    geometry(shell,{'display':'grid','grid-template-columns':'minmax(0,1fr)','grid-template-rows':'minmax(0,1fr)','gap':'0','height':'100%','min-height':'0','max-height':'none','padding':'0','overflow':'visible'});
    geometry(face,{'display':'grid','grid-template-columns':'minmax(0,var(--stereo-speaker-width,22%)) minmax(0,1fr) minmax(0,var(--stereo-speaker-width,22%))','grid-template-rows':'minmax(0,1fr)','align-items':'stretch','gap':'5px','height':'100%','min-height':'0','max-height':'none','width':'100%'});
    geometry(center,{'display':'grid','grid-column':'2','grid-row':'1','grid-template-columns':'minmax(0,1fr)','grid-template-rows':'var(--stereo-dial-height,22px) minmax(0,1fr) var(--stereo-deck-height,28px)','gap':'4px','min-width':'0','min-height':'0','overflow':'hidden'});
    for(const [speaker,column] of [[leftSpeaker,'1'],[rightSpeaker,'3']])geometry(speaker,{'grid-column':column,'grid-row':'1','width':'100%','height':'100%','min-width':'0','min-height':'0','max-width':'none','max-height':'none','align-self':'stretch','aspect-ratio':'auto'});
    for(const [node,gridRow] of [[tuner,'1'],[display,'2'],[deck,'3']])geometry(node,{'grid-column':'1','grid-row':gridRow,'width':'100%','height':'100%','min-width':'0','min-height':'0','max-height':'none','box-sizing':'border-box','margin':'0'});
    geometry(tuner,{'padding':'0 3px','overflow':'hidden'});
    art.id='studioAlbumArt';art.innerHTML='<span aria-hidden="true">♪</span><img alt="Album cover" hidden>';
    copy.classList.add('music-copy');const title=$('strong',copy),artist=$('span',copy);if(title)title.id='studioMusicTitle';if(artist)artist.id='studioMusicArtist';
    // A continuous two-copy panorama, with the original metadata nodes intact.
    const panorama=document.createElement('div');panorama.className='stereo-panorama';
    const ticker=document.createElement('div');ticker.className='stereo-panorama-track';
    const repeat=document.createElement('div');repeat.className='music-copy stereo-panorama-copy';repeat.setAttribute('aria-hidden','true');
    const repeatTitle=document.createElement('strong'),repeatArtist=document.createElement('span');repeat.append(repeatTitle,repeatArtist);
    copy.replaceWith(panorama);copy.classList.add('stereo-panorama-copy');ticker.append(copy,repeat);panorama.append(ticker);
    const syncTicker=()=>{repeatTitle.textContent=title?.textContent||'';repeatArtist.textContent=artist?.textContent||'';ticker.style.setProperty('--stereo-panorama-duration',Math.max(9,Math.min(22,((repeatTitle.textContent.length+repeatArtist.textContent.length)*.17+7)))+'s')};
    syncTicker();
    if(typeof MutationObserver!=='undefined')new MutationObserver(syncTicker).observe(copy,{childList:true,characterData:true,subtree:true});
    const openSongs=()=>{if(window.BigLWAProfileMusicLibrary?.open){window.BigLWAProfileMusicLibrary.open();return}const button=$('#profileMusicOpen',card);if(button){button.click();return}setMusicStatus('The song library is still loading. Try again.')};
    row.setAttribute('role','button');row.tabIndex=0;row.setAttribute('aria-label','Open saved songs and profile music library');row.setAttribute('aria-haspopup','dialog');row.title='Open saved songs';
    row.addEventListener('keydown',event=>{if(event.target===row&&(event.key==='Enter'||event.key===' ')){event.preventDefault();openSongs()}});
    shell.addEventListener('click',event=>{if(event.defaultPrevented||event.target.closest('.progress,button,input,select,textarea,a,[role="slider"],.music-file-actions,.music-meta-editor,.widget-drag-handle'))return;openSongs()});
    // Decode the next artwork off-screen, then crossfade without disturbing the
    // stereo transport, pixel treatment, or the current image during lookup.
    const ART_FADE_MS=650;
    let activePortrait=null,lastArtworkKey='',portraitRequest=0,portraitTimer,portraitScope='';
    const portraitLayers=new Set();
    const artworkScope=()=>String(window.__biglwaViewedProfile?.uid||verifiedOwner()||'guest')+'|'+String(viewingOwnProfile());
    const reducedArtworkMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
    const retirePortrait=(node,immediate=false)=>{
      if(!node)return;
      if(immediate||reducedArtworkMotion()){node.remove();portraitLayers.delete(node);return;}
      node.style.setProperty('opacity','0','important');
      setTimeout(()=>{if(node!==activePortrait){node.remove();portraitLayers.delete(node)}},ART_FADE_MS+80);
    };
    const clearPortrait=(immediate=false)=>{
      const previous=activePortrait;activePortrait=null;delete display.dataset.artistPortrait;
      if(immediate){for(const node of portraitLayers)node.remove();portraitLayers.clear();}
      else retirePortrait(previous);
    };
    const revealPortrait=(node,url,kind,valid)=>{
      if(!valid())return;
      if(activePortrait?.dataset.artworkUrl===url){display.dataset.artistPortrait=kind;return;}
      // Two visible layers during a normal transition; stale fading layers are bounded.
      for(const layer of portraitLayers)if(layer!==activePortrait){layer.remove();portraitLayers.delete(layer);}
      const previous=activePortrait;
      node.className='stereo-artist-art';node.alt=kind==='artist'?'Artist portrait':'Track cover artwork';node.dataset.artworkUrl=url;
      node.style.setProperty('transition',reducedArtworkMotion()?'none':'opacity '+ART_FADE_MS+'ms ease-in-out','important');
      node.style.setProperty('opacity','0','important');
      if(previous)previous.after(node);else display.prepend(node);
      portraitLayers.add(node);activePortrait=node;display.dataset.artistPortrait=kind;
      // Establish the transparent starting frame before revealing the decoded image.
      void node.offsetWidth;
      node.style.setProperty('opacity','.88','important');
      retirePortrait(previous);
    };
    const refreshPortrait=(force=false)=>{
      const scope=artworkScope();
      if(scope!==portraitScope){portraitScope=scope;lastArtworkKey='';clearPortrait(true);}
      const name=artist?.textContent.trim()||'',song=title?.textContent.trim()||'',cover=art.querySelector('img'),coverSrc=cover&&!cover.hidden?cover.getAttribute('src')||'':'';
      const key=[name,song,coverSrc].join('|');
      if(key===lastArtworkKey&&force!==true&&force?.type!=='biglwa:artist-portrait-ready')return;
      lastArtworkKey=key;const request=++portraitRequest;clearTimeout(portraitTimer);
      const valid=()=>request===portraitRequest&&scope===artworkScope()&&card.isConnected;
      let preferredShown=false;
      const show=async(url,kind)=>{
        if(!valid()||!url)return false;
        if(kind==='cover'&&preferredShown)return true;
        if(activePortrait?.dataset.artworkUrl===url){if(kind==='artist')preferredShown=true;display.dataset.artistPortrait=kind;return true;}
        const node=document.createElement('img');node.referrerPolicy='no-referrer';node.decoding='async';
        try{
          await new Promise((resolve,reject)=>{node.onload=resolve;node.onerror=reject;node.src=url;});
          if(node.decode)await node.decode();
          if(!valid()||(kind==='cover'&&preferredShown))return false;
          if(kind==='artist')preferredShown=true;
          revealPortrait(node,url,kind,valid);return true;
        }catch{return false}
      };
      const coverFallback=async()=>{
        if(coverSrc&&await show(coverSrc,'cover'))return true;
        if(!valid()||preferredShown)return false;
        try{const url=await window.BigLWATrackArtwork?.(name,song);return await show(url,'cover')}catch{return false}
      };
      const missingName=!name||/^(add artist|unknown artist|choose a published track|artist|—)$/i.test(name);
      const emptyTrack=/^(choose a track|profile songs|your track)$/i.test(song)||!song;
      if(missingName&&!coverSrc&&emptyTrack){clearPortrait();return;}
      // Prefer an actual artist portrait; keep the last image until a replacement
      // is decoded. A cover is the fallback, not a brief intermediate flash.
      portraitTimer=setTimeout(async()=>{
        if(!valid())return;
        let found=false;
        if(!missingName){try{const url=await window.BigLWAArtistPortrait?.(name);found=await show(url,'artist')}catch{}}
        if(!found&&valid())found=await coverFallback();
        if(!found&&valid())clearPortrait();
      },missingName?0:120);
    };
    const resetPortraitPrivacy=()=>{++portraitRequest;clearTimeout(portraitTimer);lastArtworkKey='';clearPortrait(true);};
    window.addEventListener('biglwa:session-verified',event=>{if(!event.detail?.signedIn)resetPortraitPrivacy();});
    window.addEventListener('biglwa:public-profile-ready',resetPortraitPrivacy);
    if(typeof MutationObserver!=='undefined'){
      new MutationObserver(()=>refreshPortrait()).observe(copy,{childList:true,characterData:true,subtree:true});
      new MutationObserver(()=>refreshPortrait()).observe(art,{attributes:true,subtree:true,attributeFilter:['src','hidden']});
      refreshPortrait();window.addEventListener('load',()=>refreshPortrait(true),{once:true});
      window.addEventListener('biglwa:artist-portrait-ready',refreshPortrait);
    }
    const audio=document.createElement('audio');audio.id='studioAudio';audio.preload='metadata';card.appendChild(audio);
    // Build only on demand. Radio uses the existing Stream player and catalog;
    // no additional hidden audio element or polling is started from Studio.
    let fmDialog=null;
    const openFM=()=>{
      if(!fmDialog){
        fmDialog=document.createElement('dialog');fmDialog.className='stereo-fm-dialog';fmDialog.setAttribute('aria-label','LWA Radio tuner');
        fmDialog.innerHTML='<form class="stereo-fm-form"><header><strong>FM · LWA RADIO</strong><button type="button" data-fm-close aria-label="Close tuner">×</button></header><label for="stereoFmQuery">Frequency or station</label><div class="stereo-fm-query"><input id="stereoFmQuery" type="search" placeholder="90.7 or UCLA Radio" autocomplete="off" maxlength="120"><button type="submit">Tune</button></div><p data-fm-status role="status"></p><div data-fm-list class="stereo-fm-list" tabindex="0" aria-label="Scrollable radio station directory"></div><footer>Original station streams · select a match to open LWA Radio.</footer></form>';
        document.body.append(fmDialog);
        const form=fmDialog.querySelector('form'),query=fmDialog.querySelector('input'),list=fmDialog.querySelector('[data-fm-list]'),message=fmDialog.querySelector('[data-fm-status]');
        let rows=[],matches=[],busy=false;
        const normalize=v=>String(v||'').toLowerCase().trim();
        const render=()=>{
          const term=normalize(query.value),frequency=term.match(/^(?:fm\s*)?(\d{2,3}(?:\.\d+)?)\s*(?:fm|mhz)?$/i);
          matches=rows.filter(item=>!term||(frequency?item.frequency!==null&&Number(frequency[1])===item.frequency:normalize([item.name,item.school,item.state].join(' ')).includes(term)));
          list.replaceChildren();
          for(const item of matches){
            const button=document.createElement('button');button.type='button';button.className='stereo-fm-station';
            const name=document.createElement('strong'),detail=document.createElement('small');name.textContent=item.name;
            detail.textContent=[item.frequency!==null?item.frequency.toFixed(1)+' FM':'Online / frequency not listed',item.state,item.ready?'Stream listed':'Check stream'].filter(Boolean).join(' · ');
            button.append(name,detail);button.onclick=()=>void tune(item);list.append(button);
          }
          message.textContent=matches.length?matches.length+' stations · scroll to browse':'No matching station in the directory.';
        };
        const tune=async item=>{
          if(busy)return;busy=true;message.textContent='Tuning '+item.name+'…';
          try{
            const result=await window.BigLWAStreamGuide?.openRadioStation?.(item.index);
            if(!result?.ok){message.textContent=result?.message||'Radio is unavailable. Try again.';return}
            tuner.querySelector('.stereo-tuner-label').textContent='FM · '+(item.frequency!==null?item.frequency.toFixed(1)+' · ':'')+item.name;
            fmDialog.close();
          }catch{message.textContent='Unable to tune this station. Try again.'}finally{busy=false}
        };
        query.addEventListener('input',render);
        form.addEventListener('submit',event=>{event.preventDefault();if(!query.value.trim()){message.textContent='Enter a frequency or select a station.';return}if(matches.length===1)void tune(matches[0]);else message.textContent=matches.length?'Multiple matches — choose a station below.':'No matching station. Try a name or frequency.'});
        fmDialog.querySelector('[data-fm-close]').onclick=()=>fmDialog.close();
        fmDialog.addEventListener('close',()=>{tuner.focus({preventScroll:true})});
        fmDialog.refreshStations=async()=>{
          const guide=window.BigLWAStreamGuide;rows=guide?.radioStations||[];render();
          if(!guide){message.textContent='Radio directory is still loading. Reopen the tuner to try again.';return}
          try{await guide.refreshRadioStations?.();if(fmDialog.open){rows=guide.radioStations||[];render()}}catch{}
        };
      }
      if(!fmDialog.open){fmDialog.showModal();void fmDialog.refreshStations();fmDialog.querySelector('input').focus()}
    };
    tuner.addEventListener('click',openFM);
    const actions=document.createElement('div');actions.className='music-file-actions';actions.innerHTML='<button type="button" id="chooseStudioTrack">Track file</button><button type="button" id="chooseStudioCover">Cover</button><button type="button" id="editStudioMusicMeta">Details</button><input id="studioTrackInput" type="file" accept="audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav,audio/webm,audio/flac,.mp3,.m4a,.aac,.ogg,.wav,.webm,.flac" hidden><input id="studioCoverInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>';
    const editor=document.createElement('div');editor.className='music-meta-editor';editor.id='studioMusicMetaEditor';editor.innerHTML='<label>Title<input id="studioTrackTitle" maxlength="100"></label><label>Artist<input id="studioTrackArtist" maxlength="100"></label><button type="button" id="saveStudioMusicMeta">Save details</button>';
    const status=document.createElement('p');status.className='music-status';status.id='studioMusicStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    progress.insertAdjacentElement('afterend',actions);actions.insertAdjacentElement('afterend',editor);editor.insertAdjacentElement('afterend',status);
    progress.setAttribute('role','slider');progress.tabIndex=0;progress.setAttribute('aria-label','Track position');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow','0');
    const timeLabel=value=>{const seconds=Number.isFinite(value)&&value>0?Math.floor(value):0;return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')};
    const linkedState=()=>window.BigLWALinkedStereo?.state?.()||null;
    const sync=()=>{const linked=linkedState();const length=linked?linked.duration:(Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0);const current=linked?linked.position:(Number.isFinite(audio.currentTime)?Math.max(0,audio.currentTime):0);const fraction=length?Math.max(0,Math.min(1,current/length)):0;progressBar.style.width=`${fraction*100}%`;progress.setAttribute('aria-valuenow',String(Math.round(fraction*100)));elapsed.textContent=timeLabel(current);durationLabel.textContent=timeLabel(length);progress.setAttribute('aria-valuetext',timeLabel(current)+' of '+timeLabel(length));progress.title=timeLabel(current)+' / '+timeLabel(length)};
    play.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();if(window.BigLWALinkedStereo?.toggle?.())return;if(!audio.src){if(window.BigLWAProfileMusicLibrary?.open){window.BigLWAProfileMusicLibrary.open();setMusicStatus('Choose a song file or paste a link.');}else{$('#studioTrackInput').click();setMusicStatus('Choose an audio file first.');}return}if(audio.paused)audio.play().catch(()=>setMusicStatus('Playback needs another tap.'));else audio.pause()},{capture:true});
    audio.addEventListener('play',()=>{if(linkedState())return;card.classList.add('is-playing');refreshPortrait(true);play.textContent='❚❚';play.setAttribute('aria-label','Pause track')});audio.addEventListener('pause',()=>{if(linkedState())return;card.classList.remove('is-playing');play.textContent='▶';play.setAttribute('aria-label','Play track')});audio.addEventListener('ended',()=>{if(linkedState())return;card.classList.remove('is-playing');play.textContent='▶';sync()});audio.addEventListener('timeupdate',sync);audio.addEventListener('loadedmetadata',sync);audio.addEventListener('durationchange',sync);audio.addEventListener('emptied',()=>{if(!linkedState())card.classList.remove('is-playing');sync()});
    const eqBars=[...eq.querySelectorAll('i')];
    const clearLinkedWaveform=()=>{
      eq.querySelector('.stereo-linked-waveform')?.remove();
      eq.querySelector('.stereo-linked-playhead')?.remove();
      eq.classList.remove('has-linked-waveform');
      eqBars.forEach(bar=>{bar.style.display='';bar.style.opacity='';});
    };
    const paintLinkedWaveform=linked=>{
      if(!linked){clearLinkedWaveform();eq.removeAttribute('title');return;}
      const url=typeof linked.waveformUrl==='string'?linked.waveformUrl:'';
      if(!url){clearLinkedWaveform();eq.title='SoundCloud track is playing; waveform artwork is not available for this source.';return;}
      let image=eq.querySelector('.stereo-linked-waveform');
      if(!image||image.dataset.waveform!==url){
        image?.remove();
        image=document.createElement('img');image.className='stereo-linked-waveform';image.alt='';image.draggable=false;
        image.setAttribute('aria-hidden','true');image.dataset.waveform=url;
        image.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:fill;opacity:.92;pointer-events:none;z-index:1;filter:sepia(1) saturate(3) hue-rotate(70deg) brightness(1.12)';
        image.onerror=()=>{if(image.isConnected&&image.dataset.waveform===url){image.remove();eq.querySelector('.stereo-linked-playhead')?.remove();eq.classList.remove('has-linked-waveform');eqBars.forEach(bar=>{bar.style.display='';bar.style.opacity='';});eq.title='SoundCloud waveform image could not load; playback controls remain synced.'}};
        image.onload=()=>{if(image.isConnected&&image.dataset.waveform===url)eq.classList.add('has-linked-waveform')};
        eq.append(image);
      }
      let marker=eq.querySelector('.stereo-linked-playhead');
      if(!marker){
        marker=document.createElement('span');marker.className='stereo-linked-playhead';marker.setAttribute('aria-hidden','true');
        marker.style.cssText='position:absolute;z-index:3;top:0;bottom:0;width:2px;transform:translateX(-1px);background:#f7ffc8;box-shadow:0 0 4px #c8ff9b;pointer-events:none';
        eq.append(marker);
      }
      const fraction=Number.isFinite(linked.relativePosition)?Math.max(0,Math.min(1,linked.relativePosition)):(linked.duration>0?Math.max(0,Math.min(1,linked.position/linked.duration)):0);
      marker.style.left=(fraction*100).toFixed(2)+'%';
      eqBars.forEach(bar=>{bar.style.display='none';});
      eq.classList.add('has-linked-waveform');
      eq.title='SoundCloud track waveform · '+Math.round(fraction*100)+'% played';
    };
    eq.style.position='relative';
    const syncLinked=()=>{if(!card.isConnected){window.removeEventListener('biglwa:linked-stereo-state',syncLinked);return}const linked=linkedState();const playing=linked?linked.playing:!audio.paused&&!audio.ended;paintLinkedWaveform(linked);card.classList.toggle('is-playing',playing);play.textContent=playing?'❚❚':'▶';play.setAttribute('aria-label',playing?'Pause track':'Play track');sync()};
    window.addEventListener('biglwa:linked-stereo-state',syncLinked);sync();
    // Match the waveform to the actual audio, not a synthetic loop.
    // Source analysis is opt-in for same-origin / uploaded media; cross-origin
    // media without CORS must keep playing directly without a WebAudio redirect.
    let musicAnalyser=null,musicAudioCtx=null,musicFrame=0;
    let spectrum, waveform, bands, lastWaveTime, loudnessEnvelope=0;
    const waveLevels=new Float32Array(eqBars.length);
    // Estimate tempo from observed low-frequency onsets, not a synthetic loop.
    let bassAverage=0,previousBass=0,lastBeat=-Infinity,beatPeriod=500,punch=0,cone=0,beatIntervals=[];
    const paintCone=value=>{
      card.style.setProperty('--stereo-cone-scale',(1+value*.12).toFixed(3));
      card.style.setProperty('--stereo-cap-scale',(1+value*.19).toFixed(3));
    };
    const resetBeat=()=>{loudnessEnvelope=0;bassAverage=previousBass=punch=cone=0;lastBeat=-Infinity;beatPeriod=500;beatIntervals=[];delete card.dataset.detectedBpm;paintCone(0)};
    const flatWave=()=>{eqBars.forEach((bar,i)=>{waveLevels[i]=.04;bar.style.transform='scaleY(.04)'});resetBeat()};
    const reactToBass=(timestamp,dt,bass)=>{
      const baseline=bassAverage;
      bassAverage+=(bass-bassAverage)*(1-Math.exp(-dt/650));
      if(bass>.11 && bass>baseline*1.28+.035 && bass-previousBass>.012 && timestamp-lastBeat>235){
        const interval=timestamp-lastBeat;
        if(interval>=250&&interval<=1000){
          beatIntervals.push(interval);if(beatIntervals.length>8)beatIntervals.shift();
          const sorted=[...beatIntervals].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)];
          const consistent=sorted.filter(x=>Math.abs(x-median)<median*.22);
          if(consistent.length>=3){beatPeriod=consistent.reduce((a,b)=>a+b,0)/consistent.length;card.dataset.detectedBpm=String(Math.round(60000/beatPeriod))}
        }else if(interval>1500){beatIntervals=[];delete card.dataset.detectedBpm}
        lastBeat=timestamp;punch=Math.min(1,.4+bass*.85);
      }
      previousBass=bass;
      punch*=Math.exp(-dt/Math.max(95,beatPeriod*.26));
      const target=Math.min(1,Math.max(bass*.55,punch));
      cone+=(target-cone)*(1-Math.exp(-dt/(target>cone?38:100)));
      paintCone(cone);
    };
    const canAnalyze=()=>{
      const url=audio.currentSrc||audio.src;
      try{
        const origin=new URL(url,location.href).origin;
        return !/^https?:/i.test(url)||origin===location.origin||audio.crossOrigin==='anonymous';
      }catch{return false}
    };
    const initAnalysis=()=>{
      if(musicAnalyser)return true;
      if(!canAnalyze())return false;
      const AudioCtor=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtor)return false;
      try{
        musicAudioCtx=new AudioCtor();
        const source=musicAudioCtx.createMediaElementSource(audio);
        musicAnalyser=musicAudioCtx.createAnalyser();
        musicAnalyser.fftSize=2048;
        musicAnalyser.smoothingTimeConstant=.10;
        spectrum=new Float32Array(musicAnalyser.frequencyBinCount);
        waveform=new Float32Array(musicAnalyser.fftSize);
        const hzPerBin=musicAudioCtx.sampleRate/musicAnalyser.fftSize;
        const edges=[40,80,140,240,400,700,1200,2100,3600,6200,10500];
        bands=edges.slice(0,-1).map((hz,i)=>[
          Math.ceil(hz/hzPerBin),Math.min(spectrum.length,Math.ceil(edges[i+1]/hzPerBin))
        ]);
        source.connect(musicAnalyser);
        musicAnalyser.connect(musicAudioCtx.destination);
        return true;
      }catch(error){
        console.info('[BIG LWA] Audio-reactive meter unavailable:',error?.message||error);
        flatWave();return false;
      }
    };
    // Soft-knee display transfer: preserve differences between loud bands instead of hard-clipping them.
    const meterTarget=(bandDb,loudness)=>{
      const level=Math.max(0,(bandDb+88)/78);
      return .018+.962*(-Math.expm1(-1.65*level**1.65*(.82+.38*loudness)));
    };
    const frameWave=timestamp=>{
      musicFrame=0;
      const linked=linkedState();
      if(linked){paintLinkedWaveform(linked);return}
      if(audio.paused||audio.ended||!card.isConnected){flatWave();return}
      if(!musicAnalyser){flatWave();return}
      if(document.hidden)return; // Keep the last frame; do not reset or remount.
      if(lastWaveTime!==undefined&&timestamp-lastWaveTime<15){musicFrame=requestAnimationFrame(frameWave);return}
      const elapsedMs=lastWaveTime===undefined ? 16 : Math.min(50,timestamp-lastWaveTime);
      lastWaveTime=timestamp;
      musicAnalyser.getFloatFrequencyData(spectrum);
      musicAnalyser.getFloatTimeDomainData(waveform);
      let sum=0,peakAmplitude=0;for(let i=0;i<waveform.length;i++){const sample=waveform[i];sum+=sample*sample;peakAmplitude=Math.max(peakAmplitude,Math.abs(sample))}
      const rms=Math.sqrt(sum/waveform.length);
      const rmsLoudness=Math.max(0,Math.min(1,(20*Math.log10(Math.max(rms,1e-7))+48)/39));
      // Transient peaks (drums, accents, crescendos) get extra visual headroom without changing audio volume.
      const transient=Math.max(0,Math.min(1,(peakAmplitude-.12)/.68));
      const loudness=Math.max(rmsLoudness,transient*.80);
      loudnessEnvelope+=(loudness-loudnessEnvelope)*(1-Math.exp(-elapsedMs/(loudness>loudnessEnvelope?24:75)));
      const hzPerBin=musicAudioCtx.sampleRate/musicAnalyser.fftSize;
      let bassPower=0,bassBins=0;
      for(let bin=Math.max(1,Math.ceil(35/hzPerBin));bin<Math.min(spectrum.length,Math.ceil(150/hzPerBin));bin++){
        const db=spectrum[bin];if(Number.isFinite(db))bassPower+=10**(db/10);bassBins++;
      }
      const bass=Math.min(1,Math.max(0,Math.sqrt(bassPower/Math.max(1,bassBins))*18));
      reactToBass(timestamp,elapsedMs,bass);
      for(let i=0;i<eqBars.length;i++){
        const [first,last]=bands[i];
        let peak=-Infinity,power=0;
        for(let bin=first;bin<last;bin++){const db=spectrum[bin];if(Number.isFinite(db)){peak=Math.max(peak,db);power+=10**(db/10)}}
        // A blend of the strongest bin and average band energy keeps narrow tones
        // from falsely lighting an entire band. No per-band cosmetic boost or random motion.
        const meanDb=10*Math.log10(power/Math.max(1,last-first));
        const bandDb=Number.isFinite(peak)? .70*peak+.30*meanDb : -Infinity;
        const target=meterTarget(bandDb,loudnessEnvelope);
        // Fast release follows the spaces between beats; calibrated target heights stay unchanged.
        const timeConstant=target>waveLevels[i] ? 28 : 60;
        waveLevels[i]+=(target-waveLevels[i])*(1-Math.exp(-elapsedMs/timeConstant));
        eqBars[i].style.transform='scaleY('+waveLevels[i].toFixed(3)+')';
      }
      musicFrame=requestAnimationFrame(frameWave);
    };
    const startWave=()=>{
      if(musicFrame)cancelAnimationFrame(musicFrame);
      if(!initAnalysis()){flatWave();return}
      lastWaveTime=undefined;resetBeat();
      musicAudioCtx?.resume?.().catch(()=>{});
      musicFrame=requestAnimationFrame(frameWave);
    };
    const stopWave=()=>{
      if(musicFrame){cancelAnimationFrame(musicFrame);musicFrame=0}
      flatWave();
    };
    const resumeVisibleWave=()=>{if(!card.isConnected){document.removeEventListener('visibilitychange',resumeVisibleWave);return}if(document.hidden){if(musicFrame)cancelAnimationFrame(musicFrame);musicFrame=0}else if(!audio.paused&&!audio.ended){startWave()}};
    document.addEventListener('visibilitychange',resumeVisibleWave);
    audio.addEventListener('play',startWave);
    audio.addEventListener('pause',stopWave);
    audio.addEventListener('ended',stopWave);
    audio.addEventListener('emptied',stopWave);
    audio.addEventListener('seeking',resetBeat);
    flatWave();
    const seek=clientX=>{const linked=linkedState(),duration=linked?linked.duration:audio.duration;if(!duration)return;const rect=progress.getBoundingClientRect();const target=Math.max(0,Math.min(1,(clientX-rect.left)/Math.max(1,rect.width)))*duration;if(linked)window.BigLWALinkedStereo.seek(target);else audio.currentTime=target};
    progress.addEventListener('click',event=>seek(event.clientX));progress.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;const linked=linkedState(),duration=linked?linked.duration:audio.duration;if(!duration)return;event.preventDefault();const target=Math.max(0,Math.min(duration,(linked?linked.position:audio.currentTime)+(event.key==='ArrowRight'?5:-5)));if(linked)window.BigLWALinkedStereo.seek(target);else audio.currentTime=target});
    // The rewind / forward keys were decorative spans. They now seek inside
    // the existing audio element, including in the compact stereo layout.
    for(const [button,seconds] of [[rewind,-10],[forward,10]]){
      button.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();
        const linked=linkedState();if(linked){window.BigLWALinkedStereo.seek(linked.position+seconds);return;}
        if(!Number.isFinite(audio.duration)||audio.duration<=0){
          setMusicStatus('Choose a track to use the stereo controls.');return;
        }
        audio.currentTime=Math.max(0,Math.min(audio.duration,(audio.currentTime||0)+seconds));
        sync();
      });
    }
    eject.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      const selector=$('#studioTrackInput');
      if(!selector)return;
      selector.value='';
      setMusicStatus('Choose a new song. Your current track remains until you confirm a replacement.');
      selector.click();
    });
    $('#chooseStudioTrack',card).addEventListener('click',()=>$('#studioTrackInput')?.click());$('#chooseStudioCover',card).addEventListener('click',()=>$('#studioCoverInput')?.click());
    $('#editStudioMusicMeta',card).addEventListener('click',()=>{editor.classList.toggle('is-open');$('#studioTrackTitle',editor).value=$('#studioMusicTitle',card).textContent;$('#studioTrackArtist',editor).value=$('#studioMusicArtist',card).textContent});
    $('#saveStudioMusicMeta',editor).addEventListener('click',async()=>{try{await updateMusic({title:$('#studioTrackTitle',editor).value.trim()||'Your track',artist:$('#studioTrackArtist',editor).value.trim()||'Add artist'});editor.classList.remove('is-open')}catch{setMusicStatus('The track details could not be saved.')}});
    $('#studioTrackInput').addEventListener('change',async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!(file.type.startsWith('audio/')||/\.(mp3|m4a|aac|ogg|wav|webm|flac)$/i.test(file.name))||file.size>75*1024*1024){setMusicStatus('Choose an audio file under 75 MB.');return}setMusicStatus('Saving track…');try{await updateMusic({audioBlob:file,fileName:String(file.name).slice(0,180),title:file.name.replace(/\.[^.]+$/,'').slice(0,100)})}catch(error){setMusicStatus(String(error?.message||'This browser could not save the track.').slice(0,160))}});
    $('#studioCoverInput').addEventListener('change',async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>15*1024*1024){setMusicStatus('Choose a JPG, PNG, WebP, or GIF cover under 15 MB.');return}setMusicStatus('Reviewing cover on this device…');try{const result=await window.BIGLWAWallpaperSafety?.scan(file,{context:'mixed'});if(result&&['invalid','block','age-restricted'].includes(result.status)){setMusicStatus(result.status==='block'?'That cover cannot be used.':'That cover needs review before it can display.');return}await updateMusic({coverBlob:file,coverReview:result?.status==='local-only'?'pending':'complete'});if(result?.status==='local-only')setMusicStatus('Cover preview active locally · review pending.')}catch{setMusicStatus('The cover could not be saved.')}});
    $('#studioTrackTitle',editor).value=title?.textContent||'Your track';$('#studioTrackArtist',editor).value=artist?.textContent||'Add artist';
    const profileMount=$('#profileSongEditorMount');if(profileMount){
      const links=document.createElement('div');links.id='profileSongLinkEditor';links.innerHTML='<label>Song link<input id="profileSongLinkInput" type="url" maxlength="2000" autocomplete="off" placeholder="Paste a SoundCloud or song link…"></label><button type="button" id="profileSongLinkPlay">＋ Save & play link</button><small id="profileSongLinkStatus" role="status">SoundCloud links save privately to your account. Publish from Tunes when ready.</small>';
      const linkInput=$('#profileSongLinkInput',links),linkButton=$('#profileSongLinkPlay',links),linkStatus=$('#profileSongLinkStatus',links);
      const submitLink=async()=>{if(linkButton.disabled)return;linkButton.disabled=true;try{const api=window.BigLWAProfileMusicLibrary;if(!api?.playFromProfile)throw Error('Tunes is still loading.');await api.playFromProfile(linkInput.value);linkStatus.textContent='Song link added. Manage profile visibility in Tunes.'}catch(error){linkStatus.textContent=error.message||'Could not add song link.'}finally{linkButton.disabled=false}};
      linkButton.addEventListener('click',submitLink);linkInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();submitLink()}});
      profileMount.append(actions,editor,links,status);
    }
    restoreMusic();
  }
  window.addEventListener('biglwa:session-verified',event=>{
    if(event.detail?.signedIn)restoreMusic();
    else {
      musicRestored=false;musicRestoredFor='';
      const audio=$('#studioAudio');if(audio){audio.pause();revokeMusicUrls();audio.removeAttribute('src');audio.load();}
      const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist');
      if(title)title.textContent='Choose a track';if(artist)artist.textContent='';
      const art=$('#studioAlbumArt');if(art){const image=$('img',art);if(image){image.hidden=true;image.removeAttribute('src');}art.classList.remove('has-cover');}
    }
  });
  window.addEventListener('biglwa:account-ready',restoreMusic);
  // Use the same audio element for tracks stored on the account or device.
  window.BigLWAStudioMusic={getLocalRecord:()=>dbGet(musicKey()),playLinkedTrack:async function(track,isCurrent=()=>true){
    window.BigLWALinkedStereo?.stop();const audio=$('#studioAudio');if(!audio)throw Error('Music Box is not ready.');
    const url=new URL(track.url);if(url.protocol!=='https:'||url.username||url.password||!isCurrent())throw Error('Invalid audio link.');
    audio.pause();revokeMusicUrls();audio.removeAttribute('src');audio.load();audio.crossOrigin='anonymous';audio.src=url.href;
    const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist'),art=$('#studioAlbumArt'),image=art?.querySelector('img');
    if(title)title.textContent=track.title||'Linked song';if(artist)artist.textContent='Linked audio · '+url.hostname;
    if(image){image.hidden=true;image.removeAttribute('src');art.classList.remove('has-cover')}
    let timer;try{await Promise.race([audio.play(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('The audio host did not respond.')),10000)})]);if(!isCurrent())throw Error('Playback selection changed.');setMusicStatus('Playing linked audio');}finally{clearTimeout(timer)}
  },playCloudTrack:async function(track,loadPrivate,isCurrent=()=>true){
    window.BigLWALinkedStereo?.stop();const audio=$('#studioAudio');if(!audio)return;
    audio.pause();revokeMusicUrls();audio.removeAttribute('src');audio.load();
    const result=loadPrivate?await loadPrivate():track.url;
    if(!isCurrent())return;
    if(typeof result==='string'){
      // Account audio is served with CORS; set this BEFORE assigning src so the
      // same element can be analysed without the browser returning silent bins.
      const mediaURL=new URL(result,location.href);
      if(mediaURL.origin===location.origin||mediaURL.hostname==='biglwa-instagram-api.leianmulatre-284.workers.dev')audio.crossOrigin='anonymous';
      audio.src=result;
    }
    else{musicUrl=URL.createObjectURL(result);audio.src=musicUrl}
    const title=$('#studioMusicTitle'),artist=$('#studioMusicArtist');
    if(title)title.textContent=track.title||'Your track';
    if(artist)artist.textContent=track.artist||'Unknown artist';
    const art=$('#studioAlbumArt'),image=art?.querySelector('img');if(image){const cover=String(track.coverUrl||track.artworkUrl||track.artwork||'');if(/^https:\/\//i.test(cover)){image.src=cover;image.hidden=false;art.classList.add('has-cover')}else{image.hidden=true;image.removeAttribute('src');art.classList.remove('has-cover')}}
    await audio.play().catch(()=>setMusicStatus('Tap play to start the selected song.'));
  }};

  function readGuestChecks(){
    try{
      const key=guestKey();const saved=key?JSON.parse(localStorage.getItem(key)||'null'):null;
      if(Array.isArray(saved))return saved;
      const legacy=[]; // Never merge another member's unscoped legacy guest notes.
      return Array.isArray(legacy)?legacy.map(note=>({name:note.name||'',affirmation:note.message||'',gift:'💐',createdAt:note.createdAt||Date.now(),visibility:'device-preview'})):[];
    }catch{return[]}
  }
  function renderGuestCheckWidgetLines(card=$('#guestCheckWidget')){
    if(!card)return;
    const viewport=$('.guest-check-lines',card),track=$('.guest-check-lines-track',card);if(!viewport||!track)return;
    const entries=readGuestChecks().slice(-8).reverse(),scrolling=entries.length>4;
    const visible=entries.length?entries.slice():[];
    while(!scrolling&&visible.length<4)visible.push({placeholder:true});
    const sequence=scrolling?entries.concat(entries):visible;
    track.replaceChildren(...sequence.map(entry=>{
      const line=document.createElement('div');line.className='guest-check-line'+(entry.placeholder?' is-placeholder':'');
      const copy=document.createElement('span');copy.className='guest-check-entry';
      const date=document.createElement('time');date.className='guest-check-date';
      const gift=document.createElement('span');gift.className='guest-check-gift';
      if(!entry.placeholder){
        copy.append(document.createTextNode(`${entry.name||'Anonymous'} wuz here`));
        if(entry.affirmation){const note=document.createElement('em');note.textContent=' · '+entry.affirmation;copy.appendChild(note)}
        date.dateTime=new Date(entry.createdAt||Date.now()).toISOString();date.textContent=new Date(entry.createdAt||Date.now()).toLocaleDateString(undefined,{month:'numeric',day:'numeric'});
        gift.textContent=entry.gift||'';
      }
      line.append(copy,date,gift);
      return line;
    }));
    viewport.classList.toggle('is-filled',scrolling);
  }
  function updateGuestCount(card=$('#guestCheckWidget')){if(!card)return;const count=readGuestChecks().length,status=$('.visitor-log-count',card);if(status)status.textContent=count?`${count} guest check${count===1?'':'s'} saved in this browser`:(viewingOwnProfile()?'Guest book ready · only visitors can sign':'Be the first to say you wuz here');renderGuestCheckWidgetLines(card)}

  function renderGuestChecks(){
    const list=$('#visitorNoteList');if(!list)return;list.innerHTML='';
    const checks=readGuestChecks().slice(-12).reverse();
    if(!checks.length){const empty=document.createElement('div');empty.className='visitor-note-item';empty.textContent='No one has checked in yet.';list.appendChild(empty);return}
    checks.forEach(entry=>{const item=document.createElement('div');item.className='visitor-note-item';const title=document.createElement('div');title.textContent=`${entry.name||'Anonymous'} wuz here ${entry.gift||''}`.trim();item.appendChild(title);if(entry.affirmation){const affirmation=document.createElement('div');affirmation.textContent=entry.affirmation;item.appendChild(affirmation)}const meta=document.createElement('small');meta.textContent=new Date(entry.createdAt).toLocaleString();item.appendChild(meta);list.appendChild(item)});
  }

  async function getDraftKey(){
    let record=await dbGet('private-draft-key');if(record?.key)return record.key;
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await dbPut({id:'private-draft-key',key,createdAt:Date.now()});return key;
  }

  async function saveEncryptedDraft(to,message){
    const key=await getDraftKey(),iv=crypto.getRandomValues(new Uint8Array(12)),payload=new TextEncoder().encode(JSON.stringify({to,message,createdAt:Date.now()}));
    const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,payload);await dbPut({id:'private-draft',iv,ciphertext,updatedAt:Date.now()});
  }

  function ensureGuestDialog(){
    let dialog=$('#guestCheckDialog');if(dialog)return dialog;
    const gifts=['💐','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','🩷','🩵','🩶','✌🏽','💸','😻'];
    const giftOptions=gifts.map(gift=>`<option value="${gift}">${gift}</option>`).join('');
    const today=new Date().toLocaleDateString(undefined,{month:'numeric',day:'numeric'});
    dialog=document.createElement('dialog');dialog.id='guestCheckDialog';dialog.innerHTML='<div class="visitor-dialog-head"><div><h2>Guest Check</h2></div><button class="visitor-dialog-close" type="button" aria-label="Close">×</button></div><section class="visitor-dialog-pane" id="visitorPublicPane" data-visitor-pane="public"><p class="visitor-own-profile-state" id="visitorOwnProfileState" hidden>Your Guest Check entries are below.</p><form id="visitorPublicForm" class="guest-check-entry-form"><div class="guest-check-form-row"><div class="guest-check-form-main"><label><span>who wuz here?</span><input id="visitorNoteName" maxlength="60" autocomplete="name" aria-label="Who wuz here?"></label><label><span>note</span><input id="visitorNoteText" maxlength="280" aria-label="Guest note" required></label></div><div class="guest-check-form-date"><span>date</span><time id="guestCheckToday">'+today+'</time></div><label class="guest-check-form-gift"><span>emoji</span><select id="guestGiftSelect" aria-label="Choose a gift emoji">'+giftOptions+'</select></label></div><button class="visitor-dialog-primary" type="submit">Add check-in</button><p class="visitor-form-status" id="visitorPublicStatus" role="status" aria-live="polite"></p></form><div class="visitor-note-list" id="visitorNoteList"></div></section>';
    document.body.appendChild(dialog);
    const showTab=key=>{$$('[data-visitor-tab]',dialog).forEach(tab=>tab.setAttribute('aria-selected',tab.dataset.visitorTab===key?'true':'false'));$$('[data-visitor-pane]',dialog).forEach(pane=>pane.hidden=pane.dataset.visitorPane!==key)};
    dialog.addEventListener('click',event=>{const tab=event.target.closest('[data-visitor-tab]');if(tab)showTab(tab.dataset.visitorTab);if(event.target===dialog||event.target.closest('.visitor-dialog-close'))dialog.close()});
    $('#visitorPublicForm',dialog).addEventListener('submit',event=>{event.preventDefault();if(viewingOwnProfile()){syncGuestPermissions();$('#visitorPublicStatus',dialog).textContent='You cannot sign Guest Check on your own profile.';return}const affirmation=$('#visitorNoteText',dialog).value.trim();if(!affirmation)return;const gift=$('#guestGiftSelect',dialog)?.value||'💐',checks=readGuestChecks();checks.push({name:$('#visitorNoteName',dialog).value.trim(),affirmation,gift,createdAt:Date.now(),visibility:'device-preview'});try{guestKey()&&localStorage.setItem(guestKey(),JSON.stringify(checks.slice(-50)))}catch{}$('#visitorNoteText',dialog).value='';$('#visitorPublicStatus',dialog).textContent='Saved.';renderGuestChecks();updateGuestCount()});
    dialog._showVisitorTab=showTab;syncGuestPermissions();showTab('public');renderGuestChecks();return dialog;
  }

  function openGuestDialog(){
    const dialog=ensureGuestDialog(),today=$('#guestCheckToday',dialog);if(today)today.textContent=new Date().toLocaleDateString(undefined,{month:'numeric',day:'numeric'});syncGuestPermissions();dialog._showVisitorTab?.('public');renderGuestChecks();if(dialog.showModal&&!dialog.open)dialog.showModal();else dialog.setAttribute('open','');
  }

  function bindGuestActions(){
    const app=$('#studioApp');if(!app||app.dataset.guestActions==='1')return;app.dataset.guestActions='1';
    app.addEventListener('click',event=>{const button=event.target.closest('[data-open-guest]');if(!button)return;event.preventDefault();openGuestDialog()});
    app.addEventListener('keydown',event=>{const button=event.target.closest('[data-open-guest][role="button"]');if(!button||!['Enter',' '].includes(event.key))return;event.preventDefault();openGuestDialog()});
  }

  function readActivity(){try{const items=JSON.parse(localStorage.getItem(privateKey(ACTIVITY_KEY)||'biglwaNoOwnerActivity')||'[]');return Array.isArray(items)?items:[]}catch{return[]}}
  function updateLogsDot(){
    const button=$('#studioNotificationsBtn');if(!button)return;const dot=$('.notif-dot',button);if(!dot)return;
    let readAt=0;try{readAt=Number(localStorage.getItem(privateKey(ACTIVITY_READ_KEY)||'biglwaNoOwnerRead')||0)}catch{}
    dot.hidden=!readActivity().some(item=>Number(item.createdAt)>readAt);
  }
  function recordActivity(detail={}){
    const title=String(detail.title||detail.label||'Studio updated').trim()||'Studio updated';
    const item={title,source:String(detail.source||'Studio'),detail:String(detail.detail||''),notified:detail.notified!==false,createdAt:Number(detail.createdAt)||Date.now()};
    const items=readActivity();items.push(item);try{privateKey(ACTIVITY_KEY)&&localStorage.setItem(privateKey(ACTIVITY_KEY),JSON.stringify(items.slice(-100)))}catch{}
    updateLogsDot();return item;
  }
  const releaseUpdates=[{date:'2026-12-04',title:'Lounge · broader news desks',detail:'Science, sports, art, music, international reporting, culture and screen filters; original source links and cleaner headlines.'},{date:'2026-12-04',title:'LWA TV · Sports',detail:'Browse sports highlights and analysis, or search by team, athlete and sport. Recordings are not labeled live.'},{date:'2026-12-04',title:'Studio · privacy reset',detail:'Widget previews start locked to Only me. Existing preview audiences reset on account restore; change individual locks in Skeleton Key. Previously published content remains separately managed.'},{date:'2026-12-04',title:'MyFeed × Map',detail:'Map this photo from the image viewer; private photo memories appear as map pins.'},{date:'2026-12-04',title:'L’wazi, Orbit & System Builder',detail:'Read-aloud controls, richer response formatting, account connection improvements and automated browser quality checks. Provider-dependent features may vary.'}];
  function renderReleaseUpdates(){
    const list=$('#studioReleaseList');if(!list)return;list.replaceChildren();
    for(const entry of releaseUpdates){const row=document.createElement('article');row.className='studio-log-item';const dot=document.createElement('i');dot.className='studio-log-dot';dot.setAttribute('aria-hidden','true');const copy=document.createElement('div'),title=document.createElement('strong'),description=document.createElement('span'),date=document.createElement('time');title.textContent=entry.title;description.textContent=entry.detail;date.dateTime=entry.date;date.textContent=entry.date;copy.append(title,description);row.append(dot,copy,date);list.append(row);}
  }
  function renderLogs(){
    const list=$('#studioLogList');if(!list)return;const items=readActivity().slice().reverse();list.innerHTML='';
    if(!items.length){const empty=document.createElement('div');empty.className='studio-log-empty';empty.textContent='No Studio updates yet. Changes you save in widget pages will appear here.';list.appendChild(empty);return}
    items.forEach(entry=>{const row=document.createElement('article');row.className='studio-log-item'+(entry.notified?'':' is-private');const dot=document.createElement('i');dot.className='studio-log-dot';dot.setAttribute('aria-hidden','true');const copy=document.createElement('div');const title=document.createElement('strong');title.textContent=entry.title;const meta=document.createElement('span');meta.textContent=`${entry.source} · ${entry.notified?'Followers & connections notified':'Not shared with followers/connections'}${entry.detail?' · '+entry.detail:''}`;const time=document.createElement('time');time.dateTime=new Date(entry.createdAt).toISOString();time.textContent=new Date(entry.createdAt).toLocaleString();copy.append(title,meta);row.append(dot,copy,time);list.appendChild(row)});
  }
  function ensureLogsDialog(){
    let dialog=$('#studioLogsDialog');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='studioLogsDialog';dialog.innerHTML='<div class="visitor-dialog-head"><div><h2>Logs</h2><p>DMs, friends, account notices and platform updates.</p></div><button class="visitor-dialog-close" type="button" aria-label="Close Logs">×</button></div><div class="studio-mail-tabs" role="tablist"><button type="button" role="tab" data-studio-mail-tab="updates">Account notices</button><button type="button" role="tab" data-studio-mail-tab="messages">Messages</button><button type="button" role="tab" data-studio-mail-tab="releases">UPDATES</button></div><section class="studio-mail-pane" data-studio-mail-pane="updates"><div class="studio-log-list" id="studioLogList"></div></section><section class="studio-mail-pane" data-studio-mail-pane="releases" hidden><div class="studio-log-list" id="studioReleaseList"></div></section><section class="studio-mail-pane studio-message-pane" data-studio-mail-pane="messages" hidden><form id="studioMessageForm"><label>To<input id="studioMessageTo" maxlength="60" placeholder="@username" required></label><label>Message<textarea id="studioMessageText" rows="5" maxlength="2000" required></textarea></label><button type="submit">Save encrypted draft</button><p class="studio-message-status" id="studioMessageStatus" role="status" aria-live="polite"></p></form></section>';
    document.body.appendChild(dialog);
    const showTab=key=>{$$('[data-studio-mail-tab]',dialog).forEach(tab=>tab.setAttribute('aria-selected',tab.dataset.studioMailTab===key?'true':'false'));$$('[data-studio-mail-pane]',dialog).forEach(pane=>{pane.hidden=pane.dataset.studioMailPane!==key})};
    dialog.addEventListener('click',event=>{const tab=event.target.closest('[data-studio-mail-tab]');if(tab)showTab(tab.dataset.studioMailTab);if(event.target===dialog||event.target.closest('.visitor-dialog-close'))dialog.close()});
    $('#studioMessageForm',dialog)?.addEventListener('submit',async event=>{event.preventDefault();const to=$('#studioMessageTo',dialog).value.trim(),message=$('#studioMessageText',dialog).value.trim(),status=$('#studioMessageStatus',dialog);if(!to||!message)return;status.textContent='Encrypting draft on this device…';try{await saveEncryptedDraft(to,message);$('#studioMessageText',dialog).value='';status.textContent='Encrypted draft saved on this device. It has not been sent.'}catch{status.textContent='Encrypted draft storage is unavailable in this browser.'}});
    window.BigLWASocial?.mountMessages(dialog.querySelector('[data-studio-mail-pane="messages"]'));
    dialog._showStudioMailTab=showTab;renderReleaseUpdates();showTab('updates');return dialog;
  }
  function openLogs(){
    const dialog=ensureLogsDialog();dialog._showStudioMailTab?.('messages');renderLogs();try{privateKey(ACTIVITY_READ_KEY)&&localStorage.setItem(privateKey(ACTIVITY_READ_KEY),String(Date.now()))}catch{}updateLogsDot();if(dialog.showModal&&!dialog.open)dialog.showModal();else dialog.setAttribute('open','');
  }
  function bindActivity(){
    if(document.body.dataset.biglwaActivityBound==='1')return;document.body.dataset.biglwaActivityBound='1';
    window.BIGLWAActivity={record:recordActivity,open:openLogs,read:readActivity};
    window.addEventListener('biglwa:studio-update',event=>recordActivity(event.detail||{}));
    updateLogsDot();
  }

  function ensureDirectoryIcons(){
    const app=$('#studioApp');if(!app)return;
    if(!$('#studioSymbolFilterDefs')){
      const defs=document.createElementNS('http://www.w3.org/2000/svg','svg');
      defs.id='studioSymbolFilterDefs';defs.setAttribute('aria-hidden','true');defs.setAttribute('width','0');defs.setAttribute('height','0');
      defs.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      defs.innerHTML='<defs><filter id="studioSymbolKnockout" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -.333333 -.333333 -.333333 1 0"/><feComponentTransfer><feFuncA type="linear" slope="10" intercept="-.5"/></feComponentTransfer></filter></defs>';
      document.body.appendChild(defs);
    }
    const replaceDirectorySymbol=(href,iconClass,markup)=>{
      const link=$(`.hero-action-bar a[href="${href}"]`,app);if(!link)return;
      const current=$('.'+iconClass,link);
      const nextSrc=(markup.match(/<img[^>]+src="([^"]+)/)||[])[1]||'';
      const currentImage=current?.querySelector('.studio-symbol-image');
      if(current&&currentImage?.getAttribute('src')===nextSrc)return;
      if(current){current.outerHTML=markup;return}
      [...link.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).forEach(node=>node.remove());
      const slot=$(':scope > .hero-shortcut-icon',link);
      if(slot)slot.innerHTML=markup;else link.insertAdjacentHTML('afterbegin',markup);
    };
    const replaceCardSymbol=(selector,iconClass,markup)=>{
      const icon=$(selector,app);if(!icon)return;
      const nextSrc=(markup.match(/<img[^>]+src="([^"]+)/)||[])[1]||'';
      const currentImage=icon.querySelector('.studio-symbol-image');
      if(icon.classList.contains(iconClass)&&currentImage?.getAttribute('src')===nextSrc)return;
      icon.classList.add('studio-image-icon',iconClass);icon.innerHTML=markup;
    };
    const studioLink=$('.hero-action-bar a[href="#home"]',app);
    if(studioLink&&!$('.biglwa-nav-tipi',studioLink)){
      [...studioLink.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).forEach(node=>node.remove());
      const slot=$(':scope > .hero-shortcut-icon',studioLink);
      if(slot)slot.innerHTML=STUDIO_ICONS.teepee;else studioLink.insertAdjacentHTML('afterbegin',STUDIO_ICONS.teepee);
    }
    replaceDirectorySymbol('#feed','studio-feed-symbol',STUDIO_ICONS.feed);
    replaceDirectorySymbol('#diary','studio-diary-symbol',STUDIO_ICONS.diary);
    replaceCardSymbol('#feed .card-icon','studio-feed-card-icon',STUDIO_ICONS.feed);
    replaceCardSymbol('#diary .card-icon','studio-diary-card-icon',STUDIO_ICONS.diary);
    replaceCardSymbol('#learn .card-icon','studio-learn-card-icon',STUDIO_ICONS.check);
    const notesLink=$('.sidebar .nav-item[href="#notes"]',app),notesNavIcon=notesLink?.querySelector(':scope > span');
    if(notesNavIcon&&!notesNavIcon.classList.contains('studio-quick-notes-symbol'))notesNavIcon.outerHTML=STUDIO_ICONS.quickNotes;
    replaceCardSymbol('#notes .card-icon','studio-notes-card-icon',STUDIO_ICONS.quickNotes);
    const projects=$('#projects .card-icon',app);
    if(projects&&!projects.classList.contains('studio-projects-mark')){projects.classList.add('studio-projects-mark');projects.innerHTML=STUDIO_ICONS.projects}
    const archive=$('#archive .card-icon',app);
    if(archive){archive.classList.add('archive-horizontal-mark');if(!archive.querySelector('.heading-normalized-glyph,.biglwa-archive-horizontal-symbol')&&archive.textContent!=='▤')archive.textContent='▤'}
    const games=$('#games .card-icon',app);
    if(games&&!games.classList.contains('games-chess-only-mark')){games.classList.add('games-chess-only-mark');games.innerHTML='<span class="games-chess-mark" aria-hidden="true">♟</span>'}
    const quiz=$('#games .quiz',app);
    if(quiz&&!$('.games-block-mark',quiz)){quiz.insertAdjacentHTML('afterbegin','<img class="games-block-mark" src="/assets/culture-quiz-cubes.png?v=20260915-culture-quiz-cubes-1" alt="" aria-hidden="true" width="1672" height="941">')}
    replaceCardSymbol('#closet .card-icon','studio-closet-hanger-icon',STUDIO_ICONS.hanger);
    $('#guestCheckWidget .mailbox-mark',app)?.remove();
    document.dispatchEvent(new CustomEvent('biglwa:widget-symbols-ready'));
  }

  function currentProfileUsername(){
    try{const uid=verifiedOwner();const saved=uid?JSON.parse(localStorage.getItem('biglwaOwnProfileV1:'+uid)||'null'):null;if(saved?.username)return '@'+String(saved.username).replace(/^@/,'')}catch{}
    const handle=$('#studioApp .profile-name-line h1')?.textContent?.trim();return handle||'@username';
  }

  function ensureDiaryCover(){
    const page=$('#studioApp #diary .diary-page');if(!page)return;
    $('.diary-cover-label',page)?.remove();
    let image=$('img',page);
    if(!image){image=document.createElement('img');page.appendChild(image)}
    image.src='/assets/diary-notebook-closeup.svg';image.alt='Dear diary… on a lined notebook page';image.width=900;image.height=600;
  }

  function ensureArcadeCabinet(){
    const cabinet=$('#studioApp #games .games-library');if(!cabinet)return;
    const brand=$('.games-arcade-brand',cabinet),logos=brand?$$('img',brand):[];
    if(logos[1]){logos[1].src='/assets/arcade-wordmark-transparent.png?v=20260917-arcade-depth-15';logos[1].alt='ARCADE'}
    if(brand&&!brand.parentElement.classList.contains('arcade-folder-depth')){
      const depth=document.createElement('div');depth.className='arcade-folder-depth';brand.before(depth);depth.appendChild(brand);
    }
    let controls=$('.arcade-control-deck',cabinet);
    if(!controls){
      controls=document.createElement('div');controls.className='arcade-control-deck';controls.setAttribute('aria-hidden','true');
      controls.innerHTML='<span class="arcade-joystick is-yellow"><i></i></span><span class="arcade-joystick is-red"><i></i></span><span class="arcade-joystick is-green"><i></i></span>';
      cabinet.appendChild(controls);
    }
  }

  function bindProfileVisualSync(){
    if(document.body.dataset.biglwaProfileVisualSync==='1')return;document.body.dataset.biglwaProfileVisualSync='1';
    window.addEventListener('biglwa:studio-update',event=>{if(event.detail?.source==='Profile')ensureDiaryCover();updateGuestCount()});
  }

  function ensureGamesPreviewPicker(){
    const app=$('#studioApp'),quiz=$('#games .quiz',app);
    if(!app||!quiz)return;
    $('#gamesPreviewPicker',quiz)?.remove();
    $$('.games-external-preview',quiz).forEach(preview=>preview.remove());
    quiz.classList.remove('games-preview-external');
    return;
    const library=[
      {id:'culture-quiz',name:'Culture Quiz',kind:'native',description:'Play the BIG LWA culture quiz on this page.'},
      {id:'run-3',name:'Run 3',kind:'external',description:'The endless runner from Coolmath Games.',url:'https://www.coolmathgames.com/0-run-3',source:'Coolmath Games'},
      {id:'fnaf',name:"Five Nights at Freddy's",kind:'external',description:'Official game listing for the FNAF series.',url:'https://store.steampowered.com/app/319510/Five_Nights_at_Freddys/',source:'Steam'},
      {id:'biglwa-arcade',name:'BIG LWA Arcade',kind:'hosted',description:'HTML5 games owned by or licensed to BIG LWA can live here.',source:'BIG LWA library'}
    ];
    let picker=$('#gamesPreviewPicker',quiz);
    if(!picker){
      picker=document.createElement('div');
      picker.id='gamesPreviewPicker';
      picker.className='games-preview-picker';
      picker.innerHTML='<label><span>Game preview</span><select id="gamesPreviewSelect" aria-label="Choose game preview"></select></label><span class="games-preview-library-note">Choose what visitors see in this card.</span>';
      quiz.insertAdjacentElement('afterbegin',picker);
    }
    const select=$('#gamesPreviewSelect',picker);
    if(!select)return;
    if(select.options.length!==library.length){
      select.replaceChildren(...library.map(game=>{
        const option=document.createElement('option');
        option.value=game.id;option.textContent=game.name;return option;
      }));
    }
    let external=$('#gamesExternalPreview',quiz);
    if(!external){
      external=document.createElement('div');
      external.id='gamesExternalPreview';
      external.className='games-external-preview';
      quiz.appendChild(external);
    }
    const image=$('.games-block-mark',quiz);
    const render=id=>{
      const game=library.find(item=>item.id===id)||library[0],native=game.kind==='native';
      if(image)image.hidden=!native;
      external.hidden=native;
      [...quiz.children].forEach(child=>{
        if(child!==picker&&child!==image&&child!==external)child.hidden=!native;
      });
      quiz.classList.toggle('games-preview-external',!native);
      if(native)return;
      external.replaceChildren();
      const kicker=document.createElement('span');kicker.className='games-preview-kicker';kicker.textContent=game.kind==='hosted'?'BIG LWA LIBRARY':'OFFICIAL LINK';
      const title=document.createElement('h3');title.textContent=game.name;
      const description=document.createElement('p');description.textContent=game.description;
      external.append(kicker,title,description);
      if(game.url){
        const link=document.createElement('a');link.href=game.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open on '+game.source+' ↗';external.appendChild(link);
      }else{
        const note=document.createElement('span');note.className='games-preview-coming-soon';note.textContent='Ready for owned or licensed HTML5 games.';external.appendChild(note);
      }
    };
    if(select.dataset.gamesPreviewBound!=='1'){
      select.dataset.gamesPreviewBound='1';
      select.addEventListener('change',()=>{
        try{localStorage.setItem('biglwaGamesPreview',select.value)}catch{}
        render(select.value);
      });
    }
    let saved='';
    try{saved=localStorage.getItem('biglwaGamesPreview')||''}catch{}
    if(library.some(game=>game.id===saved))select.value=saved;
    render(select.value||'culture-quiz');
  }

  function bindWidgetSettingsActions(){
    const app=$('#studioApp');if(!app||app.dataset.widgetSettingsPath==='1')return;app.dataset.widgetSettingsPath='1';
    app.addEventListener('click',event=>{
      const control=event.target.closest('[data-open-widget-settings]');if(!control)return;
      event.preventDefault();event.stopPropagation();
      const card=$('.profile-card',app),edit=$('#editProfileBtn',card);
      if(card&&!card.classList.contains('profile-is-editing'))edit?.click();
      requestAnimationFrame(()=>{$('[data-profile-editor-tab="widgets"]',card)?.click()});
    });
  }

  function ensureCardHeadingRows(){
    const app=$('#studioApp');if(!app)return;
    $$('.card-icon',app).forEach(icon=>{
      const parent=icon.parentElement;
      if(!parent||icon.closest('.sidebar,.hero-action-bar,.module-page'))return;
      const title=[...parent.children].find(node=>node.matches('h2,h3'));
      if(!title||icon.contains(title)||title.contains(icon))return;
      let row=parent.classList.contains('biglwa-card-heading-row')?parent:null;
      if(!row){
        row=document.createElement('div');row.className='biglwa-card-heading-row';parent.insertBefore(row,icon);
        row.append(icon,title);
      }
    });
  }

  document.addEventListener('biglwa:widget-symbols-ready',ensureCardHeadingRows);
  document.addEventListener('biglwa:module-close',ensureCardHeadingRows);

  function ensureThemeAndMailboxIcons(){
    const light=$('#lightModeBtn'),dark=$('#darkModeBtn');
    const ensureThemeImage=(button,src,label)=>{if(!button)return;let image=$('img',button);if(!image){image=document.createElement('img');button.replaceChildren(image)}image.src=src;image.alt='';image.setAttribute('aria-hidden','true');button.title=label;button.setAttribute('aria-label',label);$('.biglwa-theme-icon',button)?.remove()};
    ensureThemeImage(light,'/assets/login-sun-mask.png?v=20260913-theme-symbols-4','Light mode');
    ensureThemeImage(dark,'/assets/login-moon-mask.png?v=20260913-theme-symbols-4','Dark mode');
    const app=$('#studioApp'),signOut=$('#studioSignOut',app),candidate=$('#studioNotificationsBtn',app)||$('.top-actions .icon-btn[aria-label="Notifications"]',app)||$('.top-actions .icon-btn:not(#studioSignOut)',app);if(!candidate)return;
    if(signOut){signOut.setAttribute('aria-label','Sign out');signOut.title='Sign out';signOut.innerHTML=STUDIO_ICONS.logout}
    candidate.id='studioNotificationsBtn';candidate.type='button';candidate.setAttribute('aria-label','Open Logs');candidate.title='Logs';
    candidate.innerHTML=STUDIO_ICONS.mail+'<span class="notif-dot"></span>';
    if(candidate.dataset.logsBound!=='1'){candidate.dataset.logsBound='1';candidate.addEventListener('click',openLogs)}
    updateLogsDot();
  }

  function dockMusicControlsInProfile(){
    const mount=$('#profileSongEditorMount'),actions=$('#studioApp .music-file-actions'),editor=$('#studioMusicMetaEditor'),status=$('#studioMusicStatus');
    if(mount&&actions&&editor&&status)mount.append(actions,editor,status);
  }

  function removeSpotify(){
    $$('[data-orbit-app="spotify"]').forEach(item=>item.remove());
    $$('[data-orbit-save="spotify"],[data-orbit-open="spotify"],[data-orbit-path="spotify"],[data-orbit-auth="spotify"]').forEach(item=>item.closest('.module-orbit-row')?.remove());
  }

  /* Wallpaper moderation launcher. It belongs to the signed-in member's own studio and
     to nobody else: a guest preview never gets it, and Firestore rules mean a visitor
     could not read the queue even if the markup were forced into the page. */
  let reviewsWidgetBusy=false;
  async function ensureReviewsWidget(){
    const card=$('#studioApp [data-widget-id="reviews"]');
    const cloud=window.BIGLWAWallpaperCloud;
    const previewing=document.documentElement.classList.contains('biglwa-preview-mode');
    if(previewing||!cloud){card?.remove();return}
    if(reviewsWidgetBusy)return;
    reviewsWidgetBusy=true;
    try{
      const mine=String(await cloud.username()||'').toLowerCase();
      const shown=String($('#studioApp .profile-display-name')?.textContent||'').trim().replace(/^@/,'').toLowerCase();
      const owns=!!mine&&shown===mine;
      const queue=owns?await cloud.reviews({pendingOnly:true}):[];
      const admin=owns&&await cloud.isAdmin();
      if(!owns||(!admin&&!queue.length)){card?.remove();return}
      const masonry=$('#studioApp .masonry');
      if(!masonry){return}
      if(card){card.querySelector('.card-kicker')?.replaceChildren(document.createTextNode('Wallpaper Reviews'));return}
      const node=document.createElement('section');
      node.className='card studio-tool-card reviews-widget';
      node.id='reviewsWidget';
      node.dataset.widgetId='reviews';
      node.dataset.widgetRoute='reviews';
      node.dataset.widgetLabel='Wallpaper Reviews';
      node.innerHTML='<div class="card-kicker">Wallpaper Reviews</div><h2>'+(admin?'Waiting on you':'Held for review')+'</h2><p>'+(admin?'Approve or reject wallpapers held by the automated safety check.':(queue.length+' wallpaper'+(queue.length===1?'':'s')+' waiting on a moderator.'))+'</p><button class="arrow-btn" type="button" data-open="reviews" aria-label="Open wallpaper reviews">Open</button>';
      masonry.appendChild(node);
    }catch{}finally{reviewsWidgetBusy=false}
  }

  function run(){ensureStyles();ensureHeroRail();ensureControls();bindDragging();upgradeMusic();dockMusicControlsInProfile();bindGuestActions();bindActivity();ensureDirectoryIcons();ensureDiaryCover();ensureArcadeCabinet();bindProfileVisualSync();ensureCardHeadingRows();ensureGamesPreviewPicker();bindWidgetSettingsActions();ensureThemeAndMailboxIcons();removeSpotify();ensureReviewsWidget()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
  window.addEventListener('load',()=>setTimeout(run,0),{once:true});
  window.addEventListener('pagehide',revokeMusicUrls,{once:true});
  setTimeout(run,260);setTimeout(run,900);
  /* The account and the cloud module settle after first paint, and a sign-in can change
     who owns the studio, so keep checking until the launcher is in the right state. */
  setTimeout(ensureReviewsWidget,2200);setTimeout(ensureReviewsWidget,5200);
  document.addEventListener('biglwa:wallpaper-published',()=>setTimeout(ensureReviewsWidget,1200));
  document.addEventListener('biglwa:user-directory-ready',()=>setTimeout(ensureReviewsWidget,1500));
})();
