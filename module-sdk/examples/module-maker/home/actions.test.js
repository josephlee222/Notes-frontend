import { beforeEach, expect, it, vi } from 'vitest';
import { newProject, setLogic } from '../model/project.js';
import { createFrom, takeIn } from './actions.js';

const kept = vi.hoisted(() => ({ added: [], written: [], versions: [] }));
vi.mock('../state/store.js', () => ({
  index: { value: { a: { name: 'Dice' } } },
  addProject: async (project) => (kept.added.push(project), 'new'),
  writeProject: async (key, project) => void kept.written.push(project),
  readProject: async () => ({ project: { name: 'before' }, stamp: 1 }),
  keepVersion: async (key, project) => void kept.versions.push(project),
}));
beforeEach(() => Object.assign(kept, { added: [], written: [], versions: [] }));

const dice = newProject({ name: 'Dice' });
const came = { kind: 'file', what: 'module', name: 'Dice' };

it('a project out of a file says so, whatever the file says', async () => {
  await takeIn(dice);
  await takeIn(setLogic({ ...dice, from: [{ kind: 'gallery', what: 'module', name: 'Dice' }] }, 'main', { use: 'code', text: 'let x;' }));
  expect(kept.added.map(({ from }) => from)).toEqual([[came], [{ kind: 'gallery', what: 'module', name: 'Dice' }, { ...came, code: true }]]);
});
it('a copy of a module never has the id of that one, as it may be installed', async () => {
  await createFrom(dice, 'Dice');
  await createFrom(dice, 'Dice', { isCopy: true });
  await createFrom(dice, '水分', { isCopy: true });
  expect(kept.added.map(({ id }) => id)).toEqual(['dice', expect.stringMatching(/^dice-[a-z0-9]{4}$/), expect.stringMatching(/^my-module-[a-z0-9]{4}$/)]);
});
it('also where it takes the place of another one, or stands beside it', async () => {
  await takeIn(dice, { over: 'a' });
  expect([kept.written[0].from, kept.versions]).toEqual([[came], [{ name: 'before' }]]);
  expect(await takeIn(dice, { beside: true })).toMatchObject({ key: 'new' });
  expect(kept.added[0]).toMatchObject({ from: [came] });
  expect(kept.added[0].name).not.toBe('Dice');
});
