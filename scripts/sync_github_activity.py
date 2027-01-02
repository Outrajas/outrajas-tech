#!/usr/bin/env python3
"""
Sync live public GitHub repository activity and resume metadata into:
  - data/live_sync.json
  - data/resume_meta.json

Uses only the Python standard library (zero external dependencies).
Safe to run locally or in GitHub Actions (reads optional GITHUB_TOKEN env var).
Only rewrites output JSON when underlying repository/resume data changes so
scheduled commits stay clean and noise-free.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
PROJECTS_DIR = DATA_DIR / "projects"
LIVE_SYNC_PATH = DATA_DIR / "live_sync.json"
RESUME_PATH = ROOT / "resume.pdf"
RESUME_META_PATH = DATA_DIR / "resume_meta.json"

GITHUB_REPO_RE = re.compile(r"^https?://github\.com/([^/]+)/([^/#?]+?)(?:\.git)?/?$", re.IGNORECASE)
LINK_LAST_RE = re.compile(r'[?&]page=(\d+)[^>]*>;\s*rel="last"')


def build_headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "outrajas-tech-portfolio-sync/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def gh_get(url: str, headers: dict[str, str]) -> tuple[Any, dict[str, str]]:
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        resp_headers = {k.lower(): v for k, v in resp.headers.items()}
        return json.loads(raw), resp_headers


def parse_owner_repo(repo_url: str) -> tuple[str, str] | None:
    m = GITHUB_REPO_RE.match((repo_url or "").strip())
    if not m:
        return None
    return m.group(1), m.group(2)


def fetch_repo_snapshot(slug: str, owner: str, repo: str, headers: dict[str, str]) -> dict[str, Any]:
    base = f"https://api.github.com/repos/{owner}/{repo}"
    meta, _ = gh_get(base, headers)
    default_branch = meta.get("default_branch") or "main"

    commits_raw, _ = gh_get(f"{base}/commits?sha={default_branch}&per_page=30", headers)
    recent_commits = []
    for c in commits_raw if isinstance(commits_raw, list) else []:
        sha = str(c.get("sha") or "")
        commit_obj = c.get("commit") or {}
        author_obj = commit_obj.get("author") or {}
        msg = str(commit_obj.get("message") or "").splitlines()[0].strip()
        iso_date = str(author_obj.get("date") or "")
        short_date = iso_date[:10] if len(iso_date) >= 10 else ""
        recent_commits.append({
            "sha": sha,
            "shortSha": sha[:7],
            "date": short_date,
            "timestamp": iso_date,
            "message": msg[:180],
            "url": c.get("html_url") or f"https://github.com/{owner}/{repo}/commit/{sha}",
        })

    # Exact total commit count from GitHub Link header (per_page=1)
    total_commits = len(recent_commits)
    try:
        one_commit, one_headers = gh_get(f"{base}/commits?sha={default_branch}&per_page=1", headers)
        link = one_headers.get("link", "")
        m = LINK_LAST_RE.search(link)
        if m:
            total_commits = int(m.group(1))
        elif isinstance(one_commit, list):
            total_commits = len(one_commit)
    except Exception:
        pass

    languages: dict[str, float] = {}
    try:
        langs_raw, _ = gh_get(f"{base}/languages", headers)
        if isinstance(langs_raw, dict) and langs_raw:
            total_bytes = sum(int(v) for v in langs_raw.values())
            if total_bytes > 0:
                languages = {
                    k: round((int(v) / total_bytes) * 100.0, 1)
                    for k, v in sorted(langs_raw.items(), key=lambda kv: kv[1], reverse=True)[:5]
                }
    except Exception:
        pass

    return {
        "slug": slug,
        "fullName": meta.get("full_name") or f"{owner}/{repo}",
        "repo": meta.get("html_url") or f"https://github.com/{owner}/{repo}",
        "defaultBranch": default_branch,
        "pushedAt": meta.get("pushed_at") or "",
        "updatedAt": meta.get("updated_at") or "",
        "stars": int(meta.get("stargazers_count") or 0),
        "forks": int(meta.get("forks_count") or 0),
        "openIssues": int(meta.get("open_issues_count") or 0),
        "totalCommits": total_commits,
        "languages": languages,
        "recentCommits": recent_commits,
    }


def collect_project_repos() -> list[tuple[str, str, str]]:
    found: list[tuple[str, str, str]] = []
    for path in sorted(PROJECTS_DIR.glob("*.json")):
        try:
            proj = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"[warn] could not parse {path.name}: {exc}", file=sys.stderr)
            continue
        slug = str(proj.get("slug") or path.stem)
        parsed = parse_owner_repo(str(proj.get("repo") or ""))
        if parsed:
            found.append((slug, parsed[0], parsed[1]))
    return found


def load_json_if_exists(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def sync_github_repos() -> bool:
    headers = build_headers()
    existing = load_json_if_exists(LIVE_SYNC_PATH)
    existing_repos = existing.get("repos") if isinstance(existing.get("repos"), dict) else {}
    new_repos: dict[str, Any] = {}
    had_errors = False

    targets = collect_project_repos()
    for slug, owner, repo in targets:
        try:
            snap = fetch_repo_snapshot(slug, owner, repo, headers)
            new_repos[slug] = snap
            print(f"[ok] {slug}: {snap['fullName']} ({snap['totalCommits']} commits, pushed {snap['pushedAt']})")
        except urllib.error.HTTPError as exc:
            had_errors = True
            print(f"[warn] {slug} ({owner}/{repo}): HTTP {exc.code}", file=sys.stderr)
            if slug in existing_repos:
                new_repos[slug] = existing_repos[slug]
        except Exception as exc:
            had_errors = True
            print(f"[warn] {slug} ({owner}/{repo}): {exc}", file=sys.stderr)
            if slug in existing_repos:
                new_repos[slug] = existing_repos[slug]

    if not new_repos:
        print("[error] no repository snapshots collected", file=sys.stderr)
        return False

    if new_repos == existing_repos and LIVE_SYNC_PATH.exists():
        print("[unchanged] data/live_sync.json already matches GitHub")
        return not had_errors

    payload = {
        "schemaVersion": 1,
        "syncedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "repos": new_repos,
    }
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LIVE_SYNC_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"[updated] {LIVE_SYNC_PATH}")
    return True


def git_last_commit_iso(rel_path: str) -> str:
    try:
        out = subprocess.check_output(
            ["git", "-C", str(ROOT), "log", "-1", "--format=%cI", "--", rel_path],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
        return out
    except Exception:
        return ""


def sync_resume_meta() -> None:
    if not RESUME_PATH.exists():
        print("[warn] resume.pdf not found", file=sys.stderr)
        return

    raw = RESUME_PATH.read_bytes()
    sha256_short = hashlib.sha256(raw).hexdigest()[:12]
    size_bytes = len(raw)

    existing = load_json_if_exists(RESUME_META_PATH)
    # Keep existing timestamps stable when the PDF bytes haven't changed so
    # pre-commit local syncs and post-merge CI runs don't ping-pong on commit time.
    if (
        existing.get("sha256") == sha256_short
        and existing.get("sizeBytes") == size_bytes
        and existing.get("updatedAt")
        and existing.get("updatedDate")
    ):
        updated_iso = str(existing["updatedAt"])
        updated_date = str(existing["updatedDate"])
    else:
        # Prefer the file's real last-commit timestamp so clean CI checkouts keep accurate dates
        updated_iso = git_last_commit_iso("resume.pdf")
        if not updated_iso:
            mtime = dt.datetime.fromtimestamp(RESUME_PATH.stat().st_mtime, tz=dt.timezone.utc)
            updated_iso = mtime.strftime("%Y-%m-%dT%H:%M:%SZ")
        updated_date = updated_iso[:10]

    candidate = {
        "file": "./resume.pdf",
        "downloadName": "Ojas_Apratim_Resume.pdf",
        "sha256": sha256_short,
        "sizeBytes": size_bytes,
        "updatedAt": updated_iso,
        "updatedDate": updated_date,
    }
    if candidate == existing and RESUME_META_PATH.exists():
        print("[unchanged] data/resume_meta.json already current")
        return

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    RESUME_META_PATH.write_text(json.dumps(candidate, indent=2) + "\n", encoding="utf-8")
    print(f"[updated] {RESUME_META_PATH} (sha={sha256_short}, date={updated_date}, bytes={size_bytes})")


def main() -> int:
    ok = sync_github_repos()
    sync_resume_meta()
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
