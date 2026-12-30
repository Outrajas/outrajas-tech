# outrajas.tech: Portfolio Release v2.4.1 (2026-12-30)

Production HTTPS recovery milestone.

## Highlights in v2.4.1
- **Valid HTTPS Live:** GitHub Pages issued Let's Encrypt (`YR1`) certificate covering `outrajas.tech` and `www.outrajas.tech` (valid `2026-12-30` to `2027-03-30`).
- **Enforce HTTPS Enabled:** `https_enforced: true` verified across `http://outrajas.tech/`, `http://www.outrajas.tech/`, and `https://www.outrajas.tech/` (all single-hop `301` -> `https://outrajas.tech/` `200 OK`), plus `https://outrajas.tech/.well-known/security.txt` (`200 OK`).
- **Updated Evidence Records:** Updated `AUDIT_RESULTS.json` and `AUDIT_REPORT.md` (`13` PASS, `3` MEDIUM FAIL, `3` BLOCKED, `5` NEEDS REVIEW; `0` CRITICAL open).

## Previous: v2.4.0 (2026-12-30)
- Evidence-based dashboard, `safeUrl()` bypass fixes (`17/17`), SHA-pinned Actions, 20-check static audit, rate-limit backoff, formal reports.
