/**
 * outrajas.tech | Dense Particle-First Right-Pinned Interactive MANO Hand (hand-tracker.html)
 *
 * - Thicker anatomical SDF-skinned hand formed completely by 9,600 blazing barycentric star particles
 * - Calm, sweeping paint-throw gesture launches luminous coral/cyan/cream droplets that arc and
 *   coalesce smoothly into DEFAULT_HAND_PHRASE (or any custom text typed by the user!)
 */
import { POSES, buildHandSkinParticleMap, buildSculptedHand, computeHandJoints } from "./mano_mesh.js";
import { DEFAULT_HAND_PHRASE, buildHandwritingSegments } from "./cursive_font.js";
import { createPaintThrowSystem } from "./paint_throw.js";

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

export function initHandTrackerBackdrop(canvas) {
  if (!canvas) return { setPose() {}, setVibe() {}, setCalm() {}, triggerWave() {}, writeText() {} };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isCalm = reduced || localStorage.getItem("outrajas-perf") === "calm";
  let vibe = document.documentElement.getAttribute("data-vibe") || "space";
  let poseName = "open";
  let waveBurst = 0;
  let throwQueue = null;
  let autoThrowDone = false;

  let destroy = null;

  async function boot() {
    if (destroy) { destroy(); destroy = null; }
    if (isCalm) return;

    try {
      const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js");
      if (isCalm) return;

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x050608, 1);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 60);
      camera.position.set(0, 0.08, 6.2);

      const hand = buildSculptedHand(THREE, 0.092);
      scene.add(hand.group);

      const rng = mulberry32(990077);
      const P_COUNT = 9600;
      const pPos = new Float32Array(P_COUNT * 3);
      const pRad = new Float32Array(P_COUNT);
      const pAng = new Float32Array(P_COUNT);
      const pY = new Float32Array(P_COUNT);
      const pZ = new Float32Array(P_COUNT);
      const pSize = new Float32Array(P_COUNT);
      const pSeed = new Float32Array(P_COUNT);
      const pKeep = new Uint8Array(P_COUNT);
      const pDelay = new Float32Array(P_COUNT);

      const skinMap = buildHandSkinParticleMap(P_COUNT, hand.getSkinnedPositions(), hand.getIndices(), rng);

      for (let i = 0; i < P_COUNT; i += 1) {
        const isKeep = i % 4 === 0;
        pKeep[i] = isKeep ? 1 : 0;
        pRad[i] = isKeep ? 3.2 + rng() * 10.5 : 1.5 + rng() * 5.6;
        pAng[i] = rng() * Math.PI * 2;
        pY[i] = (rng() - 0.5) * (isKeep ? 9.0 : 4.2);
        pZ[i] = isKeep ? -11 + rng() * 14.5 : -4.5 + rng() * 7.5;
        pSize[i] = isKeep ? 1.5 + rng() * 2.1 : 2.3 + rng() * 2.1;
        pSeed[i] = rng() * Math.PI * 2;
        pDelay[i] = rng() * 0.28;
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute("aMix", new THREE.BufferAttribute(skinMap.mixVals, 1));
      pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));
      pGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
      pGeo.setAttribute("aIsHand", new THREE.BufferAttribute(Float32Array.from(pKeep, (k) => (k ? 0 : 1)), 1));

      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uInside: { value: new THREE.Color("#ff7338") },
          uOutside: { value: new THREE.Color("#68f0ff") },
          uStar: { value: new THREE.Color("#e8effa") },
          uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uTime: { value: 0 },
          uBH: { value: new THREE.Vector2(99, 99) },
          uAlpha: { value: 1.0 },
        },
        vertexShader: `
          attribute float aMix;
          attribute float aSize;
          attribute float aSeed;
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
            vTw = 0.84 + 0.16 * sin(uTime * 2.1 + aSeed * 5.0);
            vec3 pos = position;
            vec2 d = pos.xy - uBH;
            float dist = length(d) + 0.14;
            float pull = exp(-dist * 0.85) * 0.42;
            vec2 perp = vec2(-d.y, d.x) / dist;
            pos.xy -= normalize(d) * pull * 0.48;
            pos.xy += perp * pull * 0.40;
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            float scale = mix(5.8, 7.6, aIsHand);
            gl_PointSize = clamp(aSize * uDpr * (scale / max(1.2, -mv.z)), 1.4, 18.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uInside;
          uniform vec3 uOutside;
          uniform vec3 uStar;
          uniform float uAlpha;
          varying float vMix;
          varying float vTw;
          varying float vIsHand;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            float s = pow(smoothstep(0.5, 0.02, d), 1.35);
            vec3 warmMid = vec3(1.0, 0.94, 0.84);
            vec3 handCol = vMix < 0.48
              ? mix(uInside, warmMid, vMix / 0.48 * 0.58)
              : mix(mix(uInside, warmMid, 0.58), uOutside, (vMix - 0.48) / 0.52);
            float alpha = s * uAlpha * vTw * mix(0.55, 1.0, vIsHand);
            gl_FragColor = vec4(mix(uStar, handCol, vIsHand), alpha);
          }
        `,
      });
      scene.add(new THREE.Points(pGeo, pMat));

      const paint = createPaintThrowSystem(THREE, { maxDrops: 1800, maxSegs: 12000, seed: 990077 });
      scene.add(paint.group);

      const resize = () => {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        pMat.uniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
      };
      resize();
      window.addEventListener("resize", resize);

      let mx = 0, my = 0, sx = 0, sy = 0, scrollF = 0;
      const onMove = (e) => {
        mx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        my = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      };
      const onScroll = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollF = Math.min(1, Math.max(0, window.scrollY / max));
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      const curCurls = [...POSES.open.curls];
      let curSpread = POSES.open.spread;
      let curWave = 0.04;
      let smoothX = 2.15, smoothY = -0.34;
      const clock = new THREE.Clock();
      let raf = 0;

      const tick = () => {
        const t = clock.getElapsedTime();
        sx += (mx - sx) * 0.065;
        sy += (my - sy) * 0.065;
        waveBurst = Math.max(0, waveBurst - 0.012);

        const isPaper = vibe === "paper";
        renderer.setClearColor(isPaper ? 0xeceae2 : 0x050608, 1);

        const matP = smoothstep(0.08, 1.75, t);
        const isWide = window.innerWidth > 980;

        if ((!autoThrowDone && t > 1.35) || throwQueue !== null) {
          const textToPaint = throwQueue !== null ? throwQueue : DEFAULT_HAND_PHRASE;
          autoThrowDone = true;
          throwQueue = null;
          const segs = buildHandwritingSegments(THREE, textToPaint, isWide ? 2.55 : 1.95);
          paint.trigger(t, segs, {
            cx: isWide ? 2.02 : 0.0,
            cy: isWide ? 0.66 : 0.78,
            cz: 0.85,
            scale: isWide ? 0.90 : Math.max(0.64, Math.min(0.84, window.innerWidth / 440)),
            origin: [smoothX - 0.1, smoothY + 0.55, 0.35],
            duration: 2.6,
            hold: 9.0,
            fade: 1.6,
          });
          poseName = "open";
        }

        const pState = paint.update(t, vibe);
        const target = POSES[pState.throwing ? (pState.fling > 0.25 ? "open" : "grasp") : poseName] || POSES.open;
        for (let i = 0; i < 5; i += 1) curCurls[i] += (target.curls[i] - curCurls[i]) * 0.08;
        curSpread += (target.spread - curSpread) * 0.08;
        const targetWave = pState.throwing ? 0.0 : Math.max(target.wave, waveBurst * 0.28);
        curWave += (targetWave - curWave) * 0.08;

        const joints = computeHandJoints(curCurls, curSpread, t, curWave);

        const baseScale = isWide ? 1.06 : Math.max(0.68, Math.min(0.88, window.innerWidth / 440));
        // Calm sweeping pullback -> fling -> relaxed hover beside painted phrase (zero jitter!)
        const throwShiftX = pState.windup * 0.42 - pState.fling * 0.56;
        const throwShiftY = -pState.windup * 0.34 + pState.fling * 0.38;
        const throwShiftZ = -pState.windup * 0.45 + pState.fling * 0.55;
        const targetX = (isWide ? 2.18 : 0.0) + sx * 0.26 + throwShiftX;
        const targetY = sy * 0.22 - (isWide ? 0.58 : 0.32) + Math.sin(t * 0.6) * 0.06 + throwShiftY;
        const targetZ = throwShiftZ;

        smoothX += (targetX - smoothX) * 0.08;
        smoothY += (targetY - smoothY) * 0.08;

        hand.group.position.set(smoothX, smoothY, targetZ);
        hand.group.rotation.set(
          -sy * 0.20 + 0.08 + scrollF * 0.12 - pState.windup * 0.24 + pState.fling * 0.30,
          -0.24 + sx * 0.42 + Math.sin(t * 0.35) * 0.14 + scrollF * 0.35 + pState.windup * 0.28 - pState.fling * 0.22,
          Math.sin(t * 2.1) * (0.04 + waveBurst * 0.15) - pState.windup * 0.18 + pState.fling * 0.16,
        );
        hand.group.scale.setScalar(baseScale);

        const ghostSurf = smoothstep(1.75, 2.9, t) * (isPaper ? 0.03 : 0.08);
        const faintWire = smoothstep(1.95, 3.2, t) * (isPaper ? 0.06 : 0.048);
        hand.update(joints, t, ghostSurf, faintWire, vibe);
        hand.group.updateMatrixWorld();
        const hm = hand.group.matrixWorld.elements;
        const dynSkin = hand.getSkinnedPositions();

        const pp = pGeo.getAttribute("position");
        const { vA, vB, vC, wA, wB, wC, jitter } = skinMap;
        const vortexSpin = t * (0.35 + (1 - matP) * 0.95);

        for (let i = 0; i < P_COUNT; i += 1) {
          const i3 = i * 3;
          const a = pAng[i] + vortexSpin * (1.1 / Math.max(0.8, pRad[i] * 0.35));
          const wx0 = Math.cos(a) * pRad[i] * 1.15;
          const wy0 = pY[i] + Math.sin(t * 0.4 + pSeed[i]) * 0.14;
          const wz0 = pZ[i] * 0.6 + Math.sin(a) * pRad[i] * 0.3;

          let px = wx0, py = wy0, pz = wz0;
          if (!pKeep[i]) {
            const a3 = vA[i] * 3, b3 = vB[i] * 3, c3 = vC[i] * 3;
            const ua = wA[i], ub = wB[i], uc = wC[i];
            const lx = ua * dynSkin[a3] + ub * dynSkin[b3] + uc * dynSkin[c3] + jitter[i3];
            const ly = ua * dynSkin[a3 + 1] + ub * dynSkin[b3 + 1] + uc * dynSkin[c3 + 1] + jitter[i3 + 1];
            const lz = ua * dynSkin[a3 + 2] + ub * dynSkin[b3 + 2] + uc * dynSkin[c3 + 2] + jitter[i3 + 2];
            const hx = hm[0] * lx + hm[4] * ly + hm[8] * lz + hm[12];
            const hy = hm[1] * lx + hm[5] * ly + hm[9] * lz + hm[13];
            const hz = hm[2] * lx + hm[6] * ly + hm[10] * lz + hm[14];
            const localMat = smoothstep(pDelay[i] * 0.25, 0.72 + pDelay[i] * 0.28, matP);
            px = wx0 + (hx - wx0) * localMat;
            py = wy0 + (hy - wy0) * localMat;
            pz = wz0 + (hz - wz0) * localMat;
          }
          pp.setXYZ(i, px, py, pz);
        }
        pp.needsUpdate = true;

        pMat.uniforms.uTime.value = t;
        pMat.uniforms.uInside.value.set(isPaper ? "#c8331b" : "#ff7338");
        pMat.uniforms.uOutside.value.set(isPaper ? "#16150f" : "#68f0ff");
        pMat.uniforms.uStar.value.set(isPaper ? "#2c2a24" : "#eef3fa");
        pMat.uniforms.uAlpha.value = isPaper ? 0.72 : 1.0;
        pMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;
        pMat.uniforms.uBH.value.set(sx * 4.5, sy * 2.8);

        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      destroy = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", onScroll);
        pGeo.dispose(); pMat.dispose();
        paint.dispose();
        hand.dispose();
        renderer.dispose();
      };
    } catch {}
  }

  boot();

  return {
    setPose(name) { if (POSES[name]) { throwQueue = null; poseName = name; } },
    triggerWave() { throwQueue = null; poseName = "wave"; waveBurst = 1.0; },
    writeText(text) {
      const cleaned = String(text || DEFAULT_HAND_PHRASE).trim() || DEFAULT_HAND_PHRASE;
      autoThrowDone = true;
      throwQueue = cleaned;
      poseName = "open";
    },
    setVibe(v) { vibe = v === "paper" ? "paper" : "space"; },
    setCalm(c) { isCalm = Boolean(c); boot(); },
  };
}
