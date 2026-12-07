#!/usr/bin/env node
/**
 * Keep DeFiance in step with Sentinel's markets.
 *
 *   npm run data:sentinel
 *
 * Reads the market list (PAIRS) from Sentinel's public source
 * (lupaleptic/sentinel, lib/config.ts) and, for every market:
 *
 *  1. finds the project on CoinGecko: a project already on DeFiance with that
 *     ticker, otherwise a CoinGecko search on the market's name whose symbol
 *     matches the ticker (the largest by market cap wins). OVERRIDES below
 *     settles any market this gets wrong;
 *  2. adds the project to DeFiance if it isn't listed yet (through
 *     fetch-market-data.mjs, ADD_IDS);
 *  3. writes src/data/sentinel-markets.json, which the site reads to show the
 *     live Sentinel price and chart on that project's page.
 *
 * A market removed from Sentinel disappears from the file, and its project
 * goes back to "price trend not available". The project itself stays listed.
 *
 * Runs every few hours on GitHub (.github/workflows/sentinel.yml).
 */
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const SOURCE =
  "https://raw.githubusercontent.com/lupaleptic/sentinel/main/lib/config.ts";
const CG = "https://api.coingecko.com/api/v3";
const OUT = new URL("../src/data/sentinel-markets.json", import.meta.url);
const SNAPSHOT = new URL("../src/data/market-snapshot.json", import.meta.url);

/** Sentinel symbol → CoinGecko id, for markets the automatic match gets wrong. */
const OVERRIDES = {
  BNBUSDT: "binancecoin",
  TONUSDT: "the-open-network",
  NEARUSDT: "near",
  THEUSDT: "thena",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cg(path) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(`${CG}${path}`, {
      headers: { accept: "application/json" },
    });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await sleep(15_000 * (i + 1));
      continue;
    }
    throw new Error(`${res.status} ${path}`);
  }
  throw new Error(`gave up on ${path}`);
}

async function sentinelPairs() {
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`Sentinel config: ${res.status}`);
  const text = await res.text();
  const block = text.match(/export const PAIRS\s*=\s*\[([\s\S]*?)\];/);
  if (!block) throw new Error("PAIRS not found in Sentinel's config");
  const pairs = [
    ...block[1].matchAll(
      /\{\s*symbol:\s*"([A-Z0-9]+)",\s*name:\s*"([^"]+)",\s*ticker:\s*"([A-Z0-9]+)"\s*\}/g,
    ),
  ].map(([, symbol, name, ticker]) => ({ symbol, name, ticker }));
  if (pairs.length < 5)
    throw new Error(
      `Only ${pairs.length} markets parsed from Sentinel's config; refusing to sync`,
    );
  return pairs;
}

async function resolve(pair, snapshot, previous) {
  if (OVERRIDES[pair.symbol]) return OVERRIDES[pair.symbol];
  const known = previous.find((m) => m.symbol === pair.symbol && m.coingeckoId);
  if (known) return known.coingeckoId;
  const listed = snapshot.projects.filter(
    (p) => p.coingeckoId && p.ticker.toUpperCase() === pair.ticker,
  );
  if (listed.length === 1) return listed[0].coingeckoId;
  await sleep(3000);
  const { coins } = await cg(`/search?query=${encodeURIComponent(pair.name)}`);
  const matches = (coins ?? []).filter(
    (c) => c.symbol?.toUpperCase() === pair.ticker,
  );
  matches.sort(
    (a, b) => (a.market_cap_rank ?? 1e9) - (b.market_cap_rank ?? 1e9),
  );
  return matches[0]?.id ?? null;
}

async function main() {
  const pairs = await sentinelPairs();
  const previous = await readFile(OUT, "utf8")
    .then((t) => JSON.parse(t).markets)
    .catch(() => []);
  let snapshot = JSON.parse(await readFile(SNAPSHOT, "utf8"));

  const ids = new Map();
  for (const pair of pairs) {
    const id = await resolve(pair, snapshot, previous);
    ids.set(pair.symbol, id);
    console.log(`  ${pair.symbol} → ${id ?? "no CoinGecko match"}`);
  }

  const missing = [
    ...new Set(
      [...ids.values()].filter(
        (id) => id && !snapshot.projects.some((p) => p.coingeckoId === id),
      ),
    ),
  ];
  if (missing.length) {
    console.log(`Adding to DeFiance: ${missing.join(", ")}`);
    execFileSync(
      process.execPath,
      [new URL("./fetch-market-data.mjs", import.meta.url).pathname],
      {
        env: { ...process.env, ADD_IDS: missing.join(",") },
        stdio: "inherit",
      },
    );
    snapshot = JSON.parse(await readFile(SNAPSHOT, "utf8"));
  }

  const markets = pairs.map((pair) => {
    const id = ids.get(pair.symbol);
    const project = id
      ? snapshot.projects.find((p) => p.coingeckoId === id)
      : null;
    return { ...pair, coingeckoId: id, slug: project?.slug ?? null };
  });
  const before = JSON.stringify(previous);
  if (before === JSON.stringify(markets)) {
    console.log("Sentinel markets unchanged.");
    return;
  }
  await writeFile(
    OUT,
    `${JSON.stringify({ syncedAt: new Date().toISOString(), source: SOURCE, markets }, null, 2)}\n`,
  );
  const linked = markets.filter((m) => m.slug).length;
  console.log(
    `Wrote ${markets.length} Sentinel markets, ${linked} linked to DeFiance projects.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
