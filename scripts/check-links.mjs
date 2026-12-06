#!/usr/bin/env node
/**
 * Checks every external link the site shows: official accounts and logos,
 * sources behind aggregated items and Pulse Reports, news, sentiment quotes,
 * block-explorer links for every contract address, and links written in the
 * code.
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
import { readdir, readFile, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";

const ROOT = new URL("../", import.meta.url);
const DATA = new URL("src/data/", ROOT);
const OUT = new URL("src/data/link-report.json", ROOT);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CONCURRENCY = 10;
/** API endpoints our collectors call; they're not links people click. */
const SKIP = /^(https?:\/\/)(api\.|coins\.llama\.fi|public\.api\.bsky\.app|rpc\.|xrplcluster|horizon\.stellar|localhost|example\.)/;

const links = new Map(); // url → Set of "where"
const add = (url, where) => {
  if (typeof url !== "string" || !/^https?:\/\//.test(url) || SKIP.test(url) || url.includes("${") || url.endsWith("$")) return;
  if (!links.has(url)) links.set(url, new Set());
  links.get(url).add(where);
};

/** Walks a JSON value, labelling links with the file and the project they belong to. */
function walk(value, file, project = null, parentKey = "") {
  const where = project ? `${file} › ${project}` : file;
  if (typeof value === "string") return add(value, where);
  if (Array.isArray(value)) return value.forEach((v) => walk(v, file, project));
  if (value && typeof value === "object") {
    const here = typeof value.slug === "string" ? value.slug : project;
    for (const [k, v] of Object.entries(value)) walk(v, file, parentKey === "projects" && !project ? k : here, k);
  }
}

async function collect() {
  for (const f of await readdir(DATA)) {
    if (!f.endsWith(".json") || f === "link-report.json") continue;
    walk(JSON.parse(await readFile(new URL(f, DATA), "utf8")), f);
  }
  // Explorer links shown next to every contract address.
  const jiti = createJiti(import.meta.url);
  const { chainInfo } = await jiti.import(new URL("src/lib/format.ts", ROOT).pathname);
  const market = JSON.parse(await readFile(new URL("market-snapshot.json", DATA), "utf8"));
  for (const p of market.projects) for (const c of p.contracts) add(chainInfo(c.chain).explorer(c.address), `explorer › ${p.slug} › ${c.chain}`);
  // Links written in the code.
  const { execSync } = await import("node:child_process");
  const out = execSync(`grep -rhoE "https?://[^\\"'\\\`) <>{}]+" src --include=*.tsx --include=*.ts || true`, { cwd: ROOT.pathname }).toString();
  for (const u of new Set(out.split("\n").filter(Boolean))) add(u.replace(/[.,;]+$/, ""), "code");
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
