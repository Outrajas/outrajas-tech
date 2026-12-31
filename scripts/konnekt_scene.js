/**
 * outrajas.tech | Clean, Focused Right-Anchored 3D Backdrop for konnekt.html
 *
 * Crisp & uncluttered on the unblurred RIGHT side while scrolling:
 *   - Upper scroll: sharper real web pages gliding cleanly into the fetch pipeline (no messy wires)
 *   - Mid/Lower:    architectural 40-node People Identity & Enrichment graph with LARGE crisp
 *                   jewel nodes, clean thin radial links, and 8 calm deliberate signal beads
 *   - Lower scroll: Deep Chunk Extraction Gate slabs (cyan clean / amber deflected)
 */

import { getLocal } from "./storage.js?v=257";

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

export function initKonnektBackdrop(canvas) {
  if (!canvas) return { setVibe() {}, setCalm() {} };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isCalm = reduced || getLocal("outrajas-perf") === "calm";
  let vibe = document.documentElement.getAttribute("data-vibe") || "space";
  let destroy = null;

  async function boot() {
    if (destroy) { destroy(); destroy = null; }
    if (isCalm) return;

    try {
      const THREE = await import("../vendor/three-0.160.0.module.min.js");
      if (isCalm) return;

      let pageEntries = [];
      try {
        const res = await fetch("./assets/pages/index.json");
        if (res.ok) pageEntries = (await res.json()).pages || [];
      } catch {}

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: "default" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x050608, 1);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 75);
      camera.position.set(0, 0, 8.2);

      const stage = new THREE.Group();
      scene.add(stage);

      const rng = mulberry32(47832026);

      // 1) Crisp real web pages gliding cleanly (NO messy crisscrossing straight wires!)
      const pageGroup = new THREE.Group();
      stage.add(pageGroup);
      const loader = new THREE.TextureLoader();
      const pGeoPlane = new THREE.PlaneGeometry(3.5, 2.18);
      const pageMats = [];
      const pageMeshes = [];
      const nPages = Math.min(10, Math.max(6, pageEntries.length));
      for (let i = 0; i < nPages; i += 1) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x20242c, transparent: true, opacity: 0.80, side: THREE.DoubleSide });
        if (pageEntries[i]?.file) {
          loader.load(pageEntries[i].file, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            mat.map = tex;
            mat.color.set(0xffffff);
            mat.needsUpdate = true;
          });
        }
        const m = new THREE.Mesh(pGeoPlane, mat);
        m.userData = {
          phase: i / nPages,
          laneX: (i % 2 === 0 ? -0.9 : 1.15) + (rng() - 0.5) * 0.7,
          laneY: (rng() - 0.5) * 2.8,
        };
        pageGroup.add(m);
        pageMats.push(mat);
        pageMeshes.push(m);
      }

      // 2) Clean Architectural 38-Node People Identity Graph (MUCH larger jewel nodes, clean hierarchy!)
      const graphGroup = new THREE.Group();
      stage.add(graphGroup);
      const gNodes = [];
      const gEdges = [];

      // 6 large core Company hubs in an open balanced ring
      const CORE_N = 6;
      for (let i = 0; i < CORE_N; i += 1) {
        const a = (i / CORE_N) * Math.PI * 2 + 0.25;
        gNodes.push({
          x: Math.cos(a) * 1.65,
          y: Math.sin(a) * 1.18,
          z: Math.sin(a * 2) * 0.55,
          tier: 0,
        });
        gEdges.push([i, (i + 1) % CORE_N]); // clean hexagon backbone
      }
      // 12 Person / Role satellites branching cleanly outward from each Company
      for (let i = 0; i < CORE_N; i += 1) {
        const p = gNodes[i];
        const baseAng = (i / CORE_N) * Math.PI * 2 + 0.25;
        for (let k = -1; k <= 1; k += 2) {
          const a = baseAng + k * 0.32;
          const r = 1.45 + rng() * 0.35;
          const idx = gNodes.length;
          gNodes.push({
            x: p.x + Math.cos(a) * r,
            y: p.y + Math.sin(a) * r * 0.85,
            z: p.z + (rng() - 0.5) * 1.0,
            tier: 1,
          });
          gEdges.push([i, idx]);
        }
      }
      // 18 Verified Contact / Evidence outer nodes (1 clean leaf each!)
      for (let i = 0; i < 18; i += 1) {
        const parentIdx = CORE_N + (i % 12);
        const p = gNodes[parentIdx];
        const ang = Math.atan2(p.y, p.x) + (rng() - 0.5) * 0.45;
        const r = 0.95 + rng() * 0.35;
        const idx = gNodes.length;
        gNodes.push({
          x: p.x + Math.cos(ang) * r,
          y: p.y + Math.sin(ang) * r * 0.85,
          z: p.z + (rng() - 0.5) * 0.75,
          tier: 2,
        });
        gEdges.push([parentIdx, idx]);
      }

      const nGeo = new THREE.SphereGeometry(0.15, 22, 22);
      const nMeshes = gNodes.map((n) => {
        const col = n.tier === 0 ? 0xc49a52 : n.tier === 1 ? 0xe8e3d6 : 0x9ca3aa;
        const m = new THREE.Mesh(nGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 }));
        m.position.set(n.x, n.y, n.z);
        m.scale.setScalar(n.tier === 0 ? 1.95 : n.tier === 1 ? 1.30 : 0.88);
        graphGroup.add(m);
        return m;
      });
      // Soft concentric ring halo around core Company hubs for unmistakable sci-fi hierarchy
      const haloGeo = new THREE.RingGeometry(0.36, 0.40, 32);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xc49a52, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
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
      // Quiet, clean architectural graph - NO jumping dots, NO frantic blinking beads!
      const eMat = new THREE.LineBasicMaterial({ color: 0x9ca3aa, transparent: true, opacity: 0.22 });
      graphGroup.add(new THREE.LineSegments(eGeo, eMat));

      // 3) Clean Deep Chunk Processing Stream + Vertical Extraction Gate
      const chunkGroup = new THREE.Group();
      stage.add(chunkGroup);
      const CHUNK_N = 36;
      const chunkGeo = new THREE.BoxGeometry(0.76, 0.075, 0.26);
      const chunks = Array.from({ length: CHUNK_N }, (_, i) => {
        const isKeep = rng() > 0.34;
        const m = new THREE.Mesh(
          chunkGeo,
          new THREE.MeshBasicMaterial({ color: isKeep ? 0x9ca3aa : 0xc49a52, transparent: true, opacity: 0.80 }),
        );
        m.userData = {
          phase: i / CHUNK_N,
          speed: 0.095 + rng() * 0.055,
          laneY: (rng() - 0.5) * 3.8,
          laneZ: (rng() - 0.5) * 2.0,
          isKeep,
        };
        chunkGroup.add(m);
        return m;
      });
      const gateGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.03, 5.2));
      const gateMat = new THREE.LineBasicMaterial({ color: 0xc49a52, transparent: true, opacity: 0.78 });
      chunkGroup.add(new THREE.LineSegments(gateGeo, gateMat));

      const resize = () => {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      window.addEventListener("resize", resize);

      let mx = 0, my = 0, scrollF = 0;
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

      const clock = new THREE.Clock();
      let raf = 0;
      const tick = () => {
        const t = clock.getElapsedTime();
        const isPaper = vibe === "paper";
        renderer.setClearColor(isPaper ? 0xeceae2 : 0x050608, 1);

        // Anchor entire 3D animation cleanly on the open RIGHT side on desktop!
        const isWide = window.innerWidth > 980;
        const targetStageX = isWide ? 2.15 : 0.0;
        stage.position.x += (targetStageX - stage.position.x) * 0.08;
        stage.scale.setScalar(isWide ? 0.92 : 0.72);

        camera.position.x += (mx * 0.35 - camera.position.x) * 0.05;
        camera.position.y += (my * 0.25 - camera.position.y) * 0.05;
        camera.lookAt(stage.position.x * 0.3, 0, 0);

        const pageVis = 1 - smoothstep(0.18, 0.42, scrollF);
        const graphVis = smoothstep(0.16, 0.40, scrollF) * 0.95 + 0.12;
        const chunkVis = smoothstep(0.46, 0.74, scrollF);

        pageGroup.visible = pageVis > 0.02;
        pageMeshes.forEach((m) => {
          const u = (m.userData.phase + t * 0.04 + scrollF * 0.35) % 1;
          m.position.set(m.userData.laneX, m.userData.laneY, -9.5 + u * 13.0);
          m.rotation.y = Math.sin(t * 0.18 + m.userData.phase * 5) * 0.18 - 0.14;
          m.material.opacity = pageVis * smoothstep(0, 0.18, u) * (1 - smoothstep(0.76, 1.0, u)) * (isPaper ? 0.46 : 0.84);
        });

        graphGroup.rotation.y = t * 0.075 + scrollF * 0.45 + mx * 0.14;
        graphGroup.rotation.x = Math.sin(t * 0.14) * 0.06 + my * 0.08;
        nMeshes.forEach((m) => { m.material.opacity = graphVis * (isPaper ? 0.78 : 0.96); });
        halos.forEach((h) => { h.lookAt(camera.position); });
        haloMat.opacity = graphVis * 0.35;
        haloMat.color.set(isPaper ? "#8f6520" : "#c49a52");
        eMat.opacity = graphVis * (isPaper ? 0.14 : 0.22);
        eMat.color.set(isPaper ? "#171612" : "#9ca3aa");

        chunkGroup.visible = chunkVis > 0.02;
        chunks.forEach((ch) => {
          const ud = ch.userData;
          const u = (ud.phase + t * ud.speed) % 1;
          const x = -3.8 + u * 7.6;
          let y = ud.laneY;
          if (x > 0 && !ud.isKeep) y -= Math.pow(x * 0.56, 1.45);
          ch.position.set(x, y, ud.laneZ);
          ch.rotation.z = x > 0 && !ud.isKeep ? -0.32 : 0;
          ch.material.opacity = chunkVis * smoothstep(0, 0.12, u) * (1 - smoothstep(0.86, 1.0, u)) * (isPaper ? 0.52 : 0.80);
        });
        gateMat.opacity = chunkVis * 0.82;

        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      destroy = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", onScroll);
        pGeoPlane.dispose(); pageMats.forEach((m) => { m.map?.dispose(); m.dispose(); });
        nGeo.dispose(); haloGeo.dispose(); haloMat.dispose();
        eGeo.dispose(); eMat.dispose();
        chunkGeo.dispose(); gateGeo.dispose(); gateMat.dispose();
        renderer.dispose();
      };
    } catch {}
  }

  boot();
  const rewind = () => {
    boot();
  };
  window.addEventListener("outrajas:rewind", rewind);

  return {
    rewind,
    setVibe(v) { vibe = v === "paper" ? "paper" : "space"; },
    setCalm(c) { isCalm = Boolean(c); boot(); },
  };
}
