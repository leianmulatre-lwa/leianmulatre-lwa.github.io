const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage({viewport:{width:960,height:660}});page.setDefaultTimeout(4000);
page.on('pageerror',e=>console.error(e));const html='<meta charset=utf-8><link rel=stylesheet href="/studio-views.css"><style>.masonry{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.card{position:relative;background:tan;min-height:210px}.biglwa-spatial-target{pointer-events:none}body{background:#222}</style><script>window.__biglwaIdentity={uid:"fixture"}</script><div id=studioApp><aside class=sidebar style="position:fixed;right:0;top:0;width:100px;z-index:50"><div class=sidebar-top><button id=sidebarCollapse>Hide</button></div></aside><div class=main><select id=lwaStudioView><option>grid</option><option>slide</option><option>icons</option></select><button id=lwaNewFolder>New</button><div class=masonry>'+['Journal','Archive','Tunes','Booth','Calendar','Library'].map((n,i)=>'<section class=card data-widget-id="'+n+'" data-widget-label="'+n+'"><button data-studio-drag-handle>move</button><span>'+n+'</span><div class=card-icon>♬</div></section>').join('')+'</div></div></div><script src="/studio-views.js"></script><script src="/studio-spatial-drag-20261029.js"></script>';
await page.route('**/*',r=>{const path=new URL(r.request().url()).pathname.slice(1);if(!path)return r.fulfill({contentType:'text/html',body:html});if(!fs.existsSync(path))return r.abort();return r.fulfill({path})});await page.goto('https://biglwa.com/');
const $=s=>page.locator(s),move=async()=>{await $('[data-studio-drag-handle]').first().hover();await page.mouse.down();await page.mouse.move(460,137,{steps:7})};
await move();await page.waitForTimeout(1200);assert.equal(await $('.sv-cue').count(),0);await $('.sv-cue').waitFor();await page.mouse.up();await $('.sv-dialog').waitFor();
await $('.sv-fields input').first().fill('Portfolio');await $('input[type=color]').fill('#cb4666');await $('.sv-dialog .sv-primary').click();await page.reload();await $('.sv-cover').waitFor();assert.match(await $('.sv-cover').innerText(),/Portfolio/);assert.equal(await $('.card:visible').count(),5);
// Reproduce the MyFeed curtain that previously showed through the folder.
await page.addStyleTag({path:'studio-myfeed-filmstrip-20261029.css'});
await $('[data-sv-anchor]').evaluate(w=>w.id='feed');
assert.equal(await $('[data-sv-anchor]').evaluate(w=>getComputedStyle(w).backgroundImage),'none');
assert.equal(await $('[data-sv-anchor]').evaluate(w=>getComputedStyle(w).backgroundColor),'rgba(0, 0, 0, 0)');
assert.equal(await $('[data-sv-anchor]>.card-icon').isVisible(),false);
for(const width of [1180,480,390]){
 await page.setViewportSize({width,height:700});
 await page.locator('.masonry').evaluate((m,n)=>m.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))',width<500?2:3);
 const card=await $('[data-sv-anchor]').boundingBox();
 const box=await $('.sv-shell').boundingBox(),art=await $('.sv-cover .sv-folder').boundingBox(),lights=await $('.sv-lights').boundingBox();
 assert(Math.abs(card.width-box.width)<1&&Math.abs(card.x-box.x)<1);
 assert(Math.abs(box.width-art.width)<1&&Math.abs(box.height-art.height)<1);
 assert(lights.x>=box.x+box.width*.55&&lights.x+lights.width<=box.x+box.width);
 assert.equal(await $('.sv-lights button:visible').count(),3);
 assert.equal(await $('.sv-folder').first().evaluate(n=>getComputedStyle(n,'::after').backgroundImage.includes('176deg')),false);
}
await $('.sv-green').click();await $('.sv-dialog .sv-close').click();
const fullHeight=(await $('.sv-cover').boundingBox()).height;
await $('.sv-yellow').click();await $('.sv-shell.is-folded').waitFor();assert((await $('.sv-cover').boundingBox()).height<fullHeight);
await $('.sv-red').click();await $('.sv-cover').waitFor({state:'detached'});await page.reload();await $('.sv-restore').click();await $('.sv-cover').waitFor();
await page.setViewportSize({width:960,height:660});
await $('#lwaStudioView').selectOption('slide');await $('.sv-slide').waitFor();assert.equal(await $('.masonry[data-sv-slide] .card:visible').count(),5);assert.equal(await $('.masonry[data-sv-slide] .sv-lights button:visible').count(),3);assert.equal(await $('.masonry').evaluate(n=>getComputedStyle(n).backgroundImage),'none');await $('[aria-label="Next widget"]').click();await page.waitForFunction(()=>document.querySelector('.sv-foot').textContent.includes('2 / 5'));
await $('#lwaStudioView').selectOption('icons');await $('.sv-icons .sv-tile').first().click();await $('.sv-menu').waitFor();await page.reload();await $('.sv-icons').waitFor();await $('#lwaStudioView').selectOption('grid');await $('.sv-cover').click();
assert.equal(await $('.sv-contents .sv-list button').count(),2);
assert.equal(await $('.sv-fields').count(),0);
await $('.sv-edit').click();await page.getByText('Ungroup').click();await page.waitForTimeout(250);assert.equal(await $('.card:visible').count(),6);await $('#lwaNewFolder').click();await $('.sv-choices input').first().check();await $('.sv-primary').click();await $('.sv-cover').waitFor();await $('#lwaSidebarAdd').click();await page.getByRole('button',{name:'Clipboard / Portfolio'}).click();
await $('.sv-fields input').first().fill('Uploaded portfolio');
await $('.sv-media-picker').setInputFiles(['art.png','art2.png','art3.png'].map(name=>({name,mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64')})));
await $('.sv-primary').click();await page.getByText('Uploaded portfolio',{exact:true}).waitFor();await page.reload();
await page.waitForFunction(()=>document.querySelectorAll('.sv-portfolio-embed img').length===3);await page.getByText('Uploaded portfolio',{exact:true}).click();await $('.sv-contents .sv-media-preview').first().waitFor();assert.deepEqual(await $('.sv-contents .sv-media-name').allTextContents(),['art.png','art2.png','art3.png']);
await $('.sv-adjust-image').first().click();await $('.sv-crop-stage').waitFor();await page.waitForFunction(()=>document.querySelector('.sv-crop-source')?.naturalWidth>0);await $('.sv-crop-grip[data-corner="se"]').waitFor();
const readCropRect=()=>$('.sv-crop-selection').evaluate(n=>({x:parseFloat(n.style.left),y:parseFloat(n.style.top),w:parseFloat(n.style.width),h:parseFloat(n.style.height)}));
async function dragCropCorner(corner,dx,dy){
 const grip=await $(`.sv-crop-grip[data-corner="${corner}"]`).boundingBox();assert(grip,'Visible '+corner+' crop handle');
 const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
 assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset?.corner||null,{x,y}),corner,'The '+corner+' handle receives the pointer');
 const before=await readCropRect();
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:5});
 const during=await readCropRect();
 assert(during.w<before.w-1&&during.h<before.h-1,corner+' corner resizes both crop dimensions');
 await page.mouse.up();
 const ended=await readCropRect();
 await page.mouse.move(x+dx*2+17,y+dy*2+17,{steps:3});await page.waitForTimeout(60);
 assert.deepEqual(await readCropRect(),ended,corner+' drag stops immediately after pointer release');
}
await dragCropCorner('se',-18,-18);await dragCropCorner('nw',18,18);await dragCropCorner('ne',-18,18);await dragCropCorner('sw',18,-18);
await $('.sv-crop-dialog .sv-primary').click();await $('.sv-contents .sv-adjust-image').first().waitFor();
await $('.sv-contents .sv-adjust-image').first().click();await page.waitForFunction(()=>document.querySelector('.sv-crop-source')?.naturalWidth>0);
const persistedCrop=await readCropRect();assert(persistedCrop.w<99&&persistedCrop.h<99,'Saved crop survives reopening the editor');await $('.sv-crop-actions button:nth-of-type(2)').click();await $('.sv-contents').waitFor();
await $('.sv-contents .sv-edit').first().click();for(let i=0;i<4;i++)await $('.sv-page-add').click();assert.equal(await $('.sv-page-add').isDisabled(),true);await $('.sv-primary').click();await $('.sv-portfolio[data-pages="5"]').waitFor();assert.equal(await $('.sv-portfolio .sv-portfolio-sheet').count(),5);assert.equal(await $('.sv-portfolio .sv-marker').count(),3);await page.reload();await $('.sv-portfolio[data-pages="5"]').waitFor();await $('.sv-portfolio .sv-page-tab').first().click();await page.waitForFunction(()=>document.querySelectorAll('.sv-portfolio-embed img').length===3);
await page.setViewportSize({width:1180,height:760});await page.evaluate(()=>{const grid=document.querySelector('.masonry'),guide=document.createElement('article');guide.className='manifesto-card is-skeleton-open';guide.style.height='230px';guide.style.display='block';grid.prepend(guide);window.dispatchEvent(new Event('biglwa:skeleton-layout-changed'))});await page.waitForFunction(()=>{const grid=document.querySelector('.masonry'),guide=grid.querySelector('.manifesto-card'),portfolio=grid.querySelector('[data-sv-standalone]:has(.sv-portfolio)');if(!guide||!portfolio)return false;const g=guide.getBoundingClientRect(),p=portfolio.getBoundingClientRect();return p.left>=g.right+10&&Math.abs(p.top-g.top)<2});const overlaps=await $('.masonry').evaluate(grid=>{const cards=[...grid.children].filter(n=>getComputedStyle(n).display!=='none').map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height);return cards.some((a,i)=>cards.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2))});assert.equal(overlaps,false,'Body stationery never overlaps pinned Key or neighboring widgets');await page.evaluate(()=>document.querySelector('.manifesto-card.is-skeleton-open')?.remove());
assert.equal(await $('#lwaSidebarCreationRow').evaluate(row=>row.parentElement.matches('aside.sidebar')),true,'creation group is outside scroll viewport');
await page.evaluate(()=>document.body.classList.add('sidebar-collapsed'));assert.equal(await $('#lwaSidebarAdd').isVisible(),false,'collapsed rail hides creation action');
await page.evaluate(()=>document.body.classList.remove('sidebar-collapsed'));assert.equal(await $('#lwaSidebarAdd').isVisible(),true,'expanded rail restores creation action');
for(const width of [960,390]){await page.setViewportSize({width,height:660});const hide=await $('#sidebarCollapse').boundingBox(),plus=await $('#lwaSidebarAdd').boundingBox();assert(Math.abs(plus.x-(hide.x+hide.width))<=1,'hide and add form one attached control');await $('#lwaSidebarAdd').click();await page.getByRole('button',{name:'Folder',exact:true}).waitFor();await $('.sv-close').click()}
// The left rail mirrors the creation row; mobile uses its normal dock order.
await page.setViewportSize({width:960,height:660});
await page.evaluate(()=>{document.getElementById('studioApp').dataset.lwaToolbarSide='left';window.dispatchEvent(new Event('biglwa:desktop-toolbar-side'))});
await page.waitForFunction(()=>document.querySelector('#lwaSidebarCreationRow').firstElementChild.id==='lwaSidebarAdd');
assert((await $('#lwaSidebarAdd').boundingBox()).x<(await $('#sidebarCollapse').boundingBox()).x);
await page.setViewportSize({width:390,height:660});
await page.waitForFunction(()=>document.querySelector('#lwaSidebarCreationRow').firstElementChild.id==='sidebarCollapse');
await page.setViewportSize({width:960,height:660});
await page.waitForFunction(()=>document.querySelector('#lwaSidebarCreationRow').firstElementChild.id==='lwaSidebarAdd');
await page.evaluate(()=>{document.getElementById('studioApp').dataset.lwaToolbarSide='right';window.dispatchEvent(new Event('biglwa:desktop-toolbar-side'))});
await page.waitForFunction(()=>document.querySelector('#lwaSidebarCreationRow').firstElementChild.id==='sidebarCollapse');
assert((await $('#lwaSidebarAdd').boundingBox()).x>(await $('#sidebarCollapse').boundingBox()).x);
await $('#lwaSidebarAdd').click();await page.getByRole('button',{name:'Sticky Note',exact:true}).click();await $('.sv-paper-sticky').waitFor();await $('.sv-paper-sticky textarea').fill('My private reminder');await $('.sv-paper-sticky textarea').blur();
await $('#lwaSidebarAdd').click();await page.getByRole('button',{name:'Check',exact:true}).click();await $('.sv-paper-check').waitFor();await $('.sv-paper-check .sv-paper-title').fill('My weekly list');await $('.sv-paper-check .sv-paper-title').blur();await $('.sv-paper-check input[aria-label="New task"]').fill('Finish artwork');await $('.sv-paper-check button[aria-label="Add task"]').click();await $('.sv-paper-check .sv-paper-row').waitFor();await $('.sv-paper-check .sv-paper-row input').check();
await $('#lwaStudioView').selectOption('slide');await $('.masonry[data-sv-slide] .sv-paper-sticky').waitFor();assert.equal(await $('.masonry[data-sv-slide] .sv-paper-check').isVisible(),true);assert.equal(await $('.masonry[data-sv-slide] [data-sv-standalone]').isVisible(),true);await page.evaluate(()=>{const guide=document.createElement('article');guide.className='manifesto-card is-skeleton-open';guide.innerHTML='<button>Skeleton Key</button>';document.querySelector('.masonry').prepend(guide);});assert.equal(await $('.manifesto-card.is-skeleton-open').isVisible(),true);await $('.sv-grid-return').click();await page.waitForFunction(()=>!document.querySelector('.masonry').hasAttribute('data-sv-slide'));await page.evaluate(()=>document.querySelector('.manifesto-card').remove());await $('#lwaStudioView').selectOption('icons');await $('.sv-icons').waitFor();await page.getByRole('button',{name:'Sticky Note',exact:true}).click();await page.getByRole('button',{name:'Open Sticky Note',exact:true}).click();await $('.sv-paper-sticky textarea').waitFor();await $('.sv-grid-return').click();await page.reload();await $('.sv-paper-check .sv-paper-row input').waitFor();assert.equal(await $('.sv-paper-sticky textarea').inputValue(),'My private reminder');assert.equal(await $('.sv-paper-check .sv-paper-title').inputValue(),'My weekly list');assert.equal(await $('.sv-paper-check .sv-paper-row input').isChecked(),true);
await page.evaluate(()=>{window.__biglwaIdentity.uid='second';window.dispatchEvent(new Event('biglwa:account-storage-status'))});await $('.sv-paper').first().waitFor({state:'detached'});await $('.sv-cover').waitFor({state:'detached'});console.log('PASS hold, release, color, reload, slide, icons, ungroup, keyboard creation, account change');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
