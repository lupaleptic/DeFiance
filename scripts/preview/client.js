{
  const views = [...document.querySelectorAll('[data-view]')];
  const show = () => {
    const name = location.hash.slice(1) || 'home';
    const target = views.find(v => v.dataset.view === name) ? name : 'home';
    for (const v of views) v.hidden = v.dataset.view !== target;
    const title = document.querySelector(`[data-view="${target}"]`).dataset.title;
    if (title) document.title = title;
    window.scrollTo(0, 0);
  };
  addEventListener('hashchange', show);
  show();

  const flash = (btn, text) => {
    const old = btn.textContent; btn.textContent = text;
    setTimeout(() => (btn.textContent = old), 1500);
  };
  document.addEventListener('click', async (e) => {
    const copy = e.target.closest('[data-copy]');
    const share = e.target.closest('[data-share]');
    if (copy || share) {
      const value = copy ? copy.dataset.copy : `https://defiance.app${share.dataset.share}?ref=you`;
      try { await navigator.clipboard.writeText(value); flash(copy || share, copy ? 'Copied' : 'Link copied'); }
      catch { flash(copy || share, 'Copy blocked'); }
      return;
    }
    const f = e.target.closest('[data-filter]');
    if (f) {
      const root = f.closest('[data-view]');
      const val = f.dataset.filter;
      for (const b of root.querySelectorAll('[data-filter]')) {
        const on = b === f;
        b.setAttribute('aria-selected', on);
        b.classList.toggle('bg-ink', on); b.classList.toggle('text-bg', on);
        b.classList.toggle('bg-chip', !on); b.classList.toggle('text-ink/80', !on);
      }
      for (const li of root.querySelectorAll('li[data-type]')) li.hidden = val !== 'all' && li.dataset.type !== val;
      const up = root.querySelector('[data-upcoming]');
      if (up) up.hidden = ![...up.querySelectorAll('li[data-type]')].some(li => !li.hidden);
    }
  });

  /* Price chart: same maths as src/components/project/price-chart.tsx */
  const RANGES = { '24h': 1, '7d': 7, '1m': 30, '3m': 90, '1y': 365 };
  const W = 1000, H = 300, PAD = 30;
  const smooth = (pts) => {
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return d;
  };
  const DATA = JSON.parse(document.getElementById('price-data').textContent);
  for (const root of document.querySelectorAll('[data-view]')) {
    const chart = root.querySelector('[data-chart]');
    const series = DATA[root.dataset.view];
    if (!chart || !series) continue;
    const sel = chart.querySelector('select');
    sel.addEventListener('change', () => {
      const range = sel.value;
      const end = Date.parse(series.asOf);
      const from = end - RANGES[range] * 864e5;
      const bucketMs = RANGES[range] * 864e5 / 90;
      const buckets = new Map();
      for (const [t, p] of series.prices) {
        if (t < from) continue;
        const k = Math.floor((t - from) / bucketMs);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(p);
      }
      const vals = [...buckets.values()].map(b => b.reduce((a, x) => a + x, 0) / b.length);
      const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
      const x = i => (i / Math.max(1, vals.length - 1)) * W;
      const y = v => PAD + (1 - (v - min) / span) * (H - PAD * 2);
      const win = Math.max(3, Math.round(vals.length / 6));
      const line = vals.map((v, i) => [x(i), y(v)]);
      const avg = vals.map((_, i) => { const s = vals.slice(Math.max(0, i - win + 1), i + 1); return [x(i), y(s.reduce((a, b) => a + b, 0) / s.length)]; });
      const change = (vals[vals.length - 1] - vals[0]) / vals[0] * 100;
      const trend = change > 3 ? 'UPTREND' : change < -3 ? 'DOWNTREND' : 'SIDEWAYS';
      const stops = trend === 'SIDEWAYS' ? ['#9a9a9a', '#f2f2f2'] : trend === 'UPTREND' ? ['#14b8a6', '#1fe07a'] : ['#ff8a1f', '#ff2d1f'];
      chart.querySelector('[data-line]').setAttribute('d', smooth(line));
      chart.querySelector('[data-avg]').setAttribute('d', smooth(avg));
      chart.querySelector('[data-stop0]').setAttribute('stop-color', stops[0]);
      chart.querySelector('[data-stop1]').setAttribute('stop-color', stops[1]);
      const box = chart.querySelector('[data-trend-box]');
      box.classList.remove('text-up', 'text-down', 'text-ink');
      box.classList.add(trend === 'SIDEWAYS' ? 'text-ink' : trend === 'UPTREND' ? 'text-up' : 'text-down');
      const ch = chart.querySelector('[data-change]');
      ch.firstChild.textContent = (change >= 0 ? '+' : '') + change.toFixed(1) + '% ';
      ch.lastElementChild.textContent = '/ ' + range;
      chart.querySelector('[data-trend]').textContent = trend;
      chart.querySelector('svg').setAttribute('aria-label', `Price ${trend.toLowerCase()} over ${range}, ${change.toFixed(1)}%`);
    });
  }
}
