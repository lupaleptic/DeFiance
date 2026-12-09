"use client";

/**
 * Dashboard state kept in this browser until member accounts go live:
 * your checks, your Pulse Report drafts and votes, the member roster with tiers and
 * roles, and Rank 3 decisions on listings.
 *
 * Once accounts exist this moves to the server, where tiers and roles must be
 * enforced: a browser can't be trusted with permissions.
 */
import { useMemo, useSyncExternalStore } from "react";
import { GUEST_NAME, ME } from "@/lib/me";
import { rankLabel } from "@/lib/ranks";
import squadData from "@/data/squad.json";

export type Verdict =
  | "confirmed"
  | "rejected"
  | "unsure"
  | "match"
  | "mismatch";

export interface Check {
  verdict: Verdict;
  at: string;
  /** For blind contract checks: the address you found. */
  entered?: string;
}

export interface Draft {
  id: string;
  project: string;
  score: number;
  title: string;
  body: string;
  holdsToken: boolean;
  savedAt: string;
}

/** A DeFiant's rank: 1 to start, 3 at the top. */
export type TierLevel = 1 | 2 | 3;
export type Role = "founder" | "admin" | "member";
export type MemberStatus = "active" | "invited" | "suspended";

export interface HistoryEntry {
  at: string;
  /** DeFiant number of whoever made the change. */
  by: number;
  text: string;
}

export interface MemberRecord {
  number: number;
  /** Rank 1–3. */
  tier: TierLevel;
  role: Role;
  status: MemberStatus;
  joined: string;
  avatar: string | null;
  /** Every tier, role and status change, on the record. */
  history: HistoryEntry[];
  /** In the founder's Special Squad: no rank, every permission (stored as tier 3). */
  squad?: boolean;
}

export interface ListingDecision {
  status: "delisted" | "listed";
  at: string;
  by: number;
  reason: string;
}

/** Kinds of risk a DeFiant can flag. The same categories as the Community alerts. */
export const RISK_CATEGORIES = [
  {
    id: "wallets",
    label: "Wallets and whales",
    hint: "Team or whale wallets moving or dumping large amounts",
  },
  {
    id: "exchange",
    label: "Exchange issue",
    hint: "Delisting, paused withdrawals, an exchange in trouble",
  },
  {
    id: "exploit",
    label: "Exploit or hack",
    hint: "A hack, an exploit, a bridge or contract problem",
  },
  {
    id: "scam",
    label: "Scam or impersonation",
    hint: "Fake site, copycat token, phishing links in official channels",
  },
  {
    id: "founder",
    label: "Founder or team",
    hint: "Team selling, arrests, departures, project gone quiet",
  },
  {
    id: "contract",
    label: "Smart contract",
    hint: "Upgradeable without a timelock, owner can mint or freeze, unaudited code",
  },
  {
    id: "tokenomics",
    label: "Tokenomics and unlocks",
    hint: "Big unlocks ahead, heavy emissions, a few wallets holding most of it",
  },
  {
    id: "liquidity",
    label: "Liquidity",
    hint: "Thin or unlocked liquidity, a single pool holding everything",
  },
  {
    id: "regulatory",
    label: "Regulatory",
    hint: "Lawsuits, enforcement, bans",
  },
  {
    id: "sentiment",
    label: "Sentiment",
    hint: "A sharp turn in community mood or trust",
  },
  {
    id: "other",
    label: "Something else",
    hint: "Anything that doesn't fit above",
  },
] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number]["id"];
/** Older saved flags used these ids. */
const OLD_CATEGORY: Record<string, RiskCategory> = {
  team: "founder",
  security: "exploit",
};
export const riskLabel = (id: string) =>
  RISK_CATEGORIES.find((c) => c.id === (OLD_CATEGORY[id] ?? id))?.label ?? id;

export type FlagStatus = "pending" | "verified" | "rejected";

export interface RiskFlag {
  id: string;
  project: string;
  category: RiskCategory;
  /** What was found, in the DeFiant's words (optional when a link says it all). */
  note: string;
  /** The link that shows it: a post, an article, a transaction. */
  link?: string;
  at: string;
  /** DeFiant number of whoever flagged it. */
  by?: number;
  /** Checked by the AI team (admins): sources and information verified or not. */
  status?: FlagStatus;
  reviewedBy?: number;
  reviewedAt?: string;
}

interface State {
  checks: Record<string, Check>;
  drafts: Draft[];
  members: MemberRecord[];
  listings: Record<string, ListingDecision>;
  /** Your vote for the best Pulse Report, one per project: project slug to report id. */
  votes: Record<string, string>;
  /** Risks flagged on projects. */
  risks: RiskFlag[];
  /** Community alert id (its source link) to the DeFiant it is linked to, set in God mode. */
  alertOwners: Record<string, number>;
}

export const ROLE_NAMES: Record<Role, string> = {
  founder: "Founder",
  admin: "Admin",
  member: "Member",
};

