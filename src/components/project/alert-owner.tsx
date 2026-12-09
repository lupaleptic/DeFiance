"use client";

import { alertOwner, useDashboard } from "@/components/dashboard/store";
import { defiantName } from "@/lib/me";

/** The DeFiant an alert is linked to (set in God mode > Community alerts). */
export function AlertOwner({ id }: { id: string }) {
  const { alertOwners } = useDashboard();
  return <span className="normal-case tracking-normal text-muted">{defiantName(alertOwner(id, alertOwners))}</span>;
}
