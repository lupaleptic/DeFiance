#!/usr/bin/env node
/**
 * Daily risk watch: for each project, look for warning signs from the last 7
 * days on the web with Claude, starting from recent Google News headlines:
 * unusual wallet moves, exchange problems, exploits, sharp shifts in community
 * sentiment, and founder or team issues.
 *
 *   npm run data:watch                     # stalest projects first, within the time budget
 *   ONLY=bitcoin,raydium npm run data:watch
 *
 * Every alert carries the page it came from. Alerts stay 30 days.
 * Needs ANTHROPIC_API_KEY. Writes src/data/watch-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { decode, get } from "./lib/http.mjs";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/watch-snapshot.json", import.meta.url);
const MODEL = process.env.WATCH_MODEL || "claude-haiku-5-5";
const DAY = 86_400_000;
const KEEP_DAYS = 30;
const LOOKBACK_DAYS = 7;
const BUDGET = Number(process.env.TIME_BUDGET_MIN ?? 100) * 60_000;
const STARTED = Date.now();
const ONLY = process.env.ONLY?.trim() ? process.env.ONLY.split(",").map((s) => s.trim()) : null;

export const CATEGORIES = ["wallets", "exchange", "exploit", "sentiment", "founder", "regulatory", "other"];

const SOURCE = { type: "string", description: "URL of the page this comes from" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["alerts"],
  properties: {
    alerts: {
      type: "array",
      description: `Warning signs from the last ${LOOKBACK_DAYS} days only. At most 5. Empty if nothing happened.`,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "category", "severity", "title", "detail", "source"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD, the day it happened" },
          category: {
            type: "string",
            enum: CATEGORIES,
            description:
              "wallets: large or unusual moves by team, treasury, whale or dormant wallets; exchange: delistings, paused deposits or withdrawals, exchange hacks or insolvency affecting the token; exploit: hacks, drained contracts, bridge or oracle failures; sentiment: a sharp swing in community mood, a large backlash or FUD wave; founder: founder or team departures, arrests, lawsuits, accusations, disappearing; regulatory: enforcement, bans, investigations",
          },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          title: { type: "string", description: "Short, under 90 characters" },
          detail: { type: "string", description: "One or two plain sentences: what happened and why it matters" },
          source: SOURCE,
        },
      },
    },
  },
};

const SYSTEM = `You watch crypto projects for risk for DeFiance, a site where members later check every fact.
For the project you are given, find warning signs from the last ${LOOKBACK_DAYS} days and record them with save_alerts.

Look for: large or unusual wallet moves (team, treasury, whales, dormant wallets waking up), exchange problems (delistings, paused deposits or withdrawals), exploits and hacks, sharp swings in community sentiment, founder or team trouble (departures, arrests, lawsuits, accusations), and regulatory action.

Rules:
- Only record what you found on a page during this search, with that page's URL as the source. Prefer the project's own channels, on-chain trackers (Lookonchain, Arkham, Whale Alert, Etherscan), DefiLlama, and established news outlets.
- Only events from the last ${LOOKBACK_DAYS} days. Older news, price moves on their own, and routine updates are not alerts.
- Say "possible" or "reported" when a claim isn't confirmed. Never call anything a scam unless an authority or the team confirmed it.
- Severity: high for funds lost or at risk, frozen withdrawals, arrests; medium for delistings, large team or treasury sales, lawsuits; low for disputes, rumours with a source, smaller moves.
- If nothing happened, save an empty list. That is a normal result.
Call save_alerts exactly once, at the end.`;

const client = new Anthropic();

/** Recent headlines that may point at trouble: free hints so the model searches less. */
async function headlines(name, ticker) {
  const risk = "hack OR exploit OR drained OR delist OR delisting OR lawsuit OR arrested OR SEC OR withdrawals OR whale OR founder OR investigation OR outage";
  const q = `"${name}" (${risk}) when:${LOOKBACK_DAYS}d`;
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, { json: false, gap: 1500, quiet: true });
  if (!xml) return [];
  return xml
    .split("<item>")
    .slice(1, 11)
    .map((it) => {
      const tag = (t) => it.match(new RegExp(`<${t}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`))?.[1]?.trim() ?? "";
      return `- ${decode(tag("title"))} (${tag("pubDate").slice(5, 16)}) ${tag("link")}`;
    })
    .filter((l) => l.length > 10 && new RegExp(ticker.length > 2 ? `${name.split(" ")[0]}|${ticker}` : name.split(" ")[0], "i").test(l));
}

