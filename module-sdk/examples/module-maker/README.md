# Module maker

A module that makes modules. People lay out screens, add actions with blocks or code, translate, preview beside their work, and export a package that the
app installs. It is a full size example for the React half of [the kit](../../README.md#the-kit), and the only one that uses `packages.offer()`, `packages.asked()` and the [gallery](../../README.md#sharing-with-others).

```sh
node module-sdk/preview.mjs module-sdk/examples/module-maker            # try it while you change it
node module-sdk/preview.mjs module-sdk/examples/module-maker --packed   # the same as it is packed, with the app's content policy
node module-sdk/pack.mjs module-sdk/examples/module-maker               # the zip
npx vitest run module-sdk/examples/module-maker                         # the tests
```

## How it hangs together

```
project ──► model/generate.js ──► files of a module ──► pack/build.js ──► zip ──► the app's window (packages.offer)
   ▲              ▲                       │
   │              └ blocks/generate.js    └──► preview/player.js ──► a frame that runs them
home, layout, blocks, code, words, details
```

The code has names of its own for what people see under another: a part is a *component*, data is a *variable*, things are *records*, a sum is a *formula*, words are
*translations*, packing is *exporting*, and own parts are *My components*. What people write in code stays as it was: `part('add')`, `data.glasses`.

- **A project** is one plain object that is never changed in place ([`model/project.js`](model/project.js) says what is in it). All changes are functions there: they
  take a project and give a new one. So undo is going back to an earlier one, and each view only draws what is different.
- **What a module does** is always code in the end. Blocks are saved as Blockly saves them, and `blocks/generate.js` writes the code for them, as a person would. It reads the
  saved blocks and needs nothing of Blockly, so packing, the preview and the tests work without it.
- **Code as blocks** is `blocks/read/`. `tree.js` makes of code what it means, `patterns.js` asks the writers of the blocks what each kind becomes and looks for that in it, and `values.js` and `statements.js`
  do those that hold others. Nothing is only thought to be right: the blocks are written as code again, and both trees have to mean the same (`same.js`; `does.test.js` runs both). Where they don't, that place stays code, in a
  block of its own, and the rest becomes blocks. `blocksFrom()` does it for a file, `withBlocks()` for a project. `logic/turnToBlocks.jsx` asks before anything stays code, and says why when all of it does.
- **An AI app can write one.** Nothing is sent from here: the person copies a request, and pastes the answer. `describe/ask.js` makes the request, out of the catalogue and the guide. The answer is files, each after a line
  with its name (`describe/format.js`), and `describe/files.js` writes a project in the same way, for a change of it. `describe/read.js` makes a project of them with a kind eye: names, looks and icons that only
  nearly fit are put right, code at a wrong place goes to its screen (`describe/strays.js`, `describe/atScreens.js`), and what has to be left out is told. `describe/result.js` has all that there is to know of an answer, in one call, `describe/wrong.js` the text to send back when something
  isn't right, and `describe/changes.js` what is different from before.
  Its windows are `describe/DescribeSheet.jsx` for a new module and `describe/ChangeSheet.jsx` for an open one. Both only say what is asked for and what becomes of the answer: the steps, the field and the
  preview beside it are `describe/TalkSheet.jsx`. What goes on between the two apps is a talk (`describe/talk.js`). It outlives its window, and one is kept in the storage under `describe`, as phones throw a page
  away while somebody is in another app. `describe/answer.js` makes of a talk what the window shows, with each answer laid over those before it (`describe/laid.js`), and `describe/requests.js` the texts for the
  clipboard. It is fetched as the window opens: between the press and the clipboard nothing may be waited for.
- **What made modules run on** is `made/`: data, the parts on a screen, sums in texts, messages, translations. It is plain JavaScript on the kit, joined into one `kit.js`
  (`standalone/made.js`), which goes into every package. The preview runs the very same file. A module with one of the large parts gets `standalone/made-all.js` instead, which has
  those too, so that no other module is larger for them (`pack/kitFiles.js`).
- **A part of one's own** is a small project: one page, its screen `main` with the part and nothing else, and only the data, screens, pictures, files and words that it uses. So everything that works on a
  project works on it. `model/own.js` takes one out of a project (a copy, cut down), `model/putOwn.js` puts it into another (names become others until none meets one that is there, then the two are laid
  together). What a screen does is taken and joined in pieces, each handler and each function one: `model/pieces.js` for blocks, `model/ownCode.js` for code, which is only fetched where there is some.
  Code that comes to a screen with blocks is made into blocks (`blocks/read/`), and only where that can't be done the blocks there become code, which is asked first.
  They are kept like the projects (`state/parts.js`: a key for each and one for the list). `layout/SavePart.jsx` is the sheet that saves one, `layout/OwnTiles.jsx` has those in the list of parts, and
  `layout/putting.js` puts one in: what has to be asked is asked first, and then all of it is one step.
- **The preview** is an empty frame without any rights inside the maker's own. `preview/host.js` plays the app for it, with made-up notes (`preview/store.js`); `host.test.js` holds it against the
  app's real bridge. A new version starts unseen over the old one and takes its place once it has drawn, so nothing flashes, and a mistake doesn't take the last good one away.
- **One's own notes** in the preview are only read. `preview/realNotes.js` stands between the module and the app: of the app it asks `notes.list`, `notes.get` and `labels.list`, and never anything else. A
  note that is changed is brought into a second made-up server which holds only such notes, and the lists of the app are put right by what is in there, so to the module all of it looks as if it had been
  saved. `preview/realNotes.test.js` compares that with a server which really changes its notes, and the one behind byte for byte. The permissions are optional ones of the maker, asked for when somebody
  chooses it (`preview/ownNotes.js`). Code from elsewhere isn't given them: `canReadNotes()` below says when, and `store.useMine()` refuses on its own, too.
- **Watching it run**: with "Trace" switched on, `code/marks.js` puts a call (`__at(12)`, `__saw(13, …)`) before each statement of the screens and files when they are made ready for the frame, and
  never into a package. `standalone/watch.js` counts them there and sends at most every 50 ms what ran, so an endless loop costs no more than any other. `preview/trace.js` makes of it what people see: events
  with their steps (`preview/Steps.jsx`), and what lights up in the blocks (`blocks/editor/lights.js`) and in the lines of code (`code/runs.js`), one after the other. Which block a line comes from is what
  `codeOf()` says. The tab "Variables" works without marks: `standalone/watch.js` hands out `kit.data` and sets it, so a change by hand goes the way of any other. All of this is fetched when it is first used.
- **Where it came from**: what is in a project and wasn't made here is in its `from` (`model/from.js`). Code from somebody else could pass on what it reads, so
  `canReadNotes()` says whether a project may ever see somebody's real notes. Blocks can't do that, and `blocks/fields.test.js` holds it: no field of any block becomes code.
- **The gallery** is the one of the app, with the kinds `module` and `part`: the content is a project, packed as it is saved (`state/packed.js`), and the card has its icon, colour and places. A part is one
  of one's own parts. `gallery/opened.js` makes a project of what came, or says why it can't (a newer maker, broken): nothing of it is trusted. `gallery/LookPage.jsx` runs it in the preview with made-up notes
  only, in a store of its own, and not by itself when it held up the page the last time (`gallery/looking.js`), so that it can be reported. `gallery/take.js` makes the copy, with `from` and an id of its own.
- **Sharing**: `gallery/share.js` makes what goes out. `gallery/inside.js` finds what may be private in a project (keys, e-mail addresses, websites, pictures, what the data starts with) and leaves out what
  nobody else has a use for or would think of: comments, the names of files that were opened, its id, and what it is called and does, which the person may still write anew in the app's window (`opened.js` takes both from
  the item). Pictures lose where they were taken (`model/bare.js`), in a package too. Only when there is something, or when it is shared already, `gallery/ShareSheet.jsx` comes before the app's own window. What is known of it, `shared: { id, at, said }`, is in the
  card of the list, not in the project: a copy isn't shared.
