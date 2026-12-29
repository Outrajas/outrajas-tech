# outrajas.tech: Portfolio Release v1.8.0 (2026-12-30)

Standalone static multi-page portfolio hosted on GitHub Pages (`outrajas.tech`).

## Highlights in v1.8.0
- Replaced the paint-throw effect with a **3D particle paintbrush + full-width horizontal paint-stick mask** (`scripts/brush_sweep.js`): the MANO hand formulates holding a glowing 3D brush, sweeps smoothly across the entire screen horizontally (left to right), and flashes a wet bristle ribbon that **only sticks permanently inside the full-width horizontal letters** `"hello im ojas welcome to my base of operations!"`.
- **Homepage (`index.html`, Act 04)** and **Hand Tracker (`hand-tracker.html`, default on load)** share the exact same horizontal brush sweep.
- **Hand Tracker (`hand-tracker.html`)** switches to **index-finger cursive writing** only after a user enters custom text and submits (`Write →`).
- Removed the deprecated `paint_throw.js` / `mano_greeter.js` overlays from `explorations.html` and `step.html` for a cleaner site-wide presentation.
- Bumped cache-buster query strings to `?v=26`.
