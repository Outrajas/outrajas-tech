/**
 * outrajas.tech | Procedural Single-Stroke Script / Cursive Handwriting Engine
 *
 * Converts ANY short text string (a–z, 0–9, space, punctuation) into smooth
 * 3D Catmull-Rom stroke polylines with penDown flags so the live 3D particle
 * hand can physically trace arbitrary user-typed words with its index finger!
 * Includes a bespoke hero cursive template for "hello".
 */

// Normalized glyph strokes in [0..1] width x [0..1] height (baseline y = 0, x-height = 0.56, ascender = 1.0, descender = -0.35)
const GLYPHS = {
  a: { w: 0.72, s: [[[0.62,0.52],[0.36,0.58],[0.10,0.40],[0.08,0.12],[0.32,0.0],[0.60,0.18],[0.64,0.52],[0.64,0.02],[0.76,0.04]]] },
  b: { w: 0.68, s: [[[0.10,1.0],[0.10,0.0],[0.14,0.42],[0.42,0.58],[0.64,0.38],[0.60,0.10],[0.34,0.0],[0.10,0.14]]] },
  c: { w: 0.62, s: [[[0.58,0.46],[0.38,0.58],[0.12,0.42],[0.10,0.14],[0.34,0.0],[0.60,0.10]]] },
  d: { w: 0.70, s: [[[0.62,0.46],[0.36,0.58],[0.10,0.40],[0.10,0.12],[0.34,0.0],[0.62,0.20],[0.62,1.0],[0.62,0.02],[0.72,0.04]]] },
  e: { w: 0.64, s: [[[0.08,0.28],[0.56,0.32],[0.54,0.50],[0.32,0.58],[0.10,0.42],[0.12,0.12],[0.36,0.0],[0.60,0.10]]] },
  f: { w: 0.52, s: [[[0.48,0.92],[0.30,1.0],[0.18,0.78],[0.18,0.0]], [[0.04,0.52],[0.46,0.52]]] },
  g: { w: 0.68, s: [[[0.62,0.52],[0.36,0.58],[0.10,0.40],[0.10,0.12],[0.34,0.0],[0.60,0.20],[0.62,0.52],[0.62,-0.22],[0.40,-0.36],[0.12,-0.28]]] },
  h: { w: 0.68, s: [[[0.10,1.0],[0.10,0.0],[0.14,0.38],[0.40,0.58],[0.60,0.42],[0.62,0.0],[0.70,0.04]]] },
  i: { w: 0.34, s: [[[0.16,0.54],[0.16,0.02],[0.26,0.04]], [[0.16,0.82],[0.16,0.86]]] },
  j: { w: 0.40, s: [[[0.26,0.54],[0.26,-0.22],[0.14,-0.36],[0.02,-0.28]], [[0.26,0.82],[0.26,0.86]]] },
  k: { w: 0.64, s: [[[0.10,1.0],[0.10,0.0]], [[0.56,0.54],[0.12,0.24],[0.58,0.0]]] },
  l: { w: 0.38, s: [[[0.16,0.48],[0.26,1.0],[0.12,0.94],[0.10,0.28],[0.16,0.0],[0.32,0.06]]] },
  m: { w: 0.94, s: [[[0.08,0.52],[0.08,0.0],[0.12,0.38],[0.30,0.56],[0.46,0.40],[0.46,0.0],[0.50,0.38],[0.68,0.56],[0.86,0.40],[0.86,0.0]]] },
  n: { w: 0.68, s: [[[0.10,0.54],[0.10,0.0],[0.16,0.38],[0.40,0.56],[0.60,0.40],[0.60,0.0],[0.68,0.04]]] },
  o: { w: 0.66, s: [[[0.34,0.56],[0.10,0.42],[0.08,0.16],[0.30,0.0],[0.56,0.14],[0.58,0.42],[0.34,0.56],[0.64,0.48]]] },
  p: { w: 0.68, s: [[[0.10,0.54],[0.10,-0.34]], [[0.10,0.44],[0.38,0.58],[0.62,0.38],[0.58,0.10],[0.32,0.0],[0.10,0.14]]] },
  q: { w: 0.68, s: [[[0.62,0.48],[0.36,0.58],[0.10,0.40],[0.10,0.12],[0.34,0.0],[0.60,0.20],[0.62,0.52],[0.62,-0.34],[0.76,-0.22]]] },
  r: { w: 0.50, s: [[[0.10,0.54],[0.10,0.0]], [[0.10,0.34],[0.26,0.56],[0.46,0.50]]] },
  s: { w: 0.60, s: [[[0.54,0.46],[0.34,0.58],[0.12,0.46],[0.18,0.30],[0.46,0.22],[0.52,0.06],[0.28,0.0],[0.08,0.10]]] },
  t: { w: 0.50, s: [[[0.22,0.92],[0.22,0.06],[0.36,0.0],[0.46,0.08]], [[0.06,0.54],[0.44,0.54]]] },
  u: { w: 0.68, s: [[[0.10,0.54],[0.10,0.14],[0.30,0.0],[0.56,0.16],[0.58,0.54],[0.58,0.0],[0.66,0.04]]] },
  v: { w: 0.64, s: [[[0.06,0.54],[0.32,0.0],[0.58,0.54]]] },
  w: { w: 0.88, s: [[[0.06,0.54],[0.24,0.0],[0.44,0.40],[0.64,0.0],[0.82,0.54]]] },
  x: { w: 0.62, s: [[[0.08,0.54],[0.56,0.0]], [[0.56,0.54],[0.08,0.0]]] },
  y: { w: 0.66, s: [[[0.08,0.54],[0.26,0.08],[0.48,0.12],[0.60,0.54],[0.52,-0.22],[0.32,-0.36],[0.10,-0.26]]] },
  z: { w: 0.60, s: [[[0.08,0.54],[0.54,0.54],[0.08,0.0],[0.56,0.02]]] },
  "0": { w: 0.66, s: [[[0.34,0.92],[0.10,0.68],[0.10,0.22],[0.34,0.0],[0.58,0.22],[0.58,0.68],[0.34,0.92]]] },
  "1": { w: 0.42, s: [[[0.10,0.74],[0.26,0.92],[0.26,0.0]], [[0.08,0.0],[0.40,0.0]]] },
  "2": { w: 0.64, s: [[[0.10,0.72],[0.32,0.92],[0.56,0.74],[0.52,0.46],[0.08,0.0],[0.60,0.0]]] },
  "3": { w: 0.62, s: [[[0.10,0.78],[0.34,0.92],[0.56,0.72],[0.36,0.48],[0.58,0.26],[0.36,0.0],[0.08,0.12]]] },
  "4": { w: 0.64, s: [[[0.48,0.0],[0.48,0.92],[0.08,0.28],[0.60,0.28]]] },
  "5": { w: 0.62, s: [[[0.56,0.92],[0.14,0.92],[0.12,0.52],[0.42,0.56],[0.58,0.32],[0.44,0.02],[0.12,0.08]]] },
  "6": { w: 0.62, s: [[[0.54,0.84],[0.32,0.92],[0.10,0.58],[0.10,0.14],[0.34,0.0],[0.56,0.18],[0.52,0.44],[0.22,0.46],[0.10,0.30]]] },
  "7": { w: 0.60, s: [[[0.08,0.92],[0.58,0.92],[0.22,0.0]]] },
  "8": { w: 0.64, s: [[[0.34,0.48],[0.12,0.68],[0.32,0.92],[0.54,0.68],[0.34,0.48],[0.10,0.24],[0.32,0.0],[0.56,0.24],[0.34,0.48]]] },
  "9": { w: 0.62, s: [[[0.54,0.64],[0.34,0.46],[0.10,0.62],[0.14,0.86],[0.36,0.92],[0.56,0.72],[0.56,0.16],[0.34,0.0],[0.12,0.08]]] },
  ".": { w: 0.24, s: [[[0.10,0.04],[0.14,0.04]]] },
  "!": { w: 0.26, s: [[[0.14,0.92],[0.14,0.26]], [[0.14,0.06],[0.14,0.02]]] },
  "?": { w: 0.56, s: [[[0.10,0.76],[0.32,0.92],[0.52,0.74],[0.32,0.46],[0.30,0.24]], [[0.30,0.06],[0.30,0.02]]] },
  "-": { w: 0.44, s: [[[0.08,0.32],[0.36,0.32]]] },
  " ": { w: 0.48, s: [] },
};

