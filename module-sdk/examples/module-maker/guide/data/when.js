// When something happens: when.* (made/when.js).
import { gives, need, p } from './tools.js';

const STOP = gives('function', 'Removes the listener.');
const FN = (text) => need('fn', 'function', text);

export default [
  {
    id: 'when', kind: 'value', code: 'when', find: 'event events listener handler react happen trigger on',
    text: 'Runs a function when an event occurs. Most code in a screen file starts with it.',
    body: [
      'The function can be `async` to use `await`.',
      'If a function fails, the user sees a short message and the console shows the details. Other functions continue.',
      "Each method returns a function that removes the listener. Most modules don't need it.",
    ],
    example: "when.pressed('add', () => {\n  data.glasses += 1;\n});",
    see: ['blocks-and-code', 'code-files'],
  },
  {
    id: 'when.pressed', kind: 'command', code: 'when.pressed(part, fn)', find: 'click tap press button enter key list item card bar picture part',
    text: 'Runs when a component is pressed: a button, card, image, list item, note or app bar button.',
    params: [need('part', 'text', 'Component name, as in the layout'), FN('Receives `(item, index, event)`.')],
    body: [
      { list: [
        'In a list, `item` is the pressed item and `index` its index from 0. Elsewhere, both are empty.',
        'In a text or number field, pressing Enter also runs it.',
        "With an `async` function, the component can't be pressed until it finishes.",
        'If the component also opens a screen, the function runs first.',
      ] },
    ],
    gives: STOP,
    example: "when.pressed('remove', async (book) => {\n  if (!(await confirm('Delete this book?', { ok: 'Delete', danger: true }))) return;\n  data.books = data.books.filter((one) => one.id !== book.id);\n});",
    see: ['when.edited', 'lists-of-things', 'confirm'],
  },
  {
    id: 'when.edited', kind: 'command', code: 'when.edited(part, fn)', find: 'change input type typed field checkbox switch choice date fill in tick part',
    text: 'Runs when the value of an input component changes: a field, checkbox, switch or select.',
    params: [need('part', 'text', 'Component name'), FN('Receives `(value, item, index)`: the new value and, in a list, the item and its index.')],
    body: ['The variable is already updated. In a text field, this runs on every character. Setting `part(…).value` in code also runs it.'],
    gives: STOP,
    example: "when.edited('loud', (on) => {\n  toast(on ? 'Sound on' : 'Sound off');\n});",
    see: ['when.changes', 'part.value'],
  },
  {
    id: 'when.done', kind: 'command', code: 'when.done(part, fn)', find: 'timer end over countdown finished zero alarm time up',
    text: 'Runs when a timer ends.',
    params: [need('part', 'text', 'Timer name'), FN('Receives `(item, index)`: in a list, the item and its index.')],
    body: ['If the module is closed at that time, this runs once when it next opens.'],
    gives: STOP,
    example: "when.done('rest', () => {\n  data.rounds += 1;\n  toast('Time for a break');\n});",
    see: ['parts.timer', 'part.start', 'when.every'],
  },
  {
    id: 'when.moved', kind: 'command', code: 'when.moved(part, fn)', find: 'board card drag drop column order kanban',
    text: 'Runs when a card is moved to another column or position.',
    params: [need('part', 'text', 'Board name'), FN('Receives `(item, column, before)`: the item, its new column and its previous column.')],
    body: ['The variable is already updated. Within a column, `column` and `before` are the same.'],
    gives: STOP,
    example: "when.moved('board', (task, column, before) => {\n  if (column === 'Done' && before !== 'Done') toast('Well done!');\n});",
    see: ['when.pressed', 'when.edited'],
  },
  {
    id: 'when.changes', kind: 'command', code: 'when.changes(name, fn)', find: 'data watch observe different value sync device changed part',
    text: 'Runs when a variable changes: in a component, in code or on another device of the user.',
    params: [need('name', 'text', 'Variable name'), FN('Receives `(now, before)`: the new and the previous value.')],
    body: ["Simultaneous changes run it once. It doesn't run for the value at startup: use `when.opens` for that."],
    gives: STOP,
    example: "when.changes('glasses', (now, before) => {\n  if (now >= data.goal && before < data.goal) toast('Goal reached!');\n});",
    see: ['data', 'when.edited'],
  },
  {
    id: 'when.opens', kind: 'command', code: 'when.opens(screen, fn)', find: 'start load begin init show screen page opened',
    text: 'Runs when the module or one of its screens opens.',
    params: [p('screen', 'text', 'Screen name. If omitted, runs when the module opens: `when.opens(fn)`.'), FN('For a screen, receives the value passed to `go()`.')],
    body: ["Variables are already loaded. Returning to a screen doesn't count as opening it."],
    gives: STOP,
    example: "when.opens(() => {\n  if (data.books.length === 0) toast('Add your first book');\n});\nwhen.opens('book', (book) => {\n  data.draft = book.title;\n});",
    see: ['go', 'given'],
  },
  {
    id: 'when.newDay', kind: 'command', code: 'when.newDay(fn)', permission: 'storage', find: 'midnight daily tomorrow reset streak date yesterday begins',
    text: 'Runs once when a new day starts, while the module is open or the next time it opens.',
    params: [FN("Receives `(day, before)`: today's date and the previous one, such as `2026-12-30`.")],
    body: [
      "Runs once a day per user, on the device opened first. Doesn't run on first use, as there is no previous date.",
      'Variables with "Reset daily" still have yesterday\'s value here. Save it here if you need it.',
      'For several placements, such as a page and a note block, use `shared.js`: it runs in the placement opened first that day. Screen code only runs in its own placement.',
    ],
    gives: STOP,
    example: "when.newDay(() => {\n  data.week.push(data.glasses);\n  data.week = lastOf(data.week, 7);\n});",
    see: ['daysBetween', 'own-data', 'onNewDay'],
  },
  {
    id: 'when.every', kind: 'command', code: 'when.every(seconds, fn)', find: 'timer clock interval repeat seconds minute countdown stopwatch tick',
    text: 'Runs at a regular interval while the module is open and visible.',
    params: [need('seconds', 'number', 'Interval in seconds. Minimum: 1'), FN('Function to run')],
    body: ["Pauses while the module isn't visible. For a countdown, store the end time and calculate the remaining time."],
    gives: STOP,
    example: "when.every(1, () => {\n  data.left = max(0, round((data.endsAt - now()) / 1000));\n});",
    see: ['now', 'atMost'],
  },
  {
    id: 'when.notesChange', kind: 'command', code: 'when.notesChange(fn)', permission: 'events', find: 'sync live update edited created deleted notes follow',
    text: 'Runs when notes of the user are created, changed or deleted, in the module or elsewhere.',
    params: [FN('Receives a list with a `{ id, type, updated_at }` for each note. `type` is `created`, `updated` or `deleted`.')],
    body: [
      "The list doesn't include the content: read it with `notes.get` or `notes.list`. Changes made by the module are included.",
      'Runs about once a second while someone types. Limit slow functions with `atMost()`. The "Notes" component updates automatically.',
    ],
    gives: STOP,
    example: "const count = async () => {\n  const { total } = await notes.list({ label: 'Recipes', limit: 1 });\n  data.recipes = total;\n};\nwhen.opens(count);\nwhen.notesChange(atMost(count, 5000));",
    see: ['notes.onChange', 'atMost', 'notes.list'],
  },
  {
    id: 'when.noteChange', kind: 'command', code: 'when.noteChange(fn)', permission: 'notes.read', only: ['panel', 'action'], find: 'panel note beside open another note text changed',
    text: 'Runs in a side panel or note menu when the note loads, when another note opens and when the text changes.',
    params: [FN('Receives the note, including its text.')],
    body: ['Layout formulas can also use the note: `{note.title}`.'],
    gives: STOP,
    example: "when.noteChange((note) => {\n  data.count = words(note.content);\n});",
    see: ['note', 'a-note', 'places.panel'],
  },
];
