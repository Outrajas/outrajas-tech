/**
 * outrajas.tech | Dense Full-Year Interactive Organic Blob Graph
 *
 * Includes ALL engineering history nodes - every decision, every dated timeline
 * entry, every test/experiment, and every git commit / daily worklog entry:
 *   - ~227 nodes on Konnekt, ~96 nodes on GSFT (spanning Nov 2025 -> Dec 2026)
 *   - Organized organically into lush chronological nebula lobes with subtle
 *     curved Bezier filaments weaving parent -> child -> commits/tests
 *   - Cursor proximity physics lens smoothly magnifies & spreads nearby nodes,
 *     highlights ancestry paths, and locks clicked nodes in the Inspector below
 */

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function classifyStatus(item) {
  const s = `${item.status || ""} ${item.result || ""} ${item.badge || ""} ${item.kind || ""} ${item.type || ""}`.toLowerCase();
  if (item.status === "shipped" || item.status === "pivot" || item.status === "nogo" || item.status === "gate") return item.status;
  if (s.includes("no-go") || s.includes("fail") || s.includes("reject")) return "nogo";
  if (s.includes("pivot") || s.includes("partial") || s.includes("offload") || s.includes("report")) return "pivot";
  if (s.includes("gate") || s.includes("open") || s.includes("pending")) return "gate";
  return "shipped";
}

function shortTopic(text, max = 26) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

