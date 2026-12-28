/* BIGLWA account boot
 * One entry point that starts the per-account identity, paints it onto the studio chrome,
 * loads the stored profile photo, and mirrors the connected Orbit sources onto the
 * account. Registered after the studio markup exists.
 */
import { startIdentity, refreshIdentity, identity } from "./account-identity.js";
import { startChrome, renderIdentityChrome } from "./account-chrome.js?v=20261116-journal-cover&assetresume=20261129-2&headerpulse=20261207-1&recapSource=20261208-1&recapDock=20261211-3&recapRenderer=20261209-2&verifiedprep=20261212-1&greeting=20261215-1";
import { loadProfilePhoto } from "./account-photo.js?v=20261027-adjust-position-1&preview=20261029-durable-1&assetresume=20261129-2&recapSource=20261208-1&recapDock=20261211-3";
import { startConnections } from "./orbit-connections.js?v=20261022-verified-followers-3&fix=public-youtube-1&orbitsync=20261127-1&threads=20261125-1&myfeed=20261125-1&twitch=20261215-1";
import { startFeed } from "./feed-view.js?v=20261029-owned-photo-shuffle-3&previewfix=20261110-1&optimized=20261116-webp-previews-1&sponsorfilter=20261124-1&locker=20261125-1&linkmedia=20261125-1&myfeed=20261125-1&worldpreview=20261127-1&thumbnailtrim=20261128-1&photomemory=20261204-1&shopPhoto=20261209-1&readonlyFeed=20261210-1&bulkselect=20261212-3&portraitVideo=20261220-1&vevecheck=20261221-1&viewer=20261227-2";

function boot() {
  startIdentity();
  startChrome();
  window.BigLWALoadingDots?.profile(true);
  refreshIdentity().then((who) => {
    if (who) {
      renderIdentityChrome(who);
      return Promise.resolve(loadProfilePhoto()).catch(()=>{});
    }
  }).catch(error=>{console.warn('Profile refresh failed',error)}).finally(()=>window.BigLWALoadingDots?.ready());
  /* Independent of the photo: a member with a connected source and no profile picture
     still needs their connections recorded and the feed available. */
  startConnections();
  startFeed();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}

export { identity };
export default boot;
