# Performance Profiling and Optimization of a Data-Intensive Frontend Application

**Assignment 2 – Technical report** · Rendering performance, profiling, memoization, virtualization and code splitting
Student: ____________________ · Group: __________ · Date: December 2026

## 1. Objective and scope

The goal of this work was to take a data-intensive React application, find its performance bottlenecks with
profiling tools, remove them with rendering and loading optimizations, and prove the effect with repeatable
measurements. The application under test is an **employee management dashboard** that displays and processes
**10,000 employee records** (five times the required 2,000). The repository contains two versions of the same
application with an identical user interface: `initial/` (the baseline with realistic performance defects, marked
`❌ P1…P7` in the source) and `optimized/` (the fixes, marked `✅`). Every number in this report was produced by the
automated pipeline in `bench/` and can be reproduced with `npm run build-apps && npm run bench`.

## 2. Application under test

The application is built with React 19.3, TypeScript, Vite 8 and React Router 7. A seeded generator creates 10,000
deterministic records (name, e-mail, department, position, city, salary, hire date, rating, status).
It has three routes:

- **Employees** (landing page): KPI cards and department strip computed from the filtered set; a 10-column grid with
  free-text search, department filter, sorting by 8 columns, row selection with "select all", a bulk "+5 % salary"
  action and a details modal with a salary-history chart;
- **Analytics**: five recharts charts (salary by department, headcount, hires per year, rating distribution, status);
- **Reports**: department summary, top performers, CSV export and PDF export (jsPDF + autotable).

A live clock in the header, a common dashboard element, plays an important role in the analysis below.

## 3. Methodology

