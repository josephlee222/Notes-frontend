// Joins the scripts and styles of a module's pages into a few small files, for modules that use JSX or a library (the kit,
// React, MUI): browsers can't read JSX, and "@mui/material" isn't an address. pack.mjs packs what comes out of it, and
// preview.mjs shows the same module while it is being written. It needs this repository's own libraries (`npm ci`).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TextEncoder } from 'node:util';
import { gzipSync } from 'node:zlib';
import { outlineFrom } from './kit/shapes.js';

const sdk = dirname(fileURLToPath(import.meta.url));

/** What a module may import by name, besides what is installed in this repository. */
const ALIASES = {
  'notes-sdk': join(sdk, 'notes-sdk.js'),
  'notes-kit': join(sdk, 'kit/index.js'),
  'notes-kit/react': join(sdk, 'kit/react/index.js'),
  'notes-kit/kit.css': join(sdk, 'kit/kit.css'),
  'notes-kit/slide': join(sdk, 'kit/slide.js'),
  'notes-kit/testing': join(sdk, 'kit/testing.js'),
};

// The licences of the libraries that went in have to come along with them.
const LICENSES = 'licenses.txt';
// Fonts from npm name a .woff or .ttf after the .woff2, for browsers from before 2018. It can't be in a package, and nobody would fetch it.
const OLD_FONT = /,\s*url\([^)]*\.(?:woff|ttf)["']?\)\s*format\(["']?(?:woff|truetype)["']?\)/g;
// What may be written into the code that names it when it is small, as data:. The app's rules let a page show such an address, but not fetch it or start a worker from it.
const IN_PLACE = /\.(?:png|jpe?g|gif|webp|svg|ico|woff2)$/i;
/** There is one of each in a page, and it is this repository's: npm also puts a React, maybe another version, beside a library that works with React. */
export const SHARED = ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'];

// (Not "./a.js", "/a.js", "C:/a.js" or "https://…".)
const bare = (source) => /^[@\w][^:]*$/.test(source);
// Comments, texts and patterns: what is in them isn't code, also when it reads like an import.
const NOT_CODE = /\/\*[\s\S]*?\*\/|\/\/.*|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`|\/(?<=(?:^|[=(,:[!&|?{};>]|\breturn)\s*\/)(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//g;
// (With a number for each text, see importsOf.)
const IMPORT = /(?<![.\w$])(?:(?:import|export)\b\s*(?:[\w$*\s,]*(?:\{[^{}]*\})?[\w$*\s,]*\bfrom\s*)?|import\(\s*)"(\d+)"/g;

/** What a script imports: ['./a.js', 'react']. */
function importsOf(code) {
  const texts = [];
  const bones = code.replace(NOT_CODE, (all) => (/^["'`]/.test(all) ? `"${texts.push(all.slice(1, -1)) - 1}"` : ' '));
  return [...bones.matchAll(IMPORT)].map(([, n]) => texts[n]);
}

/** Whether these files have to be built: there is JSX in them, or something is imported by name. `files`: Map of path -> bytes. */
export function needsBuild(files) {
  for (const [path, body] of files) {
    if (/\.jsx$/.test(path)) return true;
    if (!/\.m?js$/.test(path)) continue;
    if (importsOf(new TextDecoder().decode(body)).some(bare)) return true;
  }
  return false;
}

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The pages that module.json names: [{ path, title }]. */
export function pagesOf(manifest) {
  const pages = new Map();
  const add = (path, title) => typeof path === 'string' && !pages.has(path) && pages.set(path, title);
  const entry = manifest.entry ?? 'index.html';
  for (const slot of Array.isArray(manifest.slots) ? manifest.slots : []) add(slot?.entry ?? entry, slot?.title || manifest.name);
  add(entry, manifest.name);
  return [...pages].map(([path, title]) => ({ path, title }));
}

