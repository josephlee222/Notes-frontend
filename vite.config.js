import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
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
        // App code and styles are precached for offline use. Diagram (Mermaid) chunks are large,
        // so they're cached the first time a note with a diagram is opened instead.
        globPatterns: ['**/*.{css,html,svg,png,woff2}', 'assets/index-*.js', 'assets/markdownExtras-*.js', 'assets/Mermaid-*.js', 'assets/workbox-*.js'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        importScripts: ['/push-sw.js'],
        navigateFallbackDenylist: [/^\/uploads\//, /^\/share-target/, /^\/oauth\//],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/') && /\.m?js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'lazy-chunks', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 60 } },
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
