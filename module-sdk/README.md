# Notes module SDK

Custom modules add pages (and later code-block renderers, side panels and note menu actions) to Notes
without changing the app. An admin installs a module's zip in **Admin › Features › Install module** and
chooses who gets it; people turn it on in **Settings › Features** and agree to what it asks for the
first time they open it.

## How a module runs

- Its files are served from their own origin (`notes-ext.cat2.link/<id>/<version>/`), never from the app's.
- The app shows its page in a frame with `sandbox="allow-scripts allow-forms"` and no `allow-same-origin`,
  so the page has no origin of its own: no cookies, `localStorage`, IndexedDB or service worker, and it can't
  see another module's data or the person's sign-in.
- Each page gets a Content-Security-Policy that allows only the module's own files and the https origins
  listed under `network` in `module.json`.
- Anything to do with notes goes through the app (`notes-sdk.js`), which checks the permissions the person
  agreed to; the server checks them again, limits the rate (240 calls and 30 changes a minute) and logs
  every call for the admin. Text changes are saved as a version named "<module> (module)" in History.
- Modules open only while online. Offline, the app says so instead of showing the page.

## module.json

```json
{
  "id": "kanban",
  "name": "Kanban",
  "version": "1.0.0",
  "hostApi": 1,
  "summary": "A board of your notes",
  "icon": "icon.svg",
  "entry": "index.html",
  "permissions": ["notes.read", "notes.write"],
  "slots": [{ "type": "page" }],
  "network": []
}
```

- `id`: 3 to 32 lower case letters, digits and dashes; not a built-in module's id. `version`: semver;
  installing a higher version updates the module (the admin can undo once).
- `icon`: an .svg (drawn in the app's text colour, like the built-in icons: use one colour on a transparent
  background) or a .png (shown as it is).
- `permissions`: `notes.read`, `notes.write`, `labels.read` (`storage` and `events` come in a later
  host API). Ask only for what you use: people see each one in plain words. A new version that asks for more
  is asked about again.
- `slots`: `page` works now (a page in the menu and rail, at `/m/<id>`). `codeblock`, `panel`,
  `note_action`, `command` and `settings` are accepted and will appear in later parts.

## notes-sdk.js

```js
import { connect, notes, labels, ui, onTheme } from './notes-sdk.js';

const { theme, granted } = await connect(); // the app shows the page from here on
const { notes: list, total } = await notes.list({ label: 'Board/To do', limit: 50 });
const note = await notes.get(list[0].id);
await notes.update(note.id, { tags: ['Board/Done'] }, { updatedAt: note.updated_at });
await notes.create({ title: 'New card', tags: ['Board/To do'] });
ui.toast('Saved');
ui.openNote(note.id);
```

Errors are `NotesError`s with a `code`: `consent_needed`, `not_declared`, `conflict` (with `err.data.note`),
`locked`, `read_only`, `rate_limited`, `module_disabled`, `timeout`.

`connect()` applies the app's theme as CSS variables on `<html>` (`--notes-primary`, `--notes-background`,
`--notes-paper`, `--notes-text`, `--notes-text-muted`, `--notes-divider`, `--notes-hover`, `--notes-font`,
`--notes-radius`, `--notes-ease`, `--notes-short`, `--notes-medium`...) and `data-theme="light|dark"`, and keeps
them up to date when the person switches themes. Durations are `0ms` when they prefer reduced motion.

## Packing

```sh
node module-sdk/pack.mjs module-sdk/examples/kanban    # -> kanban-1.0.0.zip
```

The script adds the current `notes-sdk.js` to the package. Packages may hold .html, .js, .mjs, .css, .json,
.svg, .png, .jpg, .webp, .gif, .ico, .woff2, .wasm, .txt and .map files, up to 10 MB zipped, 25 MB unpacked
and 500 files.

## Example: Kanban

`examples/kanban` is a board of notes in three columns (labels `Board/To do`, `Board/Doing`, `Board/Done`).
Drag a card to move it (press and hold first on touch screens), or focus it and use the left and right
arrow keys; click or Enter opens the note. Changes check `updated_at`, so a card changed elsewhere isn't
overwritten.
