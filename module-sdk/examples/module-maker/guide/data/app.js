// The app around the module: messages, going places, the app bar, the theme (notes-sdk.js).
import { gives, inside, need, no, p } from './tools.js';

const CLICK = no('no_click', 'The person didn\'t press anything shortly before.');
const COLOURS = [
  p('--notes-primary, --notes-on-primary', 'colour', 'Buttons and links, and what stands on them.'),
  p('--notes-accent, --notes-on-accent', 'colour', 'The bright colour of the app, and what stands on it.'),
  p('--notes-primary-container, --notes-on-primary-container', 'colour', 'Something that is chosen, and what stands on it.'),
  p('--notes-background, --notes-surface, --notes-paper', 'colour', 'The ground, bars, and cards and windows.'),
  p('--notes-text, --notes-text-muted', 'colour', 'Words, and quiet words.'),
  p('--notes-divider, --notes-hover, --notes-error', 'colour', 'Lines, what is pointed at, and mistakes.'),
  p('--notes-font, --notes-radius', 'font, length', 'The font of the app, and how round its corners are.'),
  p('--notes-short, --notes-medium, --notes-ease', 'time, curve', 'How long movement takes. `0ms` for who wants none.'),
];

export default [
  { id: 'ui', kind: 'value', group: 'The app', code: 'ui', text: 'What the app around your module can do for it.', find: 'sdk host app', example: "when.pressed('open', () => ui.openNote(data.noteId));", see: ['ui.toast', 'ui.openNote', 'ui.navigate'] },
  {
    id: 'ui.toast', group: 'The app', code: 'ui.toast(message)', find: 'message notification snackbar say',
    text: 'A short message of the app itself. It stays when the module closes.',
    params: [need('message', 'text', 'What to say. After 200 letters it is cut. It isn\'t translated by itself: use `t()`.')],
    body: ['While the module stays open, `toast()` is better: it is translated, and can have a button Undo. Use this one before `ui.close()`. (In a menu action without a screen both are the same.)'],
    errors: [no('-32600', 'The message is empty.')],
    example: 'when.pressed(\'save\', async () => {\n  await notes.change(note(), () => ({ pinned: true }));\n  ui.toast(t(\'Pinned\'));\n  ui.close();\n});',
    see: ['toast', 'ui.close'],
  },
  {
    id: 'ui.openNote', group: 'The app', code: 'ui.openNote(id)', find: 'go to note show edit link navigate',
    text: 'Opens a note in the app.',
    params: [need('id', 'text', 'The id of the note.')],
    body: ['It works for 20 seconds after a press of the person. In a block or a panel, the press has to be in your module.'],
    errors: [CLICK, no('-32600', 'That can\'t be the id of a note.')],
    example: "when.pressed('newNote', async () => {\n  const note = await notes.create({ title: 'New idea' });\n  await ui.openNote(note.id);\n});",
    see: ['ui.navigate', 'notes.create'],
  },
  {
    id: 'ui.navigate', group: 'The app', code: 'ui.navigate(path)', find: 'go to page route open settings calendar tasks link url',
    text: 'Goes to another page of the app.',
    params: [need('path', 'text', 'An address in the app, which begins with `/`.')],
    body: [
      { table: { head: ['Address', 'Where'], rows: [['`/`', 'All notes'], ['`/note/<id>`', 'A note. `ui.openNote` does this, too.'], ['`/new`', 'A new note. It needs the permission notes.write.'], ['`/m/<id>`', 'The page of another module, such as `/m/kanban`.'], ['`/settings`', 'Settings'], ['`/trash`', 'The trash']] } },
      'Other websites don\'t open. Like `ui.openNote` it works for 20 seconds after a press.',
    ],
    errors: [CLICK, no('consent_needed', 'For `/new`, when the person hasn\'t allowed to change notes.'), no('-32600', 'That isn\'t an address in the app.')],
    example: "when.pressed('settings', () => ui.navigate('/settings'));",
    see: ['ui.openNote', 'go', 'sandbox'],
  },
  {
    id: 'ui.close', group: 'The app', code: 'ui.close()', only: ['panel', 'action'], find: 'exit finish done quit hide',
    text: 'Closes the panel, or ends what was chosen in a note\'s menu.',
    body: ['A menu action without parts is over by itself when its functions are done.'],
    example: "when.pressed('later', async () => {\n  await notes.updateMany([note().id], { add_labels: ['Read later'] });\n  ui.toast(`${titleOf(note())} is for later`);\n  ui.close();\n});",
    see: ['back', 'places.action'],
  },
  {
    id: 'ui.reveal', group: 'The app', code: 'ui.reveal(what)', find: 'scroll into view visible show',
    text: 'Scrolls the note until a part of your block can be seen.',
    params: [need('what', 'element or object', 'An element, or `{ top, bottom }` in pixels from the top of the block.')],
    body: ['A block is as tall as what is in it, so the app is what scrolls. It works for one second after a press. `reveal()` does this and works on a page, too.'],
    example: "when.pressed('last', () => ui.reveal(part('end').node));", see: ['reveal'],
  },

  { id: 'bar', kind: 'value', group: 'The app bar', code: 'bar', only: ['page'], text: 'The bar of the app over a page: the title, the search and the buttons.', find: 'header toolbar title menu top', body: ['In a module made here, each screen fills the bar by itself: with its title, its search and its buttons, as you set them in the layout. Code is only needed for more than that.'], example: "when.pressed('find', () => bar.search());", see: ['bar.set', 'bar.cover', 'part'] },
  {
    id: 'bar.set', group: 'The app bar', code: 'bar.set(what)', only: ['page'], find: 'title subtitle search buttons actions menu badge progress back header',
    text: 'Says what is in the app bar.',
    params: inside(
      'what',
      p('title', 'text', 'What is on the screen. Without one it is the name of the module.'), p('subtitle', 'text', 'A line under it.'),
      p('actions', 'list of things', 'Buttons, the most important first, 6 at most: `{ id, icon, label, onPress, menu, badge, on, disabled, stay }`. What has no room goes into a menu.'),
      p('search', 'object', 'A search: `{ value, placeholder, onInput }`. Keep the text that `onInput(text)` gives you, and give it back as `value`.'),
      p('menu', 'list of things', 'A menu that opens from the title. Its items are those of `openMenu()`.'), p('menuLabel', 'text', 'What the menu is called for screen readers.'),
      p('depth', 'number', 'How far this is from the first page. From 1 on there is an arrow back.', '0'), p('back', 'function', 'Goes one page back. The back button of a phone runs it, too.'),
      p('progress', 'number', 'A thin line along the bar, from 0 to 1.'), p('scroller', 'element', 'What scrolls, when it isn\'t the page itself.'),
    ),
    body: [
      'Give all that you want in the bar each time. An `icon` is the outline of one, the `d` of an SVG path in a box of 24 by 24. `badge` is a number or up to 4 letters on the button, `on` shows that it is switched on, and with `stay` the keyboard stays on it after a press.',
      'In a module made here each screen already has its title, search and buttons there. What you give goes over them, one by one, until you give something else: after `bar.set({})` there is only the screen\'s own again.',
      'What you give runs on a message, not on a click. Choosing a file needs a button in the page itself.',
      'It doesn\'t wait and never fails. Where there is no app bar it does nothing. When something in it is of the wrong kind, the bar stays as it was, and the messages of the preview say what.',
    ],
    example: "when.pressed('read', async () => {\n  for (let done = 1; done <= 10; done++) {\n    await new Promise((next) => setTimeout(next, 200));\n    bar.set({ title: 'Reading', progress: done / 10 });\n  }\n  bar.set({});\n});",
    see: ['bar.here', 'bar.cover', 'openMenu'],
  },
  { id: 'bar.here', kind: 'value', group: 'The app bar', code: 'bar.here', text: 'Whether there is an app bar: on a page, in any but an old version of the app.', gives: gives('yes or no', 'In a block, a panel and a window it is `false`, and everywhere before the module has started.'), find: 'exists supported old version', example: "when.opens(() => {\n  if (!bar.here) document.body.prepend(el('h1', null, 'My page'));\n});", see: ['bar.set'] },
  { id: 'bar.search', group: 'The app bar', code: 'bar.search()', only: ['page'], text: 'Puts the cursor in the search of the app bar.', find: 'focus find slash key', example: "addEventListener('keydown', (e) => {\n  if (e.key === '/' && !isTyping(e)) bar.search();\n});", see: ['bar.set', 'isTyping'] },
  {
    id: 'bar.cover', group: 'The app bar', code: 'bar.cover(look, onPress)', only: ['page'], find: 'overlay backdrop dialog modal dim back button',
    text: 'Covers the app bar while your page shows a window of its own.',
    params: [need('look', 'text', '`dim` makes the bar dark like a backdrop of `rgba(0, 0, 0, 0.4)`, `clear` leaves it as it is.'), need('onPress', 'function', 'Runs when the bar or the back button is pressed: close your window here.')],
    gives: gives('function', 'Call it when your window is closed.'),
    body: ['Windows and menus of the kit do this by themselves.'],
    example: "when.pressed('hello', () => {\n  const card = el('dialog', null, 'Hello');\n  document.body.append(card);\n  card.showModal();\n  const uncover = bar.cover('dim', () => card.close());\n  card.addEventListener('close', uncover);\n});", see: ['dialog', 'openMenu'],
  },

  {
    id: 'theme', group: 'Look', code: 'theme()', find: 'dark mode light colors colours background font style',
    text: 'How the app looks now.',
    gives: gives('object', 'Or `null` before the app has told it, as at the top of a file.', [p('mode', 'text', '`light` or `dark`.'), p('colors', 'object', 'Its colours by name, such as `primary` and `textMuted`.'), p('font', 'text', 'The fonts of the app.'), p('radius', 'number', 'How round corners are, in pixels.'), p('motion', 'object', '`{ reduced, ease, short, medium }`, times in ms.')]),
    body: ['In CSS all of it is there as variables, and they change with the theme:', { params: COLOURS }, '`<html>` has `data-theme="dark"` or `"light"`, too.'],
    example: "when.opens(() => {\n  const dark = theme().mode === 'dark';\n  part('area').node.style.background = dark ? '#123' : '#def';\n});", see: ['onTheme', 'tip-dark', 'reduced'],
  },
  {
    id: 'onTheme', group: 'Look', code: 'onTheme(fn)', find: 'dark mode change listen switch',
    text: 'Runs a function whenever the look of the app changes, as to dark.',
    params: [need('fn', 'function', 'Gets what `theme()` gives.')], gives: gives('function', 'Call it to stop.'),
    body: ['What is drawn with the CSS variables changes by itself. You need this for a canvas, say.'],
    example: "onTheme(({ mode }) => {\n  data.night = mode === 'dark';\n});", see: ['theme'],
  },
  {
    id: 'applyTheme', group: 'Look', code: 'applyTheme(theme)', find: 'css variables colors set',
    text: 'Puts a theme on the page as CSS variables. The app\'s own is put there for you.',
    params: [need('theme', 'object', 'As `theme()` gives it.')],
    example: "when.opens(() => {\n  // Rounder corners than the app has.\n  applyTheme({ ...theme(), radius: 24 });\n});", see: ['theme'],
  },

  {
    id: 'context', group: 'Where it runs', code: 'context()', find: 'current block code note language editable where',
    text: 'What the module shows right now. What is in it depends on the place.',
    gives: gives('object', '', [
      p('code', 'text', 'In a block: its text.'), p('language', 'text', 'In a block: the word behind the three backticks.'), p('editable', 'yes or no', 'In a block: whether it can be changed here.'),
      p('note', 'object', 'Beside a note or in its menu: `{ id, permission, updated_at }`. `note()` has the text, too.'),
      p('gallery', 'text', 'On a page that was opened with a link to something in its gallery: the `id` of that.'),
    ]),
    example: "when.opens(() => {\n  if (!context().editable) part('add').hide();\n});", see: ['onContext', 'note', 'places.block', 'gallery'],
  },
  {
    id: 'onContext', group: 'Where it runs', code: 'onContext(fn)', find: 'listen block code changed note changed',
    text: 'Runs a function now, and each time that what the module shows changes: the text of the block, or the note beside it.',
    params: [need('fn', 'function', 'Gets what `context()` gives.')], gives: gives('function', 'Call it to stop.'),
    body: ['"Now" is why it stands in `when.opens()` here: at the top of a file there is no data yet, and no text either.'],
    example: "when.opens(() => {\n  onContext(({ code = '' }) => {\n    data.lines = split(code).length;\n  });\n});", see: ['context', 'when.noteChange', 'code-files'],
  },
  {
    id: 'connect', group: 'Where it runs', code: 'await connect()', find: 'hello init start handshake granted features slot version',
    text: 'Says hello to the app. A module made here has done that already when it starts, so never call it again.',
    gives: gives('object', '', [
      p('slot', 'object', '`{ type, title, language }`: where it shows.'), p('module', 'object', '`{ id, name, version }`, with the name in the language of the app.'), p('language', 'text', '`en`, `ja`, `zh-Hans` or `zh-Hant`.'),
      p('granted', 'list of texts', 'The permissions that the person gave.'), p('features', 'list of texts', 'What of the app they have switched on, such as `reminders` and `tasks`.'), p('context', 'object', 'What `context()` gives.'), p('theme', 'object', 'What `theme()` gives.'), p('hostApi', 'number', 'The version of the app\'s side: 2.'),
    ]),
    errors: [no('timeout', 'There is no app around the page.')],
    example: "// In a module that is written without the maker:\nconst { slot, language: spoken } = await connect();\ndocument.body.append(`${slot.type} ${spoken}`);", see: ['outside-kit', 'start', 'context'],
  },
  {
    id: 'fitHeight', group: 'Where it runs', code: 'fitHeight()', only: ['block', 'action'], find: 'size resize height frame tall',
    text: 'Keeps the frame as tall as what is in it. Blocks and windows made here do this by themselves, so you need it only in a module that is written without the maker.',
    gives: gives('function', 'Call it to stop.'), body: ['In a note\'s menu, this is what opens the window. Don\'t give the page a height that comes from the frame, such as `100vh`.'],
    example: "// A menu action that is written without the maker, and has something to show:\nawait connect();\ndocument.body.append('Which colour?');\nfitHeight();", see: ['places.action', 'places.block'],
  },
  {
    id: 'request', group: 'Where it runs', code: 'await request(method, params, timeout)', find: 'raw call low level rpc message',
    text: 'Asks the app for something by its name. All the other methods are made with this.',
    params: [need('method', 'text', 'Such as `notes.list`.'), p('params', 'object', 'What goes with it.', '{}'), p('timeout', 'number', 'How long to wait for the answer, in ms.', '30000')],
    gives: gives('object', 'The answer as it comes. `notes.get` takes the note out of it, say.'), errors: [no('unknown_method', 'The app doesn\'t know this method.'), no('timeout', 'There was no answer in time.')],
    example: "when.opens(async () => {\n  const { labels: all } = await request('labels.list');\n  data.labels = all.length;\n});", see: ['NotesError'],
  },
  {
    id: 'NotesError', kind: 'value', group: 'Where it runs', code: 'NotesError', find: 'exception catch failed error code try',
    text: 'The error that a call throws when it fails.',
    gives: gives('error', '', [p('code', 'text', 'Why, for your code: see [the list](error-codes).'), p('message', 'text', 'Why, in English.'), p('data', 'object', 'More about it, such as `data.note` with `conflict`.')]),
    example: "when.pressed('archive', async () => {\n  try {\n    await notes.update(data.noteId, { archived: true });\n  } catch (error) {\n    if (error.code === 'http_404') toast('This note is gone');\n    else throw error;\n  }\n});", see: ['error-codes', 'trouble', 'tip-errors'],
  },
];
