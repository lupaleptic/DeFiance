import type { ContractAddress } from "@/lib/types";
import { chainInfo, shortAddress, shortDate } from "@/lib/format";
import { Card, VerificationBadge } from "../ui";
import { CopyButton } from "./copy-button";
import { GUEST_NAME } from "@/lib/me";

/** Rows shown before "Show all" (some tokens live on dozens of chains). */
const SHOWN = 6;

function Row({ c }: { c: ContractAddress }) {
  const chain = chainInfo(c.chain);
  const verified = c.verification.status === "verified";
  const auto = !!c.verification.source;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-6 py-4 lg:grid-cols-[160px_90px_minmax(0,1fr)_auto_auto]">
      <div className="flex items-center gap-3">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: chain.color }}
          aria-hidden
        />
        <span className="text-sm">{chain.name}</span>
      </div>
      <span className="hidden text-xs uppercase tracking-wider text-muted lg:block">
        {c.label}
      </span>

      <div className="col-span-2 min-w-0 lg:col-span-1">
        <span className="mr-2 text-xs uppercase tracking-wider text-muted lg:hidden">
          {c.label}
        </span>
        <code
          className={`break-all font-mono text-[13px] ${
            verified
              ? "text-ink"
              : auto
                ? "text-ink/60"
                : "text-faint line-through decoration-faint/40"
          }`}
        >
          <span className="hidden sm:inline xl:hidden 2xl:inline">
            {c.address}
          </span>
          <span className="hidden xl:inline 2xl:hidden">
            {shortAddress(c.address)}
          </span>
          <span className="sm:hidden">{shortAddress(c.address)}</span>
        </code>
      </div>

      <div className="order-first col-start-2 row-start-1 lg:order-none lg:col-auto lg:row-auto">
        <VerificationBadge v={c.verification} />
        {verified && !!c.verification.squad && (
          <span className="mt-1 block whitespace-nowrap text-right text-[11px] text-muted lg:text-left">
            {c.verification.squad} {GUEST_NAME ? "team" : "squad"} checks
          </span>
        )}
      </div>

      <div className="col-span-2 flex items-center gap-2 lg:col-span-1">
        {verified && <CopyButton value={c.address} />}
        {(verified || auto) && chain.explorer && (
          <a
            href={chain.explorer(c.address)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded bg-chip px-3 py-1.5 text-xs text-ink/80 hover:bg-line hover:text-ink"
          >
            Explorer ↗
          </a>
        )}
        {!verified && (
          <button
            type="button"
            className="rounded border border-warn/40 px-3 py-1.5 text-xs text-warn hover:bg-warn/10"
          >
            Help validate
          </button>
        )}
      </div>
      {verified && c.verification.verifiedAt && (
        <span className="sr-only">
          Verified on {shortDate(c.verification.verifiedAt)}
        </span>
      )}
    </li>
  );
}

export function ContractAddresses({
  contracts,
  native = false,
  name,
  ticker,
}: {
  contracts: ContractAddress[];
  native?: boolean;
  name: string;
  ticker: string;
}) {
  if (native) {
    return (
      <Card>
        <p className="text-sm leading-relaxed text-ink/85">
          <span className="text-[#9b8cff]">{ticker} is a native coin.</span>{" "}
          {name} runs on its own blockchain, so there is no token contract to
          copy. Anyone offering you a &ldquo;{ticker} contract address&rdquo; is
          running a scam.
        </p>
      </Card>
    );
  }

  const pending = contracts.filter(
    (c) => c.verification.status !== "verified",
  ).length;
  // Where the addresses came from: the original source, not the list of sources that agreed on a validated one.
  const collected =
    contracts.find(
      (c) => c.verification.status !== "verified" && c.verification.source,
    )?.verification.source ??
    contracts
      .find((c) => c.verification.source)
      ?.verification.source?.split(", ")[0];
  const key = (c: ContractAddress) => `${c.chain}-${c.address}`;

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <p className="text-xs text-muted">
          {collected ? (
            <>
              Collected from <span className="text-ink">{collected}</span>. An
              address shows as <span className="text-ink">Validated</span> once
              it is read on its own blockchain and independent sources agree,
              then cross-checked by{" "}
              {GUEST_NAME
                ? "the DeFiance team with AI assistance"
                : "the AI Special Squad (DeFiance team accounts)"}
              . Until then, check it on the explorer before you use it.
            </>
          ) : (
            <>
              Each address is submitted blind by independent DeFiants and goes
              live once{" "}
              <span className="text-ink">5 matching confirmations</span> are in.
              Always copy from here, never from DMs.
            </>
          )}
        </p>
        {pending > 0 && (
          <span className="text-xs text-warn">
            {pending} awaiting validation
            {collected ? "" : ". Don't use until validated"}.
          </span>
        )}
      </div>
      <ul className="divide-y divide-line">
        {contracts.slice(0, SHOWN).map((c) => (
          <Row key={key(c)} c={c} />
        ))}
      </ul>
      {contracts.length > SHOWN && (
        <details className="group border-t border-line">
          <summary className="cursor-pointer list-none px-6 py-4 text-sm text-ink/80 hover:text-ink">
            <span className="group-open:hidden">
              Show all {contracts.length} chains ↓
            </span>
            <span className="hidden group-open:inline">Show fewer ↑</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {contracts.slice(SHOWN).map((c) => (
              <Row key={key(c)} c={c} />
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
