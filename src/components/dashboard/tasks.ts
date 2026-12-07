"use client";

import { useMemo } from "react";
import type { QueueProject } from "@/lib/dashboard";
import { useQueue } from "./queue-context";
import { useDashboard, useMe } from "./store";

export interface ProjectTasks {
  project: QueueProject;
  /** Contract and account checks, plus one Pulse Report from Rank 2. */
  total: number;
  done: number;
  pending: number;
  contractsLeft: number;
  accountsLeft: number;
  /** Rank 2 and up: whether you've written a Pulse Report on it. */
  reportDue: boolean;
  risks: number;
}

/**
 * Every project and what's left on it for you. New items (a contract or account
 * added later) are unchecked, so the project goes back to pending on its own.
 */
export function useProjectTasks(): ProjectTasks[] {
  const queue = useQueue();
  const { checks, drafts, risks } = useDashboard();
  const me = useMe();
  const writes = me.tier >= 2;

  return useMemo(
    () =>
      queue.map((project) => {
        const open = project.items.filter((i) => !checks[i.id]);
        const wrote = drafts.some((d) => d.project === project.slug);
        const reportDue = writes && !wrote;
        const total = project.items.length + (writes ? 1 : 0);
        const pending = open.length + (reportDue ? 1 : 0);
        return {
          project,
          total,
          done: total - pending,
          pending,
          contractsLeft: open.filter((i) => i.kind === "contract").length,
          accountsLeft: open.filter((i) => i.kind === "account").length,
          reportDue,
          risks: (risks ?? []).filter((r) => r.project === project.slug).length,
        };
      }),
    [queue, checks, drafts, risks, writes],
  );
}

/** Finished checks per day over the last week. */
export function recentPace(at: string[], now: number, days = 7) {
  const since = now - days * 864e5;
  return at.filter((t) => Date.parse(t) >= since).length / days;
}
