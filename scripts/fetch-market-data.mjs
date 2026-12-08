#!/usr/bin/env node
/**
 * Pull a real market snapshot into src/data/market-snapshot.json.
 *
 *   npm run data:fetch
 *
 * Three groups of projects:
 *   top    – the 100 largest by market cap (stablecoins and tokenized
 *            funds, stocks or metals left out: they are not projects)
 *   mid    – 10 DeFi projects ranked 100–200
 *   early  – 10 young tokens (1–120 days) trending on DEXes, that have a
 *            public website or X account and real liquidity. Tokenized
 *            stocks, wrapped coins, stablecoins and tokens that reuse a
 *            well-known ticker (likely copycats) are left out.
 *
 * META_ONLY=1 refreshes TVL and descriptions in the existing snapshot.
 * EARLY_ONLY=1 keeps the top and mid groups from the existing snapshot and
 * refreshes only the early group (CoinGecko's rate limit makes a full run slow).
 * TOP_ONLY=1 refreshes only the top group and keeps mid and early as they are.
 * ADD_NEXT=100 adds the next 100 projects by market cap that aren't listed yet,
 * with the same filters as the top group (cohort "mid").
 * ADD_IDS=id1,id2 adds those CoinGecko projects to the existing snapshot
 * (used by sync-sentinel.mjs when Sentinel lists a market DeFiance doesn't).
 *
 * Sources: CoinGecko (markets, details, price history), GeckoTerminal
 * (trending pools, token info, OHLCV), DefiLlama (TVL). Everything the
 * script collects is marked unverified: members confirm it later.
 *
 * The snapshot is committed so builds are deterministic and the static
 * site never depends on a third-party API being up.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";

const OUT = new URL("../src/data/market-snapshot.json", import.meta.url);
const CG = "https://api.coingecko.com/api/v3";
const GT = "https://api.geckoterminal.com/api/v2";
const LLAMA = "https://api.llama.fi";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** How many of the largest projects to track, and how far down the ranking to look for them. */
const TOP = 100;
const TOP_SCAN = 220;
let lastCg = 0;

