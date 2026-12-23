// Renders the before/after comparison figure (small multiples, one scale per metric) to PNG.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, RESULTS_DIR, SCREENSHOTS_DIR, isMain } from './lib/config.mjs';

const read = (f) => JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, f), 'utf8'));

function panels() {
  const b = read('bundles.json');
  const lh = read('lighthouse.json');
  const ix = read('interactions.json');
  const m = (s, v, k) => ix[s][v][k].median;
  return [
    { title: 'Initial JavaScript (gzip)', unit: 'KB', a: b.initial.totals.initialJsGzip / 1024, b: b.optimized.totals.initialJsGzip / 1024, digits: 0 },
    { title: 'Lighthouse score, mobile', unit: '', a: lh.mobile.initial.score.median, b: lh.mobile.optimized.score.median, higher: true, digits: 0 },
    { title: 'First Contentful Paint', unit: 'ms', a: m('initialLoad', 'initial', 'fcp'), b: m('initialLoad', 'optimized', 'fcp'), digits: 0 },
    { title: 'JS heap after load', unit: 'MB', a: m('initialLoad', 'initial', 'jsHeapMB'), b: m('initialLoad', 'optimized', 'jsHeapMB'), digits: 1 },
    { title: 'Search: interaction latency', unit: 'ms', a: m('search', 'initial', 'interactionMax'), b: m('search', 'optimized', 'interactionMax'), digits: 0 },
    { title: 'Sort: interaction latency', unit: 'ms', a: m('sort', 'initial', 'interactionMax'), b: m('sort', 'optimized', 'interactionMax'), digits: 0 },
    { title: 'Select row: rows re-rendered', unit: '', a: m('selectRow', 'initial', 'rowRenders'), b: m('selectRow', 'optimized', 'rowRenders'), digits: 0 },
    { title: 'Idle 5 s: React commit time', unit: 'ms', a: m('idle', 'initial', 'commitTimeTotal'), b: m('idle', 'optimized', 'commitTimeTotal'), digits: 1 },
  ];
}

const fmt = (v, d) => { const digits = v >= 100 ? 0 : d; return v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: v < 10 && digits ? digits : 0 }); };

function panelSvg(p) {
  const W = 310, labelW = 78, valueW = 74, barMax = W - labelW - valueW, barH = 22, gap = 8;
  const max = Math.max(p.a, p.b) || 1;
  const change = p.higher ? ((p.b - p.a) / p.a) * 100 : ((p.a - p.b) / p.a) * 100;
  const changeText = p.higher ? `+${change.toFixed(0)} %` : `−${change.toFixed(change > 99.95 ? 3 : change > 99 ? 2 : 1)} %`;
  const bar = (y, value, cls, label) => {
    const w = Math.max(2, (value / max) * barMax);
    const r = Math.min(4, w / 2);
    // rounded data-end on the right only, square at the baseline
    const d = `M${labelW},${y} h${w - r} a${r},${r} 0 0 1 ${r},${r} v${barH - 2 * r} a${r},${r} 0 0 1 -${r},${r} h-${w - r} z`;
    return `<text x="${labelW - 8}" y="${y + barH / 2 + 4}" text-anchor="end" class="lbl">${label}</text>
      <path d="${d}" class="${cls}"/>
      <text x="${labelW + w + 6}" y="${y + barH / 2 + 4}" class="val">${fmt(value, p.digits)}${p.unit ? ' ' + p.unit : ''}</text>`;
  };
  return `<figure class="panel">
    <figcaption><span>${p.title}</span><span class="chg">${changeText}</span></figcaption>
    <svg width="${W}" height="${2 * barH + gap + 4}" role="img" aria-label="${p.title}: initial ${fmt(p.a, p.digits)}, optimized ${fmt(p.b, p.digits)}">
      <line x1="${labelW}" x2="${labelW}" y1="0" y2="${2 * barH + gap + 2}" class="axis"/>
      ${bar(1, p.a, 'initial', 'Initial')}
      ${bar(1 + barH + gap, p.b, 'optimized', 'Optimized')}
    </svg></figure>`;
}

export async function renderCharts() {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    .viz-root { --surface-1:#ffffff; --text-primary:#191919; --text-secondary:#666666; --series-1:#257de0; --series-2:#f47230; --axis:#d0d0d0; }
    body { margin:0; font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif; }
    .viz-root { background:var(--surface-1); color:var(--text-primary); padding:20px 24px 16px; width:max-content; box-sizing:border-box; }
    h1 { font-size:18px; margin:0 0 4px; } p.sub { margin:0 0 14px; color:var(--text-secondary); font-size:13px; }
    .legend { display:flex; gap:18px; font-size:13px; color:var(--text-secondary); margin-bottom:12px; }
    .legend i { display:inline-block; width:12px; height:12px; border-radius:2px; margin-right:6px; vertical-align:-1px; }
    .grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:18px 22px; }
    .panel { margin:0; } figcaption { display:flex; white-space:nowrap; gap:8px; justify-content:space-between; font-size:13px; font-weight:600; margin-bottom:8px; width:310px; }
    .chg { color:var(--text-primary); font-variant-numeric:tabular-nums; }
    .lbl { font-size:12px; fill:var(--text-secondary); } .val { font-size:12px; fill:var(--text-primary); font-variant-numeric:tabular-nums; }
    .initial { fill:var(--series-2); } .optimized { fill:var(--series-1); } .axis { stroke:var(--axis); stroke-width:1; }
  </style></head><body><div class="viz-root">
    <h1>Initial vs optimized – key metrics (median of repeated runs)</h1>
    <p class="sub">Each panel has its own linear scale. Percentages: reduction for lower-is-better metrics, increase for the Lighthouse score.</p>
    <div class="legend"><span><i style="background:var(--series-2)"></i>Initial</span><span><i style="background:var(--series-1)"></i>Optimized</span></div>
    <div class="grid">${panels().map(panelSvg).join('')}</div>
  </div></body></html>`;
  const htmlFile = path.join(RESULTS_DIR, 'comparison-chart.html');
  fs.writeFileSync(htmlFile, html);
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 400, deviceScaleFactor: 2 });
  await page.setContent(html);
  const el = await page.$('.viz-root');
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  await el.screenshot({ path: path.join(SCREENSHOTS_DIR, 'comparison-chart.png') });
  await browser.close();
  console.log('[charts] wrote screenshots/comparison-chart.png');
}

if (isMain(import.meta.url)) {
  await renderCharts();
  process.exit(0);
}
