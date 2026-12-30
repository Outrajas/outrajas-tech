# outrajas.tech: Portfolio Release v2.5.0 (2026-12-30)

Reliability & Runtime Hardening release (fixed free GitHub Pages architecture; zero paid services or migrations).

## Highlights in v2.5.0
- **Guarded Browser Storage (`scripts/storage.js`):** Replaced all 13+ bare `localStorage`/`sessionStorage` calls across 8 modules with reusable `safeStorageGet`/`safeStorageSet` helpers; verified against `SecurityError`, `QuotaExceededError`, and `null` storage via `scripts/test_storage.mjs` (`12/12` pass).
- **Static-First GitHub Sync:** `data/live_sync.json` is now authoritative (`liveApiOverlay: false`, `liveActionsOverlay: false` in `data/site_config.json`), eliminating visitor-facing `api.github.com` `HTTP 403` rate-limit failures.
- **Branch-Protection-Safe Sync Workflow:** `sync-portfolio.yml` now validates generated metadata and opens/updates a `bot/sync-metadata` PR (`gh pr create`) instead of pushing directly to `main`.
- **Self-Hosted Vendor JS (`vendor/`):** Self-hosted `three@0.160.0`, `pdfjs-dist@4.8.69`, and its worker (SHA-384 verified). Tightened CSP across all 9 HTML pages to `script-src 'self'` and `worker-src 'self' blob:` with zero external JS CDNs.
- **96.6% Smaller Astronomical Timelapses:** Converted 4 lazy-loaded GIFs (`76.76 MB`) to looping `<video preload="none" muted loop playsinline>` (`0.90 MB` WebM + `1.72 MB` MP4). Originals archived locally outside the repo.
- **Playwright Browser CI (`.github/workflows/runtime-audit.yml`):** Added automated smoke tests covering all routes, nested `404.html`, interactive toggles, and hostile denied-storage mode (push/PR local server + weekly live HTTPS check).
- **Honest Audit Dashboard (`audit.html`):** Separated into **Implemented & Verified**, **Accepted GitHub Pages Limitations**, **Deferred**, and **Operational Checks**. Static audit expanded to `23/23` checks.

## Previous: v2.4.1 (2026-12-30)
- Let's Encrypt HTTPS certificate approved and `Enforce HTTPS` enabled on `outrajas.tech` and `www.outrajas.tech`.
