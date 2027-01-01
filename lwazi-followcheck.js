/* BIG LWA · FollowCheckR
 * Reads the member's existing Instagram Professional session from Orbit.
 * Meta's official API provides account totals, not an account-wide relationship
 * directory or an arbitrary unfollow mutation. No export files or credentials
 * are requested, and no follow/unfollow write is attempted.
 */
const API_BASE='https://biglwa-instagram-api.leianmulatre-284.workers.dev';
const FIREBASE_CONFIG={
  apiKey:'AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',
  authDomain:'biglwa.firebaseapp.com',
  projectId:'biglwa',
  appId:'1:83232670555:web:e04927b20458390b3b507e'
};
const FIREBASE_VERSION='12.18.0';

function addStyles(){
  if(document.querySelector('link[data-lwazi-followcheck-css]'))return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href='/lwazi-followcheck.css?v=20261231-inline-1';
  link.dataset.lwaziFollowcheckCss='1';
  document.head.append(link);
}
function countText(value){
  if(value===null||value===undefined||value==='')return 'Not returned';
  const number=Number(value);
  return Number.isFinite(number)&&number>=0?number.toLocaleString():'Not returned';
}
function setStatus(node,message,kind='info'){
  node.textContent=message;
  node.dataset.state=kind;
}
function errorMessage(error){
  const message=String(error?.message||'');
  if(/Failed to fetch|NetworkError|Load failed/i.test(message)){
    return 'Could not reach the existing Instagram connection service. Check your connection and try again.';
  }
  return message||'The account check could not be completed.';
}
async function signedInUser(){
  const [firebase,authModule]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/'+FIREBASE_VERSION+'/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/'+FIREBASE_VERSION+'/firebase-auth.js')
  ]);
  const app=firebase.getApps()[0]||firebase.initializeApp(FIREBASE_CONFIG);
  const auth=authModule.getAuth(app);
  await auth.authStateReady();
  return auth.currentUser;
}