export function buildAllGraphNodes(proj) {
  // Keep a clean, readable graph of milestones, decisions, architecture & insights
  // (raw git commits and noisy micro-experiments are intentionally omitted from the UI graph).
  if (Array.isArray(proj.steps) && proj.steps.length) {
    const keepKinds = new Set(["decision", "milestone", "architecture", "insight"]);
    const byId = new Map(proj.steps.map((s) => [s.id, s]));
    const kept = proj.steps.filter((s) => keepKinds.has(s.kind) || s.tier === 0);
    // Fallback if a project had only other kinds
    const chosen = kept.length >= 4 ? kept : proj.steps.filter((s) => s.kind !== "commit");
    const chosenIds = new Set(chosen.map((s) => s.id));

    const nearestKeptParent = (parentId) => {
      let cur = parentId;
      const seen = new Set();
      while (cur && !seen.has(cur)) {
        if (chosenIds.has(cur)) return cur;
        seen.add(cur);
        cur = byId.get(cur)?.parent || null;
      }
      return null;
    };

    return chosen.map((s) => ({
      id: s.id,
      parent: nearestKeptParent(s.parent),
      date: s.date || "",
      topic: String(s.topic || s.summary || "").replace(/\s*\(commit\s+[0-9a-f]+\)/gi, "").trim(),
      short: shortTopic(s.topic || s.summary || "", 26),
      status: classifyStatus(s),
      artifact: s.kind || "",
      decision: String(s.summary || s.topic || "").replace(/^\s*\[[0-9a-f]{7,}\]\s*/i, "").trim(),
      why: String(s.details || "").replace(/\[[0-9a-f]{7,}\]\s*/gi, "").trim(),
      outcome: s.outcome || "",
      tier: s.tier === 0 || s.kind === "decision" ? 0 : 1,
      isDecision: s.tier === 0 || s.kind === "decision",
      externalUrl: "",
    }));
  }

  const nodes = [];
  const primaryByDate = new Map();
  const seenKeys = new Set();

  // 1) Explicit branching decisions (tier 0 hubs)
  (proj.decisions || []).forEach((d) => {
    const node = {
      id: d.id,
      parent: d.parent || null,
      date: d.date,
      topic: d.topic,
      short: shortTopic(d.topic, 26),
      status: classifyStatus(d),
      artifact: d.artifact || "",
      decision: d.decision || "",
      why: d.why || "",
      outcome: d.outcome || "",
      tier: 0,
      isDecision: true,
    };
    nodes.push(node);
    if (!primaryByDate.has(d.date)) primaryByDate.set(d.date, node.id);
    seenKeys.add(`${d.date}|${d.topic.toLowerCase().slice(0, 28)}`);
  });

  // 2) Timeline dates (tier 1 milestones)
  const sortedTL = [...(proj.timeline || [])].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  let lastHub = nodes[0]?.id || null;
  sortedTL.forEach((t, idx) => {
    const key = `${t.date}|${(t.summary || "").toLowerCase().slice(0, 28)}`;
    if (seenKeys.has(key)) {
      lastHub = primaryByDate.get(t.date) || lastHub;
      return;
    }
    const parentId = primaryByDate.get(t.date) || lastHub;
    const id = `tl_${idx}_${t.date}`;
    nodes.push({
      id,
      parent: parentId,
      date: t.date,
      topic: t.summary,
      short: shortTopic(t.summary, 26),
      status: classifyStatus(t),
      artifact: (t.artifacts || []).slice(0, 2).join(" · ") || t.kind,
      decision: t.summary,
      why: (t.steps && t.steps[0]) || "",
      outcome: t.status || (t.steps && t.steps[1]) || "Logged milestone",
      tier: 1,
      isDecision: !primaryByDate.has(t.date),
    });
    if (!primaryByDate.has(t.date)) primaryByDate.set(t.date, id);
    seenKeys.add(key);
    lastHub = id;
  });

  // 3) ALL tests & experiments (tier 1/2!)
  (proj.tests || []).forEach((t, idx) => {
    const key = `${t.date}|${(t.name || "").toLowerCase().slice(0, 28)}`;
    if (seenKeys.has(key)) return;
    const parentId = primaryByDate.get(t.date) || lastHub;
    const id = `test_${idx}_${t.date}`;
    nodes.push({
      id,
      parent: parentId,
      date: t.date,
      topic: t.name,
      short: shortTopic(t.name, 26),
      status: classifyStatus(t),
      artifact: t.artifact || "test suite",
      decision: `${t.name} (${t.result})`,
      why: t.notes || "",
      outcome: `Result: ${t.result}`,
      tier: 1,
      isDecision: false,
    });
    seenKeys.add(key);
  });

  // 4) ALL worklog commits & daily entries (tier 2 lush constellation satellites!)
  (proj.worklog || []).forEach((w, idx) => {
    const key = `${w.date}|${(w.title || "").toLowerCase().slice(0, 28)}`;
    if (seenKeys.has(key)) return;
    const parentId = primaryByDate.get(w.date) || lastHub;
    const id = `wl_${idx}_${w.date}`;
    nodes.push({
      id,
      parent: parentId,
      date: w.date,
      topic: w.title,
      short: shortTopic(w.title, 26),
      status: classifyStatus(w),
      artifact: `${w.type || "log"}${w.badge ? ` · ${w.badge}` : ""}`,
      decision: w.title,
      why: w.detail || "",
      outcome: w.badge || "Recorded in git / worklog",
      tier: 2,
      isDecision: false,
    });
    seenKeys.add(key);
  });

  nodes.sort((a, b) => (a.date || "").localeCompare(b.date || "") || a.tier - b.tier);
  return nodes;
}

