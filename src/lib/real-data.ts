/**
 * Real market data, collected by scripts/fetch-market-data.mjs.
 *
 * Everything here comes from public market data. Contract addresses and
 * official accounts are marked unverified (0 confirmations, with their
 * source) until DeFiance members confirm them. Announcements, incidents,
 * news, research and on-chain data are aggregated by DeFiance from named
 * sources (scripts/fetch-activity.mjs, scripts/research-projects.mjs). Nothing is invented: Pulse Reports and
 * roadmaps come from members only.
 */
import raw from "@/data/market-snapshot.json";
import rawSentiment from "@/data/sentiment-snapshot.json";
import rawActivity from "@/data/activity-snapshot.json";
import rawSentimentHistory from "@/data/sentiment-history.json";
import rawResearch from "@/data/research-snapshot.json";
import rawValidation from "@/data/validation-snapshot.json";
import rawPulse from "@/data/pulse-reports.json";
import rawProfiles from "@/data/profile-snapshot.json";
import listedAt from "@/data/listed-at.json";
import rawWatch from "@/data/watch-snapshot.json";
import rawAlerts from "@/data/alerts-snapshot.json";
import rawUpdates from "@/data/updates-snapshot.json";
import { isBroken, working } from "./links";
import type {
  AccountKind,
  AlertItem,
  AnnouncementItem,
  EventItem,
  FeedItem,
  HappeningNotes,
  MilestoneItem,
  UnlockItem,
  OnchainView,
  PulseSummary,
  ReportItem,
  Topic,
  AllTimeHigh,
  Cohort,
  DexInfo,
  Project,
  ProjectProfile,
  SentimentInfo,
  SupplyInfo,
  TvlInfo,
  Verification,
} from "./types";

interface RawProject {
  slug: string;
  cohort: Cohort;
  rank: number | null;
  coingeckoId: string | null;
  name: string;
  ticker: string;
  image: string | null;
  description: string;
  categories: string[];
  launched: string | null;
  accounts: { kind: AccountKind; url: string; handle: string }[];
  contracts: { chain: string; address: string }[];
  market: {
    price: number;
    marketCap: number;
    fdv: number;
    volume24h: number;
    change24h: number;
    change7d: number | null;
  };
  supply: SupplyInfo | null;
  ath: AllTimeHigh | null;
  tvl: TvlInfo | null;
  dex: DexInfo | null;
  prices: { t: string; p: number }[];
}

interface Snapshot {
  fetchedAt: string;
  sources: string[];
  projects: RawProject[];
}

const snapshot = raw as unknown as Snapshot;

const sentimentSnapshot = rawSentiment as unknown as {
  collectedAt: string;
  unreachable: string[];
  projects: Record<string, Omit<SentimentInfo, "unreachable">>;
};

const sentimentHistory = rawSentimentHistory as unknown as Record<
  string,
  { date: string; score: number | null }[]
>;

function sentimentFor(slug: string): SentimentInfo | null {
  const s = sentimentSnapshot.projects[slug];
  if (!s) return null;
  const day = sentimentSnapshot.collectedAt.slice(0, 10);
  const previous = (sentimentHistory[slug] ?? [])
    .filter((r) => r.date < day && r.score !== null)
    .pop();
  const clean = <
    T extends
      | { examples: { good: { url: string }[]; bad: { url: string }[] } }
      | null
      | undefined,
  >(
    r: T,
  ): T =>
    r
      ? {
          ...r,
          examples: {
            good: working(r.examples.good),
            bad: working(r.examples.bad),
          },
        }
      : r;
  return {
    ...s,
    sources: {
      ...s.sources,
      comments: clean(s.sources.comments),
      news: clean(s.sources.news),
    },
    previousScore: previous?.score ?? null,
    unreachable: sentimentSnapshot.unreachable,
  };
}

