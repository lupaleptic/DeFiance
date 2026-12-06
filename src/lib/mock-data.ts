/**
 * Mock data for development. Projects, people and addresses here are
 * fictional. Replace `getProject` / `getProjects` in ./projects.ts with
 * database queries when the backend exists.
 */
import type { ChainId, ContractAddress, ListingInfo, Member, OnchainActivity, PricePoint, Project } from "./types";

/* Deterministic pseudo-random so server and client render the same. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function fakeHex(seed: number, length = 40) {
  const r = rng(seed);
  let out = "0x";
  for (let i = 0; i < length; i++) out += "0123456789abcdef"[Math.floor(r() * 16)];
  return out;
}

function fakeBase58(seed: number, length = 44) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[Math.floor(r() * alphabet.length)];
  return out;
}

/**
 * One year of daily prices, then the last 7 days hourly.
 * `drift` shapes the overall trend; the last week bends by `recentDrift`.
 */
function priceSeries(
  seed: number,
  asOf: string,
  end: number,
  drift: number,
  recentDrift: number,
): PricePoint[] {
  const r = rng(seed);
  const endMs = Date.parse(asOf);
  const day = 86_400_000;
  const hour = 3_600_000;

  const hourly: PricePoint[] = [];
  let p = end;
  for (let i = 0; i < 7 * 24; i++) {
    hourly.push({ t: new Date(endMs - i * hour).toISOString(), p });
    p = p / (1 + recentDrift / (7 * 24) + (r() - 0.5) * 0.012);
  }
  const daily: PricePoint[] = [];
  for (let i = 7; i < 365; i++) {
    daily.push({ t: new Date(endMs - i * day).toISOString(), p });
    p = p / (1 + drift / 365 + (r() - 0.5) * 0.05);
  }
  return [...daily.reverse(), ...hourly.reverse()];
}

const members: Record<string, Member> = {
  // Demo members. DeFiants are shown by number only, never by name.
  defiant01: { handle: "DeFiant #7", tier: 3, reputation: 2840 },
  ledgerowl: { handle: "DeFiant #12", tier: 3, reputation: 2215 },
  nodewatch: { handle: "DeFiant #23", tier: 2, reputation: 1190 },
  mara: { handle: "DeFiant #48", tier: 2, reputation: 960 },
  quietfox: { handle: "DeFiant #61", tier: 1, reputation: 310 },
  sora: { handle: "DeFiant #88", tier: 1, reputation: 245 },
};

const v = (confirmations: number, required = 5, verifiedAt?: string) => ({
  status: confirmations >= required ? ("verified" as const) : ("pending" as const),
  confirmations,
  required,
  verifiedAt: confirmations >= required ? verifiedAt : undefined,
});

/** Checked by the DeFiance team (labelled as such on the page). */
const team = (verifiedAt: string) => ({
  status: "verified" as const,
  confirmations: 1,
  required: 1,
  verifiedAt,
  by: "team" as const,
});

const AURORA_AS_OF = "2026-12-05T18:00:00.000Z";
const HELIX_AS_OF = "2026-12-05T18:00:00.000Z";


const auroraOnchain: OnchainActivity = {
  asOf: AURORA_AS_OF,
  exchangeInflow7d: 9_800_000,
  exchangeOutflow7d: 5_600_000,
  holders: 48_212,
  holdersChange7d: -1.4,
  top10Share: 0.41,
  liquidityUsd: 18_400_000,
  liquidityChange7d: -6.2,
  alerts: [
    {
      id: "oc-1",
      date: "2026-12-04T21:12:00.000Z",
      severity: "medium",
      title: "Top-20 holder sent 4.2M AUR to Binance",
      detail: "0.42% of supply moved to an exchange deposit address. Wallet has held since launch.",
      rule: "Top-20 wallet → exchange",
    },
    {
      id: "oc-2",
      date: "2026-12-03T02:40:00.000Z",
      severity: "low",
      title: "Liquidity down 6% on the main AUR/ETH pool",
      detail: "Two LP positions withdrawn, $1.1M in total. Pool depth still healthy.",
      rule: "DEX liquidity −5% in 24h",
    },
    {
      id: "oc-3",
      date: "2026-11-29T15:05:00.000Z",
      severity: "low",
      title: "Treasury multisig signer replaced",
      detail: "One of seven signers rotated. Threshold unchanged at 4-of-7.",
      rule: "Admin / owner change",
    },
  ],
  transfers: [
    { id: "tx1", date: "2026-12-04T21:12:00.000Z", from: { name: "Whale 0x7a3…", kind: "whale" }, to: { name: "Binance", kind: "exchange" }, amount: 4_200_000, usd: 9_170_000, txHash: fakeHex(901, 64), chain: "ethereum" },
    { id: "tx2", date: "2026-12-04T09:31:00.000Z", from: { name: "Team vesting", kind: "vesting" }, to: { name: "Team wallet 2", kind: "team" }, amount: 1_540_000, usd: 3_360_000, txHash: fakeHex(902, 64), chain: "ethereum" },
    { id: "tx3", date: "2026-12-03T17:48:00.000Z", from: { name: "OKX", kind: "exchange" }, to: { name: "Unknown 0x19c…", kind: "unknown" }, amount: 2_100_000, usd: 4_590_000, txHash: fakeHex(903, 64), chain: "ethereum" },
    { id: "tx4", date: "2026-12-03T02:40:00.000Z", from: { name: "AUR/ETH pool", kind: "dex" }, to: { name: "LP 0x5e1…", kind: "unknown" }, amount: 505_000, usd: 1_100_000, txHash: fakeHex(904, 64), chain: "ethereum" },
    { id: "tx5", date: "2026-12-02T12:15:00.000Z", from: { name: "Treasury", kind: "treasury" }, to: { name: "Coinbase", kind: "exchange" }, amount: 800_000, usd: 1_750_000, txHash: fakeHex(905, 64), chain: "arbitrum" },
  ],
  wallets: [
    { label: { name: "Treasury multisig", kind: "treasury" }, address: fakeHex(105), chain: "ethereum", balance: 128_400_000, change7d: -0.6 },
    { label: { name: "Team vesting", kind: "vesting" }, address: fakeHex(104), chain: "ethereum", balance: 201_000_000, change7d: -0.8 },
    { label: { name: "Team wallet 2", kind: "team" }, address: fakeHex(906), chain: "ethereum", balance: 3_920_000, change7d: 64.7 },
  ],
};

