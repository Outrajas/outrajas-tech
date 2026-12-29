/**
 * outrajas.tech — Seamless Anatomical MANO-Style Hand Mesh
 *
 * Extracted once at startup (~25-45 ms) via Surface Nets over a smooth-min (smin)
 * anatomical Signed Distance Field (palm hollow, thenar/hypothenar pads, metacarpal
 * arch, interdigital thumb/finger webbing, tapered elliptical phalanges, knuckle pads,
 * domed fingertips, and wrist cuff), then rigged with real 4-influence Linear Blend
 * Skinning (LBS) over the 21 articulated landmarks — zero cylinders, zero spheres, zero seams!
 */

export const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],        // thumb   (0..3)
  [0, 5], [5, 6], [6, 7], [7, 8],        // index   (4..7)
  [0, 9], [9, 10], [10, 11], [11, 12],   // middle  (8..11)
  [0, 13], [13, 14], [14, 15], [15, 16], // ring    (12..15)
  [0, 17], [17, 18], [18, 19], [19, 20], // pinky   (16..19)
];

// Anatomical right-hand joint rest positions (cm-normalized, palm facing +Z)
export const BASE_HAND = [
  [0.00, -1.24,  0.00], // 0 wrist root
  [-0.44, -0.92,  0.12], [-0.79, -0.50,  0.22], [-1.03, -0.04,  0.28], [-1.18,  0.34,  0.32], // thumb
  [-0.48,  0.04,  0.02], [-0.55,  0.70,  0.03], [-0.58,  1.19,  0.04], [-0.60,  1.61,  0.05], // index
  [-0.12,  0.16, -0.01], [-0.12,  0.88, -0.01], [-0.12,  1.43,  0.00], [-0.12,  1.89,  0.01], // middle
  [ 0.24,  0.07, -0.01], [ 0.28,  0.74,  0.00], [ 0.31,  1.24,  0.02], [ 0.33,  1.64,  0.03], // ring
  [ 0.56, -0.13,  0.00], [ 0.65,  0.39,  0.02], [ 0.70,  0.78,  0.04], [ 0.74,  1.12,  0.06], // pinky
];

export const JOINT_RADII = [
  0.22,                         // 0 wrist
  0.175, 0.145, 0.118, 0.095,   // 1..4 thumb
  0.122, 0.104, 0.088, 0.074,   // 5..8 index
  0.126, 0.108, 0.092, 0.076,   // 9..12 middle
  0.118, 0.100, 0.086, 0.072,   // 13..16 ring
  0.102, 0.088, 0.076, 0.064,   // 17..20 pinky
];

export const POSES = {
  open:  { curls: [0.06, 0.05, 0.04, 0.06, 0.08], spread: 1.04, wave: 0.04 },
  wave:  { curls: [0.10, 0.14, 0.08, 0.15, 0.22], spread: 1.12, wave: 0.24 },
  pinch: { curls: [0.64, 0.74, 0.10, 0.16, 0.20], spread: 0.96, wave: 0.02 },
  point: { curls: [0.56, 0.02, 0.86, 0.88, 0.86], spread: 0.92, wave: 0.02 },
  grasp: { curls: [0.70, 0.90, 0.92, 0.90, 0.86], spread: 0.86, wave: 0.02 },
};

