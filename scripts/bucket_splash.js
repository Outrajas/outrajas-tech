/**
 * outrajas.tech | Two-Hand 3D Particle Paint Bucket + Glass Splash + Wipe-to-Handwriting
 *
 * Used strictly on Homepage Act 04:
 *   1) Both mirrored MANO hands materialize FIRST, then the 3D paint bucket forms between them
 *   2) Hands pause briefly holding the bucket visibly, wind back, then heave paint at the glass wall
 *   3) Glossy coral & cyan paint splatters slam onto the glass and drip downward briefly
 *   4) A clean horizontal squeegee wipe sweeps across left -> right, WIPING AWAY all excess paint
 *      splatters & drips, leaving ONLY the glowing handwritten cursive words (cursive_font.js)
 */
import { buildHandwritingSegments } from "./cursive_font.js";

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds a sleek 3D wireframe + particle paint bucket filled with glowing coral/cyan paint.
 */
export function buildParticleBucket(THREE) {
  const group = new THREE.Group();
  const rng = mulberry32(771234);

  const bodyGeo = new THREE.CylinderGeometry(0.46, 0.36, 0.72, 22, 5, true);
  const bodyMat = new THREE.MeshBasicMaterial({
    color: 0xd9d2c4,
    wireframe: true,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(bodyGeo, bodyMat));

  const rimGeo = new THREE.TorusGeometry(0.46, 0.022, 8, 28);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.translate(0, 0.36, 0);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xeee6d5, transparent: true, opacity: 0 });
  group.add(new THREE.Mesh(rimGeo, rimMat));

  const bailGeo = new THREE.TorusGeometry(0.47, 0.015, 6, 22, Math.PI);
  bailGeo.translate(0, 0.36, 0);
  const bailMat = new THREE.MeshBasicMaterial({ color: 0xbcb4a4, transparent: true, opacity: 0 });
  const bail = new THREE.Mesh(bailGeo, bailMat);
  bail.rotation.x = 0.55;
  group.add(bail);

  const poolGeo = new THREE.CircleGeometry(0.43, 24);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(0, 0.24, 0);
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(poolGeo, poolMat));

  const N = 620;
  const pos = new Float32Array(N * 3);
  const mix = new Float32Array(N);
  const size = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = rng() * Math.PI * 2;
    if (i < 420) {
      const h = (rng() - 0.5) * 0.72;
      const frac = (h + 0.36) / 0.72;
      const r = 0.36 + frac * 0.10 + (rng() - 0.5) * 0.015;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = Math.sin(a) * r;
      mix[i] = 0.85;
      size[i] = 1.6 + rng() * 1.4;
    } else {
      const r = Math.sqrt(rng()) * 0.42;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.25 + (rng() - 0.5) * 0.03;
      pos[i * 3 + 2] = Math.sin(a) * r;
      mix[i] = rng() < 0.65 ? 0.08 : 0.45;
      size[i] = 2.6 + rng() * 2.2;
    }
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("aMix", new THREE.BufferAttribute(mix, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));

  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uC1: { value: new THREE.Color("#ff5a1f") },
      uC2: { value: new THREE.Color("#42e2f5") },
      uC3: { value: new THREE.Color("#e8dfd0") },
      uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: 0 },
    },
    vertexShader: `
      attribute float aMix;
      attribute float aSize;
      uniform float uDpr;
      varying float vMix;
      void main() {
        vMix = aMix;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uDpr * (5.8 / max(1.2, -mv.z)), 1.5, 13.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform vec3 uC3;
      uniform float uAlpha;
      varying float vMix;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float s = pow(smoothstep(0.5, 0.05, d), 1.35);
        vec3 col = vMix < 0.4 ? mix(uC1, uC2, vMix / 0.4) : mix(uC2, uC3, (vMix - 0.4) / 0.6);
        gl_FragColor = vec4(col, s * uAlpha);
      }
    `,
  });
  group.add(new THREE.Points(pGeo, pMat));

  function setOpacity(alpha, vibe = "space") {
    const isPaper = vibe === "paper";
    const a = Math.max(0, Math.min(1, alpha));
    bodyMat.color.set(isPaper ? "#2c2923" : "#cfc7b7");
    bodyMat.opacity = a * 0.28;
    rimMat.color.set(isPaper ? "#1b1915" : "#efe8d8");
    rimMat.opacity = a * 0.72;
    bailMat.color.set(isPaper ? "#4a453b" : "#c2b9a8");
    bailMat.opacity = a * 0.65;
    poolMat.color.set(isPaper ? "#c8331b" : "#ff5a1f");
    poolMat.opacity = a * 0.62;
    pMat.uniforms.uC1.value.set(isPaper ? "#c8331b" : "#ff5a1f");
    pMat.uniforms.uC2.value.set(isPaper ? "#147285" : "#42e2f5");
    pMat.uniforms.uC3.value.set(isPaper ? "#222019" : "#ede4d4");
    pMat.uniforms.uAlpha.value = a * (isPaper ? 0.85 : 0.96);
    pMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;
    group.visible = a > 0.01;
  }

  function dispose() {
    bodyGeo.dispose(); bodyMat.dispose();
    rimGeo.dispose(); rimMat.dispose();
    bailGeo.dispose(); bailMat.dispose();
    poolGeo.dispose(); poolMat.dispose();
    pGeo.dispose(); pMat.dispose();
  }

  return { group, setOpacity, dispose };
}

