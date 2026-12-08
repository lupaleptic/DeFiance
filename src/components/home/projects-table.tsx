"use client";

import Link from "next/link";
import { useState } from "react";
import type { Cohort } from "@/lib/types";
import { price, shortDate } from "@/lib/format";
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
  marketCap: number;
  /** Contract addresses and official accounts confirmed, out of all of them. */
  validated: number;
  checks: number;
  /** Average Pulse Report score and how many reports. */
  pulse: number | null;
  reports: number;
  /** Date of the newest announcement, event or alert. */
  latest: string | null;
  isNew: boolean;
}

const filters: { id: "all" | Cohort; label: string }[] = [
  { id: "all", label: "All" },
  { id: "top", label: "Top 100" },
  { id: "mid", label: "Rising DeFi" },
  { id: "early", label: "Early & meme" },
];

export function Logo({
  image,
  gradient,
  ticker,
  size = 40,
}: {
  image: string | null;
  gradient: [string, string];
  ticker: string;
  size?: number;
}) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full bg-chip object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full text-[10px] text-white"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})`,
      }}
      aria-hidden
    >
      {ticker.slice(0, 4)}
    </span>
  );
}

const cols = "lg:grid-cols-[48px_minmax(0,2.2fr)_1.2fr_1fr_1fr_1fr]";

type Sort = "rank" | "az";

export function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [sort, setSort] = useState<Sort>("rank");
  const shown = (
    filter === "all" ? rows : rows.filter((r) => r.cohort === filter)
  ).sort((a, b) =>
    sort === "az"
      ? a.name.localeCompare(b.name, "en", { sensitivity: "base" })
      : b.marketCap - a.marketCap,
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Filter projects"
        >
          {filters.map((f) => {
            const count =
              f.id === "all"
                ? rows.length
                : rows.filter((r) => r.cohort === f.id).length;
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
                {f.label}{" "}
                <span className={active ? "text-bg/60" : "text-faint"}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div
          className="flex gap-1 rounded-md bg-chip p-1 text-xs"
          aria-label="Sort projects"
        >
          {(
            [
              ["rank", "By size"],
              ["az", "A to Z"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sort === id}
              onClick={() => setSort(id)}
              className={`rounded px-3 py-1 ${sort === id ? "bg-ink text-bg" : "text-ink/80 hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-line bg-panel">
        <div
          className={`hidden gap-4 border-b border-line px-6 py-3 text-xs text-muted lg:grid ${cols}`}
        >
          <span>#</span>
          <span>Project</span>
          <span>Validated</span>
          <span className="text-right">Pulse score</span>
          <span className="text-right">Latest news</span>
          <span className="text-right">Price · 24h</span>
        </div>
        <ul className="divide-y divide-line">
          {shown.map((r) => {
            const up = r.change24h >= 0;
            const pct = r.checks ? (r.validated / r.checks) * 100 : 0;
            return (
              <li key={r.slug}>
                <Link
                  href={`/projects/${r.slug}`}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-chip/50 sm:px-6 ${cols}`}
                >
                  <span className="hidden text-sm text-faint lg:block">
                    {r.rank ?? "new"}
                  </span>
                  <span className="flex min-w-0 items-center gap-4">
                    <Logo
                      image={r.image}
                      gradient={r.gradient}
                      ticker={r.ticker}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-light uppercase tracking-wide">
                        {r.name}{" "}
                        <span className="normal-case tracking-normal text-muted">
                          {r.ticker}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {r.category}
                        {r.isNew && (
                          <span className="text-new"> · New listing</span>
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="hidden min-w-0 lg:block">
                    <span className="text-sm">
                      {r.validated}{" "}
                      <span className="text-faint">/ {r.checks}</span>
                    </span>
                    <span className="mt-1.5 block h-[3px] w-full max-w-[160px] bg-line">
                      <span
                        className="block h-full bg-up"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </span>
                  <span className="hidden text-right text-sm lg:block">
                    {r.pulse !== null ? (
                      <>
                        {r.pulse.toFixed(1)}{" "}
                        <span className="text-xs text-faint">
                          · {r.reports} reports
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-faint">No reports yet</span>
                    )}
                  </span>
                  <span className="hidden text-right text-sm lg:block">
                    {r.latest ? (
                      <span className="text-ink/80">{shortDate(r.latest)}</span>
                    ) : r.isNew ? (
                      <span className="text-xs text-new">Gathering data</span>
                    ) : (
                      <span className="text-xs text-faint">–</span>
                    )}
                  </span>
                  <span className="whitespace-nowrap text-right text-xs text-muted">
                    {price(r.price)}{" "}
                    <span className={up ? "text-up" : "text-down"}>
                      {Math.abs(r.change24h).toFixed(1)}%<Arrow up={up} />
                    </span>
                  </span>
                  <span className="col-span-2 text-xs text-muted lg:hidden">
                    {r.validated}/{r.checks} validated ·{" "}
                    {r.pulse !== null
                      ? `Pulse ${r.pulse.toFixed(1)}`
                      : "no reports yet"}
                    {r.latest ? ` · news ${shortDate(r.latest)}` : ""}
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