export function computeHandJoints(curls, spread, t, waveAmp) {
  const out = BASE_HAND.map(([x, y, z]) => [x, y, z]);
  const breath = Math.sin(t * 1.1) * 0.018;
  const fingers = [
    { base: 1, idxs: [2, 3, 4], curl: curls[0], isThumb: true },
    { base: 5, idxs: [6, 7, 8], curl: curls[1] },
    { base: 9, idxs: [10, 11, 12], curl: curls[2] },
    { base: 13, idxs: [14, 15, 16], curl: curls[3] },
    { base: 17, idxs: [18, 19, 20], curl: curls[4] },
  ];

  for (let fi = 0; fi < fingers.length; fi += 1) {
    const f = fingers[fi];
    const phaseWave = Math.sin(t * 2.1 - fi * 0.56) * waveAmp;
    const c = Math.max(0, Math.min(1, f.curl + phaseWave));
    const xSpread = f.isThumb ? 1 : spread;
    out[f.base][0] *= xSpread;
    let prev = [...out[f.base]];
    let cumAngle = 0;

    for (let s = 0; s < f.idxs.length; s += 1) {
      const idx = f.idxs[s];
      const origA = BASE_HAND[s === 0 ? f.base : f.idxs[s - 1]];
      const origB = BASE_HAND[idx];
      const dx = (origB[0] - origA[0]) * xSpread;
      const dy = origB[1] - origA[1];
      const dz = origB[2] - origA[2];
      const segLen = Math.hypot(dx, dy, dz);

      if (f.isThumb) {
        const ang = c * (0.44 + s * 0.24);
        const nx = dx * Math.cos(ang) + (dz + 0.14) * Math.sin(ang);
        const nz = -dx * Math.sin(ang) + dz * Math.cos(ang) + c * 0.22;
        const nlen = Math.hypot(nx, dy, nz) || 1;
        prev = [prev[0] + (nx / nlen) * segLen, prev[1] + (dy / nlen) * segLen, prev[2] + (nz / nlen) * segLen];
      } else {
        cumAngle += c * (0.56 + s * 0.26);
        const ry = dy * Math.cos(cumAngle) - dz * Math.sin(cumAngle);
        const rz = dy * Math.sin(cumAngle) + dz * Math.cos(cumAngle);
        prev = [prev[0] + dx, prev[1] + ry, prev[2] + rz + breath];
      }
      out[idx] = prev;
    }
  }
  return out;
}

// ---- Signed Distance Field primitives ----
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a, b, k) {
  return -smin(-a, -b, k);
}
function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const t = Math.max(0, Math.min(1, ((px - ax) * bax + (py - ay) * bay + (pz - az) * baz) / l2));
  const dx = px - (ax + bax * t);
  const dy = py - (ay + bay * t);
  const dz = pz - (az + baz * t);
  return Math.hypot(dx, dy, dz) - (r1 + (r2 - r1) * t);
}
function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx, y = (py - cy) / ry, z = (pz - cz) / rz;
  const k0 = Math.hypot(x, y, z);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(x / rx, y / ry, z / rz);
  return k0 * (k0 - 1.0) / k1;
}

