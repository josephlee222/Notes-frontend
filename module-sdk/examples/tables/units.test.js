import { describe, expect, it } from 'vitest';
import { readNumber as r } from './numbers.js';
import { alike, clashOf, isMeasure, isMoney, isWhole, largeAt, NONE, sameUnit, shared, sizes, spanOf, unitOf } from './units.js';

const same = (a, b) => sameUnit(r(a).unit, r(b).unit);
const values = (...texts) => texts.map(r);
const together = (...texts) => alike(values(...texts))?.map(({ n, unit }) => `${n}${unit.after}`);

describe('units', () => {
  it('are the same with or without a space, one or many', () => {
    expect([same('3kg', '3 kg'), same('1 day', '2 days'), same('5 m', '5 ms'), same('5', '5 kg')]).toEqual([true, true, false, false]);
  });
  it('know which money is the same', () => {
    expect([same('$3', '€3'), same('$3', 'S$3'), same('US$3', 'S$3'), same('€5', '5 EUR'), same('Rs 5', '₹5'), same('¥5', '5円'), same('¥5', '5元'), same('5円', '5元')]).toEqual([false, true, false, true, true, true, true, false]);
    expect([['$', ''], ['', '円'], ['', ' EUR'], ['', ' kg'], ['', '']].map(([a, b]) => isMoney(unitOf(a, b)))).toEqual([true, true, true, false, false]);
    expect([isWhole(unitOf('¥')), isWhole(unitOf('¥'), true), isWhole(unitOf('$')), isWhole(unitOf('Rp '))]).toEqual([true, false, false, true]);
  });
  it('turn into the larger one of their kind', () => {
    expect(together('45 min', '1 h', '2')).toEqual(['0.75 h', '1 h', '2']);
    expect(together('500 g', '1 kg')).toEqual(['0.5 kg', '1 kg']);
    expect(together('1 kg', '$5')).toBe(undefined);
    expect(clashOf(values('1 kg', '3', '$5'))).toBe('kg\n$');
    expect(clashOf([r('2026-12-30'), r('3 h')])).toBe('\nh');
    expect(sizes(r('300 g'), r('1 kg'))).toEqual([300, 1000]);
  });
  it('have one in common, or none', () => {
    expect(shared(values('$1', '2', '$3'))).toBe(r('$1').unit);
    expect(shared(values('$1', '€2'))).toBe(NONE);
    expect(shared(values('1', '2'))).toBe(NONE);
  });
  it('know lengths of time, whatever their capitals, but not M for metres', () => {
    expect(['weeks', 'か月', '年', 'h'].map((word) => spanOf(unitOf('', ` ${word}`)))).toEqual([{ days: 7 }, { months: 1 }, { months: 12 }, {}]);
    expect(['KG', 'L', 'M', 'm', 'Hours', 'large'].map(isMeasure)).toEqual([true, true, false, true, true, false]);
  });
  it('know what makes a number larger', () => {
    expect([largeAt('k'), largeAt('M'), largeAt('M', '$'), largeAt('kg'), largeAt('万円'), largeAt(' 億'), largeAt('千克')]).toEqual([{ length: 1, power: 3 }, null, { length: 1, power: 6 }, null, { length: 1, power: 4 }, { length: 2, power: 8 }, null]);
  });
});
