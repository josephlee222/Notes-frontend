import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Files the service worker precaches, so the app opens and works offline. Filled in once the bundle is
// written: the start-up code plus everything it can load on demand from the app's own pages and features
// (src/), except modules' own files (below). Mermaid's diagram types and PDF previews stay out too: they are
// large and rarely used, so they're cached the first time they're opened instead (see runtimeCaching).
const offlineChunks = new Set();
const OFFLINE_LIBS = /node_modules[\\/]workbox-window[\\/]/;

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

// Pages left out: the editor test page, the page that connects an AI app, public notebooks, Admin and Storage. None of
// them works without the server. (App fetches Storage ahead while idle, and Admin for admins, so they are cached all the same, in
// lazy-chunks, but nobody waits for them when the app is installed.)
// Language files are cached for the people who use them (public/push-sw.js), listed in locales.json.
const LOCALE = /[\\/]src[\\/]i18n[\\/]locales[\\/]([\w-]+)\.json$/;
// The same goes for the files of the fonts to choose from: src/fonts/load.js keeps those of the chosen ones, and an update finds
// its own in fonts.json.
const LOOK_FONT = /node_modules[\\/]@fontsource(?:-variable)?[\\/](?!roboto[\\/]).*[\\/]([\w-]+)\.woff2$/;
const FONT_PACKAGE = /node_modules[\\/](@fontsource(?:-variable)?[\\/][\w-]+)[\\/].*\.woff2$/;
const NOT_OFFLINE = new RegExp(`(EditorLab|pages[\\\\/](AdminHub|OAuthConsent|PublicNotebook|storage[\\\\/]StoragePage)|modules[\\\\/](askedNews|YouAskedFor))\\.jsx?|${LOCALE.source}`);

const VENDOR = /node_modules[\\/](react|react-dom|scheduler|react-router|react-transition-group|@mui[\\/](material|system|utils|styled-engine|private-theming|core-downloads-tracker)|@emotion|@popperjs|stylis|hoist-non-react-statics|clsx|prop-types|react-is|@babel[\\/]runtime)[\\/]/;
// Parts of MUI that the notes list doesn't use, in two files of their own: what the sign-in page needs (a first visit waits
// for it, so nothing more), and the rest, loaded with the first page that needs one of them.
const SIGN_IN_MUI = /[\\/]@mui[\\/]material[\\/](esm[\\/])?(Alert|Tabs?|TabScrollButton|TextField|Select|NativeSelect|(Filled|Outlined)?Input|InputLabel|Form(Control(Label)?|Group|HelperText|Label)|Radio(Group)?)[\\/]/;
const LATER_MUI =
  /[\\/]@mui[\\/]material[\\/](esm[\\/])?(Slider|SwipeableDrawer|(use)?Autocomplete|LinearProgress|Switch|Collapse|ToggleButton(Group)?|Link|Breadcrumbs|Checkbox|ListItem(Avatar|SecondaryAction)?|AvatarGroup|CardActions|DialogContentText|Table\w*|AlertTitle)[\\/]/;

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
      const locales = Object.values(bundle).flatMap((c) => {
        const id = c.type === 'chunk' && c.facadeModuleId?.match(LOCALE)?.[1];
        return id ? [[id, c.fileName]] : [];
      });
      this.emitFile({ type: 'asset', fileName: 'locales.json', source: `${JSON.stringify(Object.fromEntries(locales.sort()), null, 2)}\n` });
      const fonts = Object.values(bundle).flatMap((a) => {
        const name = a.type === 'asset' && a.originalFileNames[0]?.match(LOOK_FONT)?.[1];
        return name ? [[name, a.fileName]] : [];
      });
      this.emitFile({ type: 'asset', fileName: 'fonts.json', source: `${JSON.stringify(Object.fromEntries(fonts.sort()), null, 2)}\n` });
      // Their licence wants to be handed out with them, and Roboto's too. (Nobody fetches this one.)
      const packages = new Set(Object.values(bundle).flatMap((a) => (a.type === 'asset' && a.originalFileNames[0]?.match(FONT_PACKAGE)?.[1]) || []));
      const licences = [...packages].sort().map((name) => `${name}\n\n${readFileSync(new URL(`./node_modules/${name}/LICENSE`, import.meta.url), 'utf8').trim()}\n`);
      this.emitFile({ type: 'asset', fileName: 'font-licences.txt', source: licences.join(`\n\n${'='.repeat(80)}\n\n`) });
      this.emitFile({ type: 'asset', fileName: 'module-chunks.json', source: `${JSON.stringify(sorted, null, 2)}\n` });
    },
  };
}