// Continuous anatomical right-hand SDF — fuller, thicker sculpted MANO proportions
function handSDF(px, py, pz) {
  // Fuller wrist / distal forearm cuff
  let d = sdEllipsoid(px, py, pz, 0.01, -1.52, -0.02, 0.50, 0.65, 0.305);

  // Thicker sculpted palm metacarpal volume
  const palmCenter = sdEllipsoid(px, py, pz, 0.01, -0.52, -0.01, 0.70, 0.76, 0.255);
  d = smin(d, palmCenter, 0.26);

  // Strong metacarpal ridges from wrist up to MCP knuckles
  const mcTargets = [
    [BASE_HAND[5], 0.178],
    [BASE_HAND[9], 0.188],
    [BASE_HAND[13], 0.180],
    [BASE_HAND[17], 0.162],
  ];
  for (const [end, r] of mcTargets) {
    const mc = sdRoundCone(px, py, pz, end[0] * 0.45, -1.06, -0.01, end[0], end[1], end[2], 0.225, r);
    d = smin(d, mc, 0.22);
  }

  // Fuller thenar (thumb) eminence & hypothenar (pinky heel) pad on palmar side (+Z)
  const thenar = sdEllipsoid(px, py, pz, -0.40, -0.66, 0.13, 0.33, 0.40, 0.22);
  const hypo = sdEllipsoid(px, py, pz, 0.43, -0.66, 0.10, 0.25, 0.42, 0.185);
  d = smin(d, thenar, 0.20);
  d = smin(d, hypo, 0.18);

  // Subtle palmar hollow (gentler so palm stays full & substantial)
  const hollow = sdEllipsoid(px, py, pz, 0.03, -0.46, 0.42, 0.28, 0.28, 0.24);
  d = smax(d, -hollow, 0.10);

  // Thicker sculpted thumb
  let thumbD = sdRoundCone(
    px, py, pz,
    BASE_HAND[1][0], BASE_HAND[1][1], BASE_HAND[1][2],
    BASE_HAND[2][0], BASE_HAND[2][1], BASE_HAND[2][2],
    0.225, 0.172,
  );
  thumbD = smin(thumbD, sdRoundCone(px, py, pz, BASE_HAND[2][0], BASE_HAND[2][1], BASE_HAND[2][2], BASE_HAND[3][0], BASE_HAND[3][1], BASE_HAND[3][2], 0.164, 0.140), 0.068);
  thumbD = smin(thumbD, sdRoundCone(px, py, pz, BASE_HAND[3][0], BASE_HAND[3][1], BASE_HAND[3][2], BASE_HAND[4][0], BASE_HAND[4][1], BASE_HAND[4][2], 0.136, 0.112), 0.058);
  d = smin(d, thumbD, 0.18);

  // Fuller thumb-index web saddle
  const web = sdRoundCone(px, py, pz, -0.60, -0.32, 0.11, -0.49, -0.06, 0.04, 0.118, 0.095);
  d = smin(d, web, 0.14);

  // 4 thicker anatomical fingers with soft knuckle volume & interdigital webbing
  const fingerDefs = [
    [5, 6, 7, 8, [0.145, 0.125, 0.110, 0.088]],
    [9, 10, 11, 12, [0.150, 0.130, 0.114, 0.092]],
    [13, 14, 15, 16, [0.142, 0.123, 0.108, 0.086]],
    [17, 18, 19, 20, [0.122, 0.106, 0.093, 0.074]],
  ];
  for (const [j0, j1, j2, j3, rs] of fingerDefs) {
    let f = sdRoundCone(px, py, pz, BASE_HAND[j0][0], BASE_HAND[j0][1], BASE_HAND[j0][2], BASE_HAND[j1][0], BASE_HAND[j1][1], BASE_HAND[j1][2], rs[0], rs[1]);
    f = smin(f, sdRoundCone(px, py, pz, BASE_HAND[j1][0], BASE_HAND[j1][1], BASE_HAND[j1][2], BASE_HAND[j2][0], BASE_HAND[j2][1], BASE_HAND[j2][2], rs[1], rs[2]), 0.046);
    f = smin(f, sdRoundCone(px, py, pz, BASE_HAND[j2][0], BASE_HAND[j2][1], BASE_HAND[j2][2], BASE_HAND[j3][0], BASE_HAND[j3][1], BASE_HAND[j3][2], rs[2], rs[3]), 0.040);
    const knuckle = sdEllipsoid(px, py, pz, BASE_HAND[j0][0], BASE_HAND[j0][1], BASE_HAND[j0][2] - 0.055, rs[0] * 0.98, rs[0] * 0.95, rs[0] * 0.88);
    f = smin(f, knuckle, 0.062);
    d = smin(d, f, 0.095);
  }

  // Clean flat surgical cut at bottom of wrist cuff
  const cutBottom = -1.78 - py;
  return smax(d, cutBottom, 0.045);
}

function sampleNormal(x, y, z) {
  const e = 0.015;
  const nx = handSDF(x + e, y, z) - handSDF(x - e, y, z);
  const ny = handSDF(x, y + e, z) - handSDF(x, y - e, z);
  const nz = handSDF(x, y, z + e) - handSDF(x, y, z - e);
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function distToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = Math.max(1e-6, bax * bax + bay * bay + baz * baz);
  const t = Math.max(0, Math.min(1, ((px - ax) * bax + (py - ay) * bay + (pz - az) * baz) / l2));
  return Math.hypot(px - (ax + bax * t), py - (ay + bay * t), pz - (az + baz * t));
}

