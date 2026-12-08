"use client";

import { setVote, useDashboard } from "./store";

export interface VoteReport {
  id: string;
  title: string;
  excerpt: string;
  score: number;
  author: string;
  choice: boolean;
}

export interface VoteProject {
  slug: string;
  name: string;
  ticker: string;
  reports: VoteReport[];
}

/*
 * One vote per project for the most useful Pulse Report. The most voted report
 * becomes the Community pick on the project page. Votes stay in this browser
 * until member accounts go live; Special Squad votes won't count.
 */
export function VoteList({
  slug,
  reports,
}: {
  slug: string;
  reports: VoteReport[];
}) {
  const { votes } = useDashboard();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {reports.map((r) => {
        const mine = votes[slug] === r.id;
        return (
          <li
            key={r.id}
            className={`flex items-start gap-4 py-4 ${mine ? "bg-up/5" : ""}`}
          >
            <span className="w-10 shrink-0 pl-1 text-xl font-extralight tabular-nums text-ink/80">
              {r.score.toFixed(1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium uppercase tracking-wide">
                {r.title}
                {r.choice && (
                  <span className="ml-2 align-middle text-[10px] text-[#e9c96f]">
                    DeFiance Choice
                  </span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-ink/70">
                {r.excerpt}
              </p>
              <div className="mt-1 text-xs text-muted">{r.author}</div>
            </div>
            <button
              type="button"
              onClick={() => setVote(slug, mine ? null : r.id)}
              aria-pressed={mine}
              className={`mr-1 shrink-0 rounded-md px-4 py-1.5 text-xs ${
                mine ? "bg-up text-bg" : "bg-ink text-bg hover:bg-ink/85"
              }`}
            >
              {mine ? "Voted ✓" : "Vote"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
