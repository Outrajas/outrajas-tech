import { initSiteShell, qs, qsa, esc } from "./site.js";
import { buildAllGraphNodes, mountBlobGraph } from "./blob_graph.js";
import { renderDemoShell, mountDemoPlayer } from "./demo_player.js";
import { initArchiveStage } from "./archive_stage.js";

initSiteShell();

const container = qs("#archiveRoot");
const stageCanvas = qs("#archiveStageCanvas");
const stageImg = qs("#archiveStageImg");
const stageTag = qs("#archiveBgTag");
const stageCtrl = initArchiveStage(stageCanvas, stageTag);
const STAGE_SHOTS = {
  compismart: { src: "./assets/archive/compismart.png?v=23", label: "02 · COMPISMART: UI PREVIEW (MOCKED DEMO DATA)" },
  erp:        { src: "./assets/archive/erp.png?v=23",        label: "03 · UNIVERSITY ERP: STUDENT PORTAL DEMO UI" },
};
let activeShotSlug = "jyada";
function syncArchiveStage(slug) {
  if (slug === activeShotSlug) return;
  activeShotSlug = slug;
  const shot = STAGE_SHOTS[slug];
  if (shot && stageImg && stageCanvas) {
    stageCanvas.hidden = true;
    stageImg.src = shot.src;
    stageImg.hidden = false;
    if (stageTag) stageTag.textContent = shot.label;
  } else {
    if (stageImg) stageImg.hidden = true;
    if (stageCanvas) stageCanvas.hidden = false;
    stageCtrl.setProject(slug);
    if (stageTag) stageTag.textContent = "01 · ACTIVE RECON: LIVE COMPILER ANIMATION";
  }
}
let viewMode = "both"; // "both" | "essential" | "rigour"
let loadedProjects = [];
let cleanups = [];

const PRIORITY = [
  { slug: "jyada",      badge: "01 · Deep IDE & Systems Rigour" },
  { slug: "compismart", badge: "02 · Closest to Production · First RAG" },
  { slug: "erp",        badge: "03 · First Full-Stack Build" },
];

