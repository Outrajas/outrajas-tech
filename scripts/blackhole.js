/**
 * outrajas.tech | Global Black-Hole / Void Cursor Aura
 *
 * Present on every page:
 *   - Soft obsidian event-horizon ring trailing the cursor smoothly
 *   - Subtle tangential gravity well applied to nearby ambient particles (via exported force fn)
 *   - Gentle magnetic pull (<= 5px) on nearby interactables (buttons, cards, tabs, nav links, tree nodes)
 *   - Automatically disabled on touch devices (pointer: coarse) and Calm / reduced-motion mode
 */

export function initBlackHoleAura() {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (coarse) return { getPos: () => null, setCalm() {} };

  let isCalm = reduced || localStorage.getItem("outrajas-perf") === "calm";

  const aura = document.createElement("div");
  aura.className = "void-aura";
  aura.setAttribute("aria-hidden", "true");
  aura.innerHTML = `<span class="void-core"></span><span class="void-ring"></span>`;
  document.body.appendChild(aura);

  let tx = -400, ty = -400;
  let cx = -400, cy = -400;
  let active = false;
  let raf = 0;

  const MAGNET_SEL = ".btn, .premier-card, .pose-btn, .subtab, .chip-btn, .archive-strip, .story-step-btn";
  let lastMagnet = null;

  function clearMagnet() {
    if (lastMagnet) {
      lastMagnet.style.removeProperty("--bh-x");
      lastMagnet.style.removeProperty("--bh-y");
      lastMagnet.classList.remove("bh-pulled");
      lastMagnet = null;
    }
  }

  function tick() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    if (active && !isCalm) {
      aura.style.opacity = "1";
      aura.style.transform = `translate3d(${(cx - 28).toFixed(1)}px, ${(cy - 28).toFixed(1)}px, 0)`;
    } else {
      aura.style.opacity = "0";
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  window.addEventListener("pointermove", (e) => {
    tx = e.clientX;
    ty = e.clientY;
    active = true;

    if (isCalm) { clearMagnet(); return; }

    // Magnetic gravity on nearest interactable under/near cursor (capped <= 4.5px)
    const el = e.target?.closest?.(MAGNET_SEL);
    if (el && el !== lastMagnet) clearMagnet();
    if (el) {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
      const mx = Math.max(-4.5, Math.min(4.5, dx * 4.0));
      const my = Math.max(-4.5, Math.min(4.5, dy * 3.5));
      el.style.setProperty("--bh-x", `${mx.toFixed(2)}px`);
      el.style.setProperty("--bh-y", `${my.toFixed(2)}px`);
      el.classList.add("bh-pulled");
      lastMagnet = el;
    } else {
      clearMagnet();
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    active = false;
    clearMagnet();
  });

  window.addEventListener("pointerdown", () => {
    if (!isCalm) aura.classList.add("is-pulse");
  });
  window.addEventListener("pointerup", () => {
    aura.classList.remove("is-pulse");
  });

  return {
    getPos: () => (active && !isCalm ? { x: cx, y: cy } : null),
    setCalm(calm) {
      isCalm = Boolean(calm);
      if (isCalm) {
        aura.style.opacity = "0";
        clearMagnet();
      }
    },
  };
}
