import { initSiteShell, qs, esc } from "./site.js?v=253";
import { initHandTrackerBackdrop } from "./hand_tracker_scene.js";
import { initKonnektBackdrop } from "./konnekt_scene.js";

const params = new URLSearchParams(window.location.search);
const slug = (params.get("project") || "konnekt").toLowerCase();
const stepId = params.get("id") || "";

const isFlagship = slug === "konnekt" || slug === "gsft";
const fluidCanvas = qs("#fluidCanvas");
const sceneCanvas = qs("#sceneCanvas");
if (!isFlagship && fluidCanvas) fluidCanvas.removeAttribute("hidden");
if (isFlagship && sceneCanvas) sceneCanvas.removeAttribute("hidden");

let sceneCtrl = null;
const shell = initSiteShell({
  skipFluid: isFlagship,
  onVibeChange: (v) => sceneCtrl?.setVibe(v),
  onCalmChange: (c) => sceneCtrl?.setCalm(c),
});

if (slug === "gsft") {
  sceneCtrl = initHandTrackerBackdrop(sceneCanvas);
  sceneCtrl.setVibe(shell.getVibe());
  if (shell.isCalm()) sceneCtrl.setCalm(true);
} else if (slug === "konnekt") {
  sceneCtrl = initKonnektBackdrop(sceneCanvas);
  sceneCtrl.setVibe(shell.getVibe());
  if (shell.isCalm()) sceneCtrl.setCalm(true);
}

const backPage = slug === "konnekt"
  ? { href: "./konnekt.html#decisions", label: "Konnekt Pipeline" }
  : slug === "gsft"
    ? { href: "./hand-tracker.html#decisions", label: "GSFT Hand Tracker" }
    : { href: `./archive.html#${slug}`, label: "Built to Learn Archive" };

const root = qs("#stepRoot");

(async () => {
  try {
    const res = await fetch(`./data/projects/${slug}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const proj = await res.json();
    const rawSteps = proj.steps || [];
    const keepKinds = new Set(["decision", "milestone", "architecture", "insight"]);
    const filteredSteps = rawSteps.filter((s) => keepKinds.has(s.kind) || s.tier === 0);
    const cleanText = (v) => String(v || "").replace(/\s*\(commit\s+[0-9a-f]+\)/gi, "").replace(/^\s*\[[0-9a-f]{7,}\]\s*/i, "").replace(/\[[0-9a-f]{7,}\]\s*/gi, "").trim();
    const steps = (filteredSteps.length >= 4 ? filteredSteps : rawSteps.filter((s) => s.kind !== "commit")).map((s) => ({
      ...s,
      topic: cleanText(s.topic || s.summary || ""),
      summary: cleanText(s.summary || s.topic || ""),
      details: cleanText(s.details || ""),
      artifact: s.kind || "",
    }));
    if (!steps.length) throw new Error("No step entries available for this project.");

    let idx = steps.findIndex((s) => s.id === stepId);
    if (idx < 0) idx = steps.length - 1;
    const step = steps[idx];
    const prev = idx > 0 ? steps[idx - 1] : null;
    const next = idx < steps.length - 1 ? steps[idx + 1] : null;
    const parent = step.parent ? steps.find((s) => s.id === step.parent) : null;
    const children = steps.filter((s) => s.parent === step.id).slice(0, 12);

    document.title = `${step.topic} - ${proj.title} · outrajas.tech`;

    const filesHtml = (step.files || []).length
      ? `<ul class="step-files mono">${step.files.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`
      : `<p class="muted-copy">No explicit file list recorded for this entry.</p>`;

    const detailsParas = String(step.details || "")
      .split(/\n+/)
      .filter(Boolean)
      .map((line) => `<p>${esc(line)}</p>`)
      .join("");

    const childrenHtml = children.length
      ? `<div class="lineage-children">
          <span class="mono muted-txt">Subsequent connected steps (${children.length})</span>
          <ul class="lineage-list">
            ${children.map((c) => `<li><a class="text-link-subtle mono" href="./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(c.id)}">${esc(c.date)} · ${esc(c.topic)} →</a></li>`).join("")}
          </ul>
        </div>`
      : "";

    root.innerHTML = `
      <nav class="step-crumb mono" aria-label="Breadcrumb">
        <a class="text-link-subtle" href="${esc(backPage.href)}">← Back to ${esc(backPage.label)} (${steps.length} nodes)</a>
        <span class="muted-txt">Step ${idx + 1} of ${steps.length}</span>
      </nav>

      <section class="boundless-hero">
        <div class="step-badges mono">
          <span class="accent-txt">${esc(step.date)}</span>
          <span class="muted-txt">· ${esc(step.kind || "step")}</span>
          <span class="res-badge status-pill-${esc(step.status || "shipped")}">${esc(step.status || "shipped")}</span>
          ${step.artifact ? `<span class="muted-txt">· ${esc(step.artifact)}</span>` : ""}
        </div>
        <h1 class="step-title">${esc(step.topic)}</h1>
        <p class="boundless-summary">${esc(step.summary || step.topic)}</p>
        ${step.stat ? `<p class="boundless-caveat"><strong>Record ·</strong> ${esc(step.stat)}</p>` : ""}
      </section>

      <section class="step-detail-sec">
        <div class="step-block">
          <h2 class="mono kicker">Technical Description &amp; Evidence</h2>
          <div class="step-prose">${detailsParas || `<p>${esc(step.summary || "Recorded in engineering log.")}</p>`}</div>
        </div>

        <div class="step-block">
          <h2 class="mono kicker">Outcome &amp; Decision</h2>
          <p class="step-outcome">${esc(step.outcome || "Recorded")}</p>
        </div>

        <div class="step-block">
          <h2 class="mono kicker">Files &amp; Artifacts</h2>
          ${filesHtml}
        </div>
      </section>

      <section class="step-lineage">
        ${parent
          ? `<div class="lineage-parent"><span class="mono muted-txt">Branched from</span><a class="text-link" href="./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(parent.id)}">← ${esc(parent.date)} · ${esc(parent.topic)}</a></div>`
          : `<div class="lineage-parent"><span class="mono muted-txt">Root step · Start of recorded history</span></div>`}
        ${childrenHtml}
      </section>

      <nav class="step-pager" aria-label="Chronological step navigation">
        ${prev
          ? `<a class="pager-link" href="./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(prev.id)}"><span class="mono muted-txt">← Previous (${esc(prev.date)})</span><strong>${esc(prev.topic)}</strong></a>`
          : `<span class="pager-link is-empty mono muted-txt">Start of history</span>`}
        ${next
          ? `<a class="pager-link pager-next" href="./step.html?project=${encodeURIComponent(slug)}&id=${encodeURIComponent(next.id)}"><span class="mono muted-txt">Next (${esc(next.date)}) →</span><strong>${esc(next.topic)}</strong></a>`
          : `<span class="pager-link pager-next is-empty mono muted-txt">Latest step</span>`}
      </nav>
    `;
  } catch (err) {
    root.innerHTML = `
      <section class="boundless-hero">
        <p class="mono kicker">Step Not Found</p>
        <h1 class="step-title">Could not load this entry.</h1>
        <p class="boundless-summary">${esc(err.message)}</p>
        <a class="btn btn-accent" href="${esc(backPage.href)}"><span>← Return to ${esc(backPage.label)}</span></a>
      </section>
    `;
  }
})();
