# outrajas.tech: Portfolio Release v2.4.0 (2026-12-30)

Evidence-based production, security, reliability, and longevity audit pass.

## Highlights in v2.4.0
- **Evidence-Based Dashboard (`audit.html`):** Replaced the single `100/100` static score with separated `Static Repo`, `Full Audit PASS`, `Open FAIL (incl. HTTPS)`, and `BLOCKED / Needs Review` panels backed by `AUDIT_RESULTS.json` and `data/audit_report.json`. Marked `audit.html` as `noindex` and removed it from `sitemap.xml`.
- **Fixed `safeUrl()` Bypasses:** Closed backslash authority bypass (`\\evil.com`), ASCII control-character obfuscation, and percent-encoded dangerous schemes (`%6aavascript:`), backed by automated `scripts/test_safeurl.mjs` (`17/17` passing).
- **Rate-Limit Resilience:** Added 15-minute `HTTP 403/429` cooldown backoff in `scripts/live_sync.js` (observed live `403` rate limiting on `api.github.com` during production testing; static `data/live_sync.json` fallback kept every page intact).
- **Supply-Chain Hardening:** Pinned all third-party GitHub Actions to full 40-char commit SHAs (`checkout@v4`, `setup-python@v5`, `setup-node@v4`) and moved `contents: write` in `sync-portfolio.yml` to job level.
- **RFC 9116 Freshness & Static Audit Expansion:** Updated `security.txt` `Expires` to `2027-12-01` (under 366 days) and extended `scripts/audit_site.py` from 16 to 20 checks (`security_txt_expiry`, `actions_sha_pinned`, `audit_noindex`, `safeurl_unit_test`).
- **Cache Lock Bump:** Locked `site.js`, `live_sync.js`, `analytics_hook.js`, and all HTML entry scripts to `?v=240`.
- **Formal Deliverables:** Added `AUDIT_REPORT.md`, `AUDIT_RESULTS.json`, and `DEPLOYMENT_RUNBOOK.md`.
