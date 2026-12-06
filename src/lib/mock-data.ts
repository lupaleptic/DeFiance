/**
 * Mock data for development. Projects, people and addresses here are
 * fictional. Replace `getProject` / `getProjects` in ./projects.ts with
 * database queries when the backend exists.
 */
import type { Member, PricePoint, Project } from "./types";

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
  defiant01: { handle: "DeFiant01", tier: 3, reputation: 2840 },
  ledgerowl: { handle: "ledger_owl", tier: 3, reputation: 2215 },
  nodewatch: { handle: "nodewatch", tier: 2, reputation: 1190 },
  mara: { handle: "mara.eth", tier: 2, reputation: 960 },
  quietfox: { handle: "quietfox", tier: 1, reputation: 310 },
  sora: { handle: "sora_k", tier: 1, reputation: 245 },
};

const v = (confirmations: number, required = 5, verifiedAt?: string) => ({
  status: confirmations >= required ? ("verified" as const) : ("pending" as const),
  confirmations,
  required,
  verifiedAt: confirmations >= required ? verifiedAt : undefined,
});

const AURORA_AS_OF = "2026-12-05T18:00:00.000Z";
const HELIX_AS_OF = "2026-12-05T18:00:00.000Z";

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
        type: "event",
        kind: "Governance vote",
        date: "2026-12-14T00:00:00.000Z",
        title: "AIP-31: raise reserve factor to 15%",
        where: "On-chain governance",
        source: "project",
        verification: v(6, 5, "2026-12-05T09:00:00.000Z"),
      },
      {
        id: "a-ann-v3",
        type: "announcement",
        date: "2026-11-24T10:00:00.000Z",
        title: "v3 timeline update",
        body: "The team moved the v3 launch to end of January, citing a third audit round for the new risk engine.",
        source: "x",
        sourceUrl: "https://x.com/",
        verification: v(11, 5, "2026-11-24T16:00:00.000Z"),
      },
      {
        id: "a-ann-buyback",
        type: "announcement",
        date: "2026-11-08T10:00:00.000Z",
        title: "Treasury buyback programme",
        body: "Up to 2% of protocol revenue will buy back AUR each month, executed by the treasury multisig.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: v(15, 5, "2026-11-08T18:00:00.000Z"),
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
        verification: v(16, 5, "2026-11-30T15:00:00.000Z"),
      },
      {
        id: "a-ama-dec",
        type: "event",
        kind: "AMA",
        date: "2026-12-09T16:00:00.000Z",
        title: "Community AMA with the core team",
        body: "Topics: v3 risk engine, Base deployment, Q1 roadmap.",
        where: "Telegram voice chat",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: v(8, 5, "2026-12-04T10:00:00.000Z"),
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
        id: "a-alert-lp",
        type: "alert",
        severity: "medium",
        date: "2026-12-04T21:12:00.000Z",
        title: "Large holder moved 4.2M AUR to an exchange",
        body: "A top-20 wallet sent 4.2M AUR (0.42% of supply) to a centralized exchange deposit address.",
        source: "onchain",
        verification: v(3, 5),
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
        verification: v(12, 5, "2026-12-03T15:00:00.000Z"),
      },
      {
        id: "a-ann-base",
        type: "announcement",
        date: "2026-12-01T13:00:00.000Z",
        title: "Aurora is live on Base",
        body: "Official announcement of the Base deployment. Contract address is awaiting community verification.",
        source: "telegram",
        sourceUrl: "https://t.me/",
        verification: v(6, 5, "2026-12-01T18:00:00.000Z"),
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
        verification: v(9, 5, "2026-09-21T14:00:00.000Z"),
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
        body: "Listed by DeFiant01. Validated by 41 community members within the 72-hour window.",
        source: "defiance",
        verification: v(41, 5, "2026-02-15T10:00:00.000Z"),
      },
    ],
    topics: [
      {
        id: "t1",
        category: "DeFi",
        title: "Are cross-chain lending markets worth the bridge risk?",
        summary: "The community weighs the yield premium of multi-chain lending against the history of bridge exploits.",
        listedBy: "DeFiant01",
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
        listedBy: "ledger_owl",
        date: "2026-11-28T00:00:00.000Z",
        views: 4102,
        likes: 88,
        shares: 37,
      },
      {
        id: "t3",
        category: "Governance",
        title: "When does a multisig become a single point of failure?",
        summary: "A look at signer overlap across the top lending protocols on DeFiance.",
        listedBy: "nodewatch",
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
        type: "event",
        kind: "Governance vote",
        date: "2026-12-11T00:00:00.000Z",
        title: "HIP-14: cut emissions by 20%",
        where: "On-chain governance",
        source: "project",
        verification: v(5, 5, "2026-12-05T09:00:00.000Z"),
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
    topics: [],
  },
];
