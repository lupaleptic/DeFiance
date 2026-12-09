/**
 * Posts an approved draft to X: uploads the card image, then the text.
 *   node scripts/social/post.mjs <draft-id>
 * Needs X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET (GitHub secrets).
 * Signs requests with OAuth 1.0a (user context), so posts go out as the account
 * that owns the access token.
 */
import { createHmac, randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const id = process.argv[2];
const root = new URL("../../social/", import.meta.url);
const draftPath = new URL(`drafts/${id}.json`, root);
const draft = JSON.parse(await readFile(draftPath, "utf8"));
if (draft.status === "posted") {
  console.log(`Already posted: ${draft.url}`);
  process.exit(0);
}
const { X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET } =
  process.env;
if (!X_API_KEY || !X_API_SECRET || !X_ACCESS_TOKEN || !X_ACCESS_SECRET) {
  console.error(
    "Missing X secrets: add X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET in GitHub settings.",
  );
  process.exit(1);
}

const enc = (s) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
/** OAuth 1.0a header. Only query/form params are signed; JSON and multipart bodies are not. */
function auth(method, url, params = {}) {
  const oauth = {
    oauth_consumer_key: X_API_KEY,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: X_ACCESS_TOKEN,
    oauth_version: "1.0",
  };
  const all = { ...params, ...oauth };
  const base = [
    method,
    enc(url),
    enc(
      Object.keys(all)
        .sort()
        .map((k) => `${enc(k)}=${enc(all[k])}`)
        .join("&"),
    ),
  ].join("&");
  oauth.oauth_signature = createHmac(
    "sha1",
    `${enc(X_API_SECRET)}&${enc(X_ACCESS_SECRET)}`,
  )
    .update(base)
    .digest("base64");
  return (
    "OAuth " +
    Object.keys(oauth)
      .sort()
      .map((k) => `${enc(k)}="${enc(oauth[k])}"`)
      .join(", ")
  );
}

async function call(method, url, init) {
  const res = await fetch(url, {
    method,
    ...init,
    headers: { authorization: auth(method, url), ...init.headers },
  });
  const text = await res.text();
  if (!res.ok)
    throw new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

async function upload(file) {
  const png = await readFile(new URL(`../../${file}`, import.meta.url));
  const form = () => {
    const f = new FormData();
    f.append("media", new Blob([png], { type: "image/png" }), "card.png");
    f.append("media_category", "tweet_image");
    return f;
  };
  try {
    const r = await call("POST", "https://api.x.com/2/media/upload", {
      body: form(),
    });
    return r.data?.id ?? r.media_id_string;
  } catch (err) {
    console.warn(`v2 upload failed, trying v1.1: ${err.message}`);
    const r = await call(
      "POST",
      "https://upload.twitter.com/1.1/media/upload.json",
      { body: form() },
    );
    return r.media_id_string;
  }
}

const mediaId = draft.image ? await upload(draft.image) : null;
const tweet = await call("POST", "https://api.x.com/2/tweets", {
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    text: draft.text,
    ...(mediaId ? { media: { media_ids: [mediaId] } } : {}),
  }),
});
draft.status = "posted";
draft.postedAt = new Date().toISOString();
draft.tweetId = tweet.data.id;
draft.url = `https://x.com/i/status/${tweet.data.id}`;
await writeFile(draftPath, JSON.stringify(draft, null, 2) + "\n");
console.log(draft.url);
if (process.env.GITHUB_OUTPUT)
  await writeFile(process.env.GITHUB_OUTPUT, `url=${draft.url}\n`, {
    flag: "a",
  });
