import { beforeEach, expect, it, vi } from 'vitest';
import { galleryItems } from './gallery.js';
import { madeUpServer } from './made-up.js';

const SAMPLES = [
  { kind: 'deck', title: 'Kanji', description: 'Ten a day', title_localized: { ja: '漢字' }, content: { cards: [1, 2] }, takes: 3 },
  { kind: 'deck', title: 'Birds', content: { cards: [] }, takes: 9 },
  { kind: 'plan', title: 'Exam', content: { days: 5 }, mine: true, takes: 9 },
  { kind: 'deck', title: 'Hidden', content: {}, mine: true, hidden: true },
];
let server;
let keep;
beforeEach(() => {
  keep = vi.fn();
  server = madeUpServer({ gallery: galleryItems(SAMPLES), keep });
});
const titles = (query) => server.answer('gallery.list', query).items.map((item) => item.title);
const code = (fn) => {
  try {
    return fn();
  } catch (e) {
    return e.code;
  }
};

it('finds what is shared', () => {
  expect([titles({}), titles({ sort: 'new' }), titles({ kind: 'deck' })]).toEqual([['Birds', 'Exam', 'Kanji'], ['Kanji', 'Birds', 'Exam'], ['Birds', 'Kanji']]);
  expect([titles({ query: 'ｔｅｎ DAY' }), titles({ query: '漢字' }), titles({ query: 'ten birds' }), titles({ mine: true })]).toEqual([['Kanji'], ['Kanji'], [], ['Exam', 'Hidden']]);
  expect(server.answer('gallery.list', { limit: 1, offset: 1 })).toMatchObject({ total: 3, items: [{ title: 'Exam', mine: true, author: 'You', languages: ['en'] }] });
  expect(server.answer('gallery.list', {}).items[0]).not.toHaveProperty('content');
  for (const wrong of [{ limit: 61 }, { sort: 'best' }, { query: 5 }, { mine: 'yes' }]) expect(code(() => server.answer('gallery.list', wrong))).toBe('http_400');
});
it('gives one with its content, and counts who takes it', () => {
  const [{ id }] = server.answer('gallery.list', { query: 'kanji' }).items;
  expect(server.answer('gallery.get', { id }).item.content).toEqual({ cards: [1, 2] });
  expect(server.answer('gallery.take', { id })).toEqual({ takes: 4 });
  const [mine] = server.answer('gallery.list', { query: 'exam' }).items;
  expect(server.answer('gallery.take', { id: mine.id })).toEqual({ takes: 9 });
  expect(['gallery.get', 'gallery.take', 'gallery.remove'].map((method) => code(() => server.answer(method, { id: 'nobody' })))).toEqual(['gone', 'gone', 'gone']);
});
it('takes in what the person shares, again in the same place, and lets go of it', () => {
  const item = { kind: 'deck', title: 'Trees', description: '', languages: ['en'], card: {}, content: { cards: [1] } };
  const first = server.share(item, { version: '1.4.0' });
  expect(server.answer('gallery.get', first).item).toMatchObject({ title: 'Trees', takes: 0, made_with: '1.4.0', mine: true });
  expect(server.share({ ...item, id: first.id, title: 'Old trees' })).toEqual({ id: first.id, revision: 2 });
  expect(titles({ query: 'trees' })).toEqual(['Old trees']);
  const other = server.answer('gallery.list', { query: 'birds' }).items[0].id;
  expect([code(() => server.share({ ...item, id: other })), code(() => server.answer('gallery.remove', { id: other })), code(() => server.share({ ...item, content: 'x'.repeat(301 * 1024) })), code(() => server.share({ ...item, id: 'nobody' }))]).toEqual(['not_yours', 'not_yours', 'too_big', 'gone']);
  expect(server.report({ id: other })).toEqual({ reported: true });
  expect(server.answer('gallery.remove', { id: first.id })).toEqual({ removed: true });
  expect(titles({ query: 'trees' })).toEqual([]);
  expect(keep).toHaveBeenCalledTimes(3);
});
it('has what goes by the same key once', () => {
  const item = { key: 'deck-1', kind: 'deck', title: 'Trees', description: '', languages: ['en'], card: {}, content: 1 };
  const { id } = server.share(item);
  expect(server.share({ ...item, title: 'Old trees' })).toEqual({ id, revision: 2 });
  expect(server.share({ ...item, key: 'deck-2' }).id).not.toBe(id);
  expect(titles({ query: 'trees' })).toHaveLength(2);
  expect(server.answer('gallery.get', { id }).item).not.toHaveProperty('key');
});
it('is empty where nobody shared anything, and after starting afresh', () => {
  expect(madeUpServer().answer('gallery.list', {})).toEqual({ items: [], total: 0 });
  server.startAfresh();
  expect(server.answer('gallery.list', {}).total).toBe(0);
});