- **Saving**: `state/store.js` has a key for each project in the module's own storage (1 MB for each person, so they are packed tightly) and one for the first page.
  `state/saver.js` saves a moment after the last change. Of two devices that changed the same project, the one before goes under "Earlier versions".

## Where things are

| Folder | |
| --- | --- |
| `index.jsx`, `ProjectPage.jsx` | The pages, and what one works on a module with: tabs, undo, what shows over them |
| `home/` | The first page: templates, your modules, opening a zip, earlier versions. `WideCard.jsx` is another way to begin, such as “Describe it” |
| `layout/` | The planner: the list of parts, those of one's own too, the canvas with dragging, and what can be set. The canvas shows the real parts of `made/` |
| `blocks/` | `catalogue.js` and `list/` say which blocks there are, `write/` what code they become, `read/` makes blocks of code, `editor/` is Blockly |
| `logic/` | The tab that has the blocks or the code of a screen, and the way from one to the other |
| `code/` | The editor (CodeMirror), completion, and checks. `sandbox.js` says what can't work in a module, before it is tried |
| `words/` | The table of texts, a dictionary of common words, and handing the texts to a translator or an assistant and back |
| `describe/` | A module by way of an AI app: the request, the answer, a project as files and back, and what is different. `answers/` has real answers, for the tests |
| `gallery/` | What others share: finding it, the look at one, taking it, and sharing one's own. All of it is hidden where the app has no gallery (`here.js`) |
| `data/`, `details/` | What the module remembers; its name, icon, version, places, permissions, pictures and files |
| `problems/` | What to look at before packing, each with a way to go there or to repair it |
| `preview/`, `standalone/` | The module as it runs, and under it its messages, its data and what of it runs. `standalone/` is what is in the frame, each file joined into one |
| `pack/` | The last step: the version, the check, and handing the zip to the app |
| `guide/` | The documentation of everything a module can do. `data/` has the entries; completion and help in the code editor read them too |
| `templates/` | What one can start from |
| `model/` | The project, where it came from, what there is to choose from, and the files that come out |
| `state/`, `ui/` | Keeping and undoing; fields, sheets (`tall`: always of the same height, `side`: with something beside it), the icon picker and the field for sums |

