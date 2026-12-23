import type { ProfilerOnRenderCallback } from 'react';

/**
 * Lightweight, production-safe instrumentation used by the automated benchmark (bench/).
 * It is identical in the initial and the optimized version so that measurements are comparable.
 *
 *  - window.__perf.renders  : how many times each component function was executed
 *  - window.__perf.commits  : React <Profiler> commits (only populated in the "profile" build,
 *                             which aliases react-dom/client -> react-dom/profiling)
 */
export interface CommitRecord {
  id: string;
  phase: string;
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
}

interface PerfStore {
  renders: Record<string, number>;
  commits: CommitRecord[];
  marks: Record<string, number>;
}

declare global {
  interface Window {
    __perf: PerfStore;
  }
}

window.__perf = { renders: {}, commits: [], marks: {} };

/** Call at the top of a component body to count how often it renders. */
export function useRenderCount(name: string): void {
  const renders = window.__perf.renders;
  renders[name] = (renders[name] ?? 0) + 1;
}

/** Records a one-off timestamp (ms since navigation start). The first call wins. */
export function markOnce(name: string): void {
  if (window.__perf.marks[name] === undefined) {
    window.__perf.marks[name] = performance.now();
  }
}

export const onRenderCallback: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration, startTime, commitTime) => {
  window.__perf.commits.push({ id, phase, actualDuration, baseDuration, startTime, commitTime });
};
