#!/usr/bin/env node
/**
 * DeFiance Sentiment: our own read of how people feel about each project.
 *
 *   npm run data:sentiment
 *
 * Sources (each one optional; a project scores only with two or more mood sources):
 *   CoinGecko   – share of users voting bullish, watchlist users
 *   Telegram    – public channel preview (t.me/s/…): subscribers, views and
 *                 reactions on recent posts; groups: members and online
 *   Discord     – public invite: members and members online
 *   StockTwits  – public crypto stream: posts and authors' Bullish/Bearish tags
 *   News        – Google News RSS headlines from the last 5 days, rated the same way
 *   Comments    – what people write on Reddit, StockTwits and Bluesky
 *                 cashtag search; each rated good / bad / neutral by Claude Haiku
 *                 when ANTHROPIC_API_KEY is set, otherwise by a crypto word list
 *
 * Writes src/data/sentiment-snapshot.json and appends one row per project
 * per day to src/data/sentiment-history.json so growth can be measured.
 * Hosts that can't be reached are skipped and reported, never faked.
 */
import { readFile, writeFile } from "node:fs/promises";
import { canRate, rateMessages } from "./lib/rate-messages.mjs";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/sentiment-snapshot.json", import.meta.url);
const HISTORY = new URL("../src/data/sentiment-history.json", import.meta.url);
const CG = "https://api.coingecko.com/api/v3";
/** Stop starting new projects after this many minutes, so the job saves before GitHub's timeout. */
const BUDGET = Number(process.env.TIME_BUDGET_MIN ?? 100) * 60_000;
const STARTED = Date.now();
const UA = "DeFianceSentiment/0.1 (+https://lupaleptic.github.io/DeFiance/)";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastCg = 0;
const unreachable = new Set();

async function get(url, { json = true, cg = false, tries = 4 } = {}) {
  const host = new URL(url).host;
  if (unreachable.has(host)) return null;
  for (let i = 0; i < tries; i++) {
    if (cg) {
      const wait = lastCg + 3000 - Date.now();
      if (wait > 0) await sleep(wait);
      lastCg = Date.now();
    }
    let res;
    try {
      res = await fetch(url, { headers: { "user-agent": UA, accept: json ? "application/json" : "text/html" } });
    } catch {
      unreachable.add(host);
      console.warn(`  ${host} unreachable, skipping it for this run`);
      return null;
    }
    if (res.ok) return json ? res.json() : res.text();
    if (res.status === 403 && !cg) {
      unreachable.add(host);
      console.warn(`  ${host} refused (403), skipping it for this run`);
      return null;
    }
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      await sleep(15_000 * (i + 1));
      continue;
    }
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Text mood: a small crypto-aware word list                           */
/* ------------------------------------------------------------------ */

const POSITIVE = `bullish bull moon mooning pump pumping gem gems strong solid great good love loving amazing awesome
excellent huge win winning winner undervalued accumulate accumulating buy buying bought hodl hold holding ath
breakout rally rallying green partnership launch launched shipped delivered growth growing adoption legit
promising impressive innovative upgrade profit profits gains gained ready optimistic confident based lfg wagmi`.split(/\s+/);
const NEGATIVE = `bearish bear dump dumping dumped scam scammer scammers rug rugged rugpull ponzi fraud fake dead dying
sell selling sold crash crashing crashed down rekt loss losses lost hack hacked exploit exploited drained
overvalued worthless trash garbage bad terrible awful hate weak red delay delayed missed broken bug bugs
fud fear worried worry concern concerns avoid warning suspicious shady exit honeypot ngmi bagholder bags
disappointed disappointing lawsuit sec`.split(/\s+/);
const POS = new Set(POSITIVE);
const NEG = new Set(NEGATIVE);
const NEGATORS = new Set(["not", "no", "never", "isnt", "isn't", "dont", "don't", "aint", "ain't", "wont", "won't", "cant", "can't"]);

/** -1 … 1 for one piece of text, or null when it carries no mood words. */
function textMood(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9'\s]/g, " ").split(/\s+/).filter(Boolean);
  let pos = 0;
  let neg = 0;
  words.forEach((w, i) => {
    const flipped = NEGATORS.has(words[i - 1]) || NEGATORS.has(words[i - 2]);
    if (POS.has(w)) flipped ? neg++ : pos++;
    else if (NEG.has(w)) flipped ? pos++ : neg++;
  });
  return pos + neg === 0 ? null : (pos - neg) / (pos + neg);
}

const POSITIVE_REACTIONS = new Set(["👍", "❤", "❤️", "🔥", "🥰", "👏", "😁", "🎉", "🤩", "🙏", "👌", "😍", "💯", "🤣", "⚡", "🏆", "🚀", "💎", "😎", "🤝", "🫡", "✍", "🆒", "💘", "🍾", "❤‍🔥", "😂"]);
const NEGATIVE_REACTIONS = new Set(["👎", "😢", "💩", "🤮", "😡", "🤬", "😱", "🤡", "🥱", "🖕", "💔", "🙈", "😭", "🤨", "😐", "🗿"]);

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

async function coingecko(id) {
  const d = await get(
    `${CG}/coins/${id}?localization=false&tickers=false&market_data=false&community_data=true&developer_data=false`,
    { cg: true },
  );
  if (!d) return { cg: null, subreddit: null };
  const up = d.sentiment_votes_up_percentage;
  return {
    cg:
      up !== null && up !== undefined
        ? { bullishPct: +up.toFixed(1), watchlist: d.watchlist_portfolio_users ?? null }
        : d.watchlist_portfolio_users
          ? { bullishPct: null, watchlist: d.watchlist_portfolio_users }
          : null,
    subreddit: d.links?.subreddit_url || null,
  };
}

const num = (s) => {
  if (!s) return null;
  const m = String(s).replace(/,/g, "").trim().match(/([\d.]+)\s*([KkMm])?/);
  if (!m) return null;
  return Math.round(parseFloat(m[1]) * (m[2] ? (/k/i.test(m[2]) ? 1e3 : 1e6) : 1));
};
const decode = (t) =>
  t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const strip = (html) => html.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/gi, " ").trim();

