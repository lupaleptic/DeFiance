#!/usr/bin/env node
/**
 * Project activity for every listed project: on-chain data, tracked wallets,
 * project updates, security incidents and news.
 *
 *   npm run data:activity
 *
 * Sources (each optional; anything unreachable is skipped and reported):
 *   GeckoTerminal – main DEX pool, holders, top-10 share, developer wallet,
 *                   mint / freeze authority, honeypot flag, large trades
 *   Blockscout    – EVM tokens (Ethereum, Base, Arbitrum, Optimism): named
 *                   top holders, verified contract, transfers, exchange flows
 *   Blockchair    – Bitcoin-style coins: holders and the largest transfers
 *   BNB Chain     – balances of attributed wallets; holder counts of BEP-20
 *                   tokens (NodeReal, with NODEREAL_API_KEY; public RPC otherwise)
 *   Telegram      – posts in the project's official channel (announcements)
 *   GitHub        – releases of the project's most active repositories
 *   DefiLlama     – recorded hacks and exploits
 *   Google News   – recent articles about the project (linked topics)
 *
 * Writes src/data/activity-snapshot.json and keeps wallet balances per day in
 * src/data/activity-history.json to measure 7-day changes.
 */
import { readFile, writeFile } from "node:fs/promises";
import { decode, get, stripHtml, unreachable } from "./lib/http.mjs";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const RESEARCH = new URL("../src/data/research-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/activity-snapshot.json", import.meta.url);
const HISTORY = new URL("../src/data/activity-history.json", import.meta.url);
const GT = "https://api.geckoterminal.com/api/v2";
const GT_GAP = 2200; // free plan: 30 calls a minute
const DAY = 86_400_000;
const ONLY = process.env.ONLY?.split(",") ?? null; // e.g. ONLY=geckoterminal,hacks

const use = (source) => !ONLY || ONLY.includes(source);
/** Stop starting new projects after this many minutes, so the job saves before GitHub's timeout. */
const BUDGET = Number(process.env.TIME_BUDGET_MIN ?? 90) * 60_000;
const STARTED = Date.now();

/* ------------------------------------------------------------------ */
/* Chains                                                              */
/* ------------------------------------------------------------------ */

/** Our chain keys (from CoinGecko) → GeckoTerminal networks. */
const GT_NET = {
  ethereum: "eth",
  bnb: "bsc",
  "binance-smart-chain": "bsc",
  base: "base",
  arbitrum: "arbitrum",
  "arbitrum-one": "arbitrum",
  optimism: "optimism",
  "optimistic-ethereum": "optimism",
  solana: "solana",
  tron: "tron",
  "polygon-pos": "polygon_pos",
  avalanche: "avax",
  hyperliquid: "hyperevm",
  hyperevm: "hyperevm",
  sui: "sui-network",
  ton: "ton",
  berachain: "berachain",
};
/** GeckoTerminal network → DEXTools chain slug. */
const DEXTOOLS = {
  eth: "ether",
  bsc: "bnb",
  base: "base",
  arbitrum: "arbitrum",
  optimism: "optimism",
  solana: "solana",
  tron: "tron",
  polygon_pos: "polygon",
  avax: "avalanche",
  ton: "ton",
  "sui-network": "sui",
  berachain: "berachain",
  hyperevm: "hyperevm",
};
/** GeckoTerminal network → Blockscout instance. */
const BLOCKSCOUT = {
  eth: "https://eth.blockscout.com",
  base: "https://base.blockscout.com",
  arbitrum: "https://arbitrum.blockscout.com",
  optimism: "https://optimism.blockscout.com",
};
/** Native coins Blockchair covers. */
const BLOCKCHAIR = {
  bitcoin: { chain: "bitcoin", decimals: 8 },
  litecoin: { chain: "litecoin", decimals: 8 },
  "bitcoin-cash": { chain: "bitcoin-cash", decimals: 8 },
  dogecoin: { chain: "dogecoin", decimals: 8 },
  zcash: { chain: "zcash", decimals: 8 },
};
/** Coins whose listed contract is a legacy or bridged copy, not the coin itself. */
const NO_TOKEN = new Set(["bnb"]);
/** Chains where wallet-level data is not available by design or from free sources. */
const NATIVE_NOTE = {
  monero: "Monero hides balances and transfers by design, so there is no wallet data to track.",
};

/* ------------------------------------------------------------------ */
/* Wallet labels                                                       */
/* ------------------------------------------------------------------ */

const EXCHANGE = /binance|coinbase|kraken|okx|okex|bybit|bitfinex|kucoin|gate\.io|gateio|\bgate\b|htx|huobi|crypto\.com|upbit|bitget|mexc|gemini|robinhood|bitstamp|bithumb|poloniex|whitebit|bitvavo|bingx|lbank|deribit/i;
const DEX = /uniswap|pancake|sushi|curve|balancer|aerodrome|velodrome|raydium|orca|meteora|pool|pair|router|1inch|0x: exchange|camelot|trader joe|maverick|fluid|aggregat/i;
const TREASURY = /treasury|multisig|gnosis safe|\bsafe\b|\bdao\b|reserve/i;
const VESTING = /vesting|vest\b|lock|timelock|unlock/i;
const TEAM = /team|foundation|deployer|founder|labs|developer|ecosystem fund/i;

function labelOf(name, isContract) {
  if (name) {
    if (EXCHANGE.test(name)) return { name, kind: "exchange" };
    if (VESTING.test(name)) return { name, kind: "vesting" };
    if (TREASURY.test(name)) return { name, kind: "treasury" };
    if (TEAM.test(name)) return { name, kind: "team" };
    if (DEX.test(name)) return { name, kind: "dex" };
    return { name, kind: isContract ? "unknown" : "whale" };
  }
  return null;
}
const short = (a) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/* ------------------------------------------------------------------ */
/* GeckoTerminal: DEX pool, holders, developer wallet, large trades    */
/* ------------------------------------------------------------------ */

