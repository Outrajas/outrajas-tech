# Production, Security, Reliability & Longevity Audit Report (`outrajas.tech`)

- **Audit date:** 2026-12-30 (`08:38Z` to `08:45Z`)
- **Repository:** `https://github.com/Outrajas/outrajas-tech` (`main`, baseline commit `98d7835`)
- **Hosting provider verified:** GitHub Pages (`build_type: legacy`, source `main` `/`, `custom_404: true`, `public: true`)
- **Verdict:** **NOT PRODUCTION-READY YET** (`CRITICAL` TLS hostname mismatch remains open; live HTTP security headers are missing on GitHub Pages)

> **Evidence rule:** Do not equate `20/20` static source checks with full production security. Machine-readable statuses live in [AUDIT_RESULTS.json](AUDIT_RESULTS.json) and operational steps live in [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md).

---

## 1. Domain, DNS, Hosting & TLS Diagnosis (Phase 1)

| Check | Status | Severity | Independent Evidence |
| :--- | :--- | :--- | :--- |
| Apex `A` records | **PASS** | CRITICAL | `1.1.1.1`, `8.8.8.8`, and system DNS all return `185.199.108.153`, `.109.153`, `.110.153`, `.111.153` (`TTL 300`). Old `91.195.240.94` parking IP is gone. |
| Stale `AAAA` record | **PASS** | HIGH | `1.1.1.1` returned SOA only (no IPv6 record pointing elsewhere). |
| `www` `CNAME` | **PASS** | HIGH | `www.outrajas.tech` -> `outrajas.github.io` (`TTL 300`). |
| Earlier `Parking/1.0` HTTP response | **PASS (resolved)** | CRITICAL | `curl.exe -D - http://outrajas.tech/` now returns `HTTP/1.1 200 OK`, `Server: GitHub.com`, `21942 B`, `Last-Modified: Wed, 30 Dec 2026 08:26:58 GMT`, `x-github-edge-region: centralindia`. |
| Canonical HTTP `www` redirect | **PASS (HTTP only)** | HIGH | `http://www.outrajas.tech/` returns `301` -> `http://outrajas.tech/` (`200`). |
| Email `MX` & `SPF` | **PASS** | MEDIUM | `mx3.name.com`..`mx8.name.com` (`TTL 300`) and `TXT "v=spf1 a mx ~all"` are active on Name.com. Preserve all 6 `MX` + `TXT` records before any future DNS move. |
| `CAA` / `DNSSEC` | **NEEDS REVIEW** | LOW | DoH `1.1.1.1`: no `CAA` on apex (issuance unrestricted), no `DS` record (DNSSEC disabled). `outrajas.github.io` permits `digicert.com`, `letsencrypt.org`, `sectigo.com`. |
| **HTTPS / TLS certificate** | **FAIL** | **CRITICAL** | `https://outrajas.tech/` and `https://www.outrajas.tech/` both fail with `curl: (60) SEC_E_WRONG_PRINCIPAL (0x80090322)`. Diagnostic TLS handshake returned `CN=*.github.io` (`SAN`: `*.github.com, *.github.io, *.githubusercontent.com, github.com, github.io, githubusercontent.com`, Let's Encrypt `YR2`, `2026-11-29`..`2027-02-27`). GitHub API shows `https_enforced: false` and no `https_certificate`. |
| **HTTP -> HTTPS redirect** | **FAIL** | **CRITICAL** | Blocked by missing custom-domain TLS cert; `http://outrajas.tech/` serves `200` without redirecting to HTTPS. |

**DNS stop condition honored:** No DNS records or nameservers were altered. Do **not** enable `HSTS` or `<meta upgrade-insecure-requests>` until valid HTTPS is restored.

---

## 2. Live HTTP Response Headers (`http://outrajas.tech/`)

- **FAIL (`MEDIUM`):** `Server: GitHub.com` does not return `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, or `Permissions-Policy` HTTP headers. (GitHub Pages does not allow custom response headers.)
- **BLOCKED (`MEDIUM`):** `HSTS` intentionally withheld until TLS succeeds across apex and `www`.
- **Remediation:** Move DNS/proxy to free Cloudflare (`Full (strict)` once GitHub cert issues, plus Response Header Transform Rule) documented in [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md).

---

## 3. Defects Found & Fixed in This Audit (`v2.4.0`)

1. **`HIGH`: `safeUrl()` bypasses fixed ([scripts/site.js](scripts/site.js)):** Independent Node test harness caught 2 real bypasses in baseline `98d7835`:
   - `\\evil.com` (backslash authority resolved by browsers as `https://evil.com/`)
   - `%6aavascript:alert(1)` (percent-encoded scheme)
   - Fixed by rejecting ASCII control chars, backslashes, and decoded dangerous schemes (`javascript:`, `vbscript:`, `data:`). Locked with automated regression test [scripts/test_safeurl.mjs](scripts/test_safeurl.mjs) (`17/17` passing in CI).
2. **`HIGH`: GitHub Actions pinned to full 40-char commit SHAs ([.github/workflows/](.github/workflows/)):** Replaced movable tags (`@v4`, `@v5`) with exact SHAs (`checkout` `11d5960a...`, `setup-python` `a26af69b...`, `setup-node` `49933ea5...`), and scoped `contents: write` in `sync-portfolio.yml` to the job level.
3. **`MEDIUM`: Honest evidence-based dashboard ([audit.html](audit.html), [scripts/audit_page.js](scripts/audit_page.js)):** Replaced the misleading `100/100` static score with separated `Static Repo (20/20)`, `Full Audit PASS`, `Open FAIL`, and `BLOCKED / Needs Review` counts backed by [AUDIT_RESULTS.json](AUDIT_RESULTS.json).
4. **`MEDIUM`: GitHub API `403` backoff ([scripts/live_sync.js](scripts/live_sync.js)):** Live testing hit genuine `HTTP 403` rate limits on `api.github.com` (`hm_ex` and `actions/runs`). Existing static fallbacks worked with zero crash; added a 15-minute `localStorage` cooldown after `403`/`429`.
5. **`LOW`: Operational dashboard & RFC 9116 hygiene:** Added `<meta name="robots" content="noindex" />` on `audit.html`, removed `audit.html` from [sitemap.xml](sitemap.xml), tightened `.well-known/security.txt` `Expires` to `2027-12-01` (under 366 days), and extended [scripts/audit_site.py](scripts/audit_site.py) from 16 to **20** static checks.

---

## 4. Re-Verified Static, Supply-Chain & Integrity Controls

- **Static audit (`scripts/audit_site.py`):** `20/20` PASS (hosting files, forbidden files, `<50 MB` guard, secret regex scan, strict `<meta>` CSP zero `unsafe-inline`/`unsafe-eval` in `script-src`, referrer meta, canonical URLs, zero inline scripts/handlers, root-relative `404.html`, `noopener noreferrer` on all `_blank`, zero dangerous sinks, zero mixed `http://` refs, exact semver CDN pinning, valid JSON, zero broken local links, zero em dashes, `security.txt` expiry window, SHA-pinned Actions, `audit.html` `noindex`, `safeUrl()` `17/17` test).
- **Full Git history secret scan:** `0` pattern hits across `git log -p --all` (text files; binary assets excluded). Note: regex scans cannot guarantee absence of arbitrary non-standard secrets.
- **JSON schema & mojibake scan:** `10/10` JSON files parsed with `0` mojibake sequences, `0` duplicate step IDs, `0` dangling parent IDs.
- **Real computed SHA-384 hashes for pinned CDN dependencies (`NEEDS REVIEW`, `MEDIUM`):**
  - `three@0.160.0/build/three.module.min.js` (`670,681 B`): `sha384-8/hf5tabFfIo0BPku31TKUvGIKpWGYaMwNtlSNqNyZzXgZCMd4lnOGWbJElML9dv`
  - `pdfjs-dist@4.8.69/build/pdf.min.mjs` (`337,485 B`): `sha384-bnoLnpHMWt3M3Z7yDvmoJQ9dnu2gyY3qa1t+CNNyHHUPoL/rmfY6n5AmG3sRhkLj`
  - `pdfjs-dist@4.8.69/build/pdf.worker.min.mjs` (`1,369,805 B`): `sha384-HXCJ3rARqiE+JOSpfGWiNpJUUz0h+azkE77MD1efceK0nzmU+s3R6JEyRi9Q/boO`
  - Dynamic ES `import()` does not enforce `integrity` natively; mitigated by exact semver pinning (future option: import maps or self-hosting).
- **Open repo controls (`FAIL`, `MEDIUM`):** `main` branch protection returned `HTTP 404` (unprotected), `0` rulesets, and `automated-security-fixes` (Dependabot security updates) is disabled. Three open Dependabot PRs exist (`#1` `setup-node` 4->7, `#2` `checkout` 4->7, `#3` `setup-python` 5->7): review compatibility individually before merging.
- **ES module cache locking (`NEEDS REVIEW`, `LOW`):** `site.js`, `live_sync.js`, `analytics_hook.js`, and all HTML entry scripts are locked to `?v=240`. Ten secondary local modules (`blob_graph.js`, `demo_player.js`, etc.) remain unversioned.

---

## 5. Live Browser Runtime, Accessibility & Performance Findings

Tested directly against live `http://outrajas.tech/` (baseline `98d7835`) at `1440x900` and `390x844`:
- **PASS:** All 9 routes (`/` through `audit.html`), `step.html?project=nonexistent&id=bad` graceful fallback, and `/projects/nonexistent-audit-test` custom `404` with root-relative `/styles.css` & `/scripts/not_found.js` (`200`) rendered with **`0` console errors**. Space/Paper toggle, Full/Calm toggle, Konnekt subtabs & search, Hand Tracker pose buttons, Explorations modal (`Escape`), and Resume PDF zoom (`Fit` -> `115%`) all functioned. Mobile `390x844`: `0` overflowing sections (`380px <= 390px`).
- **Accessibility check (verified from source):** Both `index.html` and `audit.html` contain `.skip-link`, `1` `<h1>`, `0` missing `alt` attributes, and text labels on all `<button>` elements (desktop `#menuBtn` is CSS-hidden, which caused the DOM inspector to read it empty).
- **Performance asset inventory (`NEEDS REVIEW`, `MEDIUM`):** Repo totals **`87.3 MB`** across `123` files. Four lazy-loaded modal GIFs account for **`76.76 MB`**: `timelapse_twilight.gif` (`28.95 MB`), `timelapse_star_rotation.gif` (`16.97 MB`), `timelapse_andromeda.gif` (`15.53 MB`), `timelapse_streak.gif` (`15.31 MB`). Convert to looping H.264/WebM videos when approved (original files untouched).
- **Blocked runtime/lab checks:**
  - Lighthouse lab scores & Core Web Vitals (`LCP`, `INP`, `CLS`, `TBT`): **BLOCKED** (`lighthouse` CLI absent; sandboxed browser tool blocks JS `evaluate`).
  - Live `document.cookie` / `localStorage` / `sessionStorage` dump: **BLOCKED** at runtime eval (source review confirms `0` cookies, dormant `analytics_hook.js`, and functional-only storage keys `outrajas-vibe`, `outrajas-perf`, `outrajas-fluid-t`, `outrajas-gh-live-v1:*`, `outrajas-gh-ratelimit-until`).
  - Automated Playwright CI workflow: **FAIL (`MEDIUM`)**: not yet added to `.github/workflows/`.

---

## 6. Required Human Actions & Blocked Items

1. **`CRITICAL`: Fix HTTPS certificate:** Open `https://github.com/Outrajas/outrajas-tech/settings/pages`, click **Check again** (or re-save `outrajas.tech`), wait for Let's Encrypt issuance, then enable **Enforce HTTPS**.
2. **`MEDIUM`: Protect `main` & Dependabot:** Enable branch protection/ruleset on `main` (require `Formal Security & Site Audit` check), enable **Dependabot security updates**, and review PRs `#1`–`#3`.
3. **`MEDIUM`: Optional Cloudflare upgrade:** Proxy DNS through free Cloudflare (preserving all 6 `MX` + `SPF` records!) for instant SSL, real HTTP security headers (`HSTS`, `X-Frame-Options`, `nosniff`, `Permissions-Policy`), and free cookie-free Web Analytics.
4. **`MEDIUM`: Confirm email delivery:** Send a test mail to `ojas@outrajas.tech` and confirm it arrives in the intended Gmail inbox (`ojasapratim@gmail.com` vs `apratimojas@gmail.com`).
5. **`BLOCKED`: Operational longevity:** Configure registrar MFA/passkeys, auto-renewal, transfer lock, 5-minute external uptime monitoring (UptimeRobot/Better Stack), and quarterly off-machine backup restoration test (see [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md)).
