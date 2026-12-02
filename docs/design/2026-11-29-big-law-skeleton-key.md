# BIG LWA “big law” · Skeleton Key identity-push design/spec
Date: 2026-11-29 | Stage: design/spec only, not live account behavior

## Reference and intent
- User-provided direction, verbatim:
  > in the future i wanna make this something that pushes a version of you u want, so u have authority in the space domain. would love if there was a push button in skeleton key that pushes site data tied to their namel so for example when u look up leian. all their info (depending on selected permission) shows in search. images on a typical google search now get flooded with their choosen images on my feed, you know? id also love if meta data read this site as LAW, and plays into the big law pun when shown in search, and when u try to add app to home screen id love if the automatiC name chosen is "big law"
- Interpretation for this spec: give a member a deliberate, permission-scoped **public record** they can push from Skeleton Key. The record is tied to their public username, feeds BIG LWA’s own Lwazi search and profile surfaces, and is exposed to search engines through honest structured data. “Authority” means authorship/control of one’s own public identity record, not legal authority.
- The “big law” treatment is a pun on BIG LWA: the site presents a member’s chosen public record as their own standing/record (“law”), without claiming to be a legal institution or giving legal advice.

## Decisions locked with the owner (2026-11-29)
- **Authority scope:** both public search metadata and in-site Lwazi lookup/image results surface the same pushed record.
- **Push UX:** per-field and per-image permissions, followed by one explicit Push / Unpublish action.
- **Chosen images:** appear both in BIG LWA’s own Images feed and in external image-search metadata.
- **Home-screen name:** the owner corrected “big law” to **`lwa`**. Use `lwa` as the automatic installed-app/home-screen name. Keep marketing `<title>` and the “big law” metadata pun separate from the app name.

## Current implementation map (at `03e3c3f7`)
### Skeleton Key UI
- `studio-onboarding.js:668` `skeletonHub()` builds `#biglwaSkeletonHub` inside the existing manifesto card. It is a `<section aria-label="Skeleton Key for the individual">`, hidden until opened.
- `studio-onboarding.js:674` header markup is a fixed title row and Settings link. Do not move or replace the panel.
- `studio-onboarding.js:675-687` contains mutually exclusive `<details>` sections: Account analytics · monthly, Body shadow key, Platform shadow key, Symbol & visibility key, LWA & Order, then the “Hide hover hints and previews” checkbox last.
- `studio-onboarding.js:688` closes other `<details>` when one opens. Any new section must join this behavior.
- `studio-onboarding.js:85` (`profile-preview-repair.js`) `openAudience()` already offers `everyone`, `members`, `boos`, `bookiniz`, `private` for widget previews and saves through the Worker-backed profile-state endpoint.
- CSS for the hub lives in `studio-onboarding.js:166-194`, `291-452`, `493-570`; compact/collapsed and night-mode states are already defined.
- Prior audit `seo-audits/2026-10-28-seo-and-legacy-runtime-scan.md` requires “Hide hover hints and previews” to stay last. Preserve that ordering.

