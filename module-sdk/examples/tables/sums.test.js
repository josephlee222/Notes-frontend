import { describe, expect, it } from 'vitest';
import { today, writeIn } from './numbers.js';
import { addAfter, insertAt, joinLine, lineNow, placeIn, plainText, readLines, removeLine, setLine, spotOf } from './sums.js';

writeIn('en-US');

/** What each line shows: its result, "!what is wrong", or its kind when it has none. */
const shows = (code) => readLines(code).map(({ kind, text, error }) => (error ? `!${error.code}${error.about && ` ${error.about}`}` : kind === 'sum' ? text : kind));
const last = (code) => shows(code).at(-1);
const names = (code) => readLines(code).map(({ name }) => name);

describe('sums', () => {
  it('works out lines, with the names of the ones above', () => {
    expect(shows('Rent = 1,200\nFood = $85 * 4\nBoth = Rent + Food\nDinner for 3: $96.40 / 3\n20% of 350\n$59.90 + 9%')).toEqual(['1,200', '$340', '$1,540', '$32.13', '70', '$65.29']);
  });
  it('reads the numbers people write', () => {
    expect(shows('350\n-5\n$1,234.50\n1.234,50 €\n1 234,50 €\n12%\n500 g\n5 EUR\n1200円\n.5\n2026-12-30')).toEqual(['350', '−5', '$1,234.50', '1,234.50 €', '1,234.50 €', '12%', '500 g', '5 EUR', '1,200円', '0.5', '2026-12-30']);
  });
  it('and calculates with them, also where formulas elsewhere need them written another way', () => {
    expect(shows('3,50 * 2\n5 € * 3\n1.234,50 € + 5,50 €\n0,125 * 8\n1,200 * 2\nmax(3,5)\n3 x 4\n６０＋５\n12 × 3 ÷ 4\n2 tablespoons * 3')).toEqual(['7', '15 €', '1,240.00 €', '1', '2,400', '5', '12', '65', '9', '6 tablespoons']);
  });
  it('knows below zero in brackets, and large numbers', () => {
    expect(shows('x = (100)\n(100) * 1\n(100)\nLoss: (300)\n(5) = 5')).toEqual(['100', '100', '100', '−300', 'Yes']);
    expect(shows('家賃: 12万5000円\n食費: 3万円\n水道: 5千円\n合計\nmax(12万5000円, 3万円)\nmax(3万,500)')).toEqual(['125,000円', '30,000円', '5,000円', '160,000円', '125,000円', '30,000']);
    expect(shows('Rent: 1 000 €\nFood: 1 200 €\nCar: 2 050 €\ntotal')).toEqual(['1,000 €', '1,200 €', '2,050 €', '4,250 €']);
    expect(shows('Pay: $3,000\nRent: ($1,200)\ntotal\n3万円 + 5,000円\n5k + 500\n1.200 € + 350 €\n100 / 3 * 3 = 100')).toEqual(['$3,000', '−$1,200', '$1,800', '35,000円', '5,500', '1,550 €', 'Yes']);
  });
  it('keeps units, and lets the later of two names count', () => {
    expect(shows('Flour = 500 g\nFlour * 2\nFlour = 1 kg\nFlour * 2')).toEqual(['500 g', '1,000 g', '1 kg', '2 kg']);
  });
  it('takes names with spaces, signs and any letters, whatever their case and width', () => {
    expect(shows('Gas and water = 5\ngas  and WATER * 2\n料理 = 1200\n料理×2\nGröße: 5\ngröße + 1\n家賃：１２００\n家賃 / 2\nFlight (return) = 9\nFlight (return) * 2\nVAT 9% = 4\nVAT 9% + 1\nQ1 = 3\nQ1 * 2')).toEqual(['5', '10', '1,200', '2,400', '5', '6', '1,200', '600', '9', '18', '4', '5', '3', '6']);
    expect(names('Dinner for 3: 5\n- Rent = 5\n1. Food: 6\n- [ ] Milk = 2\n  Gas  = 3')).toEqual(['Dinner for 3', 'Rent', 'Food', 'Milk', 'Gas']);
  });
  it('finds the longest name', () => {
    expect(last('Rent = 1\nRent May = 2\nRent May 2 = 3\nRent May * 10')).toBe('20');
  });
  it('knows only what is above, and itself as it was before', () => {
    expect(shows('A = B\nB = 2\nB = B + 1\nA = B')).toEqual(['!name B', '2', '3', '3']);
  });
  it('counts days', () => {
    expect(last('2026-12-30 - 2026-12-20')).toBe('10');
    const { n } = today();
    expect(last('today() + 1 - today()')).toBe('1');
    expect(readLines('2026-12-30 - today()')[0].value.n).toBe(20817 - n);
    expect(shows('Start: 2026-12-30\nEnd: 2027/01/15\nDays = End - Start\nReturn = Start + 2 weeks\nStart + 0.5 months')).toEqual(['2026-12-30', '2027-01-15', '16', '2027-01-13', '!units \nmonths']);
    expect(shows('2026-12-30 + 3日間\n2026-12-30 + 3ヵ月\n3 晚 * 100美元')).toEqual(['2027-01-02', '2027-03-30', '300美元']);
  });
  it('answers questions, and compares both sides of an equation', () => {
    expect(readLines('Rent = 5\nIs it a lot? = Rent > 4\n2 + 2 = 4\nRent + 1 = 7', { yes: 'Ja', no: 'Nein' }).map((l) => l.text)).toEqual(['5', 'Ja', 'Ja', 'Nein']);
    expect(last('if(3 > 2, "more", "less")')).toBe('more');
  });
  it('takes an = at the end, or at the start', () => {
    expect(shows('3 * 4 =\n= 3 * 4')).toEqual(['12', '12']);
  });
  it('says the previous result', () => {
    expect(shows('5\nprev * 2\nA = previous + 1')).toEqual(['5', '10', '11']);
    expect(shows('prev * 2\nA = prev')).toEqual(['note', '!name prev']);
    expect(last('Prev = 3\n5\nprev * 2')).toBe('6');
  });
});

