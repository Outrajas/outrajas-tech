# Deployment & Recovery Runbook (`outrajas.tech`)

## 1. Hosting & Repository Configuration
- **Host:** GitHub Pages (`build_type: legacy`)
- **Repository:** `https://github.com/Outrajas/outrajas-tech` (public)
- **Production branch / directory:** `main` / `/` (root)
- **Custom domain file:** `CNAME` (`outrajas.tech`)
- **Dot-folder preservation:** `.nojekyll` (required so `.well-known/security.txt` is served!)
- **Custom 404:** `404.html` (root-relative `/styles.css` & `/scripts/not_found.js`)
- **Build step:** None (pure static HTML/CSS/ES modules; zero `npm install`)

## 2. Current Verified DNS Records (Name.com)
Do **not** delete `MX` or `TXT` rows when changing hosting or nameservers.

| Type | Host | Value / Target | TTL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `A` | `@` (blank) | `185.199.108.153` | `300` | GitHub Pages IPv4 |
| `A` | `@` (blank) | `185.199.109.153` | `300` | GitHub Pages IPv4 |
| `A` | `@` (blank) | `185.199.110.153` | `300` | GitHub Pages IPv4 |
| `A` | `@` (blank) | `185.199.111.153` | `300` | GitHub Pages IPv4 |
| `CNAME` | `www` | `outrajas.github.io` | `300` | Redirects `www` to apex |
| `MX` | `@` | `mx3.name.com` .. `mx8.name.com` | `300` | Name.com email forwarding |
| `TXT` | `@` | `v=spf1 a mx ~all` | `300` | SPF record for email |

*(No `AAAA`, `CAA`, or `DS` records exist as of 2026-12-30.)*

## 3. TLS Recovery & Certificate Troubleshooting
If `https://outrajas.tech/` fails with `SEC_E_WRONG_PRINCIPAL` / `CN=*.github.io`:
1. Confirm all 4 `A` records match the table above across `1.1.1.1` and `8.8.8.8`.
2. Open `https://github.com/Outrajas/outrajas-tech/settings/pages`.
3. Click **Check again** next to `outrajas.tech`.
4. If GitHub stays stuck with no cert for >1 hour, clear the Custom domain field, Save, wait 2 minutes, re-enter `outrajas.tech`, Save (this forces Let's Encrypt re-provisioning).
5. Once **DNS check successful** and certificate appear, tick **Enforce HTTPS**.
6. Verify locally in PowerShell:
   ```powershell
   curl.exe -sS -D - -o NUL -L "https://outrajas.tech/"
   curl.exe -sS -D - -o NUL -L "https://www.outrajas.tech/"
   curl.exe -sS "https://outrajas.tech/.well-known/security.txt"
   ```

## 4. Optional Free Cloudflare Fronting (Headers + Instant SSL + Analytics)
GitHub Pages cannot emit custom HTTP security headers. To add them later:
1. Add `outrajas.tech` to Cloudflare (Free plan) and verify **all** records above (`4 A`, `1 CNAME`, `6 MX`, `1 TXT`) are imported identically before switching nameservers at Name.com.
2. **SSL/TLS:** Use `Full` briefly until GitHub Pages issues its own cert, then lock to **`Full (strict)`** + **Always Use HTTPS**.
3. **Transform Rules -> Modify Response Header:** Add:
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
   - `Strict-Transport-Security: max-age=86400` *(only after verified HTTPS; raise to `31536000` later)*
4. **Web Analytics:** Enable free cookie-free token -> paste into `data/site_config.json` -> add `https://static.cloudflareinsights.com` to `<meta>` CSP `script-src` and `connect-src`.

## 5. Deployment & Resume Update Workflow
- **Site changes:** Push to `main`; GitHub Pages rebuilds in ~40–60s. Run `python scripts/audit_site.py` first (`20/20` required).
- **Live project sync:** `.github/workflows/sync-portfolio.yml` runs every 6 hours automatically and updates `data/live_sync.json` / `data/resume_meta.json` only when changed.
- **Resume update:** Run `.\scripts\sync_resume.ps1` (copies PDF, updates SHA-256 metadata, commits, pushes) **or** upload `resume.pdf` directly on GitHub web UI.

## 6. Rollback Procedure
1. Identify the last good release tag (`git tag -l`, e.g., `v2.3.0`, `v2.4.0`).
2. Create a safe revert commit (never force-push `main`):
   ```powershell
   git revert --no-edit <bad_commit_sha>
   git push origin main
   ```
3. Confirm Pages build completes (`gh api repos/Outrajas/outrajas-tech/pages/builds/latest`).
4. If Cloudflare is enabled, purge cache from **Caching -> Configuration -> Purge Everything**.
5. Verify homepage, `resume.html`, and `/.well-known/security.txt` return expected content.

## 7. Maintenance Calendar & Backup Recovery
- **Every push / PR:** `security-audit.yml` (`audit_site.py`, `test_safeurl.mjs`, JS/Py syntax).
- **Weekly:** Dependabot Actions PR review, live HTTPS & `security.txt` expiry check (CI fails when `<30` days remain).
- **Monthly:** Inspect failed Actions runs, GitHub Pages status, `outrajas.tech` mail forwarding, and Lighthouse scores.
- **Quarterly:** Clone repository mirror (`git clone --mirror https://github.com/Outrajas/outrajas-tech.git`) to an off-machine drive, verify restore into a clean folder, check registrar auto-renewal/MFA/transfer lock, and review `SECURITY.md`.
