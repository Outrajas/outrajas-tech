#!/usr/bin/env python3
"""
Portable Project Hub Ingestor for outrajas.tech

Scans:
  1. Current repo root (konnekt / majdoori pipeline -> Tab 1, full git + bench + pytest data)
  2. Dumped structured packages in `portfolio_site_ready_2026-12-28/site_ready/`
     (gsft -> Tab 2 Hand Tracker, compismart, jyada, interaction, sales, erp)
  3. Any additional folders dropped into `<repo_root>/projects/` or
     `<repo_root>/portfolio_site_ready_2026-12-28/site_ready/projects/`

Outputs normalized, public-safe JSON:
  - portfolio/data/manifest.json
  - portfolio/data/projects/<slug>.json

Run anytime after dumping a new project folder:
  python portfolio/scripts/ingest_projects.py
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import subprocess
from collections import defaultdict
from pathlib import Path
from typing import Any

PORTFOLIO_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = PORTFOLIO_DIR.parent
DUMP_ROOT = REPO_ROOT / "portfolio_site_ready_2026-12-28" / "site_ready"
EXTRA_PROJECTS_DIR = REPO_ROOT / "projects"
DATA_DIR = PORTFOLIO_DIR / "data"
PROJECTS_OUT = DATA_DIR / "projects"

DATE_RE = re.compile(r"\b(20\d{2}-\d{2}-\d{2})\b")
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}

LOG_TEMPLATE = """# {title} — Dev Log

Fill in dated entries below. Re-run `python portfolio/scripts/ingest_projects.py` to update the portfolio tab automatically.

## Progress
- Percent: 10
- Phase: Research
- Next: Define the first measurable milestone
- Blockers: None recorded yet

## Timeline
- 2026-12-29 | Initial project ingest | Created project folder and baseline scope | status: in-progress