describe('what is wrong', () => {
  it('shows where a line is meant as a sum', () => {
    expect(shows('A = B\nRent = \nRent = 5 +\nC = 1200 per month\n5 / 0\nD = 3 / 0\nD * 2\nE = foo(3)\nF = ?')).toEqual(['!name B', '!syntax', '!syntax', '!syntax month', '!zero', '!zero', '!zero', '!function foo', '!syntax ?']);
  });
  it('goes on into the total', () => {
    expect(shows('Rent = 5\nFood = 3 / 0\nGas = 2\ntotal\n# New\n4\ntotal')).toEqual(['5', '!zero', '2', '!zero', 'heading', '4', '4']);
    expect(readLines('Rent = 5\nFood = 3 / 0\ntotal').at(-1).because).toBe('Food');
    // (Also into a sum with it, or it would be too low without a word.)
    for (const line of ['Left = 100 - total', 'count * 2', 'Most = max + 1', 'average / 2']) {
      const { error, because } = readLines(`Rent = 5\nFood = 3 / 0\nGas = 2\n${line}`).at(-1);
      expect([line, error?.code, because]).toEqual([line, 'zero', 'Food']);
    }
    expect(shows('A = 5\nB = 3 / 0\nmax(A, 3)\nTotal = 9\ntotal * 2')).toEqual(['5', '!zero', '5', '9', '18']);
    expect(last('A = 5\ntotal\nC = total * 2\nB = 3 / 0')).toBe('!zero');
  });
  it('shows when units don’t go together', () => {
    expect(shows('Rent = $5\nRice = 3 kg\ntotal\nHalf = total / 2')).toEqual(['$5', '3 kg', '!units $\nkg', '!units $\nkg']);
    expect(shows('45 min\n1 h\ntotal\n2026-12-30 + 3 h')).toEqual(['45 min', '1 h', '1.75 h', '!units \nh']);
    expect(shows('Flour: 500 g\nRice: 1 kg\ntotal')).toEqual(['500 g', '1 kg', '1.5 kg']);
  });
  it('says which line above is to blame', () => {
    expect(readLines('Food = 5 / 0\nBoth = Food + 1\nBoth * 2\nC = D').map((l) => l.because)).toEqual(['', 'Food', 'Food', '']);
  });
  it('shows for a sum that stops too early', () => {
    expect(shows('3 *\n(2 + 3\nRent = 5\nRent -')).toEqual(['!syntax', '!syntax', '5', '!syntax']);
  });
  it('is not a matter for words', () => {
    const words = [
      ...['Just some words', 'Call mum at 5', '- milk', '2 eggs', '- 2 eggs', 'I have 3 cats', 'Milk, eggs and bread', 'Meeting 10:30', 'Meeting: 10:30', '10:30 - 11:00', 'At: 5 pm', 'Due: 5th', '3/4 cup sugar'],
      ...['https://example.com/?a=3', 'www.example.com?a=b', 'Phone: 030-1234567', '+49 30 1234567', 'ISBN 978-3-16', 'Version: 1.2.3', '12/30/2026', 'Due: 30.12.2026', 'Name: Bob', 'Costs:', '3)', '1.', 'Chapter 3', 'and/or', 'min/max'],
      ...['Phone: 555-123-4567', 'Date: 12/25', 'Ages: 5-10', 'Open: 24/7', 'Zip: 12345-6789', 'Due: 5日', 'Code: 007', 'Phone: 030 123 456', 'Day: 2026-13-45'],
      ...['a => b', '100% sure', '5 stars', '7 - Eleven', '2 x eggs', '-----', '=====', '***', '?', '1, 2, 3', 'product', 'Floor', `${'5 + '.repeat(400)}5`],
    ];
    expect(shows(words.join('\n'))).toEqual(words.map(() => 'note'));
    expect(shows('Food = 5\nFood + drinks\nFood - see list\nFood: see list')).toEqual(['5', 'note', 'note', 'note']);
  });
});

