import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
test('Portfolio cover cycles a three-image window through every picture on the selected page',()=>{
 const source=read('studio-views.js'),css=read('studio-views.css');
 const start=source.indexOf('function coverRotationWindow('),end=source.indexOf('function scheduleCoverRotation(',start);
 assert.ok(start>=0&&end>start);
 const windowFor=new Function(source.slice(start,end)+';return coverRotationWindow')();
 const photos=['a','b','c','d','e'].map(id=>({id}));
 assert.deepEqual(windowFor(photos,0).map(x=>x.id),['a','b','c']);
 assert.deepEqual(windowFor(photos,1).map(x=>x.id),['b','c','d']);
 assert.deepEqual(windowFor(photos,2).map(x=>x.id),['c','d','e']);
 assert.deepEqual(windowFor(photos,4).map(x=>x.id),['e','a','b']);
 assert.match(source,/all\.length>3&&all\.every\(item=>String\(item\.type\|\|''\)\.startsWith\('image\/'\)\)/);
 assert.match(source,/prefers-reduced-motion: reduce/);
 assert.match(css,/sv-portfolio-transition-layer\.is-current/);
 assert.match(css,/sv-portfolio-transition-layer\.is-leaving/);
});
test('Portfolio cover timers are cleared when their card is removed',()=>{
 assert.match(read('studio-views.js'),/for\(const \[box,state\] of coverRotations\)if\(!box\.isConnected\)/);
});

test('signed-in owners can load already-published Portfolio media without a local cloud revision',async()=>{
 const source=read('studio-views.js');
 const start=source.indexOf('async function publishedOwnerPortfolioBlob('),end=source.indexOf('function fromCloud(',start);
 assert.ok(start>=0&&end>start);
 const block=source.slice(start,end);
 const requests=[],writes=[];
 const mediaStore=async(account,id,operation='get',blob)=>{
  if(operation==='put'){writes.push({account,id,blob});return}
  return null;
 };
 const cloudRequest=async(account,path,method='GET',body=null,publicRead=false)=>{
  requests.push({account,path,method,publicRead});
  if(path.startsWith('/public/leian/'))return new Blob(['published image']);
  throw Error('Unexpected route: '+path);
 };
 const portfolioBlob=new Function('owner','ownerUsername','visitor','profileUsername','mediaStore','cloudRequest','cloudPath','Blob',block+';return portfolioBlob')(
  ()=> 'owner-1',()=> 'leian',()=>false,()=>'',mediaStore,cloudRequest,g=>'/owner/'+g.standalone,Blob
 );
 const blob=await portfolioBlob({standalone:'portfolio-1',cloudRevision:''},'owner-1',{id:'media-1',type:'image/jpeg'});
 assert.equal(await blob.text(),'published image');
 assert.deepEqual(requests,[{account:'',path:'/public/leian/portfolio-1/media-1',method:'GET',publicRead:true}]);
 assert.equal(writes.length,0);
});
test('Portfolio public fallback cannot return an unpublished file',async()=>{
 const source=read('studio-views.js');
 const start=source.indexOf('async function publishedOwnerPortfolioBlob('),end=source.indexOf('function fromCloud(',start);
 const requests=[];
 const mediaStore=async()=>null;
 const cloudRequest=async(account,path,method,body,publicRead)=>{requests.push({path,publicRead});throw Error('Media not found.')};
 const portfolioBlob=new Function('owner','ownerUsername','visitor','profileUsername','mediaStore','cloudRequest','cloudPath','Blob',source.slice(start,end)+';return portfolioBlob')(
  ()=> 'owner-1',()=> 'leian',()=>false,()=>'',mediaStore,cloudRequest,g=>'/owner/'+g.standalone,Blob
 );
 assert.equal(await portfolioBlob({standalone:'private-portfolio',cloudRevision:''},'owner-1',{id:'private-media'}),null);
 assert.deepEqual(requests,[{path:'/public/leian/private-portfolio/private-media',publicRead:true}]);
 assert.match(read('portfolio-media.js'),/m\.public===true&&m\.username===username/);
});
test('Portfolio contents expose direct downloads with MIME-appropriate filenames',()=>{
 const source=read('studio-views.js');
 const start=source.indexOf('function portfolioDownloadName('),end=source.indexOf('function mediaPreview(',start);
 assert.ok(start>=0&&end>start);
 const name=new Function(source.slice(start,end)+';return portfolioDownloadName')();
 assert.equal(name({name:'castings-1',type:'image/jpeg'}),'castings-1.jpg');
 assert.equal(name({name:'portrait.png',type:'image/jpeg'}),'portrait.png');
 assert.equal(name({name:'My / Castings',type:'video/quicktime'}),'My - Castings.mov');
 assert.match(source,/download\.href=url;download\.download=portfolioDownloadName\(m\)/);
 assert.match(source,/typeof publishedOwnerPortfolioBlob==='function'/,'Cover cards use the same safe owner fallback when their local media cache misses');
 assert.match(read('studio-views.css'),/\.sv-media-download/);
});

test('Production Studio shells request the refreshed Portfolio owner media code',()=>{
 for(const path of ['index.html','studio/index.html','404.html','live-studio-shell.html']){
  const html=read(path);
  assert.match(html,/studio-views\.js\?[^"]*ownerMediaSync=20261231-1/,path+' refreshes owner media fetch logic');
  assert.match(html,/studio-views\\.js\\?[^\"]*ownerHydrate=20261231-1/,path+' refreshes owner metadata hydration logic');
  assert.match(html,/studio-views\.css\?[^"]*portfolioDownloads=20261231-1/,path+' refreshes Portfolio controls');
 }
});

test('Owner Portfolio cloud refresh hydrates legacy metadata but preserves known local edits',()=>{
 const source=read('studio-views.js');
 const start=source.indexOf('function cloudFingerprint('),end=source.indexOf('async function publishedOwnerPortfolioBlob(',start);
 assert.ok(start>=0&&end>start);
 const helpers=new Function('portfolioPages','groupMedia',source.slice(start,end)+';return {cloudFingerprint,shouldHydrateCloudPortfolio}')(
  g=>g.pages||[],g=>g.media||[]
 );
 const existing={standalone:'portfolio-1',name:'Castings',color:'red',pages:[0],media:[{id:'media-1',type:'image/jpeg'}],cloudRevision:''};
 const row={id:'portfolio-1',revision:'revision-2'};
 assert.equal(helpers.shouldHydrateCloudPortfolio(existing,row),true,'legacy owner records without a cloud revision hydrate from the server');
 existing.cloudRevision='revision-1';
 existing.cloudFingerprint=helpers.cloudFingerprint(existing);
 assert.equal(helpers.shouldHydrateCloudPortfolio(existing,row),true,'unchanged local metadata accepts the newer cloud revision');
 existing.pages=[0,1];
 assert.equal(helpers.shouldHydrateCloudPortfolio(existing,row),false,'edits made after the known cloud snapshot are not overwritten');
 existing.cloudRevision='revision-2';
 assert.equal(helpers.shouldHydrateCloudPortfolio(existing,row),false,'matching cloud revisions need no refresh');
});
