import { afterEach, describe, expect, it } from 'vitest';
import { add, DATE, halfWidth, NONE, number, over, PERCENT, placesOf, readNumber, round, sameUnit, shared, times, today, writeIn, writeNumber } from './numbers.js';

writeIn('en-US');
afterEach(() => writeIn('en-US'));
const r = readNumber;
const w = writeNumber;

describe('reading', () => {
  it('knows numbers the way people write them', () => {
    const n = (text) => r(text)?.n;
    expect(['5', '-5', '−5', '+5', '4.50', '.5', '0.5'].map(n)).toEqual([5, -5, -5, 5, 4.5, 0.5, 0.5]);
    expect(['1,200', '1,234,567.8', '1.234,50', '1,5', '1 234,50', '1’234.50', '1,00,000', '1,23'].map(n)).toEqual([1200, 1234567.8, 1234.5, 1.5, 1234.5, 1234.5, 100000, 1.23]);
    expect(['$4.50', '-$5', '$-5', 'S$12', 'SGD 12.5', 'RM12', '€ 5', '5 €', '¥1,200'].map(n)).toEqual([4.5, -5, -5, 12, 12.5, 12, 5, 5, 1200]);
    expect(['12%', '12 %', '0.5%', '１２３', '１，２００円', '3個', '3.5 kg', '12 km/h', '25°C'].map(n)).toEqual([0.12, 0.12, 0.005, 123, 1200, 3, 3.5, 12, 25]);
  });
  it('leaves words, codes and times alone', () => {
    for (const text of ['', 'Rice', '3 Little Pigs', '12-14', '007', '1.5.2', '1:30', '+65 9123 4567', '%', '$', '12345678901234567', 'a1', '2026-02-30', '5 a day keeps', '--5', '1,2,3', 'B2', '1/2'])
      expect([text, r(text)]).toEqual([text, null]);
  });
  it('knows the unit, and how many decimals are written', () => {
    expect(r('$4.50')).toMatchObject({ n: 4.5, unit: { before: '$', after: '' }, places: 2, fixed: true });
    expect(r('3 kg').unit).toBe(r('5 kg').unit);
    expect(r('12%').unit).toBe(PERCENT);
    expect(r('12').unit).toBe(NONE);
    expect(sameUnit(r('3kg').unit, r('3 kg').unit)).toBe(true);
    expect(sameUnit(r('$3').unit, r('€3').unit)).toBe(false);
  });
  it('knows days', () => {
    expect(r('2026-12-30')).toMatchObject({ unit: DATE, n: Date.UTC(2026, 11, 30) / 864e5 });
    expect(r('2026/2/9').n).toBe(r('2026-02-09').n);
    expect(today(new Date(2026, 11, 27, 23, 59))).toMatchObject({ n: r('2026-12-27').n, unit: DATE });
  });
  it('takes no time over long and hostile texts', () => {
    const begin = performance.now();
    for (const text of ['1'.repeat(1e5), '1,'.repeat(5e4), ' '.repeat(1e5), `$${' '.repeat(1e5)}`, '1 1'.repeat(3e4)]) expect(r(text)).toBe(null);
    for (let i = 0; i < 20000; i++) r('1,111,111,111,111,111,111,111,1x');
    expect(performance.now() - begin).toBeLessThan(500);
  });
});

describe('writing', () => {
  it('writes them back as they were', () => {
    for (const text of ['$4.50', '1,200', '12%', 'S$12', '3.5 kg', '−$5', '2026-12-30', '0.00', '12.50%', '1,200円']) expect(w(r(text))).toBe(text);
  });
  it('shows as many decimals as it takes, at most about four digits', () => {
    expect([1 / 3, 10 / 3, 100 / 3, 1000 / 3, 1e5 / 7, 1 / 7000, 0.1 + 0.2, 2 / 4].map((n) => w(number(n)))).toEqual(['0.3333', '3.333', '33.33', '333.33', '14,285.71', '0.0001429', '0.3', '0.5']);
    expect(placesOf(number(12.8))).toBe(1);
    expect(placesOf(number(9, { least: 2 }))).toBe(2);
    expect(w(number(1.5), 3)).toBe('1.500');
  });
  it('writes the digits of the language, always with a point for the decimals', () => {
    writeIn('en-IN');
    expect(w(number(1234567.5))).toBe('12,34,567.5');
    writeIn('ja');
    expect(w(number(1234.5))).toBe('1,234.5');
  });
  it('rounds halves up, whatever the binary fraction is', () => {
    expect([1.005, 2.675, 1.45, -1.005, 8.345].map((n, i) => round(n, i === 2 ? 1 : 2))).toEqual([1.01, 2.68, 1.5, -1.01, 8.35]);
    expect(round(1250, -2)).toBe(1300);
    expect(round(Infinity, 2)).toBe(Infinity);
  });
});

describe('calculating', () => {
  const x = (op, a, b, ...more) => w(op(r(a), r(b), ...more));
  it('keeps the unit', () => {
    expect([x(times, '$4.50', '3'), x(times, '$5', '3'), x(times, '3', '$5'), x(times, '¥1200', '1.1'), x(times, '3 kg', '2'), x(over, '$10', '3'), x(over, '$9', '$3')]).toEqual(['$13.50', '$15', '$15', '¥1,320', '6 kg', '$3.33', '3']);
    expect([x(add, '$5', '$2.50'), x(add, '$5', '2'), x(add, '3 kg', '500 g'), x(times, '3 h', '$20')]).toEqual(['$7.50', '$7', '503', '60']);
  });
  it('has no small change for yen, but for yuan', () => {
    const each = () => ['¥1000', '1000円', '¥99.90', '₩1000', '1000元'].map((text) => x(over, text, '3'));
    expect(each()).toEqual(['¥333', '333円', '¥33.30', '₩333', '333.33元']);
    writeIn('zh-Hans');
    expect(each()).toEqual(['¥333.33', '333円', '¥33.30', '₩333', '333.33元']);
    writeIn('en-US');
  });
  it('knows what percent mean', () => {
    expect([x(add, '$50', '9%'), x(add, '100', '10%', -1), x(add, '5%', '10%'), x(times, '20%', '50'), x(times, '50', '20%'), x(times, '10%', '10%'), x(times, '$80', '25%'), x(over, '45', '10%')]).toEqual(['$54.50', '90', '15%', '10', '10', '1%', '$20', '450']);
  });
  it('counts days', () => {
    expect([x(add, '2026-12-30', '2026-12-01', -1), x(add, '2026-12-30', '3'), x(add, '3', '2026-12-30')]).toEqual(['29', '2027-01-02', '2027-01-02']);
  });
  it('finds the unit of a list', () => {
    const unit = (...texts) => shared(texts.map(r));
    expect(unit('$1', '2', '$3')).toBe(r('$1').unit);
    expect(unit('$1', '€2')).toBe(NONE);
    expect(unit('1', '2')).toBe(NONE);
  });
});

it('makes full width letters half width, one for one', () => {
  const text = '１２＋（３）×４÷２−１　Ａ';
  expect(halfWidth(text)).toBe('12+(3)*4/2-1 A');
  expect(halfWidth(text)).toHaveLength(text.length);
});
