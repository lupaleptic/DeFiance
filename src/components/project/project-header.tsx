import type { Project } from "@/lib/types";
import { relativeDays, shortDate } from "@/lib/format";
import { AccountIcon, accountNames } from "../icons";
import { Chip } from "../ui";
import { ShareButton } from "./share-button";

const statusStyle = {
  listed: { text: "Listed", cls: "border-up/40 bg-up/10 text-up" },
  validating: { text: "Community validating", cls: "border-warn/40 bg-warn/10 text-warn" },
  "delisting-requested": { text: "Delisting requested", cls: "border-down/40 bg-down/10 text-down" },
  delisted: { text: "Delisted", cls: "border-down/40 bg-down/10 text-down" },
} as const;

export function ProjectHeader({ project }: { project: Project }) {
  const { listing } = project;
  const s = statusStyle[listing.status];
  const initials = project.ticker.slice(0, 3);

  return (
    <section className="grid gap-10 px-1 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <Chip>{project.category}</Chip>
          <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${s.cls}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {s.text}
          </span>
        </div>

        <h1 className="mt-6 text-4xl font-light uppercase tracking-wide sm:text-[2.6rem]">
          {project.name}
          <sup className="ml-2 align-super text-sm font-normal tracking-normal text-ink/80">{project.ticker}</sup>
        </h1>

        <p className="mt-3 text-sm text-muted">
          {listing.status === "validating" ? "Proposed" : "Listed"} by{" "}
          <span className="font-semibold text-ink">{listing.listedBy.handle}</span>
          <span className="text-faint"> (Steward)</span> · {shortDate(listing.listedAt)} ·{" "}
          {listing.status === "validating" && listing.windowEndsAt ? (
            <>
              {listing.validators} validations so far, window closes {relativeDays(project.asOf, listing.windowEndsAt)}
            </>
          ) : (
            <>validated by {listing.validators} community members</>
          )}
        </p>

        <p className="mt-10 max-w-[68rem] text-[15px] leading-relaxed text-ink/85">{project.description}</p>

        <div className="mt-10">
          <div className="text-sm text-ink/80">Linked official accounts:</div>
          <ul className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            {project.accounts.map((a) => {
              const verified = a.verification.status === "verified";
              return (
                <li key={a.kind}>
                  <a
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group relative flex items-center ${verified ? "text-ink" : "text-faint"} hover:text-ink`}
                    title={`${accountNames[a.kind]}: ${a.handle} — ${
                      verified
                        ? `verified by ${a.verification.confirmations} people`
                        : `pending, ${a.verification.confirmations}/${a.verification.required} confirmations`
                    }`}
                  >
                    <AccountIcon kind={a.kind} />
                    <span
                      className={`absolute -right-1.5 -top-1 h-2 w-2 rounded-full ring-2 ring-bg ${verified ? "bg-up" : "bg-warn"}`}
                      aria-hidden
                    />
                    <span className="sr-only">
                      {accountNames[a.kind]} {a.handle} ({verified ? "verified" : "pending verification"})
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[11px] text-faint">
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-up" /> verified by the community
            <span className="ml-4 mr-1 inline-block h-1.5 w-1.5 rounded-full bg-warn" /> pending verification
          </p>
        </div>
      </div>

      <div className="flex flex-row items-start gap-4 lg:flex-col lg:items-end">
        <div
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-2xl font-light text-white sm:h-32 sm:w-32 lg:order-none"
          style={{ background: `linear-gradient(135deg, ${project.logoGradient[0]}, ${project.logoGradient[1]})` }}
          aria-label={`${project.name} logo`}
        >
          {initials}
        </div>
        <div className="flex flex-wrap gap-2 lg:mt-6 lg:justify-end">
          <ShareButton path={`/projects/${project.slug}`} />
          {listing.status === "listed" && (
            <button
              type="button"
              className="rounded-md border border-line px-5 py-2 text-sm text-muted hover:border-down/50 hover:text-down"
              title="Ask Stewards to review this listing. You'll need to give reasons and evidence."
            >
              Request delisting
            </button>
          )}
          {listing.status === "validating" && (
            <button type="button" className="rounded-md border border-warn/40 px-5 py-2 text-sm text-warn hover:bg-warn/10">
              Validate listing
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
