import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';

vi.mock('../../../kit/kit.css?inline', () => ({ default: readFileSync(new URL('../../../kit/kit.css', import.meta.url), 'utf8') }));
vi.mock('../made/made.css?inline', () => ({ default: readFileSync(new URL('../made/made.css', import.meta.url), 'utf8') }));
const { styles, varsOf } = await import('./looks.js');

test('the styles are for what is in the shadow root', () => {
  const css = styles().replace(/\/\*[\s\S]*?\*\//g, '');
  expect(css).not.toMatch(/:root/);
  expect(css).not.toMatch(/(^|[\s,}])(body|main|html)(\[|\s*[,{])/);
  expect(css).toContain(".body[data-slot='codeblock'] .main");
  expect(css).toContain('.dialog-body');
});
test('the colours, light and dark', () => {
  expect(varsOf(null, 'light')['--notes-accent']).toBe('#ffb300');
  expect(varsOf(null, 'dark')['--notes-background']).toBe('#1c1c1c');
  expect(varsOf(null, 'dark')['--notes-on-primary-container']).toBe('#FFE082');
});
test('a day in a row has room for its year', () => {
  // (Chrome needs the most for one, 171px; what is beside it goes to the next line before that.)
  const [, least] = /\.row > \.field\.date \{[^}]*min-width: min\((\d+)rem, 100%\)/.exec(styles());
  expect(least * 16).toBeGreaterThan(171);
});
