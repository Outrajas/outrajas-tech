import { initSiteShell, qs, esc, safeUrl } from "./site.js?v=254";
import { loadLiveSync, formatRelativeDate } from "./live_sync.js?v=254";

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

async function fetchRecentWorkflowRuns(enabled) {
  if (!enabled) return { mode: "static", runs: [] };
  try {
    const res = await fetch("https://api.github.com/repos/Outrajas/outrajas-tech/actions/runs?per_page=6", {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return { mode: "rate_limited", runs: [] };
    const data = await res.json();
    return { mode: "live", runs: Array.isArray(data?.workflow_runs) ? data.workflow_runs : [] };
  } catch {
    return { mode: "offline", runs: [] };
  }
}

function summarizeResults(fullResults) {
  const items = fullResults?.checks || [];
  const counts = { PASS: 0, FAIL: 0, BLOCKED: 0, "NEEDS REVIEW": 0, "NOT APPLICABLE": 0 };
  items.forEach((c) => { counts[c.status] = (counts[c.status] || 0) + 1; });
  return { counts, total: items.length, items };
}

function badgeClass(status) {
  const s = String(status || "").toUpperCase();
  if (s === "PASS") return "res-pass";
  if (s === "FAIL") return "res-fail";
  return "res-partial";
}

function renderAudit(report, fullResults, syncDoc, resumeMeta, cfg, ciInfo) {
  const staticChecks = report?.checks || [];
  const repos = Object.values(syncDoc?.repos || {});
  const analyticsState = cfg?.analytics?.enabled
    ? `Active (${cfg.analytics.provider})`
    : "Zero Trackers (Dormant)";
  const fullSummary = summarizeResults(fullResults);

  const implemented = fullSummary.items.filter((c) => c.status === "PASS");
  const acceptedLimits = fullSummary.items.filter((c) => c.group === "accepted-limitation");
  const deferredOrOpen = fullSummary.items.filter((c) => c.group === "deferred" || (c.status === "FAIL" && c.group !== "accepted-limitation"));
  const operational = fullSummary.items.filter((c) => c.group === "operational");

  const renderGroupTable = (rows, emptyMsg) => {
    if (!rows.length) return `<p class="empty-note mono">${esc(emptyMsg)}</p>`;
    return `
      <div class="table-scroll">
        <table class="test-table audit-table">
          <thead><tr><th>Category</th><th>Item &amp; Evidence</th><th>Status</th></tr></thead>
          <tbody>
            ${rows.map((c) => `
              <tr>
                <td class="mono muted-txt">${esc(c.category)} · ${esc(c.severity)}</td>
                <td><strong>${esc(c.description)}</strong><div class="audit-detail">${esc(c.evidence)}</div></td>
                <td><span class="res-badge ${badgeClass(c.status)} mono">${esc(c.status)}</span></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  };

  const staticRowsHtml = staticChecks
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

  const ciNotice = ciInfo.mode === "static"
    ? `<p class="empty-note mono">Static-first mode: browser does not poll <code>api.github.com</code> by default (prevents HTTP 403 rate limits). <a class="text-link-subtle" href="https://github.com/Outrajas/outrajas-tech/actions" target="_blank" rel="noopener noreferrer">Inspect live workflow runs on GitHub ↗</a></p>`
    : ciInfo.runs.length
      ? `<div class="table-scroll"><table class="test-table audit-table"><thead><tr><th>Workflow</th><th>Trigger</th><th>Result</th><th>Updated</th></tr></thead><tbody>${ciInfo.runs.map((r) => {
          const outcome = r.conclusion || r.status || "running";
          const cls = outcome === "success" ? "res-pass" : outcome === "failure" ? "res-fail" : "res-partial";
          return `<tr><td><a class="text-link-subtle" href="${esc(safeUrl(r.html_url))}" target="_blank" rel="noopener noreferrer"><strong>${esc(r.name)}</strong> ↗</a></td><td class="mono muted-txt">${esc(r.event)}</td><td><span class="res-badge ${cls} mono">${esc(outcome)}</span></td><td class="mono muted-txt">${esc(formatRelativeDate(r.updated_at || r.created_at))}</td></tr>`;
        }).join("")}</tbody></table></div>`
      : `<p class="empty-note mono">Live GitHub Actions API unavailable (${esc(ciInfo.mode)}). Check Actions directly on GitHub.</p>`;

  root.innerHTML = `
    <section class="boundless-hero">
      <p class="mono kicker">Evidence-Based Engineering Record · GitHub Pages Only · noindex</p>
      <h1 class="giant-title">Security &amp; Status</h1>
      <p class="boundless-summary">Honest breakdown separating implemented controls, accepted GitHub Pages limitations, deferred work, and external operational checks. No single score padding.</p>
      <div class="proj-mast-links">
        <a class="btn btn-accent" href="https://github.com/Outrajas/outrajas-tech/actions" target="_blank" rel="noopener noreferrer"><span>GitHub Actions ↗</span></a>
        <a class="btn" href="./.well-known/security.txt"><span>security.txt ↗</span></a>
        <a class="btn" href="./AUDIT_REPORT.md" target="_blank" rel="noopener noreferrer"><span>AUDIT_REPORT.md ↗</span></a>
      </div>
    </section>

    <section class="boundless-metrics audit-metrics" aria-label="Evidence-based audit breakdown">
      <div class="boundless-metric">
        <span class="bm-val">${esc(report ? `${report.passed}/${report.total}` : "-")}</span>
        <span class="bm-lbl mono">Static CI checks</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(fullResults ? `${implemented.length}` : "-")}</span>
        <span class="bm-lbl mono">Implemented &amp; verified</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(fullResults ? `${acceptedLimits.length}` : "-")}</span>
        <span class="bm-lbl mono">Accepted GH Pages limits</span>
      </div>
      <div class="boundless-metric">
        <span class="bm-val">${esc(fullResults ? `${deferredOrOpen.length + operational.length}` : "-")}</span>
        <span class="bm-lbl mono">Deferred / Operational</span>
      </div>
    </section>

    ${fullResults ? `
    <section class="audit-section" aria-labelledby="implTitle">
      <div class="section-head">
        <p class="mono kicker">Snapshot ${esc(fullResults.auditedAt || "pending")}</p>
        <h2 class="section-h2" id="implTitle">Implemented &amp; Verified Controls</h2>
      </div>
      ${renderGroupTable(implemented, "No verified items recorded.")}
    </section>

    <section class="audit-section" aria-labelledby="accTitle">
      <div class="section-head">
        <p class="mono kicker">Fixed Constraint · Free GitHub Pages Hosting</p>
        <h2 class="section-h2" id="accTitle">Accepted Platform Limitations</h2>
      </div>
      ${renderGroupTable(acceptedLimits, "No accepted limitations listed.")}
    </section>

    <section class="audit-section" aria-labelledby="defTitle">
      <div class="section-head">
        <p class="mono kicker">Open Engineering &amp; Operational Follow-Ups</p>
        <h2 class="section-h2" id="defTitle">Deferred &amp; Operational Checks</h2>
      </div>
      ${renderGroupTable([...deferredOrOpen, ...operational], "No deferred or operational checks listed.")}
    </section>` : ""}

    <section class="audit-section" aria-labelledby="checksTitle">
      <div class="section-head">
        <p class="mono kicker">Audited ${esc(report?.auditedAt || "pending")} · scripts/audit_site.py</p>
        <h2 class="section-h2" id="checksTitle">Automated Static Repository Checks</h2>
      </div>
      <div class="table-scroll">
        <table class="test-table audit-table">
          <thead><tr><th>Category</th><th>Check &amp; Evidence</th><th>Status</th></tr></thead>
          <tbody>${staticRowsHtml}</tbody>
        </table>
      </div>
    </section>

    <section class="audit-section" aria-labelledby="syncTitle">
      <div class="section-head">
        <p class="mono kicker">Authoritative Snapshot · Synced ${esc(syncDoc?.syncedAt || "pending")}</p>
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
        <p class="mono kicker">CI Status</p>
        <h2 class="section-h2" id="ciTitle">GitHub Actions Workflows</h2>
      </div>
      ${ciNotice}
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
        <p class="mono kicker">Privacy &amp; Self-Hosted Runtime</p>
        <h3>${esc(analyticsState)}</h3>
        <p class="audit-copy">Zero tracking cookies, zero third-party analytics calls, and zero external JS CDNs. Three.js and PDF.js are self-hosted in <code>vendor/</code> under strict <code>script-src 'self'</code>. Functional UI prefs use guarded <code>localStorage</code>/<code>sessionStorage</code> helpers only.</p>
      </article>
    </section>
  `;
}

(async () => {
  const [report, fullResults, syncDoc, resumeMeta, cfg] = await Promise.all([
    fetchJsonSafe("./data/audit_report.json?v=254"),
    fetchJsonSafe("./AUDIT_RESULTS.json?v=254"),
    loadLiveSync(),
    fetchJsonSafe("./data/resume_meta.json?v=254"),
    fetchJsonSafe("./data/site_config.json?v=254"),
  ]);
  const ciInfo = await fetchRecentWorkflowRuns(cfg?.sync?.liveActionsOverlay === true);
  if (!report) {
    root.innerHTML = `<p class="boundless-caveat">Audit report unavailable. Run <code>python scripts/audit_site.py</code> to generate <code>data/audit_report.json</code>.</p>`;
    return;
  }
  renderAudit(report, fullResults, syncDoc, resumeMeta, cfg, ciInfo);
})();
