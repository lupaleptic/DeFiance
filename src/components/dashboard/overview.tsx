"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/project/copy-button";
import { ME } from "@/lib/me";
import { useQueue } from "./queue-context";
import { useDashboard } from "./store";

const noop = () => () => {};

/** Your link, built for whichever address the site is served from. */
export function useReferralLink() {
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
    <div className="space-y-3 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-4">
        <Stat label="Left for you to check" value={waiting} note={`Addresses and accounts across ${queue.length} projects. Each goes live after 5 DeFiants match.`} />
        <Stat label="Your checks" value={all.length} note={`${matches} confirmed or matched · ${flagged} marked wrong`} />
        <Stat label="Pulse Report drafts" value={drafts.length} note="Publishing opens when member accounts go live." />
        <Stat label="Points" value={0} note="Earned when people join through your link. Counting starts with accounts." />
      </div>
      <div className="flex flex-col gap-3 border border-line bg-panel p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
        <div className="shrink-0 text-xs uppercase tracking-wider text-muted">Your referral link</div>
        <div className="min-w-0 flex-1 break-all font-mono text-sm text-ink/90">{link}</div>
        <CopyButton value={link} label="Copy link" className="self-start sm:self-auto" />
      </div>
    </div>
  );
}

/** The two jobs members do, with what's left of each. */
export function NextUp() {
  const queue = useQueue();
  const { checks } = useDashboard();
  const count = (kind: "contract" | "account") => {
    const all = queue.flatMap((p) => p.items.filter((i) => i.kind === kind));
    return { total: all.length, left: all.filter((i) => !checks[i.id]).length };
  };
  const jobs = [
    {
      href: "/dashboard/contracts",
      title: "Contract addresses",
      body: "Find each address on the project's official site and paste it. You only see ours after you submit.",
      ...count("contract"),
    },
    {
      href: "/dashboard/socials",
      title: "Social accounts",
      body: "Open the official website and check it links to the same X, Telegram, Discord or GitHub account.",
      ...count("account"),
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {jobs.map((j) => {
        const done = j.total - j.left;
        return (
          <Link key={j.href} href={j.href} className="group flex flex-col border border-line bg-panel p-6 transition hover:border-line-strong sm:p-7">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-lg font-light uppercase tracking-wide">{j.title}</h3>
              <span className="text-xs tabular-nums text-muted">
                {done} / {j.total} checked
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink/70">{j.body}</p>
            <div className="mt-6 h-[3px] bg-line">
              <div className="h-full bg-up" style={{ width: `${j.total ? (done / j.total) * 100 : 0}%` }} />
            </div>
            <span className="mt-5 text-sm text-ink/90 group-hover:text-ink">{j.left ? `Check ${j.left} left →` : "All done →"}</span>
          </Link>
        );
      })}
    </div>
  );
}
