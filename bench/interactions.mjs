// Task 1.3 / Task 4.1 – runtime measurements of user interactions with Puppeteer + React Profiler data.
// Runs against the "profile" builds (production React with profiling enabled), RUNS times per scenario.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, PORTS, RESULTS_DIR, RUNS, VERSIONS, distDir, isMain, urlFor } from './lib/config.mjs';
import { startAllServers } from './lib/server.mjs';
import { summarize } from './lib/stats.mjs';

const VIEWPORT = { width: 1440, height: 900 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Injected before any app code: collects Event Timing entries (interaction latency, i.e. what INP is
// built from) and Long Tasks (> 50 ms main-thread blocks).
const OBSERVERS = () => {
  window.__events = [];
  window.__longtasks = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__events.push({ name: e.name, start: e.startTime, duration: e.duration });
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__longtasks.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: 'longtask', buffered: true });
};

async function openApp(browser, version, attempt = 1) {
  try {
    return await openAppOnce(browser, version);
  } catch (error) {
    if (attempt >= 3) throw error;
    console.warn(`[${version}] page load failed (${error.message}), retrying…`);
    return openApp(browser, version, attempt + 1);
  }
}

async function openAppOnce(browser, version) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(VIEWPORT);
  await page.evaluateOnNewDocument(OBSERVERS);
  page.on('pageerror', (e) => console.warn(`[${version}] page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && console.warn(`[${version}] console: ${m.text()}`));
  page.on('requestfailed', (r) => console.warn(`[${version}] request failed: ${r.url()} ${r.failure()?.errorText}`));
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');
  const t0 = Date.now();
  try {
    await page.goto(urlFor(version, 'profile', '/'), { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="employee-row"]', { timeout: 30_000 });
  } catch (error) {
    await context.close().catch(() => {});
    throw error;
  }
  const wallLoad = Date.now() - t0;
  await waitForIdle(page);
  return { context, page, cdp, wallLoad };
}

/**
 * Waits until the main thread has been free of long tasks for `quietMs`, or at most `maxMs`.
 * (The initial version never becomes fully idle – its clock triggers a long task every second –
 * hence the upper bound.)
 */
async function waitForIdle(page, quietMs = 300, maxMs = 4000) {
  await page.evaluate(
    (quiet, max) =>
      new Promise((resolve) => {
        const start = performance.now();
        let last = start;
        const obs = new PerformanceObserver(() => (last = performance.now()));
        obs.observe({ type: 'longtask' });
        const check = () => {
          const now = performance.now();
          if (now - last > quiet || now - start > max) {
            obs.disconnect();
            resolve();
          } else setTimeout(check, 50);
        };
        setTimeout(check, 50);
      }),
    quietMs,
    maxMs,
  );
}

/** Lets the result commit and paint (two animation frames), then stops the observation window. */
const settle = (page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50)))));

/** Clears all counters right before a measured interaction. */
const resetCounters = (page) =>
  page.evaluate(() => {
    window.__perf.renders = {};
    window.__perf.commits = [];
    window.__events = [];
    window.__longtasks = [];
    window.__t0 = performance.now();
  });

/** Reads counters gathered since the last reset. */
const collect = (page) =>
  page.evaluate(() => {
    const commits = window.__perf.commits;
    const events = window.__events.filter((e) => e.start >= window.__t0 - 1);
    const longtasks = window.__longtasks.filter((e) => e.start >= window.__t0 - 1);
    return {
      commitCount: commits.length,
      commitTimeTotal: commits.reduce((s, c) => s + c.actualDuration, 0),
      commitTimeMax: commits.reduce((m, c) => Math.max(m, c.actualDuration), 0),
      rowRenders: window.__perf.renders.EmployeeRow ?? 0,
      componentRenders: Object.values(window.__perf.renders).reduce((s, n) => s + n, 0),
      renders: window.__perf.renders,
      interactionMax: events.reduce((m, e) => Math.max(m, e.duration), 0),
      eventLog: events.map((e) => `${e.name}:${Math.round(e.duration)}`).join(' '),
      longTaskCount: longtasks.length,
      longTaskTotal: longtasks.reduce((s, t) => s + t.duration, 0),
      blockingTime: longtasks.reduce((s, t) => s + Math.max(0, t.duration - 50), 0),
    };
  });

async function heapUsedMB(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const get = (n) => metrics.find((m) => m.name === n)?.value ?? 0;
  return { heap: get('JSHeapUsedSize') / 1024 / 1024, nodes: get('Nodes') };
}

const pick = ({ renders, eventLog, ...rest }) => (process.env.DEBUG_EVENTS && console.log('   events:', eventLog), rest); // numeric part only (for summarize)

// ---------------------------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------------------------
const SCENARIOS = {
  /** Initial load until the table is rendered + memory/DOM footprint. */
  async initialLoad(browser, version) {
    const { context, page, cdp, wallLoad } = await openApp(browser, version);
    const data = await page.evaluate(() => {
      const paint = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
      const mount = window.__perf.commits.find((c) => c.phase === 'mount');
      return {
        fcp: paint ? paint.startTime : 0,
        tableMounted: window.__perf.marks['table-mounted'] ?? 0,
        mountCommit: mount ? mount.actualDuration : 0,
        domElements: document.getElementsByTagName('*').length,
        renderedRows: document.querySelectorAll('[data-testid="employee-row"]').length,
        loadBlockingTime: window.__longtasks.reduce((s, t) => s + Math.max(0, t.duration - 50), 0),
        loadLongTaskTotal: window.__longtasks.reduce((s, t) => s + t.duration, 0),
      };
    });
    const mem = await heapUsedMB(cdp);
    await context.close();
    return { ...data, wallLoad, jsHeapMB: mem.heap, domNodes: mem.nodes };
  },

  /** 5 s without user input: how much work does the app do on its own? (the clock) */
  async idle(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    await sleep(5000);
    const r = await collect(page);
    await context.close();
    return pick(r);
  },

  /** Types "kim" into the search box with a realistic 120 ms delay between keystrokes. */
  async search(browser, version) {
    const { context, page } = await openApp(browser, version);
    await page.click('input[type="search"]');
    await waitForIdle(page);  /* start from a calm main thread */
    await resetCounters(page);
    const t0 = Date.now();
    await page.type('input[type="search"]', 'kim', { delay: 120 });
    // wait until the results are actually rendered (the optimized version renders them in a deferred pass)
    await page.waitForFunction(() => {
      const rows = document.querySelectorAll('[data-testid="employee-row"]');
      return rows.length > 0 && [...rows].every((r) => r.textContent.toLowerCase().includes('kim'));
    });
    const timeToResults = Date.now() - t0;
    await settle(page);
    const r = await collect(page);
    await context.close();
    return { ...pick(r), timeToResults };
  },

  /** Clicks the "Salary" column header to sort 10,000 rows. */
  async sort(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    await page.click('[data-sort="salary"]');
    await page.waitForFunction(() => document.querySelector('[data-sort="salary"]').textContent.includes('↑'));
    await settle(page);
    const r = await collect(page);
    await context.close();
    return pick(r);
  },

  /** Ticks a single row checkbox. */
  async selectRow(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    await page.click('[data-testid="employee-row"] input[type="checkbox"]');
    await page.waitForSelector('[data-testid="employee-row"].selected');
    await settle(page);
    const r = await collect(page);
    await context.close();
    return pick(r);
  },

  /** Opens the employee details modal (lazy chunk in the optimized version). */
  async openDetails(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    const t0 = Date.now();
    await page.click('[data-testid="employee-row"] .name-cell');
    await page.waitForSelector('[role="dialog"] .recharts-surface');
    const timeToDialog = Date.now() - t0;
    await settle(page);
    const r = await collect(page);
    await context.close();
    return { ...pick(r), timeToDialog };
  },

  /** Navigates to the Analytics route (lazy route in the optimized version) and waits for all charts. */
  async navigateAnalytics(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    const t0 = Date.now();
    await page.click('a[href="/analytics"]');
    await page.waitForFunction(() => document.querySelectorAll('.recharts-surface').length >= 5);
    const timeToCharts = Date.now() - t0;
    await settle(page);
    const r = await collect(page);
    // let the charts' entry animations (~1.5 s) finish, then stay idle on the page for 3 s:
    // the initial version keeps re-rendering (and re-animating) all charts every second
    await sleep(2500);
    await resetCounters(page);
    await sleep(3000);
    const idle = await collect(page);
    await context.close();
    return { ...pick(r), timeToCharts, idleCommitsOnAnalytics: idle.commitCount, idleCommitTimeOnAnalytics: idle.commitTimeTotal };
  },

  /** Scrolls the table through 300 rows in 60 animation frames and measures frame times. */
  async scroll(browser, version) {
    const { context, page } = await openApp(browser, version);
    await resetCounters(page);
    const frames = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const el = document.querySelector('[data-testid="table-scroll"]');
          const times = [];
          let i = 0;
          let last = performance.now();
          const step = (now) => {
            times.push(now - last);
            last = now;
            el.scrollTop += 260; // 5 rows per frame
            if (++i < 60) requestAnimationFrame(step);
            else resolve(times.slice(1));
          };
          requestAnimationFrame(step);
        }),
    );
    await settle(page);
    const r = await collect(page);
    await context.close();
    const sorted = [...frames].sort((a, b) => a - b);
    return {
      ...pick(r),
      avgFrameMs: frames.reduce((s, f) => s + f, 0) / frames.length,
      p95FrameMs: sorted[Math.floor(sorted.length * 0.95)],
      droppedFrames: frames.filter((f) => f > 34).length,
    };
  },
};

export async function runInteractions({ runs = RUNS, only } = {}) {
  const stop = await startAllServers(VERSIONS, PORTS, distDir);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  });
  const results = {};
  try {
    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      if (only && !only.includes(name)) continue;
      results[name] = {};
      for (const version of VERSIONS) {
        const perRun = [];
        for (let i = 0; i < runs; i++) perRun.push(await scenario(browser, version));
        results[name][version] = summarize(perRun);
        const brief = Object.entries(results[name][version])
          .slice(0, 6)
          .map(([k, v]) => `${k}=${v.median.toFixed(1)}`)
          .join(' ');
        console.log(`[interactions] ${name.padEnd(18)} ${version.padEnd(9)} ${brief}`);
      }
    }
  } finally {
    await browser.close();
    await stop();
  }
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const file = path.join(RESULTS_DIR, 'interactions.json');
  const previous = only && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const merged = { ...previous, ...results, _meta: { runs, viewport: VIEWPORT, date: new Date().toISOString() } };
  fs.writeFileSync(file, JSON.stringify(merged, null, 2));
  return merged;
}

if (isMain(import.meta.url)) {
  const only = process.argv[2]?.split(',');
  await runInteractions({ only, runs: Number(process.env.RUNS || RUNS) });
  process.exit(0);
}
