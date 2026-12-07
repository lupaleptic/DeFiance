"use client";

import { useDashboard } from "@/components/dashboard/store";

/**
 * Team accounts that validate: the founder plus the Special Squad. Visitors see
 * the committed roster size; a browser holding the God mode roster sees it live.
 */
export function ValidatorCount({ fallback }: { fallback: number }) {
  const { members } = useDashboard();
  const live = members.filter((m) => m.squad || m.role === "founder").length;
  return <>{live > 1 ? live : fallback}</>;
}
