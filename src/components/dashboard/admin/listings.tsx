"use client";

import Link from "next/link";
import { useState } from "react";
import { defiantName, ME } from "@/lib/me";
import { useQueue } from "../queue-context";
import { decideListing, useDashboard } from "../store";

export interface ListingRow {
  slug: string;
  name: string;
  ticker: string;
  image: string | null;
  cohort: "top" | "mid" | "early";
  validators: number;
}

const COHORT = { top: "Top", mid: "Mid", early: "Early stage" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

/** Steward decisions: keep or delist each project, with a reason on the record. */
export function Listings({ rows }: { rows: ListingRow[] }) {
  const queue = useQueue();
  const { listings, checks } = useDashboard();
  const [stage, setStage] = useState<"all" | ListingRow["cohort"]>("all");
  const [query, setQuery] = useState("");
  const [delisting, setDelisting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const unchecked = (slug: string) => queue.find((q) => q.slug === slug)?.items.filter((i) => !checks[i.id]).length ?? 0;
  const delisted = rows.filter((r) => listings[r.slug]?.status === "delisted");
  const shown = rows
    .filter((r) => stage === "all" || r.cohort === stage)
    .filter((r) => !query.trim() || `${r.name} ${r.ticker}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
        {[
          { label: "Listed", value: rows.length - delisted.length },
          { label: "Delisted", value: delisted.length },
          { label: "Delisting requests", value: 0, note: "From members, once accounts exist" },
          { label: "Validators", value: rows.reduce((n, r) => n + r.validators, 0), note: "Across all listings" },
        ].map((s) => (
          <div key={s.label} className="bg-panel p-5">
            <div className="text-[11px] uppercase tracking-wider text-muted">{s.label}</div>
            <div className="mt-3 text-4xl font-extralight tabular-nums">{s.value}</div>
            {s.note && <div className="mt-1 text-xs text-faint">{s.note}</div>}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 border border-line bg-panel p-4 sm:flex-row sm:items-center sm:p-5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a project"
          className="min-w-0 rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-line-strong focus:outline-none sm:w-56"
        />
        <div className="flex flex-wrap gap-2">
          {(["all", "top", "mid", "early"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStage(s)}
              className={`rounded-full px-3 py-1 text-xs ${stage === s ? "bg-ink text-bg" : "bg-chip text-ink/80 hover:bg-line"}`}
            >
              {s === "all" ? "All" : COHORT[s]} <span className="opacity-60">{s === "all" ? rows.length : rows.filter((r) => r.cohort === s).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint">
                <th className="px-5 py-3 font-normal">Project</th>
                <th className="px-3 py-3 font-normal">Stage</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-3 py-3 text-right font-normal">Validators</th>
                <th className="px-3 py-3 text-right font-normal">Left to check</th>
                <th className="px-5 py-3 text-right font-normal">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((r) => {
                const decision = listings[r.slug];
                const out = decision?.status === "delisted";
                return (
                  <tr key={r.slug} className={out ? "opacity-60" : undefined}>
                    <td className="px-5 py-3">
                      <Link href={`/projects/${r.slug}`} className="flex items-center gap-3 hover:underline">
                        {r.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image} alt="" className="h-6 w-6 shrink-0 rounded-full bg-line" />
                        ) : (
                          <span className="h-6 w-6 shrink-0 rounded-full bg-line" />
                        )}
                        <span className="truncate">{r.name}</span>
                        <span className="text-xs text-muted">{r.ticker}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">{COHORT[r.cohort]}</td>
                    <td className="px-3 py-3 text-xs">
                      {out ? (
                        <span className="text-down" title={decision.reason}>
                          Delisted {day(decision.at)} by {defiantName(decision.by)}
                        </span>
                      ) : (
                        <span className="text-up">Listed</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-muted">{r.validators}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{unchecked(r.slug)}</td>
                    <td className="px-5 py-3 text-right">
                      {out ? (
                        <button type="button" onClick={() => decideListing(r.slug, null)} className="text-xs text-muted hover:text-up">
                          Restore
                        </button>
                      ) : delisting === r.slug ? (
                        <span className="flex items-center justify-end gap-2">
                          <input
                            autoFocus
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Reason, on the record"
                            className="w-44 rounded border border-line bg-bg px-2 py-1 text-xs text-ink placeholder:text-faint focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={reason.trim().length < 4}
                            onClick={() => {
                              decideListing(r.slug, { status: "delisted", at: new Date().toISOString(), by: ME.number, reason: reason.trim() });
                              setDelisting(null);
                              setReason("");
                            }}
                            className="rounded bg-down/15 px-2 py-1 text-xs text-down disabled:opacity-40"
                          >
                            Delist
                          </button>
                          <button type="button" onClick={() => setDelisting(null)} className="text-xs text-faint hover:text-ink">
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setDelisting(r.slug)} className="text-xs text-faint hover:text-down">
                          Delist…
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-4 text-xs leading-relaxed text-faint">
          Decisions are saved in this browser for now and don&apos;t change the public site yet. Once accounts go live, a delisting
          takes the project off DeFiance and keeps the reason on the record.
        </p>
      </div>
    </div>
  );
}
