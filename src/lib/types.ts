/**
 * DeFiance core data model.
 *
 * Everything shown on a project page is either verified by the community
 * or clearly marked as pending. These types mirror what the database will
 * hold later; for now they are filled from mock data.
 */

export type Tier = 1 | 2 | 3;

/** A DeFiance member. Reputation is earned by being right; points by sharing. */
export interface Member {
  handle: string;
  tier: Tier;
  reputation: number;
  /** Belongs to the DeFiance team (Special Squad): shown with the team emblem. */
  team?: boolean;
}

/**
 * Community verification of a single piece of information.
 * DeFiants submit blind; once `confirmations` reaches `required`
 * the item goes live as verified.
 */
export interface Verification {
  /**
   * `aggregated`: collected by DeFiance from a named source (news, research,
   * announcements). Only addresses and accounts go to members for validation.
   */
  status: "verified" | "pending" | "disputed" | "aggregated";
  confirmations: number;
  required: number;
  /** ISO date the item became verified (if it has). */
  verifiedAt?: string;
  /**
   * Who confirmed it. Early on most items are checked by the DeFiance team
   * and are labelled as such; community confirmations take over as it grows.
   */
  by?: "community" | "team";
  /**
   * Where an unverified item was collected from automatically (e.g. "CoinGecko").
   * Collected items start at 0 confirmations; members still have to confirm them.
   */
  source?: string;
  /** Special Squad accounts (DeFiance team, AI assisted) that cross-checked a validated item. */
  squad?: number;
}

/** Chain key, e.g. "ethereum", "solana". Unknown chains fall back to a generic style. */
export type ChainId = string;

export interface ContractAddress {
  chain: ChainId;
  address: string;
  /** What this contract is: the token itself, staking, vesting, etc. */
  label: "Token" | "Staking" | "Vesting" | "Treasury" | "Bridge" | "Router";
  verification: Verification;
}

export type AccountKind =
  | "website"
  | "x"
  | "telegram"
  | "discord"
  | "youtube"
  | "reddit"
  | "github"
  | "docs";

export interface OfficialAccount {
  kind: AccountKind;
  url: string;
  handle: string;
  verification: Verification;
}

export interface ListingInfo {
  status: "listed" | "validating" | "delisting-requested" | "delisted";
  listedBy: Member;
  listedAt: string;
  /** Community members who validated the listing in the time window. */
  validators: number;
  /** End of the community validation window (when status is validating). */
  windowEndsAt?: string;
}

export interface PulseSummary {
  /** 0 – 10, weighted by each author's accuracy record. */
  score: number;
  reviews: number;
  /** Review counts by score band, highest first: 8–10, 6–8, 4–6, 2–4, 0–2. */
  distribution: [number, number, number, number, number];
  /** Share of reviewers who disclosed holding the token (0–1). */
  holderShare: number;
}

export interface SocialPresence {
  asOf: string;
  /** % change in mentions per hour. Sudden spikes = real-time virality. */
  velocityPerHour: number;
  mentions: number;
  intensity: "LOW" | "MEDIUM" | "HIGH";
}

export interface MarketData {
  price: number;
  marketCap: number;
  fdv: number;
  volume24h: number;
  change24h: number;
  change7d?: number | null;
}

/** A single price sample. `t` is an ISO timestamp. */
export interface PricePoint {
  t: string;
  p: number;
}

/* ------------------------------------------------------------------ */
/* Project feed                                                        */
/* ------------------------------------------------------------------ */

export type FeedSource =
  | "community"
  | "project"
  | "telegram"
  | "x"
  | "onchain"
  | "github"
  | "defiance";

interface FeedBase {
  id: string;
  /** ISO date the event happened or is scheduled for. */
  date: string;
  title: string;
  body?: string;
  source: FeedSource;
  sourceUrl?: string;
  /** Who added it to DeFiance. */
  submittedBy?: Member;
  /** Picked up automatically by DeFiance monitoring (official channels, chain data). */
  auto?: boolean;
  verification: Verification;
}

export interface MilestoneItem extends FeedBase {
  type: "milestone";
  status: "delivered" | "missed" | "upcoming" | "in-progress";
  /** Original promised date (ISO). */
  promisedFor: string;
  /** How many times the deadline moved. */
  delays: number;
}

export interface UnlockItem extends FeedBase {
  type: "unlock";
  amount: number;
  percentOfSupply: number;
  recipient: string;
}

export interface EventItem extends FeedBase {
  type: "event";
  kind: "AMA" | "Launch" | "Conference" | "Governance vote";
  where: string;
  /** Where people attend or follow it: the stream, X Space, conference site or vote page. */
  link?: string;
}

export interface AnnouncementItem extends FeedBase {
  type: "announcement";
}

