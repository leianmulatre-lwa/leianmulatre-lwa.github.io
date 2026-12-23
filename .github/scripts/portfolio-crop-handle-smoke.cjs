const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage({viewport:{width:960,height:660}});page.setDefaultTimeout(7000);
page.on('pageerror',e=>console.error(e));
const html='<meta charset=utf-8><link rel=stylesheet href="/studio-views.css"><style>.masonry{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.card{position:relative;background:tan;min-height:210px}.biglwa-spatial-target{pointer-events:none}body{background:#222}</style><script>window.__biglwaIdentity={uid:"fixture"}</script><div id=studioApp><aside class=sidebar style="position:fixed;right:0;top:0;width:100px;z-index:50"><div class=sidebar-top><button id=sidebarCollapse>Hide</button></div></aside><div class=main><select id=lwaStudioView><option>grid</option><option>slide</option><option>icons</option></select><button id=lwaNewFolder>New</button><div class=masonry>'+['Journal','Archive','Tunes','Booth','Calendar','Library'].map(n=>'<section class=card data-widget-id="'+n+'" data-widget-label="'+n+'"><button data-studio-drag-handle>move</button><span>'+n+'</span><div class=card-icon>♬</div></section>').join('')+'</div></div></div><script src="/studio-views.js"></script><script src="/studio-spatial-drag-20261029.js"></script>';
await page.route('**/*',r=>{const path=new URL(r.request().url()).pathname.slice(1);if(!path)return r.fulfill({contentType:'text/html',body:html});if(!fs.existsSync(path))return r.abort();return r.fulfill({path})});
await page.goto('https://biglwa.com/');
const $=s=>page.locator(s);
await $('[data-studio-drag-handle]').first().hover();await page.mouse.down();await page.mouse.move(460,137,{steps:7});await page.waitForTimeout(1200);await $('.sv-cue').waitFor();await page.mouse.up();await $('.sv-dialog').waitFor();
await $('.sv-fields input').first().fill('Portfolio');await $('input[type=color]').fill('#cb4666');await $('.sv-dialog .sv-primary').click();await page.reload();await $('.sv-cover').waitFor();
await $('.sv-cover').click();await $('.sv-contents').waitFor();await page.getByRole('button',{name:'Edit folder'}).click();await page.getByText('Ungroup').click();await page.waitForTimeout(250);assert.equal(await $('.card:visible').count(),6);
await $('#lwaNewFolder').click();await $('.sv-choices input').first().check();await $('.sv-primary').click();await $('.sv-cover').waitFor();await $('#lwaSidebarAdd').click();await page.getByRole('button',{name:'Clipboard / Portfolio'}).click();
await $('.sv-fields input').first().fill('Uploaded portfolio');
await $('.sv-media-picker').setInputFiles(['art.png','art2.png','art3.png'].map(name=>({name,mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64')})));
await $('.sv-primary').click();await page.getByText('Uploaded portfolio',{exact:true}).waitFor();await page.reload();
await page.waitForFunction(()=>document.querySelectorAll('.sv-portfolio-embed img').length===3);await page.getByText('Uploaded portfolio',{exact:true}).click();await $('.sv-contents .sv-media-preview').first().waitFor();
await $('.sv-adjust-image').first().click();await $('.sv-crop-stage').waitFor();await page.waitForFunction(()=>document.querySelector('.sv-crop-source')?.naturalWidth>0);await $('.sv-crop-grip[data-corner="se"]').waitFor();
const readCropRect=()=>$('.sv-crop-selection').evaluate(n=>({x:parseFloat(n.style.left),y:parseFloat(n.style.top),w:parseFloat(n.style.width),h:parseFloat(n.style.height)}));
async function dragCropCorner(corner,dx,dy){
 const grip=await $('.sv-crop-grip[data-corner="'+corner+'"]').boundingBox();assert(grip,'Visible '+corner+' crop handle');
 const x=grip.x+grip.width/2,y=grip.y+grip.height/2;
 assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset?.corner||null,{x,y}),corner,'The '+corner+' handle receives the pointer');
 const before=await readCropRect();await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:5});
 const during=await readCropRect();assert(during.w<before.w-1&&during.h<before.h-1,corner+' corner resizes crop');
 await page.mouse.up();const ended=await readCropRect();await page.mouse.move(x+dx*2+17,y+dy*2+17,{steps:3});await page.waitForTimeout(60);
 assert.deepEqual(await readCropRect(),ended,corner+' drag stops after release');
}
await dragCropCorner('se',-18,-18);await dragCropCorner('nw',18,18);await dragCropCorner('ne',-18,18);await dragCropCorner('sw',18,-18);
await $('.sv-crop-dialog .sv-primary').click();await $('.sv-contents .sv-adjust-image').first().waitFor();await $('.sv-contents .sv-adjust-image').first().click();await page.waitForFunction(()=>document.querySelector('.sv-crop-source')?.naturalWidth>0);
const persisted=await readCropRect();assert(persisted.w<99&&persisted.h<99,'Saved crop persists when editor reopens');await $('.sv-crop-actions button:nth-of-type(2)').click();await $('.sv-contents').waitFor();
console.log('PASS Portfolio crop: all four corners resize, pointer capture releases, saved crop persists');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});