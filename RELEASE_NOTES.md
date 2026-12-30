# outrajas.tech: Portfolio Release v2.3.0 (2026-12-30)

Production standalone static multi-page portfolio hosted on GitHub Pages (`outrajas.tech`).

## Highlights in v2.3.0
- **Browser Security Hardening:** Strict `<meta http-equiv="Content-Security-Policy">` (`script-src 'self' https://cdn.jsdelivr.net`, zero `'unsafe-inline'`, zero `'unsafe-eval'`), `strict-origin-when-cross-origin` referrer policy, canonical URLs, `safeUrl()` validator blocking `javascript:`/`vbscript:`/`data:`/`//`, and `rel="noopener noreferrer"` across all external links and `window.open` calls.
- **404 Route Safety:** Externalized `404.html` inline script to `/scripts/not_found.js` and switched asset paths to root-relative `/...` so nested 404 paths stay properly styled.
- **Disclosure & Supply Chain:** Added `.well-known/security.txt` (RFC 9116), `SECURITY.md`, and `.github/dependabot.yml` for GitHub Actions updates.
- **Formal Automated Audit:** Added `scripts/audit_site.py`, `data/audit_report.json`, and least-privilege `.github/workflows/security-audit.yml` (`contents: read`) running on push, PR, and weekly cron.
- **Security, Audit & Status Dashboard (`audit.html`):** Displays real measured audit checks, connected repo sync health, live GitHub Actions runs, resume SHA-256 integrity, privacy-first analytics posture, and GitHub Pages platform edge cases.
- **Zero-Tracker Analytics Hook:** Added dormant `scripts/analytics_hook.js` + `data/site_config.json` ready for cookie-free Cloudflare Web Analytics, Plausible, or Umami.

## Previous: v2.2.0 (2026-12-30)
- GitHub live-sync Action + built-in single-page PDF resume viewer (`resume.html`) + upgraded connected cursive handwriting engine and Act 04 text.