async function telegram(handle) {
  // Channels have a public preview with posts; groups only show counts.
  const preview = await get(`https://t.me/s/${handle}`, { json: false });
  if (preview && preview.includes("tgme_widget_message")) {
    const subscribers = num(preview.match(/<span class="counter_value">([^<]+)<\/span>\s*<span class="counter_type">(?:subscribers|members)/)?.[1]);
    const posts = preview.split('class="tgme_widget_message_wrap').slice(1, 21);
    let views = 0;
    let pos = 0;
    let neg = 0;
    const texts = [];
    for (const p of posts) {
      views += num(p.match(/class="tgme_widget_message_views">([^<]+)</)?.[1]) ?? 0;
      for (const r of p.matchAll(/<span class="tgme_reaction[^"]*">(?:<i[^>]*><b>([^<]+)<\/b><\/i>|<span class="emoji"[^>]*><b>([^<]+)<\/b><\/span>)?([^<]*?)(\d[\d.,]*[KkMm]?)<\/span>/g)) {
        const emoji = (r[1] ?? r[2] ?? r[3] ?? "").trim();
        const n = num(r[4]) ?? 0;
        if (POSITIVE_REACTIONS.has(emoji)) pos += n;
        else if (NEGATIVE_REACTIONS.has(emoji)) neg += n;
      }
      const t = p.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      if (t) texts.push(strip(t));
    }
    return {
      kind: "channel",
      members: subscribers,
      online: null,
      posts: posts.length,
      avgViews: posts.length ? Math.round(views / posts.length) : null,
      reactionsPositive: pos,
      reactionsNegative: neg,
    };
  }
  const page = await get(`https://t.me/${handle}`, { json: false });
  if (!page) return null;
  const extra = page.match(/<div class="tgme_page_extra">([^<]+)<\/div>/)?.[1] ?? "";
  const members = num(extra.match(/([\d\s,.]+[KkMm]?)\s*(?:members|subscribers)/)?.[1]?.replace(/\s/g, ""));
  const online = num(extra.match(/([\d\s,.]+[KkMm]?)\s*online/)?.[1]?.replace(/\s/g, ""));
  return members ? { kind: "group", members, online, posts: 0, avgViews: null, reactionsPositive: 0, reactionsNegative: 0 } : null;
}

async function discord(url) {
  const code = url.match(/discord(?:\.gg|(?:app)?\.com\/invite)\/([A-Za-z0-9-]+)/)?.[1];
  if (!code) return null;
  const d = await get(`https://discord.com/api/v10/invites/${code}?with_counts=true`);
  if (!d?.approximate_member_count) return null;
  return { members: d.approximate_member_count, online: d.approximate_presence_count ?? null };
}

