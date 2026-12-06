"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Verification } from "@/lib/types";

export interface AddressEntry {
  address: string;
  chain: string;
  label: string;
  status: Verification["status"];
  confirmations: number;
  required: number;
  by?: "community" | "team";
  /** Collected automatically from this source; not yet confirmed by members. */
  source?: string;
  project: { slug: string; name: string; ticker: string };
}

export interface ProjectEntry {
  slug: string;
  name: string;
  ticker: string;
  category: string;
}

/**
 * "Is this address legit?" Paste a contract address (or type a project name)
 * and see straight away whether DeFiance has verified it.
 */
export function AddressCheck({ addresses, projects }: { addresses: AddressEntry[]; projects: ProjectEntry[] }) {
  const [q, setQ] = useState("");
  const query = q.trim();
  const looksLikeAddress = /^0x[0-9a-fA-F]{6,}$/.test(query) || /^[1-9A-HJ-NP-Za-km-z]{30,}$/.test(query);

  const match = useMemo(() => {
    if (!looksLikeAddress) return null;
    const norm = (s: string) => (s.startsWith("0x") ? s.toLowerCase() : s);
    return addresses.filter((a) => norm(a.address) === norm(query));
  }, [addresses, query, looksLikeAddress]);

  const nameMatches = useMemo(() => {
    if (looksLikeAddress || query.length < 2) return [];
    const s = query.toLowerCase();
    return projects.filter((p) => p.name.toLowerCase().includes(s) || p.ticker.toLowerCase().startsWith(s)).slice(0, 5);
  }, [projects, query, looksLikeAddress]);

  const example =
    addresses.find((a) => a.status === "verified" && a.address.startsWith("0x")) ?? addresses.find((a) => a.address.startsWith("0x"));

  return (
    <div className="w-full">
      <label htmlFor="address-check" className="text-sm text-muted">
        Check a contract address before you use it
      </label>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <input
          id="address-check"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Paste a contract address or search a project"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-5 py-4 font-mono text-[15px] text-ink placeholder:font-sans placeholder:text-faint focus:border-ink/40 focus:outline-none"
        />
        {example && (
          <button
            type="button"
            onClick={() => setQ(example.address)}
            className="rounded-md bg-chip px-5 py-4 text-sm text-ink/80 hover:bg-line hover:text-ink"
          >
            Try an example
          </button>
        )}
      </div>

      <div aria-live="polite" className="mt-4 min-h-[3.5rem]">
        {match && match.length === 0 && (
          <div className="rounded-md border border-down/40 bg-down/10 px-5 py-4 text-sm">
            <span className="font-semibold text-down">Not on DeFiance.</span>{" "}
            <span className="text-ink/80">
              This address doesn&apos;t belong to any project we track. If someone sent it to you in a DM or a reply, treat it as a scam
              until proven otherwise.
            </span>
          </div>
        )}
        {match?.map((m) => (
          <div
            key={m.chain + m.address}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-5 py-4 text-sm ${
              m.status === "verified" ? "border-up/40 bg-up/10" : m.source ? "border-line-strong bg-panel" : "border-warn/40 bg-warn/10"
            }`}
          >
            <span>
              {m.status === "verified" ? (
                <span className="font-semibold text-up">
                  Verified{m.by === "team" ? " by the DeFiance team" : ` by ${m.confirmations} people`}.
                </span>
              ) : m.source && m.confirmations === 0 ? (
                <span className="font-semibold text-ink">
                  Matches the address {m.source} lists. <span className="font-normal text-warn">Not yet confirmed by members.</span>
                </span>
              ) : (
                <span className="font-semibold text-warn">
                  Pending, {m.confirmations} of {m.required} confirmations. Don&apos;t use it yet.
                </span>
              )}{" "}
              <span className="text-ink/80">
                {m.project.name} ({m.project.ticker}) · {m.label} on {m.chain}
              </span>
            </span>
            <Link href={`/projects/${m.project.slug}`} className="rounded bg-chip px-3 py-1.5 text-xs hover:bg-line">
              Open project
            </Link>
          </div>
        ))}
        {nameMatches.length > 0 && (
          <ul className="divide-y divide-line rounded-md border border-line bg-panel">
            {nameMatches.map((p) => (
              <li key={p.slug}>
                <Link href={`/projects/${p.slug}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-chip/60">
                  <span>
                    {p.name} <span className="text-muted">{p.ticker}</span>
                  </span>
                  <span className="text-xs text-muted">{p.category}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!looksLikeAddress && query.length >= 2 && nameMatches.length === 0 && (
          <p className="text-sm text-muted">No listed project matches &ldquo;{query}&rdquo;.</p>
        )}
      </div>
    </div>
  );
}
