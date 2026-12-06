import type { ReactNode } from "react";
import { PulseThread } from "./pulse-thread";

/*
 * Cover for the Pulse (security) section: a thread in the DeFiance gradient
 * that draws itself as the section scrolls into view.
 */

export function PulseCover({ id, title, children }: { id?: string; title: ReactNode; children: ReactNode }) {
  return (
    <div id={id} data-pulse-cover className="scroll-mt-6 overflow-hidden rounded-[28px] border border-line">
      <div className="relative h-64 overflow-hidden sm:h-72">
        <PulseThread />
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
