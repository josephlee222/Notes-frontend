// Keeping things on the server (storage in notes-sdk.js, and kept() of the kit).
import { gives, inside, need, no, p } from './tools.js';

const KEY = need('key', 'text', 'Key, up to 128 characters');
const WRONG = no('http_400', 'Invalid key or value. See the error message.');

export default [
  {
    id: 'storage', kind: 'value', code: 'storage', find: 'save database localstorage persist keep settings',
    text: 'Server storage for small values of the module. Separate for each user, and available on all their devices.',
    body: [
      "Rarely needed: variables stored [per user](data-places) are saved here automatically under the name `$data`. Don't use that name.",
      "Use it for data that isn't needed every time the module opens, such as past years, or for many values that change separately.",
      { list: [
        'The limit is 1 MB and 1,000 keys in total per user.',
        'Only this module can read it, and only for the current user.',
        'It is kept while the module is off. It is deleted when the user deletes the data in "Settings", or with the module.',
      ] },
    ],
    example: "when.pressed('store', async () => {\n  await storage.set('year 2026', data.days);\n  data.days = [];\n});\nwhen.pressed('look', async () => {\n  data.days = await storage.get('year 2026', []);\n});", see: ['data', 'kept', 'limits-calls', 'permission:storage'],
  },
  {
    id: 'storage.get', code: 'await storage.get(key, fallback)', permission: 'storage', server: true, find: 'read load value saved',
    text: 'Reads a value.',
    params: [KEY, p('fallback', 'any', "Value to return if the key doesn't exist", 'null')],
    gives: gives('value', 'Stored value or fallback'),
    errors: [WRONG],
    example: "when.opens(async () => {\n  data.days = await storage.get('year 2026', []);\n});", see: ['storage.set', 'storage.entry'],
  },
  {
    id: 'storage.set', code: 'await storage.set(key, value, options)', permission: 'storage', server: true, find: 'save write keep store persist',
    text: 'Stores a value.',
    params: [
      KEY,
      need('value', 'any', 'Text, number, yes/no, or a list or object of these. Variables can be passed as they are, such as `data.days`.'),
      ...inside('options', p('updatedAt', 'timestamp', 'The `updated_at` of the value that was read, or `null` if there was none. If another device saved since then, nothing is stored and the call fails with `conflict`. If omitted, the last save wins.')),
    ],
    gives: gives('object', '', [p('updated_at', 'timestamp', 'Time of this save'), p('used', 'number', 'Total number of bytes the module stores for this user'), p('limit', 'number', 'Maximum number of bytes')]),
    errors: [no('conflict', 'Another value was stored since then: `error.data.value` and `error.data.updated_at`.'), no('storage_full', 'The storage is full. `error.data.used` and `error.data.limit` are in bytes.'), WRONG],
    example: "when.pressed('save', async () => {\n  await storage.set('year 2026', data.days);\n  toast('Saved');\n});", see: ['storage.get', 'storage.entry', 'kept'],
  },
  {
    id: 'storage.entry', code: 'await storage.entry(key)', permission: 'storage', server: true, find: 'read when saved time updated_at version',
    text: 'Reads a value and the time it was stored.',
    params: [KEY],
    gives: gives('object', "Both are `null` if the key doesn't exist.", [p('value', 'any', 'Stored value'), p('updated_at', 'timestamp', 'Time it was stored. Pass it to `storage.set` as `updatedAt`.')]),
    errors: [WRONG],
    example: "when.pressed('add', async () => {\n  const { value, updated_at } = await storage.entry('list');\n  await storage.set('list', [...(value || []), data.draft], { updatedAt: updated_at });\n});", see: ['storage.set', 'storage.get'],
  },
  {
    id: 'storage.delete', code: 'await storage.delete(key)', permission: 'storage', server: true, find: 'remove clear erase',
    text: 'Deletes a value.', params: [KEY], gives: gives('yes/no', 'Whether the key existed'), errors: [WRONG],
    example: "when.pressed('clear', async () => {\n  await storage.delete('year 2026');\n});", see: ['storage.list'],
  },
  {
    id: 'storage.list', code: 'await storage.list(prefix)', permission: 'storage', server: true, find: 'keys names all used space size',
    text: 'Returns the stored keys and their size.',
    params: [p('prefix', 'text', 'Only keys that start with this text', "''")],
    gives: gives('object', '', [p('items', 'list of objects', '`{ key, size, updated_at }` for each key, sorted by name'), p('used', 'number', 'Total number of bytes the module stores for this user'), p('limit', 'number', 'Maximum number of bytes')]),
    errors: [WRONG],
    example: "when.opens(async () => {\n  const { items } = await storage.list('year ');\n  data.years = items.map(({ key }) => key.slice(5));\n});", see: ['storage.get', 'storage.delete'],
  },
  {
    id: 'kept', kind: 'method', code: 'kept(key, fallback, options)', permission: 'storage', find: 'sync save state store automatic devices merge',
    text: 'Creates a value that is saved automatically. Changes show immediately and are saved shortly after. If saving fails, it is retried.',
    params: [
      KEY,
      need('fallback', 'any', 'Value while nothing is stored'),
      ...inside('options', p('delay', 'number', 'Time between the last change and saving, in milliseconds', '600'), p('merge', 'function', 'Merges two values if another device also changed it: `(mine, theirs, before)`. By default, objects are merged field by field, and for other values this device wins.', 'mergeFields'), p('store', 'object', 'Replacement for `storage`, with `entry()` and `set()`. For tests.', 'storage'), p('page', 'object', 'Window to listen to. The value is saved when it closes. For tests.', 'window')),
    ],
    gives: gives('object', '', [
      p('value', 'any', 'Current value'), p('set(next)', 'function', 'Sets the value. Accepts a value, or a function that turns the old value into the new one. For an object, pass all fields.'),
      p('load()', 'function', 'Loads the value. Call it once at the start and wait for it.'), p('flush()', 'function', 'Saves immediately.'),
      p('onChange(fn)', 'function', 'Runs a function when any of these fields changes. Returns a function that removes the listener.'),
      p('ready', 'yes/no', 'Whether the value is loaded'), p('saving', 'yes/no', 'Whether there are unsaved changes'), p('error', 'error', 'Last error when loading or saving, or `null`'),
      p('state', 'object', '`{ value, ready, error, saving }`, a new object after each change'),
    ]),
    example: "const old = kept('archive', { years: {} });\nwhen.opens(() => old.load());\nwhen.pressed('store', () => {\n  old.set((now) => ({ ...now, years: { ...now.years, 2026: plain(data.days) } }));\n});",
    body: ['Each note block and each side panel is a separate page. Changes that another one saved are available only after `load()`.'],
    see: ['data', 'storage', 'mergeFields', 'trouble'],
  },
  {
    id: 'mergeFields', code: 'mergeFields(mine, theirs, before)', find: 'merge conflict two devices combine objects',
    text: 'Merges an object that two devices changed. Each field comes from the device that changed it.',
    params: [need('mine', 'object', 'Object on this device'), need('theirs', 'object', 'Object on the other device'), need('before', 'object', 'Object before both changes')],
    gives: gives('object', 'If both changed the same field, this device wins. Values other than objects are taken from this device.'),
    tries: [["mergeFields({ a: 2, b: 1 }, { a: 1, b: 5 }, { a: 1, b: 1 })", { a: 2, b: 5 }]], see: ['kept'],
  },
];
