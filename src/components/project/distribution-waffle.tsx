"use client";

import { useState } from "react";

/*
 * Distribution as a 10 x 10 dot grid: one dot is 1% of the initial supply.
 * The selected group's dots light up (filled column by column), the rest stay
 * dim. Pick a group from the list to light it.
 */

const ON = "#7c6cff";
const OFF = "rgba(155, 140, 255, 0.13)";

export function DistributionWaffle({ parts }: { parts: { group: string; percent: number }[] }) {
  const [sel, setSel] = useState(0);
  const cur = parts[sel] ?? parts[0];
  const lit = Math.round(cur.percent);
  return (
    <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
      <div
        className="grid aspect-square w-full max-w-[240px] shrink-0 grid-flow-col grid-cols-10 grid-rows-10 gap-[6px] self-center"
        role="img"
        aria-label={`${cur.group}: ${cur.percent}% of the initial supply`}
      >
        {Array.from({ length: 100 }, (_, i) => (
          <span
            key={i}
            className="rounded-full transition-colors duration-300"
            style={{ background: i < lit ? ON : OFF, transitionDelay: `${(i % 100) * 3}ms` }}
          />
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-end gap-3">
          <span className="bg-gradient-to-b from-[#9b8cff] to-[#d68cff] bg-clip-text text-6xl font-light leading-none tracking-tight text-transparent tabular-nums">
            {cur.percent}%
          </span>
        </div>
        <p className="mt-2 text-sm text-ink/85">{cur.group}</p>

        <ul className="mt-6 flex flex-wrap gap-2">
          {parts.map((d, i) => (
            <li key={d.group}>
              <button
                type="button"
                onClick={() => setSel(i)}
                onMouseEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
                aria-pressed={i === sel}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  i === sel ? "border-[#7c6cff] bg-[#7c6cff]/15 text-ink" : "border-line text-muted hover:text-ink"
                }`}
              >
                {d.group} <span className="tabular-nums opacity-70">{d.percent}%</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
