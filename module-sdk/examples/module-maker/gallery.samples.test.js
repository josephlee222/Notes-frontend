import { expect, it } from 'vitest';
import { itemToShare } from '../../../src/modules/custom/gallery.js';
import { galleryItems } from '../../preview/gallery.js';
import samples from './gallery.samples.js';
import { tidy } from './model/project.js';

it('has things in the made-up gallery that could be shared as they are, and opened', async () => {
  const items = galleryItems(await samples());
  expect(items.length).toBeGreaterThanOrEqual(30);
  expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
  for (const item of items) {
    const { id: _id, ...said } = item;
    expect(itemToShare(said), item.title).toMatchObject({ title: item.title, description: item.description, content: item.content });
    expect(item.card.icon, item.title).toMatch(/^M/);
    const project = JSON.parse(item.content.json);
    expect(tidy(project), item.title).toEqual(project);
    expect(Object.values(project.screens)[0].parts.length, item.title).toBeGreaterThan(0);
  }
});
