import type { ReactNode } from "react";
import type { Project } from "@/lib/types";
import { compact, daysBetween, grouped, longDate, price, shortDate } from "@/lib/format";
import { Card, Label } from "../ui";

/* ------------------------------------------------------------------ */
/* Cards and tiles built only from collected market data               */
/* ------------------------------------------------------------------ */

function Tile({ title, meta, children, className = "" }: { title: string; meta?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
        {meta && <div className="text-xs text-muted">{meta}</div>}
      </div>
      {children}
    </div>
  );
}

const big = "text-[clamp(2.75rem,4.6vw,4.5rem)] font-extralight leading-none tracking-tight";

/** Replaces the Pulse score card until the first Pulse Report exists. */
export function NoPulseCard({ ticker }: { ticker: string }) {
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label>Reviews</Label>
          <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">0</div>
        </div>
        <div className="text-[clamp(6rem,9vw,9rem)] font-extralight leading-none tracking-tighter text-line-strong">–</div>
      </div>
      <p className="mt-auto pt-8 text-sm leading-relaxed text-muted">
        No Pulse Reports on {ticker} yet. Tier 2 Analysts can publish the first one.
      </p>
    </Card>
  );
}

/** Supply for listed coins; liquidity and trading for young DEX tokens. */
export function SupplyOrLiquidityCard({ project }: { project: Project }) {
  const { dex, supply, market, ticker } = project;
  if (dex) {
    const total = dex.buys24h + dex.sells24h || 1;
    const buyPct = Math.round((dex.buys24h / total) * 100);
    return (
      <Card className="flex h-full min-w-0 flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label>Liquidity</Label>
            <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">${compact(dex.liquidityUsd)}</div>
            <p className="mt-2 text-xs text-muted">{((dex.liquidityUsd / (market.fdv || 1)) * 100).toFixed(1)}% of valuation</p>
          </div>
          <div className="text-right">
            <Label>Pool age</Label>
            <div className={big}>{Math.max(0, daysBetween(dex.createdAt, project.asOf))}d</div>
          </div>
        </div>
        <div className="mt-auto pt-8">
          <div className="flex justify-between text-xs text-muted">
            <span>
              Buys <span className="text-up">{grouped(dex.buys24h)}</span>
            </span>
            <span>
              Sells <span className="text-down">{grouped(dex.sells24h)}</span>
            </span>
          </div>
          <div className="mt-2 flex h-2 w-full overflow-hidden bg-line">
            <div className="bg-up" style={{ width: `${buyPct}%` }} />
            <div className="bg-down" style={{ width: `${100 - buyPct}%` }} />
          </div>
          <div className="mt-2 text-[11px] text-faint">Trades in the last 24 hours</div>
        </div>
      </Card>
    );
  }
  const circ = supply?.circulating ?? null;
  const cap = supply?.max ?? supply?.total ?? null;
  const pct = circ && cap ? Math.min(100, (circ / cap) * 100) : null;
  return (
    <Card className="flex h-full min-w-0 flex-col">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label>Circulating</Label>
          <div className="mt-1 text-[clamp(1.5rem,2.2vw,1.875rem)] font-light">{circ ? compact(circ) : "–"}</div>
          <p className="mt-2 text-xs text-muted">
            {supply?.max ? `Max ${compact(supply.max)} ${ticker}` : supply?.total ? `Total ${compact(supply.total)} ${ticker}` : "No supply cap"}
          </p>
        </div>
        <div className="text-right">
          <Label>In circulation</Label>
          <div className={big}>{pct !== null ? `${Math.round(pct)}%` : "–"}</div>
        </div>
      </div>
      <div className="mt-auto pt-8">
        <div className="flex h-2 w-full overflow-hidden bg-line">
          <div className="bg-ink" style={{ width: `${pct ?? 0}%` }} />
          {pct !== null && pct < 100 && <div className="bg-warn/80" style={{ width: `${100 - pct}%` }} />}
        </div>
        <div className="mt-2 flex items-center gap-2 text-[11px] text-faint">
          {pct !== null && pct < 100 ? (
            <>
              <span className="h-1.5 w-1.5 bg-warn/80" /> not yet circulating: future unlocks or emissions
            </>
          ) : (
            "Supply fully circulating"
          )}
        </div>
      </div>
    </Card>
  );
}

