"use client";

import Link from "next/link";
import { useState } from "react";
import { shortDate } from "@/lib/format";
import { defiantName, ME } from "@/lib/me";
import type { HomeAlert } from "@/components/home/community-alerts";
import { STATUS } from "../flag-form";
import {
  alertOwner,
  reviewRisk,
  riskLabel,
  setAlertOwner,
  useDashboard,
  type RiskFlag,
} from "../store";

const TONE = { high: "bg-down", medium: "bg-warn", low: "bg-muted" } as const;
const btn = "rounded-md px-3 py-1.5 text-xs";

/** God mode: verify DeFiants' flags, and link every community alert to a DeFiant. */
export function AlertsAdmin({
  alerts,
  names,
}: {
  alerts: HomeAlert[];
  names: Record<string, string>;
}) {
  const { risks = [], members, alertOwners } = useDashboard();
  const [show, setShow] = useState<"pending" | "all">("pending");
  // Alerts are linked to the AI team and admins.
  const team = members
    .filter(
      (m) =>
        m.status === "active" &&
        (m.squad || m.role === "admin" || m.role === "founder"),
    )
    .map((m) => m.number)
    .sort((a, b) => a - b);
  const flags = risks.filter(
    (r) => show === "all" || (r.status ?? "pending") === "pending",
  );

  return (
    <div className="space-y-8">
      <section className="border border-line bg-panel p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-light uppercase tracking-wide">
            Flags to verify
          </h2>
          <div className="inline-flex rounded-md bg-chip p-1 text-xs">
            {(["pending", "all"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShow(s)}
                aria-pressed={show === s}
                className={`rounded px-3 py-1 ${show === s ? "bg-ink text-bg" : "text-ink/80"}`}
              >
                {s === "pending" ? "Waiting" : "All flags"}
              </button>
            ))}
          </div>
        </div>
        {flags.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            Nothing waiting. Flags DeFiants submit land here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {flags.map((r) => (
              <FlagRow key={r.id} r={r} name={names[r.project] ?? r.project} />
            ))}
          </ul>
        )}
      </section>

      <section className="border border-line bg-panel p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-light uppercase tracking-wide">
            All alerts
          </h2>
          <span className="text-xs text-muted">
            {alerts.length} in the last 30 days
          </span>
        </div>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {alerts.map((a) => {
            const owner = alertOwner(a.id, alertOwners);
            return (
              <li
                key={a.id}
                className="grid gap-2 py-3 text-sm lg:grid-cols-[150px_minmax(0,1fr)_170px] lg:items-center lg:gap-6"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${TONE[a.severity]}`}
                  />
                  <Link
                    href={`/projects/${a.slug}`}
                    className="truncate hover:underline"
                  >
                    {names[a.slug]}
                  </Link>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-faint">
                    {riskLabel(a.category)}{" "}
                    <span className="normal-case tracking-normal">
                      · {shortDate(a.date)}
                    </span>
                  </div>
                  <a
                    href={a.id}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-light text-ink/90 hover:text-ink"
                  >
                    {a.title}
                  </a>
                </div>
                <label className="flex items-center gap-2 text-xs text-muted">
                  <span className="sr-only">Linked DeFiant</span>
                  <select
                    value={owner}
                    onChange={(e) =>
                      setAlertOwner(a.id, Number(e.target.value))
                    }
                    className="w-full rounded-md border border-line bg-bg px-2 py-1.5 text-xs text-ink focus:border-line-strong focus:outline-none"
                  >
                    {(team.includes(owner) ? team : [owner, ...team]).map(
                      (n) => (
                        <option key={n} value={n}>
                          {defiantName(n)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function FlagRow({ r, name }: { r: RiskFlag; name: string }) {
  const st = STATUS[r.status ?? "pending"];
  return (
    <li className="grid gap-3 py-4 text-sm lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/projects/${r.project}`} className="hover:underline">
            {name}
          </Link>
          <span className="text-[11px] uppercase tracking-[0.16em] text-faint">
            {riskLabel(r.category)}
          </span>
          <span className="text-xs text-faint">
            {defiantName(r.by ?? ME.number)} · {shortDate(r.at)}
          </span>
        </div>
        {r.note && <p className="mt-1 text-ink/70">{r.note}</p>}
        {r.link && (
          <a
            href={r.link}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate text-xs text-muted hover:text-ink"
          >
            {r.link} ↗
          </a>
        )}
      </div>
      <div className="flex items-center gap-2 lg:justify-end">
        {(r.status ?? "pending") === "pending" ? (
          <>
            <button
              type="button"
              onClick={() => reviewRisk(r.id, "verified", ME.number)}
              className={`${btn} bg-ink text-bg hover:bg-ink/85`}
            >
              Verified
            </button>
            <button
              type="button"
              onClick={() => reviewRisk(r.id, "rejected", ME.number)}
              className={`${btn} bg-chip text-ink/80 hover:bg-line`}
            >
              Not confirmed
            </button>
          </>
        ) : (
          <>
            <span className={`text-xs ${st.cls}`}>
              {st.text}
              {r.reviewedBy ? ` · ${defiantName(r.reviewedBy)}` : ""}
            </span>
            <button
              type="button"
              onClick={() => reviewRisk(r.id, "pending", ME.number)}
              className="text-xs text-faint hover:text-ink"
            >
              Reopen
            </button>
          </>
        )}
      </div>
    </li>
  );
}