const helixOnchain: OnchainActivity = {
  asOf: HELIX_AS_OF,
  exchangeInflow7d: 1_200_000,
  exchangeOutflow7d: 3_900_000,
  holders: 9_870,
  holdersChange7d: 8.9,
  top10Share: 0.58,
  liquidityUsd: 6_100_000,
  liquidityChange7d: 14.3,
  alerts: [],
  transfers: [
    { id: "htx1", date: "2026-12-05T11:02:00.000Z", from: { name: "Bybit", kind: "exchange" }, to: { name: "Unknown 7Hq…", kind: "unknown" }, amount: 2_400_000, usd: 990_000, txHash: fakeBase58(911, 88), chain: "solana" },
  ],
  wallets: [],
};

export const projects: Project[] = [
  {
    slug: "aurora-finance",
    name: "Aurora Finance",
    ticker: "AUR",
    category: "DeFi · Lending",
    description:
      "Aurora Finance is a cross-chain lending market. Users supply assets to earn yield and borrow against collateral, with isolated pools for long-tail tokens. Governance is handled by AUR holders through on-chain votes; the protocol treasury is controlled by a 4-of-7 multisig.",
    logoGradient: ["#ff5f6d", "#7b5cff"],
    asOf: AURORA_AS_OF,
    listing: {
      status: "listed",
      listedBy: members.defiant01,
      listedAt: "2026-02-12T10:00:00.000Z",
      validators: 41,
    },
    contracts: [
      {
        chain: "ethereum",
        label: "Token",
        address: fakeHex(101),
        verification: v(38, 5, "2026-02-12T14:20:00.000Z"),
      },
      {
        chain: "arbitrum",
        label: "Token",
        address: fakeHex(102),
        verification: v(23, 5, "2026-02-13T09:10:00.000Z"),
      },
      {
        chain: "base",
        label: "Token",
        address: fakeHex(103),
        verification: v(3, 5),
      },
      {
        chain: "ethereum",
        label: "Vesting",
        address: fakeHex(104),
        verification: v(11, 5, "2026-03-02T11:00:00.000Z"),
      },
      {
        chain: "ethereum",
        label: "Treasury",
        address: fakeHex(105),
        verification: v(9, 5, "2026-03-02T11:40:00.000Z"),
      },
    ],
    accounts: [
      { kind: "website", url: "https://example.com/aurora", handle: "aurora.finance", verification: v(44, 5, "2026-02-12T12:00:00.000Z") },
      { kind: "x", url: "https://x.com/", handle: "@aurorafi", verification: v(39, 5, "2026-02-12T12:00:00.000Z") },
      { kind: "telegram", url: "https://t.me/", handle: "t.me/aurorafi", verification: v(31, 5, "2026-02-12T12:00:00.000Z") },
      { kind: "discord", url: "https://discord.com/", handle: "discord.gg/aurora", verification: v(27, 5, "2026-02-12T12:00:00.000Z") },
      { kind: "youtube", url: "https://youtube.com/", handle: "Aurora Finance", verification: v(12, 5, "2026-02-14T12:00:00.000Z") },
      { kind: "github", url: "https://github.com/", handle: "aurora-fi", verification: v(2, 5) },
    ],
    pulse: { score: 7.4, reviews: 57, distribution: [21, 24, 8, 3, 1], holderShare: 0.38 },
    social: { asOf: AURORA_AS_OF, velocityPerHour: -4, mentions: 103_674, intensity: "HIGH" },
    market: {
      price: 2.184,
      marketCap: 412_000_000,
      fdv: 1_090_000_000,
      volume24h: 77_670_000,
      change24h: -2.1,
    },
    prices: priceSeries(7, AURORA_AS_OF, 2.184, 0.6, -0.11),
    feed: [
      {
        id: "a-unlock-jan",
        type: "unlock",
        date: "2026-12-18T00:00:00.000Z",
        title: "Team & advisor unlock",
        body: "Monthly linear unlock from the team vesting contract.",
        amount: 18_500_000,
        percentOfSupply: 1.85,
        recipient: "Team & advisors",
        source: "onchain",
        verification: v(14, 5, "2026-11-20T00:00:00.000Z"),
        submittedBy: members.nodewatch,
      },
      {
        id: "a-unlock-feb",
        type: "unlock",
        date: "2027-01-18T00:00:00.000Z",
        title: "Team & advisor unlock",
        amount: 18_500_000,
        percentOfSupply: 1.85,
        recipient: "Team & advisors",
        source: "onchain",
        verification: v(14, 5, "2026-11-20T00:00:00.000Z"),
        submittedBy: members.nodewatch,
      },
      {
        id: "a-unlock-inv",
        type: "unlock",
        date: "2027-02-01T00:00:00.000Z",
        title: "Seed investor cliff",
        body: "One-year cliff for seed investors ends. The largest single unlock on the schedule.",
        amount: 62_000_000,
        percentOfSupply: 6.2,
        recipient: "Seed investors",
        source: "community",
        sourceUrl: "https://example.com/aurora",
        verification: v(9, 5, "2026-11-22T00:00:00.000Z"),
        submittedBy: members.mara,
      },
      {
        id: "a-unlock-eco",
        type: "unlock",
        date: "2027-02-18T00:00:00.000Z",
        title: "Ecosystem fund release",
        amount: 25_000_000,
        percentOfSupply: 2.5,
        recipient: "Ecosystem fund",
        source: "onchain",
        verification: v(4, 5),
      },
      {
        id: "a-vote",
        auto: true,
        type: "event",
        kind: "Governance vote",
        date: "2026-12-14T00:00:00.000Z",
        title: "AIP-31: raise reserve factor to 15%",
        where: "On-chain governance",
        source: "project",
        verification: team("2026-12-05T09:00:00.000Z"),
      },
      {
        id: "a-ann-v3",
        auto: true,
        type: "announcement",
        date: "2026-11-24T10:00:00.000Z",
        title: "v3 moves to end of January.",
        body: "The team cites a third audit round for the new risk engine.",
        source: "x",
        sourceUrl: "https://x.com/",
        verification: team("2026-11-24T11:00:00.000Z"),
      },
      {
        id: "a-ann-buyback",
        auto: true,
        type: "announcement",
        date: "2026-11-08T10:00:00.000Z",
        title: "Treasury buyback programme",
        body: "will use up to 2% of protocol revenue each month to buy back AUR.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: team("2026-11-08T11:00:00.000Z"),
      },
      {
        id: "a-report-sora",
        type: "report",
        date: "2026-11-30T09:00:00.000Z",
        title: "Unlock overhang is the real risk",
        body: "Over 10% of supply unlocks in the next three months, including the seed cliff. Fundamentals are fine; the chart may not be.",
        score: 5.9,
        author: members.ledgerowl,
        holdsToken: false,
        source: "community",
      },
      {
        id: "a-ama-dec",
        auto: true,
        type: "event",
        kind: "AMA",
        date: "2026-12-09T16:00:00.000Z",
        title: "Community AMA with the core team",
        body: "Topics: v3 risk engine, Base deployment, Q1 roadmap.",
        where: "Telegram voice chat",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: team("2026-12-04T10:00:00.000Z"),
        submittedBy: members.quietfox,
      },
      {
        id: "a-ms-v3",
        type: "milestone",
        date: "2027-01-31T00:00:00.000Z",
        promisedFor: "2026-09-30T00:00:00.000Z",
        delays: 2,
        status: "in-progress",
        title: "Aurora v3: isolated risk engine",
        body: "Originally promised for Q3 2026. Moved twice; current target end of January.",
        source: "community",
        verification: v(19, 5, "2026-11-02T00:00:00.000Z"),
        submittedBy: members.mara,
      },
      {
        id: "a-alert-phish",
        type: "alert",
        severity: "high",
        date: "2026-12-03T08:30:00.000Z",
        title: "Phishing site copying the Aurora app",
        body: "A look-alike domain is asking users to connect wallets and sign approvals. Only use the website listed above.",
        source: "community",
        verification: v(7, 5, "2026-12-03T12:00:00.000Z"),
        submittedBy: members.sora,
      },
      {
        id: "a-alert-discord",
        type: "alert",
        severity: "low",
        date: "2026-12-02T18:00:00.000Z",
        title: "Discord support unanswered for 9 days",
        body: "Several members report support tickets going unanswered since late November.",
        source: "community",
        verification: v(2, 5),
        submittedBy: members.quietfox,
      },
      {
        id: "a-report-mara",
        type: "report",
        date: "2026-12-03T09:00:00.000Z",
        title: "Solid core, slipping roadmap",
        body: "Lending markets are healthy and audited, but v3 has slipped twice and the Base deployment is still unverified. Watch the December unlock.",
        score: 6.8,
        author: members.mara,
        holdsToken: false,
        source: "community",
      },
      {
        id: "a-ann-1",
        auto: true,
        type: "announcement",
        date: "2026-12-05T09:00:00.000Z",
        title: "Community AMA confirmed.",
        body: "The core team will take questions on December 9 in the Telegram voice chat, starting 16:00 UTC.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: team("2026-12-05T09:00:00.000Z"),
      },
      {
        id: "a-ann-2",
        auto: true,
        type: "announcement",
        date: "2026-12-04T15:00:00.000Z",
        title: "Base incentives announced.",
        body: "2M AUR will be paid to Base lenders and borrowers over the next eight weeks.",
        source: "x",
        sourceUrl: "https://x.com/",
        verification: team("2026-12-04T15:00:00.000Z"),
      },
      {
        id: "a-ann-3",
        auto: true,
        type: "announcement",
        date: "2026-11-27T12:00:00.000Z",
        title: "A third audit firm",
        body: "has been engaged to review the v3 risk engine before launch.",
        source: "x",
        sourceUrl: "https://x.com/",
        verification: team("2026-11-27T12:00:00.000Z"),
      },
      {
        id: "a-ann-4",
        auto: true,
        type: "announcement",
        date: "2026-11-18T10:00:00.000Z",
        title: "November revenue report",
        body: "is out: protocol revenue rose 12% month on month, mostly from the Arbitrum markets.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: team("2026-11-18T10:00:00.000Z"),
      },
      {
        id: "a-ann-5",
        auto: true,
        type: "announcement",
        date: "2026-11-02T10:00:00.000Z",
        title: "New risk parameters",
        body: "were set for the wstETH market, lowering the loan-to-value limit from 80% to 75%.",
        source: "x",
        sourceUrl: "https://x.com/",
        verification: team("2026-11-02T10:00:00.000Z"),
      },
      {
        id: "a-ann-base",
        auto: true,
        type: "announcement",
        date: "2026-12-01T13:00:00.000Z",
        title: "Aurora is live on Base.",
        body: "The new contract address is awaiting community verification.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: team("2026-12-01T14:00:00.000Z"),
      },
      {
        id: "a-ms-audit",
        type: "milestone",
        date: "2026-10-14T00:00:00.000Z",
        promisedFor: "2026-10-15T00:00:00.000Z",
        delays: 0,
        status: "delivered",
        title: "Second independent audit published",
        body: "Audit report published on the official docs site.",
        source: "community",
        sourceUrl: "https://example.com/aurora",
        verification: v(22, 5, "2026-10-15T00:00:00.000Z"),
        submittedBy: members.sora,
      },
      {
        id: "a-report-nw",
        type: "report",
        date: "2026-09-21T09:00:00.000Z",
        title: "Treasury is healthy, governance is thin",
        body: "Two wallets control most governance votes. Not a red flag yet, but it means the multisig makes the real decisions.",
        score: 7.2,
        author: members.nodewatch,
        holdsToken: true,
        source: "community",
      },
      {
        id: "a-ms-mobile",
        type: "milestone",
        date: "2026-06-30T00:00:00.000Z",
        promisedFor: "2026-06-30T00:00:00.000Z",
        delays: 0,
        status: "missed",
        title: "Mobile app",
        body: "Promised for end of Q2 2026. No release and no update from the team since.",
        source: "community",
        verification: v(17, 5, "2026-07-02T00:00:00.000Z"),
        submittedBy: members.quietfox,
      },
      {
        id: "a-listing",
        type: "listing",
        date: "2026-02-12T10:00:00.000Z",
        title: "Listed on DeFiance",
        body: "Listed by DeFiant #7. Validated by 41 community members within the 72-hour window.",
        source: "defiance",
        verification: v(41, 5, "2026-02-15T10:00:00.000Z"),
      },
    ],
    onchain: auroraOnchain,
    topics: [
      {
        id: "t1",
        category: "DeFi",
        title: "Are cross-chain lending markets worth the bridge risk?",
        summary: "The community weighs the yield premium of multi-chain lending against the history of bridge exploits.",
        listedBy: "DeFiant #7",
        date: "2026-12-02T00:00:00.000Z",
        views: 2698,
        likes: 45,
        shares: 20,
      },
      {
        id: "t2",
        category: "Tokenomics",
        title: "December unlocks: who is selling?",
        summary: "Nine listed projects unlock more than 1% of supply this month. What the on-chain data says so far.",
        listedBy: "DeFiant #12",
        date: "2026-12-04T00:00:00.000Z",
        views: 4102,
        likes: 88,
        shares: 37,
      },
      {
        id: "t3",
        category: "Governance",
        title: "When does a multisig become a single point of failure?",
        summary: "A look at signer overlap across the top lending protocols on DeFiance.",
        listedBy: "DeFiant #23",
        date: "2026-11-19T00:00:00.000Z",
        views: 1534,
        likes: 31,
        shares: 12,
      },
    ],
  },
  {
    slug: "helix-protocol",
    name: "Helix Protocol",
    ticker: "HLX",
    category: "DeFi · DEX",
    description:
      "Helix is a concentrated-liquidity exchange on Solana and Ethereum with an intent-based router. Liquidity providers earn fees plus HLX emissions that decline every epoch.",
    logoGradient: ["#00d2ff", "#3aff9b"],
    asOf: HELIX_AS_OF,
    listing: {
      status: "validating",
      listedBy: members.ledgerowl,
      listedAt: "2026-12-04T12:00:00.000Z",
      validators: 17,
      windowEndsAt: "2026-12-07T12:00:00.000Z",
    },
    contracts: [
      {
        chain: "solana",
        label: "Token",
        address: fakeBase58(201),
        verification: v(7, 5, "2026-12-04T20:00:00.000Z"),
      },
      {
        chain: "ethereum",
        label: "Token",
        address: fakeHex(202),
        verification: v(4, 5),
      },
      {
        chain: "ethereum",
        label: "Router",
        address: fakeHex(203),
        verification: v(1, 5),
      },
    ],
    accounts: [
      { kind: "website", url: "https://example.com/helix", handle: "helix.trade", verification: v(9, 5, "2026-12-04T18:00:00.000Z") },
      { kind: "x", url: "https://x.com/", handle: "@helixprotocol", verification: v(8, 5, "2026-12-04T18:00:00.000Z") },
      { kind: "telegram", url: "https://t.me/", handle: "t.me/helixtrade", verification: v(4, 5) },
      { kind: "docs", url: "https://example.com/helix/docs", handle: "docs.helix.trade", verification: v(6, 5, "2026-12-05T08:00:00.000Z") },
    ],
    pulse: { score: 8.1, reviews: 12, distribution: [7, 4, 1, 0, 0], holderShare: 0.5 },
    social: { asOf: HELIX_AS_OF, velocityPerHour: 12, mentions: 18_220, intensity: "MEDIUM" },
    market: {
      price: 0.4127,
      marketCap: 96_300_000,
      fdv: 412_700_000,
      volume24h: 14_900_000,
      change24h: 6.4,
    },
    prices: priceSeries(42, HELIX_AS_OF, 0.4127, 1.4, 0.18),
    feed: [
      {
        id: "h-vote",
        auto: true,
        type: "event",
        kind: "Governance vote",
        date: "2026-12-11T00:00:00.000Z",
        title: "HIP-14: cut emissions by 20%",
        where: "On-chain governance",
        source: "project",
        verification: team("2026-12-05T09:00:00.000Z"),
      },
      {
        id: "h-ms-eth",
        type: "milestone",
        date: "2026-11-20T00:00:00.000Z",
        promisedFor: "2026-11-30T00:00:00.000Z",
        delays: 0,
        status: "delivered",
        title: "Ethereum deployment",
        body: "Shipped ten days ahead of the promised date.",
        source: "community",
        verification: v(6, 5, "2026-11-21T00:00:00.000Z"),
      },
      {
        id: "h-listing",
        type: "listing",
        date: "2026-12-04T12:00:00.000Z",
        title: "Listing proposed",
        body: "Proposed by ledger_owl. Community validation window closes in 72 hours.",
        source: "defiance",
        verification: v(17, 25),
      },
    ],
    onchain: helixOnchain,
    topics: [],
  },
];

