# outrajas.tech: Portfolio Release v1.9.1 (2026-12-30)

Standalone static multi-page portfolio hosted on GitHub Pages (`outrajas.tech`).

## Highlights in v1.9.1
- **Hand-First Timing Fix (`scroll_story_3d.js`):** The 3D paint bucket now materializes only AFTER both mirrored MANO hands reach full materialization (`handMatPhase >= 0.80` / throw starts at `handMatPhase >= 0.94`), with a calm `0.55s` bucket-hold beat before swinging back and throwing paint.
- **Squeegee Wipe Reveal (`bucket_splash.js`):** All excess paint splatters, drips, and satellite beads are cleanly wiped away left-to-right across the glass wall after splashing, leaving **only the written words** on screen.
- **Handwritten Cursive Font Restored (`bucket_splash.js` + `cursive_font.js`):** The revealed phrase `"hello im ojas welcome to my base of operations!"` now uses the exact dual-glow procedural cursive handwriting strokes from `hand-tracker.html` (rendered in two wide horizontal lines spanning the screen cleanly).
- Bumped `index.html` script cache-buster to `?v=28`.
