import { initFluidBackground } from "./fluid_bg.js";
import { initBlackHoleAura } from "./blackhole.js";
import { initPrivacyAnalytics } from "./analytics_hook.js?v=257";
import { getLocal, setLocal } from "./storage.js?v=257";

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (str) =>
  String(str ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Strict URL sanitizer for dynamic href/src/window.open values coming from JSON
 * or external APIs. Blocks javascript:, vbscript:, and arbitrary data: payloads.
 */
export function safeUrl(raw, fallback = "#") {
  const s = String(raw ?? "").trim();
  if (!s) return fallback;
  // Block ASCII control characters (e.g., tab/newline obfuscation in schemes) and backslash authority bypasses (\\evil.com)
  if (/[\u0000-\u001f\u007f]/.test(s) || s.includes("\\")) return fallback;
  // Block percent-encoded dangerous schemes (e.g., %6aavascript:, %76bscript:, %64ata:)
  try {
    const decoded = decodeURIComponent(s).trim().toLowerCase();
    if (/^(javascript|vbscript|data):/.test(decoded)) return fallback;
  } catch {
    return fallback;
  }
  if (s.startsWith("./") || s.startsWith("/") || s.startsWith("#") || s.startsWith("?")) {
    // Reject protocol-relative //evil.example bypasses
    if (s.startsWith("//")) return fallback;
    return s;
  }
  try {
    const parsed = new URL(s, window.location.origin);
    if (["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)) {
      return s;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Shared site shell initialized identically on every page:
 *   - Continuous interactive iridescent liquid-glass fluid background
 *   - Space / Paper vibe toggle (persisted across pages)
 *   - Full / Calm WebGL performance toggle (persisted across pages)
 *   - Compacting scroll-aware header + 2px progress line
 *   - Subtle mouse-tracking hairline spotlight on cards
 *   - Copy-email buttons & mobile drawer
 */
export function initSiteShell({ onVibeChange, onCalmChange, onRewind, skipFluid = false } = {}) {
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const savedVibe = getLocal("outrajas-vibe", "space") || "space";
  const savedCalm = getLocal("outrajas-perf") === "calm" || reduced;

  root.setAttribute("data-vibe", savedVibe);

  const fluid = skipFluid ? { setVibe() {}, setCalm() {} } : initFluidBackground(qs("#fluidCanvas"));
  const blackHole = initBlackHoleAura();

  // Subtle ambient starfield with black-hole vortex gravity around cursor
  const starCanvas = qs("#starCanvas");
  let starStop = null;
  function startStars(calm, vibe) {
    if (starStop) { starStop(); starStop = null; }
    if (!starCanvas || window.matchMedia("(pointer: coarse)").matches) return;
    const ctx = starCanvas.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, raf = 0, stars = [];
    const build = () => {
      w = starCanvas.width = window.innerWidth;
      h = starCanvas.height = window.innerHeight;
      const n = Math.min(130, Math.floor((w * h) / 12500));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        r: Math.random() * 1.3 + 0.4,
        a: Math.random() * 0.42 + 0.12,
      }));
    };
    build();
    window.addEventListener("resize", build);
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const isPaper = vibe === "paper";
      const rgb = isPaper ? "22, 21, 15" : "238, 233, 218";
      const mult = isPaper ? 0.30 : 0.72;
      const bh = blackHole.getPos();
      for (const s of stars) {
        if (!calm) {
          if (bh) {
            const dx = bh.x - s.x;
            const dy = bh.y - s.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 190 && dist > 6) {
              const force = (1 - dist / 190) * 0.22;
              const nx = dx / dist, ny = dy / dist;
              // Radial pull + tangential orbital swirl
              s.vx += (nx * force - ny * force * 0.75);
              s.vy += (ny * force + nx * force * 0.75);
            }
          }
          s.vx *= 0.96;
          s.vy *= 0.96;
          s.x = (s.x + s.vx + w) % w;
          s.y = (s.y + s.vy + h) % h;
        }
        ctx.fillStyle = `rgba(${rgb}, ${(s.a * mult).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!calm) raf = requestAnimationFrame(draw);
    };
    draw();
    starStop = () => { cancelAnimationFrame(raf); window.removeEventListener("resize", build); };
  }

  let currentVibe = savedVibe;
  let currentCalm = savedCalm;
  startStars(currentCalm, currentVibe);

  const vibeToggle = qs("#vibeToggle");
  const vibeLabel = qs("#vibeLabel");
  const metaTheme = qs('meta[name="theme-color"]');
  const applyVibe = (next) => {
    currentVibe = next === "paper" ? "paper" : "space";
    root.setAttribute("data-vibe", currentVibe);
    setLocal("outrajas-vibe", currentVibe);
    if (vibeLabel) vibeLabel.textContent = currentVibe === "paper" ? "Paper" : "Space";
    if (metaTheme) metaTheme.setAttribute("content", currentVibe === "paper" ? "#f0ede6" : "#0b0c0e");
    fluid.setVibe(currentVibe);
    startStars(currentCalm, currentVibe);
    onVibeChange?.(currentVibe);
  };
  applyVibe(currentVibe);
  vibeToggle?.addEventListener("click", () => applyVibe(currentVibe === "paper" ? "space" : "paper"));

  const perfToggle = qs("#perfToggle");
  const perfLabel = qs("#perfLabel");
  const applyCalm = (next) => {
    currentCalm = Boolean(next);
    setLocal("outrajas-perf", currentCalm ? "calm" : "full");
    if (perfLabel) perfLabel.textContent = currentCalm ? "Calm" : "Full";
    fluid.setCalm(currentCalm);
    blackHole.setCalm(currentCalm);
    startStars(currentCalm, currentVibe);
    onCalmChange?.(currentCalm);
  };
  if (perfLabel) perfLabel.textContent = currentCalm ? "Calm" : "Full";
  perfToggle?.addEventListener("click", () => {
    applyCalm(!currentCalm);
    dismissCalmHint();
  });

  // Gentle bounding bubble near Full/Calm toggle for motion-sensitive visitors
  let dismissCalmHint = () => {};
  if (perfToggle && perfToggle.parentElement && !currentCalm && getLocal("outrajas-calm-hint-dismissed") !== "1") {
    const wrap = document.createElement("span");
    wrap.className = "perf-toggle-wrap";
    perfToggle.parentElement.insertBefore(wrap, perfToggle);
    wrap.appendChild(perfToggle);

    const bubble = document.createElement("div");
    bubble.className = "calm-hint-bubble";
    bubble.setAttribute("role", "note");
    bubble.innerHTML = `<button type="button" class="calm-hint-action">If the animations seem a little too much, click this</button><button type="button" class="calm-hint-close" aria-label="Dismiss animation hint">&times;</button>`;
    wrap.appendChild(bubble);

    dismissCalmHint = () => {
      setLocal("outrajas-calm-hint-dismissed", "1");
      bubble.remove();
    };
    bubble.querySelector(".calm-hint-action")?.addEventListener("click", () => {
      applyCalm(true);
      dismissCalmHint();
    });
    bubble.querySelector(".calm-hint-close")?.addEventListener("click", dismissCalmHint);
  }

  // Header compact + progress bar
  const header = qs("#siteHeader");
  const prog = qs("#scrollProg");
  const onScroll = () => {
    const y = window.scrollY;
    header?.classList.toggle("is-scrolled", y > 36);
    if (prog) {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      prog.style.width = `${Math.min(100, Math.max(0, (y / max) * 100)).toFixed(2)}%`;
    }
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  // Subtle card spotlight
  qsa(".phonetic-card, .specimen-frame, .premier-card, .learn-card, .progress-card").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
      el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
    }, { passive: true });
  });

  // Mobile drawer
  const menuBtn = qs("#menuBtn");
  const drawer = qs("#mobileDrawer");
  const closeDrawer = () => {
    if (!menuBtn || !drawer) return;
    drawer.setAttribute("hidden", "");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.textContent = "Menu";
  };
  menuBtn?.addEventListener("click", () => {
    const isOpen = !drawer.hasAttribute("hidden");
    if (isOpen) closeDrawer();
    else {
      drawer.removeAttribute("hidden");
      menuBtn.setAttribute("aria-expanded", "true");
      menuBtn.textContent = "Close";
    }
  });
  qsa("a", drawer || document).forEach((a) => a.addEventListener("click", closeDrawer));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });

  // Copy email buttons
  const copyStatus = qs("#copyStatus");
  qsa(".copy-btn").forEach((btn) => {
    let timer = null;
    btn.addEventListener("click", async () => {
      const val = btn.dataset.copy || "ojas@outrajas.tech";
      const stateEl = qs(".copy-state", btn);
      try {
        await navigator.clipboard.writeText(val);
        if (stateEl) stateEl.textContent = "Copied";
        if (copyStatus) copyStatus.textContent = `Copied ${val} to clipboard.`;
      } catch {
        if (stateEl) stateEl.textContent = "Mailto";
        window.location.href = `mailto:${val}`;
      }
      clearTimeout(timer);
      timer = setTimeout(() => { if (stateEl) stateEl.textContent = "Copy"; }, 1800);
    });
  });

  const yr = qs("#year");
  if (yr) yr.textContent = String(new Date().getFullYear());

  // Persistent Back-to-top button that rolls back scroll-driven & intro animations
  if (!qs("#backToTopBtn")) {
    const topBtn = document.createElement("button");
    topBtn.id = "backToTopBtn";
    topBtn.type = "button";
    topBtn.className = "back-to-top-btn";
    topBtn.setAttribute("aria-label", "Back to top and roll back animations");
    topBtn.textContent = "Back to top";
    topBtn.hidden = true;
    document.body.appendChild(topBtn);

    const syncTopBtn = () => {
      topBtn.hidden = window.scrollY < 260;
    };
    syncTopBtn();
    window.addEventListener("scroll", syncTopBtn, { passive: true });

    topBtn.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("outrajas:rewind"));
      fluid.rewind?.();
      onRewind?.();
      window.scrollTo({ top: 0, behavior: currentCalm ? "auto" : "smooth" });
    });
  }

  // Optional zero-cookie analytics hook (dormant by default; configured in data/site_config.json)
  initPrivacyAnalytics();

  return { getVibe: () => currentVibe, isCalm: () => currentCalm };
}
