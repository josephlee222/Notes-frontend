import { describe, expect, it } from 'vitest';
import { cellName, colOf, FormulaError, isFunction, letterOf, nameKey, quoted, read, rewrite, work } from './formula.js';
import { number, readNumber, writeIn, writeNumber } from './numbers.js';

writeIn('en-US');
// Enough of a table for formulas: names a row has values for.
const ROW = { price: '4.50', qty: '2', 'due date': '2026-12-30', jan: '$10', feb: '$20', note: 'fresh', 'x-ray': '7', max: '3' };
const names = Object.keys(ROW).map((key, i) => ({ key, i }));
const value = (text) => readNumber(text) || text || null;
const at = {
  inRow: true,
  write: (v) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : writeNumber(v)),
  name: ({ key }) => value(ROW[key]),
  cell: (row, col) => number(row * 10 + col),
  column: ({ key }) => (key === 'price' ? ['4.50', '3.20', '', '2', 'free'].map(value) : key === 'note' ? ['fresh', 'old', '', 'fresh', 'old'] : [value(ROW[key])]),
  columns: (a, b) => [number(a), number(b)],
  cells: ({ top, bottom }) => Array.from({ length: bottom - top + 1 }, (_, i) => number(top + i)),
  above: () => [1, 2, 3, 4].map((n) => number(n)),
};
const say = (v) => (v == null ? '' : typeof v === 'string' ? v : at.write(v));
const calc = (source, options = {}) => {
  try {
    return say(work(read(source, { names, ...options }), at));
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error;
    return `! ${error.code}${error.about ? ` ${error.about}` : ''}`;
  }
};
const all = (cases, options) => expect(Object.fromEntries(Object.keys(cases).map((source) => [source, calc(source, options)]))).toEqual(cases);

describe('formulas', () => {
  it('follow the rules of arithmetic', () => {
    all({ '1 + 2 * 3': '7', '(1 + 2) * 3': '9', '2 ^ 3 ^ 2': '512', '-2 ^ 2': '-4'.replace('-', '−'), '10 - 4 - 3': '3', '100 / 10 / 2': '5', '2 * -3': '−6', '7 - -3': '10', '0.1 + 0.2': '0.3', '1,200 * 2': '2,400', '50%': '50%', '200 * 10%': '20', '50 + 10%': '55', '((((5))))': '5' });
  });
  it('take the signs of phones and Japanese keyboards', () => {
    all({ '６×７': '42', '9 ÷ 3': '3', '5 − 2': '3', '3 x 4': '12', '3x4': '12', '3X(4)': '12', '20% of 50': '10', '２＋３': '5', 'price × qty': '9' });
  });
  it('take numbers the way people write them', () => {
    all({ '3,50 * 2': '7', '1.234,50 * 2': '2,469', '1 234,50 + 1': '1,235.50', '0,125 * 8': '1', '1,234 + 1': '1,235', '5 € * 3': '15 €', '$1,200 / 3': '$400', '12,50€ + 1€': '13.50€', 'sum(1,50)': '51', 'round((1,5 + 1), 1)': '2.5' });
    all({ '2 tablespoons * 3': '6 tablespoons', '1 day + 2 days': '3 days', '5 m + 5 ms': '10' }, { units: true });
  });
  it('use the names of columns, also odd ones', () => {
    all({ 'Price * Qty': '9', 'price*QTY': '9', 'Due date + 1': '2026-12-31', 'due  date - 1': '2026-12-29', 'X-Ray + 1': '8', '[Due date] + 1': '2026-12-31', 'Jan + Feb': '$30', 'Max + 1': '4', 'max(4, 9)': '9' });
    all({ 'Pric + 1': '! name Pric', 'Pricey': '! name Pricey', '[Nope]': '! name Nope', 'nope(3)': '! function nope' });
  });
  it('use cells by letter and number', () => {
    all({ B2: '21', '$C$3 + 1': '33', 'sum(B2:B4)': '9', 'SUM(b4:b2)': '9', 'sum(A:C)': '2', 'B2:B4': '! above' });
    expect(calc('B2 + 1', { cells: false })).toBe('! name B2');
  });
  it('compare, and choose', () => {
    all({ '3 > 2': 'Yes', '3 >= 4': 'No', '"a" = "A"': 'Yes', '3 <> 3': 'No', '3 != 4': 'Yes', 'if(Qty > 1, "many", "one")': 'many', 'if(Qty > 5, "many")': '', 'and(Qty > 1, Price < 5)': 'Yes', 'or(no > 1, true)': '! name no', 'not(1 = 2)': 'Yes', 'if(Note = "fresh", Price * 2, 0)': '9', '"a" & 1 + 1': 'a2' });
  });
  it('have functions over columns, cells and lists', () => {
    all({ sum: '10', 'sum()': '10', average: '2.5', avg: '2.5', count: '4', 'median()': '2.5', product: '24', max: '3', 'max()': '4', 'min()': '1' });
    all({ 'sum(Price)': '9.70', 'average(Price)': '3.233', 'count(Price)': '4', 'min(Price)': '2', 'sum(Jan, Feb)': '$30', 'sum(1, 2; 3)': '6', 'stdev(1, 2, 3, 4)': '1.291', 'average("a")': '' });
    all({ 'round(3.14159, 2)': '3.14', 'round(2.5)': '3', 'floor(2.9)': '2', 'ceil(2.1)': '3', 'roundup(2.123, 1)': '2.2', 'abs(-3)': '3', 'sqrt(16)': '4', 'mod(10, 4)': '2', 'mod(-1, 3)': '2', 'percent(1/4)': '25%', 'percent(Price / sum(Price))': '46.39%' });
    all({ 'countif(Note, "fresh")': '2', 'countif(Price, ">3")': '2', 'countif(Price, "<>2")': '3', 'sumif(Note, "fresh", Price)': '6.50', 'averageif(Note, "old", Price)': '3.2', 'countif(Note, Note)': '2' });
  });
  it('leave what isn’t filled in yet empty', () => {
    const empty = { ...at, name: () => null };
    const with_ = (source) => say(work(read(source, { names }), empty));
    expect(['Price * Qty', 'Price * 2', 'Price + Qty', 'Price > 3', '-Price', 'Price + 5', 'Price / 0'].map(with_)).toEqual(['', '', '', '', '', '5', '']);
  });
  it('say what is wrong', () => {
    all({ '': '! syntax', '1 +': '! syntax', '(1 + 2': '! syntax', '1 2': '! syntax 2', '1 + * 2': '! syntax *', '5 )': '! syntax )', '1 / 0': '! zero', 'mod(1, 0)': '! zero', 'Note * 2': '! number fresh', 'sqrt(-1)': '! number -1', 'round()': '! arguments', 'if(1)': '! arguments', 'sum(1,)': '7'.replace('7', '! syntax )'), '"open': '! syntax "open', '#REF! + 1': '! gone', '3 @ 4': '! syntax @' });
    expect(calc('10 ^ 400')).toMatch('! number');
  });
  it('take no names of the language itself for functions or columns', () => {
    for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(isFunction(word)).toBe(undefined);
      expect(calc(`${word}(1)`)).toMatch(/^! /);
    }
  });
  it('don’t fill up the stack or take long, whatever they say', () => {
    const begin = performance.now();
    for (const bad of ['(', '-', 'sum(', '1^', '1+', 'if(1,', '"a"&', '%', ' ', 'x', '1x', 'B2:', '[a', 'price ']) expect(calc(bad.repeat(5000))).toMatch(/^! /);
    expect(calc(`${'('.repeat(5000)}1${')'.repeat(5000)}`)).toBe('! deep');
    expect(calc(Array.from({ length: 5000 }, () => '1').join('+'))).toBe('5,000');
    expect(performance.now() - begin).toBeLessThan(1500);
  });
});

