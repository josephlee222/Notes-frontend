// The app around the module: messages, going places, the app bar, the theme (notes-sdk.js).
import { gives, inside, need, no, p } from './tools.js';

const CLICK = no('no_click', "The method wasn't called right after a user press.");
const COLOURS = [
  p('--notes-primary, --notes-on-primary', 'colour', 'Buttons and links, and the text on them'),
  p('--notes-accent, --notes-on-accent', 'colour', 'Accent colour of the app, and the text on it'),
  p('--notes-primary-container, --notes-on-primary-container', 'colour', 'Selected items, and the text on them'),
  p('--notes-background, --notes-surface, --notes-paper', 'colour', 'Background, bars, and cards and dialogs'),
  p('--notes-menu, --notes-border', 'colour', 'Menus, and borders of cards'),
  p('--notes-text, --notes-text-muted', 'colour', 'Text and muted text'),
  p('--notes-divider, --notes-hover, --notes-error', 'colour', 'Dividers, hover and errors'),
  p('--notes-snack, --notes-on-snack, --notes-snack-action', 'colour', 'Messages, and their text and button'),
  p('--notes-font, --notes-radius', 'font, length', 'Font and corner radius of the app'),
  p('--notes-short, --notes-medium, --notes-ease', 'duration, easing', 'Duration and easing of animations. `0ms` if the user prefers reduced motion.'),
];