export interface AlertItem extends FeedBase {
  type: "alert";
  severity: "low" | "medium" | "high";
  /** What kind of risk: wallets, exchange, exploit, sentiment, founder, regulatory. */
  category?: string;
}

/**
 * Pulse Reports are not reviewed or verified. Anyone can flag one for abuse;
 * the team removes it and penalises or bans the author when a flag holds up.
 */
export interface ReportItem extends Omit<FeedBase, "verification"> {
  type: "report";
  /** Open abuse flags from members. */
  flags?: number;
  score: number;
  author: Member;
  /** Author disclosed holding the token. */
  holdsToken: boolean;
  /** Picked by the DeFiance team as the report to read first. */
  choice?: boolean;
  /** The Community pick: the most voted report by Rank 2 and 3 DeFiants. Pre-selected by the team until member votes are counted. */
  community?: boolean;
}

export interface ListingEventItem extends FeedBase {
  type: "listing";
}

export type FeedItem =
  | MilestoneItem
  | UnlockItem
  | EventItem
  | AnnouncementItem
  | AlertItem
  | ReportItem
  | ListingEventItem;

export type FeedType = FeedItem["type"];

export interface Topic {
  id: string;
  category: string;
  title: string;
  summary: string;
  listedBy: string;
  date: string;
  /** Engagement on DeFiance; missing for articles collected automatically. */
  views?: number;
  likes?: number;
  shares?: number;
  /** Link to the original article, for collected news. */
  url?: string;
}

/* ------------------------------------------------------------------ */
/* On-chain activity (from chain data, not from people)                */
/* ------------------------------------------------------------------ */

export interface WalletLabel {
  name: string;
  kind: "exchange" | "team" | "treasury" | "vesting" | "whale" | "dex" | "unknown";
}

export interface LargeTransfer {
  id: string;
  date: string;
  from: WalletLabel;
  to: WalletLabel;
  amount: number;
  usd: number;
  txHash: string;
  chain: ChainId;
}

export interface TrackedWallet {
  label: WalletLabel;
  address: string;
  chain: ChainId;
  balance: number;
  change7d: number;
}

export interface OnchainAlert {
  id: string;
  date: string;
  severity: "low" | "medium" | "high";
  title: string;
  detail: string;
  /** Rule that fired, e.g. "Top-20 wallet → exchange". */
  rule: string;
}

export interface OnchainActivity {
  asOf: string;
  /** Net token flow into exchanges over 7 days (positive = into exchanges). */
  exchangeInflow7d: number;
  exchangeOutflow7d: number;
  holders: number;
  holdersChange7d: number;
  /** Share of supply held by the 10 largest non-contract wallets (0–1). */
  top10Share: number;
  liquidityUsd: number;
  liquidityChange7d: number;
  alerts: OnchainAlert[];
  transfers: LargeTransfer[];
  wallets: TrackedWallet[];
}

/**
 * On-chain section as shown on the page. Built from the demo's OnchainActivity
 * or from the activity collector, where some numbers may be unknown (null).
 */
export interface OnchainView {
  asOf: string;
  /** "exchange": deposits to / withdrawals from labelled exchange wallets. "dex": tokens sold into / bought from DEX pools. */
  flow: { kind: "exchange" | "dex"; inflow: number; outflow: number; days?: number | null; hours?: number | null } | null;
  holders: number | null;
  holdersChange7d: number | null;
  top10Share: number | null;
  top10Basis: string | null;
  liquidityUsd: number | null;
  liquidityChange7d: number | null;
  alerts: OnchainAlert[];
  transfers: LargeTransfer[];
  transferKind: "transfers" | "trades" | null;
  /** Minimum USD value of a transfer or trade to be listed. */
  threshold: number | null;
  wallets: (TrackedWallet & { since?: string | null })[];
  sources: string[];
  /** Why wallet-level data is missing, when it is. */
  note?: string | null;
}

/* ------------------------------------------------------------------ */
/* Market data collected automatically                                 */
/* ------------------------------------------------------------------ */

export type Cohort = "top" | "mid" | "early";

export interface SupplyInfo {
  circulating: number | null;
  total: number | null;
  max: number | null;
}

export interface AllTimeHigh {
  price: number | null;
  date: string | null;
  /** % below the all-time high (negative). */
  changePct: number | null;
}

export interface TvlInfo {
  usd: number;
  change7d: number | null;
  chains: string[];
}

/** DEX trading data for young tokens that trade mainly on-chain. */
export interface DexInfo {
  network: ChainId;
  pool: string;
  dex: string | null;
  liquidityUsd: number;
  createdAt: string;
  buys24h: number;
  sells24h: number;
  holders: number | null;
  /** Share of supply held by the 10 largest wallets (0–1). */
  top10Share: number | null;
  /** GeckoTerminal trust score, 0–100. */
  gtScore: number | null;
  url: string;
}

