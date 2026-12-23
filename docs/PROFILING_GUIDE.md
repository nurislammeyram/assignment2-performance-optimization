# Manual profiling guide

The automated pipeline in [`bench/`](../bench) produces all numbers in the report. This guide shows how to
observe the same problems interactively with the three tools required by the assignment, and which
screenshots to save in [`screenshots/manual/`](../screenshots/manual).

> Use the **same scenario in both versions** and keep the browser window the same size.
> Close other tabs; disable browser extensions except React Developer Tools.

## 1. React DevTools Profiler

1. Install the *React Developer Tools* browser extension.
2. Start a version from the **production profiling build** (recommended – this is what the report measures, and
   React DevTools fully supports it):
   ```bash
   cd initial && npm run build:profile && npm run preview:profile     # http://localhost:4173
   cd optimized && npm run build:profile && npm run preview:profile
   ```
   (`npm run dev` also works, but the initial version is extremely slow in development mode: development React plus
   StrictMode double rendering make each re-render of the 10,000 rows take more than a second, so the page barely responds.)
3. Open DevTools → **⚛ Profiler** tab → ⚙ settings:
   - *General* → enable **"Highlight updates when components render"**,
   - *Profiler* → enable **"Record why each component rendered while profiling"**.
4. Record the following scenarios (● record → do the action → ■ stop):

| Scenario | What to do | What you should see in `initial/` | In `optimized/` | Screenshot name |
|---|---|---|---|---|
| Idle | record 5 s without touching anything | a commit every second; `App` → `EmployeesPage` → 10,000 × `EmployeeRow` re-render; *"Why did this render? Hook 2 changed"* (the clock state) | only `Clock` renders | `react-profiler-idle-{initial,optimized}.png` |
| Search | type `kim` into the search box | each keystroke = a long commit (hundreds of ms) re-rendering every row | short commits; only `Toolbar` and ≤ 16 visible rows | `react-profiler-search-{…}.png` |
| Select row | tick one checkbox | all 10,000 rows re-render (*"Props changed: onToggle, onOpen"*) | exactly one `EmployeeRow` renders | `react-profiler-select-{…}.png` |

Useful views: the **Flamegraph** (gray = did not render), the **Ranked** chart (slowest components first) and the
commit bar chart at the top right (height/colour = commit duration). With *Highlight updates* enabled, the initial
version flashes the whole table every second.

> If you profile in development mode instead, absolute numbers will be several times larger than in the report
> (extra checks, StrictMode double rendering). The relative picture is the same.

## 2. Chrome DevTools

**Performance panel** – record 3–5 s while sorting by *Salary* or typing in the search box:
- `initial/`: long yellow *Scripting* tasks (red triangles = long tasks > 50 ms) followed by long purple
  *Rendering / Layout* blocks; *Recalculate Style* over ~180,000 elements.
- `optimized/`: short tasks, no long-task warnings.

Ready-made recordings: `results/traces/{initial,optimized}-sort-trace.json.gz` →
Performance panel → ⬆ *Load profile*. Screenshot names: `chrome-performance-sort-{initial,optimized}.png`.

**Other panels**
- *Elements*: count the rows – 10,000 vs ~16 (`$$('[data-testid=employee-row]').length` in the Console).
- *Memory* → *Heap snapshot*: compare total size after load.
- *Network* (with "Disable cache"): `initial` loads one ~1.2 MB `index-*.js`; `optimized` loads ~300 KB at
  start and fetches `AnalyticsPage-*.js`, `EmployeeDetailsModal-*.js`, `jspdf*.js` only when needed.
  Screenshot names: `chrome-network-{initial,optimized}.png`.
- *Rendering* drawer → *Frame Rendering Stats* while scrolling the table.

## 3. Lighthouse

Use the **production build**: `npm run build && npm run preview`, then DevTools → *Lighthouse* →
mode *Navigation*, category *Performance*, device *Desktop* and *Mobile*.
Automated reports produced by the pipeline are in `results/lighthouse/*.html` (open in a browser); their
screenshots are in `screenshots/lighthouse-*.png`.

## 4. Bundle analysis

`npm run build` writes an interactive treemap to `bundle-report/stats.html` in each app folder
(rollup-plugin-visualizer). Screenshots: `screenshots/bundle-treemap-{initial,optimized}.png`.
