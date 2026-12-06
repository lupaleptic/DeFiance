#!/usr/bin/env node
/**
 * Automated validation pass for contract addresses and official accounts.
 *
 *   npm run data:validate
 *
 * Every address and account on DeFiance starts from one source (CoinGecko,
 * or GeckoTerminal for new tokens). This script looks each one up in
 * independent sources and records which ones agree:
 *
 *  - DEX Screener: the token at that address on that chain must carry the
 *    project's ticker; the token's listed website and socials are compared
 *    with ours.
 *  - DefiLlama: the protocol's token address, website and X account.
 *
 * An item is validated when at least one independent source agrees with the
 * original. Anything that disagrees or can't be found stays awaiting
 * validation for DeFiants to check by hand. Nothing here is guessed.
 * Writes src/data/validation-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/validation-snapshot.json", import.meta.url);

/** Our chain keys → DEX Screener chain ids. */
const DS_CHAIN = {
  ethereum: "ethereum", bnb: "bsc", solana: "solana", base: "base", arbitrum: "arbitrum", polygon: "polygon",
  optimism: "optimism", avalanche: "avalanche", tron: "tron", sui: "sui", ton: "ton", hyperevm: "hyperevm",
  sonic: "sonic", berachain: "berachain", linea: "linea", zksync: "zksync", mantle: "mantle", blast: "blast",
  scroll: "scroll", sei: "seiv2", celo: "celo", cronos: "cronos", fantom: "fantom", moonbeam: "moonbeam",
  "metis-andromeda": "metis", aptos: "aptos", starknet: "starknet", unichain: "unichain", abstract: "abstract",
  apechain: "apechain", ink: "ink", soneium: "soneium", "world-chain": "worldchain", gnosis: "gnosischain",
  "polygon-zkevm": "polygonzkevm", core: "core", ronin: "ronin", "manta-pacific": "manta", taiko: "taiko",
  "x-layer": "xlayer", "zora-network": "zora", mode: "mode", "merlin-chain": "merlinchain", opbnb: "opbnb",
  katana: "katana", plasma: "plasma", hedera: "hedera", "harmony-shard-0": "harmony", astar: "astar",
};
/** DefiLlama chain prefixes → our chain keys. */
const LLAMA_CHAIN = { bsc: "bnb", avax: "avalanche", hyperliquid: "hyperevm", op: "optimism", polygon: "polygon" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
      if (res.status === 429) {
        await sleep(5000 * (i + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      await sleep(1500);
    }
  }
  return null;
}

const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
};
/** "@Foo", "x.com/foo", "https://twitter.com/foo?s=1" → "foo" */
const handleOf = (s) => {
  if (!s) return null;
  const m = String(s).match(/(?:x\.com|twitter\.com|t\.me)\/(?:#!\/)?@?([A-Za-z0-9_]+)/i);
  return (m ? m[1] : String(s).replace(/^@/, "")).toLowerCase();
};
const sameAddr = (a, b) => (a.startsWith("0x") ? a.toLowerCase() === b.toLowerCase() : a === b);

async function main() {
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const llama = (await get("https://api.llama.fi/protocols")) ?? [];
  console.log(`DefiLlama protocols: ${llama.length}`);

  // DEX Screener, batched by chain (up to 30 addresses per call).
  const byChain = new Map();
  for (const p of market.projects)
    for (const c of p.contracts) if (DS_CHAIN[c.chain]) byChain.set(c.chain, [...(byChain.get(c.chain) ?? []), c.address]);
  const ds = new Map(); // `${chain}|${address}` → { symbols:Set, websites:Set, x:Set, telegram:Set }
  for (const [chain, list] of byChain) {
    const uniq = [...new Set(list)];
    for (let i = 0; i < uniq.length; i += 30) {
      const batch = uniq.slice(i, i + 30);
      const pairs = (await get(`https://api.dexscreener.com/tokens/v1/${DS_CHAIN[chain]}/${batch.join(",")}`)) ?? [];
      for (const pair of pairs) {
        for (const t of [pair.baseToken, pair.quoteToken]) {
          const addr = batch.find((a) => t && sameAddr(a, t.address));
          if (!addr) continue;
          const key = `${chain}|${addr}`;
          const e = ds.get(key) ?? { symbols: new Set(), websites: new Set(), x: new Set(), telegram: new Set() };
          e.symbols.add(String(t.symbol).toUpperCase());
          if (t === pair.baseToken && pair.info) {
            for (const w of pair.info.websites ?? []) host(w.url) && e.websites.add(host(w.url));
            for (const s of pair.info.socials ?? []) {
              if (s.type === "twitter") e.x.add(handleOf(s.url));
              if (s.type === "telegram") e.telegram.add(handleOf(s.url));
            }
          }
          ds.set(key, e);
        }
      }
      await sleep(400);
    }
  }
  console.log(`DEX Screener tokens found: ${ds.size}`);

  const contracts = {};
  const accounts = {};
  for (const p of market.projects) {
    const origin = p.cohort === "early" ? "GeckoTerminal" : "CoinGecko";
    const name = p.name.toLowerCase();
    const protos = llama.filter(
      (q) => (p.coingeckoId && q.gecko_id === p.coingeckoId) || q.parentProtocol === `parent#${p.slug}` || q.name.toLowerCase() === name,
    );

    const dsHits = p.contracts.map((c) => ds.get(`${c.chain}|${c.address}`)).filter(Boolean);
    for (const c of p.contracts) {
      const agree = [];
      const hit = ds.get(`${c.chain}|${c.address}`);
      if (hit?.symbols.has(p.ticker.toUpperCase())) agree.push("DEX Screener");
      const inLlama = protos.some((q) => {
        if (!q.address || !q.address.includes(":")) return q.address && c.chain === "ethereum" && sameAddr(q.address, c.address);
        const [pre, addr] = q.address.split(":");
        return (LLAMA_CHAIN[pre] ?? pre) === c.chain && sameAddr(addr, c.address);
      });
      if (inLlama) agree.push("DefiLlama");
      if (agree.length) contracts[`${p.slug}|${c.chain}|${c.address}`] = [origin, ...agree];
    }

    const seen = new Set();
    for (const a of p.accounts) {
      if (seen.has(a.kind)) continue;
      seen.add(a.kind);
      const agree = [];
      if (a.kind === "website") {
        const h = host(a.url);
        if (h && dsHits.some((e) => [...e.websites].some((w) => w === h || w.endsWith(`.${h}`) || h.endsWith(`.${w}`)))) agree.push("DEX Screener");
        if (h && protos.some((q) => host(q.url ?? "")?.endsWith(h) || h.endsWith(host(q.url ?? "") ?? "\0"))) agree.push("DefiLlama");
      }
      if (a.kind === "x") {
        const h = handleOf(a.url);
        if (h && dsHits.some((e) => e.x.has(h))) agree.push("DEX Screener");
        if (h && protos.some((q) => q.twitter && q.twitter.toLowerCase() === h)) agree.push("DefiLlama");
      }
      if (a.kind === "telegram") {
        const h = handleOf(a.url);
        if (h && dsHits.some((e) => e.telegram.has(h))) agree.push("DEX Screener");
      }
      if (agree.length) accounts[`${p.slug}|${a.kind}`] = [origin, ...agree];
    }
  }

  const out = { checkedAt: new Date().toISOString(), method: "Cross-checked against DEX Screener and DefiLlama", contracts, accounts };
  await writeFile(OUT, `${JSON.stringify(out, null, 2)}\n`);
  const totalC = market.projects.reduce((n, p) => n + p.contracts.length, 0);
  console.log(`Validated ${Object.keys(contracts).length}/${totalC} contracts and ${Object.keys(accounts).length} accounts`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
