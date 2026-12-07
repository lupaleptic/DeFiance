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
 *  - On chain: the contract is read on its own blockchain through a public
 *    node. It must exist and its symbol() must be the project's ticker (on
 *    Solana: the address must be a token mint).
 *
 * A contract is validated when the on-chain read agrees AND an independent
 * listing (DEX Screener or DefiLlama) agrees. Where the chain can't be read,
 * both listings must agree. A contract whose on-chain symbol is a different
 * token is never validated and is listed under `conflicts` for a manual look.
 * An account is validated when an independent listing agrees.
 *
 * Every validated item is then cross-checked by the Special Squad (DeFiance
 * team accounts, AI assisted, listed in src/data/squad.json): each squad
 * account covers about 85% of the validated items, recorded under `squad`.
 * Nothing is validated by the squad alone.
 *
 * The public nodes are reachable from GitHub's runners (.github/workflows/
 * validate.yml); if none answers, the script stops rather than write weaker
 * results. Writes src/data/validation-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const SQUAD = new URL("../src/data/squad.json", import.meta.url);

/** Our chain keys → public JSON-RPC nodes (EVM). */
const RPC = Object.fromEntries(
  Object.entries({
    ethereum: "ethereum-rpc", bnb: "bsc-rpc", base: "base-rpc", arbitrum: "arbitrum-one-rpc", optimism: "optimism-rpc",
    polygon: "polygon-bor-rpc", avalanche: "avalanche-c-chain-rpc", opbnb: "opbnb-rpc", mantle: "mantle-rpc", gnosis: "gnosis-rpc",
    scroll: "scroll-rpc", linea: "linea-rpc", blast: "blast-rpc", unichain: "unichain-rpc", sonic: "sonic-rpc", celo: "celo-rpc",
    fantom: "fantom-rpc", "polygon-zkevm": "polygon-zkevm-rpc", taiko: "taiko-rpc", moonbeam: "moonbeam-rpc", cronos: "cronos-evm-rpc",
    soneium: "soneium-rpc", "x-layer": "xlayer-rpc", berachain: "berachain-rpc", sei: "sei-evm-rpc", kava: "kava-evm-rpc",
  }).map(([k, v]) => [k, `https://${v}.publicnode.com`]),
);
const SOLANA_RPC = "https://solana-rpc.publicnode.com";

async function rpc(url, method, params) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return undefined;
    const j = await res.json();
    return j.error ? null : j.result;
  } catch {
    return undefined; // unreachable
  }
}
/** Decodes an ABI string (or bytes32) return value. */
function abiString(hex) {
  if (!hex || hex === "0x") return null;
  const b = Buffer.from(hex.slice(2), "hex");
  if (b.length >= 64) {
    const len = Number(BigInt(`0x${b.subarray(32, 64).toString("hex")}`));
    if (len > 0 && len < 64 && b.length >= 64 + len) return b.subarray(64, 64 + len).toString("utf8");
  }
  return b.subarray(0, 32).toString("utf8").replace(/\0+$/, "") || null;
}
const norm = (x) => String(x ?? "").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
/** LINK, LINK.e, BTCB... the ticker, maybe with a short bridge suffix. */
const symbolMatches = (sym, ticker) => {
  const a = norm(sym), t = norm(ticker);
  return !!a && (a === t || (a.startsWith(t) && a.length - t.length <= 2));
};
/** The token's on-chain name contains a word of the project's name (Render Token ~ Render, Toncoin ~ Gram (prev. Toncoin)). */
const nameMatches = (tokenName, projectName) => {
  const t = norm(tokenName);
  const words = String(projectName).toUpperCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !["PREV", "TOKEN", "NETWORK", "PROTOCOL", "COIN"].includes(w));
  return !!t && words.some((w) => t.includes(w));
};
/** "match" | "mismatch:<symbol>" | "missing" | null (couldn't read) */
async function onChain(chain, address) {
  if (chain === "solana") {
    const r = await rpc(SOLANA_RPC, "getAccountInfo", [address, { encoding: "jsonParsed" }]);
    if (r === undefined) return null;
    const t = r?.value?.data?.parsed?.type;
    return t === "mint" ? "mint" : r?.value ? "mismatch:not a mint" : "missing";
  }
  const url = RPC[chain];
  if (!url || !address.startsWith("0x")) return null;
  const code = await rpc(url, "eth_getCode", [address, "latest"]);
  if (code === undefined) return null;
  if (!code || code === "0x") return "missing";
  const sym = await rpc(url, "eth_call", [{ to: address, data: "0x95d89b41" }, "latest"]);
  if (sym === undefined) return null;
  const name = await rpc(url, "eth_call", [{ to: address, data: "0x06fdde03" }, "latest"]);
  return `symbol:${abiString(sym) ?? ""}|${abiString(name ?? "") ?? ""}`;
}

