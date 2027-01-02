// Going on by hand: what is in the zip, and what there is for modules that are written in an editor of one's own (module-sdk/README.md).
const topic = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  topic('outside-files', 'Package contents', 'The package is a regular module with readable files. Unzip it to continue in any editor.', [
    { table: { head: ['File', 'Description'], rows: [
      ['`module.json`', 'Name, placement and permissions. See [module.json](module-json).'],
      ['`page.html`, `page.js`', 'A placement and its start script. The same for `block`, `panel` and `action`.'],
      ['`project.js`', 'Screens, components and variables from the layout'],
      ['`main.js`, `shared.js`…', 'Your code, including code generated from blocks'],
      ['`words.js`', 'Translations'],
      ['`kit.js`, `kit.css`', 'Everything in this guide, and the styles of the components. No other files are needed.'],
      ['`pictures/`, `icon.svg`', 'Images and the icon'],
      ['`maker.json`', 'Module maker project. Required to open the package in the module maker again.'],
    ] } },
    "Changes to the unzipped files aren't applied in the module maker: it reads only `maker.json`.",
  ], { find: 'zip source unpack editor vscode hand files pack packed content unzip', see: ['manifest', 'code-files', 'outside-tools'] }),
  topic('outside-tools', 'Command line tools', "With the app's source code and Node, two commands preview and export a module.", [
    { code: 'node module-sdk/preview.mjs my-module   # previews it with sample notes\nnode module-sdk/pack.mjs my-module      # creates my-module-1.0.0.zip', kind: 'text' },
    { list: [
      'The preview supports light and dark, all languages, and phone and computer sizes. `--packed` shows the actual package under the rules of the server.',
      "In the browser's console, `preview.changeNote('sample-1', { title: 'Other' })` changes a note, `preview.fail = 'rate_limited'` makes every call fail, and `preview.slow = 2000` slows calls down.",
      'Exporting checks for everything that the server would reject.',
      '`module-sdk/examples` has complete modules: a board, flashcards, charts, a garden and stickers.',
    ] },
  ], { find: 'node terminal command line cli preview pack examples try hand export', see: ['outside-files', 'outside-kit'] }),
  topic('outside-kit', 'Plain kit', 'In modules built without the module maker, the same functions come from `notes-sdk` and `notes-kit`. What the module maker adds is missing, and some functions differ.', [
    { table: { head: ['Module maker', 'Plain kit'], rows: [
      ['`import { … } from \'./kit.js\'`', '`import { … } from \'notes-kit\'` and `\'notes-sdk\'`'],
      ['`data`, `when`, `part()`, `go()`…', 'Not available. `kept()` stores data, and `el()` creates elements.'],
      ['`start(project, \'page\')`', '`start({ title, texts, run, again })`: connects to the app, loads the texts and runs `run({ slot, context })`.'],
      ['`toast(\'Saved\')`', '`snack(t(\'Saved\'))`'],
      ['`confirm(\'Delete this?\', { ok: \'Delete\' })`', '`confirm({ title, text, ok, danger })`, with translated texts'],
      ['`ask(\'Name?\', { ok: \'Add\' })`', '`ask({ title, ok, value, label, taken, check })`. `taken` is a list of names already in use.'],
      ['`t(\'{glasses} of {goal}\')`', '`t(\'{glasses} of {goal}\', { glasses, goal })`. Variables and formulas aren\'t supported.'],
    ] } },
    { code: 'import { notes } from \'notes-sdk\';\nimport { el, start, t } from \'notes-kit\';\n\nstart({\n  title: \'Latest\',\n  async run() {\n    const { notes: latest } = await notes.list({ limit: 5 });\n    document.body.append(el(\'h1\', null, t(\'Latest\')), ...latest.map((note) => el(\'p\', null, note.title)));\n  },\n});', kind: 'text' },
    "Icons are imported by name: `import ADD from 'notes-kit/icons/Add'`.",
  ], { find: 'notes-kit notes-sdk npm import plain javascript hand without maker written', see: ['connect', 'outside-react', 'kept'] }),
  topic('outside-react', 'React kit', "For larger modules, there is a kit for React and MUI: `notes-kit/react`. It isn't available in the module maker.", [
    { table: { head: ['Name', 'Description'], rows: [
      ['`start(App, { texts })`', 'Connects to the app and renders your React app in its style.'],
      ['`<TopBar title actions menu search>`', 'App bar, with the same options as `bar.set()`'],
      ['`<Page width fab>`', 'Page margins, and a floating action button'],
      ['`<Pages first={…} other={…}>`', "Pages by name. `openPage('other', props)` opens one, `goBack()` goes back."],
      ['`<Load from={…} empty={…}>`', 'Loading, error and empty states'],
      ['`<Empty icon title action>`', 'Empty state'],
      ['`<Icon of={…}>`', 'Icon'],
      ['`useNotes(query)`, `useNote(id)`, `useLabels()`', 'Notes and labels that stay up to date'],
      ['`useStored(key, fallback)`', 'Value stored per user'],
      ['`useToday()`', 'Current date, rendered again when the day changes'],
      ['`useBlock()`', '`{ code, language, editable, change }` of a note block'],
      ['`useLoad(fetch, deps)`', 'Any other data to load'],
      ['`useModule()`', 'Result of `connect()`'],
      ['`show(MyDialog, props)`', 'Opens a custom dialog and waits for its result.'],
      ['`confirm()`, `ask()`, `snack()`, `hideSnack()`, `openMenu()`', 'As in the plain kit. `openMenu` takes the press event as its first parameter.'],
    ] } },
    'The functions for dates, text, keys, animation and stored values are the same in both kits.',
  ], { find: 'react mui jsx component hook usestate usenotes kit without maker', see: ['outside-kit', 'outside-tools'] }),
  topic('outside-webhooks', 'Webhooks', 'The app can notify your server of note changes, even while nobody has the app open.', [
    { code: '"permissions": ["notes.read", "webhooks"],\n"webhook": {\n  "url": "https://hooks.example.com/notes",\n  "events": ["note.created", "note.updated", "note.deleted"],\n  "include": "note"\n}', kind: 'text' },
    { list: [
      '`include`: `ids` sends only which note changed. `note` sends the whole note and also needs `notes.read`. Locked notes are sent without title and text.',
      'Changes are combined: a message is sent 10 seconds after the last change, and at most one minute after the first.',
      'Each message has the standard headers `webhook-id`, `webhook-timestamp` and `webhook-signature`. Verify the signature with the signing secret from "Admin › Features".',
      'Respond within 10 seconds with 200 to 299. Otherwise the message is sent again, up to six times in about nine hours. 410 stops further messages.',
      'A message can arrive twice, so store its `webhook-id` for a day.',
    ] },
  ], { find: 'server http callback notify standard webhooks tell', see: ['field.webhook', 'permission:webhooks', 'when.notesChange'] }),
];