/* ------------------------------------------------------------------ */
/* Smaller sample projects for the home page                          */
/* ------------------------------------------------------------------ */


interface Quick {
  slug: string;
  name: string;
  ticker: string;
  category: string;
  description: string;
  gradient: [string, string];
  seed: number;
  price: number;
  marketCap: number;
  fdv: number;
  volume24h: number;
  change24h: number;
  drift: number;
  pulse: [score: number, reviews: number];
  listing: ListingInfo;
  contracts: [ChainId, ContractAddress["label"], number][];
  social: [velocity: number, mentions: number, intensity: "LOW" | "MEDIUM" | "HIGH"];
  holders: number;
  report?: { title: string; body: string; score: number; author: Member; date: string };
  alert?: { title: string; body: string; severity: "low" | "medium" | "high"; date: string; confirmations: number };
  upcoming?: { title: string; date: string; kind: "AMA" | "unlock"; amount?: number; pct?: number };
  announcement?: { title: string; body: string; source: "telegram" | "x"; date: string };
  topic?: Project["topics"][number];
}

const QUICK_AS_OF = "2026-12-05T18:00:00.000Z";

function quickProject(q: Quick): Project {
  const dist: [number, number, number, number, number] =
    q.pulse[0] >= 7.5 ? [Math.round(q.pulse[1] * 0.5), Math.round(q.pulse[1] * 0.35), Math.round(q.pulse[1] * 0.1), 1, 0]
    : q.pulse[0] >= 5.5 ? [Math.round(q.pulse[1] * 0.2), Math.round(q.pulse[1] * 0.4), Math.round(q.pulse[1] * 0.3), 2, 1]
    : [1, Math.round(q.pulse[1] * 0.15), Math.round(q.pulse[1] * 0.3), Math.round(q.pulse[1] * 0.35), Math.round(q.pulse[1] * 0.2)];
  const feed: Project["feed"] = [
    {
      id: `${q.slug}-listing`,
      type: "listing",
      date: q.listing.listedAt,
      title: q.listing.status === "validating" ? "Listing proposed" : "Listed on DeFiance",
      source: "defiance",
      verification: v(q.listing.validators, q.listing.status === "validating" ? 25 : 5, q.listing.listedAt),
    },
  ];
  if (q.report) {
    feed.push({ id: `${q.slug}-report`, type: "report", holdsToken: false, source: "community", ...q.report });
  }
  if (q.alert) {
    feed.push({
      id: `${q.slug}-alert`,
      type: "alert",
      source: "community",
      date: q.alert.date,
      title: q.alert.title,
      body: q.alert.body,
      severity: q.alert.severity,
      verification: v(q.alert.confirmations, 5, q.alert.date),
    });
  }
  if (q.announcement) {
    feed.push({
      id: `${q.slug}-ann`,
      type: "announcement",
      auto: true,
      sourceUrl: q.announcement.source === "x" ? "https://x.com/" : "https://t.me/",
      verification: team(q.announcement.date),
      ...q.announcement,
    });
  }
  if (q.upcoming) {
    feed.push(
      q.upcoming.kind === "unlock"
        ? {
            id: `${q.slug}-unlock`,
            type: "unlock",
            date: q.upcoming.date,
            title: q.upcoming.title,
            amount: q.upcoming.amount ?? 0,
            percentOfSupply: q.upcoming.pct ?? 0,
            recipient: "Investors",
            source: "onchain",
            auto: true,
            verification: team(QUICK_AS_OF),
          }
        : {
            id: `${q.slug}-ama`,
            type: "event",
            kind: "AMA",
            date: q.upcoming.date,
            title: q.upcoming.title,
            where: "X Spaces",
            source: "x",
            auto: true,
            verification: team(QUICK_AS_OF),
          },
    );
  }

  return {
    slug: q.slug,
    name: q.name,
    ticker: q.ticker,
    category: q.category,
    description: q.description,
    logoGradient: q.gradient,
    asOf: QUICK_AS_OF,
    listing: q.listing,
    contracts: q.contracts.map(([chain, label, n], i) => ({
      chain,
      label,
      address: chain === "solana" ? fakeBase58(q.seed * 10 + i) : fakeHex(q.seed * 10 + i),
      verification: v(n, 5, q.listing.listedAt),
    })),
    accounts: [
      { kind: "website", url: "https://example.com/", handle: `${q.slug}.xyz`, verification: v(12, 5, q.listing.listedAt) },
      { kind: "x", url: "https://x.com/", handle: `@${q.slug.replace(/-/g, "")}`, verification: v(10, 5, q.listing.listedAt) },
      { kind: "telegram", url: "https://t.me/", handle: `t.me/${q.slug.replace(/-/g, "")}`, verification: v(4, 5) },
    ],
    pulse: { score: q.pulse[0], reviews: q.pulse[1], distribution: dist, holderShare: 0.3 },
    social: { asOf: QUICK_AS_OF, velocityPerHour: q.social[0], mentions: q.social[1], intensity: q.social[2] },
    market: { price: q.price, marketCap: q.marketCap, fdv: q.fdv, volume24h: q.volume24h, change24h: q.change24h },
    prices: priceSeries(q.seed, QUICK_AS_OF, q.price, q.drift, q.change24h / 100 * 3),
    feed,
    onchain: {
      asOf: QUICK_AS_OF,
      exchangeInflow7d: Math.round(q.marketCap / q.price * 0.006),
      exchangeOutflow7d: Math.round(q.marketCap / q.price * 0.005),
      holders: q.holders,
      holdersChange7d: q.change24h / 2,
      top10Share: 0.35 + (q.seed % 5) * 0.05,
      liquidityUsd: q.marketCap * 0.04,
      liquidityChange7d: q.change24h,
      alerts: [],
      transfers: [],
      wallets: [],
    },
    topics: q.topic ? [q.topic] : [],
  };
}

