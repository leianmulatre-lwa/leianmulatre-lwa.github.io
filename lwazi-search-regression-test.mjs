import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const search = readFileSync(new URL('./user-search-results.js', import.meta.url), 'utf8');

assert.match(search, /bl-lwazi-button/, 'Lwazi assistant button is required');
assert.match(search, /take me to journal/, 'Journal navigation command is required');
assert.match(search, /BigLWA users/, 'User result section is required');
assert.match(search, /Books/, 'Book result section is required');
// Herstory is an editorial feed, not a duplicate of general history or politics.
assert.match(search, /women=wikiCards\.filter\(x=>x\.woman&&\(x\.type==='person'\|\|x\.type==='politics'\)\)/, 'Herstory biographies must use the women-specific source filter');
assert.match(search, /var herstory=\[\.\.\.women,\.\.\.\(isSocialGreeting\?\[\]:herstoryYouthStories\(/, 'Herstory must combine filtered biographies with curated youth stories');
assert.match(search, /BigLWADiscoveryExtras\?\.herstoryCards\(/, 'Herstory must include its dedicated editorial sources');
assert.match(search, /section\('Herstory',herstory,'herstory'\)/, 'Herstory renders only its dedicated result collection');
assert.match(search, /section\('Public Figures & Politics',figures,/,'Politics and public figures share their own section');
assert.match(search, /section\('Research & culture',general,/,'General research stays outside Herstory');
assert.doesNotMatch(search, /section\('Herstory',\[\.\.\.people,\.\.\.general\]/, 'Never mix unfiltered public figures and general history into Herstory');
assert.match(search, /Public Sqwidz/, 'Social publishing result section is required');
assert.match(search, /openlibrary\.org\/search\.json/, 'Book discovery source is required');
assert.match(search, /en\.wikipedia\.org\/w\/api\.php/, 'History and politics research source is required');
assert.match(search, /control\.click/, 'Widget commands must activate existing Studio controls');
assert.match(search, /position:relative/, 'Search results must participate in page flow');
assert.match(search, /insertAdjacentElement/, 'Search results must be inserted under the Studio header');
assert.match(search, /covers\.openlibrary\.org/, 'Book cards must include cover images');
assert.match(search, /wikipediaImages/, 'Research cards must request embedded images');
assert.match(search, /__biglwaAskLwazi/, 'Lwazi must support an existing AI integration hook');
assert.match(search, /LanguageModel/, 'Lwazi must support browser AI when available');
assert.match(search, /lwazi-source-library-v02\.json/, 'Lwazi must load the versioned public source library');
assert.match(search, /sourceLibraryMatches/, 'Library results must be ranked by query relevance');
assert.match(search, /Community and academic research/, 'Community-centered sources must be visibly labeled');
assert.match(search, /bl-search-category-nav/, 'Lwazi must provide compact widget-style result category tabs');
assert.match(search, /data-bl-match="users"/, 'People search tab must be available');
assert.match(search, /extraTabs/, 'Expanded images, combined places and maps, Herstory and widgets tabs must be available');
assert.match(search, /var extraTabs=\[\['images','Images'\],\['places','Places & Maps'\],\['herstory','Herstory'\],\['widgets','Widgets'\],\['games','Games'\]\]/, 'Use one combined Places & Maps tab and rename History to Herstory');
assert.doesNotMatch(search, /\['jobs','Jobs'\]/, 'Werk stays outside Lwazi search');
assert.doesNotMatch(search, /\['videos','▶','Videos'\]/, 'Videos belongs to Stream, not a separate category');
assert.match(search, /\.bl-search-category-nav button\{[^}]*border-radius:0!important/, 'Categories must be text tabs instead of rounded pills');
assert.match(search, /\.bl-search-category-nav button\.is-active/, 'The selected tab must be visibly underlined');
assert.match(search, /--aura-rgb/, 'Tab indicator must honor the user aura');
assert.match(search, /safeX=side&&!rightSide\?bounds\.right\+12:parent\.left\+12/, 'Search results track the current Skeleton Key width on either side');
assert.doesNotMatch(search, /alignedX=searchBounds/, 'Collapsed Skeleton Key must reclaim the unused search-field gutter');
assert.match(search, /\.bl-search-panel>\.bl-search-category-nav\{order:-3!important/, 'Search categories must sit directly under the header search bar');
assert.match(search, /bl-search-tab-symbol/, 'Every search category uses a consistent icon slot');
assert.match(search, /feed-symbol-generated\.png/, 'Images uses the actual MyFeed symbol');
assert.match(search, /sectionSymbol\('All'\)/, 'All tab uses the Veve discovery symbol');
assert.match(search, /\['images','Images'\]/, 'Images tab resolves the MyFeed symbol through canonical category mapping');
assert.match(search, /data-bl-match="all"/, 'All discovery tab is available');
assert.match(search, /bl-herstory-symbol/, 'Herstory books icon gets horizontal treatment');
assert.doesNotMatch(search, /Explore BIG LWA and beyond/, 'Do not restore the duplicate assistant heading');
assert.match(search, /__biglwaLwaziDeepThinking/, 'Aura Lwazi control enables deeper thinking');
assert.match(search, /sectionSymbol\(tab\[1\]\)/, 'Extra search categories must resolve their own canonical icons');
assert.match(search, /politc-nyame-baatanpa\.svg/, 'Politics uses the canonical Politic symbol');
assert.match(search, /assets\/tools-hand-eye\.svg/, 'Lwazi button uses the actual hand-and-eye mark');
assert.match(search, /stroke-dasharray="3\.2 2\.1"/, 'Rainbow Lwazi ring has a stitched treatment, not a smooth circular gradient');
assert.doesNotMatch(search, /bl-lwazi-glyph">L’/, 'The deprecated Lwazi initials button must not return');
assert.match(search, /__biglwaAskLwaziImage/, 'Image upload analysis hook is preserved');
assert.match(search, /SpeechRecognition/, 'Microphone dictation remains available');
assert.match(search, /bl-search-clear/, 'Search clear control remains available');
assert.match(search, /fastLwaziResponse/, 'Only deterministic shortcuts may use the instant local path');
assert.match(search, /__biglwaLwaziConfig/, 'Lwazi must support a secure server-side provider adapter configuration');

assert.match(search, /querySelectorAll\('\.search-icon'\)\.forEach/, 'Lwazi replaces the old magnifier instead of sitting next to it');
assert.match(search, /boothSearchSymbol\(\)/, 'Image-search control uses the existing Booth symbol');
assert.match(search, /#studioApp #camera \.card-head \.card-icon/, 'Booth symbol is sourced from the actual Studio widget');
assert.doesNotMatch(search, /camera\.innerHTML='<svg viewBox=/, 'Generic camera glyph must not return');
assert.match(search, /\.bl-lwazi-button\{left:9px!important;right:auto!important/, 'Lwazi belongs at far left inside search');
assert.match(search, /\.bl-voice-button\{left:auto!important;right:84px!important/, 'Voice control stays on right between search text and Booth');
assert.match(search, /\.bl-camera-button\{position:absolute!important;left:auto!important;right:45px!important/, 'Booth image-search control is next to the mic');
assert.match(search, /\.bl-camera-button\{[^}]*border:0!important[^}]*box-shadow:none!important[^}]*background:transparent!important/, 'Booth icon stays unboxed');
assert.match(search, /\.bl-search-clear\{left:auto!important;right:7px!important/, 'Clear X remains at the far right');

assert.doesNotMatch(search,/Coffee-level processing speed|petty-level discernment|ballroom tea spill|Anytime, bookini|go get that coin|chronically online older cousin/i,'Remove canned identity caricatures, including social greetings');
assert.match(search,/var isSocialGreeting=/,'Do not run irrelevant public searches for simple conversational greetings');
assert.match(search,/if\(window\.__biglwaLwaziSearchUi\)window\.__biglwaLwaziSearchUi\.bind\(panel\)/,'Search binds actual contextual card controls');
assert.match(search,/window\.__biglwaLwaziSearchUi\.refresh\(current\)/,'Explicit user blocks apply to refreshed results');
assert.match(search,/data-lwazi-book-open="1"/,'Books pass their selected identity through the Library handoff');
assert.match(search,/BigLWABookHandoff\?\.openCard\(card\)/,'Book results call the exact-book Library handoff');
assert.match(search,/bl-search-primary-action/,'Book Library action is styled as the main Veve control');
assert.doesNotMatch(search,/<div class="bl-lwazi-answer-body"Finding/,'Answer HTML should be valid');

// Reels keep all result cards in a single scrollable row, and video thumbnails
// retain the existing in-Studio action instead of opening an external tab.
{const fs=await import('node:fs');const read=p=>fs.readFileSync(new URL('./'+p,import.meta.url),'utf8');const reels=read('user-search-results.js'),ui=read('lwazi-search-ui.js'),css=read('lwazi-search-ui.css'),extras=read('lwazi-discovery-extras.js');if(!reels.includes('bl-search-grid bl-search-reel')||!ui.includes('reel.scrollBy(')||!css.includes('flex-flow:row nowrap!important')||!extras.includes('class="bl-stream-thumb"')||!ui.includes('if(watch){watch.click();return;}'))throw Error('Search reel or thumbnail contract missing');console.log('PASS horizontal search reels and in-Studio thumbnail actions');}

{const fs=await import('node:fs');const vm=await import('node:vm');const read=p=>fs.readFileSync(new URL('./'+p,import.meta.url),'utf8');const source=read('user-search-results.js'),styles=read('lwazi-search-ui.css'),directory=read('firebase-directory.js'),header=read('studio-header-gutters-20261029.css');const a=source.indexOf('    function userCard(u){'),b=source.indexOf('    function bookCard(b){',a);const context={window:{},sectionSymbol:()=>'<span aria-hidden="true">Boo</span>',esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])};vm.runInNewContext(source.slice(a,b)+';this.render=userCard',context);const publicCard=context.render({username:'demo',name:'Demo User',auraColor:'#6688cc',bannerColor:'#ffffff',bannerRadius:8,bio:'Public bio'});assert.match(publicCard,/bl-profile-banner-result/);assert.match(publicCard,/--person-aura:#6688cc;--person-plate:#ffffff;--person-ink:#171514;--person-radius:8px/);const privateCard=context.render({username:'private',accountVisibility:'private',name:'Hidden name',bio:'Hidden bio',auraColor:'#123456',bannerColor:'#123456',profilePhotoUrl:'https://api.biglwa.com/media/profile-photo/private.jpg'});assert.doesNotMatch(privateCard,/Hidden name|Hidden bio|#123456|private\.jpg/);assert.match(directory,/bannerColor:visible\?/);assert.match(styles,/max-height:146px!important/);assert.match(styles,/flex:0 0 var\(--person-width\)!important/);assert.match(header,/margin-left:-8px!important/);console.log('PASS compact public profile banners, private data exclusion and desktop header offset');}


// Public member cards use the owner's published widget appearance and approved wallpaper,
// with a Connect mark at top-left and the BIG LWA crest at top-right.
{
 const vm=await import('node:vm');
 const source=readFileSync(new URL('./user-search-results.js',import.meta.url),'utf8');
 const styles=readFileSync(new URL('./lwazi-search-ui.css',import.meta.url),'utf8');
 const directory=readFileSync(new URL('./firebase-directory.js',import.meta.url),'utf8');
 const a=source.indexOf('    function userCard(u){'),b=source.indexOf('    function bookCard(b){',a);
 const context={window:{},sectionSymbol:()=>'<span aria-hidden="true">People</span>',esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])};
 vm.runInNewContext(source.slice(a,b)+';this.render=userCard',context);
 const card=context.render({username:'looktest',name:'Look Test',accountVisibility:'public',auraColor:'#6688cc',bannerColor:'#ffffff',bannerRadius:8,look:{
  appearance:{widgetColor:'#ead9df',widgetRadius:9,widgetOpacity:68,widgetBlur:6,widgetFinish:'frosted',widgetDepth:40,widgetShadowAngle:120,auraColor:'#6688cc'},
  wallpaper:{zoom:1.2,fit:'cover',position:'50% 35%',blur:1,overlay:12},
  wallpaperMedia:{url:'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/wallpaper/user123/cover.webp',kind:'image'}
 }});
 assert.match(card,/data-widget-finish="frosted"/);
 assert.match(card,/bl-profile-wallpaper-layer/);
 assert.match(card,/media\/wallpaper\/user123\/cover\.webp/);
 assert.match(card,/bl-profile-connect-icon/);
 assert.match(card,/<svg viewBox="0 0 24 24"/);
 assert.match(card,/class="bl-profile-emblem"[^>]*aria-label="BIG LWA member"/);
 assert.match(card,/--person-widget-opacity:68%/);
 assert.match(card,/--person-widget-blur:6px/);
 assert.match(card,/--person-wallpaper-position:50% 35%/);
 const privateCard=context.render({username:'private',name:'Hidden name',accountVisibility:'private',auraColor:'#123456',bannerColor:'#123456',profilePhotoUrl:'https://api.biglwa.com/media/profile-photo/private.jpg',look:{
  appearance:{widgetColor:'#123456',auraColor:'#123456'},wallpaperMedia:{url:'https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/wallpaper/private/secret.jpg',kind:'image'}
 }});
 assert.doesNotMatch(privateCard,/Hidden name|#123456|private\.jpg|secret\.jpg|bl-profile-wallpaper-layer/);
 assert.match(privateCard,/bl-profile-connect-icon/);
 assert.match(privateCard,/bl-profile-emblem/);
 assert.match(source,/title==='BigLWA users'\?'<span class="bl-profile-section-emblem"/);
 assert.match(styles,/bl-profile-connect-icon svg/);
 assert.match(styles,/right:11px!important;top:6px!important/);
 assert.match(styles,/bl-profile-section-emblem/);
 assert.match(directory,/look:visible\?\{appearance,wallpaper,wallpaperMedia\}:null/);
 assert.match(directory,/rawMedia\.state==='approved'/);
 assert.match(directory,/media.*wallpaper/);
 console.log('PASS public profile cards inherit widget appearance and approved wallpaper; both corner icons render; private look/media stay hidden');
}
