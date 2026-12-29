/**
 * outrajas.tech | Lightweight Floating MANO Mesh Greeting Writer
 *
 * Mounts on secondary pages (konnekt, archive, explorations, non-gsft step)
 * so every page greets visitors with the live 3D particle MANO mesh rapidly
 * writing DEFAULT_HAND_PHRASE, holding briefly, then fading and disposing GPU
 * resources cleanly with zero pointer blocking or permanent clutter.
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

export function mountManoGreeter({ phrase = DEFAULT_HAND_PHRASE } = {}) {
  if (typeof window === "undefined") return () => {};
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || localStorage.getItem("outrajas-perf") === "calm") return () => {};
  if (document.getElementById("manoGreeterOverlay")) return () => {};

  const host = document.createElement("div");
  host.id = "manoGreeterOverlay";
  host.className = "mano-greeter";
  host.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  canvas.className = "mano-greeter-canvas";
  host.appendChild(canvas);
  document.body.appendChild(host);

  let disposed = false;
  let cleanup = () => {};

  (async () => {
    try {
      const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js");
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1.4, 0.1, 30);
      camera.position.set(0, -0.02, 5.9);

      const hand = buildSculptedHand(THREE, 0.088);
      scene.add(hand.group);

      const rng = mulberry32(20261230);
      const P_COUNT = 2600;
      const skinMap = buildHandSkinParticleMap(P_COUNT, hand.getSkinnedPositions(), hand.getIndices(), rng);
      const pPos = new Float32Array(P_COUNT * 3);
      const pSize = new Float32Array(P_COUNT);
      for (let i = 0; i < P_COUNT; i += 1) pSize[i] = 2.0 + rng() * 1.9;

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute("aMix", new THREE.BufferAttribute(skinMap.mixVals, 1));
      pGeo.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1));

      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uInside: { value: new THREE.Color("#ff7338") },
          uOutside: { value: new THREE.Color("#68f0ff") },
          uDpr: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uAlpha: { value: 1.0 },
        },
        vertexShader: `
          attribute float aMix;
          attribute float aSize;
          uniform float uDpr;
          varying float vMix;
          void main() {
            vMix = aMix;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * uDpr * (5.2 / max(1.2, -mv.z)), 1.2, 10.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uInside;
          uniform vec3 uOutside;
          uniform float uAlpha;
          varying float vMix;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            float s = pow(smoothstep(0.5, 0.02, d), 1.35);
            vec3 warmMid = vec3(1.0, 0.94, 0.84);
            vec3 col = vMix < 0.48
              ? mix(uInside, warmMid, vMix / 0.48 * 0.58)
              : mix(mix(uInside, warmMid, 0.58), uOutside, (vMix - 0.48) / 0.52);
            gl_FragColor = vec4(col, s * uAlpha * 0.92);
          }
        `,
      });
      scene.add(new THREE.Points(pGeo, pMat));

      const segs = buildHandwritingSegments(THREE, phrase, 3.4);
      const tArr = new Float32Array(segs.length * 6);
      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute("position", new THREE.BufferAttribute(tArr, 3));
      tGeo.setDrawRange(0, 0);
      const tMat = new THREE.LineBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.98 });
      const tLine = new THREE.LineSegments(tGeo, tMat);
      scene.add(tLine);

      const tGlowMat = new THREE.LineBasicMaterial({ color: 0xff7338, transparent: true, opacity: 0.52 });
      const tGlow = new THREE.LineSegments(tGeo, tGlowMat);
      tGlow.position.set(0.015, -0.015, -0.01);
      scene.add(tGlow);

      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
      );
      scene.add(spark);

      const resize = () => {
        const w = Math.max(120, host.clientWidth || 360);
        const h = Math.max(90, host.clientHeight || 220);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        pMat.uniforms.uDpr.value = Math.min(window.devicePixelRatio || 1, 2);
      };
      resize();
      window.addEventListener("resize", resize);

      const WRITE_START = 0.25;
      const WRITE_DUR = 2.6;
      const HOLD_END = WRITE_START + WRITE_DUR + 5.8;
      const FADE_END = HOLD_END + 1.25;

      const curCurls = [...POSES.point.curls];
      let smoothX = 0, smoothY = -0.35;
      const clock = new THREE.Clock();
      let raf = 0;

      const finish = () => {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.removeEventListener("scroll", onScrollHide);
        pGeo.dispose(); pMat.dispose();
        tGeo.dispose(); tMat.dispose(); tGlowMat.dispose();
        spark.geometry.dispose(); spark.material.dispose();
        hand.dispose();
        renderer.dispose();
        host.remove();
      };
      const onScrollHide = () => {
        if (window.scrollY > 140) finish();
      };
      window.addEventListener("scroll", onScrollHide, { passive: true });
      cleanup = finish;

      const tick = () => {
        if (disposed) return;
        const t = clock.getElapsedTime();
        if (t > FADE_END) {
          finish();
          return;
        }
        const vibe = document.documentElement.getAttribute("data-vibe") || "space";
        const isPaper = vibe === "paper";
        const enter = smoothstep(0.0, 0.35, t);
        const exit = t <= HOLD_END ? 1.0 : Math.max(0, 1 - (t - HOLD_END) / (FADE_END - HOLD_END));
        const vis = enter * exit;
        host.style.opacity = String(vis.toFixed(3));

        const dt = t - WRITE_START;
        let writing = false;
        let tipTarget = [0, 0, 0.85];
        if (dt >= 0 && segs.length > 0) {
          const frac = Math.max(0, Math.min(1, dt / WRITE_DUR));
          const curCount = Math.max(1, Math.min(segs.length, Math.floor(frac * segs.length)));
          writing = dt <= WRITE_DUR;

          const cy = 0.92;
          const cz = 0.85;
          const sc = 0.90;
          const ta = tGeo.getAttribute("position");
          let vPtr = 0;
          for (let i = 0; i < curCount; i += 1) {
            const s = segs[i];
            if (!s.pen) continue;
            ta.setXYZ(vPtr, s.a.x * sc, cy + s.a.y * sc, cz);
            ta.setXYZ(vPtr + 1, s.b.x * sc, cy + s.b.y * sc, cz);
            vPtr += 2;
          }
          ta.needsUpdate = true;
          tGeo.setDrawRange(0, vPtr);

          const hd = segs[curCount - 1];
          tipTarget = [hd.b.x * sc, cy + hd.b.y * sc, cz + (hd.pen ? 0 : -0.18)];
          spark.position.set(tipTarget[0], tipTarget[1], tipTarget[2]);
          spark.material.opacity = writing && hd.pen ? 0.95 : 0.0;
          spark.material.color.set(isPaper ? "#c8331b" : "#ffffff");
        }

        tMat.color.set(isPaper ? "#c8331b" : "#7ff6ff");
        tMat.opacity = vis * (isPaper ? 0.92 : 0.98);
        tGlowMat.opacity = vis * (isPaper ? 0.22 : 0.52);

        const pose = writing ? POSES.point : POSES.open;
        for (let i = 0; i < 5; i += 1) curCurls[i] += (pose.curls[i] - curCurls[i]) * 0.14;
        const joints = computeHandJoints(curCurls, pose.spread, t, writing ? 0.0 : 0.05);
        const hScale = 0.72;
        let tx = 0.15, ty = -0.58, tz = -0.25;
        if (writing) {
          const tip = joints[8];
          tx = tipTarget[0] - tip[0] * hScale;
          ty = tipTarget[1] - tip[1] * hScale;
          tz = tipTarget[2] - tip[2] * hScale - 0.1;
        }
        smoothX += (tx - smoothX) * 0.42;
        smoothY += (ty - smoothY) * 0.42;
        hand.group.position.set(smoothX, smoothY, tz);
        hand.group.rotation.set(writing ? -0.1 : 0.06, writing ? -0.06 : -0.22, 0);
        hand.group.scale.setScalar(hScale);
        hand.update(joints, t, vis * (isPaper ? 0.025 : 0.065), vis * (isPaper ? 0.05 : 0.04), vibe);
        hand.group.updateMatrixWorld();

        const hm = hand.group.matrixWorld.elements;
        const dynSkin = hand.getSkinnedPositions();
        const pp = pGeo.getAttribute("position");
        const { vA, vB, vC, wA, wB, wC, jitter } = skinMap;
        for (let i = 0; i < P_COUNT; i += 1) {
          const i3 = i * 3;
          const a3 = vA[i] * 3, b3 = vB[i] * 3, c3 = vC[i] * 3;
          const ua = wA[i], ub = wB[i], uc = wC[i];
          const lx = ua * dynSkin[a3] + ub * dynSkin[b3] + uc * dynSkin[c3] + jitter[i3];
          const ly = ua * dynSkin[a3 + 1] + ub * dynSkin[b3 + 1] + uc * dynSkin[c3 + 1] + jitter[i3 + 1];
          const lz = ua * dynSkin[a3 + 2] + ub * dynSkin[b3 + 2] + uc * dynSkin[c3 + 2] + jitter[i3 + 2];
          pp.setXYZ(
            i,
            hm[0] * lx + hm[4] * ly + hm[8] * lz + hm[12],
            hm[1] * lx + hm[5] * ly + hm[9] * lz + hm[13],
            hm[2] * lx + hm[6] * ly + hm[10] * lz + hm[14],
          );
        }
        pp.needsUpdate = true;

        pMat.uniforms.uInside.value.set(isPaper ? "#c8331b" : "#ff7338");
        pMat.uniforms.uOutside.value.set(isPaper ? "#16150f" : "#68f0ff");
        pMat.uniforms.uAlpha.value = vis * (isPaper ? 0.72 : 1.0);
        pMat.blending = isPaper ? THREE.NormalBlending : THREE.AdditiveBlending;

        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } catch {
      host.remove();
    }
  })();

  return () => cleanup();
}
