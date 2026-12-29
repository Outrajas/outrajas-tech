/**
 * outrajas.tech | Two-Hand 3D Particle Paint Bucket + Viscous Glass-Wall Splash Overlay
 *
 * Used strictly on Homepage Act 04:
 *   1) 3D wireframe + particle paint bucket held between two mirrored MANO hands
 *   2) Hands swing back together, then hurl/tilt the bucket at the camera (transparent glass wall)
 *   3) Flying paint sheet rockets forward -> slams onto the glass wall as organic multi-lobe
 *      coral & cyan glossy splatters with viscous gravity drips running down the screen
 *   4) Crisp, clean editorial text fades in once the paint sticks to the glass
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
 * Builds a sleek 3D wireframe + particle paint bucket filled with glowing coral/cyan paint.
 */
export function buildParticleBucket(THREE) {
  const group = new THREE.Group();
  const rng = mulberry32(771234);

  // Tapered open cylinder body
  const bodyGeo = new THREE.CylinderGeometry(0.46, 0.36, 0.72, 22, 5, true);
  const bodyMat = new THREE.MeshBasicMaterial({
    color: 0xd9d2c4,
    wireframe: true,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  // Thick metal rim ring + bottom ring
  const rimGeo = new THREE.TorusGeometry(0.46, 0.022, 8, 28);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.translate(0, 0.36, 0);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xeee6d5, transparent: true, opacity: 0 });
  group.add(new THREE.Mesh(rimGeo, rimMat));

  // Bail handle arching upward
  const bailGeo = new THREE.TorusGeometry(0.47, 0.015, 6, 22, Math.PI);
  bailGeo.translate(0, 0.36, 0);
  const bailMat = new THREE.MeshBasicMaterial({ color: 0xbcb4a4, transparent: true, opacity: 0 });
  const bail = new THREE.Mesh(bailGeo, bailMat);
  bail.rotation.x = 0.55;
  group.add(bail);

  // Glowing liquid paint pool inside the top of the bucket
  const poolGeo = new THREE.CircleGeometry(0.43, 24);
  poolGeo.rotateX(-Math.PI / 2);
  poolGeo.translate(0, 0.24, 0);
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xff5a1f,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  group.add(pool);

  // Particles covering bucket shell + shimmering liquid top
  const N = 620;
  const pos = new Float32Array(N * 3);
  const mix = new Float32Array(N);
  const size = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    const a = rng() * Math.PI * 2;
    if (i < 420) {
      // Bucket wall
      const h = (rng() - 0.5) * 0.72;
      const frac = (h + 0.36) / 0.72;
      const r = 0.36 + frac * 0.10 + (rng() - 0.5) * 0.015;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = Math.sin(a) * r;
      mix[i] = 0.85;
      size[i] = 1.6 + rng() * 1.4;
    } else {
      // Paint surface inside bucket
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
 * Full-screen glossy viscous paint splash + gravity drips + clean phrase reveal on the glass wall.
 */
export function createGlassPaintOverlay({
  parent,
  phrase = "hello im ojas welcome to my base of operations!",
  bandYFrac = 0.34,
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

  let cssW = 1, cssH = 1, dpr = 1;
  let active = false;
  let startTime = 0;

  // Normalized organic splatter blobs (multi-lobe Fourier contours + radial tendrils + beads)
  const blobs = [];
  const droplets = [];
  const drips = [];

  function generateSplash() {
    blobs.length = 0;
    droplets.length = 0;
    drips.length = 0;

    // 7 main overlapping viscous paint blobs forming a dramatic wide splash across the upper-center glass
    const seeds = [
      { cx: 0.50, cy: 0.33, rx: 0.24, ry: 0.14, hue: 0, delay: 0.00 },
      { cx: 0.32, cy: 0.30, rx: 0.16, ry: 0.11, hue: 1, delay: 0.04 },
      { cx: 0.68, cy: 0.32, rx: 0.17, ry: 0.11, hue: 0, delay: 0.05 },
      { cx: 0.18, cy: 0.36, rx: 0.11, ry: 0.08, hue: 0, delay: 0.09 },
      { cx: 0.82, cy: 0.35, rx: 0.11, ry: 0.09, hue: 1, delay: 0.08 },
      { cx: 0.44, cy: 0.43, rx: 0.12, ry: 0.08, hue: 1, delay: 0.07 },
      { cx: 0.59, cy: 0.24, rx: 0.11, ry: 0.08, hue: 0, delay: 0.06 },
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

    // Satellite airborne splatter beads thrown around the rim
    for (let i = 0; i < 64; i += 1) {
      const ang = rng() * Math.PI * 2;
      const dist = 0.18 + rng() * 0.34;
      droplets.push({
        cx: 0.50 + Math.cos(ang) * dist * 1.35,
        cy: 0.34 + Math.sin(ang) * dist * 0.62,
        r: 2.5 + rng() * 9.5,
        hue: rng() < 0.58 ? 0 : rng() < 0.90 ? 1 : 2,
        delay: 0.04 + rng() * 0.14,
      });
    }

    // 32 viscous gravity drips sliding slowly down the transparent glass from lower splatter edges
    for (let i = 0; i < 32; i += 1) {
      const u = 0.14 + (i / 31) * 0.72 + (rng() - 0.5) * 0.025;
      drips.push({
        xFrac: Math.max(0.06, Math.min(0.94, u)),
        y0Frac: 0.31 + Math.sin(u * Math.PI) * 0.08 + (rng() - 0.5) * 0.07,
        maxLenFrac: 0.10 + rng() * 0.34,
        w: 4.5 + rng() * 11.5,
        speed: 0.065 + rng() * 0.14,
        delay: 0.18 + rng() * 0.75,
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

  /**
   * Returns { active, windup, heave, released, impact }.
   */
  function update(t, vibe = "space") {
    if (!active) {
      ctx.clearRect(0, 0, cssW, cssH);
      return { active: false, windup: 0, heave: 0, released: false, impact: 0 };
    }
    const isPaper = vibe === "paper";
    const dt = Math.max(0, t - startTime);

    // Phase timeline:
    //   0.00..0.55s: both hands draw the bucket back (windup)
    //   0.45..1.05s: both hands heave/tilt bucket right toward the glass wall (heave)
    //   0.72..1.02s: flying paint sheet hurtles toward the screen
    //   0.98s+:      SLAM onto transparent glass wall, organic splats expand + viscous drips run down
    //   2.10..3.10s: crisp headline text fades in cleanly over the stuck paint
    const windup = smoothstep(0.0, 0.45, dt) * (1 - smoothstep(0.45, 0.85, dt));
    const heave = smoothstep(0.42, 0.88, dt) * (1 - smoothstep(1.35, 2.25, dt));
    const impact = smoothstep(0.95, 1.18, dt);
    const flyP = dt >= 0.68 && dt <= 1.04 ? (dt - 0.68) / 0.36 : -1;

    ctx.clearRect(0, 0, cssW, cssH);

    // 1) Flying paint arc rushing right into the camera/glass wall
    if (flyP >= 0) {
      const fScale = 0.08 + Math.pow(flyP, 1.8) * 0.92;
      const fx = cssW * 0.5;
      const fy = cssH * (0.68 - Math.sin(flyP * Math.PI * 0.65) * 0.34);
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

    // 2) Thick glossy paint splatters + viscous gravity drips stuck to the glass wall!
    if (impact > 0.001) {
      const dripClock = Math.max(0, dt - 1.02);

      // Draw drips first behind rim highlights so they flow seamlessly out of the blobs
      drips.forEach((d) => {
        const lt = dripClock - d.delay;
        if (lt <= 0) return;
        const p = 1 - Math.exp(-lt * (1.2 + d.speed * 4.5));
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
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(x - half * 1.08, y0);
        ctx.quadraticCurveTo(x - neck, y0 + len * 0.55, x - half * 0.78, y1 - half * 0.6);
        ctx.arc(x, y1, half * 0.92, Math.PI * 0.95, Math.PI * 0.05, true);
        ctx.quadraticCurveTo(x + neck, y0 + len * 0.55, x + half * 1.08, y0);
        ctx.closePath();
        ctx.fill();

        // Glossy wet specular bead on the falling drop tip
        ctx.fillStyle = "rgba(255,255,255,0.42)";
        ctx.beginPath();
        ctx.ellipse(x - half * 0.25, y1 - half * 0.15, half * 0.22, half * 0.34, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Main overlapping viscous blobs + tendrils
      blobs.forEach((b) => {
        const bp = smoothstep(b.delay, b.delay + 0.24, Math.max(0, dt - 0.95));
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
        ctx.globalAlpha = bp * (isPaper ? 0.68 : 0.66);
        // Subtle thick shadow behind glass paint so it floats above the dark cosmos
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = bg;

        // Smooth curved viscous splatter arms radiating from the blob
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

        // Glossy wet-paint specular highlight along top-left rim
        ctx.shadowBlur = 0;
        ctx.globalAlpha = bp * 0.26;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(bx - rx * 0.26, by - ry * 0.28, rx * 0.34 * scale, ry * 0.16 * scale, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Satellite droplets stuck across the glass
      droplets.forEach((dr) => {
        const dp = smoothstep(dr.delay, dr.delay + 0.18, Math.max(0, dt - 0.96));
        if (dp <= 0.01) return;
        const cols = paintColors(dr.hue, isPaper);
        ctx.save();
        ctx.globalAlpha = dp * 0.85;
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
    }

    // 3) Crisp clean site typography fading in AFTER the paint sticks to the glass!
    const textVis = smoothstep(1.85, 2.75, dt);
    if (textVis > 0.01) {
      const isNarrow = cssW < 760;
      const lines = isNarrow
        ? ["hello im ojas", "welcome to my base of operations!"]
        : [phrase];
      let lo = 18, hi = isNarrow ? 44 : 74, best = lo;
      const targetW = cssW * (isNarrow ? 0.88 : 0.84);
      for (let k = 0; k < 12; k += 1) {
        const mid = (lo + hi) * 0.5;
        ctx.font = `italic 500 ${mid.toFixed(1)}px "Cormorant Garamond", Georgia, serif`;
        const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
        if (w <= targetW) { best = mid; lo = mid; } else { hi = mid; }
      }
      ctx.save();
      ctx.globalAlpha = textVis;
      ctx.font = `italic 500 ${best.toFixed(1)}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cy = cssH * bandYFrac;
      const lh = best * 1.16;

      // Soft dark legibility backing so crisp white text reads effortlessly over bright coral/cyan paint
      ctx.shadowColor = isPaper ? "rgba(236, 234, 226, 0.92)" : "rgba(4, 5, 8, 0.94)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = isPaper ? "#16150f" : "#f7f4ec";
      lines.forEach((line, i) => {
        const y = cy + (i - (lines.length - 1) * 0.5) * lh;
        ctx.fillText(line, cssW * 0.5, y);
        // Second crisp pass for punchy contrast
        ctx.shadowBlur = 8;
        ctx.fillText(line, cssW * 0.5, y);
      });
      ctx.restore();
    }

    return {
      active: true,
      windup,
      heave,
      released: dt >= 0.72,
      impact,
    };
  }

  function dispose() {
    window.removeEventListener("resize", resize);
    canvas.remove();
  }

  return { start, clear, update, dispose, canvas };
}