### Public identity data and search
- `firebase-directory.js:341` `loadPublicProfile(username)` reads the public Firestore document `usernames/{username}`. It returns `uid`, `widgetAudience`, `accountVisibility`, `username`, `name`, `bio`, `location`, `website`, `mood`, `auraText`, `profilePhotoUrl`, `profilePhotoPosition`, and `studioAvatarPublic`.
- `firebase-directory.js:337` `mergePublicMedia()` overlays Worker-stored media (`profilePhotoUrl`, `profilePhotoPosition`, `wallpaperMedia`, `widgetAudience`) from `https://biglwa-instagram-api.leianmulatre-284.workers.dev/media/profile-state/{uid}`.
- `firebase-directory.js:486` `searchUsers(query)` queries `usernames` by `usernameLower`, limits to 8, and hides private-account fields. This is the in-site lookup path for “look up leian”.
- `firebase-directory.js:314` `publishJournal()` is the existing precedent for an explicit public publish: it verifies the caller owns the `usernames/{username}` doc, then writes `journalVisibility` and `publicJournal` with `serverTimestamp()`.
- `firebase-directory.js` `saveProfile()` writes public-facing `usernames/{username}` fields (`accountVisibility`, `username`, `name`, `uid`, `url`, `bio`, `location`, `website`, `mood`, `moodStyle`, `auraText`) and owner-only `users/{uid}` data; `saveCustomizations()` keeps customization in the owner doc and only syncs a public look subset.
- `firestore.rules`: `usernames/{username}` is public-read / owner-write; `users/{userId}` is owner-only. There is no `publicRecords` collection or rule today; any new collection needs explicit rules.
- Widget-preview audience levels are a separate vocabulary from public identity publication; reusing their labels must not imply that existing widget locks already gate pushed search data.
- `module-pages.js`, `user-search-results.js`, `studio-preview.js`, `profile-music.js`, and `public-profile-landing.js` consume `BigLWAUserDirectory.loadPublicProfile()` / `searchUsers()`.
- Lwazi has an Images tab (`lwazi-discovery-extras.js`); it is a natural future home for pushed chosen images.

### Static SEO surfaces
- `leian-mulatre/index.html` is already a crawlable static profile page with `ProfilePage` + `Person` JSON-LD, canonical URL, OG tags, and `max-image-preview:large`.
- `sitemap.xml` already includes `/leian-mulatre/` and the SEO routes `/`, `/about/`, `/free-tools/`, `/free-movies-online/`, `/discover/`, `/online-games/`, etc.
- `robots.txt` allows `/` and disallows `/settings`, `/studio`, `/archive`. Public records must live outside those disallowed paths.
- `index.html` and `studio/index.html` carry hardcoded JSON-LD for `WebSite`, `Organization` (name `BIG LWA`, founder Leian Mulatre), and the founder `Person`.
- `biglwa.webmanifest` currently has `"name": "BIG LWA"`, `"short_name": "BIG LWA"`, `"description": "A bigger you, on your terms."`, and no `apple-mobile-web-app-title`.
- Neither `index.html` nor `studio/index.html` sets `apple-mobile-web-app-title`; iOS will currently fall back to a document/manifest-derived name.

## Proposed V1: “Public record · big law” in Skeleton Key
Add one new `<details class="skeleton-public-record">` section to `skeletonHub()` **before** the hint checkbox. Text/layout only; the panel itself does not move.

Section contents:
1. Heading: **Public record · big law**.
2. One-line explanation: “Choose what BIG LWA may show when someone looks up your name. Nothing is public until you push.”
3. Preview row: public handle (`@leian`), display name, profile photo, and a count of chosen public images.
4. Permission rows for `name`, `bio`, `location`, `website`, `mood`, `profile photo`, `chosen images`: each with `Public` / `Members` / `Private` select. Reuse the audience vocabulary from `openAudience()` where practical.
5. Image picker: choose from already-owned Worker media URLs or approved 360sona URLs already accepted by `loadPublicProfile()`; no arbitrary hotlinking and no private snapshot/DA vault images.
6. Status line: “Not pushed yet” / “Pushed 29 Nov 2026 · 06:xx UTC” / “Last change not pushed”.
7. Buttons: **Preview public card**, **Push my record**, **Unpublish**. Push and Unpublish require confirmation when changing from a previously public state.
8. A quiet note: “Google and other engines decide what to show. BIG LWA publishes eligible, honest structured data; it does not buy or guarantee search placement.”

The section joins the existing mutual-exclusion handler; expanding it closes analytics/body/platform/symbol/legal sections. “Hide hover hints and previews” remains last.

