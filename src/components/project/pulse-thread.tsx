"use client";

import { useEffect, useRef } from "react";

/*
 * A ribbon of threads in the DeFiance gradient across the Pulse cover. The
 * fanned ribbons and the thread's ends wiggle slowly; scrolling shifts the
 * wave and opens the fans a little. Static for reduced motion, and paused
 * while off screen.
 */

/* Ribbons fanning out from the thread: [top, bottom] edge at the outer side. */
const LEFT: [number, number][] = [[-10, 60], [15, 95], [45, 125], [80, 150], [110, 180]];
const RIGHT: [number, number][] = [[-60, 5], [-35, 30], [-5, 55], [22, 80]];
const L = { x: 470, y: 128 }; // where the left ribbons meet the thread
const R = { x: 770, y: 88 }; // where the right ribbons leave it

function shapes(time: number, p: number) {
  const ph = time * 0.55 + p * 2.4;
  const open = 0.75 + 0.25 * p;
  const w = (i: number, k: number, amp: number) => amp * Math.sin(ph + i * 0.8 + k);
  const left = LEFT.map(([t, b], i) => {
    const tt = L.y + (t - L.y) * open + w(i, 0, 9);
    const bb = L.y + (b - L.y) * open + w(i, 0.7, 9);
    return `M-30,${tt} C170,${tt} 350,${L.y - 6} ${L.x},${L.y} C350,${L.y + 6} 170,${bb} -30,${bb} Z`;
  });
  const right = RIGHT.map(([t, b], i) => {
    const tt = R.y + (t - R.y) * open + w(i, 2, 10);
    const bb = R.y + (b - R.y) * open + w(i, 2.7, 10);
    return `M${R.x},${R.y} C930,${R.y - 6} 1060,${tt} 1240,${tt} L1240,${bb} C1060,${bb} 930,${R.y + 6} ${R.x},${R.y} Z`;
  });
  const y0 = 95 + w(0, 1, 6);
  const y1 = 25 + w(0, 3, 9);
  const main =
    `M-40,${y0} C150,${y0} 330,100 ${L.x},${L.y} C560,146 640,170 652,152 C664,134 560,92 578,80 ` +
    `C596,68 660,92 ${R.x},${R.y} C900,84 1050,${y1 + 30} 1240,${y1}`;
  return { left, right, main };
}

export function PulseThread() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const paths = (sel: string) => Array.from(svg.querySelectorAll<SVGPathElement>(sel));
    const left = paths("[data-l]");
    const right = paths("[data-r]");
    const main = svg.querySelector<SVGPathElement>("[data-m]")!;
    const draw = (time: number) => {
      const r = svg.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      const s = shapes(time, p);
      left.forEach((el, i) => el.setAttribute("d", s.left[i]));
      right.forEach((el, i) => el.setAttribute("d", s.right[i]));
      main.setAttribute("d", s.main);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(0);
      return;
    }
    let raf = 0;
    let visible = false;
    const loop = (ms: number) => {
      draw(ms / 1000);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(svg);
    draw(0);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const init = shapes(0, 0.5);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[78%]" aria-hidden>
      <svg ref={ref} viewBox="0 0 1200 200" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id="pulse-thread-g" gradientUnits="userSpaceOnUse" x1="0" x2="1200" y1="0" y2="0">
            <stop offset="0" stopColor="#c056ff" />
            <stop offset="0.5" stopColor="#9b8cff" />
            <stop offset="1" stopColor="#6c8cff" />
          </linearGradient>
        </defs>
        {init.left.map((d, i) => (
          <path key={`l${i}`} data-l d={d} fill="url(#pulse-thread-g)" opacity={0.07 + i * 0.025} />
        ))}
        {init.right.map((d, i) => (
          <path key={`r${i}`} data-r d={d} fill="url(#pulse-thread-g)" opacity={0.07 + i * 0.03} />
        ))}
        <path
          data-m
          d={init.main}
          fill="none"
          stroke="url(#pulse-thread-g)"
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.9}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
