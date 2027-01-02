# Modules

A module is a feature with its own folder here: `tasks/`, `graph/`, `calendar/` and so on. Its
`manifest.js` says what the feature adds to the app; the registry (`index.js`) collects every
manifest, and the rail, menu and router read from the registry instead of listing features themselves.

Some modules can be switched off: the server lists them (`app/modules` in the backend) and sends
each one's state with the account as `user.modules` (`[{ id, enabled, locked, reason }]`). The admin
sets a policy per module (Admin › Features: off, available, on, always on) and people choose within it
(Settings › Features). A module the server doesn't list is on for everyone. Later phases make more
modules switchable and add editor features, settings pages and more slots; the manifest grows with them.

## When a module is off

- Its rail and menu items are gone (`navItemsFor`), its routes show a "turned off" page
  (`ModuleRoute.jsx`, `ModuleOff.jsx`) and its pages aren't fetched ahead.
- Anything outside the module that belongs to it checks `useModule(id)` or `moduleOn(user, id)`
  (`state.js`): the note menu's "Show in graph", "Save as template", "Remind me" and "Lock note", the
  template starter, the Comments button and panel, reminder chips on cards and notes, the Reminder
  filter and view, the publish button on labels, Settings rows (reminder notifications, public
  notebooks, note lock), the calendar's tasks and reminders, the marketplace's Browse tab.
- Locked notes off only stops locking new notes: a locked note still opens and can be unlocked, and
  the Note lock settings stay while a PIN or passphrase is set.
- Content modules (Maths, Diagrams, File attachments, Voice notes and drawing; `content.js`) never
  change a note. While one is off, the reading view (`Markdown.jsx`) and the editor's node views
  (`editor/views/`) show its content as plain text: a formula as its `$source$` (KaTeX isn't loaded),
  a diagram as its code, a file or a recording as a plain link. Its insert actions go, and uploads of
  its kind of file are stopped with a message (`allowedUploads`), as the server would refuse them.
  Drawings are pictures, so they keep showing. Settings › Features shows the manifest's `offText`.
- Live editing follows the note's owner: on your own notes the app doesn't start a live session while it
  is off, and on someone else's note the server refuses it (403, or a 4403 close) when its owner has it
  off. The session then ends and edits merge through ordinary sync, so nothing is lost.
- AI apps is the "Allow AI apps" switch in Settings › AI apps (the same setting on the server). Changing
  it there, or creating an access token, refreshes the module list. Its row in Settings goes when the
  admin turns AI apps off.
- A module's bigger parts load on demand from its folder (`comments/CommentsPanel.jsx`,
  `notebooks/NotebookDialog.jsx`, `notebooks/NotebooksSettings.jsx`), so they are counted in its budget.
- Nothing is deleted. The server refuses the module's API (403, `code: "module_disabled"`), which makes
  the app refresh the account, and hides its tools from AI apps.