interface RawActivity {
  onchain: Omit<OnchainView, "note"> | null;
  note: string | null;
  announcements: {
    id: string;
    date: string;
    title: string;
    body: string;
    source: "telegram" | "github";
    sourceUrl: string;
  }[];
  topics: { title: string; source: string; url: string; date: string }[];
  hacks: {
    date: string;
    name: string;
    amount: number | null;
    technique: string;
    returned: number | null;
    url: string;
  }[];
  dextools: string | null;
}
const activity = rawActivity as unknown as {
  collectedAt: string;
  unreachable?: string[];
  projects: Record<string, RawActivity>;
};
export const activityMeta = {
  collectedAt: activity.collectedAt,
  unreachable: activity.unreachable ?? [],
};

const usd = (n: number) =>
  n >= 1e9
    ? `$${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `$${Math.round(n / 1e3)}K`
        : `$${Math.round(n)}`;

/** Announcements, security incidents: collected automatically, not yet confirmed by members. */
const updates = rawUpdates as {
  projects: Record<
    string,
    { announcements: (typeof activity.projects)[string]["announcements"] }
  >;
};

function feedFor(slug: string): FeedItem[] {
  const a = activity.projects[slug];
  if (!a) return [];
  // Posts from the 3-hourly collector first, then any older ones the daily job had.
  const fresh = updates.projects[slug]?.announcements ?? [];
  const ids = new Set(fresh.map((x) => x.id));
  const posts = [...fresh, ...a.announcements.filter((x) => !ids.has(x.id))];
  const announcements: AnnouncementItem[] = posts.map((x) => ({
    type: "announcement",
    id: x.id,
    date: x.date,
    title: x.title,
    body: x.body || undefined,
    source: x.source,
    sourceUrl: x.sourceUrl,
    auto: true,
    verification: aggregated(
      x.source === "github" ? "GitHub" : "the official Telegram channel",
    ),
  }));
  const hacks: AlertItem[] = a.hacks.map((h, i) => ({
    type: "alert",
    id: `${slug}-hack-${i}`,
    date: h.date,
    title: `${h.name}: ${h.amount ? `${usd(h.amount)} lost to an exploit` : "security incident"}`,
    body: `${h.technique}.${h.returned ? ` ${usd(h.returned)} returned.` : ""} Recorded by DefiLlama.`,
    severity:
      Date.now() - Date.parse(h.date) < 365 * 86_400_000 ? "high" : "medium",
    source: "defiance",
    sourceUrl: h.url,
    auto: true,
    verification: aggregated("DefiLlama"),
  }));
  return [...announcements, ...hacks];
}

function topicsFor(slug: string): Topic[] {
  return (activity.projects[slug]?.topics ?? []).map((t, i) => ({
    id: `${slug}-news-${i}`,
    category: t.source,
    title: t.title,
    summary: "",
    listedBy: "Google News",
    date: t.date,
    url: t.url,
  }));
}

function chainFor(slug: string): OnchainView | null {
  const a = activity.projects[slug];
  if (!a) return null;
  const note = a.note?.replace(
    /^Wallet-level data for (.+) isn't available from a free source yet\.$/,
    "On-chain data for $1 is coming soon.",
  );
  if (!a.onchain) return note ? { ...emptyChain(note) } : null;
  // Guard against impossible shares in data collected before the collector checked them.
  const valid =
    a.onchain.top10Share != null &&
    a.onchain.top10Share > 0 &&
    a.onchain.top10Share <= 1;
  if (valid) return { ...a.onchain, note };
  return {
    ...a.onchain,
    top10Share: null,
    top10Basis: null,
    alerts: a.onchain.alerts.filter((x) => !x.id.endsWith("-top10")),
    note,
  };
}

const emptyChain = (note: string): OnchainView => ({
  asOf: activity.collectedAt,
  flow: null,
  holders: null,
  holdersChange7d: null,
  top10Share: null,
  top10Basis: null,
  liquidityUsd: null,
  liquidityChange7d: null,
  alerts: [],
  transfers: [],
  transferKind: null,
  threshold: null,
  wallets: [],
  sources: [],
  note,
});

interface RawResearch {
  researchedAt: string;
  unlockStatus: "scheduled" | "fully-unlocked" | "no-vesting" | "unknown";
  unlockNote: string;
  unlocks: {
    date: string;
    amount: number;
    percentOfSupply: number;
    recipient: string;
    source: string;
  }[];
  events: {
    date: string;
    kind: EventItem["kind"];
    title: string;
    link?: string;
    where: string;
    source: string;
  }[];
  eventsNote: string;
  roadmapNote: string;
  milestones: {
    title: string;
    promisedFor: string;
    status: MilestoneItem["status"];
    deliveredOn: string;
    delays: number;
    note: string;
    source: string;
  }[];
  alerts: {
    date: string;
    severity: "low" | "medium" | "high";
    title: string;
    detail: string;
    source: string;
  }[];
  announcements?: {
    date: string;
    title: string;
    detail: string;
    channel: "x" | "project" | "telegram" | "github";
    source: string;
  }[];
}
const research = rawResearch as unknown as {
  projects: Record<string, RawResearch>;
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the web";
  }
};

/** Unlocks, events, roadmap and warning signs found by research, each with its source. */
const ALERT_DAYS = 30;

/** Watch alerts the weekly research already has (same source page) are left out. */
function dedupeAlerts(watched: AlertItem[], other: FeedItem[]) {
  const known = new Set(other.map((i) => i.sourceUrl).filter(Boolean));
  return watched.filter((a) => !known.has(a.sourceUrl));
}

interface RawWatchAlert {
  date: string;
  category: string;
  severity: "low" | "medium" | "high";
  title: string;
  detail: string;
  source: string;
}
type AlertFile = { projects: Record<string, { alerts: RawWatchAlert[] }> };
const watch = rawWatch as AlertFile;
/** Free keyword alerts: news headlines, tracker channels, exchange notices. */
const keywordAlerts = rawAlerts as AlertFile;

/** Daily risk watch: wallet moves, exchange issues, exploits, sentiment, founder issues. */
function watchFeed(slug: string): AlertItem[] {
  const now = Date.parse(snapshot.fetchedAt);
  const ai = watch.projects[slug]?.alerts ?? [];
  const sources = new Set(ai.map((a) => a.source));
  return [
    ...ai,
    ...(keywordAlerts.projects[slug]?.alerts ?? []).filter(
      (a) => !sources.has(a.source),
    ),
  ]
    .filter((a) => now - Date.parse(a.date) <= ALERT_DAYS * 86_400_000)
    .map((a, i) => ({
      type: "alert",
      id: `${slug}-watch-${i}`,
      date: a.date,
      title: a.title,
      body: a.detail,
      severity: a.severity,
      category: a.category,
      source: "defiance",
      sourceUrl: a.source,
      auto: true,
      verification: aggregated(host(a.source)),
    }));
}

function researchFeed(slug: string): FeedItem[] {
  const r = research.projects[slug];
  if (!r) return [];
  const unlocks: UnlockItem[] = r.unlocks.map((u, i) => ({
    type: "unlock",
    id: `${slug}-unlock-${i}`,
    date: u.date,
    title: `${u.percentOfSupply}% of supply unlocks`,
    amount: u.amount,
    percentOfSupply: u.percentOfSupply,
    recipient: u.recipient,
    source: "defiance",
    sourceUrl: u.source,
    auto: true,
    verification: aggregated(host(u.source)),
  }));
  const events: EventItem[] = r.events.map((e, i) => ({
    type: "event",
    id: `${slug}-event-${i}`,
    date: e.date,
    title: e.title,
    kind: e.kind,
    where: e.where,
    link: e.link,
    source: "defiance",
    sourceUrl: e.source,
    auto: true,
    verification: aggregated(host(e.source)),
  }));
  const milestones: MilestoneItem[] = r.milestones.map((m, i) => ({
    type: "milestone",
    id: `${slug}-ms-${i}`,
    date: m.deliveredOn || m.promisedFor,
    title: m.title,
    body: m.note || undefined,
    status: m.status,
    promisedFor: m.promisedFor,
    delays: m.delays,
    source: "defiance",
    sourceUrl: m.source,
    auto: true,
    verification: aggregated(host(m.source)),
  }));
  // Alerts older than this drop off the page.
  const fresh = (d: string) =>
    Date.parse(snapshot.fetchedAt) - Date.parse(d) <= ALERT_DAYS * 86_400_000;
  const alerts: AlertItem[] = r.alerts
    .filter((a) => fresh(a.date))
    .map((a, i) => ({
      type: "alert",
      id: `${slug}-ralert-${i}`,
      date: a.date,
      title: a.title,
      body: a.detail,
      severity: a.severity,
      source: "defiance",
      sourceUrl: a.source,
      auto: true,
      verification: aggregated(host(a.source)),
    }));
  // Official announcements found by research, unless the collector already has the same post.
  const known = new Set(
    (activity.projects[slug]?.announcements ?? []).map((a) => a.sourceUrl),
  );
  const announcements: AnnouncementItem[] = (r.announcements ?? [])
    .filter((a) => !known.has(a.source))
    .map((a, i) => ({
      type: "announcement",
      id: `${slug}-rann-${i}`,
      date: a.date,
      title: a.title,
      body: a.detail || undefined,
      source: a.channel,
      sourceUrl: a.source,
      auto: true,
      verification: aggregated(host(a.source)),
    }));
  // Drop source links the link check found broken; the item itself stays.
  return [
    ...unlocks,
    ...events,
    ...milestones,
    ...alerts,
    ...announcements,
  ].map((x) => (isBroken(x.sourceUrl) ? { ...x, sourceUrl: undefined } : x));
}

function notesFor(slug: string): HappeningNotes | undefined {
  const r = research.projects[slug];
  if (!r) return undefined;
  return {
    unlocks: r.unlockNote || undefined,
    events: r.eventsNote || undefined,
    roadmap: r.roadmapNote || undefined,
    alerts:
      r.alerts.length === 0
        ? "No warning signs found in the last 90 days."
        : undefined,
    researchedAt: r.researchedAt,
  };
}

/**
 * Pulse Reports from the Special Squad (the DeFiance team), written from each
 * project's collected data. Disclosed on /terms and /about.
 */
interface RawReport {
  author: number;
  date: string;
  score: number;
  title: string;
  body: string;
  choice?: boolean;
  community?: boolean;
}
const pulseData = rawPulse as unknown as {
  projects: Record<string, RawReport[]>;
};

function reportsFor(slug: string): ReportItem[] {
  return (pulseData.projects[slug] ?? []).map((r, i) => ({
    type: "report",
    id: `${slug}-pulse-${i}`,
    date: r.date,
    title: r.title,
    body: r.body,
    source: "community",
    score: r.score,
    author: {
      handle: `DeFiant #${r.author}`,
      tier: 3,
      reputation: 0,
      team: true,
    },
    holdsToken: false,
    choice: r.choice ?? false,
    community: r.community ?? false,
  }));
}

