import type { CSSProperties, ReactNode } from "react";

/*
 * Cover for the Pulse (security) section: thin glowing arcs on black that
 * ripple outward from below, like a pulse. Pure CSS (see .pulse-ring in
 * globals.css); motion stops for people who ask for reduced motion.
 */

const RINGS = 8;
const PERIOD = 9; // seconds for one ring to travel out

export function PulseCover({ id, title, children }: { id?: string; title: ReactNode; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-6 overflow-hidden rounded-[28px] border border-line bg-[#07050c]">
      <div className="relative h-64 overflow-hidden sm:h-72">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {Array.from({ length: RINGS }, (_, i) => (
            <span key={i} className="pulse-ring" style={{ animationDelay: `${(-PERIOD * i) / RINGS}s` } as CSSProperties} />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#07050c]" />
        </div>
        <div className="relative flex h-full items-end px-5 pb-6 sm:px-8">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#d68cff]">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#d68cff]" />
              Security
            </div>
            <h2 className="text-2xl font-light uppercase tracking-wide sm:text-[2.1rem]">{title}</h2>
          </div>
        </div>
      </div>
      <div className="p-3 sm:p-6">{children}</div>
    </div>
  );
}
