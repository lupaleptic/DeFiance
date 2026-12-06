#!/usr/bin/env node
/**
 * Researches each project's profile on the web with Claude: a plain-English
 * bio, team, launch, what the token is for, supply and how it's distributed,
 * audits, the published roadmap ahead, and the main risks.
 *
 *   npm run data:profiles                 # projects without a profile from the last 30 days
 *   ONLY=bitcoin,raydium npm run data:profiles
 *   FORCE=1 npm run data:profiles         # everything
 *
 * Every profile keeps the pages it came from (not shown on the site).
 * Needs ANTHROPIC_API_KEY. Writes src/data/profile-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/profile-snapshot.json", import.meta.url);
const MODEL = "claude-sonnet-5-5";
const STALE_DAYS = 30;
const ONLY = process.env.ONLY?.trim() ? process.env.ONLY.split(",").map((s) => s.trim()) : null;
const FORCE = process.env.FORCE === "1";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["tagline", "bio", "launched", "team", "organization", "tokenUse", "supply", "audits", "roadmap", "risks", "sources"],
  properties: {
    tagline: { type: "string", description: "What the project is, in one plain sentence under 120 characters." },
    bio: {
      type: "string",
      description:
        "Two or three short paragraphs separated by a blank line: what it is and what problem it solves, how it works, and where it stands today (adoption, usage, notable partners). Plain English for a newcomer. No hype, no price talk.",
    },
    launched: { type: "string", description: "When it launched: YYYY-MM, or YYYY if only the year is known. Empty if unknown." },
    team: {
      type: "object",
      additionalProperties: false,
      required: ["anonymous", "summary", "people"],
      properties: {
        anonymous: { type: "boolean", description: "True if the founders or core team are anonymous or pseudonymous." },
        summary: { type: "string", description: "One or two sentences on who built it and who runs it now." },
        people: {
          type: "array",
          description: "Publicly named founders and key people today. At most 5.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "role"],
            properties: { name: { type: "string" }, role: { type: "string", description: "e.g. Co-founder, CEO" } },
          },
        },
      },
    },
    organization: { type: "string", description: "Company, foundation or DAO behind it, with its country if known. Empty if none." },
    tokenUse: {
      type: "array",
      description: "What the token is actually used for, each as a short phrase (fees, staking, governance...). At most 5.",
      items: { type: "string" },
    },
    supply: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "distribution", "concentration"],
      properties: {
        summary: { type: "string", description: "One or two sentences: max or total supply, how new tokens are issued or burned." },
        distribution: {
          type: "array",
          description: "Initial allocation of the supply by group, percentages adding up to about 100. Empty if the coin was mined or fair-launched with no allocation, or if no figures were found. At most 8.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["group", "percent"],
            properties: { group: { type: "string", description: "e.g. Team, Investors, Community" }, percent: { type: "number" } },
          },
        },
        concentration: { type: "string", description: "One sentence on how concentrated holdings are today (top wallets, team or treasury share), or empty if unknown." },
      },
    },
    audits: {
      type: "array",
      description: "Published security audits of its smart contracts. At most 5, newest first. Empty for chains without audited contracts or if none were found.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["firm", "date"],
        properties: { firm: { type: "string" }, date: { type: "string", description: "YYYY-MM, or empty" } },
      },
    },
    roadmap: {
      type: "array",
      description: "The goals the project has published for the coming 12-18 months, in order. At most 8. Empty if it publishes no roadmap.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["period", "goal", "status"],
        properties: {
          period: { type: "string", description: "When, as published: 'Q1 2027', 'H2 2027', '2027', or empty" },
          goal: { type: "string", description: "Under 100 characters" },
          status: { type: "string", enum: ["planned", "in-progress", "delivered"] },
        },
      },
    },
    risks: {
      type: "array",
      description: "The main structural risks a holder should know, each as one plain sentence: centralised control, admin keys, concentrated supply, upcoming unlocks, thin liquidity, regulatory exposure, anonymous team... At most 4.",
      items: { type: "string" },
    },
    sources: { type: "array", description: "URLs of the pages the profile is based on.", items: { type: "string" } },
  },
};

const SYSTEM = `You are a crypto research analyst for DeFiance, a site that helps people understand crypto projects.
Research the project you are given on the web and record its profile with the save_profile tool.

Rules:
- Only record facts you found during this research. Prefer official sources (website, docs, whitepaper, tokenomics page, blog), then reputable data sites (CoinGecko, DefiLlama, Messari, Tokenomist, CryptoRank) and established news outlets.
- Never guess names, dates or numbers. Leave a field empty rather than fill it in.
- Write for a newcomer: short sentences, plain words, no marketing language, no price predictions.
- Be honest about weaknesses. If the team is anonymous, the supply is concentrated or the project is mostly a meme, say so plainly.
Call save_profile exactly once, at the end.`;

const client = new Anthropic();

async function profile(p, today) {
  const links = p.accounts.filter((a) => ["website", "x", "telegram", "discord"].includes(a.kind)).map((a) => `${a.kind}: ${a.url}`).join("\n");
  const contracts = p.contracts.slice(0, 3).map((c) => `${c.chain}: ${c.address}`).join("\n");
  const messages = [
    {
      role: "user",
      content: `Today is ${today}.\n\nProject: ${p.name} (${p.ticker})\nCoinGecko id: ${p.coingeckoId ?? "none"}\nCategory: ${p.categories.slice(0, 3).join(", ")}\nDescription from CoinGecko: ${p.description.slice(0, 600)}\nOfficial links:\n${links || "none"}\n${contracts ? `Contracts:\n${contracts}\n` : ""}\nBuild its profile: what it is, who is behind it, when it launched, what the token is for, supply and distribution, audits, the roadmap ahead and the main risks.`,
    },
  ];
  const tools = [
    { type: "web_search_20260318", name: "web_search", max_uses: 8 },
    { name: "save_profile", description: "Save this project's profile.", strict: true, input_schema: SCHEMA },
  ];
  let searches = 0;
  for (let turn = 0; turn < 8; turn++) {
    const response = await client.messages.create({ model: MODEL, max_tokens: 16000, system: SYSTEM, tools, messages });
    searches += response.usage?.server_tool_use?.web_search_requests ?? 0;
    if (response.stop_reason === "refusal") throw new Error("refused");
    const save = response.content.find((b) => b.type === "tool_use" && b.name === "save_profile");
    if (save) return { data: save.input, searches };
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason === "pause_turn") continue;
    if (response.stop_reason === "end_turn" || response.stop_reason === "max_tokens") {
      messages.push({ role: "user", content: "Now call save_profile with what you found." });
      continue;
    }
    const others = response.content.filter((b) => b.type === "tool_use");
    messages.push({
      role: "user",
      content: others.map((b) => ({ type: "tool_result", tool_use_id: b.id, content: "Unknown tool. Use save_profile.", is_error: true })),
    });
  }
  throw new Error("no result after 8 turns");
}

/** Drop malformed pieces; keep the distribution only if it roughly adds up. */
function clean(d) {
  const str = (s) => (typeof s === "string" ? s.trim() : "");
  const dist = (d.supply?.distribution ?? []).filter((x) => str(x.group) && x.percent > 0 && x.percent <= 100);
  const sum = dist.reduce((s, x) => s + x.percent, 0);
  return {
    tagline: str(d.tagline),
    bio: str(d.bio),
    launched: /^\d{4}(-\d{2})?$/.test(str(d.launched)) ? str(d.launched) : "",
    team: { anonymous: !!d.team?.anonymous, summary: str(d.team?.summary), people: (d.team?.people ?? []).filter((x) => str(x.name)).slice(0, 5) },
    organization: str(d.organization),
    tokenUse: (d.tokenUse ?? []).map(str).filter(Boolean).slice(0, 5),
    supply: { summary: str(d.supply?.summary), distribution: sum >= 90 && sum <= 110 ? dist : [], concentration: str(d.supply?.concentration) },
    audits: (d.audits ?? []).filter((a) => str(a.firm)).map((a) => ({ firm: str(a.firm), date: /^\d{4}-\d{2}$/.test(str(a.date)) ? str(a.date) : "" })).slice(0, 5),
    roadmap: (d.roadmap ?? []).filter((r) => str(r.goal)).slice(0, 8),
    risks: (d.risks ?? []).map(str).filter(Boolean).slice(0, 4),
    sources: (d.sources ?? []).filter((u) => /^https?:\/\/\S+\.\S+/.test(u ?? "")),
  };
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("ANTHROPIC_API_KEY is not set; skipping profiles.");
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
      const { data, searches } = await profile(p, today);
      const c = clean(data);
      if (!c.bio) throw new Error("empty bio");
      out.projects[p.slug] = { researchedAt: new Date().toISOString(), ...c };
      total += searches;
      console.log(`  ${p.slug}: ${c.bio.length} chars, ${c.team.people.length} people, ${c.roadmap.length} roadmap goals, ${c.audits.length} audits · ${searches} searches`);
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) throw error;
      if (error instanceof Anthropic.APIError && /credit|billing/i.test(error.message)) {
        console.warn(`  stopped: ${error.message}`);
        break;
      }
      console.warn(`  ${p.slug}: profile failed (${error.message}); keeping previous data`);
    }
    out.collectedAt = new Date().toISOString();
    await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
  }
  console.log(`Done. ${total} web searches.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
