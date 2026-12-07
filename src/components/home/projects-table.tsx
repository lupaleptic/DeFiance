"use client";

import Link from "next/link";
import { useState } from "react";
import type { Cohort } from "@/lib/types";
import { compact, price } from "@/lib/format";
import { Arrow } from "../ui";

export interface ProjectRow {
  slug: string;
  name: string;
  ticker: string;
  category: string;
  cohort: Cohort;
  rank: number | null;
  image: string | null;
  gradient: [string, string];
  price: number;
  change24h: number;
  change7d: number | null;
  marketCap: number;
  volume24h: number;
  /** Last 7 days of prices, downsampled, for the sparkline. */
  spark: number[];
  verified: number;
  contracts: number;
  native: boolean;
}

const filters: { id: "all" | Cohort; label: string }[] = [
  { id: "all", label: "All" },
  { id: "top", label: "Top 100" },
  { id: "mid", label: "Rising DeFi" },
  { id: "early", label: "Early & meme" },
];

function Spark({ points, up }: { points: number[]; up: boolean }) {
  if (points.length < 2) return <span className="text-xs text-faint">–</span>;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const d = points.map((p, i) => `${(i / (points.length - 1)) * 100},${28 - ((p - min) / span) * 26}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" className="ml-auto h-8 w-28" preserveAspectRatio="none" aria-hidden>
      <polyline points={d} fill="none" stroke={up ? "#1fe07a" : "#ff2d1f"} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Logo({ image, gradient, ticker, size = 40 }: { image: string | null; gradient: [string, string]; ticker: string; size?: number }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-full bg-chip object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full text-[10px] text-white"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})` }}
      aria-hidden
    >
      {ticker.slice(0, 4)}
    </span>
  );
}

const cols = "lg:grid-cols-[48px_minmax(0,2.2fr)_1.3fr_1fr_1fr_1fr_1fr]";

export function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const shown = (filter === "all" ? rows : rows.filter((r) => r.cohort === filter)).sort((a, b) => b.marketCap - a.marketCap);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter projects">
        {filters.map((f) => {
          const count = f.id === "all" ? rows.length : rows.filter((r) => r.cohort === f.id).length;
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
        <div className={`hidden gap-4 border-b border-line px-6 py-3 text-xs text-muted lg:grid ${cols}`}>
          <span>#</span>
          <span>Project</span>
          <span className="text-right">Price · 24h</span>
          <span className="text-right">7 days</span>
          <span className="text-right">Market cap</span>
          <span className="text-right">Volume 24h</span>
          <span className="text-right">Addresses</span>
        </div>
        <ul className="divide-y divide-line">
          {shown.map((r) => {
            const up = r.change24h >= 0;
            const up7 = (r.change7d ?? (r.spark.length > 1 ? r.spark[r.spark.length - 1] - r.spark[0] : 0)) >= 0;
            return (
              <li key={r.slug}>
                <Link
                  href={`/projects/${r.slug}`}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-chip/50 sm:px-6 ${cols}`}
                >
                  <span className="hidden text-sm text-faint lg:block">{r.rank ?? "new"}</span>
                  <span className="flex min-w-0 items-center gap-4">
                    <Logo image={r.image} gradient={r.gradient} ticker={r.ticker} />
                    <span className="min-w-0">
                      <span className="block truncate font-light uppercase tracking-wide">
                        {r.name} <span className="normal-case tracking-normal text-muted">{r.ticker}</span>
                      </span>
                      <span className="block truncate text-xs text-muted">{r.category}</span>
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-right text-sm">
                    {price(r.price)}{" "}
                    <span className={up ? "text-up" : "text-down"}>
                      {Math.abs(r.change24h).toFixed(1)}%<Arrow up={up} />
                    </span>
                  </span>
                  <span className="hidden lg:block">
                    <Spark points={r.spark} up={up7} />
                  </span>
                  <span className="hidden text-right text-sm lg:block">${compact(r.marketCap)}</span>
                  <span className="hidden text-right text-sm lg:block">${compact(r.volume24h)}</span>
                  <span className="hidden text-right text-sm lg:block">
                    {r.native ? (
                      <span className="text-xs text-faint">Native coin</span>
                    ) : (
                      <>
                        {r.verified} <span className="text-faint">/ {r.contracts} verified</span>
                      </>
                    )}
                  </span>
                  <span className="col-span-2 text-xs text-muted lg:hidden">
                    ${compact(r.marketCap)} cap · ${compact(r.volume24h)} vol ·{" "}
                    {r.native ? "native coin" : `${r.verified}/${r.contracts} addresses verified`}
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
