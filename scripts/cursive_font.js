/**
 * outrajas.tech | Procedural Connected Cursive Handwriting Engine
 *
 * Converts any short text string (A-Z, a-z, 0-9, spaces, punctuation) into smooth
 * 3D Catmull-Rom connected cursive stroke polylines with penDown flags so the live
 * 3D particle hand(s) can trace authentic flowing script with their index fingertips.
 *
 * Lowercase letters inside a word are joined into one continuous baseline/midline
 * stroke via smooth ligatures; secondary marks (i/j dots, t/f crossbars) are lifted
 * and drawn immediately after the word, just like real handwriting.
 */

// Italic cursive slant (x += y * SLANT) - linear affine transform commutes with Catmull-Rom!
const SLANT = 0.34;
const MID_EXIT_Y = 0.44;
const BASE_EXIT_Y = 0.10;

/**
 * Connected lowercase cursive glyphs (baseline y = 0, x-height = 0.54, asc = 1.04, desc = -0.38).
 *   w:        advance width (pre-slant)
 *   s:        [mainStroke, ...optionalPenUpStrokes]
 *             mainStroke[0] enters near [0, 0.10]; mainStroke[last] exits near [w, 0.10] (or 0.44 if highExit)
 *   highExit: ends near midline (o, v, w, b) so the following letter joins high smoothly
 *   extras:   deferred pen-up strokes drawn after the whole word finishes (dots, crossbars)
 *   highIn:   override entry point when preceded by a highExit letter
 */