async function get(url, { cg = false, tries = 5 } = {}) {
  for (let i = 0; i < tries; i++) {
    if (cg) {
      // Public CoinGecko allows roughly 10–30 calls a minute.
      const wait = lastCg + 3000 - Date.now();
      if (wait > 0) await sleep(wait);
      lastCg = Date.now();
    }
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      const backoff = 15_000 * (i + 1);
      console.warn(`  ${res.status} on ${url.slice(0, 90)}… retrying in ${backoff / 1000}s`);
      await sleep(backoff);
      continue;
    }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up on ${url}`);
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

const NOT_A_PROJECT = [
  "Stablecoins",
  "USD Stablecoin",
  "EUR Stablecoin",
  "Fiat-backed Stablecoin",
  "Yield-Bearing Stablecoin",
  "Tokenized Gold",
  "Tokenized Commodities",
  "Tokenized Treasury Bills (T-Bills)",
  "Tokenized Treasury Bonds (T-Bonds)",
  "Tokenized Stock",
  "Tokenized Assets",
  "Tokenized Private Credit",
  "Tokenized Money Market Funds",
  "Wrapped-Tokens",
  "Bridged-Tokens",
  "Liquid Staking Tokens",
  "Yield-Bearing Tokens",
];

const looksLikeAsset = (c) => {
  const s = `${c.id} ${c.symbol} ${c.name}`.toLowerCase();
  if (/(^|[^a-z])(usd|eur|jpy|gold|silver|fund|stock|xstock|bstock|heloc|sstn|sstl|ssl|t-bill|treasury|clo)/.test(s)) return true;
  if (c.current_price > 0.97 && c.current_price < 1.03 && Math.abs(c.price_change_percentage_24h ?? 0) < 1) return true;
  return false;
};

/** CoinGecko sometimes lists a referral link as the homepage; keep the plain address. */
function plainLink(u) {
  try {
    const url = new URL(u);
    if (/affiliate|referral/i.test(url.pathname)) return `${url.origin}/`;
    if ([...url.searchParams.keys()].some((k) => /^(ref|referral|aff|affiliate|utm_\w+)$/i.test(k))) url.search = "";
    return url.toString();
  } catch {
    return u;
  }
}

const isProject = (detail) =>
  !detail.categories?.some((cat) => NOT_A_PROJECT.includes(cat)) && !/\bvault\b/i.test(detail.name ?? "");
const isDefi = (detail) =>
  detail.categories?.some((cat) =>
    /Decentralized Finance|Decentralized Exchange|Lending|Derivatives|Liquid Staking Governance|Yield|Oracle|Perpetuals|Automated Market Maker|Restaking/i.test(cat),
  );

/* ------------------------------------------------------------------ */
/* Shaping                                                             */
/* ------------------------------------------------------------------ */

const CG_CHAIN = {
  ethereum: "ethereum",
  "arbitrum-one": "arbitrum",
  base: "base",
  "optimistic-ethereum": "optimism",
  "binance-smart-chain": "bnb",
  "polygon-pos": "polygon",
  solana: "solana",
  avalanche: "avalanche",
  tron: "tron",
  sui: "sui",
  "the-open-network": "ton",
  hyperevm: "hyperevm",
  sonic: "sonic",
  berachain: "berachain",
  aptos: "aptos",
  near: "near",
  stellar: "stellar",
  cardano: "cardano",
  linea: "linea",
  "zksync": "zksync",
  mantle: "mantle",
  "sei-v2": "sei",
  monad: "monad",
  blast: "blast",
  scroll: "scroll",
  xdai: "gnosis",
  osmosis: "osmosis",
  injective: "injective",
  "hedera-hashgraph": "hedera",
  "xrp": "xrp",
  "unichain": "unichain",
};
const GT_CHAIN = { solana: "solana", base: "base", eth: "ethereum", bsc: "bnb", arbitrum: "arbitrum" };

const chainName = (c) => ({ bnb: "BNB Chain" })[c] ?? c[0].toUpperCase() + c.slice(1);

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const ENTITIES = { "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };

/** First two sentences, without markup. Dots inside names (ether.fi, Sun.io) don't end a sentence. */
function brief(text = "") {
  const plain = text
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain || /^deployed (using|with|on)\b/i.test(plain) || /https?:\/\//.test(plain.slice(0, 60))) return "";
  const sentences = plain.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
  const out = sentences.slice(0, 2).join(" ").trim();
  return out.length > 320 ? `${out.slice(0, 317).replace(/\s+\S*$/, "")}…` : out;
}

const NOT_TVL = new Set(["CEX", "Chain", "Canonical Bridge", "Foundation"]);

/**
 * DefiLlama TVL by CoinGecko id. Protocols with several products (PancakeSwap
 * AMM v2, v3, …) are summed under their parent.
 */
async function llamaTvl() {
  const { protocols, parentProtocols } = await get(`${LLAMA}/lite/protocols2`);
  const sum = new Map();
  const add = (key, p) => {
    if (!key || NOT_TVL.has(p.category) || !(p.tvl > 0)) return;
    const s = sum.get(key) ?? { tvl: 0, prevWeek: 0, chains: new Map() };
    s.tvl += p.tvl;
    s.prevWeek += p.tvlPrevWeek ?? p.tvl;
    for (const [chain, v] of Object.entries(p.chainTvls ?? {})) {
      if (/-|borrowed|staking|pool2|vesting|treasury/i.test(chain)) continue;
      s.chains.set(chain, (s.chains.get(chain) ?? 0) + (v.tvl ?? 0));
    }
    sum.set(key, s);
  };
  for (const p of protocols) {
    if (p.parentProtocol) add(p.parentProtocol, p);
    else add(p.geckoId, p);
  }
  const byGecko = new Map();
  for (const parent of parentProtocols) if (parent.gecko_id && sum.has(parent.id)) byGecko.set(parent.gecko_id, sum.get(parent.id));
  for (const p of protocols) if (!p.parentProtocol && p.geckoId && sum.has(p.geckoId)) byGecko.set(p.geckoId, sum.get(p.geckoId));
  const out = new Map();
  for (const [id, s] of byGecko) {
    if (s.tvl < 1_000_000) continue;
    out.set(id, {
      usd: Math.round(s.tvl),
      change7d: s.prevWeek ? +(((s.tvl - s.prevWeek) / s.prevWeek) * 100).toFixed(2) : null,
      chains: [...s.chains].sort((a, b) => b[1] - a[1]).map(([c]) => c).slice(0, 6),
    });
  }
  return out;
}

function accountsFromCg(links) {
  const out = [];
  const home = links.homepage?.find(Boolean);
  if (home) out.push({ kind: "website", url: plainLink(home), handle: new URL(home).hostname.replace(/^www\./, "") });
  if (links.twitter_screen_name)
    out.push({ kind: "x", url: `https://x.com/${links.twitter_screen_name}`, handle: `@${links.twitter_screen_name}` });
  if (links.telegram_channel_identifier)
    out.push({
      kind: "telegram",
      url: `https://t.me/${links.telegram_channel_identifier}`,
      handle: `t.me/${links.telegram_channel_identifier}`,
    });
  const discord = links.chat_url?.find((u) => /discord\.(gg|com)/.test(u));
  if (discord) out.push({ kind: "discord", url: discord, handle: discord.replace(/^https?:\/\/(www\.)?/, "") });
  const reddit = links.subreddit_url;
  if (reddit && /reddit\.com\/r\/[^/]+/.test(reddit)) out.push({ kind: "reddit", url: reddit, handle: `r/${reddit.match(/\/r\/([^/?#]+)/)[1]}` });
  const youtube = [...(links.chat_url ?? []), ...(links.announcement_url ?? [])].find((u) => /youtube\.com\/(@|c\/|channel\/|user\/)/.test(u));
  if (youtube) out.push({ kind: "youtube", url: youtube, handle: youtube.replace(/^https?:\/\/(www\.)?/, "") });
  return out;
}

