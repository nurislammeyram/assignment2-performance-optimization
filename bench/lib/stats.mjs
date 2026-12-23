export const median = (values) => {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

/** Collapses an array of per-run metric objects into { metric: { median, min, max, runs } }. */
export function summarize(runs) {
  const keys = Object.keys(runs[0] ?? {});
  const out = {};
  for (const k of keys) {
    const values = runs.map((r) => r[k]);
    if (values.every((x) => typeof x === 'number')) {
      out[k] = { median: median(values), min: Math.min(...values), max: Math.max(...values), runs: values };
    }
  }
  return out;
}

/** Percentage improvement for "lower is better" metrics (positive = better). */
export const improvement = (before, after) => (before === 0 || before == null || after == null ? null : ((before - after) / before) * 100);
