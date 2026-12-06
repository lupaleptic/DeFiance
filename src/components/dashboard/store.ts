"use client";

/**
 * Dashboard state kept in this browser until member accounts go live:
 * your checks, your Pulse Report drafts, the member roster with tiers and
 * roles, and Rank 3 decisions on listings.
 *
 * Once accounts exist this moves to the server, where tiers and roles must be
 * enforced: a browser can't be trusted with permissions.
 */
import { useSyncExternalStore } from "react";
import { ME } from "@/lib/me";
import { rankLabel } from "@/lib/ranks";

export type Verdict = "confirmed" | "rejected" | "unsure" | "match" | "mismatch";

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
  /** In the founder's Special Squad. */
  squad?: boolean;
}

export interface ListingDecision {
  status: "delisted" | "listed";
  at: string;
  by: number;
  reason: string;
}

interface State {
  checks: Record<string, Check>;
  drafts: Draft[];
  members: MemberRecord[];
  listings: Record<string, ListingDecision>;
}

export const ROLE_NAMES: Record<Role, string> = { founder: "Founder", admin: "Admin", member: "Member" };

const FOUNDER: MemberRecord = {
  number: ME.number,
  tier: 3,
  role: "founder",
  status: "active",
  joined: ME.joined,
  avatar: null,
  history: [{ at: `${ME.joined}T00:00:00.000Z`, by: ME.number, text: "Founded DeFiance" }],
};

const KEY = "defiance:dashboard:v1";
const EMPTY: State = { checks: {}, drafts: [], members: [FOUNDER], listings: {} };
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
      members: saved.members?.some((m) => m.number === ME.number) ? saved.members : [FOUNDER, ...(saved.members ?? [])],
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
  return members.find((m) => m.number === ME.number) ?? FOUNDER;
}

export const canUseGodMode = (m: MemberRecord) => m.status === "active" && (m.role === "founder" || m.role === "admin");

export function update(fn: (s: State) => State) {
  cache = fn(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: keep it in memory */
  }
  listeners.forEach((l) => l());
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
export function changeMember(number: number, change: Partial<Omit<MemberRecord, "number" | "history">>, text: string) {
  update((s) => ({
    ...s,
    members: s.members.map((m) =>
      m.number === number
        ? { ...m, ...change, history: [{ at: new Date().toISOString(), by: ME.number, text }, ...m.history] }
        : m,
    ),
  }));
}

/** Pre-assigns a number, tier and role to someone you invite. */
export function inviteMember(tier: TierLevel, role: Role, squad = false): number {
  return inviteMembers(1, tier, role, squad)[0];
}

/** Reserves `count` numbers at once, e.g. for the Special Squad. Returns the numbers. */
export function inviteMembers(count: number, tier: TierLevel, role: Role, squad = false): number[] {
  const numbers: number[] = [];
  update((s) => {
    const first = Math.max(...s.members.map((m) => m.number)) + 1;
    const at = new Date().toISOString();
    const text = `Invited at ${rankLabel(tier)}${role === "admin" ? ", admin" : ""}${squad ? ", Special Squad" : ""}`;
    const records: MemberRecord[] = Array.from({ length: count }, (_, i) => {
      numbers.push(first + i);
      return {
        number: first + i,
        tier,
        role,
        status: "invited",
        joined: at.slice(0, 10),
        avatar: null,
        squad: squad || undefined,
        history: [{ at, by: ME.number, text }],
      };
    });
    return { ...s, members: [...s.members, ...records] };
  });
  return numbers;
}

/** Puts a member in or out of the Special Squad, on the record. */
export function setSquad(number: number, on: boolean) {
  changeMember(number, { squad: on || undefined }, on ? "Added to the Special Squad" : "Removed from the Special Squad");
}

/** The latest thing on a member's record. */
export const lastActivity = (m: MemberRecord) => m.history.reduce<HistoryEntry | null>((a, h) => (!a || h.at > a.at ? h : a), null);

export function removeInvite(number: number) {
  update((s) => ({ ...s, members: s.members.filter((m) => !(m.number === number && m.status === "invited")) }));
}

export function decideListing(slug: string, decision: ListingDecision | null) {
  update((s) => {
    const listings = { ...s.listings };
    if (decision) listings[slug] = decision;
    else delete listings[slug];
    return { ...s, listings };
  });
}
