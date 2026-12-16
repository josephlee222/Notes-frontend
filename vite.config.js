import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Files the service worker precaches, so the app opens and works offline. Filled in once the bundle is
// written: the start-up code plus everything it can load on demand from the app's own pages and features
// (src/) and backups (jszip), except modules' own files (below). Mermaid's diagram types and PDF previews
// stay out too: they are large and rarely used, so they're cached the first time they're opened instead
// (see runtimeCaching).
const offlineChunks = new Set();
const OFFLINE_LIBS = /node_modules[\\/](jszip|workbox-window)[\\/]/;

// Modules' own files: chunks of src/modules/<id>/ (see moduleChunks) and of the libraries below. They stay
// out of the precache and are cached for people who have the module on (src/modules/warm.js), listed in
// module-chunks.json.
const MODULE_LIBS = {
  math: /node_modules[\\/](katex|rehype-katex|micromark-extension-math|mdast-util-math)[\\/]/,
  live: /node_modules[\\/](yjs|lib0)[\\/]/,
};
// Fonts that come with a module's styles and are worth having offline (KaTeX's everyday faces; rarer
// ones are cached when a formula needs them).
const MODULE_ASSETS = {
  math: /KaTeX_(Main-Regular|Main-Bold|Math-Italic|AMS-Regular|Size[1-4]-Regular)-[\w-]+\.woff2$|katex-[\w-]+\.css$/,
};
const moduleFiles = new Set(); // every file in module-chunks.json, left out of the precache

const moduleOfId = (id) =>
  id.match(/[\\/]src[\\/]modules[\\/]([^\\/]+)[\\/]/)?.[1] || Object.keys(MODULE_LIBS).find((m) => MODULE_LIBS[m].test(id)) || null;

// Pages left out: the editor test page, and Admin, which only admins open and which needs the server
// anyway. App fetches Admin ahead for admins while idle, so it is still cached for them (lazy-chunks).
const NOT_OFFLINE = /EditorLab|pages[\\/]AdminHub/;

/**
 * Sorts the bundle's chunks: `offline` is what the precache holds, `owner` maps a module's own chunks to its
 * id. A module owns a chunk loaded on demand from one of its files (Rolldown moves code shared with others
 * into other chunks), or a shared chunk of only its code and libraries. A chunk that precached code imports
 * directly stays core, so start-up and offline code never waits on a module's download.
 */
function splitBundle(bundle) {
  const chunks = new Map(Object.values(bundle).filter((c) => c.type === 'chunk').map((c) => [c.fileName, c]));
  const owner = new Map();
  for (const c of chunks.values()) {
    if (c.isEntry || c.moduleIds.every((id) => id.endsWith('.css'))) continue; // style-only stubs are dropped
    let id = null;
    if (c.isDynamicEntry && c.facadeModuleId) id = moduleOfId(c.facadeModuleId);
    else {
      const ids = new Set(c.moduleIds.filter((m) => !m.startsWith('\0')).map(moduleOfId));
      if (ids.size === 1) id = [...ids][0];
    }
    if (id) owner.set(c.fileName, id);
  }
  const offline = new Set();
  const add = (file) => {
    const c = chunks.get(file);
    if (!c || offline.has(file)) return;
    offline.add(file);
    owner.delete(file);
    c.imports.forEach(add);
    c.dynamicImports.forEach((dyn) => {
      const id = chunks.get(dyn)?.facadeModuleId || '';
      if ((!id.includes('node_modules') || OFFLINE_LIBS.test(id)) && !NOT_OFFLINE.test(id) && !owner.has(dyn)) add(dyn);
    });
  };
  for (const c of chunks.values()) if (c.isEntry) add(c.fileName);
  // A module's download also holds what its chunks import that isn't precached (icons or helpers it shares
  // with another module, say).
  const byModule = {};
  const styleOnly = (file) => chunks.get(file)?.moduleIds.every((id) => id.endsWith('.css'));
  const take = (id, file) => {
    if (offline.has(file) || styleOnly(file) || (byModule[id] ||= new Set()).has(file)) return;
    byModule[id].add(file);
    chunks.get(file)?.imports.forEach((dep) => take(id, dep));
  };
  for (const [file, id] of owner) take(id, file);
  return { offline, byModule };
}

