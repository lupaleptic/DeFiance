"use client";

import { useState } from "react";

/*
 * Distribution as a 10 x 10 dot grid: one dot is 1% of the initial supply.
 * Every group gets its own color, filled column by column from the largest.
 * Hovering (or focusing) a group fades the others.
 */

const COLORS = ["#8b6cff", "#2fa8e0", "#bf8f26", "#d65aa8", "#4f63e8", "#a87fff", "#a8701a", "#1fa39e"];
const OFF = "rgba(155, 140, 255, 0.13)";

/** Whole dots per group (largest remainder), never more than 100 in total. */
function dots(parts: { percent: number }[]) {
  const total = parts.reduce((s, p) => s + p.percent, 0);
  const scale = total > 100 ? 100 / total : 1;
  const raw = parts.map((p) => p.percent * scale);
  const out = raw.map(Math.floor);
  const target = Math.min(100, Math.round(raw.reduce((s, x) => s + x, 0)));
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; out.reduce((s, x) => s + x, 0) < target && k < order.length; k++) out[order[k][1]]++;
  return out;
}

export function DistributionWaffle({ parts }: { parts: { group: string; percent: number }[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const counts = dots(parts);
  const owner: number[] = [];
  counts.forEach((n, g) => owner.push(...Array(n).fill(g)));
  const shown = parts[sel ?? 0];
  const color = (g: number) => COLORS[g % COLORS.length];

  return (
    <div className="flex flex-col gap-8 sm:flex-row sm:items-center" onMouseLeave={() => setSel(null)}>
      <div
        className="grid aspect-square w-full max-w-[240px] shrink-0 grid-flow-col grid-cols-10 grid-rows-10 gap-[6px] self-center"
        role="img"
        aria-label={parts.map((d) => `${d.group} ${d.percent}%`).join(", ")}
      >
        {Array.from({ length: 100 }, (_, i) => {
          const g = owner[i];
          const faded = sel !== null && g !== sel;
          return (
            <span
              key={i}
              onMouseEnter={g !== undefined ? () => setSel(g) : undefined}
              className="rounded-full transition-opacity duration-300"
              style={{ background: g === undefined ? OFF : color(g), opacity: faded ? 0.15 : 1 }}
            />
          );
        })}
      </div>

      <div className="min-w-0 flex-1">
        <span
          className="block text-6xl font-light leading-none tracking-tight tabular-nums transition-colors duration-300"
          style={{ color: sel === null ? undefined : color(sel) }}
        >
          {sel === null ? (
            <span className="bg-gradient-to-b from-[#9b8cff] to-[#d68cff] bg-clip-text text-transparent">{shown.percent}%</span>
          ) : (
            `${shown.percent}%`
          )}
        </span>
        <p className="mt-2 text-sm text-ink/85">{shown.group}</p>

        <ul className="mt-6 flex flex-wrap gap-2">
          {parts.map((d, i) => (
            <li key={d.group}>
              <button
                type="button"
                onClick={() => setSel(sel === i ? null : i)}
                onMouseEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
                onBlur={() => setSel(null)}
                aria-pressed={i === sel}
                className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-[opacity,color,border-color] duration-300 ${
                  i === sel ? "border-line-strong text-ink" : "border-line text-muted hover:text-ink"
                } ${sel !== null && i !== sel ? "opacity-40" : ""}`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color(i) }} aria-hidden />
                {d.group} <span className="tabular-nums opacity-70">{d.percent}%</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
