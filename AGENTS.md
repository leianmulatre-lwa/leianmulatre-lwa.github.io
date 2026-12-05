# Regression restoration

When the owner says a feature went backward, restore its established behavior before proposing a redesign.

- Find the relevant prior requirements and Git history. Use the owner's last-working time to identify the baseline; record exact commits and timestamps.
- Compare the baseline with the regression and current build. Recover the original controls, state model, persistence, and connected UI behavior together.
- Keep unrelated newer work. Do not roll back the whole site to repair one feature.
- Do not substitute newly invented controls for existing interactions without the owner's request.
- Exercise the actual affected interactions and saved-state reload. Run required deployment checks.
- Report deployment status separately from authenticated browser verification. Never describe untested signed-in behavior as verified.

## Studio anatomy (owner terminology)
- Head: profile banner, Real Rankings scoreboard, Aura, Avatar, Guest Check, Music Box and the upper widget rail.
- Neck: the middle shortcut bar below the Head.
- Body: the lower widget masonry beneath the Neck. Keep its packing independent of Head sizing.

## Recurring BIG LWA Builder visual and interaction audit
Before each release, inspect actual desktop and mobile Studio and owner/public preview layouts wherever an authenticated test session is available. Check header stitch clearance from crest/profile photo and controls, search field contrast and focus, and consistent low-contrast pixel velvet across preview banner/header/sidebar. Exercise Skeleton Key icon hydration, restore of red-closed Head and Body widgets, shortcut rebuilding after route changes and reload, and the Folder/Portfolio add flow. Check browser console errors and test individual icons, not merely DOM counts. Prefer live interaction evidence over static source assertions; never claim authenticated visual checks without access. If a check fails, repair it and rerun applicable tests before deploying. Verify the production commit and deployment separately from staging; disclose blockers and unverified paths.

### Veve viewer release gate
Open a real Veve card (portrait, landscape, long caption, unavailable comments, video, book/trailer) in desktop and mobile layouts, rather than checking only the discovery grid. Assert media, caption, actions and comments have nonoverlapping bounds, no horizontal overflow, usable close button, readable contrast, compact error/empty states and correct scrolling. Test the same viewer after comments mount and after closing/reopening. Run the Chromium viewer smoke test before production releases. Do not treat a source-only patch or a mock screenshot as signed-in verification.
