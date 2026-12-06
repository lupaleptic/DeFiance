import type { RatedText, SentimentInfo } from "@/lib/types";
import { compact, shortDate, weekday } from "@/lib/format";
import { Card, Label } from "../ui";

export function moodOf(score: number) {
  if (score >= 65) return { word: "BULLISH", cls: "text-up" };
  if (score >= 45) return { word: "NEUTRAL", cls: "text-ink" };
  return { word: "BEARISH", cls: "text-down" };
}

/** Mood sources with enough data (activity is shown but not scored). */
const moodCount = (s: SentimentInfo) => s.parts.filter((p) => p.weight > 0).length;

const barColor = (v: number) => (v >= 65 ? "bg-up" : v >= 45 ? "bg-ink/70" : "bg-down");

/** What each source contributed, in plain words, even when it couldn't be scored. */
function sourceLines(s: SentimentInfo["sources"]) {
  const out: string[] = [];
  if (s.coingecko?.watchlist) out.push(`${compact(s.coingecko.watchlist)} CoinGecko watchlists`);
  if (s.telegram?.members) out.push(`${compact(s.telegram.members)} on Telegram${s.telegram.online ? ` · ${compact(s.telegram.online)} online` : ""}`);
  if (s.discord) out.push(`${compact(s.discord.members)} on Discord${s.discord.online ? ` · ${compact(s.discord.online)} online` : ""}`);
  if (s.stocktwits?.messages) out.push(`${s.stocktwits.messages} StockTwits posts`);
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
  const NAMES: Record<string, string> = { "t.me": "Telegram", "discord.com": "Discord", "www.reddit.com": "Reddit", "api.stocktwits.com": "StockTwits", "public.api.bsky.app": "Bluesky" };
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
                <span className={`block h-1 ${p.weight > 0 ? barColor(p.value) : "bg-line-strong"}`} style={{ width: `${p.value}%` }} />
              </span>
              <span className="text-right text-ink/80">{p.value}</span>
            </li>
          ))}
        </ul>
      )}

      {s?.sources.comments && s.sources.comments.comments > 0 && <CommentMood r={s.sources.comments} />}
      {s?.sources.news && s.sources.news.comments > 0 && <CommentMood r={s.sources.news} news />}

      <div className="mt-auto pt-6 text-[11px] leading-relaxed text-faint">
        {lines.length > 0 && <div className="text-muted">{lines.join(" · ")}</div>}
        <div className="mt-1">
          {s?.confidence === "insufficient"
            ? `A score needs two mood sources: CoinGecko votes, Telegram reactions (where 👎 is allowed), StockTwits tags, rated comments or news. ${
                moodCount(s) === 1 ? "One was found on this run." : "None had enough data on this run."
              }${waiting.length ? ` Not connected yet: ${waiting.join(", ")}.` : ""}`
            : s?.confidence === "low"
              ? "Low confidence: based on two mood sources. Activity is shown but not scored."
              : s
                ? "Votes, reactions and comment mood, weighted. Not verified by members."
                : "Sentiment appears after the next collection run."}
        </div>
      </div>
    </Card>
  );
}

/** Share of good / bad comments, with one example of each. */
const PLATFORM: Record<string, string> = { telegram: "Telegram", reddit: "Reddit", stocktwits: "StockTwits", bluesky: "Bluesky", news: "Google News" };

function CommentMood({ r, news = false }: { r: RatedText; news?: boolean }) {
  const where = Object.entries(r.platforms)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .map(([k, n]) => `${PLATFORM[k] ?? k} ${n}`)
    .join(" · ");
  const pct = (n: number) => Math.round((n / r.comments) * 100);
  const good = r.examples?.good[0];
  const bad = r.examples?.bad[0];
  return (
    <div className="mt-6 border-t border-line pt-4 text-xs">
      <div className="flex flex-wrap justify-between gap-2 text-muted">
        <span>
          {news ? `${r.comments} news headlines, last 5 days` : `${r.comments} comments`}{" "}
          {r.method === "claude" ? "read by AI" : "scanned for mood words (rough; AI reading needs an API key)"}
          {news ? "" : ` · ${where}`}
        </span>
        <span>
          <span className="text-up">{pct(r.positive)}% good</span> · <span className="text-down">{pct(r.negative)}% bad</span>
        </span>
      </div>
      {[good && { q: good, cls: "border-up/50" }, bad && { q: bad, cls: "border-down/50" }]
        .filter((x): x is { q: NonNullable<typeof good>; cls: string } => Boolean(x))
        .map(({ q, cls }) => (
          <a
            key={q.url}
            href={q.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 block border-l-2 pl-3 leading-relaxed text-ink/80 hover:text-ink ${cls}`}
          >
            &ldquo;{q.text}&rdquo;
            {q.platform && <span className="ml-1 text-faint">· {PLATFORM[q.platform]}</span>}
          </a>
        ))}
    </div>
  );
}
