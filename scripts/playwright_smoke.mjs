/**
 * Automated Playwright browser smoke test for outrajas.tech.
 * Runs against either a local static server (PR/push CI) or live https://outrajas.tech/ (weekly).
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:8765 node scripts/playwright_smoke.mjs
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://127.0.0.1:8765").replace(/\/$/, "");
const ROUTES = [
  "/",
  "/konnekt.html",
  "/hand-tracker.html",
  "/archive.html",
  "/explorations.html",
  "/resume.html",
  "/audit.html",
  "/step.html?project=konnekt&id=k1",
];

let failures = 0;
const browser = await chromium.launch({ headless: true });

try {
  // Pass 1: normal browser context across all routes
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  for (const route of ROUTES) {
    const errors = [];
    const badNet = [];
    const onErr = (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    };
    const onPageErr = (err) => errors.push(err.message);
    const onResp = (res) => {
      const url = res.url();
      // Ignore external font blocking in restricted CI runners; fail on any same-origin error
      if (url.startsWith(BASE) && res.status() >= 400) {
        badNet.push(`${res.status()} ${url}`);
      }
    };

    page.on("console", onErr);
    page.on("pageerror", onPageErr);
    page.on("response", onResp);

    const resp = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(1200);

    page.off("console", onErr);
    page.off("pageerror", onPageErr);
    page.off("response", onResp);

    const okStatus = resp && resp.status() === 200;
    const cspErrs = errors.filter((e) => /content security policy/i.test(e));
    if (!okStatus || errors.length || badNet.length) {
      failures += 1;
      console.error(`FAIL ${route}: status=${resp?.status()} errors=${JSON.stringify(errors)} badNet=${JSON.stringify(badNet)}`);
    } else {
      console.log(`PASS ${route}: 200, 0 errors, ${cspErrs.length} CSP violations`);
    }
  }

  // Interactive spot checks
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.click("#vibeToggle");
  const vibe = await page.getAttribute("html", "data-vibe");
  if (vibe !== "paper") {
    failures += 1;
    console.error(`FAIL vibe toggle expected paper, got ${vibe}`);
  } else {
    console.log("PASS #vibeToggle space -> paper");
  }

  // Custom nested 404 route: GitHub Pages serves 404.html on missing paths,
  // while Python http.server returns its built-in 404 page; test /404.html locally and nested missing path live.
  const isLocal = BASE.includes("127.0.0.1") || BASE.includes("localhost");
  const nfTarget = isLocal ? "/404.html" : "/projects/nonexistent-ci-test";
  const nfBad = [];
  const nfRespHandler = (res) => {
    const u = res.url();
    if (u.startsWith(BASE) && !u.endsWith(nfTarget) && res.status() >= 400) {
      nfBad.push(`${res.status()} ${u}`);
    }
  };
  page.on("response", nfRespHandler);
  const nfResp = await page.goto(`${BASE}${nfTarget}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  page.off("response", nfRespHandler);
  const nfText = await page.textContent("body");
  const expectedStatus = isLocal ? 200 : 404;
  if (nfBad.length || nfResp?.status() !== expectedStatus || !nfText?.includes("Nothing at this")) {
    failures += 1;
    console.error(`FAIL 404 route (${nfTarget}): status=${nfResp?.status()} badAssets=${JSON.stringify(nfBad)}`);
  } else {
    console.log(`PASS 404 route (${nfTarget}, status=${nfResp?.status()}, 0 broken assets)`);
  }

  await ctx.close();

  // Pass 2: hostile/restricted storage context (SecurityError on localStorage & sessionStorage)
  const lockedCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await lockedCtx.addInitScript(() => {
    const deny = () => {
      const e = new Error("Storage blocked");
      e.name = "SecurityError";
      throw e;
    };
    Object.defineProperty(window, "localStorage", { get: deny });
    Object.defineProperty(window, "sessionStorage", { get: deny });
  });
  const lockedPage = await lockedCtx.newPage();
  const lockedErrs = [];
  lockedPage.on("pageerror", (e) => lockedErrs.push(e.message));
  lockedPage.on("console", (m) => { if (m.type() === "error") lockedErrs.push(m.text()); });

  await lockedPage.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await lockedPage.waitForTimeout(800);
  await lockedPage.click("#vibeToggle");
  const lockedVibe = await lockedPage.getAttribute("html", "data-vibe");
  await lockedPage.goto(`${BASE}/konnekt.html`, { waitUntil: "domcontentloaded" });
  await lockedPage.waitForTimeout(800);
  if (lockedErrs.length || lockedVibe !== "paper") {
    failures += 1;
    console.error(`FAIL denied-storage test: vibe=${lockedVibe} errors=${JSON.stringify(lockedErrs)}`);
  } else {
    console.log("PASS denied-storage resilience (0 crashes, toggle still works)");
  }
  await lockedCtx.close();
} finally {
  await browser.close();
}

process.exit(failures ? 1 : 0);
