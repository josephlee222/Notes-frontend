import { describe, expect, it } from 'vitest';
import { cardParts, searchText } from './components/noteCardParts';
import { fold } from './fold';
import { plainNote } from './markdown/plain';
import { oneLine, previewLines } from './preview';

const lines = (md, max) => previewLines(md, max).map((l) => (l.type === 'gap' ? '' : l.text));

describe('previewLines', () => {
  it('takes the due date off a task', () => {
    const [milk, eggs, call, plain] = previewLines('- [ ] Buy **milk** 📅 2026-12-26\n- [x] Eggs due:2026-12-01 at Tom\\*s\n1. [ ] 📅 2026-12-24\n- not a task 📅 2026-12-26');
    expect(milk).toMatchObject({ type: 'task', checked: false, text: 'Buy milk', due: '2026-12-26', offset: 0 });
    expect(eggs).toMatchObject({ checked: true, text: 'Eggs at Tom*s', due: '2026-12-01', offset: 33 });
    expect(call).toMatchObject({ type: 'task', text: '', due: '2026-12-24' });
    expect(plain).toMatchObject({ type: 'bullet', text: 'not a task 📅 2026-12-26' });
    expect(previewLines('- [ ] no date')[0].due).toBe(null);
  });

  it('reads quotes, dividers and maths like the page', () => {
    expect(previewLines('# Plan\n---\n> ## Day 1\n> - [ ] Pack\n> - Eat\n* * *\nEnd')).toMatchObject([
      { type: 'heading', text: 'Plan' },
      { type: 'gap' },
      { type: 'heading', text: 'Day 1' },
      { type: 'task', text: 'Pack', offset: 22 },
      { type: 'bullet', text: 'Eat' },
      { type: 'gap' },
      { type: 'text', text: 'End' },
    ]);
    expect(lines('So\n$$\na_1 * b_1\n$$\nand *on*')).toEqual(['So', 'a_1 * b_1', 'and on']);
  });

  it('shows what people read, not how the editor wrote it', () => {
    expect(lines('Lunch was \\$5 and dinner \\$12\n3\\*4\\*5 file\\_name\\_\n<https://example.com/plan>\n**重要：**&#x5FC5;ず読む\nabc\\\nhello&#x20;')).toEqual([
      'Lunch was $5 and dinner $12', '3*4*5 file_name_', 'https://example.com/plan', '重要：必ず読む', 'abc', 'hello',
    ]);
  });
});

describe('search', () => {
  const note = { title: 'T', tags: ['Food'], content: 'size 3\\*4 costs \\$5\n**重要：**必ず [our hotel](https://e.com/a_b)\n- [ ] pay 📅 2026-12-26' };
  it('looks through what people read and what links lead to', () => {
    for (const term of ['3*4', '$5', '重要：必ず', 'e.com/a_b', '3\\*4', 'food', '2026-12-26']) expect(searchText(note), term).toContain(fold(term));
    expect(searchText({ ...note, locked: true })).not.toContain('5');
  });

  it('starts the card at the line with the date searched for', () => {
    const content = `${Array.from({ length: 12 }, (_, i) => `- [ ] item ${i}`).join('\n')}\n- [ ] pay 📅 2027-01-31`;
    expect(cardParts({ content }, '2027-01-31', false).lines.at(-1)).toMatchObject({ text: 'pay', due: '2027-01-31' });
  });
});

describe('plainNote', () => {
  it('keeps the shape of a note that is sent to another app', () => {
    const md = '# Trip\n\n> See [our hotel](https://e.com/h "t") and [https://e.com](https://e.com)\n- [ ] 3\\*4\n1. **one**\n```js\na_b_ \\*\n```\n* it';
    expect(plainNote(md, { links: true })).toBe('Trip\n\nSee our hotel (https://e.com/h) and https://e.com\n- [ ] 3*4\n1. one\n\na_b_ \\*\n\n* it');
    expect(plainNote('[our hotel](https://e.com)')).toBe('our hotel');
    expect(plainNote(undefined)).toBe('');
  });
});

it('says how a note begins, on one line', () => {
  expect(oneLine('# Trip\n\n**Agenda:** 3\\*4\n- [ ] pay 📅 2026-12-31\n- [x]\n\n```\nx\n```\n> 必ず')).toBe('Trip · Agenda: 3*4 · pay · 必ず');
  expect(oneLine(undefined)).toBe('');
  expect(oneLine('---\ntitle: x\ntags: [a, b]\n---\n# Trip')).toBe('Trip');
  expect(previewLines('---\ntitle: x\n---\n- [ ] a')[0]).toMatchObject({ text: 'a', offset: 17 });
});

it('is quick on odd text', () => {
  const n = 100_000;
  const odd = ['[', '![', '[[', '*', '_', '~', '`', '$', '<', '<!--', '\\', '&#', '"', '(', ' ', '> ', '[a](', '*a ', '**a', '_a', '$a', '`a ``b ', '<a ', '[a', '![a', '- ', '$ - ', '\\[', '「**', '[[a|', 'https://', '~~a', '***a_'];
  const start = performance.now();
  for (const o of odd)
    for (const text of [o.repeat(n / o.length), `- [ ] a${o.repeat(n / o.length)}b`, `[a](${o.repeat(n / o.length)}`]) {
      previewLines(text);
      plainNote(text);
    }
  expect(performance.now() - start).toBeLessThan(20000); // (1 to 2 s here; a pattern that looks back takes minutes)
}, 60000);
