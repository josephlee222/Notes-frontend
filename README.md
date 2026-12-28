# Cloud Notepad (frontend)

A Markdown notepad that feels like a native Android app. Built with React (Vite) and MUI, in grey with amber accents.

- Installable PWA that works offline: Settings has the browser's offer to install it, or says how on iPhones and iPads, which never offer it (`src/install.js`). Notes are stored on the device in IndexedDB and sync with the API when online. Only what was changed goes up, text and settings (pins, labels, reminders...) alike, so changes made to a note on two devices are put together (`src/sync.js`, `src/noteFields.js`).
- Signing out cancels running syncs and wipes the account's notes, settings, cached files and files waiting to upload from the device, after saying what would be lost (`src/session.js`). Modules that keep per-account data register a cleanup with `onSignOut()`.
- Rich text editing that saves Markdown (GitHub-flavoured: tables, checklists), and the Markdown source itself for who prefers it (`src/editor/`), both with a formatting toolbar, undo and redo.
- Pictures, files, voice notes and drawings by button, paste or drag and drop, also offline. What is added is stored on the device first (`src/uploads/store.js`), sent when there is a connection, tried again with growing pauses, and only forgotten once it is in its note (`src/uploads/queue.js`). The text of a note says nothing about a file that waits: it shows under the note and in "Files not in their notes yet". Viewed images are cached for offline use.
- Files, pictures and voice notes in a note have a menu: open, rename (in the note), download, and remove, which can be undone.
- Sign in and sign up, profile and password change, light/dark/system theme. A device that is used stays signed in: after a week the server gives it a new token with the account (`api()` in `src/api.js`).
- Labels (case-insensitive, nestable with "/", e.g. Work/Projects), with filters and an "Edit labels" screen in the side menu. Pins, colours and labels without notes are kept in the account (`src/labels.js`). Renaming, moving, merging and deleting a label can be undone, and takes public notebooks and AI apps limited to it along (`src/labelChanges.js`, `src/labelMoves.js`); what would show notes to more people is asked first. Folders from older versions are migrated to labels automatically.
- Checklists: a note that holds only `- [ ]` items opens as a list to tick, with sub-items, dates, moving by hand or keyboard, and undo. It stays plain Markdown (`src/components/ChecklistEditor.jsx`, what can be done to a list in `src/components/checklist/model.js`). In other notes the boxes can be ticked too.
- Works from the keyboard and with a screen reader: N, / and ? for a new note, search and the other shortcuts, a link past the menu, and the focus goes along when a note or a page opens or closes (`src/motion/focus.js`). The browser's tab is named after the note or page (`src/usePageTitle.js`), but never after a locked note.
- Trash with restore and delete forever (works offline, syncs later). Tapping a note there opens it to read; a link to a note in the trash shows it too, with a button that restores it.
- Version history with restore.
- A part that can't be drawn or downloaded shows a message in its place and can be tried again; the rest of the app keeps working (`src/components/ErrorBoundary.jsx`, `src/lazyPart.jsx`).
- Share a note by public read-only link (`/s/<id>`) or through the device share sheet.
- A note whose reminder has rung has a bar above its text with Snooze and Done, also when the time comes while it is open: it waits for a pause in the typing, and the text stays where it is on the screen (`src/pages/note/ReminderBar.jsx`, `barMotion.js`). One that repeats rings on by itself, so its bar only shows then, or when its notification was tapped (`?rang=` in the address, `src/pages/note/rang.js`), and says when it rings next. A week after it rang, or on an archived note, a reminder that has passed has no bar any more.
- Export all notes as a zip of Markdown files with front matter, with their pictures and files in `files/` (the folder opens in Obsidian), and label colours and pins in `notes.json`. Import takes such an export back, skipping notes that are here already, and also Markdown and text files, zip files and folders of them, Obsidian vaults, Notion and Google Keep exports. Notes that were locked are locked again: import asks for the PIN first, and leaves them out without it. Works offline, except for pictures and files that weren't opened on the device before. Locked notes are in it only while they are unlocked; comments, versions and the trash never are (`src/backup/`).
- Reminders with Web Push notifications (plus an on-device fallback while the app is open). A notification has Snooze and Done where the browser shows buttons: the service worker does it on the server without opening the app (`public/push-sw.js`), or an open window does it when there is no connection (`src/reminderActions.js`). One that repeats (`src/repeat.js`) goes on to its next time by itself, on the server and on every device with the app open (`src/reminderTurns.js`), which asks the server first when it was off or asleep at that time: the reminder may have been removed or moved elsewhere. The Reminders view groups them by day, and those that have passed can be cleared there (`src/pages/notes/reminders.js`).
- Reminders can repeat: every day, weekday, week, month or year, or every few of them on the weekdays chosen (`src/repeat.js` has the rule, `src/reminderForm.js` what the window makes of it). They ring at the same time of day on the clocks of where they were set, whatever summer time does, and on the last day of a month that is too short. Changing the time keeps the day a reminder counts from; another date starts it anew. The calendar has them on every day they are to ring (`src/modules/calendar/rings.js`).
- Storage quota display in settings; admins can set quotas per user. Settings › Storage lists every uploaded file with its size and the notes it is in, and deletes those that aren't needed (`src/pages/storage/`). What is used is worked out from the server's answer and the notes on the device, because the server can't read locked notes and doesn't have unsynced changes.
- Archive, note colours, templates, sorting, and search that marks what it found. It ignores accents, letter width (ＡＢＣ is abc) and the kind of kana, and takes "quoted phrases" (`src/fold.js`). On touch screens cards are swiped (archive, pin) and long-pressed (select); with a mouse or the Tab key they have buttons for it (`src/components/CardTools.jsx`).
- Real-time collaboration: share a note with other users (edit or view), with live updates and presence. Its comments can be resolved; the number on the note counts the open ones.
- A map of linked notes. Each keeps its place, so an edited note doesn't lay the map out anew, and a new one appears beside a note it is linked with (`src/graph.js`). Dots are drawn once by React and moved without it, so that hundreds of them pan and zoom smoothly on phones (`src/modules/graph/GraphMap.jsx`).
- Lock notes behind a PIN, passphrase or fingerprint/face unlock. Their text is encrypted on the device: the server never sees it (pictures and files are not encrypted).
- Voice notes and finger drawings (`src/components/recorder.js`, `src/components/drawing.js`). Closing one asks before anything is thrown away.
- Home screen shortcuts and a share target, so other apps can share text, links, images and audio into a new note.
- Admin dashboard with usage stats and recent activity.
- Admin mode: list, create, disable, promote, reset passwords, set quotas and delete users. Templates that people reported in the marketplace, with their reasons, to hide or delete (`src/pages/admin/`).

