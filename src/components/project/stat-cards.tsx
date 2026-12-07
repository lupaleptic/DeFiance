import type { MarketData, PulseSummary, SocialPresence } from "@/lib/types";
import { status } from "@/components/ui";
import { compact, grouped, shortDate, weekday } from "@/lib/format";
import { Arrow, Card, Label } from "../ui";
import { LiveDayChange, LivePrice, LiveTag } from "./live-price";

export function PulseScoreCard({ pulse }: { pulse?: PulseSummary }) {
  const pct = pulse ? Math.max(0, Math.min(100, pulse.score * 10)) : 0;
  const whole = pulse ? Number.isInteger(pulse.score) : true;
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between">
        <div>
          <Label>Reviews</Label>
          <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">
            {pulse?.reviews ?? 0}
          </div>
          <p className="mt-3 max-w-[14rem] text-xs text-muted">
            {pulse
              ? "Weighted by each author\u2019s accuracy record once they have one, never by likes."
              : "No Pulse Reports yet. Rank 2 DeFiants can publish the first one."}
          </p>
        </div>
        <div
          className={`text-[clamp(6rem,9vw,9rem)] font-extralight leading-none tracking-tighter ${pulse ? "" : "text-line-strong"}`}
          aria-label={
            pulse
              ? `Pulse score ${pulse.score} out of 10`
              : "No Pulse score yet"
          }
        >
          {pulse ? (whole ? pulse.score : pulse.score.toFixed(1)) : "–"}
        </div>
      </div>
      <div className="mt-auto pt-8">
        <div className="relative h-[3px] w-full bg-line">
          <div
            className="pulse-gradient absolute inset-y-0 left-0"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-faint">
          <span>0</span>
          <span>10</span>
        </div>
      </div>
    </Card>
  );
}

const intensityColor = {
  LOW: "text-muted",
  MEDIUM: "text-warn",
  HIGH: "text-down",
} as const;

export function SocialPresenceCard({ social }: { social: SocialPresence }) {
  const up = social.velocityPerHour >= 0;
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="whitespace-nowrap text-sm text-ink/80">
          <div>{shortDate(social.asOf)}</div>
          <div>{weekday(social.asOf)}</div>
        </div>
        <div className="text-right">
          <Label>Velocity</Label>
          <div className="text-xs text-ink/80">
            Sudden spikes indicate real-time virality
          </div>
        </div>
      </div>
      <div
        className={`mt-6 text-right text-[clamp(2.75rem,4.6vw,4.5rem)] font-light tracking-tight ${up ? "text-up" : "text-down"}`}
      >
        <span>{Math.abs(social.velocityPerHour)}%</span>
        <Arrow up={up} />
        <span className="ml-2 text-2xl tracking-normal text-ink">/ Hour</span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-4 pt-6">
        <div>
          <Label>Mentions</Label>
          <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">
            {grouped(social.mentions)}
          </div>
        </div>
        <div
          className={`text-[clamp(2.75rem,5.4vw,5.5rem)] font-light leading-none tracking-tight ${intensityColor[social.intensity]}`}
        >
          {social.intensity}
        </div>
      </div>
    </Card>
  );
}

/** `live` is the Sentinel market, when there is one: price and day change then update live. */
export function MarketCard({
  market,
  live = null,
}: {
  market: MarketData;
  live?: string | null;
}) {
  const up = market.change24h >= 0;
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-4">
        <div className="flex flex-col gap-5">
          <div>
            <Label>Price{live && <LiveTag symbol={live} />}</Label>
            {live ? (
              <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">
                <LivePrice symbol={live} fallback={market.price} />
              </div>
            ) : (
              <p className={`mt-1 max-w-[12rem] text-sm leading-snug ${status.missing}`}>
                Market price trend isn&apos;t available for this project yet.
              </p>
            )}
          </div>
          <div>
            <Label>Market Cap</Label>
            <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">
              ${compact(market.marketCap)}
            </div>
          </div>
          <div>
            <Label>Fully Diluted</Label>
            <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">
              ${compact(market.fdv)}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end justify-between text-right">
          {live ? (
            <LiveDayChange symbol={live} fallback={market.change24h} />
          ) : (
            <span />
          )}
          <div>
            <Label>Volume 24h</Label>
            <div
              className={`text-[clamp(2.25rem,3.4vw,5.5rem)] font-light leading-none tracking-tight ${!live ? "text-ink" : up ? "text-up" : "text-down"}`}
            >
              {compact(market.volume24h)}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