// The sign-in page is a chunk of its own, known to the browser only once the start-up code runs. Its files are written
// into index.html, whose first script asks for them right away when nobody is signed in.
function signInFiles() {
  return {
    name: 'sign-in-files',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');
        const page = chunks.find((c) => /[\\/]src[\\/]pages[\\/]Login\.jsx$/.test(c.facadeModuleId || ''));
        if (!page || !html.includes('data-sign-in=""')) throw new Error('index.html: no place for the files of the sign-in page, or no such page');
        const files = new Set();
        const add = (file) => {
          if (files.has(file) || html.includes(file)) return; // (what is in the page already comes anyway)
          files.add(file);
          bundle[file].imports.forEach(add);
        };
        add(page.fileName);
        return html.replace('data-sign-in=""', `data-sign-in="${[...files].map((f) => `/${f}`).join(' ')}"`);
      },
    },
  };
}

// The manifest once more for the dark theme: it is all that says how the installed app looks around the page on Android
// (src/manifestTheme.js names the one that the page is to have).
function darkManifest() {
  return {
    name: 'dark-manifest',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const { source } = bundle['manifest.webmanifest'];
        this.emitFile({ type: 'asset', fileName: 'manifest-dark.webmanifest', source: JSON.stringify({ ...JSON.parse(source), theme_color: '#1c1c1c', background_color: '#1c1c1c' }) });
      },
    },
  };
}

// The installed app's own texts, for browsers that read `*_localized` members (Chrome and Edge 148 and later;
// others use the English ones). They follow the browser's language, not the one chosen in the app. The region
// tags are for browsers that match tags as they are written.
const inLanguages = (ja, hans, hant) => ({ ja, 'zh-Hans': hans, 'zh-CN': hans, 'zh-SG': hans, 'zh-Hant': hant, 'zh-TW': hant, 'zh-HK': hant });

