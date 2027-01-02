// The module's own data (made/data.js).
import { gives, need } from './tools.js';

export default [
  {
    id: 'data', kind: 'value', code: 'data', find: 'save store remember variable state keep value number text list records automatically change',
    text: 'The variables of the module, by name. Changes appear on the screen and are saved automatically.',
    body: [
      { code: 'when.pressed(\'change\', () => {\n  data.glasses += 1;                       // a number\n  data.name = \'Ken\';                       // a text\n  data.loud = !data.loud;                  // yes/no: true or false\n  data.week.push(8);                       // adds a list item\n  data.books.push({ title: \'Kitchen\' });   // adds a record\n  data.books[0].done = true;               // a field of a record\n  data.books.splice(0, 1);                 // removes the first record\n});' },
      { list: [
        "Use it in `when` events or functions that run later. It isn't available in top-level code: see [code files](code-files).",
        'Create variables in the layout or in "Details", with a data type, default value and storage location. Code can\'t create them: an unknown name is an error.',
        'Lists and objects support all JavaScript operations.',
        'Each record gets an `id` automatically, for later reference.',
        'Changes are saved shortly after the last one. If saving fails, it is retried and the user is notified.',
        'Simultaneous changes on two devices are merged, including different fields of one record. For the same field, only one change is kept.',
      ] },
    ],
    example: "when.pressed('add', () => {\n  data.glasses += 1;\n  data.log.push({ day: today(), at: now() });\n});",
    see: ['data-kinds', 'data-places', 'when.changes', 'reset', 'lists-of-things'],
  },
  {
    id: 'data-kinds', kind: 'topic', title: 'Data types', code: '', find: 'type number text boolean date list records fields kinds kind',
    text: 'The data types of variables and their values in code.',
    body: [
      { table: { head: ['Data type', 'Value in code', 'Empty value'], rows: [
        ['Number', '`12`, `2.5`', '`0`'],
        ['Text', '`\'Hello\'`', '`\'\'`'],
        ['Yes/No', '`true`, `false`', '`false`'],
        ['Date', '`\'2026-12-30\'`', '`\'\'`'],
        ['List', '`[6, 8, 7]` or `[\'red\', \'blue\']`', '`[]`'],
        ['Records', '`[{ id, title, done }]`', '`[]`'],
      ] } },
      'Dates are text, the same in every time zone. Use [date functions](today) such as `addDays(day, 7)`.',
      'Variables with "Reset daily" return to their default value when a new day starts.',
      { heading: 'Module updates' },
      "Updating the module keeps the user's data:",
      { list: [
        'New variables and new record fields start with their default value.',
        "Changing the data type between number and text converts the value: `'12'` becomes `12`.",
        'Values are stored by name, so a renamed variable starts with its default value. So does a number or text that becomes a list.',
      ] },
    ],
    see: ['data', 'data-places', 'when.newDay'],
  },
  {
    id: 'data-places', kind: 'topic', title: 'Variable storage', code: '', find: 'save data storage sync device person block note temporary kept where keep',
    text: 'Variables are stored per user, in the note or temporarily.',
    body: [
      { table: { head: ['Storage location', 'Purpose', 'Visible to'], rows: [
        ['Per user', 'Most data', 'The user only, on all their devices. Requires the permission [storage](permission:storage).'],
        ['Per note', 'Note blocks with shared content', 'Everyone who can read the note: the data is in the block text. Requires the permission [notes.write](permission:notes.write).'],
        ['Temporary', 'Search text, expanded sections', 'The user only. Deleted when the module closes.'],
      ] } },
      '"Per note" data is stored in the note block as text. Users can read and edit it:',
      { code: 'goal: 8\ndone: yes\nweek: [6,8,7]', kind: 'text' },
      'Pages and side panels have no note block, so "Per note" data only lasts while they are open.',
    ],
    see: ['data', 'storage', 'block', 'places.block'],
  },
  {
    id: 'reset', kind: 'command', code: 'reset(name)', find: 'clear start over initial default empty again back first data',
    text: 'Resets a variable to its default value.',
    params: [need('name', 'text', 'Variable name')],
    example: "when.pressed('again', () => {\n  reset('glasses');\n  toast('Value reset');\n});", see: ['data'],
  },
  {
    id: 'newId', kind: 'command', code: 'newId()', find: 'unique identifier key uuid random name new',
    text: 'Creates a unique ID, such as `k3x9q2mf`.',
    gives: gives('text', 'Eight random letters and digits'),
    body: ['Records get an ID automatically. Use this function for nested items.'],
    example: "when.pressed('add', () => {\n  given().steps.push({ id: newId(), title: data.draft });\n});", see: ['data'],
  },
  {
    id: 'plain', kind: 'command', code: 'plain(value)', find: 'copy clone duplicate snapshot unwatched data',
    text: "Creates an independent copy of a value. Changes to the copy don't affect the original.",
    params: [need('value', 'any', 'Value from `data`')],
    gives: gives('same type', 'For keeping a previous state or passing a value to `storage.set`'),
    example: "when.pressed('clear', () => {\n  const before = plain(data.books);\n  data.books = [];\n  toast('Books deleted', { undo: () => (data.books = before) });\n});", see: ['data'],
  },
];
