/**
 * The validation queue for the member dashboard, built from real projects:
 * every collected item that no member has confirmed yet.
 */
import type { Project } from "./types";
import { chainInfo } from "./format";

export type QueueKind = "contract" | "account" | "unlock" | "event" | "milestone" | "alert" | "announcement";

export interface QueueItem {
  id: string;
  kind: QueueKind;
  /** What is being checked, e.g. "Ethereum · token contract" or "X account". */
  label: string;
  /** The collected value. For contracts it stays hidden until you submit (blind check). */
  value: string;
  detail?: string;
  date?: string;
  /** Where the information came from. */
  sourceUrl?: string;
  sourceName?: string;
  /** Where to check it: the official website, docs or the account itself. */
  checkUrl?: string;
  explorerUrl?: string;
}

export interface QueueProject {
  slug: string;
  name: string;
  ticker: string;
  image: string | null;
  cohort: string;
  listedAt: string;
  items: QueueItem[];
}

const ACCOUNT_NAMES: Record<string, string> = {
  website: "Official website",
  x: "X account",
  telegram: "Telegram",
  discord: "Discord",
  youtube: "YouTube",
  github: "GitHub",
  docs: "Docs",
};

export function buildQueue(projects: Project[]): QueueProject[] {
  return projects
    .filter((p) => !p.demo)
    .map((p) => {
      const site = p.accounts.find((a) => a.kind === "website")?.url;
      const docs = p.accounts.find((a) => a.kind === "docs")?.url;
      const items: QueueItem[] = [];

      for (const a of p.accounts) {
        if (a.verification.status === "verified") continue;
        items.push({
          id: `${p.slug}:account:${a.kind}`,
          kind: "account",
          label: ACCOUNT_NAMES[a.kind] ?? a.kind,
          value: a.url,
          detail: a.handle,
          sourceName: a.verification.source,
          checkUrl: a.kind === "website" ? a.url : site ?? a.url,
        });
      }
      for (const c of p.contracts) {
        if (c.verification.status === "verified") continue;
        items.push({
          id: `${p.slug}:contract:${c.chain}:${c.address}`,
          kind: "contract",
          label: `${chainInfo(c.chain).name} · ${c.label.toLowerCase()} contract`,
          value: c.address,
          sourceName: c.verification.source,
          checkUrl: docs ?? site,
          explorerUrl: chainInfo(c.chain).explorer(c.address),
        });
      }
      for (const f of p.feed) {
        if (f.type === "report" || f.type === "listing") continue;
        if (f.verification.status === "verified") continue;
        const kind = f.type as QueueKind;
        items.push({
          id: `${p.slug}:${f.type}:${f.id}`,
          kind,
          label:
            f.type === "unlock"
              ? "Token unlock"
              : f.type === "event"
                ? `Upcoming ${f.kind}`
                : f.type === "milestone"
                  ? `Roadmap · ${f.status.replace("-", " ")}`
                  : f.type === "alert"
                    ? `Alert · ${f.severity}`
                    : "Announcement",
          value: f.title,
          detail:
            f.type === "unlock"
              ? `${f.amount.toLocaleString("en-US")} ${p.ticker} · ${f.percentOfSupply}% of supply · ${f.recipient}`
              : f.type === "event"
                ? f.where
                : f.body,
          date: f.date,
          sourceUrl: f.sourceUrl,
          sourceName: f.verification.source,
        });
      }
      return {
        slug: p.slug,
        name: p.name,
        ticker: p.ticker,
        image: p.image ?? null,
        cohort: p.cohort ?? "top",
        listedAt: p.listing.listedAt,
        items,
      };
    })
    .filter((q) => q.items.length > 0);
}
