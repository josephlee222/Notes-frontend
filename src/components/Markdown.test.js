import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('../lock', () => ({}));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: null }) }));
const { default: Markdown } = await import('./Markdown');

const html = (text, props) => renderToStaticMarkup(createElement(Markdown, props, text));

it('opens note links only where the page says how', () => {
  const text = 'see [[Trip to Rome]] and [a page](https://example.com)';
  expect(html(text, { onWikiLink: () => {} })).toMatch(/<a href="#" class="wiki-link" title="Open &quot;Trip to Rome&quot;"[^>]*>Trip to Rome<\/a>/);
  const plain = html(text);
  expect(plain).toContain('see <span>Trip to Rome</span> and <a href="https://example.com"');
  expect(plain).not.toContain('wiki-link"');
});
