/**
 * Picks what to post from the site's own data and writes the post text from
 * templates. Plain, factual, no price talk, no hype; alerts say "possible" or
 * "reported" and always point to the source on the project page.
 */
import { readFile } from "node:fs/promises";

export const SITE = "https://lupaleptic.github.io/DeFiance";
const DAY = 86_400_000;
const data = (name, fallback = '{"projects":{}}') =>
  readFile(new URL(`../../src/data/${name}`, import.meta.url), "utf8")
    .catch(() => fallback)
    .then(JSON.parse);

export async function load() {
  const [market, updates, alerts, watch, research, pulse, listed, activity] =
    await Promise.all([
      data("market-snapshot.json"),
      data("updates-snapshot.json"),
      data("alerts-snapshot.json"),
      data("watch-snapshot.json"),
      data("research-snapshot.json"),
      data("pulse-reports.json"),
      data("listed-at.json"),
      data("activity-snapshot.json"),
    ]);
  const projects = new Map(market.projects.map((p) => [p.slug, p]));
  const now = Date.now();

  const allAlerts = [];
  for (const file of [watch, alerts])
    for (const [slug, x] of Object.entries(file.projects ?? {}))
      for (const a of x.alerts ?? [])
        if (projects.has(slug))
          allAlerts.push({ ...a, slug, id: `alert:${a.source}` });
  const sevRank = { high: 0, medium: 1, low: 2 };
  allAlerts.sort(
    (a, b) =>
      sevRank[a.severity] - sevRank[b.severity] || b.date.localeCompare(a.date),
  );

  const events = [];
  for (const [slug, r] of Object.entries(research.projects ?? {}))
    for (const e of r.events ?? [])
      if (projects.has(slug) && Date.parse(e.date) >= now - DAY)
        events.push({ ...e, slug, id: `event:${slug}:${e.date}:${e.title}` });
  events.sort((a, b) => a.date.localeCompare(b.date));

  const announcements = [];
  for (const [slug, u] of Object.entries(updates.projects ?? {}))
    for (const a of u.announcements ?? [])
      if (projects.has(slug)) announcements.push({ ...a, slug });
  announcements.sort((a, b) => b.date.localeCompare(a.date));

  const reports = [];
  for (const [slug, list] of Object.entries(pulse.projects ?? {}))
    list.forEach(
      (r, i) =>
        projects.has(slug) &&
        reports.push({ ...r, slug, id: `report:${slug}:${i}` }),
    );
  reports.sort(
    (a, b) =>
      Number(Boolean(b.choice)) - Number(Boolean(a.choice)) ||
      b.date.localeCompare(a.date),
  );

  const order = new Map(market.projects.map((p, i) => [p.slug, i]));
  const listings = market.projects
    .filter((p) => p.cohort !== "early")
    .map((p) => ({
      slug: p.slug,
      date: listed.projects?.[p.slug] ?? market.fetchedAt.slice(0, 10),
      id: `listing:${p.slug}`,
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || order.get(b.slug) - order.get(a.slug),
    );

  return {
    projects,
    alerts: allAlerts,
    events,
    announcements,
    reports,
    listings,
    gathering: (slug) => !activity.projects?.[slug],
    now,
  };
}

const clip = (s, n) =>
  s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…` : s;
const page = (slug) => `${SITE}/projects/${slug}`;
const day = (iso) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
/** "Possible" unless the text already hedges: nothing is called a fact before members confirm it. */
const hedge = (title) =>
  /^(possible|reported|disputed|unconfirmed)\b/i.test(title)
    ? title
    : `Possible: ${title.charAt(0).toLowerCase()}${title.slice(1)}`;

/* ------------------------------------------------------------------ */
/* Post kinds. Each returns { kind, refs, text, card } or null.        */
/* ------------------------------------------------------------------ */

export function brief(d, used) {
  const since = d.now - DAY;
  const alerts = d.alerts
    .filter((a) => Date.parse(a.date) >= since - DAY && a.severity !== "low")
    .slice(0, 3);
  const events = d.events
    .filter((e) => Date.parse(e.date) <= d.now + 7 * DAY)
    .slice(0, 2);
  const news = d.announcements.filter(
    (a) => Date.parse(a.date) >= since,
  ).length;
  if (!alerts.length && !events.length && !news) return null;
  const date = new Date(d.now).toISOString().slice(0, 10);
  const id = `brief:${date}`;
  if (used.has(id)) return null;
  const lines = [
    ...alerts
      .slice(0, 2)
      .map(
        (a) =>
          `Possible · ${d.projects.get(a.slug).name}: ${clip(a.title, 60)}`,
      ),
    ...events
      .slice(0, 1)
      .map(
        (e) =>
          `${day(e.date)} · ${d.projects.get(e.slug).name}: ${clip(e.title, 60)}`,
      ),
  ];
  const text = [
    `DeFiance daily brief, ${day(date)}`,
    "",
    ...lines,
    news ? `+ ${news} project announcements in the last 24h` : null,
    "",
    SITE,
  ]
    .filter((l) => l !== null)
    .join("\n");
  return {
    kind: "brief",
    refs: [id],
    text: fit(text),
    card: {
      template: "brief",
      eyebrow: "Daily brief",
      title: day(date),
      rows: [
        ...alerts.map((a) => ({
          tone: a.severity,
          label: a.category ?? "alert",
          name: d.projects.get(a.slug).name,
          text: a.title,
        })),
        ...events.map((e) => ({
          tone: "event",
          label: e.kind,
          name: d.projects.get(e.slug).name,
          text: `${day(e.date)} · ${e.title}`,
        })),
      ].slice(0, 4),
      footer: news
        ? `${news} project announcements in the last 24 hours`
        : "Every address validated. Every approval on the record.",
    },
  };
}

export function alert(d, used) {
  const a = d.alerts.find(
    (x) =>
      !used.has(x.id) &&
      x.severity !== "low" &&
      d.now - Date.parse(x.date) <= 2 * DAY,
  );
  if (!a) return null;
  const p = d.projects.get(a.slug);
  const title = hedge(a.title);
  return {
    kind: "alert",
    refs: [a.id],
    text: fit(
      `Community alert · ${p.name} ($${p.ticker})\n\n${clip(title, 160)}\n\nUnconfirmed until DeFiants check it. Source and details:\n${page(a.slug)}`,
    ),
    card: {
      template: "alert",
      eyebrow: `Community alert · ${a.category ?? "risk"}`,
      tone: a.severity,
      project: card(p),
      title,
      body: a.detail ?? "",
      date: day(a.date),
      footer: "Unconfirmed. Check the source on the project page.",
    },
  };
}

export function event(d, used) {
  const e = d.events.find(
    (x) =>
      !used.has(x.id) &&
      Date.parse(x.date) >= d.now - DAY / 2 &&
      Date.parse(x.date) <= d.now + 10 * DAY,
  );
  if (!e) return null;
  const p = d.projects.get(e.slug);
  const link = e.link || page(e.slug);
  return {
    kind: "event",
    refs: [e.id],
    text: fit(
      `Coming up · ${p.name} ($${p.ticker})\n\n${day(e.date)}: ${clip(e.title, 150)}\n${e.where ? `Where: ${clip(e.where, 60)}\n` : ""}\n${link}`,
    ),
    card: {
      template: "event",
      eyebrow: e.kind,
      project: card(p),
      title: e.title,
      date: day(e.date),
      where: e.where ?? "",
      footer: e.link
        ? new URL(e.link).hostname.replace(/^www\./, "")
        : "lupaleptic.github.io/DeFiance",
    },
  };
}

export function listing(d, used) {
  const l = d.listings.find((x) => !used.has(x.id));
  if (!l) return null;
  const p = d.projects.get(l.slug);
  return {
    kind: "listing",
    refs: [l.id],
    text: fit(
      `New on DeFiance · ${p.name} ($${p.ticker})\n\n${clip(firstSentence(p.description) || p.categories?.[0] || "", 150)}\n\nContracts and official accounts open for community validation:\n${page(l.slug)}`,
    ),
    card: {
      template: "listing",
      eyebrow: "New listing",
      project: card(p),
      title: p.name,
      body: clip(firstSentence(p.description), 160),
      footer: d.gathering(l.slug) ? "Gathering data" : "Open for validation",
    },
  };
}

export function report(d, used) {
  const r = d.reports.find((x) => !used.has(x.id));
  if (!r) return null;
  const p = d.projects.get(r.slug);
  return {
    kind: "report",
    refs: [r.id],
    text: fit(
      `Pulse Report · ${p.name} ($${p.ticker}) · ${r.score.toFixed(1)}/10\n\n"${clip(r.title, 80)}"\n\n${clip(r.body, 140)}\n\nAll reports: ${page(r.slug)}#pulse`,
    ),
    card: {
      template: "report",
      eyebrow: r.choice ? "Pulse Report · DeFiance Choice" : "Pulse Report",
      project: card(p),
      title: r.title,
      body: clip(r.body, 260),
      score: r.score.toFixed(1),
      author: `DeFiant #${r.author}`,
      footer: "Written by a Special Squad team account (AI assisted).",
    },
  };
}

const card = (p) => ({
  name: p.name,
  ticker: p.ticker,
  image: p.image ?? null,
});
const firstSentence = (s = "") =>
  (s.replace(/\s+/g, " ").match(/^.+?[.!?](\s|$)/)?.[0] ?? s).trim();
/** X counts any link as 23 characters; keep the text inside 280. */
function fit(text) {
  const weight = (t) => t.replace(/https?:\/\/\S+/g, "x".repeat(23)).length;
  while (weight(text) > 280) {
    const lines = text.split("\n");
    const i = lines.reduce(
      (m, l, j) => (!/https?:/.test(l) && l.length > lines[m].length ? j : m),
      0,
    );
    lines[i] = clip(lines[i], Math.max(20, lines[i].length - 20));
    text = lines.join("\n");
  }
  return text;
}

/** The four daily slots (UTC) and what each tries, in order. */
export const SLOTS = {
  morning: [brief, alert, report],
  midday: [alert, event, listing],
  afternoon: [event, listing, report],
  evening: [report, alert, listing],
};
export function slotFor(hour) {
  return hour < 11
    ? "morning"
    : hour < 15
      ? "midday"
      : hour < 19
        ? "afternoon"
        : "evening";
}
