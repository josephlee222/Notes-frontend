#!/usr/bin/env node
// Try a module while you write it, without installing it anywhere:
//   node module-sdk/preview.mjs my-module            -> http://localhost:5199, which follows every change you save
//   node module-sdk/preview.mjs my-module --packed   the same with the package as people get it, and under the same rules
//   --port 5200, --open                               another port; open the browser
// The app around it is the real one (its bar, panels, blocks and look), with made-up notes that stay in this browser.
import { Buffer } from 'node:buffer';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildAlone, pageOf, viteConfig } from './build.mjs';
import { filesOf } from './files.mjs';
import { STANDS_IN } from './preview/stand-in.js';
import { check } from './rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain' };

function stop(...lines) {
  console.error(lines.join('\n'));
  process.exit(1);
}
const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { packed: { type: 'boolean' }, port: { type: 'string', default: '5199' }, open: { type: 'boolean' } } });
if (!positionals[0]) stop('Usage: node module-sdk/preview.mjs <module folder> [--packed] [--port 5199] [--open]');
const root = resolve(positionals[0]);
if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) stop(`There is no folder ${root}`);
const readManifest = () => JSON.parse(readFileSync(join(root, 'module.json'), 'utf8'));
let manifest;
try {
  manifest = readManifest();
} catch (e) {
  stop(`${join(root, 'module.json')}: ${e.message}`);
}
let vite;
try {
  vite = await import('vite');
} catch {
  stop('The preview needs the libraries of this repository: run `npm ci` in its folder once');
}

// As the server says it (app/modules/custom/ext_host.py), for everything under `own`. (A module that makes modules may run what it made.)
const rules = (own, origin, writing) =>
  [
    "default-src 'none'",
    `script-src ${own} 'wasm-unsafe-eval'${manifest.permissions?.includes('packages') ? ' blob:' : ''}${writing ? " 'unsafe-inline'" : ''}`,
    `style-src ${own} 'unsafe-inline'`,
    `img-src ${own} data: blob: ${origin}/uploads/ ${(manifest.network || []).join(' ')}`,
    `font-src ${own} data:`,
    `media-src ${own} blob:`,
    `connect-src ${own} ${writing ? origin.replace(/^http/, 'ws') : ''} ${(manifest.network || []).join(' ')}`,
    `worker-src ${own} blob:`,
  ].join('; ');

const folder = `/@fs${root.startsWith('/') ? '' : '/'}${root.replaceAll('\\', '/')}/`;
let packed = null; // { base, files }
async function pack() {
  const { files } = await filesOf(root);
  const { errors, warnings } = check(files);
  for (const line of [...errors, ...warnings]) console.warn(`  - ${line}`);
  packed = { base: `/packed/${randomUUID().slice(0, 8)}/`, files };
}
if (options.packed) await pack();

// The scripts in "standalone" are made as in the package, when they are asked for and something has changed since.
let alone = null;
const aloneFile = async (path) => (await (alone ||= buildAlone(root, manifest))).get(path);

const uploads = new Map();
const own = (title) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/module-sdk/preview/start.js"></script>
  </body>
