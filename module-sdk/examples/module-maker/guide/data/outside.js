// Going on by hand: what is in the zip, and what there is for modules that are written in an editor of one's own (module-sdk/README.md).
const topic = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  topic('outside-files', 'What is in the package', 'The zip is an ordinary module, in files that can be read. You can unpack it and go on with any editor.', [
    { table: { head: ['File', 'What it is'], rows: [
      ['`module.json`', 'What it is called, where it shows and what it may do. See [field by field](module-json).'],
      ['`page.html`, `page.js`', 'A place, and what starts it. The same for `block`, `panel` and `action`.'],
      ['`project.js`', 'The screens, the parts and the data, as they were in the layout'],
      ['`main.js`, `shared.js`…', 'Your code, also what was made from blocks'],
      ['`words.js`', 'The translations'],
      ['`kit.js`, `kit.css`', 'Everything in this guide, and how the parts look. They need nothing else.'],
      ['`pictures/`, `icon.svg`', 'Your pictures, and the icon'],
      ['`maker.json`', 'The project for this maker. It can be opened here again as long as this is in.'],
    ] } },
    'Changes that you make by hand in the unpacked files don\'t come back into the maker: it only reads `maker.json`.',
  ], { find: 'zip source unpack editor vscode hand files', see: ['manifest', 'code-files', 'outside-tools'] }),
  topic('outside-tools', 'Try and pack by hand', 'With a copy of the app\'s source and Node, two commands do what the maker does.', [
    { code: 'node module-sdk/preview.mjs my-module   # shows it with made-up notes\nnode module-sdk/pack.mjs my-module      # makes my-module-1.0.0.zip', kind: 'text' },
    { list: [
      'The preview has light and dark, all languages, a phone and a computer. `--packed` shows the package itself, under the rules of the server.',
      'In the browser\'s console of the preview, `preview.changeNote(\'sample-1\', { title: \'Other\' })` changes a note, `preview.fail = \'rate_limited\'` lets every call fail, and `preview.slow = 2000` makes them slow.',
      'Packing checks everything that the server would say no to.',
      'The examples in `module-sdk/examples` are whole modules to look at: a board, flashcards, charts, a garden and stickers.',
    ] },
  ], { find: 'node terminal command line cli preview pack examples', see: ['outside-files', 'outside-kit'] }),
  topic('outside-kit', 'The plain kit without the maker', 'In a module written by hand, the same things come from `notes-sdk` and `notes-kit`. What the maker adds isn\'t there, and some have another form.', [
    { table: { head: ['Here', 'There'], rows: [
      ['`import { … } from \'./kit.js\'`', '`import { … } from \'notes-kit\'` and `\'notes-sdk\'`'],
      ['`data`, `when`, `part()`, `go()`…', 'Not there. `kept()` keeps data, and `el()` draws.'],
      ['`start(project, \'page\')`', '`start({ title, texts, run, again })`: says hello, loads the texts and runs `run({ slot, context })`'],
      ['`toast(\'Saved\')`', '`snack(t(\'Saved\'))`'],
      ['`confirm(\'Delete this?\', { ok: \'Delete\' })`', '`confirm({ title, text, ok, danger })`, already translated'],
      ['`ask(\'Name?\', { ok: \'Add\' })`', '`ask({ title, ok, value, label, taken, check })`. `taken` are names that are in use.'],
      ['`t(\'{glasses} of {goal}\')`', '`t(\'{glasses} of {goal}\', { glasses, goal })`. It knows no data and no sums.'],
    ] } },
    { code: 'import { notes } from \'notes-sdk\';\nimport { el, start, t } from \'notes-kit\';\n\nstart({\n  title: \'Latest\',\n  async run() {\n    const { notes: latest } = await notes.list({ limit: 5 });\n    document.body.append(el(\'h1\', null, t(\'Latest\')), ...latest.map((note) => el(\'p\', null, note.title)));\n  },\n});', kind: 'text' },
    'Icons come by name there: `import ADD from \'notes-kit/icons/Add\'`.',
  ], { find: 'notes-kit notes-sdk npm import plain javascript hand', see: ['connect', 'outside-react', 'kept'] }),
  topic('outside-react', 'The kit for React', 'For bigger modules there is a half of the kit for React and MUI: `notes-kit/react`. Modules from this maker don\'t have it.', [
    { table: { head: ['Name', 'What it is'], rows: [
      ['`start(App, { texts })`', 'Says hello and draws your app in the look of Notes'],
      ['`<TopBar title actions menu search>`', 'The app bar. It takes what `bar.set()` takes.'],
      ['`<Page width fab>`', 'Room around a page, and a button that floats over it'],
      ['`<Pages first={…} other={…}>`', 'Your pages by name. `openPage(\'other\', props)` opens one, `goBack()` goes back.'],
      ['`<Load from={…} empty={…}>`', 'Shows that something loads, went wrong or is empty'],
      ['`<Empty icon title action>`', 'A page with nothing on it'],
      ['`<Icon of={…}>`', 'An icon'],
      ['`useNotes(query)`, `useNote(id)`, `useLabels()`', 'Notes and labels that stay up to date'],
      ['`useStored(key, fallback)`', 'A value that is kept for the person'],
      ['`useToday()`', 'The day it is, drawn again when it has become another one'],
      ['`useBlock()`', '`{ code, language, editable, change }` of a block'],
      ['`useLoad(fetch, deps)`', 'Anything else that loads'],
      ['`useModule()`', 'What `connect()` gave'],
      ['`show(MyDialog, props)`', 'Opens a window of your own, and waits for what it gives'],
      ['`confirm()`, `ask()`, `snack()`, `hideSnack()`, `openMenu()`', 'As in the plain kit. `openMenu` takes the event of the press first.'],
    ] } },
    'The functions for days, texts, keys, movement and kept values are the same in both halves.',
  ], { find: 'react mui jsx component hook usestate usenotes', see: ['outside-kit', 'outside-tools'] }),
  topic('outside-webhooks', 'Webhooks', 'Notes can tell a server of yours when notes change, also while nobody has the app open.', [
    { code: '"permissions": ["notes.read", "webhooks"],\n"webhook": {\n  "url": "https://hooks.example.com/notes",\n  "events": ["note.created", "note.updated", "note.deleted"],\n  "include": "note"\n}', kind: 'text' },
    { list: [
      '`include` is `ids` for only which note, or `note` for all of it, which also needs `notes.read`. Locked notes go without their title and text.',
      'Changes are gathered: a message goes out 10 seconds after the last one, and at the latest a minute after the first.',
      'Each has the headers `webhook-id`, `webhook-timestamp` and `webhook-signature`, as in the standard for webhooks. Check the signature. The secret for it is in Admin, Features, Webhook.',
      'Answer within 10 seconds with 200, or anything else from 200 to 299. Otherwise it is sent again, up to six times in about nine hours. 410 means: no more.',
      'The same message can come twice, so remember the `webhook-id` for a day.',
    ] },
  ], { find: 'server http callback notify standard webhooks', see: ['field.webhook', 'permission:webhooks', 'when.notesChange'] }),
];
