# BIB — Browser in browser

BIB uses a real remote Chromium instance (Hyperbeam), not a reverse proxy or an iframe of the destination site. The remote provider's stream is embedded in the Studio module. Route: /studio/bib. Start from Create > bib or an ordinary external link within an authenticated Studio. The initial destination is held in memory, not in browser history, URLs, local storage or Studio logs.

## Deployment checklist (disabled by default)
1. Review the Hyperbeam plan, usage caps, network isolation and privacy terms; obtain a dedicated API key. Never commit the key.
2. Apply bib-schema.sql to the existing BIGLWA_ACCOUNT_DB D1 database.
3. Configure HYPERBEAM_API_KEY as a Worker secret on biglwa-instagram-api. Keep BIB_ENABLED unset until sandbox testing is complete.
4. Deploy the Worker and frontend from the reviewed branch. Set BIB_ENABLED=true only after validating the isolated provider environment, spending limits, and privacy/abuse controls.
5. Validate /bib/health, signed-in session creation, the original-site fallback, keyboard/mouse, mobile, audio, WebGL, two separate accounts, session expiry, cleanup on route change and sign-out, and existing OAuth/download flows. No paid sessions were created during implementation.

Default beta limits: 10 minutes absolute per session, 3 minutes inactive, 90 seconds disconnected, one active session per account, 2 starts per member per UTC day and 10 starts site-wide per UTC day. An unsuccessful request may consume a quota slot to prevent runaway spending. No user browsing destinations or cookies are stored by BIG LWA's BIB code; provider processing is subject to its own policies. Do not use sensitive credentials during beta. Before public release verify the provider blocks private networks and metadata endpoints and meets applicable content policies. Consider pruning expired quota rows after the audit retention period.

Normal external HTTP(S) anchor clicks in signed-in Studio use BIB; explicit external fallback, modifier-clicks, signed links, auth paths, internal navigation, media/downloads and public previews keep their original behavior. Selected module window.open calls route through the same policy. Other programmatic launches and third-party embeds need separate inspection; no global window.open override is used. DRM, CAPTCHAs, payment and anti-cloud-browser restrictions may prevent some sites or games from working.

Provider documentation: https://docs.hyperbeam.com/rest-api/dispatch/start-chromium-session
