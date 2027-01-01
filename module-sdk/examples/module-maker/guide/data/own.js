// The module's own data (made/data.js).
import { gives, need } from './tools.js';

export default [
  {
    id: 'data', kind: 'value', code: 'data', find: 'save store remember variable state keep value number text list records automatically',
    text: 'The data of the module, by name. Change it, and the screen follows and it is saved, all by itself.',
    body: [
      { code: 'when.pressed(\'change\', () => {\n  data.glasses += 1;                       // a number\n  data.name = \'Ken\';                       // a text\n  data.loud = !data.loud;                  // yes or no: true or false\n  data.week.push(8);                       // one more in a list\n  data.books.push({ title: \'Kitchen\' });   // a thing with fields\n  data.books[0].done = true;               // a field of a thing\n  data.books.splice(0, 1);                 // take the first one away\n});' },
      { list: [
        'Use it in something of `when`, or in a function that runs later. At the top of a file it isn\'t there yet: see [what runs when](code-files).',
        'You make data in the layout or under Details, with a kind, a first value and a place to keep it. The code can\'t make new data: an unknown name is an error.',
        'Everything that a list or an object can do in JavaScript works here, too.',
        'A thing in a list of things gets an `id` by itself, so you can find it again.',
        'It is saved a moment after the last change. When that fails it is tried again, and the person is told.',
        'Two devices may change it at the same time: both changes are kept, also when they are in two things of a list, or in two fields of one thing. Only when both changed the very same field, one of them wins.',
      ] },
    ],
    example: "when.pressed('add', () => {\n  data.glasses += 1;\n  data.log.push({ day: today(), at: now() });\n});",
    see: ['data-kinds', 'data-places', 'when.changes', 'reset', 'lists-of-things'],
  },
  {
    id: 'data-kinds', kind: 'topic', title: 'Kinds of data', code: '', find: 'type number text boolean date list records fields',
    text: 'What a piece of data can be, and how it looks in code.',
    body: [
      { table: { head: ['Kind', 'In code', 'Empty'], rows: [
        ['Number', '`12`, `2.5`', '`0`'],
        ['Text', '`\'Hello\'`', '`\'\'`'],
        ['Yes or no', '`true`, `false`', '`false`'],
        ['Day', '`\'2026-12-30\'`', '`\'\'`'],
        ['List', '`[6, 8, 7]` or `[\'red\', \'blue\']`', '`[]`'],
        ['List of things', '`[{ id, title, done }]`', '`[]`'],
      ] } },
      'A day is a text that is the same in every time zone. Work with it through [the functions for days](today), such as `addDays(day, 7)`.',
      'A field that starts again each day goes back to its first value when a new day begins.',
      { heading: 'In a later version' },
      'People keep their data when they get a new version of your module:',
      { list: [
        'New data, and a new field of the things in a list, has its first value.',
        'A number that is a text now is written out, and a text that is a number now is read: `\'12\'` becomes `12`.',
        'Data with another name begins at its first value: what is kept belongs to the name. So does a number or a text that is a list now.',
      ] },
    ],
    see: ['data', 'data-places', 'when.newDay'],
  },
  {
    id: 'data-places', kind: 'topic', title: 'Where data is kept', code: '', find: 'save storage sync device person block note temporary',
    text: 'For each person, in the note, or only while the module is open.',
    body: [
      { table: { head: ['Kept', 'Good for', 'Who sees it'], rows: [
        ['For each person', 'Nearly everything', 'Only that person, on all their devices. It needs the permission [storage](permission:storage).'],
        ['In the note', 'A block that shows the same to everyone', 'Whoever reads the note: it is in the text of the block, a line for each. It needs [notes.write](permission:notes.write).'],
        ['Only while it is open', 'What is typed in a search, what is unfolded', 'Nobody else. It is gone when the module closes.'],
      ] } },
      'In a block, this is what the note holds. People can read it, and change it by hand:',
      { code: 'goal: 8\ndone: yes\nweek: [6,8,7]', kind: 'text' },
      'In a page or a panel there is no block. Data that is kept in the note then only lasts while it is open.',
    ],
    see: ['data', 'storage', 'block', 'places.block'],
  },
  {
    id: 'reset', kind: 'command', code: 'reset(name)', find: 'clear start over initial default empty again',
    text: 'Puts data back to what it is at first.',
    params: [need('name', 'text', 'The name of the data.')],
    example: "when.pressed('again', () => {\n  reset('glasses');\n  toast('Started again');\n});", see: ['data'],
  },
  {
    id: 'newId', kind: 'command', code: 'newId()', find: 'unique identifier key uuid random',
    text: 'A new name for a thing, such as `k3x9q2mf`, to tell it from others.',
    gives: gives('text', 'Eight letters and digits by chance.'),
    body: ['Things in a list of things get one by themselves. Use this for things inside things.'],
    example: "when.pressed('add', () => {\n  given().steps.push({ id: newId(), title: data.draft });\n});", see: ['data'],
  },
  {
    id: 'plain', kind: 'command', code: 'plain(value)', find: 'copy clone duplicate snapshot unwatched',
    text: 'A copy of data that is no longer connected to it: change the copy, and nothing else changes.',
    params: [need('value', 'any value', 'Something out of `data`.')],
    gives: gives('the same kind of value', 'Good for keeping how something was, or for handing it to `storage.set`.'),
    example: "when.pressed('clear', () => {\n  const before = plain(data.books);\n  data.books = [];\n  toast('All books are gone', { undo: () => (data.books = before) });\n});", see: ['data'],
  },
];