function mainToken(p) {
  if (p.dex) {
    const network = GT_NET[p.dex.network] ?? p.dex.network;
    const c = p.contracts.find((x) => GT_NET[x.chain] === network && dexReady(x)) ?? p.contracts.find(dexReady);
    return c ? { network, address: c.address, chain: c.chain } : null;
  }
  for (const c of p.contracts) if (GT_NET[c.chain] && dexReady(c)) return { network: GT_NET[c.chain], address: c.address, chain: c.chain };
  return null;
}

/**
 * CoinGecko's "hyperliquid" platform lists HyperCore token IDs (16 bytes),
 * which aren't HyperEVM contracts, so DEX data can't be looked up for them.
 */
function dexReady(c) {
  return c.chain !== "hyperliquid" || /^0x[0-9a-f]{40}$/i.test(c.address);
}

async function geckoterminal(p, token) {
  const [pools, info] = [
    await get(`${GT}/networks/${token.network}/tokens/${token.address}/pools?page=1`, { gap: GT_GAP }),
    await get(`${GT}/networks/${token.network}/tokens/${token.address}/info`, { gap: GT_GAP }),
  ];
  const pool = pools?.data
    ?.map((d) => ({
      address: d.attributes.address,
      name: d.attributes.name,
      dex: d.relationships?.dex?.data?.id ?? null,
      liquidity: +d.attributes.reserve_in_usd || 0,
      volume24h: +d.attributes.volume_usd?.h24 || 0,
      buys: d.attributes.transactions?.h24?.buys ?? 0,
      sells: d.attributes.transactions?.h24?.sells ?? 0,
    }))
    .sort((a, b) => b.liquidity - a.liquidity)[0];
  const a = info?.data?.attributes;
  const out = {
    pool: pool ?? null,
    liquidityUsd: pools?.data ? pools.data.reduce((n, d) => n + (+d.attributes.reserve_in_usd || 0), 0) : null,
    holders: a?.holders?.count ?? null,
    // GeckoTerminal sometimes measures against the wrong supply (e.g. 1566%); an impossible share is dropped, not shown.
    top10Share: (() => {
      const v = a?.holders?.distribution_percentage?.top_10 ? +a.holders.distribution_percentage.top_10 / 100 : null;
      return v != null && v > 0 && v <= 1 ? v : null;
    })(),
    mintAuthority: a?.mint_authority ?? null,
    freezeAuthority: a?.freeze_authority ?? null,
    honeypot: a?.is_honeypot ?? null,
    developer: a?.developer_address
      ? { address: a.developer_address, holdingPct: a.developer_holding_percentage != null ? +a.developer_holding_percentage : null }
      : null,
    trades: [],
    tradeWindowHours: null,
  };
  if (!pool) return out;

  // Large trades in the main pool: the threshold scales with the pool so small tokens show something.
  const threshold = p.cohort === "top" ? 100_000 : p.cohort === "mid" ? 10_000 : Math.max(2_000, Math.min(25_000, pool.liquidity * 0.01));
  const all = await get(`${GT}/networks/${token.network}/pools/${pool.address}/trades`, { gap: GT_GAP });
  const trades = (all?.data ?? []).map((t) => t.attributes);
  const big = await get(`${GT}/networks/${token.network}/pools/${pool.address}/trades?trade_volume_in_usd_greater_than=${Math.round(threshold)}`, { gap: GT_GAP });
  const bigTrades = (big?.data ?? []).map((t) => t.attributes).filter((t) => Date.now() - Date.parse(t.block_timestamp) <= 7 * DAY);
  if (trades.length) {
    const times = trades.map((t) => Date.parse(t.block_timestamp));
    out.tradeWindowHours = Math.max(1, Math.round((Math.max(...times) - Math.min(...times)) / 3_600_000));
    out.buyUsd = trades.filter((t) => t.kind === "buy").reduce((n, t) => n + (+t.volume_in_usd || 0), 0);
    out.sellUsd = trades.filter((t) => t.kind === "sell").reduce((n, t) => n + (+t.volume_in_usd || 0), 0);
  }
  out.threshold = threshold;
  out.trades = bigTrades
    .sort((x, y) => +y.volume_in_usd - +x.volume_in_usd)
    .slice(0, 8)
    .map((t) => ({
      date: t.block_timestamp,
      kind: t.kind,
      usd: +t.volume_in_usd,
      amount: t.kind === "buy" ? +t.to_token_amount : +t.from_token_amount,
      trader: t.tx_from_address,
      txHash: t.tx_hash,
    }));
  return out;
}

/* ------------------------------------------------------------------ */
/* Blockscout: named holders, transfers, exchange flows                */
/* ------------------------------------------------------------------ */

