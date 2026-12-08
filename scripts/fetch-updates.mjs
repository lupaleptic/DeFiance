#!/usr/bin/env node
/**
 * Announcements, every 3 hours: official Telegram channel posts, project blog
 * posts and GitHub releases for every project. New posts join the ones already
 * collected (a source that is down loses nothing). Free sources only.
 *
 *   npm run data:updates
 *   ONLY=bitcoin,sei npm run data:updates
 *
 * Writes src/data/updates-snapshot.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import { unreachable } from "./lib/http.mjs";
import { blogPosts, findFeed, githubReleases, telegramPosts, toAnnouncement } from "./lib/updates.mjs";

const MARKET = new URL("../src/data/market-snapshot.json", import.meta.url);
const OUT = new URL("../src/data/updates-snapshot.json", import.meta.url);
const DAY = 86_400_000;
const BUDGET = Number(process.env.TIME_BUDGET_MIN ?? 40) * 60_000;
const STARTED = Date.now();
const ONLY = process.env.ONLY?.trim() ? process.env.ONLY.split(",").map((s) => s.trim()) : null;

async function main() {
  const market = JSON.parse(await readFile(MARKET, "utf8"));
  const out = JSON.parse(await readFile(OUT, "utf8").catch(() => '{"projects":{}}'));
  const now = new Date().toISOString();
  const listed = new Set(market.projects.map((p) => p.slug));
  for (const slug of Object.keys(out.projects)) if (!listed.has(slug)) delete out.projects[slug];
  const stamp = (slug) => Date.parse(out.projects[slug]?.checkedAt ?? "") || 0;
  const queue = market.projects.filter((p) => !ONLY || ONLY.includes(p.slug)).sort((a, b) => stamp(a.slug) - stamp(b.slug));
  const save = () => writeFile(OUT, JSON.stringify({ ...out, collectedAt: now }));
  let done = 0;
  let found = 0;

  for (const p of queue) {
    if (Date.now() - STARTED > BUDGET) {
      console.log(`Time budget used after ${done} of ${queue.length} projects; the rest go first next run.`);
      break;
    }
    const prev = out.projects[p.slug] ?? {};
    try {
      const tg = p.accounts.find((a) => a.kind === "telegram")?.url.split("t.me/")[1]?.replace(/^s\//, "").split(/[/?]/)[0];
      const gh = p.accounts.find((a) => a.kind === "github")?.url;
      const site = p.accounts.find((a) => a.kind === "website")?.url;
      // The blog feed is looked up once a week; in between the found address (or none) is reused.
      const recheck = site && (!prev.feedCheckedAt || Date.parse(now) - Date.parse(prev.feedCheckedAt) > 7 * DAY);
      const lookup = recheck ? await findFeed(site) : undefined; // undefined: site didn't answer
      const feedUrl = lookup !== undefined ? lookup : (prev.feedUrl ?? null);
      const posts = [
        ...(tg ? await telegramPosts(tg) : []),
        ...(feedUrl ? await blogPosts(feedUrl) : []),
        ...(gh ? await githubReleases(gh) : []),
      ].map(toAnnouncement);
      const ids = new Set(posts.map((a) => a.id));
      const old = (prev.announcements ?? []).filter((a) => !ids.has(a.id));
      const newCount = posts.filter((a) => !(prev.announcements ?? []).some((b) => b.id === a.id)).length;
      found += newCount;
      out.projects[p.slug] = {
        checkedAt: now,
        feedUrl,
        feedCheckedAt: lookup !== undefined ? now : (prev.feedCheckedAt ?? null),
        announcements: [...posts, ...old]
          .filter((a) => Date.now() - Date.parse(a.date) < 120 * DAY)
          .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
          .slice(0, 10),
      };
      console.log(`  ${p.slug}: ${newCount} new${tg ? ", telegram" : ""}${feedUrl ? ", blog" : ""}${gh ? ", github" : ""}`);
    } catch (e) {
      console.warn(`  ${p.slug}: failed (${e.message}); keeping its last posts`);
    }
    if (++done % 10 === 0) await save();
  }
  await save();
  console.log(`Checked ${done} projects, ${found} new posts.${unreachable.size ? ` Unreachable: ${unreachable.size} hosts.` : ""}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
