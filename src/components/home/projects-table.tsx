"use client";

import Link from "next/link";
import { useState } from "react";
import type { ListingInfo } from "@/lib/types";
import { compact, usd } from "@/lib/format";
import { Arrow } from "../ui";

export interface ProjectRow {
  slug: string;
  name: string;
  ticker: string;
  category: string;
  gradient: [string, string];
  price: number;
  change24h: number;
  marketCap: number;
  pulse: number;
  reviews: number;
  verified: number;
  contracts: number;
  status: ListingInfo["status"];
}

const statusMeta: Record<ListingInfo["status"], { text: string; cls: string }> = {
  listed: { text: "Listed", cls: "text-up border-up/40" },
  validating: { text: "Validating", cls: "text-warn border-warn/40" },
  "delisting-requested": { text: "Delisting requested", cls: "text-down border-down/40" },
  delisted: { text: "Delisted", cls: "text-down border-down/40" },
};

const filters: { id: "all" | ListingInfo["status"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "listed", label: "Listed" },
  { id: "validating", label: "Validating" },
  { id: "delisting-requested", label: "Delisting requested" },
];

function pulseColor(n: number) {
  return n >= 7 ? "text-up" : n >= 5 ? "text-warn" : "text-down";
}

export function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const shown = (filter === "all" ? rows : rows.filter((r) => r.status === filter)).sort((a, b) => b.marketCap - a.marketCap);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter projects">
        {filters.map((f) => {
          const count = f.id === "all" ? rows.length : rows.filter((r) => r.status === f.id).length;
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`rounded px-3 py-1.5 text-xs transition ${active ? "bg-ink text-bg" : "bg-chip text-ink/80 hover:bg-line"}`}
            >
              {f.label} <span className={active ? "text-bg/60" : "text-faint"}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="border border-line bg-panel">
        <div className="hidden grid-cols-[minmax(0,2.2fr)_1.2fr_1fr_0.8fr_1fr_1.2fr] gap-4 border-b border-line px-6 py-3 text-xs text-muted lg:grid">
          <span>Project</span>
          <span className="text-right">Price · 24h</span>
          <span className="text-right">Market cap</span>
          <span className="text-right">Pulse</span>
          <span className="text-right">Verified addresses</span>
          <span className="text-right">Status</span>
        </div>
        <ul className="divide-y divide-line">
          {shown.map((r) => {
            const up = r.change24h >= 0;
            const s = statusMeta[r.status];
            return (
              <li key={r.slug}>
                <Link
                  href={`/projects/${r.slug}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-chip/50 sm:px-6 lg:grid-cols-[minmax(0,2.2fr)_1.2fr_1fr_0.8fr_1fr_1.2fr]"
                >
                  <span className="flex min-w-0 items-center gap-4">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[10px] text-white"
                      style={{ background: `linear-gradient(135deg, ${r.gradient[0]}, ${r.gradient[1]})` }}
                      aria-hidden
                    >
                      {r.ticker}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-light uppercase tracking-wide">{r.name}</span>
                      <span className="block truncate text-xs text-muted">{r.category}</span>
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-right text-sm">
                    {usd(r.price)}{" "}
                    <span className={up ? "text-up" : "text-down"}>
                      {Math.abs(r.change24h).toFixed(1)}%<Arrow up={up} />
                    </span>
                  </span>
                  <span className="hidden text-right text-sm lg:block">${compact(r.marketCap)}</span>
                  <span className="hidden text-right lg:block">
                    <span className={`text-2xl font-extralight ${pulseColor(r.pulse)}`}>{r.pulse.toFixed(1)}</span>
                    <span className="block text-[11px] text-faint">{r.reviews} reviews</span>
                  </span>
                  <span className="hidden text-right text-sm lg:block">
                    {r.verified} <span className="text-faint">/ {r.contracts}</span>
                  </span>
                  <span className="col-span-2 flex items-center justify-between gap-3 lg:col-span-1 lg:justify-end">
                    <span className="text-xs text-muted lg:hidden">
                      ${compact(r.marketCap)} · Pulse <span className={pulseColor(r.pulse)}>{r.pulse.toFixed(1)}</span> · {r.verified}/{r.contracts} verified
                    </span>
                    <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] ${s.cls}`}>{s.text}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
