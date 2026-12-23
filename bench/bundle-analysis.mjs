// Task 3.3 – analyses the generated production bundles of both versions.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { RESULTS_DIR, VERSIONS, distDir, isMain } from './lib/config.mjs';

function sizes(file) {
  const buf = fs.readFileSync(file);
  return {
    raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
    brotli: zlib.brotliCompressSync(buf).length,
  };
}

function analyze(version) {
  const dir = distDir(version, 'prod');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const initialFiles = new Set(
    [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]),
  );
  const assets = fs
    .readdirSync(path.join(dir, 'assets'))
    .filter((f) => /\.(js|css)$/.test(f))
    .map((f) => {
      const rel = `assets/${f}`;
      return { file: rel, type: path.extname(f).slice(1), initial: initialFiles.has(rel), ...sizes(path.join(dir, rel)) };
    })
    .sort((a, b) => b.raw - a.raw);

  const sum = (list, key) => list.reduce((s, a) => s + a[key], 0);
  const js = assets.filter((a) => a.type === 'js');
  const initialJs = js.filter((a) => a.initial);
  const lazyJs = js.filter((a) => !a.initial);
  return {
    version,
    assets,
    totals: {
      jsFiles: js.length,
      initialJsFiles: initialJs.length,
      lazyJsFiles: lazyJs.length,
      initialJsRaw: sum(initialJs, 'raw'),
      initialJsGzip: sum(initialJs, 'gzip'),
      initialJsBrotli: sum(initialJs, 'brotli'),
      totalJsRaw: sum(js, 'raw'),
      totalJsGzip: sum(js, 'gzip'),
      lazyJsRaw: sum(lazyJs, 'raw'),
      lazyJsGzip: sum(lazyJs, 'gzip'),
      cssRaw: sum(assets.filter((a) => a.type === 'css'), 'raw'),
    },
  };
}

export function runBundleAnalysis() {
  const result = Object.fromEntries(VERSIONS.map((v) => [v, analyze(v)]));
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'bundles.json'), JSON.stringify(result, null, 2));
  for (const v of VERSIONS) {
    const t = result[v].totals;
    console.log(
      `[bundle] ${v.padEnd(9)} initial JS ${(t.initialJsRaw / 1024).toFixed(1)} KB (gzip ${(t.initialJsGzip / 1024).toFixed(1)} KB) in ${t.initialJsFiles} file(s); ` +
        `total JS ${(t.totalJsRaw / 1024).toFixed(1)} KB in ${t.jsFiles} file(s)`,
    );
  }
  return result;
}

if (isMain(import.meta.url)) runBundleAnalysis();
