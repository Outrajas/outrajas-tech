/**
 * outrajas.tech | Interactive 20–30s Project Demonstration Frame
 *
 * Supports two clean modes (zero fake stock footage):
 *   1. kind === "gif": Displays a real captured looping .gif (with native fallback)
 *      plus Play/Pause (freezes exact frame on an overlay canvas), Restart,
 *      and clickable Chapter buttons that jump to anchors or command the live 3D hand!
 *   2. kind === "walkthrough": Crisp 24s interactive animated pipeline canvas walking
 *      through the project's REAL architecture[] stages with Play/Pause, Speed (1×/1.5×),
 *      progress scrubber, and clickable stage chips.
 */
import { esc } from "./site.js?v=255";
import { getLocal } from "./storage.js?v=255";

export function renderDemoShell(proj) {
  const demo = proj.demo;
  if (!demo) return "";
  const isGif = demo.kind === "gif";
  const chapters = demo.chapters || (proj.architecture || []).map((a, i, arr) => ({
    t: Math.round((i / Math.max(1, arr.length)) * (demo.durationSec || 24)),
    label: a.step,
    detail: a.detail,
  }));

  const chaptersHtml = chapters
    .map(
      (c, i) => `<button class="demo-chip mono ${i === 0 ? "is-active" : ""}" type="button" data-demo-chap="${i}">${esc(c.label)}</button>`,
    )
    .join("");

  if (isGif) {
    return `
    <div class="demo-frame" data-demo-slug="${esc(proj.slug)}" data-demo-kind="gif" data-demo-gif="${esc(demo.src)}">
      <div class="demo-top mono">
        <span class="accent-txt">● ${esc(demo.label || "Live Demo GIF")}</span>
        <span class="muted-txt">${esc(demo.durationSec || 22)}s loop · interactive</span>
      </div>
      <div class="demo-viewport demo-viewport-gif">
        <img class="demo-gif-img" src="${esc(demo.src)}" alt="${esc(proj.title)} real recorded walkthrough" loading="lazy" decoding="async" />
        <canvas class="demo-freeze-canvas" aria-hidden="true" hidden></canvas>
        <span class="demo-paused-badge mono" hidden>PAUSED</span>
      </div>
      <div class="demo-controls">
        <div class="demo-ctrl-left">
          <button class="demo-ctrl-btn mono" type="button" data-demo-toggle aria-pressed="false">Pause</button>
          <button class="demo-ctrl-btn mono" type="button" data-demo-restart>Restart</button>
        </div>
        <div class="demo-chips" role="group" aria-label="Interactive demo chapters">${chaptersHtml}</div>
      </div>
      <p class="demo-caption">${esc(demo.caption || "")}</p>
    </div>`;
  }

  return `
    <div class="demo-frame" data-demo-slug="${esc(proj.slug)}" data-demo-kind="walkthrough" data-demo-dur="${esc(demo.durationSec || 24)}">
      <div class="demo-top mono">
        <span class="accent-txt">● ${esc(demo.label || "24s Interactive Walkthrough")}</span>
        <span class="muted-txt" data-demo-clock>00:00 / 00:${String(demo.durationSec || 24).padStart(2, "0")}</span>
      </div>
      <div class="demo-viewport">
        <canvas class="demo-walk-canvas" aria-label="${esc(proj.title)} interactive pipeline walkthrough"></canvas>
      </div>
      <div class="demo-scrubber-wrap">
        <input class="demo-scrubber" type="range" min="0" max="1000" value="0" aria-label="Scrub walkthrough timeline" />
      </div>
      <div class="demo-controls">
        <div class="demo-ctrl-left">
          <button class="demo-ctrl-btn mono" type="button" data-demo-toggle aria-pressed="false">Pause</button>
          <button class="demo-ctrl-btn mono" type="button" data-demo-restart>Restart</button>
          <button class="demo-ctrl-btn mono" type="button" data-demo-speed>1×</button>
        </div>
        <div class="demo-chips" role="group" aria-label="Pipeline stages">${chaptersHtml}</div>
      </div>
      <p class="demo-caption">${esc(demo.caption || "")}</p>
    </div>`;
}

