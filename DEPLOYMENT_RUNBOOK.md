# Deployment & Recovery Runbook (`outrajas.tech`)

## 1. Fixed Hosting Architecture
- **Host:** GitHub Pages (`build_type: legacy`, free tier). **Fixed decision:** no paid hosting, no VPS, no database/backend, and no Cloudflare migration or proxy.
- **Repository:** `https://github.com/Outrajas/outrajas-tech` (public)
- **Production branch / directory:** `main` / `/` (root)
- **Branch ruleset:** `Protect main - Production` (ID `30879587`, active, zero bypass actors, PRs mandatory, squash-merge only, conversation resolution required, force-push and deletion blocked, strict required checks `audit` and `smoke`).
- **Custom domain file:** `CNAME` (`outrajas.tech`)
- **Dot-folder preservation:** `.nojekyll` (required so `.well-known/security.txt` is served)
- **Custom 404:** `404.html` (root-relative `/styles.css` and `/scripts/not_found.js`)
- **Self-hosted runtime JS:** `vendor/three-0.160.0.module.min.js`, `vendor/pdf-4.8.69.min.mjs`, `vendor/pdf-4.8.69.worker.min.mjs`
- **Build step:** None (pure static HTML/CSS/ES modules; zero `npm install`)

## 2. Current Verified DNS Records (Name.com)
Do **not** delete `MX` or `TXT` rows during any future maintenance.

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

## 3. HTTPS & Certificate Verification
- Current certificate: Let's Encrypt (`YR1`), covers `outrajas.tech` and `www.outrajas.tech`, valid `2026-12-30` to `2027-03-30` (`https_enforced: true`). GitHub Pages handles renewal automatically.
- If TLS ever fails (`SEC_E_WRONG_PRINCIPAL` / `CN=*.github.io`): confirm the 4 `A` records above on `1.1.1.1` and `8.8.8.8`, then open `https://github.com/Outrajas/outrajas-tech/settings/pages` and click **Check again** (or clear, save, wait 2 minutes, re-enter `outrajas.tech`, save, then re-enable **Enforce HTTPS**).
- Quick verification commands (PowerShell 5.1):
  ```powershell
  curl.exe -sS -D - -o NUL -L "https://outrajas.tech/"
  curl.exe -sS -D - -o NUL -L "https://www.outrajas.tech/"
  curl.exe -sS -D - -o NUL -L "http://outrajas.tech/"
  curl.exe -sS "https://outrajas.tech/.well-known/security.txt"
  ```

## 4. Accepted Platform Trade-Off (No Custom Response Headers)
GitHub Pages does not expose custom HTTP response headers (`HSTS`, response-header `CSP`/`frame-ancestors`, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`). Under the fixed free GitHub Pages architecture, browser-side `<meta>` CSP (`script-src 'self'`), `safeUrl()`, `esc()`, referrer meta, self-hosted `vendor/` JS, and HTTPS enforcement are the active mitigations. Do not commit unused `_headers` files.

## 5. Deployment, Sync & Resume Workflow
- **Site changes:** Create a branch, run `python scripts/audit_site.py` (`23/23` required), open a PR against `main`, wait for `audit` and `smoke`, and **squash-merge** (direct pushes to `main` are blocked by ruleset `30879587`).
- **Live project sync:** `.github/workflows/sync-portfolio.yml` runs every 6 hours (`workflow_dispatch` also available). When metadata changes, it validates JSON and opens/updates a `bot/sync-metadata` PR. Note: PRs created by `GITHUB_TOKEN` may require manual owner approval to execute `pull_request` workflows (do not introduce a permanent PAT solely to bypass that).
- **Resume update:** Run `.\scripts\sync_resume.ps1` (copies PDF, updates SHA-256 metadata) on a branch and merge via PR, or update `resume.pdf` through a PR on GitHub web UI.

## 6. Rollback Procedure (Ruleset-Safe)
Never force-push `main`. To roll back a bad release:
1. Identify the bad merge commit or last good release tag (`git tag -l`, e.g., `v2.5.0`).
2. Branch off `main`, revert cleanly, and open a PR:
   ```powershell
   git checkout -b fix/rollback-<tag>
   git revert --no-edit <bad_commit_sha>
   git push -u origin fix/rollback-<tag>
   gh pr create --base main --fill
   ```
3. Wait for `audit` and `smoke`, then squash-merge.
4. Confirm Pages build completes (`gh api repos/Outrajas/outrajas-tech/pages/builds/latest`) and verify `https://outrajas.tech/`, `/resume.html`, and `/.well-known/security.txt`.

## 7. Maintenance Calendar & Backup Verification
- **Every push / PR:** `security-audit.yml` (`audit`: `23/23` static checks, `safeUrl 17/17`, `storage 12/12`, syntax) and `runtime-audit.yml` (`smoke`: pinned `playwright@1.66.1` Chromium tests).
- **Weekly:** Dependabot version/security PR review; Wednesday cron runs Playwright against live `https://outrajas.tech/`; Monday cron checks `security.txt` expiry (`>=30` days remaining).
- **Monthly:** Review failed Actions runs, Pages status, `ojas@outrajas.tech` mail forwarding, and Lighthouse scores (baseline 2026-12-30: Desktop `93/100/100/100`, Mobile `68/100/100/100` due to Three.js `TBT 1,960 ms`).
- **Quarterly:** Run `git clone --mirror https://github.com/Outrajas/outrajas-tech.git` to **separate off-machine storage**, restore into a clean directory to verify, and confirm Name.com MFA, auto-renewal, and transfer lock. *(Note: a local scratch mirror/restore test succeeded on 2026-12-30: `26` commits, `18` tags, `102.68 MB`; this verifies recoverability, not off-machine storage.)*
