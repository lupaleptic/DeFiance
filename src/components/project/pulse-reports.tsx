import type { PulseSummary, ReportItem } from "@/lib/types";
import { PulseReportList } from "./pulse-report-list";

const bands = ["8–10", "6–8", "4–6", "2–4", "0–2"];
const bandColors = ["bg-up", "bg-up/60", "bg-warn", "bg-[#ff7a1f]", "bg-down"];

const EMPTY: PulseSummary = { score: 0, reviews: 0, distribution: [0, 0, 0, 0, 0], holderShare: 0 };

export function PulseReports({
  pulse: given,
  reports,
  ticker,
  slug,
}: {
  pulse?: PulseSummary;
  reports: ReportItem[];
  ticker: string;
  slug?: string;
}) {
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
      <PulseReportList reports={sorted} ticker={ticker} slug={slug} />
    </div>
  );
}
