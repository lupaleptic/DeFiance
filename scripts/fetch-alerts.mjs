#!/usr/bin/env node
/**
 * Free community alerts, every 3 hours, no AI: risk headlines from Google News,
 * posts from public on-chain tracker channels, and exchange delisting notices,
 * matched to each project by name or ticker and sorted by keywords into
 * wallets, exchange, exploit, sentiment, founder and regulatory.
 *
 *   npm run data:alerts
 *
 * Matching is by keyword, so alerts are labelled unconfirmed. Each keeps its
 * source link and stays 30 days. Writes src/data/alerts-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import { decode, get, stripHtml, unreachable } from "./lib/http.mjs";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/alerts-snapshot.json", import.meta.url);
const DAY = 86_400_000;
const KEEP_DAYS = 30;
const BUDGET = Number(process.env.TIME_BUDGET_MIN ?? 35) * 60_000;
const STARTED = Date.now();

/** Public Telegram channels of on-chain trackers and security firms. */
const TRACKERS = [
  { handle: "lookonchainchannel", name: "Lookonchain", category: "wallets" },
  { handle: "whale_alert_io", name: "Whale Alert", category: "wallets" },
  { handle: "peckshieldalert", name: "PeckShield", category: "exploit" },
];

/* Keyword rules: first match wins. Severity follows the worst word found. */
const RULES = [
  { category: "exploit", high: /\b(hack(ed|er|ers)?|exploit(ed)?|drained|stolen|rug ?pull(ed)?|compromised)\b|\b(security attack|under attack|attacked|attacker)\b/i },
  { category: "exchange", high: /\b(withdrawals? (halted|paused|suspended|frozen)|insolven\w*)\b/i, medium: /\b(delist\w*|deposits? (halted|paused|suspended)|trading (halted|suspended))\b/i },
  { category: "founder", high: /\b(arrest(ed)?|detained|charged|indicted|fled|missing)\b/i, medium: /\b(founder|ceo|co-?founder)\b.*\b(resign\w*|steps? down|leaves|left|quits?|accus\w*|sued|lawsuit|fraud)\b|\b(resign\w*|steps? down|accus\w*)\b.*\b(founder|ceo)\b/i },
  { category: "regulatory", medium: /\b(sec|cftc|doj|regulator\w*|lawsuit|sued|subpoena|investigation|probe|ban(ned)?|sanction\w*|enforcement)\b/i },
  { category: "wallets", medium: /\b(dump(ed|s)?|sold|sells?|offload\w*)\b|\b(deposit(ed)?|transferr?ed|moved|sent)\b.*\b(to|into)\b.*\b(binance|coinbase|okx|kraken|bybit|bitget|htx|gate|kucoin)\b/i, low: /\b(dormant|wakes? up|reactivated|been activated)\b/i },
  { category: "sentiment", medium: /\b(fud|backlash|outrage|panic|crash(es|ed)?|plunge[sd]?|collapse[sd]?)\b/i, low: /\b(concerns?|criticism|controvers\w*|doubts?)\b/i },
];

function classify(text, fallback) {
  for (const r of RULES) {
    if (r.high?.test(text)) return { category: r.category, severity: "high" };
    if (r.medium?.test(text)) return { category: r.category, severity: "medium" };
    if (r.low?.test(text)) return { category: r.category, severity: "low" };
  }
  return fallback ? { category: fallback, severity: "low" } : null;
}

/** Tickers that are ordinary words; they only match with a $ or # in front. */
const COMMON = new Set(["ONE", "SUN", "THE", "FOR", "AND", "NEW", "ALL", "BIG", "PI", "S", "IO", "AI", "GO", "CAT", "DOG", "DOGS", "MOVE", "JUST", "OPEN", "REAL", "HOT", "KEY", "GAS", "LINK", "NEAR", "SAFE", "BEAM", "RAIN", "PUMP", "GRASS", "WORLD", "SAND", "STX", "ENS", "IP"]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function matcher(p) {
  const names = [p.name, p.name.replace(/\s*\(.*\)$/, "")].filter((n) => n.length >= 4);
  // A name that is an ordinary word ("Just", "Sun") has to be written as the name, capitalised.
  const plain = names.some((n) => COMMON.has(n.toUpperCase()));
  const nameRe = names.length ? new RegExp(`\\b(${names.map(esc).join("|")})\\b`, plain ? "" : "i") : null;
  const t = esc(p.ticker.toUpperCase());
  const tagRe = new RegExp(`[$#]${t}\\b`, "i");
  const tickRe = p.ticker.length >= 3 && !COMMON.has(p.ticker.toUpperCase()) ? new RegExp(`\\b${t}\\b`) : null;
  return (text) => Boolean(nameRe?.test(text) || tagRe.test(text) || tickRe?.test(text));
}

/** A headline must be about crypto, not a place, a person or the weather with the same name. */
const CRYPTO = /\b(crypto\w*|tokens?|coins?|blockchain|defi|on-?chain|protocol|stablecoins?|web3|nft|dex|exchange|wallets?|staking|airdrop|mainnet|binance|coinbase|bitcoin|ethereum|solana)\b|\$[A-Z]{2,}/i;
/** Price talk is not a warning sign. */
const PRICE_TALK = /\bprice\b|\b(falls|rises|rall(y|ies)|surges?|rebounds?|soars?|slips|jumps|sinks|plunges?|tumbles?|dips?|stalls|holds near|loses half)\b|\bsignal\b|\bcould (reach|hit)\b|\d+(\.\d+)?%/i;

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : s);

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

