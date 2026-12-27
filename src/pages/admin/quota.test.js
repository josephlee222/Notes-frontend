import { expect, it } from 'vitest';
import { quotaFields, quotaOf, readMb } from './quota';

it('reads megabytes the way people type them', () => {
  expect(['500', ' 0.5 ', '1,024', '12,345,678.9', '５００', '0', '007'].map(readMb)).toEqual([500, 0.5, 1024, 12345678.9, 500, 0, 7]);
});

it('takes nothing else for a number, and never for "no limit"', () => {
  for (const typed of ['', '  ', '1e', '1e3', '-3', '+3', '5 MB', '1,5', '1.000,5', '.', '1.', 'abc', 'Infinity', 'NaN', '99999999999', '一'])
    expect(quotaOf({ none: false, mb: typed }), typed).toBe(undefined);
});

it('no limit is a choice of its own', () => {
  expect(quotaOf({ none: true, mb: '1e' })).toBe(null);
  expect(quotaOf({ none: false, mb: '0' })).toBe(0);
});

it('a quota that is only looked at stays as it is', () => {
  for (const bytes of [null, 0, 5242880, 1572864, 100 * 1024 * 1024]) expect(quotaOf(quotaFields(bytes))).toBe(bytes);
  expect(quotaFields(5242880)).toEqual({ none: false, mb: '5' });
});