projects.push(
  quickProject({
    slug: "kestrel-perps", name: "Kestrel Perps", ticker: "KST", category: "DeFi · Derivatives",
    description: "Kestrel is an on-chain perpetuals exchange on Arbitrum with up to 50× leverage and a shared liquidity vault.",
    gradient: ["#ff9a3c", "#ff3c6e"], seed: 301, price: 1.27, marketCap: 288_000_000, fdv: 640_000_000, volume24h: 41_200_000, change24h: 3.8, drift: 0.9,
    pulse: [7.9, 34], listing: { status: "listed", listedBy: members.ledgerowl, listedAt: "2026-04-02T10:00:00.000Z", validators: 36 },
    contracts: [["arbitrum", "Token", 29], ["arbitrum", "Staking", 12]], social: [6, 61_400, "HIGH"], holders: 31_904,
    report: { title: "Volume is real, vault risk is not small", body: "Fees track volume closely and the team ships on time. The shared vault takes the other side of every trade, so a big trending market can hurt LPs.", score: 7.6, author: members.mara, date: "2026-12-04T10:00:00.000Z" },
    upcoming: { title: "Kestrel v2 AMA", date: "2026-12-08T18:00:00.000Z", kind: "AMA" },
    announcement: { title: "Kestrel v2 is in public testnet.", body: "Cross-margin and a second liquidity vault are live for testing, with mainnet planned for January.", source: "x", date: "2026-12-05T14:00:00.000Z" },
  }),
  quickProject({
    slug: "orbit-staking", name: "Orbit Staking", ticker: "ORB", category: "DeFi · Liquid staking",
    description: "Orbit issues orbSOL, a liquid staking token for Solana spread across 140 validators.",
    gradient: ["#7b5cff", "#00d2ff"], seed: 302, price: 0.884, marketCap: 154_000_000, fdv: 310_000_000, volume24h: 9_800_000, change24h: 1.2, drift: 0.4,
    pulse: [8.4, 22], listing: { status: "listed", listedBy: members.defiant01, listedAt: "2026-05-19T10:00:00.000Z", validators: 28 },
    contracts: [["solana", "Token", 24]], social: [2, 12_300, "LOW"], holders: 22_118,
    topic: { id: "t5", category: "Staking", title: "Liquid staking tokens: how many validators is enough?", summary: "Comparing validator spread and slashing history across the staking projects on DeFiance.", listedBy: "DeFiant #48", date: "2026-11-26T00:00:00.000Z", views: 1_902, likes: 38, shares: 14 },
    announcement: { title: "orbSOL passes 2M SOL staked.", body: "Validator set expands to 160 with a new decentralisation score published weekly.", source: "telegram", date: "2026-12-03T16:00:00.000Z" },
  }),
  quickProject({
    slug: "quarry-rwa", name: "Quarry", ticker: "QRY", category: "RWA · Credit",
    description: "Quarry tokenises short-term trade finance loans and pays the yield to on-chain lenders in USDC.",
    gradient: ["#3aff9b", "#2f6bff"], seed: 303, price: 0.0912, marketCap: 61_500_000, fdv: 91_000_000, volume24h: 2_100_000, change24h: -0.6, drift: 0.2,
    pulse: [6.2, 15], listing: { status: "listed", listedBy: members.ledgerowl, listedAt: "2026-07-07T10:00:00.000Z", validators: 19 },
    contracts: [["ethereum", "Token", 17], ["base", "Token", 6]], social: [-1, 4_870, "LOW"], holders: 6_402,
    alert: { title: "Late repayment on pool #14", body: "A borrower in pool #14 is 21 days late. Quarry says the loan is insured; lenders have not been paid yet.", severity: "medium", date: "2026-12-04T14:00:00.000Z", confirmations: 6 },
    upcoming: { title: "Investor unlock", date: "2026-12-12T00:00:00.000Z", kind: "unlock", amount: 12_000_000, pct: 1.2 },
  }),
  quickProject({
    slug: "lumen-bridge", name: "Lumen Bridge", ticker: "LMN", category: "Infrastructure · Bridge",
    description: "Lumen moves tokens between eight chains using a validator set secured by restaked ETH.",
    gradient: ["#ffd23c", "#ff5f6d"], seed: 304, price: 0.336, marketCap: 74_300_000, fdv: 336_000_000, volume24h: 6_700_000, change24h: -8.9, drift: -0.5,
    pulse: [3.8, 41], listing: { status: "delisting-requested", listedBy: members.defiant01, listedAt: "2026-03-11T10:00:00.000Z", validators: 31 },
    contracts: [["ethereum", "Token", 33], ["arbitrum", "Bridge", 14], ["base", "Bridge", 9]], social: [-14, 88_210, "HIGH"], holders: 18_770,
    announcement: { title: "Post-mortem coming this week.", body: "The team says user funds lost in the Base route exploit will be covered from the treasury.", source: "x", date: "2026-12-04T20:00:00.000Z" },
    topic: { id: "t4", category: "Security", title: "Bridges keep breaking: what should a listing require?", summary: "After the Lumen pause, Rank 3 DeFiants debate minimum audit, pause-key and insurance rules for bridge listings.", listedBy: "DeFiant #7", date: "2026-12-01T00:00:00.000Z", views: 3_377, likes: 64, shares: 29 },
    report: { title: "Paused bridge, silent team", body: "The bridge has been paused for six days after an exploit on the Base route. No post-mortem yet and the team has posted twice.", score: 2.9, author: members.nodewatch, date: "2026-12-05T08:00:00.000Z" },
    alert: { title: "Bridge paused after exploit on Base route", body: "Roughly $3.4M drained before the pause. Delisting requested by 23 members; Rank 3 DeFiants are reviewing.", severity: "high", date: "2026-11-29T22:00:00.000Z", confirmations: 23 },
  }),
  quickProject({
    slug: "vela-yield", name: "Vela Yield", ticker: "VEL", category: "DeFi · Yield",
    description: "Vela auto-compounds stablecoin yield across lending markets on Base and Optimism.",
    gradient: ["#00d2ff", "#c056ff"], seed: 305, price: 0.0471, marketCap: 18_900_000, fdv: 47_100_000, volume24h: 1_400_000, change24h: 11.2, drift: 1.8,
    pulse: [7.1, 5], listing: { status: "validating", listedBy: members.ledgerowl, listedAt: "2026-12-05T09:00:00.000Z", validators: 8, windowEndsAt: "2026-12-08T09:00:00.000Z" },
    contracts: [["base", "Token", 4], ["optimism", "Token", 2]], social: [31, 3_120, "MEDIUM"], holders: 2_204,
  }),
  quickProject({
    slug: "nimbus-oracle", name: "Nimbus Oracle", ticker: "NMB", category: "Infrastructure · Oracle",
    description: "Nimbus delivers low-latency price feeds to 30+ chains, secured by staked NMB.",
    gradient: ["#9ea7ff", "#5cffd6"], seed: 306, price: 3.02, marketCap: 512_000_000, fdv: 1_510_000_000, volume24h: 58_300_000, change24h: -1.9, drift: 0.7,
    pulse: [8.0, 48], listing: { status: "listed", listedBy: members.defiant01, listedAt: "2026-01-20T10:00:00.000Z", validators: 52 },
    contracts: [["ethereum", "Token", 41], ["bnb", "Token", 15], ["avalanche", "Token", 11]], social: [3, 27_900, "MEDIUM"], holders: 64_330,
    upcoming: { title: "Ecosystem unlock", date: "2026-12-15T00:00:00.000Z", kind: "unlock", amount: 25_000_000, pct: 5 },
    announcement: { title: "Nimbus feeds now live on Base", body: "and two more chains, bringing the total to 34 supported networks.", source: "telegram", date: "2026-12-05T10:30:00.000Z" },
  }),
);

