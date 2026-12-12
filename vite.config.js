import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Files the service worker precaches, so the app opens and works offline. Filled in once the bundle is
// written: the start-up code plus everything it can load on demand from the app's own pages and features
// (src/), live editing (yjs) and backups (jszip). Diagrams (Mermaid) and PDF previews stay out: they are
// large and rarely used, so they're cached the first time they're opened instead (see runtimeCaching).
const offlineChunks = new Set();
const OFFLINE_LIBS = /node_modules[\\/](yjs|jszip|workbox-window)[\\/]/;

function offlineChunkList() {
  return {
    name: 'offline-chunk-list',
    apply: 'build',
    generateBundle(_, bundle) {
      offlineChunks.clear();
      const byFile = new Map(Object.values(bundle).filter((c) => c.type === 'chunk').map((c) => [c.fileName, c]));
      const add = (file) => {
        if (offlineChunks.has(file)) return;
        const chunk = byFile.get(file);
        if (!chunk) return;
        offlineChunks.add(file);
        chunk.imports.forEach(add);
        chunk.dynamicImports.forEach((dyn) => {
          const id = byFile.get(dyn)?.facadeModuleId || '';
          if (!id.includes('node_modules') || OFFLINE_LIBS.test(id)) add(dyn);
        });
      };
      for (const chunk of byFile.values()) if (chunk.isEntry) add(chunk.fileName);
      // The editor test page and its code stay out of the offline cache.
      for (const chunk of byFile.values()) if (/EditorLab/.test(chunk.facadeModuleId || '')) offlineChunks.delete(chunk.fileName);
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
    offlineChunkList(),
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
        // App code and styles are precached for offline use (see offlineChunks above). Of the fonts only
        // Roboto's Latin subsets and KaTeX's everyday maths faces are, so an equation looks right offline
        // even if it was never opened online. Other scripts and rarer maths faces (fraktur, script...) are
        // fetched by the browser only when text needs them, and cached then.
        globPatterns: [
          '**/*.{css,html,svg,png,js}',
          'assets/roboto-latin-*.woff2',
          'assets/KaTeX_{Main-Regular,Main-Bold,Math-Italic,AMS-Regular,Size1-Regular,Size2-Regular,Size3-Regular,Size4-Regular}-*.woff2',
        ],
        globIgnores: ['**/node_modules/**', '.vite/**'],
        manifestTransforms: [
          async (entries) => {
            const seen = new Set(); // icons come from both the glob and the web manifest
            const manifest = entries.filter(({ url }) => {
              if (seen.has(url) || (/^assets\/.*\.js$/.test(url) && !offlineChunks.has(url))) return false;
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
