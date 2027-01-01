import { speak } from 'notes-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { count, tn, writeAsHere } from './i18n.js';
import { number, writeNumber } from './numbers.js';

beforeEach(() => vi.stubGlobal('document', { documentElement: {} }));
afterEach(() => vi.unstubAllGlobals());

describe('counts', () => {
  it('are written like the numbers in a table, which have a point for the decimals', async () => {
    for (const [tag, text] of [['en-US', '1,234'], ['en-DE', '1,234'], ['en-IN', '1,234']]) {
      vi.stubGlobal('navigator', { languages: [tag] });
      await speak('en');
      writeAsHere();
      expect([writeNumber(number(1234)), count(1234), tn(1234, '{n} row', '{n} rows'), tn(1, '{n} row', '{n} rows')], tag).toEqual([text, text, `${text} rows`, '1 row']);
    }
  });
});
