// Captures screenshots for the report: app pages, Lighthouse reports, bundle treemaps,
// and records Chrome performance traces (open them in DevTools → Performance → "Load profile").
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, PORTS, RESULTS_DIR, ROOT, SCREENSHOTS_DIR, VERSIONS, distDir, isMain, urlFor } from './lib/config.mjs';
import { startAllServers } from './lib/server.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runScreenshots() {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  const traceDir = path.join(RESULTS_DIR, 'traces');
  fs.mkdirSync(traceDir, { recursive: true });
  const stop = await startAllServers(VERSIONS, PORTS, distDir);
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-first-run'] });
  const shot = (name) => path.join(SCREENSHOTS_DIR, name);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

    // --- application pages -----------------------------------------------------------------
    for (const version of VERSIONS) {
      await page.goto(urlFor(version, 'prod', '/'), { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-testid="employee-row"]');
      await sleep(800);
      await page.screenshot({ path: shot(`app-${version}-employees.png`) });

      await page.type('input[type="search"]', 'senior developer');
      await page.waitForFunction(() => document.querySelector('[data-testid="employee-row"]')?.textContent.includes('Senior Developer'));
      await page.click('[data-testid="employee-row"] input[type="checkbox"]');
      await sleep(1500);
      await page.screenshot({ path: shot(`app-${version}-search-select.png`) });
    }
    // optimized: modal, analytics, reports
    const v = 'optimized';
    await page.goto(urlFor(v, 'prod', '/'), { waitUntil: 'networkidle0' });
    await page.click('[data-testid="employee-row"] .name-cell');
    await page.waitForSelector('[role="dialog"] .recharts-surface');
    await sleep(1200);
    await page.screenshot({ path: shot('app-optimized-details-modal.png') });
    await page.goto(urlFor(v, 'prod', '/analytics'), { waitUntil: 'networkidle0' });
    await sleep(1800);
    await page.screenshot({ path: shot('app-optimized-analytics.png'), fullPage: true });
    await page.goto(urlFor(v, 'prod', '/reports'), { waitUntil: 'networkidle0' });
    await sleep(500);
    await page.screenshot({ path: shot('app-optimized-reports.png'), fullPage: true });

    // --- DOM size comparison: what the Elements panel would show ------------------------------
    for (const version of VERSIONS) {
      await page.goto(urlFor(version, 'prod', '/'), { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-testid="employee-row"]');
      const count = await page.evaluate(() => document.querySelectorAll('[data-testid="employee-row"]').length);
      console.log(`[screenshots] ${version}: ${count} row elements in DOM`);
    }

    // --- Chrome performance traces of the "sort" interaction ---------------------------------
    for (const version of VERSIONS) {
      await page.goto(urlFor(version, 'profile', '/'), { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-testid="employee-row"]');
      await sleep(500);
      const traceFile = path.join(traceDir, `${version}-sort-trace.json`);
      await page.tracing.start({ path: traceFile, screenshots: false });
      await page.click('[data-sort="salary"]');
      await sleep(1500);
      await page.tracing.stop();
      // the initial version's trace is ~300 MB (10,000 rows × layout events) – store it gzipped
      fs.writeFileSync(`${traceFile}.gz`, zlib.gzipSync(fs.readFileSync(traceFile), { level: 9 }));
      fs.rmSync(traceFile);
    }

    // --- Lighthouse HTML reports -------------------------------------------------------------
    const lhDir = path.join(RESULTS_DIR, 'lighthouse');
    await page.setViewport({ width: 1100, height: 1000, deviceScaleFactor: 1 }); // gauge + metrics + filmstrip
    for (const version of VERSIONS) {
      for (const preset of ['desktop', 'mobile']) {
        const file = path.join(lhDir, `${version}-${preset}.html`);
        if (!fs.existsSync(file)) continue;
        await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
        await sleep(1500);
        await page.screenshot({ path: shot(`lighthouse-${version}-${preset}.png`) });
      }
    }

    // --- Bundle treemaps (rollup-plugin-visualizer) ------------------------------------------
    await page.setViewport({ width: 1400, height: 850, deviceScaleFactor: 1 });
    for (const version of VERSIONS) {
      const file = path.join(ROOT, version, 'bundle-report', 'stats.html');
      if (!fs.existsSync(file)) continue;
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
      await sleep(1500);
      await page.screenshot({ path: shot(`bundle-treemap-${version}.png`) });
    }
  } finally {
    await browser.close();
    await stop();
  }
  console.log(`[screenshots] saved to ${path.relative(ROOT, SCREENSHOTS_DIR)}/`);
}

if (isMain(import.meta.url)) {
  await runScreenshots();
  process.exit(0);
}
