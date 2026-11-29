/* BIG LWA · compact scoreboard layout & account-scoped Skeleton Key controls.
   Does not duplicate, overwrite or reconstruct stats; only decorates existing node. */
(()=>{'use strict';
 if(window.__biglwaCompactScoreboard20261118)return;
 window.__biglwaCompactScoreboard20261118=true;
 const $=(s,r=document)=>r.querySelector(s);
 const uid=()=>String(window.BigLWAAccountStorage?.uid||window.__biglwaIdentity?.uid||'').trim();
 const preview=()=>!!window.__biglwaPublicStorageView||!!document.documentElement?.classList?.contains('biglwa-preview-mode');
 const hex=x=>String(x||'').toLowerCase()==='#ffffff'?'#ffffff':'';
 const boardView=value=>['compact','hidden'].includes(value)?value:'full';
 let view='full',acceptedView='full',viewSaving=false;
 let swap='',acceptedSwap='',swapSaving=false,swapPeer=null,swapBoard=null,swapDrag=false;
 const peerSelectors={music:'.music-card',aura:'.aura-card',avatar:'#studioAvatarCard','guest-check':'.guest-check-card'};
 const peerLabels={music:'Tunes',aura:'Aura',avatar:'Avatar','guest-check':'Guest Check'};
 const swapKey=value=>Object.hasOwn(peerSelectors,value)?value:'';
 const CLOCK_MODES=['clock','timer','stopwatch'];
 const DEFAULT_CLOCK_PRESETS=[{id:'focus-25',label:'Focus',durationMs:1500000},{id:'break-5',label:'Break',durationMs:300000}];
 let appliedUid='',ink='',plate='maroon',acceptedInk='',acceptedPlate='maroon',writes=Promise.resolve(),scheduled=false;
 let clockPrefs={format:'12h',zone:'',mode:'clock',selectedPresetId:'focus-25',presets:DEFAULT_CLOCK_PRESETS.map(p=>({...p}))};
 let clockSaving=false,clockRun={running:false,startedAt:0,accumulatedMs:0,laps:[]};
 function validZone(value){
  if(typeof value!=='string'||value.length>100)return '';
  try{new Intl.DateTimeFormat('en-US',{timeZone:value});return value}catch{return ''}
 }
 function normalizeClock(value){
  const presets=[],seen=new Set(),source=Array.isArray(value?.presets)?value.presets:DEFAULT_CLOCK_PRESETS;
  for(const item of source.slice(0,12)){
   const id=String(item?.id||'').trim().slice(0,40);
   const label=String(item?.label||'').trim().slice(0,40);
   const durationMs=Math.round(Number(item?.durationMs));
   if(!/^[a-z0-9_-]+$/i.test(id)||seen.has(id)||!label||!Number.isFinite(durationMs)||durationMs<1000||durationMs>86400000)continue;
   seen.add(id);presets.push({id,label,durationMs});
  }
  const mode=CLOCK_MODES.includes(value?.mode)?value.mode:'clock';
  const selectedPresetId=String(value?.selectedPresetId||'').trim().slice(0,40);
  return {format:value?.format==='24h'?'24h':'12h',zone:validZone(value?.zone),mode,
   selectedPresetId:presets.some(p=>p.id===selectedPresetId)?selectedPresetId:(presets[0]?.id||''),presets};
 }
 function clockParts(date,prefs){
  const options={hour:'2-digit',minute:'2-digit',hourCycle:prefs.format==='24h'?'h23':'h12',...(prefs.zone?{timeZone:prefs.zone}:{})};
  const parts=new Intl.DateTimeFormat('en-US',options).formatToParts(date);
  const part=type=>parts.find(p=>p.type===type)?.value||'';
  return {time:part('hour')+':'+part('minute'),period:part('dayPeriod'),zone:new Intl.DateTimeFormat('en-US',{...(prefs.zone?{timeZone:prefs.zone}:{}),timeZoneName:'short'}).formatToParts(date).find(p=>p.type==='timeZoneName')?.value||''};
 }
 function setText(node,value){if(node&&node.textContent!==value)node.textContent=value}
 function resetClockRun(){clockRun={running:false,startedAt:0,accumulatedMs:0,laps:[]}}
 function clockElapsed(now=Date.now()){return clockRun.accumulatedMs+(clockRun.running?Math.max(0,now-clockRun.startedAt):0)}
 function clockPreset(id){return clockPrefs.presets.find(p=>p.id===id)||clockPrefs.presets[0]||null}
 function timerPreset(){return clockPreset(clockPrefs.selectedPresetId)}
 function timerDurationMs(){return Number(timerPreset()?.durationMs)||1500000}
 function timerRemaining(now=Date.now()){return Math.max(0,timerDurationMs()-clockElapsed(now))}
 function tickText(ms){
  const total=Math.max(0,Math.floor((Number(ms)||0)/1000)),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
  const pad=n=>String(n).padStart(2,'0');
  return hours?pad(hours)+':'+pad(minutes)+':'+pad(seconds):pad(minutes)+':'+pad(seconds);
 }
 function countdownText(ms){return tickText(Math.ceil((Number(ms)||0)/1000)*1000)}
 function renderClock(){
  const board=$('#studioApp .profile-card:not(.profile-is-editing) .biglwa-profile-scoreboard');
  if(!board)return;
  let box=$('.biglwa-score-clock',board);
  if(!box){
   box=document.createElement('button');box.type='button';box.className='biglwa-score-clock';
   box.innerHTML='<span class="biglwa-score-clock-label">TIME</span><span class="biglwa-score-clock-face"><b>--:--</b><small></small></span><span class="biglwa-score-clock-zone"></span>';
   const stats=$(':scope > .stats',board);
   board.insertBefore(box,stats||null);
  }
  const guest=preview(),prefs=guest?{format:'12h',zone:'',mode:'clock',selectedPresetId:'',presets:[]}:clockPrefs;
  box.disabled=guest;
  if(box.dataset.clockMode!==prefs.mode)box.dataset.clockMode=prefs.mode;
  let label='';
  if(prefs.mode==='timer'){
   let left=timerRemaining();
   if(left<=0&&clockRun.running){clockRun.running=false;clockRun.startedAt=0;clockRun.accumulatedMs=timerDurationMs()}
   const state=left<=0?'DONE':clockRun.running?'COUNTING':'PAUSED';
   setText($('.biglwa-score-clock-label',box),'TIMER');
   setText($('b',box),countdownText(left));
   setText($('small',box),state);
   setText($('.biglwa-score-clock-zone',box),timerPreset()?.label||'Custom timer');
   box.title='Timer '+(timerPreset()?.label||'custom')+' · '+countdownText(left)+' · '+state;
   label=box.title+(guest?'':'. Open timer settings');
  }else if(prefs.mode==='stopwatch'){
   const elapsed=clockElapsed();
   setText($('.biglwa-score-clock-label',box),'STOPWATCH');
   setText($('b',box),tickText(elapsed));
   setText($('small',box),clockRun.running?'RUN':'PAUSE');
   setText($('.biglwa-score-clock-zone',box),clockRun.laps.length?'LAP '+clockRun.laps.length:'NO LAPS');
   box.title='Stopwatch '+tickText(elapsed)+' · '+(clockRun.running?'running':'paused');
   label=box.title+(guest?'':'. Open stopwatch settings');
  }else{
   const value=clockParts(new Date(),prefs);
   setText($('.biglwa-score-clock-label',box),'TIME');
   setText($('b',box),value.time);
   setText($('small',box),value.period);
   setText($('.biglwa-score-clock-zone',box),value.zone);
   box.title=guest?'Viewer local time':'Change clock format or time zone';
   label='Time '+value.time+' '+value.period+' '+value.zone+(guest?'':'. Change clock settings');
  }
  if(box.getAttribute('aria-label')!==label)box.setAttribute('aria-label',label);
 }
 async function persistClock(next,status,button){
  if(clockSaving||preview())return false;
  const owner=uid();
  if(!owner||!window.BigLWAUserDirectory?.saveCustomizations){setText(status,'Sign in to save clock settings.');return false}
  clockSaving=true;if(button)button.disabled=true;setText(status,'Saving…');
  try{
   const ok=await window.BigLWAUserDirectory.saveCustomizations({appearance:{scoreboardClock:next}});
   if(!ok||uid()!==owner||preview())throw Error('Clock settings not saved');
   clockPrefs=next;renderClock();return true;
  }catch{setText(status,'Could not save clock settings. Please retry.');return false}
  finally{clockSaving=false;if(button)button.disabled=false}
 }
 function populateClockPresets(dialog){
  const select=$('[name="preset"]',dialog);
  while(select.firstChild)select.removeChild(select.firstChild);
  if(!clockPrefs.presets.length){
   const option=document.createElement('option');option.value='';option.textContent='No saved presets';select.append(option);
  }
  for(const preset of clockPrefs.presets){
   const option=document.createElement('option');option.value=preset.id;option.textContent=preset.label+' · '+tickText(preset.durationMs);select.append(option);
  }
  select.value=clockPrefs.selectedPresetId||'';
  syncPresetFields(dialog);
 }
 function syncPresetFields(dialog){
  const preset=clockPreset($('[name="preset"]',dialog)?.value||clockPrefs.selectedPresetId),label=$('[name="presetLabel"]',dialog),minutes=$('[name="presetMinutes"]',dialog);
  if(label)label.value=preset?.label||'';
  if(minutes)minutes.value=String(Math.max(1,Math.round((preset?.durationMs||1500000)/60000)));
  $('[data-clock-laps]',dialog)?.setAttribute('hidden','');
 }
 function syncModeControls(dialog){
  const mode=$('[name="mode"]',dialog)?.value||'clock';
  const presetBlock=$('[data-clock-presets]',dialog),lap=$('[data-clock-lap]',dialog),pause=$('[data-clock-pause]',dialog);
  if(presetBlock)presetBlock.hidden=mode!=='timer';
  if(lap)lap.hidden=mode!=='stopwatch';
  if(pause)pause.textContent=clockRun.running?'Pause':'Resume';
 }
 function openClock(){
  if(preview())return;
  let dialog=$('#biglwaScoreClockDialog');
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='biglwaScoreClockDialog';dialog.className='biglwa-score-clock-dialog';
   dialog.setAttribute('aria-labelledby','biglwaScoreClockTitle');
   dialog.innerHTML='<form><h2 id="biglwaScoreClockTitle">Clock, timer &amp; stopwatch</h2>'+
    '<label>Use as<select name="mode"><option value="clock">Clock · current time</option><option value="timer">Timer · saved presets</option><option value="stopwatch">Stopwatch · laps</option></select></label>'+
    '<label>Time format<select name="format"><option value="12h">12-hour (AM / PM)</option><option value="24h">24-hour (military)</option></select></label>'+
    '<label>Time zone<select name="zone"></select></label>'+
    '<fieldset data-clock-presets><legend>Timer presets</legend>'+
     '<label>Preset<select name="preset"></select></label>'+
     '<label>Name<input name="presetLabel" maxlength="40" autocomplete="off"></label>'+
     '<label>Minutes<input name="presetMinutes" type="number" min="1" max="1440" step="1"></label>'+
     '<div><button type="button" data-clock-save-preset>Save preset</button><button type="button" data-clock-delete-preset>Delete preset</button></div>'+
    '</fieldset>'+
    '<div><button type="button" data-clock-start>Start</button><button type="button" data-clock-pause>Pause</button><button type="button" data-clock-reset>Reset</button><button type="button" data-clock-lap hidden>Lap</button></div>'+
    '<p role="status"></p><div data-clock-laps hidden></div>'+
    '<div><button type="button" data-clock-cancel>Cancel</button><button type="submit">Save</button></div></form>';
   document.body.append(dialog);
   dialog.addEventListener('click',async event=>{
    const button=event.target?.closest?.('button'),status=$('[role="status"]',dialog);
    if(!button)return;
    if(button.hasAttribute('data-clock-cancel')){dialog.close();return}
    if(button.hasAttribute('data-clock-start')||button.hasAttribute('data-clock-pause')){
     const mode=$('[name="mode"]',dialog).value,now=Date.now();
     if(mode==='timer'&&timerRemaining()<=0)resetClockRun();
     if(clockRun.running){clockRun.accumulatedMs=clockElapsed(now);clockRun.running=false;setText(status,'Paused.')}
     else{clockRun.startedAt=now;clockRun.running=true;setText(status,mode==='stopwatch'?'Stopwatch running.':'Timer running.')}
     syncModeControls(dialog);renderClock();return;
    }
    if(button.hasAttribute('data-clock-reset')){resetClockRun();renderClock();setText(status,'Reset.');return}
    if(button.hasAttribute('data-clock-lap')){
     if(!clockRun.running){setText(status,'Start the stopwatch first.');return}
     clockRun.laps.unshift(clockElapsed());
     const list=$('[data-clock-laps]',dialog);list.hidden=false;
     setText(list,clockRun.laps.slice(0,6).map((ms,i)=>'Lap '+(clockRun.laps.length-i)+' · '+tickText(ms)).join(' / '));
     renderClock();return;
    }
    if(button.hasAttribute('data-clock-save-preset')||button.hasAttribute('data-clock-delete-preset')){
     const deleting=button.hasAttribute('data-clock-delete-preset');
     const label=String($('[name="presetLabel"]',dialog).value||'').trim().slice(0,40);
     const minutes=Math.round(Number($('[name="presetMinutes"]',dialog).value));
     if(!deleting&&(!label||!Number.isFinite(minutes)||minutes<1||minutes>1440)){setText(status,'Give the preset a name and 1–1440 minutes.');return}
     const presets=deleting
      ? clockPrefs.presets.filter(p=>p.id!==$('[name="preset"]',dialog).value)
      : clockPrefs.presets.filter(p=>p.label.toLowerCase()!==label.toLowerCase()).concat({id:(label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'timer')+'-'+Date.now().toString(36),label,durationMs:minutes*60000}).slice(-12);
     const next=normalizeClock({...clockPrefs,presets,selectedPresetId:deleting?'':presets[presets.length-1]?.id||''});
     if(await persistClock(next,status,button)){populateClockPresets(dialog);syncModeControls(dialog)}
     return;
    }
   });
   dialog.addEventListener('change',event=>{
    const target=event.target,status=$('[role="status"]',dialog);
    if(target.name==='mode'){
     resetClockRun();clockPrefs.mode=target.value;renderClock();syncModeControls(dialog);setText(status,'Mode changed. Save to keep it.');return;
    }
    if(target.name==='preset'){
     clockPrefs.selectedPresetId=target.value;resetClockRun();syncPresetFields(dialog);syncModeControls(dialog);renderClock();return;
    }
    if(target.name==='presetMinutes'){
     const preset=clockPreset($('[name="preset"]',dialog).value),minutes=Math.round(Number(target.value));
     if(preset&&Number.isFinite(minutes)&&minutes>=1&&minutes<=1440){preset.durationMs=minutes*60000;resetClockRun();renderClock();populateClockPresets(dialog);syncModeControls(dialog)}
     return;
    }
    if(target.name==='format'||target.name==='zone'){
     clockPrefs=normalizeClock({...clockPrefs,format:$('[name="format"]',dialog).value,zone:$('[name="zone"]',dialog).value});renderClock();
    }
   });
   $('form',dialog).addEventListener('submit',async event=>{
    event.preventDefault();if(clockSaving||preview())return;
    const next=normalizeClock({format:$('[name="format"]',dialog).value,zone:$('[name="zone"]',dialog).value,
     mode:$('[name="mode"]',dialog).value,selectedPresetId:$('[name="preset"]',dialog).value,presets:clockPrefs.presets}),
     status=$('[role="status"]',dialog),save=$('[type="submit"]',dialog);
    resetClockRun();
    if(await persistClock(next,status,save))dialog.close();
   });
  }
  const select=$('[name="zone"]',dialog);
  const zones=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):['America/Los_Angeles','America/Denver','America/Chicago','America/New_York','America/Port-au-Prince','Europe/London','Europe/Paris','Africa/Lagos','Asia/Kolkata','Asia/Tokyo','Australia/Sydney'];
  while(select.firstChild)select.removeChild(select.firstChild);
  for(const value of ['',...new Set(['UTC',...zones,...(clockPrefs.zone?[clockPrefs.zone]:[])])]){
   const option=document.createElement('option');option.value=value;option.textContent=value?value.replace(/_/g,' '):'Automatic (device time zone)';select.append(option);
  }
  select.value=clockPrefs.zone;$('[name="format"]',dialog).value=clockPrefs.format;$('[name="mode"]',dialog).value=clockPrefs.mode;
  populateClockPresets(dialog);syncModeControls(dialog);setText($('[role="status"]',dialog),'');
  if(!dialog.open)dialog.showModal();
 }

 // Preserve the original nodes and their listeners: only their painted slots
 // are exchanged. Normal rail tracks remain the source of width and order.
 function clearSlotSwap(){
  for(const node of [swapPeer,swapBoard]){
   if(!node)continue;
   delete node.dataset.scoreboardSwapped;delete node.dataset.scoreboardSwapPeer;
   for(const key of ['x','y','height'])node.style.removeProperty('--scoreboard-swap-'+key);
  }
  swapPeer=swapBoard=null;
 }
 function slotGeometry(app){
  const hero=$('.hero',app),rail=$('#heroWidgetRail',app),card=$('.profile-card:not(.profile-is-editing)',hero||app);
  const board=card&&$('.biglwa-profile-scoreboard',card);
  if(!hero||!rail||!board||app.classList.contains('profile-editor-wallpaper')||app.dataset.scoreboardView==='hidden'||preview()||window.innerWidth<901||rail.clientWidth<860)return {hero,board,peers:[]};
  const peers=Object.entries(peerSelectors).flatMap(([id,selector])=>{
   const node=$(selector,rail);
   if(!node||node.hidden||node.matches('.widget-is-minimized,.widget-is-docked,.widget-is-expanded,.avatar-is-expanded,:popover-open')||getComputedStyle(node).visibility==='hidden')return [];
   const rect=node.getBoundingClientRect(),units=Number(node.dataset.upperSpan)||1;
   return rect.width>0&&rect.height>0?[{id,node,rect,units}]:[];
  });
  return {hero,board,rail,peers};
 }
 function matchingSlot(boardRect,peerRect){return boardRect.width>=200&&Math.abs(boardRect.width-peerRect.width)<=4&&peerRect.height>=190&&boardRect.height>=190;}
 function arrangeSlots(){
  clearSlotSwap();
  const app=$('#studioApp');if(!app)return;
  const {hero,board,peers,rail}=slotGeometry(app);
  if(!hero)return;
  const mode=app.dataset.scoreboardView,units=mode==='compact'?1:2;
  // Each measured rail card provides the true square width, including gutters.
  if(peers.length&&rail){
   const gap=parseFloat(getComputedStyle(rail).columnGap)||14;
   const unit=(peers[0].rect.width-gap*(peers[0].units-1))/peers[0].units;
   const width=Math.max(200,Math.min(hero.clientWidth*.48,unit*units+gap*(units-1)));
   const value=Math.round(width*100)/100+'px';
   if(hero.style.getPropertyValue('--scoreboard-slot-width')!==value)hero.style.setProperty('--scoreboard-slot-width',value);
  }else hero.style.removeProperty('--scoreboard-slot-width');
  const rect=board?.getBoundingClientRect();
  const eligible=rect?peers.filter(p=>p.units===units&&matchingSlot(rect,p.rect)):[];
  const target=eligible.find(p=>p.id===swap);
  if(target){
   const paint=(node,x,y,height)=>{node.style.setProperty('--scoreboard-swap-x',x+'px');node.style.setProperty('--scoreboard-swap-y',y+'px');node.style.setProperty('--scoreboard-swap-height',height+'px')};
   paint(board,target.rect.left-rect.left,target.rect.top-rect.top,target.rect.height);
   paint(target.node,rect.left-target.rect.left,rect.top-target.rect.top,rect.height);
   board.dataset.scoreboardSwapped='1';target.node.dataset.scoreboardSwapPeer='1';
   swapBoard=board;swapPeer=target.node;
  }
  const select=$('#skeletonScoreboardSwap');
  if(select){
   const options=[['','Top right'],...eligible.map(p=>[p.id,peerLabels[p.id]]),...(swap&&!target?[[swap,peerLabels[swap]+' (waiting for matching size)']]:[])];
   const signature=JSON.stringify(options);
   if(select.dataset.options!==signature){select.options.length=0;for(const [value,label] of options)select.add(new Option(label,value));select.dataset.options=signature}
   select.value=swap;select.disabled=swapSaving||(!eligible.length&&!swap);
  }
  const header=board&&$('.biglwa-scoreboard-header',board);
  if(header)header.draggable=!!eligible.length&&!preview()&&!swapSaving;
  if(swapDrag){document.querySelectorAll('[data-scoreboard-drop-ready]').forEach(node=>delete node.dataset.scoreboardDropReady);for(const p of eligible)p.node.dataset.scoreboardDropReady='1'}
 }
 async function setSwap(value){
  const next=swapKey(value),owner=uid();
  if(preview()||!owner||swapSaving||!window.BigLWAUserDirectory?.saveCustomizations)return;
  // Recompute eligibility without moving or copying content.
  clearSlotSwap();const app=$('#studioApp'),{board,peers}=app?slotGeometry(app):{peers:[]};
  const rect=board?.getBoundingClientRect(),units=view==='compact'?1:2;
  if(next&&(!rect||!peers.some(p=>p.id===next&&p.units===units&&matchingSlot(rect,p.rect)))){arrangeSlots();return}
  const previous=acceptedSwap;swap=next;swapSaving=true;arrangeSlots();
  const status=$('#skeletonScoreboardStatus');if(status){status.dataset.saving='1';status.textContent='Saving widget positions…'}
  try{
   const ok=await window.BigLWAUserDirectory.saveCustomizations({appearance:{scoreboardSwap:next}});
   if(!ok||uid()!==owner)throw Error('Widget positions not saved');
   acceptedSwap=next;if(status)status.textContent='Widget positions saved';
  }catch(error){if(uid()===owner){swap=previous;if(status)status.textContent='Could not save widget positions · please retry'}}
  finally{if(uid()===owner){swapSaving=false;if(status)delete status.dataset.saving;arrangeSlots()}}
 }
 function endSwapDrag(){
  swapDrag=false;document.querySelectorAll('[data-scoreboard-drop-ready]').forEach(node=>delete node.dataset.scoreboardDropReady);
 }
 function repaint(){
  if(preview())return;
  const app=$('#studioApp');if(!app)return;
  app.dataset.scoreboardInkMode=ink==='#ffffff'?'white':'aura';
  app.style.removeProperty('--biglwa-score-ink');
  const board=$('.biglwa-profile-scoreboard',app);
  if(app.dataset.scoreboardView!==view)app.dataset.scoreboardView=view;
  if(board){board.dataset.scoreboardPlate=plate;
   const yellow=$('[data-scoreboard-action="minimize"]',board);if(yellow){const label=view==='compact'?'Restore full scoreboard':'Minimize scoreboard';yellow.setAttribute('aria-label',label);yellow.title=label;yellow.setAttribute('aria-pressed',String(view==='compact'))}
  }
  const layout=$('#skeletonScoreboardView');if(layout)layout.value=view;
  const input=$('#skeletonScoreboardColor');
  if(input)input.value=ink||'';
  const select=$('#skeletonScoreboardPlate');
  if(select)select.value=plate;
  const status=$('#skeletonScoreboardStatus');
  if(status&&status.dataset.saving!=='1')status.textContent=ink?'White LED text':'LED text follows your Aura';
 }
 function hydrate(remote){
  const current=uid();
  if(!current||preview()||remote?.uid!==current)return;
  appliedUid=current;
  const s=remote?.customization?.appearance||{};
  ink=hex(s.scoreboardTextColor);
  plate=s.scoreboardPlate==='clear'?'clear':'maroon';
  acceptedInk=ink;acceptedPlate=plate;
  if(!viewSaving){view=boardView(s.scoreboardView);acceptedView=view;}
  if(!swapSaving){swap=acceptedSwap=swapKey(s.scoreboardSwap)}
  clockPrefs=normalizeClock(s.scoreboardClock);resetClockRun();
  repaint();renderClock();
 }
 function ensurePrefs(){
  if(preview())return;
  const area=$('#biglwaSkeletonHub .skeleton-analytics-details');
  if(!area||area.querySelector('.skeleton-scoreboard-prefs'))return;
  const block=document.createElement('div');block.className='skeleton-scoreboard-prefs';
  block.setAttribute('aria-label','Scoreboard appearance');
  block.innerHTML='<strong>Real rankings · colors</strong>'+
    '<label>LED text <select id="skeletonScoreboardColor" aria-label="Scoreboard LED text color"><option value="">Current Aura</option><option value="#ffffff">White</option></select></label>'+

    '<label>Outer frame <select id="skeletonScoreboardPlate" aria-label="Scoreboard outer frame"><option value="maroon">Maroon red</option><option value="clear">Clear</option></select></label>'+
    '<label>Scoreboard size <select id="skeletonScoreboardView" aria-label="Scoreboard visibility and size"><option value="full">Full size</option><option value="compact">Compact</option><option value="hidden">Removed · restore here</option></select></label>'+
    '<label>Swap position <select id="skeletonScoreboardSwap" aria-label="Swap scoreboard with matching widget"><option value="">Top right</option></select></label>'+
    '<p class="skeleton-scoreboard-status" id="skeletonScoreboardStatus" role="status">LED text follows your Aura</p>';
  area.append(block);repaint();
 }
 function synchronize(){
  const app=$('#studioApp'),profile=app?.querySelector('.profile-card:not(.profile-is-editing)');
  const board=profile?.querySelector('.biglwa-profile-scoreboard');
  const hero=profile?.closest('.hero');
  if(hero&&board)hero.classList.add('biglwa-scoreboard-ready');
  if(uid()!==appliedUid){
   ink='';plate='maroon';acceptedInk='';acceptedPlate='maroon';view=acceptedView='full';viewSaving=false;swap=acceptedSwap='';swapSaving=false;clearSlotSwap();appliedUid=uid();
   clockPrefs=normalizeClock();resetClockRun();const dialog=$('#biglwaScoreClockDialog');if(dialog?.open)dialog.close();
   if(uid()&&window.__biglwaRemoteCustomization?.uid===uid())hydrate(window.__biglwaRemoteCustomization);
  }
  ensurePrefs();
  repaint();renderClock();arrangeSlots();
 }

 // Keep the live scoreboard a right-hand tile instead of falling back on top
 // of the profile whenever layout CSS arrives a frame after the DOM.
 function verifyOnscreen(){
  const app=$('#studioApp'),hero=app?.querySelector('.hero'),
        card=hero?.querySelector('.profile-card:not(.profile-is-editing)'),
        board=card?.querySelector('.biglwa-profile-scoreboard');
  if(!hero||!board||app.dataset.scoreboardView==='hidden'||board.dataset.scoreboardSwapped)return;
  // Clear the old class for sessions retaining previously applied JS state.
  hero.classList.remove('biglwa-scoreboard-onscreen-fallback');
  if((window.innerWidth||document.documentElement.clientWidth)<901)return;
  const profileRect=card.getBoundingClientRect?.(),boardRect=board.getBoundingClientRect?.();
  if(!profileRect||!boardRect||!profileRect.width)return;
  if(boardRect.left<profileRect.right+6){
   if(hero.dataset.biglwaScoreboardWarning!=='1'){
    hero.dataset.biglwaScoreboardWarning='1';
    console.warn('[BIG LWA] Scoreboard failed to occupy the right tile; check Studio grid styles.');
   }
  }else{delete hero.dataset.biglwaScoreboardWarning}
 }
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{
  scheduled=false;synchronize();
  requestAnimationFrame(verifyOnscreen);
 })}

 function update(setting,value){
  if(preview()||!uid()||!window.BigLWAUserDirectory?.saveCustomizations)return;
  const previousInk=acceptedInk,previousPlate=acceptedPlate,owner=uid();
  if(setting==='scoreboardTextColor')ink=hex(value);
  else plate=value==='clear'?'clear':'maroon';
  repaint();
  const status=$('#skeletonScoreboardStatus');
  if(status){status.dataset.saving='1';status.textContent='Saving to your account…'}
  const sent=setting==='scoreboardTextColor'?ink:plate;
  writes=writes.catch(()=>{}).then(async()=>{
   const ok=await window.BigLWAUserDirectory.saveCustomizations({appearance:{[setting]:sent}});
   if(!ok||uid()!==owner)throw Error('Account scoreboard setting was not saved');
   if(setting==='scoreboardTextColor')acceptedInk=sent;else acceptedPlate=sent;
   if(status?.isConnected){delete status.dataset.saving;status.textContent='Saved to your account'}
  }).catch(err=>{
   if(uid()===owner){ink=previousInk;plate=previousPlate;repaint()}
   if(status?.isConnected){delete status.dataset.saving;status.textContent='Save failed · please retry'}
   console.warn('[BIG LWA] Scoreboard style:',err);
  });
 }
 async function setBoardView(value){
  if(preview()||viewSaving||!uid()||!window.BigLWAUserDirectory?.saveCustomizations)return;
  const owner=uid(),previous=acceptedView,next=boardView(value);
  if(next===view)return;
  viewSaving=true;view=next;repaint();arrangeSlots();
  const status=$('#skeletonScoreboardStatus');if(status){status.dataset.saving='1';status.textContent='Saving scoreboard to your account…'}
  try{
   const ok=await window.BigLWAUserDirectory.saveCustomizations({appearance:{scoreboardView:next}});
   if(!ok||uid()!==owner)throw Error('Scoreboard layout not saved');
   acceptedView=next;if(status){delete status.dataset.saving;status.textContent='Scoreboard saved to your account'}
  }catch(error){
   if(uid()===owner){view=previous;repaint();arrangeSlots();if(status){delete status.dataset.saving;status.textContent='Could not save scoreboard · please retry'}}
   console.warn('[BIG LWA] Scoreboard layout:',error);
  }finally{if(uid()===owner)viewSaving=false}
 }
 function openScoreboardSettings(){
  if(window.BigLWASiteGuide?.openAnalytics?.('followers')===false)return;
  ensurePrefs();
  requestAnimationFrame(()=>{$('#skeletonScoreboardView')?.scrollIntoView?.({block:'nearest'});$('#skeletonScoreboardView')?.focus?.({preventScroll:true})});
 }
 function handleBoardAction(event){
  const button=event.target?.closest?.('.biglwa-profile-scoreboard [data-scoreboard-action]');
  if(!button||preview())return;
  event.preventDefault();event.stopPropagation();
  const action=button.getAttribute('data-scoreboard-action');
  if(action==='settings')openScoreboardSettings();
  else if(action==='minimize')setBoardView(view==='compact'?'full':'compact');
  else if(action==='close'){openScoreboardSettings();setBoardView('hidden')}
 }
 function start(){
  schedule();
  setInterval(renderClock,1000);
  document.addEventListener('visibilitychange',renderClock);
  document.addEventListener('click',handleBoardAction,true);
  document.addEventListener('click',event=>{if(event.target?.closest?.('.biglwa-score-clock')&&!preview()){event.preventDefault();openClock()}});
  document.addEventListener('change',event=>{
   if(event.target?.id==='skeletonScoreboardColor')update('scoreboardTextColor',event.target.value);
   if(event.target?.id==='skeletonScoreboardPlate')update('scoreboardPlate',event.target.value);
   if(event.target?.id==='skeletonScoreboardView')setBoardView(event.target.value);
   if(event.target?.id==='skeletonScoreboardSwap')setSwap(event.target.value);
  });
  document.addEventListener('dragstart',event=>{
   if(preview()||!event.target?.closest?.('.biglwa-scoreboard-header[draggable="true"]'))return;
   swapDrag=true;event.dataTransfer?.setData('text/plain','biglwa-scoreboard');if(event.dataTransfer)event.dataTransfer.effectAllowed='move';arrangeSlots();
  });
  document.addEventListener('dragover',event=>{if(swapDrag&&event.target?.closest?.('[data-scoreboard-drop-ready]'))event.preventDefault()});
  document.addEventListener('drop',event=>{
   if(!swapDrag)return;const node=event.target?.closest?.('[data-scoreboard-drop-ready]');endSwapDrag();
   if(!node)return;event.preventDefault();const id=Object.keys(peerSelectors).find(key=>node.matches(peerSelectors[key]));if(id)setSwap(swap===id?'':id);
  });
  document.addEventListener('dragend',endSwapDrag);
  window.addEventListener('biglwa:studio-upper-state',schedule);
  window.addEventListener('biglwa:studio-collapse-applied',schedule);
  window.addEventListener('biglwa:customization-remote',event=>{hydrate(event.detail);schedule()});
  document.addEventListener('biglwa:community-profile-updated',schedule);
  document.addEventListener('biglwa:profile-updated',schedule);
  window.addEventListener('resize',()=>{
   $('#studioApp .hero')?.classList.remove('biglwa-scoreboard-onscreen-fallback');
   schedule();
  });
  if(typeof ResizeObserver!=='undefined'){
   const observed=new ResizeObserver(()=>schedule());
   const app=$('#studioApp'),hero=app?.querySelector('.hero');
   if(hero)observed.observe(hero);
   const rail=app?.querySelector('#heroWidgetRail');if(rail)observed.observe(rail);
   const card=app?.querySelector('.profile-card');
   if(card)observed.observe(card);
   const board=card?.querySelector('.biglwa-profile-scoreboard');
   if(board)observed.observe(board);
   // The existing profile script may add the board after first paint.
   window.addEventListener('biglwa:profile-updated',()=>{
    const current=$('#studioApp .profile-card .biglwa-profile-scoreboard');
    if(current)observed.observe(current);
   });
  }

  const host=$('#studioApp')||document.body;
  const observer=new MutationObserver(records=>{
   if(records.some(x=>x.addedNodes?.length&&[...x.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.profile-card,.biglwa-profile-scoreboard,#biglwaSkeletonHub,#heroWidgetRail,.music-card,.aura-card,#studioAvatarCard,.guest-check-card')||n.querySelector?.('.biglwa-profile-scoreboard,.skeleton-analytics-details')))))schedule();
  });
  observer.observe(host,{childList:true,subtree:true});
  schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
