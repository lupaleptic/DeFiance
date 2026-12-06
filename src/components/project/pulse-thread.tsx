"use client";

import { useEffect, useRef } from "react";

/*
 * A ribbon of threads in the DeFiance gradient, drawn across the Pulse cover.
 * Scrolling the section into view draws the main thread and gently gathers
 * the fanned strands (driven by --p, 0 to 1). Static for reduced motion.
 */

/* Ribbons fanning out from the thread: [top, bottom] edge at the outer side. */
const LEFT: [number, number][] = [[-10, 60], [15, 95], [50, 125], [85, 150], [110, 175]];
const RIGHT: [number, number][] = [[-60, 10], [-35, 35], [-5, 60], [20, 85]];
const L = { x: 470, y: 128 }; // where the left ribbons meet the thread
const R = { x: 770, y: 88 }; // where the right ribbons leave it
const MAIN =
  "M-20,95 C150,95 330,100 470,128 C560,146 640,170 652,152 C664,134 560,92 578,80 C596,68 660,92 770,88 C900,84 1050,50 1230,10";

export function PulseThread() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9)));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="pulse-thread pointer-events-none absolute inset-x-0 top-0 h-[78%]" aria-hidden>
      <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="pulse-thread-g" gradientUnits="userSpaceOnUse" x1="0" x2="1200" y1="0" y2="0">
            <stop offset="0" stopColor="#c056ff" />
            <stop offset="0.5" stopColor="#9b8cff" />
            <stop offset="1" stopColor="#6c8cff" />
          </linearGradient>
        </defs>
        <g className="pulse-thread-left">
          {LEFT.map(([t, b], i) => (
            <path
              key={t}
              d={`M-20,${t} C180,${t} 360,${L.y - 6} ${L.x},${L.y} C360,${L.y + 6} 180,${b} -20,${b} Z`}
              fill="url(#pulse-thread-g)"
              opacity={0.07 + i * 0.025}
            />
          ))}
        </g>
        <g className="pulse-thread-right">
          {RIGHT.map(([t, b], i) => (
            <path
              key={t}
              d={`M${R.x},${R.y} C920,${R.y - 6} 1060,${t} 1220,${t} L1220,${b} C1060,${b} 920,${R.y + 6} ${R.x},${R.y} Z`}
              fill="url(#pulse-thread-g)"
              opacity={0.07 + i * 0.03}
            />
          ))}
        </g>
        <path
          className="pulse-thread-main"
          d={MAIN}
          pathLength={1}
          fill="none"
          stroke="url(#pulse-thread-g)"
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.85}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