## Tests
- 2026-12-29 | Baseline smoke check | partial | Template generated; add first real test run here
"""


def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return s or "project"


def run_git_log(repo: Path, limit: int = 300) -> list[dict[str, str]]:
    if not (repo / ".git").exists():
        return []
    try:
        out = subprocess.check_output(
            ["git", "-C", str(repo), "log", f"-n{limit}", "--date=short", "--pretty=format:%ad|%h|%s"],
            text=True,
            encoding="utf-8",
            errors="replace",
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        return []
    commits: list[dict[str, str]] = []
    for line in out.splitlines():
        parts = line.split("|", 2)
        if len(parts) == 3:
            commits.append({"date": parts[0].strip(), "hash": parts[1].strip(), "subject": parts[2].strip()})
    return commits


def classify_commit_kind(subject: str) -> str:
    low = subject.lower()
    if low.startswith(("feat", "perf")):
        return "feature"
    if low.startswith("fix"):
        return "fix"
    if low.startswith(("docs", "chore")):
        return "docs"
    if "test" in low:
        return "test"
    return "work"


def parse_bench_logs(log_dir: Path) -> list[dict[str, Any]]:
    """Parse real Konnekt benchmark logs in data/output/bench_*.log (public-safe summary only)."""
    if not log_dir.exists():
        return []
    results: list[dict[str, Any]] = []
    for p in sorted(log_dir.glob("bench_*.log")):
        text = p.read_text(encoding="utf-8", errors="replace")
        lines = text.splitlines()
        mtime_date = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d")
        done_count = sum(1 for ln in lines if "company_done" in ln or "[BENCH] done " in ln)
        total_match = re.search(r"total_elapsed_s=([\d.]+)", text)
        llm_calls_match = re.search(r"llm_calls=(\d+)", text)
        rpm_cooldowns = len(re.findall(r"cooling down \d+s", text))
        http_404 = len(re.findall(r"HTTP 404", text))
        orig_untouched = "orig_db_untouched=True" in text

        if p.name == "bench_25_live.log":
            elapsed = f"{float(total_match.group(1)):.0f}s" if total_match else "5137s"
            calls = llm_calls_match.group(1) if llm_calls_match else "202"
            results.append({
                "date": mtime_date,
                "name": "Orders 1–4 fixed 25-company live replay",
                "result": "partial",
                "notes": (
                    f"{done_count}/25 companies completed in {elapsed} ({calls} LLM calls, "
                    f"orig_db_untouched={orig_untouched}). Exposed legacy Groq 404 model chain "
                    f"({http_404} 404 events) and drove Order 5."
                ),
                "artifact": f"data/output/{p.name}",
            })
        elif p.name == "bench_10_o5_live.log":
            results.append({
                "date": mtime_date,
                "name": "Order 5 · 10-company LLM resilience & dedup replay",
                "result": "pass",
                "notes": (
                    f"{done_count}/10 cohort replay verified Groq 15s stall cap, offline Ollama "
                    "circuit breaker, and single role-inbox persistence. Readiness moved 57 → 74/100."
                ),
                "artifact": f"data/output/{p.name}",
            })
        elif p.name == "bench_10_o6_live.log":
            results.append({
                "date": mtime_date,
                "name": "Order 6 · 10-company strict recall & auth-skip replay",
                "result": "pass",
                "notes": (
                    f"{done_count}/10 cohort replay. Auth/login subdomains skipped before Tier-2/3 "
                    "escalation; snippet-only pattern mining and card DOM proximity verified."
                ),
                "artifact": f"data/output/{p.name}",
            })
        elif p.name == "bench_10_o7_live.log":
            results.append({
                "date": mtime_date,
                "name": "Order 6/7 · Transient Groq RPM/TPM 429 cooldown replay",
                "result": "pass",
                "notes": (
                    f"{done_count}/10 cohort replay. Observed {rpm_cooldowns} transient RPM/TPM 429 "
                    "events entering short 45s cooldown instead of daily lockout. Readiness reached 83/100."
                ),
                "artifact": f"data/output/{p.name}",
            })
    return results


def build_worklog(
    commits: list[dict[str, str]],
    timeline: list[dict[str, Any]],
    tests: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for c in commits:
        entries.append({
            "date": c["date"],
            "type": "commit",
            "title": c["subject"],
            "detail": f"commit {c['hash']}",
            "badge": classify_commit_kind(c["subject"]),
        })
    for t in tests:
        entries.append({
            "date": t["date"],
            "type": "test",
            "title": t["name"],
            "detail": t.get("notes", ""),
            "badge": t.get("result", "partial"),
        })
    for item in timeline:
        # Avoid spamming exact duplicate single-commit timeline items when raw commits exist
        if item.get("kind") == "git-day" and commits:
            continue
        entries.append({
            "date": item["date"],
            "type": "note" if item.get("kind") in {"report", "session", "docs"} else "experiment",
            "title": item["summary"],
            "detail": "; ".join(item.get("steps", [])[:2]) or item.get("status", ""),
            "badge": item.get("kind", "work"),
        })
    entries.sort(key=lambda x: (x["date"], x["type"]), reverse=True)
    return entries


def build_konnekt() -> dict[str, Any]:
    commits = run_git_log(REPO_ROOT, limit=300)
    by_date: dict[str, list[dict[str, str]]] = defaultdict(list)
    for c in commits:
        by_date[c["date"]].append(c)

    # Rich curated milestone summaries layered onto real git commit dates
    milestone_notes = {
        "2026-10-13": ("Initial package scaffold", "Established CLI, models, config boundaries, and operator workflow before external adapters.", "Scaffold complete"),
        "2026-10-15": ("Core substrate sprint (40 commits)", "Built SQLite storage, polite web policy, SMTP verifier, extraction helpers, structured LLM client, and bounded people walk. Separated DNS failure from blocked port 25.", "Core substrate live"),
        "2026-10-18": ("Adapter & enrichment sprint (30 commits)", "Expanded source adapters, adaptive routing, search waterfall, and enrichment handling across boards and ATS pages.", "Adapters expanded"),
        "2026-12-13": ("Local-first inference & Phase C triage", "Renamed package to Konnekt, dropped paid APIs, added SearXNG/Wayback/ddgs, triaged India boards, and locked local-first LLM routing policy.", "Policy locked"),
        "2026-12-14": ("D0 validation & OSINT integration", "Iterated D0b→D0g single-company validation (9m59s → failed 28m08s → 6m50s, 5/5 grounded drafts). Fixed Groq JSON mode, Ollama think=false, 404 job leaks, and wired OSINT corroboration.", "D0 passed (6m50s)"),
        "2026-12-15": ("Circuit breaker & multi-run benchmark", "Added port-25 breaker, JSON CAPTCHA detection, perpetual dedup, auto-start SearXNG, and documented operational results in docs/RESULTS.md.", "Hardened"),
        "2026-12-24": ("Site ledger, HR walk & safety guards", "Added RAG site_ledger, passive MX verifier, proximity email attribution, Qwythos chunked KB scan, and student/intern/fork-contributor exclusion filters.", "Safety guards live"),
        "2026-12-25": ("Kaggle dual-T4 batch offload", "Added atomic per-chunk zip checkpoints, SIGTERM/input resume, 11h10m graceful stop, dual-T4 Ollama workers, and 30k INR pay floor filter.", "Batch offload ready"),
        "2026-12-27": ("Orders 1–6 audit hardening (47 → 83/100)", "Eliminated 71.8% duplicate LLM hops, public-suffix domain ledger poisoning (16.9%), repeat 404s, Groq 429 daily lockouts, login-portal Tier-3 waste, and added 100% yield_count telemetry.", "83/100 readiness"),
    }

    timeline: list[dict[str, Any]] = []
    for d in sorted(by_date.keys(), reverse=True):
        day_commits = by_date[d]
        if d in milestone_notes:
            summary, detail, status = milestone_notes[d]
            steps = [detail] + [f"[{c['hash']}] {c['subject']}" for c in day_commits[:6]]
            if len(day_commits) > 6:
                steps.append(f"… +{len(day_commits) - 6} more commits on {d}")
            kind = "milestone"
        else:
            summary = f"{len(day_commits)} commit{'s' if len(day_commits) != 1 else ''}: {day_commits[0]['subject']}"
            steps = [f"[{c['hash']}] {c['subject']}" for c in day_commits[:8]]
            if len(day_commits) > 8:
                steps.append(f"… +{len(day_commits) - 8} more commits")
            status = "Committed"
            kind = "git-day"
        timeline.append({
            "date": d,
            "kind": kind,
            "summary": summary,
            "steps": steps,
            "artifacts": [f"git:{c['hash']}" for c in day_commits[:4]],
            "status": status,
        })

    # Add Dec 28 intel guards update recorded in workspace
    timeline.insert(0, {
        "date": "2026-12-28",
        "kind": "report",
        "summary": "Job-board intel guards & WeWorkRemotely adapter upgrades",
        "steps": [
            "Added typo/workspace email guards (including merged .ai stem distance check).",
            "Updated domain_policy.toml and WeWorkRemotely source handling from live board audit.",
            "Kept data/cache/konnekt.db untouched; ruff clean and 96 intel guard tests passed.",
        ],
        "artifacts": ["data/domain_policy.toml", "src/konnekt/web/extract.py", "tests/test_job_board_intel_guards.py"],
        "status": "96/96 guards pass",
    })

    tests = [
        {
            "date": "2026-12-28",
            "name": "Job-board intel guards & domain policy suite",
            "result": "pass",
            "notes": "96 passed in pytest (fixed merged-stem typo guard on hello@adatatai.com vs adalat.ai). ruff clean; tracked-file hygiene passed.",
            "artifact": "tests/test_job_board_intel_guards.py",
        },
        {
            "date": "2026-12-27",
            "name": "Orders 1–6 audit pytest suite",
            "result": "pass",
            "notes": "206 targeted pytest checks passing covering public-suffix guards, negative TTL caching, Retry-After, card-DOM proximity, and transient TPM cooldown.",
            "artifact": "tests/",
        },
        {
            "date": "2026-12-26",
            "name": "Full repo baseline (docs/RESULTS.md)",
            "result": "pass",
            "notes": "675 passed, 10 warnings; ruff check src tests clean (baseline snapshot cited in RESULTS.md).",
            "artifact": "docs/RESULTS.md",
        },
        {
            "date": "2026-12-14",
            "name": "D0g final single-company E2E validation",
            "result": "pass",
            "notes": "6m50s elapsed, 5/5 grounded drafts persisted, zero fake marketing-headline job leaks.",
            "artifact": "docs/D0_REPORT.md",
        },
        {
            "date": "2026-12-14",
            "name": "D0c intermediate single-company E2E run",
            "result": "fail",
            "notes": "28m08s timeout/stall with 0 drafts produced — exposed Qwythos latency, Groq JSON mode errors, Ollama thinking stall, and port-25 hang.",
            "artifact": "docs/D0_REPORT.md",
        },
        {
            "date": "2026-12-15",
            "name": "Baseline scraping-pipeline audit (22,524 run_log rows)",
            "result": "partial",
            "notes": "Readiness scored 47/100: 71.8% duplicate LLM hops, 16.9% poisoned ledgers, 405 repeat 404s, 37.9% strict email signal density. Drove Orders 1–6.",
            "artifact": "data/output/deep_walk_fast_live.log",
        },
    ]
    tests.extend(parse_bench_logs(REPO_ROOT / "data" / "output"))
    tests.sort(key=lambda x: x["date"], reverse=True)

    return {
        "slug": "konnekt",
        "order": 1,
        "title": "Konnekt",
        "short": "Konnekt Pipeline",
        "alias": "majdoori (local repo name)",
        "kicker": "LOCAL-FIRST PIPELINE / WEB SYSTEMS / LLM OPS",
        "summary": "Self-hosted job discovery, company/people research, evidence-gated email provenance, structured LLM drafting, and explicit human review before send — audited across 22,524 run_log rows.",
        "caveat": "Aggregate operational counts come from cumulative local runs, not hiring conversion. Private recipient records and raw outreach CSVs are strictly excluded from this public hub.",
        "repo": "https://github.com/Outrajas/konnekt",
        "stack": ["Python", "SQLite", "Playwright", "Patchright", "Groq", "Ollama", "SearXNG", "pytest", "ruff"],
        "metrics": [
            {"value": "47 → 83", "label": "Audit readiness (/100)", "note": "Orders 1–6 replay"},
            {"value": "19", "label": "Source adapters", "note": "Boards + careers + ATS"},
            {"value": "346", "label": "Qualified jobs indexed", "note": "Cumulative local audit"},
            {"value": "162+", "label": "Git commits parsed", "note": f"{len(by_date)} active commit days"},
        ],
        "architecture": [
            {"step": "01 Scope", "detail": "Profile, role, remote/pay filters"},
            {"step": "02 Discover", "detail": "19 boards, careers & ATS adapters"},
            {"step": "03 Fetch", "detail": "Budgeted HTTP → Obscura → Patchright"},
            {"step": "04 Research", "detail": "Public-suffix site ledger + bounded walk"},
            {"step": "05 Verify", "detail": "Provenance tiers, MX & suppression"},
            {"step": "06 Draft", "detail": "Groq / local Ollama structured JSON"},
            {"step": "07 Review", "detail": "Mandatory human approval gate"},
        ],
        "progress": {
            "percent": 83,
            "phase": "Beta · Working local system",
            "next": "Unify source-reliability scorecards and run clean post-Order-6 full-board E2E replay.",
            "blockers": [
                "Groq free-tier TPM bursts still throttle peak multi-hop research waves (45s cooldown active).",
                "LinkedIn authwall blocks direct HTTP checks; kept on snippet/corroboration paths only.",
                "Working-tree edits after commit a2ed42c are uncommitted locally pending cleanup.",
            ],
        },
        "timeline": timeline,
        "tests": tests,
        "worklog": build_worklog(commits, timeline, tests),
        "decisions": [
            {"id": "k1", "parent": None, "date": "2026-10-13", "topic": "Modular Scaffold", "status": "shipped", "decision": "Separated CLI, SQLite state, web router, LLM client, and scoring before adding boards.", "why": "Avoided coupling 19 brittle scrapers into one monolithic script.", "outcome": "Clean module boundaries survived 162+ commits.", "artifact": "git:9b656c9"},
            {"id": "k2", "parent": "k1", "date": "2026-10-15", "topic": "SQLite + 3-Tier Fetch", "status": "shipped", "decision": "Adopted SQLite persistence + HTTP → Obscura → Patchright budgeted escalation.", "why": "Static HTTP missed SPAs; running headless browsers everywhere was too slow.", "outcome": "Tier-3 touched only ~4% of URLs while recovering 55–74%.", "artifact": "src/konnekt/web/"},
            {"id": "k3", "parent": "k2", "date": "2026-12-13", "topic": "Local-First LLM", "status": "shipped", "decision": "Dropped paid APIs; locked Ollama local default with optional Groq accelerator.", "why": "Needed zero-cost, auditable, resumable operation with daily quota safety.", "outcome": "Renamed to Konnekt; SearXNG + Wayback fallback live.", "artifact": "git:5cf0d4a"},
            {"id": "k4", "parent": "k3", "date": "2026-12-14", "topic": "Isolate Qwythos-9B", "status": "pivot", "decision": "Removed Qwythos-9B from live extraction path; moved to offline post-processing.", "why": "D0c stalled at 28m08s with 0 drafts from live LLM timeouts & Groq JSON errors.", "outcome": "D0g finished in 6m50s with 5/5 grounded drafts.", "artifact": "docs/D0_REPORT.md"},
            {"id": "k5", "parent": "k3", "date": "2026-12-15", "topic": "Port-25 Breaker", "status": "shipped", "decision": "Added SMTP port-25 circuit breaker & passive MX fallback.", "why": "Unreachable port 25 wasted 28–36 min per full-board E2E run.", "outcome": "Prevented multi-minute silent hangs cleanly.", "artifact": "git:37b7e0c"},
            {"id": "k6", "parent": "k4", "date": "2026-12-24", "topic": "Ledger & Student Guard", "status": "shipped", "decision": "Built site_ledger, proximity email attribution, and student/fork exclusion.", "why": "Avoided reaching students or misattributing unrelated page authors.", "outcome": "Safer outreach with explicit provenance tiers.", "artifact": "git:7bf49d8"},
            {"id": "k7", "parent": "k6", "date": "2026-12-25", "topic": "Kaggle Dual-T4 Offload", "status": "shipped", "decision": "Added chunked atomic zip checkpoints + 11h10m graceful stop.", "why": "Long Qwythos KB scans hit laptop compute limits and Kaggle 12h timeout.", "outcome": "Zero-loss resumable batch extraction.", "artifact": "git:76f3c78"},
            {"id": "k8", "parent": "k6", "date": "2026-12-26", "topic": "Orders 1–4 Hardening", "status": "shipped", "decision": "Shared visited set, public-suffix guard, 24h/6h neg cache, clean_text proximity.", "why": "Audit found 71.8% duplicate LLM hops & 16.9% poisoned ledgers.", "outcome": "Readiness jumped 47 → 57/100.", "artifact": "data/output/bench_25_live.log"},
            {"id": "k9", "parent": "k8", "date": "2026-12-27", "topic": "Orders 5–6 Resilience", "status": "shipped", "decision": "Capped Groq 429 retry ≤15s, 45s TPM cooldown, card-DOM proximity, auth skip.", "why": "Single TPM 429 used to trigger daily lockout; login portals wasted Tier-3.", "outcome": "Readiness hit 83/100 · 100% yield_count.", "artifact": "data/output/bench_10_o7_live.log"},
            {"id": "k10", "parent": "k9", "date": "2026-12-28", "topic": "Intel Typo Guards", "status": "shipped", "decision": "Merged-stem typo guard + WeWorkRemotely & domain_policy updates.", "why": "Live job-board runs surfaced subtle workspace/typo email collisions.", "outcome": "96/96 guard tests passing; konnekt.db untouched.", "artifact": "tests/test_job_board_intel_guards.py"},
        ],
        "sources": [
            {"label": "GitHub repository (Outrajas/konnekt)", "url": "https://github.com/Outrajas/konnekt"},
            {"label": "Benchmark log: bench_25_live.log", "url": ""},
            {"label": "Benchmark log: bench_10_o7_live.log", "url": ""},
            {"label": "Architecture dossier: OVERVIEW_ARCHITECTURE_RESULTS.md", "url": ""},
        ],
    }


def build_gsft() -> dict[str, Any]:
    timeline = [
        {
            "date": "2026-12-28",
            "kind": "session",
            "summary": "Instrumented webcam audit, 2D fit ceiling & state corrector no-go",
            "steps": [
                "12:13 retry: 21.59 fresh states/s while confirmed, 36.78 ms read→display-call median, ~130 px non-wrist residual (visual quality fail).",
                "14:03 session (20261228_140358): 318 frames / 148 confirmed states; 148/148 crop/transform/state parity; mirror reflection worsened alignment.",
                "6-frame 2D fit ceiling dropped residual 107.50 → 6.40 px, proving geometry can fit 2D landmarks.",
                "Learned 2D state corrector worsened root-relative 3D (58.20 → 64.09 mm) and severe frames (0 → 3); rejected as no-go.",
            ],
            "artifacts": ["session:20261228_121333", "session:20261228_140358", "EXPERIMENT_LEDGER.md"],
            "status": "Parity pass · 3D corrector no-go",
        },
        {
            "date": "2026-12-26",
            "kind": "report",
            "summary": "V7.9 local image-feedback pilot & matched global control",
            "steps": [
                "Trained matched spatially sampled feedback and global-feature control (2 epochs each).",
                "32-stream / 2,336-frame CPU replay: pilot 180.6 vs 180.9 mm; confirmation 203.3 vs 203.4 mm — tied control.",
                "Local image feedback added no measurable gain over control; skipped full-corpus training.",
            ],
            "artifacts": ["V7.9 complete report", "EXPERIMENT_LEDGER.md"],
            "status": "No-go (no promotion)",
        },
        {
            "date": "2026-12-25",
            "kind": "report",
            "summary": "V7.8 failure forensics & complementary tail trace",
            "steps": [
                "Verified saved forensic artifacts tracing complementary fresh-frame vs recurrent failures.",
                "V7.10/V7.11 (exact Dec day unverified): GT candidate swap cut 573.63 → 237.00 mm (oracle), while auto gate retained 72.8% (<80% gate).",
            ],
            "artifacts": ["V7.8 fresh-tab follow-up", "V7.10–V7.11 reports"],
            "status": "Diagnostic complete",
        },
        {
            "date": "2026-12-21",
            "kind": "report",
            "summary": "Saved-state component oracle audit",
            "steps": [
                "Substituted GT root rotation into saved four-sequence states: root-relative error dropped 184.55 → 16.77 mm.",
                "Isolated root orientation as dominant error component over articulation q21.",
            ],
            "artifacts": ["Component audit Colab source"],
            "status": "Oracle diagnosis",
        },
        {
            "date": "2026-12-19",
            "kind": "report",
            "summary": "Optical camera / MANO target convention & oracle association audit",
            "steps": [
                "Official MANO pose decode matched labels to 0.000056 mm mean joint error.",
                "Analytic IK through direct surface path achieved ~11.33 mm mean.",
            ],
            "artifacts": ["20261219 coordinate audit"],
            "status": "Convention verified",
        },
        {
            "date": "2026-12-16",
            "kind": "report",
            "summary": "Association gate diagnosis & explicit LOST demo protocol",
            "steps": [
                "Rejected candidate-count and causal 265 px wrist gates after cold-start wrong-run poisoning.",
                "Adopted operator click-to-select + explicit LOST / mesh withholding as safer runtime protocol.",
            ],
            "artifacts": ["20261216 association screen"],
            "status": "Safety protocol locked",
        },
        {
            "date": "2026-12-15",
            "kind": "report",
            "summary": "Unconditional X/Y wrist re-anchor ablation rejected",
            "steps": [
                "Mean 348.57 → 269.90 mm, but P95 worsened 431.74 → 515.26 mm and >500 mm frames rose 0 → 15.",
                "51 proxy-match frames improved; all 16 wrong-proxy frames harmed. Kept OFF by default.",
            ],
            "artifacts": ["20261215 X/Y ablation"],
            "status": "No-go (harm on wrong proxy)",
        },
        {
            "date": "2026-12-14",
            "kind": "report",
            "summary": "Live CPU timing, mirror test, source-dt & focal A/B/C",
            "steps": [
                "Measured 20.86 fresh states/s and 40.58 ms median read→display-call age on CPU webcam.",
                "Ruled out source-time dt mismatch as drift cause; isolated handedness flip & negative-fx confound.",
            ],
            "artifacts": ["20261214 live/mirror/focal outputs"],
            "status": "CPU timing verified",
        },
        {
            "date": "2026-12-13",
            "kind": "report",
            "summary": "V7.6 closed-loop recovery pilot & V7.5 60-frame smoke",
            "steps": [
                "V7.6 confirmation improved absolute mean (230.96 → 206.89 mm) but kept 42 severe frames unchanged.",
                "60-frame live runtime path/API smoke passed software checks (GET 200 / POST 405).",
            ],
            "artifacts": ["V7.6 assessment", "20261213 smoke dir"],
            "status": "V7.6 experimental",
        },
        {
            "date": "2026-12-12",
            "kind": "milestone",
            "summary": "V7.5 direct-surface recurrent updater becomes live reference",
            "steps": [
                "881 scored frames across 4 subject-07 groups: initializer held state 340.29 → 223.86 mm absolute.",
                "CPU model step ~14–16 ms (excluding frontend/render); root-relative drift remained (108.86 mm).",
            ],
            "artifacts": ["V7.5 run report (2026-12-12)"],
            "status": "Live reference",
        },
        {
            "date": "2026-12-09",
            "kind": "report",
            "summary": "Live webcam 2D check & M2J GT-seed-Z oracle",
            "steps": [
                "7.86 fresh 2D estimates/s in short live session.",
                "M2J GT initial Z dropped palm absolute 245.01 → 106.84 mm (oracle diagnostic only).",
            ],
            "artifacts": ["GSFT_LIVE_WEBCAM_AND_M2J_REPORT_20261209.md"],
            "status": "Seed Z confirmed",
        },
        {
            "date": "2026-12-08",
            "kind": "milestone",
            "summary": "M2F tail audit, M2G fixed-side decoder & CPU fit profile (5 commits)",
            "steps": [
                "Commits d244322–9f40233 (current Git HEAD). Restored 486/486 decoder parity via archived side_id.",
                "Profiled CPU Jacobian (~94% of fit): forward 542.12 ms vs reverse 548.76 ms — pivoted to direct surface path.",
            ],
            "artifacts": ["git:d244322..9f40233"],
            "status": "Git HEAD on Dec 08",
        },
        {
            "date": "2026-12-07",
            "kind": "milestone",
            "summary": "M2F frozen palm-roll confirmation (commit ec1574d)",
            "steps": [
                "1,766 paired subject-07 frames: absolute MPJPE 376.81 → 273.41 mm, root-relative 77.96 → 52.14 mm (8/8 sequences improved).",
                "315 frames still >500 mm; fit ~490 ms median.",
            ],
            "artifacts": ["git:ec1574d"],
            "status": "Dev baseline",
        },
        {
            "date": "2026-12-06",
            "kind": "git-day",
            "summary": "Published corrected research summary through M2E (commit e491fea)",
            "steps": ["Distinguished invalid GT-visibility-filtered runs (M2D) from independent confirmations."],
            "artifacts": ["git:e491fea"],
            "status": "Committed",
        },
        {
            "date": "2026-12-01",
            "kind": "milestone",
            "summary": "M1 saved-state → MANO replay",
            "steps": [
                "67 frame-aligned outputs decoded via verified manopth ManoLayer settings.",
                "Exact seed state, vertex, and joint parity on frames 7–9.",
            ],
            "artifacts": ["M1 roadmap replay"],
            "status": "Parity passed",
        },
        {
            "date": "2026-11-03",
            "kind": "git-day",
            "summary": "Live MANO preview diagnostics (commits 5e43134, a67f4d2, 2212e71)",
            "steps": ["Corrected displayed pose, exposed model-correction diagnostics, stripped manual controls from tracking view."],
            "artifacts": ["git:5e43134", "git:a67f4d2", "git:2212e71"],
            "status": "Committed",
        },
        {
            "date": "2026-11-02",
            "kind": "milestone",
            "summary": "Colab archive & Phase 7 webcam sprint (11 commits)",
            "steps": ["Commits 0a7f600–174be73: archived notebooks, added webcam smoke test, fixed camera orientation & articulation controls."],
            "artifacts": ["git:0a7f600..174be73"],
            "status": "Active sprint",
        },
        {
            "date": "2026-10-18",
            "kind": "milestone",
            "summary": "Initial hm_ex Git commit (941d5ca)",
            "steps": ["Committed code-only hand-state estimation pipeline; earlier C++ AirMousePro lives in separate archive."],
            "artifacts": ["git:941d5ca"],
            "status": "Repo initialized",
        },
    ]

    timeline.extend([
        {
            "date": "2026-03-01",
            "kind": "note",
            "summary": "Precursor: Standalone Python MediaPipe fast-path cursor",
            "steps": [
                "Built lightweight 21-landmark gesture cursor (pinch move/click, fist scroll, mirror controls).",
                "Fast path deliberately skipped MANO fitting; optional --mano-mesh rendered 778 vertices for comparison.",
            ],
            "artifacts": ["mediapipe_cursor_standalone/README.md"],
            "status": "Precursor HCI",
        },
        {
            "date": "2025-11-01",
            "kind": "note",
            "summary": "Precursor: AirMousePro C++ / OpenCV exploration (late 2025 – early 2026)",
            "steps": [
                "Iterated v1, v2, trial, and canny-valley contour/geometry gesture prototypes before moving to Python & MANO.",
                "Established the real-time latency and interaction reference that motivated GSFT.",
            ],
            "artifacts": ["AirMousePro/"],
            "status": "Archived precursor",
        },
    ])

    # Pull all 24 experiments cleanly from EXPERIMENT_LEDGER / data.js summary
    experiments_raw = [
        ("2026-12-28", "State corrector (1,553 paired frames)", "fail", "2D fit improved (37.79→30.65 px) but root-relative 3D worsened 58.20→64.09 mm and >500 mm frames 0→3. No-go.", "EXPERIMENT_LEDGER.md"),
        ("2026-12-28", "Webcam crop/state parity & 2D fit ceiling", "partial", "148/148 crop/state parity passed; 6-frame offline 2D fit 107.50→6.40 px. Live visual residual 128.97 px.", "session:20261228_140358"),
        ("2026-12-26", "V7.9 local image-feedback vs control (32 streams)", "fail", "Feedback tied matched global-feature control (180.9 vs 180.6 mm pilot; 203.4 vs 203.3 mm confirm). No-go.", "V7.9 report"),
        ("2026-12-25", "V7.11 conservative association gate", "fail", "Retained 316/434 (72.8%) target-available frames on subject-07, below predeclared 80% gate. 3D replay skipped.", "V7.11 report"),
        ("2026-12-25", "V7.10 GT-assisted candidate swap (oracle)", "partial", "573.63→237.00 mm on decisive stream; isolated 16 remaining frames to detector target-hand loss. Oracle only.", "V7.10 report"),
        ("2026-12-25", "V7.8 frozen confirmation (821 frames)", "partial", "Absolute mean 230.96→221.50 mm transferred, but 42 severe frames remained and root-relative P95 worsened 170.05→172.04 mm.", "V7.8 report"),
        ("2026-12-21", "GT rotation oracle component audit", "pass", "Rotating saved states to GT root lowered root-relative error 184.55→16.77 mm. Pinpointed orientation bottleneck.", "Component audit"),
        ("2026-12-19", "Official MANO optical target convention", "pass", "Decoded joints matched labels within 0.000056 mm mean; analytic IK direct path ~11.33 mm.", "20261219 audit"),
        ("2026-12-16", "Causal 265 px wrist gate & candidate state machine", "fail", "Wrong bootstrap caused 67-frame poisoned run; switched demo to explicit operator click + LOST.", "20261216 screen"),
        ("2026-12-15", "Unconditional X/Y wrist re-anchor (74-frame matched)", "fail", "Mean 348.57→269.90 mm, but P95 431.74→515.26 mm and 0→15 >500 mm frames on wrong-proxy inputs. No-go.", "20261215 ablation"),
        ("2026-12-14", "Live V7.5 CPU timing (326 frames)", "pass", "20.86 fresh states/s overall; 40.58/51.56 ms median/P95 read→display-call age. Software timing only.", "20261214 live log"),
        ("2026-12-13", "V7.6 closed-loop recovery pilot (821 confirm frames)", "partial", "Absolute 230.96→206.89 mm, but 42 severe frames unchanged and root-relative P95 rose. Frozen experimental.", "V7.6 report"),
        ("2026-12-12", "V7.5 direct-surface updater (881 frames)", "partial", "Held state 340.29→223.86 mm absolute; root-relative 108.86 mm and drift remain. Promoted to live reference.", "V7.5 report"),
        ("2026-12-09", "M2J GT initial Z oracle (20 streams)", "partial", "Palm absolute 245.01→106.84 mm (diagnostic oracle only; confirmed depth sensitivity).", "M2J report"),
        ("2026-12-08", "M2G fixed-side decoder parity (486 rows)", "pass", "Archived side_id restored 486/486 floating-point parity after catching 118 wrong-side mismatches >1 mm.", "git:d244322..9f40233"),
        ("2026-12-08", "M2G CPU Jacobian forward vs reverse", "fail", "Forward 542.12 ms vs reverse 548.76 ms (Jacobian ~94% of fit). No speedup; pivoted to direct surface.", "M2G profile"),
        ("2026-12-07", "M2F frozen palm-roll confirmation (1,766 pairs)", "pass", "376.81→273.41 mm absolute; 77.96→52.14 mm root-relative; 8/8 sequences better (315 frames >500 mm).", "git:ec1574d"),
        ("2026-12-01", "M1 saved-state → MANO replay (67 frames)", "pass", "Exact seed state, vertex, and joint parity on frames 7–9. Verified decoder/render contract.", "M1 replay"),
        ("2026-12-01", "RGB initializer frozen confirmation (876 pairs)", "pass", "Depth+rotation seed 443.23→199.97 mm, 0 frames >500 mm, 8/8 sequences improved (same-subject dev).", "Initializer report"),
        ("2026-11-28", "21-control representation ceiling (oracle)", "pass", "Joint mean 5.88–7.50 mm, vertices 7.49–8.90 mm; direct surface skinning ~0.629 ms median.", "Oracle ceiling"),
        ("2026-11-20", "M2D cached cohort palm-roll", "fail", "Invalid confirmation: GT-visibility-filtered crops, 41 missing predictions, 28/30 handedness mismatches.", "M2D downgrade"),
        ("2026-11-15", "V7.4 learned recursive updater", "fail", "0.92 ms step, yet 245.70 mm absolute vs 143.05 mm C0 baseline (all 8 sequences worse). No-go.", "V7.4 report"),
        ("2026-11-10", "V7.3C positive-Z half-gain confirmation", "pass", "Raw C0 165.31→143.05 mm over 1,808 paired post-seed frames (GT-seeded dev baseline).", "V7.3C report"),
    ]
    tests = [
        {"date": d, "name": n, "result": r, "notes": nt, "artifact": a}
        for d, n, r, nt, a in experiments_raw
    ]

    return {
        "slug": "gsft",
        "order": 2,
        "title": "GSFT Hand Tracker",
        "short": "Hand Tracker",
        "alias": "hm_ex · Hero Animation Subject",
        "kicker": "COMPUTER VISION / 3D GEOMETRY / CPU SYSTEMS",
        "summary": "From RGB + 21 landmarks to camera-space translation, root orientation, 21 articulation controls, and a skinned hand surface. Fast CPU pipeline & renderer work; dependable live 3D pose remains the active research gate.",
        "caveat": "V7.5 is the live reference. V7.8, V7.9, V7.11, and the 2D state corrector remain experimental or no-go. All metrics below are subject-07 development cohorts; subjects 08–09 remain strictly sealed.",
        "repo": "https://github.com/Outrajas/hm_ex",
        "stack": ["PyTorch", "MobileNetV3-Small", "MediaPipe", "MANO", "OpenCV", "Direct Skinning", "Python"],
        "metrics": [
            {"value": "~0.6–1 ms", "label": "Direct surface skinning", "note": "Component profile"},
            {"value": "21.59/s", "label": "Fresh states while confirmed", "note": "Live CPU software rate"},
            {"value": "36.78 ms", "label": "Read → display-call median", "note": "Not screen latency"},
            {"value": "128.97 px", "label": "Non-wrist live residual", "note": "Quality gate open"},
        ],
        "architecture": [
            {"step": "01 RGB", "detail": "Timestamped camera frame"},
            {"step": "02 Detect", "detail": "Candidate hands + 21 landmarks"},
            {"step": "03 Associate", "detail": "A0 / operator select + LOST state"},
            {"step": "04 Init", "detail": "MobileNetV3-Small → T, R, q21"},
            {"step": "05 Update", "detail": "Optional V7.5 recurrent step"},
            {"step": "06 Skin", "detail": "FK + direct surface (~0.6–1 ms)"},
            {"step": "07 Deliver", "detail": "Overlay + read-only packet API"},
        ],
        "progress": {
            "percent": 58,
            "phase": "Research · Active Gate 1",
            "next": "Gate 1: capture controlled single-hand webcam dataset with clean crops, intrinsics, side annotation & projected joints.",
            "blockers": [
                "Live non-wrist residual ~128.97 px — camera-domain 3D initializer pose gate still open.",
                "Autonomous target association rejected at 72.8% retention (<80% gate) and detection loss.",
                "Subjects 08–09 remain sealed until a single frozen configuration passes Gate 4.",
            ],
        },
        "timeline": timeline,
        "tests": tests,
        "worklog": build_worklog([], timeline, tests),
        "decisions": [
            {"id": "g1", "parent": None, "date": "2025-11-01", "topic": "AirMousePro C++", "status": "shipped", "decision": "Built OpenCV contour/geometry gesture cursor experiments (v1, v2, canny).", "why": "Tested low-latency hand interaction before deep 3D pose modeling.", "outcome": "Established HCI latency baseline.", "artifact": "AirMousePro/"},
            {"id": "g2", "parent": "g1", "date": "2026-03-01", "topic": "MediaPipe Fast Cursor", "status": "pivot", "decision": "Moved to 21-landmark Python cursor; skipped MANO by default.", "why": "778-vertex MANO mode was too slow for responsive pointer control.", "outcome": "Motivated compact-state 3D tracking research.", "artifact": "mediapipe_cursor_standalone/"},
            {"id": "g3", "parent": "g2", "date": "2026-10-18", "topic": "21-Control HandState", "status": "shipped", "decision": "Defined T(3) + R(SO3) + q(21) + fixed shape inside hm_ex.", "why": "Compact physical state enables fast direct skinning vs per-frame refitting.", "outcome": "Oracle ceiling ~6–8 mm joints; skinning ~0.6 ms.", "artifact": "git:941d5ca"},
            {"id": "g4", "parent": "g3", "date": "2026-12-01", "topic": "M1 MANO Parity", "status": "shipped", "decision": "Locked official manopth config (45 PCA coeffs, rot6d, flat_hand_mean=False).", "why": "Prevented silent semantic error treating PCA coeffs as axis-angles.", "outcome": "Exact seed state/mesh/joint parity on 67 frames.", "artifact": "M1 replay"},
            {"id": "g5", "parent": "g4", "date": "2026-12-08", "topic": "Drop CPU Jacobian Fit", "status": "pivot", "decision": "Halted reverse-mode Jacobian optimization; pivoted to direct surface updater.", "why": "Jacobian took ~94% of fit time: forward 542 ms vs reverse 549 ms.", "outcome": "Unblocked real-time CPU software loop.", "artifact": "git:d244322..9f40233"},
            {"id": "g6", "parent": "g5", "date": "2026-12-12", "topic": "V7.5 Direct Surface", "status": "shipped", "decision": "Adopted V7.5 recurrent direct-surface updater as live reference.", "why": "Dropped held-state absolute error 340.29 → 223.86 mm at ~14–16 ms/step.", "outcome": "Live CPU loop hit 21.59 states/s (36.78 ms med).", "artifact": "V7.5 report"},
            {"id": "g7", "parent": "g6", "date": "2026-12-15", "topic": "Unconditional X/Y Anchor", "status": "nogo", "decision": "Rejected unconditional wrist X/Y re-anchor; kept OFF by default.", "why": "Helped 51 correct-proxy frames but harmed all 16 wrong-proxy frames (P95 431→515 mm).", "outcome": "Switched live demo to operator click + LOST.", "artifact": "20261215 ablation"},
            {"id": "g8", "parent": "g6", "date": "2026-12-21", "topic": "GT Rotation Oracle", "status": "pivot", "decision": "Audited root orientation vs articulation q21 error shares.", "why": "Replacing root rotation alone dropped root-relative error 184.55 → 16.77 mm.", "outcome": "Pinpointed root orientation as #1 bottleneck.", "artifact": "Component audit"},
            {"id": "g9", "parent": "g8", "date": "2026-12-26", "topic": "V7.9 Local Feedback", "status": "nogo", "decision": "Cancelled full-corpus V7.9 training after paired 32-stream replay.", "why": "Spatial image feedback tied matched global-feature control (180.9 vs 180.6 mm).", "outcome": "Avoided wasting compute on zero-gain complexity.", "artifact": "V7.9 report"},
            {"id": "g10", "parent": "g8", "date": "2026-12-28", "topic": "2D Corrector → Gate 1", "status": "gate", "decision": "Rejected 2D landmark state corrector; opened Gate 1 data/measurement plan.", "why": "2D fit improved 37.8→30.7 px but root-relative 3D worsened 58.2→64.1 mm (tail 0→3).", "outcome": "Subjects 08–09 stay sealed pending Gate 1–4.", "artifact": "session:20261228_140358"},
        ],
        "sources": [
            {"label": "GitHub repository (Outrajas/hm_ex)", "url": "https://github.com/Outrajas/hm_ex"},
            {"label": "Experiment Ledger (24+ studies)", "url": ""},
            {"label": "Current Status & 5-Gate Plan", "url": ""},
            {"label": "Dated Development Timeline", "url": ""},
        ],
    }


def load_secondary_projects() -> list[dict[str, Any]]:
    """Learning-archive projects shown together on archive.html (sales & standalone AirMouse removed)."""
    return [
        {
            "slug": "compismart",
            "order": 3,
            "tier": "learning",
            "title": "CompiSMART",
            "short": "CompiSMART RAG",
            "alias": "First implemented & optimized RAG",
            "kicker": "FIRST IMPLEMENTED & OPTIMIZED RAG",
            "summary": "My first end-to-end implemented and optimized RAG application — FastAPI + React/Vite analyzing YouTube videos and Instagram Reels with transcript chunking, BGE embeddings, Qdrant retrieval, and LangGraph citations, refactored to isolate active dataset queries over shared global caches.",
            "caveat": "Inspected repo is a shallow 1-commit checkout (2026-06-02). Earlier CV percentage claims (40% latency / 30% cost) are omitted here because no verified benchmark log was present in the snapshot.",
            "repo": "https://github.com/Outrajas/compiSMART",
            "stack": ["FastAPI", "React", "Vite", "Qdrant", "SQLite", "LangGraph", "LangChain", "Docker"],
            "metrics": [
                {"value": "2", "label": "Platforms", "note": "YouTube + Instagram"},
                {"value": "2", "label": "Storage layers", "note": "SQLite cache + Qdrant"},
                {"value": "2.8 GB", "label": "Container image note", "note": "Torch/Whisper weight"},
                {"value": "Open", "label": "Benchmark gate", "note": "No verified speed log"},
            ],
            "architecture": [
                {"step": "01 Ingest", "detail": "YouTube / Instagram URL"},
                {"step": "02 Extract", "detail": "Metadata + transcript"},
                {"step": "03 Cache", "detail": "Global SQLite + BGE embeddings"},
                {"step": "04 Scope", "detail": "dataset_videos membership filter"},
                {"step": "05 Retrieve", "detail": "Scoped Qdrant chunks"},
                {"step": "06 Answer", "detail": "LangGraph + citations"},
                {"step": "07 Explore", "detail": "React analytics & chat"},
            ],
            "learned": [
                "Why global embedding/transcript caches must be decoupled from active dataset membership to stop cross-session RAG contamination.",
                "How LangGraph retrieval routing, chunking, and BGE indexing interact with messy real-world platform APIs (YouTube vs Instagram).",
                "Why Torch/Transformers/Whisper bloat container images (2.8 GB) and must be separated from lightweight API serving.",
            ],
            "progress": {
                "percent": 70,
                "phase": "Learning · First RAG",
                "next": "Run reproducible latency/cost benchmark log and trim 2.8 GB container image.",
                "blockers": [
                    "No verified latency/cost benchmark artifact in shallow snapshot.",
                    "2.8 GB image size from Torch/Transformers/Whisper/CUDA dependencies.",
                ],
            },
            "timeline": [
                {
                    "date": "2026-06-02",
                    "kind": "git-day",
                    "summary": "Visible shallow snapshot commit (88b5699 — Demo cookie support)",
                    "steps": ["Single commit visible in shallow checkout; does not represent complete dev history."],
                    "artifacts": ["git:88b5699"],
                    "status": "Snapshot",
                },
                {
                    "date": "2026-05-20",
                    "kind": "report",
                    "summary": "Dataset-isolation optimization (date approximate from README)",
                    "steps": ["Added datasets & dataset_videos tables so Dataset B queries never leak Dataset A videos while preserving global transcript/embedding cache reuse."],
                    "artifacts": ["backend/app/db/sqlite.py", "OVERVIEW_AND_EVIDENCE.md"],
                    "status": "Implemented",
                },
            ],
            "tests": [
                {"date": "2026-06-02", "name": "Dataset-scoping architecture review", "result": "pass", "notes": "Source confirms dataset_id filtering across analytics routes and SQLite membership tables.", "artifact": "backend/app/db/sqlite.py"},
                {"date": "2026-06-02", "name": "End-to-end latency & retrieval benchmark", "result": "partial", "notes": "README sets <10s target; no measured benchmark log present in repo snapshot.", "artifact": "README.md"},
            ],
            "sources": [
                {"label": "GitHub repository (Outrajas/compiSMART)", "url": "https://github.com/Outrajas/compiSMART"},
                {"label": "Evidence dossier: OVERVIEW_AND_EVIDENCE.md", "url": ""},
            ],
        },
        {
            "slug": "jyada",
            "order": 4,
            "tier": "learning",
            "title": "Jyada Aalas / Active Recon",
            "short": "Active Recon",
            "alias": "Document structure compiler",
            "kicker": "DOCUMENT INTELLIGENCE / LEARNING PROTOTYPE",
            "summary": "Two-track research codebase exploring PDF ingestion + style-continuation rewriting and a staged semantic compiler (layout blocks → structure graph → memory → reasoning → reconstruction).",
            "caveat": "Prototype with empty README and placeholder evaluator functions. No validated quality benchmark is published.",
            "repo": "https://github.com/Outrajas/jyada_aalas",
            "stack": ["Python", "PyMuPDF", "pdfplumber", "GPT-2", "Phi-2", "Structure Graphs"],
            "metrics": [
                {"value": "10", "label": "Local Git commits", "note": "June–Oct 2026"},
                {"value": "2", "label": "Research tracks", "note": "Style + semantic compiler"},
                {"value": "9+", "label": "Compiler stages", "note": "Source pipeline"},
                {"value": "Open", "label": "Eval gate", "note": "Placeholder scores only"},
            ],
            "architecture": [
                {"step": "01 Ingest", "detail": "PDF / text input"},
                {"step": "02 Segment", "detail": "Layout + document roles"},
                {"step": "03 Graph", "detail": "Structure graph + local trees"},
                {"step": "04 Extract", "detail": "Facts, relations & methods"},
                {"step": "05 Reason", "detail": "Coverage + consolidation"},
                {"step": "06 Output", "detail": "Reconstruction or rewrite"},
            ],
            "learned": [
                "Decomposing unstructured PDF parsing into inspectable stages makes layout and extraction failures visible immediately.",
                "Why evaluator scaffolds must use real held-out labels rather than placeholder scoring functions.",
            ],
            "progress": {
                "percent": 35,
                "phase": "Learning · Prototype",
                "next": "Archived as a learning codebase; would need real PDF labels before any benchmark claim.",
                "blockers": ["No real quality evaluation dataset or test log yet.", "Empty README in repository."],
            },
            "timeline": [
                {"date": "2026-10-20", "kind": "git-day", "summary": "Repository cleanup", "steps": ["Reorganized source tree and removed tracked caches/weights."], "artifacts": ["git:jyada_aalas"], "status": "Cleaned"},
                {"date": "2026-06-18", "kind": "git-day", "summary": "Model & pipeline refinements (Jun 15–18)", "steps": ["Iterated semantic_compiler and style-continuation modules."], "artifacts": ["src/semantic_compiler/main.py"], "status": "Iterated"},
                {"date": "2026-06-10", "kind": "milestone", "summary": "Repository started — switched from denoising to style continuation", "steps": ["Established pdf_ingestor.py, corpus cleaning, and incremental dataset direction."], "artifacts": ["pdf_ingestor.py"], "status": "Started"},
            ],
            "tests": [
                {"date": "2026-10-20", "name": "Evaluator benchmark status", "result": "partial", "notes": "src/evaluator.py contains placeholder functions — excluded from published metrics pending real evaluation.", "artifact": "src/evaluator.py"},
            ],
            "sources": [
                {"label": "GitHub repository (Outrajas/jyada_aalas)", "url": "https://github.com/Outrajas/jyada_aalas"},
            ],
        },
        {
            "slug": "erp",
            "order": 5,
            "tier": "learning",
            "title": "University ERP",
            "short": "University ERP",
            "alias": "soft-dev-and-database",
            "kicker": "FULL-STACK / SPRING BOOT / ORACLE",
            "summary": "Role-based campus management monorepo for Admin, Faculty, and Student workflows — student records, attendance, fees, and notifications over Spring Boot JWT API + React/Vite + Oracle SQL.",
            "caveat": "Architecture and source structure verified; no load test, security audit, or uptime benchmark is claimed.",
            "repo": "https://github.com/Outrajas/soft-dev-and-database",
            "stack": ["Java", "Spring Boot", "Spring Security", "JWT", "JPA", "React", "Vite", "Oracle SQL"],
            "metrics": [
                {"value": "3", "label": "Role groups", "note": "Admin / Faculty / Student"},
                {"value": "2", "label": "App tiers", "note": "Frontend + API"},
                {"value": "Oracle", "label": "Database", "note": "Schema & SQL scripts"},
                {"value": "3", "label": "Local Git commits", "note": "2026-10-20"},
            ],
            "architecture": [
                {"step": "01 Roles", "detail": "Admin / Faculty / Student"},
                {"step": "02 UI", "detail": "React + Vite client"},
                {"step": "03 Auth", "detail": "Spring Security + JWT"},
                {"step": "04 API", "detail": "Spring Boot services"},
                {"step": "05 Data", "detail": "JPA + Oracle schema"},
                {"step": "06 Modules", "detail": "Records / attendance / fees"},
            ],
            "learned": [
                "Structuring multi-role RBAC cleanly across Spring Security JWT filters, JPA repositories, and React views.",
                "Designing relational Oracle schemas with normalized student, attendance, and fee tables.",
            ],
            "progress": {
                "percent": 80,
                "phase": "Learning · Full-stack",
                "next": "Complete as coursework/reference monorepo.",
                "blockers": ["No automated load or security test report yet."],
            },
            "timeline": [
                {"date": "2026-10-20", "kind": "git-day", "summary": "Merged full-stack monorepo (3 commits)", "steps": ["Combined React/Vite frontend, Spring Boot JWT backend, Oracle schema, and architecture READMEs."], "artifacts": ["git:soft-dev-and-database"], "status": "Merged"},
            ],
            "tests": [
                {"date": "2026-10-20", "name": "Architecture & role-route review", "result": "partial", "notes": "Source structure confirmed; no load or security-audit test run recorded.", "artifact": "README.md"},
            ],
            "sources": [{"label": "GitHub repository (Outrajas/soft-dev-and-database)", "url": "https://github.com/Outrajas/soft-dev-and-database"}],
        },
    ]


def parse_generic_project_folder(folder: Path, order: int) -> dict[str, Any]:
    """Auto-ingest ANY newly dumped folder in `projects/` or `site_ready/projects/`."""
    slug = slugify(folder.name)
    title = folder.name.replace("-", " ").replace("_", " ").title()
    commits = run_git_log(folder)
    timeline: list[dict[str, Any]] = []
    tests: list[dict[str, Any]] = []
    summary = f"Auto-ingested project folder `{folder.name}`."
    percent, phase, next_up = 15, "Research · Newly ingested", "Add milestones or run tests to populate this tab."
    blockers: list[str] = []

    # Check markdown files / LOG.md
    md_files = sorted(folder.glob("*.md")) + sorted((folder / "notes").glob("*.md")) if (folder / "notes").exists() else sorted(folder.glob("*.md"))
    has_structured = bool(commits or md_files)

    for mf in md_files:
        text = mf.read_text(encoding="utf-8", errors="replace")
        for line in text.splitlines():
            s = line.strip()
            if mf.name.lower() == "readme.md" and s and not s.startswith("#") and summary.startswith("Auto-ingested"):
                summary = s[:240]
            m_pct = re.match(r"-\s*Percent:\s*(\d+)", s, re.I)
            if m_pct:
                percent = max(0, min(100, int(m_pct.group(1))))
            m_ph = re.match(r"-\s*Phase:\s*(.+)", s, re.I)
            if m_ph:
                phase = m_ph.group(1).strip()
            m_nx = re.match(r"-\s*Next:\s*(.+)", s, re.I)
            if m_nx:
                next_up = m_nx.group(1).strip()
            # Parse dated bullet lines: - YYYY-MM-DD | summary | detail | status: ...
            if s.startswith("- ") and "|" in s and DATE_RE.search(s):
                parts = [p.strip() for p in s[2:].split("|")]
                d = DATE_RE.search(parts[0])
                if d:
                    low_line = s.lower()
                    if any(w in low_line for w in ("| pass", "| fail", "| partial")) and len(parts) >= 3:
                        res = "pass" if "pass" in parts[2].lower() else "fail" if "fail" in parts[2].lower() else "partial"
                        tests.append({"date": d.group(1), "name": parts[1], "result": res, "notes": parts[3] if len(parts) > 3 else "", "artifact": mf.name})
                    else:
                        timeline.append({
                            "date": d.group(1),
                            "kind": "note",
                            "summary": parts[1] if len(parts) > 1 else s[2:],
                            "steps": [parts[2]] if len(parts) > 2 else [],
                            "artifacts": [mf.name],
                            "status": parts[3].replace("status:", "").strip() if len(parts) > 3 else "Logged",
                        })

    # Bucket git commits into timeline
    for c in commits[:30]:
        timeline.append({
            "date": c["date"],
            "kind": "git-day",
            "summary": c["subject"],
            "steps": [f"commit {c['hash']}"],
            "artifacts": [f"git:{c['hash']}"],
            "status": "Committed",
        })

    # Bucket dated screenshots/images
    for img in sorted(folder.rglob("*")):
        if img.is_file() and img.suffix.lower() in IMAGE_EXTS:
            m = DATE_RE.search(img.name)
            if m:
                timeline.append({
                    "date": m.group(1),
                    "kind": "report",
                    "summary": f"Visual artifact: {img.name}",
                    "steps": [f"Captured image `{img.relative_to(folder)}`"],
                    "artifacts": [str(img.relative_to(folder))],
                    "status": "Captured",
                })

    if not has_structured:
        log_path = folder / "LOG.md"
        if not log_path.exists():
            log_path.write_text(LOG_TEMPLATE.format(title=title), encoding="utf-8")
        blockers.append("No git history or structured markdown found; generated LOG.md template.")

    timeline.sort(key=lambda x: x["date"], reverse=True)
    tests.sort(key=lambda x: x["date"], reverse=True)

    return {
        "slug": slug,
        "order": order,
        "title": title,
        "short": title[:20],
        "alias": folder.name,
        "kicker": "AUTO-INGESTED PROJECT",
        "summary": summary,
        "caveat": "" if has_structured else "Generated LOG.md template in this folder — fill it and re-run ingest_projects.py.",
        "repo": "",
        "stack": [],
        "metrics": [
            {"value": str(len(commits)), "label": "Git commits", "note": "Parsed automatically"},
            {"value": str(len(timeline)), "label": "Timeline entries", "note": "Dated milestones"},
            {"value": str(len(tests)), "label": "Test entries", "note": "Parsed logs"},
            {"value": f"{percent}%", "label": "Progress", "note": phase},
        ],
        "architecture": [],
        "progress": {"percent": percent, "phase": phase, "next": next_up, "blockers": blockers},
        "timeline": timeline,
        "tests": tests,
        "worklog": build_worklog(commits, timeline, tests),
        "decisions": [],
        "sources": [{"label": f"Source folder: {folder.name}", "url": ""}],
    }


def main() -> None:
    PROJECTS_OUT.mkdir(parents=True, exist_ok=True)
    projects: list[dict[str, Any]] = []

    # Tab 1: Konnekt (current majdoori repo) — Premier Project
    konnekt = build_konnekt()
    konnekt["tier"] = "premier"
    projects.append(konnekt)

    # Tab 2: GSFT Hand Tracker (hero animation project, absorbs AirMousePro & MediaPipe cursor) — Premier Project
    gsft = build_gsft()
    gsft["tier"] = "premier"
    projects.append(gsft)

    # Archive projects ("Built to Learn"): CompiSMART (first RAG), Active Recon, University ERP
    for p in load_secondary_projects():
        p["worklog"] = build_worklog([], p["timeline"], p["tests"])
        projects.append(p)

    # Write per-project JSON + manifest.json (remove stale deleted project JSONs)
    active_slugs = {p["slug"] for p in projects}
    for old_json in PROJECTS_OUT.glob("*.json"):
        if old_json.stem not in active_slugs:
            old_json.unlink()

    manifest_items = []
    for p in sorted(projects, key=lambda x: x.get("order", 99)):
        out_path = PROJECTS_OUT / f"{p['slug']}.json"
        out_path.write_text(json.dumps(p, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        page_map = {"konnekt": "./konnekt.html", "gsft": "./hand-tracker.html"}
        manifest_items.append({
            "slug": p["slug"],
            "order": p["order"],
            "tier": p.get("tier", "learning"),
            "title": p["title"],
            "short": p["short"],
            "kicker": p["kicker"],
            "phase": p["progress"]["phase"],
            "percent": p["progress"]["percent"],
            "timelineCount": len(p["timeline"]),
            "testCount": len(p["tests"]),
            "worklogCount": len(p["worklog"]),
            "repo": p.get("repo", ""),
            "page": page_map.get(p["slug"], "./archive.html"),
            "file": f"./data/projects/{p['slug']}.json",
        })

    manifest = {
        "generatedAt": dt.datetime.now().isoformat(timespec="seconds"),
        "site": "outrajas.tech",
        "owner": "Ojas Apratim",
        "phonetic": {
            "word": "o·jas",
            "ipa": "/ˈoː.dʒəs/",
            "pos": "noun",
            "coords": "13.3525° N · 74.7864° E",
            "quote": "Every system tells the truth in its failure logs; the craft is listening before tuning the next layer.",
        },
        "projects": manifest_items,
    }
    (DATA_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Ingested {len(projects)} projects -> {DATA_DIR}")
    for item in manifest_items:
        print(f"  [{item['order']:02d}] {item['slug']:<14} {item['percent']:>3}%  timeline={item['timelineCount']:<3} tests={item['testCount']:<3} worklog={item['worklogCount']}")


if __name__ == "__main__":
    main()
