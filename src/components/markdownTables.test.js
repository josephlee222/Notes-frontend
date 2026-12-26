import { describe, expect, it, test } from 'vitest';
import { findTableAt, insertTable, replaceTable, toMarkdown } from './markdownTables';
import { MarkdownBridge } from '../editor/markdown/bridge';

describe('findTableAt', () => {
  test.each([
    ['| - | - |', [null, null]],
    ['|---|---|', [null, null]],
    ['| :- | -: |', ['left', 'right']],
    [':-: | -', ['center', null]],
  ])('%s is a separator', (sep, align) => {
    const md = `text\n\n| a | b |\n${sep}\n| 1 | 2 |\n\nmore`;
    const t = findTableAt(md, md.indexOf('1'));
    expect(t).toEqual({ start: 6, end: md.indexOf('\n\nmore'), source: md.slice(6, md.indexOf('\n\nmore')), rows: [['a', 'b'], ['1', '2']], align });
  });

  it('knows the tables the editor writes', () => {
    const b = new MarkdownBridge();
    const md = b.serializeBlock(b.fragment('| h | i |\n|:-----|------:|\n| x | long text |')[0]);
    expect(findTableAt(md, 0)).toMatchObject({ rows: [['h', 'i'], ['x', 'long text']], align: ['left', 'right'] });
  });

  it('is null away from a table', () => {
    const md = 'a | b\n\n| a |\n| - |\n\nend';
    expect(findTableAt(md, 0)).toBe(null);
    expect(findTableAt(md, md.length)).toBe(null);
  });

  it('reads escaped pipes and <br>, and gives short rows all their cells', () => {
    expect(findTableAt('| a | b |\n|-|-|\n| x\\|y<br>z |', 0).rows).toEqual([['a', 'b'], ['x|y\nz', '']]);
  });
});

describe('toMarkdown', () => {
  it('keeps the alignment, pipes and lines', () => {
    const md = toMarkdown([['a', 'b', 'c', 'd'], ['x|y', '1\n2', '', 'long cell']], ['left', 'center', 'right', null]);
    expect(md).toBe('| a    | b      | c   | d         |\n| :--- | :----: | --: | --------- |\n| x\\|y | 1<br>2 |     | long cell |');
    expect(findTableAt(md, 0)).toMatchObject({ rows: [['a', 'b', 'c', 'd'], ['x|y', '1\n2', '', 'long cell']], align: ['left', 'center', 'right', null] });
  });
});

describe('putting it back in the text', () => {
  const md = 'one\n\n| a |\n| - |\n| 1 |\n\ntwo';
  const table = findTableAt(md, 6);
  it('over the table it came from, also when the text around it changed meanwhile', () => {
    expect(replaceTable(md, table, '| z |\n| - |')).toEqual({ content: 'one\n\n| z |\n| - |\n\ntwo', at: 5 });
    expect(replaceTable(`typed ${md}`, table, 'X').content).toBe('typed one\n\nX\n\ntwo');
  });
  it('without one, leaving no hole', () => {
    expect(replaceTable(md, table, '').content).toBe('one\n\ntwo');
    expect(replaceTable('gone', table, '').content).toBe('gone');
  });
  it('a new one gets blank lines round it', () => {
    expect(insertTable('one\ntwo', 3, 'T')).toEqual({ content: 'one\n\nT\n\ntwo', at: 5 });
    expect(insertTable('', 0, 'T')).toEqual({ content: 'T\n', at: 0 });
  });
});