describe('total and the others', () => {
  it('adds up everything above, once', () => {
    expect(shows('Rent = 5\nFood = 6\nwords\nBoth = Rent + Food\ntotal\ntotal\nGas = 1\nTotal:')).toEqual(['5', '6', 'note', '11', '22', '22', '1', '23']);
  });
  it('starts afresh after a heading and an empty line', () => {
    expect(shows('5\n6\n# Trip\n7\ntotal\n\n8\n1\nsum\n// More\ntotal')).toEqual(['5', '6', 'heading', '7', '7', 'empty', '8', '1', '9', 'heading', '0']);
  });
  it('sees past an empty line right above it', () => {
    expect(shows('5\n6\n\ntotal\naverage')).toEqual(['5', '6', 'empty', '11', '5.5']);
  });
  it('has the others, too', () => {
    expect(shows('5\n6\n10\naverage\nmedian\nmin\nmax\ncount\nmean()')).toEqual(['5', '6', '10', '7', '6', '5', '10', '3', '7']);
  });
  it('leaves out words, days, and percentages between amounts', () => {
    expect(last('$5\nVAT = 9%\n2026-12-30\nif(1 > 2, "a", "b")\n$6\ntotal')).toBe('$11');
    expect(last('10%\n20%\ntotal')).toBe('30%');
    expect(last('2026-12-20\n2026-12-30\nmax')).toBe('2026-12-30');
    expect(last('0.1\n0.2\ntotal')).toBe('0.3');
  });
  it('in a sum is the last total under the heading, or else what is above', () => {
    expect(last('$420\n$285\nEach = total / 2')).toBe('$352.50');
    expect(last('$420\n$285\ntotal\nTip = 10% of total\nWith tip = total + Tip')).toBe('$775.50');
    expect(last('5\n5\ntotal\n\n8\nhalf: total / 2')).toBe('5');
    expect(last('5\n5\ntotal\n# Trip\n8\nhalf: total / 2')).toBe('4');
    expect(last('5\n5\ntotal\n# Each\nhalf: total / 2')).toBe('5');
    expect(last('5\n7\ndouble: average * 2')).toBe('12');
  });
  it('can be a name, until there is another total', () => {
    expect(shows('Total = 500\n100\nRest = total - 300\nTrip total = total\ntotal / 2')).toEqual(['500', '100', '200', '800', '400']);
  });
  it('is also said in Japanese and Chinese', () => {
    expect(shows('家賃 = 85,000円\n食費 = 1,200円 * 30\n合計\n残り = 250,000円 - 合計\n平均')).toEqual(['85,000円', '36,000円', '121,000円', '129,000円', '83,333円']);
    expect(shows('5\n合计：\nadd\nlargest')).toEqual(['5', '5', 'note', 'note']);
  });
  it('takes names between brackets', () => {
    expect(last('Rent = 5\nFood = 6\nGas = 7\nsum(Rent, Gas)')).toBe('12');
  });
});

