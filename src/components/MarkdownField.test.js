import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CursorLayer } from './MarkdownField';

/** The text that places someone else's caret, with | for the caret. */
const layer = (value, head, anchor = head) =>
  renderToStaticMarkup(createElement(CursorLayer, { value, cursor: { head, anchor, color: '#123456', display_name: 'Ben' } }))
    .replace(/<style.*?<\/style>/gs, '')
    .replace(/<span class="live-caret".*?<\/span><\/span>/s, '|')
    .replace(/<[^>]*>/g, '');

it('has the rest of the word the caret is in, so that both wrap at the same place', () => {
  expect(layer('and even further than that', 14)).toBe('and even furth|er');
  expect(layer('and even further than that', 9, 14)).toBe('and even |further');
  expect(layer('and even further than that', 14, 9)).toBe('and even furth|er');
  expect(layer('the end', 7)).toBe('the end|');
});