/** A short, quotable excerpt of a public comment (no usernames). */
const excerpt = (t) => {
  const one = t.replace(/\s+/g, " ").trim();
  return one.length > 160 ? `${one.slice(0, 157).replace(/\s+\S*$/, "")}…` : one;
};

async function redditComments(subredditUrl) {
  const name = subredditUrl.match(/reddit\.com\/r\/([A-Za-z0-9_]+)/)?.[1];
  if (!name) return [];
  const d = await get(`https://www.reddit.com/r/${name}/comments.json?limit=100&raw_json=1`);
  return (d?.data?.children ?? [])
    .map((c) => c.data)
    .filter((c) => c?.body && c.body !== "[deleted]" && c.body !== "[removed]" && !/bot$/i.test(c.author ?? ""))
    .map((c) => ({ id: `rd${c.id}`, text: c.body, url: `https://www.reddit.com${c.permalink}`, platform: "reddit" }));
}

/** StockTwits crypto stream: posts, and the Bullish / Bearish tags authors add themselves. */
async function stocktwits(ticker, name, sure = false) {
  const d = await get(`https://api.stocktwits.com/api/2/streams/symbol/${encodeURIComponent(ticker.toUpperCase())}.X.json`);
  if (!d?.messages?.length) return { tags: null, comments: [] };
  // Make sure the symbol is this project, not another coin with the same ticker.
  const title = (d.symbol?.title ?? "").toLowerCase();
  const first = name.toLowerCase().split(/\s+/)[0];
  // Top-20 coins own their ticker (StockTwits calls BNB "Binance", XRP "Ripple").
  if (!sure && (!title || !(title.includes(first) || first.includes(title.split(/\s+/)[0])))) {
    console.log(`  stocktwits ${ticker}.X is "${d.symbol?.title ?? "?"}", not ${name}; skipped`);
    return { tags: null, comments: [] };
  }
  // Posts tagging many tickers at once are rarely about this project.
  const msgs = d.messages.filter((m) => m.body && !m.user?.official && (m.body.match(/\$[A-Z][A-Z0-9.]*/g) ?? []).length <= 3);
  const bullish = msgs.filter((m) => m.entities?.sentiment?.basic === "Bullish").length;
  const bearish = msgs.filter((m) => m.entities?.sentiment?.basic === "Bearish").length;
  return {
    tags: { messages: msgs.length, bullish, bearish },
    comments: msgs.map((m) => ({ id: `st${m.id}`, text: decode(m.body), // StockTwits only serves a message at /{username}/message/{id}.
      url: m.user?.username ? `https://stocktwits.com/${m.user.username}/message/${m.id}` : `https://stocktwits.com/symbol/${ticker.toUpperCase()}.X`, platform: "stocktwits" })),
  };
}

/** Bluesky posts that use the project's cashtag, from the open public search API. */
async function bluesky(ticker) {
  const tag = `$${ticker.toUpperCase()}`;
  const d = await get(`https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(tag)}&limit=100&sort=latest`);
  return (d?.posts ?? [])
    .filter((p) => p.record?.text?.toUpperCase().includes(tag))
    .map((p) => ({
      id: `bs${p.uri.split("/").pop()}`,
      text: p.record.text,
      url: `https://bsky.app/profile/${p.author.handle}/post/${p.uri.split("/").pop()}`,
      platform: "bluesky",
    }));
}

/**
 * News headlines from the last 5 days, from Google News' public RSS feed
 * (a feed made for readers and apps; no search-page scraping).
 */
async function googleNews(name, ticker) {
  const q = `"${name}" (${ticker} OR crypto OR token) when:5d`;
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, { json: false });
  if (!xml) return [];
  const want = name.toLowerCase();
  return xml
    .split("<item>")
    .slice(1, 61)
    .map((it, i) => {
      const tag = (t) => it.match(new RegExp(`<${t}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`))?.[1]?.trim() ?? "";
      const title = decode(tag("title"));
      return { id: `nw${i}`, text: title, url: tag("link"), platform: "news" };
    })
    .filter((n) => n.text && n.url && n.text.toLowerCase().includes(want))
    // A one-word name ("Olympus", "Sun") also matches unrelated news: ask for a crypto context.
    .filter((n) => name.includes(" ") || new RegExp(`\\b${ticker}\\b|crypto|token|coin|defi|blockchain|price|protocol|etf|staking|airdrop`, "i").test(n.text));
}

