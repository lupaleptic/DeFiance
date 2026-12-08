/**
 * Project updates for the announcements feed: official Telegram channel posts,
 * the project's blog (RSS or Atom found from its website) and GitHub releases.
 * Used by scripts/fetch-updates.mjs.
 */
import { decode, get, stripHtml } from "./http.mjs";

const DAY = 86_400_000;

/* ------------------------------------------------------------------ */
/* Project updates: Telegram channel posts and GitHub releases          */
/* ------------------------------------------------------------------ */

export async function telegramPosts(handle) {
  const html = await get(`https://t.me/s/${handle}`, { json: false, gap: 1500 });
  if (!html || !html.includes("tgme_widget_message_wrap")) return [];
  return html
    .split('class="tgme_widget_message_wrap')
    .slice(1)
    .map((b) => {
      const post = b.match(/data-post="([^"]+)"/)?.[1];
      const date = b.match(/<time[^>]*datetime="([^"]+)"/)?.[1];
      const raw = b.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      if (!post || !date || !raw) return null;
      const text = stripHtml(raw);
      if (text.length < 30) return null;
      return { id: `tg-${post.replace("/", "-")}`, date: new Date(date).toISOString(), text, url: `https://t.me/${post}`, source: "telegram" };
    })
    .filter(Boolean)
    .reverse()
    .slice(0, 8);
}

