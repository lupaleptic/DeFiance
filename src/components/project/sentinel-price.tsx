"use client";

/**
 * Price and price movement from Sentinel: live perpetual futures price, the
 * confirmed direction on each of Sentinel's timeframes, and how far price has
 * moved since the current trend was confirmed. Worked out in the visitor's
 * browser exactly as Sentinel's web edition does (see src/lib/sentinel).
 */
import { useMemo, useState, type ReactNode } from "react";
import { DEFAULT_TIMEFRAME, marketTicker, SENTINEL_URL, TF_LABEL, TIMEFRAMES, type Timeframe } from "@/lib/sentinel/config";
import type { Candle, IndicatorState } from "@/lib/sentinel/candles";
import type { TrendEvent } from "@/lib/sentinel/engine";
import { elapsedSince, nextCheck, smallerWord, SMALL_TO_LARGE, strengthWord } from "@/lib/sentinel/momentum";
import { performancePeriods } from "@/lib/sentinel/recovery";
import { dayChange, useSentinel, type TimeframeReading } from "@/lib/sentinel/use-sentinel";
import { price } from "@/lib/format";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const W = 1000;
const H = 300;
const PAD_Y = 24;
/** Candles drawn: enough to see the trend form, few enough to read. */
const SHOWN = 120;

const TONE: Record<IndicatorState, { text: string; dot: string; stroke: [string, string]; word: string }> = {
  UPTREND: { text: "text-up", dot: "bg-up", stroke: ["#14b8a6", "#1fe07a"], word: "Uptrend" },
  DOWNTREND: { text: "text-down", dot: "bg-down", stroke: ["#ff8a1f", "#ff2d1f"], word: "Downtrend" },
  "NO CONFIRMED TREND": { text: "text-info", dot: "bg-info", stroke: ["#4f6bff", "#6c8cff"], word: "No confirmed trend" },
  UNAVAILABLE: { text: "text-faint", dot: "bg-faint", stroke: ["#5c5c5c", "#9a9a9a"], word: "Unavailable" },
};

const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;

