/**
 * outrajas.tech | Live Working Architecture Animation Stage (archive.html)
 *
 * Right-side pinned canvas rendering smooth, real-time animated system diagrams
 * for the three Built to Learn projects (since no live frontend server runs locally):
 *   - "jyada"      : Active Recon semantic document compiler pipeline (6 stages + Kuzu graph)
 *   - "compismart" : Scoped RAG cache vs. cross-session filter gate (blocked vs. allowed vectors)
 *   - "erp"        : 3-role RBAC + JWT filter request flow across 11 pages into Oracle SQL
 */
import { getLocal } from "./storage.js?v=250";

export function initArchiveStage(canvas, tagEl) {
  if (!canvas) return { setProject() {}, destroy() {} };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { setProject() {}, destroy() {} };

  let activeSlug = "jyada";
  let t = 0;
  let lastTs = performance.now();
  let raf = 0;
  let destroyed = false;

  const TAGS = {
    jyada:      "01 · ACTIVE RECON: LIVE COMPILER ANIMATION",
    compismart: "02 · COMPISMART: SCOPED RAG FILTER ANIMATION",
    erp:        "03 · UNIVERSITY ERP: 3-ROLE JWT FLOW ANIMATION",
  };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(300, Math.round(r.width * dpr));
    canvas.height = Math.max(240, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  function drawColors() {
    const isPaper = document.documentElement.getAttribute("data-vibe") === "paper";
    return {
      isPaper,
      bg: isPaper ? "rgba(232,229,220,0.88)" : "rgba(7,8,12,0.86)",
      grid: isPaper ? "rgba(22,21,15,0.055)" : "rgba(238,233,218,0.045)",
      fg: isPaper ? "#16150f" : "#eee9da",
      dim: isPaper ? "rgba(22,21,15,0.52)" : "rgba(238,233,218,0.48)",
      line: isPaper ? "rgba(22,21,15,0.18)" : "rgba(238,233,218,0.16)",
      coral: isPaper ? "#c8331b" : "#ff5a1f",
      cyan: isPaper ? "#147285" : "#4dbbcc",
      green: isPaper ? "#1c7c4a" : "#58e091",
      warn: isPaper ? "#a86c08" : "#f5be52",
    };
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawNode(x, y, w, h, label, sub, accent, c, active) {
    roundedRect(x, y, w, h, 5);
    ctx.fillStyle = c.isPaper ? "rgba(244,242,235,0.94)" : "rgba(14,16,23,0.94)";
    ctx.fill();
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeStyle = active ? accent : c.line;
    ctx.stroke();

    ctx.fillStyle = active ? accent : c.fg;
    ctx.font = '500 10.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText(label, x + 10, y + 18);
    if (sub) {
      ctx.fillStyle = c.dim;
      ctx.font = '400 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(sub, x + 10, y + 33);
    }
  }

  function drawPacket(x0, y0, x1, y1, frac, color, size = 4) {
    const px = x0 + (x1 - x0) * frac;
    const py = y0 + (y1 - y0) * frac;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color + "55";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px, py, size + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawJyada(w, h, c) {
    const stages = [
      { l: "01 PDF INGEST",      s: "PyMuPDF / pdfplumber", col: c.cyan },
      { l: "02 LAYOUT BLOCKS",   s: "headers, tables, roles", col: c.cyan },
      { l: "03 KUZU GRAPH",      s: "structure_graph + trees", col: c.coral },
      { l: "04 FACT MEMORY",     s: "canonical + evidence", col: c.coral },
      { l: "05 CONSOLIDATION",   s: "reasoning (stub eval)", col: c.warn },
      { l: "06 RECONSTRUCT",     s: "LaTeX / style output", col: c.green },
    ];
    const nw = w - 64;
    const nh = 44;
    const gap = Math.max(10, (h - 70 - stages.length * nh) / (stages.length - 1));
    const x0 = 32;
    const activeIdx = Math.floor((t * 0.72) % stages.length);
    const local = (t * 0.72) % 1;

    // Spine line
    const ys = stages.map((_, i) => 42 + i * (nh + gap));
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0 + 24, ys[0] + nh);
    ctx.lineTo(x0 + 24, ys[stages.length - 1]);
    ctx.stroke();

    stages.forEach((st, i) => {
      drawNode(x0, ys[i], nw, nh, st.l, st.s, st.col, c, i === activeIdx);
      if (i < stages.length - 1) {
        const yA = ys[i] + nh;
        const yB = ys[i + 1];
        if (i === activeIdx) {
          drawPacket(x0 + 24, yA, x0 + 24, yB, local, st.col, 4);
        }
      }
      // Mini status dot on right
      ctx.fillStyle = i === activeIdx ? st.col : i < activeIdx ? c.green : c.line;
      ctx.beginPath();
      ctx.arc(x0 + nw - 16, ys[i] + nh / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = c.dim;
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("63 .py files · 2,954 LOC · 10 commits · eval: stub", 32, h - 14);
  }

  function drawCompismart(w, h, c) {
    const cy = h * 0.5;
    const colW = Math.min(130, (w - 86) / 2.2);
    const lx = 24;
    const rx = w - colW - 24;
    const mx = (lx + colW + rx) * 0.5;

    const cycle = (t * 0.6) % 1;
    const phase = Math.floor((t * 0.6) % 3);

    // Top-left & bottom-left sources
    drawNode(lx, 56, colW, 46, "YOUTUBE URL", "transcript + meta", c.cyan, c, phase === 0);
    drawNode(lx, 122, colW, 46, "IG REEL URL", "audio + captions", c.cyan, c, phase === 0);
    drawNode(lx, 212, colW, 56, "GLOBAL CACHE", "SQLite + BGE emb.", c.fg, c, phase === 1);

    // Filter Gate center
    roundedRect(mx - 42, cy - 58, 84, 116, 6);
    ctx.fillStyle = c.isPaper ? "rgba(240,236,226,0.96)" : "rgba(20,16,14,0.95)";
    ctx.fill();
    ctx.strokeStyle = c.coral;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = c.coral;
    ctx.font = '500 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText("FILTER", mx, cy - 18);
    ctx.fillText("GATE", mx, cy - 4);
    ctx.fillStyle = c.dim;
    ctx.font = '400 8.5px "IBM Plex Mono", monospace';
    ctx.fillText("dataset_", mx, cy + 16);
    ctx.fillText("videos", mx, cy + 28);

    // Right outputs
    drawNode(rx, 78, colW, 52, "BLOCKED", "other session docs", c.warn, c, phase === 2);
    drawNode(rx, 168, colW, 52, "QDRANT HITS", "scoped top-k chunks", c.green, c, phase === 2);
    drawNode(rx, 252, colW, 52, "LANGGRAPH", "cited RAG response", c.cyan, c, phase === 2);

    // Wires
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.4;
    [[lx + colW, 79, lx + colW * 0.5, 212], [lx + colW, 240, mx - 42, cy], [mx + 42, cy - 22, rx, 104], [mx + 42, cy + 18, rx, 194], [rx + colW * 0.5, 220, rx + colW * 0.5, 252]].forEach(([a, b, e, f]) => {
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(e, f); ctx.stroke();
    });

    // Packets: green allowed & coral blocked!
    drawPacket(lx + colW, 240, mx - 42, cy, cycle, c.cyan, 4);
    drawPacket(mx + 42, cy + 18, rx, 194, cycle, c.green, 4.5);
    const blkF = Math.min(0.72, cycle);
    drawPacket(mx + 42, cy - 22, rx, 104, blkF, c.coral, 3.8);
    if (cycle > 0.65) {
      ctx.fillStyle = c.coral;
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillText("✕", mx + 42 + (rx - mx - 42) * 0.72, cy - 22 + (104 - cy + 22) * 0.72 - 10);
    }

    ctx.fillStyle = c.dim;
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("SQLite + Qdrant · Docker 2.8 GB note · bench log missing", 24, h - 14);
  }

  function drawErp(w, h, c) {
    const roles = [
      { l: "ADMIN",   s: "fees / rosters",  col: c.coral },
      { l: "FACULTY", s: "attendance/grades", col: c.cyan },
      { l: "STUDENT", s: "courses / portal", col: c.green },
    ];
    const activeRole = Math.floor((t * 0.55) % 3);
    const frac = (t * 0.55) % 1;

    const rw = Math.min(130, (w - 72) / 3);
    roles.forEach((ro, i) => {
      const rx = 24 + i * (rw + 12);
      drawNode(rx, 46, rw, 48, ro.l, ro.s, ro.col, c, i === activeRole);
    });

    const pages = ["Auth", "Dashboard", "Attendance", "Courses", "Grades", "Payments", "Notifications", "Settings"];
    const barW = w - 48;
    drawNode(24, 134, barW, 46, "REACT + VITE UI (11 PAGES / 17.9K LOC)", pages.slice(activeRole, activeRole + 4).join(" · "), c.fg, c, true);

    drawNode(24, 214, barW, 48, "SPRING SECURITY + JWT FILTER", "validates role claim -> controller routing", roles[activeRole].col, c, true);

    drawNode(24, 296, barW, 48, "ORACLE SQL + JPA REPOSITORIES", "normalized student / course / fee / attendance tables", c.cyan, c, frac > 0.5);

    // Animated request flow downward
    const startX = 24 + activeRole * (rw + 12) + rw * 0.5;
    ctx.strokeStyle = roles[activeRole].col + "66";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(startX, 94); ctx.lineTo(w * 0.5, 134); ctx.lineTo(w * 0.5, 296); ctx.stroke();

    if (frac < 0.33) drawPacket(startX, 94, w * 0.5, 134, frac / 0.33, roles[activeRole].col, 4.5);
    else if (frac < 0.66) drawPacket(w * 0.5, 180, w * 0.5, 214, (frac - 0.33) / 0.33, roles[activeRole].col, 4.5);
    else drawPacket(w * 0.5, 262, w * 0.5, 296, (frac - 0.66) / 0.34, c.green, 4.5);

    ctx.fillStyle = c.dim;
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("137 files · 24,410 LOC · 26 Java Spring · no load audit", 24, h - 14);
  }

  const draw = () => {
    if (destroyed) return;
    const c = drawColors();
    const r = canvas.getBoundingClientRect();
    const w = Math.max(300, r.width);
    const h = Math.max(240, r.height);

    ctx.clearRect(0, 0, w, h);
    roundedRect(0, 0, w, h, 8);
    ctx.fillStyle = c.bg;
    ctx.fill();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Faint drafting grid
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 32; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Tiny live header strip
    ctx.fillStyle = c.coral;
    ctx.beginPath(); ctx.arc(20, 18, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.dim;
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText(TAGS[activeSlug] || TAGS.jyada, 30, 22);

    if (activeSlug === "compismart") drawCompismart(w, h, c);
    else if (activeSlug === "erp") drawErp(w, h, c);
    else drawJyada(w, h, c);
  };

  const tick = (ts) => {
    if (destroyed) return;
    const dt = Math.min(0.08, (ts - lastTs) / 1000);
    lastTs = ts;
    const isCalm = reduced || getLocal("outrajas-perf") === "calm";
    if (!isCalm) t += dt;
    draw();
    raf = requestAnimationFrame(tick);
  };
  draw();
  raf = requestAnimationFrame(tick);

  return {
    setProject(slug) {
      if (TAGS[slug] && slug !== activeSlug) {
        activeSlug = slug;
        if (tagEl) tagEl.textContent = TAGS[slug];
        draw();
      }
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    },
  };
}
