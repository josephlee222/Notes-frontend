// A block in a note: its text, and changes that aren't lost when someone else types in it (notes-sdk.js, kit/changes.js, kit/history.js).
import { gives, inside, need, no, p } from './tools.js';

export default [
  {
    id: 'block', kind: 'value', code: 'block', only: ['block'], find: 'code fence text markdown', text: 'The block that the module draws in a note, and its text.',
    body: ['Data that is kept [in the note](data-places) is read from the block and written into it by itself. Use these for a text of another form.'],
    example: "when.opens(() => {\n  data.lines = split(context().code).length;\n});", see: ['block.update', 'context', 'places.block'],
  },
  {
    id: 'block.update', code: 'await block.update(code)', permission: 'notes.write', only: ['block'], find: 'save change text write note code',
    text: 'Gives the block a new text, as if the person had typed it. It is saved with the note.',
    params: [need('code', 'text', 'All of the new text, up to 100,000 letters.')],
    body: ['It works while `context().editable` is true. Undo in the note takes it back, and others who have the note open see it at once.'],
    errors: [no('conflict', 'The text changed meanwhile. `context().code` has the newer one, now or in a moment: make the change again on that. `changesTo()` does it for you.'), no('read_only', 'The block can\'t be changed here.'), no('-32600', 'It is over 100,000 letters.')],
    example: "when.pressed('add', () => block.update(`${context().code}\\n- ${data.draft}`));", see: ['changesTo', 'block.draft', 'onContext'],
  },
  {
    id: 'block.draft', code: 'block.draft(text, code)', only: ['block'], find: 'typing unsaved lost leave',
    text: 'Tells the app what is being typed in the block and isn\'t in its text yet, so that it isn\'t lost when the note is left.',
    params: [need('text', 'text', 'What is typed. An empty text once it is saved.'), p('code', 'text', 'The text of the block with that in it. The app gives the block this text when the note is left. Without it, the person gets their words back in a message.')],
    body: ['Data that is kept in the note does this by itself.'],
    example: "when.edited('line', (typed) => {\n  block.draft(typed, `${context().code}\\n- ${typed}`);\n});", see: ['block.update'],
  },
  {
    id: 'changesTo', code: 'changesTo(options)', find: 'conflict retry queue merge several people edit block',
    text: 'Changes to a text that someone else may change at the same moment: one after the other, and again on the newer text when that is needed.',
    params: inside('options',
      need('read', 'function', 'Gives the text as it is now: `() => context().code`.'), need('write', 'function', 'Saves a new one: `block.update`.'),
      need('saved', 'function', 'Runs when a change is saved: `(change, was, now)`.'), need('lost', 'function', 'Runs when one can\'t be made: `(change, error)`. Its code is `gone` when `edit` gave `null`.'), p('patience', 'number', 'How long to wait for the newer text after a conflict, in ms.', '10000')),
    gives: gives('object', '', [
      p('make(change)', 'command', 'Make a change, `{ edit }`: `edit(code)` gives the new text from whatever it is by then. The same text when there is nothing to do, `null` when it can\'t be made any more.'),
      p('text()', 'command', 'The text with every change in it, also those that aren\'t saved yet.'), p('heard()', 'command', 'Call it when the app told a new text, in `onContext`.'), p('after(run)', 'command', 'Runs a function once all changes that wait now are saved or lost. At once when none does.'), p('waiting', 'list', 'The changes that aren\'t saved yet.'),
    ]),
    example: "const changes = changesTo({\n  read: () => context().code,\n  write: block.update,\n  saved: () => {},\n  lost: (change, error) => toast(trouble(error)),\n});\nonContext(() => changes.heard());\nwhen.pressed('add', () => changes.make({ edit: (code) => `${code}\\n- ${data.draft}` }));",
    see: ['block.update', 'historyOf'],
  },
  {
    id: 'historyOf', code: 'historyOf(options)', find: 'history undo redo ctrl z back',
    text: 'Undo and redo for changes that are made with `changesTo()`.',
    params: inside('options', need('changes', 'function', 'Gives what `changesTo()` gave.'), need('change', 'function', 'Makes a change: `(edit, { way })`. Give `way` on to `make()`.'), p('took', 'function', 'Runs when one was taken back or brought back, with `{ code, next }`: the text before and after it.')),
    gives: gives('object', '', [p('undo(), redo()', 'command', 'One step back, or forward again. What others changed in other lines stays.'), p('saved(change, was, now)', 'command', 'Tell it what was saved.'), p('lost()', 'command', 'Tell it that one was lost.'), p('can(way)', 'yes or no', 'Whether there is something to take back, `can(\'undo\')`, or to bring back, `can(\'redo\')`.')]),
    example: "const changes = changesTo({\n  read: () => context().code,\n  write: block.update,\n  saved: (...what) => steps.saved(...what),\n  lost: () => steps.lost(),\n});\nconst steps = historyOf({ changes: () => changes, change: (edit, { way }) => changes.make({ edit, way }) });\nwhen.pressed('undo', () => steps.undo());",
    see: ['changesTo', 'undoKey', 'backIn'],
  },
  {
    id: 'backIn', code: 'backIn(code, from, to)', find: 'patch diff apply undo lines',
    text: 'Takes over into a text what is different between two others, line by line.',
    params: [need('code', 'text', 'The text as it is now.'), need('from', 'text', 'The text before.'), need('to', 'text', 'The text after.')],
    gives: gives('text', 'Or `null` when someone else changed the same lines.'),
    tries: [["backIn('a\\nb\\nnew', 'a\\nb', 'a\\nB')", 'a\nB\nnew']], see: ['historyOf'],
  },
];
