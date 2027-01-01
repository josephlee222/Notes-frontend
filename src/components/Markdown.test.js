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

it('opens mail and phone addresses, never code', () => {
  expect(html('[desk](tel:+81-75-1) [ana](mailto:ana@example.com)')).toMatch(/href="tel:\+81-75-1".*href="mailto:ana@example.com"/);
  expect(html('[x](javascript:alert) [y](data:text/html,x)')).not.toMatch(/javascript|data:text/);
});

it('fetches no picture where it may not, however it is written', () => {
  const drawn = html('![lake](https://example.com/lake.jpg) ![a\nb][r] ![talk](https://example.com/talk.mp3)\n\n[r]: https://example.com/b.png', { pictures: false });
  expect(drawn).not.toMatch(/example\.com|<img|<audio/);
  expect(drawn).toMatch(/lake.*a\s*b.*talk/s);
});

it('makes a link of a picture only when it has an address', () => {
  expect(html('![lake](https://example.com/lake.jpg)', { linkImages: true })).toContain('class="image-full"');
  expect(html('![x](data:image/png;base64,AAAA) ![y]()', { linkImages: true })).not.toContain('class="image-full"');
});