// Files for the precache (offlineChunks) and module-chunks.json: { id: [files] }, each module's own chunks,
// the CSS they bring and the fonts in MODULE_ASSETS. `npm run size` checks each module against its budget,
// and the app caches the files of the modules a person has on (src/modules/warm.js).
function chunkLists() {
  return {
    name: 'offline-and-module-chunks',
    apply: 'build',
    generateBundle(_, bundle) {
      const { offline, byModule } = splitBundle(bundle);
      offlineChunks.clear();
      offline.forEach((f) => offlineChunks.add(f));
      moduleFiles.clear();
      const out = {};
      for (const [id, files] of Object.entries(byModule)) {
        const list = new Set(files);
        for (const f of files) for (const css of bundle[f]?.viteMetadata?.importedCss || []) list.add(css);
        out[id] = [...list];
      }
      for (const asset of Object.values(bundle)) {
        if (asset.type !== 'asset') continue;
        for (const [id, re] of Object.entries(MODULE_ASSETS)) if (re.test(asset.fileName) && !out[id]?.includes(asset.fileName)) (out[id] ||= []).push(asset.fileName);
      }
      for (const files of Object.values(out)) {
        files.sort();
        files.forEach((f) => moduleFiles.add(f));
      }
      const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
      this.emitFile({ type: 'asset', fileName: 'module-chunks.json', source: `${JSON.stringify(sorted, null, 2)}\n` });
    },
  };
}

export default defineConfig({
  resolve: {
    // Mermaid ships its own copy of KaTeX; share the app's so maths is downloaded once.
    dedupe: ['katex'],
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // React, MUI and the router change only when dependencies are updated, so they get their own
            // long-lived file: an app update then re-downloads just the app's own code.
            {
              name: 'vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-transition-group|@mui[\\/](material|system|utils|styled-engine|private-theming|core-downloads-tracker)|@emotion|@popperjs|stylis|hoist-non-react-statics|clsx|prop-types|react-is|@babel[\\/]runtime)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    chunkLists(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Cloud Notepad',
        short_name: 'Notes',
        description: 'A simple cloud notepad with Markdown, images and offline support.',
        theme_color: '#f5f5f5',
        background_color: '#f5f5f5',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['productivity'],
        shortcuts: [
          { name: 'New note', short_name: 'Note', url: '/new', icons: [{ src: 'shortcut-note.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'New checklist', short_name: 'Checklist', url: '/new?type=checklist', icons: [{ src: 'shortcut-checklist.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Voice note', short_name: 'Voice', url: '/new?type=voice', icons: [{ src: 'shortcut-voice.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Search notes', short_name: 'Search', url: '/?search=1', icons: [{ src: 'shortcut-search.png', sizes: '96x96', type: 'image/png' }] },
        ],
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'files', accept: ['image/*', 'audio/*', 'text/plain', 'text/markdown', '.md', '.txt', 'application/pdf', '.pdf'] }],
          },
        },
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App code and styles are precached for offline use (see offlineChunks above), apart from modules'
        // files, which are cached for the people who have them on. Of the fonts only Roboto's Latin subsets
        // are; KaTeX's everyday faces come with the Maths module. Other scripts and rarer maths faces
        // (fraktur, script...) are fetched by the browser only when text needs them, and cached then.
        globPatterns: ['**/*.{css,html,svg,png,js}', 'assets/roboto-latin-*.woff2'],
        globIgnores: ['**/node_modules/**', '.vite/**'],
        manifestTransforms: [
          async (entries) => {
            const seen = new Set(); // icons come from both the glob and the web manifest
            const manifest = entries.filter(({ url }) => {
              if (seen.has(url) || moduleFiles.has(url) || /^module-chunks\.json$/.test(url) || (/^assets\/.*\.js$/.test(url) && !offlineChunks.has(url))) return false;
              seen.add(url);
              return true;
            });
            return { manifest, warnings: [] };
          },
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        importScripts: ['/push-sw.js'],
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/share-target/, /^\/oauth\//],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/') && /\.m?js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'lazy-chunks', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
          {
            // Styles of lazy chunks and modules (KaTeX's); file names carry a hash, so they never change.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.css'),
            handler: 'CacheFirst',
            options: { cacheName: 'lazy-styles', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
          {
            // Fonts left out of the precache (other scripts, KaTeX); file names carry a hash, so they never change.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/') && /\.(woff2?|ttf)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // Uploaded images and files (PDF previews), so they still show offline once seen.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'note-images',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
