import type { Project } from "@/lib/types";
import { TeamEmblem } from "../team-emblem";
import { longDate, relativeDays, shortDate } from "@/lib/format";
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
          {project.rank ? <Chip>Rank #{project.rank}</Chip> : null}
          <Chip>{project.category}</Chip>
          {project.source ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-warn" />
              Awaiting community validation
            </span>
          ) : (
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${s.cls}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {s.text}
            </span>
          )}
          {project.cohort === "early" && (
            <span className="inline-flex items-center gap-2 rounded-full border border-down/40 bg-down/10 px-3 py-1 text-xs text-down">
              Young token · high risk
            </span>
          )}
        </div>

        <h1 className="mt-6 text-[clamp(1.9rem,8vw,2.25rem)] font-light uppercase tracking-wide [overflow-wrap:anywhere] sm:text-[2.6rem]">
          {project.name}
          <sup className="ml-2 align-super text-sm font-normal tracking-normal text-ink/80">{project.ticker}</sup>
        </h1>

        {project.source ? (
          <p className="mt-3 text-sm text-muted">
            Added by <span className="font-semibold text-ink">the DeFiance team</span> from {project.source.names[0]} data ·{" "}
            {longDate(project.source.fetchedAt)} · not yet validated by the community
          </p>
        ) : (
        <p className="mt-3 text-sm text-muted">
          {listing.status === "validating" ? "Proposed" : "Listed"} by{" "}
          <span className="font-semibold text-ink">{listing.listedBy.handle}</span>
          {listing.listedBy.team && <TeamEmblem className="ml-1" />}
          {!listing.listedBy.team && <span className="text-faint"> (Rank {listing.listedBy.tier})</span>} · {shortDate(listing.listedAt)} ·{" "}
          {listing.status === "validating" && listing.windowEndsAt ? (
            <>
              {listing.validators} validations so far, window closes {relativeDays(project.asOf, listing.windowEndsAt)}
            </>
          ) : (
            <>validated by {listing.validators} community members</>
          )}
        </p>
        )}

        {project.profile ? (
          <div className="mt-10 max-w-[68rem] space-y-4 text-[15px] leading-relaxed text-ink/85">
            {project.profile.bio.split(/\n\s*\n/).map((para) => (
              <p key={para.slice(0, 40)}>{para}</p>
            ))}
          </div>
        ) : (
          <p className="mt-10 max-w-[68rem] text-[15px] leading-relaxed text-ink/85">{project.description}</p>
        )}

        {project.categories && project.categories.length > 1 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {project.categories.slice(0, 4).map((c) => (
              <li key={c} className="text-xs text-faint">
                #{c.replace(/\s*\(.*\)$/, "")}
              </li>
            ))}
          </ul>
        )}

        {project.accounts.length > 0 && (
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
                        ? "validated"
                        : a.verification.source
                          ? `collected from ${a.verification.source}, not yet validated`
                          : `pending, ${a.verification.confirmations}/${a.verification.required} confirmations`
                    }`}
                  >
                    <AccountIcon kind={a.kind} />
                    <span
                      className={`absolute -right-1.5 -top-1 h-2 w-2 rounded-full ring-2 ring-bg ${verified ? "bg-up" : "bg-warn"}`}
                      aria-hidden
                    />
                    <span className="sr-only">
                      {accountNames[a.kind]} {a.handle} ({verified ? "validated" : "awaiting validation"})
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[11px] text-faint">
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-up" /> validated
            <span className="ml-4 mr-1 inline-block h-1.5 w-1.5 rounded-full bg-warn" />{" "}
            {project.source ? "collected automatically, awaiting validation" : "awaiting validation"}
          </p>
        </div>
        )}
      </div>

      <div className="flex flex-row items-start gap-4 lg:flex-col lg:items-end">
        {project.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.image}
            alt={`${project.name} logo`}
            width={128}
            height={128}
            className="h-24 w-24 shrink-0 rounded-full bg-panel object-cover sm:h-32 sm:w-32"
          />
        ) : (
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full text-2xl font-light text-white sm:h-32 sm:w-32 lg:order-none"
            style={{ background: `linear-gradient(135deg, ${project.logoGradient[0]}, ${project.logoGradient[1]})` }}
            aria-label={`${project.name} logo`}
          >
            {initials}
          </div>
        )}
        <div className="flex flex-wrap gap-2 lg:mt-6 lg:justify-end">
          <ShareButton path={`/projects/${project.slug}`} />
          {listing.status === "listed" && !project.source && (
            <button
              type="button"
              className="rounded-md border border-line px-5 py-2 text-sm text-muted hover:border-down/50 hover:text-down"
              title="Ask Rank 3 DeFiants to review this listing. You'll need to give reasons and evidence."
            >
              Request delisting
            </button>
          )}
          {project.source && (
            <button type="button" className="rounded-md border border-warn/40 px-5 py-2 text-sm text-warn hover:bg-warn/10">
              Help validate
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
