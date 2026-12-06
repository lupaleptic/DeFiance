import type { Topic } from "@/lib/types";
import { grouped, shortDate } from "@/lib/format";
import { Chip } from "../ui";

export function LinkedTopics({ topics }: { topics: Topic[] }) {
  if (topics.length === 0) {
    return <p className="border border-line bg-panel px-6 py-10 text-sm text-muted">No topics linked to this project yet.</p>;
  }
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {topics.map((t) => (
        <article key={t.id} className="flex flex-col border border-line bg-panel p-6">
          <div>
            <Chip className="px-8">{t.category}</Chip>
          </div>
          <h3 className="mt-5 text-xl font-light uppercase leading-snug">
            {t.url ? (
              <a href={t.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {t.title}
              </a>
            ) : (
              t.title
            )}
          </h3>
          {t.summary && <p className="mt-3 text-sm leading-snug text-ink/80">{t.summary}</p>}
          <div className="mt-auto pt-10">
            <div className="flex items-center justify-between border-t border-line pt-5 text-sm text-ink/80">
              <span>
                {t.url ? "Via" : "Listed by"} <span className="font-semibold text-ink">{t.listedBy}</span>
              </span>
              <span>{shortDate(t.date)}</span>
            </div>
            {t.url ? (
              <a href={t.url} target="_blank" rel="noopener noreferrer" className="mt-6 block text-sm text-ink/80 hover:text-ink">
                Read the article ↗
              </a>
            ) : (
            <div className="mt-6 flex gap-14 text-sm text-ink/80">
              <span className="flex items-center gap-2" title="Views">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-faint" aria-hidden>
                  <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z" stroke="currentColor" />
                  <circle cx="8" cy="8" r="2" stroke="currentColor" />
                </svg>
                {grouped(t.views ?? 0)}
              </span>
              <span className="flex items-center gap-2" title="Likes">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-faint" aria-hidden>
                  <path d="M8 14S1.5 10 1.5 5.5A3.2 3.2 0 0 1 8 4a3.2 3.2 0 0 1 6.5 1.5C14.5 10 8 14 8 14Z" stroke="currentColor" />
                </svg>
                {t.likes ?? 0}
              </span>
              <span className="flex items-center gap-2" title="Shares">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-faint" aria-hidden>
                  <path d="M4 6V4.5h8.5L10.5 2.5M12 10v1.5H3.5l2 2" stroke="currentColor" strokeLinecap="round" />
                </svg>
                {t.shares ?? 0}
              </span>
            </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