function pulseFor(reports: ReportItem[]): PulseSummary | undefined {
  if (!reports.length) return undefined;
  const distribution: PulseSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const r of reports)
    distribution[
      r.score >= 8
        ? 0
        : r.score >= 6
          ? 1
          : r.score >= 4
            ? 2
            : r.score >= 2
              ? 3
              : 4
    ]++;
  const score =
    Math.round(
      (reports.reduce((a, r) => a + r.score, 0) / reports.length) * 10,
    ) / 10;
  return {
    score,
    reviews: reports.length,
    distribution,
    holderShare: reports.filter((r) => r.holdsToken).length / reports.length,
  };
}

export const sentimentMeta = {
  collectedAt: sentimentSnapshot.collectedAt,
  unreachable: sentimentSnapshot.unreachable,
};

export const marketSnapshot = {
  fetchedAt: snapshot.fetchedAt,
  sources: snapshot.sources,
};

/** Stable, pleasant gradient from a name, for projects without a logo. */
function gradient(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return [`hsl(${h} 70% 55%)`, `hsl(${(h + 50) % 360} 70% 35%)`];
}

/** CoinGecko sometimes lists a referral link as the website. Show the plain address instead. */
function cleanLink(u: string): string {
  try {
    const url = new URL(u);
    if (/affiliate|referral/i.test(url.pathname)) return `${url.origin}/`;
    if (
      [...url.searchParams.keys()].some((k) =>
        /^(ref|referral|aff|affiliate|utm_\w+)$/i.test(k),
      )
    )
      url.search = "";
    return url.toString();
  } catch {
    return u;
  }
}