const FOUNDER: MemberRecord = {
  number: ME.number,
  tier: 3,
  role: "founder",
  status: "active",
  joined: ME.joined,
  avatar: null,
  history: [
    {
      at: `${ME.joined}T00:00:00.000Z`,
      by: ME.number,
      text: "Founded DeFiance",
    },
  ],
};

/** The Special Squad roster shared with the public site (src/data/squad.json): 100 team accounts, active. */
const ROSTER: MemberRecord[] = squadData.roster.map((number) => ({
  number,
  tier: 3,
  // The AI team: every squad account is an admin.
  role: "admin",
  status: "active",
  joined: "2026-11-01",
  avatar: null,
  squad: true,
  history: [
    {
      at: "2026-11-01T00:00:00.000Z",
      by: ME.number,
      text: "Joined the Special Squad for prelaunch testing",
    },
  ],
}));
/**
 * Puts the shared roster in place: squad members invited in this browser
 * before the roster existed (never joined) are replaced by it; anyone else
 * and anything already changed on a roster member is kept.
 */
function withRoster(members: MemberRecord[]): MemberRecord[] {
  const inRoster = new Set(squadData.roster);
  const kept = members.filter(
    (m) =>
      inRoster.has(m.number) ||
      !(m.squad && m.status === "invited" && m.role !== "founder"),
  );
  const have = new Set(kept.map((m) => m.number));
  return [...kept, ...ROSTER.filter((m) => !have.has(m.number))];
}

const KEY = "defiance:dashboard:v1";
const EMPTY: State = {
  checks: {},
  drafts: [],
  members: withRoster([FOUNDER]),
  listings: {},
  votes: {},
  risks: [],
  alertOwners: {},
};
let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
    cache = {
      ...EMPTY,
      ...saved,
      members: withRoster(
        saved.members?.some((m) => m.number === ME.number)
          ? saved.members
          : [FOUNDER, ...(saved.members ?? [])],
      ).map(
        // The Special Squad has no rank: it carries every permission, stored as the top tier.
        // The squad is the AI team: admins at the top tier.
        (m) =>
          m.squad && (m.tier !== 3 || m.role === "member")
            ? {
                ...m,
                tier: 3 as TierLevel,
                role: m.role === "member" ? "admin" : m.role,
              }
            : m,
      ),
    };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function useDashboard(): State {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** The signed-in DeFiant's record. */
export function useMe(): MemberRecord {
  const { members } = useDashboard();
  const me = members.find((m) => m.number === ME.number) ?? FOUNDER;
  // A guest preview sees the dashboard as a regular member.
  return useMemo(
    () => (GUEST_NAME ? { ...me, role: "member" as const } : me),
    [me],
  );
}

export const canUseGodMode = (m: MemberRecord) =>
  m.status === "active" && (m.role === "founder" || m.role === "admin");

export function update(fn: (s: State) => State) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: keep it in memory */
  }
  listeners.forEach((l) => l());
}

/** Votes for the best report on a project, or clears the vote with null. One vote per project. */
export function setVote(project: string, reportId: string | null) {
  update((s) => {
    const votes = { ...s.votes };
    if (reportId) votes[project] = reportId;
    else delete votes[project];
    return { ...s, votes };
  });
}

export function setCheck(id: string, check: Check | null) {
  update((s) => {
    const checks = { ...s.checks };
    if (check) checks[id] = check;
    else delete checks[id];
    return { ...s, checks };
  });
}

/** Changes one member and writes the change to their history. */
export function changeMember(
  number: number,
  change: Partial<Omit<MemberRecord, "number" | "history">>,
  text: string,
) {
  update((s) => ({
    ...s,
    members: s.members.map((m) =>
      m.number === number
        ? {
            ...m,
            ...change,
            history: [
              { at: new Date().toISOString(), by: ME.number, text },
              ...m.history,
            ],
          }
        : m,
    ),
  }));
}

/** Pre-assigns a number, tier and role to someone you invite. */
export function inviteMember(
  tier: TierLevel,
  role: Role,
  squad = false,
): number {
  return inviteMembers(1, tier, role, squad)[0];
}

/** Special Squad members get random numbers in this range, leaving the low numbers for everyone else. */
export const SQUAD_RANGE = [37, 500] as const;

/** `count` free numbers drawn at random from the squad range. */
function randomSquadNumbers(taken: Set<number>, count: number) {
  const free: number[] = [];
  for (let n = SQUAD_RANGE[0]; n <= SQUAD_RANGE[1]; n++)
    if (!taken.has(n)) free.push(n);
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free.slice(0, count);
}

/** The lowest free numbers from #2 up, for everyone outside the squad. */
function nextNumbers(taken: Set<number>, count: number) {
  const out: number[] = [];
  for (let n = 2; out.length < count; n++) if (!taken.has(n)) out.push(n);
  return out;
}

/**
 * Reserves `count` numbers at once. Squad members get random numbers between
 * 37 and 500; others get the lowest free numbers. Returns the numbers.
 */
