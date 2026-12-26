import { describe, expect, it } from 'vitest';
import { MarkdownBridge } from '../editor/markdown/bridge';
import cases from './clean.cases.json';

// What the editor wrote until December 2026, with codes such as &#x20;, and what the server's clean-up of stored notes
// makes of it (Notes-backend app/services/clean_text.py, whose tests hold the same file). Both must be the same note here:
// the same words with the same formatting, apart from spaces at the edge of a line and what nobody sees (an empty
// paragraph, a line break at the end). A block that stays Markdown on the screen has to keep its words.
const EDGE = /^[ \t]+$/;

function textOf(block) {
  const out = []; // [text, marks], ' ' for a space and '\n' for a line break
  block.forEach((node) => {
    const marks = node.marks.map((m) => m.type.name + (m.attrs.href || '')).sort().join();
    const code = marks.includes('code');
    const words = !node.isText ? [node.type.name === 'hardBreak' ? '\n' : JSON.stringify(node.attrs)] : code ? [node.text] : node.text.match(/[ \t]+|[\u00a0\u3000]|[^ \t\u00a0\u3000]+/g);
    for (const word of words) {
      const last = out.at(-1);
      if (EDGE.test(word) && !code) {
        if (last && last !== ' ' && last !== '\n') out.push(' ');
      } else if (word === '\n') out.splice(last === ' ' ? -1 : out.length, 1, '\n');
      else if (/^\s$/.test(word)) out.push(word);
      else if (Array.isArray(last) && last[1] === marks) last[0] += word;
      else out.push([word, marks]);
    }
  });
  const unseen = (x, before) => x === ' ' || x === '\n' || (x?.[0] === '\\' && (!before || before === '\n'));
  while (out.length && unseen(out.at(-1), out.at(-2))) out.pop();
  return out;
}

function read(md) {
  const out = [];
  const walk = (node) => {
    if (node.isTextblock && node.type.name !== 'codeBlock') {
      const text = textOf(node);
      if (text.length || node.type.name !== 'paragraph') out.push([node.type.name, node.attrs.level, text]);
    } else if (node.childCount && !node.isTextblock) {
      out.push([node.type.name, node.attrs.checked]);
      node.forEach(walk);
      out.push('end');
    } else if (node.type.name === 'rawBlock') {
      const words = node.attrs.src.replace(/(?<!\\)&#x([\dA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)));
      out.push(['rawBlock', words.replace(/[\s*_\\]+/g, '')]);
    } else out.push([node.type.name, node.attrs, node.textContent]);
  };
  new MarkdownBridge().load(md).forEach(walk);
  return out;
}

describe('the clean-up of stored notes', () => {
  it('leaves every note as it reads', () => {
    expect(cases.length).toBeGreaterThan(200);
    for (const [before, after] of cases) expect(read(after), before).toEqual(read(before));
  }, 30000);

  it('takes nearly all codes out', () => {
    const codes = (i) => cases.reduce((n, c) => n + (c[i].match(/(?<!\\)&#x[\dA-F]+;/g) || []).length, 0);
    expect(codes(1)).toBeLessThan(codes(0) / 20);
  });
});
