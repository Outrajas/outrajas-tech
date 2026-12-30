# Security Policy (`outrajas.tech`)

This repository hosts a static portfolio website served via GitHub Pages. No user accounts, passwords, databases, or server-side secrets are stored here.

## Reporting a Vulnerability or Data Issue

If you spot a security issue, broken safeguard, exposed private data, or suspicious commit on `outrajas.tech`:

- Email: `ojas@outrajas.tech` (preferred for domain/security reports) or `ojasapratim@gmail.com`
- RFC 9116 disclosure file: `https://outrajas.tech/.well-known/security.txt`
- Live audit report: `https://outrajas.tech/audit.html`

## Safeguards Currently Active

1. **Strict `<meta>` Content Security Policy (`script-src 'self' https://cdn.jsdelivr.net`)**: zero `'unsafe-inline'` scripts and zero `'unsafe-eval'`.
2. **Referrer & Tabnabbing Protection**: `<meta name="referrer" content="strict-origin-when-cross-origin">`, plus `rel="noopener noreferrer"` on all external `target="_blank"` links and `window.open` calls.
3. **XSS & URL Sanitization**: all dynamic HTML is escaped (`esc()`) and dynamic URLs from JSON or the GitHub API pass `safeUrl()`, blocking `javascript:`, `vbscript:`, `data:`, and protocol-relative `//` bypasses.
4. **Pinned Third-Party Dependencies**: `three@0.160.0` and `pdfjs-dist@4.8.69` pinned to exact versions on `cdn.jsdelivr.net`.
5. **Automated CI Audits**: `.github/workflows/security-audit.yml` runs `scripts/audit_site.py`, JS/Python syntax checks, secret/private-file leak guards, and JSON/link validation on every push, PR, and weekly schedule.
6. **GitHub Secret Scanning & Push Protection**: enabled on the repository; Dependabot updates configured via `.github/dependabot.yml`.
7. **Zero Trackers by Default**: zero cookies, zero third-party analytics beacons unless explicitly enabled in `data/site_config.json`.

## Known GitHub Pages Limitations (Edge Cases)

GitHub Pages does not let static repositories customize HTTP response headers. The following protections require fronting the domain with a reverse proxy such as Cloudflare (free tier):

- `Strict-Transport-Security` (HSTS) response header
- `X-Frame-Options` / CSP `frame-ancestors 'none'` (ignored inside `<meta>` CSP by browsers)
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy` HTTP header
- WAF rate limiting / bot mitigation / custom cache headers
- Subresource Integrity (SRI) on dynamic ES module `import()` (not supported natively by `import()` in browsers; mitigated via exact version pinning)

Until HTTPS provisioning completes, avoid forcing `<meta upgrade-insecure-requests>` so plain-HTTP fallback assets do not break before GitHub issues the TLS certificate.
