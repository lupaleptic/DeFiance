/**
 * Makes one X post draft for the current slot (or SLOT env) and writes
 * social/drafts/<id>.json + .png. Nothing is posted here: every draft waits
 * for the owner's approval on its GitHub issue (see post.mjs).
 *
 *   SLOT=morning|midday|afternoon|evening   override the time slot
 *   PREVIEW=1                               render one of every kind, no state change
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  load,
  SLOTS,
  slotFor,
  brief,
  alert,
  event,
  listing,
  report,
} from "./content.mjs";
import { render } from "./render.mjs";

const root = new URL("../../social/", import.meta.url);
const statePath = new URL("state.json", root);
const state = JSON.parse(
  await readFile(statePath, "utf8").catch(() => '{"used":[],"drafts":[]}'),
);
const used = new Set(state.used);
const d = await load();
await mkdir(new URL("drafts/", root), { recursive: true });

const stamp = new Date().toISOString().slice(0, 13).replace(/[-T:]/g, "");
const out = [];
if (process.env.PREVIEW) {
  for (const make of [brief, alert, event, listing, report]) {
    const post = make(d, used);
    if (post) out.push({ ...post, id: `preview-${post.kind}` });
  }
} else {
  const slot = process.env.SLOT || slotFor(new Date().getUTCHours());
  const post = SLOTS[slot].map((make) => make(d, used)).find(Boolean);
  if (!post) {
    console.log(`Nothing new to post for ${slot}.`);
    process.exit(0);
  }
  out.push({ ...post, id: `${stamp}-${post.kind}`, slot });
}

await render(
  out.map((p) => ({
    card: p.card,
    file: new URL(`drafts/${p.id}.png`, root).pathname,
  })),
);
for (const p of out) {
  const draft = {
    id: p.id,
    kind: p.kind,
    slot: p.slot ?? null,
    createdAt: new Date().toISOString(),
    text: p.text,
    image: `social/drafts/${p.id}.png`,
    refs: p.refs,
    status: "pending",
  };
  await writeFile(
    new URL(`drafts/${p.id}.json`, root),
    JSON.stringify(draft, null, 2) + "\n",
  );
  console.log(`\n--- ${p.id} ---\n${p.text}`);
}

if (!process.env.PREVIEW) {
  // Refs are marked used at draft time so the next slot picks something else,
  // even if this one is skipped.
  for (const p of out) for (const r of p.refs) used.add(r);
  state.used = [...used].slice(-2000);
  state.drafts = [...out.map((p) => p.id), ...state.drafts].slice(0, 200);
  await writeFile(statePath, JSON.stringify(state, null, 2) + "\n");
  if (process.env.GITHUB_OUTPUT)
    await writeFile(process.env.GITHUB_OUTPUT, `id=${out[0].id}\n`, {
      flag: "a",
    });
}
