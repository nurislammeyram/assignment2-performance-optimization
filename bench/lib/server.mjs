// Minimal production-like static server: gzip compression, long-term caching for hashed assets,
// SPA fallback to index.html. Both versions are served by exactly the same server for a fair comparison.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json']);

export function startServer(rootDir, port) {
  const root = path.resolve(rootDir);
  const cache = new Map();
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(root, 'index.html'); // SPA fallback
    }
    const ext = path.extname(file);
    const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const key = `${file}|${acceptsGzip && COMPRESSIBLE.has(ext)}`;
    let body = cache.get(key);
    if (!body) {
      body = fs.readFileSync(file);
      if (acceptsGzip && COMPRESSIBLE.has(ext)) body = zlib.gzipSync(body, { level: 9 });
      cache.set(key, body);
    }
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    if (acceptsGzip && COMPRESSIBLE.has(ext)) res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', body.length);
    res.end(body);
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

export async function startAllServers(versions, ports, distDir) {
  const servers = [];
  for (const v of versions) {
    for (const kind of ['prod', 'profile']) {
      const dir = distDir(v, kind);
      if (!fs.existsSync(path.join(dir, 'index.html'))) throw new Error(`Missing build: ${dir}. Run "npm run build-apps" first.`);
      servers.push(await startServer(dir, ports[v][kind]));
    }
  }
  return () => Promise.all(servers.map((s) => new Promise((r) => { s.close(r); s.closeAllConnections(); })));
}
