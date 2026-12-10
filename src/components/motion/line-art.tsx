"use client";

import { useEffect, useRef } from "react";

/**
 * Thin-line drawings: each draws itself, fires its moment (a dot pulses in the
 * meaning's tone), then erases and loops. Ported from the motion lab.
 */

type Pt = [number, number];
interface Def {
  tone: string;
  lines: Pt[][];
  node: Pt;
  stat: string;
}

const T = { line: "#262626", mid: "#3a3a3a", grey: "#5c5c5c", ink: "#f2f2f2", up: "#1fe07a", down: "#ff2d1f", warn: "#ffb21f", new: "#b18cff", accent: "#9b8cff" };
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const sm = (k: number) => {
  k = Math.max(0, Math.min(1, k));
  return k * k * (3 - 2 * k);
};
const pd = (pts: Pt[]) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
const fn = (f: (x: number) => number, a = 44, b = 276, s = 2): Pt[] => {
  const p: Pt[] = [];
  for (let x = a; x <= b; x += s) p.push([x, f(x)]);
  if (p[p.length - 1][0] !== b) p.push([b, f(b)]);
  return p;
};
const hl = (y: number, c = T.line, dash = "2 5") =>
  `<line x1="40" x2="280" y1="${y}" y2="${y}" stroke="${c}" stroke-width="1.25" stroke-dasharray="${dash}"/>`;
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 60): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });

export const LINE_ART = {
  validated: {
    tone: T.up,
    lines: [
      fn((x) => (x < 200 ? 100 - 44 * (1 - sm((x - 44) / 156)) : 100)),
      fn((x) => (x < 200 ? 100 + 44 * (1 - sm((x - 44) / 156)) : 100)),
    ],
    node: [200, 100],
    stat: `<circle cx="44" cy="56" r="3" fill="${T.mid}"/><circle cx="44" cy="144" r="3" fill="${T.mid}"/>`,
  },
  alert: {
    tone: T.down,
    lines: [fn((x) => 128 + 3 * Math.sin(x / 7) - 74 * Math.exp(-((x - 186) ** 2) / 90))],
    node: [186, 128 + 3 * Math.sin(186 / 7) - 74],
    stat: hl(128),
  },
  report: {
    tone: T.accent,
    lines: [arc(160, 150, 92, Math.PI, Math.PI * 1.78)],
    node: [160 + 92 * Math.cos(Math.PI * 1.78), 150 + 92 * Math.sin(Math.PI * 1.78)],
    stat: `<path d="${pd(arc(160, 150, 92, Math.PI, Math.PI * 2))}" fill="none" stroke="${T.line}" stroke-width="1.25"/>`,
  },
  event: {
    tone: T.new,
    lines: [fn(() => 110, 44, 236)],
    node: [236, 110],
    stat:
      Array.from({ length: 9 }, (_, i) => `<line x1="${44 + i * 29}" x2="${44 + i * 29}" y1="104" y2="116" stroke="${T.line}" stroke-width="1.25"/>`).join("") +
      hl(110, T.line, "1 0"),
  },
  unlock: {
    tone: T.warn,
    lines: [[[44, 150], [100, 150], [100, 128], [150, 128], [150, 106], [200, 106], [200, 84], [250, 84], [250, 62], [276, 62]]],
    node: [250, 62],
    stat: hl(62),
  },
  vote: {
    tone: T.up,
    lines: [[[110, 160], [110, 112]], [[160, 160], [160, 62]], [[210, 160], [210, 96]]],
    node: [160, 62],
    stat: `<line x1="80" x2="240" y1="160" y2="160" stroke="${T.mid}" stroke-width="1.25"/>`,
  },
  sentiment: {
    tone: T.up,
    lines: [fn((x) => 100 - 46 * Math.tanh((x - 160) / 40) + 5 * Math.sin((x - 160) / 11))],
    node: [160, 100],
    stat: hl(100, T.grey, "3 4"),
  },
  listing: {
    tone: T.new,
    lines: [fn((x) => 150 - 70 * sm((x - 44) / 176), 44, 220)],
    node: [220, 80],
    stat: Array.from({ length: 18 }, (_, i) => `<circle cx="${172 + (i % 6) * 18}" cy="${62 + Math.floor(i / 6) * 18}" r="1.6" fill="${T.mid}"/>`).join(""),
  },
} satisfies Record<string, Def>;
export type LineArtKind = keyof typeof LINE_ART;

const len = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
function atLen(p: Pt[], n: Pt) {
  let best = 0, bd = 1e9, s = 0;
  const L = len(p);
  p.forEach((q, i) => {
    if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]);
    const d = Math.hypot(q[0] - n[0], q[1] - n[1]);
    if (d < bd) {
      bd = d;
      best = s / L;
    }
  });
  return best;
}

const CYCLE = 6400;

export function LineArt({ kind, className = "" }: { kind: LineArtKind; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const D: Def = LINE_ART[kind];
  const paths = D.lines.map(pd);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const lit = [...svg.querySelectorAll<SVGPathElement>(".lit")];
    const ring = svg.querySelector<SVGCircleElement>(".ring")!;
    const node = svg.querySelector<SVGCircleElement>(".node")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const longest = D.lines.reduce((a, b) => (len(b) > len(a) ? b : a));
    const at = atLen(longest, D.node);
    const offset = Math.random() * CYCLE;
    let fired = -1, vis = false, raf = 0;

    const draw = (now: number) => {
      const k = reduce ? 0.5 : ((now + offset) % CYCLE) / CYCLE;
      const a = reduce ? 1 : ease(Math.min(1, k / 0.45));
      const b = reduce ? 0 : ease(Math.max(0, (k - 0.62) / 0.33));
      for (const l of lit) {
        l.setAttribute("stroke-dasharray", `${Math.max(0, a - b)} 2`);
        l.setAttribute("stroke-dashoffset", String(-b));
      }
      if (k < 0.02) fired = -1;
      else if (fired < 0 && a >= at - 0.001) fired = now;
      const on = fired >= 0 && b < at, rk = on ? Math.min(1, (now - fired) / 2200) : 0;
      node.setAttribute("fill", on || reduce ? D.tone : "#2a2a2a");
      ring.setAttribute("r", String(4 + rk * 16));
      ring.setAttribute("stroke-opacity", String(on && !reduce ? (1 - rk) * 0.6 : 0));
    };
    const loop = (now: number) => {
      if (vis) draw(now);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => (vis = e.isIntersecting), { rootMargin: "80px" });
    io.observe(svg);
    if (reduce) draw(0);
    else raf = requestAnimationFrame(loop);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [D]);

  return (
    <svg
      ref={ref}
      viewBox="0 20 320 170"
      aria-hidden="true"
      className={`block h-full w-full ${className}`}
      dangerouslySetInnerHTML={{
        __html: `${D.stat}
      ${paths.map((d) => `<path d="${d}" fill="none" stroke="#222" stroke-width="1.5" stroke-linejoin="round"/>`).join("")}
      ${paths.map((d) => `<path class="lit" d="${d}" fill="none" stroke="${T.ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="0 2"/>`).join("")}
      <circle class="ring" cx="${D.node[0]}" cy="${D.node[1]}" r="4" fill="none" stroke="${D.tone}" stroke-width="1.25" stroke-opacity="0"/>
      <circle class="node" cx="${D.node[0]}" cy="${D.node[1]}" r="3.5" fill="#2a2a2a"/>`,
      }}
    />
  );
}