/** Rate every collected comment good / bad / neutral and summarise. */
async function rateComments(all, projectLabel) {
  const seen = new Set();
  const comments = all.filter((c) => {
    const k = c.text.trim().toLowerCase().slice(0, 120);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (!comments.length) return null;

  // Claude Haiku reads each comment when a key is configured; otherwise the word list.
  let labels = null;
  let method = "wordlist";
  if (canRate()) {
    labels = await rateMessages(projectLabel, comments);
    if (labels.size) method = "claude";
  }
  const rated = comments.map((c) => {
    if (method === "claude") return { ...c, label: labels.get(c.id)?.label ?? "neutral", reason: labels.get(c.id)?.reason ?? null };
    const m = textMood(c.text);
    return { ...c, label: m === null || m === 0 ? "neutral" : m > 0 ? "good" : "bad", reason: null };
  });
  const pick = (label) =>
    rated
      // Word-list labels are too rough to quote ("good riddance" reads as good).
      .filter((c) => method === "claude" && c.label === label && c.text.length >= 25)
      .slice(0, 2)
      .map((c) => ({ text: excerpt(c.text), url: c.url, reason: c.reason, platform: c.platform }));
  const platforms = {};
  for (const c of rated) platforms[c.platform] = (platforms[c.platform] ?? 0) + 1;
  return {
    platforms,
    method,
    comments: rated.length,
    positive: rated.filter((c) => c.label === "good").length,
    negative: rated.filter((c) => c.label === "bad").length,
    neutral: rated.filter((c) => c.label === "neutral").length,
    examples: { good: pick("good"), bad: pick("bad") },
  };
}

/* ------------------------------------------------------------------ */
/* Score                                                               */
/* ------------------------------------------------------------------ */

const clamp = (n) => Math.max(0, Math.min(100, n));

/**
 * Each component is 0–100. Mood components (votes, reactions, text) carry
 * most weight; activity says whether a community is alive at all.
 */
function score(s) {
  const parts = [];
  // CoinGecko doesn't publish vote counts; exactly 0% or 100% means only a handful of votes.
  const votes = s.coingecko?.bullishPct;
  if (typeof votes === "number" && votes > 0 && votes < 100)
    parts.push({ id: "votes", label: "CoinGecko votes", value: votes, weight: 0.35, sample: null });
  const tg = s.telegram;
  // Many channels only allow positive reactions. With no 👎 at all we can't tell
  // dislike from "not allowed", so reactions only count once some negatives appear.
  if (tg && tg.reactionsNegative > 0 && tg.reactionsPositive + tg.reactionsNegative >= 20)
    parts.push({
      id: "reactions",
      label: "Telegram reactions",
      value: clamp((tg.reactionsPositive / (tg.reactionsPositive + tg.reactionsNegative)) * 100),
      weight: 0.3,
      sample: tg.reactionsPositive + tg.reactionsNegative,
    });
  const cm = s.comments;
  if (cm && cm.positive + cm.negative >= 10)
    parts.push({
      id: "text",
      label: cm.method === "claude" ? "Comments · AI-rated" : "Comments · word list (rough)",
      value: clamp(50 + ((cm.positive - cm.negative) / (cm.positive + cm.negative)) * 50),
      weight: cm.method === "claude" ? 0.35 : 0.15,
      sample: cm.comments,
    });
  const nw = s.news;
  if (nw && nw.positive + nw.negative >= 5)
    parts.push({
      id: "news",
      label: nw.method === "claude" ? "News, last 5 days · AI-rated" : "News, last 5 days · word list (rough)",
      value: clamp(50 + ((nw.positive - nw.negative) / (nw.positive + nw.negative)) * 50),
      weight: nw.method === "claude" ? 0.2 : 0.1,
      sample: nw.comments,
    });
  const st = s.stocktwits;
  if (st && st.bullish + st.bearish >= 10)
    parts.push({
      id: "tags",
      label: "StockTwits Bullish / Bearish tags",
      value: clamp((st.bullish / (st.bullish + st.bearish)) * 100),
      weight: 0.25,
      sample: st.bullish + st.bearish,
    });
  // Activity: share of members online (Discord / Telegram groups) and post reach (channels).
  // Shown next to the score but not part of it: busy is not the same as happy.
  const activity = [];
  if (s.discord?.online && s.discord.members) activity.push(Math.min(1, s.discord.online / s.discord.members / 0.2));
  if (tg?.online && tg.members) activity.push(Math.min(1, tg.online / tg.members / 0.1));
  if (tg?.avgViews && tg.members) activity.push(Math.min(1, tg.avgViews / tg.members / 0.3));
  if (activity.length)
    parts.push({
      id: "activity",
      label: "Community activity · not in score",
      value: clamp((activity.reduce((a, b) => a + b, 0) / activity.length) * 100),
      weight: 0,
      sample: null,
    });

  const rounded = parts.map((p) => ({ ...p, value: Math.round(p.value) }));
  // Only mood sources (votes, reactions, comments, tags) count, and we need two of them.
  const mood = parts.filter((p) => p.weight > 0);
  if (mood.length < 2) return { score: null, confidence: "insufficient", parts: rounded };
  const w = mood.reduce((n, p) => n + p.weight, 0);
  const value = Math.round(mood.reduce((n, p) => n + p.value * p.weight, 0) / w);
  const confidence = mood.length >= 3 ? "high" : "low";
  return { score: value, confidence, parts: rounded };
}

/* ------------------------------------------------------------------ */

async function main() {
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const history = JSON.parse(await readFile(HISTORY, "utf8").catch(() => "{}"));
  const previous = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  // Keep every project's last score: a run that stops early still leaves a full file.
  const listed = new Set(market.projects.map((p) => p.slug));
  const projects = Object.fromEntries(Object.entries(previous.projects ?? {}).filter(([slug]) => listed.has(slug)));
  const stamp = (slug) => Date.parse(projects[slug]?.collectedAt ?? "") || 0;
  // Oldest first, so projects never scored (or scored longest ago) go before the rest.
  const queue = [...market.projects].sort((a, b) => stamp(a.slug) - stamp(b.slug));
  const save = async () => {
    await writeFile(OUT, JSON.stringify({ collectedAt: now, unreachable: [...unreachable], projects }));
    await writeFile(HISTORY, JSON.stringify(history));
  };
  let done = 0;

  for (const p of queue) {
    if (Date.now() - STARTED > BUDGET) {
      console.log(`Time budget used after ${done} of ${queue.length} projects; the rest keep their last score and go first next run.`);
      break;
    }
    try {
    const tgUrl = p.accounts.find((a) => a.kind === "telegram")?.url;
    const dcUrl = p.accounts.find((a) => a.kind === "discord")?.url;
    const { cg, subreddit } = p.coingeckoId ? await coingecko(p.coingeckoId) : { cg: null, subreddit: null };
    const handle = tgUrl?.split("t.me/")[1]?.replace(/^s\//, "").split(/[/?]/)[0];
    const tg = handle ? await telegram(handle) : null;
    const st = await stocktwits(p.ticker, p.name, p.cohort === "top");
    const all = [
      ...(subreddit ? await redditComments(subreddit) : []),
      ...st.comments,
      ...(await bluesky(p.ticker)),
    ];
    const news = await googleNews(p.name, p.ticker);
    const s = {
      coingecko: cg,
      telegram: tg,
      discord: dcUrl ? await discord(dcUrl) : null,
      stocktwits: st.tags,
      comments: await rateComments(all, `${p.name} (${p.ticker})`),
      news: await rateComments(news, `${p.name} (${p.ticker})`),
    };
    const result = score(s);
    // Every source down for this project this run: keep the last score instead of blanking it.
    if (result.score === null && projects[p.slug]?.score != null) {
      console.log(`  ${p.slug}: no data this run, keeping the last score`);
      done++;
      continue;
    }
    projects[p.slug] = { ...result, sources: s, collectedAt: now };

    const rows = (history[p.slug] ??= []).filter((r) => r.date !== today);
    rows.push({
      date: today,
      score: result.score,
      watchlist: cg?.watchlist ?? null,
      telegram: s.telegram?.members ?? null,
      discord: s.discord?.members ?? null,
    });
    history[p.slug] = rows.slice(-90);
    const by = s.comments ? Object.entries(s.comments.platforms).map(([k, v]) => `${k} ${v}`).join(", ") : "no comments";
    console.log(`  ${p.slug}: ${result.score ?? "–"} (${result.parts.map((x) => x.id).join(", ") || "no data"}; ${by})`);
    } catch (e) {
      console.warn(`  ${p.slug}: failed (${e.message}); keeping its last score`);
    }
    if (++done % 5 === 0) await save();
  }

  await save();
  if (unreachable.size) console.warn(`Unreachable this run: ${[...unreachable].join(", ")}`);
  console.log(`Scored ${Object.values(projects).filter((x) => x.score !== null).length} of ${market.projects.length} projects (${done} refreshed this run).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
