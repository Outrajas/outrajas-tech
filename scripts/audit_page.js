import { initSiteShell, qs, esc, safeUrl } from "./site.js?v=230";
import { loadLiveSync, formatRelativeDate } from "./live_sync.js?v=230";

initSiteShell();

const root = qs("#auditRoot");

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchRecentWorkflowRuns() {
  try {
    const res = await fetch("https://api.github.com/repos/Outrajas/outrajas-tech/actions/runs?per_page=6", {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.workflow_runs) ? data.workflow_runs : [];
  } catch {
    return [];
  }
}

function renderAudit(report, syncDoc, resumeMeta, cfg, runs) {
  const checks = report?.checks || [];
  const deps = report?.pinnedDependencies || [];
  const limits = report?.githubPagesLimitations || [];
  const repos = Object.values(syncDoc?.repos || {});
  const analyticsState = cfg?.analytics?.enabled
    ? `Active (${cfg.analytics.provider})`
    : "Zero Trackers (Dormant)";

  const checksHtml = checks
    .map(
      (c) => `
      <tr>
        <td class="mono muted-txt">${esc(c.category)}</td>
        <td><strong>${esc(c.label)}</strong><div class="audit-detail">${esc(c.detail)}</div></td>
        <td><span class="res-badge ${c.status === "pass" ? "res-pass" : "res-fail"} mono">${esc(c.status)}</span></td>
      </tr>`,
    )
    .join("");

  const reposHtml = repos
    .map((r) => {
      const latest = r.recentCommits?.[0];
      return `
      <tr>
        <td><a class="text-link-subtle" href="${esc(safeUrl(r.repo))}" target="_blank" rel="noopener noreferrer"><strong>${esc(r.fullName)}</strong> ↗</a></td>
        <td class="mono">${esc(r.defaultBranch || "main")}</td>
        <td class="mono">${esc(r.totalCommits || 0)}</td>
        <td class="mono muted-txt">${esc(formatRelativeDate(r.pushedAt) || String(r.pushedAt || "").slice(0, 10))}</td>
        <td>${latest ? `<a class="text-link-subtle mono" href="${esc(safeUrl(latest.url))}" target="_blank" rel="noopener noreferrer">${esc(latest.shortSha)}</a> <span class="audit-msg">${esc(latest.message)}</span>` : "-"}</td>
      </tr>`;
    })
    .join("");

  const runsHtml = runs.length
    ? runs
        .map((r) => {
          const outcome = r.conclusion || r.status || "running";
          const cls = outcome === "success" ? "res-pass" : outcome === "failure" ? "res-fail" : "res-partial";
          return `
          <tr>
            <td><a class="text-link-subtle" href="${esc(safeUrl(r.html_url))}" target="_blank" rel="noopener noreferrer"><strong>${esc(r.name)}</strong> ↗</a></td>
            <td class="mono muted-txt">${esc(r.event)}</td>
            <td><span class="res-badge ${cls} mono">${esc(outcome)}</span></td>
            <td class="mono muted-txt">${esc(formatRelativeDate(r.updated_at || r.created_at))}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="4" class="empty-note mono">Live GitHub Actions runs unavailable (rate limit or offline). Check Actions directly on GitHub.</td></tr>`;

  root.innerHTML = `
    <section class="boundless-hero">
      <p class="mono kicker">Formal Audit · Hosting Safeguards · Privacy-First Telemetry</p>
      <h1 class="giant-title">Security &amp; Status</h1>
      <p class="boundless-summary">Real checks measured directly by <code>scripts/audit_site.py</code> and public GitHub metadata. Zero synthetic scores, zero cookies, zero tracking beacons by default.</p>
      <div class="proj-mast-links">
        <a class="btn btn-accent" href="https://github.com/Outrajas/outrajas-tech/actions" target="_blank" rel="noopener noreferrer"><span>GitHub Actions ↗</span></a>
        <a class="btn" href="./.well-known/security.txt"><span>security.txt ↗</span></a>
        <a class="btn" href="./SECURITY.md" target="_blank" rel="noopener noreferrer"><span>SECURITY.md ↗</span></a>
      </div>
    </section>

    <section class="boundless-metrics audit-metrics" aria-label="Security and integrity summary">
      <div class="boundless-metric">
        <span class="bm-val">${esc(report ? `${report.score}/100` : "-")}</span>
        <span class="bm-lbl mono">Static audit (${esc(report ? `${report.passed}/${report.total}` : "n/a")})</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(report ? report.htmlPagesAudited?.length : "-")}</span>
        <span class="bm-lbl mono">HTML pages under CSP</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(deps.length)}</span>
        <span class="bm-lbl mono">Pinned CDN packages</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(analyticsState === "Zero Trackers (Dormant)" ? "0" : "1")}</span>
        <span class="bm-lbl mono">${esc(analyticsState)}</span>
      </div>
    </section>

    <section class="audit-section" aria-labelledby="checksTitle">
      <div class="section-head">
        <p class="mono kicker">Audited ${esc(report?.auditedAt || "pending")}</p>
        <h2 class="section-h2" id="checksTitle">Automated Security &amp; Integrity Checks</h2>
      </div>
      <div class="table-scroll">
        <table class="test-table audit-table">
          <thead><tr><th>Category</th><th>Check &amp; Evidence</th><th>Status</th></tr></thead>
          <tbody>${checksHtml}</tbody>
        </table>
      </div>
    </section>

    <section class="audit-section" aria-labelledby="syncTitle">
      <div class="section-head">
        <p class="mono kicker">Synced ${esc(syncDoc?.syncedAt || "pending")}</p>
        <h2 class="section-h2" id="syncTitle">Connected Project Repositories</h2>
      </div>
      <div class="table-scroll">
        <table class="test-table audit-table">
          <thead><tr><th>Repository</th><th>Branch</th><th>Commits</th><th>Last Push</th><th>Latest Commit</th></tr></thead>
          <tbody>${reposHtml}</tbody>
        </table>
      </div>
    </section>

    <section class="audit-section" aria-labelledby="ciTitle">
      <div class="section-head">
        <p class="mono kicker">Live Public API · Unauthenticated</p>
        <h2 class="section-h2" id="ciTitle">Recent GitHub Actions Runs</h2>
      </div>
      <div class="table-scroll">
        <table class="test-table audit-table">
          <thead><tr><th>Workflow</th><th>Trigger</th><th>Result</th><th>Updated</th></tr></thead>
          <tbody>${runsHtml}</tbody>
        </table>
      </div>
    </section>

    <section class="audit-grid-2">
      <article class="audit-card">
        <p class="mono kicker">Resume File Integrity</p>
        <h3>SHA-256 Verification</h3>
        <dl class="audit-dl mono">
          <div><dt>SHA-256</dt><dd>${esc(resumeMeta?.sha256 || "n/a")}</dd></div>
          <div><dt>Updated</dt><dd>${esc(resumeMeta?.updatedDate || "n/a")}</dd></div>
          <div><dt>Size</dt><dd>${esc(resumeMeta?.sizeBytes ? `${Math.round(resumeMeta.sizeBytes / 1024)} KB` : "n/a")}</dd></div>
          <div><dt>Viewer</dt><dd><a class="text-link-subtle" href="./resume.html">Open built-in viewer →</a></dd></div>
        </dl>
      </article>
      <article class="audit-card">
        <p class="mono kicker">Traffic Analytics Posture</p>
        <h3>${esc(analyticsState)}</h3>
        <p class="audit-copy">This site sets zero tracking cookies and makes zero third-party analytics calls by default. To measure real visitor counts later without hurting privacy, toggle Cloudflare Web Analytics (free) inside <code>data/site_config.json</code>.</p>
        <p class="audit-copy mono muted-txt">Pinned external deps: ${esc(deps.join(", ") || "none")}</p>
      </article>
    </section>

    <section class="audit-section" aria-labelledby="limitsTitle">
      <div class="section-head">
        <p class="mono kicker">Honest Platform Boundaries</p>
        <h2 class="section-h2" id="limitsTitle">GitHub Pages Edge Cases</h2>
      </div>
      <ul class="blocker-list">
        ${limits.map((l) => `<li>${esc(l)}</li>`).join("")}
      </ul>
    </section>
  `;
}

(async () => {
  const [report, syncDoc, resumeMeta, cfg, runs] = await Promise.all([
    fetchJsonSafe("./data/audit_report.json?v=1"),
    loadLiveSync(),
    fetchJsonSafe("./data/resume_meta.json?v=1"),
    fetchJsonSafe("./data/site_config.json?v=1"),
    fetchRecentWorkflowRuns(),
  ]);
  if (!report) {
    root.innerHTML = `<p class="boundless-caveat">Audit report unavailable. Run <code>python scripts/audit_site.py</code> to generate <code>data/audit_report.json</code>.</p>`;
    return;
  }
  renderAudit(report, syncDoc, resumeMeta, cfg, runs);
})();
