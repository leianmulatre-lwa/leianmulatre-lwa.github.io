import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {JSDOM}=createRequire(import.meta.url)('jsdom');
const dom=new JSDOM(`<body><main id="studioApp"><header class="topbar"><div class="studio-brand-row"><span id="lwaProfileLoading"></span></div><label class="search-wrap"></label><button id="studioWeather">Weather</button><div class="top-actions"></div></header><section class="masonry"><article class="card" id="notes" data-widget-id="notes"><header class="card-head"><h2>Sqwidz</h2></header><textarea>PRIVATE DRAFT</textarea></article><article class="card" id="camera" data-widget-id="camera"><header class="card-head"><h2>Booth</h2></header><div class="contact-sheet" style="display:grid!important"><img src="/private-capture.jpg"></div></article></section></main></body>`,{url:'https://biglwa.com/leian?preview=1',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,d=w.document;
w.CSS={escape:x=>x};
w.__apps={getApps:()=>[{}]};
w.__auth={getAuth:()=>({currentUser:{uid:'owner',getIdToken:async()=>'test'},authStateReady:async()=>{}})};
w.__biglwaIdentity={uid:'owner',avatarUrl:''};
w.fetch=async()=>({ok:true,json:async()=>({uid:'owner',widgetAudience:{}})});
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
let source=readFileSync(new URL('./profile-preview-repair.js',import.meta.url),'utf8')
 .replace("import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js')",'Promise.resolve(window.__apps)')
 .replace("import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js')",'Promise.resolve(window.__auth)')
 .replace("import('/account-identity.js')",'Promise.resolve({onIdentityChange:()=>{}})')
 .replace("for(const delay of [500,1500,4000,9000])setTimeout(()=>{run();restoreMedia()},delay);",'');
w.eval(source);
d.documentElement.classList.add('biglwa-preview-mode');

// Signed-in owner: real widgets, real faces, no lock or private caption.
w.__biglwaIdentity={uid:'owner'};
w.BigLWAProfileRepair.previewFaces({uid:'owner',accountVisibility:'public',widgetAudience:{notes:'private'}});
const notes=d.querySelector('#notes');
assert.equal(notes.dataset.biglwaPublicVisible,'1');
assert.equal(notes.dataset.widgetAudience,undefined);
assert(!notes.classList.contains('public-widget-locked'));
assert.equal(notes.querySelector('.public-widget-safe-face'),null);
assert.equal(notes.querySelector('textarea').hidden,false);
assert.equal(d.querySelector('#camera .public-widget-safe-face'),null);
assert.equal(d.querySelector('#camera .contact-sheet').style.display,'grid');

// Another member still gets the sanitized public face and the private draft stays hidden.
w.__biglwaIdentity={uid:'visitor'};
w.BigLWAProfileRepair.previewFaces({uid:'owner',accountVisibility:'public',widgetAudience:{notes:'private'}});
assert(notes.classList.contains('public-widget-locked'));
assert.match(notes.querySelector('.public-widget-safe-face').textContent,/Private/);
assert.equal(notes.querySelector('textarea').hidden,true);
const camera=d.querySelector('#camera');
assert(camera.querySelector('.public-widget-safe-face'));
assert.equal(camera.querySelector('.contact-sheet').style.display,'none');

// If the owner's identity resolves after a visitor render, the real faces come back.
w.__biglwaIdentity={uid:'owner'};
w.BigLWAProfileRepair.previewFaces({uid:'owner',accountVisibility:'public',widgetAudience:{notes:'private'}});
assert.equal(notes.querySelector('.public-widget-safe-face'),null);
assert(!notes.classList.contains('public-widget-locked'));
assert.equal(notes.querySelector('textarea').hidden,false);
assert.equal(camera.querySelector('.public-widget-safe-face'),null);
assert.equal(camera.querySelector('.contact-sheet').style.display,'grid');

console.log('PASS owner preview keeps real widget content while visitors stay sanitized');
dom.window.close();
