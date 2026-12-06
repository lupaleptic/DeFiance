import type { ReactNode } from "react";

/** Title block at the top of each dashboard page. */
export function PageHeader({ eyebrow, title, children, action }: { eyebrow?: string; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="text-xs uppercase tracking-[0.2em] text-muted">{eyebrow}</div>}
        <h1 className="mt-2 text-3xl font-light uppercase tracking-wide sm:text-5xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
