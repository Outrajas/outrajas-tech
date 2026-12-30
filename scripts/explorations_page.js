import { initSiteShell, qs, qsa, esc } from "./site.js?v=250";

initSiteShell();

// Window-in-window Astrophotography Gallery Modal (hydrates heavy GIFs on demand when opened)
(() => {
  const openBtn = qs("#openAstroModal");
  const modal = qs("#astroWindowModal");
  const closeBtn = qs("#closeAstroModal");
  if (!openBtn || !modal) return;

  let hydrated = false;
  function hydrateMedia() {
    if (hydrated) return;
    hydrated = true;
    modal.querySelectorAll("img[data-src]").forEach((img) => {
      img.src = img.getAttribute("data-src");
      img.removeAttribute("data-src");
    });
    modal.querySelectorAll("video[data-lazy-video]").forEach((vid) => {
      vid.querySelectorAll("source[data-src]").forEach((src) => {
        src.src = src.getAttribute("data-src");
        src.removeAttribute("data-src");
      });
      vid.load();
    });
  }

  function setVideosPlaying(play) {
    modal.querySelectorAll("video[data-lazy-video]").forEach((vid) => {
      if (play) vid.play().catch(() => {});
      else vid.pause();
    });
  }

  function openModal() {
    hydrateMedia();
    modal.hidden = false;
    document.body.classList.add("modal-open");
    setVideosPlaying(true);
    closeBtn?.focus();
  }

  function closeModal() {
    setVideosPlaying(false);
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    openBtn.focus();
  }

  openBtn.addEventListener("click", openModal);
  closeBtn?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  if (window.location.hash === "#astro") {
    openModal();
  }
})();

// Interactive before/after astrophotography stacking comparison slider (samples/full.tif vs zip2 raw)
(() => {
  const wrap = qs("#astroCompare");
  const range = qs("#astroCompareRange");
  const presets = qsa(".astro-preset-btn");
  if (!wrap || !range) return;

  function applySplit(val) {
    const clamped = Math.max(0, Math.min(100, Number(val)));
    wrap.style.setProperty("--split", `${clamped}%`);
    range.value = String(clamped);
    presets.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.split) === clamped);
    });
  }

  range.addEventListener("input", (e) => applySplit(e.target.value));
  presets.forEach((btn) => {
    btn.addEventListener("click", () => applySplit(btn.dataset.split || 50));
  });
  applySplit(range.value || 50);
})();

// Interconnected Concept Map focused on study disciplines & theory
const MAP_NODES = [
  { id: "la",     x: 110, y: 120, r: 15, label: "Linear Algebra",      group: "math",    desc: "Subspaces, QR/SVD, eigenvalues, spectral theorem, and numerical conditioning.", links: [["Stage 01 Plan", "#ai-plan"], ["Primary Texts", "#sources"]] },
  { id: "prob",   x: 265, y: 78,  r: 14, label: "Probability & Stats", group: "math",    desc: "MLE, Fisher information, James-Stein shrinkage, FDR control, and Monte Carlo basics.", links: [["Stage 02 Plan", "#ai-plan"], ["Primary Texts", "#sources"]] },
  { id: "opt",    x: 420, y: 118, r: 15, label: "Convex Opt & ML",     group: "ml",      desc: "Duality, KKT, proximal methods, calibration (ECE/Brier), and causal DAGs.", links: [["Stage 03 Plan", "#ai-plan"]] },
  { id: "astro",  x: 140, y: 245, r: 12, label: "Astronomy & SNR",     group: "science", desc: "Deep-sky image stacking, photon signal vs. readout noise, and √N averaging.", links: [["Astro Gallery", "#astro-preview"]] },
  { id: "epist",  x: 295, y: 215, r: 13, label: "Epistemology",        group: "phil",    desc: "Scientific realism, falsifiability, sealed evaluation, and justification under uncertainty.", links: [["Primary Texts", "#sources"], ["OSINT Concepts", "#osint-concepts"]] },
  { id: "osint",  x: 465, y: 240, r: 14, label: "OSINT & Hygiene",     group: "sys",     desc: "Passive reconnaissance, CT logs, entity corroboration, and strict professional boundaries.", links: [["OSINT Concepts", "#osint-concepts"]] },
  { id: "dl",     x: 615, y: 165, r: 14, label: "DL / SSL / LLMs",     group: "ml",      desc: "Autograd, ViT, RoPE/GQA Transformers, diffusion/flow matching, DINO/JEPA, and RLVR.", links: [["Stages 04-09", "#ai-plan"]] },
  { id: "sys",    x: 595, y: 290, r: 13, label: "GPU & Systems",       group: "sys",     desc: "Roofline models, collective communication math, memory-bound profiling, and CUDA kernels.", links: [["Stage 10 Plan", "#ai-plan"]] },
  { id: "drama",  x: 345, y: 315, r: 11, label: "Theatre & Clarity",   group: "craft",   desc: "Stage work and clear technical communication through Ada Dramatics Club.", links: [["Background", "./index.html#about"]] },
];

