/**
 * outrajas.tech | Continuous Interactive Liquid-Glass Fluid Ribbon Background
 *
 * Inspired by The Turing Circle's continuous full-bleed iridescent flow layer,
 * built 100% procedurally in WebGL GLSL (zero external PNG dependency):
 *   - Domain-warped FBM liquid-glass ribbon sweeping diagonally across the viewport
 *   - Thin-film Fresnel iridescence (cobalt -> ice cyan -> warm pearl -> subtle gold/coral)
 *   - Reactive to mouse pointer (fluid ripple / bend) & scrollY (continuous parallax glide)
 *   - Persists phase across multi-page navigation via sessionStorage so page transitions
 *     feel uninterrupted
 *   - Adapts cleanly to Space / Paper vibes and Lite / Full perf toggle
 */

import { getLocal, getSession, setSession } from "./storage.js?v=252";

export function initFluidBackground(canvas) {
  if (!canvas) return { setVibe() {}, setCalm() {} };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isCalm = reduced || getLocal("outrajas-perf") === "calm";
  let vibe = document.documentElement.getAttribute("data-vibe") || getLocal("outrajas-vibe", "space") || "space";

  // Try WebGL 1 for universal support
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" })
    || canvas.getContext("experimental-webgl", { alpha: true });

  if (!gl) {
    canvas.style.display = "none";
    return { setVibe() {}, setCalm() {} };
  }

  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uScroll;
    uniform vec2 uMouse;
    uniform float uPaper;
    uniform float uIntensity;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.02;
        a *= 0.5;
      }
      return v;
    }

    // Cosine palette for smooth thin-film iridescence
    vec3 iridescence(float t) {
      vec3 a = vec3(0.55, 0.58, 0.72);
      vec3 b = vec3(0.45, 0.42, 0.40);
      vec3 c = vec3(1.0, 1.0, 1.0);
      vec3 d = vec3(0.02, 0.14, 0.34); // cool cyan-cobalt + pearl + warm coral/amber glints
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
      vec2 p = (vUv - 0.5) * aspect;

      // Subtle continuous scroll drift across pages
      float t = uTime * 0.11;
      float scrollShift = uScroll * 0.55;

      // Interactive pointer warp (fluid pull toward cursor)
      vec2 m = (uMouse - 0.5) * aspect;
      vec2 dm = p - m;
      float md = length(dm);
      float pull = exp(-md * 2.6) * 0.16;
      vec2 wp = p + dm * pull * sin(uTime * 0.65 - md * 6.0);

      // Sweeping S-curve ribbon spine (echoes Turing Circle's organic wave)
      float curveY =
        0.34 * sin(wp.x * 1.65 + t * 1.15 - scrollShift * 1.4) +
        0.16 * cos(wp.x * 3.1 - t * 0.7 + scrollShift);

      // Secondary fold for interlaced liquid-glass look
      float curveY2 =
        -0.28 * sin(wp.x * 1.35 - t * 0.85 + scrollShift * 1.1 + 1.4) +
        0.14 * sin(wp.x * 2.6 + t * 0.65);

      // Domain-warped FBM liquid caustics
      vec2 q = vec2(
        fbm(wp * 1.8 + vec2(t * 0.6, scrollShift * 0.8)),
        fbm(wp * 1.8 + vec2(-t * 0.45 + 3.2, 1.7 - scrollShift * 0.5))
      );
      float warp = fbm(wp * 2.2 + 1.8 * q + vec2(t * 0.35, 0.0));

      float dist1 = abs(wp.y - curveY - (warp - 0.5) * 0.34);
      float dist2 = abs(wp.y - curveY2 + (warp - 0.5) * 0.30);

      // Crisp specular glass ridges (double rim highlights)
      float body1 = smoothstep(0.32, 0.0, dist1);
      float rim1 = exp(-pow(abs(dist1 - 0.115) * 28.0, 1.5));
      float inner1 = exp(-pow(abs(dist1 - 0.038) * 34.0, 1.7));

      float body2 = smoothstep(0.28, 0.0, dist2);
      float rim2 = exp(-pow(abs(dist2 - 0.095) * 30.0, 1.5));

      float glassMask = clamp(body1 * 0.55 + rim1 * 0.95 + inner1 * 0.72 + body2 * 0.38 + rim2 * 0.65, 0.0, 1.0);
      float spec = clamp(rim1 + inner1 * 0.85 + rim2 * 0.7, 0.0, 1.4);

      float phase = wp.x * 0.55 + warp * 1.15 + t * 0.45 + scrollShift * 0.5 + pull * 2.2;
      vec3 iri = iridescence(phase);

      // Add warm orange-amber accent glint echoing outrajas.tech #ff5a1f
      vec3 warmGlint = vec3(1.0, 0.38, 0.14);
      iri = mix(iri, warmGlint, smoothstep(0.58, 0.92, sin(phase * 3.1) * 0.5 + 0.5) * 0.28);

      vec3 darkCol = mix(vec3(0.05, 0.06, 0.09), iri, 0.88) * (body1 * 0.48 + body2 * 0.32)
                   + (iri * 0.85 + vec3(0.95, 0.97, 1.0) * 0.38) * spec * 0.58;

      // Archival Paper mode: soft smoky ink & vermilion watercolor ribbon
      vec3 paperTint = mix(vec3(0.09, 0.11, 0.14), vec3(0.78, 0.20, 0.11), smoothstep(0.35, 0.85, warp));
      vec3 paperCol = mix(vec3(0.925, 0.918, 0.886), paperTint, glassMask * 0.22);

      vec3 col = mix(darkCol, paperCol, uPaper);
      float alpha = mix(clamp(glassMask * 0.62 * uIntensity, 0.0, 0.62), clamp(glassMask * 0.28 * uIntensity, 0.0, 0.30), uPaper);

      // Subtle scanline/grain dither to prevent gradient banding
      float grain = (hash(vUv * uRes + uTime) - 0.5) * 0.025;
      gl_FragColor = vec4(clamp(col + grain, 0.0, 1.0), alpha);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    canvas.style.display = "none";
    return { setVibe() {}, setCalm() {} };
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.style.display = "none";
    return { setVibe() {}, setCalm() {} };
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uScroll = gl.getUniformLocation(prog, "uScroll");
  const uMouse = gl.getUniformLocation(prog, "uMouse");
  const uPaper = gl.getUniformLocation(prog, "uPaper");
  const uIntensity = gl.getUniformLocation(prog, "uIntensity");

  // Restore continuous phase across page navigations
  const savedPhase = parseFloat(getSession("outrajas-fluid-t", "0") || "0") || 0;
  let startMs = performance.now();
  let timeOffset = savedPhase;
  let currentT = savedPhase;
  let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5;
  let scrollFrac = 0, targetScroll = 0;
  let raf = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener("resize", resize);

  window.addEventListener("pointermove", (e) => {
    tx = e.clientX / Math.max(1, window.innerWidth);
    ty = 1.0 - e.clientY / Math.max(1, window.innerHeight);
  }, { passive: true });

  window.addEventListener("scroll", () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
  }, { passive: true });

  window.addEventListener("pagehide", () => {
    setSession("outrajas-fluid-t", currentT.toFixed(3));
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function renderOnce(now) {
    currentT = timeOffset + (now - startMs) * 0.001;
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    scrollFrac += (targetScroll - scrollFrac) * 0.08;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, isCalm ? 2.2 : currentT);
    gl.uniform1f(uScroll, scrollFrac);
    gl.uniform2f(uMouse, mx, my);
    gl.uniform1f(uPaper, vibe === "paper" ? 1.0 : 0.0);
    gl.uniform1f(uIntensity, isCalm ? 0.52 : 1.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop(now) {
    renderOnce(now);
    if (!isCalm) raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  return {
    setVibe(next) {
      vibe = next === "paper" ? "paper" : "space";
      if (isCalm) renderOnce(performance.now());
    },
    setCalm(calm) {
      const next = Boolean(calm);
      if (next === isCalm) return;
      isCalm = next;
      cancelAnimationFrame(raf);
      if (isCalm) {
        timeOffset = currentT;
        renderOnce(performance.now());
      } else {
        startMs = performance.now();
        timeOffset = currentT;
        raf = requestAnimationFrame(loop);
      }
    },
  };
}
