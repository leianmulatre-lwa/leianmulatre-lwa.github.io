const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const veve=fs.readFileSync('veve.js','utf8'),comments=fs.readFileSync('viewer-comments-20261201.js','utf8'),css=fs.readFileSync('veve.css','utf8');
const dialog=veve.slice(veve.indexOf('  function viewDialog(){'),veve.indexOf('  function saveDialog(){'));
const media=veve.slice(veve.indexOf('  function openMedia(post){'),veve.indexOf('  function openGame(kind){')).replace(/import\('\/viewer-comments-20261201\.js\?v=2'\)/,"Promise.resolve({mountViewerComments:window.mountFixtureComments})");
const commentStyle=comments.slice(comments.indexOf('function node('),comments.indexOf('export function detachViewerComments'));
const mount=comments.slice(comments.indexOf('export function detachViewerComments'),comments.indexOf('export function openBookComments')).replaceAll('export function ','function ');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.setContent('<!doctype html><style>'+css+'</style><body class="night-mode"></body>');
   await page.evaluate(({dialog,media,commentStyle,mount})=>{
    const code=commentStyle+mount+"; const auth=async()=>{throw Error('Fixture auth disabled')}; const request=async()=>{throw Error('This post is unavailable for comments.')}; window.mountFixtureComments=mountViewerComments;";
    (0,eval)(code);
    (0,eval)("const safeUrl=x=>x||'',video=()=>'',videoEmbed=()=>'',picture=p=>p.imageUrl,usage=()=> 'under 10 public accounts',boardPin=()=>true,openBoardSaver=async()=>{},reportVeveAI=()=>{},say=()=>{};"+dialog+media+";window.openFixture=openMedia");
   },{dialog,media,commentStyle,mount});
   for(const [w,h] of [[480,780],[900,480]]){
    await page.evaluate(({w,h})=>{
     const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#7e615a"/></svg>';
     window.openFixture({id:'fixture-public',source:'pinterest',imageUrl:'data:image/svg+xml,'+encodeURIComponent(svg),sourceUrl:'https://example.com/pin',caption:'Court-side\n'+('Long caption text for wrapping and scrolling. '.repeat(18))});
    },{w,h});
    await page.waitForSelector('.biglwa-viewer-comments[data-comment-state=unavailable]');
    await page.locator('#vevePreviewStage img').evaluate(img=>img.decode());
    const boxes=await page.evaluate(()=>{
      const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height}};
      const d=document.querySelector('#biglwaVevePreview'),side=d.querySelector('.veve-viewer-side');
      return {d:r('#biglwaVevePreview'),stage:r('#vevePreviewStage'),img:r('#vevePreviewStage img'),caption:r('#vevePreviewCaption'),actions:r('#vevePreviewActions'),comments:r('.biglwa-viewer-comments'),close:r('[data-veve-close]'),scroll:d.scrollWidth-d.clientWidth,sideScroll:side.scrollWidth-side.clientWidth};
    });
    const {d,stage,img,caption,actions,comments,close}=boxes;
    assert(img.width>0&&img.height>0);assert(img.x>=stage.x-1&&img.right<=stage.right+1);
    if(viewport.width>700)assert(stage.right<=caption.x+1,'desktop columns do not overlap');
    else assert(stage.bottom<=caption.y+1,'mobile media precedes caption');
    assert(caption.bottom<=actions.y+1,'caption before actions');
    assert(actions.bottom<=comments.y+1,'actions before comments');
    assert(comments.height<230,'unavailable discussion must not reserve a tall empty panel');
    assert(close.x>=d.x&&close.right<=d.right&&close.y>=d.y);
    assert(boxes.scroll<=2&&boxes.sideScroll<=2,'no horizontal scroll');
    await page.locator('[data-veve-close]').click();
    await page.waitForFunction(()=>!document.querySelector('#biglwaVevePreview').open&&!document.querySelector('.biglwa-viewer-comments'));
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
