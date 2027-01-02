import { expect, test, vi } from 'vitest';
import { DEFAULTS } from '../../appearance';
import { accentId, appearanceSummary, isReset, keptOf, resetOf } from './summary';

vi.mock('../../labels', () => ({ COLOR_NAMES: { blue: 'Blue' } })); // (it brings the whole store of notes)

test('the row in Settings: the theme, and the accent when it was changed', () => {
  expect(appearanceSummary(DEFAULTS)).toBe('System default');
  expect(appearanceSummary({ ...DEFAULTS, theme: 'dark', accent: 'blue' })).toBe('Dark, Blue');
  expect(appearanceSummary({ ...DEFAULTS, theme: 'light', accent: '#11858a' })).toBe('Light, Custom colour');
});

test('an accent that this version does not have counts as the usual one, as it is drawn', () => {
  expect(['amber', 'teal', '#11858A', 'brown', '#12', 'toString'].map(accentId)).toEqual(['amber', 'teal', 'custom', 'amber', 'amber', 'amber']);
});

test('Reset is about the look, not about the devices it is the same on', () => {
  expect(isReset(DEFAULTS)).toBe(true);
  expect(isReset({ ...DEFAULTS, sync: false })).toBe(true);
  expect(isReset({ ...DEFAULTS, textSize: 110 })).toBe(false);
  const look = { ...DEFAULTS, noteFont: 'literata', theme: 'dark', sync: false };
  expect(isReset({ ...look, ...resetOf() })).toBe(true);
  expect({ ...DEFAULTS, sync: false, ...keptOf(look) }).toEqual(look);
  expect(resetOf()).not.toHaveProperty('sync');
});
