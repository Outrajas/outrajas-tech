# Security Policy (`outrajas.tech`)

This repository hosts a static portfolio website served exclusively via free **GitHub Pages**. No user accounts, passwords, databases, VPS, backend servers, or external AI inference endpoints are used.

## Reporting a Vulnerability or Data Issue

If you spot a security issue, broken safeguard, exposed private data, or suspicious commit on `outrajas.tech`:

- Email: `ojas@outrajas.tech` (preferred for domain/security reports) or `ojasapratim@gmail.com`
- RFC 9116 disclosure file: `https://outrajas.tech/.well-known/security.txt` (Expires `2027-12-01`)
- Operational audit record: `https://outrajas.tech/audit.html` (`noindex`)

## Safeguards Currently Active

1. **HTTPS Enforced:** Let's Encrypt (`YR1`) certificate covering `outrajas.tech` and `www.outrajas.tech` (valid `2026-12-30` to `2027-03-30`, auto-renewed by GitHub Pages). All `http://` and `www.` variants 301-redirect directly to `https://outrajas.tech/`.
2. **Strict `<meta>` Content Security Policy (`script-src 'self'`):** Zero third-party JS hosts, zero `'unsafe-inline'` scripts, zero `'unsafe-eval'`, `worker-src 'self' blob:`, `media-src 'self'`, `base-uri 'self'`, `form-action 'self'`, `object-src 'self'`.
3. **Self-Hosted Vendor JavaScript (`vendor/`):** `three-0.160.0.module.min.js`, `pdf-4.8.69.min.mjs`, and `pdf-4.8.69.worker.min.mjs` are self-hosted and SHA-384 verified against upstream releases.
4. **Referrer & Tabnabbing Protection:** `<meta name="referrer" content="strict-origin-when-cross-origin">`, plus `rel="noopener noreferrer"` on all external `target="_blank"` links and `window.open` calls.
5. **XSS, URL & Storage Hardening:** All dynamic HTML is escaped (`esc()`); dynamic URLs pass `safeUrl()` (rejecting `javascript:`, `vbscript:`, `data:`, control chars, backslashes, and percent-encoded dangerous schemes; `17/17` CI tests). All browser storage operations route through `scripts/storage.js` (`12/12` CI tests).
6. **Automated CI Audits:** `.github/workflows/security-audit.yml` runs `scripts/audit_site.py` (`23/23`), `test_safeurl.mjs`, `test_storage.mjs`, and syntax checks; `.github/workflows/runtime-audit.yml` runs pinned `playwright@1.66.1` Chromium smoke tests (`11/11`, including denied-storage resilience and weekly live HTTPS checks).
7. **Supply-Chain & Branch Controls:** All third-party GitHub Actions are SHA-pinned (`checkout@7.0.1`, `setup-python@7.1.0`, `setup-node@7.2.0`). GitHub ruleset `Protect main - Production` (ID `30879587`) requires pull requests, squash merges, resolved conversations, and passing `audit` + `smoke` checks (strict up-to-date, zero bypass actors, deletion and force-pushes blocked).
8. **GitHub Secret Scanning, Push Protection & Dependabot:** Secret scanning, push protection, vulnerability alerts, Dependabot weekly version updates (`.github/dependabot.yml`), and Dependabot automated security updates are all enabled and verified.
9. **Zero Trackers by Default:** Zero cookies and zero third-party analytics calls (`data/site_config.json` keeps `analytics.enabled: false`, `sync.liveApiOverlay: false`, and `sync.liveActionsOverlay: false`).

## Accepted GitHub Pages Platform Limitations

By architectural decision, `outrajas.tech` stays on free GitHub Pages (no Cloudflare migration or reverse proxy). GitHub Pages does not let static repositories emit custom HTTP response headers, so the following controls are unavailable and intentionally documented rather than simulated:

- `Strict-Transport-Security` (HSTS) HTTP response header
- `Content-Security-Policy` HTTP response header and `frame-ancestors` (browsers ignore `frame-ancestors` inside `<meta>` CSP)
- `X-Frame-Options` HTTP response header
- `X-Content-Type-Options: nosniff` HTTP response header
- `Permissions-Policy` HTTP response header
- WAF rate limiting / custom cache-control headers