describe('what a line is made of', () => {
  const parts = (raw, before = '') => readLines(before + raw).at(-1).spans.map(({ type, start, end }) => `${type} ${raw.slice(start, end)}`);
  it('says where its parts are', () => {
    expect(parts('  Both = Rent + 3 kg * foo', 'Rent = 5\n')).toEqual(['label Both', 'sign =', 'name Rent', 'sign +', 'number 3 kg', 'sign *', 'unknown foo']);
    expect(parts('- Dinner: 5 € * round(20%, 1)')).toEqual(['label Dinner', 'sign :', 'number 5 €', 'sign *', 'function round', 'sign (', 'number 20', 'number %', 'sign ,', 'number 1', 'sign )']);
    expect(parts('Rent = 1.234,50 €')).toEqual(['label Rent', 'sign =', 'number 1.234,50 €']);
    expect(parts('total')).toEqual(['function total']);
    expect(parts('# Trip')).toEqual(['sign # ']);
    expect(parts('words')).toEqual([]);
  });
  it('keeps the same list for a line that stays the same', () => {
    const [a, b] = [readLines('Rent = 5\nRent * 2'), readLines('# x\nRent = 6\nRent * 2')];
    expect(b[2].spans).toBe(a[1].spans);
    expect(readLines('Rent * 2')[0].spans).not.toBe(a[1].spans);
  });
  it('gives results for elsewhere', () => {
    const copied = (code) => plainText(readLines(code).at(-1).value);
    expect(['$1,200.50 * 2', '10 / 4', '12%', '-5', '2026-12-30', '1/3', '"a" & 1'].map(copied)).toEqual(['2401.00', '2.5', '12%', '-5', '2026-12-30', '0.3333', 'a1']);
    expect(plainText(true, { yes: 'Ja' })).toBe('Ja');
    expect(plainText('words')).toBe('words');
  });
});

describe('changes', () => {
  const text = 'a\nb\nb\nc';
  it('finds a line again, the nearest one', () => {
    expect(lineNow(text, { line: 2, raw: 'b' })).toBe(2);
    expect(lineNow(`x\ny\n${text}`, { line: 1, raw: 'b' })).toBe(3);
    expect(lineNow('b\nx\nx\nx', { line: 3, raw: 'b' })).toBe(0);
    expect(lineNow(text, { line: 1, raw: 'z' })).toBe(-1);
    expect(lineNow('a', { line: 9, raw: 'a' })).toBe(0);
  });
  it('changes, splits, adds, joins and removes lines', () => {
    const b = spotOf(text, 1);
    expect(setLine(text, b, 'x')).toBe('a\nx\nb\nc');
    expect(setLine(text, b, 'x\ny')).toBe('a\nx\ny\nb\nc');
    expect(addAfter(text, b, 'x')).toBe('a\nb\nx\nb\nc');
    expect(addAfter(text, null, 'x')).toBe('x\na\nb\nb\nc');
    expect(addAfter('', null, 'x')).toBe('x');
    expect(joinLine(text, b)).toBe('ab\nb\nc');
    expect(joinLine(text, b, 'x')).toBe('ax\nb\nc');
    expect(joinLine(text, spotOf(text, 0))).toBe(text);
    expect(removeLine(text, b)).toBe('a\nb\nc');
    expect(insertAt(text, 9, 'x')).toBe(`${text}\nx`);
  });
  it('gives null when the line is gone', () => {
    const gone = { line: 1, raw: 'z' };
    expect([setLine(text, gone, 'x'), addAfter(text, gone, 'x'), joinLine(text, gone), removeLine(text, gone)]).toEqual([null, null, null, null]);
  });
  it('knows where a line that is gone was', () => {
    expect(placeIn('a\nc', 'a\nb\nc', 1)).toBe(1);
    expect(placeIn('new\na\nc', 'a\nb\nc', 1)).toBe(2);
    expect(placeIn('c', 'a\nb\nc', 1)).toBe(0);
    expect(placeIn('', 'a\nb', 1)).toBe(0);
  });
});

describe('time', () => {
  const took = (code) => {
    const start = performance.now();
    readLines(code);
    return performance.now() - start;
  };
  it('is short for a long block, and shorter the second time', () => {
    const code = Array.from({ length: 1000 }, (_, i) => `Item ${i} = Item ${Math.max(0, i - 1)} + ${i}\n${i % 2 ? 'total' : 'average'}`).join('\n');
    expect(took(code)).toBeLessThan(1500);
    expect(took(`${code}\n5`)).toBeLessThan(300);
  });
  it('and for what someone wrote to make it long', () => {
    for (const line of ['1,234'.repeat(20_000), '1.'.repeat(50_000), '('.repeat(100_000), 'a = '.repeat(25_000), 'a:'.repeat(50_000), ' '.repeat(99_999) + 'x', '#'.repeat(100_000)]) expect(took(line)).toBeLessThan(500);
    for (const part of ['1,234,', '1 234 ', 'a = ', 'a: ', '((((', '"[', '5 €', '- ', 'x1']) expect(took(Array.from({ length: 100 }, (_, i) => `${i}${part.repeat(990 / part.length)}`).join('\n'))).toBeLessThan(1500);
  });
});
