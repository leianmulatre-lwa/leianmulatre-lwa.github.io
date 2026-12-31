import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
const pjs=read('politc-post-election-results-20261113.js');
const pcss=read('politc-post-election-20261113.css');
const mapjs=read('map-lwa-experience-20261113.js');
const mapcss=read('map-lwa-experience-20261113.css');
const map=read('map-app.html');
const mod=read('module-pages.js');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'];
test('both new interactive scripts parse and deployed pages load them',()=>{
 assert.doesNotThrow(()=>new vm.Script(pjs));
 assert.doesNotThrow(()=>new vm.Script(mapjs));
 for(const path of shells){
  const text=read(path);
  assert.match(text,/politc-post-election-results-20261113\.js/);
  assert.match(text,/politc-post-election-20261113\.css/);
  assert.ok(text.indexOf('politc-research-desk-20261113.js')<
   text.indexOf('politc-post-election-results-20261113.js'),
   'Research room must mount before post-election placement');
 }
 assert.match(map,/map-lwa-experience-20261113\.js\?v=20261113-go-v5/);
 assert.match(map,/map-lwa-experience-20261113\.css\?v=20261114-wider-map-page-scroll-v7/);
 assert.match(mod,/mapAppUrl='\/map-app\.html\?embed=1&v=/);
 assert.match(mod,/allow="geolocation 'self'; microphone 'self'; fullscreen"/);
});
test('post-election desk is compact by default; original form controls are preserved',()=>{
 assert.match(pjs,/Date\.now\(\)<ELECTION_END/);
 assert.match(pjs,/document\.createElement\(/);
 assert.match(pjs,/while\(zone\.firstChild\)content\.append\(zone\.firstChild\)/);
 assert.match(pcss,/\.politc-election-zone\.politc-election-is-past/);
 assert.match(pcss,/\.politc-post-election-summary/);
 assert.match(pjs,/details\.append\(sum\)/);
 assert.doesNotMatch(pjs,/localStorage\.(?:removeItem|clear)\(/);
});
test('Election and results occupy the independent deck; Reading Room is its own tab',()=>{
 const research=read('politc-research-desk-20261113.js');
 assert.match(pjs,/board\.insertBefore\(topRow,live\)/);
 assert.match(pjs,/topRow\.append\(election,section,reader\)/);
 assert.match(pjs,/body\.insertBefore\(reader,board\)/);
 assert.match(pjs,/politc-three-up/);
 assert.match(pjs,/politc-card-expanded/);
 assert.match(pjs,/fold\.addEventListener\('toggle',sync\)/);
 assert.match(pcss,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(pcss,/max-width:1120px/);
 assert.match(pcss,/max-width:760px/);
 assert.match(pcss,/\.politc-three-up > \.politc-card-expanded/);
 // Expanding never takes over the three-column grid.
 assert.doesNotMatch(pcss, /\.politc-three-up > \.politc-card-expanded\{\s*grid-column:1\/-1!important/);
 assert.match(pcss, /\.politc-three-up > section\.politc-card-expanded\{\s*grid-column:auto!important/);
 assert.match(pcss, /align-items:start!important/);
 assert.match(pcss, /\.politc-three-up \.politc-research-form\{\s*grid-template-columns:minmax\(0,1fr\)!important/);
 assert.match(pcss, /max-height:min\(76vh,840px\)!important/);
 assert.match(research,/politc-research-fold/);
 assert.match(research,/foldSummary\.append\(intro,foldButton\)/);
 assert.match(research,/foldBody\.append\(form,state,results,viewer\)/);
 assert.match(research,/fold\.append\(foldSummary,foldBody\)/);
 assert.match(pjs,/const live=board\?\.querySelector\('\.politc-live-zone'\)/);
});
test('politician photos use matched Commons entries and safe placeholders',()=>{
 const ctx={window:{},document:{addEventListener:()=>{}},
  Date,URL,AbortController,setTimeout,clearTimeout,fetch:()=>{}};
 vm.runInNewContext(pjs,ctx);
 const resolve=ctx.window.BigLWAPolitcPostElection.portraitInfo;
 const x=resolve('Xavier Becerra'),steve=resolve(' STEVE  HILTON ');
 assert.equal(x.file,'HHS Xavier Becerra.jpg');
 assert.match(x.credit,/public domain/);
 assert.equal(steve.file,'Steve Hilton Madera 2026.jpg');
 assert.match(steve.credit,/CC BY-SA 4\.0/);
 assert.equal(resolve('Generic unrelated person'),null);
 assert.match(pjs,/commons\.wikimedia\.org\/wiki\/Special:FilePath\//);
 assert.match(pjs,/commons\.wikimedia\.org\/wiki\/File:/);
 assert.match(pjs,/photo\.addEventListener\('error'/);
 assert.match(pjs,/frame\.append\(fallback\(\)\)/);
 assert.match(pjs,/person\.append\(portrait\(c\.name\),title\)/);
 assert.match(pjs,/hydrateNominees\(body\)/);
 assert.match(pjs,/observer\.observe\(area,\{childList:true\}\)/);
});

test('official LA result shape is parsed from real source and never invents a race call',()=>{
 const context={window:{},document:{addEventListener:()=>{}},
  Date,URL,AbortController,setTimeout,clearTimeout,fetch:()=>{}};
 vm.runInNewContext(pjs,context);
 const parse=context.window.BigLWAPolitcPostElection.sourceContests;
 const sample={Election:{ContestGroups:[{Name:'Governor',Contests:[{
  Title:'GOVERNOR',Type:'Candidate',AdditionalText:'Los Angeles County Results Only',
  Candidates:[{Name:'A',Party:'Independent',Votes:20},{Name:'B',Party:'Democratic',Votes:15}]
 }]}]}};
 const out=parse(sample);
 assert.equal(out.length,1);assert.equal(out[0].title,'GOVERNOR');
 assert.equal(out[0].candidates[0].votes,20);
 assert.match(pjs,/results\.lavote\.gov\/electionresults\/json\?electionid=4348/);
 assert.match(pjs,/UNOFFICIAL|Unofficial/);
 assert.match(pjs,/NOT current/);
 assert.match(pjs,/2026-11-10T17:01:24/);
 assert.equal(parse({Election:{ContestGroups:[]}}).length,0);
 assert.doesNotMatch(pjs,/data-voter-address|navigator\.geolocation|localStorage\.setItem/);
});
test('county map shows geographic outlines only with no guessed county-level vote counts',()=>{
 assert.match(pjs,/geojson-counties-fips\.json/);
 assert.match(pjs,/^.*only LA County has an integrated contest feed.*$/im);
 assert.match(pjs,/county outline is not a map of how anyone voted/);
 assert.match(pjs,/role','button'/);
 assert.match(pjs,/e\.key==='Enter'/);
 assert.match(pcss,/\.politc-county-svg path\.is-selected/);
});
test('All six research cards are visible without a rotation control',()=>{
 assert.match(pjs,/const trackerPool=\[\.\.\.trackers,archiveCard,moneyCard\]/);
 assert.match(pjs,/\.\.\.trackerPool,funding,\.\.\.topRow.children/);
 assert.doesNotMatch(pjs,/Rotate live trackers|politc-live-card-cache/);
 assert.match(pcss,/min\(100%,300px\)/);
 assert.match(pjs,/topRow.replaceWith\(deck\)/);
 const source=read('module-pages.js');assert.match(source,/campaign-record/);assert.match(source,/trackerDistrict/);
 const law=read('politc-research-desk-20261113.js');assert.match(law,/function lawReview/);assert.match(law,/lawReview\(place,true\)/);
 assert.doesNotMatch(read('user-search-results.js').split('let civicSocialRequest;')[1].split('function directoryCard')[0],/Search Reddit|Search GitHub/);
});

test('Go uses a real route with explicit GPS consent and voice controls',()=>{
 const nav=read('map-lwa-navigate-20261113.js');
 const router=read('map-lwa-router-20261113.js');
 assert.doesNotThrow(()=>new vm.Script(nav));
 assert.match(nav,/get\('mapNavGo'\)/);
 assert.match(nav,/watchPosition\(/);
 assert.match(nav,/clearWatch\(watchId\)/);
 assert.match(nav,/event\.detail/);
 assert.match(nav,/route\.maneuvers\.length>0/);
 assert.match(nav,/biglwa:map-navigation-route/);
 assert.match(nav,/SpeechSynthesisUtterance/);
 assert.match(nav,/SpeechRecognition\|\|window\.webkitSpeechRecognition/);
 assert.match(nav,/Replan from my location/);
 assert.match(nav,/pagehide/);
 assert.match(nav,/onPath\(planned\.points,where\)/);
 assert.match(router,/begin_shape_index/);
 assert.match(router,/verbal_pre_transition_instruction/);
 assert.match(mapjs,/biglwa:map-navigation-route/);
 assert.match(mapjs,/biglwa:map-navigation-reset/);
 assert.match(map,/map-lwa-navigate-20261113\.js/);
});

test('main Map holds permanent canvas on left and independent right-side tabs',()=>{
 assert.match(mapjs,/map-workspace-split/);
 assert.match(mapjs,/sidebar\.replaceChildren\(deskHead,tabbar,panes\)/);
 assert.match(mapjs,/selectDeskTab=\(key,userAction=false\)/);
 for(const id of ['mapPlanPane','mapEditPane','mapSavedPane','mapPublicPane'])
  assert.ok(mapjs.includes(id));
 assert.match(mapjs,/role','tablist'/);
 assert.match(mapjs,/aria-controls/);
 assert.match(mapjs,/bridge\.map\.invalidateSize/);
 assert.match(mapcss,/min-width: 960px/);
 assert.match(mapcss,/grid-template-columns:minmax\(0,1\.4fr\) minmax\(350px,0\.9fr\)/);
 assert.match(mapcss,/\.map-tool-panels\{/);
 assert.match(mapcss,/overflow:visible!important;overscroll-behavior:auto!important/);
 assert.doesNotMatch(mapcss.slice(mapcss.indexOf('body.embedded.map-workspace-split .map-tool-panels{'),mapcss.indexOf('body.embedded.map-workspace-split .map-workspace-pane{')),/overflow:auto;overscroll-behavior:contain/,'No independent scroll trap in right desk; route instruction list may still scroll');
 assert.match(mapcss,/\.map-workspace-pane\[hidden\]\{display:none!important\}/);
 assert.match(mapcss,/max-width: 959px/);
});

test('Epstein research sources use four compact tiles without a nested scrollbar',()=>{
 const links=mod.slice(mod.indexOf('id="politcEpsteinObserver"'),mod.indexOf('<p class="politc-note">Epstein Observer',mod.indexOf('id="politcEpsteinObserver"')));
 assert.equal((links.match(/<a class="politc-source"/g)||[]).length,4);
 for(const host of ['epstein.observer','justice.gov/epstein','oversight.house.gov','vault.fbi.gov'])
  assert(links.includes(host),host);
 assert.match(pcss,/#politcEpsteinObserver \.politc-resources\{\s*display:grid!important;\s*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 assert.match(pcss,/#politcEpsteinObserver\.politc-deck-tracker\{\s*height:auto!important;\s*min-height:0!important;\s*max-height:none!important;\s*overflow-y:visible!important/);
 assert.match(pcss,/#politcEpsteinObserver \.politc-resources > a\.politc-source\{/);
 assert.match(pcss,/min-height:44px!important/);
 for(const path of shells){
  assert.match(read(path),/politc-post-election-20261113\.css\?v=20261114-epstein-compact-1/);
 }
});

test('Map right-hand editor stretches to the pane width without shrinking the interactive map',()=>{
 assert.match(mapcss,/map-workspace-split main > aside > \.map-tool-panels/);
 assert.match(mapcss,/align-self:stretch!important/);
 assert.match(mapcss,/width:100%!important/);
 assert.match(mapcss,/map-workspace-split #mapEditPane #pinForm/);
 assert.match(mapcss,/grid-template-columns:minmax\(0,1\.4fr\) minmax\(350px,0\.9fr\)/);
 assert.match(mapcss,/\.map-workspace-pane\[hidden\]\{display:none!important\}/);
 assert.match(map,/map-lwa-experience-20261113\.css\?v=20261114-wider-map-page-scroll-v7/);
});

test('Wider Map retains interactive canvas and lets right-hand tools scroll the page naturally',()=>{
 const split=mapcss.slice(mapcss.indexOf('@media (min-width: 960px)'),
  mapcss.indexOf('body.embedded.map-workspace-split main>aside{\n background:'));
 assert.match(split,/grid-template-columns:minmax\(0,1\.4fr\) minmax\(350px,0\.9fr\)/);
 assert.match(split,/position:sticky!important;top:8px!important/,'Keep map visible while scrolling');
 assert.match(split,/height:auto!important/,'Right desk must grow with its content');
 assert.match(split,/max-height:none!important/);
 assert.match(split,/overflow:visible!important;overscroll-behavior:auto!important/);
 assert.match(mapcss,/body\.embedded\.map-workspace-split:not\(\.preview\) \.map-tool-panels/);
 assert.match(mapcss,/touch-action:pan-y!important/);
 assert.match(mapcss,/body\.preview \.map-plan/,'Compact Studio preview keeps its own layout');
 assert.match(map,/map-lwa-experience-20261113\.css\?v=20261114-wider-map-page-scroll-v7/);
});

test('Politique has five Aura-stitched tabs, separate Werk, and uses the account location',()=>{
 const research=read('politc-research-desk-20261113.js'),css=read('politc-werk-20261114.css'),directory=read('firebase-directory.js');
 assert.doesNotThrow(()=>new vm.Script(research));
 assert.match(research,/\[\['politique','Politique'\],\['werk','Werk'\],\['reading','Reading Room'\],\['boycotts','Boycotts'\],\['stocks','Stocks'\]\]/);
 assert.match(research,/aria-controls/);
 assert.match(research,/biglwaPolitiqueSectionV1:/);
 assert.match(css,/\.politique-section-tabs\{/);
 assert.match(css,/border:1px dashed rgba\(var\(--section-rgb/);
 assert.match(research,/biglwaOwnProfileV1:/);
 assert.match(research,/saveProfileLocation\(value\)/);
 assert.match(directory,/tx\.set\(ref,\{location,updatedAt:serverTimestamp\(\)\}/);
 assert.match(research,/api\.gdeltproject\.org\/api\/v2\/doc\/doc/);
 assert.match(research,/biglwa-politc-live\.leianmulatre-284\.workers\.dev\/politc/);
 assert.doesNotMatch(research,/navigator\.geolocation/);
 for(const path of shells)assert.match(read(path),/politiqueLive=20261202-1/);
});

test('Federal roster uses the profile state and excludes expired terms',()=>{
 const desk=read('politc-research-desk-20261113.js');
 const state=vm.runInNewContext(desk.slice(desk.indexOf('const stateNames='),desk.indexOf('let federal=null'))+';federalState');
 assert.equal(state('Los Angeles, CA'),'CA');
 assert.equal(state('Rochester, Minnesota, USA'),'MN');
 assert.equal(state('Washington, DC'),'DC');
 assert.equal(state('London, UK'),'');
 assert.equal(state('Los Angeles'),'');
 const roster=JSON.parse(read('politique-federal.json'));
 assert.equal(roster.rows.filter(r=>r.office==='prez').length,1);
 assert.ok(roster.rows.every(r=>r.end>roster.asOf&&r.name));
 assert.ok(roster.rows.filter(r=>r.office==='rep').length>400);
 assert.ok(roster.rows.filter(r=>r.office==='sen').length>90);
 assert.match(desk,/r.end>today/);
 assert.match(desk,/biglwaPolitiqueDistrict:.*own\(\)/);
});

test('Mayor portraits belong to distinct city and state records',()=>{
 const {rows}=JSON.parse(read('politique-mayors.json'));
 assert.ok(rows.length>=50);
 assert.equal(new Set(rows.map(r=>r.city+'|'+r.state)).size,rows.length);
 const rochesters=rows.filter(r=>r.city==='Rochester');
 assert.ok(rochesters.some(r=>r.state==='Minnesota'));
 assert.ok(rochesters.some(r=>r.state==='New York'));
 assert.notEqual(rochesters[0].portrait,rochesters[1].portrait);
 for(const row of rows){
  assert.ok(row.name&&row.source.startsWith('https://'));
  assert.match(row.portrait,/^[a-z0-9-]+\.(jpg|png)$/);
  assert.ok(read('assets/mayors/'+row.portrait).length>500);
  assert.ok(row.credit.startsWith('https://'));
 }
});

test('Studio civic thumbnail uses compact layered styles without changing full desk',()=>{
 const css=read('politc-werk-20261114.css'),desk=read('politc-research-desk-20261113.js');
 const compact=css.slice(css.indexOf('/* Studio-only civic thumbnail.'));
 assert.match(compact,/@layer studioControls\s*\{/);
 assert.match(compact,/\.politique-thumbnail-location select\{width:100%!important/);
 assert.match(compact,/color:var\(--civic-ink\)!important;-webkit-text-fill-color:var\(--civic-ink\)!important/);
 assert.match(compact,/\.politique-leaders-compact \.politique-mayor\{[\s\S]*?background:transparent!important;border:0!important/);
 assert.match(compact,/width:40px!important;height:48px!important/);
 assert.match(desk,/locationPicker\(true\)/);
 assert.match(desk,/trackers\.open=wasNationalOpen/);
 assert.match(desk,/open\.dataset\.open='politc'/);
});

test('California governor result cards use certified official totals and results sources',()=>{
 const pages=read('module-pages.js');
 assert.ok(pages.includes('8,746,867'));
 assert.ok(pages.includes('4,574,419'));
 assert.ok(pages.includes('65.7%'));
 assert.ok(pages.includes('34.3%'));
 assert.ok(pages.includes('certified December 11, 2026'));
 assert.ok(pages.includes('/general-election-november-3-2026/statement-vote'));
 assert.ok(pages.includes('19-sov-certificate.pdf'));
});


test('Politique masthead places the daily quote on the left and section navigation on the right',()=>{
 const research=read('politc-research-desk-20261113.js');
 const styles=read('politc-werk-20261114.css');
 assert.doesNotThrow(()=>new vm.Script(research));
 assert.match(research,/politique-section-rail/);
 assert.match(research,/rail\.append\(nav\)/);
 assert.match(research,/rail\.insertBefore\(quoteCard,nav\)/);
 assert.ok(styles.includes('grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr)'));
 assert.ok(styles.includes('justify-self:end!important'));
 assert.ok(styles.includes('@media(max-width:760px)'));
 for(const path of shells){
  const shell=read(path);
  assert.ok(shell.includes('politc-research-desk-20261113.js?v=')&&shell.includes('headerlayout=20261230-1'));
  assert.ok(shell.includes('politc-werk-20261114.css?v=')&&shell.includes('headerlayout=20261230-1'));
 }
});