const unverified = (source: string): Verification => ({
  status: "pending",
  confirmations: 0,
  required: 5,
  source,
});

/** The only official links a project page shows, besides block explorers. */
const SHOWN_ACCOUNTS = new Set<AccountKind>([
  "website",
  "x",
  "telegram",
  "discord",
  "youtube",
  "reddit",
]);

const profiles = rawProfiles as unknown as {
  projects: Record<string, ProjectProfile & { sources?: string[] }>;
};

/** The researched profile, without the pages it came from (those stay in the data). */
function profileFor(slug: string): ProjectProfile | undefined {
  const p = profiles.projects[slug];
  if (!p) return undefined;
  const shown: ProjectProfile & { sources?: string[] } = { ...p };
  delete shown.sources;
  return shown;
}

/** Automated validation pass (scripts/validate-data.mjs): which independent sources agree with each item. */
type Checked = string[] | { sources: string[]; squad: number[] };
const validation = rawValidation as unknown as {
  checkedAt: string;
  contracts: Record<string, Checked>;
  accounts: Record<string, Checked>;
};
export const validationMeta = {
  checkedAt: validation.checkedAt,
  contracts: Object.keys(validation.contracts).length,
  accounts: Object.keys(validation.accounts).length,
};
/** Squad cross-checks across every validated item. */
export const squadChecks = [
  ...Object.values(validation.contracts),
  ...Object.values(validation.accounts),
].reduce((n, c) => n + (Array.isArray(c) ? 0 : c.squad.length), 0);
const validated = (c: Checked | undefined, fallback: string): Verification => {
  if (!c) return unverified(fallback);
  const sources = Array.isArray(c) ? c : c.sources;
  const squad = Array.isArray(c) ? 0 : c.squad.length;
  return {
    status: "verified",
    confirmations: sources.length,
    required: 2,
    verifiedAt: validation.checkedAt,
    source: sources.join(", "),
    squad,
  };
};
/** Collected and kept up to date by DeFiance from a named source. Members don't validate these. */
const aggregated = (source: string): Verification => ({
  status: "aggregated",
  confirmations: 0,
  required: 0,
  source,
});

