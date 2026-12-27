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
  it('are known by their words in Japanese and Chinese, and as one letter', () => {
    expect([together('500 公克', '1 公斤'), together('30分間', '1時間'), together('5 毫米', '1 公分'), together('1 噸', '500 公斤'), together('500 ㎎', '1 g'), together('500 ㎏', '1トン')]).toEqual([['0.5 公斤', '1 公斤'], ['0.5時間', '1時間'], ['0.5 公分', '1 公分'], ['1 噸', '0.5 噸'], ['0.5 g', '1 g'], ['0.5トン', '1トン']]);
    expect([same('1200 NTD', 'NT$5'), same('NTD 1,200', '5 台幣'), same('5000元', '2000块'), same('5 美元', '$5'), same('5ドル', '5円')]).toEqual([true, true, true, true, false]);
    expect(['日間', '星期', '个星期', 'ヵ月', 'ケ月', '年間'].map((word) => spanOf(unitOf('', word)))).toEqual([{ days: 1 }, { days: 7 }, { days: 7 }, { months: 1 }, { months: 1 }, { months: 12 }]);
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
    const powers = (...texts) => texts.map((text) => largeAt(text)?.power ?? null);
    expect([largeAt('k'), largeAt('M'), largeAt('万円'), largeAt(' 億')]).toEqual([{ length: 1, power: 3 }, { length: 1, power: 6 }, { length: 1, power: 4 }, { length: 2, power: 8 }]);
    expect(powers(' k', 'K', '千万', ' 百万円', '十億')).toEqual([3, 3, 7, 6, 9]);
    expect(powers('kg', '千克', ' K', ' M', 'MB', '百')).toEqual([null, null, null, null, null, null]);
  });
});
