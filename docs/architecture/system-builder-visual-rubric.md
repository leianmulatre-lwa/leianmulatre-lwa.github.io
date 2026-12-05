# System Builder: visual review rubric
Use the owner's BIG LWA Brand Bible working draft as a reference, not an excuse to flatten existing bespoke widgets. The owner can replace or refine this rubric with approved deck screenshots. Only public design rules are summarized here; do not copy personal media or unpublished deck pages into the repository.

- Old media meets a personal computer: theatrical curtains, pixel cloth, recognizable letter blocks, visible stitch craft.
- Palette reference: stage #27060E, velvet #6D1428, cream #FFF7EB, paper #FCEFE4, ink #302524. Window dots red #E65D6D, yellow #E7BC43, green #4BA76A. Preserve individual Aura colors. Latest approved appearance takes priority over draft tokens.
- CS Bergamot Stitched for module headings; clear sans serif for forms, labels and reading. Preserve existing journal and Sqwib font roles. Don't substitute canonical marks.
- Head, Neck, Body are independent. Desktop Body four columns, mobile Body two; don't resize Head to fix Body. Check actual geometry across viewport sizes.
- Look for clipped text, dead space, uneven gutters, inconsistent corner seams, misplaced controls, missing icons and stuck loading states. Check day and night modes on a synthetic Studio session when available.
- Never infer a visual pass solely from CSS or a screenshot diff. Review screenshots and interactions; distinguish decorative clipping, intentional horizontal scrolling and actual content loss.
- Prefer small before/after patches with evidence, regression tests, a PR, and separate production verification. Preserve personalization and access controls.

## Coverage
Visual Watch uses public signed-out browser contexts, chooses essentials-only consent, saves desktop/laptop/mobile PNGs, same-origin asset failures, clipping candidates, JS error counts, axe results, and Lighthouse report. Issue #267 is the visible bot log. Daily CI and manual runs are configured. A synthetic test account or a strictly offline fixture is required for authenticated Studio checks; do not put personal login, OAuth tokens, or authenticated screenshots in GitHub artifacts. Visual baselines require owner approval; no arbitrary pixel-difference threshold is enforced yet.
