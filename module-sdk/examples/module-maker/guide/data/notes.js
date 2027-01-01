// The notes and labels of the person (notes-sdk.js; what the server really gives is in app/modules/custom/rpc.py of the backend).
import { gives, inside, need, no, p } from './tools.js';

const ID = need('id', 'text', 'The id of the note, such as `note.id`.');
const NOTE = (text) => gives('a note', text);
/** What of a note can be changed. */
const FIELDS = [
  p('title', 'text', 'The title. Longer ones are cut after 255 letters.'),
  p('content', 'text', 'The whole text, in Markdown.'),
  p('tags', 'list of texts', 'All its labels, such as `[\'Home\', \'Travel/Japan\']`. They take the place of those it has. New ones are made. Up to 50.'),
  p('color', 'text', '`red`, `amber`, `green`, `teal`, `blue`, `purple` or `grey`. `null` for none.'),
  p('pinned', 'yes or no', 'Whether it stays at the top of the list.'),
  p('archived', 'yes or no', 'Whether it is in the archive.'),
  p('reminder_at', 'time', 'When to remind the person, such as `2026-12-30T09:00:00Z`. `null` ends the reminder.'),
];
const without = (...names) => FIELDS.filter((f) => !names.includes(f.name));
const LOCKED = no('locked', 'The note is locked. Modules can\'t open it.');
const GONE = no('http_404', 'There is no such note, or it isn\'t shared with the person any more.');
const WRONG = no('http_400', 'A value isn\'t right. The message says which.');
const REMINDERS = no('reminders_off', 'You sent `reminder_at`, and the person has Reminders switched off.');

