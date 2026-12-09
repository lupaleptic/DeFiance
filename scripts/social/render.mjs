/**
 * Renders a post card as a 1200x675 PNG (shown at 2x) in the site's design
 * language: dark square tile, uppercase light eyebrow, Sora, thin rules,
 * the gradient logo block. No glows, no emoji.
 */
import { createRequire } from "node:module";

// Loaded with require so a globally installed Playwright also works.
const { chromium } = createRequire(import.meta.url)("playwright");

const C = {
  bg: "#111111",
  panel: "#141414",
  line: "#262626",
  ink: "#f2f2f2",
  muted: "#9a9a9a",
  faint: "#5c5c5c",
  chip: "#1e1e1e",
  down: "#ff2d1f",
  up: "#1fe07a",
  warn: "#ffb21f",
  new: "#b18cff",
};
const TONE = { high: C.down, medium: C.warn, low: C.muted, event: C.new };
const esc = (s = "") =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const logo = `<div class="brand"><span class="mark"></span><span class="word">DeFiance<sup>™</sup></span></div>`;
const project = (p) =>
  p
    ? `<div class="proj">${p.image ? `<img src="${esc(p.image)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ini',textContent:'${esc(p.name[0])}'}))">` : `<span class="ini">${esc(p.name[0])}</span>`}<span class="pname">${esc(p.name)}</span><span class="tick">$${esc(p.ticker)}</span></div>`
    : "";

function body(c) {
  switch (c.template) {
    case "brief":
      return `<h1 class="huge">${esc(c.title)}</h1>
        <div class="rows">${c.rows
          .map(
            (r) =>
              `<div class="row"><span class="dot" style="background:${TONE[r.tone] ?? C.muted}"></span><span class="lab">${esc(r.label)}</span><span class="rn">${esc(r.name)}</span><span class="rt">${esc(r.text)}</span></div>`,
          )
          .join("")}</div>`;
    case "alert":
      return `${project(c.project)}
        <div class="sev" style="color:${TONE[c.tone]}"><span class="dot" style="background:${TONE[c.tone]}"></span>${esc(c.tone)} · ${esc(c.date)}</div>
        <h1 class="title">${esc(c.title)}</h1>`;
    case "event":
      return `${project(c.project)}
        <div class="when"><span class="big">${esc(c.date)}</span>${c.where ? `<span class="where">${esc(c.where)}</span>` : ""}</div>
        <h1 class="title">${esc(c.title)}</h1>`;
    case "listing":
      return `${project(c.project)}<h1 class="title">${esc(c.body || c.title)}</h1>`;
    case "report":
      return `${project(c.project)}
        <div class="score"><span class="big">${esc(c.score)}</span><span class="of">/10 · ${esc(c.author)}</span></div>
        <div class="meter"><span style="width:${Number(c.score) * 10}%"></span></div>
        <h1 class="title">“${esc(c.title)}”</h1>
        <p class="body">${esc(c.body)}</p>`;
  }
  return "";
}

export function html(c) {
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@200;300;400;500;600&family=Geist+Mono:wght@400&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:675px;background:${C.bg};color:${C.ink};font-family:Sora,system-ui,sans-serif}
.card{position:absolute;inset:36px;border:1px solid ${C.line};background:${C.panel};padding:48px 56px;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:center}
.eyebrow{font-size:17px;font-weight:300;letter-spacing:.18em;text-transform:uppercase;color:${C.muted}}
.brand{display:flex;align-items:center;gap:12px}
.mark{width:34px;height:22px;border-radius:6px 999px 999px 6px;background:linear-gradient(135deg,#ff5f6d,#c056ff,#4f7bff)}
.word{font-size:22px;font-weight:600;letter-spacing:-.01em}.word sup{font-size:10px;font-weight:400;color:${C.muted};margin-left:2px}
.main{flex:1;display:flex;flex-direction:column;justify-content:center;gap:22px;min-height:0}
.proj{display:flex;align-items:center;gap:14px}
.proj img,.ini{width:44px;height:44px;border-radius:999px;background:${C.chip}}
.ini{display:inline-flex;align-items:center;justify-content:center;font-size:20px;color:${C.muted}}
.pname{font-size:26px;font-weight:500}.tick{font-family:'Geist Mono',monospace;font-size:18px;color:${C.faint}}
.title{font-size:44px;font-weight:300;line-height:1.18;letter-spacing:-.015em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.huge{font-size:72px;font-weight:200;letter-spacing:-.03em;line-height:1}
.body{font-size:20px;font-weight:300;line-height:1.5;color:${C.muted};display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.big{font-size:64px;font-weight:200;letter-spacing:-.03em;line-height:1}
.when,.score{display:flex;align-items:baseline;gap:18px}.where,.of{font-size:20px;font-weight:300;color:${C.muted}}
.meter{height:3px;background:${C.line};width:360px}.meter span{display:block;height:100%;background:${C.ink}}
.sev{display:flex;align-items:center;gap:10px;font-size:16px;letter-spacing:.16em;text-transform:uppercase;font-weight:400}
.dot{width:9px;height:9px;border-radius:999px;flex:none}
.rows{display:flex;flex-direction:column;border-top:1px solid ${C.line}}
.row{display:grid;grid-template-columns:9px 120px 170px 1fr;gap:16px;align-items:center;padding:15px 0;border-bottom:1px solid ${C.line};font-size:19px}
.lab{font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:${C.faint}}
.rn{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rt{font-weight:300;color:${C.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.foot{display:flex;justify-content:space-between;align-items:center;border-top:1px solid ${C.line};padding-top:20px;font-size:16px;color:${C.faint};font-weight:300}
.url{font-family:'Geist Mono',monospace;font-size:15px}
</style></head><body><div class="card">
<div class="top"><span class="eyebrow">${esc(c.eyebrow)}</span>${logo}</div>
<div class="main">${body(c)}</div>
<div class="foot"><span>${esc(c.footer)}</span><span class="url">lupaleptic.github.io/DeFiance</span></div>
</div></body></html>`;
}

export async function render(cards) {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1200, height: 675 },
    deviceScaleFactor: 2,
  });
  try {
    for (const { card, file } of cards) {
      await page
        .setContent(html(card), { waitUntil: "networkidle", timeout: 20_000 })
        .catch(() => {});
      await page.evaluate(() =>
        Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 4000)),
        ]),
      );
      await page.screenshot({ path: file });
    }
  } finally {
    await browser.close();
  }
}