const LOWER = {
  a: {
    w: 0.58,
    s: [[[0.00,0.10],[0.16,0.44],[0.38,0.54],[0.46,0.46],[0.26,0.54],[0.08,0.36],[0.08,0.08],[0.26,0.00],[0.44,0.22],[0.46,0.50],[0.44,0.06],[0.58,0.10]]],
  },
  b: {
    w: 0.54,
    highExit: true,
    s: [[[0.00,0.10],[0.16,0.62],[0.20,1.02],[0.08,1.02],[0.02,0.62],[0.06,0.08],[0.24,0.00],[0.44,0.16],[0.44,0.46],[0.32,0.50],[0.34,0.40],[0.54,0.44]]],
  },
  c: {
    w: 0.46,
    s: [[[0.00,0.10],[0.16,0.44],[0.36,0.54],[0.44,0.46],[0.26,0.54],[0.08,0.36],[0.08,0.08],[0.24,0.00],[0.46,0.10]]],
  },
  d: {
    w: 0.58,
    s: [[[0.00,0.10],[0.16,0.44],[0.38,0.54],[0.46,0.46],[0.26,0.54],[0.08,0.36],[0.08,0.08],[0.26,0.00],[0.46,0.24],[0.54,1.02],[0.46,1.02],[0.40,0.68],[0.44,0.06],[0.58,0.10]]],
  },
  e: {
    w: 0.46,
    s: [[[0.00,0.10],[0.24,0.28],[0.40,0.48],[0.28,0.55],[0.12,0.40],[0.08,0.10],[0.24,0.00],[0.46,0.10]]],
  },
  f: {
    w: 0.46,
    s: [[[0.00,0.10],[0.18,0.62],[0.28,1.04],[0.16,1.04],[0.08,0.62],[0.10,-0.22],[0.02,-0.38],[-0.08,-0.28],[0.02,-0.12],[0.24,0.04],[0.46,0.10]]],
    extras: [[[0.00,0.58],[0.36,0.60]]],
  },
  g: {
    w: 0.58,
    s: [[[0.00,0.10],[0.16,0.44],[0.38,0.54],[0.46,0.46],[0.26,0.54],[0.08,0.36],[0.08,0.08],[0.26,0.00],[0.46,0.22],[0.48,0.50],[0.40,-0.22],[0.26,-0.38],[0.12,-0.30],[0.18,-0.10],[0.42,0.04],[0.58,0.10]]],
  },
  h: {
    w: 0.56,
    s: [[[0.00,0.10],[0.14,0.58],[0.20,1.02],[0.08,1.02],[0.02,0.62],[0.04,0.02],[0.10,0.34],[0.24,0.54],[0.40,0.44],[0.42,0.06],[0.56,0.10]]],
  },
  i: {
    w: 0.30,
    s: [[[0.00,0.10],[0.14,0.52],[0.14,0.05],[0.30,0.10]]],
    extras: [[[0.18,0.78],[0.20,0.82]]],
  },
  j: {
    w: 0.36,
    s: [[[0.00,0.10],[0.18,0.52],[0.18,-0.20],[0.06,-0.38],[-0.06,-0.28],[0.02,-0.10],[0.22,0.04],[0.36,0.10]]],
    extras: [[[0.22,0.78],[0.24,0.82]]],
  },
  k: {
    w: 0.52,
    s: [[[0.00,0.10],[0.14,0.58],[0.20,1.02],[0.08,1.02],[0.02,0.62],[0.04,0.02],[0.16,0.42],[0.34,0.54],[0.38,0.36],[0.18,0.24],[0.36,0.02],[0.52,0.10]]],
  },
  l: {
    w: 0.36,
    s: [[[0.00,0.10],[0.14,0.58],[0.22,1.04],[0.10,1.04],[0.02,0.62],[0.06,0.08],[0.20,0.00],[0.36,0.10]]],
  },
  m: {
    w: 0.86,
    s: [[[0.00,0.10],[0.06,0.48],[0.12,0.54],[0.14,0.04],[0.20,0.36],[0.34,0.54],[0.44,0.42],[0.44,0.04],[0.50,0.36],[0.64,0.54],[0.74,0.42],[0.74,0.06],[0.86,0.10]]],
  },
  n: {
    w: 0.60,
    s: [[[0.00,0.10],[0.08,0.48],[0.14,0.54],[0.16,0.04],[0.22,0.36],[0.36,0.54],[0.48,0.42],[0.48,0.06],[0.60,0.10]]],
  },
  o: {
    w: 0.52,
    highExit: true,
    s: [[[0.00,0.10],[0.16,0.44],[0.36,0.54],[0.46,0.44],[0.26,0.55],[0.08,0.38],[0.08,0.08],[0.24,0.00],[0.44,0.18],[0.42,0.48],[0.32,0.46],[0.52,0.44]]],
  },
  p: {
    w: 0.56,
    s: [[[0.00,0.10],[0.14,0.52],[0.10,-0.34],[0.08,0.06],[0.16,0.42],[0.34,0.54],[0.48,0.38],[0.44,0.10],[0.26,0.00],[0.14,0.10],[0.28,0.02],[0.56,0.10]]],
  },
  q: {
    w: 0.58,
    s: [[[0.00,0.10],[0.16,0.44],[0.38,0.54],[0.46,0.46],[0.26,0.54],[0.08,0.36],[0.08,0.08],[0.26,0.00],[0.46,0.22],[0.48,0.50],[0.42,-0.36],[0.52,-0.22],[0.44,-0.02],[0.58,0.10]]],
  },
  r: {
    w: 0.48,
    s: [[[0.00,0.10],[0.12,0.52],[0.18,0.58],[0.20,0.50],[0.34,0.52],[0.38,0.44],[0.28,0.10],[0.32,0.02],[0.48,0.10]]],
  },
  s: {
    w: 0.46,
    s: [[[0.00,0.10],[0.14,0.36],[0.22,0.56],[0.32,0.44],[0.38,0.20],[0.28,0.01],[0.12,0.01],[0.08,0.08],[0.22,0.02],[0.46,0.10]]],
  },
  t: {
    w: 0.38,
    s: [[[0.00,0.10],[0.14,0.50],[0.20,0.92],[0.14,0.06],[0.24,0.00],[0.38,0.10]]],
    extras: [[[0.02,0.62],[0.36,0.65]]],
  },
  u: {
    w: 0.54,
    s: [[[0.00,0.10],[0.12,0.52],[0.10,0.14],[0.24,0.00],[0.40,0.20],[0.44,0.52],[0.42,0.06],[0.54,0.10]]],
  },
  v: {
    w: 0.50,
    highExit: true,
    s: [[[0.00,0.10],[0.10,0.50],[0.14,0.12],[0.26,0.00],[0.40,0.20],[0.44,0.48],[0.36,0.44],[0.50,0.44]]],
  },
  w: {
    w: 0.74,
    highExit: true,
    s: [[[0.00,0.10],[0.08,0.52],[0.08,0.14],[0.22,0.00],[0.36,0.28],[0.38,0.50],[0.36,0.14],[0.50,0.00],[0.64,0.24],[0.66,0.48],[0.58,0.44],[0.74,0.44]]],
  },
  x: {
    w: 0.48,
    s: [[[0.00,0.10],[0.10,0.46],[0.24,0.52],[0.36,0.08],[0.48,0.10]]],
    extras: [[[0.08,0.04],[0.38,0.52]]],
  },
  y: {
    w: 0.54,
    s: [[[0.00,0.10],[0.12,0.52],[0.10,0.16],[0.24,0.00],[0.40,0.22],[0.44,0.52],[0.40,-0.20],[0.26,-0.38],[0.14,-0.30],[0.20,-0.10],[0.42,0.04],[0.54,0.10]]],
  },
  z: {
    w: 0.48,
    s: [[[0.00,0.10],[0.10,0.44],[0.28,0.54],[0.36,0.40],[0.20,0.22],[0.38,0.14],[0.36,-0.22],[0.22,-0.38],[0.10,-0.28],[0.18,-0.08],[0.48,0.10]]],
  },
};

