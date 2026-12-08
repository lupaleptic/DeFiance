#!/usr/bin/env node
/**
 * Research each project on the web with Claude: token unlocks, upcoming
 * events, roadmap (promised vs delivered) and recent warning signs.
 *
 *   npm run data:research                 # projects not researched in 7 days
 *   ONLY=bitcoin,raydium npm run data:research
 *   FORCE=1 npm run data:research         # everything
 *
 * Every item carries the page it came from. Items go on the site as
 * "awaiting validation" until DeFiance members confirm them.
 * Needs ANTHROPIC_API_KEY. Writes src/data/research-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/research-snapshot.json", import.meta.url);
const MODEL = "claude-sonnet-5-5";
const STALE_DAYS = 7;
const ONLY = process.env.ONLY?.trim() ? process.env.ONLY.split(",").map((s) => s.trim()) : null;
const FORCE = process.env.FORCE === "1";

const SOURCE = { type: "string", description: "URL of the page this comes from" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["unlockStatus", "unlockNote", "unlocks", "events", "eventsNote", "roadmapNote", "milestones", "alerts", "announcements", "wallets"],
  properties: {
    unlockStatus: {
      type: "string",
      enum: ["scheduled", "fully-unlocked", "no-vesting", "unknown"],
      description: "scheduled: future unlocks exist. fully-unlocked: all vesting has ended. no-vesting: the coin never had team/investor vesting (e.g. mined coins).",
    },
    unlockNote: { type: "string", description: "One sentence explaining the unlock situation, with numbers if known." },
    unlocks: {
      type: "array",
      description: "Future token unlocks in the next 12 months, earliest first. At most 6.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "amount", "percentOfSupply", "recipient", "source"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD" },
          amount: { type: "number", description: "Tokens unlocked" },
          percentOfSupply: { type: "number", description: "Percent of max or total supply, e.g. 1.5" },
          recipient: { type: "string", description: "Who receives them: team, investors, ecosystem..." },
          source: SOURCE,
        },
      },
    },
    events: {
      type: "array",
      description: "Scheduled events after today: launches, upgrades, hard forks, governance votes, AMAs, conferences where the project presents. At most 6.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "kind", "title", "where", "link", "source"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD (use the 1st of the month if only the month is known)" },
          link: {
            type: "string",
            description:
              "URL where people attend or follow it: the X Space, YouTube or Twitch stream, Discord event, conference website, Snapshot or Tally vote, or the official upgrade page. Empty string if none was found.",
          },
          kind: { type: "string", enum: ["AMA", "Launch", "Conference", "Governance vote"] },
          title: { type: "string", description: "Short, under 90 characters" },
          where: { type: "string", description: "Where it happens: mainnet, X Spaces, city, Snapshot..." },
          source: SOURCE,
        },
      },
    },
    eventsNote: { type: "string", description: "If no events were found, one sentence on what is expected next; otherwise empty." },
    roadmapNote: { type: "string", description: "One sentence on how the project publishes plans (official roadmap page, improvement proposals, none...)." },
    milestones: {
      type: "array",
      description: "Roadmap items the team publicly committed to over the past 2 years and the next year, with outcome. At most 8, most important first.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "promisedFor", "status", "deliveredOn", "delays", "note", "source"],
        properties: {
          title: { type: "string", description: "Short, under 80 characters" },
          promisedFor: { type: "string", description: "Originally promised date, YYYY-MM-DD (1st of month/quarter if vague)" },
          status: { type: "string", enum: ["delivered", "missed", "upcoming", "in-progress"] },
          deliveredOn: { type: "string", description: "YYYY-MM-DD if delivered, else empty" },
          delays: { type: "integer", description: "How many times the date moved (0 if never)" },
          note: { type: "string", description: "One short sentence of context" },
          source: SOURCE,
        },
      },
    },
    announcements: {
      type: "array",
      description: "Official announcements from the project itself in the last 60 days (blog, X account, governance forum, docs changelog). At most 5, newest first.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "title", "detail", "channel", "source"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD" },
          title: { type: "string", description: "The announcement in one plain sentence, under 120 characters" },
          detail: { type: "string", description: "One more sentence of detail, or empty" },
          channel: { type: "string", enum: ["x", "project", "telegram", "github"], description: "x = the project's X account, project = its website, blog or forum" },
          source: SOURCE,
        },
      },
    },
    wallets: {
      type: "array",
      description: "Wallet addresses publicly attributed to this project or to major holders of its coin: team, foundation, treasury, vesting contracts, exchange cold wallets, government seizures. Only addresses written out in full on a page you found. At most 6.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "kind", "chain", "address", "source"],
        properties: {
          label: { type: "string", description: "Who owns it, e.g. 'Ethereum Foundation', 'Binance cold wallet'" },
          kind: { type: "string", enum: ["team", "treasury", "vesting", "exchange", "whale"] },
          chain: { type: "string", enum: ["bitcoin", "ethereum", "solana", "xrp", "tron", "stellar", "near", "cardano", "litecoin", "dogecoin", "bitcoin-cash", "bnb", "base", "arbitrum", "other"] },
          address: { type: "string", description: "The full address, exactly as published" },
          source: SOURCE,
        },
      },
    },
    alerts: {
      type: "array",
      description: "Warning signs from the last 90 days: exploits, outages, delistings, lawsuits or regulatory action, team departures, broken promises, large disputed transfers. At most 4. Empty if none.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "severity", "title", "detail", "source"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD" },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          title: { type: "string", description: "Short, under 90 characters" },
          detail: { type: "string", description: "One or two sentences" },
          source: SOURCE,
        },
      },
    },
  },
};

const SYSTEM = `You are a crypto research analyst for DeFiance, a site where every fact is later checked by community members.
Research the project you are given on the web and record what you find with the save_research tool.

Rules:
- Only record facts you found on a page during this research, and give that page's URL as the source. Prefer official sources (project docs, blog, governance forum, tokenomics page), then reputable data sites (Tokenomist, CryptoRank, DefiLlama, CoinGecko, Messari) and established news outlets.
- Never guess dates or amounts. If a date is only given as a month or quarter, use its first day. If you can't find something, leave it out.
- Unlocks and events must be after today's date. Alerts must be from the last 90 days.
- For coins with no vesting (mined or fair-launched), say so in unlockStatus and unlockNote.
- Keep titles short and plain. No hype.
Call save_research exactly once, at the end.`;

const client = new Anthropic();

async function research(p, today) {
  const links = p.accounts.map((a) => `${a.kind}: ${a.url}`).join("\n");
  const contracts = p.contracts.slice(0, 3).map((c) => `${c.chain}: ${c.address}`).join("\n");
  const messages = [
    {
      role: "user",
      content: `Today is ${today}.\n\nProject: ${p.name} (${p.ticker})\nCoinGecko id: ${p.coingeckoId ?? "none"}\nCategory: ${p.categories.slice(0, 3).join(", ")}\nDescription: ${p.description.slice(0, 400)}\nOfficial links:\n${links || "none"}\n${contracts ? `Contracts:\n${contracts}\n` : ""}\nFind its token unlock schedule, upcoming events, roadmap commitments and their outcome, warning signs from the last 90 days, the project's own recent announcements, and publicly attributed wallet addresses.`,
    },
  ];
  const tools = [
    { type: "web_search_20260318", name: "web_search", max_uses: 10 },
    { name: "save_research", description: "Save the research findings for this project.", strict: true, input_schema: SCHEMA },
  ];
  let searches = 0;
  for (let turn = 0; turn < 8; turn++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools,
      messages,
    });
    searches += response.usage?.server_tool_use?.web_search_requests ?? 0;
    if (response.stop_reason === "refusal") throw new Error("refused");
    const save = response.content.find((b) => b.type === "tool_use" && b.name === "save_research");
    if (save) return { data: save.input, searches, usage: response.usage };
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason === "pause_turn") continue;
    if (response.stop_reason === "end_turn" || response.stop_reason === "max_tokens") {
      messages.push({ role: "user", content: "Now call save_research with what you found." });
      continue;
    }
    // Any other client tool call: we only have save_research, so nudge.
    const others = response.content.filter((b) => b.type === "tool_use");
    messages.push({
      role: "user",
      content: others.map((b) => ({ type: "tool_result", tool_use_id: b.id, content: "Unknown tool. Use save_research.", is_error: true })),
    });
  }
  throw new Error("no result after 8 turns");
}

/** Keep only well-formed items with a real URL, in the window we asked for. */
function clean(d, today) {
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s));
  const url = (s) => /^https?:\/\/\S+\.\S+/.test(s ?? "");
  const t = Date.parse(today);
  return {
    unlockStatus: d.unlockStatus,
    unlockNote: d.unlockNote,
    unlocks: (d.unlocks ?? []).filter((u) => isDate(u.date) && Date.parse(u.date) >= t && url(u.source) && u.amount > 0),
    events: (d.events ?? [])
      .filter((e) => isDate(e.date) && Date.parse(e.date) >= t && url(e.source))
      .map(({ link, ...e }) => (url(link) ? { ...e, link } : e)),
    eventsNote: d.eventsNote ?? "",
    roadmapNote: d.roadmapNote ?? "",
    milestones: (d.milestones ?? []).filter((m) => isDate(m.promisedFor) && url(m.source)),
    alerts: (d.alerts ?? []).filter((a) => isDate(a.date) && t - Date.parse(a.date) <= 100 * 86_400_000 && url(a.source)),
    announcements: (d.announcements ?? []).filter((a) => isDate(a.date) && t - Date.parse(a.date) <= 70 * 86_400_000 && url(a.source)),
    wallets: (d.wallets ?? []).filter((w) => url(w.source) && w.chain !== "other" && /^[A-Za-z0-9:._-]{20,}$/.test(w.address)),
  };
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("ANTHROPIC_API_KEY is not set; skipping research.");
    return;
  }
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const out = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const today = new Date().toISOString().slice(0, 10);
  let total = 0;

  for (const p of market.projects) {
    if (ONLY && !ONLY.includes(p.slug)) continue;
    const prev = out.projects[p.slug];
    if (!FORCE && !ONLY && prev && Date.parse(today) - Date.parse(prev.researchedAt) < STALE_DAYS * 86_400_000) continue;
    try {
      const { data, searches, usage } = await research(p, today);
      out.projects[p.slug] = { researchedAt: new Date().toISOString(), ...clean(data, today) };
      total += searches;
      const r = out.projects[p.slug];
      console.log(
        `  ${p.slug}: ${r.unlocks.length} unlocks (${r.unlockStatus}), ${r.events.length} events, ${r.milestones.length} milestones, ${r.alerts.length} alerts, ${r.announcements.length} updates, ${r.wallets.length} wallets · ${searches} searches, ${usage?.input_tokens ?? "?"} in / ${usage?.output_tokens ?? "?"} out`,
      );
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) throw error;
      if (error instanceof Anthropic.APIError && /credit|billing/i.test(error.message)) {
        console.warn(`  stopped: ${error.message}`);
        break;
      }
      console.warn(`  ${p.slug}: research failed (${error.message}); keeping previous data`);
    }
    out.collectedAt = new Date().toISOString();
    await writeFile(OUT, JSON.stringify(out));
  }
  console.log(`Done. ${total} web searches.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
