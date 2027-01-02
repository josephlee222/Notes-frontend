import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, setAppearance } from '../appearance';
import { estimateCard } from './noteCardParts';

vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
vi.stubGlobal('document', { documentElement: { style: {} } });
vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' }));

const note = (fields) => ({ title: 'Plan', content: 'One line.', tags: [], ...fields });
afterEach(() => {
  vi.stubGlobal('innerWidth', undefined);
  setAppearance(DEFAULTS);
});

describe('estimateCard', () => {
  it('stops growing with a title where the card cuts it off', () => {
    const long = estimateCard(note({ title: 'word '.repeat(50) }));
    expect(long).toBeGreaterThan(estimateCard(note()));
    expect(estimateCard(note({ title: 'word '.repeat(500) }))).toBe(long);
  });

  it('knows that Chinese and Japanese letters are wider, and that three labels show', () => {
    expect(estimateCard(note({ title: '東京旅行の計画と持ち物リスト、それから予約' }))).toBeGreaterThan(estimateCard(note({ title: 'x'.repeat(21) })));
    const labels = (n) => estimateCard(note({ tags: Array.from({ length: n }, (_, i) => `Label ${i}`) }));
    expect(labels(9)).toBe(labels(3));
  });

  it('is worked out again for the narrow cards of a phone', () => {
    const n = note({ content: 'A sentence that needs more lines on a narrow card than on a wide one.' });
    vi.stubGlobal('innerWidth', 1200);
    const wide = estimateCard(n);
    vi.stubGlobal('innerWidth', 400);
    expect(estimateCard(n)).toBeGreaterThan(wide);
  });

  it('follows the text size and the font', () => {
    const n = note({ content: 'A sentence that is long enough to need two lines on a wide card.' });
    vi.stubGlobal('innerWidth', 1200);
    const usual = estimateCard(n);
    const look = (chosen) => {
      setAppearance({ ...DEFAULTS, ...chosen });
      return estimateCard(n);
    };
    expect(look({ textSize: 150 })).toBeGreaterThan(usual);
    expect(look({ textSize: 90 })).toBeLessThan(usual);
    expect(look({ noteFont: 'opendyslexic' })).toBeGreaterThan(usual);
    expect(look({ font: 'opendyslexic' })).toBeGreaterThan(usual);
    expect(look({ font: 'opendyslexic', noteFont: 'roboto' })).toBe(usual);
    expect(look({ accent: 'blue' })).toBe(usual);
  });
});
