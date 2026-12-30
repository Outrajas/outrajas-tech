import { initSiteShell, qs, qsa, esc, safeUrl } from "./site.js?v=250";
import { initHandTrackerBackdrop } from "./hand_tracker_scene.js";
import { initKonnektBackdrop } from "./konnekt_scene.js";
import { DEFAULT_HAND_PHRASE } from "./cursive_font.js";
import { buildAllGraphNodes, mountBlobGraph } from "./blob_graph.js";
import { renderDemoShell, mountDemoPlayer } from "./demo_player.js";
import { loadLiveSync, getFreshRepoSync, mergeLiveCommitsIntoProject, renderLiveRepoStrip } from "./live_sync.js?v=250";

const slug = document.body.dataset.project;
let sceneCtrl = null;
let unmountBlob = null;
let unmountDemo = null;
let viewMode = "both"; // "both" | "essential" | "rigour"

const shell = initSiteShell({
  skipFluid: slug === "gsft" || slug === "konnekt",
  onVibeChange: (v) => sceneCtrl?.setVibe(v),
  onCalmChange: (c) => sceneCtrl?.setCalm(c),
});

if (slug === "gsft") {
  sceneCtrl = initHandTrackerBackdrop(qs("#sceneCanvas"));
  sceneCtrl.setVibe(shell.getVibe());
  if (shell.isCalm()) sceneCtrl.setCalm(true);

  qsa("[data-hand-pose]").forEach((btn) => {
    btn.addEventListener("click", () => {
      qsa("[data-hand-pose]").forEach((b) => b.classList.toggle("is-active", b === btn));
      if (btn.dataset.handPose === "hello") sceneCtrl.writeText?.("hello");
      else if (btn.dataset.handPose === "wave") sceneCtrl.triggerWave();
      else sceneCtrl.setPose(btn.dataset.handPose);
    });
  });
  const writeForm = qs("#writeForm");
  const writeInput = qs("#writeInput");
  if (writeForm && writeInput) {
    writeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = writeInput.value.trim() || "hello";
      qsa("[data-hand-pose]").forEach((b) => b.classList.remove("is-active"));
      sceneCtrl.writeText?.(val);
    });
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest("a, button, input, form, canvas")) {
      sceneCtrl.triggerWave();
    }
  });
} else if (slug === "konnekt") {
  sceneCtrl = initKonnektBackdrop(qs("#sceneCanvas"));
  sceneCtrl.setVibe(shell.getVibe());
  if (shell.isCalm()) sceneCtrl.setCalm(true);
}

const rootEl = qs("#projectRoot");

let activeSubTab = "timeline";
let timelineLimit = 10;
let testLimit = 10;
let worklogLimit = 10;
let timelineFilter = "all";
let testFilter = "all";
let worklogType = "all";
let worklogQuery = "";
let selectedNodeId = null;
let cachedNodes = [];
let liveSyncEntry = null;
let liveAddedCount = 0;