// Hero bespoke flowing single-stroke cursive "hello" (extra silky!)
function buildBespokeHello(THREE) {
  const ctrl = [
    [-1.14,  0.46], [-1.18,  0.08], [-1.22, -0.30],
    [-1.14, -0.02], [-0.94,  0.12], [-0.78,  0.02], [-0.76, -0.28], [-0.60, -0.24],
    [-0.46, -0.08], [-0.28,  0.02], [-0.30,  0.14], [-0.48,  0.12], [-0.56, -0.10], [-0.42, -0.30], [-0.20, -0.24],
    [-0.08,  0.08], [-0.02,  0.46], [-0.14,  0.42], [-0.16,  0.00], [-0.10, -0.28], [ 0.08, -0.24],
    [ 0.20,  0.08], [ 0.26,  0.46], [ 0.14,  0.42], [ 0.12,  0.00], [ 0.18, -0.28], [ 0.36, -0.24],
    [ 0.56, -0.02], [ 0.44, -0.14], [ 0.50, -0.30], [ 0.72, -0.28], [ 0.84, -0.10], [ 0.76,  0.10], [ 0.56,  0.10],
    [ 0.88,  0.04], [ 1.04,  0.06],
  ].map(([x, y]) => new THREE.Vector3(x * 0.96, y * 1.15, 0));
  const curve = new THREE.CatmullRomCurve3(ctrl, false, "catmullrom", 0.38);
  const pts = curve.getPoints(220);
  // Output segment pairs [x1,y1, x2,y2] plus penDown sample list for fingertip motion
  const segments = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    segments.push({ a: pts[i], b: pts[i + 1], pen: true });
  }
  return segments;
}

