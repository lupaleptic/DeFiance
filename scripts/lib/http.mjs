/**
 * Small fetch helper for the data collectors: per-host pacing, retries on
 * 429 / 5xx, and hosts that refuse us (403 or no connection) are skipped for
 * the rest of the run and reported, never retried forever.
 */
const UA = "DeFianceBot/0.2 (+https://lupaleptic.github.io/DeFiance/)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const unreachable = new Set();
const last = new Map();

/**
 * @param {string} url
 * @param {{ json?: boolean, gap?: number, tries?: number, headers?: Record<string,string> }} [opts]
 *   gap: minimum milliseconds between two calls to the same host.
 */
export async function get(url, { json = true, gap = 0, tries = 4, headers = {}, body = null, quiet = false } = {}) {
  const host = new URL(url).host;
  if (unreachable.has(host)) return null;
  for (let i = 0; i < tries; i++) {
    const wait = (last.get(host) ?? 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    last.set(host, Date.now());
    let res;
    try {
      res = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: {
          "user-agent": UA,
          accept: json ? "application/json" : "text/html,application/xml",
          ...(body ? { "content-type": "application/json" } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      if (i < tries - 1) {
        await sleep(3000);
        continue;
      }
      unreachable.add(host);
      console.warn(`  ${host} unreachable, skipping it for this run`);
      return null;
    }
    if (res.ok) return json ? res.json().catch(() => null) : res.text();
    // 430 is Blockchair's "daily limit used up" (shared CI addresses hit it); retrying only wastes calls.
    if (res.status === 403 || res.status === 401 || res.status === 430) {
      unreachable.add(host);
      console.warn(`  ${host} refused (${res.status}), skipping it for this run`);
      return null;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(10_000 * (i + 1));
      continue;
    }
    if (!quiet) console.warn(`  ${host} answered ${res.status} for ${new URL(url).pathname.slice(0, 60)}`);
    return null;
  }
  return null;
}

export const decode = (t) =>
  t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

export const stripHtml = (html) => decode(html.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