</html>`;

/** The preview's own addresses. */
const pages = {
  name: 'module-preview',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const { pathname } = new URL(req.url, 'http://localhost');
      const origin = `http://${req.headers.host}`;
      const send = (type, body, headers = {}) => {
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', ...headers });
        res.end(body);
      };
      try {
        if (pathname === '/') return send('text/html', await server.transformIndexHtml('/', own(`${manifest.name} - preview`)));
        if (pathname === '/app' || pathname.startsWith('/app/')) return send('text/html', await server.transformIndexHtml('/app/', own(manifest.name)));
        if (pathname === '/module.json') return send('application/json', JSON.stringify({ manifest: readManifest(), base: packed?.base || folder, packed: !!packed }));
        if (pathname === '/uploads/' && req.method === 'POST') {
          const parts = [];
          for await (const part of req) parts.push(part);
          const url = `/uploads/${randomUUID()}.${/\w+$/.exec(req.headers['content-type'])[0].replace('jpeg', 'jpg')}`;
          uploads.set(url, { type: req.headers['content-type'], body: Buffer.concat(parts) });
          return send('application/json', JSON.stringify({ url: origin + url }));
        }
        if (uploads.has(pathname)) return send(uploads.get(pathname).type, uploads.get(pathname).body);
        if (packed && pathname.startsWith(packed.base)) {
          const body = packed.files.get(decodeURIComponent(pathname.slice(packed.base.length)));
          return body ? send(TYPES[extname(pathname)] || 'text/plain', body, { 'Content-Security-Policy': rules(origin + packed.base, origin) }) : (res.writeHead(404), res.end());
        }
        if (!packed && /^standalone\/[^/]+\.(?:js|css)$/.test(pathname.slice(folder.length)) && pathname.startsWith(folder)) {
          const body = await aloneFile(pathname.slice(folder.length));
          if (body) return send(TYPES[extname(pathname)], body);
        }
        if (!packed && pathname.startsWith(folder) && pathname.endsWith('.html')) {
          const html = pageOf(root, { path: decodeURIComponent(pathname.slice(folder.length)), title: manifest.name });
          if (html != null) return send('text/html', await server.transformIndexHtml(pathname, html), { 'Content-Security-Policy': rules(`${origin}/`, origin, true) });
        }
      } catch (e) {
        server.ssrFixStacktrace?.(e);
        return next(e);
      }
      return next();
    });
  },
};

const standIn = {
  name: 'module-preview-stand-in',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!importer || !source.startsWith('.')) return null;
    const file = join(dirname(importer.split('?')[0]), source).replaceAll('\\', '/').replace(/\.jsx?$/, '');
    const name = Object.keys(STANDS_IN).find((n) => file === `${repo.replaceAll('\\', '/')}/${n}`);
    return name ? join(here, 'preview', STANDS_IN[name]) : null;
  },
};

const { config } = await viteConfig(root, manifest);
const server = await vite.createServer({
  ...config,
  root: repo,
  base: '/',
  appType: 'custom',
  // (One for each that is open: two would take things away from each other.)
  cacheDir: join(repo, 'node_modules/.vite-module-preview', createHash('sha1').update(`${root} ${!!packed} ${options.port}`).digest('hex').slice(0, 12)),
  plugins: [pages, standIn, ...config.plugins],
  optimizeDeps: {
    entries: [join(here, 'preview/{start.js,App.jsx,Shell.jsx}'), ...(packed ? [] : [join(root, '**/*.{js,jsx}')])].map((p) => p.replaceAll('\\', '/')),
    include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-dev-runtime', 'react/jsx-runtime', '@mui/material', '@mui/material/styles', '@mui/material/Fade', '@mui/material/SvgIcon', '@emotion/react', '@emotion/styled', 'react-router-dom'],
  },
  server: {
    port: Number(options.port),
    open: options.open,
    // (The module's page has no origin of its own, as in the app.)
    cors: { origin: 'null' },
    fs: { allow: [repo, root] },
    watch: { ignored: ['**/dist/**', '**/.git/**'] },
  },
});
await server.listen();
const [url] = server.resolvedUrls.local;
console.log(`${manifest.name}: ${url}${packed ? '   (packed)' : ''}`);
if (!packed) for (const file of ['module.json']) server.watcher.add(join(root, file));
/** (What goes into the package. Anything else of this repository doesn't change it.) */
const inPackage = (file) => [root + sep, join(here, 'kit') + sep, join(here, 'notes-sdk.js')].some((start) => file.startsWith(start));
let packing = null;
server.watcher.on('change', (name) => {
  const file = resolve(name);
  alone = null;
  if (!packed) return file === join(root, 'module.json') && server.ws.send({ type: 'full-reload' });
  if (!inPackage(file)) return;
  // (Several files are often saved at once.)
  clearTimeout(packing);
  packing = setTimeout(async () => {
    try {
      await pack();
      server.ws.send({ type: 'full-reload' });
    } catch (e) {
      console.error(e.message); // (half a change: the next one may put it right)
    }
  }, 150);
});
if (packed) server.watcher.add(root);
if (!existsSync(join(root, 'module.json'))) stop('module.json is gone');
