import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import InlineMarkdown from './InlineMarkdown';

const html = (text, props) => renderToStaticMarkup(createElement(InlineMarkdown, props, text));

it('shows the formatting of one line', () => {
  expect(html('**milk** and ~~eggs~~')).toBe('<strong>milk</strong> and <del>eggs</del>');
  expect(html('see https://example.com now')).toContain('<a href="https://example.com" target="_blank"');
});

it('never takes the start of a task for a list, a heading or a rule', () => {
  for (const text of ['5. May', '- 5 degrees', '# 12', '&gt; 3 kg', '---', '+ bag', '[^1]: x', '    four spaces *x'])
    expect(html(text.replace('&gt;', '>')).trim()).toBe(text.trim());
  expect(html('1) buy **milk**')).toBe('1) buy <strong>milk</strong>');
});

it('opens note links only where the page says how', () => {
  expect(html('see [[Trip to Rome|the trip]]')).toBe('see the trip');
  expect(html('see [[Trip to Rome|the trip]]', { onNote: () => {} })).toMatch(/^see <a href="#" title="Open &quot;Trip to Rome&quot;".*>the trip<\/a>$/);
  expect(html('[x](wiki:%E0) [y](javascript:alert)', { onNote: () => {} })).toContain('>x</a> <a href="" target');
});

it('phone numbers can be called', () => {
  for (const props of [undefined, { onNote: () => {} }]) expect(html('[desk](tel:+81-75-1)', props)).toContain('<a href="tel:+81-75-1"');
});
