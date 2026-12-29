/**
 * outrajas.tech | 3D Particle Paintbrush + Full-Width Horizontal Paint-Stick Mask
 *
 * Shared cinematic sweep used on Homepage (Act 04) & Hand Tracker (default on load):
 *   1) A sleek 3D particle/wireframe paintbrush formulates right inside the MANO hand
 *   2) Hand sweeps the brush horizontally across the ENTIRE viewport width (left -> right)
 *   3) A luminous wet bristle ribbon flashes across empty space and immediately evaporates
 *   4) Rich coral -> warm-cream -> cyan paint PERMANENTLY STICKS only inside the massive
 *      horizontal typography spanning ~86% of the viewport width!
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

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds a sleek 3D particle + subtle wireframe paintbrush held in the hand grip.
 * Returns { group, setOpacity(o, vibe), dispose() }.
 */
export function buildParticleBrush(THREE) {
  const group = new THREE.Group();
  const rng = mulberry32(884422);

  // Brush axis along +Y in local space (tip at top y = +1.32, handle butt at y = -0.82)
  const handleGeo = new THREE.CylinderGeometry(0.032, 0.056, 1.56, 10, 8);
  handleGeo.translate(0, -0.06, 0);
  const handleMat = new THREE.MeshBasicMaterial({
    color: 0x202532,
    transparent: true,
    opacity: 0,
    wireframe: true,
  });
  const handle = new THREE.Mesh(handleGeo, handleMat);
  group.add(handle);

  const ferruleGeo = new THREE.CylinderGeometry(0.066, 0.056, 0.24, 14, 1);
  ferruleGeo.translate(0, 0.80, 0);
  const ferruleMat = new THREE.MeshBasicMaterial({
    color: 0xeee6d5,
    transparent: true,
    opacity: 0,
  });
  const ferrule = new THREE.Mesh(ferruleGeo, ferruleMat);
  group.add(ferrule);

  const bristleGeo = new THREE.CylinderGeometry(0.115, 0.066, 0.42, 14, 4, true);
  bristleGeo.translate(0, 1.12, 0);
  const bristleMat = new THREE.MeshBasicMaterial({
    color: 0xff6a2b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const bristles = new THREE.Mesh(bristleGeo, bristleMat);
  group.add(bristles);

  // Particle shell covering handle + ferrule + paint-loaded bristle tip
  const N = 460;
  const pos = new Float32Array(N * 3);
  const mix = new Float32Array(N);
  const size = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    const u = rng();
    const ang = rng() * Math.PI * 2;
    let y, r, m;
    if (u < 0.48) {
      // Handle
      y = -0.82 + rng() * 1.52;
      const frac = (y + 0.82) / 1.52;
      r = (0.032 + frac * 0.025) * (0.85 + rng() * 0.3);
      m = 0.22;
    } else if (u < 0.62) {
      // Ferrule
      y = 0.68 + rng() * 0.24;
      r = 0.064 * (0.9 + rng() * 0.2);
      m = 0.92;
    } else {
      // Thick fanned paint-soaked bristles
      const bf = rng();
      y = 0.90 + bf * 0.46;
      r = (0.062 + bf * 0.072) * (0.35 + rng() * 0.72);
      m = bf > 0.55 ? 0.62 : 0.05;
    }
    pos[i * 3] = Math.cos(ang) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(ang) * r * 0.45;
    mix[i] = m;
    size[i] = u >= 0.62 ? 2.6 + rng() * 2.4 : 1.7 + rng() * 1.4;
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
      uC1: { value: new THREE.Color("#ff6a2b") },
      uC2: { value: new THREE.Color("#68f0ff") },
      uC3: { value: new THREE.Color("#fff0d4") },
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
        gl_PointSize = clamp(aSize * uDpr * (5.6 / max(1.2, -mv.z)), 1.4, 14.0);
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
        float s = pow(smoothstep(0.5, 0.04, d), 1.3);
        vec3 col = vMix < 0.45
          ? mix(uC1, uC2, vMix / 0.45)
          : mix(uC2, uC3, (vMix - 0.45) / 0.55);
        gl_FragColor = vec4(col, s * uAlpha);
      }
    `,
  });
  const pts = new THREE.Points(pGeo, pMat);
  group.add(pts);

  function setOpacity(alpha, vibe = "space") {
    const isPaper = vibe === "paper";
    const a = Math.max(0, Math.min(1, alpha));
    handleMat.color.set(isPaper ? "#2c2a24" : "#3a4559");
    handleMat.opacity = a * (isPaper ? 0.45 : 0.32);
    ferruleMat.color.set(isPaper ? "#6a645a" : "#e8dfcc");
    ferruleMat.opacity = a * 0.72;
    bristleMat.color.set(isPaper ? "#c8331b" : "#ff6a2b");
    bristleMat.opacity = a * 0.36;
    pMat.uniforms.uC1.value.set(isPaper ? "#c8331b" : "#ff6a2b");
    pMat.uniforms.uC2.value.set(isPaper ? "#147285" : "#68f0ff");
    pMat.uniforms.uC3.value.set(isPaper ? "#222019" : "#fff0d4");
    pMat.uniforms.uAlpha.value = a * (isPaper ? 0.85 : 0.96);
    pMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;
    group.visible = a > 0.01;
  }

  function dispose() {
    handleGeo.dispose(); handleMat.dispose();
    ferruleGeo.dispose(); ferruleMat.dispose();
    bristleGeo.dispose(); bristleMat.dispose();
    pGeo.dispose(); pMat.dispose();
  }

  return { group, setOpacity, dispose };
}

/**
 * Creates a crisp full-width 2D mask overlay canvas where a horizontal wet brushstroke
 * sweeps across the entire viewport and paint ONLY STICKS permanently on the words.
 */
export function createPaintMaskOverlay({
  parent,
  phrase = "hello im ojas welcome to my base of operations!",
  bandYFrac = 0.25,
  position = "fixed",
  zIndex = 3,
} = {}) {
  const host = parent || document.body;
  const canvas = document.createElement("canvas");
  canvas.className = "brush-mask-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.position = position;
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = String(zIndex);
  host.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");
  const paintCanvas = document.createElement("canvas");
  const paintCtx = paintCanvas.getContext("2d");
  const tempCanvas = document.createElement("canvas");
  const tempCtx = tempCanvas.getContext("2d");

  let cssW = 1, cssH = 1, dpr = 1;
  let lastVibe = "";
  let bandY = 0;
  let bandH = 120;
  let textStartX = 0;
  let textEndX = 1;
  let active = false;
  let startTime = 0;
  let sweepDur = 2.8;
  let holdDur = 0; // 0 = keep stuck permanently
  let fadeDur = 1.1;

  // Deterministic bristle profile
  const rng = mulberry32(314159);
  const bristles = Array.from({ length: 28 }, (_, i) => ({
    off: ((i / 27) - 0.5) * 2.0,
    amp: 1.5 + rng() * 3.8,
    freq: 0.008 + rng() * 0.012,
    phase: rng() * Math.PI * 2,
    thick: 2.8 + rng() * 5.2,
    hue: i % 5 === 0 ? 1 : (i % 3 === 0 ? 2 : 0),
  }));
  const flecks = Array.from({ length: 180 }, () => ({
    fx: rng(),
    fy: (rng() - 0.5) * 1.45,
    r: 0.9 + rng() * 2.4,
    hue: rng() < 0.48 ? 0 : rng() < 0.85 ? 1 : 2,
  }));

  function rebuildLayers(vibe) {
    lastVibe = vibe;
    const isPaper = vibe === "paper";
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = host === document.body
      ? { width: window.innerWidth, height: window.innerHeight }
      : host.getBoundingClientRect();
    cssW = Math.max(300, Math.round(rect.width || window.innerWidth));
    cssH = Math.max(240, Math.round(rect.height || window.innerHeight));

    [canvas, maskCanvas, paintCanvas, tempCanvas].forEach((c) => {
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
    });
    [ctx, maskCtx, paintCtx, tempCtx].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0));

    bandY = Math.round(cssH * bandYFrac);
    const isNarrow = cssW < 760;
    const targetW = cssW * (isNarrow ? 0.90 : 0.88);
    const lines = isNarrow
      ? ["hello im ojas", "welcome to my base of operations!"]
      : [phrase];

    // Binary-search largest Cormorant Garamond italic size that spans ~88% width horizontally
    let lo = 18, hi = isNarrow ? 54 : 112, best = lo;
    maskCtx.textAlign = "center";
    maskCtx.textBaseline = "middle";
    for (let k = 0; k < 14; k += 1) {
      const mid = (lo + hi) * 0.5;
      maskCtx.font = `italic 600 ${mid.toFixed(1)}px "Cormorant Garamond", Georgia, serif`;
      const maxW = Math.max(...lines.map((l) => maskCtx.measureText(l).width));
      if (maxW <= targetW) { best = mid; lo = mid; } else { hi = mid; }
    }

    maskCtx.clearRect(0, 0, cssW, cssH);
    maskCtx.font = `italic 600 ${best.toFixed(1)}px "Cormorant Garamond", Georgia, serif`;
    maskCtx.fillStyle = "#ffffff";
    const lineH = best * 1.12;
    const maxMeasured = Math.max(...lines.map((l) => maskCtx.measureText(l).width));
    textStartX = Math.max(12, (cssW - maxMeasured) * 0.5 - 24);
    textEndX = Math.min(cssW - 12, (cssW + maxMeasured) * 0.5 + 24);
    bandH = Math.max(84, lines.length * lineH * 1.38);

    lines.forEach((line, i) => {
      const y = bandY + (i - (lines.length - 1) * 0.5) * lineH;
      maskCtx.fillText(line, cssW * 0.5, y);
    });

    // Build rich full-width horizontal painted texture (coral -> warm cream -> cyan bristle streaks!)
    paintCtx.clearRect(0, 0, cssW, cssH);
    const grad = paintCtx.createLinearGradient(textStartX, 0, textEndX, 0);
    if (isPaper) {
      grad.addColorStop(0.0, "#b82d17");
      grad.addColorStop(0.45, "#23211b");
      grad.addColorStop(0.75, "#0d6578");
      grad.addColorStop(1.0, "#c8331b");
    } else {
      grad.addColorStop(0.0, "#ff6a2b");
      grad.addColorStop(0.32, "#ffd9a8");
      grad.addColorStop(0.68, "#63efff");
      grad.addColorStop(1.0, "#ff6a2b");
    }
    paintCtx.fillStyle = grad;
    paintCtx.fillRect(0, bandY - bandH * 0.72, cssW, bandH * 1.44);

    // Subtle organic horizontal bristle striations inside the paint texture
    const pal = isPaper
      ? ["rgba(200,51,27,0.55)", "rgba(22,21,15,0.45)", "rgba(18,114,133,0.45)"]
      : ["rgba(255,106,43,0.65)", "rgba(104,240,255,0.65)", "rgba(255,244,224,0.72)"];
    bristles.forEach((b) => {
      paintCtx.strokeStyle = pal[b.hue];
      paintCtx.lineWidth = b.thick;
      paintCtx.lineCap = "round";
      paintCtx.beginPath();
      for (let x = 0; x <= cssW; x += 24) {
        const y = bandY + b.off * bandH * 0.56 + Math.sin(x * b.freq + b.phase) * b.amp;
        if (x === 0) paintCtx.moveTo(x, y); else paintCtx.lineTo(x, y);
      }
      paintCtx.stroke();
    });
  }

  function start(t, { duration = 2.75, hold = 0, fade = 1.1 } = {}) {
    startTime = t;
    sweepDur = duration;
    holdDur = hold;
    fadeDur = fade;
    active = true;
  }

  function clear() {
    active = false;
    ctx.clearRect(0, 0, cssW, cssH);
  }

  function resize() {
    rebuildLayers(lastVibe || document.documentElement.getAttribute("data-vibe") || "space");
  }
  window.addEventListener("resize", resize);

  /**
   * Draws frame at time `t`. Returns normalized `{ active, sweeping, sweepFrac, brushNormX, brushNormY, exitAlpha }`.
   */
  function update(t, vibe = "space") {
    if (vibe !== lastVibe || cssW <= 1) rebuildLayers(vibe);
    if (!active) {
      ctx.clearRect(0, 0, cssW, cssH);
      return { active: false, sweeping: false, sweepFrac: 0, brushNormX: 0, brushNormY: bandYFrac, exitAlpha: 0 };
    }

    const dt = Math.max(0, t - startTime);
    const keepForever = holdDur <= 0;
    const holdEnd = sweepDur + holdDur;
    const totalEnd = holdEnd + fadeDur;

    if (!keepForever && dt > totalEnd) {
      clear();
      return { active: false, sweeping: false, sweepFrac: 1, brushNormX: 1, brushNormY: bandYFrac, exitAlpha: 0 };
    }

    const exitAlpha = keepForever || dt <= holdEnd
      ? 1.0
      : Math.max(0, 1 - (dt - holdEnd) / fadeDur);

    const rawSweep = Math.max(0, Math.min(1, dt / sweepDur));
    // Smooth eased horizontal brush sweep across FULL viewport width (-4% -> 104%)
    const eased = rawSweep < 0.5
      ? 2 * rawSweep * rawSweep
      : 1 - Math.pow(-2 * rawSweep + 2, 2) / 2;
    const brushX = -cssW * 0.04 + eased * (cssW * 1.08);
    const isPaper = vibe === "paper";

    ctx.clearRect(0, 0, cssW, cssH);

    // 1) PERMANENT STUCK PAINT - masked strictly to [0 .. brushX] intersected with the words!
    if (brushX > 0) {
      tempCtx.clearRect(0, 0, cssW, cssH);
      tempCtx.save();
      tempCtx.beginPath();
      tempCtx.rect(0, 0, Math.min(cssW, brushX), cssH);
      tempCtx.clip();
      tempCtx.globalCompositeOperation = "source-over";
      tempCtx.drawImage(maskCanvas, 0, 0, cssW, cssH);
      tempCtx.globalCompositeOperation = "source-in";
      tempCtx.drawImage(paintCanvas, 0, 0, cssW, cssH);
      tempCtx.restore();

      ctx.save();
      ctx.globalAlpha = exitAlpha;
      // Soft ambient glow behind the stuck paint so letters pop crisply over dark space
      if (!isPaper) {
        ctx.shadowColor = "rgba(104, 240, 255, 0.35)";
        ctx.shadowBlur = 14;
      }
      ctx.drawImage(tempCanvas, 0, 0, cssW, cssH);
      ctx.restore();
    }

    // 2) TRANSIENT WET BRUSH RIBBON across empty space - flashes brightly behind the brush, then evaporates!
    const trailFade = dt <= sweepDur ? 1.0 : Math.max(0, 1 - (dt - sweepDur) / 0.65);
    if (trailFade > 0.01 && rawSweep > 0.005) {
      const ribbonLen = Math.min(cssW * 0.44, Math.max(180, brushX));
      const x0 = brushX - ribbonLen;
      ctx.save();
      ctx.globalAlpha = trailFade * exitAlpha * (isPaper ? 0.45 : 0.62);
      const rg = ctx.createLinearGradient(x0, 0, brushX, 0);
      rg.addColorStop(0.0, "rgba(255,106,43,0)");
      rg.addColorStop(0.55, isPaper ? "rgba(200,51,27,0.34)" : "rgba(255,106,43,0.38)");
      rg.addColorStop(0.88, isPaper ? "rgba(20,114,133,0.52)" : "rgba(104,240,255,0.62)");
      rg.addColorStop(1.0, isPaper ? "rgba(200,51,27,0.75)" : "rgba(255,244,224,0.92)");
      ctx.strokeStyle = rg;
      ctx.lineCap = "round";

      for (let i = 0; i < bristles.length; i += 2) {
        const b = bristles[i];
        ctx.lineWidth = b.thick * 1.45;
        ctx.beginPath();
        for (let x = Math.max(-20, x0); x <= Math.min(cssW + 20, brushX); x += 22) {
          const y = bandY + b.off * bandH * 0.56 + Math.sin(x * b.freq + b.phase + t * 0.8) * (b.amp * 1.2);
          if (x <= Math.max(-20, x0) + 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Flecks popping briefly around the wet moving edge before disappearing off empty background
      const fleckCols = isPaper ? ["#c8331b", "#147285", "#222019"] : ["#ff6a2b", "#68f0ff", "#fff0d4"];
      flecks.forEach((f) => {
        const fx = f.fx * cssW;
        const dist = brushX - fx;
        if (dist < -10 || dist > ribbonLen * 0.82) return;
        const fa = (1 - Math.max(0, dist) / (ribbonLen * 0.82)) * trailFade * exitAlpha;
        ctx.globalAlpha = fa * 0.72;
        ctx.fillStyle = fleckCols[f.hue];
        ctx.beginPath();
        ctx.arc(fx, bandY + f.fy * bandH * 0.62, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    return {
      active: true,
      sweeping: dt <= sweepDur + 0.35,
      sweepFrac: eased,
      brushNormX: Math.max(0, Math.min(1, brushX / cssW)),
      brushNormY: bandYFrac,
      exitAlpha,
    };
  }

  function dispose() {
    window.removeEventListener("resize", resize);
    canvas.remove();
  }

  // Trigger font-loaded re-measure once Cormorant Garamond finishes loading
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (canvas.isConnected) rebuildLayers(lastVibe || document.documentElement.getAttribute("data-vibe") || "space");
    });
  }

  return { start, clear, update, dispose, canvas };
}