/**
 * The HTML of a page, or null when there is none. A page needs no file of its own where there is a script of the same name:
 * panel.html stands for panel.jsx (or .js) in an empty page with <div id="root">.
 */
export function pageOf(root, { path, title }) {
  const file = join(root, path);
  if (existsSync(file)) return readFileSync(file, 'utf8');
  const script = ['.jsx', '.js'].map((end) => path.replace(/\.html$/, end)).find((p) => existsSync(join(root, p)));
  if (!script) return null;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(title)}</title>
    <script type="module" src="./${posix.basename(script)}"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`;
}

const ICONS = join(sdk, '../node_modules/@mui/icons-material');
const ICON = /^notes-kit\/icons\/(\w+)$/;
/** One of Material's icons as an outline, for pages without React: import Add from 'notes-kit/icons/Add' gives the `d` of its path. */
function outlineOf(name) {
  const file = join(ICONS, `${name}.js`);
  if (!existsSync(file)) throw new Error(`There is no icon ${name}${nearIcons(`notes-kit/icons/${name}`)}`);
  // (Read and not run: that would take React along.)
  return outlineFrom([...readFileSync(file, 'utf8').matchAll(/\("(path|circle|ellipse)", \{([^}]*)\}/g)].map(([, type, props]) => ({ type, props: Object.fromEntries([...props.matchAll(/(\w+): "([^"]*)"/g)].map(([, k, v]) => [k, v])) })));
}

/** What the kit is called in modules. vitest.config.js has this too, for their tests. */
export const kitPlugin = () => ({
  name: 'notes-kit',
  enforce: 'pre',
  resolveId: (source) => ALIASES[source] || (ICON.test(source) ? `\0${source}` : null),
  load: (id) => (id[0] === '\0' && ICON.test(id.slice(1)) ? `export default ${JSON.stringify(outlineOf(ICON.exec(id.slice(1))[1]))};` : null),
});

/** What Vite needs to know about modules: where the kit and the libraries are, and pages without a file. */
function modulePlugin(root, pages) {
  const html = new Map(pages.map((p) => [join(root, p.path), p]));
  return {
    name: 'notes-module',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (html.has(source)) return source;
      // The packed module has the SDK beside its pages, so that is how plain modules import it. (Also when there is a copy in the folder: a second one would
      // not be connected.)
      if (/^\.{1,2}\/(?:.*\/)?notes-sdk\.js$/.test(source)) return ALIASES['notes-sdk'];
      if (!bare(source) || !importer) return null;
      // (From the module's own folder first, which may be anywhere and have libraries of its own.)
      const from = SHARED.some((name) => `${source}/`.startsWith(`${name}/`)) ? [join(sdk, 'build.mjs')] : [importer, join(sdk, 'build.mjs')];
      let found = null;
      for (const at of from) found ||= await this.resolve(source, at, { skipSelf: true });
      return found || this.error(`${relative(root, importer.split('?')[0])} imports "${source}", which isn't there${nearIcons(source)}`);
    },
    load(id) {
      const page = html.get(id);
      return page ? pageOf(root, page) : null;
    },
    // (The page names its parts to have them fetched early. Joined, there are other parts, and Vite names those.)
    transformIndexHtml: { order: 'pre', handler: (text) => text.replace(/[ \t]*<link\b[^>]*\brel=["']?modulepreload\b[^>]*>\n?/gi, '') },
  };
}

/** For a misspelled icon: those that begin like it. */
function nearIcons(source) {
  const [, name] = /^(?:@mui\/icons-material|notes-kit\/icons)\/(\w+)$/.exec(source) || [];
  const all = name ? readdirSync(ICONS).flatMap((file) => /^(\w+)\.js$/.exec(file)?.[1] || []) : [];
  let near = [];
  for (let n = name?.length; n > 2 && !near.length; n--) near = all.filter((icon) => icon.toLowerCase().startsWith(name.slice(0, n).toLowerCase()) && !/Rounded$|Sharp$|TwoTone$/.test(icon));
  return near.length ? `. Like it are ${near.slice(0, 8).join(', ')}` : name ? '. Their names are at mui.com/material-ui/material-icons' : '. Libraries of your own are installed with npm in the folder of the module';
}

/** The part of the settings that building and the preview share. */
export async function viteConfig(root, manifest) {
  const pages = pagesOf(manifest).filter((p) => pageOf(root, p) != null);
  const { default: react } = await import('@vitejs/plugin-react');
  return {
    pages,
    config: {
      configFile: false,
      root,
      base: './',
      publicDir: false,
      logLevel: 'warn',
      plugins: [kitPlugin(), modulePlugin(root, pages), react()],
    },
  };
}

/**
 * The scripts in a folder "standalone", each joined into one file with all that it needs and its exports kept: Map of path -> bytes. They are for what isn't a
 * page of the module: standalone/a.js stays at ./standalone/a.js in the package, with its styles in a.css beside it, for a frame that the page makes or a worker.
 */
export async function buildAlone(root, manifest) {
  const folder = join(root, 'standalone');
  const files = new Map();
  if (!existsSync(folder)) return files;
  const vite = await import('vite');
  const { config } = await viteConfig(root, manifest);
  const text = new TextEncoder();
  const scripts = readdirSync(folder).filter((name) => /\.jsx?$/.test(name) && !/\.test\.jsx?$/.test(name));
  const made = scripts.map((name) =>
    vite.build({
      ...config,
      mode: 'production',
      build: {
        write: false,
        modulePreload: { polyfill: false },
        reportCompressedSize: false,
        chunkSizeWarningLimit: 2000,
        rolldownOptions: {
          input: join(folder, name),
          preserveEntrySignatures: 'strict',
          output: { codeSplitting: false, entryFileNames: 'standalone/[name].js', assetFileNames: 'standalone/[name][extname]' },
          onLog: (level, log, go) => log.code !== 'MODULE_LEVEL_DIRECTIVE' && go(level, log),
        },
      },
    }),
  );
  for (const { output } of await Promise.all(made)) for (const file of output) files.set(file.fileName, text.encode(file.code ?? file.source));
  return files;
}

/** The licences of these fonts, as lie beside them or in the folder of their package. */
function fontLicences(files, root) {
  const all = new Map(); // licence -> the fonts that have it
  for (const file of files) {
    for (let at = dirname(file); ; at = dirname(at)) {
      const name = readdirSync(at).find((n) => /^(?:licen[cs]e|copying|ofl)(?:\.(?:txt|md))?$/i.test(n));
      if (name) all.set(join(at, name), [...(all.get(join(at, name)) || []), relative(root, file).split(sep).join('/').replace(/^.*node_modules\//, '')]);
      if (name || at === root || existsSync(join(at, 'package.json')) || at === dirname(at)) break;
    }
  }
  return [...all].map(([licence, fonts]) => `## ${fonts.join(', ')}\n\n${readFileSync(licence, 'utf8').trim()}\n`);
}

/** Where a picture or a font goes: by its folder, as of two with one name (a/p.png, b/p.png) sometimes this one and sometimes that one would be the first. */
const placeOf = (from) => posix.join('assets', posix.dirname(from.replace(/^.*node_modules\//, '').replace(/^(?:\.\.\/|\w:\/)+/, '')), '[name][extname]');

/** How much a page fetches before it can be used, as it goes over the line: { path, files, size }. (What it imports later, such as the texts of a language, isn't in it.) */
function loadOf(page, output, root) {
  const byName = new Map(output.map((file) => [file.fileName, file]));
  const all = new Set([page.path]);
  (function take(chunk) {
    if (!chunk || all.has(chunk.fileName)) return;
    all.add(chunk.fileName);
    for (const css of chunk.viteMetadata?.importedCss || []) all.add(css);
    for (const name of chunk.imports) take(byName.get(name));
  })(output.find((file) => file.type === 'chunk' && file.facadeModuleId === join(root, page.path)));
  const sizeOf = ({ code, source } = {}) => gzipSync(code ?? source ?? '').length;
  return { path: page.path, files: all.size, size: [...all].reduce((n, name) => n + sizeOf(byName.get(name)), 0) };
}

/**
 * The module as browsers can run it: { files: Map of path -> bytes, pages: what each page fetches }. What the pages use is found by itself; of `given` (what is in the
 * folder, path -> bytes) module.json, the icon and the files in a folder "public" are taken along as they are ("public/a.txt" becomes "a.txt"). Scripts in
 * "standalone" are made by themselves (see above).
 */
export async function build(root, manifest, given) {
  let vite;
  try {
    vite = await import('vite');
  } catch {
    throw new Error('This module uses JSX or a library, so the libraries have to be installed once: run `npm ci` in the folder of this repository');
  }
  const { pages, config } = await viteConfig(root, manifest);
  if (!pages.length) throw new Error(`There is no page: ${pagesOf(manifest)[0].path} or a script with the same name`);
  const made = vite.build({
    ...config,
    mode: 'production',
    build: {
      write: false,
      modulePreload: { polyfill: false },
      assetsInlineLimit: (file, content) => IN_PLACE.test(file) && content.length < 2048,
      chunkSizeWarningLimit: 2000,
      reportCompressedSize: false,
      license: { fileName: LICENSES },
      rolldownOptions: {
        input: pages.map((p) => join(root, p.path)),
        // (No part of a hash in the names: each package has an address of its own anyway.)
        // What several pages use is called shared.js and shared.css, not after one of the many files in it.
        output: {
          entryFileNames: 'js/[name].js',
          chunkFileNames: ({ isDynamicEntry }) => (isDynamicEntry ? 'js/[name].js' : 'js/shared.js'),
          assetFileNames: ({ names: [name], originalFileNames: [from] }) => (name?.endsWith('.css') ? `assets/${from ? '[name]' : 'shared'}.css` : placeOf(from || '')),
        },
        onLog: (level, log, go) => log.code !== 'MODULE_LEVEL_DIRECTIVE' && go(level, log),
      },
    },
  });
  const { output } = await made.catch((e) => {
    // (What is wrong in the module, without where in the tools that was found.)
    throw new Error(e.message.replace(/^\s+at .*$\n?/gm, '').replace(/JSX syntax is disabled.*/, 'A file with JSX in it needs a name that ends in .jsx').trim(), { cause: e });
  });
  const files = new Map();
  const text = new TextEncoder();
  const styles = [];
  const fonts = output.filter((file) => /\.(?:woff2|ttf|otf)$/.test(file.fileName) && file.originalFileNames?.[0]).map((file) => resolve(root, file.originalFileNames[0]));
  for (const file of output) {
    let body = file.code ?? file.source;
    if (file.fileName === LICENSES) body = [/^## /m.test(body) && body, ...fontLicences(fonts, root)].filter(Boolean).join('\n');
    if (!body) continue;
    if (file.fileName.endsWith('.css')) styles.push((body = String(body).replace(OLD_FONT, '')));
    files.set(file.fileName, typeof body === 'string' ? text.encode(body) : body);
  }
  for (const path of files.keys()) if (/\.(?:woff|ttf)$/.test(path) && !styles.join('').replaceAll('.woff2', '').includes(posix.basename(path))) files.delete(path);
  for (const [path, body] of await buildAlone(root, manifest)) files.set(path, body);
  for (const [path, body] of given) {
    const name = path.startsWith('public/') ? path.slice('public/'.length) : path === 'module.json' || path === manifest.icon ? path : null;
    if (name && path !== name && files.has(name)) throw new Error(`${path} would take the place of ${name} in the package: give it another name`);
    if (name) files.set(name, body);
  }
  return { files, pages: pages.map((page) => loadOf(page, output, root)) };
}