export default [
  {
    id: 'a-note', kind: 'topic', title: 'What a note holds', code: '', find: 'fields note object title content text labels tags color reminder date due tasks checklist excerpt image id',
    text: 'The fields of a note, as `notes.get`, `notes.list` and the other commands give it.',
    fields: [
      p('id', 'text', 'Its id, which never changes.'),
      p('title', 'text', 'May be empty. `null` for a locked note. `titleOf(note)` always gives something to show.'),
      p('content', 'text', 'The whole text, in Markdown. Not in lists.'),
      p('excerpt', 'text', 'How it begins: the first 200 letters, without the Markdown signs and the checklist. Only in lists.'),
      p('image', 'text', 'The address of its first picture, or `null`. Only in lists. It loads when it was uploaded to Notes, or its website is one that [you named](permission:network).'),
      p('tags', 'list of texts', 'Its labels. One under another is written `Travel/Japan`.'),
      p('color', 'text', '`red`, `amber`, `green`, `teal`, `blue`, `purple`, `grey` or `null`.'),
      p('pinned', 'yes or no', 'Whether it is at the top of the list.'),
      p('archived', 'yes or no', 'Whether it is in the archive.'),
      p('reminder_at', 'time', 'When the person is reminded of it, or `null`. Of a reminder that repeats, the next time. Always `null` while Reminders is off.'),
      p('tasks', 'object', 'Its checklist, `{ done, total }`, or `null` when it has none.'),
      p('due', 'day', 'The earliest date of an open item in its checklist, or `null`.'),
      p('updated_at', 'time', 'When anything of it changed last. For `updatedAt` in `notes.update`.'),
      p('edited_at', 'time', 'When its title or text changed last.'),
      p('created_at', 'time', 'When it was made.'),
      p('permission', 'text', '`owner`, `edit` or `view`: what the person may do with it.'),
      p('shared', 'yes or no', 'Whether it belongs to someone else.'),
      p('locked', 'yes or no', 'Whether it is locked. Then it has no title, text, checklist or reminder here.'),
      p('template', 'yes or no', 'Whether it is a template for new notes. Lists leave those out.'),
    ],
    body: [
      'Times are texts such as `2026-12-30T09:00:00Z`, in UTC. `momentText()` and `relativeText()` show them the way people read them.',
      'Labels, colour, pin, archive and reminder are each person\'s own, so they can change on every note, also on one that is shared to view. Only the title and the text need more.',
      'Modules see the notes of the person who uses them, and the notes shared with that person. Locked notes are in lists, without their words.',
    ],
    see: ['notes.get', 'notes.list', 'titleOf', 'tip-privacy'],
  },
  {
    id: 'own-notes', kind: 'topic', title: 'Try it with your own notes', code: '', find: 'preview real notes test allow read only privacy safe',
    text: 'The preview can read your real notes, and it never changes them.',
    body: [
      'In the menu of the preview, choose "Your notes, read only". The app asks you first.',
      { list: [
        'What the module writes, pins or makes is only there in the preview. "Start again" drops it.',
        'Code from somebody else could pass on what it reads. So a module from the gallery that has code can\'t have your notes here, and for one out of a file you are asked.',
      ] },
    ],
    see: ['try-and-pack', 'notes.list', 'permission:notes.read'],
  },
  {
    id: 'notes', kind: 'value', group: 'Notes', code: 'notes', text: 'The notes of the person who uses the module: find, read, make and change them.', find: 'sdk api note',
    body: ['Each of these asks the server, so write `await` before it, and expect that it can fail. See [when something goes wrong](tip-errors).'],
    example: "when.opens(async () => {\n  const { notes: latest } = await notes.list({ limit: 5 });\n  data.titles = latest.map(titleOf);\n});", see: ['a-note', 'parts.notes', 'permission:notes.read', 'permission:notes.write'],
  },
  {
    id: 'notes.list', group: 'Notes', code: 'await notes.list(query)', permission: 'notes.read', server: true, find: 'search find get all notes filter label query many pages latest',
    text: 'Finds notes: the pinned ones first, then those that were edited last.',
    params: inside(
      'query',
      p('query', 'text', 'Words that have to be in it, in any order: in the title, the text, the labels or in a picture. Parts of words count, too. Up to 200 letters. Locked notes are never found in this way.'),
      p('label', 'text', 'Only notes with this label.'),
      p('nested', 'yes or no', 'Also notes with a label under that one: `Travel` finds `Travel/Japan`, too.', 'false'),
      p('archived', 'yes or no', '`true` for the archive, `null` for both.', 'false'),
      p('templates', 'yes or no', 'Also the person\'s templates.', 'false'),
      p('limit', 'number', 'How many at most, from 1 to 200.', '20'),
      p('offset', 'number', 'How many to skip, to go on where the last call ended.', '0'),
    ),
    gives: gives('object', 'The notes come with the beginning of their text, not with all of it.', [p('notes', 'list of notes', 'See [what a note holds](a-note).'), p('total', 'number', 'How many there are in all.')]),
    errors: [WRONG],
    example: "when.opens(async () => {\n  const { notes: found, total } = await notes.list({ label: 'Recipes', limit: 50 });\n  data.titles = found.map(titleOf);\n  toast('{total} recipes', { total });\n});",
    see: ['notes.get', 'a-note', 'parts.notes', 'notes.onChange'],
  },
  {
    id: 'notes.get', group: 'Notes', code: 'await notes.get(id)', permission: 'notes.read', server: true, find: 'read open one note text content by id',
    text: 'Reads one note, with all of its text.',
    params: [ID],
    gives: NOTE('See [what a note holds](a-note).'),
    errors: [GONE, LOCKED],
    example: "when.pressed('notes', async (found) => {\n  const note = await notes.get(found.id);\n  await tell(titleOf(note), plural(words(note.content), 'One word', '{words(note.content)} words'));\n});",
    see: ['notes.list', 'note', 'a-note'],
  },
  {
    id: 'notes.create', group: 'Notes', code: 'await notes.create(fields)', permission: 'notes.write', server: true, find: 'new make add write note save',
    text: 'Makes a new note. It is in the list at once, on every device.',
    params: inside('fields', ...without('archived')),
    gives: NOTE('The new note, with its id and its text.'),
    errors: [WRONG, REMINDERS],
    example: "when.pressed('add', async () => {\n  const note = await notes.create({ title: 'Shopping', content: '- [ ] Milk', tags: ['Home'] });\n  await ui.openNote(note.id);\n});",
    see: ['notes.update', 'ui.openNote', 'a-note'],
  },
  {
    id: 'notes.update', group: 'Notes', code: 'await notes.update(id, fields, options)', permission: 'notes.write', server: true, find: 'change edit save note text title label pin archive color reminder',
    text: 'Changes a note. What you leave out stays as it is.',
    params: [ID, ...inside('fields', ...FIELDS), ...inside('options', p('updatedAt', 'time', 'The `updated_at` of the note as you read it. When it changed since, nothing is saved, and you hear `conflict`.'))],
    gives: NOTE('As it is now.'),
    body: [
      'For a change that depends on the note, such as one more line in its text, `notes.change` is easier and never loses what someone else wrote.',
      'How the text was before stays in the note\'s History, under the name of your module.',
    ],
    errors: [no('conflict', 'It changed since `updatedAt`. `error.data.note` is the note as it is now.'), no('read_only', 'It is shared to view only, and you sent a title or a text.'), LOCKED, GONE, WRONG, REMINDERS],
    example: "when.pressed('done', async (note) => {\n  await notes.update(note.id, { archived: true });\n  toast('{title} is in the archive', { title: titleOf(note) });\n});",
    see: ['notes.change', 'notes.updateMany', 'a-note'],
  },
  {
    id: 'notes.change', group: 'Notes', code: 'await notes.change(note, edit)', permission: 'notes.write', server: true, find: 'append add line text safe merge conflict update label',
    text: 'Changes a note from what is in it, and does it again when someone else was faster.',
    params: [need('note', 'a note', 'The note as you have it. For a change of its text it needs the text, so take it from `note()` or `notes.get`. One out of a list has none, and adding to it would write over all that is there.'), need('edit', 'function', 'Gets the note, and gives the fields that change, as in `notes.update`. `null` leaves it alone. It may run again with a newer note.')],
    gives: NOTE('As it is now.'),
    errors: [no('conflict', 'It changed four times in a row meanwhile.'), no('read_only', 'It is shared to view only, and you changed its title or text.'), LOCKED, GONE, REMINDERS],
    example: "when.pressed('add', async () => {\n  await notes.change(note(), (now) => ({ content: `${now.content}\\n- [ ] ${data.draft}` }));\n  data.draft = '';\n});",
    see: ['notes.update', 'note'],
  },
  {
    id: 'notes.updateMany', group: 'Notes', code: 'await notes.updateMany(ids, fields)', permission: 'notes.write', server: true, find: 'several many bulk labels add remove archive at once',
    text: 'Adds and removes labels of many notes at once, or pins, colours or archives them.',
    params: [
      need('ids', 'list of texts', 'The ids of 1 to 200 notes.'),
      ...inside('fields', p('add_labels', 'list of texts', 'Labels that are added.'), p('remove_labels', 'list of texts', 'Labels that are taken away.'), ...without('title', 'content', 'tags')),
    ],
    body: ['It counts as one change for [the limits](limits-calls). Labels are added to those that are there, so nothing is undone that was changed elsewhere. That makes it good for a single note, too.'],
    gives: gives('object', '', [p('notes', 'list of notes', 'Those that changed.'), p('failed', 'list of things', 'Those that didn\'t: `{ id, code }`, with the code `locked` or `not_found`.')]),
    errors: [WRONG, REMINDERS],
    example: "when.pressed('done', async () => {\n  const { notes: found } = await notes.list({ label: 'To do' });\n  if (!found.length) return;\n  await notes.updateMany(found.map((note) => note.id), { add_labels: ['Done'], remove_labels: ['To do'] });\n});",
    see: ['notes.update', 'labels.rename'],
  },
  {
    id: 'notes.onChange', group: 'Notes', code: 'notes.onChange(fn)', permission: 'events', find: 'listen event sync live update follow watch',
    text: 'Runs a function when notes changed, here or elsewhere. In a module made here, `when.notesChange` is the same.',
    params: [need('fn', 'function', 'Gets a list with `{ id, type, updated_at }` for each note. `type` is `created`, `updated` or `deleted`. Deleted also means: not shared any more.')],
    gives: gives('function', 'Call it to stop listening.'),
    example: "const stop = notes.onChange((changes) => {\n  console.log(changes.map(({ id, type }) => `${id} was ${type}`).join());\n  stop();\n});",
    see: ['when.notesChange', 'atMost'],
  },
  { id: 'labels', kind: 'value', group: 'Labels', code: 'labels', text: 'The labels of the person: list and rename them.', find: 'tags folders categories', body: ['A note gets a label through its `tags`, and a label without notes isn\'t in the list. One under another is written `Travel/Japan`.'], example: "when.opens(async () => {\n  const all = await labels.list();\n  data.labels = all.map((label) => label.name);\n});", see: ['labels.list', 'labels.rename', 'notes.updateMany'] },
  {
    id: 'labels.list', group: 'Labels', code: 'await labels.list()', permission: 'labels.read', server: true, find: 'tags all names folders',
    text: 'All labels of the person, by name.',
    gives: gives('list of things', 'Of labels under each other, each is in the list on its own.', [p('name', 'text', 'Such as `Travel/Japan`.'), p('count', 'number', 'How many notes have it.')]),
    example: "when.pressed('label', async () => {\n  const all = await labels.list();\n  const label = await choose('Which label?', all);\n  if (label) data.label = label.name;\n});",
    see: ['labels.rename', 'notes.list'],
  },
  {
    id: 'labels.rename', group: 'Labels', code: 'await labels.rename(from, to)', permission: 'notes.write', server: true, find: 'tag name change move',
    text: 'Renames a label on all notes of the person, with the labels under it.',
    params: [need('from', 'text', 'The label as it is called now.'), need('to', 'text', 'The new name. When there is a label of that name, the two become one.')],
    gives: gives('number', 'How many notes changed.'),
    errors: [WRONG],
    example: "when.pressed('rename', async () => {\n  const name = await ask('New name', { value: data.label });\n  if (!name) return;\n  await labels.rename(data.label, name);\n  data.label = name;\n});",
    see: ['labels.list', 'notes.updateMany'],
  },
];
