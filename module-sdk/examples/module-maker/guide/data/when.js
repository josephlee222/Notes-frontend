// When something happens: when.* (made/when.js).
import { gives, need, p } from './tools.js';

const STOP = gives('function', 'Call it to stop listening.');
const FN = (text) => need('fn', 'function', text);

export default [
  {
    id: 'when', kind: 'value', code: 'when', find: 'event events listener handler react happen trigger on',
    text: 'Says what happens, and when. Every screen has its own file, and most of what is in it begins with `when`.',
    body: [
      'The function you give may be `async`, so it can wait for an answer with `await`.',
      'When one fails, the person reads a short message at the bottom, the console says more, and the others go on.',
      'Each of these gives back a function that stops it again. Most modules never need that.',
    ],
    example: "when.pressed('add', () => {\n  data.glasses += 1;\n});",
    see: ['blocks-and-code', 'code-files'],
  },
  {
    id: 'when.pressed', kind: 'command', code: 'when.pressed(part, fn)', find: 'click tap press button enter key list item card bar',
    text: 'Runs when a part is pressed: a button, a card, a picture, a thing in a list, a note, or a button in the app bar.',
    params: [need('part', 'text', 'The name of the part, as it is in the layout.'), FN('What to do. It gets `(item, index, event)`.')],
    body: [
      { list: [
        'In a list, `item` is the thing that was pressed and `index` its place, counted from 0. Elsewhere both are empty.',
        'In a text field or a number, pressing Enter counts as a press.',
        'With an `async` function, the part can\'t be pressed again until it is done.',
        'A part that also opens a screen does that after your function.',
      ] },
    ],
    gives: STOP,
    example: "when.pressed('remove', async (book) => {\n  if (!(await confirm('Delete this book?', { ok: 'Delete', danger: true }))) return;\n  data.books = data.books.filter((one) => one.id !== book.id);\n});",
    see: ['when.edited', 'lists-of-things', 'confirm'],
  },
  {
    id: 'when.edited', kind: 'command', code: 'when.edited(part, fn)', find: 'change input type typed field checkbox switch choice date fill in',
    text: 'Runs when someone fills in a field, ticks a checkbox, turns a switch or makes a choice.',
    params: [need('part', 'text', 'The name of the part.'), FN('What to do. It gets `(value, item, index)`: the new value, and in a list also the thing and its place.')],
    body: ['The value is in the data of the part already. In a text field this runs with every letter. It also runs when your code sets `part(…).value`.'],
    gives: STOP,
    example: "when.edited('loud', (on) => {\n  toast(on ? 'Sound is on' : 'Sound is off');\n});",
    see: ['when.changes', 'part.value'],
  },
  {
    id: 'when.done', kind: 'command', code: 'when.done(part, fn)', find: 'timer end over countdown finished zero alarm time up',
    text: 'Runs when the time of a timer is up.',
    params: [need('part', 'text', 'The name of the timer.'), FN('What to do. It gets `(item, index)`: in a list the thing and its place. Elsewhere both are empty.')],
    body: ['When the time was up while the module was closed, this runs once as soon as the module is open again.'],
    gives: STOP,
    example: "when.done('rest', () => {\n  data.rounds += 1;\n  toast('Time for a break');\n});",
    see: ['parts.timer', 'part.start', 'when.every'],
  },
  {
    id: 'when.moved', kind: 'command', code: 'when.moved(part, fn)', find: 'board card drag drop column order kanban',
    text: 'Runs when someone moved a card to another column, or to another place in its own.',
    params: [need('part', 'text', 'The name of the board.'), FN('What to do. It gets `(item, column, before)`: the thing on the card, the column it is in now, and the one it came from.')],
    body: ['The thing is changed in the data already. When only its place is another one, `column` and `before` are the same.'],
    gives: STOP,
    example: "when.moved('board', (task, column, before) => {\n  if (column === 'Done' && before !== 'Done') toast('Well done!');\n});",
    see: ['when.pressed', 'when.edited'],
  },
  {
    id: 'when.changes', kind: 'command', code: 'when.changes(name, fn)', find: 'data watch observe different value sync device',
    text: 'Runs when data changed, whoever did it: a part, your code, or another device of the same person.',
    params: [need('name', 'text', 'The name of the data.'), FN('What to do. It gets `(now, before)`.')],
    body: ['Several changes at once are told once. It doesn\'t run for what was there when the module opened: use `when.opens` for that.'],
    gives: STOP,
    example: "when.changes('glasses', (now, before) => {\n  if (now >= data.goal && before < data.goal) toast('Goal reached!');\n});",
    see: ['data', 'when.edited'],
  },
  {
    id: 'when.opens', kind: 'command', code: 'when.opens(screen, fn)', find: 'start load begin init show screen page opened',
    text: 'Runs when the module opens, or when one of its screens does.',
    params: [p('screen', 'text', 'The name of a screen. Leave it out to hear when the module itself opens: `when.opens(fn)`.'), FN('What to do. For a screen it gets what `go()` brought along.')],
    body: ['The data is there already. A screen that someone comes back to doesn\'t open again, so this doesn\'t run then.'],
    gives: STOP,
    example: "when.opens(() => {\n  if (data.books.length === 0) toast('Add your first book');\n});\nwhen.opens('book', (book) => {\n  data.draft = book.title;\n});",
    see: ['go', 'given'],
  },
  {
    id: 'when.newDay', kind: 'command', code: 'when.newDay(fn)', permission: 'storage', find: 'midnight daily tomorrow reset streak date yesterday',
    text: 'Runs once when a new day began, since the module was last open or while it is open.',
    params: [FN('What to do. It gets `(day, before)`: today, and the day it was last time, both like `2026-12-30`.')],
    body: [
      'It runs once a day for each person, on the device that is opened first. The very first time there is no day before, so it doesn\'t run.',
      'Data that starts again each day still has yesterday\'s value in here, so this is the place to keep it.',
      'In a module with several places, such as a page and a block in notes, write it in `shared.js`. It runs in the place that is opened first that day, and the code of a screen is only there in its own place.',
    ],
    gives: STOP,
    example: "when.newDay(() => {\n  data.week.push(data.glasses);\n  data.week = lastOf(data.week, 7);\n});",
    see: ['daysBetween', 'own-data', 'onNewDay'],
  },
  {
    id: 'when.every', kind: 'command', code: 'when.every(seconds, fn)', find: 'timer clock interval repeat seconds minute countdown stopwatch tick',
    text: 'Runs again and again, every so many seconds, for as long as the module is open and can be seen.',
    params: [need('seconds', 'number', 'How many seconds lie between two times. At least 1.'), FN('What to do.')],
    body: ['It waits while the person looks at something else. So for a countdown, keep the moment at which it ends, and work out from that how much is left.'],
    gives: STOP,
    example: "when.every(1, () => {\n  data.left = max(0, round((data.endsAt - now()) / 1000));\n});",
    see: ['now', 'atMost'],
  },
  {
    id: 'when.notesChange', kind: 'command', code: 'when.notesChange(fn)', permission: 'events', find: 'sync live update edited created deleted notes follow',
    text: 'Runs when notes of this person were made, changed or deleted, here or anywhere else.',
    params: [FN('What to do. It gets a list, a `{ id, type, updated_at }` for each note. `type` is `created`, `updated` or `deleted`.')],
    body: [
      'It says which notes, not what is in them: read them with `notes.get` or `notes.list`. Your own changes come back here, too.',
      'While someone types, this runs every second or so. Put `atMost()` around work that takes long. The part Notes follows changes by itself.',
    ],
    gives: STOP,
    example: "const count = async () => {\n  const { total } = await notes.list({ label: 'Recipes', limit: 1 });\n  data.recipes = total;\n};\nwhen.opens(count);\nwhen.notesChange(atMost(count, 5000));",
    see: ['notes.onChange', 'atMost', 'notes.list'],
  },
  {
    id: 'when.noteChange', kind: 'command', code: 'when.noteChange(fn)', permission: 'notes.read', only: ['panel', 'action'], find: 'panel note beside open another note text changed',
    text: 'Beside a note or in its menu: runs when the note is there, when another one is opened, and when its text changed.',
    params: [FN('What to do. It gets the note, with its text.')],
    body: ['The sums in the layout know the note, too: `{note.title}`.'],
    gives: STOP,
    example: "when.noteChange((note) => {\n  data.count = words(note.content);\n});",
    see: ['note', 'a-note', 'places.panel'],
  },
];