function renderTimeline(proj) {
  const all = proj.timeline.filter((item) => timelineFilter === "all" || item.kind === timelineFilter);
  const items = all.slice(0, timelineLimit);
  const kinds = ["all", ...new Set(proj.timeline.map((t) => t.kind))];
  const filtersHtml = kinds
    .map(
      (k) => `<button class="chip-btn ${timelineFilter === k ? "is-active" : ""}" type="button" data-tl-filter="${esc(k)}">${esc(k === "git-day" ? "git" : k)}</button>`,
    )
    .join("");

  const listHtml = items.length
    ? items
    .map(
      (t) => `
        <article class="tl-entry">
          <div class="tl-date-col mono">
            <span class="tl-pip" aria-hidden="true"></span>
            <time>${esc(t.date)}</time>
            <span class="tl-kind">${esc(t.kind === "git-day" ? "git" : t.kind)}</span>
          </div>
          <div class="tl-body">
            <div class="tl-head">
              <h4>${t.url ? `<a class="text-link-subtle" href="${esc(safeUrl(t.url))}" target="_blank" rel="noopener noreferrer">${esc(t.summary)} ↗</a>` : esc(t.summary)}</h4>
              ${t.status ? `<span class="status-tag mono">${esc(t.status)}</span>` : ""}
            </div>
            ${t.steps?.length ? `<ul class="tl-steps">${t.steps.slice(0, 3).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
          </div>
        </article>`,
    )
        .join("")
    : `<p class="empty-note mono">No entries match "${esc(timelineFilter)}".</p>`;

  const moreBtn =
    all.length > timelineLimit
      ? `<button class="btn wl-more" type="button" id="tlMoreBtn">Show all ${all.length} entries</button>`
      : "";

  return `
    <div class="sub-toolbar">
      <div class="filter-row" role="group" aria-label="Filter timeline">${filtersHtml}</div>
      <span class="mono muted-txt">${items.length} / ${all.length}</span>
    </div>
    <div class="tl-spine">${listHtml}</div>
    ${moreBtn}
  `;
}

function renderTests(proj) {
  const counts = { pass: 0, fail: 0, partial: 0 };
  proj.tests.forEach((t) => { counts[t.result] = (counts[t.result] || 0) + 1; });
  const all = proj.tests.filter((t) => testFilter === "all" || t.result === testFilter);
  const items = all.slice(0, testLimit);

  const filterHtml = [
    ["all", `All (${proj.tests.length})`],
    ["pass", `Pass (${counts.pass})`],
    ["fail", `Fail (${counts.fail})`],
    ["partial", `Partial (${counts.partial})`],
  ]
    .map(
      ([k, label]) => `<button class="chip-btn ${testFilter === k ? "is-active" : ""}" type="button" data-test-filter="${k}">${label}</button>`,
    )
    .join("");

  const rowsHtml = items.length
    ? items
        .map(
          (t) => `
        <tr>
          <td class="mono td-date">${esc(t.date)}</td>
          <td class="td-name"><strong>${esc(t.name)}</strong></td>
          <td><span class="res-badge res-${esc(t.result)} mono">${esc(t.result)}</span></td>
          <td class="td-notes">${esc(t.notes)}</td>
        </tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="empty-note mono">No tests match "${esc(testFilter)}".</td></tr>`;

  const moreBtn =
    all.length > testLimit
      ? `<button class="btn wl-more" type="button" id="testMoreBtn">Show all ${all.length} tests</button>`
      : "";

  return `
    <div class="sub-toolbar">
      <div class="filter-row" role="group" aria-label="Filter tests">${filterHtml}</div>
      <span class="mono muted-txt">${items.length} / ${all.length}</span>
    </div>
    <div class="table-scroll">
      <table class="test-table">
        <thead><tr><th>Date</th><th>Suite / Experiment</th><th>Result</th><th>Outcome</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    ${moreBtn}
  `;
}

function renderWorklog(proj) {
  const q = worklogQuery.trim().toLowerCase();
  const filtered = proj.worklog.filter((w) => {
    if (worklogType !== "all" && w.type !== worklogType) return false;
    if (!q) return true;
    return `${w.date} ${w.title} ${w.detail} ${w.badge}`.toLowerCase().includes(q);
  });
  const visible = filtered.slice(0, worklogLimit);

  const filterHtml = ["all", "commit", "test", "experiment", "note"]
    .map((ty) => `<button class="chip-btn ${worklogType === ty ? "is-active" : ""}" type="button" data-wl-type="${ty}">${ty}</button>`)
    .join("");

  const itemsHtml = visible.length
    ? visible
        .map(
          (w) => `
        <li class="wl-row">
          <time class="mono wl-date">${esc(w.date)}</time>
          <span class="wl-type mono wl-${esc(w.type)}">${esc(w.type)}</span>
          <div class="wl-main">${w.url ? `<a class="text-link-subtle" href="${esc(safeUrl(w.url))}" target="_blank" rel="noopener noreferrer"><strong>${esc(w.title)}</strong> ↗</a>` : `<strong>${esc(w.title)}</strong>`}</div>
          <span class="wl-badge mono">${esc(w.badge || "")}</span>
        </li>`,
        )
        .join("")
    : `<li class="empty-note mono">No work-log entries match your filter.</li>`;

  const moreBtn =
    filtered.length > worklogLimit
      ? `<button class="btn wl-more" type="button" id="wlMoreBtn">Show more (${filtered.length - worklogLimit})</button>`
      : "";

  return `
    <div class="sub-toolbar wl-toolbar">
      <div class="filter-row" role="group" aria-label="Filter work log">${filterHtml}</div>
      <input class="wl-search" id="wlSearch" type="search" placeholder="Search logs…" value="${esc(worklogQuery)}" aria-label="Search work log" />
    </div>
    <p class="mono muted-txt wl-count">${visible.length} / ${filtered.length}</p>
    <ul class="wl-list">${itemsHtml}</ul>
    ${moreBtn}
  `;
}

function renderInspector(sel) {
  if (!sel) return "";
  return `
    <div class="ti-top">
      <div>
        <span class="mono muted-txt">${esc(sel.date)}${sel.artifact ? ` · ${esc(sel.artifact)}` : ""}</span>
        <h3>${esc(sel.topic)}</h3>
      </div>
      <div class="ti-top-actions">
        <span class="res-badge status-pill-${esc(sel.status)} mono">${esc(sel.status)}</span>
        ${sel.externalUrl
          ? `<a class="btn btn-accent" href="${esc(safeUrl(sel.externalUrl))}" target="_blank" rel="noopener noreferrer"><span>View Commit on GitHub ↗</span></a>`
          : `<a class="btn btn-accent" href="./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(sel.id)}"><span>Open Full Step →</span></a>`}
      </div>
    </div>
    <div class="ti-grid">
      <div><span class="mono muted-txt">Decision</span><p>${esc(sel.decision || sel.topic)}</p></div>
      <div><span class="mono muted-txt">Evidence</span><p>${esc((sel.why || "-").slice(0, 220))}</p></div>
      <div><span class="mono muted-txt">Outcome</span><p>${esc(sel.outcome || "-")}</p></div>
    </div>
  `;
}

function render(proj) {
  if (unmountBlob) { unmountBlob.destroy?.(); unmountBlob = null; }
  if (unmountDemo) { unmountDemo.destroy?.(); unmountDemo = null; }
  if (!cachedNodes.length) cachedNodes = buildAllGraphNodes(proj);
  if (!selectedNodeId || !cachedNodes.some((n) => n.id === selectedNodeId)) {
    selectedNodeId = cachedNodes[cachedNodes.length - 1]?.id || null;
  }
  const selNode = cachedNodes.find((n) => n.id === selectedNodeId);
  const showEssential = viewMode === "both" || viewMode === "essential";
  const showRigour = viewMode === "both" || viewMode === "rigour";

  const metricsHtml = proj.metrics
    .map(
      (m) => `
      <div class="boundless-metric">
        <span class="bm-val">${esc(m.value)}</span>
        <span class="bm-lbl mono">${esc(m.label)}</span>
      </div>`,
    )
    .join("");

  const blockersHtml = proj.progress.blockers?.length
    ? `<ul class="blocker-list">${proj.progress.blockers.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
    : `<p class="muted-copy">No active blockers.</p>`;

  const sourcesHtml = (proj.sources || [])
    .map((s) =>
      s.url
        ? `<li><a class="text-link" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ↗</a></li>`
        : `<li class="muted-copy">${esc(s.label)}</li>`,
    )
    .join("");

  const ess = proj.essential;
  const essentialHtml = ess ? `
    <section class="essential-sec" aria-labelledby="essTitle">
      <p class="mono kicker">Essential Terms · Plain-Language Brief</p>
      <h2 class="ess-headline" id="essTitle">${esc(ess.headline)}</h2>
      <p class="ess-question"><strong>The question:</strong> ${esc(ess.question)}</p>
      <p class="ess-body">${esc(ess.plainSummary)}</p>
      <dl class="ess-points">
        ${(ess.points || []).map((pt) => `
          <div class="ess-pt">
            <dt class="mono accent-txt">${esc(pt.label)}</dt>
            <dd>${esc(pt.text)}</dd>
          </div>`).join("")}
      </dl>
      ${ess.analogy ? `<p class="ess-analogy"><em>${esc(ess.analogy)}</em></p>` : ""}
    </section>` : "";

  const whyHtml = proj.why ? (() => {
    const filled = Boolean(proj.why.filled && proj.why.text);
    const body = filled
      ? proj.why.text.split(/\n{2,}/).map((p) => `<p class="why-slot-text">${esc(p)}</p>`).join("")
      : `<p class="why-slot-text is-placeholder">${esc(proj.why.placeholder || "")}</p>`;
    const framing = proj.why.framing
      ? `<p class="why-framing mono muted-txt">${esc(proj.why.framing)}</p>`
      : "";
    return `
    <section class="why-slot-sec" data-slot="why-${esc(proj.slug)}" aria-label="Why I built this">
      <span class="mono kicker accent-txt" style="margin:0 0 10px;">${filled ? "Why I Built This" : "Why I Built This · Pending"}</span>
      ${body}
      ${framing}
    </section>`;
  })() : "";

  const demoHtml = proj.demo ? `
    <section class="demo-sec" aria-label="Project demonstration">
      ${renderDemoShell(proj)}
    </section>` : "";

  const computeHtml = proj.compute ? `
    <section class="compute-sec" id="compute" aria-labelledby="computeTitle">
      <p class="mono kicker">Free Cloud Compute &amp; Quota Optimization</p>
      <h2 class="section-h2" id="computeTitle">${esc(proj.compute.title)}</h2>
      <p class="exp-lead">${esc(proj.compute.summary)}</p>
      <dl class="ess-points">
        ${(proj.compute.points || []).map((pt) => `
          <div class="ess-pt">
            <dt class="mono accent-txt">${esc(pt.label)}</dt>
            <dd>${esc(pt.text)}</dd>
          </div>`).join("")}
      </dl>
    </section>` : "";

  let subBody = "";
  if (activeSubTab === "timeline") subBody = renderTimeline(proj);
  else if (activeSubTab === "tests") subBody = renderTests(proj);
  else if (activeSubTab === "worklog") subBody = renderWorklog(proj);
  else subBody = `<ul class="sources-list">${sourcesHtml}</ul>`;

  rootEl.innerHTML = `
    <section class="boundless-hero">
      <p class="mono kicker">${esc(proj.kicker)}</p>
      <h1 class="giant-title">${esc(proj.title)}</h1>
      <p class="boundless-summary">${esc(proj.summary)}</p>
      <div class="proj-mast-links">
        ${proj.repo ? `<a class="btn btn-accent" href="${esc(safeUrl(proj.repo))}" target="_blank" rel="noopener noreferrer"><span>GitHub</span><span aria-hidden="true">↗</span></a>` : ""}
        <a class="btn" href="#decisions"><span>Full Graph (${cachedNodes.length}) ↓</span></a>
      </div>
      ${renderLiveRepoStrip(liveSyncEntry, { addedCommits: liveAddedCount })}
      <div class="mode-toggle" role="tablist" aria-label="Reading depth">
        <button class="mode-btn mono ${viewMode === "both" ? "is-active" : ""}" type="button" data-mode="both" role="tab" aria-selected="${viewMode === "both"}">Both Views</button>
        <button class="mode-btn mono ${viewMode === "essential" ? "is-active" : ""}" type="button" data-mode="essential" role="tab" aria-selected="${viewMode === "essential"}">Essential Terms</button>
        <button class="mode-btn mono ${viewMode === "rigour" ? "is-active" : ""}" type="button" data-mode="rigour" role="tab" aria-selected="${viewMode === "rigour"}">Technical Rigour</button>
      </div>
      ${proj.caveat ? `<p class="boundless-caveat"><strong>Boundary ·</strong> ${esc(proj.caveat)}</p>` : ""}
    </section>

    ${whyHtml}
    ${showEssential ? essentialHtml : ""}
    ${demoHtml}

    ${showRigour ? `
    <section class="boundless-metrics" aria-label="Measured metrics">${metricsHtml}</section>
    ${computeHtml}

    <section class="boundless-blob-sec" id="decisions" aria-labelledby="decTitle">
      <div class="dec-head">
        <div>
          <p class="mono kicker">${cachedNodes.length} Nodes · Click Any Node to Open Full Technical Step Page</p>
          <h2 class="section-h2" id="decTitle">Complete Engineering History</h2>
        </div>
        <div class="tree-legend mono">
          <span><i class="lg-dot s-shipped"></i>Shipped</span>
          <span><i class="lg-dot s-pivot"></i>Pivot</span>
          <span><i class="lg-dot s-nogo"></i>No-go</span>
          <span><i class="lg-dot s-gate"></i>Gate</span>
        </div>
      </div>
      <canvas id="blobGraphCanvas" class="blob-canvas" aria-label="Interactive organic constellation of every commit, test, experiment and decision"></canvas>
      <div class="boundless-inspector" id="treeInspector" aria-live="polite">${renderInspector(selNode)}</div>
    </section>

    ${proj.ledgerStats?.length ? `
    <section class="boundless-ledger" id="ledger" aria-labelledby="ledgerTitle">
      <div class="ledger-head-row">
        <p class="mono kicker" style="margin:0;">Site Information Ledger · Cumulative Local Audit (konnekt.db)</p>
        <h2 class="section-h2" id="ledgerTitle">Scale across thousands of visited pages.</h2>
      </div>
      <div class="ledger-grid">
        ${proj.ledgerStats.map((s) => `
          <div class="lg-stat">
            <span class="lg-stat-val">${esc(s.value)}</span>
            <span class="lg-stat-lbl mono">${esc(s.label)}</span>
            <span class="lg-stat-dtl">${esc(s.detail)}</span>
          </div>`).join("")}
      </div>
    </section>` : ""}

    <section class="boundless-progress">
      <div class="prog-top">
        <div>
          <span class="mono kicker">Status</span>
          <h2 class="prog-phase">${esc(proj.progress.phase)}</h2>
        </div>
        <span class="prog-pct">${proj.progress.percent}<small>%</small></span>
      </div>
      <div class="prog-track" role="progressbar" aria-valuenow="${proj.progress.percent}" aria-valuemin="0" aria-valuemax="100">
        <i style="width:${proj.progress.percent}%"></i>
      </div>
      <div class="prog-meta">
        <div><span class="mono muted-txt">Next</span><p>${esc(proj.progress.next)}</p></div>
        <div><span class="mono muted-txt">Open gates</span>${blockersHtml}</div>
      </div>
    </section>

    <section class="boundless-logs">
      <div class="subtabs" role="tablist" aria-label="Project logs">
        <button class="subtab ${activeSubTab === "timeline" ? "is-active" : ""}" role="tab" aria-selected="${activeSubTab === "timeline"}" data-subtab="timeline">
          Changes <span class="mono">${Math.min(timelineLimit, proj.timeline.length)}/${proj.timeline.length}</span>
        </button>
        <button class="subtab ${activeSubTab === "tests" ? "is-active" : ""}" role="tab" aria-selected="${activeSubTab === "tests"}" data-subtab="tests">
          Tests <span class="mono">${proj.tests.length}</span>
        </button>
        <button class="subtab ${activeSubTab === "worklog" ? "is-active" : ""}" role="tab" aria-selected="${activeSubTab === "worklog"}" data-subtab="worklog">
          Work Log <span class="mono">${proj.worklog.length}</span>
        </button>
        <button class="subtab ${activeSubTab === "sources" ? "is-active" : ""}" role="tab" aria-selected="${activeSubTab === "sources"}" data-subtab="sources">
          Sources
        </button>
      </div>
      <div class="subtab-body">${subBody}</div>
    </section>` : ""}
  `;

  const demoFrame = qs(".demo-frame", rootEl);
  if (demoFrame) {
    unmountDemo = mountDemoPlayer(demoFrame, proj, {
      onPose: (pose) => {
        if (pose === "hello") sceneCtrl?.writeText?.("hello");
        else if (pose === "wave") sceneCtrl?.triggerWave?.();
        else sceneCtrl?.setPose?.(pose);
      },
    });
  }

  if (showRigour) {
    const blobCanvas = qs("#blobGraphCanvas", rootEl);
    if (blobCanvas) {
      unmountBlob = mountBlobGraph({
        canvas: blobCanvas,
        nodes: cachedNodes,
        selectedId: selectedNodeId,
        onSelect: (id) => {
          const hit = cachedNodes.find((n) => n.id === id);
          if (hit?.externalUrl) {
            const target = safeUrl(hit.externalUrl, "");
            if (target) window.open(target, "_blank", "noopener,noreferrer");
            return;
          }
          window.location.href = `./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(id)}`;
        },
      });
    }
  }

  qsa("[data-mode]", rootEl).forEach((b) => b.addEventListener("click", () => {
    viewMode = b.dataset.mode;
    render(proj);
  }));
  qsa("[data-subtab]", rootEl).forEach((b) => b.addEventListener("click", () => { activeSubTab = b.dataset.subtab; render(proj); }));
  qsa("[data-tl-filter]", rootEl).forEach((b) => b.addEventListener("click", () => { timelineFilter = b.dataset.tlFilter; timelineLimit = 10; render(proj); }));
  qsa("[data-test-filter]", rootEl).forEach((b) => b.addEventListener("click", () => { testFilter = b.dataset.testFilter; testLimit = 10; render(proj); }));
  qsa("[data-wl-type]", rootEl).forEach((b) => b.addEventListener("click", () => { worklogType = b.dataset.wlType; worklogLimit = 10; render(proj); }));
  qs("#tlMoreBtn", rootEl)?.addEventListener("click", () => { timelineLimit = proj.timeline.length; render(proj); });
  qs("#testMoreBtn", rootEl)?.addEventListener("click", () => { testLimit = proj.tests.length; render(proj); });
  qs("#wlMoreBtn", rootEl)?.addEventListener("click", () => { worklogLimit += 30; render(proj); });

  const wlSearch = qs("#wlSearch", rootEl);
  if (wlSearch) {
    wlSearch.addEventListener("input", () => {
      worklogQuery = wlSearch.value;
      const pos = wlSearch.selectionStart || 0;
      render(proj);
      const next = qs("#wlSearch", rootEl);
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
}

(async () => {
  if (!rootEl || !slug) return;
  try {
    const [res, bakedSync, cfgRes] = await Promise.all([
      fetch(`./data/projects/${slug}.json?v=32`),
      loadLiveSync(),
      fetch("./data/site_config.json?v=250").catch(() => null),
    ]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const baseProj = await res.json();
    const cfg = cfgRes?.ok ? await cfgRes.json().catch(() => null) : null;
    liveSyncEntry = bakedSync?.repos?.[slug] || null;
    const merged = mergeLiveCommitsIntoProject(baseProj, liveSyncEntry);
    liveAddedCount = merged.addedCommits;
    cachedNodes = [];
    render(merged.project);

    // Static-first: data/live_sync.json is authoritative by default so visitors never hit GitHub 403 limits.
    // Opt-in browser polling only runs when data/site_config.json sets sync.liveApiOverlay = true.
    if (cfg?.sync?.liveApiOverlay === true) {
      const fresh = await getFreshRepoSync(slug, baseProj.repo, bakedSync);
      if (fresh && (fresh.pushedAt !== liveSyncEntry?.pushedAt || (fresh.recentCommits?.[0]?.shortSha !== liveSyncEntry?.recentCommits?.[0]?.shortSha))) {
        liveSyncEntry = fresh;
        const reMerged = mergeLiveCommitsIntoProject(baseProj, liveSyncEntry);
        liveAddedCount = reMerged.addedCommits;
        cachedNodes = [];
        render(reMerged.project);
      }
    }
  } catch (err) {
    rootEl.innerHTML = `<p class="boundless-caveat">Failed to load project data (${esc(err.message)}).</p>`;
  }
})();
