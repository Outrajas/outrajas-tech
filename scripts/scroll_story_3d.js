/**
 * outrajas.tech | Home Page Continuous 4-Act Sci-Fi 3D Journey
 *
 * Visually matched to the exact high-craft art direction of Konnekt & Hand Tracker:
 *   01 (0.00 -> 0.28): Crisp gliding real web pages (no noisy crossing wires)
 *   02 (0.18 -> 0.50): Architectural 36-node People Identity graph with LARGE jewel nodes,
 *                      concentric Company rings, clean hairline links & crisp HUD callouts
 *   03 (0.44 -> 0.72): Smooth orbital cosmic spiral vortex erupting from the graph
 *   04 (0.68 -> 1.00): 11,600 blazing barycentric star particles form the THICK sculpted
 *                      MANO-style organic hand first; whisper-faint contour lines fade in last!
 */
import { getLocal } from "./storage.js?v=258";
import { POSES, buildHandSkinParticleMap, buildSculptedHand, computeHandJoints } from "./mano_mesh.js";
import { buildHandwritingSegments } from "./cursive_font.js";

export const ACTS = [
  {
    idx: 0,
    label: "Ojas",
    kicker: "Ojas Apratim, MIT Manipal, graduating May 2027",
    title: "Mathematics, ML & Software Systems.",
    body: "B.Tech in Mathematics and Computing (CS Specialization) with a Minor Specialization in Digital Marketing at Manipal Institute of Technology. Building instrumented AI pipelines, real-time 3D hand tracking, and verifiable systems from first principles.",
    cta: { text: "Explore Konnekt", href: "./konnekt.html" },
  },
  {
    idx: 1,
    label: "Identity",
    kicker: "Konnekt, OSINT and enrichment",
    title: "Mapping identity from raw web.",
    body: "11,383 unique pages visited across 623 domain ledgers. Linking companies, roles, and verified evidence behind mandatory human review.",
    cta: { text: "Inspect Entity Graph", href: "./konnekt.html#decisions" },
  },
  {
    idx: 2,
    label: "Spatial",
    kicker: "Research arc, systems to geometry",
    title: "Structured state at CPU speed.",
    body: "Consistent discipline across domains: noisy observations distilled into clean representations, low-latency pipelines, and verifiable benchmarks.",
    cta: { text: "Built to Learn", href: "./archive.html" },
  },
  {
    idx: 3,
    label: "GSFT",
    kicker: "GSFT Hand Tracker, live LBS",
    title: "21-DOF organic skinning.",
    body: "~0.6-1 ms direct surface skinning, 21.59 fresh states/s on CPU, 36.78 ms read-to-display median. Active Gate 1: controlled webcam 3D dataset.",
    cta: { text: "Open Hand Tracker →", href: "./hand-tracker.html" },
  },
];