export function mountLwaziFollowCheck(root){
  if(!root||root.dataset.followcheckMounted==='1')return;
  root.dataset.followcheckMounted='1';
  addStyles();
  root.innerHTML=
    '<section class="lwazi-followcheck-shell" aria-labelledby="lwaziFollowCheckTitle">'+
      '<header class="lwazi-followcheck-head">'+
        '<div><span class="lwazi-followcheck-eyebrow">FOLLOWCHECKR · INSTAGRAM / META</span>'+
        '<h2 id="lwaziFollowCheckTitle">Your account, checked.</h2>'+
        '<p>Uses the Instagram Professional account already connected in Orbit. No export upload, username form or Instagram password.</p></div>'+
        '<button class="lwazi-followcheck-close" type="button" data-followcheck-close aria-label="Close FollowCheckR">×</button>'+
      '</header>'+
      '<div class="lwazi-followcheck-toolbar">'+
        '<button class="lwazi-followcheck-primary" id="lwaziFollowCheckSync" type="button">Check Orbit connection ↻</button>'+
        '<button class="lwazi-followcheck-secondary" id="lwaziFollowCheckOrbit" type="button">Open Orbit</button>'+
        '<span class="lwazi-followcheck-status" id="lwaziFollowCheckStatus" role="status" aria-live="polite">Ready to check your existing connection.</span>'+
      '</div>'+
      '<section class="lwazi-followcheck-live" aria-label="Live Instagram totals">'+
        '<div class="lwazi-followcheck-account"><small>CONNECTED ACCOUNT</small><strong id="lwaziFollowCheckHandle">Not checked</strong><span id="lwaziFollowCheckCheckedAt">Live profile read has not run yet.</span></div>'+
        '<div class="lwazi-followcheck-metrics">'+
          '<article><small>FOLLOWERS</small><strong id="lwaziFollowCheckFollowers">—</strong><span>Meta account total</span></article>'+
          '<article><small>FOLLOWING</small><strong id="lwaziFollowCheckFollowing">—</strong><span>Meta account total</span></article>'+
        '</div>'+
      '</section>'+
      '<section class="lwazi-followcheck-capabilities" aria-label="Meta API capabilities">'+
        '<div class="lwazi-followcheck-section-title"><span>WHAT THE CONNECTION CAN DO</span><small>DOCUMENTED API ACCESS</small></div>'+
        '<div class="lwazi-followcheck-capability"><b class="available">Available</b><div><strong>Follower and following totals</strong><p>Meta exposes both aggregate totals for the connected professional account: followers_count and follows_count. These totals do not include the account names.</p></div></div>'+
        '<div class="lwazi-followcheck-capability"><b class="unavailable">Not available</b><div><strong>Full followers / following usernames</strong><p>The official API has no followers or following list edge for this account. A permission upgrade does not expose the usernames needed to calculate non-mutual follows.</p></div></div>'+
        '<div class="lwazi-followcheck-capability"><b class="unavailable">Not available</b><div><strong>Unfollow directly from BIG LWA</strong><p>Meta does not document a general unfollow action in this API. BIG LWA will not replay private Instagram app requests or use your session to bypass that restriction.</p></div></div>'+
        '<div class="lwazi-followcheck-capability"><b class="limited">Separate capability</b><div><strong>Messaging and comment access</strong><p>Your existing messaging and comment permissions cover supported conversations and comments. They do not unlock a complete follower/following directory.</p></div></div>'+
      '</section>'+
      '<footer class="lwazi-followcheck-foot">Your Orbit session is used for this read only. Access tokens are not displayed or saved by FollowCheckR. No unfollow action is sent.</footer>'+
    '</section>';

  const sync=root.querySelector('#lwaziFollowCheckSync');
  const orbit=root.querySelector('#lwaziFollowCheckOrbit');
  const status=root.querySelector('#lwaziFollowCheckStatus');
  const handle=root.querySelector('#lwaziFollowCheckHandle');
  const followers=root.querySelector('#lwaziFollowCheckFollowers');
  const following=root.querySelector('#lwaziFollowCheckFollowing');
  const checkedAt=root.querySelector('#lwaziFollowCheckCheckedAt');
  let busy=false;

  async function checkConnection(){
    if(busy)return;
    busy=true;
    sync.disabled=true;
    sync.textContent='Checking Orbit…';
    setStatus(status,'Checking your signed-in BIG LWA account and saved Orbit session…');
    try{
      const user=await signedInUser();
      if(!user)throw new Error('Sign in to your BIG LWA account first, then return to Lwazi.');
      const firebaseToken=await user.getIdToken();
      const sessionResponse=await fetch(API_BASE+'/session/account',{
        headers:{Authorization:'Bearer '+firebaseToken},
        cache:'no-store',
        credentials:'omit'
      });
      const sessionBody=await sessionResponse.json().catch(()=>({}));
      if(!sessionResponse.ok)throw new Error(sessionBody.error||'Could not check your saved Orbit connection.');
      if(!sessionBody.connected||!sessionBody.session){
        throw new Error('No Instagram connection is linked to this BIG LWA account. Open Orbit and connect your Instagram Professional account first.');
      }
      const profileResponse=await fetch(API_BASE+'/instagram/profile',{
        headers:{Authorization:'Bearer '+sessionBody.session},
        cache:'no-store',
        credentials:'omit'
      });
      const profile=await profileResponse.json().catch(()=>({}));
      if(!profileResponse.ok)throw new Error(profile.error||'Meta could not return your Instagram profile.');
      const username=String(profile.username||'').trim().replace(/^@+/,'');
      const followerValue=profile.followers_count;
      const followingValue=profile.follows_count??profile.following_count;
      const followerNumber=followerValue!==null&&followerValue!==undefined&&followerValue!==''&&Number.isFinite(Number(followerValue))?Number(followerValue):null;
      const followingNumber=followingValue!==null&&followingValue!==undefined&&followingValue!==''&&Number.isFinite(Number(followingValue))?Number(followingValue):null;
      handle.textContent=username?'@'+username:'Connected Instagram account';
      followers.textContent=countText(followerNumber);
      following.textContent=countText(followingNumber);
      checkedAt.textContent='Checked '+new Date().toLocaleString();
      if(followerNumber===null&&followingNumber===null){
        setStatus(status,'Orbit is connected, but Meta did not return account totals in this response.','warning');
      }else if(followingNumber===null){
        const reason=String(profile.syncStatus?.followingError||'').trim();
        setStatus(status,'Connected as @'+(username||'Instagram account')+'. Follower total loaded; following total was not returned.'+(reason?' Meta: '+reason:''),'warning');
      }else{
        setStatus(status,'Connected as @'+(username||'Instagram account')+'. Live Meta totals loaded.','success');
      }
    }catch(error){
      setStatus(status,errorMessage(error),'error');
      handle.textContent='Not connected';
      followers.textContent='—';
      following.textContent='—';
      checkedAt.textContent='No live profile read completed.';
    }finally{
      busy=false;
      sync.disabled=false;
      sync.textContent='Check Orbit connection ↻';
    }
  }

  sync.addEventListener('click',checkConnection);
  orbit.addEventListener('click',()=>{
    if(typeof window.openBIGLWAModule==='function')window.openBIGLWAModule('orbit');
    else window.location.assign('/studio/orbit');
  });
  root.querySelector('[data-followcheck-close]')?.addEventListener('click',()=>{
    root.dispatchEvent(new CustomEvent('lwazi-followcheck-close',{bubbles:true}));
  });
}
