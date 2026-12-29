import { initSiteShell, qs, qsa } from "./site.js";
import { initScrollStory3D, ACTS } from "./scroll_story_3d.js";

let story3D = null;
const shell = initSiteShell({
  skipFluid: true,
  onVibeChange: (v) => story3D?.setVibe(v),
  onCalmChange: (c) => story3D?.setCalm(c),
});

const kickerEl = qs("#actKicker");
const titleEl = qs("#actTitle");
const bodyEl = qs("#actBody");
const ctaEl = qs("#actCta");
const stepBtns = qsa(".story-step-btn");

function updateCaption(act, idx) {
  if (kickerEl) kickerEl.textContent = act.kicker;
  if (titleEl) titleEl.textContent = act.title;
  if (bodyEl) bodyEl.textContent = act.body;
  if (ctaEl) {
    ctaEl.textContent = act.cta.text;
    ctaEl.href = act.cta.href;
  }
  stepBtns.forEach((b, i) => b.classList.toggle("is-active", i === idx));
}

story3D = initScrollStory3D({
  trackEl: qs("#scrollStory"),
  canvas: qs("#storyCanvas"),
  hudCanvas: qs("#storyHudCanvas"),
  onActChange: updateCaption,
});
story3D.setVibe(shell.getVibe());
if (shell.isCalm()) story3D.setCalm(true);
updateCaption(ACTS[0], 0);

stepBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const idx = Number(btn.dataset.act || 0);
    story3D.jumpToAct(idx);
  });
});

// Sync live counts from manifest
(async () => {
  try {
    const res = await fetch("./data/manifest.json");
    if (!res.ok) return;
    const m = await res.json();
    const k = m.projects.find((p) => p.slug === "konnekt");
    const g = m.projects.find((p) => p.slug === "gsft");
    const kMeta = qs("#konnektMeta");
    if (kMeta && k) kMeta.textContent = `${k.percent}% · ${k.timelineCount} dates · ${k.testCount} tests`;
    const gMeta = qs("#gsftMeta");
    if (gMeta && g) gMeta.textContent = `${g.percent}% · ${g.timelineCount} dates · ${g.testCount} tests`;
  } catch {}
})();