Backend: [Notes-backend](https://github.com/josephlee222/Notes-backend).

## Development

```bash
npm install
VITE_API_BASE_URL=http://localhost:5000 npm run dev
```

`VITE_API_BASE_URL` is read at build time and defaults to `https://notes-api.cat2.link`.

Before a change goes in: `npm test`, `npm run lint`, and `npm run build && npm run size`, which keeps what a first visit downloads within its budget (`scripts/perf/`).

Where more is written down:

- `src/i18n/README.md`: the app is in English, Japanese and Chinese (Simplified and Traditional). `npm run i18n` says which texts have no translation yet, and `src/i18n/GLOSSARY.md` which words to use.
- `src/modules/README.md`: the features that can be switched off (Tasks, Graph, Reminders...), and how to add one.
- `module-sdk/README.md`: custom modules, which an admin installs as a zip under Admin › Features. They run in frames of their own, apart from the app.
- `index.html` has a small script that runs before the app: it sets the theme of the first frame and asks for the sign-in page early. The Content-Security-Policy in `nginx.conf` lets it run by its hash, and `npm test` gives the new one when it changes.

## Deploy

The `Dockerfile` builds the app and serves it with nginx on port 80. Pass `VITE_API_BASE_URL` as a build argument to point at another API. It is deployed on Coolify at https://notes.cat2.link.

nginx also passes `/api/` on to the API. It takes in each request completely before the API sees it, so a visitor with a slow connection never keeps the API waiting.
