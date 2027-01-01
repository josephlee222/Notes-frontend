import { expect, it } from 'vitest';
import { takePart } from '../model/own.js';
import { FORMAT, newProject, putPart, setLogic } from '../model/project.js';
import { shrink } from '../state/packed.js';
import { openShared } from './opened.js';

const project = putPart(newProject({ name: 'Water' }), { type: 'text', name: 'hello', props: { text: 'Hi' } }, { screen: 'main' });
const own = takePart(project, 'hello').own;
const as = (kind, value, more = {}) => openShared({ kind, content: { json: JSON.stringify({ ...value, ...more }) } });

it('opens what was packed here, and what was not', async () => {
  expect(await openShared({ kind: 'module', content: await shrink(project) })).toEqual({ project, isLess: false });
  expect(await as('module', project)).toEqual({ project, isLess: false });
  expect((await as('part', own)).project.screens.main.parts[0].name).toBe('hello');
});
it('says what was made with a newer maker', async () => {
  for (const [kind, value, more] of [['module', project, { format: FORMAT + 1 }], ['deck', project], ['part', { ...own, screens: { main: { ...own.screens.main, parts: [{ type: 'hologram', name: 'a', props: {} }] } } }]]) expect(await as(kind, value, more)).toEqual({ why: 'newer' });
});
it('shows what it knows of something newer', async () => {
  const { main } = project.screens;
  const some = await as('module', project, { screens: { main: { ...main, parts: [...main.parts, { type: 'hologram', name: 'a', props: {} }] } } });
  expect(some).toMatchObject({ isLess: true, project: { name: 'Water' } });
  expect(some.project.screens.main.parts.map(({ type }) => type)).toEqual(['text']);
});
it('takes nothing that is broken', async () => {
  for (const content of [null, 'text', 5, {}, { json: 'x' }, { json: 'null' }, { json: '[]' }, { json: '{}' }, { z: 'AAAA' }, { z: '§' }, { json: '{"format":2}' }]) expect(await openShared({ kind: 'module', content })).toEqual({ why: 'broken' });
  expect(await as('part', project, { screens: { main: { title: '', bar: [], parts: [] } } })).toEqual({ why: 'broken' });
  // (Blocks in blocks, more than anyone could draw.)
  const deep = `${'{"type":"not","inputs":{"A":{"block":'.repeat(20_000)}{"type":"log"}${'}}}'.repeat(20_000)}`;
  const json = JSON.stringify(setLogic(project, 'main', { blocks: 'HERE' })).replace('"HERE"', `{"blocks":{"blocks":[${deep}]}}`);
  expect(await openShared({ kind: 'module', content: { json } })).toEqual({ why: 'broken' });
});
