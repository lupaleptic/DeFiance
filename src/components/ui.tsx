import type { ReactNode } from "react";
import type { Verification } from "@/lib/types";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border border-line bg-panel p-6 ${className}`}>{children}</div>;
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-6 flex scroll-mt-6 flex-wrap items-center justify-between gap-4 px-1 sm:px-6">
      <h2 className="min-w-0 text-2xl font-light uppercase tracking-wide sm:text-[2.1rem]">{children}</h2>
      {action}
    </div>
  );
}

export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded bg-chip px-3 py-1 text-xs text-ink/80 ${className}`}>{children}</span>;
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="text-xs font-semibold text-ink/90">{children}</div>;
}

/** Shows how many people confirmed a piece of information. */
export function VerificationBadge({ v, compact = false }: { v: Verification; compact?: boolean }) {
  if (v.status === "verified" && v.by === "team") {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#c056ff]/40 bg-[#c056ff]/10 px-2.5 py-0.5 text-[11px] text-[#d68cff]"
        title="Checked by the DeFiance team against official sources"
      >
        <CheckIcon />
        {compact ? "Team" : "Checked by DeFiance"}
      </span>
    );
  }
  if (v.status === "verified") {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-up/30 bg-up/10 px-2.5 py-0.5 text-[11px] text-up"
        title={`Confirmed independently by ${v.confirmations} community members`}
      >
        <CheckIcon />
        {compact ? v.confirmations : `Verified by ${v.confirmations}`}
      </span>
    );
  }
  if (v.status === "aggregated") {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] text-muted"
        title={`Aggregated by DeFiance from ${v.source ?? "a public source"}. Read the source before acting on it.`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#c056ff]" />
        {compact ? "Aggregated" : `Aggregated · ${v.source ?? "public source"}`}
      </span>
    );
  }
  if (v.status === "disputed") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-down/40 bg-down/10 px-2.5 py-0.5 text-[11px] text-down">
        Disputed
      </span>
    );
  }
  if (v.source && v.confirmations === 0) {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] text-muted"
        title={`Collected automatically from ${v.source}. No DeFiance member has confirmed it yet.`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-warn" />
        {compact ? "Unverified" : `Unverified · from ${v.source}`}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warn/30 bg-warn/10 px-2.5 py-0.5 text-[11px] text-warn"
      title={`${v.confirmations} of ${v.required} confirmations needed`}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-warn" />
      {compact ? `${v.confirmations}/${v.required}` : `Pending ${v.confirmations}/${v.required}`}
    </span>
  );
}

export function CheckIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path d="M2 6.5 4.8 9 10 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Arrow({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 12 20" className="inline-block h-[0.42em] w-auto align-baseline" aria-hidden>
      <path
        d={up ? "M6 19V2M1 7l5-5 5 5" : "M6 1v17M1 13l5 5 5-5"}
        stroke="currentColor"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
