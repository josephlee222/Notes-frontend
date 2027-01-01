// Windows, menus and fields of the kit (kit/dialog.js, menu.js, popover.js, snack.js, notice.js, fields.js).
import { gives, inside, need, p } from './tools.js';

const LABEL = need('label', 'text', 'What it is called. Put it through `t()` for other languages.');

export default [
  {
    id: 'dialog', group: 'Windows', code: 'await dialog(options)', find: 'modal window popup form custom',
    text: 'Opens a window with anything in it. For a question or a message, `confirm()`, `ask()`, `choose()` and `tell()` are shorter.',
    params: inside(
      'options', need('title', 'text', 'The heading.'), p('body', 'element or list', 'What is in it. The one with `data-focus` gets the focus.', '[]'),
      need('actions', 'list of things', 'The buttons, the main one last: `{ label, value, primary, danger, start }`. `value` may be a function: when it gives `undefined`, the window stays. With `start` it stands at the other end.'),
      p('onOpen', 'function', 'Gets `{ enable(on), finish(value) }`, to switch the main button on and off, and to end the window.'), p('name', 'text', 'A class. `wide` makes it wide.'),
    ),
    gives: gives('the value', 'That of the button that was pressed. `null` when the window was closed in another way.'),
    example: 'when.pressed(\'rate\', async () => {\n  const stars = choices(t(\'Stars\'), upTo(5).map((n) => ({ value: n, label: `${n}` })), 3);\n  const rating = await dialog({\n    title: t(\'How was it?\'),\n    body: stars.el,\n    actions: [{ label: t(\'Cancel\'), value: null }, { label: t(\'Save\'), primary: true, value: stars.read }],\n  });\n  if (rating) data.rating = rating;\n});',
    see: ['confirm', 'ask', 'choose', 'field', 'popover'],
  },
  {
    id: 'popover', group: 'Windows', code: 'popover(anchor, children, options)', find: 'card dropdown floating bubble',
    text: 'Opens a card under something, for what doesn\'t fit in a menu.',
    params: [need('anchor', 'element', 'What it belongs to.'), need('children', 'element or list', 'What is in it.'), ...inside('options', p('label', 'text', 'Its name for screen readers.'), p('onClose', 'function', 'Runs when it is closed.'))],
    gives: gives('object', '', [p('card', 'element', 'The card.'), p('close()', 'command', 'Closes it.'), p('spot()', 'command', 'Puts it in its place again, after it changed size.')]),
    body: ['It closes with Escape, with a press somewhere else, and with `closePopover()`.'],
    example: 'when.pressed(\'info\', () => {\n  popover(part(\'info\').node, el(\'p\', null, t(\'One glass is 200 ml.\')), { label: t(\'Info\') });\n});', see: ['openMenu', 'dialog', 'closePopover'],
  },
  { id: 'closePopover', group: 'Windows', code: 'closePopover(options)', find: 'hide card', text: 'Closes the card of `popover()` that is open, if there is one.', params: inside('options', p('focus', 'yes or no', 'Gives the focus back to what it had before.', 'true')), example: "when.opens(() => closePopover());", see: ['popover'] },
  { id: 'popoverOpen', group: 'Windows', code: 'popoverOpen()', find: 'is open card', text: 'Whether a card of `popover()` is open.', gives: gives('yes or no', ''), example: "addEventListener('keydown', (e) => {\n  if (e.key === 'n' && !isTyping(e) && !popoverOpen()) go('newBook');\n});", see: ['popover'] },
  {
    id: 'openMenu', group: 'Menus', code: 'openMenu(anchor, items, options)', find: 'context menu dropdown right click options more',
    text: 'Opens a menu beside what was pressed. On a phone it comes from the bottom, and in a block `popover()` has more room.',
    params: [
      need('anchor', 'element', 'What it belongs to.'), need('items', 'list of things', 'What is in it, or a function that gives the list.'),
      ...inside('options', p('label', 'text', 'Its title on a phone, and its name for screen readers.'), p('point', 'object', '`{ x, y }` to open there instead, as for a right click.'), p('still', 'function', 'Asked when something is picked: with `false` the menu only closes. For when what it is about may be gone by then.')),
    ],
    body: [
      { heading: 'What can be in it' },
      { params: [
        need('label', 'text', 'What it says.'), need('onPick', 'function', 'What it does.'), p('icon', 'text', 'The outline of an icon.'), p('hint', 'text', 'Small words at its end.'), p('checked', 'yes or no', 'Puts a tick there, or room for one.'),
        p('danger', 'yes or no', 'Red, for deleting.'), p('disabled', 'yes or no', 'It can\'t be picked now.'), p('stay', 'yes or no', 'The menu stays open. When the items come from a function, it is asked again.'),
        p('menu', 'list of things', 'A menu in this one, in place of `onPick`.'), p('custom', 'function', 'A row of your own: `(pick) => element`. `pick(fn)` closes the menu and runs `fn`.'),
      ] },
      'Or `{ heading: \'Move to\' }`, or `{ divider: true }`. What is `null` or `false` is left out.',
    ],
    example: 'when.pressed(\'more\', (book, index, event) => {\n  openMenu(event.currentTarget, [\n    { label: t(\'Read\'), checked: book.done, onPick: () => (book.done = !book.done) },\n    { divider: true },\n    { label: t(\'Delete\'), danger: true, onPick: () => data.books.splice(index, 1) },\n  ], { label: book.title });\n});',
    see: ['choose', 'popover', 'closeMenu'],
  },
  { id: 'closeMenu', group: 'Menus', code: 'closeMenu(options)', find: 'hide', text: 'Closes the menu that is open, if there is one.', params: inside('options', p('focus', 'yes or no', 'Gives the focus back to what it had before.', 'true')), example: 'when.opens(() => closeMenu());', see: ['openMenu'] },
  { id: 'menuOpen', group: 'Menus', code: 'menuOpen()', find: 'is open', text: 'Whether a menu of `openMenu()` is open.', gives: gives('yes or no', ''), example: "when.every(5, () => {\n  if (!menuOpen()) data.step += 1;\n});", see: ['openMenu'] },
  {
    id: 'field', group: 'Fields', code: 'field(options)', find: 'input text form validate check wrong',
    text: 'Makes a line to write in, with its name, and says what is wrong with what is typed. In the layout there is [a part](parts.textField) for it.',
    params: inside('options', LABEL, p('value', 'text', 'What is in it at first.', "''"), p('hint', 'text', 'Small words under it.'), p('check', 'function', 'Gets the text and gives what is wrong with it, or an empty text. A single space means wrong, without words.'), p('onInput', 'function', 'Runs at every change, with `(fine, input)`.')),
    gives: gives('object', '', [p('el', 'element', 'All of it, for the page.'), p('input', 'element', 'The `input` itself.'), p('read()', 'command', 'What is typed, or `undefined` when something is wrong with it.'), p('show()', 'command', 'Says what is wrong now.')]),
    body: ['Everything else goes to the `input`, such as `placeholder`, `maxLength`, `type` and `data-focus`.'],
    example: 'when.pressed(\'year\', async () => {\n  const year = field({ label: t(\'Year\'), inputMode: \'numeric\', check: (text) => (/^\\d{4}$/.test(text) ? \'\' : t(\'Four digits\')) });\n  const value = await dialog({ title: t(\'Which year?\'), body: year.el, actions: [{ label: t(\'Cancel\'), value: null }, { label: t(\'OK\'), primary: true, value: year.read }] });\n  if (value) data.year = number(value);\n});',
    see: ['ask', 'parts.textField', 'dialog'],
  },
  {
    id: 'select', group: 'Fields', code: 'select(label, options, value, onPick, props)', find: 'dropdown combo list option choose',
    text: 'Makes a list to pick from, the one of the device. In the layout there is [a part](parts.choice) for it.',
    params: [LABEL, need('options', 'list of things', '`{ value, label }` each.'), p('value', 'any value', 'The one that is picked at first.'), p('onPick', 'function', 'Runs with the value of what is picked.'), p('props', 'object', 'Attributes for the `select`.')],
    gives: gives('object', '', [p('el', 'element', 'All of it, for the page.'), p('input', 'element', 'The `select` itself.'), p('read()', 'command', 'The value now.'), p('set(value, options)', 'command', 'Picks another, and changes the list when you give one.')]),
    example: 'when.opens(() => {\n  const sizes = select(t(\'Size\'), [{ value: 200, label: \'200 ml\' }, { value: 300, label: \'300 ml\' }], data.size, (size) => (data.size = size));\n  part(\'area\').node.append(sizes.el);\n});', see: ['choices', 'choose', 'parts.choice'],
  },
  {
    id: 'choices', group: 'Fields', code: 'choices(label, options, value, onPick)', find: 'radio buttons pick one option',
    text: 'Makes round buttons to pick one from.',
    params: [LABEL, need('options', 'list of things', '`{ value, label, hint }` each.'), p('value', 'any value', 'The one that is picked at first.'), p('onPick', 'function', 'Runs with the value of what is picked.')],
    gives: gives('object', '', [p('el', 'element', 'All of it, for the page.'), p('read()', 'command', 'The value now.')]),
    example: 'when.opens(() => {\n  const days = choices(t(\'Starts on\'), [{ value: 1, label: t(\'Monday\') }, { value: 7, label: t(\'Sunday\') }], data.start, (day) => (data.start = day));\n  part(\'area\').node.append(days.el);\n});', see: ['select', 'choose', 'parts.choice'],
  },
  {
    id: 'snack', group: 'Messages', code: 'snack(text, options)', find: 'snackbar toast message undo notification',
    text: 'The message at the bottom that `toast()` makes, with more to set. Its text isn\'t translated by itself.',
    params: [
      need('text', 'text', 'What to say.'),
      ...inside('options', p('undo', 'function', 'Puts a button Undo in it, which does this.'), p('action', 'object', 'Another button: `{ label, run }`.'), p('keep', 'yes or no', 'It stays until another one comes, or `hideSnack()`.', 'false'), p('quiet', 'yes or no', 'Doesn\'t take the place of one that is there.', 'false')),
    ],
    gives: gives('function', 'Takes it away, if it is still there.'),
    example: 'when.pressed(\'read\', async () => {\n  const done = snack(t(\'Reading your notes\'), { keep: true });\n  const { notes: found } = await notes.list({ limit: 200 });\n  data.titles = found.map(titleOf);\n  done();\n});', see: ['toast', 'hideSnack', 'makeNotice'],
  },
  { id: 'hideSnack', group: 'Messages', code: 'hideSnack(options)', find: 'close message toast dismiss', text: 'Takes the message at the bottom away.', params: inside('options', p('kept', 'yes or no', 'Only when it is one that stays.', 'false')), example: 'when.opens(() => hideSnack());', see: ['snack', 'toast'] },
  {
    id: 'makeNotice', group: 'Messages', code: 'makeNotice()', find: 'banner warning error line status offline',
    text: 'Makes a line that says what is wrong for as long as it is. The module shows one by itself when its data can\'t be saved.',
    gives: gives('object', '', [p('el', 'element', 'The line. Put it on the page at the start.'), p('show(text)', 'command', 'Says this, or nothing for an empty text. Gives whether that was new.')]),
    example: "const notice = makeNotice();\ndocument.body.prepend(notice.el);\nconst load = retrying(async () => {\n  data.labels = (await labels.list()).length;\n}, { onChange: () => notice.show(load.error ? trouble(load.error) : '') });\nwhen.opens(load);", see: ['toast', 'trouble', 'retrying'],
  },
  {
    id: 'reveal', group: 'Messages', code: 'reveal(element)', find: 'scroll into view visible show jump',
    text: 'Scrolls until an element can be seen, in a block, too.', params: [need('element', 'element', 'What to show.')], body: ['In a block it works right after a press.'],
    example: "when.pressed('today', () => reveal(part('now').node));", see: ['part.focus', 'ui.reveal'],
  },
];
