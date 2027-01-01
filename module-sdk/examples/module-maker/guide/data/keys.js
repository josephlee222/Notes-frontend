// Keys, movement and timing (kit/keys.js, motion.js, follow.js).
import { gives, inside, need, p } from './tools.js';

const EVENT = need('event', 'event', 'The `keydown` event.');
const NODE = need('node', 'element', 'The element.');

export default [
  {
    id: 'onKeys', group: 'Keys', code: 'onKeys(node, { enter, escape })', find: 'keyboard enter escape shortcut submit input',
    text: 'Says what Enter and Escape do in a field. Shift and Enter together are left to the field.',
    params: [need('node', 'element', 'The field.'), p('enter', 'function', 'Runs for Enter.'), p('escape', 'function', 'Runs for Escape.')], gives: gives('element', 'The same one.'),
    example: "when.opens(() => {\n  const input = el('input', { 'aria-label': 'Book' });\n  onKeys(input, { enter: () => data.books.push({ title: input.value }), escape: () => (input.value = '') });\n  part('area').node.append(input);\n});", see: ['isEnter', 'when.pressed'],
  },
  { id: 'isEnter', group: 'Keys', code: 'isEnter(event)', find: 'enter return key japanese input method ime', text: 'Whether Enter was pressed for your page.', params: [EVENT], gives: gives('yes or no', ''), body: ['In Japanese and Chinese, Enter also picks the word that is being typed. So never ask for `event.key === \'Enter\'`.'], example: "addEventListener('keydown', (e) => {\n  if (isEnter(e) && !isTyping(e)) go('details');\n});", see: ['onKeys', 'isComposing'] },
  { id: 'isEscape', group: 'Keys', code: 'isEscape(event)', find: 'escape key close cancel', text: 'Whether Escape was pressed for your page, and not to drop a word that is being typed.', params: [EVENT], gives: gives('yes or no', ''), example: "addEventListener('keydown', (e) => {\n  if (isEscape(e) && !isTyping(e)) back();\n});", see: ['isEnter'] },
  { id: 'isComposing', group: 'Keys', code: 'isComposing(event)', find: 'ime input method japanese chinese', text: 'Whether a key belongs to a word that is being put together, as in Japanese.', params: [EVENT], gives: gives('yes or no', ''), example: "addEventListener('keydown', (e) => {\n  if (!isComposing(e) && e.key === 'ArrowDown') part('next').focus();\n});", see: ['isEnter'] },
  { id: 'isTyping', group: 'Keys', code: 'isTyping(event)', find: 'input field focus shortcut ignore', text: 'Whether a key is for a field, a menu or a window, so that your shortcuts leave it alone.', params: [EVENT], gives: gives('yes or no', ''), example: "addEventListener('keydown', (e) => {\n  if (!isTyping(e) && letterOf(e) === 'n') go('newBook');\n});", see: ['letterOf', 'undoKey'] },
  { id: 'letterOf', group: 'Keys', code: 'letterOf(event)', find: 'key letter layout keyboard shortcut', text: 'The letter of a key, small, on every keyboard.', params: [EVENT], gives: gives('text', 'Where the keyboard writes another alphabet, the Latin letter of the same key.'), example: "addEventListener('keydown', (e) => {\n  if ((e.ctrlKey || e.metaKey) && letterOf(e) === 's') e.preventDefault();\n});", see: ['isTyping', 'undoKey'] },
  { id: 'undoKey', group: 'Keys', code: 'undoKey(event)', find: 'undo redo ctrl z y shortcut', text: 'Whether the keys for undo or redo were pressed.', params: [EVENT], gives: gives('text', '`undo`, `redo` or `null`.'), example: "const before = [];\nwhen.changes('glasses', (now, was) => before.push(was));\naddEventListener('keydown', (e) => {\n  if (undoKey(e) === 'undo' && !isTyping(e) && before.length) data.glasses = before.pop();\n});", see: ['historyOf', 'isTyping'] },

  {
    id: 'animate', group: 'Movement', code: 'animate(node, frames, options)', find: 'animation motion transition move fade',
    text: 'Moves an element, with the curves and times of the app. Who prefers less movement gets none.',
    params: [NODE, need('frames', 'list of things', 'What it looks like at the start and at the end, in CSS.'), p('options', 'object', '`{ duration, easing, delay, fill }`, as of the Web Animations of the browser.', '{ duration: 250 }')],
    gives: gives('promise', 'Done when it is over, and it never fails. Its `animation` is that of the browser, or `null`.'),
    example: "when.changes('glasses', () => {\n  animate(part('count').node, [{ transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 200 });\n});", see: ['enter', 'leave', 'reduced'],
  },
  { id: 'enter', group: 'Movement', code: 'enter(node, options)', find: 'appear fade in slide new', text: 'Lets something new come in: a little from below, or from the side.', params: [NODE, ...inside('options', p('way', 'number', 'From the side it belongs to: `1` for further in, `-1` for back.', '0'), p('delay', 'number', 'Wait so many ms first.', '0'))], gives: gives('promise', 'As of `animate()`.'), example: 'when.pressed(\'add\', () => {\n  const line = el(\'p\', null, t(\'New\'));\n  part(\'area\').node.append(line);\n  enter(line);\n});', see: ['leave', 'animate'] },
  { id: 'leave', group: 'Movement', code: 'await leave(node, options)', find: 'remove disappear fade out', text: 'Fades something out and takes it off the page.', params: [NODE, ...inside('options', p('frames', 'list of things', 'How it goes.', '[{ opacity: 1 }, { opacity: 0 }]'), p('duration', 'number', 'How long, in ms.', '120'))], gives: gives('promise', 'Done when it is gone.'), example: "when.pressed('clear', async () => {\n  for (const line of part('area').node.children) await leave(line);\n});", see: ['enter', 'animate'] },
  { id: 'reduced', group: 'Movement', code: 'reduced()', find: 'prefers reduced motion accessibility less', text: 'Whether the person prefers less movement.', gives: gives('yes or no', ''), body: ['`animate()` and the CSS times `--notes-short` and `--notes-medium` keep to it by themselves.'], example: "when.every(1, () => {\n  if (!reduced()) data.frame += 1;\n});", see: ['animate', 'theme'] },
  { id: 'transition', group: 'Movement', code: 'transition(props, ms, ease, delay)', find: 'css transition style', text: 'A `transition` for CSS, as a text.', params: [need('props', 'text or list', 'What moves: `opacity`, `transform`…'), need('ms', 'number', 'How long.'), p('ease', 'text', 'The curve.', 'EASE.standard'), p('delay', 'number', 'Wait so many ms first.', '0')], gives: gives('text', ''), tries: [["transition('opacity', 200)", 'opacity 200ms cubic-bezier(0.2, 0, 0, 1)']], see: ['DUR', 'EASE', 'animate'] },
  { id: 'DUR', kind: 'value', group: 'Movement', code: 'DUR', find: 'duration time milliseconds', text: 'The times of the app, in ms: `short1` to `short4` are 50 to 200, `medium1` to `medium4` are 250 to 400, `long1` is 450 and `long2` is 500.', tries: [['DUR.short4', 200]], see: ['EASE', 'transition'] },
  { id: 'EASE', kind: 'value', group: 'Movement', code: 'EASE', find: 'curve easing bezier', text: 'The curves of the app: `standard`, `emphasized` and `linear`. The first two also with `Decelerate` behind them for what comes, and `Accelerate` for what goes.', example: "when.opens(() => {\n  part('area').node.style.transition = transition('transform', DUR.medium1, EASE.emphasized);\n});", see: ['DUR', 'transition'] },

  {
    id: 'retrying', group: 'Timing', code: 'retrying(job, options)', find: 'retry again failed offline network load',
    text: 'Does something one at a time, and again after a while when it failed.',
    params: [need('job', 'function', 'What to do.'), ...inside('options', p('first', 'number', 'How long to wait at first, in ms. Each time twice as long.', '3000'), p('most', 'number', 'But not longer than this.', '60000'), p('onChange', 'function', 'Runs when it is done, or failed.'))],
    body: ['When it was too much for the server (`rate_limited`), it waits a minute. A locked note stays locked, so after `locked` it doesn\'t try again by itself.'],
    gives: gives('function', 'Call it to do the job. Called while it runs, it runs once more after that.', [p('error', 'error', 'Why it failed the last time, or `null`.'), p('stop()', 'command', 'Gives up.')]),
    example: "const load = retrying(async () => {\n  const { total } = await notes.list({ query: data.search, limit: 1 });\n  data.found = total;\n});\nwhen.changes('search', () => load());\nwhen.opens(load);", see: ['atMost', 'trouble', 'notes.list'],
  },
  {
    id: 'atMost', group: 'Timing', code: 'atMost(fn, every, options)', find: 'throttle debounce limit often rate',
    text: 'Makes a function that runs at most once in so many ms, however often it is called.',
    params: [need('fn', 'function', 'What to run.'), p('every', 'number', 'How long between two times, in ms.', '3000'), ...inside('options', p('paused', 'function', 'Gives `true` while it has to wait for the next call.'))], gives: gives('function', ''),
    body: ['What is asked for in between runs at the end of that time. So the last change is never lost. `fn` runs without the values that the new function was called with.'],
    example: "const count = atMost(async () => {\n  data.labels = (await labels.list()).length;\n}, 5000);\nwhen.notesChange(count);", see: ['retrying', 'limits-calls', 'oncePerFrame'],
  },
  {
    id: 'pageLife', group: 'Timing', code: 'pageLife({ leave, back, online })', find: 'visibility hidden close unload offline resume',
    text: 'Says what to do when the module goes out of sight and comes back. Your data is saved by itself.',
    params: [p('leave', 'function', 'It is hidden, or it goes: then it gets `true`. What is sent then has to go before the first `await`.'), p('back', 'function', 'It is looked at again.'), p('online', 'function', 'There is a connection again.')],
    example: "pageLife({\n  leave: () => (data.playing = false),\n  back: () => (data.seen = now()),\n});", see: ['when.opens', 'block.draft'],
  },
  {
    id: 'eachAtOnce', group: 'Timing', code: 'await eachAtOnce(items, fn, most)', find: 'parallel many promise all batch concurrency',
    text: 'Does something for each of many, a few at a time.',
    params: [need('items', 'list', 'What to go through.'), need('fn', 'function', 'What to do with each.'), p('most', 'number', 'How many at once.', '6')],
    body: ['Each one is tried. When some fail, it fails with the last reason at the end.'],
    example: "when.pressed('count', async () => {\n  const { notes: found } = await notes.list({ label: 'Books' });\n  const texts = [];\n  await eachAtOnce(found, async ({ id }) => texts.push((await notes.get(id)).content));\n  data.words = sum(texts.map(words));\n});", see: ['notes.get', 'limits-calls'],
  },
];
