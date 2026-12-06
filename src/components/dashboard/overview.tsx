"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/project/copy-button";
import { ME } from "@/lib/me";
import { useQueue } from "./queue-context";
import { useDashboard } from "./store";

const noop = () => () => {};

/** Your link, built for whichever address the site is served from. */
function useReferralLink() {
  return useSyncExternalStore(
    noop,
    () => `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/?ref=${ME.number}`,
    () => `/?ref=${ME.number}`,
  );
}

function Stat({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="flex min-w-0 flex-col border border-line bg-panel p-4 sm:p-6">
      <div className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">{label}</div>
      <div className="mt-3 text-4xl font-extralight tabular-nums sm:mt-4 sm:text-5xl">{value}</div>
      <p className="mt-3 text-xs leading-relaxed text-faint">{note}</p>
    </div>
  );
}

export function Overview() {
  const queue = useQueue();
  const { checks, drafts } = useDashboard();
  const link = useReferralLink();
  const ids = queue.flatMap((p) => p.items.map((i) => i.id));
  const all = ids.flatMap((id) => (checks[id] ? [checks[id]] : []));
  const waiting = ids.length - all.length;
  const matches = all.filter((c) => c.verdict === "match" || c.verdict === "confirmed").length;
  const flagged = all.filter((c) => c.verdict === "mismatch" || c.verdict === "rejected").length;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-5">
      <Stat label="Left for you to check" value={waiting} note={`Collected items across ${queue.length} projects. Each goes live after 5 DeFiants match.`} />
      <Stat label="Your checks" value={all.length} note={`${matches} confirmed or matched · ${flagged} marked wrong`} />
      <Stat label="Pulse Report drafts" value={drafts.length} note="Publishing opens when member accounts go live." />
      <Stat label="Points" value={0} note="Earned when people join through your link. Counting starts with accounts." />
      <div className="col-span-2 flex min-w-0 flex-col border border-line bg-panel p-4 sm:p-6 xl:col-span-1">
        <div className="text-xs uppercase tracking-wider text-muted">Your referral link</div>
        <div className="mt-4 break-all font-mono text-sm text-ink/90">{link}</div>
        <div className="mt-auto flex items-center gap-3 pt-4">
          <CopyButton value={link} label="Copy link" />
          <span className="text-xs text-faint">Share it anywhere</span>
        </div>
      </div>
    </div>
  );
}
