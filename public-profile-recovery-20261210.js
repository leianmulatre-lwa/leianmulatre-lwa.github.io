// Fail closed: never mount the legacy seeded Studio or restore the viewer's private data.
export async function renderPublicRecovery(handle){
 window.__biglwaPublicStorageView=true;
 document.documentElement.classList.add('biglwa-preview-mode');
 document.documentElement.classList.remove('biglwa-startup-protected');
 document.body.className='';document.body.replaceChildren();
 const main=document.createElement('main');main.style.cssText='max-width:680px;margin:8vh auto;padding:24px;color:#fff7eb;background:#301018;border:1px solid #ba8b75;border-radius:8px;font:15px/1.5 system-ui';
 const title=document.createElement('h1');title.textContent='@'+handle;const status=document.createElement('p');status.textContent='Loading public profile…';status.setAttribute('role','status');
 const retry=document.createElement('a');retry.href='/'+encodeURIComponent(handle)+'?preview=1';retry.textContent='Open full Studio again';retry.style.color='#ffcead';
 main.append(title,status,retry);document.body.append(main);document.body.style.background='#27060e';
 let deadline;
 try{
  const lookup=async()=>{
   await import('/firebase-directory.js?v=20261210-public-recovery');
   return window.BigLWAUserDirectory.loadPublicProfile(handle);
  };
  const profile=await Promise.race([lookup(),new Promise(resolve=>{deadline=setTimeout(()=>resolve(null),8000)})]);
 if(!profile?.uid||String(profile.username).toLowerCase()!==handle)throw Error('Directory unavailable');
 title.textContent=(profile.name||handle)+' · @'+handle;
 status.textContent=profile.accountVisibility==='private'?'This Studio is private.':'Public profile · full Studio temporarily unavailable.';
 if(profile.accountVisibility!=='private'){
  const bio=document.createElement('p');bio.textContent=String(profile.bio||'');const place=document.createElement('p');place.textContent=String(profile.location||'');main.insertBefore(bio,retry);main.insertBefore(place,retry);
  if(profile.profilePhotoUrl){const image=document.createElement('img');image.src=profile.profilePhotoUrl;image.alt='Profile picture';image.style.cssText='width:90px;height:90px;object-fit:cover;border-radius:50%';main.insertBefore(image,title)}
  if(profile.website){try{const u=new URL(/^https?:\/\//i.test(profile.website)?profile.website:'https://'+profile.website);if(u.protocol==='https:'&&!u.username&&!u.password){const site=document.createElement('a');site.href=u.href;site.textContent=u.hostname;site.rel='noopener noreferrer';site.target='_blank';site.style.cssText='display:block;color:#ffcead;margin-bottom:12px';main.insertBefore(site,retry)}}catch{}}
 }
 }catch{status.textContent='The public directory could not be reached, or this profile does not exist. No private account data has been loaded.'}finally{clearTimeout(deadline)}
}
