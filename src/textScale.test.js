import { beforeEach, describe, expect, it, vi } from 'vitest';

// The page as the browser has it: `own` is the text size set in the browser, in px, and `inline` what the app put on <html>.
function page(own, inline = '') {
  const style = { fontSize: inline, getPropertyValue: () => '' };
  vi.stubGlobal('document', { documentElement: { style }, addEventListener() {} });
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: `${(own * (parseFloat(inline) || 100)) / 100}px` }));
}
let text;
beforeEach(async () => {
  vi.resetModules();
  page(16);
  text = await import('./textScale');
});

describe('textScale', () => {
  it('goes by what is chosen, not by what is on the page already', () => {
    page(16, '125%');
    expect(text.textScale({ textSize: 125 })).toBe(1.25);
    expect(text.textScale({ textSize: 90 })).toBe(0.9);
  });
  it('comes on top of the size that is set in the browser', () => {
    page(20, '150%');
    expect(text.textScale({ textSize: 100 })).toBe(1.25);
    expect(text.textScale({ textSize: 150 })).toBe(1.875);
  });
});

it('puts fewer cards side by side with large text, and never none', () => {
  const at = (textSize, font = 'roboto') => [2, 4, 5].map((columns) => text.columnsForText(columns, { textSize, font, noteFont: 'app' }));
  expect(at(100)).toEqual([2, 4, 5]);
  expect(at(90)).toEqual([2, 4, 6]);
  expect(at(150)).toEqual([1, 3, 3]);
  expect(text.columnsForText(1, { textSize: 200 })).toBe(1);
  expect(at(100, 'opendyslexic')).toEqual([1, 3, 4]); // (its letters are as wide as those of much larger text)
  expect(at(100, 'jetbrains')).toEqual([2, 4, 5]);
});

it('knows when cards have other heights', () => {
  const look = { textSize: 100, font: 'inter', noteFont: 'app' };
  const was = text.cardText(look);
  expect(text.cardText({ ...look, accent: 'blue' })).toBe(was);
  expect(text.cardText({ ...look, font: 'literata' })).not.toBe(was);
  expect(text.cardText({ ...look, textSize: 110 })).not.toBe(was);
  expect(text.cardText({ ...look, font: 'roboto', noteFont: 'inter' })).toBe(was); // the cards are in the same font
});
