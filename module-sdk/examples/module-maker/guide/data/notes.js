// The notes and labels of the person (notes-sdk.js; what the server really gives is in app/modules/custom/rpc.py of the backend).
import { gives, inside, need, no, p } from './tools.js';

const ID = need('id', 'text', 'Note ID, such as `note.id`');
const NOTE = (text) => gives('note', text);
/** What of a note can be changed. */
const FIELDS = [
  p('title', 'text', 'Title. Cut off after 255 characters.'),
  p('content', 'text', 'Full text in Markdown'),
  p('tags', 'list of texts', "All labels, such as `['Home', 'Travel/Japan']`. Replaces the current labels and creates new ones. Maximum 50."),
  p('color', 'text', '`red`, `amber`, `green`, `teal`, `blue`, `purple` or `grey`. `null` for no colour.'),
  p('pinned', 'yes/no', 'Whether the note is pinned'),
  p('archived', 'yes/no', 'Whether the note is archived'),
  p('reminder_at', 'timestamp', 'Time of the reminder, such as `2026-12-30T09:00:00Z`. `null` removes it.'),
];
const without = (...names) => FIELDS.filter((f) => !names.includes(f.name));
const LOCKED = no('locked', "The note is locked. Modules can't read or edit it.");
const GONE = no('http_404', "The note doesn't exist or is no longer shared with the user.");
const WRONG = no('http_400', 'Invalid value. See the error message.');
const REMINDERS = no('reminders_off', '`reminder_at` was sent, but the user has turned off "Reminders".');

