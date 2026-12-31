import { initSiteShell, qs, qsa, esc, safeUrl } from "./site.js?v=258";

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

  const renderItem = (item, dup = false) => {
    const titleHtml = item.url && !dup
      ? `<a class="ticker-repo-link" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(item.name)}</a>`
      : item.url
        ? `<span class="ticker-repo-link">${esc(item.name)}</span>`
        : `<strong>${esc(item.name)}</strong>`;
    return `<li class="osint-item"${dup ? ' aria-hidden="true"' : ""}>
      <div class="osint-item-top">
        ${titleHtml}
        <span class="osint-tag ${tagPrefix}-tag-${esc(item.tag.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">${esc(item.tag)}</span>
      </div>
      <span>${esc(item.desc)}</span>
    </li>`;
  };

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

// Actively Reading: ML Research & Model Architecture circulating list (with verified reference repos)
const READING_TOPICS = [
  { name: "Transformers & FlashAttention", tag: "Architecture", url: "https://github.com/Dao-AILab/flash-attention", desc: "RoPE, RMSNorm, SwiGLU, GQA/MQA, IO-aware SRAM tiling, and backward-pass recomputation." },
  { name: "Autograd & Pre-Training (nanoGPT)", tag: "Foundations", url: "https://github.com/karpathy/nanoGPT", desc: "Clean GPT training loop, reverse-mode VJPs, weight decay splits, cosine LR, and float64 grad checks." },
  { name: "Mixture of Experts (MoE)", tag: "Scaling", desc: "Top-k sparse routing, auxiliary load-balancing loss, router z-loss, capacity factor, and EP all-to-all comms." },
  { name: "SSMs & Mamba Hybrids", tag: "Sequence", url: "https://github.com/state-spaces/mamba", desc: "Selective state spaces, hardware-aware parallel scan, linear-time memory, and attention–SSM interleaving." },
  { name: "Flow Matching & Diffusion", tag: "Generative", desc: "DDPM noise schedules, score matching, rectified flows, classifier-free guidance, and ODE sampler curvature." },
  { name: "I-JEPA & World Models", tag: "SSL Vision", url: "https://github.com/facebookresearch/ijepa", desc: "Predictive representation learning in latent space, avoiding pixel reconstruction bias and collapse." },
  { name: "DINOv2 Self-Supervised Vision", tag: "SSL Vision", url: "https://github.com/facebookresearch/dinov2", desc: "EMA teacher-student distillation, iBOT patch objectives, effective rank (erank), and linear probe audits." },
  { name: "vLLM & PagedAttention", tag: "Inference", url: "https://github.com/vllm-project/vllm", desc: "Paged KV-cache memory blocks, continuous batching, prefix caching, and speculative decoding budgets." },
  { name: "PEFT, LoRA & Post-Training", tag: "Alignment", url: "https://github.com/huggingface/peft", desc: "SFT, low-rank adapters, QLoRA, DPO, GRPO/RLVR verifiable reward shaping, and test-time compute scaling." },
  { name: "GPU Kernels & Triton", tag: "Systems", url: "https://github.com/triton-lang/triton", desc: "Block-level GPU kernels, tiled GEMM, shared memory coalescing, fp32/bf16/fp8 arithmetic intensity, and FSDP." },
  { name: "Mechanistic Interpretability", tag: "Research", desc: "Sparse autoencoders (SAEs), superposition, induction heads, activation patching, and causal scrubbing." },
  { name: "Geometric 3D & Kinematics", tag: "Geometry", desc: "SO(3) rotation groups, Rodrigues axis-angle, MANO LBS skinning, and differentiable pose-residual losses." },
  { name: "Statistical Theory & Calibration", tag: "Evaluation", desc: "MLE, Fisher information, Cramér–Rao bounds, BH/BY FDR control, ECE/Brier scores, and shift diagnostics." },
  { name: "Epistemology & Falsifiability", tag: "Rigour", desc: "Pre-registered ablations, sealed evaluation splits, negative-result logging, and exact reproduction habits." },
];

// OSINT & AI Automation circulating tool list (with verified GitHub repository links)
const OSINT_TOOLS = [
  { name: "SpiderFoot", tag: "Conceptual", url: "https://github.com/smicallef/spiderfoot", desc: "Automated OSINT footprinting, passive enrichment modules, and domain correlation graphs across public data." },
  { name: "theHarvester", tag: "Conceptual", url: "https://github.com/laramies/theHarvester", desc: "Passive domain, subdomain, host, certificate transparency, and public search-index discovery." },
  { name: "Maigret", tag: "Excluded", url: "https://github.com/soxoj/maigret", desc: "Username lookup across public sites, studied conceptually for cross-platform identity signals (not in Konnekt)." },
  { name: "Holehe", tag: "Excluded", url: "https://github.com/megadose/holehe", desc: "Account-existence probing reference studied for OSINT boundaries (excluded from outreach pipelines)." },
  { name: "SearXNG", tag: "Active", url: "https://github.com/searxng/searxng", desc: "Self-hosted metasearch aggregation, upstream engine routing, and half-open cooldown fallback discovery." },
  { name: "Scrapling", tag: "Active", url: "https://github.com/D4Vinci/Scrapling", desc: "Adaptive HTML parsing, resilient DOM selectors, and structured content extraction with low noise." },
  { name: "curl_cffi", tag: "Active", url: "https://github.com/lexiforest/curl_cffi", desc: "Lightweight HTTP/2 and TLS-impersonating client handling static pages before escalating to a headless browser." },
  { name: "Patchright", tag: "Active", url: "https://github.com/Kaliiiiiiiiii-Vinyzu/patchright-python", desc: "Last-resort patched Playwright rendering for JS-heavy pages with image, font, and tracker route blocking." },
  { name: "Wayback CDX", tag: "Research", desc: "Historical snapshot lookups for moved or deleted public pages without hitting dead origins repeatedly." },
  { name: "DNS MX / SPF / OpenPGP", tag: "Passive", desc: "Mail-host existence checks, public SPF posture, and OpenPGP keyserver corroboration with zero active probing." },
  { name: "Gravatar / Public GitHub", tag: "Passive", desc: "Public handle resolution and open-source commit metadata used for same-entity consistency checks." },
  { name: "AI Triage Loop", tag: "Active", desc: "Deterministic-first extraction plus LLM proximity attribution, canonical URL dedup, and strict domain guards." },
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
