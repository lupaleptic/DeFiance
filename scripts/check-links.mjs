#!/usr/bin/env node
/**
 * Checks every external link a project page shows: its official accounts
 * (website, X, Telegram, Discord, YouTube, Reddit) and the block-explorer link
 * for every contract address, and the X accounts of key team members. The site
 * shows no other outside links.
 *
 *   npm run links:check
 *
 * Each link gets one of:
 *   ok       answered 2xx/3xx
 *   broken   404/410, or the host doesn't exist / refuses the connection
 *   blocked  the site refuses robots (401/403/429/999, Cloudflare): open it by hand
 *   error    timeout or 5xx: try again later
 *
 * Writes src/data/link-report.json (every link that isn't ok, and where it appears).
 */
import { readFile, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";

const ROOT = new URL("../", import.meta.url);
const DATA = new URL("src/data/", ROOT);
const OUT = new URL("src/data/link-report.json", ROOT);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CONCURRENCY = 10;

const links = new Map(); // url → Set of "where"
const add = (url, where) => {
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) return;
  if (!links.has(url)) links.set(url, new Set());
  links.get(url).add(where);
};

/** The account kinds a project page links to (src/lib/real-data.ts, SHOWN_ACCOUNTS). */
const SHOWN = new Set(["website", "x", "telegram", "discord", "youtube", "reddit"]);

async function collect() {
  const jiti = createJiti(import.meta.url);
  const { chainInfo } = await jiti.import(new URL("src/lib/format.ts", ROOT).pathname);
  const market = JSON.parse(await readFile(new URL("market-snapshot.json", DATA), "utf8"));
  for (const p of market.projects) {
    for (const a of p.accounts) if (SHOWN.has(a.kind)) add(a.url, `account › ${p.slug} › ${a.kind}`);
    for (const c of p.contracts) add(chainInfo(c.chain).explorer?.(c.address), `explorer › ${p.slug} › ${c.chain}`);
  }
  // X accounts of a project's key people (Team card).
  const profiles = JSON.parse(await readFile(new URL("profile-snapshot.json", DATA), "utf8"));
  for (const [slug, p] of Object.entries(profiles.projects))
    for (const person of p.team.people) if (person.x) add(`https://x.com/${person.x}`, `team › ${slug} › ${person.name}`);
}

async function check(url) {
  const attempt = async (method) => {
    const res = await fetch(url, { method, redirect: "follow", headers: { "user-agent": UA, accept: "text/html,*/*" }, signal: AbortSignal.timeout(20_000) });
    if (method === "GET") res.body?.cancel().catch(() => {});
    return res.status;
  };
  try {
    let status = await attempt("HEAD");
    if (status === 405 || status === 404 || status === 403 || status >= 500) status = await attempt("GET");
    if (status < 400) return { status, result: "ok" };
    if (status === 404 || status === 410) return { status, result: "broken" };
    if ([401, 403, 429, 451, 999].includes(status)) return { status, result: "blocked" };
    return { status, result: "error" };
  } catch (e) {
    const code = e.cause?.code ?? e.name;
    if (["ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID"].includes(code)) return { status: 0, result: "broken", reason: code };
    return { status: 0, result: "error", reason: code };
  }
}

async function main() {
  await collect();
  const urls = [...links.keys()];
  console.log(`Checking ${urls.length} links…`);
  const results = new Map();
  let i = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < urls.length) {
        const url = urls[i++];
        results.set(url, await check(url));
      }
    }),
  );
  const count = { ok: 0, broken: 0, blocked: 0, error: 0 };
  const problems = [];
  for (const [url, r] of results) {
    count[r.result]++;
    if (r.result !== "ok") problems.push({ url, ...r, where: [...links.get(url)].sort() });
  }
  problems.sort((a, b) => ["broken", "error", "blocked"].indexOf(a.result) - ["broken", "error", "blocked"].indexOf(b.result) || a.url.localeCompare(b.url));
  await writeFile(OUT, `${JSON.stringify({ checkedAt: new Date().toISOString(), total: urls.length, count, problems }, null, 2)}\n`);
  console.log(count);
  for (const p of problems.filter((p) => p.result === "broken")) console.log(`BROKEN ${p.status || p.reason} ${p.url}  (${p.where.join("; ")})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
