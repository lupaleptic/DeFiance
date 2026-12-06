import type { SentimentInfo } from "@/lib/types";
import { compact, shortDate, weekday } from "@/lib/format";
import { Card, Label } from "../ui";

export function moodOf(score: number) {
  if (score >= 65) return { word: "BULLISH", cls: "text-up" };
  if (score >= 45) return { word: "NEUTRAL", cls: "text-ink" };
  return { word: "BEARISH", cls: "text-down" };
}

const barColor = (v: number) => (v >= 65 ? "bg-up" : v >= 45 ? "bg-ink/70" : "bg-down");

/** What each source contributed, in plain words, even when it couldn't be scored. */
function sourceLines(s: SentimentInfo["sources"]) {
  const out: string[] = [];
  if (s.coingecko?.watchlist) out.push(`${compact(s.coingecko.watchlist)} CoinGecko watchlists`);
  if (s.telegram?.members) out.push(`${compact(s.telegram.members)} on Telegram${s.telegram.online ? ` · ${compact(s.telegram.online)} online` : ""}`);
  if (s.discord) out.push(`${compact(s.discord.members)} on Discord${s.discord.online ? ` · ${compact(s.discord.online)} online` : ""}`);
  if (s.reddit) out.push(`${s.reddit.comments} Reddit comments read`);
  return out;
}

/**
 * DeFiance Sentiment: computed by us from public sources, with every input
 * shown. Fewer than two usable sources means no score, only what we found.
 */
export function SentimentCard({ sentiment }: { sentiment: SentimentInfo | null | undefined }) {
  const s = sentiment;
  const mood = s?.score !== null && s?.score !== undefined ? moodOf(s.score) : null;
  const lines = s ? sourceLines(s.sources) : [];
  const NAMES: Record<string, string> = { "t.me": "Telegram", "discord.com": "Discord", "www.reddit.com": "Reddit" };
  const waiting = (s?.unreachable ?? []).map((h) => NAMES[h] ?? h);

  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="whitespace-nowrap text-sm text-ink/80">
          {s ? (
            <>
              <div>{shortDate(s.collectedAt)}</div>
              <div>{weekday(s.collectedAt)}</div>
            </>
          ) : (
            <div>Not collected yet</div>
          )}
        </div>
        <div className="text-right">
          <Label>DeFiance Sentiment</Label>
          <div className="text-xs text-ink/80">Computed from public sources</div>
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div className={`text-[clamp(3.5rem,6vw,6rem)] font-extralight leading-none tracking-tighter ${mood ? "" : "text-line-strong"}`}>
          {s?.score ?? "–"}
        </div>
        <div className={`pb-1 text-right text-[clamp(1.6rem,2.6vw,2.6rem)] font-light leading-none tracking-tight ${mood?.cls ?? "text-muted"}`}>
          {mood?.word ?? (waiting.length ? "WAITING FOR SOURCES" : "NOT ENOUGH DATA")}
        </div>
      </div>

      {s && s.parts.length > 0 && (
        <ul className="mt-6 space-y-2.5">
          {s.parts.map((p) => (
            <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_88px_28px] items-center gap-3 text-xs">
              <span className="truncate text-muted">
                {p.label}
                {p.sample ? <span className="text-faint"> · {compact(p.sample)}</span> : null}
              </span>
              <span className="h-1 bg-line">
                <span className={`block h-1 ${barColor(p.value)}`} style={{ width: `${p.value}%` }} />
              </span>
              <span className="text-right text-ink/80">{p.value}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-6 text-[11px] leading-relaxed text-faint">
        {lines.length > 0 && <div className="text-muted">{lines.join(" · ")}</div>}
        <div className="mt-1">
          {s?.confidence === "insufficient"
            ? waiting.length
              ? `Not connected yet: ${waiting.join(", ")}. A score needs at least two sources; only CoinGecko was available on this run.`
              : "We show a score once at least two sources have enough data."
            : s?.confidence === "low"
              ? "Low confidence: based on two sources."
              : s
                ? "Votes, reactions and comment mood, weighted. Not verified by members."
                : "Sentiment appears after the next collection run."}
        </div>
      </div>
    </Card>
  );
}
