import { initSiteShell, qs, qsa, esc } from "./site.js?v=251";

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

// Actively Reading rotator (circulating in groups of 5)
const READING_GROUPS = [
  {
    label: "Foundations & Inference",
    items: [
      ["01", "Spectral Theory & SVD", "Low-rank geometry, conditioning & numerical stability."],
      ["02", "Fisher Info & Cramer-Rao", "Variance bounds, MLE efficiency & shrinkage."],
      ["03", "Convex Duality & KKT", "Proximal optimization & constrained objectives."],
      ["04", "Reverse-Mode Autograd", "Vector-Jacobian products & float64 grad checks."],
      ["05", "Epistemology & Falsifiability", "Sealed evaluation sets & valid evidence standards."],
    ],
  },
  {
    label: "Modern ML & Vision",
    items: [
      ["06", "RoPE, GQA & KV-Cache", "Long-context attention scaling & memory budgets."],
      ["07", "Flow Matching & Score Models", "Continuous denoising paths & sample quality."],
      ["08", "DINO & JEPA World Models", "Self-supervised representations & collapse diagnostics."],
      ["09", "GRPO & Verifiable Rewards", "RL post-training loops without critic bloat."],
      ["10", "Geometric Hand Kinematics", "MANO pose spaces & real-time CPU skinning."],
    ],
  },
  {
    label: "Systems & Imaging",
    items: [
      ["11", "Roofline & Tiled Kernels", "Compute vs. bandwidth ceilings in GPU code."],
      ["12", "Calibration & Drift Audits", "ECE, Brier scores & dataset shift checks."],
      ["13", "Graph Traversal & Dedup", "Canonical URLs, suffix guards & frontier control."],
      ["14", "Signal-to-Noise Stacking", "Exposure alignment, calibration & sqrt(N) gains."],
      ["15", "Entity Resolution & Proofs", "Cross-source corroboration & proximity bounds."],
    ],
  },
];

(() => {
  const deckEl = qs("#readingDeck");
  const titleEl = qs("#readingGroupTitle");
  const metaEl = qs("#readingGroupMeta");
  const dotsEl = qs("#readingDots");
  const prevBtn = qs("#readingPrev");
  const nextBtn = qs("#readingNext");
  const pauseBtn = qs("#readingPause");
  const cardEl = qs("#reading-now");
  if (!deckEl || !dotsEl) return;

  let groupIdx = 0;
  let paused = prefersReducedMotion || shell.isCalm();
  let hovered = false;
  let timer = null;

  function renderDots() {
    dotsEl.innerHTML = READING_GROUPS.map(
      (g, i) =>
        `<button type="button" class="reading-dot ${i === groupIdx ? "is-active" : ""}" role="tab" aria-selected="${i === groupIdx}" aria-label="Group ${i + 1}: ${esc(g.label)}" data-group="${i}"></button>`,
    ).join("");
    dotsEl.querySelectorAll("[data-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        showGroup(Number(btn.dataset.group));
        restartTimer();
      });
    });
  }

  function showGroup(idx) {
    groupIdx = (idx + READING_GROUPS.length) % READING_GROUPS.length;
    const g = READING_GROUPS[groupIdx];
    deckEl.classList.add("is-swapping");
    window.setTimeout(() => {
      if (titleEl) titleEl.textContent = g.label;
      if (metaEl) metaEl.textContent = `Group ${groupIdx + 1} / ${READING_GROUPS.length} · 5 Topics`;
      deckEl.innerHTML = g.items
        .map(
          ([num, title, desc]) =>
            `<li><span class="mono accent-txt">${esc(num)}</span><div><strong>${esc(title)}</strong><span>${esc(desc)}</span></div></li>`,
        )
        .join("");
      renderDots();
      deckEl.classList.remove("is-swapping");
    }, 150);
  }

  function syncPauseBtn() {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.textContent = paused ? "Resume" : "Pause";
  }

  function restartTimer() {
    if (timer) window.clearInterval(timer);
    if (paused) {
      timer = null;
      return;
    }
    timer = window.setInterval(() => {
      if (!hovered && document.visibilityState === "visible") {
        showGroup(groupIdx + 1);
      }
    }, 5500);
  }

  prevBtn?.addEventListener("click", () => {
    showGroup(groupIdx - 1);
    restartTimer();
  });
  nextBtn?.addEventListener("click", () => {
    showGroup(groupIdx + 1);
    restartTimer();
  });
  pauseBtn?.addEventListener("click", () => {
    paused = !paused;
    syncPauseBtn();
    restartTimer();
  });
  cardEl?.addEventListener("mouseenter", () => { hovered = true; });
  cardEl?.addEventListener("mouseleave", () => { hovered = false; });
  cardEl?.addEventListener("focusin", () => { hovered = true; });
  cardEl?.addEventListener("focusout", () => { hovered = false; });

  renderDots();
  syncPauseBtn();
  restartTimer();
})();

// OSINT & AI Automation circulating tool ticker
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
  { name: "AI Triage Loop", tag: "ACTIVE", desc: "LLM proximity attribution, dedup & low-signal filtering." },
];

(() => {
  const viewport = qs("#osintViewport");
  const track = qs("#osintTrack");
  const pauseBtn = qs("#osintPause");
  if (!viewport || !track) return;

  const renderItem = (t, dup = false) =>
    `<li class="osint-item"${dup ? ' aria-hidden="true"' : ""}>
      <div class="osint-item-top">
        <strong>${esc(t.name)}</strong>
        <span class="mono osint-tag osint-tag-${esc(t.tag.toLowerCase())}">${esc(t.tag)}</span>
      </div>
      <span>${esc(t.desc)}</span>
    </li>`;

  let paused = prefersReducedMotion || shell.isCalm();
  const useStatic = prefersReducedMotion || shell.isCalm();

  track.innerHTML = useStatic
    ? OSINT_TOOLS.map((t) => renderItem(t, false)).join("")
    : OSINT_TOOLS.map((t) => renderItem(t, false)).join("") +
      OSINT_TOOLS.map((t) => renderItem(t, true)).join("");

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
})();