// Fast Naive Surface Nets extraction -> smooth organic watertight BufferGeometry + 4-bone LBS weights
let cachedRig = null;
function getHandRig(step = 0.095) {
  if (cachedRig && Math.abs(cachedRig.step - step) < 0.001) return cachedRig;

  const minX = -1.58, maxX = 1.12;
  const minY = -1.92, maxY = 2.16;
  const minZ = -0.52, maxZ = 0.64;
  const nx = Math.ceil((maxX - minX) / step) + 1;
  const ny = Math.ceil((maxY - minY) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step) + 1;

  const field = new Float32Array(nx * ny * nz);
  const gIdx = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += 1) {
    const z = minZ + k * step;
    for (let j = 0; j < ny; j += 1) {
      const y = minY + j * step;
      for (let i = 0; i < nx; i += 1) {
        field[gIdx(i, j, k)] = handSDF(minX + i * step, y, z);
      }
    }
  }

  // Locate active surface cells & compute interpolated dual vertex position
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const restPos = [];
  const restNorm = [];
  const cubeOffsets = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const cubeEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const vals = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let mask = 0;
        for (let c = 0; c < 8; c += 1) {
          const [ox, oy, oz] = cubeOffsets[c];
          const v = field[gIdx(i + ox, j + oy, k + oz)];
          vals[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (let e = 0; e < 12; e += 1) {
          const [a, b] = cubeEdges[e];
          const va = vals[a], vb = vals[b];
          if ((va < 0) === (vb < 0)) continue;
          const u = va / (va - vb);
          const oa = cubeOffsets[a], ob = cubeOffsets[b];
          sx += oa[0] + (ob[0] - oa[0]) * u;
          sy += oa[1] + (ob[1] - oa[1]) * u;
          sz += oa[2] + (ob[2] - oa[2]) * u;
          cnt += 1;
        }
        const vx = minX + (i + sx / cnt) * step;
        const vy = minY + (j + sy / cnt) * step;
        const vz = minZ + (k + sz / cnt) * step;
        // One tiny projection step toward zero-isosurface for silky smooth curvature!
        const [gnx, gny, gnz] = sampleNormal(vx, vy, vz);
        const d0 = handSDF(vx, vy, vz);
        const px = vx - gnx * d0 * 0.72;
        const py = vy - gny * d0 * 0.72;
        const pz = vz - gnz * d0 * 0.72;

        const vid = restPos.length / 3;
        cellVert[gIdx(i, j, k)] = vid;
        restPos.push(px, py, pz);
        restNorm.push(gnx, gny, gnz);
      }
    }
  }

  // Emit outward-oriented quads -> triangles across every sign-changing grid edge
  const indices = [];
  const pushQuad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Check orientation against average analytical SDF normal
    const ax = restPos[a * 3], ay = restPos[a * 3 + 1], az = restPos[a * 3 + 2];
    const e1x = restPos[b * 3] - ax, e1y = restPos[b * 3 + 1] - ay, e1z = restPos[b * 3 + 2] - az;
    const e2x = restPos[c * 3] - ax, e2y = restPos[c * 3 + 1] - ay, e2z = restPos[c * 3 + 2] - az;
    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;
    const dot = cx * restNorm[a * 3] + cy * restNorm[a * 3 + 1] + cz * restNorm[a * 3 + 2];
    if (dot >= 0) {
      indices.push(a, b, c, a, c, d);
    } else {
      indices.push(a, c, b, a, d, c);
    }
  };

  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const v0 = field[gIdx(i, j, k)] < 0;
        if (v0 !== (field[gIdx(i + 1, j, k)] < 0)) {
          pushQuad(cellVert[gIdx(i, j - 1, k - 1)], cellVert[gIdx(i, j, k - 1)], cellVert[gIdx(i, j, k)], cellVert[gIdx(i, j - 1, k)]);
        }
        if (v0 !== (field[gIdx(i, j + 1, k)] < 0)) {
          pushQuad(cellVert[gIdx(i - 1, j, k - 1)], cellVert[gIdx(i - 1, j, k)], cellVert[gIdx(i, j, k)], cellVert[gIdx(i, j, k - 1)]);
        }
        if (v0 !== (field[gIdx(i, j, k + 1)] < 0)) {
          pushQuad(cellVert[gIdx(i - 1, j - 1, k)], cellVert[gIdx(i, j - 1, k)], cellVert[gIdx(i, j, k)], cellVert[gIdx(i - 1, j, k)]);
        }
      }
    }
  }

  // Compute smooth 4-influence Linear Blend Skinning weights (rigid palm root = bone -1/wrist, fingers = BONES)
  const vCount = restPos.length / 3;
  const boneIdx = new Uint8Array(vCount * 4);
  const boneW = new Float32Array(vCount * 4);
  const palmBones = new Set([0, 4, 8, 12, 16]); // metacarpals stay mostly rigid with palm root

  for (let v = 0; v < vCount; v += 1) {
    const px = restPos[v * 3], py = restPos[v * 3 + 1], pz = restPos[v * 3 + 2];
    const dists = [];
    for (let b = 0; b < BONES.length; b += 1) {
      const [ja, jb] = BONES[b];
      const pa = BASE_HAND[ja], pb = BASE_HAND[jb];
      let dd = distToSegment(px, py, pz, pa[0], pa[1], pa[2], pb[0], pb[1], pb[2]);
      // Encourage clean palm rigidity below the knuckle arch
      if (palmBones.has(b) && py < 0.08) dd *= 0.82;
      if (!palmBones.has(b) && py < -0.55) dd += 0.45;
      dists.push([b, dd]);
    }
    dists.sort((a, b) => a[1] - b[1]);
    let wSum = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = 1 / Math.pow(dists[k][1] + 0.085, 3.8);
      boneIdx[v * 4 + k] = dists[k][0];
      boneW[v * 4 + k] = w;
      wSum += w;
    }
    for (let k = 0; k < 4; k += 1) boneW[v * 4 + k] /= wSum;
  }

  cachedRig = {
    step,
    vCount,
    restPos: new Float32Array(restPos),
    restNorm: new Float32Array(restNorm),
    indices: new Uint32Array(indices),
    boneIdx,
    boneW,
  };
  return cachedRig;
}

