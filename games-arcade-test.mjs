// Arcade regression checks: an embedded website can refuse frames.
// Every game opens inside the cabinet first; an original site can still forbid framing.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const pages = readFileSync(new URL('./module-pages.js', import.meta.url), 'utf8');
const shell = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const start = pages.indexOf('  function renderGames(){');
const end = pages.indexOf('  const dykQuestions=[',start);
assert.ok(start > 0 && end > start, 'renderGames exists');
const arcade = pages.slice(start,end);
const catalogStart=pages.indexOf('  function arcadeGameCatalog(){');
assert.ok(catalogStart>=0&&catalogStart<start,'Shared game catalog exists before the Arcade renderer');
const catalog=pages.slice(catalogStart,start);

const cases=[
 ['one shared cabinet screen', (arcade.match(/id="arcadeScreen"/g)||[]).length===1],
 ['no second game cabinet', !arcade.includes('id="arcadeEmulator"')],
 ['no ARCADE wordmark image reappears', !arcade.includes('arcade-wordmark-transparent.png')],
 ['culture quiz available inside screen', arcade.includes('emulatorScreen.append(culturePanel)')],
 ['game tiles attempt in-screen game', arcade.includes('data-play-external') && arcade.includes('playGame(gameLibrary[Number(target.dataset.playExternal)])')],
 ['third-party game opens link launcher', arcade.includes('const showGameLinks=game=>')],
 ['thumbnail and provider are displayed', arcade.includes('arcade-game-cover') && arcade.includes('providerName(uri)')],
 ['restricted third-party games show honest in-cabinet launchers instead of blank iframes', arcade.includes('restrictsEmbed=uri=>') && arcade.includes('coolmathgames') && arcade.includes('nytimes') && arcade.includes('showGameLinks(game); // Third-party websites use the honest original-site launcher')],
 ['external providers have one direct official play action', arcade.includes("actions.append(createOpenLink(gameUrl") && !arcade.includes("makeAction('Local games','arcadeLocal'")],
 ['local games open in cabinet, external ones in launcher', arcade.includes('const playGame=game=>') && arcade.includes('target.origin!==location.origin') && arcade.includes('tryEmbedded();') && arcade.includes('showGameLinks(game)')],
 ['iframe uses original game URL with a compact mode for own puzzles', arcade.includes('frame.src=framed.href') && arcade.includes("framed.searchParams.set('embed','1')") && !arcade.includes('frame.src=proxy')],
 ['provider restrictions are not bypassed', !arcade.includes("uri.protocol!=='https:' || restrictsEmbed(uri)") && arcade.includes('providerName(uri)')],
 ['in-cabinet player keeps compact reload, fullscreen and original fallback', arcade.includes("makeAction('↻ Reload','arcadeReload'") && arcade.includes("makeAction('Fullscreen','arcadeFullscreen'") && arcade.includes("if(target.matches('[data-arcade-reload]'))")],
 ['full directory uses keyboard-accessible details and summary', arcade.includes('<details id="arcadeDirectoryDetails"><summary class="arcade-directory-toggle">') && arcade.includes('</p></details></section>')],
 ['full directory begins collapsed by default', !arcade.includes('<details id="arcadeDirectoryDetails" open') && !arcade.includes('<details open id="arcadeDirectoryDetails"')],
 ['directory game buttons route to native or provider launcher', arcade.includes('data-directory-play>') && arcade.includes('()=>playGame(gameLibrary[Number(button.closest(')],

 ['arcade never opens popups', !arcade.includes('window.open(') && !arcade.includes('arcadePopup')],
 ['external references open separately while local games stay in studio', arcade.includes("link.target=uri.origin===location.origin?'_self':'_blank'")],
 ['links remain visible inside the cabinet', arcade.includes('arcade-game-quicklinks')],
 ['miniclip official web destinations',catalog.includes("title:'8 Ball Pool'") && catalog.includes("title:'Agar.io'") && catalog.includes('https://8ballpool.com/en/game') && catalog.includes('https://agar.io/')],
 ['connected avatar pane',arcade.includes('biglwa-game-avatar-sidecar') && arcade.includes('biglwaGameAvatarLive') && arcade.includes('[data-game-avatar-edit]')],
 ['game preview can be restored', arcade.includes("if(target.matches('[data-arcade-preview]')){if(selectedGame)showGameLinks(selectedGame)")],
 ['quit restores animated carousel', arcade.includes('emulatorScreen.innerHTML=previewMarkup')],
 ['media loads from same site', arcade.includes("cover.src=game.image")],
 ['Y8 iframe aspect is 4:3 and consistent with its original canvas', arcade.includes("emulatorScreen.dataset.gameRatio=game.provider==='Y8'?'4:3':'wide'")],
 ['no yellow attempt banner or duplicate Other games button', !arcade.includes('Live website attempted') && !arcade.includes("makeAction('Other games'")],
 ['featured carousel uses three balanced columns', arcade.includes('featuredColumns') && arcade.includes('items.concat(items)') && arcade.includes('track(featuredColumns[0])')],
 ['categories group games without cloning original entries', arcade.includes("data-arcade-group") && arcade.includes("data-arcade-category") && arcade.includes("arcadeCategories.map(category")],
 ['Y8 publisher-list embeds use only allowlisted Y8 host', arcade.includes("game.launch==='embed'") && arcade.includes("target.hostname==='www.y8.com'") && arcade.includes("target.pathname")],
 ['Y8 retains official original game-page fallback', arcade.includes("game.original?new URL(game.original):uri")],
 ['searchable grouped Y8 directory preserves full native Arcade', arcade.includes('arcadeY8Search') && arcade.includes('arcadeY8Category') && arcade.includes('arcade-category-group') && arcade.includes('refreshDirectory') && arcade.includes('games.map(seeAlso)')],
 ['Y8 publisher catalog is added to existing game library', catalog.includes('window.BigLWAY8EmbedCatalog') && catalog.includes('gameLibrary.push(...y8Games.map') && arcade.includes('const gameLibrary=arcadeGameCatalog()')],
 ['Y8 manifest loads before original Games runtime', shell.indexOf('y8-embeds-20261112.js')>0 && shell.indexOf('y8-embeds-20261112.js')<shell.indexOf('module-pages.js?v=')],
 ['updated script version used', shell.includes('module-pages.js?v=')]
];
let failed=0;
for (const [name,ok] of cases){
 console.log((ok?'PASS':'FAIL')+' '+name);
 if(!ok)failed++;
}
assert.equal(failed,0,failed+' arcade regressions');
console.log(cases.length+' checks passed');
