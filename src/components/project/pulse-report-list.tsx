"use client";

import { useState } from "react";
import type { ReportItem } from "@/lib/types";
import { TeamEmblem } from "../team-emblem";
import { shortDate } from "@/lib/format";

/* Pulse Reports, a page at a time: the first few, then "Show more". */

const FIRST = 6;
const STEP = 10;

function scoreColor(score: number) {
  if (score >= 7) return "text-up";
  if (score >= 5) return "text-warn";
  return "text-down";
}

export function PulseReportList({
  reports: sorted,
  ticker,
}: {
  reports: ReportItem[];
  ticker: string;
}) {
  const [count, setCount] = useState(FIRST);
  const shown = sorted.slice(0, count);
  const left = sorted.length - shown.length;
  return (
    <div className="min-w-0 lg:col-span-8">
      <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
        {sorted.length === 0 && (
          <p className="border border-line bg-panel p-7 text-sm text-muted md:col-span-2">
            No Pulse Reports yet. Rank 2 DeFiants can write the first one.
          </p>
        )}
        {shown.map((r, i) => (
          <article
            key={r.id}
            className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${i === 0 && shown.length % 2 === 1 ? "md:col-span-2" : ""}`}
          >
            <div className="flex items-start justify-between gap-4">
              <span
                className={`text-6xl font-extralight leading-none tracking-tight ${scoreColor(r.score)}`}
              >
                {r.score.toFixed(1)}
              </span>
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1 text-[11px] text-muted hover:border-down/50 hover:text-down"
                title="Flag this report for abuse, spam or undisclosed conflicts. The team reviews flags and can remove it and penalise the author."
              >
                Report
              </button>
            </div>
            <h3 className="mt-6 text-xl font-light uppercase leading-snug">
              {r.title}
            </h3>
            {r.body && (
              <p className="mt-3 text-sm leading-relaxed text-ink/80">
                {r.body}
              </p>
            )}
            <div className="mt-auto pt-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-sm">
                <span>
                  <span className="font-semibold">{r.author.handle}</span>
                  {r.author.team && <TeamEmblem className="ml-1.5" />}
                  {!r.author.team && (
                    <span className="ml-2 text-xs text-muted">
                      Rank {r.author.tier} · rep{" "}
                      {r.author.reputation.toLocaleString("en-US")}
                    </span>
                  )}
                </span>
                <span className="text-muted">{shortDate(r.date)}</span>
              </div>
              <div
                className={`mt-3 text-xs ${r.holdsToken ? "text-warn" : "text-muted"}`}
              >
                {r.holdsToken
                  ? `Discloses holding ${ticker}`
                  : `No ${ticker} position disclosed`}
              </div>
            </div>
          </article>
        ))}
      </div>
      {(left > 0 || count > FIRST) && (
        <div className="mt-6 flex justify-center gap-3">
          {left > 0 && (
            <button
              type="button"
              onClick={() => setCount((c) => c + STEP)}
              className="flex items-center gap-2 rounded-full border border-line-strong px-5 py-2 text-sm text-ink/90 hover:border-ink/40"
            >
              Show {Math.min(STEP, left)} more reports
              <span className="text-muted">({left} left)</span>
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden
              >
                <path
                  d="M4 6l4 4 4-4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
          {count > FIRST && (
            <button
              type="button"
              onClick={() => setCount(FIRST)}
              className="rounded-full px-4 py-2 text-sm text-muted hover:text-ink"
            >
              Show less
            </button>
          )}
        </div>
      )}
    </div>
  );
}