function category(p: RawProject) {
  if (p.cohort === "early")
    return `New token · ${p.dex?.network ? p.dex.network[0].toUpperCase() + p.dex.network.slice(1) : "DEX"}`;
  const c = p.categories.find(
    (x) =>
      !/Proof of|Layer 1 \(L1\)|Smart Contract Platform|FTX Holdings|Alleged SEC/.test(
        x,
      ),
  );
  return c ?? p.categories[0] ?? "Crypto";
}

function toProject(p: RawProject): Project {
  const source = p.cohort === "early" ? "GeckoTerminal" : "CoinGecko";
  const reports = reportsFor(p.slug);
  const seenKinds = new Set<string>();
  return {
    slug: p.slug,
    name: p.name,
    ticker: p.ticker,
    category: category(p),
    description: p.description,
    logoGradient: gradient(p.name),
    image: p.image,
    asOf: snapshot.fetchedAt,
    listing: {
      status: "listed",
      listedBy: { handle: "DeFiance team", tier: 3, reputation: 0 },
      listedAt:
        (listedAt.projects as Record<string, string>)[p.slug] ??
        snapshot.fetchedAt,
      validators: 0,
    },
    contracts: p.contracts.map((c) => ({
      chain: c.chain,
      address: c.address,
      label: "Token",
      verification: validated(
        validation.contracts[`${p.slug}|${c.chain}|${c.address}`],
        source,
      ),
    })),
    accounts: working(p.accounts)
      .filter((a) => SHOWN_ACCOUNTS.has(a.kind))
      .filter((a) =>
        seenKinds.has(a.kind) ? false : (seenKinds.add(a.kind), true),
      )
      .map((a) => ({
        ...a,
        url: cleanLink(a.url),
        verification: validated(
          validation.accounts[`${p.slug}|${a.kind}`],
          source,
        ),
      })),
    market: p.market,
    prices: [...p.prices].sort((a, b) => Date.parse(a.t) - Date.parse(b.t)),
    feed: [
      ...feedFor(p.slug),
      ...researchFeed(p.slug),
      ...dedupeAlerts(watchFeed(p.slug), researchFeed(p.slug)),
      ...reports,
    ],
    pulse: pulseFor(reports),
    notes: notesFor(p.slug),
    profile: profileFor(p.slug),
    topics: topicsFor(p.slug),
    chain: chainFor(p.slug),
    gathering: !activity.projects[p.slug],
    dextools: activity.projects[p.slug]?.dextools ?? null,
    cohort: p.cohort,
    rank: p.rank,
    categories: p.categories,
    supply: p.supply,
    ath: p.ath,
    tvl: p.tvl,
    dex: p.dex,
    native: p.contracts.length === 0,
    sentiment: sentimentFor(p.slug),
    source: {
      names:
        p.cohort === "early"
          ? ["GeckoTerminal"]
          : ["CoinGecko", ...(p.tvl ? ["DefiLlama"] : [])],
      fetchedAt: snapshot.fetchedAt,
    },
  };
}

