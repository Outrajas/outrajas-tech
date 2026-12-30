import { esc, safeUrl } from "./site.js?v=240";

const LIVE_CACHE_PREFIX = "outrajas-gh-live-v1:";
const LIVE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes per visitor browser
const RATE_LIMIT_KEY = "outrajas-gh-ratelimit-until";
const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes backoff after HTTP 403/429
const GITHUB_REPO_RE = /^https?:\/\/github\.com\/([^/]+)\/([^/#?]+?)(?:\.git)?\/?$/i;

let cachedSyncDoc = null;

function parseOwnerRepo(url) {
  const m = String(url || "").trim().match(GITHUB_REPO_RE);
  return m ? { owner: m[1], repo: m[2] } : null;
}

export async function loadLiveSync() {
  if (cachedSyncDoc) return cachedSyncDoc;
  try {
    const res = await fetch(`./data/live_sync.json?t=${Math.floor(Date.now() / 300000)}`, { cache: "no-store" });
    if (!res.ok) return null;
    cachedSyncDoc = await res.json();
    return cachedSyncDoc;
  } catch {
    return null;
  }
}

function readBrowserCache(key) {
  try {
    const raw = localStorage.getItem(LIVE_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.ts > LIVE_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeBrowserCache(key, data) {
  try {
    localStorage.setItem(LIVE_CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {}
}

/**
 * Lightweight optional browser overlay against GitHub's public API (cached 30 min)
 * so pushes made between 6-hour GitHub Actions runs still surface immediately.
 * Silently falls back to baked data/live_sync.json on offline/403/rate-limit.
 */
export async function getFreshRepoSync(slug, repoUrl, bakedDoc = null) {
  const doc = bakedDoc || (await loadLiveSync());
  const baked = doc?.repos?.[slug] || null;
  const parsed = parseOwnerRepo(repoUrl || baked?.repo);
  if (!parsed) return baked;

  const cacheKey = `${parsed.owner}/${parsed.repo}`;
  const cached = readBrowserCache(cacheKey);
  if (cached) {
    if (!baked) return cached;
    const bakedTs = Date.parse(baked.pushedAt || "") || 0;
    const liveTs = Date.parse(cached.pushedAt || "") || 0;
    return liveTs >= bakedTs ? { ...baked, ...cached, totalCommits: Math.max(baked.totalCommits || 0, cached.totalCommits || 0) } : baked;
  }

  try {
    const until = Number(localStorage.getItem(RATE_LIMIT_KEY) || 0);
    if (until > Date.now()) return baked;
  } catch {}

  try {
    const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
    const [metaRes, commitsRes] = await Promise.all([
      fetch(base, { headers: { Accept: "application/vnd.github+json" } }),
      fetch(`${base}/commits?per_page=15`, { headers: { Accept: "application/vnd.github+json" } }),
    ]);
    if (metaRes.status === 403 || metaRes.status === 429 || commitsRes.status === 403 || commitsRes.status === 429) {
      try { localStorage.setItem(RATE_LIMIT_KEY, String(Date.now() + RATE_LIMIT_COOLDOWN_MS)); } catch {}
      return baked;
    }
    if (!metaRes.ok || !commitsRes.ok) return baked;
    const meta = await metaRes.json();
    const commitsRaw = await commitsRes.json();
    const recentCommits = Array.isArray(commitsRaw)
      ? commitsRaw.map((c) => {
          const sha = String(c.sha || "");
          const msg = String(c.commit?.message || "").split(/\r?\n/)[0].trim();
          const ts = String(c.commit?.author?.date || "");
          return {
            sha,
            shortSha: sha.slice(0, 7),
            date: ts.slice(0, 10),
            timestamp: ts,
            message: msg.slice(0, 180),
            url: c.html_url || `https://github.com/${parsed.owner}/${parsed.repo}/commit/${sha}`,
          };
        })
      : baked?.recentCommits || [];

    const overlay = {
      slug,
      fullName: meta.full_name || `${parsed.owner}/${parsed.repo}`,
      repo: meta.html_url || `https://github.com/${parsed.owner}/${parsed.repo}`,
      defaultBranch: meta.default_branch || baked?.defaultBranch || "main",
      pushedAt: meta.pushed_at || baked?.pushedAt || "",
      updatedAt: meta.updated_at || baked?.updatedAt || "",
      stars: Number(meta.stargazers_count ?? baked?.stars ?? 0),
      forks: Number(meta.forks_count ?? baked?.forks ?? 0),
      openIssues: Number(meta.open_issues_count ?? baked?.openIssues ?? 0),
      totalCommits: baked?.totalCommits || recentCommits.length,
      languages: baked?.languages || {},
      recentCommits,
      source: "github-live",
    };

    // If live API shows newer commit SHAs not in baked snapshot, bump displayed count cleanly
    if (baked?.recentCommits?.length && recentCommits.length) {
      const bakedSet = new Set(baked.recentCommits.map((c) => c.shortSha));
      const newCount = recentCommits.findIndex((c) => bakedSet.has(c.shortSha));
      if (newCount > 0) overlay.totalCommits = (baked.totalCommits || 0) + newCount;
    }

    writeBrowserCache(cacheKey, overlay);
    return overlay;
  } catch {
    return baked;
  }
}

export function formatRelativeDate(isoStr) {
  const ts = Date.parse(isoStr || "");
  if (!Number.isFinite(ts)) return "";
  const diffMs = Date.now() - ts;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 14) return `${days}d ago`;
  return String(isoStr).slice(0, 10);
}

/**
 * Deduplicate and merge new public GitHub commits into a loaded project object
 * WITHOUT overwriting curated narrative, metrics, experiments, or step pages.
 * Returns { project, addedCommits }.
 */
export function mergeLiveCommitsIntoProject(proj, syncEntry) {
  if (!proj || !syncEntry?.recentCommits?.length) {
    return { project: proj, addedCommits: 0 };
  }

  const seenShas = new Set();
  const collectSha = (text) => {
    const s = String(text || "");
    const matches = s.match(/\b[0-9a-f]{7,40}\b/gi);
    if (matches) matches.forEach((h) => seenShas.add(h.slice(0, 7).toLowerCase()));
  };

  (proj.steps || []).forEach((s) => {
    collectSha(s.id);
    collectSha(s.artifact);
    collectSha(s.summary);
    (s.files || []).forEach(collectSha);
  });
  (proj.worklog || []).forEach((w) => {
    collectSha(w.detail);
    collectSha(w.title);
    collectSha(w.badge);
  });

  const fresh = syncEntry.recentCommits
    .filter((c) => c.shortSha && !seenShas.has(c.shortSha.toLowerCase()))
    .sort((a, b) => (a.timestamp || a.date).localeCompare(b.timestamp || b.date));

  if (!fresh.length) {
    return { project: proj, addedCommits: 0 };
  }

  const baseSteps = Array.isArray(proj.steps) ? [...proj.steps] : [];
  let parentId = baseSteps[baseSteps.length - 1]?.id || null;

  const newSteps = fresh.map((c) => {
    const id = `gh-${c.shortSha}`;
    const node = {
      id,
      parent: parentId,
      date: c.date,
      kind: "commit",
      tier: 1,
      status: "shipped",
      topic: c.message,
      summary: `GitHub push (${c.shortSha}): ${c.message}`,
      details: `Automatically synced from ${syncEntry.fullName} (${syncEntry.defaultBranch}).`,
      outcome: `Commit ${c.shortSha}`,
      artifact: `git:${c.shortSha}`,
      files: [],
      externalUrl: c.url,
    };
    parentId = id;
    return node;
  });

  const newWorklog = [...fresh].reverse().map((c) => ({
    date: c.date,
    type: "commit",
    title: c.message,
    detail: `Live sync · ${c.shortSha}`,
    badge: "live",
    url: c.url,
  }));

  const newTimeline = [...fresh].reverse().slice(0, 6).map((c) => ({
    date: c.date,
    kind: "git-day",
    summary: `[${c.shortSha}] ${c.message}`,
    steps: [`Synced automatically from ${syncEntry.fullName} (${syncEntry.defaultBranch})`],
    artifacts: [`git:${c.shortSha}`],
    status: "Synced",
    url: c.url,
  }));

  return {
    addedCommits: fresh.length,
    project: {
      ...proj,
      steps: [...baseSteps, ...newSteps],
      worklog: [...newWorklog, ...(proj.worklog || [])],
      timeline: [...newTimeline, ...(proj.timeline || [])],
    },
  };
}

export function renderLiveRepoStrip(syncEntry, { addedCommits = 0, compact = false } = {}) {
  if (!syncEntry) return "";
  const latest = syncEntry.recentCommits?.[0];
  const pushedLabel = formatRelativeDate(syncEntry.pushedAt) || String(syncEntry.pushedAt || "").slice(0, 10);
  const langEntries = Object.entries(syncEntry.languages || {}).slice(0, 3);
  const langText = langEntries.map(([k, v]) => `${k} ${v}%`).join(" · ");
  const syncMode = syncEntry.source === "github-live" ? "Live GitHub API" : "Auto-synced";

  return `
    <div class="live-sync-strip mono ${compact ? "is-compact" : ""}" role="status" aria-label="Latest GitHub activity">
      <div class="live-sync-meta">
        <span class="live-sync-badge"><i class="live-dot" aria-hidden="true"></i>${esc(syncMode)}</span>
        <span>${esc(syncEntry.defaultBranch || "main")}</span>
        ${pushedLabel ? `<span>pushed ${esc(pushedLabel)}</span>` : ""}
        ${syncEntry.totalCommits ? `<span>${esc(syncEntry.totalCommits)} commits</span>` : ""}
        ${addedCommits > 0 ? `<span class="accent-txt">+${addedCommits} commits synced</span>` : ""}
        ${!compact && langText ? `<span class="muted-txt">${esc(langText)}</span>` : ""}
      </div>
      ${latest ? `
        <a class="live-sync-commit" href="${esc(safeUrl(latest.url))}" target="_blank" rel="noopener noreferrer">
          <span class="accent-txt">${esc(latest.shortSha)}</span>
          <span class="live-sync-msg">${esc(latest.message)}</span>
          <span aria-hidden="true">↗</span>
        </a>` : ""}
    </div>`;
}
