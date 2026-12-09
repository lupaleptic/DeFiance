"use client";

import Link from "next/link";
import { shortDate } from "@/lib/format";
import {
  alertOwner,
  riskLabel,
  useDashboard,
} from "@/components/dashboard/store";
import { defiantName } from "@/lib/me";

export interface HomeAlert {
  id: string;
  slug: string;
  date: string;
  category: string;
  severity: "low" | "medium" | "high";
  title: string;
}

const TONE = { high: "bg-down", medium: "bg-warn", low: "bg-muted" } as const;
const TEXT = {
  high: "text-down",
  medium: "text-warn",
  low: "text-muted",
} as const;

/**
 * Community alerts on the homepage: found automatically or flagged by DeFiants,
 * each linked to a DeFiant. Flags show once the AI team has verified them.
 */
export function CommunityAlerts({
  alerts,
  names,
}: {
  alerts: HomeAlert[];
  names: Record<string, string>;
}) {
  const { risks = [], alertOwners } = useDashboard();
  const flagged: (HomeAlert & { by?: number })[] = risks
    .filter((r) => r.status === "verified" && names[r.project])
    .map((r) => ({
      id: r.link || r.id,
      slug: r.project,
      date: r.at.slice(0, 10),
      category: r.category,
      severity: "medium",
      title: r.note || r.link || "",
      by: r.by,
    }));
  const rows: (HomeAlert & { by?: number })[] = [...flagged, ...alerts].slice(
    0,
    8,
  );

  if (rows.length === 0) {
    return (
      <p className="border border-line bg-panel p-5 text-sm text-muted sm:p-7">
        No alerts in the last week.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line border border-line bg-panel">
      {rows.map((a) => {
        const by = a.by ?? alertOwner(a.id, alertOwners);
        const link = /^https?:/.test(a.id);
        return (
          <li
            key={a.id}
            className="grid gap-2 px-5 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:px-7"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${TONE[a.severity]}`}
              />
              <Link
                href={`/projects/${a.slug}`}
                className="truncate text-sm hover:underline"
              >
                {names[a.slug]}
              </Link>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em]">
                <span className={TEXT[a.severity]}>
                  Possible · {riskLabel(a.category)}
                </span>
                <span className="normal-case tracking-normal text-faint">
                  {shortDate(a.date)}
                </span>
              </div>
              {link ? (
                <a
                  href={a.id}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block truncate text-sm font-light text-ink/90 hover:text-ink"
                >
                  {a.title}
                </a>
              ) : (
                <p className="mt-1 truncate text-sm font-light text-ink/90">
                  {a.title}
                </p>
              )}
            </div>
            <span className="whitespace-nowrap text-xs text-muted">
              Flagged by {defiantName(by)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
