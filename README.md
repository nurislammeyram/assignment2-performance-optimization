# Assignment 2 – Performance Profiling and Optimization of a Data-Intensive Frontend Application

A React 19 + TypeScript **employee management dashboard** that displays and processes **10,000 employee records**
(table with search, department filter, sorting, row selection, bulk salary update, details modal, analytics
charts and PDF/CSV reports).

The repository contains the same application twice:

| Folder | What it is |
|---|---|
| [`initial/`](initial) | The **unoptimized** baseline with deliberate, realistic performance problems (marked `❌ P1…P7` in the code). |
| [`optimized/`](optimized) | The **optimized** version (changes marked `✅` in the code): `React.memo`, `useMemo`, `useCallback`, `useDeferredValue`, state colocation, `react-window` virtualization, `React.lazy` + `Suspense`, dynamic `import()`, tree-shakable imports, vendor chunk. |
| [`bench/`](bench) | Automated, reproducible measurement pipeline (Puppeteer + React Profiler API + Event Timing API + Lighthouse + bundle analysis). |
| [`results/`](results) | Raw measurement data (JSON), Lighthouse HTML reports, Chrome performance traces and the generated comparison table [`RESULTS.md`](results/RESULTS.md). |
| [`screenshots/`](screenshots) | Profiling screenshots (Lighthouse, bundle treemaps, application, comparison charts). |
| [`report/`](report) | Technical report ([`REPORT.md`](report/REPORT.md) / [`REPORT.pdf`](report/REPORT.pdf)). |
| [`docs/`](docs) | [How to reproduce the profiling manually](docs/PROFILING_GUIDE.md) with React DevTools / Chrome DevTools / Lighthouse. |

## Quick start

Requirements: Node.js ≥ 20, Google Chrome (for the benchmark).

```bash
# run either version in development mode (React DevTools work here)
cd initial   && npm install && npm run dev      # http://localhost:5173
cd optimized && npm install && npm run dev

# production build with React profiling enabled (best for React DevTools Profiler)
npm run build:profile && npm run preview:profile

# production build (+ bundle treemap in bundle-report/stats.html)
npm run build && npm run preview
```

## Reproducing the measurements

```bash
cd bench
npm install
npm run build-apps   # builds both versions: dist/ (production) and dist-profile/ (production + React profiling)
npm run bench        # bundle analysis → interactions (5 runs) → Lighthouse (3 runs) → screenshots → results/RESULTS.md
```

Individual steps: `node bundle-analysis.mjs`, `node interactions.mjs [scenario,…]`, `node render-breakdown.mjs`,
`node lighthouse.mjs`, `node screenshots.mjs`, `node charts.mjs`, `node report.mjs`, `node build-report-pdf.mjs`.
`npm test` runs a functional smoke test of both builds (sorting, filtering, selection, +5 % salary, modal, routes, exports).
The full pipeline takes about 25 minutes, mostly because Lighthouse waits for the initial version's main thread to go quiet. Set `CHROME_PATH` if Chrome is not in the default macOS location.

## Headline results

See [`results/RESULTS.md`](results/RESULTS.md) for every metric and [`report/REPORT.md`](report/REPORT.md) for the analysis.

Medians of repeated runs (Apple M2, Chrome 159; interactions 5 runs, Lighthouse 3 runs).

| Metric | Initial | Optimized | Change |
|---|---:|---:|---:|
| JavaScript loaded on start (gzip) | 371.6 KB | 97.0 KB | −73.9 % |
| Lighthouse performance score (desktop / mobile) | 60 / 60 | 100 / 100 | +66.7 % |
| Lighthouse Total Blocking Time (mobile) | 121,450 ms | 29 ms | −99.98 % |
| First Contentful Paint (browser) | 1,564 ms | 92 ms | −94.1 % |
| DOM elements after load | 180,114 | 423 | −99.8 % |
| JS heap after load | 79.8 MB | 4.6 MB | −94.2 % |
| React commit time while idle (5 s) | 2,935 ms | 0.7 ms | −99.98 % |
| Interaction latency – search / sort / select row | 1,712 / 1,992 / 944 ms | 16 / 24 / 16 ms | −98 … −99 % |
| Components rendered when one checkbox is ticked (per commit) | 20,007 | 5 | −99.98 % |
| Scroll – average frame time | 242 ms | 16.7 ms | −93.1 % |

![Comparison chart](screenshots/comparison-chart.png)

## Performance problems in the initial version and their fixes

| # | Problem in `initial/` | Fix in `optimized/` |
|---|---|---|
| P1 | Live clock state in the root `App` → whole tree (10,000 rows) re-renders every second | State colocation: `<Clock/>` owns its state; `React.memo(Header)` |
| P2 | All 10,000 rows rendered (~180,000 DOM elements) | `react-window` `List` virtualization (~16 rows in DOM) |
| P3 | Search state at the top, every keystroke synchronously filters, sorts and re-renders everything | `useDeferredValue` + memoized derived data |
| P4 | Derived data recomputed on every render; `useState(generateEmployees())` without lazy initializer; `localeCompare` / `new Date()` in sort comparator; `toLocaleString` per cell | `useMemo` for filter / sort / stats / search index; lazy `useState` initializer; shared `Intl.Collator` and `Intl.NumberFormat` |
| P5 | No `React.memo`, inline callbacks per row | `React.memo` on rows, header, toolbar, stats; `useCallback` with functional state updates |
| P6 | Selection stored as an array (`includes` per row → O(n·k)) | `Set` (O(1)), row receives a boolean `selected` prop |
| P7 | One 1.24 MB JS bundle (recharts, jsPDF, full lodash eagerly imported) | `React.lazy` routes + lazy modal, `import()` of jsPDF on click, `lodash-es` named imports, `react-vendor` chunk, hover prefetch |
