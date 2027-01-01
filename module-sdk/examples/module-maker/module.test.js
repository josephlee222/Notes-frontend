// What the maker itself may do, in its module.json.
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';

const manifest = JSON.parse(await readFile(new URL('./module.json', import.meta.url), 'utf8'));

it('reaches no other website: the modules that are tried in it have the same limits, and could send on what they read', () => {
  expect(manifest).not.toHaveProperty('network');
});
it('asks for real notes only to read them, and only when somebody wants to try a module with them', () => {
  expect(manifest.permissions.filter((name) => /^(notes|labels)\./.test(name))).toEqual([]);
  expect((manifest.optionalPermissions || []).filter((name) => !['notes.read', 'labels.read'].includes(name))).toEqual([]);
});