async function blockscout(base, address, priceUsd, cohort) {
  const token = await get(`${base}/api/v2/tokens/${address}`, { gap: 400 });
  if (!token) return null;
  const decimals = +token.decimals || 18;
  const supply = token.total_supply ? +token.total_supply / 10 ** decimals : null;
  const contract = await get(`${base}/api/v2/addresses/${address}`, { gap: 400 });
  const holdersPage = await get(`${base}/api/v2/tokens/${address}/holders`, { gap: 400 });

  const nameOf = (a) => a?.name || a?.metadata?.tags?.find((t) => t.name)?.name || a?.public_tags?.[0]?.display_name || null;
  const holders = (holdersPage?.items ?? []).map((h) => {
    const name = nameOf(h.address);
    return {
      address: h.address.hash,
      balance: +h.value / 10 ** decimals,
      isContract: Boolean(h.address.is_contract),
      label: labelOf(name, h.address.is_contract) ?? (h.address.is_contract ? { name: `Contract ${short(h.address.hash)}`, kind: "unknown" } : { name: `Whale ${short(h.address.hash)}`, kind: "whale" }),
    };
  });
  const people = holders.filter((h) => !h.isContract && h.label.kind !== "exchange");
  const share = supply ? people.slice(0, 10).reduce((n, h) => n + h.balance, 0) / supply : null;
  const top10Share = share != null && share > 0 && share <= 1 ? share : null;

  // Recent transfers: up to 20 pages (1,000 transfers) or 7 days, whichever comes first.
  const transfers = [];
  let params = "";
  for (let page = 0; page < 20; page++) {
    const d = await get(`${base}/api/v2/tokens/${address}/transfers${params}`, { gap: 400 });
    if (!d?.items?.length) break;
    for (const t of d.items) {
      const value = +(t.total?.value ?? 0) / 10 ** (+t.total?.decimals || decimals);
      transfers.push({
        date: t.timestamp,
        txHash: t.transaction_hash ?? t.tx_hash,
        amount: value,
        from: { address: t.from?.hash, name: nameOf(t.from), isContract: t.from?.is_contract },
        to: { address: t.to?.hash, name: nameOf(t.to), isContract: t.to?.is_contract },
      });
    }
    const oldest = Date.parse(d.items[d.items.length - 1].timestamp);
    if (Date.now() - oldest > 7 * DAY || !d.next_page_params) break;
    params = `?${new URLSearchParams(d.next_page_params)}`;
  }
  const recent = transfers.filter((t) => Date.now() - Date.parse(t.date) <= 7 * DAY);
  const isEx = (s) => Boolean(s.name && EXCHANGE.test(s.name));
  const inflow = recent.filter((t) => isEx(t.to) && !isEx(t.from)).reduce((n, t) => n + t.amount, 0);
  const outflow = recent.filter((t) => isEx(t.from) && !isEx(t.to)).reduce((n, t) => n + t.amount, 0);
  const span = recent.length ? (Date.now() - Math.min(...recent.map((t) => Date.parse(t.date)))) / DAY : 0;

  const threshold = cohort === "top" ? 500_000 : cohort === "mid" ? 100_000 : 10_000;
  const toLabel = (s) =>
    labelOf(s.name, s.isContract) ?? (s.isContract ? { name: `Contract ${short(s.address ?? "")}`, kind: "unknown" } : { name: short(s.address ?? ""), kind: "unknown" });
  const large = priceUsd
    ? recent
        .filter((t) => t.amount * priceUsd >= threshold)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 8)
        .map((t) => ({ date: t.date, txHash: t.txHash, amount: t.amount, usd: t.amount * priceUsd, from: toLabel(t.from), to: toLabel(t.to) }))
    : [];

  return {
    holders: token.holders_count ? +token.holders_count : (token.holders ? +token.holders : null),
    top10Share,
    verified: contract ? Boolean(contract.is_verified) : null,
    topHolders: holders.slice(0, 25),
    exchangeInflow: inflow,
    exchangeOutflow: outflow,
    flowDays: Math.min(7, Math.max(span, 0)),
    transfersRead: recent.length,
    large,
    threshold,
  };
}

/* ------------------------------------------------------------------ */
/* Blockchair: Bitcoin-style coins                                      */
/* ------------------------------------------------------------------ */

async function blockchair({ chain, decimals }, priceUsd) {
  const stats = await get(`https://api.blockchair.com/${chain}/stats`, { gap: 2500 });
  const since = new Date(Date.now() - 7 * DAY).toISOString().slice(0, 10);
  const txs = await get(
    `https://api.blockchair.com/${chain}/transactions?s=output_total_usd(desc)&limit=8&q=time(${since}..),is_coinbase(false)`,
    { gap: 2500 },
  );
  if (!stats && !txs) return null;
  // A part that failed stays undefined, so the caller can keep the last good value.
  return {
    at: new Date().toISOString(),
    holders: stats ? (stats.data?.hodling_addresses ?? null) : undefined,
    large: txs?.data?.map((t) => ({
      date: new Date(`${t.time.replace(" ", "T")}Z`).toISOString(),
      txHash: t.hash,
      amount: +t.output_total / 10 ** decimals,
      usd: +t.output_total_usd || (priceUsd ? (+t.output_total / 10 ** decimals) * priceUsd : 0),
      from: { name: "Unlabelled wallet", kind: "unknown" },
      to: { name: "Unlabelled wallet", kind: "unknown" },
    })),
  };
}

/**
 * Blockchair's free quota is often used up on shared CI machines. Keep the
 * last good holder count for up to a week and last week's large transfers,
 * rather than blanking the section for a day.
 */
function withLastGood(fresh, prev) {
  const recent = (x) => x && Date.now() - Date.parse(x.at ?? 0) < 7 * DAY;
  const old = recent(prev) ? prev : null;
  const holders = fresh?.holders !== undefined ? fresh.holders : old?.holders ?? null;
  const large = (fresh?.large ?? old?.large ?? []).filter((t) => Date.now() - Date.parse(t.date) < 7 * DAY);
  if (!fresh && !old) return null;
  // `at` dates the holder count, so a kept count still expires a week after it was read.
  return { at: fresh?.holders !== undefined ? fresh.at : old?.at ?? fresh.at, holders, large };
}

/* ------------------------------------------------------------------ */
/* Balances of publicly attributed wallets (from research)             */
/* ------------------------------------------------------------------ */

const rpc = (url, method, params) => get(url, { body: { jsonrpc: "2.0", id: 1, method, params }, gap: 400 });

