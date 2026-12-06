/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script */
const { chromium } = require('playwright');
const fs = require('fs');
/**
 * Builds docs/index.html: a single-file static preview of the site for
 * GitHub Pages. Run the production server first:
 *   npm run build && npx next start -p 3123
 *   node scripts/preview/snapshot.js
 */
const BASE = 'http://localhost:3123';
const routes = [
  ['home', '/'],
  ['about', '/about'],
  ['aurora-finance', '/projects/aurora-finance'],
  ['helix-protocol', '/projects/helix-protocol'],
];
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const sections = [];
  let header, footer, htmlClass, bodyClass, cssHrefs;
  for (const [view, path] of routes) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => ({
      main: document.querySelector('main').outerHTML,
      header: document.querySelector('header').outerHTML,
      footer: document.querySelector('footer').outerHTML,
      html: document.documentElement.className,
      body: document.body.className,
      title: document.title,
      css: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href),
    }));
    header ??= r.header; footer ??= r.footer; htmlClass ??= r.html; bodyClass ??= r.body; cssHrefs ??= r.css;
    let main = r.main.replaceAll('price-stroke', `price-stroke-${view}`);
    sections.push(`<div data-view="${view}" data-title="${esc(r.title)}"${view === 'home' ? '' : ' hidden'}>${main}</div>`);
  }
  await b.close();

  let css = '';
  for (const h of cssHrefs) {
    let text = await (await fetch(h)).text();
    const found = [...new Set([...text.matchAll(/url\((?!data:|#)([^)]+)\)/g)].map(m => m[1].replace(/["']/g, '')))];
    for (const u of found) {
      const abs = new URL(u, h).href;
      const buf = Buffer.from(await (await fetch(abs)).arrayBuffer());
      const type = u.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
      text = text.split(`url(${u})`).join(`url(data:${type};base64,${buf.toString('base64')})`);
    }
    css += text;
  }
  // Drop @font-face blocks for subsets the page does not use (keeps the file small).
  css = css.replace(/\/\*[^*]*\*+([^/*][^*]*\*+)*\//g, '');

  const route = s => s
    .replace(/href="\/"/g, 'href="#home"')
    .replace(/href="\/about"/g, 'href="#about"')
    .replace(/href="\/projects\/([a-z0-9-]+)"/g, 'href="#$1"')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<template[\s\S]*?<\/template>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const prices = require('child_process').execSync('npx --yes tsx ' + __dirname + '/dump-prices.ts', { encoding: 'utf8' });
  const client = fs.readFileSync(__dirname + '/client.js', 'utf8');
  const html = `<!DOCTYPE html>
<html lang="en" class="${htmlClass}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DeFiance preview</title>
<style>${css}</style>
</head>
<body class="${bodyClass}">
<div style="background:#1e1e1e;color:#9a9a9a;font-size:12px;text-align:center;padding:6px 12px">Design preview · sample data, fictional projects · buttons that need an account are inactive</div>
${route(header)}
<div class="flex-1">${route(sections.join('\n'))}</div>
${route(footer)}
<script type="application/json" id="price-data">${prices}</script>
<script>${client}</script>
</body>
</html>`;
  const out = __dirname + '/../../docs/index.html';
  fs.writeFileSync(out, html);
  console.log('bytes', html.length);
})();
