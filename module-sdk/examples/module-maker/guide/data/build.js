// Drawing by hand, as in a free area (kit/elements.js).
import { gives, inside, need, p } from './tools.js';

const NODE = need('node', 'element', 'Element');

export default [
  {
    id: 'el', group: 'Elements', code: 'el(tag, props, ...children)', find: 'createElement html element dom div span button create tag make',
    text: 'Creates an HTML element.',
    params: [
      need('tag', 'text', 'Tag name: `div`, `p`, `button`, `canvas`…'),
      p('props', 'object', 'Attributes, or `null`. Names starting with `on`, such as `onclick`, add event listeners. `style` takes an object. `null` and `false` values are ignored.'),
      p('...children', 'text or element', 'Content. Can include lists. `null` and `false` are ignored.'),
    ],
    gives: gives('element', 'New element, not yet added to the page'),
    body: [{ tip: 'Text is never parsed as HTML, so text from other users is safe.' }],
    example: "when.opens(() => {\n  const count = el('b', null, String(data.glasses));\n  part('area').node.replaceChildren(\n    el('p', { class: 'total', style: { color: 'var(--notes-primary)' } }, 'So far: ', count),\n  );\n});",
    see: ['svg', 'place', 'parts.area', 'part.node'],
  },
  {
    id: 'svg', group: 'Elements', code: 'svg(tag, props, ...children)', find: 'draw drawing shape circle line path vector chart',
    text: 'Creates an element inside an `svg`, like `el()`.',
    params: [need('tag', 'text', '`svg`, `circle`, `path`, `text`…'), p('props', 'object', 'Attributes'), p('...children', 'text or element', 'Content')],
    gives: gives('element', ''),
    example: "when.opens(() => {\n  const share = Math.min(1, data.glasses / data.goal);\n  part('area').node.replaceChildren(\n    svg('svg', { viewBox: '0 0 100 10', style: { width: '100%' } },\n      svg('rect', { width: 100 * share, height: 10, rx: 5, fill: 'var(--notes-accent)' }),\n    ),\n  );\n});",
    see: ['el', 'icon'],
  },
  {
    id: 'icon', group: 'Elements', code: 'icon(path, name)', find: 'svg symbol picture material glyph',
    text: 'Creates an icon from an SVG path, in the colour of the surrounding text.',
    params: [need('path', 'text', '`d` of an SVG path, 24 × 24'), p('name', 'text', 'CSS class')], gives: gives('element', 'Icon element, ignored by screen readers. Add text with its meaning.'),
    example: "const PLUS = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z';\nwhen.opens(() => part('area').node.append(icon(PLUS)));", see: ['svg', 'button'],
  },
  {
    id: 'button', group: 'Elements', code: 'button(label, options)', find: 'press click make',
    text: "Creates a button in the app's style. For layouts, use the [Button](parts.button) component.",
    params: [
      need('label', 'text', 'Label. Translate it with `t()`.'),
      ...inside('options', p('onclick', 'function', 'Runs when pressed.'), p('icon', 'text', 'SVG path of the icon'), p('round', 'yes/no', 'Shows only the icon. The label becomes the tooltip and screen reader text.'), p('class', 'text', 'Style: `primary`, `tonal`, `text` or `danger`')),
    ],
    gives: gives('element', ''), body: ['Other options are set as attributes, such as `disabled`.'],
    example: 'when.opens(() => {\n  const more = button(t(\'More\'), { class: \'tonal\', onclick: () => go(\'details\') });\n  part(\'area\').node.append(more);\n});', see: ['parts.button', 'el', 'choices'],
  },
  {
    id: 'place', group: 'Rendering', code: 'place(parent, nodes)', find: 'children update diff render list keep focus draw',
    text: 'Updates the children of an element without recreating existing ones.',
    params: [need('parent', 'element', 'Parent element'), need('nodes', 'list', 'All child elements, in order')],
    body: ['Focus and animations are preserved. Reuse the same elements on each render.'],
    example: "const rows = new Map();\nconst rowOf = (book) => {\n  if (!rows.has(book.id)) rows.set(book.id, el('p', null, book.title));\n  return rows.get(book.id);\n};\nconst draw = () => place(part('area').node, data.books.map(rowOf));\nwhen.opens(draw);\nwhen.changes('books', draw);", see: ['refill', 'keepFocus', 'el'],
  },
  {
    id: 'refill', group: 'Rendering', code: 'refill(node, key, make)', find: 'render update changed only when cache draw again',
    text: 'Re-renders the content of an element only if it changed.',
    params: [NODE, need('key', 'text', 'All displayed values as one text. If unchanged, nothing is rendered.'), need('make', 'function', 'Returns the content: an element, text or a list of them.')],
    gives: gives('yes/no', 'Whether it was re-rendered'),
    example: "const draw = () => refill(part('area').node, `${data.glasses}`, () => el('b', null, num(data.glasses)));\nwhen.opens(draw);\nwhen.changes('glasses', draw);", see: ['place', 'keepFocus'],
  },
  {
    id: 'keepFocus', group: 'Rendering', code: 'keepFocus(root, draw, fallback)', find: 'focus cursor keyboard render draw again',
    text: 'Re-renders the content of an element without losing the focus.',
    params: [need('root', 'element', 'Element to re-render'), need('draw', 'function', 'Render function'), p('fallback', 'function', 'Returns the element to focus if the previous one no longer exists: `(key)`.')],
    body: ['The focus moves to the element with the same `data-key`. Set one on each button.'],
    example: "const draw = () => part('area').node.replaceChildren(\n  ...data.books.map((book) => el('button', { 'data-key': book.id, onclick: () => go('book', book) }, book.title)),\n);\nwhen.opens(draw);\nwhen.changes('books', () => keepFocus(part('area').node, draw));", see: ['giveBack', 'place'],
  },
  {
    id: 'giveBack', group: 'Rendering', code: 'giveBack(element)', find: 'focus return restore after dialog draw again',
    text: 'Returns the focus to an element, or after a re-render to the one with the same `data-key`.',
    params: [need('element', 'element', 'Previously focused element, from `document.activeElement`')],
    example: "when.pressed('draw', () => {\n  const before = document.activeElement;\n  part('area').node.replaceChildren(el('button', { 'data-key': 'more' }, 'More'));\n  giveBack(before);\n});", see: ['keepFocus', 'part.focus'],
  },
  {
    id: 'oncePerFrame', group: 'Rendering', code: 'oncePerFrame(draw, options)', find: 'requestAnimationFrame throttle performance speed render draw',
    text: 'Returns a function that renders at most once per frame, however often it is called.',
    params: [need('draw', 'function', 'Render function'), ...inside('options', p('hold', 'yes/no', "Waits while a button is held down, so that recreated buttons don't lose the press.", 'false'))],
    gives: gives('function', 'Function to call after every change'),
    example: "const draw = oncePerFrame(() => {\n  part('area').node.textContent = `${data.x}, ${data.y}`;\n});\naddEventListener('pointermove', (e) => {\n  data.x = e.clientX;\n  data.y = e.clientY;\n  draw();\n});", see: ['atMost', 'refill'],
  },
  {
    id: 'sortable', group: 'Drag and drop', code: 'sortable(options)', find: 'drag drop reorder sort move order cards kanban touch finger',
    text: 'Makes items draggable within a list or to another list. On touch screens, a long press starts the drag, so the page can still scroll.',
    params: inside('options',
      need('root', 'element', 'Element that contains the lists. One call is enough.'), need('item', 'text', 'CSS selector of the items, such as `li`'), need('list', 'text', 'CSS selector of the lists'),
      need('onDrop', 'function', 'Runs on drop: `(node, { list, at })`, with the new list and position. Outside the lists, `list` is `null`. Re-render the lists afterwards.'),
      p('zone', 'text', 'CSS selector of the drop area around each list', 'list'), p('ignore', 'text', "CSS selector of elements that don't start a drag", "'button, input, textarea, a, label'"), p('gap', 'number', 'Spacing between items, in pixels', '8'),
      p('axis', 'text', '`x` if the items are in a row', "'y'"), p('scroller', 'element', 'Element that scrolls horizontally near its edges'), p('canDrag', 'function', 'Returns whether an item can be dragged: `(node)`.'), p('onTap', 'function', 'Runs on a press without dragging: `(node, event)`.'), p('onHold', 'function', 'Runs on a long press without dragging: `(node, { x, y })`.')),
    body: ['CSS classes during a drag: `placeholder` for the original position, `ghost` for the dragged item, `drop` for the list below it.', { tip: "Add an alternative for users who can't drag, such as a button that moves items up. The [Board](parts.board) component has one." }],
    example: "const list = el('ul');\nconst draw = () => place(list, data.books.map((book) => el('li', { 'data-id': book.id }, book.title)));\nwhen.opens(() => {\n  const root = part('area').node;\n  root.append(list);\n  draw();\n  sortable({\n    root,\n    item: 'li',\n    list: 'ul',\n    onDrop(node, { list: to, at }) {\n      const from = data.books.findIndex((book) => book.id === node.dataset.id);\n      if (to) data.books.splice(at, 0, ...data.books.splice(from, 1));\n      draw();\n    },\n  });\n});",
    see: ['parts.board', 'dragging', 'animate'],
  },
  {
    id: 'dragging', group: 'Drag and drop', code: 'dragging()', find: 'drag busy wait',
    text: 'Returns whether an item is being dragged.', gives: gives('yes/no', ''), body: ["Don't re-render the list during a drag, or the dragged item disappears."],
    example: "when.changes('books', () => {\n  if (!dragging()) part('area').node.textContent = data.books.map((book) => book.title).join(', ');\n});", see: ['sortable'],
  },
  {
    id: 'grow', group: 'Utilities', code: 'grow(textarea)', find: 'textarea auto height size lines',
    text: 'Adjusts the height of a `textarea` to its text.', params: [need('textarea', 'element', '`textarea` element')], gives: gives('element', 'The same element'),
    example: "when.opens(() => {\n  part('area').node.append(grow(el('textarea', { 'aria-label': 'Ideas' })));\n});", see: ['el', 'parts.textField'],
  },
  {
    id: 'topmost', group: 'Utilities', code: 'topmost()', find: 'dialog open layer floating tooltip overlay z-index top window',
    text: 'Returns the parent for floating elements: the open dialog, or else the page.', gives: gives('element', 'Dialog, or `document.body`'),
    body: ["Anything outside an open dialog is dimmed, can't be pressed and isn't read out. `toast()`, `popover()` and `openMenu()` handle this automatically."],
    example: "when.pressed('hint', () => {\n  const hint = el('p', { class: 'hint' }, 'Hint');\n  topmost().append(hint);\n  setTimeout(() => hint.remove(), 2000);\n});", see: ['dialog', 'popover', 'toast'],
  },
  {
    id: 'say', group: 'Utilities', code: 'say(text, after)', find: 'accessibility aria live announce screen reader blind tell',
    text: 'Announces text to screen readers without showing it. Use it if nothing else on the page announces the change.',
    params: [need('text', 'text', 'Text to announce. Translate it with `t()`.'), p('after', 'number', 'Delay in milliseconds. Skipped if another text follows in the meantime.', '0')],
    body: ['`toast()` is announced automatically.'],
    example: 'when.pressed(\'up\', (book, index) => {\n  data.books.splice(index - 1, 0, ...data.books.splice(index, 1));\n  say(t(\'Moved up\'));\n});', see: ['toast', 'tip-everyone'],
  },
  {
    id: 'copyText', group: 'Utilities', code: 'copyText(text)', find: 'clipboard copy paste share',
    text: 'Copies text to the clipboard.', params: [need('text', 'text', 'Text to copy')], gives: gives('yes/no', 'Whether the text was copied'),
    body: ["Only works right after a press, before the first `await`. Modules can't read the clipboard, only what is pasted into a field."],
    example: "when.pressed('copy', () => {\n  if (copyText(data.books.map((book) => book.title).join('\\n'))) toast('Copied');\n});", see: ['ui.saveFile', 'sandbox'],
  },
];
