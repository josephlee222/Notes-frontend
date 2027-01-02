// Keys, movement and timing (kit/keys.js, motion.js, follow.js).
import { gives, inside, need, p } from './tools.js';

const EVENT = need('event', 'event', '`keydown` event');
const NODE = need('node', 'element', 'Element');

export default [
  {
    id: 'onKeys', group: 'Keyboard', code: 'onKeys(node, { enter, escape })', find: 'keyboard enter escape shortcut submit input',
    text: 'Sets what Enter and Escape do in a field. Shift+Enter keeps its default behaviour.',
    params: [need('node', 'element', 'Input field'), p('enter', 'function', 'Runs on Enter.'), p('escape', 'function', 'Runs on Escape.')], gives: gives('element', 'The same element'),
    example: "when.opens(() => {\n  const input = el('input', { 'aria-label': 'Book' });\n  onKeys(input, { enter: () => data.books.push({ title: input.value }), escape: () => (input.value = '') });\n  part('area').node.append(input);\n});", see: ['isEnter', 'when.pressed'],
  },
  { id: 'isEnter', group: 'Keyboard', code: 'isEnter(event)', find: 'enter return key japanese input method ime', text: 'Returns whether Enter was pressed, except during text composition.', params: [EVENT], gives: gives('yes/no', ''), body: ["In Japanese and Chinese, Enter also confirms text composition. Don't check `event.key === 'Enter'`."], example: "addEventListener('keydown', (e) => {\n  if (isEnter(e) && !isTyping(e)) go('details');\n});", see: ['onKeys', 'isComposing'] },
  { id: 'isEscape', group: 'Keyboard', code: 'isEscape(event)', find: 'escape key close cancel typing word', text: 'Returns whether Escape was pressed, except during text composition.', params: [EVENT], gives: gives('yes/no', ''), example: "addEventListener('keydown', (e) => {\n  if (isEscape(e) && !isTyping(e)) back();\n});", see: ['isEnter'] },
  { id: 'isComposing', group: 'Keyboard', code: 'isComposing(event)', find: 'ime input method japanese chinese word typed', text: 'Returns whether a key is part of text composition, as in Japanese.', params: [EVENT], gives: gives('yes/no', ''), example: "addEventListener('keydown', (e) => {\n  if (!isComposing(e) && e.key === 'ArrowDown') part('next').focus();\n});", see: ['isEnter'] },
  { id: 'isTyping', group: 'Keyboard', code: 'isTyping(event)', find: 'input field focus shortcut ignore', text: 'Returns whether a key is meant for a field, menu or dialog. Shortcuts should ignore it.', params: [EVENT], gives: gives('yes/no', ''), example: "addEventListener('keydown', (e) => {\n  if (!isTyping(e) && letterOf(e) === 'n') go('newBook');\n});", see: ['letterOf', 'undoKey'] },
  { id: 'letterOf', group: 'Keyboard', code: 'letterOf(event)', find: 'key letter layout keyboard shortcut', text: 'Returns the lowercase letter of a key, on any keyboard.', params: [EVENT], gives: gives('text', 'On keyboards with another alphabet, the Latin letter of the same key'), example: "addEventListener('keydown', (e) => {\n  if ((e.ctrlKey || e.metaKey) && letterOf(e) === 's') e.preventDefault();\n});", see: ['isTyping', 'undoKey'] },
  { id: 'undoKey', group: 'Keyboard', code: 'undoKey(event)', find: 'undo redo ctrl z y shortcut', text: 'Detects the undo and redo shortcuts.', params: [EVENT], gives: gives('text', '`undo`, `redo` or `null`'), example: "const before = [];\nwhen.changes('glasses', (now, was) => before.push(was));\naddEventListener('keydown', (e) => {\n  if (undoKey(e) === 'undo' && !isTyping(e) && before.length) data.glasses = before.pop();\n});", see: ['historyOf', 'isTyping'] },

  {
    id: 'animate', group: 'Animation', code: 'animate(node, frames, options)', find: 'animation motion transition move fade movement curve less',
    text: 'Animates an element with the easing and durations of the app. Skipped for users who prefer reduced motion.',
    params: [NODE, need('frames', 'list of objects', 'Styles at the start and end, in CSS'), p('options', 'object', '`{ duration, easing, delay, fill }`, as in the Web Animations API of the browser', '{ duration: 250 }')],
    gives: gives('promise', 'Resolves when the animation ends, never rejects. `animation` is the browser animation or `null`.'),
    example: "when.changes('glasses', () => {\n  animate(part('count').node, [{ transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 200 });\n});", see: ['enter', 'leave', 'reduced'],
  },
  { id: 'enter', group: 'Animation', code: 'enter(node, options)', find: 'appear fade in slide new', text: 'Animates a new element in, from slightly below or from the side.', params: [NODE, ...inside('options', p('way', 'number', 'Direction from the side: `1` for forward, `-1` for back', '0'), p('delay', 'number', 'Delay in milliseconds', '0'))], gives: gives('promise', 'Same as for `animate()`'), example: 'when.pressed(\'add\', () => {\n  const line = el(\'p\', null, t(\'New\'));\n  part(\'area\').node.append(line);\n  enter(line);\n});', see: ['leave', 'animate'] },
  { id: 'leave', group: 'Animation', code: 'await leave(node, options)', find: 'remove disappear fade out take off', text: 'Fades out an element and removes it from the page.', params: [NODE, ...inside('options', p('frames', 'list of objects', 'Styles at the start and end', '[{ opacity: 1 }, { opacity: 0 }]'), p('duration', 'number', 'Duration in milliseconds', '120'))], gives: gives('promise', 'Resolves when the element is removed.'), example: "when.pressed('clear', async () => {\n  for (const line of part('area').node.children) await leave(line);\n});", see: ['enter', 'animate'] },
  { id: 'reduced', group: 'Animation', code: 'reduced()', find: 'prefers reduced motion accessibility less movement', text: 'Returns whether the user prefers reduced motion.', gives: gives('yes/no', ''), body: ['`animate()` and the CSS durations `--notes-short` and `--notes-medium` follow this setting.'], example: "when.every(1, () => {\n  if (!reduced()) data.frame += 1;\n});", see: ['animate', 'theme'] },
  { id: 'transition', group: 'Animation', code: 'transition(props, ms, ease, delay)', find: 'css transition style', text: 'Returns a CSS `transition` as text.', params: [need('props', 'text or list', 'Properties to animate: `opacity`, `transform`…'), need('ms', 'number', 'Duration in milliseconds'), p('ease', 'text', 'Easing curve', 'EASE.standard'), p('delay', 'number', 'Delay in milliseconds', '0')], gives: gives('text', ''), tries: [["transition('opacity', 200)", 'opacity 200ms cubic-bezier(0.2, 0, 0, 1)']], see: ['DUR', 'EASE', 'animate'] },
  { id: 'DUR', kind: 'value', group: 'Animation', code: 'DUR', find: 'duration time milliseconds times', text: 'Durations of the app in milliseconds: `short1` to `short4` are 50 to 200, `medium1` to `medium4` are 250 to 400, `long1` is 450 and `long2` is 500.', tries: [['DUR.short4', 200]], see: ['EASE', 'transition'] },
  { id: 'EASE', kind: 'value', group: 'Animation', code: 'EASE', find: 'curve easing bezier', text: 'Easing curves of the app: `standard`, `emphasized` and `linear`. The first two also have variants with `Decelerate` for entering and `Accelerate` for leaving elements.', example: "when.opens(() => {\n  part('area').node.style.transition = transition('transform', DUR.medium1, EASE.emphasized);\n});", see: ['DUR', 'transition'] },

  {
    id: 'retrying', group: 'Timing', code: 'retrying(job, options)', find: 'retry again failed offline network load',
    text: 'Runs a function one call at a time, and retries after a failure.',
    params: [need('job', 'function', 'Function to run'), ...inside('options', p('first', 'number', 'Delay before the first retry, in milliseconds. Doubles each time.', '3000'), p('most', 'number', 'Maximum delay, in milliseconds', '60000'), p('onChange', 'function', 'Runs after a success or failure.'))],
    body: ["After `rate_limited`, it waits one minute. After `locked`, it doesn't retry, as the note stays locked."],
    gives: gives('function', 'Runs the function. A call while it is running runs it once more afterwards.', [p('error', 'error', 'Error of the last failure, or `null`'), p('stop()', 'function', 'Stops retrying.')]),
    example: "const load = retrying(async () => {\n  const { total } = await notes.list({ query: data.search, limit: 1 });\n  data.found = total;\n});\nwhen.changes('search', () => load());\nwhen.opens(load);", see: ['atMost', 'trouble', 'notes.list'],
  },
  {
    id: 'atMost', group: 'Timing', code: 'atMost(fn, every, options)', find: 'throttle debounce limit often rate',
    text: 'Returns a function that runs at most once per interval, however often it is called.',
    params: [need('fn', 'function', 'Function to run'), p('every', 'number', 'Interval in milliseconds', '3000'), ...inside('options', p('paused', 'function', 'Returns `true` to wait for the next call instead of running.'))], gives: gives('function', ''),
    body: ["Calls during the interval run once at its end, so the last change is never lost. `fn` doesn't receive the arguments of the call."],
    example: "const count = atMost(async () => {\n  data.labels = (await labels.list()).length;\n}, 5000);\nwhen.notesChange(count);", see: ['retrying', 'limits-calls', 'oncePerFrame'],
  },
  {
    id: 'pageLife', group: 'Timing', code: 'pageLife({ leave, back, online })', find: 'visibility hidden close unload offline resume',
    text: 'Runs functions when the module is hidden or visible again. Variables are saved automatically.',
    params: [p('leave', 'function', 'Runs when the module is hidden or closed, with `true` when it closes. Send requests before the first `await`.'), p('back', 'function', 'Runs when the module is visible again.'), p('online', 'function', 'Runs when the connection is restored.')],
    example: "pageLife({\n  leave: () => (data.playing = false),\n  back: () => (data.seen = now()),\n});", see: ['when.opens', 'block.draft'],
  },
  {
    id: 'eachAtOnce', group: 'Timing', code: 'await eachAtOnce(items, fn, most)', find: 'parallel many promise all batch concurrency',
    text: 'Runs a function for each item, a few at a time.',
    params: [need('items', 'list', 'Items to process'), need('fn', 'function', 'Function to run for each item'), p('most', 'number', 'Maximum number at once', '6')],
    body: ['Every item is processed. If some fail, the last error is thrown at the end.'],
    example: "when.pressed('count', async () => {\n  const { notes: found } = await notes.list({ label: 'Books' });\n  const texts = [];\n  await eachAtOnce(found, async ({ id }) => texts.push((await notes.get(id)).content));\n  data.words = sum(texts.map(words));\n});", see: ['notes.get', 'limits-calls'],
  },
];
