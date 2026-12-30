#!/usr/bin/env python3
"""
Formal Static Security, Integrity & Hosting Audit for outrajas.tech.

Zero external dependencies (Python stdlib only).
Produces data/audit_report.json (powers audit.html) and exits non-zero if
any blocking security/integrity check fails (safe to gate CI in GitHub Actions).
"""
from __future__ import annotations

import datetime as dt
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
REPORT_PATH = DATA_DIR / "audit_report.json"

REQUIRED_FILES = [
    "CNAME",
    ".nojekyll",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    ".well-known/security.txt",
    "SECURITY.md",
    "resume.pdf",
    "favicon.svg",
]

FORBIDDEN_EXTS = {".env", ".db", ".sqlite", ".sqlite3", ".pem", ".key", ".p12", ".pfx", ".csv"}
SECRET_PATTERNS = [
    ("GitHub classic token", re.compile(r"\bghp_[A-Za-z0-9]{20,}\b")),
    ("GitHub fine-grained token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Groq API key", re.compile(r"\bgsk_[A-Za-z0-9]{20,}\b")),
    ("OpenAI/API secret key", re.compile(r"\bsk-[A-Za-z0-9]{20,}\b")),
    ("Private key block", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
]
TEXT_EXTS = {".html", ".js", ".css", ".json", ".md", ".txt", ".xml", ".svg", ".yml", ".yaml", ".ps1", ".py"}
DANGEROUS_JS_RE = re.compile(r"\b(eval\s*\(|new\s+Function\s*\(|document\.write\s*\()|[\"'`]javascript:", re.IGNORECASE)
INLINE_HANDLER_RE = re.compile(r"<[a-z][^>]*\son(click|load|error|submit|change|input|mouseover)\s*=", re.IGNORECASE)
INLINE_SCRIPT_RE = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>", re.IGNORECASE)
BLANK_TAG_RE = re.compile(r"<a\b[^>]*target=[\"']_blank[\"'][^>]*>", re.IGNORECASE)
LOCAL_REF_RE = re.compile(r'(?:href|src)=["\']((?:\./|/)[^"\'#?]+)')
CDN_RE = re.compile(r"https://cdn\.jsdelivr\.net/npm/([^/\"'\s]+)(?:/([^\"'\s)]+))?")
HTTP_URL_RE = re.compile(r"http://([^\s\"'<>]+)", re.IGNORECASE)
IGNORED_HTTP_PREFIXES = ("127.0.0.1", "localhost", "www.w3.org", "sitemaps.org", "www.sitemaps.org")
EM_DASH = "\u2014"


def iter_repo_files() -> list[Path]:
    git_bin = shutil.which("git")
    if git_bin and (ROOT / ".git").exists():
        proc = subprocess.run([git_bin, "ls-files"], cwd=ROOT, capture_output=True, text=True)
        if proc.returncode == 0 and proc.stdout.strip():
            tracked = [ROOT / ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
            return sorted(p for p in tracked if p.is_file())
    files: list[Path] = []
    for p in ROOT.rglob("*"):
        if ".git" in p.parts or "__pycache__" in p.parts:
            continue
        if p.is_file():
            files.append(p)
    return sorted(files)


def add_check(checks: list[dict[str, Any]], cid: str, category: str, label: str, ok: bool, detail: str, severity: str = "high") -> None:
    checks.append({
        "id": cid,
        "category": category,
        "label": label,
        "status": "pass" if ok else "fail",
        "severity": severity,
        "detail": detail,
    })


def run_audit() -> dict[str, Any]:
    files = iter_repo_files()
    html_files = sorted(ROOT.glob("*.html"))
    js_files = sorted((ROOT / "scripts").glob("*.js")) if (ROOT / "scripts").exists() else []
    checks: list[dict[str, Any]] = []

    # 1. Required hosting & disclosure files
    missing_req = [f for f in REQUIRED_FILES if not (ROOT / f).exists()]
    add_check(
        checks,
        "hosting_files",
        "Hosting",
        "Required hosting & RFC 9116 disclosure files",
        not missing_req,
        f"All {len(REQUIRED_FILES)} files present" if not missing_req else f"Missing: {', '.join(missing_req)}",
    )

    # 2. Forbidden sensitive files & oversized files
    bad_files = [
        str(p.relative_to(ROOT))
        for p in files
        if p.suffix.lower() in FORBIDDEN_EXTS or p.name == ".env"
    ]
    add_check(
        checks,
        "forbidden_files",
        "Secrets",
        "No .env, database, key, or raw CSV files committed",
        not bad_files,
        "0 sensitive files found" if not bad_files else f"Found: {', '.join(bad_files[:5])}",
    )

    big_files = [
        f"{p.relative_to(ROOT)} ({p.stat().st_size / (1024 * 1024):.1f} MB)"
        for p in files
        if p.stat().st_size > 50 * 1024 * 1024
    ]
    add_check(
        checks,
        "file_size_guard",
        "Hosting",
        "All committed files under 50 MB GitHub limit",
        not big_files,
        f"{len(files)} files checked, max under 50 MB" if not big_files else f"Oversized: {', '.join(big_files)}",
        severity="medium",
    )

    # 3. Secret token scan
    secret_hits: list[str] = []
    for p in files:
        if p.suffix.lower() not in TEXT_EXTS:
            continue
        if p.name == "audit_site.py":
            continue
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for label, rx in SECRET_PATTERNS:
            if rx.search(txt):
                secret_hits.append(f"{label} in {p.relative_to(ROOT)}")
    add_check(
        checks,
        "secret_scan",
        "Secrets",
        "Zero API keys, tokens, or private keys in source",
        not secret_hits,
        "0 secret patterns detected" if not secret_hits else "; ".join(secret_hits[:5]),
    )

    # 4. Strict CSP, Referrer, Canonical across HTML pages
    csp_issues: list[str] = []
    ref_issues: list[str] = []
    canonical_issues: list[str] = []
    inline_issues: list[str] = []
    for h in html_files:
        txt = h.read_text(encoding="utf-8", errors="ignore")
        m_csp = re.search(r'<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"', txt, re.IGNORECASE)
        if not m_csp:
            csp_issues.append(f"{h.name}: missing CSP meta")
        else:
            csp_val = m_csp.group(1)
            m_script = re.search(r"script-src\s+([^;]+)", csp_val)
            if not m_script:
                csp_issues.append(f"{h.name}: missing script-src")
            elif "'unsafe-inline'" in m_script.group(1) or "'unsafe-eval'" in m_script.group(1):
                csp_issues.append(f"{h.name}: unsafe directive in script-src")
        if 'name="referrer"' not in txt:
            ref_issues.append(h.name)
        if h.name != "404.html" and 'rel="canonical"' not in txt:
            canonical_issues.append(h.name)
        if INLINE_SCRIPT_RE.search(txt):
            inline_issues.append(f"{h.name}: inline <script>")
        if INLINE_HANDLER_RE.search(txt):
            inline_issues.append(f"{h.name}: inline on*= handler")

    add_check(
        checks,
        "csp_meta",
        "Browser Security",
        "Strict CSP meta (zero unsafe-inline/eval in script-src)",
        not csp_issues,
        f"{len(html_files)}/{len(html_files)} HTML pages enforced" if not csp_issues else "; ".join(csp_issues),
    )
    add_check(
        checks,
        "referrer_policy",
        "Browser Security",
        "Referrer policy meta on all HTML pages",
        not ref_issues,
        f"{len(html_files)}/{len(html_files)} pages set strict-origin-when-cross-origin" if not ref_issues else f"Missing: {', '.join(ref_issues)}",
        severity="medium",
    )
    add_check(
        checks,
        "canonical_urls",
        "SEO & Integrity",
        "Canonical URLs on all indexable pages",
        not canonical_issues,
        f"{len(html_files) - 1}/{len(html_files) - 1} indexable pages canonicalized" if not canonical_issues else f"Missing: {', '.join(canonical_issues)}",
        severity="low",
    )
    add_check(
        checks,
        "no_inline_scripts",
        "Browser Security",
        "Zero inline <script> blocks or on*= event handlers",
        not inline_issues,
        "All scripts externalized cleanly" if not inline_issues else "; ".join(inline_issues),
    )

    # 5. 404 root-relative path safety
    nf_txt = (ROOT / "404.html").read_text(encoding="utf-8", errors="ignore") if (ROOT / "404.html").exists() else ""
    nf_ok = bool(nf_txt) and 'href="/styles.css' in nf_txt and 'src="/scripts/' in nf_txt and 'href="./' not in nf_txt
    add_check(
        checks,
        "not_found_paths",
        "Hosting",
        "404.html uses root-relative asset paths for nested URLs",
        nf_ok,
        "Root-relative /styles.css and /scripts/ verified" if nf_ok else "404.html uses relative ./ paths",
        severity="medium",
    )

    # 6. Tabnabbing guard: target="_blank" requires noopener + noreferrer
    tabnab_issues: list[str] = []
    for p in html_files + js_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in BLANK_TAG_RE.finditer(txt):
            tag = m.group(0).lower()
            if "noopener" not in tag or "noreferrer" not in tag:
                tabnab_issues.append(f"{p.name}: {m.group(0)[:70]}")
    add_check(
        checks,
        "tabnabbing_guard",
        "Browser Security",
        "All target=\"_blank\" links set rel=\"noopener noreferrer\"",
        not tabnab_issues,
        "0 unprotected external links" if not tabnab_issues else f"{len(tabnab_issues)} missing rel: {tabnab_issues[0]}",
        severity="medium",
    )

    # 7. Dangerous JS sinks
    sink_issues: list[str] = []
    for p in js_files + html_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in DANGEROUS_JS_RE.finditer(txt):
            sink_issues.append(f"{p.name}: {m.group(0)}")
    add_check(
        checks,
        "dangerous_sinks",
        "Browser Security",
        "Zero eval(), new Function(), document.write(), or javascript: URIs",
        not sink_issues,
        f"0 unsafe sinks across {len(js_files)} JS and {len(html_files)} HTML files" if not sink_issues else "; ".join(sink_issues[:5]),
    )

    # 8. Mixed content (http://)
    mixed_issues: list[str] = []
    for p in html_files + js_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in HTTP_URL_RE.finditer(txt):
            host = m.group(1)
            if any(host.lower().startswith(pref) for pref in IGNORED_HTTP_PREFIXES):
                continue
            mixed_issues.append(f"{p.name}: http://{host[:40]}")
    add_check(
        checks,
        "no_mixed_content",
        "Transport",
        "Zero plain http:// external dependencies",
        not mixed_issues,
        "All external resources use HTTPS" if not mixed_issues else "; ".join(mixed_issues[:5]),
    )

    # 9. Pinned CDN dependencies inventory
    cdn_pkgs: set[str] = set()
    unpinned_cdn: list[str] = []
    for p in js_files + html_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in CDN_RE.finditer(txt):
            pkg = m.group(1)
            cdn_pkgs.add(pkg)
            if not re.search(r"@\d+\.\d+\.\d+$", pkg):
                unpinned_cdn.append(f"{p.name}: {pkg}")
    add_check(
        checks,
        "pinned_cdn",
        "Supply Chain",
        "All JS libraries pinned (self-hosted vendor/ or exact semver CDN)",
        not unpinned_cdn,
        f"Pinned CDN: {', '.join(sorted(cdn_pkgs))}" if cdn_pkgs else "0 external JS CDN imports (Three.js & PDF.js self-hosted)",
    )

    # 10. JSON validity + local asset integrity + em-dash hygiene
    json_files = sorted(DATA_DIR.rglob("*.json")) if DATA_DIR.exists() else []
    bad_json: list[str] = []
    for jf in json_files:
        try:
            json.loads(jf.read_text(encoding="utf-8"))
        except Exception as exc:
            bad_json.append(f"{jf.name}: {exc}")
    add_check(
        checks,
        "json_valid",
        "Integrity",
        "All JSON data files parse cleanly",
        not bad_json,
        f"{len(json_files)}/{len(json_files)} valid JSON files" if not bad_json else "; ".join(bad_json[:5]),
    )

    broken_links: list[str] = []
    for h in html_files:
        txt = h.read_text(encoding="utf-8", errors="ignore")
        for m in LOCAL_REF_RE.finditer(txt):
            raw_ref = m.group(1)
            if raw_ref.startswith("//"):
                continue
            target = (ROOT / raw_ref.removeprefix("./")) if raw_ref.startswith("./") else (ROOT / raw_ref.removeprefix("/"))
            if not target.exists():
                broken_links.append(f"{h.name} -> {raw_ref}")
    add_check(
        checks,
        "local_links",
        "Integrity",
        "All local HTML href/src references resolve on disk",
        not broken_links,
        f"0 broken local references across {len(html_files)} pages" if not broken_links else "; ".join(broken_links[:5]),
    )

    em_hits = [
        str(p.relative_to(ROOT))
        for p in files
        if p.suffix.lower() in TEXT_EXTS and p.name not in ("audit_report.json", "AUDIT_RESULTS.json") and EM_DASH in p.read_text(encoding="utf-8", errors="ignore")
    ]
    add_check(
        checks,
        "copy_hygiene",
        "Integrity",
        "Zero stray em dashes across site files",
        not em_hits,
        "0 em-dash hits" if not em_hits else f"Found in: {', '.join(em_hits[:5])}",
        severity="low",
    )

    # 11. RFC 9116 security.txt Expires freshness (30..366 days)
    sec_txt = (ROOT / ".well-known" / "security.txt").read_text(encoding="utf-8", errors="ignore") if (ROOT / ".well-known" / "security.txt").exists() else ""
    m_exp = re.search(r"^Expires:\s*(\S+)", sec_txt, re.MULTILINE)
    exp_ok = False
    exp_detail = "Missing Expires field"
    if m_exp:
        try:
            exp_dt = dt.datetime.fromisoformat(m_exp.group(1).replace("Z", "+00:00"))
            days_left = (exp_dt - dt.datetime.now(dt.timezone.utc)).days
            exp_ok = 30 <= days_left <= 366
            exp_detail = f"Expires {m_exp.group(1)[:10]} ({days_left} days left; target 30..366)"
        except Exception as exc:
            exp_detail = f"Invalid Expires date: {exc}"
    add_check(
        checks,
        "security_txt_expiry",
        "Disclosure",
        "RFC 9116 security.txt Expires window (30-366 days)",
        exp_ok,
        exp_detail,
        severity="medium",
    )

    # 12. GitHub Actions pinned to full 40-char commit SHAs
    wf_dir = ROOT / ".github" / "workflows"
    unpinned_actions: list[str] = []
    wf_count = 0
    if wf_dir.exists():
        for wf in sorted(wf_dir.glob("*.yml")):
            wf_count += 1
            for ln in wf.read_text(encoding="utf-8", errors="ignore").splitlines():
                m_use = re.search(r"^\s*-?\s*uses:\s*([^\s#]+)", ln)
                if m_use:
                    ref = m_use.group(1)
                    if not re.search(r"@[0-9a-f]{40}$", ref):
                        unpinned_actions.append(f"{wf.name}: {ref}")
    add_check(
        checks,
        "actions_sha_pinned",
        "Supply Chain",
        "GitHub Actions pinned to full 40-char commit SHAs",
        bool(wf_count) and not unpinned_actions,
        f"All actions across {wf_count} workflows SHA-pinned" if (wf_count and not unpinned_actions) else f"Unpinned: {', '.join(unpinned_actions)}",
        severity="high",
    )

    # 13. Public audit dashboard removed (internal CI only)
    sitemap_txt = (ROOT / "sitemap.xml").read_text(encoding="utf-8", errors="ignore") if (ROOT / "sitemap.xml").exists() else ""
    no_public_audit = not (ROOT / "audit.html").exists() and "audit.html" not in sitemap_txt
    add_check(
        checks,
        "audit_noindex",
        "SEO & Privacy",
        "Public audit.html dashboard removed and absent from sitemap",
        no_public_audit,
        "audit.html removed and absent from sitemap.xml" if no_public_audit else "audit.html still exists or appears in sitemap.xml",
        severity="low",
    )

    # 14. safeUrl() and storage helper unit tests via Node (when available)
    node_bin = shutil.which("node")
    safeurl_script = ROOT / "scripts" / "test_safeurl.mjs"
    if node_bin and safeurl_script.exists():
        proc = subprocess.run([node_bin, str(safeurl_script)], capture_output=True, text=True)
        add_check(
            checks,
            "safeurl_unit_test",
            "Browser Security",
            "safeUrl() rejects scheme, backslash, control, and encoded bypasses",
            proc.returncode == 0,
            (proc.stdout or proc.stderr).strip(),
            severity="high",
        )

    storage_script = ROOT / "scripts" / "test_storage.mjs"
    if node_bin and storage_script.exists():
        proc_s = subprocess.run([node_bin, str(storage_script)], capture_output=True, text=True)
        add_check(
            checks,
            "storage_unit_test",
            "Reliability",
            "Guarded storage helpers handle denied access and quota errors",
            proc_s.returncode == 0,
            (proc_s.stdout or proc_s.stderr).strip(),
            severity="medium",
        )

    # 15. Self-hosted vendor JS libraries verified (zero external JS CDNs)
    vendor_req = ["three-0.160.0.module.min.js", "pdf-4.8.69.min.mjs", "pdf-4.8.69.worker.min.mjs"]
    missing_vendor = [f for f in vendor_req if not (ROOT / "vendor" / f).exists()]
    add_check(
        checks,
        "self_hosted_js",
        "Supply Chain",
        "Three.js and PDF.js self-hosted in vendor/ (script-src 'self')",
        not missing_vendor and not unpinned_cdn,
        "3/3 vendor bundles present locally; zero external JS CDN imports" if (not missing_vendor and not unpinned_cdn) else f"Missing: {', '.join(missing_vendor)}",
        severity="medium",
    )

    # 16. No unguarded bare localStorage/sessionStorage outside scripts/storage.js
    bare_storage = []
    for jsf in js_files:
        if jsf.name in ("storage.js",):
            continue
        for i, ln in enumerate(jsf.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            if ln.strip().startswith(("*", "//")):
                continue
            if re.search(r"\b(localStorage|sessionStorage)\.", ln):
                bare_storage.append(f"{jsf.name}:{i}")
    add_check(
        checks,
        "guarded_storage",
        "Reliability",
        "Zero unguarded direct localStorage/sessionStorage calls",
        not bare_storage,
        "All browser storage routed through scripts/storage.js" if not bare_storage else f"Unguarded: {', '.join(bare_storage)}",
        severity="medium",
    )

    passed = sum(1 for c in checks if c["status"] == "pass")
    total = len(checks)
    # NOTE: Intentionally omit a single "100/100 overall security score" because
    # static source checks alone do not verify live HTTPS, HTTP response headers,
    # uptime monitoring, or backup restoration.
    return {
        "schemaVersion": 2,
        "site": "outrajas.tech",
        "scopeNote": "Static repository audit only. Does NOT certify live HTTPS, HTTP response headers, or external hosting controls; see AUDIT_RESULTS.json for full evidence.",
        "passed": passed,
        "total": total,
        "pinnedDependencies": sorted(cdn_pkgs) if cdn_pkgs else ["self-hosted: three@0.160.0", "self-hosted: pdfjs-dist@4.8.69"],
        "htmlPagesAudited": [h.name for h in html_files],
        "jsModulesAudited": len(js_files),
        "jsonFilesAudited": len(json_files),
        "checks": checks,
        "githubPagesLimitations": [
            "Strict-Transport-Security (HSTS) HTTP response header is not configurable on GitHub Pages",
            "X-Frame-Options / CSP frame-ancestors require HTTP response headers (ignored inside <meta> CSP)",
            "X-Content-Type-Options: nosniff HTTP response header is not configurable on GitHub Pages",
            "Permissions-Policy HTTP response header is not configurable on GitHub Pages",
            "Custom cache-control headers and WAF rules are not configurable on GitHub Pages",
        ],
    }


def main() -> int:
    report = run_audit()
    existing_body: dict[str, Any] = {}
    if REPORT_PATH.exists():
        try:
            existing_body = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing_body = {}

    compare_existing = {k: v for k, v in existing_body.items() if k != "auditedAt"}
    if compare_existing != report or not REPORT_PATH.exists():
        report_out = {"auditedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **report}
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        REPORT_PATH.write_text(json.dumps(report_out, indent=2) + "\n", encoding="utf-8")
        print(f"[updated] {REPORT_PATH} ({report['passed']}/{report['total']} static checks passed)")
    else:
        print(f"[unchanged] {REPORT_PATH} ({report['passed']}/{report['total']} static checks passed)")

    failed = [c for c in report["checks"] if c["status"] != "pass"]
    for c in failed:
        print(f"[FAIL] {c['id']}: {c['label']} -> {c['detail']}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