export const realProjects: Project[] = snapshot.projects.map(toProject);

/** When each collector last ran, for the god mode data page. */
export const researchMeta = {
  collectedAt: (rawResearch as { collectedAt?: string }).collectedAt ?? null,
  researched: Object.entries(research.projects).map(([slug, r]) => ({
    slug,
    at: r.researchedAt,
  })),
};

export interface CommunityAlert {
  /** The source link, which also identifies the alert. */
  id: string;
  slug: string;
  name: string;
  ticker: string;
  image: string | null;
  date: string;
  category: string;
  severity: "low" | "medium" | "high";
  title: string;
  detail: string;
}

/** Every community alert across projects from the last 30 days, worst and newest first. */
export function allCommunityAlerts(): CommunityAlert[] {
  const now = Date.parse(snapshot.fetchedAt);
  const rank = { high: 0, medium: 1, low: 2 };
  const out: CommunityAlert[] = [];
  for (const p of snapshot.projects) {
    const ai = watch.projects[p.slug]?.alerts ?? [];
    const sources = new Set(ai.map((a) => a.source));
    for (const a of [
      ...ai,
      ...(keywordAlerts.projects[p.slug]?.alerts ?? []).filter(
        (x) => !sources.has(x.source),
      ),
    ]) {
      if (now - Date.parse(a.date) > ALERT_DAYS * 86_400_000) continue;
      out.push({
        id: a.source,
        slug: p.slug,
        name: p.name,
        ticker: p.ticker,
        image: p.image ?? null,
        date: a.date,
        category: a.category,
        severity: a.severity,
        // No emoji in the design (tracker posts use siren icons).
        title: a.title.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim(),
        detail: a.detail,
      });
    }
  }
  return out.sort(
    (a, b) =>
      rank[a.severity] - rank[b.severity] || b.date.localeCompare(a.date),
  );
}