const TRACKER_LABELS = [
  { node: 0,  tag: "COMPANY",   sub: "DOMAIN VERIFIED" },
  { node: 2,  tag: "IDENTITY",  sub: "MATCHED · 0.94" },
  { node: 4,  tag: "EVIDENCE",  sub: "SOURCE LINKED" },
  { node: 7,  tag: "ROLE",      sub: "ENGINEERING" },
  { node: 11, tag: "LEDGER",    sub: "623 DOMAINS" },
  { node: 15, tag: "GATE",      sub: "HUMAN REVIEW" },
];

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function initScrollStory3D({ trackEl, canvas, hudCanvas, onActChange }) {
  if (!trackEl || !canvas) return { setVibe() {}, setCalm() {}, jumpToAct() {} };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isCalm = reduced || getLocal("outrajas-perf") === "calm";
  let vibe = document.documentElement.getAttribute("data-vibe") || "space";
  let manualProgress = null;
  let curAct = -1;

  const setAct = (p) => {
    const idx = p < 0.25 ? 0 : p < 0.50 ? 1 : p < 0.72 ? 2 : 3;
    if (idx !== curAct) {
      curAct = idx;
      onActChange?.(ACTS[idx], idx);
    }
  };

  const getProgress = () => {
    if (manualProgress !== null) return manualProgress;
    const rect = trackEl.getBoundingClientRect();
    const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    return Math.max(0, Math.min(1, -rect.top / scrollable));
  };

  let destroy = null;

  let rewindHandler = () => {
    manualProgress = isCalm ? 0 : null;
    setAct(0);
  };
  window.addEventListener("outrajas:rewind", () => rewindHandler());

  async function startWebGL() {
    if (destroy) { destroy(); destroy = null; }
    if (isCalm) {
      start2DFallback();
      return;
    }
    try {
      const THREE = await import("../vendor/three-0.160.0.module.min.js");
      if (isCalm) return;

      let pageEntries = [];
      try {
        const res = await fetch("./assets/pages/index.json");
        if (res.ok) pageEntries = (await res.json()).pages || [];
      } catch {}

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x040406, 1);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x040406, 0.030);

      const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
      camera.position.set(0, 0, 5.5);

      const rng = mulberry32(20261229);

      // ---- ACT 01: Clean Crisp Real Web Pages Corridor (zero crossing wire clutter!) ----
      const corridorGroup = new THREE.Group();
      scene.add(corridorGroup);

      const camPoints = [];
      const count = Math.max(14, pageEntries.length || 20);
      for (let i = 0; i <= 8; i += 1) {
        const u = i / 8;
        camPoints.push(new THREE.Vector3(
          Math.sin(u * Math.PI * 1.8) * 1.25,
          Math.cos(u * Math.PI * 1.4) * 0.55,
          6.0 - u * 42.0,
        ));
      }
      const camCurve = new THREE.CatmullRomCurve3(camPoints);

      const loader = new THREE.TextureLoader();
      const frameGeo = new THREE.PlaneGeometry(4.6, 2.88);
      const borderGeo = new THREE.EdgesGeometry(frameGeo);
      const frameMats = [];
      const borderMats = [];

      for (let i = 0; i < count; i += 1) {
        const u = (i + 0.45) / count;
        const spine = camCurve.getPoint(Math.min(0.96, u));
        const side = i % 2 === 0 ? -1 : 1;
        const xOff = side * (1.85 + rng() * 1.6);
        const yOff = (rng() - 0.5) * 1.8;

        const mat = new THREE.MeshBasicMaterial({
          color: 0x20242c,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
        });
        const entry = pageEntries[i % Math.max(1, pageEntries.length)];
        if (entry?.file) {
          loader.load(entry.file, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            mat.map = tex;
            mat.color.set(0xffffff);
            mat.needsUpdate = true;
          });
        }
        frameMats.push(mat);

        const bMat = new THREE.LineBasicMaterial({
          color: i % 3 === 0 ? 0xc49a52 : 0x9ca3aa,
          transparent: true,
          opacity: 0.28,
        });
        borderMats.push(bMat);

        const mesh = new THREE.Mesh(frameGeo, mat);
        mesh.position.set(spine.x + xOff, spine.y + yOff, spine.z - 2.6);
        mesh.rotation.y = -side * (0.24 + rng() * 0.16);
        mesh.rotation.x = (rng() - 0.5) * 0.08;
        mesh.add(new THREE.LineSegments(borderGeo, bMat));
        corridorGroup.add(mesh);
      }

      // ---- ACT 02: Clean Architectural 36-Node People Identity Graph (Matched to Konnekt!) ----
      const graphGroup = new THREE.Group();
      scene.add(graphGroup);
      const gNodes = [];
      const gEdges = [];
      const CORE_N = 6;
      for (let i = 0; i < CORE_N; i += 1) {
        const a = (i / CORE_N) * Math.PI * 2 + 0.2;
        gNodes.push({
          x: Math.cos(a) * 2.1,
          y: Math.sin(a) * 1.4,
          z: Math.sin(a * 2) * 0.65,
          tier: 0,
        });
        gEdges.push([i, (i + 1) % CORE_N]);
      }
      for (let i = 0; i < CORE_N; i += 1) {
        const p = gNodes[i];
        const baseAng = (i / CORE_N) * Math.PI * 2 + 0.2;
        for (let k = -1; k <= 1; k += 2) {
          const a = baseAng + k * 0.34;
          const r = 1.65 + rng() * 0.4;
          const idx = gNodes.length;
          gNodes.push({
            x: p.x + Math.cos(a) * r,
            y: p.y + Math.sin(a) * r * 0.85,
            z: p.z + (rng() - 0.5) * 1.1,
            tier: 1,
          });
          gEdges.push([i, idx]);
        }
      }
      for (let i = 0; i < 18; i += 1) {
        const parentIdx = CORE_N + (i % 12);
        const p = gNodes[parentIdx];
        const ang = Math.atan2(p.y, p.x) + (rng() - 0.5) * 0.45;
        const r = 1.05 + rng() * 0.38;
        const idx = gNodes.length;
        gNodes.push({
          x: p.x + Math.cos(ang) * r,
          y: p.y + Math.sin(ang) * r * 0.85,
          z: p.z + (rng() - 0.5) * 0.8,
          tier: 2,
        });
        gEdges.push([parentIdx, idx]);
      }

      const nGeo = new THREE.SphereGeometry(0.16, 22, 22);
      const nMeshes = gNodes.map((n) => {
        const col = n.tier === 0 ? 0xc49a52 : n.tier === 1 ? 0xe8e3d6 : 0x9ca3aa;
        const m = new THREE.Mesh(nGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0 }));
        m.position.set(n.x, n.y, n.z);
        m.scale.setScalar(n.tier === 0 ? 1.85 : n.tier === 1 ? 1.25 : 0.82);
        graphGroup.add(m);
        return m;
      });
      const haloGeo = new THREE.RingGeometry(0.38, 0.42, 32);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xc49a52, transparent: true, opacity: 0, side: THREE.DoubleSide });
      const halos = gNodes.slice(0, CORE_N).map((n) => {
        const h = new THREE.Mesh(haloGeo, haloMat);
        h.position.set(n.x, n.y, n.z);
        graphGroup.add(h);
        return h;
      });
      const ePos = new Float32Array(gEdges.length * 6);
      gEdges.forEach(([a, b], i) => {
        ePos[i * 6] = gNodes[a].x; ePos[i * 6 + 1] = gNodes[a].y; ePos[i * 6 + 2] = gNodes[a].z;
        ePos[i * 6 + 3] = gNodes[b].x; ePos[i * 6 + 4] = gNodes[b].y; ePos[i * 6 + 5] = gNodes[b].z;
      });
      const eGeo = new THREE.BufferGeometry();
      eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
      const eMat = new THREE.LineBasicMaterial({ color: 0x9ca3aa, transparent: true, opacity: 0 });
      graphGroup.add(new THREE.LineSegments(eGeo, eMat));

      // ---- ACT 04: TWO Mirrored Particle MANO Hands Slowly Writing Both Cursive Lines ----
      const sculptedHand = buildSculptedHand(THREE, 0.092);
      scene.add(sculptedHand.group);
      const sculptedHandLeft = buildSculptedHand(THREE, 0.092);
      scene.add(sculptedHandLeft.group);

      function buildDualTrail(text) {
        const segs = buildHandwritingSegments(THREE, text, 100.0, { singleLine: true });
        let minX = 999, maxX = -999, minY = 999, maxY = -999;
        for (const s of segs) {
          if (!s.pen) continue;
          minX = Math.min(minX, s.a.x, s.b.x);
          maxX = Math.max(maxX, s.a.x, s.b.x);
          minY = Math.min(minY, s.a.y, s.b.y);
          maxY = Math.max(maxY, s.a.y, s.b.y);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segs.length * 6), 3));
        geo.setDrawRange(0, 0);
        const mat = new THREE.LineBasicMaterial({ color: 0xc49a52, transparent: true, opacity: 0.90 });
        const glowMat = new THREE.LineBasicMaterial({ color: 0xff6a2b, transparent: true, opacity: 0.48 });
        const line = new THREE.LineSegments(geo, mat);
        const glow = new THREE.LineSegments(geo, glowMat);
        glow.position.set(0.018, -0.018, -0.015);
        scene.add(line);
        scene.add(glow);
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.068, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
        );
        scene.add(spark);
        return {
          segs,
          geo,
          mat,
          glowMat,
          spark,
          w: Math.max(0.01, maxX - minX),
          h: Math.max(0.01, maxY - minY),
          cx: (minX + maxX) * 0.5,
          cy: (minY + maxY) * 0.5,
          dispose() {
            geo.dispose(); mat.dispose(); glowMat.dispose();
            spark.geometry.dispose(); spark.material.dispose();
          },
        };
      }
      const trail1 = buildDualTrail("Hi, I'm Ojas!");
      const trail2 = buildDualTrail("check out my world");
      let act4WriteStart = null;
      let curCurlsL = [...POSES.wave.curls];
      let curCurlsR = [...POSES.wave.curls];
      let smoothL = { x: -1.85, y: -0.35 };
      let smoothR = { x: 1.85, y: -0.35 };

      // ---- 11,600 Blazing Barycentric Hand Particles + Cosmic Spiral Vortex ----
      const P_COUNT = 11600;
      const pPos = new Float32Array(P_COUNT * 3);
      const pOrigin = new Float32Array(P_COUNT * 3);
      const pRadius = new Float32Array(P_COUNT);
      const pAngle = new Float32Array(P_COUNT);
      const pHeight = new Float32Array(P_COUNT);
      const pZ = new Float32Array(P_COUNT);
      const pSize = new Float32Array(P_COUNT);
      const pSeed = new Float32Array(P_COUNT);
      const pDelay = new Float32Array(P_COUNT);
      const pKeepSpace = new Uint8Array(P_COUNT);
      const pIsHand = new Float32Array(P_COUNT);

      const skinMap = buildHandSkinParticleMap(P_COUNT, sculptedHand.getSkinnedPositions(), sculptedHand.getIndices(), rng);

      for (let i = 0; i < P_COUNT; i += 1) {
        const i3 = i * 3;
        const gN = gNodes[i % gNodes.length];
        pOrigin[i3] = gN.x + (rng() - 0.5) * 0.35;
        pOrigin[i3 + 1] = gN.y + (rng() - 0.5) * 0.35;
        pOrigin[i3 + 2] = gN.z + (rng() - 0.5) * 0.35;

        const isKeep = i % 4 === 0;
        pKeepSpace[i] = isKeep ? 1 : 0;
        pIsHand[i] = isKeep ? 0.0 : 1.0;

        const arm = i % 3;
        const rNorm = Math.pow(rng(), 0.72);
        pRadius[i] = isKeep ? 3.2 + rng() * 11.5 : 0.8 + rNorm * 7.8;
        pAngle[i] = (arm / 3) * Math.PI * 2 + rNorm * 4.4 + (rng() - 0.5) * 0.9;
        pHeight[i] = (rng() - 0.5) * (isKeep ? 9.0 : 3.2 + rNorm * 2.8);
        pZ[i] = isKeep ? -14 + rng() * 17.5 : -7.5 + rng() * 11.0;
        // Larger, super visible hand particles matching hand-tracker.html!
        pSize[i] = isKeep ? 1.5 + rng() * 2.1 : 2.3 + rng() * 2.1;
        pSeed[i] = rng() * Math.PI * 2;
        pDelay[i] = rng() * 0.30;
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute("aMix", new THREE.BufferAttribute(skinMap.mixVals, 1));
      pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
      pGeo.setAttribute("aTwinkle", new THREE.BufferAttribute(pSeed, 1));
      pGeo.setAttribute("aIsHand", new THREE.BufferAttribute(pIsHand, 1));

      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uInside: { value: new THREE.Color("#c49a52") },
          uOutside: { value: new THREE.Color("#68f0ff") },
          uStarTint: { value: new THREE.Color("#e8eef9") },
          uColorMix: { value: 0.0 },
          uTime: { value: 0.0 },
          uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uAlpha: { value: 0.0 },
          uBH: { value: new THREE.Vector2(99, 99) },
        },
        vertexShader: `
          attribute float aMix;
          attribute float aSize;
          attribute float aTwinkle;
          attribute float aIsHand;
          uniform float uDpr;
          uniform float uTime;
          uniform vec2 uBH;
          varying float vMix;
          varying float vTw;
          varying float vIsHand;
          void main() {
            vMix = aMix;
            vIsHand = aIsHand;
            vTw = 0.84 + 0.16 * sin(uTime * 2.1 + aTwinkle * 4.5);
            vec3 pos = position;
            vec2 d = pos.xy - uBH;
            float dist = length(d) + 0.14;
            float pull = exp(-dist * 0.85) * 0.44;
            vec2 perp = vec2(-d.y, d.x) / dist;
            pos.xy -= normalize(d) * pull * 0.48;
            pos.xy += perp * pull * 0.42;
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            float sc = mix(6.0, 7.8, aIsHand);
            gl_PointSize = clamp(aSize * uDpr * (sc / max(1.1, -mv.z)), 1.4, 18.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uInside;
          uniform vec3 uOutside;
          uniform vec3 uStarTint;
          uniform float uColorMix;
          uniform float uAlpha;
          varying float vMix;
          varying float vTw;
          varying float vIsHand;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            float core = pow(smoothstep(0.5, 0.0, d), 1.35);
            vec3 warmMid = vec3(1.0, 0.94, 0.84);
            vec3 handCol = vMix < 0.48
              ? mix(uInside, warmMid, vMix / 0.48 * 0.58)
              : mix(mix(uInside, warmMid, 0.58), uOutside, (vMix - 0.48) / 0.52);
            vec3 col = mix(uStarTint, handCol, uColorMix * vIsHand);
            gl_FragColor = vec4(col, core * uAlpha * vTw * mix(0.62, 1.0, vIsHand));
          }
        `,
      });
      scene.add(new THREE.Points(pGeo, pMat));

      const hudCtx = hudCanvas ? hudCanvas.getContext("2d") : null;
      const projVec = new THREE.Vector3();

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(1, rect.width);
        const h = Math.max(1, rect.height);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        pMat.uniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
        if (hudCanvas) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          hudCanvas.width = Math.round(w * dpr);
          hudCanvas.height = Math.round(h * dpr);
          if (hudCtx) hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };
      resize();
      window.addEventListener("resize", resize);

      let mouseX = 0, mouseY = 0;
      let bhX = 99, bhY = 99;
      const onPointer = (e) => {
        mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        mouseY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
        bhX = mouseX * 4.5;
        bhY = mouseY * 2.8;
      };
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("pointerleave", () => { bhX = 99; bhY = 99; });

      let smoothP = 0;
      let raf = 0;
      const clock = new THREE.Clock();
      rewindHandler = () => {
        act4WriteStart = null;
        manualProgress = isCalm ? 0 : null;
        setAct(0);
      };

      const tick = () => {
        const t = clock.getElapsedTime();
        const targetP = getProgress();
        smoothP += (targetP - smoothP) * 0.09;
        setAct(smoothP);

        const isPaper = vibe === "paper";
        const bgHex = isPaper ? 0xeceae2 : 0x040406;
        renderer.setClearColor(bgHex, 1);
        scene.fog.color.setHex(bgHex);

        const corridorVis = 1 - smoothstep(0.18, 0.30, smoothP);
        const graphVis = smoothstep(0.20, 0.32, smoothP) * (1 - smoothstep(0.47, 0.59, smoothP));
        const seedAlpha = smoothstep(0.16, 0.36, smoothP);
        const swirlBurst = smoothstep(0.44, 0.66, smoothP);
        const handMatPhase = smoothstep(0.68, 0.92, smoothP);
        const waveAmp = 0.06 + smoothstep(0.76, 0.98, smoothP) * 0.24;

        corridorGroup.visible = corridorVis > 0.01;
        if (corridorGroup.visible) {
          const camT = Math.min(0.95, (smoothP / 0.29) * 0.88 + 0.03);
          const cp = camCurve.getPoint(camT);
          const look = camCurve.getPoint(Math.min(0.99, camT + 0.08));
          camera.position.set(cp.x * 0.55 + mouseX * 0.4, cp.y * 0.45 + mouseY * 0.25, cp.z);
          camera.lookAt(look.x * 0.38, look.y * 0.32, look.z - 2.0);
          frameMats.forEach((m) => { m.opacity = corridorVis * 0.94; });
          borderMats.forEach((m) => { m.opacity = corridorVis * 0.28; });
        } else {
          camera.position.lerp(new THREE.Vector3(mouseX * 0.45, mouseY * 0.28, 7.6), 0.12);
          camera.lookAt(0, 0, 0);
        }

        graphGroup.visible = graphVis > 0.01;
        graphGroup.position.x = window.innerWidth > 900 ? 0.65 : 0.0;
        graphGroup.rotation.y = t * 0.08 + smoothP * 0.45 + mouseX * 0.18;
        graphGroup.rotation.x = Math.sin(t * 0.14) * 0.06 + mouseY * 0.10;
        graphGroup.updateMatrixWorld();
        nMeshes.forEach((m) => { m.material.opacity = graphVis * (isPaper ? 0.82 : 0.96); });
        halos.forEach((h) => { h.lookAt(camera.position); });
        haloMat.opacity = graphVis * 0.36;
        haloMat.color.set(isPaper ? "#8f6520" : "#c49a52");
        eMat.opacity = graphVis * (isPaper ? 0.16 : 0.24);
        eMat.color.set(isPaper ? "#171612" : "#9ca3aa");

        if (hudCtx && hudCanvas) {
          const w = canvas.clientWidth, h = canvas.clientHeight;
          hudCtx.clearRect(0, 0, w, h);
          if (graphVis > 0.20 && w > 540) {
            const alpha = Math.min(1, (graphVis - 0.20) / 0.32);
            hudCtx.save();
            hudCtx.font = '500 12px "IBM Plex Mono", monospace';
            hudCtx.textBaseline = "middle";
            const placed = [];
            for (const item of TRACKER_LABELS) {
              const n = gNodes[item.node];
              projVec.set(n.x, n.y, n.z).applyMatrix4(graphGroup.matrixWorld).project(camera);
              if (projVec.z < -1 || projVec.z > 1) continue;
              const sx = (projVec.x * 0.5 + 0.5) * w;
              const sy = (-projVec.y * 0.5 + 0.5) * h;
              if (sx < 70 || sx > w - 210 || sy < 90 || sy > h - 180) continue;
              const lx = sx + 14, ly = sy - 28;
              if (placed.some((b) => Math.abs(b.x - lx) < 160 && Math.abs(b.y - ly) < 42)) continue;
              placed.push({ x: lx, y: ly });

              const colAccent = item.node % 2 === 0 ? (isPaper ? `rgba(143,101,32,${alpha * 0.85})` : `rgba(196,154,82,${alpha * 0.82})`) : (isPaper ? `rgba(23,22,18,${alpha * 0.72})` : `rgba(156,163,170,${alpha * 0.78})`);
              const colText = isPaper ? `rgba(22,21,15,${alpha * 0.94})` : `rgba(238,233,218,${alpha * 0.94})`;
              const colSub = isPaper ? `rgba(70,68,61,${alpha * 0.85})` : `rgba(180,178,168,${alpha * 0.80})`;

              const r = 13;
              hudCtx.strokeStyle = colAccent;
              hudCtx.lineWidth = 1.25;
              hudCtx.beginPath();
              hudCtx.moveTo(sx - r, sy - r + 5); hudCtx.lineTo(sx - r, sy - r); hudCtx.lineTo(sx - r + 5, sy - r);
              hudCtx.moveTo(sx + r - 5, sy - r); hudCtx.lineTo(sx + r, sy - r); hudCtx.lineTo(sx + r, sy - r + 5);
              hudCtx.moveTo(sx - r, sy + r - 5); hudCtx.lineTo(sx - r, sy + r); hudCtx.lineTo(sx - r + 5, sy + r);
              hudCtx.moveTo(sx + r - 5, sy + r); hudCtx.lineTo(sx + r, sy + r); hudCtx.lineTo(sx + r, sy + r - 5);
              hudCtx.moveTo(sx + r, sy - r);
              hudCtx.lineTo(sx + r + 14, sy - r - 10);
              hudCtx.lineTo(sx + r + 60, sy - r - 10);
              hudCtx.stroke();

              hudCtx.fillStyle = colText;
              hudCtx.fillText(item.tag, sx + r + 16, sy - r - 18);
              hudCtx.fillStyle = colSub;
              hudCtx.fillText(item.sub, sx + r + 16, sy - r - 1);
            }
            hudCtx.restore();
          }
        }

        // Act 04: Both hands materialize FIRST -> pause calmly -> Left writes Line 1 & Right writes Line 2 slowly together!
        const isWide = window.innerWidth > 900;
        const viewHalfH = Math.tan((48 * Math.PI) / 360) * 7.6;
        const viewHalfW = viewHalfH * camera.aspect;
        const maxTrailW = Math.max(trail1.w, trail2.w);
        // Both trails share raw font scale, so identical scale guarantees identical x-height & cap height;
        // cap max scale so shorter phrases stay elegant and leave clean space above the waving hands
        const scale2 = Math.min(isWide ? 0.88 : 0.72, (viewHalfW * (isWide ? 1.24 : 1.56)) / maxTrailW);
        const scale1 = scale2;
        const yLine1 = isWide ? 1.80 : 1.52;
        const yLine2 = isWide ? 0.82 : 0.62;
        const czText = 0.65;

        if (handMatPhase >= 0.92 && act4WriteStart === null) {
          act4WriteStart = t;
        } else if (smoothP < 0.62 && act4WriteStart !== null) {
          act4WriteStart = null;
          trail1.geo.setDrawRange(0, 0);
          trail2.geo.setDrawRange(0, 0);
          trail1.spark.material.opacity = 0;
          trail2.spark.material.opacity = 0;
        }

        function updateTrail(tr, sc, dt, delay, dur, yCenter) {
          const localDt = dt - delay;
          if (act4WriteStart === null || localDt < 0) {
            tr.geo.setDrawRange(0, 0);
            tr.spark.material.opacity = 0;
            return { writing: false, tip: null };
          }
          const frac = Math.max(0, Math.min(1, localDt / dur));
          const count = Math.max(1, Math.min(tr.segs.length, Math.floor(frac * tr.segs.length)));
          const arr = tr.geo.getAttribute("position");
          let vPtr = 0;
          for (let i = 0; i < count; i += 1) {
            const s = tr.segs[i];
            if (!s.pen) continue;
            arr.setXYZ(vPtr, (s.a.x - tr.cx) * sc, yCenter + (s.a.y - tr.cy) * sc, czText);
            arr.setXYZ(vPtr + 1, (s.b.x - tr.cx) * sc, yCenter + (s.b.y - tr.cy) * sc, czText);
            vPtr += 2;
          }
          arr.needsUpdate = true;
          tr.geo.setDrawRange(0, vPtr);
          const hd = tr.segs[count - 1];
          const tip = [(hd.b.x - tr.cx) * sc, yCenter + (hd.b.y - tr.cy) * sc, czText];
          const writing = localDt <= dur;
          tr.spark.position.set(tip[0], tip[1], tip[2]);
          tr.spark.material.opacity = writing && hd.pen ? 0.96 : 0;
          tr.spark.material.color.set(isPaper ? "#8f6520" : "#e8e3d6");
          tr.mat.color.set(isPaper ? "#8f6520" : "#c49a52");
          tr.mat.opacity = smoothstep(0.68, 0.80, smoothP) * (isPaper ? 0.92 : 0.96);
          tr.glowMat.color.set(isPaper ? "#16150f" : "#ff6a2b");
          tr.glowMat.opacity = smoothstep(0.68, 0.80, smoothP) * (isPaper ? 0.20 : 0.48);
          return { writing, tip };
        }

        const dtWrite = act4WriteStart === null ? -1 : t - act4WriteStart;
        // Stagger softly so both hands write calmly without overlapping in center
        const w1 = updateTrail(trail1, scale1, dtWrite, 0.35, 3.4, yLine1);
        const w2 = updateTrail(trail2, scale2, dtWrite, 1.35, 4.4, yLine2);

        const poseL = w1.writing ? POSES.point : POSES.wave;
        const poseR = w2.writing ? POSES.point : POSES.wave;
        for (let i = 0; i < 5; i += 1) {
          curCurlsL[i] += (poseL.curls[i] - curCurlsL[i]) * 0.10;
          curCurlsR[i] += (poseR.curls[i] - curCurlsR[i]) * 0.10;
        }
        const jointsL = computeHandJoints(curCurlsL, poseL.spread, t, w1.writing ? 0.0 : waveAmp);
        const jointsR = computeHandJoints(curCurlsR, poseR.spread, t, w2.writing ? 0.0 : waveAmp);
        const hScale = isWide ? 0.92 : Math.max(0.56, Math.min(0.76, window.innerWidth / 460));

        // Left mirrored hand writes Line 1 ("Hi, I'm Ojas!")
        let tLX = isWide ? -1.95 : -0.95;
        let tLY = isWide ? -0.45 : -0.25;
        let tLZ = 0.0;
        if (w1.writing && w1.tip) {
          const tipL = jointsL[8];
          // Left hand has scale.x = -hScale, so fingertip X offset is negated
          tLX = w1.tip[0] + tipL[0] * hScale;
          tLY = w1.tip[1] - tipL[1] * hScale;
          tLZ = w1.tip[2] - tipL[2] * hScale - 0.12;
        }
        smoothL.x += (tLX - smoothL.x) * (w1.writing ? 0.18 : 0.07);
        smoothL.y += (tLY - smoothL.y) * (w1.writing ? 0.18 : 0.07);
        sculptedHandLeft.group.position.set(smoothL.x, smoothL.y, tLZ);
        sculptedHandLeft.group.rotation.set(
          w1.writing ? -0.10 : -mouseY * 0.20 + 0.08,
          w1.writing ? 0.06 : 0.26 + mouseX * 0.35 - Math.sin(t * 0.35) * 0.12,
          w1.writing ? 0.0 : -Math.sin(t * 2.1) * 0.13,
        );
        sculptedHandLeft.group.scale.set(-hScale, hScale, hScale);

        // Right hand writes Line 2 ("check out my world")
        let tRX = isWide ? 1.95 : 0.95;
        let tRY = isWide ? -0.45 : -0.25;
        let tRZ = 0.0;
        if (w2.writing && w2.tip) {
          const tipR = jointsR[8];
          tRX = w2.tip[0] - tipR[0] * hScale;
          tRY = w2.tip[1] - tipR[1] * hScale;
          tRZ = w2.tip[2] - tipR[2] * hScale - 0.12;
        }
        smoothR.x += (tRX - smoothR.x) * (w2.writing ? 0.18 : 0.07);
        smoothR.y += (tRY - smoothR.y) * (w2.writing ? 0.18 : 0.07);
        sculptedHand.group.position.set(smoothR.x, smoothR.y, tRZ);
        sculptedHand.group.rotation.set(
          w2.writing ? -0.10 : -mouseY * 0.20 + 0.08,
          w2.writing ? -0.06 : -0.26 + mouseX * 0.35 + Math.sin(t * 0.35) * 0.12,
          w2.writing ? 0.0 : Math.sin(t * 2.1) * 0.13,
        );
        sculptedHand.group.scale.set(hScale, hScale, hScale);

        const surfOpacity = smoothstep(0.82, 0.96, smoothP) * (isPaper ? 0.03 : 0.08);
        const wireOpacity = smoothstep(0.84, 0.98, smoothP) * (isPaper ? 0.06 : 0.048);
        sculptedHand.update(jointsR, t, surfOpacity, wireOpacity, vibe);
        sculptedHandLeft.update(jointsL, t, surfOpacity, wireOpacity, vibe);
        sculptedHand.group.updateMatrixWorld();
        sculptedHandLeft.group.updateMatrixWorld();
        const hm = sculptedHand.group.matrixWorld.elements;
        const hmL = sculptedHandLeft.group.matrixWorld.elements;
        const dynSkin = sculptedHand.getSkinnedPositions();
        const dynSkinL = sculptedHandLeft.getSkinnedPositions();

        const pp = pGeo.getAttribute("position");
        const { vA, vB, vC, wA, wB, wC, jitter } = skinMap;
        const vortexSpin = t * (0.28 + swirlBurst * 0.42);
        const swirlCollapse = 1 - smoothstep(0.66, 0.90, smoothP) * 0.65;

        for (let i = 0; i < P_COUNT; i += 1) {
          const i3 = i * 3;
          const localSwirl = smoothstep(pDelay[i] * 0.32, 0.62 + pDelay[i] * 0.36, swirlBurst);

          const ang = pAngle[i] + vortexSpin * (1.2 / Math.max(0.8, pRadius[i] * 0.32));
          const rad = pRadius[i] * (pKeepSpace[i] ? 1.0 : swirlCollapse);
          const sx = Math.cos(ang) * rad * 1.18;
          const sy = pHeight[i] * 0.68 + Math.sin(t * 0.65 + pSeed[i]) * 0.16;
          const sz = pZ[i] * 0.5 + Math.sin(ang) * rad * 0.32;

          let px = pOrigin[i3] + (sx - pOrigin[i3]) * localSwirl;
          let py = pOrigin[i3 + 1] + (sy - pOrigin[i3 + 1]) * localSwirl;
          let pz = pOrigin[i3 + 2] + (sz - pOrigin[i3 + 2]) * localSwirl;

          if (!pKeepSpace[i] && handMatPhase > 0.001) {
            const useLeft = i % 2 === 1;
            const dSk = useLeft ? dynSkinL : dynSkin;
            const m = useLeft ? hmL : hm;
            const a3 = vA[i] * 3, b3 = vB[i] * 3, c3 = vC[i] * 3;
            const ua = wA[i], ub = wB[i], uc = wC[i];
            const lx = ua * dSk[a3] + ub * dSk[b3] + uc * dSk[c3] + jitter[i3];
            const ly = ua * dSk[a3 + 1] + ub * dSk[b3 + 1] + uc * dSk[c3 + 1] + jitter[i3 + 1];
            const lz = ua * dSk[a3 + 2] + ub * dSk[b3 + 2] + uc * dSk[c3 + 2] + jitter[i3 + 2];
            const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
            const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
            const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
            const w = smoothstep(pDelay[i] * 0.25, 0.72 + pDelay[i] * 0.28, handMatPhase);
            px = px + (wx - px) * w;
            py = py + (wy - py) * w;
            pz = pz + (wz - pz) * w;
          }
          pp.setXYZ(i, px, py, pz);
        }
        pp.needsUpdate = true;

        pMat.uniforms.uTime.value = t;
        pMat.uniforms.uInside.value.set(isPaper ? "#8f6520" : "#c49a52");
        pMat.uniforms.uOutside.value.set(isPaper ? "#16150f" : "#68f0ff");
        pMat.uniforms.uStarTint.value.set(isPaper ? "#2c2a24" : "#eef3fa");
        pMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;
        pMat.uniforms.uColorMix.value = smoothstep(0.60, 0.88, smoothP);
        const act2Dim = 0.24 + swirlBurst * 0.76;
        pMat.uniforms.uAlpha.value = seedAlpha * act2Dim * (isPaper ? 0.72 : 1.0);
        pMat.uniforms.uBH.value.lerp(new THREE.Vector2(bhX, bhY), 0.14);

        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      destroy = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onPointer);
        frameGeo.dispose(); borderGeo.dispose();
        frameMats.forEach((m) => { m.map?.dispose(); m.dispose(); });
        borderMats.forEach((m) => m.dispose());
        nGeo.dispose(); haloGeo.dispose(); haloMat.dispose();
        eGeo.dispose(); eMat.dispose();
        pGeo.dispose(); pMat.dispose();
        trail1.dispose();
        trail2.dispose();
        sculptedHandLeft.dispose();
        sculptedHand.dispose();
        renderer.dispose();
      };
    } catch {
      start2DFallback();
    }
  }

  function start2DFallback() {
    if (destroy) { destroy(); destroy = null; }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, rect.width);
      canvas.height = Math.max(1, rect.height);
      setAct(getProgress());
      ctx.fillStyle = vibe === "paper" ? "#eceae2" : "#040406";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    render();
    window.addEventListener("scroll", render, { passive: true });
    destroy = () => window.removeEventListener("scroll", render);
  }

  startWebGL();

  return {
    rewind() { rewindHandler(); },
    setVibe(v) { vibe = v === "paper" ? "paper" : "space"; },
    setCalm(c) { isCalm = Boolean(c); startWebGL(); },
    jumpToAct(idx) {
      const targets = [0.05, 0.39, 0.61, 0.94];
      const frac = targets[Math.max(0, Math.min(3, idx))];
      if (isCalm) {
        manualProgress = frac;
        setAct(frac);
      } else {
        manualProgress = null;
        const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
        window.scrollTo({ top: trackEl.offsetTop + frac * scrollable, behavior: "smooth" });
      }
    },
  };
}