/** BNB Chain: NodeReal with a key (adds holder counts), the public RPC otherwise. The key sits in the URL, so calls stay quiet. */
const NODEREAL = process.env.NODEREAL_API_KEY ? `https://bsc-mainnet.nodereal.io/v1/${process.env.NODEREAL_API_KEY}` : null;
const BSC_RPC = NODEREAL ?? "https://bsc-dataseed.bnbchain.org";
const bscCall = (method, params) => get(BSC_RPC, { body: { jsonrpc: "2.0", id: 1, method, params }, gap: 250, quiet: true });

/** Holder count of a BEP-20 token (NodeReal only). */
async function bep20Holders(address) {
  if (!NODEREAL) return null;
  const d = await bscCall("nr_getTokenHolderCount", [address]);
  const hex = d?.result?.result ?? d?.result;
  return typeof hex === "string" && /^0x[0-9a-f]+$/i.test(hex) ? parseInt(hex, 16) : null;
}

/** Balance in whole coins, or null. `token` is the project's contract on that chain, for token holdings. */
async function balanceOf(chain, address, token) {
  try {
    switch (chain) {
      case "bitcoin":
      case "litecoin": {
        const base = chain === "bitcoin" ? "https://mempool.space/api" : "https://litecoinspace.org/api";
        const d = await get(`${base}/address/${address}`, { gap: 400 });
        return d ? (d.chain_stats.funded_txo_sum - d.chain_stats.spent_txo_sum) / 1e8 : null;
      }
      case "dogecoin":
      case "bitcoin-cash": {
        const d = await get(`https://api.blockchair.com/${chain}/dashboards/address/${address}`, { gap: 2500 });
        const a = d?.data?.[address]?.address ?? Object.values(d?.data ?? {})[0]?.address;
        return a ? a.balance / 1e8 : null;
      }
      case "ethereum":
      case "base":
      case "arbitrum": {
        const net = { ethereum: "eth", base: "base", arbitrum: "arbitrum" }[chain];
        const bs = BLOCKSCOUT[net];
        if (token) {
          const list = await get(`${bs}/api/v2/addresses/${address}/token-balances`, { gap: 400 });
          const hit = (list ?? []).find((x) => x.token?.address_hash?.toLowerCase() === token.toLowerCase() || x.token?.address?.toLowerCase() === token.toLowerCase());
          return hit ? +hit.value / 10 ** (+hit.token.decimals || 18) : 0;
        }
        const a = await get(`${bs}/api/v2/addresses/${address}`, { gap: 400 });
        return a?.coin_balance != null ? +a.coin_balance / 1e18 : null;
      }
      case "solana": {
        if (token) {
          const d = await rpc("https://api.mainnet-beta.solana.com", "getTokenAccountsByOwner", [address, { mint: token }, { encoding: "jsonParsed" }]);
          return d?.result ? d.result.value.reduce((n, v) => n + (v.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0) : null;
        }
        const d = await rpc("https://api.mainnet-beta.solana.com", "getBalance", [address]);
        return d?.result ? d.result.value / 1e9 : null;
      }
      case "xrp": {
        const d = await get("https://xrplcluster.com/", { body: { method: "account_info", params: [{ account: address, ledger_index: "validated" }] }, gap: 400 });
        return d?.result?.account_data ? +d.result.account_data.Balance / 1e6 : null;
      }
      case "tron": {
        const d = await get(`https://api.trongrid.io/v1/accounts/${address}`, { gap: 400 });
        const a = d?.data?.[0];
        if (!a) return null;
        if (token) return +(a.trc20?.find((t) => t[token])?.[token] ?? 0) / 1e18;
        return a.balance / 1e6;
      }
      case "bnb": {
        if (token) {
          const pad = address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
          const [bal, dec] = await Promise.all([
            bscCall("eth_call", [{ to: token, data: `0x70a08231${pad}` }, "latest"]),
            bscCall("eth_call", [{ to: token, data: "0x313ce567" }, "latest"]),
          ]);
          if (!bal?.result || bal.result === "0x") return null;
          return Number(BigInt(bal.result)) / 10 ** (dec?.result && dec.result !== "0x" ? parseInt(dec.result, 16) : 18);
        }
        const d = await bscCall("eth_getBalance", [address, "latest"]);
        return d?.result ? Number(BigInt(d.result)) / 1e18 : null;
      }
      case "stellar": {
        const d = await get(`https://horizon.stellar.org/accounts/${address}`, { gap: 400 });
        const b = d?.balances?.find((x) => x.asset_type === "native");
        return b ? +b.balance : null;
      }
      case "near": {
        const d = await rpc("https://rpc.mainnet.near.org", "query", { request_type: "view_account", finality: "final", account_id: address });
        return d?.result ? Number(BigInt(d.result.amount) / 10n ** 18n) / 1e6 : null;
      }
      case "cardano": {
        const d = await get("https://api.koios.rest/api/v1/address_info", { body: { _addresses: [address] }, gap: 400 });
        return d?.[0] ? +d[0].balance / 1e6 : null;
      }
      default:
        return null;
    }
  } catch (error) {
    console.warn(`  balance ${chain} ${short(address)} failed: ${error.message}`);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Project updates: Telegram channel posts and GitHub releases          */
/* ------------------------------------------------------------------ */

async function telegramPosts(handle) {
  const html = await get(`https://t.me/s/${handle}`, { json: false, gap: 1500 });
  if (!html || !html.includes("tgme_widget_message_wrap")) return [];
  return html
    .split('class="tgme_widget_message_wrap')
    .slice(1)
    .map((b) => {
      const post = b.match(/data-post="([^"]+)"/)?.[1];
      const date = b.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
      const raw = b.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      if (!post || !date || !raw) return null;
      const text = stripHtml(raw);
      if (text.length < 30) return null;
      return { id: `tg-${post.replace("/", "-")}`, date: new Date(date).toISOString(), text, url: `https://t.me/${post}`, source: "telegram" };
    })
    .filter(Boolean)
    .reverse()
    .slice(0, 8);
}

async function githubReleases(url) {
  const owner = url.match(/github\.com\/([^/?#]+)/)?.[1];
  if (!owner) return [];
  const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const repo = url.match(/github\.com\/[^/?#]+\/([^/?#]+)/)?.[1];
  const repos = repo
    ? [{ name: repo }]
    : ((await get(`https://api.github.com/users/${owner}/repos?sort=pushed&per_page=6`, { headers, gap: 300 })) ?? [])
        .filter((r) => !r.fork && !r.archived)
        .slice(0, 4);
  const out = [];
  for (const r of repos) {
    const rel = (await get(`https://api.github.com/repos/${owner}/${r.name}/releases?per_page=3`, { headers, gap: 300 })) ?? [];
    for (const x of rel) {
      if (x.draft || !x.published_at) continue;
      if (Date.now() - Date.parse(x.published_at) > 120 * DAY) continue;
      const notes = (x.body ?? "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/[#*_`>]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .split("\n")
        .map((l) => l.replace(/^[-\s]+/, "").trim())
        // Lines ending in ":" introduce a link or list that was removed above.
        .filter((l) => l.length > 15 && !/:$/.test(l) && !/^what'?s changed|full changelog|^https?:/i.test(l))
        .slice(0, 2)
        .join(". ");
      out.push({
        id: `gh-${owner}-${r.name}-${x.id}`,
        date: x.published_at,
        title: `${r.name} ${x.tag_name} released${x.name && x.name !== x.tag_name && !x.name.includes(x.tag_name) ? `: ${x.name}` : ""}`,
        text: notes.slice(0, 220),
        url: x.html_url,
        source: "github",
      });
    }
  }
  return out.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 6);
}

/** Turn a post into an announcement: first sentence is the headline, one more sentence of body. */
function toAnnouncement(post) {
  if (post.title) {
    const body = (post.text ?? "").replace(/\s+/g, " ").trim();
    return { id: post.id, date: post.date, title: post.title, body: body.length > 220 ? `${body.slice(0, 217).replace(/\s+\S*$/, "")}…` : body, source: post.source, sourceUrl: post.url };
  }
  const clean = post.text.replace(/\s+/g, " ").trim();
  const parts = clean.match(/[^.!?\n]+[.!?]+(\s|$)/g) ?? [clean];
  let title = parts[0].trim();
  if (title.length > 140) title = `${title.slice(0, 137).replace(/\s+\S*$/, "")}…`;
  const body = parts.slice(1, 2).join("").trim();
  return { id: post.id, date: post.date, title, body: body.length > 220 ? `${body.slice(0, 217)}…` : body, source: post.source, sourceUrl: post.url };
}

/* ------------------------------------------------------------------ */
/* Project blogs: the official website's RSS or Atom feed               */
/* ------------------------------------------------------------------ */

const FEED_LINK = /<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi;
const blogHosts = (html, origin) => {
  const out = new Set();
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1];
    let u;
    try {
      u = new URL(href, origin);
    } catch {
      continue;
    }
    const h = u.hostname;
    if (h === "medium.com" && /^\/@?[\w.-]+\/?$/.test(u.pathname)) out.add(`https://medium.com/feed${u.pathname.replace(/\/$/, "")}`);
    else if (h.endsWith(".medium.com")) out.add(`https://${h}/feed`);
    else if (h.endsWith(".substack.com")) out.add(`https://${h}/feed`);
    else if (/^(blog|news|medium)\./.test(h) || /^\/(blog|news)\/?$/.test(u.pathname)) out.add(`page:${u.origin}${u.pathname}`);
  }
  return [...out].slice(0, 4);
};

async function feedOnPage(url) {
  const html = await get(url, { json: false, gap: 800, tries: 1, quiet: true });
  if (!html) return { html: null, feed: null };
  for (const tag of html.match(FEED_LINK) ?? []) {
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (href && !/comments/i.test(href)) return { html, feed: new URL(href, url).href };
  }
  return { html, feed: null };
}

const looksLikeFeed = (xml) => Boolean(xml && /<(rss|feed)[\s>]/i.test(xml.slice(0, 2000)) && /<(item|entry)[\s>]/i.test(xml));

/** Find a blog feed for the official website: a <link> tag, a linked blog or Medium, or a common path. */
async function findFeed(site) {
  let origin;
  try {
    origin = new URL(site).origin;
  } catch {
    return null;
  }
  const home = await feedOnPage(site);
  if (home.feed) return home.feed;
  if (!home.html) return undefined; // site didn't answer: try again next run
  for (const c of home.html ? blogHosts(home.html, origin) : []) {
    if (!c.startsWith("page:")) {
      if (looksLikeFeed(await get(c, { json: false, gap: 800, tries: 1, quiet: true }))) return c;
      continue;
    }
    const page = c.slice(5);
    const found = (await feedOnPage(page)).feed;
    if (found) return found;
    for (const path of ["rss.xml", "feed", "rss"]) {
      const u = `${page.replace(/\/$/, "")}/${path}`;
      if (looksLikeFeed(await get(u, { json: false, gap: 800, tries: 1, quiet: true }))) return u;
    }
  }
  for (const path of ["/blog/rss.xml", "/feed", "/rss.xml"]) {
    const u = `${origin}${path}`;
    if (looksLikeFeed(await get(u, { json: false, gap: 800, tries: 1, quiet: true }))) return u;
  }
  return null;
}

const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i"));
  return m ? stripHtml(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")) : "";
};

/** The newest posts in a blog feed, last 60 days. */
async function blogPosts(feed) {
  const xml = await get(feed, { json: false, gap: 800, tries: 2, quiet: true });
  if (!looksLikeFeed(xml)) return [];
  const blocks = xml.split(/<item[\s>]|<entry[\s>]/i).slice(1);
  return blocks
    .map((b, i) => {
      const title = tag(b, "title");
      const link = b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ?? tag(b, "link");
      const when = tag(b, "pubDate") || tag(b, "published") || tag(b, "updated") || tag(b, "dc:date");
      const date = Date.parse(when);
      if (!title || !date || Date.now() - date > 60 * DAY || date > Date.now() + DAY) return null;
      const text = (tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded") || tag(b, "content")).slice(0, 400);
      return { id: `blog-${(link || title).replace(/[^a-z0-9]+/gi, "-").slice(-60)}-${i}`, date: new Date(date).toISOString(), title, text, url: link || undefined, source: "project" };
    })
    .filter(Boolean)
    .slice(0, 5);
}

/* ------------------------------------------------------------------ */
/* News (linked topics) and hacks                                      */
/* ------------------------------------------------------------------ */

async function news(name, ticker) {
  const q = `"${name}" (${ticker} OR crypto OR token) when:14d`;
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, { json: false, gap: 1500 });
  if (!xml) return [];
  const want = name.toLowerCase();
  const oneWord = !name.includes(" ");
  const seen = new Set();
  return xml
    .split("<item>")
    .slice(1)
    .map((it) => {
      const tag = (t) => it.match(new RegExp(`<${t}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`))?.[1]?.trim() ?? "";
      const full = decode(tag("title"));
      const source = decode(tag("source")) || full.split(" - ").pop();
      const title = full.replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");
      return { title, source, url: tag("link"), date: tag("pubDate") ? new Date(tag("pubDate")).toISOString() : null };
    })
    .filter((n) => n.title && n.url && n.date && n.title.toLowerCase().includes(want))
    .filter((n) => !oneWord || new RegExp(`\\b${ticker}\\b|crypto|token|coin|defi|blockchain|price|protocol|etf|staking|airdrop`, "i").test(n.title))
    .filter((n) => {
      const k = n.title.toLowerCase().slice(0, 60);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 6);
}

const PRODUCT = /^(amm|clmm|v\d|liquid|intents|protocol|finance|exchange|dex|bridge|perps?|lending|swap|staking|vaults?|launchpad|farm|pools?)$/i;
let hackList = null;
async function hacksFor(name) {
  hackList ??= (await get("https://api.llama.fi/hacks")) ?? [];
  const first = name.toLowerCase().split(/\s+/)[0];
  const exact = name.toLowerCase();
  return hackList
    .filter((h) => {
      const n = (h.name ?? "").toLowerCase();
      if (n === exact || n === first) return true;
      // "Raydium AMM", "ether.fi Liquid", "NEAR Intents": the project's own product, not "Bitcoin Mission".
      const rest = n.startsWith(`${exact} `) ? n.slice(exact.length + 1) : n.startsWith(`${first} `) ? n.slice(first.length + 1) : null;
      return rest !== null && PRODUCT.test(rest);
    })
    .filter((h) => Date.now() - h.date * 1000 < 3 * 365 * DAY)
    .sort((a, b) => b.date - a.date)
    .slice(0, 3)
    .map((h) => ({
      date: new Date(h.date * 1000).toISOString(),
      name: h.name,
      amount: h.amount ?? null,
      technique: h.technique ?? h.classification ?? "Exploit",
      returned: h.returnedFunds ?? null,
      url: h.source || "https://defillama.com/hacks",
    }));
}

/* ------------------------------------------------------------------ */
/* Alerts: automatic rules over the collected data                     */
/* ------------------------------------------------------------------ */

function alertsFor(p, gt, bs, now) {
  const out = [];
  const add = (id, severity, title, detail, rule) => out.push({ id: `${p.slug}-${id}`, date: now, severity, title, detail, rule });
  const top10 = bs?.top10Share ?? gt?.top10Share;
  if (top10 != null && top10 > 0.5)
    add("top10", top10 > 0.7 ? "high" : "medium", `Top 10 wallets hold ${Math.round(top10 * 100)}% of supply`, "A few wallets can move the price a lot by selling.", "Top-10 share > 50%");
  if (gt?.mintAuthority === "yes") add("mint", "high", "Mint authority is still enabled", "The creator can create new tokens at any time.", "Solana mint authority not revoked");
  if (gt?.freezeAuthority === "yes") add("freeze", "high", "Freeze authority is still enabled", "The creator can freeze holders' tokens.", "Solana freeze authority not revoked");
  if (gt?.honeypot === "yes") add("honeypot", "high", "Flagged as a possible honeypot", "Buying may work while selling does not.", "GeckoTerminal honeypot check");
  if (gt?.developer?.holdingPct != null && gt.developer.holdingPct > 5)
    add("dev", gt.developer.holdingPct > 15 ? "high" : "medium", `Developer wallet holds ${gt.developer.holdingPct.toFixed(1)}%`, `Wallet ${short(gt.developer.address)} created the token.`, "Developer holding > 5%");
  if (bs?.verified === false) add("unverified", "medium", "Token contract source is not verified", "The code can't be read on the block explorer.", "Unverified contract");
  const liq = gt?.liquidityUsd;
  if (liq != null && p.market.marketCap > 0 && p.cohort !== "top" && liq / p.market.marketCap < 0.01)
    add("liquidity", "medium", "Thin DEX liquidity", `$${Math.round(liq).toLocaleString("en-US")} in pools against a $${Math.round(p.market.marketCap).toLocaleString("en-US")} market cap.`, "Liquidity < 1% of market cap");
  if (p.market.change24h <= -20) add("drop", "medium", `Price fell ${Math.abs(p.market.change24h).toFixed(0)}% in 24 hours`, "Check for news or large sells before acting.", "24h change below -20%");
  if (bs && bs.exchangeInflow > 0 && bs.exchangeInflow > bs.exchangeOutflow * 2 && bs.exchangeInflow * p.market.price > 1_000_000)
    add("inflow", "low", "More tokens moving onto exchanges", "Exchange deposits are more than twice the withdrawals this week.", "Exchange inflow > 2× outflow");
  return out;
}

/* ------------------------------------------------------------------ */

async function main() {
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const previous = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const history = JSON.parse(await readFile(HISTORY, "utf8").catch(() => "{}"));
  const research = JSON.parse(await readFile(RESEARCH, "utf8").catch(() => '{"projects":{}}'));
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  // Keep every project's last data: a run that stops early still leaves a full file.
  const listed = new Set(market.projects.map((p) => p.slug));
  const projects = Object.fromEntries(Object.entries(previous.projects ?? {}).filter(([slug]) => listed.has(slug)));
  const stamp = (slug) => Date.parse(projects[slug]?.collectedAt ?? previous.collectedAt ?? "") || 0;
  // Oldest first, so projects never collected (or collected longest ago) go before the rest.
  const queue = [...market.projects].sort((a, b) => stamp(a.slug) - stamp(b.slug));
  const save = async () => {
    await writeFile(OUT, JSON.stringify({ collectedAt: now, unreachable: [...unreachable], projects }));
    await writeFile(HISTORY, JSON.stringify(history));
  };
  let done = 0;

  for (const p of queue) {
    if (Date.now() - STARTED > BUDGET) {
      console.log(`Time budget used after ${done} of ${queue.length} projects; the rest keep their last data and go first next run.`);
      break;
    }
    const prev = previous.projects?.[p.slug] ?? {};
    try {
    const token = NO_TOKEN.has(p.slug) ? null : mainToken(p);
    const gt = token && use("geckoterminal") ? await geckoterminal(p, token) : prev.raw?.gt ?? null;
    const bsBase = token && BLOCKSCOUT[token.network];
    const bs = bsBase && use("blockscout") ? await blockscout(bsBase, token.address, p.market.price, p.cohort) : prev.raw?.bs ?? null;
    const bc = BLOCKCHAIR[p.slug] && use("blockchair") ? withLastGood(await blockchair(BLOCKCHAIR[p.slug], p.market.price), prev.raw?.bc) : prev.raw?.bc ?? null;

    const tgHandle = p.accounts.find((a) => a.kind === "telegram")?.url.split("t.me/")[1]?.replace(/^s\//, "").split(/[/?]/)[0];
    const ghUrl = p.accounts.find((a) => a.kind === "github")?.url;
    const site = p.accounts.find((a) => a.kind === "website")?.url;
    // The blog feed is looked up once a week; in between the found address (or "none") is reused.
    const recheck = !prev.feedCheckedAt || Date.parse(now) - Date.parse(prev.feedCheckedAt) > 7 * DAY;
    const found = use("updates") && site && recheck ? await findFeed(site) : undefined;
    const checked = found !== undefined;
    const feedUrl = checked ? found : (prev.feedUrl ?? null);
    const posts = use("updates")
      ? [
          ...(tgHandle ? await telegramPosts(tgHandle) : []),
          ...(feedUrl ? await blogPosts(feedUrl) : []),
          ...(ghUrl ? await githubReleases(ghUrl) : []),
        ]
      : null;
    // New posts join the ones already collected, so a source that is down for a run loses nothing.
    const fresh = (posts ?? []).map(toAnnouncement);
    const seenIds = new Set(fresh.map((a) => a.id));
    const announcements = [...fresh, ...(prev.announcements ?? []).filter((a) => !seenIds.has(a.id))]
      .filter((a) => Date.now() - Date.parse(a.date) < 120 * DAY)
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 8);
    const fetched = use("news") ? await news(p.name, p.ticker) : null;
    // Google News down for this run: keep the last headlines rather than none.
    const articles = fetched && !unreachable.has("news.google.com") ? fetched : (prev.topics ?? []);
    const foundHacks = use("hacks") ? await hacksFor(p.name) : null;
    const hacks = foundHacks && !unreachable.has("api.llama.fi") ? foundHacks : (prev.hacks ?? []);

    /* Tracked wallets: labelled top holders, the developer wallet, then the largest holders. */
    const wallets = [];
    if (bs?.topHolders?.length) {
      const chain = token.chain;
      const interesting = bs.topHolders.filter((h) => ["team", "treasury", "vesting", "exchange"].includes(h.label.kind));
      const whales = bs.topHolders.filter((h) => h.label.kind === "whale");
      for (const h of [...interesting.slice(0, 4), ...whales].slice(0, 6)) wallets.push({ label: h.label, address: h.address, chain, balance: h.balance });
    }
    if (gt?.developer && !wallets.some((w) => w.address === gt.developer.address)) {
      const supply = p.supply?.total ?? p.supply?.circulating ?? null;
      wallets.unshift({
        label: { name: "Token creator", kind: "team" },
        address: gt.developer.address,
        chain: token.chain,
        balance: gt.developer.holdingPct != null && supply ? (gt.developer.holdingPct / 100) * supply : 0,
      });
    }
    // Wallets publicly attributed by research: live balance from the chain itself.
    if (use("wallets")) {
      for (const w of research.projects?.[p.slug]?.wallets ?? []) {
        if (wallets.some((x) => x.address.toLowerCase() === w.address.toLowerCase())) continue;
        // A coin's own chain holds it natively (BNB on BNB Chain), not as a token contract.
        const contract = NO_TOKEN.has(p.slug) ? null : (p.contracts.find((c) => c.chain === w.chain)?.address ?? null);
        const balance = await balanceOf(w.chain, w.address, contract);
        if (balance === null) continue;
        wallets.push({ label: { name: w.label, kind: w.kind }, address: w.address, chain: w.chain, balance, source: w.source });
      }
      wallets.sort((a, b) => (["team", "treasury", "vesting"].includes(b.label.kind) ? 1 : 0) - (["team", "treasury", "vesting"].includes(a.label.kind) ? 1 : 0));
      wallets.splice(8);
    }
    const hist = (history[p.slug] ??= {});
    hist[today] = Object.fromEntries(wallets.map((w) => [w.address, w.balance]));
    for (const d of Object.keys(hist)) if (Date.parse(today) - Date.parse(d) > 30 * DAY) delete hist[d];
    const weekAgo = Object.keys(hist).filter((d) => Date.parse(today) - Date.parse(d) >= 7 * DAY).sort().pop() ?? Object.keys(hist).sort()[0];
    const then = hist[weekAgo] ?? {};
    const tracked = wallets.map((w) => ({
      ...w,
      change7d: then[w.address] && weekAgo !== today ? ((w.balance - then[w.address]) / then[w.address]) * 100 : 0,
      since: weekAgo !== today ? weekAgo : null,
    }));

    /* Transfers: on-chain transfers where we can read them, otherwise large DEX trades. */
    const poolLabel = { name: gt?.pool?.name ? `${gt.pool.name} pool` : "DEX pool", kind: "dex" };
    const transfers = (bs?.large?.length ? bs.large : bc?.large?.length ? bc.large : (gt?.trades ?? []).map((t) => ({
      date: t.date,
      txHash: t.txHash,
      amount: t.amount,
      usd: t.usd,
      from: t.kind === "buy" ? poolLabel : { name: `Wallet ${short(t.trader)}`, kind: "whale" },
      to: t.kind === "buy" ? { name: `Wallet ${short(t.trader)}`, kind: "whale" } : poolLabel,
    }))).map((t, i) => ({ id: `${p.slug}-t${i}`, chain: token?.chain ?? p.slug, ...t }));

    const nrHolders = token?.network === "bsc" && !bs?.holders && !gt?.holders && use("bnbchain") ? await bep20Holders(token.address) : null;
    const holders = bs?.holders ?? gt?.holders ?? bc?.holders ?? nrHolders ?? null;
    const prevHolders = prev.onchain?.holders ?? null;
    const hasChain = Boolean(gt || bs || bc || nrHolders || tracked.length);
    const onchain = hasChain
      ? {
          asOf: now,
          flow: bs
            ? { kind: "exchange", inflow: bs.exchangeInflow, outflow: bs.exchangeOutflow, days: bs.flowDays }
            : gt?.buyUsd != null
              ? { kind: "dex", inflow: gt.sellUsd / (p.market.price || 1), outflow: gt.buyUsd / (p.market.price || 1), hours: gt.tradeWindowHours }
              : null,
          holders,
          holdersChange7d: prevHolders && holders ? ((holders - prevHolders) / prevHolders) * 100 : null,
          top10Share: bs?.top10Share ?? gt?.top10Share ?? null,
          top10Basis: bs?.top10Share != null ? "excluding contracts and exchanges" : gt?.top10Share != null ? "pools and contracts included" : null,
          liquidityUsd: gt?.liquidityUsd ?? null,
          liquidityChange7d: prev.onchain?.liquidityUsd && gt?.liquidityUsd ? ((gt.liquidityUsd - prev.onchain.liquidityUsd) / prev.onchain.liquidityUsd) * 100 : null,
          alerts: alertsFor(p, gt, bs, now),
          transfers,
          transferKind: bs?.large?.length || bc?.large?.length ? "transfers" : gt?.trades?.length ? "trades" : null,
          threshold: bs?.threshold ?? gt?.threshold ?? (bc ? null : null),
          wallets: tracked,
          sources: [gt && "GeckoTerminal", bs && "Blockscout", bc && "Blockchair", nrHolders && "NodeReal", tracked.some((w) => w.chain === "bnb") && "BNB Chain"].filter(Boolean),
        }
      : null;

    const dextools =
      p.cohort !== "top" && gt?.pool && DEXTOOLS[token.network]
        ? `https://www.dextools.io/app/en/${DEXTOOLS[token.network]}/pair-explorer/${gt.pool.address}`
        : null;

    projects[p.slug] = {
      onchain,
      note: NATIVE_NOTE[p.slug] ?? (!hasChain ? `On-chain data for ${p.name} is coming soon.` : null),
      announcements,
      topics: articles,
      hacks,
      dextools,
      pool: gt?.pool ? { network: token.network, address: gt.pool.address, name: gt.pool.name } : null,
      raw: { gt, bs, bc },
      feedUrl,
      feedCheckedAt: checked ? now : (prev.feedCheckedAt ?? null),
      collectedAt: now,
    };
    console.log(
      `  ${p.slug}: holders ${holders ?? "–"}, wallets ${tracked.length}, transfers ${transfers.length}, alerts ${onchain?.alerts.length ?? 0}, updates ${announcements.length}, news ${articles.length}, hacks ${hacks.length}${dextools ? ", dextools" : ""}${feedUrl ? ", blog" : ""}`,
    );
    } catch (e) {
      console.warn(`  ${p.slug}: failed (${e.message}); keeping its last data`);
    }
    if (++done % 5 === 0) await save();
  }

  await save();
  console.log(`Wrote activity for ${Object.keys(projects).length} projects (${done} refreshed this run).${unreachable.size ? ` Unreachable: ${[...unreachable].join(", ")}` : ""}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
