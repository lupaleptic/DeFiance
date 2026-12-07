import type { ReactNode } from "react";
import { gatheringNote, status } from "@/components/ui";
import type { OnchainActivity, OnchainView, WalletLabel } from "@/lib/types";
import {
  chainInfo,
  compact,
  grouped,
  shortAddress,
  shortDate,
  timeUTC,
} from "@/lib/format";

/* Everything here comes from chain data, not from people. */

function Tile({
  title,
  meta,
  children,
  className = "",
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col border border-line bg-panel p-5 sm:p-7 ${className}`}
    >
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
  return (
    <span
      className={`block min-w-0 truncate ${kindColor[w.kind]}`}
      title={w.name}
    >
      {w.name}
    </span>
  );
}

const severityCls = {
  high: "text-down",
  medium: "text-down",
  low: "text-warn",
} as const;

const Dash = () => <span className="text-line-strong">–</span>;

/** The demo project's data in the shape the section shows. */
export function demoView(d: OnchainActivity): OnchainView {
  return {
    asOf: d.asOf,
    flow: {
      kind: "exchange",
      inflow: d.exchangeInflow7d,
      outflow: d.exchangeOutflow7d,
      days: 7,
    },
    holders: d.holders,
    holdersChange7d: d.holdersChange7d,
    top10Share: d.top10Share,
    top10Basis: "excluding contracts",
    liquidityUsd: d.liquidityUsd,
    liquidityChange7d: d.liquidityChange7d,
    alerts: d.alerts,
    transfers: d.transfers,
    transferKind: "transfers",
    threshold: 500_000,
    wallets: d.wallets,
    sources: [],
  };
}

const notYet = "On-chain monitors don’t cover this token yet.";

/** Same tiles for every project; unknown numbers show a dash. */
export function OnchainActivitySection({
  data,
  ticker,
  name,
  gathering = false,
}: {
  data?: OnchainView | null;
  ticker: string;
  name?: string;
  gathering?: boolean;
}) {
  const flow = data?.flow ?? null;
  const net = flow ? flow.inflow - flow.outflow : 0;
  const flowMax = flow ? Math.max(flow.inflow, flow.outflow, 1) : 1;
  const dexFlow = flow?.kind === "dex";
  const window = !flow
    ? "Last 7 days"
    : dexFlow
      ? `DEX trades · last ${flow.hours ?? 24}h`
      : flow.days && flow.days < 6.5
        ? `Last ${Math.max(1, Math.round((flow.days ?? 0) * 24))}h`
        : "Last 7 days";
  const alerts = data?.alerts ?? [];
  const transfers = data?.transfers ?? [];
  const wallets = data?.wallets ?? [];
  const monitored = Boolean(
    data &&
    (data.holders !== null ||
      data.flow ||
      data.transfers.length ||
      data.wallets.length),
  );
  const empty = gathering ? gatheringNote(name ?? ticker) : (data?.note ?? notYet);
  // Purple while a new listing is being gathered, green when it's coming soon, red when it isn't available.
  const tone = gathering ? status.gathering : /coming soon/i.test(empty) ? status.soon : status.missing;
  const trades = data?.transferKind === "trades";

  // Nothing collected yet: one line instead of a grid of empty tiles.
  if (!monitored && !alerts.length) {
    return (
      <div className={`border border-line bg-panel px-6 py-8 text-sm sm:px-7 ${tone}`}>{empty}</div>
    );
  }

  // Show only the tiles that have data; a coin with partial coverage gets no empty boxes.
  const hasHolders = data?.holders != null;
  const hasTop10 = data?.top10Share != null;
  const hasLiquidity = data?.liquidityUsd != null;
  const stats = [hasHolders, hasTop10, hasLiquidity].filter(Boolean).length;
  const statCols =
    stats === 3
      ? "sm:grid-cols-3"
      : stats === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-1";
  const statSpan =
    stats === 3
      ? "sm:col-span-3"
      : stats === 2
        ? "sm:col-span-2"
        : "sm:col-span-1";
  const hasTransfers = transfers.length > 0;
  const hasWallets = wallets.length > 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Exchange flows */}
      {flow && (
        <Tile title="Exchange flows" meta={window} className="lg:col-span-4">
          <div
            className={`text-[clamp(2.75rem,4.6vw,4rem)] font-light leading-none tracking-tight ${!flow ? "" : net > 0 ? "text-down" : "text-up"}`}
          >
            {flow ? (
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
            {!flow
              ? (data?.note ??
                "Exchange wallets for this token aren’t labelled yet.")
              : dexFlow
                ? net > 0
                  ? "Net selling into DEX pools."
                  : "Net buying from DEX pools."
                : net > 0
                  ? "Net into exchanges: more tokens available to sell."
                  : "Net out of exchanges: tokens moving to self-custody."}
          </p>
          <div className="mt-8 space-y-3 text-xs">
            {(
              [
                [
                  dexFlow ? "Sold into pools" : "Into exchanges",
                  flow?.inflow ?? 0,
                  "bg-down",
                ],
                [
                  dexFlow ? "Bought from pools" : "Out of exchanges",
                  flow?.outflow ?? 0,
                  "bg-up",
                ],
              ] as const
            ).map(([label, n, cls]) => (
              <div
                key={label}
                className="grid grid-cols-[110px_minmax(0,1fr)_48px] items-center gap-3"
              >
                <span className="text-muted">{label}</span>
                <span className="h-1.5 bg-line">
                  <span
                    className={`block h-full ${cls}`}
                    style={{ width: `${(n / flowMax) * 100}%` }}
                  />
                </span>
                <span className="text-right">{flow ? compact(n) : "–"}</span>
              </div>
            ))}
          </div>
        </Tile>
      )}

      {/* Key numbers */}
      <div
        className={`grid min-w-0 grid-cols-1 gap-6 ${statCols} ${flow ? "lg:col-span-8" : "lg:col-span-12"}`}
      >
        {hasHolders && (
          <Tile title="Holders">
            <div className="text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none">
              {data?.holders != null ? grouped(data.holders) : <Dash />}
            </div>
            <div className="mt-2 text-sm">
              {data?.holdersChange7d != null ? (
                <>
                  <Pct n={data.holdersChange7d} />{" "}
                  <span className="text-muted">7d</span>
                </>
              ) : (
                <span className="text-muted">
                  {data?.holders != null
                    ? "change shown after a week of tracking"
                    : <span className={status.missing}>not tracked yet</span>}
                </span>
              )}
            </div>
          </Tile>
        )}
        {hasTop10 && (
          <Tile title="Top 10 wallets">
            <div
              className={`text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none ${data?.top10Share != null && data.top10Share > 0.5 ? "text-warn" : ""}`}
            >
              {data?.top10Share != null ? (
                `${Math.round(data.top10Share * 100)}%`
              ) : (
                <Dash />
              )}
            </div>
            <div className="mt-2 text-sm text-muted">
              {data?.top10Share != null
                ? `of supply, ${data.top10Basis ?? "excluding contracts"}`
                : <span className={status.missing}>not tracked yet</span>}
            </div>
          </Tile>
        )}
        {hasLiquidity && (
          <Tile title="DEX liquidity">
            <div className="text-[clamp(2.25rem,3.6vw,3rem)] font-light leading-none">
              {data?.liquidityUsd != null ? (
                `$${compact(data.liquidityUsd)}`
              ) : (
                <Dash />
              )}
            </div>
            <div className="mt-2 text-sm">
              {data?.liquidityChange7d != null ? (
                <>
                  <Pct n={data.liquidityChange7d} />{" "}
                  <span className="text-muted">since last check</span>
                </>
              ) : (
                <span className="text-muted">
                  {data?.liquidityUsd != null
                    ? "across all pools"
                    : "no DEX pools tracked"}
                </span>
              )}
            </div>
          </Tile>
        )}

        {/* On-chain alerts */}
        <Tile
          title="On-chain alerts"
          meta={
            !monitored ? (
              <span>Not monitored yet</span>
            ) : alerts.length ? (
              <span className="text-down">{alerts.length} active</span>
            ) : (
              <span className="text-up">All clear</span>
            )
          }
          className={statSpan}
        >
          {alerts.length === 0 ? (
            <p className="text-sm text-muted">
              {monitored
                ? "No unusual wallet, liquidity or contract activity detected."
                : <span className={tone}>{empty}</span>}
            </p>
          ) : (
            <ul className="grid gap-6 md:grid-cols-3">
              {alerts.map((a) => (
                <li key={a.id} className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${a.severity === "low" ? "bg-warn" : "bg-down"}`}
                    />
                    <span className={severityCls[a.severity]}>
                      {a.severity}
                    </span>
                    <span className="text-faint">· {shortDate(a.date)}</span>
                  </div>
                  <div className="mt-1.5 text-sm leading-snug">{a.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {a.detail}
                  </p>
                  <div className="mt-2 text-[11px] text-faint">
                    Rule: {a.rule}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tile>
      </div>

      {/* Large transfers */}
      {hasTransfers && (
        <Tile
          title={trades ? "Large trades" : "Large transfers"}
          meta={
            data?.threshold
              ? `Over $${compact(data.threshold)} · ${transfers.length} this week`
              : transfers.length
                ? `${transfers.length} this week`
                : undefined
          }
          className={hasWallets ? "lg:col-span-8" : "lg:col-span-12"}
        >
          {transfers.length === 0 ? (
            <p className="text-sm text-muted">
              {monitored ? "No large transfers this week." : <span className={tone}>{empty}</span>}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {transfers.map((t) => (
                <li
                  key={t.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 text-sm first:pt-0 md:grid-cols-[100px_minmax(0,1fr)_auto_auto]"
                >
                  <span className="text-xs text-muted md:text-sm">
                    {shortDate(t.date)}{" "}
                    <span className="md:block md:text-xs md:text-faint">
                      {timeUTC(t.date)}
                    </span>
                  </span>
                  <span className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
                    <Wallet w={t.from} />
                    <span className="text-faint">→</span>
                    <Wallet w={t.to} />
                  </span>
                  <span className="whitespace-nowrap text-right">
                    {compact(t.amount)}{" "}
                    <span className="text-muted">· ${compact(t.usd)}</span>
                  </span>
                  <a
                    href={txUrl(t.chain, t.txHash)}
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
      )}

      {/* Tracked wallets */}
      {hasWallets && (
        <Tile
          title="Tracked wallets"
          meta="Team, treasury, exchanges & whales"
          className={hasTransfers ? "lg:col-span-4" : "lg:col-span-12"}
        >
          {wallets.length === 0 ? (
            <p className="text-sm text-muted">
              {monitored
                ? "No team or treasury wallets identified yet."
                : <span className={tone}>{empty}</span>}
            </p>
          ) : (
            <ul className="space-y-5">
              {wallets.map((w) => (
                <li
                  key={w.address}
                  className="flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm">
                      <Wallet w={w.label} />
                    </div>
                    <a
                      href={chainInfo(w.chain).explorer?.(w.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-faint hover:text-ink"
                    >
                      {chainInfo(w.chain).name} · {shortAddress(w.address)}
                    </a>
                  </div>
                  <div className="shrink-0 text-right text-sm">
                    <div>
                      {compact(w.balance)}{" "}
                      <span className="text-muted">{ticker}</span>
                    </div>
                    <div className="text-xs text-muted">
                      {w.since === null ? (
                        "tracking from today"
                      ) : (
                        <>
                          {w.change7d > 0 ? "+" : ""}
                          {w.change7d.toFixed(1)}% 7d
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tile>
      )}
    </div>
  );
}

/** Transaction link on the chain's explorer (Bitcoin-style coins included). */
function txUrl(chain: string, hash: string) {
  const utxo: Record<string, string> = {
    bitcoin: "https://mempool.space/tx/",
    litecoin: "https://blockchair.com/litecoin/transaction/",
    "bitcoin-cash": "https://blockchair.com/bitcoin-cash/transaction/",
    dogecoin: "https://blockchair.com/dogecoin/transaction/",
    zcash: "https://blockchair.com/zcash/transaction/",
  };
  if (utxo[chain]) return utxo[chain] + hash;
  if (chain === "solana") return `https://solscan.io/tx/${hash}`;
  if (chain === "tron") return `https://tronscan.org/#/transaction/${hash}`;
  return chainInfo(chain)
    .explorer?.(hash)
    .replace(/\/(address|account|token)\//, "/tx/");
}
