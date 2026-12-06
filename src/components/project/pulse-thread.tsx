"use client";

import { useEffect, useRef } from "react";

/*
 * A ribbon of threads in the DeFiance gradient across the Pulse cover. It
 * draws in from right to left as you scroll through the section, complete
 * when you reach its end. The
 * fanned ribbons and the thread's ends wiggle slowly; scrolling shifts the
 * wave and opens the fans a little. With reduced motion only the scroll
 * shift remains. Paused while off screen.
 */

/* Ribbons fanning out from the thread: [top, bottom] edge at the outer side. */
const LEFT: [number, number][] = [[-10, 60], [15, 95], [45, 125], [80, 150], [110, 180]];
const RIGHT: [number, number][] = [[-60, 5], [-35, 30], [-5, 55], [22, 80]];
const L = { x: 470, y: 128 }; // where the left ribbons meet the thread
const R = { x: 770, y: 88 }; // where the right ribbons leave it

function shapes(time: number, p: number) {
  const ph = time * 1.1 + p * 4;
  const open = 0.7 + 0.3 * p;
  const w = (i: number, k: number, amp: number) => amp * Math.sin(ph + i * 0.8 + k);
  const left = LEFT.map(([t, b], i) => {
    const tt = L.y + (t - L.y) * open + w(i, 0, 16);
    const bb = L.y + (b - L.y) * open + w(i, 0.7, 16);
    return `M-30,${tt} C170,${tt} 350,${L.y - 6} ${L.x},${L.y} C350,${L.y + 6} 170,${bb} -30,${bb} Z`;
  });
  const right = RIGHT.map(([t, b], i) => {
    const tt = R.y + (t - R.y) * open + w(i, 2, 18);
    const bb = R.y + (b - R.y) * open + w(i, 2.7, 18);
    return `M${R.x},${R.y} C930,${R.y - 6} 1060,${tt} 1240,${tt} L1240,${bb} C1060,${bb} 930,${R.y + 6} ${R.x},${R.y} Z`;
  });
  const y0 = 95 + w(0, 1, 10);
  const y1 = 25 + w(0, 3, 14);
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
    const reveal = svg.querySelector<SVGLinearGradientElement>("#pulse-thread-reveal")!;
    const draw = (time: number) => {
      // Progress through the Pulse section: 0 when its top reaches the bottom
      // of the screen, 1 when its end does. A section taller than the screen
      // completes as its top reaches the top, while the cover is still seen.
      const r = (svg.closest("[data-pulse-cover]") ?? svg).getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / Math.max(1, Math.min(r.height, vh * 0.95))));
      // Reveal from the right edge to the left, with a soft leading edge.
      const edge = 1260 - p * 1360;
      reveal.setAttribute("x1", String(edge));
      reveal.setAttribute("x2", String(edge + 100));
      const s = shapes(time, p);
      left.forEach((el, i) => el.setAttribute("d", s.left[i]));
      right.forEach((el, i) => el.setAttribute("d", s.right[i]));
      main.setAttribute("d", s.main);
    };
    const box = svg.parentElement!;
    // Reduced motion: no constant wiggle, only the small shift as you scroll.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let raf = 0;
      const onScroll = () => {
        if (!raf) raf = requestAnimationFrame(() => ((raf = 0), draw(0)));
      };
      draw(0);
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        window.removeEventListener("scroll", onScroll);
        cancelAnimationFrame(raf);
      };
    }
    let raf = 0;
    let visible = true;
    const loop = (ms: number) => {
      draw(ms / 1000);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(box);
    raf = requestAnimationFrame(loop);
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
            <stop offset="0" stopColor="#b026ff" />
            <stop offset="0.5" stopColor="#7a4dff" />
            <stop offset="1" stopColor="#3d6bff" />
          </linearGradient>
          <linearGradient id="pulse-thread-reveal" gradientUnits="userSpaceOnUse" x1="1260" x2="1360" y1="0" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask id="pulse-thread-mask" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1400" height="400">
            <rect x="-100" y="-100" width="1400" height="400" fill="url(#pulse-thread-reveal)" />
          </mask>
        </defs>
        <g mask="url(#pulse-thread-mask)">
        {init.left.map((d, i) => (
          <path key={`l${i}`} data-l d={d} fill="url(#pulse-thread-g)" opacity={0.16 + i * 0.07} />
        ))}
        {init.right.map((d, i) => (
          <path key={`r${i}`} data-r d={d} fill="url(#pulse-thread-g)" opacity={0.16 + i * 0.08} />
        ))}
        <path
          data-m
          d={init.main}
          fill="none"
          stroke="url(#pulse-thread-g)"
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 6px rgba(160, 60, 255, 0.55))" }}
          vectorEffect="non-scaling-stroke"
        />
        </g>
      </svg>
    </div>
  );
}