/** Expressive flowing script capitals (breakBefore/breakAfter so they breathe like signatures) */
const UPPER = {
  A: { w: 0.78, s: [[[0.04,0.06],[0.36,1.02],[0.54,0.02]], [[0.14,0.36],[0.58,0.40]]] },
  B: { w: 0.72, s: [[[0.10,0.92],[0.12,0.02]], [[0.06,0.92],[0.42,1.04],[0.62,0.82],[0.32,0.54],[0.66,0.28],[0.44,0.00],[0.08,0.06]]] },
  C: { w: 0.66, s: [[[0.58,0.88],[0.42,1.04],[0.14,0.82],[0.06,0.34],[0.22,0.00],[0.56,0.08],[0.68,0.22]]] },
  D: { w: 0.74, s: [[[0.20,0.98],[0.10,0.02],[0.02,0.08],[0.20,0.00],[0.56,0.14],[0.68,0.58],[0.52,0.98],[0.14,1.02],[0.06,0.88]]] },
  E: { w: 0.62, s: [[[0.56,0.92],[0.34,1.04],[0.14,0.82],[0.28,0.56],[0.40,0.56],[0.12,0.42],[0.06,0.14],[0.26,0.00],[0.58,0.12]]] },
  F: { w: 0.66, s: [[[0.06,0.94],[0.36,1.04],[0.64,0.96]], [[0.32,0.94],[0.22,0.08],[0.06,0.00]], [[0.14,0.52],[0.48,0.54]]] },
  G: { w: 0.70, s: [[[0.58,0.90],[0.38,1.04],[0.12,0.78],[0.06,0.32],[0.22,0.00],[0.52,0.06],[0.62,0.40],[0.40,0.40],[0.64,0.12]]] },
  H: {
    w: 0.90,
    s: [
      [[0.02,0.88],[0.16,1.04],[0.26,0.90],[0.16,0.06],[0.04,0.00],[0.00,0.12]],
      [[0.74,1.02],[0.64,0.76],[0.54,0.04],[0.66,0.00],[0.80,0.16],[0.78,0.48],[0.52,0.54],[0.16,0.48]],
    ],
  },
  I: {
    w: 0.56,
    s: [
      [[0.04,0.22],[0.16,0.02],[0.30,0.04],[0.34,0.28],[0.26,0.90],[0.38,1.04],[0.50,0.92],[0.42,0.72],[0.28,0.68]],
      [[0.12,0.98],[0.54,1.02]],
    ],
  },
  J: { w: 0.58, s: [[[0.04,0.92],[0.32,1.04],[0.50,0.94],[0.38,0.36],[0.24,-0.24],[0.06,-0.38],[-0.02,-0.20],[0.14,-0.02],[0.44,0.14]]] },
  K: { w: 0.72, s: [[[0.04,0.92],[0.16,1.02],[0.14,0.02],[0.04,0.06]], [[0.62,1.00],[0.16,0.48],[0.40,0.16],[0.64,0.02]]] },
  L: { w: 0.66, s: [[[0.26,0.92],[0.42,1.04],[0.30,0.58],[0.16,0.08],[0.02,0.02],[0.10,0.18],[0.34,0.02],[0.62,0.08]]] },
  M: { w: 0.96, s: [[[0.02,0.08],[0.16,0.98],[0.22,1.02],[0.32,0.16],[0.56,1.00],[0.62,1.00],[0.70,0.10],[0.88,0.16]]] },
  N: { w: 0.76, s: [[[0.02,0.08],[0.18,1.00],[0.24,1.00],[0.48,0.06],[0.66,1.00],[0.76,0.96]]] },
  O: {
    w: 0.84,
    s: [[[0.58,0.92],[0.36,1.06],[0.12,0.82],[0.04,0.36],[0.18,0.02],[0.48,0.02],[0.70,0.36],[0.72,0.80],[0.54,1.04],[0.36,0.86],[0.48,0.70]]],
  },
  P: { w: 0.68, s: [[[0.10,0.02],[0.22,0.96]], [[0.04,0.86],[0.34,1.04],[0.60,0.82],[0.52,0.50],[0.22,0.44]]] },
  Q: { w: 0.76, s: [[[0.54,0.92],[0.32,1.04],[0.10,0.76],[0.06,0.30],[0.24,0.00],[0.52,0.08],[0.68,0.50],[0.60,0.94],[0.38,1.02]], [[0.32,0.22],[0.56,0.00],[0.74,0.08]]] },
  R: { w: 0.72, s: [[[0.10,0.02],[0.22,0.96]], [[0.04,0.86],[0.36,1.04],[0.58,0.82],[0.48,0.50],[0.20,0.44],[0.46,0.04],[0.66,0.10]]] },
  S: { w: 0.68, s: [[[0.04,0.16],[0.34,0.68],[0.50,0.98],[0.34,1.06],[0.22,0.90],[0.46,0.52],[0.58,0.22],[0.36,0.00],[0.08,0.06],[0.06,0.20],[0.28,0.06],[0.62,0.12]]] },
  T: { w: 0.72, s: [[[0.04,0.90],[0.36,1.04],[0.68,0.94]], [[0.36,0.96],[0.24,0.10],[0.08,0.00],[0.04,0.10]]] },
  U: { w: 0.72, s: [[[0.04,0.88],[0.14,1.00],[0.14,0.26],[0.30,0.00],[0.56,0.24],[0.60,0.96],[0.56,0.06],[0.70,0.12]]] },
  V: { w: 0.68, s: [[[0.04,0.92],[0.18,1.00],[0.30,0.02],[0.60,0.98],[0.70,0.94]]] },
  W: { w: 0.94, s: [[[0.04,0.94],[0.16,0.98],[0.26,0.02],[0.48,0.74],[0.68,0.02],[0.86,0.98],[0.96,0.92]]] },
  X: { w: 0.68, s: [[[0.04,0.92],[0.58,0.06]], [[0.60,0.96],[0.06,0.06]]] },
  Y: { w: 0.68, s: [[[0.04,0.90],[0.16,0.98],[0.18,0.52],[0.34,0.40],[0.56,0.98],[0.42,-0.22],[0.24,-0.38],[0.12,-0.26],[0.24,-0.04],[0.56,0.12]]] },
  Z: { w: 0.66, s: [[[0.08,0.90],[0.32,1.04],[0.56,0.92],[0.20,0.48],[0.46,0.34],[0.42,-0.24],[0.22,-0.38],[0.06,-0.24],[0.22,-0.02],[0.60,0.10]]] },
};

