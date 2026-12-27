import { describe, expect, test } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import { Transform } from '@tiptap/pm/transform';
import { MarkdownBridge } from '../editor/markdown/bridge';
import { mdast } from '../editor/markdown/parse';
import { frontMatter } from './frontMatter';
import { GFM } from './gfm';

const FRONT = '---\ntitle: Trip to Kyoto\ntags: [travel, food]\naliases:\n  - Kyoto\ndate: 2026-12-26\n---';

test('settings at the top of a note are a block of their own', () => {
  const md = `${FRONT}\n\n# Plan\n\nText`;
  expect(frontMatter(md)).toBe(FRONT);
  const [first, second] = mdast(md).children;
  expect(first).toMatchObject({ type: 'yaml', value: FRONT, position: { start: { offset: 0 }, end: { line: 7, column: 4, offset: FRONT.length } } });
  expect(second).toMatchObject({ type: 'heading', position: { start: { line: 9, column: 1, offset: FRONT.length + 2 } } });
});

test('the editor shows them as raw text and never rewrites them', () => {
  const b = new MarkdownBridge();
  const doc = b.load(`${FRONT}\nText`);
  expect(doc.toString()).toBe('doc(rawBlock, paragraph("Text"))');
  expect(doc.firstChild.attrs.src).toBe(FRONT);
  expect(b.toMarkdown(new Transform(doc).insert(doc.content.size - 1, b.schema.text('!')).doc)).toBe(`${FRONT}\nText!`);
});

test('is quick when the end is missing, also with lines that could be read in two ways', () => {
  for (const line of [']b: c', '}b: c', 'a: b', '- a: b', '#a: b', ' a: b']) {
    const md = `---\na: b\n${`${line}\n`.repeat(200)}`;
    expect(frontMatter(md)).toBe('');
    expect(frontMatter(`${md}---\ntext`)).toBe(`${md}---`);
  }
});

describe('text between two rules is no front matter', () => {
  test.each(['---\nJust a sentence.\n---', '---\n\ntitle: x\n\n---', '---\n# Heading\n---', '---\ntitle: x', 'Text\n---\ntitle: x\n---', '---\n- a\n- b\n---', '---'])('%j', (md) => {
    expect(frontMatter(md)).toBe('');
  });
});

test('pages leave them out', () => {
  const html = renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: GFM }, `${FRONT}\n\n# Plan`));
  expect(html).toBe('<h1>Plan</h1>');
});