## Permission model and data flow (proposal)
- Draft selections live in the authenticated account’s Worker-backed profile state (same trust boundary as `profile-preview-repair.js`), e.g. `publicRecordDraft`:
  ```json
  {
    "ownerUid": "<authenticated uid>",
    "username": "leian",
    "fields": {
      "name": "public",
      "bio": "public",
      "location": "private",
      "website": "public",
      "mood": "members"
    },
    "chosenImages": [
      {"url": "https://biglwa-instagram-api.../media/feed-image/<uid>/...", "caption": "...", "public": true}
    ],
    "updatedAt": "server timestamp"
  }
  ```
- **Push** is a server-side copy, not a client-side Firestore write from the browser:
  1. Verify Firebase ID token, resolve `uid`.
  2. Verify `usernames/{username}.uid === uid`, mirroring `publishJournal()`.
  3. Copy only fields marked `public` into the public document `usernames/{username}` and a narrow `publicRecords/{username}` record used by search/profile surfaces.
  4. Write `publicRecordPushedAt` and an append-only audit entry `{uid, username, action:'push', fieldNames, imageIds, at}`.
  5. Return a preview URL and timestamp to Skeleton Key.
- **Unpublish** removes the public record/fields and writes an audit entry. It never deletes the owner’s source media or drafts.
- Account switch / sign-out: the hub reads and writes only the authenticated UID; a UID change cancels in-flight reads/writes and re-renders.
- Private “YOUR SNAPSHOTS”, DeviantArt daily-deviation data, OAuth tokens, and signed-in-only previews are never eligible for the pushed record.

## Search and image behavior
### In-site (BIG LWA / Lwazi)
- `searchUsers()` continues to be the people-search path; pushed `name`, `bio`, `location`, `website`, `mood`, and profile photo are the fields it can surface. Private fields remain empty for non-owners.
- New: when the Images tab searches a username/handle, `publicRecords/{username}.chosenImages` are shown first, with source credit and a link back to the owning profile. This is “chosen images on my feed” inside BIG LWA; it is not a claim about Google ranking.
- The card for a pushed member links to their canonical public profile page, not to Studio.

### External search engines
- Use the existing crawlable pattern from `leian-mulatre/index.html`: a static `ProfilePage` with `mainEntity` `Person`, `url`, `sameAs`, and `image`.
- Add an `ImageGallery`/`ItemList` of `ImageObject` entries for pushed chosen images, with `contentUrl`, `caption`, and `license`/credit where applicable. Google Images is eligible to show these; BIG LWA cannot force or flood results.
- Add pushed public profiles to `sitemap.xml` with `<image:image>` entries when images are pushed. Keep public URLs outside `robots.txt` disallowed paths.
- Keep `/free-movies-online/` source-honest; no hosting/proxy claims, iframes, piracy labels, or FMHY shelf label. Do not dilute the `free movies online`, `free video editor`, `online games` copy.

## Metadata: the “LAW” pun
- On the site graph in `index.html` / `studio/index.html`:
  - `WebSite.alternateName`: `["BIG LWA", "big law"]`.
  - `Organization.alternateName`: `["Big LWA", "BIGLWA", "big law"]`.
  - Add a truthful `slogan` such as “A bigger you. A brighter world.” and keep `founder` linkage unchanged.
- Add a `DefinedTerm` for `big law`: name `big law`, description `the BIG LWA pun: your chosen public record is your own standing in the space`, `inDefinedTermSet` referencing the site.
- On a pushed `ProfilePage`, add `subjectOf` / `about` links to the public record and `knowsAbout` only from member-selected public interests. Do **not** use legal-specific schema types (`LegalService`, `Attorney`, `legalName`) for the pun.
- Meta title/description should read naturally in search, e.g. “Leian Mulatre · big law · BIG LWA”, with the legal-sounding word clearly part of the brand pun.

