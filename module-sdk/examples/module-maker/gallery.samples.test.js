import { expect, it } from 'vitest';
import { itemToShare } from '../../../src/modules/custom/gallery.js';
import { galleryItems } from '../../preview/gallery.js';
import samples from './gallery.samples.js';
import { codeProblems, problemsOf } from './model/problems.js';
import { partsOf, tidy } from './model/project.js';
import { unpack } from './state/packed.js';

it('has things in the made-up gallery that could be shared as they are, and opened', async () => {
  const items = galleryItems(await samples());
  expect(items.length).toBeGreaterThanOrEqual(30);
  expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
  for (const item of items) {
    const { id: _id, ...said } = item;
    expect(itemToShare(said), item.title).toMatchObject({ title: item.title, description: item.description, content: item.content });
    expect(item.card.icon, item.title).toMatch(/^M/);
    const project = await unpack(item.content);
    expect(tidy(project), item.title).toEqual(project);
    expect(Object.values(project.screens)[0].parts.length, item.title).toBeGreaterThan(0);
    expect([...problemsOf(project), ...(await codeProblems(project))].filter(({ level }) => level !== 'hint').map(({ where, text }) => `${where}: ${text}`), item.title).toEqual([]);
  }
});
it('has some of all that there is', async () => {
  const items = galleryItems(await samples());
  const types = new Set((await Promise.all(items.map(({ content }) => unpack(content)))).flatMap((project) => partsOf(project).map(({ type }) => type)));
  for (const type of ['chart', 'calendar', 'timer', 'slider', 'rating', 'photo', 'tabs', 'board']) expect([...types], type).toContain(type);
  expect(items.filter(({ kind }) => kind === 'module').length).toBeGreaterThan(24); // (more than come at once)
  for (const has of [({ mine }) => mine, ({ hidden }) => hidden, ({ content }) => content.z, ({ content }) => content.json, ({ title_localized }) => title_localized, ({ languages }) => languages[0] !== 'en']) expect(items.some(has), String(has)).toBe(true);
});
