import type { AnnouncementItem, FeedSource } from "@/lib/types";
import { gatheringNote, status } from "@/components/ui";
import Link from "next/link";
import { shortDate } from "@/lib/format";
import { AccountIcon } from "../icons";

const via: Record<FeedSource, string> = {
  telegram: "Telegram",
  x: "X",
  project: "Project website",
  community: "Community",
  onchain: "On-chain",
  github: "GitHub",
  defiance: "DeFiance",
};

/** Announcements are kept to two sentences at most. */
function twoSentences(text: string) {
  const parts = text.match(/[^.!?]+[.!?]+(\s|$)/g);
  if (!parts || parts.length <= 2) return text;
  return parts.slice(0, 2).join("").trim();
}

const URL_RE = /https?:\/\/[^\s]+/g;

/** A raw link reads as a short label: "a post by @handle on X", or just the site's name. */
function linkLabel(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const [handle, kind] = u.pathname.split("/").filter(Boolean);
    if ((host === "x.com" || host === "twitter.com") && handle && kind === "status") return `a post by @${handle} on X`;
    if (host === "t.me" && handle) return `a Telegram post from ${handle}`;
    return host;
  } catch {
    return "a link";
  }
}

/** Swap raw links for labels; a post that is only a link becomes "Shared a post by @handle on X". */
function readable(text: string) {
  const links: string[] = text.match(URL_RE) ?? [];
  const words = text.replace(URL_RE, "").trim();
  if (!words && links[0]) return { text: `Shared ${linkLabel(links[0])}`, link: links[0] as string | undefined };
  return { text: text.replace(URL_RE, (u) => `(${linkLabel(u)})`).replace(/\s+/g, " ").trim(), link: links[0] };
}

export type AnnouncementWithProject = AnnouncementItem & { project?: { slug: string; name: string } };

function Card({ a, featured = false }: { a: AnnouncementWithProject; featured?: boolean }) {
  const title = readable(a.title);
  const body = readable(a.body ?? "");
  const text = twoSentences(`${title.text} ${body.text}`.trim());
  const lead = title.text;
  const rest = text.slice(lead.length);
  const href = title.link ?? body.link ?? a.sourceUrl;

  return (
    <article
      className={`flex min-w-0 flex-col justify-between p-6 sm:p-8 ${featured ? "min-h-[340px] lg:min-h-[520px]" : "min-h-[160px]"}`}
    >
      <p
        className={`font-light leading-[1.18] tracking-[-0.01em] text-ink [overflow-wrap:anywhere] ${
          featured ? "text-[clamp(1.6rem,2.6vw,2.4rem)]" : "text-[clamp(1.1rem,1.4vw,1.3rem)]"
        }`}
      >
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#9b8cff] hover:underline">
            {lead}
          </a>
        ) : (
          <span className="text-[#9b8cff]">{lead}</span>
        )}
        {rest}
      </p>

      <footer className={`mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 text-[13px] text-ink/80`}>
        <span className="flex items-center gap-3 text-ink">
          {a.source === "telegram" || a.source === "x" ? (
            <AccountIcon kind={a.source} className={featured ? "h-7 w-7" : "h-4 w-4"} />
          ) : (
            <span className="block h-2 w-2 rounded-full bg-ink" />
          )}
          {a.project && (
            <Link href={`/projects/${a.project.slug}`} className="uppercase tracking-wide hover:underline">
              {a.project.name}
            </Link>
          )}
        </span>
        <span className="flex flex-wrap items-baseline gap-x-8 gap-y-1">
          <span>{shortDate(a.date)}</span>
          <span>Via ({via[a.source]})</span>
        </span>
      </footer>
    </article>
  );
}

export function Announcements({
  items,
  gathering = false,
  name = "this project",
}: {
  items: AnnouncementWithProject[];
  gathering?: boolean;
  name?: string;
}) {
  const sorted = [...items].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  if (sorted.length === 0) {
    return gathering ? (
      <p className={`border border-line p-8 text-sm ${status.gathering}`}>{gatheringNote(name)}</p>
    ) : (
      <p className="border border-line p-8 text-sm text-muted">No announcements yet.</p>
    );
  }
  const [first, ...rest] = sorted;
  return (
    <div className="grid grid-cols-1 border border-line lg:grid-cols-12">
      <div className="grid border-b border-line lg:col-span-7 lg:border-b-0 lg:border-r">
        <Card a={first} featured />
      </div>
      <div className="grid grid-cols-1 divide-y divide-line lg:col-span-5">
        {rest.slice(0, 3).map((a) => (
          <Card key={a.id} a={a} />
        ))}
      </div>
    </div>
  );
}
