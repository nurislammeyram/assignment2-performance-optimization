// Task 1.4 – which components render, and how often, during (a) 5 s of idle time and (b) one checkbox click.
// Uses the useRenderCount() instrumentation that is identical in both versions.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, PORTS, RESULTS_DIR, VERSIONS, distDir, isMain, urlFor } from './lib/config.mjs';
import { startAllServers } from './lib/server.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const renders = (page) => page.evaluate(() => ({ ...window.__perf.renders }));
const reset = (page) => page.evaluate(() => { window.__perf.renders = {}; });

export async function runRenderBreakdown() {
  const stop = await startAllServers(VERSIONS, PORTS, distDir);
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const result = {};
  try {
    for (const version of VERSIONS) {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(urlFor(version, 'profile', '/'), { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-testid="employee-row"]');
      await sleep(1500);
      await reset(page);
      await sleep(5000);
      const idle = await renders(page);
      // click right after a clock tick so that (in the initial version) the window contains the click's render only
      await page.evaluate(() => new Promise((r) => { const t = document.querySelector('.clock').textContent; const i = setInterval(() => { if (document.querySelector('.clock').textContent !== t) { clearInterval(i); r(); } }, 5); }));
      await sleep(version === 'initial' ? 750 : 50); // let the tick's render finish
      await reset(page);
      await page.click('[data-testid="employee-row"] input[type="checkbox"]');
      await page.waitForSelector('[data-testid="employee-row"].selected');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const click = await renders(page);
      result[version] = { idle5s: idle, selectRow: click };
      console.log(`[renders] ${version}`, JSON.stringify(result[version]));
      await page.close();
    }
  } finally {
    await browser.close();
    await stop();
  }
  fs.writeFileSync(path.join(RESULTS_DIR, 'render-breakdown.json'), JSON.stringify(result, null, 2));
  return result;
}

if (isMain(import.meta.url)) {
  await runRenderBreakdown();
  process.exit(0);
}
