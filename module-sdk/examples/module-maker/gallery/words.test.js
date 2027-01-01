import { afterAll, expect, it } from 'vitest';
import { speak } from 'notes-kit';
import { aboutText, cardOf, titleOf, wordsOf } from './words.js';

globalThis.document ??= { documentElement: {} }; // (the language of the page is set there)
afterAll(() => speak('en'));
const item = { title: 'Water', title_localized: { ja: '水' }, description: 'Counts', description_localized: {}, languages: ['en', 'ja'], author: 'Mei', takes: 2 };

it('says it in the language of the person, or in the one that it has', async () => {
  expect([titleOf(item), aboutText(item), aboutText({ ...item, takes: 0 }), aboutText({ ...item, mine: true, takes: 1 })]).toEqual(['Water', 'by Mei · used 2 times', 'by Mei', 'by you · used once']);
  await speak('ja', { ja: {} });
  expect([wordsOf(item, 'title'), wordsOf(item, 'description')]).toEqual([{ text: '水', lang: 'ja' }, { text: 'Counts', lang: 'en' }]);
});
it('draws a card out of whatever came', () => {
  expect(cardOf({ kind: 'module', card: { icon: 'M1', color: '#1A73e8', tags: ['page', 5] } })).toEqual({ icon: 'M1', color: '#1A73e8', tags: ['page'] });
  expect(cardOf({ kind: 'part', card: { icon: 'M1', color: '#1a73e8', tags: 'text' } })).toEqual({ icon: 'M1', color: null, tags: [] });
  for (const card of [null, {}, { icon: {}, color: 'red;background:url(x)', tags: {} }]) expect(cardOf({ kind: 'module', card })).toEqual({ icon: '', color: null, tags: [] });
});
