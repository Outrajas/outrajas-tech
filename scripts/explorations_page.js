import { initSiteShell, qs, qsa, esc } from "./site.js?v=252";

const shell = initSiteShell();
const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

// Window-in-window Astrophotography Gallery Modal (hydrates heavy videos on demand when opened)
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

// Circulating ticker helper (shared by Actively Reading and OSINT & AI Automation)
function mountVerticalTicker({ viewportId, trackId, pauseBtnId, items, tagPrefix = "osint" }) {
  const viewport = qs(viewportId);
  const track = qs(trackId);
  const pauseBtn = qs(pauseBtnId);
  if (!viewport || !track) return;

  const renderItem = (item, dup = false) =>
    `<li class="osint-item"${dup ? ' aria-hidden="true"' : ""}>
      <div class="osint-item-top">
        <strong>${esc(item.name)}</strong>
        <span class="mono osint-tag ${tagPrefix}-tag-${esc(item.tag.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">${esc(item.tag)}</span>
      </div>
      <span>${esc(item.desc)}</span>
    </li>`;

  const useStatic = prefersReducedMotion || shell.isCalm();
  let paused = useStatic;

  track.innerHTML = useStatic
    ? items.map((t) => renderItem(t, false)).join("")
    : items.map((t) => renderItem(t, false)).join("") +
      items.map((t) => renderItem(t, true)).join("");

  function syncState() {
    viewport.classList.toggle("is-paused", paused);
    viewport.classList.toggle("is-static", useStatic);
    if (pauseBtn) {
      pauseBtn.hidden = useStatic;
      pauseBtn.setAttribute("aria-pressed", String(paused));
      pauseBtn.textContent = paused ? "Play" : "Pause";
    }
  }

  pauseBtn?.addEventListener("click", () => {
    paused = !paused;
    syncState();
  });

  syncState();
}

// Actively Reading: ML Research & Model Architecture circulating list
const READING_TOPICS = [
  { name: "Transformers & FlashAttention", tag: "ARCH", desc: "RoPE, RMSNorm, SwiGLU, GQA/MQA, IO-aware tiling & paged KV-cache." },
  { name: "Mixture of Experts (MoE)", tag: "SCALING", desc: "Top-k sparse routing, auxiliary load balancing, capacity & EP comms." },
  { name: "SSMs & Mamba Hybrids", tag: "SEQUENCE", desc: "Selective state spaces, hardware-aware scan & attention-SSM blocks." },
  { name: "Flow Matching & Diffusion", tag: "GENERATIVE", desc: "DDPM, score matching, rectified flows, CFG & sampling trajectories." },
  { name: "JEPA, DINO & World Models", tag: "SSL VISION", desc: "I-JEPA/V-JEPA, MAE, erank collapse audits & latent rollout dynamics." },
  { name: "RLVR, GRPO & Post-Training", tag: "ALIGNMENT", desc: "SFT, LoRA, DPO, verifiable reward shaping & test-time compute." },
  { name: "GPU Kernels & Roofline", tag: "SYSTEMS", desc: "Triton, tiled CUDA GEMM, fp32/bf16/fp8 precision & FSDP sharding." },
  { name: "Mechanistic Interpretability", tag: "RESEARCH", desc: "Sparse autoencoders (SAEs), induction heads & causal patching." },
  { name: "Multimodal & ViT Scaling", tag: "VISION", desc: "Patch tokens, SigLIP/CLIP contrastive loss, AugReg & cross-attention." },
  { name: "Geometric 3D & Kinematics", tag: "GEOMETRY", desc: "SO(3) rotations, MANO LBS skinning & differentiable pose losses." },
  { name: "Numerical Opt & Autograd", tag: "FOUNDATIONS", desc: "Reverse-mode VJP, float64 grad checks, KKT duality & low-rank SVD." },
  { name: "Statistical Theory & Drift", tag: "EVAL", desc: "MLE, Fisher info, Cramer-Rao, BH/BY FDR & ECE/Brier calibration." },
  { name: "Long-Context & Retrieval", tag: "MEMORY", desc: "YaRN, ring attention, hybrid BM25/dense RAG, MinHash & reranking." },
  { name: "Epistemology & Falsifiability", tag: "RIGOUR", desc: "Pre-registered ablations, sealed eval splits & reproduction habits." },
];

// OSINT & AI Automation circulating tool list
const OSINT_TOOLS = [
  { name: "SpiderFoot", tag: "CONCEPTUAL", desc: "Automated OSINT footprinting & domain correlation graphs." },
  { name: "theHarvester", tag: "CONCEPTUAL", desc: "Passive domain, subdomain, host & public index discovery." },
  { name: "Maigret", tag: "EXCLUDED", desc: "Public username enumeration studied conceptually (not in Konnekt)." },
  { name: "Holehe", tag: "EXCLUDED", desc: "Account-existence research reference (excluded from outreach)." },
  { name: "SearXNG", tag: "ACTIVE", desc: "Self-hosted metasearch aggregation & fallback discovery." },
  { name: "Wayback CDX", tag: "RESEARCH", desc: "Historical archive lookups for stale or moved public pages." },
  { name: "Scrapling", tag: "ACTIVE", desc: "Adaptive HTML parsing & structured entity extraction." },
  { name: "curl_cffi", tag: "ACTIVE", desc: "Lightweight HTTP/TLS fetching before browser escalation." },
  { name: "Patchright", tag: "ACTIVE", desc: "Last-resort headless rendering with blocked media/trackers." },
  { name: "DNS MX / SPF / PGP", tag: "PASSIVE", desc: "Mail-host records & public OpenPGP key verification." },
  { name: "Gravatar / GitHub", tag: "PASSIVE", desc: "Public handle resolution & open-source identity corroboration." },
  { name: "AI Triage Loop", tag: "ACTIVE", desc: "LLM proximity attribution, entity consistency & noise filtering." },
];

mountVerticalTicker({
  viewportId: "#readingViewport",
  trackId: "#readingTrack",
  pauseBtnId: "#readingPause",
  items: READING_TOPICS,
  tagPrefix: "read",
});

mountVerticalTicker({
  viewportId: "#osintViewport",
  trackId: "#osintTrack",
  pauseBtnId: "#osintPause",
  items: OSINT_TOOLS,
  tagPrefix: "osint",
});