/** One input to the DeFiance Sentiment score, 0–100. */
export interface SentimentPart {
  id: "votes" | "reactions" | "text" | "news" | "tags" | "activity";
  label: string;
  value: number;
  weight: number;
  /** Number of votes, reactions or comments behind the value, when known. */
  sample: number | null;
}

/** A short excerpt of a public comment, linked to the original. */
export interface SentimentQuote {
  text: string;
  url: string;
  reason: string | null;
  platform?: CommentPlatform;
}

export type CommentPlatform = "telegram" | "reddit" | "stocktwits" | "bluesky" | "news";

/** Rated items from one kind of source (comments or news headlines). */
export interface RatedText {
  platforms: Partial<Record<CommentPlatform, number>>;
  /** "claude": each item read and rated by Claude Haiku; "wordlist": keyword rating. */
  method: "claude" | "wordlist";
  comments: number;
  positive: number;
  negative: number;
  neutral: number;
  examples: { good: SentimentQuote[]; bad: SentimentQuote[] };
}

/** Sentiment computed by DeFiance from public sources. Not community-verified. */
export interface SentimentInfo {
  /** 0–100, or null when fewer than two sources had enough data. */
  score: number | null;
  confidence: "high" | "low" | "insufficient";
  parts: SentimentPart[];
  sources: {
    coingecko: { bullishPct: number | null; watchlist: number | null } | null;
    telegram: {
      kind: "channel" | "group";
      members: number | null;
      online: number | null;
      posts: number;
      avgViews: number | null;
      reactionsPositive: number;
      reactionsNegative: number;
    } | null;
    discord: { members: number; online: number | null } | null;
    /** Self-tagged posts on StockTwits. */
    stocktwits?: { messages: number; bullish: number; bearish: number } | null;
    /** Public comments from every platform, each rated good / bad / neutral. */
    comments?: RatedText | null;
    /** Google News headlines from the last 5 days, rated the same way. */
    news?: RatedText | null;
  };
  collectedAt: string;
  /** Score from the previous collection day, to show the trend. */
  previousScore?: number | null;
  /** Sources that could not be reached during this run. */
  unreachable: string[];
}

/** Why a What's happening tile has no items, from research. */
export interface HappeningNotes {
  unlocks?: string;
  events?: string;
  roadmap?: string;
  alerts?: string;
  researchedAt?: string;
}

export interface DataSource {
  names: string[];
  fetchedAt: string;
}

/** Researched profile of a project (scripts/research-profiles.mjs). */
export interface ProjectProfile {
  researchedAt: string;
  tagline: string;
  bio: string;
  launched: string;
  team: { anonymous: boolean; summary: string; people: { name: string; role: string; x?: string | null }[] };
  organization: string;
  tokenUse: string[];
  supply: { summary: string; distribution: { group: string; percent: number }[]; concentration: string };
  audits: { firm: string; date: string }[];
  roadmap: { period: string; goal: string; status: "planned" | "in-progress" | "delivered" }[];
  risks: string[];
}

export interface Project {
  slug: string;
  name: string;
  ticker: string;
  category: string;
  description: string;
  /** Gradient used for the placeholder logo when no logo image exists. */
  logoGradient: [string, string];
  /** Logo image URL (collected from CoinGecko / GeckoTerminal). */
  image?: string | null;
  /** Reference "now" for this snapshot of data. */
  asOf: string;
  listing: ListingInfo;
  contracts: ContractAddress[];
  accounts: OfficialAccount[];
  /** Missing until the first Pulse Report is published. */
  pulse?: PulseSummary;
  /** Missing until social monitoring covers the project. */
  social?: SocialPresence;
  market: MarketData;
  prices: PricePoint[];
  feed: FeedItem[];
  /** Missing until on-chain monitors cover the project. */
  onchain?: OnchainActivity;
  /** Collected on-chain data for real projects. */
  chain?: OnchainView | null;
  /** Listed, but the daily collectors haven't gathered its data yet. */
  gathering?: boolean;
  /** Researched context for sections that are legitimately empty (e.g. "fully unlocked"). */
  profile?: ProjectProfile;
  notes?: HappeningNotes;
  /** DEXTools chart for the main pool (small projects and new tokens). */
  dextools?: string | null;
  topics: Topic[];

  /* Real-data fields */
  cohort?: Cohort;
  rank?: number | null;
  categories?: string[];
  supply?: SupplyInfo | null;
  ath?: AllTimeHigh | null;
  tvl?: TvlInfo | null;
  dex?: DexInfo | null;
  /** Native coin of its own chain: it has no token contract. */
  native?: boolean;
  sentiment?: SentimentInfo | null;
  source?: DataSource;
  /** A fictional, fully populated example used to show the design. */
  demo?: boolean;
}