export default [
  { id: 'ui', kind: 'value', group: 'App', code: 'ui', text: 'Methods to control the app around the module.', find: 'sdk host app', example: "when.pressed('open', () => ui.openNote(data.noteId));", see: ['ui.toast', 'ui.openNote', 'ui.navigate'] },
  {
    id: 'ui.toast', group: 'App', code: 'ui.toast(message)', find: 'message notification snackbar say',
    text: 'Shows a short message in the app. It stays when the module closes.',
    params: [need('message', 'text', 'Message text. Cut off after 200 characters. Not translated automatically: use `t()`.')],
    body: ['While the module stays open, use `toast()` instead: it is translated and supports undo. Use this method before `ui.close()`. In a note menu action without components, both are the same.'],
    errors: [no('-32600', 'The message is empty.')],
    example: 'when.pressed(\'save\', async () => {\n  await notes.change(note(), () => ({ pinned: true }));\n  ui.toast(t(\'Pinned\'));\n  ui.close();\n});',
    see: ['toast', 'ui.close'],
  },
  {
    id: 'ui.openNote', group: 'App', code: 'ui.openNote(id)', find: 'go to note show edit link navigate',
    text: 'Opens a note in the app.',
    params: [need('id', 'text', 'Note ID')],
    body: ['Works for 20 seconds after a press. In a note block or side panel, the press must be inside the module.'],
    errors: [CLICK, no('-32600', 'The note ID is invalid.')],
    example: "when.pressed('newNote', async () => {\n  const note = await notes.create({ title: 'New idea' });\n  await ui.openNote(note.id);\n});",
    see: ['ui.navigate', 'notes.create'],
  },
  {
    id: 'ui.navigate', group: 'App', code: 'ui.navigate(path)', find: 'go to page route open settings calendar tasks link url',
    text: 'Opens another page of the app.',
    params: [need('path', 'text', 'Path in the app, starting with `/`')],
    body: [
      { table: { head: ['Path', 'Page'], rows: [['`/`', 'All notes'], ['`/note/<id>`', 'A note, same as `ui.openNote`'], ['`/new`', 'A new note. Requires the permission notes.write.'], ['`/m/<id>`', 'Page of another module, such as `/m/kanban`'], ['`/settings`', 'Settings'], ['`/trash`', 'Trash']] } },
      "Other websites can't be opened. Like `ui.openNote`, it works for 20 seconds after a press.",
    ],
    errors: [CLICK, no('consent_needed', "For `/new`: the user hasn't granted permission to edit notes."), no('-32600', 'Not a path in the app.')],
    example: "when.pressed('settings', () => ui.navigate('/settings'));",
    see: ['ui.openNote', 'go', 'sandbox'],
  },
  {
    id: 'ui.close', group: 'App', code: 'ui.close()', only: ['panel', 'action'], find: 'exit finish done quit hide',
    text: 'Closes the side panel, or ends the note menu action.',
    body: ['A note menu action without components ends automatically when its functions finish.'],
    example: "when.pressed('later', async () => {\n  await notes.updateMany([note().id], { add_labels: ['Read later'] });\n  ui.toast(`${titleOf(note())} added to Read later`);\n  ui.close();\n});",
    see: ['back', 'places.action'],
  },
  {
    id: 'ui.reveal', group: 'App', code: 'ui.reveal(what)', find: 'scroll into view visible show',
    text: 'Scrolls the note to show a specific part of the note block.',
    params: [need('what', 'element or object', 'Element, or `{ top, bottom }` in pixels from the top of the block')],
    body: ['A note block is as tall as its content, so the app does the scrolling. Works for one second after a press. `reveal()` does the same and also works on a page.'],
    example: "when.pressed('last', () => ui.reveal(part('end').node));", see: ['reveal'],
  },

  { id: 'bar', kind: 'value', group: 'App bar', code: 'bar', only: ['page'], text: 'Methods for the app bar above a page, with its title, search and buttons.', find: 'header toolbar title menu top', body: ['In module maker modules, each screen fills the bar automatically with the title, search and buttons from the layout. Code is needed only for more than that.'], example: "when.pressed('find', () => bar.search());", see: ['bar.set', 'bar.cover', 'part'] },
  {
    id: 'bar.set', group: 'App bar', code: 'bar.set(what)', only: ['page'], find: 'title subtitle search buttons actions menu badge progress back header',
    text: 'Sets the content of the app bar.',
    params: inside(
      'what',
      p('title', 'text', 'Screen title. Defaults to the module name.'), p('subtitle', 'text', 'Line below the title'),
      p('actions', 'list of objects', "Up to 6 buttons, the most important first: `{ id, icon, label, onPress, menu, badge, on, disabled, stay }`. Buttons that don't fit go into a menu."),
      p('search', 'object', 'Search field: `{ value, placeholder, onInput }`. Store the text from `onInput(text)` and pass it back as `value`.'),
      p('menu', 'list of objects', 'Menu that opens from the title, with the same items as `openMenu()`'), p('menuLabel', 'text', 'Menu name for screen readers'),
      p('depth', 'number', 'Number of levels below the first page. From 1, a back arrow is shown.', '0'), p('back', 'function', 'Goes back one page. The back button of a phone also runs it.'),
      p('progress', 'number', 'Progress line along the bar, from 0 to 1'), p('scroller', 'element', "Scrolling element, if it isn't the page itself"),
    ),
    body: [
      'Pass the full content of the bar each time. `icon` is the `d` of an SVG path in a 24 by 24 box, `badge` a number or up to 4 characters on the button. `on` shows the button as switched on, and `stay` keeps the keyboard focus on it after a press.',
      "In module maker modules, each field that you pass replaces the title, search or buttons of the screen. `bar.set({})` restores the screen's own content.",
      'Functions in the bar run on a message, not on a click. Choosing a file needs a button on the page itself.',
      'It returns immediately and never fails. Without an app bar it does nothing. If a field has the wrong type, the bar stays unchanged and the console of the preview shows why.',
    ],
    example: "when.pressed('read', async () => {\n  for (let done = 1; done <= 10; done++) {\n    await new Promise((next) => setTimeout(next, 200));\n    bar.set({ title: 'Reading', progress: done / 10 });\n  }\n  bar.set({});\n});",
    see: ['bar.here', 'bar.cover', 'openMenu'],
  },
  { id: 'bar.here', kind: 'value', group: 'App bar', code: 'bar.here', text: 'Whether there is an app bar. Pages have one, except in old versions of the app.', gives: gives('yes/no', '`false` in a note block, side panel or dialog, and everywhere before the module has started'), find: 'exists supported old version', example: "when.opens(() => {\n  if (!bar.here) document.body.prepend(el('h1', null, 'My page'));\n});", see: ['bar.set'] },
  { id: 'bar.search', group: 'App bar', code: 'bar.search()', only: ['page'], text: 'Sets focus to the search field in the app bar.', find: 'focus find slash key', example: "addEventListener('keydown', (e) => {\n  if (e.key === '/' && !isTyping(e)) bar.search();\n});", see: ['bar.set', 'isTyping'] },
  {
    id: 'bar.cover', group: 'App bar', code: 'bar.cover(look, onPress)', only: ['page'], find: 'overlay backdrop dialog modal dim back button',
    text: 'Covers the app bar while the page shows its own dialog.',
    params: [need('look', 'text', '`dim` darkens the bar like a backdrop of `rgba(0, 0, 0, 0.4)`, `clear` leaves it unchanged'), need('onPress', 'function', 'Runs when the bar or the back button is pressed. Close the dialog here.')],
    gives: gives('function', 'Call it when the dialog is closed.'),
    body: ['Dialogs and menus of the kit do this automatically.'],
    example: "when.pressed('hello', () => {\n  const card = el('dialog', null, 'Hello');\n  document.body.append(card);\n  card.showModal();\n  const uncover = bar.cover('dim', () => card.close());\n  card.addEventListener('close', uncover);\n});", see: ['dialog', 'openMenu'],
  },

  {
    id: 'theme', group: 'Theme', code: 'theme()', find: 'dark mode light colors colours background font style look',
    text: 'Returns the current theme of the app.',
    gives: gives('object', '`null` until the app has sent the theme, for example in top-level code', [p('mode', 'text', '`light` or `dark`'), p('colors', 'object', 'Colours by name, such as `primary` and `textMuted`'), p('look', 'object', '`{ accent, tinted, black }`: accent colour and background selected by the user'), p('font', 'text', 'Fonts of the app'), p('textSize', 'number', 'Text size, `1` for the default'), p('radius', 'number', 'Corner radius in pixels'), p('motion', 'object', '`{ reduced, ease, short, medium }`, times in milliseconds')]),
    body: ['In CSS, these values are available as variables that follow the theme:', { params: COLOURS }, '`<html>` also has `data-theme="dark"` or `"light"`.', 'The font size of `<html>` is the text size selected by the user. Use `rem` for font sizes, so that your own elements follow it.', 'In a note block, the font is the note font selected by the user.'],
    example: "when.opens(() => {\n  const dark = theme().mode === 'dark';\n  part('area').node.style.background = dark ? '#123' : '#def';\n});", see: ['onTheme', 'tip-dark', 'reduced'],
  },
  {
    id: 'onTheme', group: 'Theme', code: 'onTheme(fn)', find: 'dark mode change listen switch look',
    text: 'Runs a function when the theme of the app changes, for example to dark.',
    params: [need('fn', 'function', 'Receives the result of `theme()`.')], gives: gives('function', 'Removes the listener.'),
    body: ['CSS variables update automatically. Use this method for a canvas element, for example.'],
    example: "onTheme(({ mode }) => {\n  data.night = mode === 'dark';\n});", see: ['theme'],
  },
  {
    id: 'applyTheme', group: 'Theme', code: 'applyTheme(theme)', find: 'css variables colors set',
    text: 'Applies a theme to the page as CSS variables. The theme of the app is applied automatically.',
    params: [need('theme', 'object', 'Theme in the format of `theme()`')],
    example: "when.opens(() => {\n  // Larger corner radius than in the app\n  applyTheme({ ...theme(), radius: 24 });\n});", see: ['theme'],
  },

  {
    id: 'context', group: 'Environment', code: 'context()', find: 'current block code note language editable where',
    text: 'Returns what the module currently shows. The fields depend on the placement.',
    gives: gives('object', '', [
      p('code', 'text', 'In a note block: its text'), p('language', 'text', 'In a note block: the word after the three backticks'), p('editable', 'yes/no', 'In a note block: whether it can be edited here'),
      p('note', 'object', 'In a side panel or note menu: `{ id, permission, updated_at }`. `note()` also has the text.'),
      p('gallery', 'text', 'On a page opened from a link to a gallery item: its `id`'),
    ]),
    example: "when.opens(() => {\n  if (!context().editable) part('add').hide();\n});", see: ['onContext', 'note', 'places.block', 'gallery'],
  },
  {
    id: 'onContext', group: 'Environment', code: 'onContext(fn)', find: 'listen block code changed note changed',
    text: 'Runs a function now and each time the text of the note block or the current note changes.',
    params: [need('fn', 'function', 'Receives the result of `context()`.')], gives: gives('function', 'Removes the listener.'),
    body: ["It runs immediately, so the example uses it in `when.opens()`. Variables and text aren't available in top-level code."],
    example: "when.opens(() => {\n  onContext(({ code = '' }) => {\n    data.lines = split(code).length;\n  });\n});", see: ['context', 'when.noteChange', 'code-files'],
  },
  {
    id: 'connect', group: 'Environment', code: 'await connect()', find: 'hello init start handshake granted features slot version',
    text: 'Connects to the app. Module maker modules do this when they start, so never call it again.',
    gives: gives('object', '', [
      p('slot', 'object', 'Placement: `{ type, title, language }`'), p('module', 'object', "`{ id, name, version }`, with the name in the app's language"), p('language', 'text', '`en`, `ja`, `zh-Hans` or `zh-Hant`'),
      p('granted', 'list of texts', 'Granted permissions'), p('features', 'list of texts', 'App features that the user has turned on, such as `reminders` and `tasks`'), p('context', 'object', 'Result of `context()`'), p('theme', 'object', 'Result of `theme()`'), p('hostApi', 'number', 'API version of the app: 2'),
    ]),
    errors: [no('timeout', "The page isn't open in the app.")],
    example: "// In a module built without the module maker:\nconst { slot, language: spoken } = await connect();\ndocument.body.append(`${slot.type} ${spoken}`);", see: ['outside-kit', 'start', 'context'],
  },
  {
    id: 'fitHeight', group: 'Environment', code: 'fitHeight()', only: ['block', 'action'], find: 'size resize height frame tall',
    text: 'Keeps the frame as tall as its content. Note blocks and dialogs of module maker modules do this automatically: only modules built without the module maker need it.',
    gives: gives('function', 'Removes the listener.'), body: ["In the note menu, this opens the dialog. Don't give the page a height based on the frame, such as `100vh`."],
    example: "// A note menu action with a dialog, built without the module maker:\nawait connect();\ndocument.body.append('Select a colour');\nfitHeight();", see: ['places.action', 'places.block'],
  },
  {
    id: 'request', group: 'Environment', code: 'await request(method, params, timeout)', find: 'raw call low level rpc message',
    text: 'Calls a method of the app by name. All other methods are based on it.',
    params: [need('method', 'text', 'Method name, such as `notes.list`'), p('params', 'object', 'Parameters of the method', '{}'), p('timeout', 'number', 'Maximum time to wait for the response, in milliseconds', '30000')],
    gives: gives('object', 'The raw response. For example, `notes.get` returns only the note in it.'), errors: [no('unknown_method', "The app doesn't support this method."), no('timeout', 'There was no response in time.')],
    example: "when.opens(async () => {\n  const { labels: all } = await request('labels.list');\n  data.labels = all.length;\n});", see: ['NotesError'],
  },
  {
    id: 'NotesError', kind: 'value', group: 'Environment', code: 'NotesError', find: 'exception catch failed error code try',
    text: 'The error that a failed call throws.',
    gives: gives('error', '', [p('code', 'text', 'Error code. See [All error codes](error-codes).'), p('message', 'text', 'Error message in English'), p('data', 'object', 'Details, such as `data.note` for `conflict`')]),
    example: "when.pressed('archive', async () => {\n  try {\n    await notes.update(data.noteId, { archived: true });\n  } catch (error) {\n    if (error.code === 'http_404') toast('Note not found');\n    else throw error;\n  }\n});", see: ['error-codes', 'trouble', 'tip-errors'],
  },
];
