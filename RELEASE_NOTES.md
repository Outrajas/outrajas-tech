# outrajas.tech: Portfolio Release v1.5.0 (2026-12-30)

Standalone static multi-page portfolio hosted on GitHub Pages (`outrajas.tech`).

## Highlights in v1.5.0
- Fixed **Built to Learn** hand-overlay leak by removing `mountManoGreeter()` from `archive_page.js` and auto-dismissing the floating greeter on scroll (`scrollY > 140`) on other secondary pages.
- Fixed **black-hole cursor aura lag** in `blackhole.js` by applying `translate3d` directly on `pointermove` instead of lerping at `0.22` per frame.
- Rebuilt **`explorations.html`** as a dense, full-width bento grid with zero empty voids:
  - **01 Astrophotography:** compact moving cascading preview tab (`observatory / gallery-preview`) that opens a **window-in-window modal** containing the interactive `full.tif` vs. `zip2` slider, 2x2 stills, 4 full-length `640px` GIFs (hydrated on demand when opened), and 4 additional captures.
  - **02 OSINT Hygiene**, **03 Study Shelf**, **04 11-Stage AI Plan** (3x4 zero-gap tile grid), and **05 Concept Map** laid out cleanly edge-to-edge.
  - **06 Rabbit holes and existential questions I keep falling into:** compact snippet ledger replacing Open Intellectual Threads.
- Captured real rendered frontend demo screenshots for **CompiSMART** (`assets/archive/compismart.png`) and **University ERP** (`assets/archive/erp.png`) by running their actual React/Vite apps with mocked demo data (temp clones deleted afterward). **Active Recon** remains unchanged with its live compiler animation.
- Bumped cache-buster query strings to `?v=23`.
