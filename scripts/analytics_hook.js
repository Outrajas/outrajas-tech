/**
 * Privacy-first, zero-cookie analytics loader for outrajas.tech.
 *
 * Strictly DORMANT by default (zero third-party requests, zero cookies,
 * zero localStorage tracking) so the "Zero trackers" footer promise stays true.
 *
 * To turn on cookie-free traffic analytics later, set ONE provider in
 * data/site_config.json (analytics.provider = "cloudflare" | "plausible" | "umami")
 * and supply its public site token/domain.
 */
let analyticsLoaded = false;

export async function initPrivacyAnalytics() {
  if (analyticsLoaded) return;
  // Never track local previews or Do-Not-Track / Global Privacy Control browsers
  const host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;

  try {
    const res = await fetch("/data/site_config.json", { cache: "no-cache" });
    if (!res.ok) return;
    const cfg = await res.json();
    const a = cfg?.analytics;
    if (!a || !a.enabled) return;

    if (a.provider === "cloudflare" && a.token) {
      const s = document.createElement("script");
      s.defer = true;
      s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", JSON.stringify({ token: String(a.token) }));
      s.crossOrigin = "anonymous";
      document.head.appendChild(s);
      analyticsLoaded = true;
    } else if (a.provider === "plausible" && a.domain && a.scriptSrc) {
      const s = document.createElement("script");
      s.defer = true;
      s.src = String(a.scriptSrc);
      s.setAttribute("data-domain", String(a.domain));
      document.head.appendChild(s);
      analyticsLoaded = true;
    } else if (a.provider === "umami" && a.websiteId && a.scriptSrc) {
      const s = document.createElement("script");
      s.defer = true;
      s.src = String(a.scriptSrc);
      s.setAttribute("data-website-id", String(a.websiteId));
      document.head.appendChild(s);
      analyticsLoaded = true;
    }
  } catch {}
}
