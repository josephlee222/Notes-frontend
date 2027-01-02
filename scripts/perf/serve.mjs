// Serves a built app like production (gzip, long-lived /assets/ caching, SPA fallback), so two builds
// can be compared side by side:  node scripts/perf/serve.mjs dist 4173
import http from 'http';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const root = path.resolve(process.argv[2] || 'dist');
const port = +process.argv[3] || 4173;
const types = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
http
  .createServer((req, res) => {
    const [, colour] = req.url.match(/^\/manifest-([0-9a-f]{6})\.webmanifest$/) || []; // (made by nginx, as here: see nginx.conf)
    const p = colour ? '/manifest.webmanifest' : decodeURIComponent(req.url.split('?')[0]);
    let f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
    const body = colour ? fs.readFileSync(f, 'utf8').replaceAll('"#f5f5f5"', `"#${colour}"`) : fs.readFileSync(f);
    const h = { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if (/gzip/.test(req.headers['accept-encoding'] || '') && /\.(m?js|css|html|svg|json|webmanifest)$/.test(f)) {
      res.writeHead(200, { ...h, 'Content-Encoding': 'gzip' });
      res.end(zlib.gzipSync(body));
    } else {
      res.writeHead(200, h);
      res.end(body);
    }
  })
  .listen(port, () => console.log(`Serving ${root} on http://localhost:${port}`));