export function mountBlobGraph({ canvas, nodes, selectedId, onSelect }) {
  if (!canvas || !nodes.length) return { destroy() {}, setSelected() {} };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { destroy() {}, setSelected() {} };

  const rng = mulberry32(nodes.length * 7919 + 42);
  let w = 900, h = 560, dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mx = -9999, my = -9999;
  let hoveredId = null;
  let curSelectedId = selectedId;

  // Map dates nonlinearly by chronological rank so clusters form rich overlapping organic lobes!
  const uniqueDates = [...new Set(nodes.map((n) => n.date))].sort();
  const dateRank = new Map(uniqueDates.map((d, i) => [d, uniqueDates.length > 1 ? i / (uniqueDates.length - 1) : 0.5]));
  const countByDate = new Map();
  nodes.forEach((n) => countByDate.set(n.date, (countByDate.get(n.date) || 0) + 1));

  // First place major tier-0/1 spine hubs in a flowing S-wave constellation across the full canvas
  const sim = nodes.map((n, i) => {
    const u = dateRank.get(n.date) ?? 0.5;
    const lobeY = 0.50 + Math.sin(u * Math.PI * 2.35 + 0.4) * 0.22;
    const isCore = n.tier === 0;
    const ang = rng() * Math.PI * 2;
    const spread = isCore ? 0.03 : n.tier === 1 ? 0.065 + rng() * 0.055 : 0.045 + rng() * 0.14;
    return {
      ...n,
      hx: Math.max(0.06, Math.min(0.94, 0.08 + u * 0.84 + Math.cos(ang) * spread * 0.65)),
      hy: Math.max(0.10, Math.min(0.90, lobeY + Math.sin(ang) * spread * (isCore ? 1.1 : 1.75))),
      x: 0, y: 0, bx: 0, by: 0,
      baseR: isCore ? 8.8 : n.tier === 1 ? 5.2 : 3.2,
      curR: isCore ? 8.8 : n.tier === 1 ? 5.2 : 3.2,
      boost: 0,
      idx: i,
    };
  });

  const byId = new Map(sim.map((s) => [s.id, s]));
  const edges = [];
  sim.forEach((s) => {
    if (s.parent && byId.has(s.parent)) edges.push([byId.get(s.parent), s, s.tier === 2]);
  });

  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(300, rect.width);
    h = Math.max(400, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Relax satellites organically around their parent hub without piling directly on top
    sim.forEach((s) => {
      s.bx = s.hx * w;
      s.by = s.hy * h;
    });
    const isDense = sim.length > 100;
    const minBase = isDense ? (w < 640 ? 15 : 21) : (w < 640 ? 22 : 34);
    for (let iter = 0; iter < 30; iter += 1) {
      for (let i = 0; i < sim.length; i += 1) {
        const a = sim[i];
        // Gentle pull toward parent hub so dense lobes stay tight & organic
        if (a.parent && byId.has(a.parent) && a.tier === 2) {
          const p = byId.get(a.parent);
          a.bx += (p.bx - a.bx) * 0.06;
          a.by += (p.by - a.by) * 0.06;
        }
        for (let j = i + 1; j < sim.length; j += 1) {
          const b = sim[j];
          const dx = b.bx - a.bx;
          const dy = b.by - a.by;
          const dist = Math.hypot(dx, dy) || 0.1;
          const md = a.tier === 0 || b.tier === 0 ? minBase * 1.45 : minBase;
          if (dist < md) {
            const push = (md - dist) * 0.28;
            const nx = dx / dist, ny = dy / dist;
            a.bx -= nx * push; a.by -= ny * push;
            b.bx += nx * push; b.by += ny * push;
          }
        }
      }
      sim.forEach((s) => {
        s.bx = Math.max(30, Math.min(w - 30, s.bx));
        s.by = Math.max(34, Math.min(h - 34, s.by));
        if (s.x === 0 && s.y === 0) { s.x = s.bx; s.y = s.by; }
      });
    }
  }
  resize();

  const statusColor = (status, paper) => {
    if (paper) {
      if (status === "shipped") return "#1b6b63";
      if (status === "pivot") return "#8c5a12";
      if (status === "nogo") return "#8e3f2d";
      return "#16150f";
    }
    if (status === "shipped") return "#9ca3aa";
    if (status === "pivot") return "#d4af37";
    if (status === "nogo") return "#b86e56";
    return "#eee9da";
  };

  function getActiveChain(id) {
    const set = new Set();
    let cur = byId.get(id);
    while (cur && !set.has(cur.id)) {
      set.add(cur.id);
      cur = cur.parent ? byId.get(cur.parent) : null;
    }
    return set;
  }

  let raf = 0;
  const start = performance.now();

  const tick = (now) => {
    const t = (now - start) * 0.001;
    const isPaper = document.documentElement.getAttribute("data-vibe") === "paper";
    ctx.clearRect(0, 0, w, h);

    // Rich organic blob nebula backing (multiple glowing soft lobes!)
    sim.forEach((s) => {
      if (s.tier !== 0) return;
      const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 110);
      g.addColorStop(0, isPaper ? "rgba(143,101,32,0.06)" : "rgba(156,163,170,0.07)");
      g.addColorStop(0.55, isPaper ? "rgba(23,22,18,0.02)" : "rgba(196,154,82,0.035)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 110, 0, Math.PI * 2);
      ctx.fill();
    });

    const lensR = w < 640 ? 110 : 185;
    let closest = null, closestD = 32;
    sim.forEach((s) => {
      const fx = Math.sin(t * 0.5 + s.idx * 0.91) * 2.2;
      const fy = Math.cos(t * 0.44 + s.idx * 1.17) * 2.2;
      let tx = s.bx + fx;
      let ty = s.by + fy;
      const d = Math.hypot(mx - tx, my - ty);
      let boost = 0;
      if (d < lensR) {
        boost = Math.pow(1 - d / lensR, 1.45);
        const nx = d > 1 ? (tx - mx) / d : 0;
        const ny = d > 1 ? (ty - my) / d : 0;
        // Spread crowded nodes outward cleanly like a magnetic microscope!
        tx += nx * boost * 34;
        ty += ny * boost * 30;
      }
      if (d < closestD) { closestD = d; closest = s.id; }
      s.x += (tx - s.x) * 0.16;
      s.y += (ty - s.y) * 0.16;
      const isSel = s.id === curSelectedId;
      const targetR = s.baseR + boost * (s.tier === 2 ? 7.5 : 10) + (isSel ? 5.5 : 0);
      s.curR += (targetR - s.curR) * 0.18;
      s.boost = boost;
    });
    hoveredId = closest;
    canvas.style.cursor = hoveredId ? "pointer" : "default";

    const focusId = hoveredId || curSelectedId;
    const chain = getActiveChain(focusId);

    // Draw organic curved Bezier tendrils (soft fine web for dense commits + crisp illuminated path!)
    edges.forEach(([a, b, isSoft]) => {
      const lit = chain.has(a.id) && chain.has(b.id);
      const near = a.boost > 0.25 || b.boost > 0.25;
      const cx = (a.x + b.x) * 0.5 + (a.y - b.y) * 0.08;
      const cy = (a.y + b.y) * 0.5 + (b.x - a.x) * 0.08;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx, cy, b.x, b.y);
      if (lit) {
        ctx.strokeStyle = isPaper ? "rgba(143,101,32,0.88)" : "rgba(196,154,82,0.88)";
        ctx.lineWidth = 2.1;
      } else if (near) {
        ctx.strokeStyle = isPaper ? "rgba(23,22,18,0.28)" : "rgba(156,163,170,0.38)";
        ctx.lineWidth = 1.05;
      } else {
        ctx.strokeStyle = isSoft
          ? (isPaper ? "rgba(22,21,15,0.06)" : "rgba(238,233,218,0.07)")
          : (isPaper ? "rgba(22,21,15,0.16)" : "rgba(238,233,218,0.16)");
        ctx.lineWidth = isSoft ? 0.65 : 1.0;
      }
      ctx.stroke();
    });

    // Subtle cursor lens glow
    if (mx > 0 && my > 0 && mx < w && my < h) {
      const lg = ctx.createRadialGradient(mx, my, 4, mx, my, lensR * 0.62);
      lg.addColorStop(0, isPaper ? "rgba(143,101,32,0.08)" : "rgba(196,154,82,0.08)");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(mx, my, lensR * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pass 1: draw ALL nodes (tier 2 -> tier 1 -> tier 0 hubs on top)
    for (let tierPass = 2; tierPass >= 0; tierPass -= 1) {
      sim.forEach((s) => {
        if (s.tier !== tierPass) return;
        const col = statusColor(s.status, isPaper);
        const isSel = s.id === curSelectedId;
        const isHov = s.id === hoveredId;
        if (isSel || isHov || s.boost > 0.35) {
          const halo = ctx.createRadialGradient(s.x, s.y, s.curR * 0.4, s.x, s.y, s.curR * 2.4);
          halo.addColorStop(0, col);
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = isSel || isHov ? 0.48 : s.boost * 0.28;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.curR * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.curR, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.globalAlpha = s.tier === 2 && !isSel && !isHov && s.boost < 0.2 ? 0.72 : 1.0;
        ctx.fill();
        ctx.globalAlpha = 1;
        if (isSel || isHov) {
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = isPaper ? "#16150f" : "#eee9da";
          ctx.stroke();
        }
      });
    }

    // Pass 2: anti-collision crisp date labels (tier 0 hubs + focused node only!)
    const drawnBoxes = [];
    const drawLabel = (s, withTopic) => {
      ctx.save();
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.strokeStyle = isPaper ? "rgba(236,234,226,0.95)" : "rgba(4,5,8,0.95)";
      ctx.lineWidth = 4;
      const dateY = s.y - s.curR - 8;
      const bx = Math.max(54, Math.min(w - 54, s.x));
      if (!withTopic && drawnBoxes.some((r) => Math.abs(r.x - bx) < 88 && Math.abs(r.y - dateY) < 20)) {
        ctx.restore();
        return;
      }
      drawnBoxes.push({ x: bx, y: dateY });
      ctx.font = `500 ${withTopic ? 12 : 11}px "IBM Plex Mono", monospace`;
      ctx.strokeText(s.date, bx, dateY);
      ctx.fillStyle = isPaper ? "rgba(22,21,15,0.94)" : "rgba(238,233,218,0.94)";
      ctx.fillText(s.date, bx, dateY);
        if (withTopic) {
          ctx.font = `500 13px "IBM Plex Sans", sans-serif`;
          const hint = `${s.topic}  ↗`;
          const halfW = Math.min(w * 0.48, ctx.measureText(hint).width * 0.5 + 14);
          const tx = Math.max(halfW, Math.min(w - halfW, s.x));
          const ty = s.y + s.curR + 18;
          ctx.strokeText(hint, tx, ty);
          ctx.fillStyle = isPaper ? "#16150f" : "#eee9da";
          ctx.fillText(hint, tx, ty);
        }
      ctx.restore();
    };

    // Always draw active hovered/selected node FIRST so it never collides or gets dropped!
    if (hoveredId && byId.has(hoveredId)) drawLabel(byId.get(hoveredId), true);
    if (curSelectedId && curSelectedId !== hoveredId && byId.has(curSelectedId)) drawLabel(byId.get(curSelectedId), true);
    if (w >= 640) {
      sim.forEach((s) => {
        if (s.id === hoveredId || s.id === curSelectedId) return;
        if (s.tier === 0) drawLabel(s, false);
      });
    }

    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    mx = e.clientX - r.left;
    my = e.clientY - r.top;
  };
  const onLeave = () => { mx = -9999; my = -9999; };
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    let best = null, bestD = 36;
    sim.forEach((s) => {
      const d = Math.hypot(cx - s.x, cy - s.y);
      if (d < bestD) { bestD = d; best = s.id; }
    });
    if (best) onSelect?.(best);
  };

  canvas.addEventListener("pointermove", onMove, { passive: true });
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);
  window.addEventListener("resize", resize);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      window.removeEventListener("resize", resize);
    },
    setSelected(id) { curSelectedId = id; },
  };
}