/**
 * Fresnel rim-lit obsidian glass ShaderMaterial with anatomical scanline contour shimmer.
 */
export function createHandSurfaceMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uCore: { value: new THREE.Color("#ff5a1f") },
      uTip: { value: new THREE.Color("#4dbbcc") },
      uBase: { value: new THREE.Color("#0e131b") },
      uPaper: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vHeight;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vHeight = clamp((position.y + 1.65) / 3.6, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uTip;
      uniform vec3 uBase;
      uniform float uPaper;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vHeight;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormalW);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.05);

        vec3 L1 = normalize(vec3(0.65, 0.85, 0.95));
        vec3 L2 = normalize(vec3(-0.85, -0.15, 0.45));
        vec3 L3 = normalize(vec3(0.10, -0.80, 0.60));
        float diff = clamp(dot(N, L1), 0.0, 1.0) * 0.56 + clamp(dot(N, L2), 0.0, 1.0) * 0.30 + clamp(dot(N, L3), 0.0, 1.0) * 0.16;
        vec3 H1 = normalize(L1 + V);
        float spec = pow(clamp(dot(N, H1), 0.0, 1.0), 32.0) * 0.85;

        // Subtle anatomical contour sweep across hand height
        float scan = smoothstep(0.92, 1.0, sin(vHeight * 28.0 - uTime * 2.1)) * 0.24;
        float grad = clamp(vHeight + 0.06 * sin(uTime * 0.8 + vWorldPos.x * 2.0), 0.0, 1.0);
        vec3 rimColor = mix(uCore, uTip, grad);

        vec3 darkShade = uBase * (0.95 + diff * 1.45) + rimColor * (fresnel * 1.35 + spec * 0.9 + scan);
        vec3 paperShade = mix(vec3(0.84, 0.82, 0.77), rimColor, fresnel * 0.88 + diff * 0.16 + scan * 0.4);
        vec3 col = mix(darkShade, paperShade, uPaper);

        gl_FragColor = vec4(col, uOpacity * (0.90 + fresnel * 0.10));
      }
    `,
  });
}

/**
 * Builds the continuous LBS-deformable organic MANO-style hand mesh + wireframe contour shell.
 */
export function buildSculptedHand(THREE, step = 0.095) {
  const rig = getHandRig(step);
  const group = new THREE.Group();

  const dynPos = new Float32Array(rig.restPos);
  const dynNorm = new Float32Array(rig.restNorm);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(dynPos, 3);
  const normAttr = new THREE.BufferAttribute(dynNorm, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", posAttr);
  geo.setAttribute("normal", normAttr);
  geo.setIndex(new THREE.BufferAttribute(rig.indices, 1));

  const surfMat = createHandSurfaceMaterial(THREE);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x4dbbcc,
    wireframe: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const skinMesh = new THREE.Mesh(geo, surfMat);
  const wireMesh = new THREE.Mesh(geo, wireMat);
  wireMesh.scale.setScalar(1.004);
  group.add(skinMesh, wireMesh);

  // Reusable LBS transform scratch objects
  const vRestDir = new THREE.Vector3();
  const vCurDir = new THREE.Vector3();
  const qTmp = new THREE.Quaternion();
  const mTmp = new THREE.Matrix4();
  const boneMats = Array.from({ length: BONES.length }, () => new Float32Array(12)); // 3x4 affine

  function updateBoneTransforms(joints) {
    for (let b = 0; b < BONES.length; b += 1) {
      const [ja, jb] = BONES[b];
      const ra = BASE_HAND[ja], rb = BASE_HAND[jb];
      const ca = joints[ja], cb = joints[jb];
      vRestDir.set(rb[0] - ra[0], rb[1] - ra[1], rb[2] - ra[2]).normalize();
      vCurDir.set(cb[0] - ca[0], cb[1] - ca[1], cb[2] - ca[2]).normalize();
      qTmp.setFromUnitVectors(vRestDir, vCurDir);
      mTmp.makeRotationFromQuaternion(qTmp);
      const e = mTmp.elements;
      // Store R and t = ca - R * ra
      const m = boneMats[b];
      m[0] = e[0]; m[1] = e[4]; m[2] = e[8];
      m[3] = e[1]; m[4] = e[5]; m[5] = e[9];
      m[6] = e[2]; m[7] = e[6]; m[8] = e[10];
      m[9]  = ca[0] - (m[0] * ra[0] + m[1] * ra[1] + m[2] * ra[2]);
      m[10] = ca[1] - (m[3] * ra[0] + m[4] * ra[1] + m[5] * ra[2]);
      m[11] = ca[2] - (m[6] * ra[0] + m[7] * ra[1] + m[8] * ra[2]);
    }
  }

  function skinVertices() {
    const { vCount, restPos, restNorm, boneIdx, boneW } = rig;
    for (let v = 0; v < vCount; v += 1) {
      const i3 = v * 3;
      const i4 = v * 4;
      const rx = restPos[i3], ry = restPos[i3 + 1], rz = restPos[i3 + 2];
      const rnx = restNorm[i3], rny = restNorm[i3 + 1], rnz = restNorm[i3 + 2];
      let ox = 0, oy = 0, oz = 0;
      let onx = 0, ony = 0, onz = 0;

      for (let k = 0; k < 4; k += 1) {
        const w = boneW[i4 + k];
        if (w < 0.002) continue;
        const m = boneMats[boneIdx[i4 + k]];
        ox += w * (m[0] * rx + m[1] * ry + m[2] * rz + m[9]);
        oy += w * (m[3] * rx + m[4] * ry + m[5] * rz + m[10]);
        oz += w * (m[6] * rx + m[7] * ry + m[8] * rz + m[11]);
        onx += w * (m[0] * rnx + m[1] * rny + m[2] * rnz);
        ony += w * (m[3] * rnx + m[4] * rny + m[5] * rnz);
        onz += w * (m[6] * rnx + m[7] * rny + m[8] * rnz);
      }
      dynPos[i3] = ox; dynPos[i3 + 1] = oy; dynPos[i3 + 2] = oz;
      const nl = Math.hypot(onx, ony, onz) || 1;
      dynNorm[i3] = onx / nl; dynNorm[i3 + 1] = ony / nl; dynNorm[i3 + 2] = onz / nl;
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  }

  // Initial rest pass
  updateBoneTransforms(BASE_HAND);
  skinVertices();

  return {
    group,
    getSkinnedPositions: () => dynPos,
    getVertexCount: () => rig.vCount,
    getIndices: () => rig.indices,
    update(joints, t, surfOpacity, wireOpacity, vibe = "space") {
      const isPaper = vibe === "paper";
      surfMat.uniforms.uOpacity.value = surfOpacity;
      surfMat.uniforms.uTime.value = t;
      surfMat.uniforms.uPaper.value = isPaper ? 1.0 : 0.0;
      surfMat.uniforms.uCore.value.set(isPaper ? "#c8331b" : "#ff5a1f");
      surfMat.uniforms.uTip.value.set(isPaper ? "#16150f" : "#4dbbcc");

      wireMat.opacity = wireOpacity;
      wireMat.color.set(isPaper ? "#16150f" : "#4dbbcc");

      updateBoneTransforms(joints);
      skinVertices();
      group.visible = surfOpacity > 0.005 || wireOpacity > 0.005;
    },
    dispose() {
      geo.dispose();
      surfMat.dispose();
      wireMat.dispose();
    },
  };
}

/**
 * Area-weighted barycentric triangle surface sampler over the REAL organic SDF skin mesh.
 * Produces silky-uniform, dense particle coverage across palm hollow, webbing, knuckles,
 * and fingertips with zero vertex-grid striping!
 */
export function buildHandSkinParticleMap(count, restPos, indices, rng) {
  const triCount = Math.floor(indices.length / 3);
  const cdf = new Float64Array(triCount);
  let totalArea = 0;

  for (let t = 0; t < triCount; t += 1) {
    const a = indices[t * 3] * 3;
    const b = indices[t * 3 + 1] * 3;
    const c = indices[t * 3 + 2] * 3;
    const abx = restPos[b] - restPos[a], aby = restPos[b + 1] - restPos[a + 1], abz = restPos[b + 2] - restPos[a + 2];
    const acx = restPos[c] - restPos[a], acy = restPos[c + 1] - restPos[a + 1], acz = restPos[c + 2] - restPos[a + 2];
    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    totalArea += 0.5 * Math.hypot(cx, cy, cz);
    cdf[t] = totalArea;
  }

  const vA = new Uint32Array(count);
  const vB = new Uint32Array(count);
  const vC = new Uint32Array(count);
  const wA = new Float32Array(count);
  const wB = new Float32Array(count);
  const wC = new Float32Array(count);
  const jitter = new Float32Array(count * 3);
  const mixVals = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    // Binary search cumulative area
    const target = rng() * totalArea;
    let lo = 0, hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const a = indices[lo * 3], b = indices[lo * 3 + 1], c = indices[lo * 3 + 2];
    let r1 = Math.sqrt(rng());
    let r2 = rng();
    const u = 1 - r1;
    const v = r1 * (1 - r2);
    const w = r1 * r2;

    vA[i] = a; vB[i] = b; vC[i] = c;
    wA[i] = u; wB[i] = v; wC[i] = w;
    const j3 = i * 3;
    jitter[j3] = (rng() - 0.5) * 0.018;
    jitter[j3 + 1] = (rng() - 0.5) * 0.018;
    jitter[j3 + 2] = (rng() - 0.5) * 0.018;
    const y = u * restPos[a * 3 + 1] + v * restPos[b * 3 + 1] + w * restPos[c * 3 + 1];
    mixVals[i] = Math.min(1, Math.max(0, (y + 1.65) / 3.55));
  }
  return { vA, vB, vC, wA, wB, wC, jitter, mixVals };
}
