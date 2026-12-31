import { initSiteShell, qs, qsa, esc, safeUrl } from "./site.js?v=257";
import { buildAllGraphNodes, mountBlobGraph } from "./blob_graph.js";
import { renderDemoShell, mountDemoPlayer } from "./demo_player.js";
import { initArchiveStage } from "./archive_stage.js";
import { loadLiveSync, mergeLiveCommitsIntoProject, renderLiveRepoStrip } from "./live_sync.js?v=257";

initSiteShell();

const container = qs("#archiveRoot");
const stageCanvas = qs("#archiveStageCanvas");
const cascadeDeck = qs("#archiveCascadeDeck");
const stageTag = qs("#archiveBgTag");
const stageCount = qs("#archiveBgCount");
const stageCtrl = initArchiveStage(stageCanvas, stageTag);
window.addEventListener("outrajas:rewind", () => stageCtrl.setProject("jyada"));

const lightbox = qs("#archiveLightbox");
const lightboxImg = qs("#lightboxImg");
const lightboxCaption = qs("#lightboxCaption");
const closeLightboxBtn = qs("#closeLightbox");

function openLightbox(src, caption) {
  if (!lightbox || !lightboxImg) return;
  lightboxImg.src = src;
  lightboxImg.alt = caption;
  if (lightboxCaption) lightboxCaption.textContent = caption;
  lightbox.hidden = false;
  document.body.classList.add("modal-open");
  closeLightboxBtn?.focus();
}
function closeLightbox() {
  if (!lightbox) return;
  lightbox.hidden = true;
  document.body.classList.remove("modal-open");
}
closeLightboxBtn?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
});

const STAGE_GALLERIES = {
  compismart: {
    label: "02 · COMPISMART: UI PREVIEW (SAMPLE DATA)",
    note: "4 FRAMES · ZOOM",
    frames: [
      { src: "./assets/archive/compismart.png?v=24",          cap: "Benchmark Matrix & AI RAG Sidebar" },
      { src: "./assets/archive/compismart_ingest.png?v=24",   cap: "YouTube & Instagram Stream Ingest" },
      { src: "./assets/archive/compismart_semantic.png?v=24", cap: "Semantic Hook & Profile View" },
      { src: "./assets/archive/compismart_login.png?v=24",    cap: "Private Deployment Auth Portal" },
    ],
  },
  erp: {
    label: "03 · UNIVERSITY ERP: UI DEMO FRAMES",
    note: "5 FRAMES · ZOOM",
    frames: [
      { src: "./assets/archive/erp.png?v=24",         cap: "Student Dashboard (GPA, Attendance, Grades)" },
      { src: "./assets/archive/erp_admin.png?v=24",   cap: "Admin Role Dashboard" },
      { src: "./assets/archive/erp_faculty.png?v=24", cap: "Faculty Management Dashboard" },
      { src: "./assets/archive/erp_courses.png?v=24", cap: "Courses & Enrollment View" },
      { src: "./assets/archive/erp_login.png?v=24",   cap: "Multi-Role JWT Login Portal" },
    ],
  },
};

