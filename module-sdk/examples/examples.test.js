// What the examples' module.json says in the app's other languages: the text a new block starts with has to work like the
// English one, and a module is called the same in the app's menus and on its own pages.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEXTS as FLASHCARDS } from './flashcards/texts.js';
import { parse as cards } from './flashcards/cards.js';
import { parse as lanes } from './kanban/lanes.js';
import kanbanJa from './kanban/texts-ja.js';
import kanbanHans from './kanban/texts-zh-Hans.js';
import kanbanHant from './kanban/texts-zh-Hant.js';
import { TEXTS as GARDEN } from './mood-garden/texts.js';
import { texts as BOOKS } from './reading-list/texts.js';
import { TEXTS as STICKERS } from './sticker-board/texts.js';
import { chartOf } from './tables/chartdata.js';
import { compute, parse } from './tables/sheet.js';
import { readLines } from './tables/sums.js';
import tablesJa from './tables/texts-ja.js';
import tablesHans from './tables/texts-zh-Hans.js';
import tablesHant from './tables/texts-zh-Hant.js';

const LANGUAGES = ['ja', 'zh-Hans', 'zh-Hant'];
const manifest = (id) => JSON.parse(readFileSync(new URL(`./${id}/module.json`, import.meta.url), 'utf8'));
const block = (id, language) => manifest(id).slots.find((s) => s.language === language);
/** The block's starting text in English and in each of the other languages. */
const starts = (id, language) => {
  const { template, template_localized: others } = block(id, language);
  expect(Object.keys(others)).toEqual(LANGUAGES);
  return [template, ...Object.values(others)];
};
const same = (list) => list.slice(1).forEach((one) => expect(one).toEqual(list[0]));

describe('a new block', () => {
  it('has cards of the same kinds', () => {
    same(starts('flashcards', 'flashcards').map((text) => [cards(text).cards.map(({ both }) => both), cards(text).odd]));
  });
  it('has the columns of a new board, with cards in the first', () => {
    const boards = starts('kanban', 'kanban').map((text) => lanes(text));
    same(boards.map((b) => b.map((lane) => lane.cards.length)));
    [kanbanJa, kanbanHans, kanbanHant].forEach((t, i) => expect(boards[i + 1].map((lane) => lane.name)).toEqual(['To do', 'Doing', 'Done'].map((name) => t[name])));
  });
  it('has a table that works everything out', () => {
    const results = starts('tables', 'table').map((text) => {
      const { rows, foot } = compute(parse(text));
      const all = [...rows, ...foot].map((cells) => cells.map(({ text: shown, error }) => (error ? '?' : shown.replace(/,/g, ''))));
      const [a, b] = all.map(([, price, count]) => price * count);
      expect(all.map((cells) => +cells[3])).toEqual([a, b, a + b].map((n) => expect.closeTo(n)));
      return all.map((cells) => cells.map((shown) => !!+shown));
    });
    same(results);
  });
  it('has a chart with two lines of three months', () => {
    same(
      starts('tables', 'chart').map((text) => {
        const chart = chartOf(compute(parse(text)));
        return [chart.type, chart.points.length, chart.series.map((s) => s.values.filter(Boolean).length), chart.notes];
      }),
    );
  });
  it('has sums without a mistake', () => {
    same(starts('tables', 'calc').map((text) => readLines(text).map(({ kind, error }) => [kind, !!error])));
  });
});

describe('the name', () => {
  it('is the one on the module\'s own pages', () => {
    for (const [id, name, texts] of [['flashcards', 'Flashcards', FLASHCARDS], ['mood-garden', 'Mood garden', GARDEN], ['reading-list', 'Reading list', BOOKS], ['sticker-board', 'Sticker board', STICKERS]]) {
      expect(manifest(id).name_localized).toEqual(Object.fromEntries(LANGUAGES.map((l) => [l, texts[l][name]])));
    }
  });
  it('of a block is the one that the pages send people to the Insert menu for', () => {
    const texts = [tablesJa, tablesHans, tablesHant];
    for (const { title, title_localized: others } of manifest('tables').slots.filter((s) => s.type === 'codeblock')) expect(Object.values(others)).toEqual(texts.map((t) => t[title]));
  });
  it('is the one in what the pages say about the module', () => {
    const examples = readdirSync(new URL('.', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    for (const id of examples) {
      const { name } = manifest(id);
      for (const file of readdirSync(new URL(`./${id}/`, import.meta.url)).filter((f) => /^texts(-.+)?\.js$/.test(f))) {
        const text = readFileSync(new URL(`./${id}/${file}`, import.meta.url), 'utf8');
        // (A translation is what stands in the quotes after the colon.)
        const left = [...text.matchAll(/:\s*'((?:[^'\\]|\\.)*)',?$/gm)].map((m) => m[1]).filter((t) => t.includes(name));
        expect(left, `${id}/${file}`).toEqual([]);
      }
    }
  });
});
