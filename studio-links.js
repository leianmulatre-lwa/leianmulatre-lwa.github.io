(()=>{
'use strict';
function find(title,kind,author=''){
 const q=encodeURIComponent([title,author].filter(Boolean).join(' ')).replace(/'/g,'%27');
 const links=kind==='book'?[['Buy nearby','https://www.google.com/maps/search/?api=1&query=bookstores+near+me+'+q],['Borrow','https://search.worldcat.org/search?q='+q],['Buy online','https://bookshop.org/search?keywords='+q]]:[['Where to stream','https://www.justwatch.com/us/search?q='+q],['Buy nearby','https://www.google.com/maps/search/?api=1&query=DVD+stores+near+me+'+q]];
 return '<span class="title-sources">'+links.map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer" title="Search for availability">'+label+' ↗</a>').join('')+'</span>';
}
let snapshot,job;
const onAir=id=>snapshot?.expires>Date.now()&&snapshot.events.some(v=>v.id===id);
async function live(){
 if(snapshot?.expires>Date.now())return snapshot.events;
 if(!job)job=fetch('https://biglwa-studio-vault.leianmulatre-284.workers.dev/live',{cache:'no-store',signal:AbortSignal.timeout(11000)}).then(r=>r.json()).then(data=>{
  if(!Array.isArray(data.events)||!(data.expires>Date.now()))return [];
  snapshot=data;return data.events;
 }).catch(()=>[]).finally(()=>job=null);
 return job;
}
async function update(){
 if(document.hidden||!document.querySelector('#biglwaStreamGuide'))return;
 await live();
 document.querySelectorAll('[data-published-video]').forEach(slot=>{
  const status=slot.querySelector('.stream-slot-status');
  const label=onAir(slot.dataset.publishedVideo)?'● LIVE NOW':'APPROVED / PROGRAMMED';
  if(status&&status.textContent!==label)status.textContent=label;
 });
}
document.addEventListener('biglwa:module-open',e=>{if(e.detail?.key==='stream')update()});
document.addEventListener('visibilitychange',update);setInterval(update,30000);
window.StudioLinks={find,live,onAir};
})();
