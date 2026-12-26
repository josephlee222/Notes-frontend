import { describe, expect, it } from 'vitest';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import cases from './plain.cases.json';
import { GFM } from './gfm';
import { inlinePlain } from './plain';
import remarkMath from './remarkMath';

describe('inlinePlain', () => {
  // The server runs the same ones (Notes-backend tests/plain_cases.json).
  it.each(cases)('%s', (line, text) => expect(inlinePlain(line)).toBe(text));

  // Random lines, against what the app's own Markdown reader makes of them.
  it('reads a line as the page does', () => {
    const reader = unified().use(remarkParse).use(GFM).use(remarkMath);
    const text = (n) => (n.children ? n.children.map(text).join('') : n.type === 'break' ? ' ' : ['image', 'html'].includes(n.type) ? '' : (n.value ?? ''));
    let seed = 5;
    const pick = (list) => list[(seed = (seed * 16807) % 2147483647) % list.length];
    const parts = ['a', 'word', '必ず', 'か', '、', '「明日」', '。', ' ', ' ', ' ', '.', ':', ',', '(', ')', '🔥', '*', '**', '***', '_', '__', '~~', '~', '`', '$', ' $x$ ', '5', '\\*', '\\_', '\\\\', '&#x20;', '&#x5FC5;', '&amp;', '<b>', '</b>', '[x](https://e.com)', '![p](https://e.com/p.png)', '<https://e.com/a_b>', '`a*b`', 'é', '-'];
    let read = 0;
    const wrong = [];
    for (let i = 0; i < 3000; i++) {
      const line = `x ${Array.from({ length: 2 + (i % 8) }, () => pick(parts)).join('')} x`;
      const page = text(reader.parse(line)).replace(/\s+/g, ' ').trim();
      if (/([*_~])\1/.test(page)) continue; // bold with one end: it goes on in another line, and the plain text leaves it out
      read++;
      if (inlinePlain(line) !== page) wrong.push([line, page, inlinePlain(line)]);
    }
    expect(read).toBeGreaterThan(1500);
    expect(wrong.length, JSON.stringify(wrong, null, 1)).toBeLessThan(4); // (~ and * that cross each other)
  }, 30000);
});