export function inviteMembers(
  count: number,
  tier: TierLevel,
  role: Role,
  squad = false,
): number[] {
  let numbers: number[] = [];
  update((s) => {
    const taken = new Set(s.members.map((m) => m.number));
    numbers = squad
      ? randomSquadNumbers(taken, count)
      : nextNumbers(taken, count);
    const at = new Date().toISOString();
    const admin = role === "admin" ? ", admin" : "";
    const text = squad
      ? `Invited to the Special Squad${admin}`
      : `Invited at ${rankLabel(tier)}${admin}`;
    const records: MemberRecord[] = numbers.map((number) => ({
      number,
      tier: squad ? 3 : tier,
      role,
      status: "invited",
      joined: at.slice(0, 10),
      avatar: null,
      squad: squad || undefined,
      history: [{ at, by: ME.number, text }],
    }));
    return { ...s, members: [...s.members, ...records] };
  });
  return numbers;
}

/** Squad members whose numbers are outside 37–500 (e.g. added before the range existed). */
export const outOfRange = (members: MemberRecord[]) =>
  members.filter(
    (m) =>
      m.squad &&
      m.role !== "founder" &&
      (m.number < SQUAD_RANGE[0] || m.number > SQUAD_RANGE[1]),
  );

/**
 * Gives every squad member who hasn't joined yet a new random free number
 * between 37 and 500, on the record. Members who have joined keep theirs.
 */
export function renumberSquad() {
  update((s) => {
    const move = s.members.filter(
      (m) => m.squad && m.role !== "founder" && m.status === "invited",
    );
    const keep = new Set(
      s.members.filter((m) => !move.includes(m)).map((m) => m.number),
    );
    const fresh = randomSquadNumbers(keep, move.length);
    const at = new Date().toISOString();
    const swap = new Map(move.map((m, i) => [m.number, fresh[i]]));
    return {
      ...s,
      members: s.members.map((m) =>
        swap.has(m.number) && swap.get(m.number) !== undefined
          ? {
              ...m,
              number: swap.get(m.number)!,
              history: [
                {
                  at,
                  by: ME.number,
                  text: `Number changed from #${m.number} to #${swap.get(m.number)}`,
                },
                ...m.history,
              ],
            }
          : m,
      ),
    };
  });
}

/** Puts a member in or out of the Special Squad, on the record. */
export function setSquad(number: number, on: boolean) {
  if (on)
    changeMember(
      number,
      { squad: true, tier: 3 },
      "Added to the Special Squad",
    );
  else
    changeMember(
      number,
      { squad: undefined, tier: 3 },
      `Removed from the Special Squad, now ${rankLabel(3)}`,
    );
}

/** "Special Squad" for squad members, who have no rank; "Rank N" for everyone else. */
export const standing = (m: Pick<MemberRecord, "squad" | "tier">) =>
  m.squad ? "Special Squad" : rankLabel(m.tier);

/** The latest thing on a member's record. */
export const lastActivity = (m: MemberRecord) =>
  m.history.reduce<HistoryEntry | null>(
    (a, h) => (!a || h.at > a.at ? h : a),
    null,
  );

export function removeInvite(number: number) {
  update((s) => ({
    ...s,
    members: s.members.filter(
      (m) => !(m.number === number && m.status === "invited"),
    ),
  }));
}

export function decideListing(slug: string, decision: ListingDecision | null) {
  update((s) => {
    const listings = { ...s.listings };
    if (decision) listings[slug] = decision;
    else delete listings[slug];
    return { ...s, listings };
  });
}

/** Flags a risk on a project. It waits for the AI team (admins) to verify it. */
export function flagRisk(
  project: string,
  category: RiskCategory,
  note: string,
  link = "",
) {
  update((s) => ({
    ...s,
    risks: [
      {
        id: `${project}:${Date.now()}`,
        project,
        category,
        note: note.trim(),
        link: link.trim() || undefined,
        at: new Date().toISOString(),
        by: ME.number,
        status: "pending",
      },
      ...(s.risks ?? []),
    ],
  }));
}

/** The AI team's verdict on a flag. */
export function reviewRisk(id: string, status: FlagStatus, by: number) {
  update((s) => ({
    ...s,
    risks: (s.risks ?? []).map((r) =>
      r.id === id
        ? { ...r, status, reviewedBy: by, reviewedAt: new Date().toISOString() }
        : r,
    ),
  }));
}

/** Links a community alert to a DeFiant. */
export function setAlertOwner(alertId: string, number: number) {
  update((s) => ({
    ...s,
    alertOwners: { ...(s.alertOwners ?? {}), [alertId]: number },
  }));
}

/** The DeFiant an alert is linked to: the one set in God mode, else a steady pick from the AI team. */
export function alertOwner(
  alertId: string,
  owners: Record<string, number> | undefined,
): number {
  const set = owners?.[alertId];
  if (set) return set;
  let h = 0;
  for (const c of alertId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return squadData.roster[h % squadData.roster.length];
}

export function removeRisk(id: string) {
  update((s) => ({ ...s, risks: (s.risks ?? []).filter((r) => r.id !== id) }));
}
