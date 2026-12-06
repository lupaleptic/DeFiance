"use client";

import { useMemo } from "react";
import { useQueue } from "./queue-context";
import { useDashboard, type Verdict } from "./store";

const WORD: Record<Verdict, { text: string; cls: string }> = {
  match: { text: "Matched", cls: "text-up" },
  confirmed: { text: "Confirmed", cls: "text-up" },
  mismatch: { text: "No match", cls: "text-down" },
  rejected: { text: "Marked wrong", cls: "text-down" },
  unsure: { text: "Couldn't tell", cls: "text-muted" },
};

const when = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};

/** Your latest checks, newest first. */
export function YourActivity() {
  const queue = useQueue();
  const { checks, drafts } = useDashboard();
  const lookup = useMemo(() => {
    const m = new Map<string, { project: string; label: string; value: string }>();
    for (const p of queue) for (const i of p.items) m.set(i.id, { project: p.name, label: i.label, value: i.kind === "account" ? i.detail || i.value : i.value });
    return m;
  }, [queue]);

  const rows = [
    ...Object.entries(checks).map(([id, c]) => {
      const item = lookup.get(id);
      return {
        key: id,
        at: c.at,
        project: item?.project ?? id.split(":")[0],
        what: item ? (item.label.endsWith("contract") ? item.label : `${item.label}: ${item.value}`) : "An item that has since changed",
        status: WORD[c.verdict],
      };
    }),
    ...drafts.map((d) => ({
      key: `draft:${d.id}`,
      at: d.savedAt,
      project: queue.find((p) => p.slug === d.project)?.name ?? d.project,
      what: `Pulse Report draft: ${d.title}`,
      status: { text: "Draft saved", cls: "text-[#d68cff]" },
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 12);

  return (
    <div className="flex h-full min-w-0 flex-col border border-line bg-panel">
      <div className="flex items-baseline justify-between border-b border-line px-5 py-4 sm:px-7">
        <h3 className="text-lg font-light uppercase tracking-wide">Your activity</h3>
        <span className="text-xs text-muted">Saved in this browser</span>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm leading-relaxed text-muted sm:px-7">
          Nothing yet. Your checks and drafts show up here as you make them.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-5 py-3 sm:px-7">
              <span className="truncate text-sm">
                {r.project} <span className="text-muted">· {r.what}</span>
              </span>
              <span className={`text-right text-xs ${r.status.cls}`}>{r.status.text}</span>
              <span className="text-[11px] text-faint">{when(r.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
