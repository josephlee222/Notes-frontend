import { expect, it } from 'vitest';
import { takePart } from '../model/own.js';
import { FORMAT, newProject, putPart, setLogic } from '../model/project.js';
import { permissionsOf } from '../model/uses.js';
import { textsOf } from '../model/words.js';
import { shrink } from '../state/packed.js';
import { insideOf } from './inside.js';
import { openShared } from './opened.js';

const project = putPart(newProject({ name: 'Water' }), { type: 'text', name: 'hello', props: { text: 'Hi' } }, { screen: 'main' });
const own = takePart(project, 'hello').own;
const open = (kind, content, more) => openShared({ kind, title: 'Water', content, ...more });
const as = (kind, value, more = {}) => open(kind, { json: JSON.stringify({ ...value, ...more }) });

it('opens what was packed here, and what was not', async () => {
  expect(await open('module', await shrink(project))).toEqual({ project, isLess: false });
  expect(await as('module', project)).toEqual({ project, isLess: false });
  expect((await as('part', own)).project.screens.main.parts[0].name).toBe('hello');
});
it('is called as it is in the gallery, in all languages', async () => {
  const words = { ja: { Water: '水', Hi: 'やあ' } };
  const said = { title: 'Drinks', title_localized: { ja: '飲み物', ko: '음료' }, description: 'For all', description_localized: { ja: 'みんなに' } };
  const some = (await open('module', { json: JSON.stringify({ ...project, name: '', summary: '', words }) }, said)).project;
  expect(some).toMatchObject({ name: 'Drinks', summary: 'For all', words: { ja: { Drinks: '飲み物', 'For all': 'みんなに', Hi: 'やあ' } } });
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
  for (const content of [null, 'text', 5, {}, { json: 'x' }, { json: 'null' }, { json: '[]' }, { json: '{}' }, { z: 'AAAA' }, { z: '§' }, { json: '{"format":2}' }]) expect(await open('module', content)).toEqual({ why: 'broken' });
  expect(await as('part', project, { screens: { main: { title: '', bar: [], parts: [] } } })).toEqual({ why: 'broken' });
  // (Blocks in blocks, more than anyone could draw.)
  const deep = `${'{"type":"not","inputs":{"A":{"block":'.repeat(20_000)}{"type":"log"}${'}}}'.repeat(20_000)}`;
  const json = JSON.stringify(setLogic(project, 'main', { blocks: 'HERE' })).replace('"HERE"', `{"blocks":{"blocks":[${deep}]}}`);
  expect(await open('module', { json })).toEqual({ why: 'broken' });
  expect(await as('module', project, { screens: { main: { title: '', bar: [], parts: Array(30_000).fill({ type: 'divider' }) } } })).toEqual({ why: 'broken' });
});
it('is not held up by what was made for that', async () => {
  const code = ['tn(', "t('", '\\"', '/*', '//', '`${', 'pictures/', 'url(', 'use'].map((token) => token.repeat(60_000 / token.length)).map((text) => setLogic(project, 'main', { use: 'code', text }));
  const many = { ...project, screens: { main: { title: '', bar: [], parts: Array(10_000).fill({ type: 'divider' }) } } };
  for (const one of [many, ...code]) {
    const start = performance.now();
    const made = (await as('module', one)).project;
    textsOf(made);
    permissionsOf(made);
    insideOf(made);
    expect(performance.now() - start).toBeLessThan(3000); // (each took from ten seconds to minutes)
  }
});
