import { expect, it, vi } from 'vitest';
import { familiesOf } from '../../../../src/fonts/list.js';
import { lookOf } from '../../../../src/look.js';
import { themeTokens } from '../../../../src/modules/custom/bridge.js';
import { tokensIn } from './look.js';

vi.mock('../../../../src/session', () => ({ onSignOut: () => {} }));
vi.mock('notes-sdk', () => ({ onTheme: () => () => {}, theme: () => ({ mode: 'light' }) }));

const CHOSEN = [{}, { accent: 'blue', tinted: true, size: 125 }, { accent: '#d6337c', black: true, font: familiesOf('handwriting', 'en') }];
const app = (mode, chosen) => themeTokens(lookOf({ mode, ...chosen }), false);
it.each(CHOSEN)('the other of light and dark is what the app would tell then (%o)', (chosen) => {
  for (const [now, other] of [['light', 'dark'], ['dark', 'light']]) {
    const told = app(now, chosen);
    expect(tokensIn(told, other, 'en')).toEqual(app(other, chosen));
    expect(tokensIn(told, now, 'en')).toEqual(told);
  }
});
it('has the fonts of the language that is shown after the one that was chosen', () => {
  const told = app('light', { font: familiesOf('literata', 'en') });
  expect(tokensIn(told, 'light', 'ja').font).toBe(familiesOf('literata', 'ja'));
  expect(tokensIn(told, 'dark', 'ja')).toMatchObject({ font: familiesOf('literata', 'ja'), fontId: 'literata' });
  expect(tokensIn({ ...told, font: 'Mine, serif' }, 'dark', 'ja').font).toBe('Mine, serif');
});
it('fills in what an older app doesn’t tell', () => {
  const { colors } = tokensIn({ mode: 'dark', colors: { primary: '#aabbcc' } }, 'dark', 'en');
  expect(colors).toEqual({ ...app('dark').colors, primary: '#aabbcc' });
});