export function mountDemoPlayer(frameEl, proj, { onPose } = {}) {
  if (!frameEl || !proj?.demo) return { destroy() {} };
  const kind = proj.demo.kind;

  if (kind === "gif") {
    const img = frameEl.querySelector(".demo-gif-img");
    const freeze = frameEl.querySelector(".demo-freeze-canvas");
    const badge = frameEl.querySelector(".demo-paused-badge");
    const toggleBtn = frameEl.querySelector("[data-demo-toggle]");
    const restartBtn = frameEl.querySelector("[data-demo-restart]");
    const chips = [...frameEl.querySelectorAll("[data-demo-chap]")];
    const chapters = proj.demo.chapters || [];
    let paused = false;

    const setPaused = (next) => {
      paused = next;
      if (toggleBtn) {
        toggleBtn.textContent = paused ? "Play" : "Pause";
        toggleBtn.setAttribute("aria-pressed", String(paused));
      }
      if (paused && img && freeze && img.complete && img.naturalWidth > 0) {
        freeze.width = img.naturalWidth;
        freeze.height = img.naturalHeight;
        const ctx = freeze.getContext("2d");
        ctx?.drawImage(img, 0, 0);
        freeze.removeAttribute("hidden");
        badge?.removeAttribute("hidden");
      } else {
        freeze?.setAttribute("hidden", "");
        badge?.setAttribute("hidden", "");
      }
    };

    const onToggle = () => setPaused(!paused);
    const onRestart = () => {
      if (!img) return;
      setPaused(false);
      const base = proj.demo.src.split("?")[0];
      img.src = `${base}?r=${Date.now()}`;
    };

    toggleBtn?.addEventListener("click", onToggle);
    restartBtn?.addEventListener("click", onRestart);

    const chipHandlers = chips.map((chip, i) => {
      const fn = () => {
        chips.forEach((b, j) => b.classList.toggle("is-active", j === i));
        const ch = chapters[i];
        if (!ch) return;
        if (ch.pose && onPose) {
          onPose(ch.pose);
        } else if (ch.href) {
          if (ch.href.startsWith("#")) {
            if (ch.href === "#top") window.scrollTo({ top: 0, behavior: "smooth" });
            else document.querySelector(ch.href)?.scrollIntoView({ behavior: "smooth" });
          } else {
            window.location.href = ch.href;
          }
        }
      };
      chip.addEventListener("click", fn);
      return [chip, fn];
    });

    return {
      destroy() {
        toggleBtn?.removeEventListener("click", onToggle);
        restartBtn?.removeEventListener("click", onRestart);
        chipHandlers.forEach(([b, fn]) => b.removeEventListener("click", fn));
      },
    };
  }

  // Interactive 24s Architecture Walkthrough Canvas
  const canvas = frameEl.querySelector(".demo-walk-canvas");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return { destroy() {} };

  const dur = Math.max(10, Number(proj.demo.durationSec || 24));
  const stages = (proj.architecture || []).length ? proj.architecture : [{ step: "01 Start", detail: proj.title }];
  const toggleBtn = frameEl.querySelector("[data-demo-toggle]");
  const restartBtn = frameEl.querySelector("[data-demo-restart]");
  const speedBtn = frameEl.querySelector("[data-demo-speed]");
  const scrubber = frameEl.querySelector(".demo-scrubber");
  const clockEl = frameEl.querySelector("[data-demo-clock]");
  const chips = [...frameEl.querySelectorAll("[data-demo-chap]")];

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let playing = !reduced && getLocal("outrajas-perf") !== "calm";
  let speed = 1;
  let elapsed = 0;
  let lastTs = performance.now();
  let raf = 0;
  let destroyed = false;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.round(r.width * dpr));
    canvas.height = Math.max(180, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const fmt = (s) => `00:${String(Math.floor(s)).padStart(2, "0")}`;

  const draw = () => {
    if (destroyed) return;
    const isPaper = document.documentElement.getAttribute("data-vibe") === "paper";
    const r = canvas.getBoundingClientRect();
    const w = Math.max(300, r.width);
    const h = Math.max(180, r.height);

    const bg = isPaper ? "#e5e2d8" : "#07080b";
    const fg = isPaper ? "#16150f" : "#eee9da";
    const muted = isPaper ? "rgba(22,21,15,0.48)" : "rgba(238,233,218,0.45)";
    const line = isPaper ? "rgba(22,21,15,0.16)" : "rgba(238,233,218,0.14)";
    const coral = isPaper ? "#8f6520" : "#c49a52";
    const cyan = isPaper ? "#49463e" : "#9ca3aa";

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle engineering coordinate grid
    ctx.strokeStyle = isPaper ? "rgba(22,21,15,0.05)" : "rgba(238,233,218,0.045)";
    ctx.lineWidth = 1;
    const step = 34;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const p = Math.min(0.9999, Math.max(0, elapsed / dur));
    const exactStage = p * stages.length;
    const activeIdx = Math.min(stages.length - 1, Math.floor(exactStage));
    const localT = exactStage - activeIdx;

    // Update DOM controls smoothly
    if (scrubber) scrubber.value = String(Math.round(p * 1000));
    if (clockEl) clockEl.textContent = `${fmt(elapsed)} / ${fmt(dur)}`;
    chips.forEach((b, i) => b.classList.toggle("is-active", i === activeIdx));

    // Layout horizontal node spine
    const padX = Math.max(36, w * 0.08);
    const spineY = h * 0.44;
    const usable = w - padX * 2;
    const xs = stages.map((_, i) => (stages.length === 1 ? w / 2 : padX + (i / (stages.length - 1)) * usable));

    // Background hairline spine
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xs[0], spineY);
    ctx.lineTo(xs[xs.length - 1], spineY);
    ctx.stroke();

    // Active illuminated progress spine
    const pulseX =
      activeIdx < stages.length - 1
        ? xs[activeIdx] + (xs[activeIdx + 1] - xs[activeIdx]) * Math.min(1, localT * 1.15)
        : xs[activeIdx];
    const grad = ctx.createLinearGradient(xs[0], 0, Math.max(xs[0] + 1, pulseX), 0);
    grad.addColorStop(0, cyan);
    grad.addColorStop(1, coral);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(xs[0], spineY);
    ctx.lineTo(pulseX, spineY);
    ctx.stroke();

    // Travelling data packet
    if (activeIdx < stages.length - 1) {
      ctx.fillStyle = coral;
      ctx.beginPath();
      ctx.arc(pulseX, spineY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isPaper ? "rgba(143,101,32,0.32)" : "rgba(196,154,82,0.32)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(pulseX, spineY, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw stage nodes + labels
    stages.forEach((st, i) => {
      const x = xs[i];
      const done = i < activeIdx;
      const cur = i === activeIdx;
      const rNode = cur ? 10 : done ? 6.5 : 5;

      if (cur) {
        const ringR = 16 + Math.sin(elapsed * 4.5) * 3.5;
        ctx.strokeStyle = isPaper ? "rgba(143,101,32,0.42)" : "rgba(196,154,82,0.42)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, spineY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = cur ? coral : done ? cyan : bg;
      ctx.strokeStyle = cur ? coral : done ? cyan : muted;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, spineY, rNode, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Label above node (alternate height on narrow screens to prevent overlap)
      ctx.font = `500 ${w < 480 ? 9 : 10.5}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.fillStyle = cur ? fg : muted;
      const labelY = w < 480 && i % 2 === 1 ? spineY + 26 : spineY - 22;
      ctx.fillText(st.step, x, labelY);
    });

    // Bottom detail readout for active stage
    const curStage = stages[activeIdx];
    ctx.textAlign = "left";
    ctx.font = `500 11px "IBM Plex Mono", monospace`;
    ctx.fillStyle = coral;
    ctx.fillText(`STAGE ${activeIdx + 1} / ${stages.length}  ·  ${curStage.step.toUpperCase()}`, padX, h - 56);

    ctx.font = `500 ${w < 480 ? 15 : 19}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillStyle = fg;
    ctx.fillText(curStage.detail, padX, h - 30);

    // Subtle honesty tag top-right
    ctx.textAlign = "right";
    ctx.font = `400 9.5px "IBM Plex Mono", monospace`;
    ctx.fillStyle = muted;
    ctx.fillText("REAL PIPELINE STAGES · NO SIMULATED BENCHMARKS", w - 16, 22);
  };

  const syncToggle = () => {
    if (toggleBtn) {
      toggleBtn.textContent = playing ? "Pause" : "Play";
      toggleBtn.setAttribute("aria-pressed", String(!playing));
    }
  };
  syncToggle();

  const tick = (ts) => {
    if (destroyed) return;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (playing) {
      elapsed += dt * speed;
      if (elapsed >= dur) elapsed = 0;
    }
    draw();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const onToggle = () => { playing = !playing; syncToggle(); };
  const onRestart = () => { elapsed = 0; playing = true; syncToggle(); draw(); };
  const onSpeed = () => {
    speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    if (speedBtn) speedBtn.textContent = `${speed}×`;
  };
  const onScrub = () => {
    elapsed = (Number(scrubber.value) / 1000) * dur;
    draw();
  };

  toggleBtn?.addEventListener("click", onToggle);
  restartBtn?.addEventListener("click", onRestart);
  speedBtn?.addEventListener("click", onSpeed);
  scrubber?.addEventListener("input", onScrub);

  const chipHandlers = chips.map((chip, i) => {
    const fn = () => {
      elapsed = (i / stages.length) * dur + 0.05;
      draw();
    };
    chip.addEventListener("click", fn);
    return [chip, fn];
  });

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      toggleBtn?.removeEventListener("click", onToggle);
      restartBtn?.removeEventListener("click", onRestart);
      speedBtn?.removeEventListener("click", onSpeed);
      scrubber?.removeEventListener("input", onScrub);
      chipHandlers.forEach(([b, fn]) => b.removeEventListener("click", fn));
    },
  };
}