export const DEFAULT_HAND_PHRASE = "hello im ojas welcome to my base of operations!";

/**
 * Returns an ordered array of drawing steps `{ a: THREE.Vector3, b: THREE.Vector3, pen: boolean }`
 * centered cleanly at (0, 0), auto-scaled to fit within `maxWidth`, ready for live fingertip tracing!
 */
export function buildHandwritingSegments(THREE, rawText, maxWidth = 2.45, opts = {}) {
  const clean = String(rawText || DEFAULT_HAND_PHRASE).trim().slice(0, 80) || DEFAULT_HAND_PHRASE;
  if (clean.toLowerCase() === "hello") {
    return buildBespokeHello(THREE);
  }

  // Smart word wrap for multi-word phrases so long messages stay bold and readable
  const targetLineLen = opts.singleLine ? 999 : (clean.length > 34 ? 18 : clean.length > 18 ? 14 : 100);
  let lines = [];
  if (!opts.singleLine && clean.length > 12 && clean.includes(" ")) {
    const words = clean.split(/\s+/);
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && next.length > targetLineLen) {
        lines.push(cur);
        cur = w;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
  } else {
    lines = [clean];
  }

  const lineGap = lines.length >= 3 ? 1.38 : 1.45;
  const rawPolys = [];
  let maxLineW = 0.01;
  const isLong = clean.length > 20;

  lines.forEach((line, li) => {
    let cursorX = 0;
    const baseY = ((lines.length - 1) * 0.5 - li) * lineGap - 0.35;
    const lower = line.toLowerCase();
    const lineStart = rawPolys.length;
    for (let ci = 0; ci < lower.length; ci += 1) {
      const ch = lower[ci];
      const g = GLYPHS[ch] || GLYPHS[" "];
      const isCap = line[ci] !== ch && ch >= "a" && ch <= "z";
      const sc = isCap ? 1.24 : 1.0;
      for (const stroke of g.s) {
        if (stroke.length < 2) continue;
        // Slight italic slant (+0.16 * y) for classy cursive flow
        const vecs = stroke.map(([px, py]) => new THREE.Vector3(
          cursorX + (px + py * 0.16) * sc,
          baseY + py * sc,
          0,
        ));
        const density = isLong ? Math.max(6, Math.round(stroke.length * 1.8)) : Math.max(12, stroke.length * 4);
        const smoothed = vecs.length >= 3
          ? new THREE.CatmullRomCurve3(vecs, false, "catmullrom", 0.45).getPoints(density)
          : vecs;
        rawPolys.push(smoothed);
      }
      cursorX += g.w * sc + 0.10;
    }
    if (cursorX > maxLineW) maxLineW = cursorX;
    // Center each line individually
    const half = cursorX * 0.5;
    for (let k = lineStart; k < rawPolys.length; k += 1) {
      rawPolys[k].forEach((v) => { v.x -= half; });
    }
  });

  const scale = Math.min(0.72, maxWidth / Math.max(1.2, maxLineW));
  const segments = [];
  let lastPt = null;
  for (const poly of rawPolys) {
    if (poly.length < 2) continue;
    const p0 = poly[0].clone().multiplyScalar(scale);
    if (lastPt && lastPt.distanceTo(p0) > 0.04) {
      // Short silent pen-up travel segment so fingertip moves smoothly between letters/words
      segments.push({ a: lastPt, b: p0, pen: false });
    }
    for (let i = 0; i < poly.length - 1; i += 1) {
      const a = poly[i].clone().multiplyScalar(scale);
      const b = poly[i + 1].clone().multiplyScalar(scale);
      segments.push({ a, b, pen: true });
    }
    lastPt = poly[poly.length - 1].clone().multiplyScalar(scale);
  }
  return segments;
}
