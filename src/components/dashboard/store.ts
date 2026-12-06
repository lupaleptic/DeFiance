"use client";

/**
 * Dashboard state kept in this browser until member accounts go live:
 * your checks and your Pulse Report drafts.
 */
import { useSyncExternalStore } from "react";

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

interface State {
  checks: Record<string, Check>;
  drafts: Draft[];
}

const KEY = "defiance:dashboard:v1";
const EMPTY: State = { checks: {}, drafts: [] };
let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...(JSON.parse(raw) as State) } : EMPTY;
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