/* ------------------------------------------------------------------ */
/* Community activity (sample)                                         */
/* ------------------------------------------------------------------ */

export interface ActivityItem {
  id: string;
  minutesAgo: number;
  member: Member;
  action: string;
  target: string;
  projectSlug: string;
}

export const recentActivity: ActivityItem[] = [
  { id: "ac1", minutesAgo: 2, member: members.sora, action: "confirmed", target: "Vela Yield token on Base", projectSlug: "vela-yield" },
  { id: "ac2", minutesAgo: 5, member: members.quietfox, action: "confirmed", target: "Helix Protocol token on Ethereum", projectSlug: "helix-protocol" },
  { id: "ac3", minutesAgo: 9, member: members.nodewatch, action: "validated the listing of", target: "Helix Protocol", projectSlug: "helix-protocol" },
  { id: "ac4", minutesAgo: 14, member: members.mara, action: "confirmed the alert", target: "Bridge paused after exploit (Lumen Bridge)", projectSlug: "lumen-bridge" },
  { id: "ac5", minutesAgo: 21, member: members.sora, action: "verified the official X account of", target: "Vela Yield", projectSlug: "vela-yield" },
  { id: "ac6", minutesAgo: 33, member: members.ledgerowl, action: "proposed the listing of", target: "Vela Yield", projectSlug: "vela-yield" },
  { id: "ac7", minutesAgo: 47, member: members.quietfox, action: "confirmed the unlock", target: "Seed investor cliff (Aurora Finance)", projectSlug: "aurora-finance" },
  { id: "ac8", minutesAgo: 58, member: members.nodewatch, action: "published a Pulse Report on", target: "Lumen Bridge", projectSlug: "lumen-bridge" },
];

export interface ValidatorStat {
  member: Member;
  checksThisWeek: number;
  /** Share of checks that matched the final consensus (0–1). */
  accuracy: number;
  reputationGained: number;
}

export const topValidators: ValidatorStat[] = [
  { member: members.quietfox, checksThisWeek: 184, accuracy: 0.99, reputationGained: 92 },
  { member: members.sora, checksThisWeek: 161, accuracy: 0.98, reputationGained: 81 },
  { member: members.nodewatch, checksThisWeek: 117, accuracy: 0.97, reputationGained: 64 },
  { member: members.mara, checksThisWeek: 96, accuracy: 0.99, reputationGained: 55 },
  { member: members.ledgerowl, checksThisWeek: 71, accuracy: 1, reputationGained: 48 },
];
