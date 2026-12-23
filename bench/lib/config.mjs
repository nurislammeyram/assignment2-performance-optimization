import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BENCH_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const ROOT = path.dirname(BENCH_DIR);
export const RESULTS_DIR = path.join(ROOT, 'results');
export const SCREENSHOTS_DIR = path.join(ROOT, 'screenshots');

export const CHROME_PATH =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const VERSIONS = /** @type {const} */ (['initial', 'optimized']);

export const PORTS = {
  initial: { prod: 5101, profile: 5201 },
  optimized: { prod: 5102, profile: 5202 },
};

export const distDir = (version, kind) => path.join(ROOT, version, kind === 'profile' ? 'dist-profile' : 'dist');
export const urlFor = (version, kind, route = '/') => `http://localhost:${PORTS[version][kind]}${route}`;

export const RUNS = Number(process.env.RUNS || 5);
export const LIGHTHOUSE_RUNS = Number(process.env.LH_RUNS || 3);

import { pathToFileURL } from 'node:url';
/** true when the given module is the script started with `node <file>` (works with spaces in paths). */
export const isMain = (metaUrl) => metaUrl === pathToFileURL(process.argv[1]).href;