async function watch(p, today) {
  const hints = await headlines(p.name, p.ticker);
  const links = p.accounts.map((a) => `${a.kind}: ${a.url}`).join("\n");
  const messages = [
    {
      role: "user",
      content: `Today is ${today}.\n\nProject: ${p.name} (${p.ticker})\nCategory: ${p.categories.slice(0, 3).join(", ")}\nOfficial links:\n${links || "none"}\n\n${
        hints.length ? `Recent headlines that may be relevant (check them, don't trust them):\n${hints.join("\n")}\n\n` : ""
      }Find warning signs about ${p.name} from the last ${LOOKBACK_DAYS} days.`,
    },
  ];
  const tools = [
    { type: "web_search_20260318", name: "web_search", max_uses: 5 },
    { name: "save_alerts", description: "Save the warning signs found for this project.", strict: true, input_schema: SCHEMA },
  ];
  let searches = 0;
  for (let turn = 0; turn < 6; turn++) {
    const response = await client.messages.create({ model: MODEL, max_tokens: 8000, system: SYSTEM, tools, messages });
    searches += response.usage?.server_tool_use?.web_search_requests ?? 0;
    if (response.stop_reason === "refusal") throw new Error("refused");
    const save = response.content.find((b) => b.type === "tool_use" && b.name === "save_alerts");
    if (save) return { alerts: save.input.alerts ?? [], searches, hints: hints.length };
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason === "pause_turn") continue;
    const others = response.content.filter((b) => b.type === "tool_use");
    messages.push(
      others.length
        ? { role: "user", content: others.map((b) => ({ type: "tool_result", tool_use_id: b.id, content: "Unknown tool. Use save_alerts.", is_error: true })) }
        : { role: "user", content: "Now call save_alerts with what you found (an empty list is fine)." },
    );
  }
  throw new Error("no result after 6 turns");
}

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s));
const isUrl = (s) => /^https?:\/\/\S+\.\S+/.test(s ?? "");

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("ANTHROPIC_API_KEY is not set; skipping the risk watch.");
    return;
  }
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const out = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const t = Date.parse(today);
  const listed = new Set(market.projects.map((p) => p.slug));
  for (const slug of Object.keys(out.projects)) if (!listed.has(slug)) delete out.projects[slug];
  const stamp = (slug) => Date.parse(out.projects[slug]?.checkedAt ?? "") || 0;
  const queue = market.projects.filter((p) => !ONLY || ONLY.includes(p.slug)).sort((a, b) => stamp(a.slug) - stamp(b.slug));
  let done = 0;
  let total = 0;

  for (const p of queue) {
    if (Date.now() - STARTED > BUDGET) {
      console.log(`Time budget used after ${done} of ${queue.length} projects; the rest go first next run.`);
      break;
    }
    const prev = out.projects[p.slug]?.alerts ?? [];
    try {
      const { alerts, searches, hints } = await watch(p, today);
      total += searches;
      const fresh = alerts
        .filter((a) => isDate(a.date) && Date.parse(a.date) <= t && t - Date.parse(a.date) <= (LOOKBACK_DAYS + 3) * DAY && isUrl(a.source))
        .map((a) => ({ ...a, foundAt: today }));
      const seen = new Set(fresh.map((a) => a.source));
      const kept = prev.filter((a) => !seen.has(a.source) && t - Date.parse(a.date) <= KEEP_DAYS * DAY);
      out.projects[p.slug] = {
        checkedAt: now.toISOString(),
        alerts: [...fresh, ...kept].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
      };
      console.log(`  ${p.slug}: ${fresh.length} new, ${kept.length} kept · ${hints} headlines, ${searches} searches`);
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) throw error;
      if (error instanceof Anthropic.APIError && /credit|billing/i.test(error.message)) {
        console.warn(`  stopped: ${error.message}`);
        break;
      }
      console.warn(`  ${p.slug}: watch failed (${error.message}); keeping previous alerts`);
    }
    done++;
    out.collectedAt = now.toISOString();
    await writeFile(OUT, JSON.stringify(out));
  }
  console.log(`Done: ${done} projects checked, ${total} web searches.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