describe('units in lines of sums', () => {
  it('are read after a number', () => {
    const units = { units: true, cells: false };
    all({ '3 kg * 2': '6 kg', '$4.50 * 3': '$13.50', '€20 / 4': '€5', '12 km / 3': '4 km', '3 x 4': '12' }, units);
  });
});

describe('names', () => {
  it('are the same whatever their case, spaces and width', () => {
    expect(nameKey('  Due   Date ')).toBe('due date');
    expect(nameKey('Ｐｒｉｃｅ')).toBe('price');
  });
  it('have brackets when they would be read as something else', () => {
    for (const plain of ['Price', 'Due date', '単価', 'Prix unitaire', 'Total']) expect(quoted(plain)).toBe(plain);
    for (const odd of ['2024', 'A+B', 'Cost ($)', '3rd', '50%', 'x']) expect(quoted(odd)).toBe(`[${odd}]`);
  });
  it('letters for columns go both ways', () => {
    for (const [i, letters] of [[0, 'A'], [25, 'Z'], [26, 'AA'], [51, 'AZ'], [52, 'BA']]) {
      expect(letterOf(i)).toBe(letters);
      expect(colOf(letters)).toBe(i);
    }
    expect(cellName(5, 1)).toBe('B5');
  });
});

describe('rewriting', () => {
  const now = (source, changes) => rewrite(source, changes, { names });
  it('gives names their new ones, and leaves the rest as it was written', () => {
    const name = (key) => (key === 'price' ? 'Unit cost' : key === 'qty' ? '2024' : undefined);
    expect(now('=Price  *qty + "Price" & pricey', { name })).toBe('=Unit cost  *[2024] + "Price" & pricey');
    expect(now('=[Price]', { name })).toBe('=Unit cost');
  });
  it('follows rows and columns', () => {
    const row = (n) => (n === 3 ? null : n > 3 ? n - 1 : n);
    expect(now('=B2 + B3 + $B$4', { row })).toBe('=B2 + #REF! + $B$3');
    expect(now('=sum(B2:B5) + sum(B3:B3)', { row })).toBe('=sum(B2:B4) + sum(#REF!)');
    expect(now('=sum(B3:B5)', { row })).toBe('=sum(B3:B4)');
    expect(now('=sum(A:B) * C2', { col: (i) => i + 1 })).toBe('=sum(B:C) * D2');
  });
  it('leaves what isn’t a formula yet alone', () => {
    expect(now('="open + B2', { row: (n) => n + 1 })).toBe('="open + B2');
  });
});
