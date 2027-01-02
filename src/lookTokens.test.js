import { expect, it } from 'vitest';
import { familiesOf, FONTS } from './fonts/list';
import { lookOf } from './look';
import { colorsIn, tokensOf } from './lookTokens';

const LOOKS = [{}, { accent: 'blue', tinted: true }, { accent: 'pink', black: true }, { accent: '#00897b', tinted: true, black: true }, { accent: 'grey' }];
const each = LOOKS.flatMap((look) => ['light', 'dark'].map((mode) => [mode, look]));

it.each(each)('the colours that are told make the same palette again (%s, %o)', (mode, look) => {
  const theme = lookOf({ mode, ...look });
  const colors = colorsIn(theme.palette);
  for (const [name, colour] of Object.entries(colors)) expect(colour, name).toMatch(/^#[0-9a-f]{3,6}$|^rgba?\(/i);
  const again = lookOf({ mode, colors }).palette;
  expect(colorsIn(again)).toEqual(colors);
  const { look: chosen } = tokensOf(theme);
  const { desk, ...surface } = lookOf({ mode, ...chosen, colors }).palette.surface;
  expect({ desk, ...surface }).toEqual(theme.palette.surface);
});

it('names the font only where the app has files for it, and the text size as a factor', () => {
  const told = (id, lang) => tokensOf(lookOf({ mode: 'light', size: 125, font: familiesOf(id, lang) }));
  for (const id of Object.keys(FONTS)) for (const lang of ['en', 'ja']) expect(told(id, lang).fontId, id).toBe(FONTS[id].own ? id : undefined);
  expect(told('inter')).toMatchObject({ textSize: 1.25, look: { accent: 'amber', tinted: false, black: false } });
  expect(tokensOf(lookOf({ mode: 'light' })).fontId).toBe(undefined);
  // (A block in a note: notes may have another one.)
  expect(tokensOf(lookOf({ mode: 'light', font: familiesOf('inter', 'en') }), {}, familiesOf('literata', 'en'))).toMatchObject({ font: familiesOf('literata', 'en'), fontId: 'literata' });
});