export async function githubReleases(url) {
  const owner = url.match(/github\.com\/([^/?#]+)/)?.[1];
  if (!owner) return [];
  const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const repo = url.match(/github\.com\/[^/?#]+\/([^/?#]+)/)?.[1];
  const repos = repo
    ? [{ name: repo }]
    : ((await get(`https://api.github.com/users/${owner}/repos?sort=pushed&per_page=6`, { headers, gap: 300 })) ?? [])
        .filter((r) => !r.fork && !r.archived)
        .slice(0, 4);
  const out = [];
  for (const r of repos) {
    const rel = (await get(`https://api.github.com/repos/${owner}/${r.name}/releases?per_page=3`, { headers, gap: 300 })) ?? [];
    for (const x of rel) {
      if (x.draft || !x.published_at) continue;
      if (Date.now() - Date.parse(x.published_at) > 120 * DAY) continue;
      const notes = (x.body ?? "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/[#*_`>]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .split("\n")
        .map((l) => l.replace(/^[-\s]+/, "").trim())
        // Lines ending in ":" introduce a link or list that was removed above.
        .filter((l) => l.length > 15 && !/:$/.test(l) && !/^what'?s changed|full changelog|^https?:/i.test(l))
        .slice(0, 2)
        .join(". ");
      out.push({
        id: `gh-${owner}-${r.name}-${x.id}`,
        date: x.published_at,
        title: `${r.name} ${x.tag_name} released${x.name && x.name !== x.tag_name && !x.name.includes(x.tag_name) ? `: ${x.name}` : ""}`,
        text: notes.slice(0, 220),
        url: x.html_url,
        source: "github",
      });
    }
  }
  return out.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 6);
}

/** Turn a post into an announcement: first sentence is the headline, one more sentence of body. */
export function toAnnouncement(post) {
  if (post.title) {
    const body = (post.text ?? "").replace(/\s+/g, " ").trim();
    return { id: post.id, date: post.date, title: post.title, body: body.length > 220 ? `${body.slice(0, 217).replace(/\s+\S*$/, "")}…` : body, source: post.source, sourceUrl: post.url };
  }
  const clean = post.text.replace(/\s+/g, " ").trim();
  const parts = clean.match(/[^.!?\n]+[.!?]+(\s|$)/g) ?? [clean];
  let title = parts[0].trim();
  if (title.length > 140) title = `${title.slice(0, 137).replace(/\s+\S*$/, "")}…`;
  const body = parts.slice(1, 2).join("").trim();
  return { id: post.id, date: post.date, title, body: body.length > 220 ? `${body.slice(0, 217)}…` : body, source: post.source, sourceUrl: post.url };
}

/* ------------------------------------------------------------------ */
/* Project blogs: the official website's RSS or Atom feed               */
/* ------------------------------------------------------------------ */

const FEED_LINK = /<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi;
const blogHosts = (html, origin) => {
  const out = new Set();
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = m[1];
    let u;
    try {
      u = new URL(href, origin);
    } catch {
      continue;
    }
    const h = u.hostname;
    if (h === "medium.com" && /^\/@?[\w.-]+\/?$/.test(u.pathname)) out.add(`https://medium.com/feed${u.pathname.replace(/\/$/, "")}`);
    else if (h.endsWith(".medium.com")) out.add(`https://${h}/feed`);
    else if (h.endsWith(".substack.com")) out.add(`https://${h}/feed`);
    else if (/^(blog|news|medium)\./.test(h) || /^\/(blog|news)\/?$/.test(u.pathname)) out.add(`page:${u.origin}${u.pathname}`);
  }
  return [...out].slice(0, 4);
};

async function feedOnPage(url) {
  const html = await get(url, { json: false, gap: 800, tries: 1, quiet: true });
  if (!html) return { html: null, feed: null };
  for (const tag of html.match(FEED_LINK) ?? []) {
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (href && !/comments/i.test(href)) return { html, feed: new URL(href, url).href };
  }
  return { html, feed: null };
}

const looksLikeFeed = (xml) => Boolean(xml && /<(rss|feed)[\s>]/i.test(xml.slice(0, 2000)) && /<(item|entry)[\s>]/i.test(xml));

/** Find a blog feed for the official website: a <link> tag, a linked blog or Medium, or a common path. */
export async function findFeed(site) {
  let origin;
  try {
    origin = new URL(site).origin;
  } catch {
    return null;
  }
  const home = await feedOnPage(site);
  if (home.feed) return home.feed;
  if (!home.html) return undefined; // site didn't answer: try again next run
  for (const c of home.html ? blogHosts(home.html, origin) : []) {
    if (!c.startsWith("page:")) {
      if (looksLikeFeed(await get(c, { json: false, gap: 800, tries: 1, quiet: true }))) return c;
      continue;
    }
    const page = c.slice(5);
    const found = (await feedOnPage(page)).feed;
    if (found) return found;
    for (const path of ["rss.xml", "feed", "rss"]) {
      const u = `${page.replace(/\/$/, "")}/${path}`;
      if (looksLikeFeed(await get(u, { json: false, gap: 800, tries: 1, quiet: true }))) return u;
    }
  }
  for (const path of ["/blog/rss.xml", "/feed", "/rss.xml"]) {
    const u = `${origin}${path}`;
    if (looksLikeFeed(await get(u, { json: false, gap: 800, tries: 1, quiet: true }))) return u;
  }
  return null;
}

const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i"));
  return m ? stripHtml(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")) : "";
};

/** The newest posts in a blog feed, last 60 days. */
export async function blogPosts(feed) {
  const xml = await get(feed, { json: false, gap: 800, tries: 2, quiet: true });
  if (!looksLikeFeed(xml)) return [];
  const blocks = xml.split(/<item[\s>]|<entry[\s>]/i).slice(1);
  return blocks
    .map((b, i) => {
      const title = tag(b, "title");
      const link = b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ?? tag(b, "link");
      const when = tag(b, "pubDate") || tag(b, "published") || tag(b, "updated") || tag(b, "dc:date");
      const date = Date.parse(when);
      if (!title || !date || Date.now() - date > 60 * DAY || date > Date.now() + DAY) return null;
      const text = (tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded") || tag(b, "content")).slice(0, 400);
      return { id: `blog-${(link || title).replace(/[^a-z0-9]+/gi, "-").slice(-60)}-${i}`, date: new Date(date).toISOString(), title, text, url: link || undefined, source: "project" };
    })
    .filter(Boolean)
    .slice(0, 5);
}

