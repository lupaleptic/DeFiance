/**
 * Real market data, collected by scripts/fetch-market-data.mjs.
 *
 * Everything here comes from public market data. Contract addresses and
 * official accounts are marked unverified (0 confirmations, with their
 * source) until DeFiance members confirm them. No reviews, alerts or
 * announcements are invented for real projects: those sections stay empty
 * until members or the collectors fill them.
 */
import raw from "@/data/market-snapshot.json";
import rawSentiment from "@/data/sentiment-snapshot.json";
import type {
  AccountKind,
  AllTimeHigh,
  Cohort,
  DexInfo,
  Project,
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
  market: { price: number; marketCap: number; fdv: number; volume24h: number; change24h: number; change7d: number | null };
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

function sentimentFor(slug: string): SentimentInfo | null {
  const s = sentimentSnapshot.projects[slug];
  return s ? { ...s, unreachable: sentimentSnapshot.unreachable } : null;
}

export const sentimentMeta = { collectedAt: sentimentSnapshot.collectedAt, unreachable: sentimentSnapshot.unreachable };

export const marketSnapshot = { fetchedAt: snapshot.fetchedAt, sources: snapshot.sources };

/** Stable, pleasant gradient from a name, for projects without a logo. */
function gradient(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return [`hsl(${h} 70% 55%)`, `hsl(${(h + 50) % 360} 70% 35%)`];
}

const unverified = (source: string): Verification => ({ status: "pending", confirmations: 0, required: 5, source });

function category(p: RawProject) {
  if (p.cohort === "early") return `New token · ${p.dex?.network ? p.dex.network[0].toUpperCase() + p.dex.network.slice(1) : "DEX"}`;
  const c = p.categories.find((x) => !/Proof of|Layer 1 \(L1\)|Smart Contract Platform|FTX Holdings|Alleged SEC/.test(x));
  return c ?? p.categories[0] ?? "Crypto";
}

function toProject(p: RawProject): Project {
  const source = p.cohort === "early" ? "GeckoTerminal" : "CoinGecko";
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
      listedAt: snapshot.fetchedAt,
      validators: 0,
    },
    contracts: p.contracts.map((c) => ({
      chain: c.chain,
      address: c.address,
      label: "Token",
      verification: unverified(source),
    })),
    accounts: p.accounts
      .filter((a) => (seenKinds.has(a.kind) ? false : (seenKinds.add(a.kind), true)))
      .map((a) => ({ ...a, verification: unverified(source) })),
    market: p.market,
    prices: [...p.prices].sort((a, b) => Date.parse(a.t) - Date.parse(b.t)),
    feed: [],
    topics: [],
    cohort: p.cohort,
    rank: p.rank,
    categories: p.categories,
    supply: p.supply,
    ath: p.ath,
    tvl: p.tvl,
    dex: p.dex,
    native: p.contracts.length === 0,
    sentiment: sentimentFor(p.slug),
    source: { names: p.cohort === "early" ? ["GeckoTerminal"] : ["CoinGecko", ...(p.tvl ? ["DefiLlama"] : [])], fetchedAt: snapshot.fetchedAt },
  };
}

export const realProjects: Project[] = snapshot.projects.map(toProject);