/**
 * Full-screen viscous paint splash -> clean squeegee wipe removes ALL excess paint ->
 * leaves ONLY the crisp glowing handwritten cursive words (cursive_font.js)!
 */
export function createGlassPaintOverlay({
  THREE,
  parent,
  phrase = "hello im ojas welcome to my base of operations!",
  bandYFrac = 0.28,
} = {}) {
  const host = parent || document.body;
  const canvas = document.createElement("canvas");
  canvas.className = "glass-paint-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "3";
  host.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  const rng = mulberry32(20261231);

  // Build exact handwritten cursive segments from cursive_font.js (2 clean wide horizontal lines!)
  const cursiveLines = [
    buildHandwritingSegments(THREE, "hello im ojas", 1.0, { singleLine: true }),
    buildHandwritingSegments(THREE, "welcome to my base of operations!", 1.0, { singleLine: true }),
  ];

  // Precompute normalized bounding boxes for crisp responsive horizontal centering
  const lineMetrics = cursiveLines.map((segs) => {
    let minX = 999, maxX = -999, minY = 999, maxY = -999;
    for (const s of segs) {
      if (!s.pen) continue;
      minX = Math.min(minX, s.a.x, s.b.x);
      maxX = Math.max(maxX, s.a.x, s.b.x);
      minY = Math.min(minY, s.a.y, s.b.y);
      maxY = Math.max(maxY, s.a.y, s.b.y);
    }
    return {
      segs,
      w: Math.max(0.01, maxX - minX),
      h: Math.max(0.01, maxY - minY),
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
    };
  });

  let cssW = 1, cssH = 1, dpr = 1;
  let active = false;
  let startTime = 0;

  const blobs = [];
  const droplets = [];
  const drips = [];

  function generateSplash() {
    blobs.length = 0;
    droplets.length = 0;
    drips.length = 0;

    const seeds = [
      { cx: 0.50, cy: 0.29, rx: 0.24, ry: 0.14, hue: 0, delay: 0.00 },
      { cx: 0.32, cy: 0.27, rx: 0.16, ry: 0.11, hue: 1, delay: 0.04 },
      { cx: 0.68, cy: 0.28, rx: 0.17, ry: 0.11, hue: 0, delay: 0.05 },
      { cx: 0.18, cy: 0.32, rx: 0.11, ry: 0.08, hue: 0, delay: 0.09 },
      { cx: 0.82, cy: 0.32, rx: 0.11, ry: 0.09, hue: 1, delay: 0.08 },
      { cx: 0.44, cy: 0.39, rx: 0.12, ry: 0.08, hue: 1, delay: 0.07 },
      { cx: 0.59, cy: 0.21, rx: 0.11, ry: 0.08, hue: 0, delay: 0.06 },
    ];
    seeds.forEach((s) => {
      const lobes = Array.from({ length: 5 }, (_, k) => ({
        freq: k + 3,
        amp: 0.06 + rng() * 0.11,
        phase: rng() * Math.PI * 2,
      }));
      const arms = Array.from({ length: 7 + Math.floor(rng() * 5) }, () => ({
        ang: rng() * Math.PI * 2,
        len: 1.2 + rng() * 0.62,
        w: 0.08 + rng() * 0.10,
      }));
      blobs.push({ ...s, lobes, arms });
    });

    for (let i = 0; i < 60; i += 1) {
      const ang = rng() * Math.PI * 2;
      const dist = 0.18 + rng() * 0.34;
      droplets.push({
        cx: 0.50 + Math.cos(ang) * dist * 1.35,
        cy: 0.30 + Math.sin(ang) * dist * 0.62,
        r: 2.5 + rng() * 9.0,
        hue: rng() < 0.58 ? 0 : rng() < 0.90 ? 1 : 2,
        delay: 0.04 + rng() * 0.14,
      });
    }

    for (let i = 0; i < 30; i += 1) {
      const u = 0.14 + (i / 29) * 0.72 + (rng() - 0.5) * 0.025;
      drips.push({
        xFrac: Math.max(0.06, Math.min(0.94, u)),
        y0Frac: 0.28 + Math.sin(u * Math.PI) * 0.07 + (rng() - 0.5) * 0.06,
        maxLenFrac: 0.10 + rng() * 0.30,
        w: 4.5 + rng() * 11.0,
        speed: 0.08 + rng() * 0.16,
        delay: 0.14 + rng() * 0.55,
        hue: i % 3 === 0 ? 1 : 0,
        wobble: rng() * Math.PI * 2,
      });
    }
  }
  generateSplash();

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = host === document.body
      ? { width: window.innerWidth, height: window.innerHeight }
      : host.getBoundingClientRect();
    cssW = Math.max(300, Math.round(rect.width || window.innerWidth));
    cssH = Math.max(240, Math.round(rect.height || window.innerHeight));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  function start(t) {
    startTime = t;
    active = true;
  }

  function clear() {
    active = false;
    ctx.clearRect(0, 0, cssW, cssH);
  }

  function paintColors(hue, isPaper) {
    if (hue === 1) {
      return isPaper
        ? { hi: "#3aa2b8", mid: "#147285", lo: "#0b424d" }
        : { hi: "#78f3ff", mid: "#27c2dc", lo: "#0c5e73" };
    }
    if (hue === 2) {
      return isPaper
        ? { hi: "#474137", mid: "#24211b", lo: "#12100d" }
        : { hi: "#ffe6bd", mid: "#ff9b54", lo: "#b84418" };
    }
    return isPaper
      ? { hi: "#e05434", mid: "#c8331b", lo: "#7c190c" }
      : { hi: "#ff8c52", mid: "#f54c18", lo: "#8c1d06" };
  }

  function drawBlobPath(bx, by, rx, ry, blob, scale) {
    const steps = 48;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const th = (i / steps) * Math.PI * 2;
      let mod = 1.0;
      for (const lb of blob.lobes) {
        mod += Math.sin(lb.freq * th + lb.phase) * lb.amp;
      }
      const x = bx + Math.cos(th) * rx * mod * scale;
      const y = by + Math.sin(th) * ry * mod * scale;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawCursivePhrase(clipRightX, isPaper) {
    if (clipRightX <= 0) return;
    const isNarrow = cssW < 760;
    const targetW = cssW * (isNarrow ? 0.88 : 0.78);
    // Uniform scale based on wider line 2 ("welcome to my base of operations!") so letter weight matches!
    const pxScale = targetW / Math.max(0.01, lineMetrics[1].w);
    const maxLineH = Math.max(lineMetrics[0].h, lineMetrics[1].h) * pxScale;
    const clampedScale = Math.min(pxScale, (isNarrow ? 54 : 88) / Math.max(0.01, lineMetrics[0].h));
    const lineGap = Math.max(54, Math.min(108, maxLineH * 1.48));
    const centerY = cssH * bandYFrac;
    const lw = Math.max(2.0, Math.min(4.2, cssW / 380));

    function strokePass(color, width, offsetX, offsetY, glowBlur, glowCol) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, clipRightX, cssH);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (glowBlur > 0) {
        ctx.shadowColor = glowCol;
        ctx.shadowBlur = glowBlur;
      }
      lineMetrics.forEach((lm, idx) => {
        const yOff = centerY + (idx === 0 ? -lineGap * 0.52 : lineGap * 0.52);
        const sc = clampedScale;
        ctx.beginPath();
        for (const s of lm.segs) {
          if (!s.pen) continue;
          const x1 = cssW * 0.5 + (s.a.x - lm.cx) * sc + offsetX;
          const y1 = yOff - (s.a.y - lm.cy) * sc + offsetY;
          const x2 = cssW * 0.5 + (s.b.x - lm.cx) * sc + offsetX;
          const y2 = yOff - (s.b.y - lm.cy) * sc + offsetY;
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
      });
      ctx.restore();
    }

    // Exact signature dual-stroke handwritten cursive glow from hand-tracker.html!
    strokePass(
      isPaper ? "rgba(22,21,15,0.22)" : "rgba(255,106,43,0.52)",
      lw + 0.8,
      2.2,
      2.2,
      isPaper ? 0 : 10,
      "rgba(255,106,43,0.55)",
    );
    strokePass(
      isPaper ? "#c8331b" : "#7ff6ff",
      lw,
      0,
      0,
      isPaper ? 0 : 12,
      "rgba(127,246,255,0.58)",
    );
  }

  /**
   * Timeline (starts ONLY after both hands are materialized!):
   *   0.00..0.55s: Pause holding bucket calmly between both solid hands
   *   0.55..1.05s: Both hands swing bucket back (windup)
   *   1.00..1.55s: Both hands heave & tilt bucket forward at the glass wall (heave)
   *   1.22..1.54s: Flying paint sheet hurtles into the glass
   *   1.50..2.55s: Glossy coral/cyan paint splatters expand + drip viscously down glass
   *   2.55..3.75s: Clean horizontal squeegee wipe sweeps left->right, WIPING AWAY all excess
   *                paint splatters & drips, leaving ONLY the glowing cursive handwritten words!
   */
  function update(t, vibe = "space") {
    if (!active) {
      ctx.clearRect(0, 0, cssW, cssH);
      return { active: false, windup: 0, heave: 0, released: false, impact: 0, wiped: false };
    }
    const isPaper = vibe === "paper";
    const dt = Math.max(0, t - startTime);

    const windup = smoothstep(0.55, 0.98, dt) * (1 - smoothstep(0.98, 1.35, dt));
    const heave = smoothstep(0.95, 1.40, dt) * (1 - smoothstep(1.90, 2.70, dt));
    const flyP = dt >= 1.22 && dt <= 1.56 ? (dt - 1.22) / 0.34 : -1;
    const impact = smoothstep(1.48, 1.72, dt);

    const wipeRaw = Math.max(0, Math.min(1, (dt - 2.55) / 1.20));
    const wipeEased = wipeRaw < 0.5
      ? 2 * wipeRaw * wipeRaw
      : 1 - Math.pow(-2 * wipeRaw + 2, 2) / 2;
    const wipeX = wipeRaw <= 0 ? -40 : wipeEased * (cssW + 40);

    ctx.clearRect(0, 0, cssW, cssH);

    // 1) Flying paint arc rushing right into the glass wall
    if (flyP >= 0) {
      const fScale = 0.08 + Math.pow(flyP, 1.8) * 0.92;
      const fx = cssW * 0.5;
      const fy = cssH * (0.68 - Math.sin(flyP * Math.PI * 0.65) * 0.38);
      const rg = ctx.createRadialGradient(fx, fy, 4, fx, fy, cssW * 0.24 * fScale);
      rg.addColorStop(0, isPaper ? "rgba(200,51,27,0.88)" : "rgba(255,140,82,0.92)");
      rg.addColorStop(0.55, isPaper ? "rgba(20,114,133,0.58)" : "rgba(56,217,245,0.68)");
      rg.addColorStop(1, "rgba(255,90,31,0)");
      ctx.save();
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(fx, fy, cssW * 0.26 * fScale, cssH * 0.16 * fScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) Excess paint splatters & drips - clipped strictly to [wipeX .. cssW] so squeegee WIPES them away!
    if (impact > 0.001 && wipeX < cssW) {
      const dripClock = Math.max(0, dt - 1.54);
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, wipeX), 0, cssW - Math.max(0, wipeX), cssH);
      ctx.clip();

      drips.forEach((d) => {
        const lt = dripClock - d.delay;
        if (lt <= 0) return;
        const p = 1 - Math.exp(-lt * (1.4 + d.speed * 4.5));
        const len = p * d.maxLenFrac * cssH;
        const x = d.xFrac * cssW + Math.sin(lt * 1.4 + d.wobble) * 1.8;
        const y0 = d.y0Frac * cssH;
        const y1 = y0 + len;
        const cols = paintColors(d.hue, isPaper);
        const half = d.w * 0.5;
        const neck = half * (0.42 + 0.35 * (1 - p));
        const dg = ctx.createLinearGradient(x - half, y0, x + half, y1);
        dg.addColorStop(0, cols.mid);
        dg.addColorStop(0.75, cols.lo);
        dg.addColorStop(1, cols.mid);

        ctx.save();
        ctx.globalAlpha = 0.84;
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(x - half * 1.08, y0);
        ctx.quadraticCurveTo(x - neck, y0 + len * 0.55, x - half * 0.78, y1 - half * 0.6);
        ctx.arc(x, y1, half * 0.92, Math.PI * 0.95, Math.PI * 0.05, true);
        ctx.quadraticCurveTo(x + neck, y0 + len * 0.55, x + half * 1.08, y0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.42)";
        ctx.beginPath();
        ctx.ellipse(x - half * 0.25, y1 - half * 0.15, half * 0.22, half * 0.34, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      blobs.forEach((b) => {
        const bp = smoothstep(b.delay, b.delay + 0.22, Math.max(0, dt - 1.48));
        if (bp <= 0.01) return;
        const scale = 0.28 + (1 - Math.pow(1 - bp, 3)) * 0.72;
        const bx = b.cx * cssW;
        const by = b.cy * cssH;
        const rx = b.rx * cssW;
        const ry = b.ry * cssH;
        const cols = paintColors(b.hue, isPaper);
        const bg = ctx.createRadialGradient(bx - rx * 0.25, by - ry * 0.3, 6, bx, by, Math.max(rx, ry) * 1.25);
        bg.addColorStop(0, cols.hi);
        bg.addColorStop(0.58, cols.mid);
        bg.addColorStop(1, cols.lo);

        ctx.save();
        ctx.globalAlpha = bp * (isPaper ? 0.68 : 0.68);
        ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
        ctx.shadowBlur = 16;
        ctx.fillStyle = bg;

        b.arms.forEach((arm) => {
          const ax = bx + Math.cos(arm.ang) * rx * arm.len * scale;
          const ay = by + Math.sin(arm.ang) * ry * arm.len * scale;
          const mx = (bx + ax) * 0.5;
          const my = (by + ay) * 0.5;
          const px = -Math.sin(arm.ang) * Math.min(rx, ry) * arm.w * scale;
          const py = Math.cos(arm.ang) * Math.min(rx, ry) * arm.w * scale;
          const tipR = Math.max(3, Math.min(rx, ry) * arm.w * 0.68 * scale);
          ctx.beginPath();
          ctx.moveTo(bx + px * 1.4, by + py * 1.4);
          ctx.quadraticCurveTo(mx + px * 0.25, my + py * 0.25, ax + px * 0.5, ay + py * 0.5);
          ctx.arc(ax, ay, tipR, arm.ang + Math.PI * 0.5, arm.ang - Math.PI * 0.5, true);
          ctx.quadraticCurveTo(mx - px * 0.25, my - py * 0.25, bx - px * 1.4, by - py * 1.4);
          ctx.closePath();
          ctx.fill();
        });

        drawBlobPath(bx, by, rx, ry, b, scale);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.globalAlpha = bp * 0.26;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(bx - rx * 0.26, by - ry * 0.28, rx * 0.34 * scale, ry * 0.16 * scale, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      droplets.forEach((dr) => {
        const dp = smoothstep(dr.delay, dr.delay + 0.18, Math.max(0, dt - 1.50));
        if (dp <= 0.01) return;
        const cols = paintColors(dr.hue, isPaper);
        ctx.save();
        ctx.globalAlpha = dp * 0.84;
        ctx.fillStyle = cols.mid;
        ctx.beginPath();
        ctx.arc(dr.cx * cssW, dr.cy * cssH, dr.r * dp, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.arc(dr.cx * cssW - dr.r * 0.28, dr.cy * cssH - dr.r * 0.28, Math.max(1, dr.r * 0.26 * dp), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }

    // 3) ONLY the glowing handwritten cursive words STAY behind the wipe!
    if (wipeRaw > 0) {
      drawCursivePhrase(wipeX, isPaper);
    }

    // 4) Sleek translucent squeegee bar gliding right across the glass edge during wipe
    if (wipeRaw > 0 && wipeRaw < 0.995) {
      ctx.save();
      const wg = ctx.createLinearGradient(wipeX - 18, 0, wipeX + 6, 0);
      wg.addColorStop(0, "rgba(127,246,255,0)");
      wg.addColorStop(0.7, isPaper ? "rgba(200,51,27,0.45)" : "rgba(127,246,255,0.55)");
      wg.addColorStop(1, "rgba(255,255,255,0.92)");
      ctx.fillStyle = wg;
      ctx.fillRect(wipeX - 18, 0, 24, cssH);
      ctx.restore();
    }

    return {
      active: true,
      windup,
      heave,
      released: dt >= 1.24,
      impact,
      wiped: wipeRaw >= 1.0,
    };
  }

  function dispose() {
    window.removeEventListener("resize", resize);
    canvas.remove();
  }

  return { start, clear, update, dispose, canvas };
}