export default [
  {
    id: 'a-note', kind: 'topic', title: 'Note fields', code: '', find: 'fields note object title content text labels tags color reminder date due tasks checklist excerpt image id',
    text: 'Fields of a note, as returned by `notes.get`, `notes.list` and other methods.',
    fields: [
      p('id', 'text', 'Note ID, which never changes'),
      p('title', 'text', 'Title, may be empty. `null` for a locked note. `titleOf(note)` always returns text to show.'),
      p('content', 'text', 'Full text in Markdown. Not included in lists.'),
      p('excerpt', 'text', 'First 200 characters, without Markdown symbols and the checklist. Only in lists.'),
      p('image', 'text', 'URL of the first image, or `null`. Only in lists. Loads only if uploaded to the app or hosted on [an allowed website](permission:network).'),
      p('tags', 'list of texts', 'Labels. Nested labels are written as `Travel/Japan`.'),
      p('color', 'text', '`red`, `amber`, `green`, `teal`, `blue`, `purple`, `grey` or `null`'),
      p('pinned', 'yes/no', 'Whether the note is pinned'),
      p('archived', 'yes/no', 'Whether the note is archived'),
      p('reminder_at', 'timestamp', 'Time of the reminder, or `null`. For a repeating reminder, the next time. Always `null` while "Reminders" is off.'),
      p('tasks', 'object', 'Checklist progress, `{ done, total }`, or `null` without a checklist'),
      p('due', 'date', 'Earliest due date of an open checklist item, or `null`'),
      p('updated_at', 'timestamp', 'Time of the last change to any field. Used for `updatedAt` in `notes.update`.'),
      p('edited_at', 'timestamp', 'Time of the last change to the title or text'),
      p('created_at', 'timestamp', 'Creation time'),
      p('permission', 'text', 'Access level of the user: `owner`, `edit` or `view`'),
      p('shared', 'yes/no', 'Whether the note belongs to another user'),
      p('locked', 'yes/no', 'Whether the note is locked. Locked notes have no title, text, checklist or reminder here.'),
      p('template', 'yes/no', 'Whether the note is a template. Lists exclude templates by default.'),
    ],
    body: [
      'Timestamps are text in UTC, such as `2026-12-30T09:00:00Z`. `momentText()` and `relativeText()` format them for display.',
      'Labels, colour, pin, archive and reminder are stored per user, so they can be changed on every note, even on view-only notes. Only the title and the text need edit access.',
      "Modules can access the user's notes and notes shared with the user. Lists include locked notes without their content.",
    ],
    see: ['notes.get', 'notes.list', 'titleOf', 'tip-privacy'],
  },
  {
    id: 'own-notes', kind: 'topic', title: 'Preview with your notes', code: '', find: 'preview real notes test allow read only privacy safe try',
    text: 'The preview can read your notes, but never changes them.',
    body: [
      'In the preview options, select "Your notes (read-only)". The app asks for permission first.',
      { list: [
        'Changes that the module makes stay in the preview. "Restart" discards them.',
        "Code from others could send your notes elsewhere. Gallery modules with code can't use your notes, and modules from a file ask for confirmation.",
      ] },
    ],
    see: ['try-and-pack', 'notes.list', 'permission:notes.read'],
  },
  {
    id: 'notes', kind: 'value', group: 'Notes', code: 'notes', text: "Methods to find, read, create and edit the user's notes.", find: 'sdk api note',
    body: ['Each method calls the server, so use `await`. Calls can fail: see [Error handling](tip-errors).'],
    example: "when.opens(async () => {\n  const { notes: latest } = await notes.list({ limit: 5 });\n  data.titles = latest.map(titleOf);\n});", see: ['a-note', 'parts.notes', 'permission:notes.read', 'permission:notes.write'],
  },
  {
    id: 'notes.list', group: 'Notes', code: 'await notes.list(query)', permission: 'notes.read', server: true, find: 'search find get all notes filter label query many pages latest',
    text: 'Finds notes, pinned ones first, then the most recently edited.',
    params: inside(
      'query',
      p('query', 'text', 'Words that must all occur in the title, text, labels or images, in any order. Parts of words match. Maximum 200 characters. Never finds locked notes.'),
      p('label', 'text', 'Only notes with this label'),
      p('nested', 'yes/no', 'Includes nested labels: `Travel` also finds `Travel/Japan`.', 'false'),
      p('archived', 'yes/no', '`true` for archived notes, `null` for both', 'false'),
      p('templates', 'yes/no', "Includes the user's templates.", 'false'),
      p('limit', 'number', 'Maximum number of notes, 1 to 200', '20'),
      p('offset', 'number', 'Number of notes to skip, for paging', '0'),
    ),
    gives: gives('object', 'The notes include an excerpt, not the full text.', [p('notes', 'list', 'See [Note fields](a-note).'), p('total', 'number', 'Total number of matching notes')]),
    errors: [WRONG],
    example: "when.opens(async () => {\n  const { notes: found, total } = await notes.list({ label: 'Recipes', limit: 50 });\n  data.titles = found.map(titleOf);\n  toast('{total} recipes', { total });\n});",
    see: ['notes.get', 'a-note', 'parts.notes', 'notes.onChange'],
  },
  {
    id: 'notes.get', group: 'Notes', code: 'await notes.get(id)', permission: 'notes.read', server: true, find: 'read open one note text content by id',
    text: 'Reads a note with its full text.',
    params: [ID],
    gives: NOTE('See [Note fields](a-note).'),
    errors: [GONE, LOCKED],
    example: "when.pressed('notes', async (found) => {\n  const note = await notes.get(found.id);\n  await tell(titleOf(note), plural(words(note.content), 'One word', '{words(note.content)} words'));\n});",
    see: ['notes.list', 'note', 'a-note'],
  },
  {
    id: 'notes.create', group: 'Notes', code: 'await notes.create(fields)', permission: 'notes.write', server: true, find: 'new make add write note save',
    text: 'Creates a note. It appears in the list on all devices immediately.',
    params: inside('fields', ...without('archived')),
    gives: NOTE('New note with its ID and text'),
    errors: [WRONG, REMINDERS],
    example: "when.pressed('add', async () => {\n  const note = await notes.create({ title: 'Shopping', content: '- [ ] Milk', tags: ['Home'] });\n  await ui.openNote(note.id);\n});",
    see: ['notes.update', 'ui.openNote', 'a-note'],
  },
  {
    id: 'notes.update', group: 'Notes', code: 'await notes.update(id, fields, options)', permission: 'notes.write', server: true, find: 'change edit save note text title label pin archive color reminder',
    text: 'Edits a note. Omitted fields stay unchanged.',
    params: [ID, ...inside('fields', ...FIELDS), ...inside('options', p('updatedAt', 'timestamp', "The note's `updated_at` when it was read. If the note changed since then, nothing is saved and the call fails with `conflict`."))],
    gives: NOTE('Updated note'),
    body: [
      'For changes based on the current content, such as an added line, use `notes.change`. It is simpler and never loses changes by others.',
      'The previous text is saved in the note\'s "Version history" under the module\'s name.',
    ],
    errors: [no('conflict', 'The note changed since `updatedAt`. `error.data.note` is the current note.'), no('read_only', 'The note is view only, but a title or text was sent.'), LOCKED, GONE, WRONG, REMINDERS],
    example: "when.pressed('done', async (note) => {\n  await notes.update(note.id, { archived: true });\n  toast('{title} archived', { title: titleOf(note) });\n});",
    see: ['notes.change', 'notes.updateMany', 'a-note'],
  },
  {
    id: 'notes.change', group: 'Notes', code: 'await notes.change(note, edit)', permission: 'notes.write', server: true, find: 'append add line text safe merge conflict update label',
    text: 'Edits a note based on its current content, and retries if the note changed in the meantime.',
    params: [need('note', 'note', 'The note. To change its text, use the note from `note()` or `notes.get`: notes from a list have no text, so adding to one would overwrite the whole text.'), need('edit', 'function', 'Receives the note and returns the fields to change, as in `notes.update`, or `null` for no change. May run again with a newer note.')],
    gives: NOTE('Updated note'),
    errors: [no('conflict', 'The note changed four times in a row during the call.'), no('read_only', 'The note is view only, but its title or text was changed.'), LOCKED, GONE, REMINDERS],
    example: "when.pressed('add', async () => {\n  await notes.change(note(), (now) => ({ content: `${now.content}\\n- [ ] ${data.draft}` }));\n  data.draft = '';\n});",
    see: ['notes.update', 'note'],
  },
  {
    id: 'notes.updateMany', group: 'Notes', code: 'await notes.updateMany(ids, fields)', permission: 'notes.write', server: true, find: 'several many bulk labels add remove archive at once',
    text: 'Changes the labels, colour, pin, archive or reminder of several notes at once.',
    params: [
      need('ids', 'list of texts', 'IDs of 1 to 200 notes'),
      ...inside('fields', p('add_labels', 'list of texts', 'Labels to add'), p('remove_labels', 'list of texts', 'Labels to remove'), ...without('title', 'content', 'tags')),
    ],
    body: ['Counts as one change for the [request limits](limits-calls). Labels are added to the existing ones, so changes made elsewhere are kept. Also useful for a single note.'],
    gives: gives('object', '', [p('notes', 'list', 'Changed notes'), p('failed', 'list of objects', "Notes that weren't changed: `{ id, code }`, with the code `locked` or `not_found`")]),
    errors: [WRONG, REMINDERS],
    example: "when.pressed('done', async () => {\n  const { notes: found } = await notes.list({ label: 'To do' });\n  if (!found.length) return;\n  await notes.updateMany(found.map((note) => note.id), { add_labels: ['Done'], remove_labels: ['To do'] });\n});",
    see: ['notes.update', 'labels.rename'],
  },
  {
    id: 'notes.onChange', group: 'Notes', code: 'notes.onChange(fn)', permission: 'events', find: 'listen event sync live update follow watch',
    text: 'Runs a function when notes change, in the module or elsewhere. In module maker modules, this is the same as `when.notesChange`.',
    params: [need('fn', 'function', 'Receives a list with `{ id, type, updated_at }` for each note. `type` is `created`, `updated` or `deleted`. Notes that are no longer shared count as deleted.')],
    gives: gives('function', 'Removes the listener.'),
    example: "const stop = notes.onChange((changes) => {\n  console.log(changes.map(({ id, type }) => `${id} was ${type}`).join());\n  stop();\n});",
    see: ['when.notesChange', 'atMost'],
  },
  { id: 'labels', kind: 'value', group: 'Labels', code: 'labels', text: "Methods to list and rename the user's labels.", find: 'tags folders categories', body: ["Set labels with the `tags` of a note. Labels without notes aren't listed. Nested labels are written as `Travel/Japan`."], example: "when.opens(async () => {\n  const all = await labels.list();\n  data.labels = all.map((label) => label.name);\n});", see: ['labels.list', 'labels.rename', 'notes.updateMany'] },
  {
    id: 'labels.list', group: 'Labels', code: 'await labels.list()', permission: 'labels.read', server: true, find: 'tags all names folders',
    text: 'Returns all labels of the user, sorted by name.',
    gives: gives('list of objects', 'Nested labels are separate items.', [p('name', 'text', 'Label name, such as `Travel/Japan`'), p('count', 'number', 'Number of notes with this label')]),
    example: "when.pressed('label', async () => {\n  const all = await labels.list();\n  const label = await choose('Select a label', all);\n  if (label) data.label = label.name;\n});",
    see: ['labels.rename', 'notes.list'],
  },
  {
    id: 'labels.rename', group: 'Labels', code: 'await labels.rename(from, to)', permission: 'notes.write', server: true, find: 'tag name change move',
    text: 'Renames a label and its nested labels on all notes of the user.',
    params: [need('from', 'text', 'Current label name'), need('to', 'text', 'New label name. If it already exists, the labels are merged.')],
    gives: gives('number', 'Number of changed notes'),
    errors: [WRONG],
    example: "when.pressed('rename', async () => {\n  const name = await ask('New name', { value: data.label });\n  if (!name) return;\n  await labels.rename(data.label, name);\n  data.label = name;\n});",
    see: ['labels.list', 'notes.updateMany'],
  },
];
