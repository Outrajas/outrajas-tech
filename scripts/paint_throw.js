/**
 * outrajas.tech | Shared Paint-Throw Particle-to-Text Engine
 *
 * Replaces frantic fingertip tracing with a calm, dramatic paint-fling:
 *   1) Hand winds back slightly and sweeps open in a smooth throw gesture
 *   2) Luminous coral / cyan / warm-cream paint droplets burst outward from the palm
 *   3) Droplets decelerate on ballistic arcs and coalesce into the exact cursive strokes
 *   4) Crisp glowing lettering fades in beneath the landed paint as the hand settles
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

export function createPaintThrowSystem(THREE, { maxDrops = 1600, maxSegs = 6000, seed = 20261230 } = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(seed);

  // Paint droplet buffer
  const dPos = new Float32Array(maxDrops * 3);
  const dColMix = new Float32Array(maxDrops);
  const dSize = new Float32Array(maxDrops);
  const dSeed = new Float32Array(maxDrops);

  // Per-drop motion state
  const originX = new Float32Array(maxDrops);
  const originY = new Float32Array(maxDrops);
  const originZ = new Float32Array(maxDrops);
  const burstX = new Float32Array(maxDrops);
  const burstY = new Float32Array(maxDrops);
  const burstZ = new Float32Array(maxDrops);
  const targetX = new Float32Array(maxDrops);
  const targetY = new Float32Array(maxDrops);
  const targetZ = new Float32Array(maxDrops);
  const dropDelay = new Float32Array(maxDrops);
  const isSplatter = new Uint8Array(maxDrops);

  for (let i = 0; i < maxDrops; i += 1) {
    dColMix[i] = i % 7 === 0 ? 0.92 : (i % 3 === 0 ? 0.52 : rng() * 0.4);
    dSize[i] = 2.4 + rng() * 3.8;
    dSeed[i] = rng() * Math.PI * 2;
  }

  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute("aMix", new THREE.BufferAttribute(dColMix, 1));
  dGeo.setAttribute("aSize", new THREE.BufferAttribute(dSize, 1));
  dGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1));
  dGeo.setDrawRange(0, 0);

  const dMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uC1: { value: new THREE.Color("#ff6a2b") },
      uC2: { value: new THREE.Color("#68f0ff") },
      uC3: { value: new THREE.Color("#fff2d6") },
      uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aMix;
      attribute float aSize;
      attribute float aSeed;
      uniform float uDpr;
      uniform float uTime;
      varying float vMix;
      varying float vTw;
      void main() {
        vMix = aMix;
        vTw = 0.85 + 0.15 * sin(uTime * 3.2 + aSeed * 5.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uDpr * (6.2 / max(1.2, -mv.z)), 1.8, 16.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform vec3 uC3;
      uniform float uAlpha;
      varying float vMix;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float soft = pow(smoothstep(0.5, 0.04, d), 1.45);
        vec3 col = vMix < 0.45
          ? mix(uC1, uC2, vMix / 0.45)
          : mix(uC2, uC3, (vMix - 0.45) / 0.55);
        gl_FragColor = vec4(col, soft * uAlpha * vTw);
      }
    `,
  });
  const drops = new THREE.Points(dGeo, dMat);
  group.add(drops);

  // Underlying painted stroke lines (bloom in cleanly right as droplets land!)
  const lArr = new Float32Array(maxSegs * 6);
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute("position", new THREE.BufferAttribute(lArr, 3));
  lGeo.setDrawRange(0, 0);
  const lMat = new THREE.LineBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0 });
  const lLine = new THREE.LineSegments(lGeo, lMat);
  group.add(lLine);

  const lGlowMat = new THREE.LineBasicMaterial({ color: 0xff6a2b, transparent: true, opacity: 0 });
  const lGlow = new THREE.LineSegments(lGeo, lGlowMat);
  lGlow.position.set(0.014, -0.014, -0.012);
  group.add(lGlow);

  let active = false;
  let startTime = 0;
  let activeDrops = 0;
  let flyDur = 2.6;
  let holdDur = 8.0;
  let fadeDur = 1.6;
  let infiniteHold = false;

  function trigger(t, segs, {
    cx = 0,
    cy = 0,
    cz = 0.85,
    scale = 1.0,
    origin = [-0.6, -0.5, 0.4],
    duration = 2.5,
    hold = 8.0,
    fade = 1.6,
    keepVisible = false,
  } = {}) {
    const penSegs = [];
    let vPtr = 0;
    const la = lGeo.getAttribute("position");
    for (let i = 0; i < segs.length && vPtr + 1 < maxSegs * 2; i += 1) {
      const s = segs[i];
      if (!s.pen) continue;
      penSegs.push(s);
      la.setXYZ(vPtr, cx + s.a.x * scale, cy + s.a.y * scale, cz);
      la.setXYZ(vPtr + 1, cx + s.b.x * scale, cy + s.b.y * scale, cz);
      vPtr += 2;
    }
    la.needsUpdate = true;
    lGeo.setDrawRange(0, vPtr);

    if (!penSegs.length) return;
    activeDrops = Math.min(maxDrops, Math.max(420, penSegs.length * 3));
    for (let i = 0; i < activeDrops; i += 1) {
      const isSplat = i % 13 === 0 ? 1 : 0;
      isSplatter[i] = isSplat;
      const segIdx = Math.floor((i / activeDrops) * penSegs.length);
      const s = penSegs[segIdx];
      const u = rng();
      const tx = cx + (s.a.x + (s.b.x - s.a.x) * u) * scale;
      const ty = cy + (s.a.y + (s.b.y - s.a.y) * u) * scale;
      const tz = cz + (rng() - 0.5) * 0.04;
      const jit = isSplat ? 0.14 + rng() * 0.24 : (rng() - 0.5) * 0.018;
      const ang = rng() * Math.PI * 2;
      targetX[i] = tx + (isSplat ? Math.cos(ang) * jit : jit);
      targetY[i] = ty + (isSplat ? Math.sin(ang) * jit : (rng() - 0.5) * 0.018);
      targetZ[i] = tz + (isSplat ? (rng() - 0.5) * 0.22 : 0);

      // Launch from slightly spread hand palm/fingers
      originX[i] = origin[0] + (rng() - 0.5) * 0.34;
      originY[i] = origin[1] + (rng() - 0.5) * 0.30;
      originZ[i] = origin[2] + (rng() - 0.5) * 0.25;

      // Dramatic outward arcing mid-flight burst point
      const midX = (originX[i] + targetX[i]) * 0.5 + (rng() - 0.5) * 1.45;
      const midY = Math.max(originY[i], targetY[i]) + 0.55 + rng() * 1.15;
      const midZ = Math.max(originZ[i], targetZ[i]) + 0.35 + rng() * 0.95;
      burstX[i] = midX;
      burstY[i] = midY;
      burstZ[i] = midZ;

      // Stagger release left-to-right across the throw
      const xFrac = Math.max(0, Math.min(1, segIdx / Math.max(1, penSegs.length)));
      dropDelay[i] = xFrac * 0.32 + rng() * 0.16;
    }
    dGeo.setDrawRange(0, activeDrops);
    startTime = t;
    flyDur = duration;
    holdDur = hold;
    fadeDur = fade;
    infiniteHold = keepVisible;
    active = true;
  }

  function clear() {
    active = false;
    dGeo.setDrawRange(0, 0);
    lGeo.setDrawRange(0, 0);
    dMat.uniforms.uAlpha.value = 0;
    lMat.opacity = 0;
    lGlowMat.opacity = 0;
  }

  function update(t, vibe) {
    if (!active) {
      return { active: false, done: false, throwing: false, windup: 0, fling: 0, vis: 0 };
    }
    const isPaper = vibe === "paper";
    const dt = Math.max(0, t - startTime);
    const totalHoldEnd = flyDur + holdDur;
    const totalEnd = totalHoldEnd + fadeDur;

    if (!infiniteHold && dt > totalEnd) {
      clear();
      return { active: false, done: true, throwing: false, windup: 0, fling: 0, vis: 0 };
    }

    const exitVis = infiniteHold || dt <= totalHoldEnd
      ? 1.0
      : Math.max(0, 1 - (dt - totalHoldEnd) / fadeDur);

    // Smooth calm hand throw phases: brief pullback (0..0.32s), sweeping fling (0.28..1.05s), relax
    const windup = smoothstep(0.0, 0.28, dt) * (1 - smoothstep(0.28, 0.62, dt));
    const fling = smoothstep(0.24, 0.72, dt) * (1 - smoothstep(1.35, 2.35, dt));
    const throwing = dt < 2.2;

    const releaseStart = 0.26;
    const travelWindow = Math.max(0.9, flyDur - releaseStart);
    const pa = dGeo.getAttribute("position");

    let landedSum = 0;
    for (let i = 0; i < activeDrops; i += 1) {
      const localT = dt - releaseStart - dropDelay[i];
      if (localT <= 0) {
        pa.setXYZ(i, originX[i], originY[i], originZ[i]);
        continue;
      }
      const rawP = Math.max(0, Math.min(1, localT / travelWindow));
      // Smooth cubic ease-out arrival along a quadratic Bezier ballistic arc
      const u = 1 - Math.pow(1 - rawP, 3);
      const inv = 1 - u;
      let px = inv * inv * originX[i] + 2 * inv * u * burstX[i] + u * u * targetX[i];
      let py = inv * inv * originY[i] + 2 * inv * u * burstY[i] + u * u * targetY[i];
      let pz = inv * inv * originZ[i] + 2 * inv * u * burstZ[i] + u * u * targetZ[i];
      if (rawP >= 0.999) {
        // Gentle shimmer/breath after landing
        py += Math.sin(t * 1.4 + dSeed[i]) * (isSplatter[i] ? 0.012 : 0.004);
      }
      pa.setXYZ(i, px, py, pz);
      landedSum += u;
    }
    pa.needsUpdate = true;
    const landedFrac = activeDrops > 0 ? landedSum / activeDrops : 0;

    // Paint droplets appear immediately upon throw; crisp line ink blooms softly behind landed droplets
    const dropVis = smoothstep(0.18, 0.45, dt) * exitVis;
    const inkVis = smoothstep(0.58, 0.96, landedFrac) * exitVis;

    dMat.uniforms.uTime.value = t;
    dMat.uniforms.uAlpha.value = dropVis * (isPaper ? 0.88 : 0.96);
    dMat.uniforms.uC1.value.set(isPaper ? "#c8331b" : "#ff6a2b");
    dMat.uniforms.uC2.value.set(isPaper ? "#147285" : "#68f0ff");
    dMat.uniforms.uC3.value.set(isPaper ? "#24211b" : "#fff2d6");
    dMat.uniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
    dMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;

    lMat.color.set(isPaper ? "#c8331b" : "#7ff6ff");
    lMat.opacity = inkVis * (isPaper ? 0.88 : 0.92);
    lGlowMat.color.set(isPaper ? "#16150f" : "#ff6a2b");
    lGlowMat.opacity = inkVis * (isPaper ? 0.18 : 0.44);

    return { active: true, done: false, throwing, windup, fling, vis: exitVis };
  }

  function dispose() {
    dGeo.dispose(); dMat.dispose();
    lGeo.dispose(); lMat.dispose(); lGlowMat.dispose();
  }

  return { group, trigger, clear, update, dispose };
}
