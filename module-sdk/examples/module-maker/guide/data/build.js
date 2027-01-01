// Drawing by hand, as in a free area (kit/elements.js).
import { gives, inside, need, p } from './tools.js';

const NODE = need('node', 'element', 'The element.');

export default [
  {
    id: 'el', group: 'Make', code: 'el(tag, props, ...children)', find: 'createElement html element dom div span button create tag',
    text: 'Makes an element for the page.',
    params: [
      need('tag', 'text', 'What it is: `div`, `p`, `button`, `canvas`…'),
      p('props', 'object', 'Its attributes. `onclick` and others that begin with `on` listen, `style` takes an object, and what is `null` or `false` is left out. `null` when it needs none.'),
      p('...children', 'texts and elements', 'What goes in it. Lists are fine, and what is `null` or `false` is left out.'),
    ],
    gives: gives('element', 'It isn\'t on the page yet: put it in one that is.'),
    body: [{ tip: 'A text that goes in this way is never read as HTML. So a note of someone else can\'t do harm.' }],
    example: "when.opens(() => {\n  const count = el('b', null, String(data.glasses));\n  part('area').node.replaceChildren(\n    el('p', { class: 'total', style: { color: 'var(--notes-primary)' } }, 'So far: ', count),\n  );\n});",
    see: ['svg', 'place', 'parts.area', 'part.node'],
  },
  {
    id: 'svg', group: 'Make', code: 'svg(tag, props, ...children)', find: 'draw drawing shape circle line path vector chart',
    text: 'The same as `el()` for what is drawn in an `svg`.',
    params: [need('tag', 'text', '`svg`, `circle`, `path`, `text`…'), p('props', 'object', 'Its attributes.'), p('...children', 'texts and elements', 'What goes in it.')],
    gives: gives('element', ''),
    example: "when.opens(() => {\n  const share = Math.min(1, data.glasses / data.goal);\n  part('area').node.replaceChildren(\n    svg('svg', { viewBox: '0 0 100 10', style: { width: '100%' } },\n      svg('rect', { width: 100 * share, height: 10, rx: 5, fill: 'var(--notes-accent)' }),\n    ),\n  );\n});",
    see: ['el', 'icon'],
  },
  {
    id: 'icon', group: 'Make', code: 'icon(path, name)', find: 'svg symbol picture material glyph',
    text: 'An icon from its outline, in the colour of the words around it.',
    params: [need('path', 'text', 'The `d` of an SVG path in a box of 24 by 24.'), p('name', 'text', 'A class for it.')], gives: gives('element', 'Screen readers leave it out, so say in words what it means.'),
    example: "const PLUS = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z';\nwhen.opens(() => part('area').node.append(icon(PLUS)));", see: ['svg', 'button'],
  },
  {
    id: 'button', group: 'Make', code: 'button(label, options)', find: 'press click make',
    text: 'Makes a button that looks like the app\'s own. In the layout there is [a part](parts.button) for it.',
    params: [
      need('label', 'text', 'What is on it. Put it through `t()` for other languages.'),
      ...inside('options', p('onclick', 'function', 'What it does.'), p('icon', 'text', 'The outline of an icon.'), p('round', 'yes or no', 'Only the icon is seen. The label is for who can\'t see it.'), p('class', 'text', '`primary`, `tonal`, `text` or `danger`.')),
    ],
    gives: gives('element', ''), body: ['Everything else in the options becomes an attribute, such as `disabled`.'],
    example: 'when.opens(() => {\n  const more = button(t(\'More\'), { class: \'tonal\', onclick: () => go(\'details\') });\n  part(\'area\').node.append(more);\n});', see: ['parts.button', 'el', 'choices'],
  },
  {
    id: 'place', group: 'Draw again', code: 'place(parent, nodes)', find: 'children update diff render list keep focus',
    text: 'Puts these elements in another one, and leaves alone those that are in it already.',
    params: [need('parent', 'element', 'Where they go.'), need('nodes', 'list of elements', 'All that should be in it, in order.')],
    body: ['So nothing loses the focus and no movement is cut short. Keep the elements between two times you draw.'],
    example: "const rows = new Map();\nconst rowOf = (book) => {\n  if (!rows.has(book.id)) rows.set(book.id, el('p', null, book.title));\n  return rows.get(book.id);\n};\nconst draw = () => place(part('area').node, data.books.map(rowOf));\nwhen.opens(draw);\nwhen.changes('books', draw);", see: ['refill', 'keepFocus', 'el'],
  },
  {
    id: 'refill', group: 'Draw again', code: 'refill(node, key, make)', find: 'render update changed only when cache',
    text: 'Draws what is in an element again, but only when something changed.',
    params: [NODE, need('key', 'text', 'All that it shows, as one text. When it is the same as the last time, nothing happens.'), need('make', 'function', 'Gives what goes in: an element, a text or a list of them.')],
    gives: gives('yes or no', 'Whether it was drawn again.'),
    example: "const draw = () => refill(part('area').node, `${data.glasses}`, () => el('b', null, num(data.glasses)));\nwhen.opens(draw);\nwhen.changes('glasses', draw);", see: ['place', 'keepFocus'],
  },
  {
    id: 'keepFocus', group: 'Draw again', code: 'keepFocus(root, draw, fallback)', find: 'focus cursor keyboard render',
    text: 'Draws anew what is in an element without losing the focus.',
    params: [need('root', 'element', 'What is drawn anew.'), need('draw', 'function', 'Draws it.'), p('fallback', 'function', 'Gives the element that gets the focus when the one before is gone: `(key)`.')],
    body: ['It goes to the element with the same `data-key` as before. So give your buttons one.'],
    example: "const draw = () => part('area').node.replaceChildren(\n  ...data.books.map((book) => el('button', { 'data-key': book.id, onclick: () => go('book', book) }, book.title)),\n);\nwhen.opens(draw);\nwhen.changes('books', () => keepFocus(part('area').node, draw));", see: ['giveBack', 'place'],
  },
  {
    id: 'giveBack', group: 'Draw again', code: 'giveBack(element)', find: 'focus return restore after dialog',
    text: 'Gives the focus back to an element, or to the one with the same `data-key` when the page was drawn anew.',
    params: [need('element', 'element', 'What had the focus: `document.activeElement` from before.')],
    example: "when.pressed('draw', () => {\n  const before = document.activeElement;\n  part('area').node.replaceChildren(el('button', { 'data-key': 'more' }, 'More'));\n  giveBack(before);\n});", see: ['keepFocus', 'part.focus'],
  },
  {
    id: 'oncePerFrame', group: 'Draw again', code: 'oncePerFrame(draw, options)', find: 'requestAnimationFrame throttle performance speed render',
    text: 'Makes a function that draws at most once for each picture of the screen, however often it is called.',
    params: [need('draw', 'function', 'What draws.'), ...inside('options', p('hold', 'yes or no', 'Waits while a button is being pressed, so that the press isn\'t lost when buttons are made anew.', 'false'))],
    gives: gives('function', 'Call it whenever something changed.'),
    example: "const draw = oncePerFrame(() => {\n  part('area').node.textContent = `${data.x}, ${data.y}`;\n});\naddEventListener('pointermove', (e) => {\n  data.x = e.clientX;\n  data.y = e.clientY;\n  draw();\n});", see: ['atMost', 'refill'],
  },
  {
    id: 'sortable', group: 'Drag', code: 'sortable(options)', find: 'drag drop reorder sort move order cards kanban touch',
    text: 'Lets people drag things to another place in a list, or into another list. With a finger they hold them first, so that the page still scrolls.',
    params: inside('options',
      need('root', 'element', 'What the lists are in. It is listened to once, so this is called once.'), need('item', 'text', 'CSS for what can be dragged, such as `li`.'), need('list', 'text', 'CSS for the lists that these are in.'),
      need('onDrop', 'function', 'Runs when it is let go, with `(node, { list, at })`: what was dragged, the list it is in now, and its place there. `list` is `null` when it was let go somewhere else. Then draw it all again.'),
      p('zone', 'text', 'CSS for what is around each list and counts for it, too, such as its heading.', 'list'), p('ignore', 'text', 'CSS for what doesn\'t start dragging.', "'button, input, textarea, a, label'"), p('gap', 'number', 'How far the things are from each other, in px.', '8'),
      p('axis', 'text', '`x` when they stand in one row.', "'y'"), p('scroller', 'element', 'What scrolls sideways near its edges.'), p('canDrag', 'function', 'Gives whether this one can be dragged: `(node)`.'), p('onTap', 'function', 'It was only pressed: `(node, event)`.'), p('onHold', 'function', 'It was held and not moved: `(node, { x, y })`.')),
    body: ['What is dragged has the class `placeholder` where it was and `ghost` where it is. What it is over has `drop`.', { tip: 'Not everybody can drag. Give them another way, such as a button that moves it up. [A board](parts.board) has one.' }],
    example: "const list = el('ul');\nconst draw = () => place(list, data.books.map((book) => el('li', { 'data-id': book.id }, book.title)));\nwhen.opens(() => {\n  const root = part('area').node;\n  root.append(list);\n  draw();\n  sortable({\n    root,\n    item: 'li',\n    list: 'ul',\n    onDrop(node, { list: to, at }) {\n      const from = data.books.findIndex((book) => book.id === node.dataset.id);\n      if (to) data.books.splice(at, 0, ...data.books.splice(from, 1));\n      draw();\n    },\n  });\n});",
    see: ['parts.board', 'dragging', 'animate'],
  },
  {
    id: 'dragging', group: 'Drag', code: 'dragging()', find: 'drag busy wait',
    text: 'Whether something is being dragged now.', gives: gives('yes or no', ''), body: ['Don\'t draw its list again meanwhile: what is dragged would be gone from under the finger.'],
    example: "when.changes('books', () => {\n  if (!dragging()) part('area').node.textContent = data.books.map((book) => book.title).join(', ');\n});", see: ['sortable'],
  },
  {
    id: 'grow', group: 'Little helpers', code: 'grow(textarea)', find: 'textarea auto height size lines',
    text: 'Makes a `textarea` as tall as the text in it.', params: [need('textarea', 'element', 'The `textarea`.')], gives: gives('element', 'The same one.'),
    example: "when.opens(() => {\n  part('area').node.append(grow(el('textarea', { 'aria-label': 'Ideas' })));\n});", see: ['el', 'parts.textField'],
  },
  {
    id: 'topmost', group: 'Little helpers', code: 'topmost()', find: 'dialog open layer floating tooltip overlay z-index top',
    text: 'Where something that floats over the page goes: the dialog that is open, or else the page.', gives: gives('element', 'The dialog, or `document.body`.'),
    body: ['What is beside an open dialog can\'t be seen well, pressed or read out. `toast()`, `popover()` and `openMenu()` see to it by themselves.'],
    example: "when.pressed('hint', () => {\n  const hint = el('p', { class: 'hint' }, 'Here it is');\n  topmost().append(hint);\n  setTimeout(() => hint.remove(), 2000);\n});", see: ['dialog', 'popover', 'toast'],
  },
  {
    id: 'say', group: 'Little helpers', code: 'say(text, after)', find: 'accessibility aria live announce screen reader blind',
    text: 'Tells a screen reader what happened, when nothing else on the page would. Nobody sees it.',
    params: [need('text', 'text', 'What to say. Put it through `t()`.'), p('after', 'number', 'Wait so many ms first, and only say it when nothing else came.', '0')],
    body: ['`toast()` is read out by itself.'],
    example: 'when.pressed(\'up\', (book, index) => {\n  data.books.splice(index - 1, 0, ...data.books.splice(index, 1));\n  say(t(\'Moved up\'));\n});', see: ['toast', 'tip-everyone'],
  },
  {
    id: 'copyText', group: 'Little helpers', code: 'copyText(text)', find: 'clipboard copy paste share',
    text: 'Puts a text on the clipboard.', params: [need('text', 'text', 'What to copy.')], gives: gives('yes or no', 'Whether it worked.'),
    body: ['Only right after a press, before the first `await`. Reading the clipboard isn\'t possible. What is pasted into a field is.'],
    example: "when.pressed('copy', () => {\n  if (copyText(data.books.map((book) => book.title).join('\\n'))) toast('Copied');\n});", see: ['ui.saveFile', 'sandbox'],
  },
];
