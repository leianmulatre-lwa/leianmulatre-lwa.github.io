# Twitch and BeReal integration setup

## Twitch
Existing Worker: biglwa-instagram-api (api.biglwa.com).
Register Big LWA as Website Integration / Confidential at https://dev.twitch.tv/console/apps/create.
OAuth redirect: https://api.biglwa.com/twitch/callback
Cloudflare Worker Settings > Variables and Secrets: add TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET as Secret values. Do not put either in browser code, GitHub files, chat, or logs.
These names also power existing LWA TV live channel search. No extra redirect secret is necessary. The account connection uses Firebase UID-bound state and server-side KV, with no requested private-data scopes; followers are read only as a total when Twitch allows it. No chat, email or moderation access.
After merge, run .github/workflows/cloudflare-worker-manual.yml on main with operation deploy; existing CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID GitHub secrets are required. Check https://api.biglwa.com/twitch/health for configured:true, then sign into BIG LWA and Connect Twitch in Orbit. Test unlink, expired tokens, distinct accounts and no public leakage. The health response only reports names, not secret values. GitHub Pages and Worker releases are separate.

## BeReal
Reference: https://github.com/chemokita13/beReal-api (README explicitly says unofficial; package.json license UNLICENSED). Source includes phone/OTP verification, token refresh, token extraction, friends and post operations. Do not proxy OTPs or user tokens through the author's hosted service. No public official OAuth app/key flow verified. Do not copy source without permission or bypass platform controls. Keep existing BeReal link and calendar saved-link feature. Users may download their own Memories using https://help.bereal.com/hc/en-us/articles/7539627724701-Share-Download-Memories and upload them through existing Archive/Booth media upload where supported.
For future authorized access, require written provider permission and a supported authentication/data contract before defining credential names or making requests. Implement an owner-bound read-only adapter returning only provider ID, profile URL and explicitly selected owner media, with opt-in publication, deletion and revocation. Do not import friend content, phone numbers, location, or session tokens into public profile data. No BeReal API keys exist to paste at this stage.
