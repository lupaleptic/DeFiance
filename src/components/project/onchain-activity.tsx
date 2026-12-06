import type { ReactNode } from "react";
import type { DexInfo, OnchainActivity, WalletLabel } from "@/lib/types";
import { chainInfo, compact, grouped, shortAddress, shortDate, timeUTC } from "@/lib/format";

/* Everything here comes from chain data, not from people. */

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

function Pct({ n, invert = false }: { n: number; invert?: boolean }) {
  const good = invert ? n < 0 : n > 0;
  return (
    <span className={n === 0 ? "text-muted" : good ? "text-up" : "text-down"}>
      {n > 0 ? "+" : ""}
      {n.toFixed(1)}%
    </span>
  );
}

const kindColor: Record<WalletLabel["kind"], string> = {
  exchange: "text-warn",
  team: "text-[#d68cff]",
  treasury: "text-info",
  vesting: "text-[#d68cff]",
  whale: "text-ink",
  dex: "text-up",
  unknown: "text-muted",
};

function Wallet({ w }: { w: WalletLabel }) {
  return <span className={`truncate ${kindColor[w.kind]}`}>{w.name}</span>;
}

const severityCls = { high: "text-down", medium: "text-down", low: "text-warn" } as const;

const Dash = () => <span className="text-line-strong">–</span>;

/**
 * Same tiles for every project. Without on-chain monitoring, holders, top-10
 * share and liquidity come from DEX data when we have it; the rest shows a dash.
 */
