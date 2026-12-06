// How the timeframes line up, and the sentence under the direction. From
// Sentinel's lib/timeframe-line.ts (liveReading), lib/trend-summary.ts and
// lib/live-reference.ts (elapsedSince).
import type { Timeframe } from "./config";
import type { Candle, IndicatorState } from "./candles";
import { decideTrend, type TrendState } from "./engine";
import type { StrategyParameters } from "./strategy";

/** Smallest first: the order the summary names timeframes in. */
export const SMALL_TO_LARGE: Timeframe[] = ["3m", "5m", "15m", "30m", "1h", "4h", "8h", "1d", "3d"];

// --- Live reading (lib/timeframe-line.ts) ---
type Params = Pick<StrategyParameters, "emaLength" | "bbLength" | "macdFast" | "macdSlow">;

/** Live reading of one timeframe from its candles (the last one may be open). */
export function liveReading(candles: Candle[], p: Params): { score: number; state: TrendState } | null {
  if (candles.length < Math.max(p.bbLength, p.macdSlow * 2)) return null;
  const step = (prev: number, v: number, n: number) => v * (2 / (n + 1)) + prev * (1 - 2 / (n + 1));
  let ema = candles[0].close, fast = ema, slow = ema;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i].close;
    ema = step(ema, c, p.emaLength); fast = step(fast, c, p.macdFast); slow = step(slow, c, p.macdSlow);
  }
  const window = candles.slice(-p.bbLength).map((c) => c.close);
  const basis = window.reduce((a, b) => a + b, 0) / p.bbLength;
  const sd = Math.sqrt(window.reduce((a, b) => a + (b - basis) ** 2, 0) / p.bbLength);
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  // Both checks of the trend rule, each in Bollinger standard deviations.
  const score = sd > 0 ? (clamp((ema - basis) / (1.5 * sd)) + clamp((fast - slow) / (1.5 * sd))) / 2 : 0;
  const state = decideTrend({ ready: true, emaValue: ema, basisValue: basis, macdValue: fast - slow, macdLine: [] });
  return { score, state };
}

// --- The sentence under the direction (lib/trend-summary.ts) ---
export function strengthWord(state: IndicatorState, score: number | null): string {
  if (state !== "UPTREND" && state !== "DOWNTREND") {
    if (score === null) return "No clear direction";
    return score > 0.25 ? "No clear direction, leaning up" : score < -0.25 ? "No clear direction, leaning down" : "No clear direction";
  }
  const name = state === "UPTREND" ? "uptrend" : "downtrend";
  if (score === null) return `${name[0].toUpperCase()}${name.slice(1)}`;
  const aligned = score * (state === "UPTREND" ? 1 : -1);
  const word = aligned >= 0.6 ? "Strong" : aligned >= 0.25 ? "Steady" : aligned >= -0.1 ? "Weak" : "Fading";
  return `${word} ${name}`;
}

/**
 * Whether the smaller timeframes go with the selected one, from the same live
 * readings (score −1..+1 each). Names the ones that are turning, smallest
 * first, e.g. "3M and 5M are turning up".
 */
export function smallerWord(state: IndicatorState, smaller: { label: string; score: number }[]): string | null {
  if (!smaller.length) return null;
  const list = (items: { label: string }[]) => items.length === 1 ? items[0].label
    : `${items.slice(0, -1).map((i) => i.label).join(", ")} and ${items.at(-1)!.label}`;
  if (state !== "UPTREND" && state !== "DOWNTREND") {
    const up = smaller.filter((p) => p.score > 0.25), down = smaller.filter((p) => p.score < -0.25);
    if (up.length > down.length) return up.length === smaller.length ? "Smaller timeframes lean up" : `${list(up)} ${up.length === 1 ? "leans" : "lean"} up`;
    if (down.length > up.length) return down.length === smaller.length ? "Smaller timeframes lean down" : `${list(down)} ${down.length === 1 ? "leans" : "lean"} down`;
    return "Smaller timeframes are mixed";
  }
  const side = state === "UPTREND" ? 1 : -1;
  const turning = smaller.filter((p) => p.score * side < -0.25);
  if (!turning.length) return "Smaller timeframes agree";
  if (turning.length === smaller.length) return `Smaller timeframes are turning ${side > 0 ? "down" : "up"}`;
  return `${list(turning)} ${turning.length === 1 ? "is" : "are"} turning ${side > 0 ? "down" : "up"}`;
}

export function nextCheck(closedAt: number | null, now: number, live: boolean): string | null {
  if (!live || closedAt === null || !now) return null;
  const minutes = Math.max(0, Math.ceil((closedAt - now) / 60000));
  if (minutes < 1) return "Next check in under a minute";
  if (minutes < 120) return `Next check in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `Next check in ${hours} h` : `Next check in ${Math.round(hours / 24)} days`;
}

/** hh:mm:ss since a confirmation (lib/live-reference.ts). */
export function elapsedSince(recordedAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - recordedAt) / 1000));
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}
