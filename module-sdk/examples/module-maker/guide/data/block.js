// A block in a note: its text, and changes that aren't lost when someone else types in it (notes-sdk.js, kit/changes.js, kit/history.js).
import { gives, inside, need, no, p } from './tools.js';

export default [
  {
    id: 'block', kind: 'value', code: 'block', only: ['block'], find: 'code fence text markdown draw', text: 'Methods for the note block of the module and its text.',
    body: ['Variables stored [in the note](data-places) use the block automatically. These methods are for other text formats.'],
    example: "when.opens(() => {\n  data.lines = split(context().code).length;\n});", see: ['block.update', 'context', 'places.block'],
  },
  {
    id: 'block.update', code: 'await block.update(code)', permission: 'notes.write', only: ['block'], find: 'save change text write note code new',
    text: 'Replaces the text of the block, like a change by the user. It is saved with the note.',
    params: [need('code', 'text', 'Complete new text, up to 100,000 characters')],
    body: ['Requires `context().editable`. Users can undo the change in the note, and others see it immediately.'],
    errors: [no('conflict', 'The text changed in the meantime. `context().code` contains the new text, now or shortly after. Repeat the change on it, or use `changesTo()`.'), no('read_only', "The note block can't be changed here."), no('-32600', 'The text is over 100,000 characters.')],
    example: "when.pressed('add', () => block.update(`${context().code}\\n- ${data.draft}`));", see: ['changesTo', 'block.draft', 'onContext'],
  },
  {
    id: 'block.draft', code: 'block.draft(text, code)', only: ['block'], find: 'typing unsaved lost leave typed tell',
    text: "Reports unsaved input in the block to the app, so that it isn't lost when the user leaves the note.",
    params: [need('text', 'text', 'Unsaved input. Empty text once it is saved'), p('code', 'text', 'Block text including the input, applied when the user leaves the note. If omitted, a message returns the input to the user.')],
    body: ['Variables stored in the note do this automatically.'],
    example: "when.edited('line', (typed) => {\n  block.draft(typed, `${context().code}\\n- ${typed}`);\n});", see: ['block.update'],
  },
  {
    id: 'changesTo', code: 'changesTo(options)', find: 'conflict retry queue merge several people edit block',
    text: 'Applies changes to text that others may edit at the same time: one by one, and again on the new text if needed.',
    params: inside('options',
      need('read', 'function', 'Returns the current text: `() => context().code`.'), need('write', 'function', 'Saves the new text: `block.update`.'),
      need('saved', 'function', 'Runs after a change is saved: `(change, was, now)`.'), need('lost', 'function', 'Runs if a change fails: `(change, error)`. The error code is `gone` if `edit` returned `null`.'), p('patience', 'number', 'Time to wait for the new text after a conflict, in milliseconds', '10000')),
    gives: gives('object', '', [
      p('make(change)', 'function', "Applies a change `{ edit }`. `edit(code)` returns the new text for the current one, the same text for no change, or `null` if the change isn't possible any more."),
      p('text()', 'function', 'Returns the text with all changes, including unsaved ones.'), p('heard()', 'function', 'Reports new text from the app. Call it in `onContext`.'), p('after(run)', 'function', 'Runs a function when all pending changes are saved or lost, or immediately if there are none.'), p('waiting', 'list', 'Unsaved changes'),
    ]),
    example: "const changes = changesTo({\n  read: () => context().code,\n  write: block.update,\n  saved: () => {},\n  lost: (change, error) => toast(trouble(error)),\n});\nonContext(() => changes.heard());\nwhen.pressed('add', () => changes.make({ edit: (code) => `${code}\\n- ${data.draft}` }));",
    see: ['block.update', 'historyOf'],
  },
  {
    id: 'historyOf', code: 'historyOf(options)', find: 'history undo redo ctrl z back',
    text: 'Undoes and redoes changes made with `changesTo()`.',
    params: inside('options', need('changes', 'function', 'Returns the object created by `changesTo()`.'), need('change', 'function', 'Makes a change: `(edit, { way })`. Pass `way` on to `make()`.'), p('took', 'function', 'Runs after an undo or redo, with `{ code, next }`: the text before and after it.')),
    gives: gives('object', '', [p('undo(), redo()', 'function', 'Undoes or redoes one step. Changes by others in other lines are kept.'), p('saved(change, was, now)', 'function', 'Reports a saved change.'), p('lost()', 'function', 'Reports a lost change.'), p('can(way)', 'yes/no', "Returns whether undo, `can('undo')`, or redo, `can('redo')`, is available.")]),
    example: "const changes = changesTo({\n  read: () => context().code,\n  write: block.update,\n  saved: (...what) => steps.saved(...what),\n  lost: () => steps.lost(),\n});\nconst steps = historyOf({ changes: () => changes, change: (edit, { way }) => changes.make({ edit, way }) });\nwhen.pressed('undo', () => steps.undo());",
    see: ['changesTo', 'undoKey', 'backIn'],
  },
  {
    id: 'backIn', code: 'backIn(code, from, to)', find: 'patch diff apply undo lines',
    text: 'Applies the differences between two texts to another text, line by line.',
    params: [need('code', 'text', 'Current text'), need('from', 'text', 'Text before the change'), need('to', 'text', 'Text after the change')],
    gives: gives('text', '`null` if another user changed the same lines'),
    tries: [["backIn('a\\nb\\nnew', 'a\\nb', 'a\\nB')", 'a\nB\nnew']], see: ['historyOf'],
  },
];
