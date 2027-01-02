# Notes module SDK

Custom modules add pages, code blocks, note side panels and note menu actions to Notes without changing
the app. An admin installs a module's zip in **Admin › Features › Install module** and
chooses who gets it; people turn it on in **Settings › Features** and agree to what it asks for the
first time they open it. Install only modules you trust: one that can read notes could also pass them on (see below).

## Your first module

A page in the menu that lists the notes you changed last, made with [MUI](https://mui.com/material-ui/), the components that
the app itself is made of. You need this repository and Node 22.2 or newer. Install its libraries once:

```sh
npm ci
```

Make a folder `hello` with two files; the finished one is `examples/hello`. It may be anywhere: here it is in the folder of this
repository, where the commands below are run. `module.json` says what the module is, what it asks for and where it shows:

```json
{
  "id": "hello",
  "name": "Hello",
  "version": "1.1.0",
  "hostApi": 2,
  "summary": "Recently edited notes",
  "permissions": ["notes.read", "events"],
  "slots": [{ "type": "page" }]
}
```

`index.jsx` is the page:

```jsx
import { List, ListItemButton, ListItemText } from '@mui/material';
import { Load, Page, relativeText, start, titleOf, useNotes } from 'notes-kit/react';
import { ui } from 'notes-sdk';

function Hello() {
  const latest = useNotes({ limit: 5 });
  return (
    <Page>
      <Load from={latest}>
        <List>
          {latest.notes.map((note) => (
            <ListItemButton key={note.id} onClick={() => ui.openNote(note.id)}>
              <ListItemText primary={titleOf(note)} secondary={relativeText(note.edited_at)} />
            </ListItemButton>
          ))}
        </List>
      </Load>
    </Page>
  );
}

start(Hello);
```

Look at it while you write it. This opens the module in the app's own surroundings, with a few made-up notes, and follows every
change you save:

```sh
node module-sdk/preview.mjs hello    # -> http://localhost:5199
```

Then pack it. The script checks the folder first and says what is wrong with it. The zip
is in the folder where you ran it, or where a second argument says:

```sh
node module-sdk/pack.mjs hello    # -> hello-1.1.0.zip
```

As an admin, open **Admin › Features**, press **Install module** and pick the zip. A new module starts off: choose **Always
on** under its name. **Hello** is in the menu now (the button with three lines). Open it and press **Allow**.

After a change, raise `version` in `module.json`, pack again and use **Update** on the module's card. People get it when
they come back to the app or reload it. While you are trying things out you can keep the version: the app then asks whether
the new file should take the place of the one that is installed.

**If the page stays empty**, or a code block goes on showing its code, your script never got as far as `start()` or `connect()`.
Open the browser's developer tools (F12) and look at the Console. It is nearly always a file name with a typo in it, or an error
in your script before that.

From here:

- [The kit](#the-kit) has what modules need again and again: lists that load, the app bar, pages, menus, questions, Undo, things
  that are kept, dates and translations. `examples/reading-list` uses most of it in under 300 lines.
- [Without React](#without-react) for a page that should be as light as can be, a code block above all; and
  [without anything to install](#without-anything-to-install).
- [notes-sdk.js](#notes-sdkjs) is how a module reads and changes notes.

## The preview

`node module-sdk/preview.mjs <folder>` shows a module the way the app does, without a server, an account or an installation:
its page under the app bar, and its code blocks, side panels and menu actions in a note. At the top you choose between light and
dark, the app's languages, and a phone or a computer, and what people set under Appearance: the accent colour, a tinted or a black
background, the text size and the font. Look at yours in large text and another accent once, too. Changes show as soon as they are
saved; a mistake in the code shows where it is.

The app's frame takes all of that from its address: `/app/?theme=dark&lang=ja&accent=blue&tinted=1&black=1&size=125&font=literata`
(`accent` may be a colour like `%23aa3377`, too). What isn't there stays as it was in the tab.

A code block of yours is drawn where it is in a note (one in a list only by the app). Under a note without one there is a sample
with the `template` of its slot in it, which begins anew each time that the page loads. **Show code** opens what is in it: type there to be someone else who changes it.
`http://localhost:5199/app/note/sample-1?view=1` has a block that can only be read (`editable` is false), as the notes have that are
shared to read, and with `?ask=1` the module isn't allowed yet. That stays so for the tab until you say `?view=` or `?ask=`.

The notes are made up (`preview/samples.js`), with all that a module may meet: no title, a very long one, locked, shared to read,
archived. They and what the module keeps stay in your browser; **Start afresh** puts them back. What the module [asks for later](#asking-later)
is asked as in the app, and forgotten when the page loads anew. A [gallery](#sharing-with-others) is empty at first, unless there is a file `gallery.samples.js` in your
module's folder: it exports what others share there, `export default async () => [{ kind, title, content }, …]`, and isn't packed. In the browser's console you can
make things happen: choose the app's frame there, then

| | |
| --- | --- |
| `preview.changeNote('sample-1', { title: 'Other' })` | A note changes, as if on another device |
| `preview.keep('view', { sort: 'title' })` | So does what your module [keeps](#notes-sdkjs): also to fill it. `preview.kept()` gives all of it |
| `preview.decide('water', 'installed')` | An admin answers what was [asked for](#modules-that-make-modules) with the module `water`. Or `'declined', 'a few words'` |
| `preview.gallery()[0].hidden = true` | An admin hides the first thing in the [gallery](#sharing-with-others) |
| `preview.takeBack('notes.read')` | The person takes this back in Settings; without a name everything |
| `preview.fail = 'rate_limited'` | Every call of the module fails with this [code](#error-codes); `''` ends it |
| `preview.slow = 2000` | How long a call takes, in milliseconds |

`--packed` shows the package itself, under the rules that the server gives its pages (see
[below](#what-doesnt-work-in-the-sandbox)): look at it once before you install it. `--port 5200` takes another port.

## How a module runs

- Its files are served from their own origin (`notes-ext.cat2.link/<id>/<version>/<package>/`), never from the app's.
  Each package has an address of its own, so browsers may keep its files and still never mix up two of them. Use
  relative addresses in your pages.
- The app shows its page in a frame with `sandbox="allow-scripts allow-forms"` and no `allow-same-origin`,
  so the page has no origin of its own: no cookies, `localStorage`, IndexedDB or service worker, and it can't
  see another module's data or the person's sign-in.
- Each page gets a Content-Security-Policy that allows only the module's own files, pictures uploaded to Notes and
  the https origins listed under `network` in `module.json`. Pictures from other websites don't load, also those in a
  note: give an `<img>` an `onerror` that hides it or shows its words.
- That catches mistakes and libraries that phone home. It does not stop a module that means harm: whatever it can
  read, it can get out one way or another (over WebRTC, which browsers don't let a page switch off yet, or by writing
  it into a note). So the app tells admins and people the same as this page: use only modules you trust.
- Anything to do with notes goes through the app (`notes-sdk.js`), which checks the permissions the person
  agreed to; the server checks them again, limits the rate (see [Limits](#limits)) and logs
  every call for the admin. Text changes are saved as a version named "<module> (module)" in History.
- Modules open only while online. Offline, the app says so instead of showing the page, and code blocks show
  their code.
- Every call for a person's notes is listed for the admin in **Admin › Features › Activity** (what kind of call,
  for whom, how it ended; never titles or text).

## What doesn't work in the sandbox

Most of these fail without a word on the page; the browser's console says more.

| This does nothing | Do this |
| --- | --- |
| Scripts in the page: `<script>…</script>`, `onclick="…"`, `javascript:` links; and `eval()` | Put them in a .js file, and use `addEventListener` |
| Scripts, styles and fonts from another website (a CDN) | Install them with npm and import them: packing puts them in. Or put a copy in the folder. A build tool of your own must write relative addresses (Vite: `base: './'`) |
| `alert()`, `confirm()`, `prompt()`, `print()` | `snack()`, `confirm()` and `ask()` of [the kit](#the-kit), or `ui.toast()` and a `<dialog>` in your page |
| `ui.openNote()` and `ui.navigate()` without a press | They work shortly after the person clicked or pressed a key, in a code block or a side panel only when that was in your module; else they fail with `no_click`. Menu actions may always use them |
| Links to websites, `window.open()` | Nothing opens from here. A link in the same window leaves your frame empty: show the address as text, and let people copy it |
| Downloads | [`ui.saveFile()`](#pictures) hands the person a picture that your page made, and [`packages.offer()`](#modules-that-make-modules) a module. Other files can't be saved from here |
| Sending a form (`<form action>`) | Take the `submit` event, call `preventDefault()` and do the work in your script |
| Cookies, `localStorage`, IndexedDB, service workers | [`storage`](#storage), which is on the server |
| `fetch()` and pictures from hosts that aren't in `network` | List the host; people are asked about it |
| Camera, microphone, location, full screen | There is no way to ask for them |
| `navigator.clipboard.writeText()` in Chrome and Edge | `copyText()` of [the kit](#the-kit), right after a press |
| `new Worker('./worker.js')` | Start it from a blob, see below |

WebAssembly runs: `WebAssembly.instantiateStreaming(fetch('./engine.wasm'))`. A worker has to be started from a blob, and
one that isn't a module works in every browser:

```js
const file = new URL('./worker.js', import.meta.url).href;
const worker = new Worker(URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(file)})`], { type: 'text/javascript' })));
```

## module.json

```json
{
  "id": "kanban",
  "name": "Kanban",
  "version": "1.0.0",
  "hostApi": 2,
  "summary": "A board of your notes",
  "icon": "icon.svg",
  "entry": "index.html",
  "permissions": ["notes.read", "notes.write"],
  "slots": [{ "type": "page" }],
  "network": []
}
```

- `name` and `summary` are what people read in the menus and in Settings, up to 60 and 200 characters. See
  [Other languages](#other-languages) for what they are called elsewhere.
- `id`: 3 to 32 lower case letters, digits and dashes; not a built-in module's id. `version`: semver;
  installing a higher version updates the module (the admin can undo once). For the same version or a lower one the
  app asks first.
- `hostApi`: the version of the app's side you need. Say 2 for `notes.updateMany`, `labels.rename`, `block.update`,
  `nested` and reminders; an app that doesn't have it yet refuses the package. Modules made for 1 keep working.
- `icon`: an .svg (drawn in the app's text colour, like the built-in icons: use one colour on a transparent
  background) or a .png (shown as it is).
- `permissions`: `notes.read`, `notes.write`, `labels.read`, `storage`, `uploads`, `packages`, `gallery`, `events`, `webhooks`. Ask only
  for what you use: people see each one in plain words. A new version that asks for more is asked about again.
- `optionalPermissions`: what only a part of your module needs, all but `webhooks` and none that is in `permissions` too. It runs without
  them, and asks when somebody wants that part: see [Asking later](#asking-later). An app that is too old to ask takes the package and never allows them.
- `network`: up to 10 https origins (`https://api.example.com`, no path) your pages may connect to and load pictures
  from. People are asked about each host, and again when a new version adds one.
- `webhook`: with the `webhooks` permission, where note changes are sent. See Webhooks below.
- `slots`: where the module shows, 1 to 20 of them. Each may have its own `entry` page (the module's `entry`
  otherwise, which is `index.html` when left out, and has to be there even when every slot has its own).
  See below. `settings` and `command` are accepted but not shown anywhere yet.

### Other languages

The app speaks English (`en`), Japanese (`ja`), Simplified Chinese (`zh-Hans`) and Traditional Chinese (`zh-Hant`). Each text
of `module.json` that people see may have a twin with its translations, as in a web app manifest: the same name with
`_localized` behind it.

```json
{
  "name": "Kanban",
  "name_localized": { "ja": "カンバン", "zh-Hans": "看板", "zh-Hant": "看板" },
  "summary": "A board of your notes",
  "summary_localized": { "ja": "ノートを並べるボード" },
  "slots": [
    { "type": "page" },
    { "type": "panel", "title": "Board", "title_localized": { "ja": "ボード", "zh-Hans": "看板", "zh-Hant": "看板" }, "entry": "panel.html" }
  ]
}
```

- That goes for `name`, `summary`, and the `title` and `template` of a slot. The app shows them wherever the module is named: the
  menu, the note's menu, the Insert menu, over a code block, in Settings and in Admin. A new code block starts with the
  `template` in the person's language.
- The text without `_localized` is for everyone else, so it need not be English: write that one in the language you like, and
  add `"en"`.
- A page without a `title`, or a title that is the same as the name, is translated with the name.
- The languages are written as tags (`ja`, `pt-BR`), up to 30 for each text, and the app takes the closest one: `zh-TW` also
  serves `zh-Hant`, and `zh` serves both kinds of Chinese. Ones that it doesn't speak yet do no harm. Every translation has the
  same limits as the text itself.
- Older versions of the app show the text without `_localized`.

What is in your own pages is up to you: `connect()` says which `language` the app speaks, and what the module is called in it
(`module.name`). The examples keep their texts in `texts.js` or `texts-<language>.js`, with the English text as the key. The
`slot.title` of `connect()` stays as it is in `module.json`, so you can tell two panels apart by it in every language.

`pack.mjs` says which texts lack a language that others have.

## Slots

| `type` | Where | Needs | Its page gets (`context()`) |
| --- | --- | --- | --- |
| `page` | The menu and rail, at `/m/<id>`, under the app bar | `title` optional | `{}`, or `{ gallery: id }` from a link to [something shared](#sharing-with-others) |
| `codeblock` | Fenced code blocks in one language | `language`; `title` and `template` optional | `{ code, language, editable }` |
| `panel` | The note's menu; opens beside the note, or as a sheet on phones | `title` | `{ note: { id, permission, updated_at } }` |
| `note_action` | The note's menu; runs on the open note | `title` | `{ note: { id, permission, updated_at } }` |

**Pages.** The app draws its bar above your page, with your module's name in it. Put your own title, search and buttons
there too, instead of in a second bar under it: see [The app bar](#the-app-bar).

**Code blocks.** The block is drawn wherever a note is read or edited, for people who have the module on; it
follows the reader's modules, not the note owner's. The note keeps its plain code, and shows it while the module
is off, offline, not allowed yet or not ready. Notes can come from other people, so treat the code as plain text
(`textContent`, never `innerHTML`). Each block has its own frame,
started when it is about to scroll into view; at most 6 run at once (up to 12 if more are on screen together),
and a block may lose its frame and get a new one later, so keep nothing in it. The frame is as tall as your page,
up to 2,400 px: don't use `height: 100%` or `vh`, and leave the background transparent. `onContext` runs again
when the code changes. `title` names the block (and its entry in the editor's Insert menu, which starts it with
`template`, up to 2,000 characters). If two modules claim a language, the first by name gets it. `mermaid`,
`math`, `latex`, `katex` and `tex` are the app's own.

*Changing the block.* While `context().editable` is true (a note open for editing, and `notes.write`),
`block.update(code)` gives the block a new text, as if the person had typed it: it is saved with the note, others
editing the note see it at once, and Undo in the editor takes it back. Everywhere else (a shared or public note, a
view-only one, a preview) `editable` is false, so draw no controls then.

If the text changed meanwhile, `block.update` rejects with `conflict`, and `onContext` has the newer text, usually a few
milliseconds later. Make the change again on that text rather than drop it: someone may be typing in the same block all the
time. Tell the app about words that aren't in the block's text yet with `block.draft(text, code)`, where `code` is the text
the block would have with them in it, and `block.draft('')` once they are saved. Your page can go away while someone types,
without hearing of it: when they left the note, or closed or reloaded the app, the app then gives the block that text;
when the block was deleted, or without `code`, it gives them their words back in a message. `changesTo()` of
[the kit](#the-kit) makes changes again by itself, and the examples with a code block show how to go with it, in `block.js`.

A block without any text isn't run: give it a `template` that says something, even if it is only a name.

*Coming into view.* The frame is as tall as the page in it, so it is the app that scrolls. Chrome and Firefox pass
`scrollIntoView()` on to it, Safari doesn't, and none of them knows of the app's bars that lie over a note on phones. Call
`ui.reveal(element)` when the arrow keys go to a cell far down, or a menu opens under the edge of the screen.

**Side panels.** One panel at a time, 340 to 400 px wide. It stays open from note to note; `onContext` runs when
the open note changes or a new version of it is saved. What the person has typed is saved before your
`notes.get`, and your changes show in the open note at once. (A shared note that is being edited live is sent first, and
the app waits for that for a second at most.)

**Note menu actions.** The page starts out of sight. Do the work, say so with `ui.toast` and call `ui.close()`;
or draw a question and call `fitHeight()`, which opens the page in a dialog as tall as it is. Until you do either, a
small line tells the person that it is working. A page that hasn't called `connect()` after 15 seconds is stopped.
The dialog has your `title` above your page. Put `data-focus` on the field that is to have the focus (with MUI
`slotProps={{ htmlInput: { 'data-focus': true } }}`): a page can't give it that by itself, as browsers don't allow it before the dialog is
open. Escape closes the dialog, and a side panel, by itself.

Panels and actions aren't offered on locked notes.

## The kit

What modules have in common is in `module-sdk/kit`, in two halves. Import what you need by name; only that ends up in your
package. [Packing](#packing) joins it with your own files. The tables below say what there is; all that a function takes and
gives stands above it in its file there.

| Import | For |
| --- | --- |
| `@mui/material`, `@mui/icons-material/Add` | MUI itself, in the app's look: colours, corners, type, motion, light and dark, in every language. All of [its components](https://mui.com/material-ui/all-components/) and [icons](https://mui.com/material-ui/material-icons/) |
| `notes-kit/react` | What goes with them: starting, the app bar, pages, notes as hooks, menus and questions in one call |
| `notes-kit` | The same without React, for pages that should be light |
| `notes-kit/icons/Add` | One of MUI's icons as an outline (the `d` of its path), for `icon()`, `bar.set()` and menus without React |
| `notes-sdk` | [The SDK](#notes-sdkjs). `./notes-sdk.js` is the same |
| `notes-kit/slide` | `measure()` before and `slide()` after a drawing: things glide from where they were to where they are |
| `notes-kit/testing` | `checkWords()`, for your tests |

**Which half?** React and MUI are about 150 KB to fetch, and on a slow phone a page of theirs opens about a tenth of a second
later than a plain one. That is well spent on a page, a side panel or a dialog with fields, lists and buttons. It isn't on a code
block: a note may have ten of them, and each starts anew. Both halves can be in one module.

### Pages with React

`start(App, { texts })` says hello to the app and draws `<App>` in the app's look. Call it once, at the end of the page's script.

```jsx
import { Fab, List, ListItemButton, ListItemText } from '@mui/material';
import Add from '@mui/icons-material/Add';
import { ask, Empty, Load, openPage, Page, Pages, start, t, TopBar, useStored } from 'notes-kit/react';

function Lists() {
  const lists = useStored('lists', []);
  const add = async () => {
    const name = await ask({ title: t('New list'), ok: t('Add'), taken: lists.value });
    if (name) lists.set((now) => [...now, name]);
  };
  return (
    <Page fab={<Fab color="primary" aria-label={t('New list')} onClick={add}><Add /></Fab>}>
      <TopBar title={t('Lists')} />
      <Load from={lists} empty={<Empty title={t('No lists yet')} />}>
        <List>
          {lists.value.map((name) => (
            <ListItemButton key={name} onClick={() => openPage('list', { name })}>
              <ListItemText primary={name} />
            </ListItemButton>
          ))}
        </List>
      </Load>
    </Page>
  );
}

start(() => <Pages lists={Lists} list={OneList} />, { texts });
```

| | |
| --- | --- |
| `<TopBar title actions menu search …>` | The [app bar](#the-app-bar), for as long as this is on the page. Takes what `bar.set()` takes, and MUI's icons |
| `<Page width fab>` | Room around what is in it, no wider than one can read (720 px). `fab`: a button that floats over it |
| `<Pages first={First} other={Other} />` | The pages of your module by name, the first one to start with. `openPage('other', props)` opens one over it, `goBack()` and the back button go back. The page under it stays as it was: what was typed, opened and scrolled. With `{ alone: true }` after the props only the first page stays under it |
| `<Load from={…} empty={…}>` | A spinner until what a hook fetches is there, what went wrong with a button to try again, `empty` instead of an empty list, and then what is in it. `from` takes one or an array. An object without fields isn't a list: show your `<Empty>` yourself then, as `examples/reading-list` does |
| `<Empty icon title action>` | A page with nothing on it, and what to do about that |
| `<Icon of={…}>` | An icon from MUI's component, an outline or an element |
| `outlineOf(icon)` | The outline of an MUI icon (the `d` of its path), to keep or to share |
| `useNotes(query)` | `{ notes, total }` of `notes.list`, kept up to date (at once with the `events` permission) |
| `useNote(id?)` | `{ note, change }`: the note beside a panel or a menu action, or the one with this id. `change((note) => fields)` saves, and tells the person when it couldn't |
| `useLabels()` | `{ labels }` |
| `useToday({ endsAt })` | The day it is, `'2026-12-30'`, drawn again when it has become another one |
| `useStored(key, fallback)` | `{ value, set }`: a value that is kept for the person. Shows at once, is saved a moment later, tried again when that fails, and put together when two devices changed it: an object field by field, each field as a whole. So keep many things as `{ [id]: thing }`, not as a list. What another device changed shows once the person comes back to the page, or changes something here |
| `useBlock()` | `{ code, language, editable, change }` of a code block |
| `useLoad(fetch, deps)` | `{ data }` of anything else. All of these also give `loading`, `error` and `reload()`, and try again by themselves while there is no connection |
| `useModule()` | What `connect()` gave, with `context` as it is now |
| `openMenu(event, items)` | A menu under what was pressed. The items are those of the app bar's menus, and `{ label, menu: items }` for one inside it |
| `await confirm({ title, text, ok, danger })` | True or false |
| `await ask({ title, ok, value, taken })` | A name, or null. `value` is what is there already, and may stay; `taken` are names that it can't be |
| `await show(MyDialog, props)` | A `<Dialog>` of your own: your component gets `open` and `close(value)` with the props, and the value is what you get |
| `snack(text, { undo })` | A message for a moment, with Undo or another `action: { label, run }` |

Menus, dialogs and drawers of MUI cover the app bar by themselves, and the back button and Escape close the one on top. In a code
block there is no room for them: its frame is only as tall as its page. Some of MUI's components say a few words of their own to
screen readers, in English unless you give them others (`getLabelText` of `Rating`, `closeText` of `Alert`).

The frame has no fonts from the web. A font that the person chose in Settings comes from the app by itself, a moment after the page
([The look](#the-look)). The app's usual one, Roboto, is used where the device has it, and else the device's own. To bring it along
(22 KB for each weight), `import '@fontsource/roboto/latin-400.css'`, and 500 and 700 as you need them.

### Both halves

These come from `notes-kit/react` and from `notes-kit`. Take them from `notes-kit/react` in a page with React, and in the files that it
imports: `notes-kit` brings `kit.css` along, which such a page doesn't need.

| | |
| --- | --- |
| `t('Add a card')`, `tn(n, '{n} card', '{n} cards')` | [Your words](#words-in-the-apps-languages) |
| `num`, `percent`, `amount(3, 'day')`, `commas(a, b)`, `compareText` | Numbers, lists and the order of names, as the language has them |
| `titleOf(note)` | Its title in words: "Untitled" and "Locked note" where there is none |
| `trouble(error, otherwise)` | What an error means for people, or `otherwise` |
| `today({ endsAt })`, `dayOf(date)`, `dateOf(day)`, `addDays(day, n)`, `daysBetween(from, to)` | Days as `2026-12-30`, like in notes. With `endsAt: 4` a day ends at four in the morning |
| `dayText(day)`, `momentText(at)`, `relativeText(at)`, `timeText(at)`, `dateText(at, { weekday: 'long' })` | "Tomorrow", "Today 14:30", "3 days ago", "14:30", and any other way, with the options of `Intl.DateTimeFormat` |
| `onNewDay((day) => …, { endsAt })` | Runs when it has become another day, also while the page was away. Gives a function that stops it, as `useEffect` wants |
| `isEnter(e)`, `isEscape(e)`, `onKeys(field, { enter, escape })`, `undoKey(e)`, `isTyping(e)` | Keys. Someone who writes Japanese or Chinese presses Enter to pick a word: `isEnter` knows, `e.key === 'Enter'` doesn't |
| `animate(node, frames, options)`, `enter`, `leave`, `transition`, `DUR`, `EASE` | Movement with the app's own curves, and none for who prefers less of it |
| `kept(key, fallback)` | What is behind `useStored`, for a store of your own: a value that shows at once and is saved a moment later. Two devices' changes are put together field by field; a list counts as one thing, so the later one stands. Each code block of a note is a page of its own: it has what another one kept only after `load()`, so call that again when the window gets the focus |
| `copyText(text)`, `say(text)` | The clipboard; telling a screen reader what happened |

### Without React

The other parts come from `notes-kit` and look the same. `examples/parts` shows every one of them, to look at in the preview and to copy.

```js
import ADD from 'notes-kit/icons/Add';
import { ask, button, el, kept, oncePerFrame, place, start, t } from 'notes-kit';

const lists = kept('lists', []);
const list = el('ul');
const draw = oncePerFrame(() => place(list, lists.value.map((name) => el('li', null, name))));
async function add() {
  const name = await ask({ title: t('New list'), ok: t('Add'), taken: lists.value });
  if (name) lists.set((now) => [...now, name]);
}

start({
  title: 'Lists',
  texts,
  run() {
    document.body.append(list, button(t('New list'), { icon: ADD, class: 'primary', onclick: add }));
    lists.onChange(draw);
    return lists.load();
  },
});
```

| | |
| --- | --- |
| `start({ title, texts, run, again, compact })` | Says hello to the app, then `run()` draws. `again`: once more when fetched words have come. `compact`: smaller buttons and lists, for a code block or a narrow panel |
| `el(tag, props, ...children)`, `svg(…)`, `icon(path)` | Elements. Text only ever becomes text, never HTML. What is `null` or `false` is left out, so `done && icon(DONE)` is fine |
| `place(parent, nodes)`, `refill(node, key, make)`, `keepFocus(root, draw)`, `oncePerFrame(draw)` | Drawing again without losing the focus, the animations or a press |
| `openMenu(anchor, items, { label })` | A menu, or a sheet from the bottom on phones. `still`: whether what it is about is still there when something is picked |
| `dialog({ title, body, actions })`, `confirm`, `ask` | Dialogs. In a code block the page gets tall enough for them by itself |
| `popover(anchor, children, { label, onClose })`, `closePopover()`, `reveal(node)` | A card under something, also in a code block, where a menu has no room |
| `field({ label, value, check, onInput })`, `select`, `choices`, `button(label, { icon, class, onclick })`, `grow(textarea)` | Fields and buttons: put the `el` of a field in the page, `read()` gives what is in it. A text area as tall as its text |
| `snack(text, { undo })`, `makeNotice()` | A message for a moment; a line that stays for as long as something isn't saved. In a code block `snack()` lies over your last line: take `ui.toast()` there, and a button of your own for Undo |
| `sortable({ root, item, list, zone, onDrop })`, `dragging()` | Dragging things within a list, from one to another (cards between columns) or along a row, with a mouse or a finger. The others make room, and what scrolls goes on by itself near its edges. `onDrop(node, { list, at })` says where it was let go; keys and a menu for who can't drag are yours to add, as `examples/kanban` does |
| `changesTo(…)`, `historyOf(…)` | [Changes to a code block](#slots) that aren't lost when someone types in it meanwhile, and taking them back. A change is a function from the text as it is to the text as it should be, or to null when what it is about is gone; `block.js` in `examples/parts` has all of it. `history.can('undo')`: whether there is something to take back |
| `retrying(job)`, `atMost(fn, ms)`, `pageLife({ leave, back })`, `eachAtOnce(items, fn)` | Trying again, not asking too often, and what to do when the page goes and comes back |

`kit.css` comes along with it and is in a cascade layer: whatever your own styles say wins. Its classes: `button` (with `primary`,
`tonal`, `text`, `danger`, `round`; with `aria-pressed="true"` it looks like `tonal`), `field`, `chip`, `skeleton`, `spinner`,
`notice`, `message`, `icon` and `sr`. A reset of your own (`button { color: inherit }`) wins over them too, so leave it out: the
kit has one. So does `background: …` on a button of yours: write `background-color`, or it no longer shows that it is pressed.
In a `compact` page a button beside text becomes narrower and cuts its words off when there is little room: give it `flex: none`, and
let the text wrap. Keep to one file of styles for what several pages have: in the package those come first, whatever the order of
your imports.

### Words in the app's languages

The English text is the key. Give `start()` the others, and everything is in the language that the person has chosen for the app:

```js
export const texts = {
  ja: { 'New list': '新しいリスト', 'No lists yet': 'リストはまだありません', Lists: 'リスト' },
  'zh-Hans': { … },
  'zh-Hant': { … },
};
```

Of `tn(n, '{n} card', '{n} cards')` they need only the second text. A language may also be a function that fetches its words
(`ja: () => import('./texts-ja.js')`). Without words of yours for a language, all of the module is in English. What the kit says
itself (Cancel, Undo, Delete, Save, Today…, all in `kit/words.js`)
needs no translation. A test, `texts.test.js` in the module's folder, finds what is missing or left over. Run it with
`npx vitest run --dir hello`:

```js
import { expect, it } from 'vitest';
import { checkWords } from 'notes-kit/testing';
import { texts } from './texts.js';

it('has every word in every language', () => expect(checkWords(import.meta.dirname, texts)).toEqual([]));
```

It looks for `t('…')` and `tn(n, '…', '…')`. Give it the words that get there in another way, like `t(SORTS[by])`, as a list behind
`texts`: `checkWords(import.meta.dirname, texts, Object.values(SORTS))`.

### Without anything to install

A module may also be plain files, without JSX, MUI and the kit: `index.html`, scripts and styles that go into the package as they
are. Then not even `npm ci` is needed. `examples/hello-plain` is the first module in this way:

```html
<script type="module" src="./app.js"></script>
```

```js
import { connect, notes } from './notes-sdk.js';

await connect(); // says hello to the app, which then shows this page in its own colours
const { notes: latest } = await notes.list({ limit: 5 });
```

Scripts can't be written in the page itself (see [above](#what-doesnt-work-in-the-sandbox)), and the look is up to you:
`connect()` sets the app's colours as [CSS variables](#the-look).

## notes-sdk.js

```js
import { connect, notes, labels, storage, uploads, packages, gallery, permissions, block, bar, ui, onContext, onTheme, fitHeight } from './notes-sdk.js';

const { slot, context, language, granted } = await connect(); // the app shows the page from here on; language: 'en', 'ja', 'zh-Hans', ...
const { notes: list, total } = await notes.list({ label: 'Board/To do', limit: 50 });
const note = await notes.get(list[0].id);
await notes.update(note.id, { tags: ['Board/Done'] }, { updatedAt: note.updated_at });
await notes.change(note, (now) => ({ tags: [...now.tags, 'Seen'] })); // runs again if the note changed meanwhile
await notes.create({ title: 'New card', tags: ['Board/To do'], reminder_at: '2026-12-30T09:00:00Z' });
await notes.list({ label: 'Board', nested: true, limit: 200 }); // with everything under Board/
await notes.updateMany(ids, { add_labels: ['Board/Done'], remove_labels: ['Board/Doing'] }); // one change, up to 200 notes
await labels.rename('Board/Doing', 'Board/In progress'); // on every note, with the labels under it
const all = await labels.list(); // [{ name, count }]
bar.set({ title: 'Work', actions: [{ id: 'filter', icon, label: 'Filter', onPress: openFilter }] }); // a page's title and buttons
ui.toast('Saved');
ui.openNote(note.id);
ui.navigate('/m/kanban'); // a page of the app: here your own, from a side panel (its id is connect()'s `module.id`)
ui.close(); // a side panel or a note menu action
ui.reveal(cell); // scroll the note until this element of a code block can be seen
onContext(({ code }) => draw(code)); // now, and whenever what the slot shows changes
await block.update(newCode); // a code block, while context().editable
block.draft(field.value, withIt); // what is typed in it and isn't in its text yet, and its text with that in it
await storage.set('view', { sort: 'title' }); // kept on the server for this person
const view = await storage.get('view', { sort: 'date' }); // the second value when nothing is kept yet
await storage.delete('view');
const { items } = await storage.list('order/'); // [{ key, size, updated_at }] of the keys that start with this, or of all
const { url } = await uploads.add(file); // a picture, as one of the person's files
await ui.saveFile(blob, 'Board.png'); // a picture your page made, for the person to keep
await packages.offer(zip, { name: 'water-1.3.0.zip' }); // a module your page made, for the person to save, install or ask for
const asked = await packages.asked(); // what they asked an admin for, and how that stands
const { items: decks } = await gallery.list({ kind: 'deck', query: 'kanji' }); // what others share in your module
const shared = await gallery.share({ kind: 'deck', title, description, languages: ['en'], content }); // once the person said yes in the app's window
if (permissions.canAsk('events')) live.onclick = async () => (await permissions.ask('events')) && watch(); // what only a part of it needs
notes.onChange((changes) => refresh(changes)); // [{ id, type: 'created' | 'updated' | 'deleted', updated_at }]
```

### The app bar

A page has the app's bar above it. `bar.set()` puts the page's title, its search and its buttons there. The app draws them in
its own look, with room for a finger, the names on hover and the animations, and as they fit: on a phone the search is a
button that opens over the title, and buttons without a place go into a menu.

```js
import { bar, connect } from './notes-sdk.js';

const ADD = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z'; // the outline of an icon, 24 by 24: the `d` of an SVG path
let text = '';

function draw() {
  drawList(text);
  bar.set({
    title: board.name,
    menu: boards.map((b) => ({ label: b.name, checked: b === board, onPick: () => open(b) })), // opens from the title
    search: { value: text, placeholder: 'Search this board', onInput: (now) => ((text = now), draw()) },
    actions: [{ id: 'add', icon: ADD, label: 'New card', onPress: addCard }],
  });
}

await connect();
draw();
```

Call it with everything that is in the bar whenever you draw: when nothing changed, nothing is sent. Only what you use has to
be there; without a title the bar has your module's name.

| | |
| --- | --- |
| `title` | What is on screen, like the name of a board. It is also the name of the browser's tab |
| `subtitle` | A line under it |
| `menu`, `menuLabel` | A menu that opens from the title, and its name for screen readers |
| `search` | `{ value, placeholder, onInput(text) }`. Keep the text `onInput` gives you and hand it back as `value`. Until you do, the field keeps what is typed, also when you call `bar.set()` with the old `value`, so you may wait for an answer from the server first. A `value` that didn't come from the field, like `''`, takes the place of what is typed |
| `actions` | Up to 6 buttons, the most important first: `{ id, icon, label, onPress }`, or with a `menu` instead of `onPress`. `badge` is a number on it (from 1000 on it says 999+) or up to four letters, `on` says that it is switched on, `disabled` that it can't be used. With `stay` the keyboard stays on the button afterwards, for one that is pressed again and again (then don't call `focus()` in `onPress`); otherwise it goes to your page |
| `depth`, `back` | How far the page is from your first one, which is 0. From 1 on there is a back arrow, and the back button of the phone or the browser does the same: `back()` has to go one page back, or ask something first in a dialog with `bar.cover()`. When nothing at all comes of it, pressing again leaves your module |
| `progress` | 0 to 1: a thin line along the bottom of the bar |
| `scroller` | The element that scrolls your page, when it isn't the page itself. The bar has another colour above what is scrolled |

An item of a menu is `{ label, onPick, icon, hint, checked, danger, disabled, stay }` (only the first two are needed; with
`stay` the menu stays open), `{ heading }` or `{ divider: true }`. Items and actions that are null or false are left out, so
`isMine && { … }` works.

The bar shows 6 actions, 300 items of a menu and 20 levels, and leaves out what is over that. An item without a label, like a
note that has no title, is "Untitled". Something of the wrong kind, an `icon` that isn't an outline for example, leaves the whole
bar as it was, and the browser's console says what it is.

`onPress`, `onPick` and `onInput` come as a message, not as a click in your page. What a browser allows only after a click, like
choosing a file, does nothing there (in Chrome). Open a dialog of your own from `onPress`, with the real button in it.

`bar.search()` puts the cursor in the search, for a `/` key in your page. The app does that by itself while the keyboard is
on the app.

**While you show a menu or a dialog,** the bar is outside of your page and could still be used. `bar.cover()` covers it, and
a press on it or the back button then closes what you show, the one on top first when there are several:

```js
const uncover = bar.cover('dim', () => dialog.close()); // 'dim' under a backdrop of rgba(0, 0, 0, 0.4), else 'clear'
dialog.addEventListener('close', uncover);
```

**Older versions of the app** have no bar for modules. `bar.here` is false there and everything above does nothing, so keep a
small bar in your page for them, or don't mind that it is missing. `<html>` has `data-app-bar` when there is one, for your
CSS: `[data-app-bar] .my-bar { display: none; }`. Both are known once `connect()` is done.

### What a note holds

| Field | |
| --- | --- |
| `id` | |
| `title` | Text, or null for a locked note |
| `content` | The whole text, in Markdown: only from `notes.get`, `create`, `update` and `change` |
| `excerpt` | The first 200 characters as plain text: only in lists |
| `image` | The address of the first picture, or null: only in lists. It loads when it was uploaded to Notes, or its host is in `network` |
| `tasks`, `due` | `{ done, total }` checklist items, or null; and the earliest date of an open one ("2026-12-30"), or null |
| `tags`, `color`, `pinned`, `archived` | How this person has organised the note. `color` is one of the names below, or null |
| `reminder_at` | When they are reminded of it, or null. Always null while they have Reminders off (`connect()` says so in `features`), and setting it then is refused. A reminder may repeat: this is its next time then, setting it moves only that time, and null ends the reminder |
| `updated_at`, `edited_at`, `created_at` | When it last changed in any way (for `updatedAt`), when its text did, and when it was made; ISO times in UTC |
| `permission`, `shared` | `owner`, `edit` or `view`; and whether it belongs to someone else |
| `locked` | The note is encrypted: it has no title, text, `tasks`, `due` or `reminder_at`, and modules can't open or change it |
| `template` | It is a note template. Lists leave those out, unless you send `templates: true` |

On a note shared to view (`permission: 'view'`) you can still change `tags`, `color`, `pinned`, `archived` and
`reminder_at`: those are each person's own. Only `title` and `content` are refused.

`label` in `notes.list` finds exactly that label; with `nested: true` also the ones under it. `query` looks in titles and
texts.

**Colours**: `red`, `amber`, `green`, `teal`, `blue`, `purple`, `grey`, or null for none. The server keeps any other name, and
the app shows no colour for it.

`notes.updateMany` adds and removes labels rather than replacing them, so it needs no `updatedAt` and never undoes what
was changed elsewhere. It says which notes it couldn't change in `failed`. Prefer it to many `notes.update` calls: it
counts as one of the 30 changes a minute.

### Limits

| What | How much |
| --- | --- |
| Calls | 240 a minute for each person, counted by each process of the server on its own: with two of them (the default) up to 480 get through. Plan for 240 |
| Changes to notes | 30 a minute and 1,000 a day for each person. `notes.updateMany` counts as one |
| `notes.list` | 20 notes unless you ask for more, 200 at most; go on with `offset` |
| `notes.updateMany` | 200 notes |
| `storage` | 1 MB and 1,000 keys for each person; keys up to 128 characters |
| `uploads.add`, `packages.offer` | 30 a minute and 1,000 a day for each person, together; a picture up to 25 MB, as in a note, and a package up to 10 MB |
| A code block | 100,000 characters |
| `gallery.list` | 24 things unless you ask for more, 60 at most; go on with `offset` |
| `gallery.share` | 300 KB of `content` and 6 KB of `card`; a title of 80 characters and a description of 500; 20 times a day, and 50 things for each person |
| `ui.toast` | 200 characters |
| Waiting | A call that has no answer after 30 seconds fails with `timeout`; `uploads.add` and `ui.saveFile` after 10 minutes, `packages.offer`, `gallery.share`, `gallery.report` and `permissions.ask` after 30 |

### Error codes

A call that fails throws a `NotesError` with a `message` for people and a `code`:

| `code` | Why |
| --- | --- |
| `consent_needed` | The person hasn't agreed to this permission (`err.data.permission`), or took it back |
| `not_declared` | Your `module.json` doesn't ask for the permission, or `permissions.ask` got one that isn't in `optionalPermissions` |
| `no_click` | `ui.openNote`, `ui.navigate`, `ui.reveal`, `ui.saveFile`, `packages.offer`, `gallery.share`, `gallery.report`, `gallery.remove` or `permissions.ask` without a click or a key press just before. Each press saves one picture, and the one that closed a window of the app doesn't open the next |
| `conflict` | The note changed since `updatedAt` (`err.data.note` is how it is now), or the code block did, or what is kept in `storage` (`err.data.value` and `err.data.updated_at`) |
| `locked` | The note is locked |
| `read_only` | The note is shared to view only and you sent `title` or `content`, or the block can't be changed here |
| `reminders_off` | The person has Reminders off |
| `rate_limited` | Too many calls or changes: wait a minute, or until tomorrow for the daily limit |
| `storage_full` | The value doesn't fit (`err.data.used` and `err.data.limit`, in bytes) |
| `not_a_picture` | `uploads.add` got something else than a PNG, JPEG, WebP or GIF picture |
| `too_big` | The picture is over 25 MB, or what you give to `gallery.share` is over its limits |
| `quota_full` | There is no room left for the person's files |
| `gone` | `uploads.again` for an upload that this app doesn't know, or something in the gallery that isn't shared any more |
| `not_yours` | `gallery.remove` for what somebody else shared |
| `not_here` | `packages.offer`, `gallery.share` or `gallery.report` in anything but a page |
| `busy` | A window of the app that you opened before is still there (`packages.offer`, `gallery.share`, `gallery.report`, `permissions.ask`) |
| `module_disabled`, `no_module` | The module was turned off or removed meanwhile |
| `unknown_method` | This version of Notes doesn't know the call |
| `no_bar` | Only a page has the app bar |
| `-32600` | The call to `ui`, `block`, `bar`, `packages`, `gallery` or `permissions` got something it can't use (`bar.set` says what in the console) |
| `network` | The server can't be reached |
| `timeout` | No answer came in time. The change may still have been made |
| `http_<status>` | Anything else: `http_404` for a note that is gone or no longer shared, `http_400` for a value that isn't right (the message says which) |

### The look

People choose how their app looks: light or dark, an accent colour, a tinted or a black background, a font and the text size.
`connect()` applies all of it to `<html>` as CSS variables and keeps them up to date, with `data-theme="light|dark"`, and `data-black`
where the background is black (something darker than the page can't be seen there):

- `--notes-primary`, `--notes-accent` and `--notes-primary-container`, each with the colour for what lies on it
  (`--notes-on-primary`, `--notes-on-accent`, `--notes-on-primary-container`). Under the mouse they are `--notes-primary-dark` and
  `--notes-accent-hover`; `--notes-primary-light` is a pale one
- `--notes-background`, `--notes-surface` (the app bar; `-scrolled` with something under it, `-search` for its field),
  `--notes-paper`, `--notes-sheet` (dialogs), `--notes-menu`, `--notes-border` (of a card), `--notes-hover`, `--notes-divider`
- `--notes-text`, `--notes-text-muted`, `--notes-error`
- `--notes-snack`, `--notes-on-snack`, `--notes-snack-action`: a message at the bottom, and its button
- `--notes-font`, `--notes-radius`, `--notes-ease`, `--notes-short`, `--notes-medium`

Write `var(--notes-primary)` and not the amber that the app has at first. Older versions of the app don't tell
the ones of messages, dialogs, menus and borders, nor the variants of the others: `var(--notes-menu, var(--notes-paper))`. (`kit.css`
has those of messages.) Durations are `0ms` when they prefer reduced motion.

The **text size** is the font size of `<html>`: give text, and what is as tall or wide as text, in `rem`, and both follow.

A chosen **font** may be one that devices don't have. The SDK gets its files from the app then (`host.font`), Latin letters in every weight, and
puts them into the page. Your page shows before that; only a code block waits up to 0.3 s with its height. What you measured text for, like
the labels of a chart, has to be measured again when they are there: `document.fonts.addEventListener('loadingdone', draw)`. A code block
has the font of the note that it is in, which people can choose apart from that of the app.

`onTheme(fn)` tells you of every change, and `theme()` what it is now: `{ mode, colors, look: { accent, tinted, black }, font, textSize, radius, motion }`,
for a canvas or anything else that CSS doesn't reach.

## Storage

With the `storage` permission a module keeps small JSON values on the server, by key: up to 1 MB and 1,000 keys for
each person, keys up to 128 characters. They are the same on all the person's devices, and no other module or person
sees them. The last write wins, so keep things that change on their own under keys of their own.

Two devices may have your page open at once. To write over nothing that you haven't seen, say what you read:

```js
let { value, updated_at } = await storage.entry('board'); // both null when nothing is kept
value = change(value);
try {
  ({ updated_at } = await storage.set('board', value, { updatedAt: updated_at }));
} catch (e) {
  if (e.code !== 'conflict') throw e;
  ({ value, updated_at } = e.data); // what another device kept there meanwhile: put yours together with it and try again
}
```

What you `set` in a `pagehide` listener still arrives when the person goes to another page of the app and your frame is taken
away, though you won't hear the answer. When they reload the browser's tab or leave the app, it may not. So save soon after
each change, and use `pagehide` only for the last moment.

They stay while the module is off, and are deleted when the person deletes them (**Settings › Features**) or an admin
removes the module. So start from defaults when a key is missing. The app's **Export notes** has only notes; what modules
keep is in the server's own export (`GET /api/export`, as `modules/<id>.json`) and in its backups.

## Pictures

With the `uploads` permission, `uploads.add(file)` makes a picture one of the person's files, like the ones in their notes: it
counts towards their storage and is listed in **Settings › Storage**, which names your module. It gives `{ id, url, width, height,
size, mime_type }`. Big photos are made smaller on the way, unless the person switched that off. Show the picture with its `url`,
or a small copy of it with `?w=320` or `?w=960` added; with `crossorigin="anonymous"` on the `<img>` you can also draw it on a
canvas.

Keep the `url` in your `storage`, or put it in a note. A file that nothing uses any more is deleted after a while, so there is
nothing to clean up: just let go of the `url`.

The app goes on with an upload when the person leaves your page meanwhile, but its answer finds nobody. So give it an `id` of
your own, keep that id in `pagehide` while there is no answer, and ask for it the next time:

```js
uploads.add(file, { id: 'p1' }).then(({ url }) => { /* keep the url */ });
addEventListener('pagehide', () => storage.set('late', ['p1'])); // what has no answer yet
// …and when the page is opened again:
const { url } = await uploads.again('p1'); // rejects with code "gone" when the app was closed meanwhile
```

`ui.saveFile(blob, name)` goes the other way: it hands the person a PNG, JPEG or WebP picture that your page made. It is saved
with their downloads; an iPhone or iPad asks where it should go, as only that can put it among the photos. The answer is
`{ saved, shared }`: `saved` is false when they changed their mind, and `shared` is true when they chose where it goes. That may
have been a chat, so don't say then that it was saved. It needs no permission, but a click or a key press just before.

## Asking later

What is in `permissions` is asked for before your module opens: without all of it nobody gets in. When only a part of it needs something,
list that in `optionalPermissions`. People get in without, and your module asks when they want that part:

```js
await connect();
button.hidden = !permissions.has('notes.read') && !permissions.canAsk('notes.read');
button.onclick = async () => {
  if (await permissions.ask('notes.read')) fillFromNotes();
};
permissions.onChange((granted) => show(granted)); // also when they take it back, in Settings
```

- `permissions.ask` opens a window of the app, with the app's words for what you ask for. Say on your page, before, what it is good for:
  the window can't. Several (`permissions.ask('notes.read', 'labels.read')`) come in one window, which answers for all of them together.
- It gives `true` when all of them are allowed, also when nobody had to be asked, and `false` when they said "Not now". Then go on without, and don't ask again by
  yourself: leave the button where it is.
- It works just after a click or a key press (`no_click`), for what is in `optionalPermissions` (`not_declared`), and one window at a time (`busy`).
- People see what your module may ask for before they install it, and can switch each one on and off in **Settings › Features**. So look with
  `permissions.has` each time, or listen with `permissions.onChange`. A call without it fails with `consent_needed`.
- In an app that is too old for this, `has` and `canAsk` are false and `ask` fails with `unknown_method`.
- When a later version moves one from `optionalPermissions` to `permissions`, it counts for those who allowed it; the others are asked before it opens.

## Modules that make modules

With the `packages` permission, a page may offer a module package that it made: a zip of up to 10 MB, as a `Blob`. It can't save or
install anything itself. The app opens a window that says what the server found in the zip: its name and version, what it asks
for and where it shows, or what is wrong with it. There the person saves the zip, installs it if they are an admin, or asks an admin for it if they aren't.

```js
button.onclick = async () => {
  const { saved, installed, asked } = await packages.offer(zip, { name: 'water-1.3.0.zip' });
  // once the window is closed. saved: they saved the zip; installed: the version that an admin installed, or null;
  // asked: the version that somebody who is no admin asked for, or null (an older app leaves it out)
};
```

It works only in a page (`not_here`), just after a click or a key press (`no_click`), and one window at a time (`busy`). So have
the zip ready, or make it within a few seconds of the press.

What was asked for waits in **Admin › Features** until an admin installs or declines it. The app tells the person, and your module can say it too:

```js
const list = await packages.asked().catch(() => []); // (`unknown_method` in an older app)
// [{ id, name, version, state: 'waiting' | 'installed' | 'declined', answer, asked_at, decided_at }], the newest first
```

It is only what came from your module, and `answer` is what the admin wrote. Look when your page opens or is looked at again, not on a timer. In the
[preview](#the-preview) you can ask too, and answer in the console: `preview.decide('water', 'declined', 'Not before March')`.

Such a module may also run scripts from `blob:` addresses, to try what it makes in a frame of its own inside its page:
`<iframe sandbox="allow-scripts" srcdoc="…">`. That frame has no origin either, and may load and reach no more than your page.
Other modules can't run scripts that aren't in their package.

`examples/module-maker` is such a module: people lay out screens in it, join blocks or write code, translate, try it and pack it.
The guide inside it says what each method of the SDK and the kit does, with an example for each.

## Sharing with others

With the `gallery` permission, people can pass on what they made in your module to others on the same server: a deck of cards, a board, a design. Each module has a gallery of its
own, for everybody who has the module on and allowed this. What is shared is a copy: nobody gets at what the person has, and who took something keeps it, whatever happens to the original.

```js
const { items, total } = await gallery.list({ kind: 'deck', query: 'kanji', sort: 'popular', limit: 24 }); // cards for a list, without what is in them
const item = await gallery.get(items[0].id); // with its `content`
open(check(item.content));
await gallery.take(item.id); // once the person has their copy, so that others see how many took it

button.onclick = async () => {
  const shared = await gallery.share({ id: deck.shared?.id, key: `deck-${deck.id}`, kind: 'deck', title: deck.name, description: '', languages: ['en'], card: { color: deck.color }, content: deck });
  if (shared) keep({ ...deck, shared }); // { id, revision }, or null when they changed their mind
};
```

- `kind` is a word of yours (`deck`, `plan`), `card` what you draw it from in a list, and `content` the thing itself. Both are JSON that only your module looks into.
- **Nothing is shared without the person.** `gallery.share` opens a window of the app, where they see who will find it, can change the title and the description, and press **Share**. So fill in
  both as well as you can, and say before what goes along that they may not think of: names, comments, pictures. `languages` are those that it is written in, the one of the title first;
  `title_localized` and `description_localized` have the others, as in [`module.json`](#other-languages).
- **What comes out of it was made by somebody else**, perhaps with an older or a newer version of your module (`made_with`). Check it like anything from outside, never put a text of it in
  your page as HTML, and say what it does before it does it. `author` is the name of the person.
- To share a newer one, send the `id` that you got. It takes the place of the one before, with the same link and the same `takes`, and its `revision` goes up by one. Keep `{ id, revision }` of what was taken with the copy:
  when the list has a higher one, you can offer it. Nothing changes by itself.
- **`key` is your own name for it**: up to 64 letters, numbers, `-` and `_`. What the person shared under the same one before is replaced too, without an `id`. So it isn't there twice when the connection
  broke just as they shared it, or when your page was open in two tabs.
- **A link to one of them** is `/m/<your id>?gallery=<id>` in the app. Your page then gets `{ gallery: id }` as its `context()`, and shows that one. Admins come this way from a report, to something that
  is hidden too, so a module with a gallery has to do it. Use `onContext`, which runs at once and again when another link is followed.
- `gallery.list({ mine: true })` has what the person shares themselves. `hidden` there means that an admin hid it from the others. `gallery.remove(id)` takes one of these out, right after a press: ask before.
- `gallery.report({ id, title })` opens a window where they tell the admins what is wrong with something. Give each thing that isn't theirs a button for it. Admins look at it in **Admin › Marketplace**, under **From modules**, where they can hide and delete things.
- It is gone when the person's account or your module is, and with `gone` when it isn't shared any more by then. `share` and `report` work only in a page (`not_here`). In an older app all of it fails with `unknown_method`, and
  a server that is older doesn't take a module with this permission.

In the [preview](#the-preview) all of this works too, with what you put into `gallery.samples.js`, and a link is `/app/m/<your id>?gallery=shared-1` there.

## Hearing about changes

With the `events` permission, `notes.onChange` runs while the page is open, about a second after a note changes
anywhere: in the app, on another device, by someone it is shared with, or by an AI app. It says which notes, not
what is in them. Your module's own changes come back too, with the `updated_at` your call returned.
A person's own labels, colour and reminder on a note shared with them don't change its `updated_at`, so look again at
`shared` notes whatever it says.

While someone types, changes come every second or so. Don't call the server for each of them: wait a few seconds
between refreshes, as `atMost()` of [the kit](#the-kit) does.

## Webhooks

A webhook tells a server of yours when notes change, also while nobody has the app open:

```json
"permissions": ["notes.read", "webhooks"],
"webhook": {
  "url": "https://hooks.example.com/notes",
  "events": ["note.created", "note.updated", "note.deleted"],
  "include": "note"
}
```

- `url`: https, on a public address. Redirects aren't followed.
- `events`: all three when left out.
- `include`: `ids` (the default) says only which note; `note` sends the note as `notes.get` returns it and also needs
  `notes.read`. Locked notes go without title and text either way.

Messages go out only for people who have the module on and agreed to it. The consent screen names your host and says
whether notes go along, so a version that changes either asks everyone again.

```json
{
  "type": "note.updated",
  "timestamp": "2026-12-26T03:58:00Z",
  "data": { "module": "kanban", "person": "5f0c1e9a7b2d4c6e8f013579", "note": { "id": "…", "title": "…", "content": "…", "tags": [], "updated_at": "…" } }
}
```

`person` tells people apart without saying who they are; it stays the same for your module. A note shared between
two people who use the module gives a message for each. Edits are gathered: a message goes out 10 seconds after the
last one, at the latest a minute after the first, with the note as it is then.

Messages follow [Standard Webhooks](https://www.standardwebhooks.com), so its libraries can check them: the headers
`webhook-id`, `webhook-timestamp` and `webhook-signature` (`v1,` and the base64 HMAC-SHA256 of
`<id>.<timestamp>.<body>`). The admin finds the signing secret, a test button and the latest error in
**Admin › Features › Webhook**. Check the signature before you trust a message; `examples/webhook-receiver.mjs` is a
small server that does.

Answer with any 2xx within 10 seconds, and do slow work afterwards. Anything else is tried again after 30 seconds,
2 minutes, 10 minutes, 1 hour and twice 4 hours, then given up; 410 gives up at once. A message can arrive twice, so
remember each `webhook-id` for a day.

## Packing

```sh
node module-sdk/pack.mjs module-sdk/examples/kanban    # -> kanban-<version>.zip
```

A module that uses JSX, MUI, the kit or another library is joined first: each page gets one small script, what several pages use
is in one file for all of them, and nothing that isn't used goes along. Files with JSX in them end in .jsx. A page needs no
.html of its own: `panel.html` in `module.json` stands for `panel.jsx` (or `.js`) in an empty page with `<div id="root">`. Make
the .html file when you want something else in it. Files that your scripts only name while they run (`fetch('words/en.txt')`) go
in a folder `public`, and are in the package without that part of their name, so none may be called like a page or like
`js/index.js`. Libraries of your own are installed with npm in the folder of the module; React and MUI are always those of this
repository, as there can be only one of each. The licences of what went in come along in `licenses.txt`, those of fonts too when
they lie beside them (`OFL.txt`, `LICENSE`). Packing ends with how much each page fetches to open: a code block should stay
small, because a note can have ten.

Any other module goes in as it is, with the current `notes-sdk.js` added.

Either way the package is checked: with something in it that the server would refuse there is no zip, and mistakes that would
install and then do nothing (a script in a page, a file that isn't there) are listed. So are texts of `module.json` that lack a
language which others there have. Hidden files and .md files are left out, and so are tests (`*.test.js`), what only the preview shows (`*.samples.js`), `node_modules` and
earlier zips.

Packages may hold .html, .js, .mjs, .css, .json, .svg, .png, .jpg, .webp, .gif, .ico, .woff2, .wasm, .txt and .map files, up to
10 MB zipped, 25 MB unpacked and 500 files. Name them with the letters a to z: the server doesn't find `größe.png`.
`module.json` may be up to 100 KB with all its translations: it goes to the app of everyone, each time it starts.

## Small examples

| | |
| --- | --- |
| `examples/hello` | [The first module](#your-first-module), in React and MUI |
| `examples/reading-list` | Books to read: two pages, the app bar with a search, a menu, dialogs, Undo, what is kept, a side panel, four languages and a test. The one to start from |
| `examples/parts` | Every part of the kit that works without React, and a code block that can be changed |
| `examples/hello-plain` | The first module as plain files, without anything to install |

## Example: Kanban

`examples/kanban` is a full size module on [the kit](#the-kit) without React: boards of notes. A board is a label (`Work`),
its columns are labels under it (`Work/Doing`), and a card is a note with a column's label, so everything also makes sense in
the rest of the app and stays when the module goes.

It uses every slot: a page (`index.js`), a ` ```kanban ` code block (`block.js`), a side panel with the note's
board and column and what else is there (`panel.js`), and an "Add to board" menu action (`action.js`), which only opens a
dialog when there is something to choose.

A block's text is a list: other lines name columns, lines starting with `- ` are cards, `- [x]` is a ticked one and
`📅 2026-12-30` at the end is its date, as everywhere in Notes. In a note that can be edited, cards can be dragged,
ticked, typed in and added right there, and Ctrl+Z and Ctrl+Y take that back and bring it back.

On the board page the arrow keys go from card to card, and with Shift they move one. Enter opens the note, M the card's
menu, F2 types a new title, Delete archives, N adds a card and / searches.

Where to look, for a module of your own:

| File | What it shows |
| --- | --- |
| `board.js`, `lanes.js`, `checklist.js` | The rules, without a page or the app, so `kanban.test.js` can test them (`npx vitest run module-sdk`) |
| `store.js` | Reading and saving: a change to the boards is a function, made again on the newer ones when another device was faster (`updatedAt`) |
| `state.js` | Drawing first and saving after: changes to one note in turn and others at once, following changes made elsewhere, and how the page looks with `kept()` |
| `actions.js` | Every change to a board, each with its undo; what can't be saved stays on screen to try again, and a note opens once all is saved (leaving the page drops calls that haven't left) |
| `index.js`, `columns.js`, `cards.js` | Drawing again without losing the focus or what is being typed: `keepFocus`, `place` and `refill`. Cards slide to their places once they were dragged (`sortable`) or moved with the arrow keys: `notes-kit/slide` |
| `menus.js` | Menus and dialogs of the kit: one menu inside another, a row of colours of its own, and looking a card up again once the answer is there |
| `block.js` | A code block that several people change at once, with `changesTo` and `historyOf`; what was typed is never dropped |
| `toolbar.js` | The boards, the search and the filters in the app bar, and in a bar of its own where the app is older |
| `texts.js`, `texts-*.js` | Texts in the app's language, each fetched only where it is spoken, with English as the key |
| `colours.css`, `drag.css` | The colours of columns and notes, and how what is dragged looks, for the pages that need them; the rest of the look is the kit's |

What is kept with `storage`: `boards` (names, columns, colours, limits), `order/<board>` (the order of the cards) and
`view` (the open board, folded columns).

## Example: Flashcards

`examples/flashcards` turns lines in notes into cards and asks each one again shortly before it would be forgotten.
Cards live in the notes, in ` ```flashcards ` blocks:

```
bonjour :: hello            a card: the front, then the back
le chat ::: the cat         asked both ways, so it counts as two cards
漢字[かんじ] :: characters    a word with its reading, which shows above it once it is answered
Paris is in {{France}}.     a sentence with a gap; {{France|a country}} has a hint
東京{{に}}行く。 :: I go to Tokyo.   what comes after the :: shows with the answer
Q: What is a haiku?         a card over several lines, up to the next empty line
A: A poem of three lines:
5, 7 and 5 syllables
```

A note with such a block is a deck, and its headings are the deck's topics. The page (`index.js`) has the decks, a page
for each with a search, filters and a dialog for every card, the statistics, and the studying: by thinking of the
answer, choosing from four, or typing it. The code block (`block.js`) lists the cards and changes them right there (half
a card is kept, too, as a line that a press goes on with), and the side panel (`panel.js`) does the same for the open note,
studies it, and offers to make cards of tables and "word - meaning" lines it finds there.

What a person has learnt, and how they study a deck, is kept with `storage`, one value for each deck, never in the note,
so people who share a note each have their own progress. A changed card keeps its progress.

Elements, buttons, dialogs, menus, the message with Undo, undo in the block, dates and trying again come from
[the kit](#the-kit), without React; the files here are what is special about cards.

The parts that decide things are plain functions with tests beside them (`*.test.js`, which aren't packed; `npm test`
runs them):

| File | What it does |
| --- | --- |
| `cards.js` | Reads cards out of a note's text, writes, changes and removes them there |
| `fsrs.js` | When a card comes back, with the default weights of FSRS version 6, the same times as [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) |
| `session.js` | One sitting: the order of the cards, what an answer does, undo |
| `decks.js` | Finds the decks, keeps the progress and settings, saves them and tries again when that fails |
| `answers.js`, `kana.js`, `maths.js` | Whether a typed answer is right, three wrong ones to choose from; kana and readings; numbers and sums, so 12.5 is 12.50 |
| `import.js` | Cards out of text, CSV and Anki's text files |
| `figures.js` | The numbers of the statistics |
| `speech.js` | Which language a text is in and which of the device's voices reads it aloud |
| `words.js`, `texts.js` | What it writes in a way of its own (when a card comes back, what went wrong), and its texts in the other languages; `words.test.js` checks them with `checkWords` |

These draw, and are shared by the page, the panel and the block:

| File | What it draws |
| --- | --- |
| `study.js` | A sitting: another way to answer goes in here |
| `home.js`, `deck.js`, `stats.js` | The three pages. `index.js` goes from one to another; a page is `{ node, draw, bar, back, leave }`, where `bar()` is what it has in the app bar |
| `cardlist.js` | A deck's cards with search and filters, drawn a screen at a time |
| `fields.js`, `cardform.js`, `form.js`, `settings.js` | A card's fields, its dialog, adding and importing, the settings |
| `rich.js`, `parts.js` | A card's text with its pictures, code, readings and gaps; chips, meters and headings |

## Example: Tables and charts

`examples/tables` lets notes calculate, with three blocks that each keep their text readable without the module.

` ```table ` is a table with formulas, in the cells, in the names of columns and in rows under a line:

```
Item | Price | Qty | Total = Price * Qty     every row works this out, unless it has something of its own
Rice | $4.50 | 2
Eggs | $3.20 | =1 + 1                        a formula in one cell; \= is only the sign
---
Total | | | =sum                             rows under a line stay at the bottom; a lone =sum is everything above it
chart: columns                               settings: chart, x, y, sort and show
```

Formulas use the names of the columns (`Price * Qty`, `[2024]` for a name that isn't a word) or the cells (`B2`,
`B2:B4`), `+ - * / ^ &`, comparisons, percentages (`Price + 9%` is 9% more), dates, and these functions: `sum`,
`average`, `median`, `min`, `max`, `count`, `product`, `stdev`, `countif`, `sumif`, `averageif`, `round`, `roundup`,
`rounddown`, `floor`, `ceil`, `abs`, `sqrt`, `mod`, `percent`, `if`, `and`, `or`, `not` and `today`. The words for
totals work in Japanese and Chinese as well (`=合計`).

Amounts keep their unit: `$4.50 * 2` is `$9.00`. Of the same kind of measure, one is turned into the other (cells with
45 min and 1 h add up to 1.75 h, 500 g and 1 kg to 1.5 kg); what doesn't go together, like $ and €, is a mistake and
says so. A cell that looks like a number but isn't read as one has a dotted line under it, because totals leave it out.

` ```chart ` is the same text and the same page, with the chart in front. A chart has six kinds (columns, bars, line,
area, pie, dots, and the first two and area also stacked); `x` is the column with the labels and `y` the columns to draw.
Without these settings it chooses by itself. Columns that count different things, or plain numbers of very different size, get
a plot each and never a second scale. Rows with the same label are added together, except for percentages, temperatures and
speeds, and a row that is the total of the others isn't drawn.

` ```calc ` is a paper with a calculator in it. Each line has its result beside it, and words without a sum stay words:

```
Rent = 1,200              a name to use further down
Food: $85 * 4
Left = 2500 - Rent - Food
20% of 350
# Trip                    a heading: total starts afresh
total                     everything above it; average, median, min, max and count, too
```

The side panel (`panel.js`) lists the note's tables, turns a Markdown table into one that calculates and back again, and
has every way to calculate with an example.

A formula is read into a tree and worked out from that. Nothing in it ever runs as code. These parts decide things and have
their tests beside them:

| File | What it does |
| --- | --- |
| `formula.js` | Reads a formula and works it out. A new function goes in `FUNCTIONS`, with a line in the panel's list (`guide()` in `mdtables.js`) |
| `numbers.js` | Numbers with their unit: reading them the way people write them, writing them in the person's language, calculating |
| `units.js` | Which units are money, percentages or measures, and what turns one measure into another. A new measure goes in `KINDS` |
| `marks.js` | The bold, code and links that a cell may have |
| `sheet.js` | Reads the table's text, works out all of it, and makes each change: a cell, a row, a column, sorting, a total |
| `sums.js` | The same for the lines of a calculation |
| `chartdata.js` | What a chart shows of a table: which columns, the scale, the parts of a pie |
| `mdtables.js` | Finds the tables in a note and turns one kind into the other |

And these draw, with [the kit](#the-kit) without React:

| File | What it draws |
| --- | --- |
| `block.js` | The page of the table and chart blocks: the bar with its buttons, messages, what happens with a change. Changes to the text and undoing them are the kit's `changesTo()` and `historyOf()` |
| `grid.js`, `field.js`, `menus.js`, `rich.js` | The table with selecting, keys, copying and dragging; the field one types in, with suggestions; the cards of a column and a row; a cell's bold, code and links |
| `chart.js` | The chart, as SVG, with its settings and a tip for the pointer and for the arrow keys. A new kind goes in here and in `chartdata.js` |
| `calc.js`, `panel.js` | The calculation block and the side panel |
| `i18n.js`, `texts-*.js` | The texts in the app's languages, what is wrong with a formula in words, and how numbers are written. `texts.test.js` finds a text that has no translation |
| `base.css` | What all three pages have over the kit's styles: the colours for paper, above all |

A note can hold many blocks, and each of them fetches its page anew. So each page has one script of its own, what two of them
need is in a file that both load, and a language's texts are only fetched for that language. A block draws before these texts
are there, so that it has its height at once: `start()` calls `run()` first and `again()` once the words have come.

## Example: Mood garden

`examples/mood-garden` is a diary of one tap a day. Say how a day was, and a plant grows for it: mushrooms for a rough one,
bluebells, daisies, a tulip, and a sunflower for a great one. A month is a garden with a hill for each week, a year is twelve
small ones, and the more days have a plant, the more animals come. It is day there in the light theme and night in the dark
one.

It is the example for a module that has nothing to do with notes: one page and one permission, `storage`. It can't read
notes, and what a person says of their days is in none of them, where sharing a note could show it to others.

A day ends at four in the morning, as in Flashcards. The arrow keys go from day to day, Page Up and Page Down from month to
month, and a finger can pull the garden aside. The title and the buttons are in the app bar (`bar.set`), so it needs a
version of Notes that has it.

What is kept with `storage`: a value for each month, `m:2026-12`, with the mood and the words of each of its days and when
each was changed. The last write under a key wins, so two devices could undo each other's changes. `store.js` shows how to live
with that: copies of a month can be put together in any order (the later mood counts, and so do the later words), an old copy
is read again before it is written over, and a device that misses its own change on the server sends it again. What has to
wait for that reading is noted down first under a key of its own, `n:2026-12-27`, because the page may be gone by then.

The plants aren't kept: each follows from its mood and its date, so it looks the same everywhere, and the animals follow from
the number of days.

| File | What it does |
| --- | --- |
| `moods.js` | The five moods, and the plant of each. |
| `plants.js`, `visitors.js`, `land.js` | The drawings, as SVG made from numbers: a plant from its date (`random.js`), the animals and when they come, the hills of a month for any size. The colours of the land are in `garden.css`, by day and by night. `picture.js` puts a drawing on the page |
| `garden.js` | The garden on the page: a button for each day, growing, swaying, the butterfly, keys and swipes |
| `store.js` | Reading and saving months: at once on screen, tried again until it is saved, two devices put together |
| `days.js`, `figures.js` | Days, weeks and months without time zones and how they are written, and counting them |
| `month.js`, `day.js`, `year.js` | The month with its cards, the card of a day, and the year |
| `app.js` | Starts, reads, changes pages and says what is wrong |
| `texts.js` | The texts in the app's languages. `texts.test.js` finds one that has no translation |

What isn't the garden's own comes from [the kit](#the-kit), without React: elements, buttons, messages with Undo, the line that
says what is wrong, and noticing a new day.

A new animal is one more entry in `VISITORS`, a new language one more list in `texts.js`.

## Example: Sticker board

`examples/sticker-board` is a board without edges for stickers, drawings, photos and a few words. Things are moved, turned and
made bigger with one finger, two, a mouse or the keys, and stick with a small bounce. There are 95 stickers in six sets, every
emoji, twelve papers, and as many boards as one likes. The whole board can be saved as a picture.

It is the example for the permission `uploads`, for `ui.saveFile`, and for a page that two devices change at the same moment.

A thing on the board is a few numbers and what it is: `{ kind, x, y, turn, size, z, … }`. `kinds.js` says for each kind how big
it is and what it consists of (its parts: a picture, a shape, a line of words). From the same parts `parts.js` makes elements for
the board and paints a canvas for the picture, so both always look the same. A new kind of thing is one more entry there.

What is kept with `storage`: the list of boards in `boards`, each board in `b:<id>`, and in `view` which one was open and which
stickers were used last (that one with `kept()` of the kit). Each thing says when it was changed last. `store.js` writes a board only over what it has seen (`updatedAt`); when another device was
faster, it puts the two together, thing by thing, and tries again. What was taken away is remembered for three months, so that a
device that slept doesn't bring it back. `store.test.js` lets three devices do anything at random and checks that they end up
the same.

A drawing is kept as smooth curves in few letters (`strokes.js`): a line of the hand becomes a few Bézier curves, and those are
packed as text. A photo is on the board at once and is uploaded meanwhile; until then it isn't sent to other devices.

| File | What it does |
| --- | --- |
| `app.js` | Starts, reads, says what is wrong; the boards and the app bar |
| `page.js` | The open board and everything around it. The parts below don't know each other; they meet here |
| `store.js`, `merge.js` | A list of things that several devices change, kept under one key, and a thing that was changed on two of them |
| `board.js` | The things of the open board in their order, every change to them, and undoing it |
| `geometry.js` | Places on the board and on the screen, turning, and finding a free place for something new |
| `canvas.js`, `selection.js` | The board on the screen: moving over it, coming closer, what is under a finger; the outline and the buttons of a thing |
| `gestures.js`, `carry.js` | What fingers, the mouse and the wheel do, on the board and out of the tray |
| `kinds.js`, `parts.js`, `art.js` | What a thing looks like, on the page and in a picture; the white edge of stickers |
| `packs/` | The stickers. Its `README.md` says how to draw one |
| `draw.js`, `strokes.js` | Drawing by hand, and lines as curves |
| `photos.js`, `shrink.js`, `picture.js` | Adding photos, and saving the board as a picture |
| `tray.js`, `papers-panel.js`, `panel.js`, `wordsform.js` | The panels, and the dialog for writing words. The other dialogs and the message at the bottom are the kit's |
| `papers.js`, `colours.js`, `emoji.js`, `writing.js` | The papers, by day and by night; colours; emoji; lines of words |
| `texts.js`, `trouble.js` | The texts in the app's languages, and what errors mean here. `texts.test.js` finds a text that has no translation |
| `page.css` | What only a board has. Colours, buttons, dialogs, fields and the message come from the kit |

A new set of stickers is a file in `packs/`, a new paper one more entry in `PAPERS`. The handwriting is
[Mali](https://fonts.google.com/specimen/Mali), under the SIL Open Font License (`fonts/OFL.txt`, which goes into `licenses.txt` of the package).
