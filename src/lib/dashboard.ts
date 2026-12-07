/**
 * The validation queue for the member dashboard, built from real projects:
 * every contract address and official account no member has confirmed yet.
 */
import type { Project } from "./types";
import { chainInfo } from "./format";

/** Members validate addresses and official accounts. Everything else is aggregated by DeFiance. */
export type QueueKind = "contract" | "account";

export interface QueueItem {
  id: string;
  kind: QueueKind;
  /** What is being checked, e.g. "Ethereum · token contract" or "X account". */
  label: string;
  /** The collected value. For contracts it stays hidden until you submit (blind check). */
  value: string;
  detail?: string;
  /** For accounts: website, docs, x, telegram, discord, github or youtube. */
  platform?: string;
  /** Where the information came from. */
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
  /** A new listing: the daily collectors haven't gathered its data yet. */
  isNew: boolean;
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
  reddit: "Reddit",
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
          platform: a.kind,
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
          explorerUrl: chainInfo(c.chain).explorer?.(c.address),
        });
      }
      return {
        slug: p.slug,
        name: p.name,
        ticker: p.ticker,
        image: p.image ?? null,
        cohort: p.cohort ?? "top",
        listedAt: p.listing.listedAt,
        isNew: Boolean(p.gathering),
        items,
      };
    });
}
