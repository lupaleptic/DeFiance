"use client";

import { useState } from "react";
import { ME } from "@/lib/me";

/**
 * Copies a personal referral link. Visits and signups through it earn
 * the sharer points (tracked on DeFiance, no X API needed).
 * Until login exists, links carry DeFiant #1's number.
 */
export function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-share={path}
      onClick={async () => {
        const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
        const url = `${window.location.origin}${base}${path}?ref=${ME.number}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* ignore */
        }
      }}
      className="rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line"
      title="Copy your personal share link. Visits and signups through it earn you points."
    >
      {copied ? "Link copied" : "Share & earn points"}
    </button>
  );
}