**Tools.** The defects were first located interactively with the **React DevTools Profiler** ("Record why each
component rendered", "Highlight updates"), the **Chrome DevTools** Performance, Elements, Memory and Network panels,
**Lighthouse**, and the **rollup-plugin-visualizer** bundle treemap. The step-by-step procedure is in
`docs/PROFILING_GUIDE.md`. For the final numbers, the same measurements were automated so that both versions are
measured identically:

- **Puppeteer** drives Chrome through eight scenarios (initial load, 5 s idle, typing in search, sorting, selecting a
  row, opening the modal, navigating to Analytics, scrolling the table). Each scenario runs **5 times** in a fresh browser
  context and the **median** is reported.
- The **React `<Profiler>` API** records the duration of every commit (`actualDuration`). It runs in a production build that
  aliases `react-dom/client` to `react-dom/profiling` (`npm run build:profile`), so the numbers reflect production React
  rather than the much slower development build.
- A `useRenderCount()` hook, identical in both versions, counts how many times each component function executes.
- The **Event Timing API** gives the latency from user input to the next paint (the basis of Google's INP metric), and
  the **Long Tasks API** gives main-thread blocking time (Σ (task − 50 ms)).
- **Lighthouse 13** (performance category, desktop and mobile presets, 3 runs, median) audits the production builds.
  Both builds are served by the same small Node server with gzip compression and SPA fallback.

*Table 1. Measurement scenarios (all run in both versions under identical conditions).*

| Scenario | Action | Main metrics |
|---|---|---|
| Initial load | open `/`, wait for the first table row | FCP, React mount commit, DOM size, JS heap, blocking time |
| Idle | 5 s without input | commits, commit time, component renders |
| Search | type "kim" (120 ms between keys) | input latency, commit time, time until results are shown |
| Sort | click the *Salary* header | input latency, commit time, row renders |
| Select row | tick one checkbox | input latency, row renders |
| Details modal | click a row | time until the dialog and its chart are visible |
| Navigate | click *Analytics* | time until 5 charts are visible, idle commits on the page |
| Scroll | scroll 300 rows in 60 animation frames | average / p95 frame time, frames > 34 ms |

**Environment.** Apple M2 (8 cores), 8 GB RAM, macOS 26.6, Google Chrome 159 (headless), viewport 1440×900. The
interaction measurements use no CPU throttling. Lighthouse mobile simulates a slow 4G connection with 4× CPU slowdown.

## 4. Task 1 – Initial performance analysis

Table 2 summarises the baseline. The most telling observation came from the React Profiler with *no user input at all*:
the application committed **once per second**, and every commit re-rendered the entire tree. That is App, Layout,
EmployeesPage, StatsPanel, Toolbar, EmployeeTable, TableHeader, 10,000 × `EmployeeRow` and 10,000 × `PerformanceBar`,
which is **20,007 component renders per second**. "Why did this render?" pointed to *Hook 2 changed* in `App`, which is the
clock state. When a checkbox was clicked, every row reported *"Props changed: onToggle, onOpen"*, so each row received
new inline functions on every render.

*Table 2. Baseline indicators of the initial version (medians).*

| Indicator | Initial version |
|---|---:|
| Initial JavaScript (one chunk) | 1,236.7 KB raw / 371.6 KB gzip |
| First Contentful Paint (browser, no throttling) | 1,564 ms |
| React mount commit | 670 ms |
| DOM elements after load / rows in DOM | 180,114 / 10,000 |
| JS heap after load (after GC) | 79.8 MB |
| React commit time during 5 s idle | 2,935 ms (5 commits × ~600 ms) |
| Interaction latency: search / sort / select row | 1,712 / 1,992 / 944 ms |
| Lighthouse performance score (desktop / mobile) | 60 / 60 |
| Lighthouse Total Blocking Time (desktop / mobile) | 27,577 ms / 121,450 ms |

Table 3 quantifies the unnecessary rendering with the render-count instrumentation (Task 1.4).

*Table 3. Components rendered per clock tick and per checkbox commit (`results/render-breakdown.json`).*

| Component | Per clock tick – initial | Per clock tick – optimized | Per checkbox commit – initial | Per checkbox commit – optimized |
|---|---:|---:|---:|---:|
| `App` | 1 | 0 | 1 | 1 |
| `Layout` / `Header`¹ | 1 | 0 | 1 | 0 |
| `EmployeesPage` | 1 | 0 | 1 | 1 |
| `StatsPanel` | 1 | 0 | 1 | 0 |
| `Toolbar` | 1 | 0 | 1 | 1 |
| `EmployeeTable` | 1 | 0 | 1 | 1 |
| `TableHeader` | 1 | 0 | 1 | 0 |
| `EmployeeRow` | **10,000** | 0 | **10,000** | **1** |
| `PerformanceBar` | **10,000** | 0 | **10,000** | 0 |
| `Clock` | – | 1 | – | 0 |
| **Total** | **20,007** | **1** | **20,007** | **5** |

¹ `Layout` (initial) became the memoized `Header` (optimized); the clock moved from `App` state into `Clock`.

The responsible components are therefore `App` (the source of the state changes), and `EmployeeRow` and `PerformanceBar`
(99.97 % of the rendering work, because each of them is instantiated 10,000 times).

The Chrome Performance panel showed long tasks of 600–800 ms. Each consisted of a *Scripting* block (React rendering 10,000 rows,
plus sorting and filtering) followed by a long *Recalculate Style / Layout* block over ~180,000 elements. Lighthouse flagged
"Avoid an excessive DOM size", "Reduce JavaScript execution time" and "Reduce unused JavaScript". The treemap
(Figure 1 in Section 6) showed that recharts, jsPDF (with html2canvas/pako), the full lodash build and React all sat in one
chunk that had to be downloaded, parsed and executed before the first paint. These observations reduce to seven root causes:

*Table 4. Identified bottlenecks and responsible code.*

| # | Bottleneck | Responsible code | Evidence |
|---|---|---|---|
| P1 | Unnecessary re-renders of the whole tree every second | clock state `useState(new Date())` + `setInterval` in `App` | Profiler: 1 commit/s, 20,007 renders/s |
| P2 | 10,000 rows rendered at once | `EmployeeTable` maps all rows | 180,114 DOM elements, 670 ms mount |
| P3 | Every keystroke synchronously re-filters, re-sorts and re-renders everything | search state in `App`, no deferral | 1.7 s input latency |
| P4 | Inefficient data processing on every render | unmemoized filter/sort/stats; `useState(generateEmployees())`; `localeCompare` and `new Date()` in the sort comparator; `toLocaleString()` per cell | Profiler self-time of `EmployeesPage`, `EmployeeRow` |
| P5 | Memoization impossible | no `React.memo`; inline closures `() => onToggle(id)` per row | "Props changed: onToggle, onOpen" |
| P6 | O(n·k) selection checks | selected ids stored in an array, `includes()` per row | grows with the number of selected rows |
| P7 | Large initial bundle | eager imports of all pages, recharts, jsPDF; `import _ from 'lodash'` | 371.6 KB gzip in one chunk |

## 5. Task 2 – Rendering optimization

**State colocation (P1).** The clock moved into its own `<Clock/>` component that owns its state, and `Header` is wrapped
in `React.memo`. A tick now re-renders one tiny component. This was not done with memoization alone: `Header` deliberately
takes no `children` prop, because new JSX children on every render would defeat `memo`.

**`React.memo` + `useCallback` (P5, P6).** `EmployeeRow`, `PerformanceBar`, `TableHeader`, `Toolbar`, `StatsPanel` and `Header`
are memoized. `memo` uses a shallow `Object.is` comparison of props, so it only works if every prop is referentially
stable. Therefore all handlers are created with `useCallback` and functional state updates, which keep their dependency
lists empty. Rows receive `onToggle(id)` instead of a per-row closure, and selection is a `Set`, so each row gets a boolean:

```tsx
const toggleSelected = useCallback((id: number) =>
  setSelectedIds(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; }), []);
<EmployeeRow employee={e} selected={selectedIds.has(e.id)} onToggle={toggleSelected} … />   // memo(EmployeeRow)
```

Ticking a checkbox now re-renders exactly **one** row instead of 10,000.

**`useMemo` for expensive calculations (P4).** A lower-case search index is built once per dataset. Filtering, sorting,
statistics and department averages are memoized on their real inputs. The data is generated through a lazy initializer
`useState(() => generateEmployees())`. Sorting uses one shared `Intl.Collator` and compares ISO dates as strings, and
currency and date formatters are created once at module level.

```tsx
const deferredSearch = useDeferredValue(search);                       // P3
const searchIndex = useMemo(() => createSearchIndex(employees), [employees]);
const filtered = useMemo(() => filterEmployees(searchIndex, deferredSearch, department), [searchIndex, deferredSearch, department]);
const rows = useMemo(() => sortEmployees(filtered, sort), [filtered, sort]);
const stats = useMemo(() => computeStats(filtered), [filtered]);
```

**Deferred rendering (P3).** `useDeferredValue` lets React update the input immediately (urgent render, in which all memoized
children are skipped) and compute the new result list in a low-priority render that is interrupted by the next keystroke.
While the result is pending, the table is dimmed.

**Virtualization (P2).** The table body is a `react-window` v2 `List` with a fixed row height of 52 px and an overscan of 6. Only the
visible rows exist in the DOM: **16 instead of 10,000**. The row renderer only positions a wrapper with react-window's `style`
and renders the memoized `EmployeeRow` inside, so a row whose data did not change is skipped even when the list re-renders.
`rowProps` are passed through `useMemo`. On the Analytics page the chart data is memoized, so recharts receives stable arrays
and stops re-computing and re-animating its charts: while the page is idle, the number of commits in 3 s fell from 180 to 3 (only the clock).

## 6. Task 3 – Loading optimization

- **Route-level lazy loading.** `Analytics` and `Reports` are `React.lazy` routes inside a `<Suspense>` boundary. The landing route
  (`Employees`) stays in the main chunk on purpose: lazy-loading the first screen would only add a request waterfall before the
  first paint.
- **Component-level lazy loading.** The details modal, which pulls in recharts, is a lazy component. jsPDF and jspdf-autotable are
  loaded with `import()` only when the user clicks *Export PDF*.
- **Prefetching.** The navigation links start downloading a route chunk on `mouseenter`/`focus`, which hides most of the lazy-loading delay.
- **Tree-shaking and caching.** `import _ from 'lodash'` was replaced with named imports from `lodash-es`. React and the router are emitted
  as a separate `react-vendor` chunk that stays in the browser cache across application releases.

*Table 5. Bundle analysis of the production builds (`bench/bundle-analysis.mjs`).*

| Metric | Initial | Optimized | Change |
|---|---:|---:|---:|
| JavaScript loaded on start (raw) | 1,236.7 KB | 302.2 KB | −75.6 % |
| JavaScript loaded on start (gzip) | 371.6 KB | 97.0 KB | **−73.9 %** |
| JS files on start / lazy chunks | 1 / 3 | 3 / 9 | – |
| Total JavaScript emitted (raw) | 1,619.2 KB | 1,593.6 KB | −1.6 % |

The total amount of code barely changed (−1.6 %), but **three quarters of it moved off the critical path**. The initial version
downloads, parses and executes 1.24 MB before the first paint. The optimized version loads the 250 KB `react-vendor` chunk, the
52 KB application chunk and a 1 KB runtime. Recharts (397 KB) is fetched when Analytics or the modal is first opened, and jsPDF
(390 KB + html2canvas 194 KB) only on export. The loading behaviour changed accordingly: the browser First Contentful Paint dropped from
1,564 ms to 92 ms, and Lighthouse Speed Index from 28,665 ms to 870 ms (mobile). The cost appears on the first visit to
Analytics, which now waits for a chunk. Even so, all five charts are visible after 192 ms instead of 370 ms, because the main
thread is no longer blocked.

<p align="center"><img src="../screenshots/bundle-treemap-initial.png" width="49%"> <img src="../screenshots/bundle-treemap-optimized.png" width="49%"></p>

*Figure 1. Bundle treemaps: initial (left, one 1.24 MB chunk) and optimized (right; only `react-vendor` and the small app chunk load on start).*

## 7. Task 4 – Experimental evaluation

*Table 6. Lighthouse results (production builds, median of 3 runs).*

| Metric | Desktop – initial | Desktop – optimized | Mobile – initial | Mobile – optimized | Change (mobile) |
|---|---:|---:|---:|---:|---:|
| Performance score | 60 | 100 | 60 | 100 | +66.7 % |
| First Contentful Paint (simulated) | 202 ms | 202 ms | 753 ms | 751 ms | −0.2 % |
| First Contentful Paint (observed) | 1,648 ms | 116 ms | 1,799 ms | 118 ms | −93.4 % |
| Total Blocking Time | 27,577 ms | 0 ms | 121,450 ms | 29 ms | −99.98 % |
| Speed Index | 9,468 ms | 250 ms | 28,665 ms | 870 ms | −97.0 % |
| Time to Interactive | 34,013 ms | 202 ms | 131,645 ms | 1,730 ms | −98.7 % |
| Main-thread work | 36,176 ms | 113 ms | 139,372 ms | 424 ms | −99.7 % |
| Unused JavaScript | 293.0 KB | 40.5 KB | 293.0 KB | 40.5 KB | −86.2 % |
| Transferred bytes | 374.8 KB | 100.9 KB | 374.8 KB | 100.9 KB | −73.1 % |

<p align="center"><img src="../screenshots/lighthouse-initial-mobile.png" width="49%"> <img src="../screenshots/lighthouse-optimized-mobile.png" width="49%"></p>

*Figure 2. Lighthouse mobile report: initial (left, score 60, TBT 121 s) and optimized (right, score 100).*

![Figure 3](../screenshots/comparison-chart.png)
*Figure 3. Key metrics, initial vs optimized (each panel uses its own linear scale).*

*Table 7. Before/after comparison (medians; change = reduction for lower-is-better metrics). Full data: `results/RESULTS.md`.*

| Metric | Initial | Optimized | Change |
|---|---:|---:|---:|
| Initial JS (gzip) | 371.6 KB | 97.0 KB | −73.9 % |
| Lighthouse score – desktop | 60 | 100 | +66.7 % |
| Lighthouse score – mobile | 60 | 100 | +66.7 % |
| Lighthouse TBT – mobile | 121,450 ms | 29 ms | −99.98 % |
| Lighthouse observed LCP – mobile run | 1,799 ms | 118 ms | −93.4 % |
| First Contentful Paint (browser) | 1,564 ms | 92 ms | −94.1 % |
| React mount commit | 670 ms | 27.7 ms | −95.9 % |
| DOM elements after load | 180,114 | 423 | −99.8 % |
| JS heap after load | 79.8 MB | 4.6 MB | −94.2 % |
| Idle 5 s – React commit time | 2,935 ms | 0.7 ms | −99.98 % |
| Search "kim" – interaction latency | 1,712 ms | 16 ms | −99.1 % |
| Search "kim" – time until results shown¹ | 7,492 ms | 399 ms | −94.7 % |
| Sort by salary – interaction latency | 1,992 ms | 24 ms | −98.8 % |
| Sort by salary – React commit time | 4,571 ms | 5.4 ms | −99.9 % |
| Select one row – `EmployeeRow` renders | 70,000 | 1 | −99.999 % |
| Select one row – interaction latency | 944 ms | 16 ms | −98.3 % |
| Open details modal – dialog visible after | 4,444 ms | 387 ms | −91.3 % |
| Scroll 300 rows – average / p95 frame time | 242 / 733 ms | 16.7 / 16.8 ms | −93.1 / −97.7 % |

¹ Includes the ~360 ms needed to type three characters with 120 ms pauses.

**Interpretation.** In the initial version, an interaction's own render (600–700 ms) often coincides with a clock-triggered
render. That is why its observation windows contain several commits (e.g. 70,000 row renders for a single checkbox click,
i.e. the click plus clock ticks that fell into the same window). This is the real user experience of that version, and it
shows that P1 amplifies every other problem. Event Timing latencies of 16–24 ms in the optimized version mean the next frame
is painted within one or two display refreshes (Event Timing reports durations in 8 ms steps and ignores events shorter than 16 ms).

**Which techniques had the greatest impact.**

1. **Virtualization** had the largest single effect. It removed 99.8 % of the DOM and of the per-render work, which cut the mount
   commit by 96 % and every later re-render, style recalculation and layout by roughly the same factor. It also accounts for
   most of the 94 % heap reduction (DOM wrappers and React fibers of 10,000 rows).
2. **State colocation of the clock** removed ~0.6 s of main-thread work *every second*. Without this fix, Lighthouse never
   sees a quiet main thread: the initial version's TBT of 121,450 ms on mobile consists mostly of these background renders.
3. **`React.memo` + `useCallback` + `Set`** turned updates from O(n) into O(changed). Selecting a row renders 1 component instead of
   10,000. Sorting renders only the 16 visible rows.
4. **`useMemo` / `useDeferredValue` / cheaper data processing** keep typing responsive. Filtering and sorting run only when their
   inputs change and never block the input field.
5. **Code splitting** cut the initial JavaScript by 74 %. Its effect is modest on a fast desktop, where both versions reach
   Lighthouse FCP ≈ 0.2 s under simulation, but grows on slow networks and devices, where downloading and parsing 1.2 MB delays the first paint.

**Measurement caveat.** Lighthouse's default *simulated* throttling (Lantern) estimates FCP/LCP from the network dependency graph
and largely ignores the 0.7 s of rendering the initial version performs before its first paint. It therefore reports similar
simulated FCP for both versions. The *observed* values from the same Lighthouse runs (1,799 ms vs 118 ms) and the browser
measurements (1,564 ms vs 92 ms) show the real difference. This is why the report relies on several independent sources.

**Trade-offs.**

- *Code complexity.* The optimized version needs more concepts (memo boundaries, dependency arrays, functional updates, Suspense
  boundaries) and is more fragile. One inline object or forgotten dependency silently disables a memo or creates a stale closure.
  Memoization was therefore applied only where the profiler showed a cost, not everywhere.
- *Memory.* `useMemo` caches previous results, and the search index duplicates ~10,000 strings (≈1–2 MB). This is small compared with what
  virtualization removed (DOM wrappers and fibers of 10,000 rows), so total heap still dropped from 79.8 MB to 4.6 MB. Without virtualization, memoization would increase memory.
- *Virtualization limitations.* Off-screen rows are not in the DOM, so browser find-in-page and screen readers see only visible rows
  (`aria-rowcount` is set to compensate). Rows need a fixed or measured height, and scrolling now runs JavaScript on every frame
  (61 small commits, ~0.5 ms each, instead of one huge DOM).
- *Lazy loading.* The first visit to a lazy route or the first PDF export waits for a network request. Prefetch on hover hides most of
  this, but on a slow connection the Suspense fallback becomes visible. There are also more HTTP requests (3 instead of 1 on start).
- *Deferred values* briefly show stale results (dimmed) while the new list is computed.

## 8. Conclusion

Profiling showed that the slowness of the initial application was not caused by one bug. It came from the combination of an
over-sized DOM, state stored too high in the tree, unstable props that made memoization impossible, unmemoized data processing and a
monolithic bundle. After the fixes, the optimized version renders 16 rows instead of 10,000. It does no background work while idle and
reacts to search, sort and selection within one or two frames (−98 % to −99 % latency). It loads 74 % less JavaScript on start, and its
Lighthouse performance score rose from 60 to 100 on mobile. Virtualization and state colocation gave the largest
gains. Memoization multiplied them, but only in combination with stable references. Code splitting mainly improves loading on slow
networks and devices.

<div class="pagebreak"></div>

## Appendix A – Profiling screenshots

![Application – optimized](../screenshots/app-optimized-search-select.png)
*Figure A1. The application (optimized build) while searching and selecting. Both versions look identical.*

Additional material in the repository: all Lighthouse HTML reports (`results/lighthouse/`), Chrome performance traces of the
sort interaction (`results/traces/*.json.gz`, loadable in DevTools → Performance), React DevTools Profiler screenshots
(`screenshots/manual/`), raw JSON data and the full comparison table `results/RESULTS.md`.
