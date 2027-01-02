// Windows, menus and fields of the kit (kit/dialog.js, menu.js, popover.js, snack.js, notice.js, fields.js).
import { gives, inside, need, p } from './tools.js';

const LABEL = need('label', 'text', 'Label. Translate it with `t()`.');

export default [
  {
    id: 'dialog', group: 'Dialogs', code: 'await dialog(options)', find: 'modal window popup form custom',
    text: 'Opens a dialog with custom content. For a simple question or message, use `confirm()`, `ask()`, `choose()` or `tell()`.',
    params: inside(
      'options', need('title', 'text', 'Dialog title'), p('body', 'element or list', 'Content. The element with `data-focus` gets the focus.', '[]'),
      need('actions', 'list of objects', 'Buttons, main button last: `{ label, value, primary, danger, start }`. If `value` is a function that returns `undefined`, the dialog stays open. `start` puts the button at the other end.'),
      p('onOpen', 'function', 'Runs when opened. Receives `{ enable(on), finish(value) }` to enable or disable the main button and close the dialog.'), p('name', 'text', 'CSS class. `wide` makes the dialog wider.'),
    ),
    gives: gives('value', 'Value of the pressed button, or `null` if closed another way'),
    example: 'when.pressed(\'rate\', async () => {\n  const stars = choices(t(\'Stars\'), upTo(5).map((n) => ({ value: n, label: `${n}` })), 3);\n  const rating = await dialog({\n    title: t(\'Rating\'),\n    body: stars.el,\n    actions: [{ label: t(\'Cancel\'), value: null }, { label: t(\'Save\'), primary: true, value: stars.read }],\n  });\n  if (rating) data.rating = rating;\n});',
    see: ['confirm', 'ask', 'choose', 'field', 'popover'],
  },
  {
    id: 'popover', group: 'Dialogs', code: 'popover(anchor, children, options)', find: 'card dropdown floating bubble',
    text: "Opens a popover below an element, for content that doesn't fit in a menu.",
    params: [need('anchor', 'element', 'Anchor element'), need('children', 'element or list', 'Content'), ...inside('options', p('label', 'text', 'Name for screen readers'), p('onClose', 'function', 'Runs when closed.'))],
    gives: gives('object', '', [p('card', 'element', 'Popover element'), p('close()', 'function', 'Closes the popover.'), p('spot()', 'function', 'Updates the position after a size change')]),
    body: ['Closes on Escape, on a press outside, or with `closePopover()`.'],
    example: 'when.pressed(\'info\', () => {\n  popover(part(\'info\').node, el(\'p\', null, t(\'One glass is 200 ml.\')), { label: t(\'Info\') });\n});', see: ['openMenu', 'dialog', 'closePopover'],
  },
  { id: 'closePopover', group: 'Dialogs', code: 'closePopover(options)', find: 'hide card', text: 'Closes the open `popover()`, if any.', params: inside('options', p('focus', 'yes/no', 'Returns the focus to the previous element.', 'true')), example: "when.opens(() => closePopover());", see: ['popover'] },
  { id: 'popoverOpen', group: 'Dialogs', code: 'popoverOpen()', find: 'is open card', text: 'Returns whether a `popover()` is open.', gives: gives('yes/no', ''), example: "addEventListener('keydown', (e) => {\n  if (e.key === 'n' && !isTyping(e) && !popoverOpen()) go('newBook');\n});", see: ['popover'] },
  {
    id: 'openMenu', group: 'Menus', code: 'openMenu(anchor, items, options)', find: 'context menu dropdown right click options more',
    text: 'Opens a menu next to an element. On phones it opens from the bottom. In note blocks, `popover()` has more space.',
    params: [
      need('anchor', 'element', 'Anchor element'), need('items', 'list of objects', 'Menu items, or a function that returns them'),
      ...inside('options', p('label', 'text', 'Title on phones, and name for screen readers'), p('point', 'object', 'Position `{ x, y }` to open at instead, such as for a right click'), p('still', 'function', 'Runs when an item is selected. If it returns `false`, the menu only closes, such as when the target no longer exists.')),
    ],
    body: [
      { heading: 'Menu items' },
      { params: [
        need('label', 'text', 'Label'), need('onPick', 'function', 'Runs when pressed.'), p('icon', 'text', 'SVG path of the icon'), p('hint', 'text', 'Small text at the end'), p('checked', 'yes/no', 'Check mark, or space for one'),
        p('danger', 'yes/no', 'Red, for destructive actions'), p('disabled', 'yes/no', 'Disables the item.'), p('stay', 'yes/no', 'Keeps the menu open. If the items come from a function, it runs again.'),
        p('menu', 'list of objects', 'Submenu, instead of `onPick`'), p('custom', 'function', 'Custom row: `(pick) => element`. `pick(fn)` closes the menu and runs `fn`.'),
      ] },
      "Also `{ heading: 'Move to' }` and `{ divider: true }`. `null` and `false` are ignored.",
    ],
    example: 'when.pressed(\'more\', (book, index, event) => {\n  openMenu(event.currentTarget, [\n    { label: t(\'Read\'), checked: book.done, onPick: () => (book.done = !book.done) },\n    { divider: true },\n    { label: t(\'Delete\'), danger: true, onPick: () => data.books.splice(index, 1) },\n  ], { label: book.title });\n});',
    see: ['choose', 'popover', 'closeMenu'],
  },
  { id: 'closeMenu', group: 'Menus', code: 'closeMenu(options)', find: 'hide', text: 'Closes the open menu, if any.', params: inside('options', p('focus', 'yes/no', 'Returns the focus to the previous element.', 'true')), example: 'when.opens(() => closeMenu());', see: ['openMenu'] },
  { id: 'menuOpen', group: 'Menus', code: 'menuOpen()', find: 'is open', text: 'Returns whether an `openMenu()` menu is open.', gives: gives('yes/no', ''), example: "when.every(5, () => {\n  if (!menuOpen()) data.step += 1;\n});", see: ['openMenu'] },
  {
    id: 'field', group: 'Form fields', code: 'field(options)', find: 'input text form validate check wrong line write',
    text: 'Creates a single-line text field with a label and validation. For layouts, use the [Text field](parts.textField) component.',
    params: inside('options', LABEL, p('value', 'text', 'Default value', "''"), p('hint', 'text', 'Helper text'), p('check', 'function', 'Returns an error message, or empty text if valid. A single space marks an error without a message.'), p('onInput', 'function', 'Runs on every change, with `(fine, input)`.')),
    gives: gives('object', '', [p('el', 'element', 'Element to add to the page'), p('input', 'element', '`input` element'), p('read()', 'function', 'Returns the entered text, or `undefined` if invalid.'), p('show()', 'function', 'Shows the current error.')]),
    body: ['Other options are passed to the `input`, such as `placeholder`, `maxLength`, `type` and `data-focus`.'],
    example: 'when.pressed(\'year\', async () => {\n  const year = field({ label: t(\'Year\'), inputMode: \'numeric\', check: (text) => (/^\\d{4}$/.test(text) ? \'\' : t(\'Enter four digits\')) });\n  const value = await dialog({ title: t(\'Select a year\'), body: year.el, actions: [{ label: t(\'Cancel\'), value: null }, { label: t(\'OK\'), primary: true, value: year.read }] });\n  if (value) data.year = number(value);\n});',
    see: ['ask', 'parts.textField', 'dialog'],
  },
  {
    id: 'select', group: 'Form fields', code: 'select(label, options, value, onPick, props)', find: 'dropdown combo list option choose',
    text: 'Creates a native dropdown. For layouts, use the [Select](parts.choice) component.',
    params: [LABEL, need('options', 'list of objects', 'List of `{ value, label }`'), p('value', 'any', 'Default value'), p('onPick', 'function', 'Runs when an option is selected, with its value.'), p('props', 'object', 'Attributes of the `select`')],
    gives: gives('object', '', [p('el', 'element', 'Element to add to the page'), p('input', 'element', '`select` element'), p('read()', 'function', 'Returns the current value.'), p('set(value, options)', 'function', 'Sets the value, and the options if given.')]),
    example: 'when.opens(() => {\n  const sizes = select(t(\'Size\'), [{ value: 200, label: \'200 ml\' }, { value: 300, label: \'300 ml\' }], data.size, (size) => (data.size = size));\n  part(\'area\').node.append(sizes.el);\n});', see: ['choices', 'choose', 'parts.choice'],
  },
  {
    id: 'choices', group: 'Form fields', code: 'choices(label, options, value, onPick)', find: 'radio buttons pick one option round',
    text: 'Creates a group of radio buttons.',
    params: [LABEL, need('options', 'list of objects', 'List of `{ value, label, hint }`'), p('value', 'any', 'Default value'), p('onPick', 'function', 'Runs when an option is selected, with its value.')],
    gives: gives('object', '', [p('el', 'element', 'Element to add to the page'), p('read()', 'function', 'Returns the current value.')]),
    example: 'when.opens(() => {\n  const days = choices(t(\'Starts on\'), [{ value: 1, label: t(\'Monday\') }, { value: 7, label: t(\'Sunday\') }], data.start, (day) => (data.start = day));\n  part(\'area\').node.append(days.el);\n});', see: ['select', 'choose', 'parts.choice'],
  },
  {
    id: 'snack', group: 'Messages', code: 'snack(text, options)', find: 'snackbar toast message undo notification',
    text: "Shows a message at the bottom of the screen, with more options than `toast()`. The text isn't translated automatically.",
    params: [
      need('text', 'text', 'Text to show'),
      ...inside('options', p('undo', 'function', 'Adds an "Undo" button that runs this function.'), p('action', 'object', 'Custom button: `{ label, run }`'), p('keep', 'yes/no', 'No time limit: stays until the next message or `hideSnack()`', 'false'), p('quiet', 'yes/no', "Doesn't replace a visible message.", 'false')),
    ],
    gives: gives('function', 'Hides the message, if it is still visible.'),
    example: 'when.pressed(\'read\', async () => {\n  const done = snack(t(\'Reading your notes\'), { keep: true });\n  const { notes: found } = await notes.list({ limit: 200 });\n  data.titles = found.map(titleOf);\n  done();\n});', see: ['toast', 'hideSnack', 'makeNotice'],
  },
  { id: 'hideSnack', group: 'Messages', code: 'hideSnack(options)', find: 'close message toast dismiss', text: 'Hides the message at the bottom of the screen.', params: inside('options', p('kept', 'yes/no', 'Only if the message has no time limit', 'false')), example: 'when.opens(() => hideSnack());', see: ['snack', 'toast'] },
  {
    id: 'makeNotice', group: 'Messages', code: 'makeNotice()', find: 'banner warning error line status offline wrong',
    text: "Creates a banner for an ongoing error. The module shows one automatically when its data can't be saved.",
    gives: gives('object', '', [p('el', 'element', 'Banner element. Add it to the page at the start.'), p('show(text)', 'function', 'Shows the text, or hides the banner if empty. Returns whether the text changed.')]),
    example: "const notice = makeNotice();\ndocument.body.prepend(notice.el);\nconst load = retrying(async () => {\n  data.labels = (await labels.list()).length;\n}, { onChange: () => notice.show(load.error ? trouble(load.error) : '') });\nwhen.opens(load);", see: ['toast', 'trouble', 'retrying'],
  },
  {
    id: 'reveal', group: 'Messages', code: 'reveal(element)', find: 'scroll into view visible show jump',
    text: 'Scrolls an element into view, also in note blocks.', params: [need('element', 'element', 'Element to show')], body: ['In note blocks, it only works right after a press.'],
    example: "when.pressed('today', () => reveal(part('now').node));", see: ['part.focus', 'ui.reveal'],
  },
];