export default defineConfig({
  resolve: {
    // Mermaid ships its own copy of KaTeX; share the app's so maths is downloaded once.
    dedupe: ['katex'],
  },
  build: {
    rolldownOptions: {
      output: {
        chunkFileNames: (c) => (LOCALE.test(c.facadeModuleId || '') ? 'assets/locale-[name]-[hash].js' : 'assets/[name]-[hash].js'),
        assetFileNames: (a) => (LOOK_FONT.test(a.originalFileNames[0] || '') ? 'assets/look-[name]-[hash][extname]' : 'assets/[name]-[hash][extname]'),
        codeSplitting: {
          groups: [
            // React, MUI and the router change only when dependencies are updated, so they get their own
            // long-lived file: an app update then re-downloads just the app's own code.
            {
              name: 'vendor',
              test: (id) => VENDOR.test(id) && !LATER_MUI.test(id) && !SIGN_IN_MUI.test(id) && !/[\\/]mermaid[\\/]/.test(id), // (Mermaid has a stylis of its own)
              priority: 20,
            },
            { name: 'vendor-forms', test: SIGN_IN_MUI, priority: 10 },
            { name: 'vendor-more', test: LATER_MUI, priority: 10 },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    chunkLists(),
    signInFiles(),
    darkManifest(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      includeManifestIcons: false, // (see forInstalling below)
      manifest: {
        lang: 'en',
        name: 'Cloud Notepad',
        short_name: 'Notes',
        short_name_localized: inLanguages('ノート', '笔记', '筆記'),
        description: 'A simple cloud notepad with Markdown, images and offline support.',
        description_localized: inLanguages(
          'Markdown、画像、オフラインに対応したシンプルなクラウドノートです。',
          '简洁的云端笔记应用，支持 Markdown、图片和离线使用。',
          '簡潔的雲端筆記應用程式，支援 Markdown、圖片和離線使用。',
        ),
        theme_color: '#f5f5f5',
        background_color: '#f5f5f5',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['productivity'],
        shortcuts: [
          { name: 'New note', short_name: 'Note', name_localized: inLanguages('新しいノート', '新建笔记', '新增筆記'), short_name_localized: inLanguages('ノート', '笔记', '筆記'), url: '/new', icons: [{ src: 'shortcut-note.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'New checklist', short_name: 'Checklist', name_localized: inLanguages('新しいチェックリスト', '新建清单', '新增清單'), short_name_localized: inLanguages('リスト', '清单', '清單'), url: '/new?type=checklist', icons: [{ src: 'shortcut-checklist.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Voice note', short_name: 'Voice', name_localized: inLanguages('音声メモ', '语音笔记', '語音筆記'), short_name_localized: inLanguages('音声', '语音', '語音'), url: '/new?type=voice', icons: [{ src: 'shortcut-voice.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Search notes', short_name: 'Search', name_localized: inLanguages('ノートを検索', '搜索笔记', '搜尋筆記'), short_name_localized: inLanguages('検索', '搜索', '搜尋'), url: '/?search=1', icons: [{ src: 'shortcut-search.png', sizes: '96x96', type: 'image/png' }] },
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
        globIgnores: ['**/node_modules/**', '.vite/**', 'push-sw.js'], // (the browser keeps the worker's own scripts with it)
        manifestTransforms: [
          async (entries) => {
            const forInstalling = /^(pwa-512x512|maskable\S*|shortcut-\w+)\.\w+$/; // icons the browser itself fetches, to install the app
            const seen = new Set(); // some icons come from both the glob and includeAssets
            const manifest = entries.filter(({ url }) => {
              if (seen.has(url) || forInstalling.test(url) || moduleFiles.has(url) || /^module-chunks\.json$/.test(url) || (/^assets\/.*\.js$/.test(url) && !offlineChunks.has(url))) return false;
              seen.add(url);
              return true;
            });
            return { manifest, warnings: [] };
          },
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // With its content in the address: browsers and Cloudflare keep the file for weeks, and an update would
        // install with the old one.
        importScripts: [`/push-sw.js?${createHash('sha256').update(readFileSync(new URL('./public/push-sw.js', import.meta.url))).digest('hex').slice(0, 8)}`],
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/share-target/, /^\/oauth\//, /^\/font-licences\.txt$/],
        runtimeCaching: [
          {
            // The app's texts in the languages used on this device, without an end date: an app that was closed for
            // months still opens in its language offline. push-sw.js adds the new file during an app update.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/locale-'),
            handler: 'CacheFirst',
            options: { cacheName: 'languages', expiration: { maxEntries: 4 }, matchOptions: { ignoreSearch: true } }, // src/i18n/index.js may add a ?
          },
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
            // The font chosen for the app or for notes, without an end date either. src/fonts/load.js fills and tidies this
            // cache, and push-sw.js adds the new files during an app update.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/look-'),
            handler: 'CacheFirst',
            options: { cacheName: 'look-fonts' },
          },
          {
            // Fonts left out of the precache (other scripts, KaTeX); file names carry a hash, so they never change.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/') && /\.(woff2?|ttf)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // Uploaded pictures, so they still show offline once seen. Asked for in a way that lets the app read them
            // too: an export takes them from here when there is no connection.
            urlPattern: ({ url, request }) => request.destination === 'image' && /^\/uploads\/[\w-]{36}\.\w+$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'note-images',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [200] },
              fetchOptions: { mode: 'cors', credentials: 'omit' },
            },
          },
          {
            // The same for files (PDF previews). An export fetches all files with ?download, which aren't kept: they
            // would push out the ones that were seen.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/') && !url.searchParams.has('download'),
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