function when(ms: number, tf: Timeframe) {
  const d = new Date(ms);
  const day = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  if (tf === "1d" || tf === "3d") return `${day} ${d.getUTCFullYear()}`;
  return `${day}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}

function duration(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

function stateHeading(r: TimeframeReading) {
  if (r.state !== "UNAVAILABLE") return r.state;
  if (r.stale) return "Data delayed";
  return r.confirmError && !r.confirmed ? "Unavailable" : "Checking…";
}

export function SentinelPrice({ symbol, name, fallback }: { symbol: string; name: string; fallback: ReactNode }) {
  const [selected, setSelected] = useState<Timeframe>(DEFAULT_TIMEFRAME);
  const { now, readings, retry } = useSentinel(symbol, selected);
  const r = readings[selected];
  const ticker = marketTicker(symbol);
  const tone = TONE[r.state];
  const offline = !r.data && !!r.feed.error;
  const change = dayChange(readings["5m"].data, readings["1h"].data);

  // The sentence under the direction (Sentinel's TrendSummary): the live
  // readings of the selected timeframe and the smaller ones.
  const ladder = SMALL_TO_LARGE.slice(0, SMALL_TO_LARGE.indexOf(selected) + 1).filter((tf) => readings[tf].live);
  const line = ladder.at(-1) === selected ? ladder : [];
  const summary =
    r.state === "UNAVAILABLE"
      ? []
      : [
          strengthWord(r.state, line.length ? readings[selected].live!.score : null),
          smallerWord(r.state, line.slice(0, -1).map((tf) => ({ label: TF_LABEL[tf], score: readings[tf].live!.score }))),
          r.stale ? "Data delayed" : nextCheck(r.closedAt, now, r.forming),
        ].filter((p): p is string => !!p);

  const ref = r.reference;
  const moved = ref && r.current && !r.stale ? ((r.current.close - ref.price) / ref.price) * 100 : null;
  const unmeasured = r.state === "NO CONFIRMED TREND" && r.confirmedCurrent && !ref;
  const periods = performancePeriods(r.confirmed?.events ?? []).slice(0, 5);

  if (offline) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border border-line bg-panel px-6 py-4 text-sm" data-sentinel-offline>
          <p className="text-muted">
            Sentinel&apos;s live reading for {name} is unavailable right now. Showing the last collected price instead.
          </p>
          <button type="button" onClick={() => retry(selected)} className="rounded-md bg-chip px-4 py-2 text-ink/90 hover:bg-line">
            Retry
          </button>
        </div>
        {fallback}
      </div>
    );
  }

  return (
    <div className="border border-line bg-panel p-5 sm:p-6" data-sentinel={symbol}>
      {/* Feed and market */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-muted">
          <span className="inline-flex items-center gap-2 rounded-full bg-chip px-3 py-1 text-ink/90" data-feed>
            <span className={`h-1.5 w-1.5 rounded-full ${r.stale ? "bg-warn" : r.data ? "bg-up" : "bg-faint"}`} />
            {r.stale ? "Delayed" : r.data ? "Updating" : "Connecting"}
          </span>
          <span>
            {ticker} / USDT · Perpetual futures
          </span>
        </div>
        <a href={SENTINEL_URL} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-ink">
          Reading by Sentinel ↗
        </a>
      </div>

      {/* Timeframes, largest first, each with its confirmed direction */}
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Timeframe">
        {TIMEFRAMES.map((tf) => {
          const s = readings[tf].state;
          const label = `${TF_LABEL[tf]}: ${s === "UNAVAILABLE" ? (readings[tf].data ? "Checking" : "Connecting") : TONE[s].word}`;
          return (
            <button
              key={tf}
              type="button"
              onClick={() => setSelected(tf)}
              aria-pressed={tf === selected}
              aria-label={label}
              title={label}
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition ${
                tf === selected ? "border-ink bg-chip text-ink" : "border-line text-ink/80 hover:border-line-strong"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${TONE[s].dot}`} aria-hidden />
              {TF_LABEL[tf]}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <CandleLine candles={r.data?.candles ?? []} reference={ref} state={r.state} tf={selected} />

        <div className="min-w-0 space-y-7">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted">Price</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-[clamp(1.75rem,3vw,2.5rem)] font-light" data-price>
                {r.current ? price(r.current.close) : "Connecting…"}
              </span>
              {change !== null && (
                <span className={`text-base ${change >= 0 ? "text-up" : "text-down"}`} data-day>
                  {pct(change)} <span className="text-muted">/ 24h</span>
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="text-xs uppercase tracking-wider text-muted">Direction · {TF_LABEL[selected]}</div>
            <div
              className={`mt-1 text-[clamp(2rem,4.6vw,4rem)] font-light uppercase leading-[0.95] tracking-tight ${tone.text}`}
              aria-live="polite"
              data-direction
            >
              {stateHeading(r)}
            </div>
            {summary.length > 0 && (
              <p className="mt-3 text-sm text-ink/80" data-summary>
                {summary.map((p) => `${p}.`).join(" ")}
              </p>
            )}
            {r.confirmError && !r.confirmedCurrent && !r.stale && (
              <button type="button" onClick={() => retry(selected)} className="mt-3 text-xs text-muted underline-offset-4 hover:text-ink hover:underline">
                {r.confirmError}. Retry
              </button>
            )}
          </div>

          <div>
            <div className="text-xs uppercase tracking-wider text-muted">Since the trend was confirmed</div>
            {ref && moved !== null ? (
              <>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
                  <span className={`text-[clamp(1.75rem,3vw,2.5rem)] font-light ${moved >= 0 ? "text-up" : "text-down"}`} data-moved>
                    {pct(moved)}
                  </span>
                  <time className="font-mono text-sm text-muted" dateTime={`PT${Math.max(0, Math.floor((now - ref.confirmedAt) / 1000))}S`} title="Time since confirmation">
                    {elapsedSince(ref.confirmedAt, now)}
                  </time>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {TONE[ref.state].word} confirmed {when(ref.confirmedAt, selected)} at {price(ref.price)}. Price movement, not a trade return.
                </p>
              </>
            ) : (
              <div className={`mt-1 text-lg font-light ${unmeasured ? "text-info" : "text-muted"}`}>
                {unmeasured ? "Unmeasured: no confirmed trend to count from" : r.stale ? "Price delayed" : !r.confirmed ? "Checking confirmation…" : !r.confirmedCurrent ? "Updating confirmation…" : "Starting point unavailable"}
              </div>
            )}
          </div>
        </div>
      </div>

      {periods.length > 0 && (
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="text-xs uppercase tracking-wider text-muted">Recent changes · {TF_LABEL[selected]}</h3>
          <ul className="mt-3 divide-y divide-line text-sm" data-changes>
            {periods.map(({ start, end }) => (
              <PeriodRow key={start.id} start={start} end={end} tf={selected} running={ref?.id === start.id ? moved : undefined} />
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-faint">
        Sentinel&apos;s rule: the 5-candle EMA against the Bollinger middle line (20-candle average), and the MACD line (EMA 5 minus EMA 24)
        against zero. Both must agree, on completed candles only. Worked out in your browser from USDT perpetual futures, so the price can
        differ slightly from the collected market figures above.{" "}
        <a href={SENTINEL_URL} target="_blank" rel="noopener noreferrer" className="text-muted underline-offset-4 hover:text-ink hover:underline">
          Open Sentinel ↗
        </a>
      </p>
    </div>
  );
}

function PeriodRow({ start, end, tf, running }: { start: TrendEvent; end: TrendEvent | null; tf: Timeframe; running?: number | null }) {
  const t = TONE[start.state];
  const result = end?.endedPercentage ?? running ?? null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
      <span className="flex items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${t.dot}`} aria-hidden />
        {t.word}
      </span>
      <span className="order-3 col-span-2 text-xs text-muted sm:order-none sm:col-span-1 sm:text-sm">
        {when(start.confirmedAt, tf)} at {price(start.price)}
        {end ? ` · ended after ${duration(end.confirmedAt - start.confirmedAt)}` : " · running"}
      </span>
      <span className={`text-right font-mono ${result === null ? "text-faint" : result >= 0 ? "text-up" : "text-down"}`}>
        {result === null ? "—" : pct(result)}
      </span>
    </li>
  );
}

function CandleLine({ candles, reference, state, tf }: { candles: Candle[]; reference: TrendEvent | null; state: IndicatorState; tf: Timeframe }) {
  const [hover, setHover] = useState<number | null>(null);
  const geo = useMemo(() => {
    if (candles.length < 2) return null;
    const start = Math.max(0, candles.length - SHOWN);
    // Bollinger middle line: 20-candle average of the close, open candle included.
    const middle = candles.map((_, i) => (i >= 19 ? candles.slice(i - 19, i + 1).reduce((a, c) => a + c.close, 0) / 20 : NaN));
    const pts = candles.slice(start);
    const mids = middle.slice(start);
    const values = [...pts.map((c) => c.close), ...mids.filter(Number.isFinite)];
    const min = Math.min(...values);
    const span = Math.max(...values) - min || 1;
    const x = (i: number) => (i / Math.max(1, pts.length - 1)) * W;
    const y = (v: number) => PAD_Y + (1 - (v - min) / span) * (H - PAD_Y * 2);
    const xy = pts.map((c, i) => [x(i), y(c.close)] as [number, number]);
    const path = (list: [number, number][]) => list.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
    const midPath = path(mids.flatMap((v, i) => (Number.isFinite(v) ? [[x(i), y(v)] as [number, number]] : [])));
    const at = reference ? pts.findIndex((c) => c.openTime === reference.candleOpenTime) : -1;
    return {
      pts, xy, midPath, at,
      // Grey before the confirmation, the trend's colour after it.
      before: at > 0 ? path(xy.slice(0, at + 1)) : "",
      after: path(at >= 0 ? xy.slice(at) : xy),
      confirmedEarlier: !!reference && at < 0,
    };
  }, [candles, reference]);

  if (!geo) return <div className="flex h-[220px] items-center justify-center text-sm text-muted sm:h-[260px] lg:h-[320px]">Connecting to the market…</div>;

  const stops = TONE[state].stroke;
  const hp = hover !== null ? geo.pts[hover] : null;
  const hxy = hover !== null ? geo.xy[hover] : null;
  const mark = geo.at >= 0 ? geo.xy[geo.at] : null;
  const gradient = `sentinel-stroke-${tf}`;

  return (
    <div className="min-w-0">
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[220px] w-full overflow-visible sm:h-[260px] lg:h-[320px]"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${TF_LABEL[tf]} price, last ${geo.pts.length} candles`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - box.left) / box.width;
            setHover(Math.max(0, Math.min(geo.pts.length - 1, Math.round(ratio * (geo.pts.length - 1)))));
          }}
        >
          <defs>
            <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor={stops[0]} />
              <stop offset="100%" stopColor={stops[1]} />
            </linearGradient>
          </defs>
          <path d={geo.midPath} fill="none" stroke="#5c5c5c" strokeWidth="1.2" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          {geo.before && <path d={geo.before} fill="none" stroke="#4a4a4a" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
          <path d={geo.after} fill="none" stroke={`url(#${gradient})`} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" data-line />
          {mark && <line x1={mark[0]} x2={mark[0]} y1={0} y2={H} stroke="#444" strokeWidth="1" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />}
          {hxy && <line x1={hxy[0]} x2={hxy[0]} y1={0} y2={H} stroke="#333" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </svg>
        {mark && (
          <span
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg"
            style={{ left: `${(mark[0] / W) * 100}%`, top: `${(mark[1] / H) * 100}%`, background: stops[1] }}
            data-confirmed-mark
          />
        )}
        {hp && hxy && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded bg-chip px-3 py-1.5 text-xs whitespace-nowrap shadow-lg"
            style={{ left: `${Math.min(88, Math.max(12, (hxy[0] / W) * 100))}%` }}
          >
            <div className="text-ink">{price(hp.close)}</div>
            <div className="text-muted">
              {when(hp.openTime, tf)}
              {hp.closed ? "" : " · forming"}
            </div>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-2">
          <span className="h-[2px] w-5" style={{ background: stops[1] }} /> Price, {TF_LABEL[tf]} candles
        </span>
        <span className="flex items-center gap-2">
          <span className="w-5 border-t border-dashed border-muted" /> Bollinger middle line
        </span>
        {mark && (
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: stops[1] }} /> Trend confirmed
          </span>
        )}
        {geo.confirmedEarlier && <span>Trend confirmed before this window</span>}
      </div>
    </div>
  );
}