- Switching is instant (`useModuleSwitch`): the list changes at once with the server's rules
  (`applySwitch`: on brings what it requires, off takes what requires it), then the server's answer
  replaces it. Several switches in a row go to the server one after another, and an answer never undoes the
  ones after it (`changeQueue.js`, also used for the admin's policies).

## Adding a module

1. Make a folder named after the module's id (`src/modules/<id>/`).
2. Add `manifest.js`:

   ```js
   import HubOutlined from '@mui/icons-material/HubOutlined';
   import { msg } from '../../i18n/msg';
   import { defineModule } from '../defineModule';

   export default defineModule({
     id: 'graph',
     name: msg('Graph'),
     summary: msg('A map of how your notes link to each other'),
     category: 'explore',
     nav: [{ id: 'graph', to: '/graph', label: msg('Graph'), Icon: HubOutlined, group: 'more', order: 70 }],
     routes: [{ path: '/graph', load: () => import('./GraphPage'), preload: 70 }],
   });
   ```

3. Put the module's pages and components in the same folder. Run `npm test`: `modules.test.js`
   checks every manifest.

## What a manifest holds

| Key | Meaning |
| --- | --- |
| `id` | Same as the folder name. Lower case, digits and dashes. |
| `version` | Semver, `1.0.0` by default. |
| `name`, `summary` | What people will see when they turn the module on or off. |
| `Icon` | The module's icon in Settings › Features and Admin › Features (else its first nav item's). |
| `category` | `organise`, `explore`, `together`, `content` or `ai` (see `CATEGORIES`): the heading it is listed under in Settings › Features. |
| `offText` | Optional: what notes show while the module is off, shown in Settings › Features instead of `summary`. |
| `requires` | Modules it can't work without. |
| `enhances` | Modules it adds more to when they are on (Calendar shows Tasks' due dates). |
| `nav` | Rail and menu items, in the shape of `navItems.js`. `order` places the item among all items (core ones use 10, 50, 60, 90 to 120); `also` lists other paths that count as this place. |
| `routes` | `{ path, load, preload }` for a page, or `{ path, redirect }`. `load` imports the page on demand; `preload` sets the order pages are fetched while the app is idle (lower first). |

## Rules

- A manifest is part of the start-up code, so it imports only icons, `defineModule` and `msg`. Anything
  bigger goes behind a `load` function. The test refuses other imports.
- A manifest is read before the app's language is known, so the texts people see (`name`, `summary`, `offText`,
  and a nav item's `label` and `short`) are marked with `msg()`, and the place that shows them translates them:
  `t(manifest.name)`, or `nameOf(id)` and `names(ids)` from `features.js` (see `src/i18n/README.md`). A custom
  module's name, summary and titles come from its author, who may bring translations (`name_localized` and so on in
  `module.json`). Anything that shows one takes it from `translated(m)`, `customModules()` or `customEntry()` in
  `custom/info.js`, not from `user.modules`, and they are never kept, compared or sent.
- Each module's own code is reported by `npm run size` (from `dist/module-chunks.json`, written by
  the build) and checked against its budget in `scripts/perf/budget.json` (`modules`).

## Downloads and offline use

Each module is its own download. The build (`vite.config.js`, `splitBundle`) gives a chunk to a module
when it is the module's page or part (a dynamic import of a file in `src/modules/<id>/`), a library
listed for it in `MODULE_LIBS` (KaTeX for `math`, Yjs for `live`), or shared only by that module's
chunks. Chunks the core imports directly stay in the core. It writes the list, with each module's
styles and fonts (`MODULE_ASSETS`), to `module-chunks.json`.

The service worker's precache holds the core only. Module files are left out of it and are fetched
once the app is idle by `warm.js`, for the modules that are on for this person; the service worker's
runtime caches (`lazy-chunks`, `lazy-styles`, `fonts`) keep them for offline use. A module that is off
is never downloaded, and turning it on later warms it the next time the app is idle.

