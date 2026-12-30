# outrajas.tech: Portfolio Release v2.2.0 (2026-12-30)

Production standalone static multi-page portfolio hosted on GitHub Pages (`outrajas.tech`).

## Highlights in v2.2.0
- **Auto-Sync for Public GitHub Projects:** Added `scripts/sync_github_activity.py`, `.github/workflows/sync-portfolio.yml` (runs every 6 hours, on `workflow_dispatch`, `repository_dispatch`, and on `resume.pdf`/project JSON pushes), `data/live_sync.json`, and `scripts/live_sync.js`. Surfaces live branch, push timestamp, exact commit counts, languages, latest commit, and merges brand-new commits into the constellation graph, work log, and timeline (with 30-min cached browser API overlay) without overwriting curated narrative/benchmarks.
- **Fixed canonical repo link:** Updated `active_recon` URL across `data/projects/jyada.json` and `data/manifest.json` (replacing legacy `jyada_aalas`).
- **Built-in Single-Page Resume Viewer (`resume.html`):** Replaced direct `./resume.pdf` links across all pages with an in-site PDF.js viewer fitted cleanly to a single page (desktop + mobile) with Zoom/Fit, Download, Raw PDF, live `Updated` date + file size (`data/resume_meta.json`), SHA-256 cache-busting, and native `<object>` fallback.
- **One-Command Resume Updater:** Added `scripts/sync_resume.ps1` to copy a newer resume PDF, refresh `data/resume_meta.json`, commit, and push.

## Previous: v2.1.0 (2026-12-30)
- Removed paint bucket overlay; Homepage Act 04 uses two mirrored 3D particle hands slowly writing both glowing cursive lines before waving.