let activeShotSlug = null;
function syncArchiveStage(slug) {
  if (slug === activeShotSlug) return;
  activeShotSlug = slug;
  const gal = STAGE_GALLERIES[slug];
  if (gal && cascadeDeck && stageCanvas) {
    stageCanvas.hidden = true;
    cascadeDeck.hidden = false;
    if (stageTag) stageTag.textContent = gal.label;
    if (stageCount) stageCount.textContent = gal.note;
    cascadeDeck.innerHTML = gal.frames
      .map(
        (f, i) => `
        <button type="button" class="cascade-frame" style="--i:${i};" data-zoom-src="${esc(f.src)}" data-zoom-cap="${esc(f.cap)}">
          <img src="${esc(f.src)}" alt="${esc(f.cap)}" loading="lazy" />
          <span class="cascade-frame-cap mono"><em>0${i + 1}</em><span>${esc(f.cap)}</span></span>
        </button>`,
      )
      .join("");
    cascadeDeck.scrollTop = 0;
    qsa("[data-zoom-src]", cascadeDeck).forEach((btn) => {
      btn.addEventListener("click", () => openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomCap));
    });
  } else if (stageCanvas && cascadeDeck) {
    cascadeDeck.hidden = true;
    stageCanvas.hidden = false;
    stageCtrl.setProject(slug);
    if (stageTag) stageTag.textContent = "01 · ACTIVE RECON: LIVE COMPILER ANIMATION";
    if (stageCount) stageCount.textContent = "LIVE CANVAS";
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
        const cleanTl = (p.timeline || []).filter((t) => t.kind !== "git-day");
        const tl = (cleanTl.length ? cleanTl : (p.timeline || []))
          .slice(0, 10)
          .map((t) => {
            const plain = (t.steps || []).find((s) => !/^\s*\[[0-9a-f]{7,}\]/i.test(s));
            return `<div class="mini-tl-row">
              <time class="mono">${esc(t.date)}</time>
              <div><strong>${esc(String(t.summary || "").replace(/\s*\(\d+\s+commits?\)/i, ""))}</strong>${plain ? `<p>${esc(plain)}</p>` : ""}</div>
            </div>`;
          })
          .join("");
        const tests = (p.tests || [])
          .slice(0, 10)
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

        const gal = STAGE_GALLERIES[p.slug];
        const mobileGalleryHtml = gal
          ? `<div class="archive-snap-inline">
              <div class="archive-mobile-grid">
                ${gal.frames.map((f) => `
                  <button type="button" class="cascade-frame-inline" data-zoom-src="${esc(f.src)}" data-zoom-cap="${esc(f.cap)}">
                    <img src="${esc(f.src)}" alt="${esc(f.cap)}" loading="lazy" />
                    <span class="mono">${esc(f.cap)}</span>
                  </button>`).join("")}
              </div>
              <p class="mono muted-txt" style="margin:6px 0 0;font-size:10px;">Frontend UI previews (sample data) · Tap any frame to enlarge</p>
            </div>`
          : "";

        return `
        <article class="boundless-learn" id="${esc(p.slug)}">
          <div class="learn-head">
            <div>
              <p class="mono kicker">${esc(p._badge)}</p>
              <h2 class="bl-title">${esc(p.title)}${p.alias ? ` <span class="proj-alias">/ ${esc(p.alias)}</span>` : ""}</h2>
            </div>
            <div class="learn-head-right">
              <span class="learn-pct">${p.progress.percent}<small>%</small></span>
              ${p.repo ? `<a class="editorial-link" href="${esc(safeUrl(p.repo))}" target="_blank" rel="noopener noreferrer">GitHub</a>` : ""}
            </div>
          </div>

          <p class="boundless-summary">${esc(p.summary)}</p>
          ${renderLiveRepoStrip(p._liveSync, { addedCommits: p._liveAdded || 0, compact: true })}
          ${p.metrics?.length ? `<div class="archive-stats-row">${p.metrics.map((m) => `<div class="as-stat"><span class="as-val">${esc(m.value)}</span><span class="as-lbl mono">${esc(m.label)}</span></div>`).join("")}</div>` : ""}
          ${mobileGalleryHtml}
          ${stack ? `<p class="proj-stack mono">${stack}</p>` : ""}
          ${p.caveat ? `<p class="boundless-caveat"><strong>Boundary ·</strong> ${esc(p.caveat)}</p>` : ""}

          ${whyHtml}
          ${essHtml}
          ${p.demo ? `<div class="archive-demo-wrap">${renderDemoShell(p)}</div>` : ""}

          ${showRig ? `
            ${arch ? `<div class="b-arch-row">${arch}</div>` : ""}

            <div class="archive-blob-wrap">
              <p class="ed-meta" style="margin:0 0 8px;">${nodes.length} key steps, select any node for details</p>
              <canvas class="blob-canvas blob-canvas-sm" data-archive-blob="${esc(p.slug)}" aria-label="${esc(p.title)} progress graph"></canvas>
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
  qsa("[data-zoom-src]", container).forEach((btn) => {
    btn.addEventListener("click", () => openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomCap));
  });

  // Scroll-sync right 30% cascading frame stack as sections arrive
  const updateBg = () => {
    if (!loadedProjects.length) return;
    const anchor = window.innerHeight * 0.34;
    let best = loadedProjects[0];
    let bestDist = Infinity;
    loadedProjects.forEach((p) => {
      const el = document.getElementById(p.slug);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dist = r.top <= anchor && r.bottom >= anchor ? 0 : Math.min(Math.abs(r.top - anchor), Math.abs(r.bottom - anchor));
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
              const hit = nodes.find((n) => n.id === id);
              if (hit?.externalUrl) {
                const target = safeUrl(hit.externalUrl, "");
                if (target) window.open(target, "_blank", "noopener,noreferrer");
                return;
              }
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
    const syncDoc = await loadLiveSync();
    loadedProjects = await Promise.all(
      PRIORITY.map(async (item) => {
        const res = await fetch(`./data/projects/${item.slug}.json?v=32`);
        if (!res.ok) throw new Error(`HTTP ${res.status} (${item.slug})`);
        const data = await res.json();
        const liveSync = syncDoc?.repos?.[item.slug] || null;
        const merged = mergeLiveCommitsIntoProject(data, liveSync);
        return { ...merged.project, _badge: item.badge, _liveSync: liveSync, _liveAdded: merged.addedCommits };
      }),
    );
    renderArchive();
  } catch (err) {
    container.innerHTML = `<p class="boundless-caveat">Failed to load practice archive (${esc(err.message)}).</p>`;
  }
}

loadArchive();