const MISC = {
  "0": { w: 0.62, s: [[[0.34,0.92],[0.12,0.68],[0.10,0.22],[0.32,0.00],[0.54,0.22],[0.54,0.68],[0.34,0.92]]] },
  "1": { w: 0.42, s: [[[0.10,0.74],[0.28,0.92],[0.24,0.00]], [[0.08,0.00],[0.40,0.00]]] },
  "2": { w: 0.60, s: [[[0.10,0.72],[0.32,0.92],[0.54,0.74],[0.50,0.46],[0.08,0.00],[0.58,0.00]]] },
  "3": { w: 0.58, s: [[[0.10,0.78],[0.34,0.92],[0.52,0.72],[0.34,0.48],[0.54,0.26],[0.34,0.00],[0.08,0.12]]] },
  "4": { w: 0.60, s: [[[0.46,0.00],[0.46,0.92],[0.08,0.28],[0.58,0.28]]] },
  "5": { w: 0.58, s: [[[0.52,0.92],[0.14,0.92],[0.12,0.52],[0.40,0.56],[0.54,0.32],[0.40,0.02],[0.12,0.08]]] },
  "6": { w: 0.58, s: [[[0.50,0.84],[0.32,0.92],[0.10,0.58],[0.10,0.14],[0.32,0.00],[0.52,0.18],[0.48,0.44],[0.22,0.46],[0.10,0.30]]] },
  "7": { w: 0.56, s: [[[0.08,0.92],[0.54,0.92],[0.20,0.00]]] },
  "8": { w: 0.60, s: [[[0.34,0.48],[0.14,0.68],[0.32,0.92],[0.50,0.68],[0.34,0.48],[0.10,0.24],[0.30,0.00],[0.52,0.24],[0.34,0.48]]] },
  "9": { w: 0.58, s: [[[0.50,0.64],[0.32,0.46],[0.10,0.62],[0.14,0.86],[0.34,0.92],[0.52,0.72],[0.52,0.16],[0.32,0.00],[0.12,0.08]]] },
  ".": { w: 0.24, s: [[[0.10,0.04],[0.16,0.04]]] },
  ",": { w: 0.28, s: [[[0.14,0.10],[0.16,0.02],[0.08,-0.16],[-0.02,-0.24]]] },
  "'": { w: 0.24, s: [[[0.14,0.98],[0.12,0.78],[0.06,0.66]]] },
  "\u2019": { w: 0.24, s: [[[0.14,0.98],[0.12,0.78],[0.06,0.66]]] },
  "!": { w: 0.30, s: [[[0.16,0.98],[0.14,0.26]], [[0.14,0.06],[0.14,0.01]]] },
  "?": { w: 0.54, s: [[[0.10,0.78],[0.32,0.96],[0.50,0.78],[0.30,0.48],[0.28,0.26]], [[0.28,0.06],[0.28,0.01]]] },
  ":": { w: 0.26, s: [[[0.14,0.48],[0.14,0.42]], [[0.14,0.08],[0.14,0.02]]] },
  ";": { w: 0.28, s: [[[0.16,0.48],[0.16,0.42]], [[0.14,0.10],[0.16,0.02],[0.06,-0.20]]] },
  "-": { w: 0.42, s: [[[0.08,0.32],[0.34,0.32]]] },
  " ": { w: 0.42, s: [] },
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
  const segments = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    segments.push({ a: pts[i], b: pts[i + 1], pen: true });
  }
  return segments;
}

