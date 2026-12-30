import { initSiteShell, qs, esc } from "./site.js?v=240";

initSiteShell();

const canvas = qs("#resumeCanvas");
const sheetWrap = qs("#resumeSheetWrap");
const statusEl = qs("#resumeStatus");
const fallbackEl = qs("#resumeFallback");
const metaEl = qs("#resumeMeta");
const zoomLabel = qs("#zoomLabel");
const zoomOutBtn = qs("#zoomOutBtn");
const zoomInBtn = qs("#zoomInBtn");
const zoomFitBtn = qs("#zoomFitBtn");
const pagerEl = qs("#resumePager");
const prevBtn = qs("#prevPageBtn");
const nextBtn = qs("#nextPageBtn");
const pageLabel = qs("#pageLabel");
const downloadBtn = qs("#downloadResumeBtn");
const rawBtn = qs("#openRawResumeBtn");

const PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs";
const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";

let pdfDoc = null;
let currentPage = 1;
let zoomFactor = 1.0; // 1.0 = fit cleanly to single page
let fitMode = true;
let renderToken = 0;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  return `${Math.round(bytes / 1024)} KB`;
}

async function fetchResumeMeta() {
  try {
    const res = await fetch(`./data/resume_meta.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
    if (res.ok) return await res.json();
  } catch {}
  try {
    const head = await fetch("./resume.pdf", { method: "HEAD", cache: "no-store" });
    if (head.ok) {
      const lm = head.headers.get("last-modified");
      const len = Number(head.headers.get("content-length") || 0);
      return {
        file: "./resume.pdf",
        downloadName: "Ojas_Apratim_Resume.pdf",
        sha256: String(Date.now()),
        sizeBytes: len,
        updatedDate: lm ? new Date(lm).toISOString().slice(0, 10) : "",
      };
    }
  } catch {}
  return { file: "./resume.pdf", downloadName: "Ojas_Apratim_Resume.pdf", sha256: String(Date.now()) };
}

function showNativeFallback(pdfUrl, reason = "") {
  if (statusEl) statusEl.hidden = true;
  if (canvas) canvas.hidden = true;
  if (!fallbackEl) return;
  fallbackEl.hidden = false;
  fallbackEl.innerHTML = `
    <object class="resume-object" data="${esc(pdfUrl)}#view=FitH&toolbar=0&navpanes=0" type="application/pdf" aria-label="Resume PDF">
      <div class="resume-fallback-msg">
        <p class="mono kicker">Inline PDF Fallback</p>
        <p>Your browser could not display the PDF inline${reason ? ` (${esc(reason)})` : ""}.</p>
        <a class="btn btn-accent" href="${esc(pdfUrl)}" download="Ojas_Apratim_Resume.pdf"><span>Download PDF</span></a>
      </div>
    </object>`;
}

async function renderPage() {
  if (!pdfDoc || !canvas || !sheetWrap) return;
  const myToken = ++renderToken;
  const page = await pdfDoc.getPage(currentPage);
  if (myToken !== renderToken) return;

  const baseVp = page.getViewport({ scale: 1 });
  const stageRect = sheetWrap.getBoundingClientRect();
  const availW = Math.max(280, stageRect.width - 36);
  const availH = Math.max(420, window.innerHeight - 190);

  let scale = Math.min(availW / baseVp.width, availH / baseVp.height);
  if (!fitMode) scale = (availW / baseVp.width) * zoomFactor;
  scale = Math.max(0.45, Math.min(3.0, scale));

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const vp = page.getViewport({ scale });

  canvas.width = Math.round(vp.width * dpr);
  canvas.height = Math.round(vp.height * dpr);
  canvas.style.width = `${Math.round(vp.width)}px`;
  canvas.style.height = `${Math.round(vp.height)}px`;

  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, vp.width, vp.height);

  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  if (myToken !== renderToken) return;

  canvas.hidden = false;
  if (statusEl) statusEl.hidden = true;
  if (zoomLabel) zoomLabel.textContent = fitMode ? "Fit" : `${Math.round(zoomFactor * 100)}%`;

  if (pdfDoc.numPages > 1 && pagerEl && pageLabel) {
    pagerEl.hidden = false;
    pageLabel.textContent = `${currentPage} / ${pdfDoc.numPages}`;
    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= pdfDoc.numPages;
  } else if (pagerEl) {
    pagerEl.hidden = true;
  }
}

zoomOutBtn?.addEventListener("click", () => {
  if (!pdfDoc) return;
  if (fitMode) { fitMode = false; zoomFactor = 0.85; }
  else zoomFactor = Math.max(0.55, +(zoomFactor - 0.15).toFixed(2));
  renderPage();
});

zoomInBtn?.addEventListener("click", () => {
  if (!pdfDoc) return;
  if (fitMode) { fitMode = false; zoomFactor = 1.15; }
  else zoomFactor = Math.min(2.2, +(zoomFactor + 0.15).toFixed(2));
  renderPage();
});

zoomFitBtn?.addEventListener("click", () => {
  if (!pdfDoc) return;
  fitMode = true;
  zoomFactor = 1.0;
  renderPage();
});

prevBtn?.addEventListener("click", () => {
  if (!pdfDoc || currentPage <= 1) return;
  currentPage -= 1;
  renderPage();
});

nextBtn?.addEventListener("click", () => {
  if (!pdfDoc || currentPage >= pdfDoc.numPages) return;
  currentPage += 1;
  renderPage();
});

let resizeTimer = null;
window.addEventListener("resize", () => {
  if (!pdfDoc) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderPage, 120);
});

(async () => {
  const meta = await fetchResumeMeta();
  const ver = encodeURIComponent(meta.sha256 || String(Date.now()));
  const pdfUrl = `${meta.file || "./resume.pdf"}?v=${ver}`;

  if (downloadBtn) {
    downloadBtn.href = pdfUrl;
    downloadBtn.download = meta.downloadName || "Ojas_Apratim_Resume.pdf";
  }
  if (rawBtn) rawBtn.href = pdfUrl;

  if (metaEl) {
    const parts = [];
    if (meta.updatedDate) parts.push(`Updated ${meta.updatedDate}`);
    const sz = formatBytes(Number(meta.sizeBytes || 0));
    if (sz) parts.push(sz);
    metaEl.textContent = parts.join(" · ") || "Latest version";
  }

  try {
    const pdfjs = await import(PDFJS_URL);
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    const task = pdfjs.getDocument({ url: pdfUrl, withCredentials: false });
    pdfDoc = await task.promise;
    currentPage = 1;
    await renderPage();
  } catch (err) {
    showNativeFallback(pdfUrl, err?.message || "viewer unavailable");
  }
})();