async function headlines(p) {
  const risk = "hack OR exploit OR drained OR delist OR delisting OR lawsuit OR arrested OR SEC OR withdrawals OR whale OR founder OR investigation OR outage OR FUD";
  const q = `"${p.name}" (${risk}) when:3d`;
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, { json: false, gap: 1500, quiet: true });
  if (!xml) return [];
  const match = matcher(p);
  return xml
    .split("<item>")
    .slice(1, 15)
    .map((it) => {
      const tag = (t) => it.match(new RegExp(`<${t}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`))?.[1]?.trim() ?? "";
      const full = decode(tag("title"));
      const outlet = decode(tag("source")) || full.split(" - ").pop();
      const title = full.replace(new RegExp(`\\s+-\\s+${esc(outlet)}$`), "");
      const date = Date.parse(tag("pubDate"));
      if (!title || !date || !match(title) || !CRYPTO.test(title)) return null;
      const c = classify(title);
      if (!c) return null;
      // Price stories only count when something concrete happened (a sale, a hack, a delisting).
      if (PRICE_TALK.test(title) && (c.category === "sentiment" || c.severity === "low")) return null;
      if (c.category === "exploit") {
        const at = title.search(/hack|exploit|drained|stolen|rug|compromised|attack/i);
        const name = title.search(new RegExp(`${esc(p.name.split(" ")[0])}|${esc(p.ticker)}`, "i"));
        if (name < 0 || name > at) return null;
      }
      return { date: new Date(date).toISOString().slice(0, 10), ...c, title: clip(title, 110), detail: `Reported by ${outlet}.`, source: tag("link"), via: "news" };
    })
    .filter(Boolean);
}

async function trackerPosts() {
  const out = [];
  for (const t of TRACKERS) {
    const html = await get(`https://t.me/s/${t.handle}`, { json: false, gap: 1500, quiet: true });
    if (!html?.includes("tgme_widget_message_wrap")) {
      console.warn(`  ${t.name}: channel not readable`);
      continue;
    }
    for (const b of html.split('class="tgme_widget_message_wrap').slice(1)) {
      const post = b.match(/data-post="([^"]+)"/)?.[1];
      const date = b.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
      const raw = b.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      if (!post || !date || !raw) continue;
      out.push({ tracker: t, text: stripHtml(raw), date: new Date(date).toISOString().slice(0, 10), url: `https://t.me/${post}` });
    }
    console.log(`  ${t.name}: ${out.filter((x) => x.tracker === t).length} posts read`);
  }
  return out;
}

async function delistings() {
  const out = [];
  const binance = await get("https://www.binance.com/bapi/composite/v1/public/cms/article/catalog/list/query?catalogId=161&pageNo=1&pageSize=20", { gap: 1000, quiet: true });
  for (const a of binance?.data?.articles ?? []) out.push({ exchange: "Binance", title: a.title, date: a.releaseDate, url: `https://www.binance.com/en/support/announcement/${a.code}` });
  const okx = await get("https://www.okx.com/api/v5/support/announcements?annType=announcements-delistings", { gap: 1000, quiet: true });
  for (const a of okx?.data?.[0]?.details ?? []) out.push({ exchange: "OKX", title: a.title, date: Number(a.pTime), url: a.url });
  const bybit = await get("https://api.bybit.com/v5/announcements/index?locale=en-US&type=delistings&limit=20", { gap: 1000, quiet: true });
  for (const a of bybit?.result?.list ?? []) out.push({ exchange: "Bybit", title: a.title, date: a.dateTimestamp, url: a.url });
  console.log(`  exchange notices: ${out.length} (Binance ${binance ? "ok" : "unreachable"}, OKX ${okx ? "ok" : "unreachable"}, Bybit ${bybit ? "ok" : "unreachable"})`);
  return out
    .filter((a) => a.title && a.date && Date.now() - Number(a.date) < 14 * DAY)
    .map((a) => ({ ...a, date: new Date(Number(a.date)).toISOString().slice(0, 10) }));
}