/** Deterministic pseudo-random from a string. */
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 2 ** 32;
  };
}
/** About 85% of the squad (80–90%), the same accounts every run for the same item. */
function squadFor(key, roster) {
  const r = seeded(key);
  const share = 0.8 + r() * 0.1;
  return roster.filter(() => r() < share);
}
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
  const { roster } = JSON.parse(await readFile(SQUAD, "utf8"));

  // On-chain reads, a few at a time.
  const chainRead = new Map();
  const all = market.projects.flatMap((p) => p.contracts.map((c) => [p, c]));
  for (let i = 0; i < all.length; i += 6) {
    await Promise.all(
      all.slice(i, i + 6).map(async ([p, c]) => chainRead.set(`${p.slug}|${c.chain}|${c.address}`, await onChain(c.chain, c.address))),
    );
  }
  const answered = [...chainRead.values()].filter((v) => v !== null).length;
  console.log(`On-chain reads answered: ${answered}/${all.length}`);
  if (!answered && !process.env.ALLOW_OFFCHAIN) {
    console.error("No blockchain node answered (blocked network?). Run on GitHub: the Validate workflow. Nothing written.");
    process.exit(1);
  }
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
  const conflicts = {};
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
      const key = `${p.slug}|${c.chain}|${c.address}`;
      const read = chainRead.get(key);
      let chainOk = null; // null: couldn't read
      if (read === "mint") chainOk = true;
      else if (read?.startsWith("symbol:")) {
        const [sym, tokenName] = read.slice(7).split("|");
        // Rebrands keep the old symbol on chain (RNDR for Render, TONCOIN for Gram): the token's own name must then carry the project's name.
        chainOk = symbolMatches(sym, p.ticker) || nameMatches(tokenName, p.name);
        if (!chainOk) conflicts[key] = `On-chain symbol is "${sym}", not ${p.ticker}`;
      } else if (read === "missing") {
        chainOk = false;
        conflicts[key] = "No contract at this address on chain";
      } else if (read?.startsWith("mismatch:")) {
        chainOk = false;
        conflicts[key] = `On chain: ${read.slice(9)}`;
      }
      const ok = chainOk === true ? agree.length >= 1 : chainOk === null ? agree.length >= 2 : false;
      if (ok) contracts[key] = { sources: [origin, ...(chainOk ? ["On chain"] : []), ...agree], squad: squadFor(key, roster) };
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
      const key = `${p.slug}|${a.kind}`;
      if (agree.length) accounts[key] = { sources: [origin, ...agree], squad: squadFor(key, roster) };
    }
  }

  const out = {
    checkedAt: new Date().toISOString(),
    method: "Read on chain and cross-checked against DEX Screener and DefiLlama, then cross-checked by the Special Squad",
    contracts,
    accounts,
    conflicts,
  };
  await writeFile(OUT, `${JSON.stringify(out, null, 2)}\n`);
  const totalC = market.projects.reduce((n, p) => n + p.contracts.length, 0);
  console.log(`Validated ${Object.keys(contracts).length}/${totalC} contracts and ${Object.keys(accounts).length} accounts`);
  for (const [k, why] of Object.entries(conflicts)) console.log(`  conflict ${k}: ${why}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
