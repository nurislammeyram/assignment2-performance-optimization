// Task 1.2 / Task 3.4 – Lighthouse audits of both production builds (desktop + mobile presets).
import fs from 'node:fs';
import path from 'node:path';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';
import { CHROME_PATH, LIGHTHOUSE_RUNS, PORTS, RESULTS_DIR, VERSIONS, distDir, isMain, urlFor } from './lib/config.mjs';
import { startAllServers } from './lib/server.mjs';
import { median } from './lib/stats.mjs';

const METRICS = {
  score: (lhr) => lhr.categories.performance.score * 100,
  fcp: (lhr) => lhr.audits['first-contentful-paint'].numericValue,
  lcp: (lhr) => lhr.audits['largest-contentful-paint'].numericValue,
  tbt: (lhr) => lhr.audits['total-blocking-time'].numericValue,
  speedIndex: (lhr) => lhr.audits['speed-index'].numericValue,
  tti: (lhr) => lhr.audits['interactive']?.numericValue ?? NaN,
  cls: (lhr) => lhr.audits['cumulative-layout-shift'].numericValue,
  bootupTime: (lhr) => lhr.audits['bootup-time'].numericValue,
  mainThreadWork: (lhr) => lhr.audits['mainthread-work-breakdown'].numericValue,
  // "observed" = what actually happened in the (unthrottled) trace, as opposed to the Lantern simulation
  observedFcp: (lhr) => lhr.audits.metrics.details.items[0].observedFirstContentfulPaint,
  observedLcp: (lhr) => lhr.audits.metrics.details.items[0].observedLargestContentfulPaint,
  observedSpeedIndex: (lhr) => lhr.audits.metrics.details.items[0].observedSpeedIndex,
  domSize: (lhr) => lhr.audits['dom-size']?.numericValue ?? NaN,
  transferKB: (lhr) => lhr.audits['total-byte-weight'].numericValue / 1024,
  unusedJsKB: (lhr) => (lhr.audits['unused-javascript']?.details?.overallSavingsBytes ?? 0) / 1024,
};

const PRESETS = {
  desktop: desktopConfig,
  mobile: undefined, // Lighthouse default: Moto G Power emulation, 4x CPU slowdown, slow 4G
};

export async function runLighthouse({ runs = LIGHTHOUSE_RUNS } = {}) {
  const stop = await startAllServers(VERSIONS, PORTS, distDir);
  const outDir = path.join(RESULTS_DIR, 'lighthouse');
  fs.mkdirSync(outDir, { recursive: true });
  const results = {};
  try {
    for (const [preset, config] of Object.entries(PRESETS)) {
      results[preset] = {};
      for (const version of VERSIONS) {
        const lhrs = [];
        for (let i = 0; i < runs; i++) {
          const chrome = await chromeLauncher.launch({ chromePath: CHROME_PATH, chromeFlags: ['--headless=new', '--no-first-run'] });
          try {
            const result = await lighthouse(
              urlFor(version, 'prod', '/'),
              { port: chrome.port, output: 'html', onlyCategories: ['performance'], logLevel: 'error' },
              config,
            );
            lhrs.push({ lhr: result.lhr, html: result.report });
          } finally {
            await chrome.kill();
          }
        }
        const perMetric = {};
        for (const [name, fn] of Object.entries(METRICS)) {
          const values = lhrs.map(({ lhr }) => fn(lhr));
          perMetric[name] = { median: median(values), runs: values };
        }
        // keep the report of the run whose score is the median one
        const sortedByScore = [...lhrs].sort((a, b) => METRICS.score(a.lhr) - METRICS.score(b.lhr));
        const medianRun = sortedByScore[Math.floor(sortedByScore.length / 2)];
        fs.writeFileSync(path.join(outDir, `${version}-${preset}.html`), medianRun.html);
        fs.writeFileSync(path.join(outDir, `${version}-${preset}.json`), JSON.stringify(medianRun.lhr));
        results[preset][version] = perMetric;
        console.log(
          `[lighthouse] ${preset.padEnd(7)} ${version.padEnd(9)} score=${perMetric.score.median} ` +
            `FCP=${perMetric.fcp.median.toFixed(0)} LCP=${perMetric.lcp.median.toFixed(0)} TBT=${perMetric.tbt.median.toFixed(0)} ` +
            `SI=${perMetric.speedIndex.median.toFixed(0)} TTI=${perMetric.tti.median.toFixed(0)}`,
        );
      }
    }
  } finally {
    await stop();
  }
  const summary = { ...results, _meta: { runs, date: new Date().toISOString() } };
  fs.writeFileSync(path.join(RESULTS_DIR, 'lighthouse.json'), JSON.stringify(summary, null, 2));
  return summary;
}

if (isMain(import.meta.url)) {
  await runLighthouse({ runs: Number(process.env.LH_RUNS || LIGHTHOUSE_RUNS) });
  process.exit(0);
}