To give a new library to a module, add it to `MODULE_LIBS`; load it only through a dynamic `import()`
from the module's folder (e.g. `math/katex.js`, `math/render.js`), never statically from core code, or
the build keeps it in the core.
- A module may import from another module only if it `requires` it. Until pages can take parts from
  other modules, a part that lives on another module's page stays in that module's folder (the
  marketplace's Browse tab is `templates/Marketplace.jsx`).

## Custom modules (phase 4)

Admins install modules made outside this app from a zip (Admin › Features › Custom modules,
`CustomModulesAdmin.jsx`): install, update to a newer version, undo the last update, remove, and set the
policy as for a built-in module. A new module starts off. The server checks the package
(`app/modules/custom` in the backend) and serves its files on their own origin (`MODULES_EXT_ORIGIN`,
production `https://notes-ext.cat2.link`), so a module never runs inside the app's page and can't reach its
storage or sign-in.

`user.modules` lists installed custom modules with a `custom` object (name, version, `base` URL, `entry`, `icon`,
`permissions`, `optional` (what it may ask for later), `slots`, `network`, and `granted`: what this person agreed to). `custom/` holds the app's side:

- `info.js` (start-up code, no MUI): `translated()` gives a module its texts in the app's language, with `written` as the
  title that the slot has in `module.json`, for keys and for the module itself. `customNav()` adds a menu and rail
  item for each module that is on and has a `page` slot (group "more", before Trash); `iconFor()` draws an .svg icon
  as a mask in the text colour (a .png as it is); permission and slot words.
- `useModuleFrame.js`: one frame and its connection for any slot. Loading and giving up (a spinner only after
  400 ms, ready at hello, or 1.5 s after loading for pages without the SDK, given up after 15 s), theme and
  context changes, server calls, and a sync after a module changed something.
- `ModuleView.jsx`: a slot that fills its container: offline → "Connect to the internet"; no `base`
  (the server is missing its files, as after a restore from an old backup) → "can't be opened right now"; missing consent → a
  consent screen listing only what isn't agreed yet (so an update that asks for more asks again); otherwise the
  page in `<iframe sandbox="allow-scripts allow-forms">`. Without `allow-same-origin` the frame has no origin:
  no storage, no service worker, nothing shared between modules.
- `CustomModulePage.jsx` (lazy, `/m/<id>`): the `page` slot, or the usual "turned off" page.
- `ModuleBar.jsx`: the app bar above it. The module says what is in it (`bar.set` in the SDK), `bar.js` lets through only
  words, outlines of icons and what is on or off, and the app draws that: the title with a menu, a search, buttons with
  "More" for those without a place, a back arrow, a thin line of progress. What was pressed goes back as `host.bar`. Every
  level the module is deep, and every menu or dialog it shows, has an entry in the history, and there is one to spare
  (`useBackSteps.js` says why), so the back button closes that first. A module that doesn't answer can always be left:
  pressing the arrow or the back button again goes without it. `TopBar` has `face`, `over`, `inert`, `under` and
  `tinted` for all this. While a window of the app is open,
  frames under it get no taps (`src/viewport.css`): Chrome on Android gave them some of those on the window.
- `../PackageOffer.jsx` (lazy, and outside the folder, so that it doesn't count as the module's download): the window for a module
  package that a page made and offers (`packages.offer` in the SDK, with the `packages` permission). The server says what is in the zip (`POST /api/ext/<id>/packages`) and the app shows that, so a module
  can't save or install anything by itself. Everyone can save the zip; admins can install it, and have it switched on for
  themselves in one go. Everybody else can ask an admin for it, see "Asking an admin" below.
- `../GalleryShare.jsx` (lazy): the window before something goes into a module's gallery (`gallery.share` in the SDK, with the `gallery` permission): what it is called and who
  will see it. Only this window and that for reporting (`components/ReportTemplate.jsx`, the one of the template marketplace) send such things to the
  server (`../gallery.js`); what a module may call itself (`gallery.list`, `get`, `take`, and `remove` after a press) goes through the bridge. `gallery.js` there checks what the module wants to share.
  A page opened at `/m/<id>?gallery=<item>` gets `{ gallery: '<item>' }` as its context, to show that one. Admins come there from Admin › Marketplace › Module gallery (`pages/admin/GalleryAdmin.jsx`, with the calls in
  `../galleryAdmin.js`), where they hide, show again and delete what people shared in all modules, as they do with templates (`pages/admin/Moderation.jsx` is the list of both).
  It asks for anything only when a module has a gallery. Removing a module deletes its gallery, and the question before says so.
- `../PermissionQuestion.jsx` (lazy): the window for what a module can do without (`permissions.ask` in the SDK, `optionalPermissions` in `module.json`).
  `useModuleFrame.js` opens it for any slot and gives it back as `question`; the page, block, panel or action draws it. The module hears the
  answer after `host.granted`, so what it asked for works at once. Presses don't count in it, in the two windows above and in the question before a module opens until somebody can have read them (`heldPresses.js`): a module
  may have a button of its own just there. And who closes such a window isn't asked again without another press (`inWindow()` in `bridge.js`). `../PackageParts.jsx` has the lines, permissions and chips that the windows share.
- `useModuleBlocks.js` and `ModuleBlock.jsx` (lazy): the `codeblock` slot, in `Markdown.jsx` and in the editor
  (`editor/views/code.jsx`). The app's own code block stays in place and shows until the module has drawn the
  block, and whenever it can't. In the editor the code opens, with the drawing under it, while the caret is in
  it. `framePool.js` decides which blocks have a frame (6 at once, up to 12 if more are on screen together);
  `Morph` (`src/motion`) moves the block and the text under it when its height changes.
- `ModulePanel.jsx` (lazy): the `panel` slot, in the same shell as Comments (`components/NotePanel.jsx`). It stays
  open from note to note on wide screens.
- `ModuleAction.jsx` (lazy): the `note_action` slot. The page runs out of sight and opens in a dialog only when
  it says how tall it is.
- `useNoteHost.js`: for panels and actions, saves and syncs the open note before a module reads it (in live editing it
  sends what was just typed, and waits for that at most a second), and brings a module's change into the page (`refresh` in `pages/note/useNoteDoc.js`).
- The note menu takes its module entries (`noteMenuItems()`) when it opens, so they never move while it shows.
- `src/noteEvents.js` (`watchNotes`): for a frame whose module has the `events` permission. A socket
  (`/api/events/ws`) says that something changed, the app syncs, and `onServerChanges` (`src/sync.js`) works out from
  this device's copy which notes were created, changed or deleted. One socket serves every frame, only while one
  listens and the page is visible; without it the app syncs every 15 seconds. The module hears `notes.changed`.
- `bridge.js`: JSON-RPC 2.0 over postMessage, only from that frame's window. `host.hello` (with the slot and what
  it shows, and whether there is an app bar for it), `bar.set`, `bar.search`, `ui.toast`, `ui.openNote`, `ui.navigate` (app paths only, and `/new` only with `notes.write`), `ui.resize`, `ui.close`, `packages.offer`, `gallery.share`, `gallery.report` and `permissions.ask` are answered here (the last four open one window at a time); `notes.*`, `labels.*`, `storage.*`, `packages.asked` and the rest of `gallery.*` are checked
  against `granted` and sent to `POST /api/ext/<id>/rpc`, which checks everything again. Theme changes are
  sent as `host.theme`, changes of the block's code or the open note as `host.context`, what the person allowed or took back as `host.granted`. `ui.openNote` and `ui.navigate`
  work only shortly after the person did something, inside a note only after a click or key in the module itself.

