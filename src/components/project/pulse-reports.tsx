import Link from "next/link";
import type { PulseSummary, ReportItem } from "@/lib/types";
import { TeamEmblem } from "../team-emblem";
import { shortDate } from "@/lib/format";

const bands = ["8–10", "6–8", "4–6", "2–4", "0–2"];
const bandColors = ["bg-up", "bg-up/60", "bg-warn", "bg-[#ff7a1f]", "bg-down"];

function scoreColor(score: number) {
  if (score >= 7) return "text-up";
  if (score >= 5) return "text-warn";
  return "text-down";
}

const EMPTY: PulseSummary = { score: 0, reviews: 0, distribution: [0, 0, 0, 0, 0], holderShare: 0 };

export function PulseReports({ pulse: given, reports, ticker }: { pulse?: PulseSummary; reports: ReportItem[]; ticker: string }) {
  const pulse = given ?? EMPTY;
  const max = Math.max(...pulse.distribution, 1);
  const sorted = [...reports].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Summary */}
      <div className="flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 lg:col-span-4">
        <div className="flex items-end gap-3">
          <span className={`text-[7rem] font-extralight leading-[0.8] tracking-tighter ${given ? "" : "text-line-strong"}`}>
            {given ? pulse.score.toFixed(1) : "–"}
          </span>
          <span className="pb-1 text-2xl font-light text-muted">/ 10</span>
        </div>
        <p className="mt-4 text-sm text-muted">
          From <span className="text-ink">{pulse.reviews} Pulse Reports</span>. Scores are weighted by each author&apos;s accuracy record
          once they have one, never by likes.
        </p>

        <ul className="mt-8 space-y-2.5" aria-label="Score distribution">
          {pulse.distribution.map((count, i) => (
            <li key={bands[i]} className="grid grid-cols-[44px_1fr_28px] items-center gap-3 text-xs">
              <span className="text-muted">{bands[i]}</span>
              <span className="h-1.5 bg-line">
                <span className={`block h-full ${bandColors[i]}`} style={{ width: `${(count / max) * 100}%` }} />
              </span>
              <span className="text-right text-ink/80">{count}</span>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-xs leading-relaxed text-faint">
          Reports are not reviewed before they go live. Flag one if it&apos;s abusive or misleading; the team removes it and
          penalises or bans the author.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-6 text-sm">
          <div>
            <div className="text-2xl font-light">{given ? `${Math.round(pulse.holderShare * 100)}%` : "–"}</div>
            <div className="text-xs text-muted">of authors hold {ticker}</div>
          </div>
          <div>
            <div className="text-2xl font-light">Rank 2+</div>
            <div className="text-xs text-muted">required to write</div>
          </div>
        </div>

        <div className="mt-auto pt-8">
          <button type="button" className="w-full rounded-md bg-ink py-2.5 text-sm text-bg hover:bg-ink/90">
            Write a Pulse Report
          </button>
        </div>
      </div>

      {/* Reports */}
      <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2 lg:col-span-8">
        {sorted.length === 0 && (
          <p className="border border-line bg-panel p-7 text-sm text-muted md:col-span-2">No Pulse Reports yet. Rank 2 DeFiants can write the first one.</p>
        )}
        {sorted.map((r, i) => (
          <article
            key={r.id}
            className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${i === 0 && sorted.length % 2 === 1 ? "md:col-span-2" : ""}`}
          >
            <div className="flex items-start justify-between gap-4">
              <span className={`text-6xl font-extralight leading-none tracking-tight ${scoreColor(r.score)}`}>{r.score.toFixed(1)}</span>
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1 text-[11px] text-muted hover:border-down/50 hover:text-down"
                title="Flag this report for abuse, spam or undisclosed conflicts. The team reviews flags and can remove it and penalise the author."
              >
                Report
              </button>
            </div>
            <h3 className="mt-6 text-xl font-light uppercase leading-snug">{r.title}</h3>
            {r.body && <p className="mt-3 text-sm leading-relaxed text-ink/80">{r.body}</p>}
            {r.sources && r.sources.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                {r.sources.map((s) => (
                  <li key={s.url} className="min-w-0">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words text-faint hover:text-ink">
                      {s.label} ↗
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-auto pt-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-sm">
                <span>
                  <span className="font-semibold">{r.author.handle}</span>
                  {r.author.team && <TeamEmblem className="ml-1.5" />}
                  {r.author.team ? (
                    <Link href="/about#special-squad" className="ml-2 text-xs text-muted hover:text-ink">
                      Special Squad
                    </Link>
                  ) : (
                    <span className="ml-2 text-xs text-muted">
                      Rank {r.author.tier} · rep {r.author.reputation.toLocaleString("en-US")}
                    </span>
                  )}
                </span>
                <span className="text-muted">{shortDate(r.date)}</span>
              </div>
              <div className={`mt-3 text-xs ${r.holdsToken ? "text-warn" : "text-muted"}`}>
                {r.holdsToken ? `Discloses holding ${ticker}` : `No ${ticker} position disclosed`}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
