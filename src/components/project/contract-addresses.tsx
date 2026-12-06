import type { ContractAddress } from "@/lib/types";
import { chains, shortAddress, shortDate } from "@/lib/format";
import { Card, VerificationBadge } from "../ui";
import { CopyButton } from "./copy-button";

export function ContractAddresses({ contracts }: { contracts: ContractAddress[] }) {
  const pending = contracts.filter((c) => c.verification.status !== "verified").length;

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <p className="text-xs text-muted">
          Each address is submitted blind by independent Securers and goes live once{" "}
          <span className="text-ink">5 matching confirmations</span> are in. Always copy from here, never from DMs.
        </p>
        {pending > 0 && (
          <span className="text-xs text-warn">
            {pending} awaiting verification. Don&apos;t use until verified.
          </span>
        )}
      </div>
      <ul className="divide-y divide-line">
        {contracts.map((c) => {
          const chain = chains[c.chain];
          const verified = c.verification.status === "verified";
          return (
            <li
              key={`${c.chain}-${c.address}`}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-6 py-4 md:grid-cols-[180px_110px_1fr_auto_auto]"
            >
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: chain.color }} aria-hidden />
                <span className="text-sm">{chain.name}</span>
              </div>
              <span className="hidden text-xs uppercase tracking-wider text-muted md:block">{c.label}</span>

              <div className="col-span-2 min-w-0 md:col-span-1">
                <span className="mr-2 text-xs uppercase tracking-wider text-muted md:hidden">{c.label}</span>
                <code className={`break-all font-mono text-[13px] ${verified ? "text-ink" : "text-faint line-through decoration-faint/40"}`}>
                  <span className="hidden xl:inline">{c.address}</span>
                  <span className="xl:hidden">{shortAddress(c.address)}</span>
                </code>
              </div>

              <div className="order-first col-start-2 row-start-1 md:order-none md:col-auto md:row-auto">
                <VerificationBadge v={c.verification} />
              </div>

              <div className="col-span-2 flex items-center gap-2 md:col-span-1">
                {verified ? (
                  <>
                    <CopyButton value={c.address} />
                    <a
                      href={chain.explorer(c.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded bg-chip px-3 py-1.5 text-xs text-ink/80 hover:bg-line hover:text-ink"
                    >
                      Explorer ↗
                    </a>
                  </>
                ) : (
                  <button type="button" className="rounded border border-warn/40 px-3 py-1.5 text-xs text-warn hover:bg-warn/10">
                    Help verify
                  </button>
                )}
              </div>
              {verified && c.verification.verifiedAt && (
                <span className="sr-only">Verified on {shortDate(c.verification.verifiedAt)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
