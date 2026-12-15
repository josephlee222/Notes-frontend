// Size budget: what a first visit downloads before the app can start, and what the service worker
// stores for offline use. Run after `npm run build`:  npm run size  (exits 1 when over budget).
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const dist = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || 'dist');
const budget = JSON.parse(fs.readFileSync(new URL('./budget.json', import.meta.url)));
const read = (f) => fs.readFileSync(path.join(dist, f));
const gz = (f) => zlib.gzipSync(read(f), { level: 9 }).length;
const kb = (n) => Math.round(n / 1024);

// Start-up: the entry script, everything index.html preloads for it, and its stylesheets.
const html = read('index.html').toString();
const refs = (re) => [...html.matchAll(re)].map((m) => m[1].replace(/^\//, ''));
const js = [...new Set([...refs(/<script[^>]+src="([^"]+\.js)"/g), ...refs(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)])];
const css = refs(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g);
const startJs = js.reduce((s, f) => s + gz(f), 0);
const startCss = css.reduce((s, f) => s + gz(f), 0);

// Offline: every file in the service worker's precache list (as stored, so not compressed).
const sw = read('sw.js').toString();
const precache = [...new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]))];
const precacheBytes = precache.reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0);

// The note editor (TipTap and the Markdown bridge): its own chunk, fetched when a note opens.
const editorChunk = fs.readdirSync(path.join(dist, 'assets')).filter((f) => /^WysiwygEditor-.*\.js$/.test(f)).map((f) => `assets/${f}`);
const editorJs = editorChunk.reduce((s, f) => s + gz(f), 0);

const rows = [
  ['Start-up JavaScript (gzip)', startJs, budget.startupJsGzipKB, `${js.length} files`],
  ['Start-up CSS (gzip)', startCss, budget.startupCssGzipKB, `${css.length} files`],
  ['Offline precache', precacheBytes, budget.precacheKB, `${precache.length} files`],
  ['Note editor chunk (gzip)', editorJs, budget.editorGzipKB, `${editorChunk.length} file`],
];
// Each module's own code (src/modules/<id>/), from the list the build writes. Budgets are per module in
// budget.json (`modules`); a module without one is reported but not checked.
const moduleChunks = fs.existsSync(path.join(dist, 'module-chunks.json')) ? JSON.parse(read('module-chunks.json')) : {};
for (const [id, files] of Object.entries(moduleChunks).sort()) {
  rows.push([`Module ${id} (gzip)`, files.reduce((s, f) => s + gz(f), 0), budget.modules?.[id], `${files.length} file${files.length === 1 ? '' : 's'}`]);
}

let over = 0;
for (const [label, bytes, limit, note] of rows) {
  const bad = limit != null && kb(bytes) > limit;
  over += bad;
  console.log(`${bad ? '✗' : '✓'} ${label.padEnd(28)} ${String(kb(bytes)).padStart(6)} KB  (${limit == null ? 'no budget' : `budget ${limit} KB`}, ${note})`);
}
if (process.argv.includes('--files')) {
  console.log('\nStart-up files:');
  js.map((f) => [gz(f), f]).sort((a, b) => b[0] - a[0]).forEach(([n, f]) => console.log(`  ${String(kb(n)).padStart(5)} KB  ${f}`));
}
if (over) {
  console.log('\nOver budget. Load the new code on demand (see src/lazyPage.jsx and the offline list in vite.config.js),');
  console.log('or raise the budget in scripts/perf/budget.json if the growth is intended.');
  process.exit(1);
}