function contractsFromCg(detail) {
  const out = [];
  for (const [platform, address] of Object.entries(detail.platforms ?? {})) {
    if (!platform || !address) continue;
    out.push({ chain: CG_CHAIN[platform] ?? platform, address });
  }
  return out;
}

/** Daily closes for a year, plus hourly closes for the last week. */
async function cgPrices(id) {
  const year = await get(`${CG}/coins/${id}/market_chart?vs_currency=usd&days=365&interval=daily`, { cg: true });
  const week = await get(`${CG}/coins/${id}/market_chart?vs_currency=usd&days=7`, { cg: true });
  const weekStart = week.prices[0]?.[0] ?? Infinity;
  const pts = [...year.prices.filter(([t]) => t < weekStart), ...week.prices];
  return pts.map(([t, p]) => ({ t: new Date(t).toISOString(), p: +p.toPrecision(6) }));
}

async function fromCoinGecko(market, cohort, llama) {
  const id = market.id;
  const d = await get(
    `${CG}/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
    { cg: true },
  );
  return { d, build: async () => shapeCg(d, market, cohort, llama, await cgPrices(id)) };
}

function shapeCg(d, m, cohort, llama, prices) {
  const md = d.market_data;
  const tvl = llama.get(d.id) ?? null;
  return {
    slug: slugify(d.name),
    cohort,
    rank: m.market_cap_rank,
    coingeckoId: d.id,
    name: d.name.replace(/[\u200B-\u200D\uFEFF]/g, "").trim(),
    ticker: d.symbol.toUpperCase(),
    image: d.image?.large ?? m.image,
    description: brief(d.description?.en) || `${d.name} (${d.symbol.toUpperCase()}).`,
    categories: (d.categories ?? []).filter((c) => !/Ecosystem|Portfolio|Index|Native$/.test(c)).slice(0, 4),
    launched: d.genesis_date ?? null,
    accounts: accountsFromCg(d.links ?? {}),
    contracts: contractsFromCg(d),
    market: {
      price: m.current_price,
      marketCap: m.market_cap,
      fdv: m.fully_diluted_valuation ?? md.fully_diluted_valuation?.usd ?? m.market_cap,
      volume24h: m.total_volume,
      change24h: m.price_change_percentage_24h ?? 0,
      change7d: m.price_change_percentage_7d_in_currency ?? null,
    },
    supply: { circulating: md.circulating_supply, total: md.total_supply, max: md.max_supply },
    ath: { price: md.ath?.usd ?? null, date: md.ath_date?.usd ?? null, changePct: md.ath_change_percentage?.usd ?? null },
    tvl,
    dex: null,
    prices,
  };
}

/* ------------------------------------------------------------------ */
/* Early tokens from DEX data                                          */
/* ------------------------------------------------------------------ */

const MAJOR = /^(w?eth|w?sol|w?bnb|usdc|usdt|cbbtc|wbtc|cbeth|steth|virtual|weth)$/i;
/** Tokenized companies, wrapped or bridged coins and dollar tokens are not early projects. */
const NOT_EARLY =
  /\b(inc|corp|corporation|company|pbc|ltd|plc|llc|holdings|group|technologies|wrapped|bridged|staked|dollar|usd|euro|stock|xstock|bstock|etf|tokenized|treasury|gold)\b/i;

async function earlyCandidates() {
  const pools = [];
  for (const net of Object.keys(GT_CHAIN)) {
    for (const kind of ["trending_pools?duration=24h", "trending_pools?duration=24h&page=2", "trending_pools?duration=6h"]) {
      const res = await get(`${GT}/networks/${net}/${kind}&include=base_token`).catch(() => null);
      await sleep(2200); // GeckoTerminal allows ~30 calls a minute
      for (const p of res?.data ?? []) pools.push({ net, p });
    }
  }
  const now = Date.now();
  const seen = new Set();
  return pools
    .map(({ net, p }) => {
      const a = p.attributes;
      const token = p.relationships.base_token.data.id.split("_").slice(1).join("_");
      return {
        net,
        token,
        pool: a.address,
        name: a.name,
        ageDays: (now - Date.parse(a.pool_created_at)) / 86_400_000,
        createdAt: a.pool_created_at,
        liquidity: +a.reserve_in_usd || 0,
        fdv: +a.fdv_usd || 0,
        marketCap: +a.market_cap_usd || 0,
        volume24h: +a.volume_usd.h24 || 0,
        change24h: +a.price_change_percentage.h24 || 0,
        price: +a.base_token_price_usd || 0,
        txns: a.transactions?.h24 ?? { buys: 0, sells: 0 },
        dexId: p.relationships.dex?.data?.id ?? null,
        base: a.name.split(" / ")[0],
      };
    })
    .filter((c) => c.ageDays >= 1 && c.ageDays <= 120 && c.liquidity >= 50_000 && c.volume24h >= 100_000 && !MAJOR.test(c.base))
    .filter((c) => !(c.price > 0.97 && c.price < 1.03))
    .filter((c) => c.fdv > 0 && c.liquidity / c.fdv > 0.01) // liquidity at least 1% of valuation
    .sort((a, b) => b.volume24h - a.volume24h)
    .filter((c) => (seen.has(c.token) ? false : (seen.add(c.token), true)));
}

async function shapeEarly(c, takenTickers) {
  const info = (await get(`${GT}/networks/${c.net}/tokens/${c.token}/info`))?.data?.attributes;
  await sleep(2200);
  if (!info) return null;
  const symbol = (info.symbol || c.base).toUpperCase();
  if (NOT_EARLY.test(`${info.name} ${symbol}`) || /dollar|governance token/i.test(info.name)) return null;
  // Reusing a well-known ticker on another chain is the classic copycat scam.
  if (takenTickers.has(symbol)) return null;
  const hasPresence = info.websites?.length || info.twitter_handle || info.telegram_handle;
  if (!hasPresence || (info.gt_score ?? 0) < 40) return null;

  const accounts = [];
  const site = info.websites?.find(Boolean);
  if (site) accounts.push({ kind: "website", url: site, handle: new URL(site).hostname.replace(/^www\./, "") });
  if (info.twitter_handle)
    accounts.push({ kind: "x", url: `https://x.com/${info.twitter_handle}`, handle: `@${info.twitter_handle}` });
  if (info.telegram_handle)
    accounts.push({ kind: "telegram", url: `https://t.me/${info.telegram_handle}`, handle: `t.me/${info.telegram_handle}` });
  if (info.discord_url) accounts.push({ kind: "discord", url: info.discord_url, handle: info.discord_url.replace(/^https?:\/\//, "") });

  const [hourly, daily] = await Promise.all([
    get(`${GT}/networks/${c.net}/pools/${c.pool}/ohlcv/hour?aggregate=1&limit=168&currency=usd`),
    get(`${GT}/networks/${c.net}/pools/${c.pool}/ohlcv/day?aggregate=1&limit=365&currency=usd`),
  ]);
  await sleep(4400);
  const h = hourly?.data?.attributes?.ohlcv_list ?? [];
  const dly = daily?.data?.attributes?.ohlcv_list ?? [];
  const firstHour = Math.min(...h.map((x) => x[0]), Infinity);
  const prices = [...dly.filter((x) => x[0] < firstHour), ...h]
    .sort((a, b) => a[0] - b[0])
    .map((x) => ({ t: new Date(x[0] * 1000).toISOString(), p: +(+x[4]).toPrecision(6) }));

  const holders = info.holders?.count ?? null;
  return {
    slug: slugify(info.name || c.base),
    cohort: "early",
    rank: null,
    coingeckoId: info.coingecko_coin_id ?? null,
    name: info.name || c.base,
    ticker: (info.symbol || c.base).toUpperCase(),
    image: info.image_url && info.image_url !== "missing.png" ? info.image_url : null,
    description: brief(info.description) || `${info.name} is a young token trading on ${chainName(GT_CHAIN[c.net])} DEXes.`,
    categories: ["New token", ...(info.categories ?? []).slice(0, 2)],
    launched: c.createdAt,
    accounts,
    contracts: [{ chain: GT_CHAIN[c.net], address: c.token }],
    market: {
      price: c.price,
      marketCap: c.marketCap || c.fdv,
      fdv: c.fdv,
      volume24h: c.volume24h,
      change24h: c.change24h,
      change7d: null,
    },
    supply: null,
    ath: null,
    tvl: null,
    dex: {
      network: GT_CHAIN[c.net],
      pool: c.pool,
      dex: c.dexId,
      liquidityUsd: c.liquidity,
      createdAt: c.createdAt,
      buys24h: c.txns.buys ?? 0,
      sells24h: c.txns.sells ?? 0,
      holders,
      top10Share: info.holders?.distribution_percentage?.top_10 ? +info.holders.distribution_percentage.top_10 / 100 : null,
      gtScore: info.gt_score ? Math.round(info.gt_score) : null,
      url: `https://www.geckoterminal.com/${c.net}/pools/${c.pool}`,
    },
    prices,
  };
}

/* ------------------------------------------------------------------ */

async function main() {
  if (process.env.EARLY_ONLY) return refreshEarly();
  if (process.env.META_ONLY) return refreshMeta();
  if (process.env.TOP_ONLY) return refreshTop();
  if (process.env.ADD_NEXT) return addNext(Number(process.env.ADD_NEXT));
  if (process.env.ADD_IDS) return addProjects(process.env.ADD_IDS.split(",").filter(Boolean));
  console.log("DefiLlama protocols…");
  const llama = await llamaTvl();

  console.log("CoinGecko markets…");
  const markets = [
    ...(await get(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&price_change_percentage=7d`, { cg: true })),
  ];

  const projects = [];
  const pick = async (cands, n, cohort, test) => {
    const chosen = [];
    for (const m of cands) {
      if (chosen.length >= n) break;
      if (looksLikeAsset(m)) continue;
      const { d, build } = await fromCoinGecko(m, cohort, llama);
      if (!isProject(d) || !test(d)) {
        console.log(`  skip ${m.id}`);
        continue;
      }
      console.log(`  ${cohort} #${m.market_cap_rank} ${m.id}`);
      chosen.push(await build());
    }
    return chosen;
  };

  console.log(`Top ${TOP}…`);
  projects.push(...(await pick(markets.filter((m) => m.market_cap_rank <= TOP_SCAN), TOP, "top", () => true)));
  console.log("DeFi, ranks 100–200…");
  projects.push(
    ...(await pick(
      markets.filter((m) => m.market_cap_rank >= 100 && m.market_cap_rank <= 200 && !projects.some((p) => p.coingeckoId === m.id)),
      10,
      "mid",
      isDefi,
    )),
  );

  const taken = new Set(markets.map((m) => m.symbol.toUpperCase()));
  projects.push(...(await pickEarly(projects, taken)));
  await save({ fetchedAt: new Date().toISOString(), sources: ["CoinGecko", "GeckoTerminal", "DefiLlama"], projects });
}

/** Add projects by CoinGecko id, keeping everything already in the snapshot. */
async function addProjects(ids) {
  const old = JSON.parse(await readFile(OUT, "utf8"));
  const llama = await llamaTvl();
  const markets = await get(`${CG}/coins/markets?vs_currency=usd&ids=${ids.join(",")}&price_change_percentage=7d`, { cg: true });
  for (const m of markets) {
    if (old.projects.some((p) => p.coingeckoId === m.id)) continue;
    const cohort = m.market_cap_rank && m.market_cap_rank <= TOP ? "top" : "mid";
    const { build } = await fromCoinGecko(m, cohort, llama);
    const p = await build();
    if (old.projects.some((x) => x.slug === p.slug)) p.slug = `${p.slug}-${p.ticker.toLowerCase()}`;
    console.log(`  added ${cohort} #${m.market_cap_rank ?? "?"} ${m.id}`);
    old.projects.push(p);
  }
  await save(old);
}

/** Add the next n projects by market cap that aren't listed yet, keeping everything already in the snapshot. */
/** Record the day a project joined DeFiance, for "Recent listings" on the home page. */
async function stampListed(slug) {
  const file = new URL("../src/data/listed-at.json", import.meta.url);
  const data = JSON.parse(await readFile(file, "utf8").catch(() => '{"projects":{}}'));
  data.projects[slug] ??= new Date().toISOString().slice(0, 10);
  await writeFile(file, JSON.stringify(data, null, 1) + "\n");
}

async function addNext(n) {
  const old = JSON.parse(await readFile(OUT, "utf8"));
  const listed = new Set(old.projects.map((p) => p.coingeckoId).filter(Boolean));
  const llama = await llamaTvl();
  const markets = [];
  for (const page of [1, 2])
    markets.push(
      ...(await get(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${page}&price_change_percentage=7d`, { cg: true })),
    );
  let added = 0;
  for (const m of markets) {
    if (added >= n) break;
    if (listed.has(m.id) || !m.market_cap_rank || looksLikeAsset(m)) continue;
    const { d, build } = await fromCoinGecko(m, "mid", llama);
    if (!isProject(d)) continue;
    const p = await build();
    if (old.projects.some((x) => x.slug === p.slug)) p.slug = `${p.slug}-${p.ticker.toLowerCase()}`;
    old.projects.push(p);
    await stampListed(p.slug);
    added++;
    console.log(`  added ${added}/${n} #${m.market_cap_rank} ${m.id}`);
    // Save as we go: a full run takes a while under CoinGecko's rate limit.
    if (added % 10 === 0) await save(old);
  }
  await save(old);
}

/** Refresh the top group only; mid and early projects keep their entries (and their slugs). */
async function refreshTop() {
  const old = JSON.parse(await readFile(OUT, "utf8"));
  const llama = await llamaTvl();
  const markets = [];
  for (const page of [1, 2])
    markets.push(
      ...(await get(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${page}&price_change_percentage=7d`, { cg: true })),
    );
  const others = old.projects.filter((p) => p.cohort !== "top");
  const kept = new Map(old.projects.map((p) => [p.coingeckoId, p]));
  const chosen = [];
  for (const m of markets.filter((x) => x.market_cap_rank && x.market_cap_rank <= TOP_SCAN)) {
    if (chosen.length >= TOP) break;
    if (looksLikeAsset(m)) continue;
    const { d, build } = await fromCoinGecko(m, "top", llama);
    if (!isProject(d)) {
      console.log(`  skip ${m.id}`);
      continue;
    }
    const p = await build();
    // A project already on DeFiance keeps its slug, so its reports and research stay attached.
    const prev = kept.get(m.id);
    if (prev) p.slug = prev.slug;
    console.log(`  top #${m.market_cap_rank} ${m.id}`);
    chosen.push(p);
  }
  const ids = new Set(chosen.map((p) => p.coingeckoId));
  const rest = others.filter((p) => !p.coingeckoId || !ids.has(p.coingeckoId));
  await save({ ...old, fetchedAt: new Date().toISOString(), projects: [...chosen, ...rest] });
}

async function pickEarly(projects, taken) {
  console.log("Early tokens…");
  const chosen = [];
  for (const c of await earlyCandidates()) {
    if (chosen.length >= 10) break;
    if (taken.has(c.base.toUpperCase())) continue;
    const p = await shapeEarly(c, taken).catch((e) => (console.warn(`  ${c.base}: ${e.message}`), null));
    if (!p || p.prices.length < 2) continue;
    if ([...projects, ...chosen].some((x) => x.slug === p.slug)) p.slug = `${p.slug}-${p.contracts[0].chain}`;
    console.log(`  early ${p.name} (${p.dex.network}, ${Math.round(c.ageDays)}d)`);
    chosen.push(p);
    taken.add(p.ticker);
  }
  return chosen;
}

async function refreshEarly() {
  const old = JSON.parse(await readFile(OUT, "utf8"));
  const kept = old.projects.filter((p) => p.cohort !== "early");
  const markets = await get(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1`, { cg: true });
  const taken = new Set([...markets.map((m) => m.symbol.toUpperCase()), ...kept.map((p) => p.ticker)]);
  const early = await pickEarly(kept, taken);
  await save({ ...old, projects: [...kept, ...early] });
}

/** Re-derive TVL and descriptions for the existing top and mid groups. */
async function refreshMeta() {
  const old = JSON.parse(await readFile(OUT, "utf8"));
  const llama = await llamaTvl();
  for (const p of old.projects) {
    if (p.cohort === "early" || !p.coingeckoId) continue;
    p.tvl = llama.get(p.coingeckoId) ?? null;
    const d = await get(`${CG}/coins/${p.coingeckoId}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, { cg: true });
    p.description = brief(d.description?.en) || `${d.name} (${d.symbol.toUpperCase()}).`;
    console.log(`  ${p.slug}${p.tvl ? ` TVL $${Math.round(p.tvl.usd / 1e6)}M` : ""}`);
  }
  await save(old);
}

async function save(snapshot) {
  await mkdir(new URL("../src/data/", import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify(snapshot));
  console.log(`Wrote ${snapshot.projects.length} projects.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
