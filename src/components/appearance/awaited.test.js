import { expect, it } from 'vitest';
import { awaitFont, forgetFonts } from './awaited';

it('wants only the font that was tapped last, in each list', () => {
  const first = awaitFont('font', 'inter');
  const other = awaitFont('noteFont', 'literata');
  const again = awaitFont('font', 'inter');
  expect([first(), other(), again(), again()]).toEqual([false, true, true, false]);
});
it('wants none any more after Reset', () => {
  const wanted = [awaitFont('font', 'inter'), awaitFont('noteFont', 'literata')];
  forgetFonts();
  expect(wanted.map((still) => still())).toEqual([false, false]);
});
