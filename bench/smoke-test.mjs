// Functional smoke test of both production builds: exercises every feature and fails on any page error.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, PORTS, VERSIONS, distDir, urlFor } from './lib/config.mjs';
import { startAllServers } from './lib/server.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stop = await startAllServers(VERSIONS, PORTS, distDir);
const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true });
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`); if (!cond) failures++; };
try {
  for (const version of VERSIONS) {
    console.log(version);
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-'));
    const cdp = await page.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(urlFor(version, 'prod', '/'), { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="employee-row"]');
    const firstText = () => page.$eval('[data-testid="employee-row"]', (r) => r.textContent);

    for (const key of ['id', 'lastName', 'department', 'position', 'city', 'salary', 'hireDate', 'performance']) {
      await page.click(`[data-sort="${key}"]`);
      await page.waitForFunction((k) => document.querySelector(`[data-sort="${k}"]`).textContent.includes('↑'), {}, key);
    }
    await page.click('[data-sort="salary"]'); await page.click('[data-sort="salary"]');
    await page.waitForFunction(() => document.querySelector('[data-sort="salary"]').textContent.includes('↓'));
    const top = await page.$$eval('[data-testid="employee-row"]', (rows) => rows.slice(0, 5).map((r) => Number(r.children[6].textContent.replace(/[^0-9]/g, ''))));
    check(top.every((v, i) => i === 0 || top[i - 1] >= v), `salary sorted descending (${top.join(', ')})`);

    await page.select('select[aria-label="Department"]', 'Legal');
    await page.type('input[type="search"]', 'counsel');
    await page.waitForFunction(() => document.querySelector('.toolbar .count').textContent !== '10,000 results');
    await sleep(800);
    const rowsOk = await page.$$eval('[data-testid="employee-row"]', (rows) => rows.length > 0 && rows.every((r) => r.textContent.includes('Legal') && r.textContent.toLowerCase().includes('counsel')));
    check(rowsOk, 'search + department filter');

    const before = await page.$eval('[data-testid="employee-row"]', (r) => Number(r.children[6].textContent.replace(/[^0-9]/g, '')));
    await page.click('[data-testid="employee-row"] input[type="checkbox"]');
    await page.waitForSelector('[data-testid="employee-row"].selected');
    check((await page.$eval('.toolbar', (t) => t.textContent)).includes('1 selected'), 'row selection');
    await page.click('.btn-primary');
    await page.waitForFunction((b) => Number(document.querySelector('[data-testid="employee-row"].selected').children[6].textContent.replace(/[^0-9]/g, '')) !== b, {}, before);
    const after = await page.$eval('[data-testid="employee-row"].selected', (r) => Number(r.children[6].textContent.replace(/[^0-9]/g, '')));
    check(after === Math.round(before * 1.05), `+5 % salary (${before} → ${after})`);
    await page.click('.table-head input[type="checkbox"]');
    await sleep(800);
    const sel = await page.$eval('.toolbar', (t) => t.textContent);
    check(/\d+ selected/.test(sel) && !sel.includes(' 0 selected'), `select all visible (${sel.match(/(\d+) selected/)?.[1]})`);
    await page.click('.toolbar .btn:not(.btn-primary)');
    check((await page.$eval('.toolbar', (t) => t.textContent)).includes('0 selected'), 'clear selection');

    await page.click('[data-testid="employee-row"] .name-cell');
    await page.waitForSelector('[role="dialog"] .recharts-surface');
    check(true, 'details modal with chart');
    await page.click('[role="dialog"] footer .btn');
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));

    await page.click('a[href="/analytics"]');
    await page.waitForFunction(() => document.querySelectorAll('.recharts-surface').length >= 5, { timeout: 15000 });
    check(true, 'analytics: 5 charts');
    await page.click('a[href="/reports"]');
    await page.waitForSelector('.report-table');
    await page.click('.report-actions .btn-primary');
    await page.click('.report-actions .btn:not(.btn-primary)');
    for (let i = 0; i < 40 && fs.readdirSync(downloads).filter((f) => !f.endsWith('.crdownload')).length < 2; i++) await sleep(250);
    const files = fs.readdirSync(downloads);
    check(files.includes('department-report.pdf') && files.includes('employees.csv'), `exports (${files.join(', ')})`);
    await page.click('a[href="/"]');
    await page.waitForSelector('[data-testid="employee-row"]');
    check((await page.$eval('input[type="search"]', (i) => i.value)) === 'counsel', 'filters preserved after navigation');
    check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
  await stop();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