Settings › Features lists custom modules under "Custom modules", with what each is allowed to do, a switch for each thing it can do
without, Revoke access, and how much it saved for this person with a way to delete it. Admin › Features › Activity (`ModuleActivity.jsx`, words in `activity.js`) shows the calls a module made:
the last 7 days in numbers and the newest 200. Webhook (`ModuleWebhook.jsx`), for modules that have one: where changes
are sent, whether they arrive, a test message and the signing secret. The module side (SDK, pack script, Kanban example,
a webhook receiver) is in `/module-sdk`.
- `server.js` (`ServerContext`): what answers a module's calls. It is the app's server, and the notes on this device. What shows a module
  that isn't installed gives its frames another one: see "Trying a module first".

### Trying a module first

An admin can try a module before it is installed: from "Install requests" in Admin › Features, and from the window for a package that a page made.
`src/trying/` has all of it, and the app gets that only when somebody opens it.

- `TryModule.jsx`: the window. The server unpacks the zip (`POST /api/admin/module-tries`) at an address that nobody else knows, for some
  hours, and tells the browser to keep the module off the internet. The module has all it asks for, as if the person had agreed, and is asked
  for the rest as always. It is there on its page and in a note, as far as it has those.
- `tryServer.js`: the `ServerContext` of that window, with made-up notes (`module-sdk/preview/made-up.js`). Nothing gets to the real notes.
- `TryNote.jsx`, `parts.js`: the made-up note, which is also the one of the preview in `/module-sdk`.

### Asking an admin

Somebody who is no admin can ask for a module that a page made. The zip and a few words go to the server
(`app/modules/custom/asked.py` in the backend), and an admin installs it or declines it. `packageAsks.js` has the calls, the
shapes, and what is said about a package that was asked for before.

- `PackageOffer.jsx` has the field for the message and "Request install" (`AskStep.jsx`), and the module hears `asked: true`.
- `user.asked`, from sign-in and `/api/auth/me`, holds what this person asked for and what came of it. `YouAskedFor.jsx` shows it at
  the top of Settings › Features, with a way to withdraw it. `askedNews.js` says it once in a toast when an admin answered; the server
  keeps what was seen, so it is said on one device only.
- `user.asks_waiting`, for admins: how many wait. It is the badge on Admin in the menu and on the Features tab.
- `AskedFor.jsx` is the list at the top of Admin › Features, and `AskQuestions.jsx` has its two questions: to install, with everything the
  module may do and a switch to turn it on for who asked, and to decline, with a word to them.

`YouAskedFor.jsx` and `askedNews.js` are fetched when there is something to show (`NOT_OFFLINE` in `vite.config.js`), as all of this needs a connection.
