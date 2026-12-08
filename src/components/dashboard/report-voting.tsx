"use client";

import { useState } from "react";
import { defiantName } from "@/lib/me";
import { setVote, useDashboard, useMe } from "./store";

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
 * Rank 2 and 3 DeFiants vote for the best Pulse Report on each project, one
 * vote per project. The most voted report becomes the Community pick on the
 * project page, and DeFiance awards it with the DeFiance Choice. Votes stay in
 * this browser until member accounts go live; Special Squad votes won't count.
 */
export function ReportVoting({ projects }: { projects: VoteProject[] }) {
  const me = useMe();
  const { votes } = useDashboard();
  const [slug, setSlug] = useState(projects[0]?.slug ?? "");
  const project = projects.find((p) => p.slug === slug);
  const canVote = me.status === "active" && me.tier >= 2;
  const single = projects.length === 1;
  const voted = single
    ? Number(Boolean(votes[projects[0].slug]))
    : projects.filter((p) => votes[p.slug]).length;

  return (
    <section
      id="vote"
      className="scroll-mt-24 border border-line bg-panel p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-light uppercase tracking-wide">
          Vote for the best report
        </h3>
        <span
          className={`text-xs ${single ? (voted ? "text-up" : "text-muted") : "text-muted"}`}
        >
          {single
            ? voted
              ? "Voted ✓"
              : "Not voted yet"
            : `${voted} of ${projects.length} projects voted`}
        </span>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink/75">
        One vote per project for the report you found most useful. The most
        voted report becomes the Community pick on the project page, and
        DeFiance awards it along with the DeFiance Choice. You can change your
        vote any time, and you can&apos;t vote for your own report. You need to
        vote here before you can save your own report.
      </p>
      <p className="mt-2 text-xs text-muted">
        Votes are kept in this browser until member accounts go live. Special
        Squad votes won&apos;t count toward the Community pick.
      </p>

      {!canVote ? (
        <p className="mt-6 text-sm text-muted">Voting opens at Rank 2.</p>
      ) : (
        <>
          {!single && (
            <label className="mt-6 grid max-w-sm gap-2 text-xs text-muted">
              Project
              <select
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-line-strong focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.ticker}){votes[p.slug] ? " ✓" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          {project && (
            <ul className="mt-6 max-h-[560px] divide-y divide-line overflow-y-auto border-y border-line">
              {project.reports
                .filter((r) => r.author !== defiantName(me.number))
                .map((r) => {
                  const mine = votes[project.slug] === r.id;
                  return (
                    <li key={r.id} className="flex items-start gap-4 py-4">
                      <span className="w-10 shrink-0 text-xl font-extralight tabular-nums text-ink/80">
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
                        <p className="mt-1 text-sm text-ink/70">{r.excerpt}</p>
                        <div className="mt-1 text-xs text-muted">
                          {r.author}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setVote(project.slug, mine ? null : r.id)
                        }
                        aria-pressed={mine}
                        className={`shrink-0 rounded-full border px-4 py-1.5 text-xs ${
                          mine
                            ? "border-up/50 bg-up/10 text-up"
                            : "border-line-strong text-ink/80 hover:border-ink/40"
                        }`}
                      >
                        {mine ? "Your vote ✓" : "Vote"}
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
