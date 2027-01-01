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
import { buildAlone, pageOf, SHARED, viteConfig } from './build.mjs';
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
const isFile = (file) => !!statSync(file, { throwIfNoEntry: false })?.isFile();
function readManifest() {
  const file = join(root, 'module.json');
  if (!isFile(file)) throw new Error(`There is no ${file}`);
  try {
    const read = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); // (as Windows may begin a file)
    return read && typeof read === 'object' ? read : {};
  } catch (e) {
    throw new Error(`${file}: ${e.message}`, { cause: e });
  }
}
let manifest;
try {
  manifest = readManifest();
} catch (e) {
  stop(e.message);
}
let vite;
try {
  vite = await import('vite');
} catch {
  stop('The preview needs the libraries of this repository: run `npm ci` in its folder once');
}

// As the server says it (app/modules/custom/ext_host.py), for everything under `own`. (A module that makes modules may run what it made.) writing: the page
// while it is being written, which has a script of the preview's own in it. That one is known by what it says, so a script or an onclick of the module's in
// there does as little as in the app.
const rules = (own, origin, writing) =>
  [
    "default-src 'none'",
    `script-src ${own} 'wasm-unsafe-eval'${[manifest.permissions, manifest.optionalPermissions].some((list) => list?.includes('packages')) ? ' blob:' : ''}${[...(writing || '').matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(([, code]) => ` 'sha256-${createHash('sha256').update(code).digest('base64')}'`).join('')}`,
    `style-src ${own} 'unsafe-inline'`,
    `img-src ${own} data: blob: ${origin}/uploads/ ${(manifest.network || []).join(' ')}`,
    `font-src ${own} data:`,
    `media-src ${own} blob:`,
    `connect-src ${own} ${writing ? origin.replace(/^http/, 'ws') : ''} ${(manifest.network || []).join(' ')}`,
    `worker-src ${own} blob:`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

const GALLERY = 'gallery.samples.js'; // what others share in the module, for its gallery: a default export, async () => [{ kind, title, content, … }]
const folder = `/@fs${root.startsWith('/') ? '' : '/'}${root.replaceAll('\\', '/')}/`;
let packed = null; // { base, files }
async function pack() {
  const { files } = await filesOf(root);
  const { errors, warnings } = check(files);
  for (const line of [...errors, ...warnings]) console.warn(`  - ${line}`);
  packed = { base: `/packed/${randomUUID().slice(0, 8)}/`, files };
}
if (options.packed) await pack().catch((e) => stop(e.message));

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
      const { pathname: address, searchParams } = new URL(req.url, 'http://localhost');
      const origin = `http://${req.headers.host}`;
      const send = (type, body, headers = {}) => {
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', ...headers });
        res.end(body);
      };
      try {
        const pathname = decodeURIComponent(address); // (a folder may have spaces in its name)
        if (pathname.split(/[\\/]/).includes('..')) return next();
        if (pathname === '/') return send('text/html', await server.transformIndexHtml('/', own(`${manifest.name} - preview`)));
        if (pathname === '/app' || pathname.startsWith('/app/')) return send('text/html', await server.transformIndexHtml('/app/', own(manifest.name)));
        if (pathname === '/module.json') return send('application/json', JSON.stringify({ manifest: (manifest = readManifest()), base: encodeURI(packed?.base || folder), packed: !!packed, gallery: isFile(join(root, GALLERY)) ? encodeURI(folder + GALLERY) : null }));
        if (pathname === '/uploads/' && req.method === 'POST') {
          const parts = [];
          for await (const part of req) parts.push(part);
          const url = `/uploads/${randomUUID()}.${/\w+$/.exec(req.headers['content-type'])[0].replace('jpeg', 'jpg')}`;
          uploads.set(url, { type: req.headers['content-type'], body: Buffer.concat(parts) });
          return send('application/json', JSON.stringify({ url: origin + url }));
        }
        if (uploads.has(pathname)) return send(uploads.get(pathname).type, uploads.get(pathname).body);
        if (packed && pathname.startsWith(packed.base)) {
          const body = packed.files.get(pathname.slice(packed.base.length));
          return body ? send(TYPES[extname(pathname)] || 'text/plain', body, { 'Content-Security-Policy': rules(origin + packed.base, origin) }) : (res.writeHead(404), res.end());
        }
        if (!packed && pathname.startsWith(folder)) {
          const path = pathname.slice(folder.length);
          const made = /^standalone\/[^/]+\.(?:js|css)$/.test(path) && (await aloneFile(path));
          if (made) return send(TYPES[extname(path)], made);
          // (Not a script that is written in the page, or a page that a script reads with ?raw: those Vite knows.)
          const isPage = path.endsWith('.html') && !searchParams.has('html-proxy') && !searchParams.has('import');
          let html = isPage ? pageOf(root, { path, title: manifest.name }) : null;
          if (html != null) {
            html = await server.transformIndexHtml(address, html);
            return send('text/html', html, { 'Content-Security-Policy': rules(`${origin}/`, origin, html) });
          }
          // (In the package, what is in "public" is beside the pages.)
          const file = join(root, 'public', path);
          if (isFile(file) && !existsSync(join(root, path))) return send(TYPES[extname(file)] || 'text/plain', readFileSync(file));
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
// (Vite also prints what goes wrong in the browser. This is no mistake, only how browsers say that something grew while they measured it.)
const customLogger = vite.createLogger(config.logLevel);
const { error } = customLogger;
customLogger.error = (text, options) => /ResizeObserver loop/.test(text) || error(text, options);
const server = await vite.createServer({
  ...config,
  customLogger,
  root: repo,
  base: '/',
  appType: 'custom',
  // (One for each that is open: two would take things away from each other.)
  cacheDir: join(repo, 'node_modules/.vite-module-preview', createHash('sha1').update(`${root} ${!!packed} ${options.port}`).digest('hex').slice(0, 12)),
  plugins: [pages, standIn, ...config.plugins],
  resolve: { dedupe: SHARED }, // (from `root`: also for what is made ready in advance, which the plugins don't see)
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
server.watcher.add(root);
/** (What goes into the package. Anything else of this repository doesn't change it.) */
const inPackage = (file) => [root + sep, join(here, 'kit') + sep, join(here, 'notes-sdk.js')].some((start) => file.startsWith(start));
// (Vite follows the scripts and styles by itself, but not when one that was asked for in vain is made.)
const isRead = (file, what) => file === join(root, 'module.json') || (file.startsWith(root + sep) && (what === 'add' || file.endsWith('.html'))) || file.startsWith(join(root, 'public') + sep);
let packing = null;
function onFile(what, name) {
  const file = resolve(name);
  alone = null;
  if (!packed) return isRead(file, what) && server.ws.send({ type: 'full-reload' });
  if (!inPackage(file)) return;
  // (Several files are often saved at once.)
  clearTimeout(packing);
  packing = setTimeout(async () => {
    try {
      await pack();
      server.ws.send({ type: 'full-reload' });
    } catch (e) {
      console.error(e.message); // (half a change: the next one may put it right)
      server.ws.send({ type: 'error', err: { message: e.message, stack: '' } });
    }
  }, 150);
}
for (const what of ['add', 'change', 'unlink']) server.watcher.on(what, (name) => onFile(what, name));
