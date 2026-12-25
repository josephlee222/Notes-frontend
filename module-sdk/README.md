# Notes module SDK

Custom modules add pages, code blocks, note side panels and note menu actions to Notes without changing
the app. An admin installs a module's zip in **Admin › Features › Install module** and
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
- Modules open only while online. Offline, the app says so instead of showing the page, and code blocks show
  their code.
- Every call for a person's notes is listed for the admin in **Admin › Features › Activity** (what kind of call,
  for whom, how it ended; never titles or text).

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
- `slots`: where the module shows, 1 to 20 of them. Each may have its own `entry` page (the module's `entry`
  otherwise). See below. `settings` and `command` are accepted but not shown anywhere yet.

## Slots

| `type` | Where | Needs | Its page gets (`context()`) |
| --- | --- | --- | --- |
| `page` | The menu and rail, at `/m/<id>` | `title` optional | `{}` |
| `codeblock` | Fenced code blocks in one language | `language`; `title` and `template` optional | `{ code, language }` |
| `panel` | The note's menu; opens beside the note, or as a sheet on phones | `title` | `{ note: { id, permission, updated_at } }` |
| `note_action` | The note's menu; runs on the open note | `title` | `{ note: { id, permission, updated_at } }` |

**Code blocks.** The block is drawn wherever a note is read or edited, for people who have the module on; it
follows the reader's modules, not the note owner's. The note keeps its plain code, and shows it while the module
is off, offline, not allowed yet or not ready. A module can't change the block. Notes can come from other
people, so treat the code as plain text (`textContent`, never `innerHTML`). Each block has its own frame,
started when it is about to scroll into view; at most 6 run at once (up to 12 if more are on screen together),
and a block may lose its frame and get a new one later, so keep nothing in it. The frame is as tall as your page,
up to 2,400 px: don't use `height: 100%` or `vh`, and leave the background transparent. `onContext` runs again
when the code changes. `title` names the block (and its entry in the editor's Insert menu, which starts it with
`template`, up to 2,000 characters). If two modules claim a language, the first by name gets it. `mermaid`,
`math`, `latex`, `katex` and `tex` are the app's own.

**Side panels.** One panel at a time, 340 to 400 px wide. It stays open from note to note; `onContext` runs when
the open note changes or a new version of it is saved. What the person has typed is saved before your
`notes.get`, and your changes show in the open note at once.

**Note menu actions.** The page starts out of sight. Do the work, say so with `ui.toast` and call `ui.close()`;
or draw a question and call `fitHeight()`, which opens the page in a dialog as tall as it is. An action that
does neither is stopped after 15 seconds.

Panels and actions aren't offered on locked notes.

## notes-sdk.js

```js
import { connect, notes, labels, ui, onContext, onTheme, fitHeight } from './notes-sdk.js';

const { slot, context, granted } = await connect(); // the app shows the page from here on
const { notes: list, total } = await notes.list({ label: 'Board/To do', limit: 50 });
const note = await notes.get(list[0].id);
await notes.update(note.id, { tags: ['Board/Done'] }, { updatedAt: note.updated_at });
await notes.change(note, (now) => ({ tags: [...now.tags, 'Seen'] })); // runs again if the note changed meanwhile
await notes.create({ title: 'New card', tags: ['Board/To do'] });
ui.toast('Saved');
ui.openNote(note.id);
ui.close(); // a side panel or a note menu action
onContext(({ code }) => draw(code)); // now, and whenever what the slot shows changes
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

It uses every slot: a page (`index.html`), a ` ```kanban ` code block (`block.html`; lines starting with `- ` are
cards, other lines name columns), a side panel with the note's column (`panel.html`) and an "Add to board" menu
action (`action.html`), which only opens a dialog when the note is on the board already.