/* ------------------------------------------------------------------ */

async function main() {
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const out = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const today = new Date().toISOString().slice(0, 10);
  const found = {};
  const add = (slug, a) => (found[slug] ??= []).push(a);

  // Shared sources first: one read covers every project.
  const posts = await trackerPosts();
  const notices = await delistings();
  for (const p of market.projects) {
    const match = matcher(p);
    for (const x of posts) {
      if (!match(x.text)) continue;
      // Only posts that say something happened (a sale, an exchange deposit, a hack) become alerts.
      const c = classify(x.text);
      if (!c) continue;
      if (x.tracker.name === "Whale Alert") {
        const usd = Number(x.text.match(/\(([\d,]+) USD\)/)?.[1]?.replace(/,/g, "") ?? 0);
        if (usd < 50_000_000) continue;
      }
      // A plain Whale Alert transfer is information, not a warning: keep it low.
      if (x.tracker.name === "Whale Alert" && !/dump|sold|sell/i.test(x.text)) c.severity = "low";
      add(p.slug, { date: x.date, ...c, title: clip(x.text.split(/(?<=[.!?])\s/)[0], 110), detail: clip(`${x.tracker.name}: ${x.text}`, 240), source: x.url, via: "tracker" });
    }
    for (const n of notices) {
      if (!/delist|remov|suspend|halt/i.test(n.title)) continue;
      const t = p.ticker.toUpperCase();
      const listed = t.length >= 2 && !COMMON.has(t) && new RegExp(`(^|[\\s,(/])${esc(t)}($|[\\s,)/]|USDT|-)`).test(n.title);
      if (!listed) continue;
      add(p.slug, { date: n.date, category: "exchange", severity: "medium", title: clip(n.title, 110), detail: `Notice from ${n.exchange}.`, source: n.url, via: "exchange" });
    }
  }

  // Headlines: one search per project, stalest first, within the time budget.
  const stamp = (slug) => Date.parse(out.projects[slug]?.checkedAt ?? "") || 0;
  const queue = [...market.projects].sort((a, b) => stamp(a.slug) - stamp(b.slug));
  const checked = new Set();
  for (const p of queue) {
    if (Date.now() - STARTED > BUDGET) {
      console.log(`Time budget used after ${checked.size} headline searches; the rest go first next run.`);
      break;
    }
    for (const a of await headlines(p)) add(p.slug, a);
    checked.add(p.slug);
  }

  // Merge with what we had: same source page counts once, 30 days kept.
  const t = Date.parse(today);
  let fresh = 0;
  for (const p of market.projects) {
    const prev = out.projects[p.slug] ?? { alerts: [] };
    const known = new Set(prev.alerts.map((a) => a.source));
    // The same story from several outlets counts once: compare the first words of the title.
    const story = (a) => a.title.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).slice(0, 4).join(" ");
    const stories = new Set(prev.alerts.map(story));
    const incoming = (found[p.slug] ?? []).filter((a, i, all) => {
      if (known.has(a.source) || all.findIndex((b) => b.source === a.source) !== i) return false;
      if (stories.has(story(a))) return false;
      stories.add(story(a));
      return true;
    });
    fresh += incoming.length;
    const alerts = [...incoming.map((a) => ({ ...a, foundAt: today })), ...prev.alerts]
      .filter((a) => t - Date.parse(a.date) <= KEEP_DAYS * DAY && Date.parse(a.date) <= t + DAY)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
    out.projects[p.slug] = { checkedAt: checked.has(p.slug) ? new Date().toISOString() : (prev.checkedAt ?? null), alerts };
  }
  for (const slug of Object.keys(out.projects)) if (!market.projects.some((p) => p.slug === slug)) delete out.projects[slug];
  out.collectedAt = new Date().toISOString();
  await writeFile(OUT, JSON.stringify(out));
  const withAlerts = Object.values(out.projects).filter((x) => x.alerts.length).length;
  console.log(`${fresh} new alerts; ${withAlerts} projects have alerts.${unreachable.size ? ` Unreachable: ${[...unreachable].join(", ")}` : ""}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