export function OnchainActivitySection({
  data,
  dex,
  ticker,
}: {
  data?: OnchainActivity | null;
  dex?: DexInfo | null;
  ticker: string;
}) {
  const monitored = Boolean(data);
  const inflow = data?.exchangeInflow7d ?? 0;
  const outflow = data?.exchangeOutflow7d ?? 0;
  const net = inflow - outflow;
  const flowMax = Math.max(inflow, outflow, 1);
  const holders = data?.holders ?? dex?.holders ?? null;
  const top10 = data?.top10Share ?? dex?.top10Share ?? null;
  const liquidity = data?.liquidityUsd ?? dex?.liquidityUsd ?? null;
  const alerts = data?.alerts ?? [];
  const transfers = data?.transfers ?? [];
  const wallets = data?.wallets ?? [];
  const notYet = "On-chain monitors don\u2019t cover this token yet.";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Exchange flows */}
      <Tile title="Exchange flows" meta="Last 7 days" className="lg:col-span-4">
        <div className={`text-[clamp(2.75rem,4.6vw,4rem)] font-light leading-none tracking-tight ${!monitored ? "" : net > 0 ? "text-down" : "text-up"}`}>
          {monitored ? (
            <>
              {net > 0 ? "+" : "−"}
              {compact(Math.abs(net))}
            </>
          ) : (
            <Dash />
          )}
          <span className="ml-2 text-xl text-ink">{ticker}</span>
        </div>
        <p className="mt-2 text-sm text-muted">
          {!monitored
            ? notYet
            : net > 0
              ? "Net into exchanges: more tokens available to sell."
              : "Net out of exchanges: tokens moving to self-custody."}
        </p>
        <div className="mt-8 space-y-3 text-xs">
          {[
            ["Into exchanges", inflow, "bg-down"],
            ["Out of exchanges", outflow, "bg-up"],
          ].map(([label, n, cls]) => (
            <div key={label as string} className="grid grid-cols-[110px_minmax(0,1fr)_48px] items-center gap-3">
              <span className="text-muted">{label}</span>
              <span className="h-1.5 bg-line">
                <span className={`block h-full ${cls}`} style={{ width: `${((n as number) / flowMax) * 100}%` }} />
              </span>
              <span className="text-right">{monitored ? compact(n as number) : "–"}</span>
            </div>
          ))}
        </div>
      </Tile>

      {/* Key numbers */}
      <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-3 lg:col-span-8">
        <Tile title="Holders">
          <div className="text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none">{holders !== null ? grouped(holders) : <Dash />}</div>
          <div className="mt-2 text-sm">
            {data ? (
              <>
                <Pct n={data.holdersChange7d} /> <span className="text-muted">7d</span>
              </>
            ) : (
              <span className="text-muted">{holders !== null ? "from GeckoTerminal" : "not tracked yet"}</span>
            )}
          </div>
        </Tile>
        <Tile title="Top 10 wallets">
          <div className={`text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none ${top10 !== null && top10 > 0.5 ? "text-warn" : ""}`}>
            {top10 !== null ? `${Math.round(top10 * 100)}%` : <Dash />}
          </div>
          <div className="mt-2 text-sm text-muted">
            {data ? "of supply, excluding contracts" : top10 !== null ? "of supply, pools and contracts included" : "not tracked yet"}
          </div>
        </Tile>
        <Tile title="DEX liquidity">
          <div className="text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none">
            {liquidity !== null ? `$${compact(liquidity)}` : <Dash />}
          </div>
          <div className="mt-2 text-sm">
            {data ? (
              <>
                <Pct n={data.liquidityChange7d} /> <span className="text-muted">7d</span>
              </>
            ) : (
              <span className="text-muted">{liquidity !== null ? "main pool, from GeckoTerminal" : "not tracked yet"}</span>
            )}
          </div>
        </Tile>

        {/* On-chain alerts */}
        <Tile
          title="On-chain alerts"
          meta={
            !monitored ? (
              <span>Not monitored yet</span>
            ) : alerts.length ? (
              <span className="text-down">{alerts.length} this week</span>
            ) : (
              <span className="text-up">All clear</span>
            )
          }
          className="sm:col-span-3"
        >
          {alerts.length === 0 ? (
            <p className="text-sm text-muted">{monitored ? "No unusual wallet, liquidity or contract activity detected." : notYet}</p>
          ) : (
            <ul className="grid gap-6 md:grid-cols-3">
              {alerts.map((a) => (
                <li key={a.id} className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
                    <span className={`h-1.5 w-1.5 rounded-full ${a.severity === "low" ? "bg-warn" : "bg-down"}`} />
                    <span className={severityCls[a.severity]}>{a.severity}</span>
                    <span className="text-faint">· {shortDate(a.date)}</span>
                  </div>
                  <div className="mt-1.5 text-sm leading-snug">{a.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{a.detail}</p>
                  <div className="mt-2 text-[11px] text-faint">Rule: {a.rule}</div>
                </li>
              ))}
            </ul>
          )}
        </Tile>
      </div>

      {/* Large transfers */}
      <Tile title="Large transfers" meta={monitored ? `Over $500K · ${transfers.length} this week` : "Over $500K"} className="lg:col-span-8">
        {transfers.length === 0 ? (
          <p className="text-sm text-muted">{monitored ? "No large transfers this week." : notYet}</p>
        ) : (
          <ul className="divide-y divide-line">
            {transfers.map((t) => (
              <li
                key={t.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 text-sm first:pt-0 md:grid-cols-[100px_minmax(0,1fr)_auto_auto]"
              >
                <span className="text-xs text-muted md:text-sm">
                  {shortDate(t.date)} <span className="md:block md:text-xs md:text-faint">{timeUTC(t.date)}</span>
                </span>
                <span className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
                  <Wallet w={t.from} />
                  <span className="text-faint">→</span>
                  <Wallet w={t.to} />
                </span>
                <span className="whitespace-nowrap text-right">
                  {compact(t.amount)} <span className="text-muted">· ${compact(t.usd)}</span>
                </span>
                <a
                  href={`${chainInfo(t.chain).explorer(t.txHash).replace(/\/(address|account)\//, "/tx/")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="row-start-1 whitespace-nowrap text-right font-mono text-xs text-faint hover:text-ink md:row-auto"
                >
                  {shortAddress(t.txHash)} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </Tile>

      {/* Tracked wallets */}
      <Tile title="Tracked wallets" meta="Team, treasury & vesting" className="lg:col-span-4">
        {wallets.length === 0 ? (
          <p className="text-sm text-muted">No team or treasury wallets identified yet.</p>
        ) : (
          <ul className="space-y-5">
            {wallets.map((w) => (
              <li key={w.address} className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm">
                    <Wallet w={w.label} />
                  </div>
                  <div className="font-mono text-xs text-faint">
                    {chainInfo(w.chain).name} · {shortAddress(w.address)}
                  </div>
                </div>
                <div className="shrink-0 text-right text-sm">
                  <div>
                    {compact(w.balance)} <span className="text-muted">{ticker}</span>
                  </div>
                  <div className="text-xs text-muted">
                    {w.change7d > 0 ? "+" : ""}
                    {w.change7d.toFixed(1)}% 7d
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tile>
    </div>
  );
}
