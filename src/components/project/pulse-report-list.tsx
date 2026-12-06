"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReportItem } from "@/lib/types";
import { TeamEmblem } from "../team-emblem";
import { shortDate } from "@/lib/format";

/*
 * Pulse Reports: two boxes on top, the DeFiance Choice (picked by the team)
 * and the Community pick (voted by Rank 2 and 3 DeFiants in the dashboard),
 * then every other report as rows, newest first, behind a toggle.
 *
 * Votes are only counted once member accounts go live, so until then the
 * Community pick box says voting is open instead of showing a report.
 */

const ROWS = 15;

function scoreColor(score: number) {
  if (score >= 7) return "text-up";
  if (score >= 5) return "text-warn";
  return "text-down";
}

function Author({ r }: { r: ReportItem }) {
  return (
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
  );
}

function FlagButton() {
  return (
    <button
      type="button"
      className="shrink-0 rounded-full border border-line px-3 py-1 text-[11px] text-muted hover:border-down/50 hover:text-down"
      title="Flag this report for abuse, spam or undisclosed conflicts. The team reviews flags and can remove it and penalise the author."
    >
      Report
    </button>
  );
}

function Box({
  r,
  ticker,
  label,
  choice,
}: {
  r: ReportItem;
  ticker: string;
  label: string;
  choice?: boolean;
}) {
  return (
    <article
      className={`flex w-full min-w-0 flex-col border bg-panel p-5 sm:p-7 ${choice ? "border-[#e9c96f]/40" : "border-line"}`}
    >
      <div
        className={`mb-5 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-[11px] uppercase tracking-wide ${
          choice ? "bg-[#e9c96f]/12 text-[#e9c96f]" : "bg-chip text-ink/80"
        }`}
      >
        {choice && <TeamEmblem />}
        {label}
      </div>
      <div className="flex items-start justify-between gap-4">
        <span
          className={`text-6xl font-extralight leading-none tracking-tight ${scoreColor(r.score)}`}
        >
          {r.score.toFixed(1)}
        </span>
        <FlagButton />
      </div>
      <h3 className="mt-6 text-xl font-light uppercase leading-snug">
        {r.title}
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-ink/80">{r.body}</p>
      <div className="mt-auto pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-sm">
          <Author r={r} />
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
  );
}

function CommunityPick() {
  return (
    <div className="flex w-full min-w-0 flex-col border border-dashed border-line-strong bg-panel/60 p-5 sm:p-7">
      <div className="mb-5 inline-flex items-center gap-1.5 self-start rounded-full bg-chip px-3 py-1 text-[11px] uppercase tracking-wide text-ink/80">
        Community pick
      </div>
      <div className="text-6xl font-extralight leading-none tracking-tight text-faint">
        –
      </div>
      <h3 className="mt-6 text-xl font-light uppercase leading-snug">
        Voting is open
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-ink/80">
        Rank 2 and 3 DeFiants vote for the best report on each project from
        their dashboard. The most voted report shows here, and DeFiance awards
        it along with the DeFiance Choice.
      </p>
      <div className="mt-auto pt-8">
        <Link
          href="/dashboard/reports"
          className="inline-flex rounded-md bg-ink px-4 py-2 text-sm text-bg hover:bg-ink/90"
        >
          Vote in your dashboard
        </Link>
      </div>
    </div>
  );
}

function Row({ r, ticker }: { r: ReportItem; ticker: string }) {
  return (
    <li className="flex gap-5 py-5 sm:gap-7">
      <span
        className={`w-14 shrink-0 text-3xl font-extralight leading-none tracking-tight sm:w-16 ${scoreColor(r.score)}`}
      >
        {r.score.toFixed(1)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <h4 className="text-sm font-medium uppercase leading-snug tracking-wide">
            {r.title}
          </h4>
          <FlagButton />
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-ink/75">{r.body}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <Author r={r} />
          <span>{shortDate(r.date)}</span>
          <span className={r.holdsToken ? "text-warn" : ""}>
            {r.holdsToken
              ? `Discloses holding ${ticker}`
              : `No ${ticker} position disclosed`}
          </span>
        </div>
      </div>
    </li>
  );
}

export function PulseReportList({
  reports: sorted,
  ticker,
}: {
  reports: ReportItem[];
  ticker: string;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(ROWS);

  if (sorted.length === 0) {
    return (
      <div className="min-w-0 lg:col-span-8">
        <p className="border border-line bg-panel p-7 text-sm text-muted">
          No Pulse Reports yet. Rank 2 DeFiants can write the first one.
        </p>
      </div>
    );
  }

  const choice = sorted.find((r) => r.choice) ?? sorted[0];
  const rest = sorted.filter((r) => r !== choice);
  const shown = rest.slice(0, rows);
  const left = rest.length - shown.length;

  // Rendered inside the Pulse grid: the two picks sit beside the summary box
  // at the same height, and the full list spans the whole width below.
  return (
    <>
      <div className="flex min-w-0 lg:col-span-4">
        <Box r={choice} ticker={ticker} label="DeFiance Choice" choice />
      </div>
      <div className="flex min-w-0 lg:col-span-4">
        <CommunityPick />
      </div>

      {rest.length > 0 && (
        <div className="min-w-0 lg:col-span-12">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex w-full items-center justify-between border border-line bg-panel px-5 py-4 text-sm hover:border-line-strong sm:px-7"
          >
            <span>
              {open ? "Hide" : "Show"} all reports{" "}
              <span className="text-muted">
                ({rest.length} more, newest first)
              </span>
            </span>
            <svg
              viewBox="0 0 16 16"
              className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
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
          {open && (
            <div className="border border-t-0 border-line bg-panel px-5 sm:px-7">
              <ul className="divide-y divide-line">
                {shown.map((r) => (
                  <Row key={r.id} r={r} ticker={ticker} />
                ))}
              </ul>
              {left > 0 && (
                <div className="flex justify-center border-t border-line py-4">
                  <button
                    type="button"
                    onClick={() => setRows((n) => n + ROWS)}
                    className="rounded-full border border-line-strong px-5 py-2 text-sm text-ink/90 hover:border-ink/40"
                  >
                    Load {Math.min(ROWS, left)} more{" "}
                    <span className="text-muted">({left} left)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
