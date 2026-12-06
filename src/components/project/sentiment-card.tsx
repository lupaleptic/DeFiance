import type { SentimentInfo } from "@/lib/types";
import { grouped, shortDate, weekday } from "@/lib/format";
import { Arrow, Card, Label } from "../ui";

export function moodOf(score: number) {
  if (score >= 65) return { word: "BULLISH", cls: "text-up" };
  if (score >= 45) return { word: "NEUTRAL", cls: "text-ink" };
  return { word: "BEARISH", cls: "text-down" };
}

/** Posts, comments, headlines and tagged messages read for this score. */
function mentions(s: SentimentInfo) {
  const src = s.sources;
  return (src.comments?.comments ?? 0) + (src.news?.comments ?? 0);
}

const PARAMETERS =
  "DeFiance Sentiment, 0–100, updated daily. Weighted from community votes, what people post and comment on social platforms, how traders tag their posts, and the tone of news coverage. Each post and headline is read and rated by AI. 65+ is bullish, below 45 is bearish.";

/**
 * Same layout as the Social presence card: date, one headline number,
 * mentions and the mood word. How the score is built is explained once,
 * generically, not per source.
 */
export function SentimentCard({ sentiment }: { sentiment: SentimentInfo | null | undefined }) {
  const s = sentiment;
  const score = s?.score ?? null;
  const mood = score !== null ? moodOf(score) : null;
  const delta = score !== null && s?.previousScore != null ? score - s.previousScore : null;
  const date = s?.collectedAt ?? null;

  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="whitespace-nowrap text-sm text-ink/80">
          {date ? (
            <>
              <div>{shortDate(date)}</div>
              <div>{weekday(date)}</div>
            </>
          ) : (
            <div>–</div>
          )}
        </div>
        <div className="text-right" title={PARAMETERS}>
          <Label>Sentiment</Label>
          <div className="text-xs text-ink/80">Social, news and market mood, read by AI</div>
        </div>
      </div>

      <div className={`mt-6 text-right text-[clamp(2.75rem,4.6vw,4.5rem)] font-light tracking-tight ${mood?.cls ?? "text-line-strong"}`}>
        <span>{score ?? "–"}</span>
        {delta !== null && delta !== 0 && <Arrow up={delta > 0} />}
        <span className="ml-2 text-2xl tracking-normal text-ink">/ 100</span>
        {delta !== null && delta !== 0 && (
          <div className="text-xs tracking-normal text-muted">
            {delta > 0 ? "+" : ""}
            {delta} since yesterday
          </div>
        )}
      </div>

      <div className="mt-auto flex items-end justify-between gap-4 pt-6">
        <div>
          <Label>Mentions</Label>
          <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">{s ? grouped(mentions(s)) : "–"}</div>
        </div>
        <div
          className={`text-[clamp(2.25rem,4.4vw,4.5rem)] font-light leading-none tracking-tight ${mood?.cls ?? "text-muted"}`}
          title={mood ? undefined : "Not enough public activity yet to score this project."}
        >
          {mood?.word ?? "QUIET"}
        </div>
      </div>
    </Card>
  );
}