export const DEFAULT_HAND_PHRASE = "Hi, I'm Ojas! check out my world";

function smoothPoly(THREE, rawPts, densityPerPt = 5, tension = 0.36) {
  const vecs = rawPts.map(([px, py]) => new THREE.Vector3(px + py * SLANT, py, 0));
  if (vecs.length < 3) return vecs;
  const count = Math.max(8, Math.round(rawPts.length * densityPerPt));
  return new THREE.CatmullRomCurve3(vecs, false, "catmullrom", tension).getPoints(count);
}

/**
 * Returns an ordered array of drawing steps `{ a: THREE.Vector3, b: THREE.Vector3, pen: boolean }`
 * centered cleanly at (0, 0), auto-scaled to fit within `maxWidth`, ready for live fingertip tracing.
 */
export function buildHandwritingSegments(THREE, rawText, maxWidth = 2.45, opts = {}) {
  const clean = String(rawText || DEFAULT_HAND_PHRASE).trim().slice(0, 80) || DEFAULT_HAND_PHRASE;
  if (clean.toLowerCase() === "hello") {
    return buildBespokeHello(THREE);
  }

  // Smart word wrap for multi-word phrases unless singleLine is requested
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

  const lineGap = lines.length >= 3 ? 1.48 : 1.56;
  const rawPolys = [];
  let maxLineW = 0.01;
  const density = clean.length > 26 ? 3.8 : 5.0;

  lines.forEach((line, li) => {
    let cursorX = 0;
    const baseY = ((lines.length - 1) * 0.5 - li) * lineGap - 0.35;
    const lineStart = rawPolys.length;

    let runPts = [];
    let runExtras = [];
    let prevHighExit = false;

    const flushRun = () => {
      if (runPts.length >= 2) {
        rawPolys.push(smoothPoly(THREE, runPts, density, 0.34));
      }
      for (const ex of runExtras) {
        if (ex.length >= 2) rawPolys.push(smoothPoly(THREE, ex, 4, 0.34));
      }
      runPts = [];
      runExtras = [];
      prevHighExit = false;
    };

    for (let ci = 0; ci < line.length; ci += 1) {
      const ch = line[ci];
      const isUpper = ch >= "A" && ch <= "Z";
      const isLower = ch >= "a" && ch <= "z";

      if (isLower) {
        const g = LOWER[ch];
        const main = g.s[0];
        if (runPts.length > 0) {
          // Join seamlessly from the previous letter's exit point into this letter!
          const startIdx = prevHighExit ? 1 : 0;
          const ptsToAdd = main.slice(startIdx).map(([px, py]) => [cursorX + px, baseY + py]);
          if (prevHighExit && ptsToAdd.length > 0) {
            const last = runPts[runPts.length - 1];
            const first = ptsToAdd[0];
            // Graceful dipped mid-height ligature for o/v/w/b -> next letter
            runPts.push([
              (last[0] + first[0]) * 0.5,
              Math.min(last[1], first[1]) - 0.04,
            ]);
          }
          // Skip exact duplicate if points sit on top of each other
          for (const p of ptsToAdd) {
            const last = runPts[runPts.length - 1];
            if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.015) {
              runPts.push(p);
            }
          }
        } else {
          for (const [px, py] of main) {
            runPts.push([cursorX + px, baseY + py]);
          }
        }
        if (g.extras) {
          for (const ex of g.extras) {
            runExtras.push(ex.map(([px, py]) => [cursorX + px, baseY + py]));
          }
        }
        prevHighExit = Boolean(g.highExit);
        // Zero air-gap between connected lowercase letters!
        cursorX += g.w + (g.highExit ? -0.02 : 0.0);
      } else {
        // Capital, digit, space, or punctuation closes the current connected word run
        flushRun();
        const g = isUpper ? UPPER[ch] : (MISC[ch] || MISC[" "]);
        for (const stroke of g.s) {
          if (stroke.length < 2) continue;
          rawPolys.push(smoothPoly(THREE, stroke.map(([px, py]) => [cursorX + px, baseY + py]), density, 0.38));
        }
        cursorX += g.w + (isUpper ? 0.06 : ch === " " ? 0.04 : 0.06);
      }
    }
    flushRun();

    if (cursorX > maxLineW) maxLineW = cursorX;
    // Center each line individually using post-slant bounds so optical centering is spot-on
    let minX = Infinity, maxX = -Infinity;
    for (let k = lineStart; k < rawPolys.length; k += 1) {
      for (const v of rawPolys[k]) {
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
      }
    }
    if (isFinite(minX) && isFinite(maxX)) {
      const mid = (minX + maxX) * 0.5;
      for (let k = lineStart; k < rawPolys.length; k += 1) {
        rawPolys[k].forEach((v) => { v.x -= mid; });
      }
      if (maxX - minX > maxLineW) maxLineW = maxX - minX;
    }
  });

  const scale = Math.min(0.72, maxWidth / Math.max(1.2, maxLineW));
  const segments = [];
  let lastPt = null;
  for (const poly of rawPolys) {
    if (poly.length < 2) continue;
    const p0 = poly[0].clone().multiplyScalar(scale);
    if (lastPt && lastPt.distanceTo(p0) > 0.03) {
      segments.push({ a: lastPt, b: p0, pen: false });
    }
    for (let i = 0; i < poly.length - 1; i += 1) {
      segments.push({
        a: poly[i].clone().multiplyScalar(scale),
        b: poly[i + 1].clone().multiplyScalar(scale),
        pen: true,
      });
    }
    lastPt = poly[poly.length - 1].clone().multiplyScalar(scale);
  }
  return segments;
}
