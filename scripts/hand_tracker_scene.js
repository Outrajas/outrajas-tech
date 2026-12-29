/**
 * outrajas.tech | Dense Particle-First Right-Pinned Interactive MANO Hand (hand-tracker.html)
 *
 * - Thicker anatomical SDF-skinned hand formed completely by 9,600 blazing barycentric star particles
 * - Ultra-low-contrast faint contour lines emerge softly AFTER particles finish assembling
 * - Writes ANY custom user-typed string (auto-plays "hello" first!) with the ACTUAL live index
 *   fingertip via cursive_font.js multi-stroke LineSegments + glowing fingertip spark!
 */
import { POSES, buildHandSkinParticleMap, buildSculptedHand, computeHandJoints } from "./mano_mesh.js";
import { DEFAULT_HAND_PHRASE, buildHandwritingSegments } from "./cursive_font.js";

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
  let writeQueue = null; // string requested by user
  let activeSegs = [];
  let writeStart = null;
  let writeDur = 4.0;
  let autoHelloDone = false;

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

      // ---- Multi-stroke Cursive Handwriting Trail (LineSegments handles penUp cleanly!) ----
      const MAX_SEGS = 12000;
      const trailArr = new Float32Array(MAX_SEGS * 6);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute("position", new THREE.BufferAttribute(trailArr, 3));
      trailGeo.setDrawRange(0, 0);
      const trailMat = new THREE.LineBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.98 });
      const trailLine = new THREE.LineSegments(trailGeo, trailMat);
      scene.add(trailLine);

      const trailMatGlow = new THREE.LineBasicMaterial({ color: 0xff7338, transparent: true, opacity: 0.56 });
      const trailGlow = new THREE.LineSegments(trailGeo, trailMatGlow);
      trailGlow.position.set(0.015, -0.015, -0.01);
      scene.add(trailGlow);

      const sparkGeo = new THREE.SphereGeometry(0.075, 16, 16);
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const sparkHead = new THREE.Mesh(sparkGeo, sparkMat);
      scene.add(sparkHead);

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
      let smoothX = 2.25, smoothY = -0.32;
      const clock = new THREE.Clock();
      let raf = 0;

      const tick = () => {
        const t = clock.getElapsedTime();
        sx += (mx - sx) * 0.065;
        sy += (my - sy) * 0.065;
        waveBurst = Math.max(0, waveBurst - 0.012);

        const isPaper = vibe === "paper";
        renderer.setClearColor(isPaper ? 0xeceae2 : 0x050608, 1);

        const matP = smoothstep(0.10, 1.95, t);

        if ((!autoHelloDone && t > 1.0) || writeQueue !== null) {
          const textToWrite = writeQueue !== null ? writeQueue : DEFAULT_HAND_PHRASE;
          autoHelloDone = true;
          writeQueue = null;
          activeSegs = buildHandwritingSegments(THREE, textToWrite, window.innerWidth > 980 ? 2.75 : 1.95);
          writeDur = Math.max(1.8, Math.min(3.0, activeSegs.length * 0.0028));
          writeStart = t;
          poseName = "point";
        }

        let writing = false;
        let trailVis = 0;
        let tipTarget = null;
        let penDown = true;
        if (writeStart !== null && activeSegs.length > 0) {
          const dt = t - writeStart;
          const HOLD_END = writeDur + 7.5;
          const FADE_END = HOLD_END + 1.5;
          if (dt <= FADE_END) {
            const frac = Math.max(0, Math.min(1, dt / writeDur));
            const curCount = Math.max(1, Math.min(activeSegs.length, Math.floor(frac * activeSegs.length)));
            writing = dt <= writeDur;
            trailVis = dt <= HOLD_END ? 1.0 : Math.max(0, 1 - (dt - HOLD_END) / 1.4);

            const isWide = window.innerWidth > 980;
            const cx = isWide ? 1.72 : 0.0;
            const cy = isWide ? 0.62 : 0.76;
            const cz = 0.85;
            const sc = isWide ? 0.96 : Math.max(0.64, Math.min(0.84, window.innerWidth / 440));

            const ta = trailGeo.getAttribute("position");
            let vPtr = 0;
            for (let i = 0; i < curCount && vPtr + 1 < MAX_SEGS * 2; i += 1) {
              const seg = activeSegs[i];
              if (!seg.pen) continue;
              ta.setXYZ(vPtr, cx + seg.a.x * sc, cy + seg.a.y * sc, cz);
              ta.setXYZ(vPtr + 1, cx + seg.b.x * sc, cy + seg.b.y * sc, cz);
              vPtr += 2;
            }
            ta.needsUpdate = true;
            trailGeo.setDrawRange(0, vPtr);

            const headSeg = activeSegs[curCount - 1];
            penDown = headSeg.pen;
            tipTarget = [cx + headSeg.b.x * sc, cy + headSeg.b.y * sc, cz + (penDown ? 0 : -0.22)];
            sparkHead.position.set(tipTarget[0], tipTarget[1], tipTarget[2]);
            sparkMat.opacity = writing && penDown ? 0.96 : 0.0;
            sparkMat.color.set(isPaper ? "#c8331b" : "#ffffff");
          } else {
            trailGeo.setDrawRange(0, 0);
            sparkMat.opacity = 0;
            writeStart = null;
          }
        }
        trailMat.opacity = trailVis * (isPaper ? 0.92 : 0.98);
        trailMat.color.set(isPaper ? "#c8331b" : "#7ff6ff");
        trailMatGlow.opacity = trailVis * (isPaper ? 0.25 : 0.52);

        const target = POSES[writing ? "point" : poseName] || POSES.open;
        for (let i = 0; i < 5; i += 1) curCurls[i] += (target.curls[i] - curCurls[i]) * 0.11;
        curSpread += (target.spread - curSpread) * 0.11;
        const targetWave = writing ? 0.0 : Math.max(target.wave, waveBurst * 0.28);
        curWave += (targetWave - curWave) * 0.10;

        const joints = computeHandJoints(curCurls, curSpread, t, curWave);

        const isWide = window.innerWidth > 980;
        const baseScale = isWide ? 1.06 : Math.max(0.68, Math.min(0.88, window.innerWidth / 440));
        let targetX = (isWide ? 2.28 : 0.0) + sx * 0.28;
        let targetY = sy * 0.24 - (isWide ? 0.34 : 0.08) + Math.sin(t * 0.6) * 0.07;
        let targetZ = 0.0;

        if (writing && tipTarget) {
          const tip = joints[8];
          targetX = tipTarget[0] - tip[0] * baseScale;
          targetY = tipTarget[1] - tip[1] * baseScale;
          targetZ = tipTarget[2] - tip[2] * baseScale - 0.12;
        }
        smoothX += (targetX - smoothX) * (writing ? 0.36 : 0.09);
        smoothY += (targetY - smoothY) * (writing ? 0.36 : 0.09);

        hand.group.position.set(smoothX, smoothY, targetZ);
        hand.group.rotation.set(
          writing ? -0.10 : -sy * 0.22 + 0.08 + scrollF * 0.12,
          writing ? -0.06 : -0.26 + sx * 0.48 + Math.sin(t * 0.35) * 0.16 + scrollF * 0.38,
          writing ? 0.0 : Math.sin(t * 2.4) * (0.04 + waveBurst * 0.15),
        );
        hand.group.scale.setScalar(baseScale);

        const ghostSurf = smoothstep(1.9, 3.0, t) * (isPaper ? 0.03 : 0.08);
        const faintWire = smoothstep(2.05, 3.3, t) * (isPaper ? 0.06 : 0.048);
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
        trailGeo.dispose(); trailMat.dispose(); trailMatGlow.dispose();
        sparkGeo.dispose(); sparkMat.dispose();
        hand.dispose();
        renderer.dispose();
      };
    } catch {}
  }

  boot();

  return {
    setPose(name) { if (POSES[name]) { writeStart = null; writeQueue = null; poseName = name; } },
    triggerWave() { writeStart = null; writeQueue = null; poseName = "wave"; waveBurst = 1.0; },
    writeText(text) {
      const cleaned = String(text || DEFAULT_HAND_PHRASE).trim() || DEFAULT_HAND_PHRASE;
      autoHelloDone = true;
      writeQueue = cleaned;
      poseName = "point";
    },
    setVibe(v) { vibe = v === "paper" ? "paper" : "space"; },
    setCalm(c) { isCalm = Boolean(c); boot(); },
  };
}
