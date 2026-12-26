# Performance checks

Scripts that measure the web app and guard its size. Results and the reasoning behind each number are in
the "Frontend: Operations" docs note.

## Size budget (no browser needed)

```sh
npm run build
npm run size              # add -- --files to list the start-up files by size
```

Fails when the start-up download, the offline precache (core only: module files are cached per person
by `src/modules/warm.js`) or a module's own code (`modules` in
`budget.json`, from the `module-chunks.json` the build writes; see `src/modules/README.md`) grows past
`budget.json`. When it fails, load
the new code on demand (`src/lazyPage.jsx` for pages, a dynamic `import()` for libraries) or, if the
growth is intended, raise the budget in the same change.

## Timings and smoke checks (Playwright)

These need Playwright, which is not a dependency of the app (`npm i --no-save playwright`, then
`npx playwright install chromium firefox webkit`),
and a **local** backend (never production):

```sh
# backend: DATA_DIR=/tmp/notes-perf CORS_ORIGINS=http://localhost:4173 flask run --port 5000
node scripts/perf/seed.mjs                                    # two accounts, ~300 notes, a shared note
VITE_API_BASE_URL=http://localhost:5000 npx vite build --outDir /tmp/app-new --emptyOutDir
node scripts/perf/serve.mjs /tmp/app-new 4173 &

node scripts/perf/smoke.mjs chromium      # also firefox, webkit
node scripts/perf/startup.mjs chromium phone 3
node scripts/perf/interact.mjs webkit desktop
```

To compare two versions, build each into its own folder and serve one at a time on port 4173 (the
backend only allows that origin). `vite preview` can't run twice from one checkout, which is why
`serve.mjs` exists.

| Script | Measures |
| --- | --- |
| `startup.mjs <engine> <phone\|desktop> [runs]` | Sign-in screen on a first visit, and a signed-in reload of the list: first paint, first card, blocking time, bytes |
| `interact.mjs <engine> <profile>` | No-op sync, search typing, scrolling, typing in a long note, memory after opening 15 notes |
| `smoke.mjs <engine>` | Functional checks across the list, sync, tabs, live editing and offline use |
| `size.mjs [dist]` | Start-up, precache and note editor chunk size against `budget.json` |

Notes: Chromium phone runs add 4x CPU and slow 4G throttling; other engines run unthrottled, so compare
an engine only with itself. Headless WebKit runs without the service worker (it hangs after sign-in
otherwise), so offline checks run in Chromium and Firefox. Numbers under 4x throttling in headless
Chromium are noisy; run three or more times.

## WYSIWYG editor (phase 1)

- `editor-lab.mjs [engines] [profiles]`: drives the editor test page (`/lab/editor`) in Chromium, Firefox and
  WebKit, phone and desktop: the sample opens unchanged, typing, lists, bold and ticking a task give the
  expected Markdown, undo returns the exact original text, typing in a 47 KB note, and every note on the
  device reads back. `SHOTS=dir` saves screenshots.
- `editor-compare.mjs`: keystroke time (key press to next frame, Chromium phone, 4x slower CPU) on the
  same 47 KB note in the current editor and in the WYSIWYG editor.
- The Markdown converter's own tests run with `npm test` (`src/editor/markdown/*.test.js`).

## Rich text editor (the default since phase 3)

Rich text is the default editor. `smoke.mjs`, `interact.mjs` and the Markdown run of `editor-compare.mjs`
choose the Markdown editor first (`MARKDOWN_EDITOR` in `lib.mjs`), so they keep measuring it.


- `keyboard.mjs [engine] [ios]`: phone note page with a faked on-screen keyboard (page resized as on
  Android, or only `visualViewport` shrunk as on iOS): the toolbar sits above it and the caret above the toolbar.
- `editor-rich.mjs [engines] [profiles]`: the rich text editor on the real note page, in Chromium, Firefox and WebKit, phone and desktop: a note opens without changing, typing in
  a heading, the toolbar (and its on state), the `[[` picker and typed due dates, the Markdown source
  switch, open-at-line flash, cards (picture, voice note, file, maths, diagram, code colours), pasted
  Markdown, an uploaded picture, and live editing with a second account (each sees the other's typing and
  caret; in Chromium also a word being composed while the other person types), a view-only note, rich text
  by default and the Markdown choice with Ctrl+E. Needs a second account in
  `PERF_USER2`. Makes and deletes its own notes. `SHOTS=dir` saves screenshots.

## Uploads

- `uploads.mjs [engine] [phone|desktop] [shots-dir]`: a generated 4000 x 3000 photo stored sideways (EXIF
  rotate 90°) is made smaller before it is sent (about 4 MB -> under 1 MB) and arrives upright at
  1920 x 2560; files picked together land in the order picked while only two upload at a time; a file still
  uploading when the note is closed is added at the end of that note; Cancel adds nothing; with
  "Make photos smaller" off the original is sent; a file the server can't take yet waits on the device and
  goes in once, by itself, after a reload. Sizes are read back from the API (WebKit hides upload
  bodies from Playwright). Makes and deletes its own notes; the account needs no notes of its own.
- `uploads.mjs bench <old app url> [shots-dir]`: the same photo into a note on a 4 Mbit/s uplink (Chromium),
  timed until it shows, in an older build and this one. Dec 2026: 9.1 s -> 2.5 s.
