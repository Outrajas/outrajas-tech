import { initSiteShell, qs, qsa, esc } from "./site.js?v=254";

const shell = initSiteShell();
const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

// Reusable window-in-window lazy media modal (powers Astrophotography & Certificates viewers)
function mountLazyModal({ triggerIds, modalId, closeId, hash, hasVideos = false }) {
  const modal = qs(modalId);
  const closeBtn = qs(closeId);
  const triggers = triggerIds.map((id) => qs(id)).filter(Boolean);
  if (!modal || !triggers.length) return;

  let hydrated = false;
  let lastTrigger = triggers[0];

  function hydrateMedia() {
    if (hydrated) return;
    hydrated = true;
    modal.querySelectorAll("img[data-src]").forEach((img) => {
      img.src = img.getAttribute("data-src");
      img.removeAttribute("data-src");
    });
    if (hasVideos) {
      modal.querySelectorAll("video[data-lazy-video]").forEach((vid) => {
        vid.querySelectorAll("source[data-src]").forEach((src) => {
          src.src = src.getAttribute("data-src");
          src.removeAttribute("data-src");
        });
        vid.load();
      });
    }
  }

  function setVideosPlaying(play) {
    if (!hasVideos) return;
    modal.querySelectorAll("video[data-lazy-video]").forEach((vid) => {
      if (play) vid.play().catch(() => {});
      else vid.pause();
    });
  }

  function openModal(trigger) {
    lastTrigger = trigger || triggers[0];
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
    lastTrigger?.focus();
  }

  triggers.forEach((btn) => btn.addEventListener("click", () => openModal(btn)));
  closeBtn?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  if (hash && window.location.hash === hash) {
    openModal(triggers[0]);
  }
}

mountLazyModal({
  triggerIds: ["#openAstroModal"],
  modalId: "#astroWindowModal",
  closeId: "#closeAstroModal",
  hash: "#astro",
  hasVideos: true,
});

mountLazyModal({
  triggerIds: ["#openCertsModal", "#openCertsModalInline"],
  modalId: "#certsWindowModal",
  closeId: "#closeCertsModal",
  hash: "#certs",
  hasVideos: false,
});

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
        <span class="osint-tag ${tagPrefix}-tag-${esc(item.tag.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">${esc(item.tag)}</span>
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
  { name: "Transformers & FlashAttention", tag: "Architecture", desc: "RoPE, RMSNorm, SwiGLU, GQA/MQA, IO-aware tiling, and paged KV-cache." },
  { name: "Mixture of Experts (MoE)", tag: "Scaling", desc: "Top-k sparse routing, auxiliary load balancing, capacity, and EP comms." },
  { name: "SSMs & Mamba Hybrids", tag: "Sequence", desc: "Selective state spaces, hardware-aware scan, and attention-SSM blocks." },
  { name: "Flow Matching & Diffusion", tag: "Generative", desc: "DDPM, score matching, rectified flows, CFG, and sampling trajectories." },
  { name: "JEPA, DINO & World Models", tag: "SSL Vision", desc: "I-JEPA/V-JEPA, MAE, erank collapse audits, and latent rollout dynamics." },
  { name: "RLVR, GRPO & Post-Training", tag: "Alignment", desc: "SFT, LoRA, DPO, verifiable reward shaping, and test-time compute." },
  { name: "GPU Kernels & Roofline", tag: "Systems", desc: "Triton, tiled CUDA GEMM, fp32/bf16/fp8 precision, and FSDP sharding." },
  { name: "Mechanistic Interpretability", tag: "Research", desc: "Sparse autoencoders (SAEs), induction heads, and causal patching." },
  { name: "Multimodal & ViT Scaling", tag: "Vision", desc: "Patch tokens, SigLIP/CLIP contrastive loss, AugReg, and cross-attention." },
  { name: "Geometric 3D & Kinematics", tag: "Geometry", desc: "SO(3) rotations, MANO LBS skinning, and differentiable pose losses." },
  { name: "Numerical Opt & Autograd", tag: "Foundations", desc: "Reverse-mode VJP, float64 grad checks, KKT duality, and low-rank SVD." },
  { name: "Statistical Theory & Drift", tag: "Evaluation", desc: "MLE, Fisher info, Cramer-Rao, BH/BY FDR, and ECE/Brier calibration." },
  { name: "Long-Context & Retrieval", tag: "Memory", desc: "YaRN, ring attention, hybrid BM25/dense RAG, MinHash, and reranking." },
  { name: "Epistemology & Falsifiability", tag: "Rigour", desc: "Pre-registered ablations, sealed eval splits, and reproduction habits." },
];

// OSINT & AI Automation circulating tool list
const OSINT_TOOLS = [
  { name: "SpiderFoot", tag: "Conceptual", desc: "Automated OSINT footprinting and domain correlation graphs." },
  { name: "theHarvester", tag: "Conceptual", desc: "Passive domain, subdomain, host, and public index discovery." },
  { name: "Maigret", tag: "Excluded", desc: "Public username enumeration studied conceptually (not in Konnekt)." },
  { name: "Holehe", tag: "Excluded", desc: "Account-existence research reference (excluded from outreach)." },
  { name: "SearXNG", tag: "Active", desc: "Self-hosted metasearch aggregation and fallback discovery." },
  { name: "Wayback CDX", tag: "Research", desc: "Historical archive lookups for stale or moved public pages." },
  { name: "Scrapling", tag: "Active", desc: "Adaptive HTML parsing and structured entity extraction." },
  { name: "curl_cffi", tag: "Active", desc: "Lightweight HTTP/TLS fetching before browser escalation." },
  { name: "Patchright", tag: "Active", desc: "Last-resort headless rendering with blocked media and trackers." },
  { name: "DNS MX / SPF / PGP", tag: "Passive", desc: "Mail-host records and public OpenPGP key verification." },
  { name: "Gravatar / GitHub", tag: "Passive", desc: "Public handle resolution and open-source identity corroboration." },
  { name: "AI Triage Loop", tag: "Active", desc: "LLM proximity attribution, entity consistency, and noise filtering." },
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
