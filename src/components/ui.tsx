import type { ReactNode } from "react";
import type { Verification } from "@/lib/types";
import { GUEST_NAME } from "@/lib/me";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-line bg-panel p-6 ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({
  children,
  action,
  id,
}: {
  children: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      className="mb-6 flex scroll-mt-6 flex-wrap items-center justify-between gap-4 px-1 sm:px-6"
    >
      <h2 className="min-w-0 text-2xl font-light uppercase tracking-wide sm:text-[2.1rem]">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function Chip({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded bg-chip px-3 py-1 text-xs text-ink/80 ${className}`}
    >
      {children}
    </span>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="text-xs font-semibold text-ink/90">{children}</div>;
}

/** Shows how many people confirmed a piece of information. */
export function VerificationBadge({
  v,
  compact = false,
}: {
  v: Verification;
  compact?: boolean;
}) {
  if (v.status === "verified") {
    return (
      <span
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-up/30 bg-up/10 px-2.5 py-0.5 text-[11px] text-up"
        title={`Validated${v.source ? `: ${v.source} agree` : ""}.${v.squad ? ` Cross-checked ${v.squad} times by ${GUEST_NAME ? "the DeFiance team with AI assistance" : "the AI Special Squad (DeFiance team accounts)"}.` : ""} ${GUEST_NAME ? "" : " See About."}`}
      >
        <CheckIcon />
        Validated
      </span>
    );
  }
  // Collected data carries no badge: only validation state is shown.
  if (v.status === "aggregated") return null;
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
        title={`Collected automatically from ${v.source}. Not validated yet: check it on the explorer before you use it.`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-warn" />
        {compact ? "Not validated" : `Not validated · from ${v.source}`}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warn/30 bg-warn/10 px-2.5 py-0.5 text-[11px] text-warn"
      title={`${v.confirmations} of ${v.required} confirmations needed`}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-warn" />
      {compact
        ? `${v.confirmations}/${v.required}`
        : `Pending ${v.confirmations}/${v.required}`}
    </span>
  );
}

export function CheckIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path
        d="M2 6.5 4.8 9 10 3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Arrow({ up }: { up: boolean }) {
  return (
    <svg
      viewBox="0 0 12 20"
      className="inline-block h-[0.42em] w-auto align-baseline"
      aria-hidden
    >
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

/**
 * Status colours for data that isn't shown yet: green when it is coming soon,
 * red when it isn't available, purple while a new listing's data is being gathered.
 */
export const status = {
  soon: "text-up",
  missing: "text-down",
  gathering: "text-new",
} as const;

export const gatheringNote = (name: string) =>
  `New listing: we're still gathering data for ${name}.`;

/** The project page's tile: a square panel with an uppercase title and optional meta on the right. */
export function Tile({
  title,
  meta,
  children,
  className = "",
}: {
  title: ReactNode;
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

/** A thin progress line, as on the project page. */
export function Meter({
  value,
  className = "bg-up",
}: {
  value: number;
  className?: string;
}) {
  return (
    <div className="h-[3px] bg-line">
      <div
        className={`h-full transition-all duration-500 ${className}`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