function renderArchive() {
  cleanups.forEach((c) => c.destroy?.());
  cleanups = [];
  const showEss = viewMode === "both" || viewMode === "essential";
  const showRig = viewMode === "both" || viewMode === "rigour";

  const modeBar = `
    <div class="mode-toggle archive-mode-bar" role="tablist" aria-label="Archive reading depth">
      <button class="mode-btn mono ${viewMode === "both" ? "is-active" : ""}" type="button" data-arch-mode="both" role="tab" aria-selected="${viewMode === "both"}">Both Views</button>
      <button class="mode-btn mono ${viewMode === "essential" ? "is-active" : ""}" type="button" data-arch-mode="essential" role="tab" aria-selected="${viewMode === "essential"}">Essential Terms</button>
      <button class="mode-btn mono ${viewMode === "rigour" ? "is-active" : ""}" type="button" data-arch-mode="rigour" role="tab" aria-selected="${viewMode === "rigour"}">Technical Rigour</button>
    </div>`;

  container.innerHTML =
    modeBar +
    loadedProjects
      .map((p) => {
        const learned = (p.learned || []).map((l) => `<li>${esc(l)}</li>`).join("");
        const stack = (p.stack || []).map((s) => `<span>${esc(s)}</span>`).join("");
        const arch = (p.architecture || [])
          .map((a) => `<div class="b-arch-step"><span class="mono accent-txt">${esc(a.step)}</span><small>${esc(a.detail)}</small></div>`)
          .join("");
        const nodes = buildAllGraphNodes(p);
        const tl = (p.timeline || [])
          .map(
            (t) => `<div class="mini-tl-row">
              <time class="mono">${esc(t.date)}</time>
              <div><strong>${esc(t.summary)}</strong>${t.steps?.[0] ? `<p>${esc(t.steps[0])}</p>` : ""}</div>
            </div>`,
          )
          .join("");
        const tests = (p.tests || [])
          .map(
            (t) => `<div class="mini-test-row">
              <span class="res-badge res-${esc(t.result)} mono">${esc(t.result)}</span>
              <div><strong>${esc(t.name)}</strong><p>${esc(t.notes)}</p></div>
            </div>`,
          )
          .join("");

        const whyHtml = p.why ? (() => {
          const filled = Boolean(p.why.filled && p.why.text);
          const body = filled
            ? p.why.text.split(/\n{2,}/).map((para) => `<p class="why-slot-text">${esc(para)}</p>`).join("")
            : `<p class="why-slot-text is-placeholder">${esc(p.why.placeholder || "")}</p>`;
          const framing = p.why.framing
            ? `<p class="why-framing mono muted-txt">${esc(p.why.framing)}</p>`
            : "";
          return `
          <div class="why-slot-sec why-slot-compact" data-slot="why-${esc(p.slug)}">
            <span class="mono kicker accent-txt" style="margin:0 0 8px;">${filled ? "Why I Built This" : "Why I Built This · Pending"}</span>
            ${body}
            ${framing}
          </div>`;
        })() : "";

        const essHtml = p.essential && showEss ? `
          <div class="essential-compact">
            <p class="ess-headline ess-headline-sm">${esc(p.essential.headline)}</p>
            <p class="ess-body">${esc(p.essential.plainSummary)}</p>
            <dl class="ess-points ess-points-sm">
              ${(p.essential.points || []).map((pt) => `
                <div class="ess-pt">
                  <dt class="mono accent-txt">${esc(pt.label)}</dt>
                  <dd>${esc(pt.text)}</dd>
                </div>`).join("")}
            </dl>
          </div>` : "";

        return `
        <article class="boundless-learn" id="${esc(p.slug)}">
          <div class="learn-head">
            <div>
              <p class="mono kicker">${esc(p._badge)}</p>
              <h2 class="bl-title">${esc(p.title)}${p.alias ? ` <span class="proj-alias">/ ${esc(p.alias)}</span>` : ""}</h2>
            </div>
            <div class="learn-head-right">
              <span class="learn-pct">${p.progress.percent}<small>%</small></span>
              ${p.repo ? `<a class="btn" href="${esc(p.repo)}" target="_blank" rel="noopener"><span>GitHub</span><span aria-hidden="true">↗</span></a>` : ""}
            </div>
          </div>

          <p class="boundless-summary">${esc(p.summary)}</p>
          ${p.metrics?.length ? `<div class="archive-stats-row">${p.metrics.map((m) => `<div class="as-stat"><span class="as-val">${esc(m.value)}</span><span class="as-lbl mono">${esc(m.label)}</span></div>`).join("")}</div>` : ""}
          ${p.snapshot ? `<figure class="archive-snap-inline"><img src="${esc(p.snapshot)}?v=23" alt="${esc(p.title)} UI preview" loading="lazy" /><figcaption class="mono muted-txt">${p.slug === "jyada" ? "Verified snapshot · Active Recon" : "Frontend UI preview (mocked demo data) · " + esc(p.title)}</figcaption></figure>` : ""}
          ${stack ? `<p class="proj-stack mono">${stack}</p>` : ""}
          ${p.caveat ? `<p class="boundless-caveat"><strong>Boundary ·</strong> ${esc(p.caveat)}</p>` : ""}

          ${whyHtml}
          ${essHtml}
          ${p.demo ? `<div class="archive-demo-wrap">${renderDemoShell(p)}</div>` : ""}

          ${showRig ? `
            ${arch ? `<div class="b-arch-row">${arch}</div>` : ""}

            <div class="archive-blob-wrap">
              <p class="mono kicker" style="margin:0 0 6px;">${nodes.length} Nodes · Click Any Node to Open Full Technical Step →</p>
              <canvas class="blob-canvas blob-canvas-sm" data-archive-blob="${esc(p.slug)}" aria-label="${esc(p.title)} step constellation"></canvas>
            </div>

            <div class="learn-grid">
              <div>
                <h3 class="col-label mono">What It Built</h3>
                <ul class="exp-list">${learned}</ul>
              </div>
              <div>
                <h3 class="col-label mono">Milestones &amp; Checks</h3>
                <div class="mini-tl">${tl}${tests}</div>
              </div>
            </div>` : ""}
        </article>`;
      })
      .join("");

  qsa("[data-arch-mode]", container).forEach((b) =>
    b.addEventListener("click", () => {
      viewMode = b.dataset.archMode;
      renderArchive();
    }),
  );

  // Scroll-sync live animated right-side pipeline stage
  const updateBg = () => {
    if (!loadedProjects.length) return;
    let best = loadedProjects[0];
    let bestDist = Infinity;
    loadedProjects.forEach((p) => {
      const el = document.getElementById(p.slug);
      if (!el) return;
      const dist = Math.abs(el.getBoundingClientRect().top - 160);
      if (dist < bestDist) { bestDist = dist; best = p; }
    });
    if (best?.slug) syncArchiveStage(best.slug);
  };
  window.addEventListener("scroll", updateBg, { passive: true });
  updateBg();

  loadedProjects.forEach((p) => {
    const df = container.querySelector(`.demo-frame[data-demo-slug="${p.slug}"]`);
    if (df) cleanups.push(mountDemoPlayer(df, p));
    if (showRig) {
      const c = container.querySelector(`[data-archive-blob="${p.slug}"]`);
      const nodes = buildAllGraphNodes(p);
      if (c && nodes.length) {
        cleanups.push(
          mountBlobGraph({
            canvas: c,
            nodes,
            selectedId: nodes[nodes.length - 1]?.id,
            onSelect: (id) => {
              window.location.href = `./step.html?project=${encodeURIComponent(p.slug)}&id=${encodeURIComponent(id)}`;
            },
          }),
        );
      }
    }
  });
}

async function loadArchive() {
  try {
    loadedProjects = await Promise.all(
      PRIORITY.map(async (item) => {
        const res = await fetch(`./data/projects/${item.slug}.json?v=22`);
        if (!res.ok) throw new Error(`HTTP ${res.status} (${item.slug})`);
        const data = await res.json();
        return { ...data, _badge: item.badge };
      }),
    );
    renderArchive();
  } catch (err) {
    container.innerHTML = `<p class="boundless-caveat">Failed to load practice archive (${esc(err.message)}).</p>`;
  }
}

loadArchive();