/** Market structure: all-time high, valuation gap, TVL, DEX health. */
export function MarketStructure({ project }: { project: Project }) {
  const { ath, market, tvl, dex, ticker, asOf } = project;
  const gap = market.fdv && market.marketCap ? market.fdv / market.marketCap : 1;
  const turnover = market.marketCap ? (market.volume24h / market.marketCap) * 100 : 0;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {ath?.price && (ath.changePct ?? 0) > -99.5 ? (
        <Tile title="All-time high" meta={ath.date ? shortDate(ath.date) : undefined}>
          <div className={`${big} ${ath.changePct !== null && ath.changePct > -10 ? "text-up" : "text-ink"}`}>
            {ath.changePct !== null ? `${ath.changePct.toFixed(0)}%` : "–"}
          </div>
          <p className="mt-3 text-xs text-muted">
            below the high of {price(ath.price)}
            {ath.date && <>, set {Math.round(daysBetween(ath.date, asOf) / 30)} months ago</>}
          </p>
        </Tile>
      ) : dex ? (
        <Tile title="Holders">
          <div className={big}>{dex.holders ? compact(dex.holders) : "–"}</div>
          <p className="mt-3 text-xs text-muted">
            {dex.top10Share !== null ? (
              <>
                Top 10 addresses hold{" "}
                <span className={dex.top10Share > 0.5 ? "text-down" : dex.top10Share > 0.3 ? "text-warn" : "text-ink"}>
                  {Math.round(dex.top10Share * 100)}%
                </span>{" "}
                of supply, pools and contracts included
              </>
            ) : (
              "Holder distribution not reported"
            )}
          </p>
        </Tile>
      ) : null}

      <Tile title="Valuation gap" meta="Fully diluted vs. market cap">
        <div className={`${big} ${gap >= 2 ? "text-warn" : "text-ink"}`}>{gap.toFixed(gap >= 10 ? 0 : 2)}×</div>
        <p className="mt-3 text-xs text-muted">
          {gap >= 1.05
            ? `$${compact(market.fdv - market.marketCap)} of ${ticker} value is not circulating yet.`
            : "Nearly all supply is already circulating."}
        </p>
      </Tile>

      <Tile title="Turnover" meta="24h volume ÷ market cap">
        <div className={`${big} ${turnover > 50 ? "text-warn" : "text-ink"}`}>{turnover.toFixed(turnover >= 10 ? 0 : 1)}%</div>
        <p className="mt-3 text-xs text-muted">${compact(market.volume24h)} traded in 24 hours.</p>
      </Tile>

      {tvl ? (
        <Tile title="Total value locked" meta="DefiLlama">
          <div className={big}>${compact(tvl.usd)}</div>
          <p className="mt-3 text-xs text-muted">
            {tvl.change7d !== null && (
              <span className={tvl.change7d >= 0 ? "text-up" : "text-down"}>
                {tvl.change7d >= 0 ? "+" : "−"}
                {Math.abs(tvl.change7d).toFixed(1)}% in 7 days.{" "}
              </span>
            )}
            {tvl.chains.length > 0 && <>On {tvl.chains.slice(0, 3).join(", ")}{tvl.chains.length > 3 ? " and more" : ""}.</>}
          </p>
        </Tile>
      ) : dex ? (
        <Tile title="Trading venue" meta={dex.gtScore !== null ? `GeckoTerminal score ${dex.gtScore}/100` : undefined}>
          <div className="text-2xl font-light capitalize">{(dex.dex ?? "DEX").replace(/[-_]/g, " ")}</div>
          <p className="mt-3 text-xs text-muted">
            Pool opened {longDate(dex.createdAt)} on {dex.network[0].toUpperCase() + dex.network.slice(1)}.
          </p>
          <a href={dex.url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-6 text-xs text-ink/80 hover:text-ink">
            View pool ↗
          </a>
        </Tile>
      ) : (
        <Tile title="Total value locked">
          <div className={`${big} text-line-strong`}>–</div>
          <p className="mt-3 text-xs text-muted">Not a DeFi protocol, or not tracked by DefiLlama.</p>
        </Tile>
      )}

      <div className="min-w-0 md:col-span-2">
        <SupplyOrLiquidityCard project={project} />
      </div>
    </div>
  );
}

/** One honest panel in place of the community sections, until they have content. */
export function CommunityPending({ ticker }: { ticker: string }) {
  const items = [
    ["Roadmap & unlocks", "Milestones, deadlines and token unlocks, confirmed by members.", "Add a milestone"],
    ["Announcements", "Picked up from official channels once the collectors cover this project.", "Suggest a channel"],
    ["Community alerts", "Warning signs reported by members and confirmed before they go live.", "Report a warning sign"],
    ["Pulse Reports", `Opinion pieces on ${ticker} by Tier 2 Analysts. None published yet.`, "Write a report"],
  ];
  return (
    <div className="grid grid-cols-1 gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([title, body, cta]) => (
        <div key={title} className="flex min-w-0 flex-col bg-bg p-6 sm:p-7">
          <h3 className="text-lg font-light uppercase tracking-wide">{title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-muted">{body}</p>
          <button type="button" className="mt-auto self-start pt-6 text-xs text-ink/80 hover:text-ink">
            {cta} →
          </button>
        </div>
      ))}
    </div>
  );
}
