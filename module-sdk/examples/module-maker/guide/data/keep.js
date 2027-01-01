// Keeping things on the server (storage in notes-sdk.js, and kept() of the kit).
import { gives, inside, need, no, p } from './tools.js';

const KEY = need('key', 'text', 'The name it is kept under, up to 128 letters.');
const WRONG = no('http_400', 'The name or the value can\'t be kept. The message says why.');

export default [
  {
    id: 'storage', kind: 'value', code: 'storage', find: 'save database localstorage persist keep settings',
    text: 'A store on the server, for small values of this module. Each person has one of their own, the same on all their devices.',
    body: [
      'You rarely need it: data that is kept [for each person](data-places) is saved here by itself, under the name `$data`. So leave that name alone.',
      'Use it for what should not be read each time the module opens, such as old years, or for many things that are changed one at a time.',
      { list: [
        'There is room for 1 MB and 1,000 names in all for each person.',
        'Only your module sees it, and only for the person who uses it.',
        'It stays while the module is switched off. It goes when the person deletes it in Settings, or when the module is removed.',
      ] },
    ],
    example: "when.pressed('store', async () => {\n  await storage.set('year 2026', data.days);\n  data.days = [];\n});\nwhen.pressed('look', async () => {\n  data.days = await storage.get('year 2026', []);\n});", see: ['data', 'kept', 'limits-calls', 'permission:storage'],
  },
  {
    id: 'storage.get', code: 'await storage.get(key, fallback)', permission: 'storage', server: true, find: 'read load value saved',
    text: 'Reads a value.',
    params: [KEY, p('fallback', 'any value', 'What you get when nothing is kept under this name.', 'null')],
    gives: gives('the value', 'Or the fallback.'),
    errors: [WRONG],
    example: "when.opens(async () => {\n  data.days = await storage.get('year 2026', []);\n});", see: ['storage.set', 'storage.entry'],
  },
  {
    id: 'storage.set', code: 'await storage.set(key, value, options)', permission: 'storage', server: true, find: 'save write keep store persist',
    text: 'Keeps a value.',
    params: [
      KEY,
      need('value', 'any value', 'Texts, numbers, yes or no, lists and objects of these. Also data as it is, such as `data.days`.'),
      ...inside('options', p('updatedAt', 'time', 'The `updated_at` of what you read, or `null` when nothing was there. When another device kept something else since, nothing is saved, and you hear `conflict`. Without it, the last one to save wins.')),
    ],
    gives: gives('object', '', [p('updated_at', 'time', 'When it was kept: now.'), p('used', 'number', 'How many bytes the module keeps for this person.'), p('limit', 'number', 'How many there may be.')]),
    errors: [no('conflict', 'Something else was kept there since. `error.data.value` and `error.data.updated_at` are what is there now.'), no('storage_full', 'It doesn\'t fit. `error.data.used` and `error.data.limit` are in bytes.'), WRONG],
    example: "when.pressed('save', async () => {\n  await storage.set('year 2026', data.days);\n  toast('Saved');\n});", see: ['storage.get', 'storage.entry', 'kept'],
  },
  {
    id: 'storage.entry', code: 'await storage.entry(key)', permission: 'storage', server: true, find: 'read when saved time updated_at version',
    text: 'Reads a value, and when it was kept.',
    params: [KEY],
    gives: gives('object', 'Both are `null` when nothing is kept under this name.', [p('value', 'any value', 'The value.'), p('updated_at', 'time', 'When it was kept. Give it to `storage.set` as `updatedAt`.')]),
    errors: [WRONG],
    example: "when.pressed('add', async () => {\n  const { value, updated_at } = await storage.entry('list');\n  await storage.set('list', [...(value || []), data.draft], { updatedAt: updated_at });\n});", see: ['storage.set', 'storage.get'],
  },
  {
    id: 'storage.delete', code: 'await storage.delete(key)', permission: 'storage', server: true, find: 'remove clear erase',
    text: 'Deletes a value.', params: [KEY], gives: gives('yes or no', 'Whether there was something.'), errors: [WRONG],
    example: "when.pressed('clear', async () => {\n  await storage.delete('year 2026');\n});", see: ['storage.list'],
  },
  {
    id: 'storage.list', code: 'await storage.list(prefix)', permission: 'storage', server: true, find: 'keys names all used space size',
    text: 'The names that something is kept under, and how much room they take.',
    params: [p('prefix', 'text', 'Only names that begin with this.', "''")],
    gives: gives('object', '', [p('items', 'list of things', '`{ key, size, updated_at }` for each, by name.'), p('used', 'number', 'How many bytes the module keeps for this person, in all.'), p('limit', 'number', 'How many there may be.')]),
    errors: [WRONG],
    example: "when.opens(async () => {\n  const { items } = await storage.list('year ');\n  data.years = items.map(({ key }) => key.slice(5));\n});", see: ['storage.get', 'storage.delete'],
  },
  {
    id: 'kept', kind: 'method', code: 'kept(key, fallback, options)', permission: 'storage', find: 'sync save state store automatic devices merge',
    text: 'A value that is kept by itself: it shows at once, is saved a moment later, and tried again when that fails.',
    params: [
      KEY,
      need('fallback', 'any value', 'What it is as long as nothing is kept.'),
      ...inside('options', p('delay', 'number', 'How long after the last change it is saved, in ms.', '600'), p('merge', 'function', 'Puts two values together when another device changed it, too: `(mine, theirs, before)`. Without it an object goes together field by field, and of anything else this device wins.', 'mergeFields'), p('store', 'object', 'Another store than `storage`, with `entry()` and `set()`. For tests.', 'storage'), p('page', 'object', 'The window that it listens to, to save when it closes. For tests.', 'window')),
    ],
    gives: gives('object', '', [
      p('value', 'any value', 'What it is now.'), p('set(next)', 'command', 'Change it: a value, or a function from the old one to the new one. Of an object, give all fields.'),
      p('load()', 'command', 'Read it. Do this once at the start, and wait for it.'), p('flush()', 'command', 'Save now, not in a moment.'),
      p('onChange(fn)', 'command', 'Run a function whenever something of this changes. Gives a function that stops it.'),
      p('ready', 'yes or no', 'Whether it was read.'), p('saving', 'yes or no', 'Whether something isn\'t on the server yet.'), p('error', 'error', 'Why it couldn\'t be read or saved last, or `null`.'),
      p('state', 'object', '`{ value, ready, error, saving }`, a new one after each change.'),
    ]),
    example: "const old = kept('archive', { years: {} });\nwhen.opens(() => old.load());\nwhen.pressed('store', () => {\n  old.set((now) => ({ ...now, years: { ...now.years, 2026: plain(data.days) } }));\n});",
    body: ['Each block of a note is a page of its own, and so is a panel. What another one kept is here only after `load()`.'],
    see: ['data', 'storage', 'mergeFields', 'trouble'],
  },
  {
    id: 'mergeFields', code: 'mergeFields(mine, theirs, before)', find: 'merge conflict two devices combine objects',
    text: 'Puts together what two devices made of the same object: each field from the one that changed it.',
    params: [need('mine', 'object', 'How it is here.'), need('theirs', 'object', 'How it is there.'), need('before', 'object', 'How it was before both.')],
    gives: gives('object', 'When both changed a field, mine. Of anything else than objects, all of mine.'),
    tries: [["mergeFields({ a: 2, b: 1 }, { a: 1, b: 5 }, { a: 1, b: 1 })", { a: 2, b: 5 }]], see: ['kept'],
  },
];