const MAP_EDGES = [
  ["la", "prob"], ["la", "opt"], ["la", "astro"], ["prob", "opt"],
  ["astro", "epist"], ["opt", "dl"], ["epist", "osint"], ["epist", "prob"],
  ["osint", "dl"], ["dl", "sys"], ["la", "dl"], ["la", "sys"],
  ["epist", "drama"], ["drama", "osint"],
];

const mapWrap = qs("#knowledgeMap");
const mapInspector = qs("#mapInspector");

if (mapWrap && mapInspector) {
  let selId = "la";
  const byId = Object.fromEntries(MAP_NODES.map((n) => [n.id, n]));

  function renderMap() {
    const active = byId[selId];
    const connected = new Set([selId]);
    MAP_EDGES.forEach(([a, b]) => {
      if (a === selId) connected.add(b);
      if (b === selId) connected.add(a);
    });

    const edgesSvg = MAP_EDGES.map(([a, b]) => {
      const na = byId[a], nb = byId[b];
      const hot = a === selId || b === selId;
      return `<line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" class="km-edge ${hot ? "is-hot" : ""}" />`;
    }).join("");

    const nodesSvg = MAP_NODES.map((n) => {
      const isSel = n.id === selId;
      const isNbr = connected.has(n.id);
      return `<g class="km-node km-${n.group} ${isSel ? "is-sel" : ""} ${isNbr ? "is-lit" : ""}" data-km="${n.id}" tabindex="0" role="button" aria-label="${esc(n.label)}">
        <circle cx="${n.x}" cy="${n.y}" r="${n.r + (isSel ? 5 : 0)}" class="km-halo" />
        <circle cx="${n.x}" cy="${n.y}" r="${n.r * 0.56}" class="km-core" />
        <text x="${n.x}" y="${n.y + n.r + 16}" text-anchor="middle" class="km-lbl">${esc(n.label)}</text>
      </g>`;
    }).join("");

    mapWrap.innerHTML = `<svg viewBox="0 0 720 370" class="km-svg" role="img" aria-label="Interconnected map of study areas and theory">${edgesSvg}${nodesSvg}</svg>`;
    mapWrap.querySelectorAll("[data-km]").forEach((el) => {
      const select = () => { selId = el.dataset.km; renderMap(); };
      el.addEventListener("click", select);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); } });
    });

    mapInspector.innerHTML = `
      <span class="mono accent-txt">${esc(active.label)}</span>
      <p>${esc(active.desc)}</p>
      <div class="km-links mono">
        ${active.links.map(([lbl, href]) => `<a class="text-link-subtle" href="${esc(href)}">${esc(lbl)} →</a>`).join("")}
      </div>
    `;
  }
  renderMap();
}