Blockly, CodeMirror, the guide, the icons and the preview are only fetched when they are needed.

## Adding something

- **A part**: describe it in `CATALOGUE` of `model/catalogue.js`, draw it in `made/parts/`, give it an icon in `layout/icons.js` and an example in `guide/data/parts.js`. The list of parts, its
  settings, the blocks, completion, the checks, the guide and the request for an AI app follow by themselves, out of what the entry says. Where they need to know something about a part, give it a word in the entry and don't ask for its type. The head of `catalogue.js` has all that an
  entry can say, such as what can happen to the part (`edited`, `pressed`, `done`, `moved`), what code can tell it (`does`), what it can hold and where it can be (`only`, `inside`), what a new one has
  in it (`starts`), and several tiles in the list of parts for one type (`tiles`). `model/testing.js` has made-up parts to test such things with.
- **A large part**, which only few modules have and which would make all others larger:
  1. Describe it as any other, with `large: true`. The budget in `pack/pack.test.js` says what is large: `made.js` has 39 KB zipped, and is 37.8 KB now.
  2. Draw it in a file of its own, `made/parts/<type>.js`: `export const timer = { make(p) { … return { el, update, value, focus, does, remove } } }`, of which only `el` and `update` have to be there.
     What `p` has is in `made/screen.js`, and `does: { start() { … } }` is what `part('rest').start()` runs (a part that holds others can answer for them: `does: { open(name) { … } }`).
  3. Put it into `Object.assign(PARTS, { … })` of `made/parts/more.js`, and nowhere else. Its styles go into `made/more.css`, which comes after `made.css`, and the words that it has itself into `made/parts/moreWords.js`.
  4. Code hears of it by `p.write(value)` (`when.edited`), `p.press(event)` (`when.pressed`) and `p.happened('done')` or `p.happened('moved', thing, column, before)`, which are the other two.
  5. The canvas always has all parts. The preview and the package take `made-all` as soon as one is on a screen (`needsAll()`), and `catalogue.test.js` fails when `large` and `more.js` don't agree.
- **A part that shows one of its parts at a time**, as the tabs do: give it `only`, and each of those `inside`. On the canvas `p.pane` says which one shows, and an element with `data-tab`, the name of
  the part, is its label: pressed it selects that part, and what is dragged over it opens it. Which one is open is `panes` in `layout/Planner.jsx`, and its list in the settings is `layout/PanesInput.jsx`.
- **Something else that can happen to a part**: a line in `EVENTS` of `model/catalogue.js`, one in `made/when.js` and a block `when_<event>`, with its entry in the guide.
- **A block**: one entry in `blocks/list/` and what it becomes in `blocks/write/`. Say with `guide` which entry of the guide it belongs to. `generate.test.js` finds a block without code, and
  `blocks/read/read.test.js` one that can't be found in code again: those that hold others, give a name or grow have to be put into `blocks/read/values.js` or `statements.js`.
- **What AI apps get wrong**: another word for something that there is belongs into `describe/aliases.js`, a command that they use in a wrong way into `describe/briefs.js`, and an answer that was read badly
  into `describe/answers/`.
- **A method of the SDK**: an entry in `guide/data/`, and `guide.test.js` fails until every export of the SDK, the kit and `made/kit.js` has one. Then the preview's answer in `preview/host.js`.
- **A template**: a file in `templates/` with its texts in all languages, and a line in `templates/index.js`. `templates.test.js` packs each one in each language.
- **Something in the gallery of the preview**: a line in `gallery.samples.js`, with a small project of `gallery/small.samples.js` if no template does. `gallery.samples.test.js` looks whether it works.
- **A text**: by the rules in [`src/i18n/README.md`](../../../src/i18n/README.md#what-a-text-says), with the terms of [`src/i18n/GLOSSARY.md`](../../../src/i18n/GLOSSARY.md#the-module-maker). The English one is the key in `texts-<language>.js`. What an AI app is told about a part stays as it is
  tested: when that text of the catalogue gets shorter, the longer one goes into `LONGER` of `describe/briefs.js`.
- **A language**: `texts-<language>.js` and `guide/texts-<language>.js`, then `LANGUAGES` in `model/names.js` and how texts are in it in `words/exchange.js`. The tests find what has no translation.