## PWA home-screen name
- Owner correction: the automatic home-screen name is **`lwa`**, not “big law”.
- `biglwa.webmanifest`: set both `"name": "lwa"` and `"short_name": "lwa"`. Keep `"description"`, icons, `start_url`, `scope`, and theme colors unchanged.
- Add `<meta name="apple-mobile-web-app-title" content="lwa">` to `index.html` and `studio/index.html` so iOS home-screen labeling does not fall back to the page title.
- Keep `biglwa-pwa.js` install copy and `biglwa-sw.js` notification title as `BIG LWA` unless the owner separately asks to rebrand those visible strings; the requested change is the automatic installed-app name.
- Verify install prompt, iOS Add to Home Screen label, and that SEO `<title>` remains the marketing title rather than `lwa` or “big law”.

## Visual-only QA proposal
- Add `/qa/big-law-preview.html` modeled on the existing `/qa/folders-preview.html` pattern: dummy member, dummy chosen images, no sign-in and no account writes.
- Show: collapsed Skeleton Key in place, opened Public record section, permission chips, preview card, push/unpublish states, night mode, and narrow viewport.
- This lets the owner review copy and layout before any worker or Firestore work.
- Owner reviewed the prototype on 29 Nov 2026 and approved it. The QA file remains untracked/unpublished until the implementation PR is prepared.

## Non-goals / hard constraints
- Do not move the Skeleton Key panel or replace its existing controls.
- No real legal-authority claims, legal advice, or legal-service schema.
- No guarantee or purchase of Google ranking; no keyword stuffing or image flooding spam.
- No private snapshots, DeviantArt private shelf data, TikTok credentials, OAuth tokens, or signed-in-only media pushed to public records.
- No Google verification submission until the recorded demo-video URL is supplied. Do not save the stale unsaved draft with the removed Drive scope.
- Google OAuth remains `youtube.readonly` + `calendar.readonly`; Drive remains link-only.
- Lwazi/Stream fallback chains and all shipped visual copy stay intact.
- Protected SEO phrases in `index.html` and `seo-relevant-search-20261128.test.mjs` stay intact.
- No change to source byte/ref budgets, no `content-visibility:auto`, no dock/scroll listener changes, no deferral of core route/render scripts.
- No edit to the iCloud archive working tree; implementation work must happen in temp worktrees.

## Owner decisions (29 Nov 2026)
1. V1 fields: **the proposed seven + chosen images** — display name, bio, location, website, mood, profile photo, and chosen gallery images. Handle, roles, and achievements are out of V1.
2. Public profile pages: **build-time static pages plus a narrow freshness endpoint**. Do not replace crawlable static pages with Worker-rendered HTML or client-injected JSON-LD.
3. `lwa` naming: **automatic home-screen name only**. Leave visible `BIG LWA` install and notification copy unchanged.

## Acceptance checks for future implementation
- Skeleton Key stays in its current position; existing sections, mutual exclusivity, and “Hide hints last” ordering are unchanged.
- Only fields/images marked `public` appear after Push; `members`, `private`, and unset fields never appear in public search surfaces.
- Looking up a username in Lwazi returns the pushed card; chosen images appear with source credit and no private media.
- Guest/public profile shows no Studio-only, snapshot-only, DA-private, or OAuth-derived data.
- Account switch and sign-out show no other member’s draft or pushed record; in-flight writes are UID-bound.
- Unpublish removes the public fields/images and logs the action; source media/drafts remain intact.
- `biglwa.webmanifest` and both shells produce `lwa` as the home-screen title while marketing `<title>`/SEO copy stays intact.
- JSON-LD validates, sitemap entries are correct, `/free-movies-online/` remains source-honest, and `seo-relevant-search-20261128.test.mjs` still passes.
- New public-record collection has explicit Firestore rules: public read only for published fields, owner/server write only.
- Source audit remains `landingJsRefs:120`, `studioJsRefs:119`, CSS budget `1076500`, landing/studio JS raw-byte budget `2900000`; no new deferred core scripts.
- QA preview and authenticated browser checks pass at desktop/mobile and day/night; no new console errors.
- No secrets in code/config; Google verification remains staged until the owner supplies the demo-video URL.
