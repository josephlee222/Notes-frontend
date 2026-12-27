import { describe, expect, it } from 'vitest';
import { writeIn } from './numbers.js';
import * as s from './sheet.js';

writeIn('en-US');
const SHOP = 'Item | Price | Qty | Total = Price * Qty\nRice | $4.50 | 2\nEggs | $3.20 | 3\nTea | $2 | 5\n---\nTotal | | =sum | =sum';
const grid = (code) => s.compute(s.parse(code));
/** What a table shows: a line per row, cells between |, ?code for what can't be worked out. */
const shows = (code) => {
  const { rows, foot } = grid(code);
  return [...rows, ...foot].map((cells) => cells.map((c) => (c.error ? `?${c.error.code}` : c.text)).join('|'));
};
const row = (code, i, foot) => s.rowAt(s.parse(code), i, foot);
const col = (code, i) => s.colAt(s.parse(code), i);
const lines = (code) => code.split('\n');

describe('reading', () => {
  it('knows names, formulas, rows, the line and settings', () => {
    const sheet = s.parse(`${SHOP}\n\nchart: columns\nSort: Price, down\nwhatever: 3`);
    expect(sheet.head.cells).toEqual([{ text: 'Item', name: 'Item', formula: '' }, { text: 'Price', name: 'Price', formula: '' }, { text: 'Qty', name: 'Qty', formula: '' }, { text: 'Total = Price * Qty', name: 'Total', formula: 'Price * Qty' }]);
    expect(sheet.rows.map((r) => r.cells[0])).toEqual(['Rice', 'Eggs', 'Tea']);
    expect(sheet.foot.map((r) => r.cells)).toEqual([['Total', '', '=sum', '=sum'], ['whatever: 3']]);
    expect(sheet.settings).toEqual({ chart: 'columns', sort: 'Price, down' });
    expect(sheet.width).toBe(4);
  });
  it('reads Markdown tables, tabs and CSV', () => {
    expect(shows('| a | b |\n|---|:-:|\n| 1 | x \\| y |\n|  | 3 |')).toEqual(['1|x | y', '|3']);
    expect(shows('a\tb\n1\t2')).toEqual(['1|2']);
    expect(shows('a,b\n"1,5",2\n"say ""hi""",3')).toEqual(['1,5|2', 'say "hi"|3']);
    expect(shows('a;b\n1,5;2')).toEqual(['1,5|2']);
    expect(shows('Only one, really\nx, y')).toEqual(['x|y']);
  });
  it('makes something of anything', () => {
    for (const code of ['', '\n\n', '---', '|', '||', '| |', 'chart: pie', 'x', '=', '= 1 + 1', 'a = b = c\n1', '---\n---\n---', 'a|b\n---\n---\n---\n1', '\\|', '"', ',', '\t']) {
      expect(() => grid(code || 'a')).not.toThrow();
      expect(s.addColumn(code, 0, 'New')).toMatch(/New/);
    }
  });
  it('doesn’t draw what is too big to read', () => {
    expect(s.parse(`${'a|'.repeat(200)}b`).big).toBe(true);
    expect(s.parse(`a|b\n${'1|2\n'.repeat(30000)}`).big).toBe(true);
    expect(s.parse(`a|b\n${'1|2\n'.repeat(5000)}`).big).toBe(false);
  });
});

describe('working out', () => {
  it('fills columns, and adds up under the line', () => {
    expect(shows(SHOP)).toEqual(['Rice|$4.50|2|$9.00', 'Eggs|$3.20|3|$9.60', 'Tea|$2|5|$10.00', 'Total||10|$28.60']);
    expect(grid(SHOP).cols.map(({ letter, kind }) => letter + kind)).toEqual(['Atext', 'Bnumber', 'Cnumber', 'Dnumber']);
  });
  it('shows two decimals for what comes of prices without a sign', () => {
    expect(shows('Price | Qty | Sum = Price * Qty\n4.50 | 2\n5 | 1\n---\n | | =sum')).toEqual(['4.50|2|9.00', '5|1|5.00', '||14.00']);
    expect(shows('A | B = A * 2\n1.5 | \n2 |')).toEqual(['1.5|3', '2|4']);
    expect(shows('A | B = A / 3\n1 | \n3 |')).toEqual(['1|0.3333', '3|1.0000']);
  });
  it('lets a cell have a value or a formula of its own', () => {
    expect(shows('Price | With tax = Price + 9%\n$10\n$20 | $25\n$30 | =B2 + B3')).toEqual(['$10|$10.90', '$20|$25', '$30|$35.90']);
  });
  it('knows running totals, shares and what others in a row say', () => {
    expect(shows('In | Sum = sum(A2:A4) | Share = percent(In / sum(In)) | More = In + [2024] | 2024\n1 | | | | 5\n3 | | | | 6\n4')).toEqual(['1|8|12.5%|6|5', '3|8|37.5%|9|6', '4|8|50.0%|4|']);
    expect(shows('Jan | Feb | Both = sum(Jan, Feb)\n1 | 2\n3 | 4\n---\n=sum(Jan) | =average | =Jan * 2')[3 - 1]).toBe('4|3|8');
    expect(shows('n\n1\n2\n=sum\n=sum')).toEqual(['1', '2', '3', '6']);
  });
  it('says what is wrong, only where it is', () => {
    expect(shows('A | B = A * 2 | C = B + 1\n1\nx\n3')).toEqual(['1|2|3', 'x|?number|?number', '3|6|7']);
    expect(shows('A = B | B = A\n | ')).toEqual(['?self|?self']);
    expect(shows('A\n=A3\n=A2')).toEqual(['?self', '?self']);
    expect(shows('A | B = Nope\n1\n---\n=sum(B)')).toEqual(['1|?name', '?name|']);
    expect(shows('A\n1\n---\n=A')).toEqual(['1', '?above']);
  });
  it('adds up what stands under the line, too, but not the sums there', () => {
    expect(shows('Item | P\na | $5\nb | $7\n---\nSub | =sum\nShipping | $3\nTax | =P * 10%\nTotal | =sum\nEach | =average').slice(2)).toEqual(['Sub|$12', 'Shipping|$3', 'Tax|$0.30', 'Total|$15.30', 'Each|$6']);
  });
  it('adds none of the rows that only say what is above them', () => {
    const total = (...rows) => shows(`Item | Price\nRice | $10\nEggs | $20\n---\n${rows.join('\n')}\nTotal | =sum`).at(-1).slice(6);
    expect([total('Subtotal | =sum(Price)', 'Shipping | $5'), total('Average | =average(Price)'), total('Items | =count(Item)'), total('Dearest | =max(B2:B3)'), total('VAT rate | 9%', 'VAT | =sum * B4')]).toEqual(['$35', '$30', '$30', '$30', '$32.70']);
    // (But what is no total of this column.)
    expect([total('Service | =max($5, sum(Price) * 10%)'), total('Fees | =sum(5, 3)'), total('Tax | =sum * 10%')]).toEqual(['$35', '$38', '$33']);
    expect(shows('Price | Tip\n$10 | $1\n$20 | $2\n---\n=sum(Tip)\n=sum').at(-1)).toBe('$33|');
  });
  it('adds large numbers, whatever they are written with', () => {
    expect(shows('n\n1.2M\n500K\n30K\n---\n=sum\n=max').slice(3)).toEqual(['1,730,000', '1,200,000']);
    expect(shows('人口\n2千万\n300万\n100万\n---\n=sum\n=max').slice(3)).toEqual(['24,000,000', '20,000,000']);
  });
  it('knows measures of one kind, and says when they don’t go together', () => {
    expect(shows('W\n500 g\n1 kg\n---\n=sum\n=min\n=average').slice(2)).toEqual(['1.5 kg', '500 g', '0.75 kg']);
    expect(shows('W\n$5\n1 kg\n---\n=sum')).toEqual(['$5', '1 kg', '?units']);
  });
  it('marks what looks like a number but isn’t counted', () => {
    const odd = (code) => grid(code).rows.map((cells) => !!cells[0].odd);
    expect(odd('P\n$5\n7h 30m\nfree\n$20.-\n($7)\n8\n9\n---\n=sum')).toEqual([false, true, false, true, false, false, false]);
    expect(odd('P\n$5\n7h 30m\n8')).toEqual([false, false, false]);
  });
  it('fixes a row with $, also under a column with a letter for a name', () => {
    expect(shows('A | B | C = A * B$2\n2 | 5\n3 | 4')).toEqual(['2|5|10', '3|4|15']);
  });
  it('shows a total with the decimals its column has', () => {
    expect(shows('a | P = a * $1.5\n84\n225.33\n---\n | =sum')).toEqual(['84|$126.00', '225.33|$338.00', '|$464.00']);
  });
  it('doesn’t fill up the stack or take long', () => {
    const begin = performance.now();
    const chain = `n\n1\n${Array.from({ length: 3000 }, (_, i) => `=A${i + 2} + 1`).join('\n')}`;
    expect(shows(chain).at(-1)).toMatch(/^3,001$/);
    const back = `n\n${Array.from({ length: 3000 }, (_, i) => `=A${i + 3} + 1`).join('\n')}`;
    expect(shows(back)).toHaveLength(3000);
    expect(shows(`n | s = n / sum(n)\n${'1\n'.repeat(5000)}`)).toHaveLength(5000);
    expect(shows(`n | s = n / sum(n)\n${'1\n'.repeat(15000)}=1 / 0`).at(-1)).toBe('?zero|?zero');
    expect(shows(`n | r = countif(n, n)\n${Array.from({ length: 10000 }, (_, i) => i % 9).join('\n')}`)[0]).toBe('0|1,112');
    expect(shows(`A | B\nwords | 1\n${Array.from({ length: 30 }, (_, i) => `=A${i + 2} & A${i + 2}`).join('\n')}`).at(-1)).toBe('?deep|');
    expect(shows(`a\n=${'1+'.repeat(4000)}1`)).toEqual(['4,001']);
    expect(performance.now() - begin).toBeLessThan(3000);
  });
  it('says so when a table is too much to work out', () => {
    const begin = performance.now();
    shows(`A\n1\n---\n${'1\n=sum\n'.repeat(4000)}`);
    shows(`A | B = ${Array.from({ length: 2000 }, () => 'A').join('+')}\n${'1\n'.repeat(3000)}`);
    const wide = `A\n1\n${'=sum(A1:A99999,A1:A99999)\n'.repeat(1500)}`;
    s.addRow(wide, ['1'], row(wide, 0));
    expect(performance.now() - begin).toBeLessThan(5000);
    // (A long chain of deep ones fills the stack; it never throws.)
    for (const formula of ['=if(1,if(1,if(1,B#+1)))', `=B#${'+1'.repeat(200)}`]) expect(shows(`A | B\n${Array.from({ length: 390 }, (_, i) => `| | ${formula.replace('#', i + 3)} |`).join('\n')}`)).toHaveLength(390);
  });
  it('works out an honest table with long formulas', () => {
    const long = Array.from({ length: 40 }, (_, i) => `A * ${i + 1}`).join(' + ');
    expect(grid(`A | ${Array.from({ length: 29 }, (_, i) => `c${i} = ${long}`).join(' | ')}\n${'1\n'.repeat(1000)}`).rows.every((cells) => cells.every(({ error }) => !error))).toBe(true);
  });
  it('adds up what is selected', () => {
    const { rows } = grid(SHOP);
    const { sum, average } = s.summary(rows.map((r) => r[1].v));
    expect([sum.n, average.n.toFixed(2)]).toEqual([9.7, '3.23']);
    expect(s.summary(['a', null])).toBe(null);
    expect(s.summary(grid('a\n$1\n3 kg').rows.map((r) => r[0].v))).toBe(null);
  });
});

describe('sorting', () => {
  const order = (code, setting) => s.order(grid(code), s.sortOf(s.parse(code), setting));
  it('goes by a column, up or down, with empty ones last', () => {
    expect(order(SHOP, 'Price')).toEqual([2, 1, 0]);
    expect(order(SHOP, 'price, down')).toEqual([0, 1, 2]);
    expect(order('n\n2\n\n10\n|\n1', 'n, down')).toEqual([1, 0, 3, 2]);
    expect(order('n | t\n2 | b\nx | a\n1 | c', 'n')).toEqual([2, 0, 1]);
    expect(order(SHOP, 'Nope')).toEqual([0, 1, 2]);
    expect(order('w\n1 kg\n300 g\n2 kg', 'w')).toEqual([1, 0, 2]);
    expect(s.sortOf(s.parse('a b | c'), `a${' '.repeat(50000)}b`)).toEqual({ col: 0, down: false });
  });
  it('knows names that end like a direction', () => {
    expect(s.sortOf(s.parse('Up | Price, down\n1 | 2'), 'Price, down')).toEqual({ col: 0 + 1, down: false });
    expect(s.sortOf(s.parse('Up | Price\n1 | 2'), 'up down')).toEqual({ col: 0, down: true });
  });
});

describe('changing', () => {
  it('writes a cell, and leaves the other lines as they are', () => {
    const next = s.setCell(SHOP, row(SHOP, 1), col(SHOP, 2), '4');
    expect(lines(next)[2]).toBe('Eggs | $3.20 | 4');
    expect(lines(next).filter((l, i) => l !== lines(SHOP)[i])).toHaveLength(1);
    expect(s.setCell(SHOP, row(SHOP, 1), col(SHOP, 2), '3')).toBe(SHOP);
    expect(lines(s.setCell(SHOP, row(SHOP, 0), col(SHOP, 0), 'a | b\nc'))[1]).toBe('a \\| b c | $4.50 | 2');
    expect(lines(s.setCell(SHOP, row(SHOP, 0), col(SHOP, 0), ''))[1]).toBe('| | $4.50 | 2 |');
  });
  it('keeps to the way the table is written', () => {
    const md = '| a | b |\n|---|---|\n| 1 | 2 |';
    expect(s.setCell(md, row(md, 0), col(md, 1), '3')).toBe('| a | b |\n|---|---|\n| 1 | 3 |');
    const csv = 'a,b\n1,2';
    expect(s.setCell(csv, row(csv, 0), col(csv, 1), 'x, y')).toBe('a,b\n1, "x, y"');
    const tabs = 'a\tb\n1\t2';
    expect(s.addRow(tabs, ['3', '4'])).toBe('a\tb\n1\t2\n3\t4');
  });
  it('a line that would be a setting or a rule stays a row', () => {
    for (const text of ['chart: pie', 'x: 1', '- - -']) {
      const next = s.setCell('a\nb', row('a\nb', 0), col('a\nb', 0), text);
      expect(s.parse(next).rows.map((r) => r.cells[0])).toEqual([text]);
    }
    expect(s.setCell('a\nb', row('a\nb', 0), col('a\nb', 0), '---')).toBe('a\n—');
  });
  it('finds a row again after others changed the text', () => {
    const mine = row(SHOP, 1);
    const moved = SHOP.replace('Rice', 'Milk | 1 | 1\nRice');
    expect(lines(s.setCell(moved, mine, col(SHOP, 1), '9'))[3]).toBe('Eggs | 9 | 3');
    expect(lines(s.setCell(SHOP.replace('$3.20', '$4'), mine, col(SHOP, 2), '9'))[2]).toBe('Eggs | $4 | 9');
    expect(s.setCell(SHOP.replace('Eggs | $3.20 | 3\n', ''), mine, col(SHOP, 1), '9')).toBe(null);
    expect(lines(s.setCell(s.moveColumn(SHOP, col(SHOP, 2), 0), row(SHOP, 0), col(SHOP, 2), '9'))[1]).toBe('9 | Rice | $4.50');
  });
  it('never takes another row for one that someone else deleted', () => {
    const code = 'Buy | Qty\nMilk | 1\nBread | 1\nSoap | 2';
    const milk = row(code, 0);
    const without = code.replace('Milk | 1\n', '');
    expect([s.removeRow(without, milk), s.setCell(without, milk, col(code, 0), 'Oat milk')]).toEqual([null, null]);
    expect(s.setCell(code.replace('Milk', 'Oat milk'), milk, col(code, 1), '3')).toBe('Buy | Qty\nOat milk | 3\nBread | 1\nSoap | 2');
    // (The formulas of the others follow meanwhile.)
    const sums = 'Buy | Qty\nMilk | =B3 * 2\nBread | =B4 * 2\nSoap | 2';
    expect(s.removeRow(s.removeRow(sums, row(sums, 0)), row(sums, 0))).toBe(null);
  });
  it('adds, removes and moves rows, and formulas follow', () => {
    const code = 'a\n1\n2\n=A2 + A3\n---\n=sum(A2:A4)';
    expect(s.addRow(code, ['9'], row(code, 0))).toBe('a\n1\n9\n2\n=A2 + A4\n---\n=sum(A2:A5)');
    expect(s.addRow(code, ['9'], null)).toBe('a\n9\n1\n2\n=A3 + A4\n---\n=sum(A3:A5)');
    // (A row at the end belongs to what a total adds up.)
    expect(s.addRow(code, ['9'])).toBe('a\n1\n2\n=A2 + A3\n9\n---\n=sum(A2:A5)');
    expect(s.removeRow(code, row(code, 0))).toBe('a\n2\n=#REF! + A2\n---\n=sum(A2:A3)');
    expect(s.removeRow(code, row(code, 0, true))).toBe('a\n1\n2\n=A2 + A3');
    expect(lines(s.moveRow(code, row(code, 0), 1)).slice(1, 4)).toEqual(['2', '1', '=A3 + A2']);
  });
  it('keeps what a range is about when one of its rows or columns moves', () => {
    const code = 'a\n1\n2\n3\n4\n---\n=sum(A2:A5)\n=sum(A3:A4)';
    const moved = (from, to) => lines(s.moveRow(code, row(code, from), to)).slice(-2);
    expect([moved(0, 3), moved(1, 0), moved(1, 3), moved(0, 2)]).toEqual([['=sum(A2:A5)', '=sum(A2:A3)'], ['=sum(A2:A5)', '=sum(A4:A4)'], ['=sum(A2:A5)', '=sum(A3:A3)'], ['=sum(A2:A5)', '=sum(A2:A3)']]);
    const wide = 'a | b | c | all = sum(A2:C2)\n1 | 2 | 3';
    expect([1, 2, 3].map((to) => shows(s.moveColumn(wide, col(wide, 0), to))[0])).toEqual(['2|1|3|6', '2|3|1|6', '2|3|5|1']);
    const whole = 'a | b | c | d\n1 | 2 | 3\n---\n | | | =sum(A:C) + sum($B:$C)';
    const all = (next) => lines(next).at(-1).replace(/^[\s|]+|[\s|]+$/g, '');
    expect([1, 2].map((to) => all(s.moveColumn(whole, col(whole, 0), to)))).toEqual(['=sum(A:C) + sum($A:$C)', '=sum(A:C) + sum($A:$B)']);
    expect([0, 2].map((i) => all(s.removeColumn(whole, col(whole, i))))).toEqual(['=sum(A:B) + sum($A:$B)', '=sum(A:B) + sum($B:$B)']);
    expect(all(s.addRow(whole, ['5']))).toBe('=sum(A:C) + sum($B:$C)');
  });
  it('takes new rows at the end into the totals, and pushes these down', () => {
    const code = 'a\n1\n2\n---\n=sum(A2:A3)\n=A4 * 2';
    expect(s.fill(code, [row(code, 1)], col(code, 0), [['7'], ['8'], ['9']])).toBe('a\n1\n7\n8\n9\n---\n=sum(A2:A5)\n=A6 * 2');
    expect(s.addRow(code, ['5'], row(code, 0))).toBe('a\n1\n5\n2\n---\n=sum(A2:A4)\n=A5 * 2');
  });
  it('copies a row, whose formulas are about itself then', () => {
    const code = 'a | b\n1 | =A2 * 2 + $A$2\n3 | 4';
    expect(lines(s.copyRow(code, row(code, 0)))[2]).toBe('1 | =A3 * 2 + $A$3');
  });
  it('copies a share of the total, a running total and what is above it', () => {
    const copy = (code, i) => shows(s.copyRow(code, row(code, i)));
    const shares = (total) => `Item | Price | Share\nRice | 10 | =percent(B2/${total})\nEggs | 30 | =percent(B3/${total})\n---\nTotal | =sum`;
    for (const total of ['B$4', 'B4', '$B$4']) expect(copy(shares(total), 0)).toEqual(['Rice|10|20%', 'Rice|10|20%', 'Eggs|30|60%', 'Total|50|']);
    expect(lines(s.copyRow('n | all\n1 | =sum(A$2:A2)\n2 | =sum(A$2:A3)', row('n | all\n1 | =sum(A$2:A2)\n2 | =sum(A$2:A3)', 1))).at(-1)).toBe('2 | =sum(A$2:A4)');
    // (The rate in the first row, which someone pressed: it stays.)
    expect(copy('Price | n\n | 5\n10 | =Price * B2', 1)).toEqual(['|5', '10|50', '10|50']);
  });
  it('moves what a copied formula says about the totals on by the new rows', () => {
    const code = 'Item | Price | Share\nRice | 10 | =percent(B2/B$4)\nEggs | 30 | =percent(B3/B$4)\n---\nTotal | =sum';
    const sheet = s.parse(code);
    const moved = (text, from, to, extra, after) => s.movedBy(sheet, text, from, to, extra, after);
    expect([moved('=percent(B2/B$4)', [2, 2], [3, 2], 1), moved('=percent(B2/B$4)', [2, 2], [3, 2]), moved('=B$2 + 1', [2, 2], [3, 2], 1)]).toEqual(['=percent(B3/B$5)', '=percent(B3/B$4)', '=B$2 + 1']);
    // (Copied under the line; put in after the first row; cut, so it goes on about the same cells.)
    expect([moved('=B4 * 2', [4, 2], [5, 2], 1), moved('=B2 + B$3', [2, 2], [3, 2], 1, 1), moved('=B2 + B4', null, null, 1)]).toEqual(['=B5 * 2', '=B3 + B$4', '=B2 + B5']);
  });
  it('knows what a copied formula is about after the table changed', () => {
    const code = 'Item | Price | Share\nRice | 4 | =B2/$B$4\nEggs | 6 | =B3/$B$4\n---\nTotal | =sum';
    const since = (next, own = '=B2/$B$4') => s.sinceThen(s.parse(code), s.parse(next), [[own]], { rows: [2], left: 2 });
    expect(since(s.addRow(code, ['Milk', '5'], null))).toEqual({ own: [['=B3/$B$5']], from: { rows: [3], left: 2 } });
    expect(since(s.addColumn(code, 0, 'Shop'))).toEqual({ own: [['=C2/$C$4']], from: { rows: [2], left: 3 } });
    expect(since(s.setHead(code, col(code, 1), 'Cost'), '=Price * 2').own).toEqual([['=Cost * 2']]);
    expect(since(code)).toEqual({ own: [['=B2/$B$4']], from: { rows: [2], left: 2 } });
    expect(s.sinceThen(s.parse(code), s.parse(s.addRow(code, ['Milk', '5'], null)), [['=B2']], {}).from).toEqual({});
  });
  it('keeps the totals under the line when the last row goes', () => {
    const code = 'Item | P\na | 1\n---\nTotal | =sum';
    const bare = s.removeRow(code, row(code, 0));
    expect(shows(bare)).toEqual(['Total|0']);
    expect(shows(s.addRow(bare, ['x', '5']))).toEqual(['x|5', 'Total|5']);
  });
  it('finds a short row again when its only word was changed', () => {
    const code = 'Item | Price\nRice\nEggs';
    expect(s.setCell(code.replace('Rice', 'Brown rice'), row(code, 0), col(code, 1), '5')).toBe('Item | Price\nBrown rice | 5\nEggs');
  });
  it('never gives two columns the same name', () => {
    const code = 'Item | Price | Qty | Total = Price * Qty\na | 2 | 3';
    const head = (next) => lines(next)[0];
    expect(head(s.setHead(code, col(code, 2), 'price'))).toBe('Item | Price | price 2 | Total = Price * price 2');
    expect(head(s.setHead(code, col(code, 2), 'Price = Price * 2'))).toBe('Item | Price | Price 2 = Price * 2 | Total = Price * Price 2');
    expect(head(s.addColumn(code, 0, 'Total'))).toBe('Total 2 | Item | Price | Qty | Total = Price * Qty');
    expect(shows(s.setHead(code, col(code, 1), 'Total'))).toEqual(['a|2|3|6']);
  });
  it('keeps a | in a name of a table with commas', () => {
    for (const code of ['a,b\n1,2', 'a\tb\n1\t2', 'a;b\n1;2']) expect(s.parse(s.setHead(code, col(code, 0), 'x|y')).head.cells.map((h) => h.name)).toEqual(['x|y', 'b']);
    for (const code of ['a,b\n1,2', 'a\tb\n1\t2', 'a;b\n1;2'])
      for (const i of [0, 1]) for (const name of ['x, y', 'x; y; z', 'x, y | z']) expect(s.parse(s.setHead(code, col(code, i), name)).head.cells.map((h) => h.name)).toEqual(i ? ['a', name] : [name, 'b']);
    expect(shows('Nail 3", Nail 5"\n1, 2')).toEqual(['1|2']);
  });
  it('keeps an emptied row where there are tabs', () => {
    const code = 'Item\tPrice\nRice\t10\nEggs\t30';
    const bare = s.fill(code, [row(code, 0)], col(code, 0), [['', '']]);
    expect(shows(bare)).toEqual(['|', 'Eggs|30']);
    expect(shows(s.fill(bare, [row(bare, 0)], col(bare, 0), [['Oats', '7']]))).toEqual(['Oats|7', 'Eggs|30']);
  });
  it('adds, removes and moves columns, and everything follows', () => {
    const code = `${SHOP}\n\ny: Price, Qty\nsort: Price, down`;
    expect(lines(s.addColumn(code, 1, 'Shop'))[0]).toBe('Item | Shop | Price | Qty | Total = Price * Qty');
    expect(shows(s.addColumn(code, 1, 'Shop'))[0]).toBe('Rice||$4.50|2|$9.00');
    expect(s.removeColumn(code, col(code, 1))).toBe('Item | Qty | Total = Price * Qty\nRice | 2\nEggs | 3\nTea | 5\n---\nTotal | =sum | =sum\n\ny: Qty');
    expect(shows(s.moveColumn(code, col(code, 3), 0))[3]).toBe('$28.60|Total||10');
    expect(s.removeColumn('a\n1', col('a\n1', 0))).toBe('a\n1');
    const refs = 'a | b | c\n1 | 2 | =A2 + B2';
    expect(lines(s.addColumn(refs, 0, 'new'))[1]).toBe('| | 1 | 2 | =B2 + C2 |');
  });
  it('renames a column everywhere', () => {
    const code = `${SHOP}\n\ny: Price, Qty\nsort: Price, down`;
    expect(s.setHead(code, col(code, 1), 'Unit price')).toBe(code.replace(/Price/g, 'Unit price'));
    expect(lines(s.setHead(code, col(code, 1), '2024'))[0]).toBe('Item | 2024 | Qty | Total = [2024] * Qty');
    expect(lines(s.setHead(code, col(code, 3), 'Total = Price'))[0]).toBe('Item | Price | Qty | Total = Price');
  });
  it('knows sum from a column called Sum', () => {
    const code = 'Sum | Total = Sum * 2 | Max\n1 | | 3\n4\n---\n=sum | =total | =sum\n=Sum * 10 | =Total + 1';
    expect(shows(code)).toEqual(['1|2|3', '4|8|', '5|10|3', '50|11|']);
    expect(s.setHead(code, col(code, 0), 'Cost')).toBe('Cost | Total = Cost * 2 | Max\n1 | | 3\n4\n---\n=sum | =total | =sum\n=Cost * 10 | =Total + 1'.replace('=Cost * 10', '=Sum * 10'));
  });
  it('puts totals under a column and takes them away', () => {
    const code = 'Item | Price\nRice | 2';
    const one = s.setTotal(code, col(code, 1), 'sum');
    expect(one).toBe('Item | Price\nRice | 2\n---\nTotal | =sum');
    expect(s.totalOf(s.parse(one), 1)).toBe('sum');
    expect(s.setTotal(one, col(code, 1), 'average')).toBe('Item | Price\nRice | 2\n---\nTotal | =average');
    expect(s.setTotal(one, col(code, 1), '')).toBe(code);
    expect(s.totalOf(s.parse('a\n1\n---\n=sum(a) * 2'), 0)).toBe('other');
    const bare = 'Item | Price';
    expect(shows(s.addRow(s.setTotal(bare, col(bare, 1), 'sum'), ['a', '3']))).toEqual(['a|3', 'Total|3']);
    const md = '| a | b |\n|---|---|';
    expect(shows(s.addRow(s.setTotal(md, col(md, 1), 'sum'), ['a', '3']))).toEqual(['a|3', 'Total|3']);
  });
  it('fills new rows in the middle, and formulas follow', () => {
    const code = 'a | b\n1 | =A3\n2 | =sum(A2:A3)\n---\n=sum(A2:A3)';
    const cells = [['7', ''], ['8', '']];
    expect(s.fill(code, [], col(code, 0), cells, undefined, row(code, 0))).toBe('a | b\n1 | =A5\n7\n8\n2 | =sum(A2:A5)\n---\n=sum(A2:A5)');
    expect(lines(s.fill(code, [], col(code, 0), cells, undefined, null)).slice(1, 4)).toEqual(['7', '8', '1 | =A5']);
    expect(s.fill(code, [], col(code, 0), cells, undefined, row(code, 1))).toBe(s.fill(code, [], col(code, 0), cells));
  });
  it('takes names in another order, and ones that others have still', () => {
    const code = 'Item | Price | Qty | Total = Price * Qty\na | 2 | 3';
    const head = (names) => lines(s.fillNames(code, col(code, 0), names))[0];
    expect(head(['Item', 'Qty', 'Price'])).toBe('Item | Qty | Price | Total = Price * Qty');
    expect(head(['Price', 'Qty', 'Item'])).toBe('Price | Qty | Item | Total = Price * Qty');
    expect(head(['Item', 'Qty', 'Unit'])).toBe('Item | Qty | Unit | Total = Qty * Unit');
    expect(head(['Item', 'Same', 'Same'])).toBe('Item | Same | Same 2 | Total = Same * Same 2');
  });
  it('fills several cells, with new rows and columns where it takes them', () => {
    expect(s.fill('a | b\n1 | 2', [row('a | b\n1 | 2', 0)], { i: 1, name: 'b' }, [['x', 'y'], ['z', 'w']])).toBe('| a | b | |\n| 1 | x | y |\n| | z | w |');
    expect(lines(s.fill(SHOP, [row(SHOP, 0), row(SHOP, 2)], col(SHOP, 1), [['1', undefined, '7'], ['', '3']])).slice(1, 4)).toEqual(['Rice | 1 | 2 | 7', 'Eggs | $3.20 | 3', 'Tea | | 3']);
  });
  it('sets and takes out settings', () => {
    const one = s.setSetting(SHOP, 'chart', 'pie');
    expect(one).toBe(`${SHOP}\n\nchart: pie`);
    expect(s.setSetting(one, 'chart', 'bars')).toBe(`${SHOP}\n\nchart: bars`);
    expect(s.setSetting(s.setSetting(one, 'y', 'Price'), 'chart', '')).toBe(`${SHOP}\n\ny: Price`);
    expect(s.listOf(s.parse('a, b | c | d\n1|2|3'), 'c, a, b,d, nope')).toEqual(['c', 'a, b', 'd']);
  });
});

describe('other forms', () => {
  it('reads what someone pastes', () => {
    expect(s.pasted('a\tb\nc\td\n')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(s.pasted('| a | b |\n|---|---|\n| c | d |')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(s.pasted('a, b\nc, d')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(s.pasted('Milk, bread and tea\nand something else')).toEqual([['Milk, bread and tea'], ['and something else']]);
    expect(s.pasted('one | two')).toBe(null);
    // (A spreadsheet says that it is one column.)
    expect([s.pasted('Paris, France\nRome, Italy', '<table><tr><td>'), s.pasted('Paris, France\nRome, Italy')]).toEqual([[['Paris, France'], ['Rome, Italy']], [['Paris', 'France'], ['Rome', 'Italy']]]);
    expect(s.pasted('1,200\n3,400')).toEqual([['1,200'], ['3,400']]);
    expect(s.pasted('Milk\t"two\nlines"\t6\nJam\t3\t1')).toEqual([['Milk', 'two lines', '6'], ['Jam', '3', '1']]);
    expect(s.pasted('Shopping\n--------')).toEqual(null);
  });
  it('writes a Markdown table with the results', () => {
    expect(s.toMarkdown(grid(SHOP))).toBe('| Item | Price | Qty | Total |\n| --- | ---: | ---: | ---: |\n| Rice | $4.50 | 2 | $9.00 |\n| Eggs | $3.20 | 3 | $9.60 |\n| Tea | $2 | 5 | $10.00 |\n| Total |  | 10 | $28.60 |');
  });
  it('writes words so that Markdown shows them as they are', () => {
    const cells = ['10*20*30', '__init__.py', '<b>', '&lt;', '$x$', '~x~', '[a](b)', '**b**', 'a|b', 'x\\|y', 'C:\\dir', 'x\\'];
    const code = `a\n${cells.map((c) => c.replace(/\|/g, '\\|')).join('\n')}`;
    expect(s.toMarkdown(grid(code)).split('\n').slice(2).map((l) => l.slice(2, -2))).toEqual(['10\\*20\\*30', '\\_\\_init\\_\\_.py', '\\<b>', '\\&lt;', '\\$x\\$', '\\~x\\~', '[a](b)', '**b**', 'a\\|b', 'x\\\\\\|y', 'C:\\dir', 'x\\']);
  });
  it('writes any of them in no time', () => {
    const begin = performance.now();
    for (const sign of '\\*`[_$<&~"|(') s.toMarkdown(grid(`a\n${sign.repeat(60000)}`));
    expect(performance.now() - begin).toBeLessThan(1500);
  });
});

describe('whatever someone types', () => {
  // A table keeps its shape and every other cell through any change, made on any kind of table.
  const random = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const PIECES = ['a', 'B', '7', '$3.50', '|', '\\', '"', ',', ';', '=', '-', '---', ':', '#', ' ', 'sum', '(', ')', '１', '—', 'chart: x', "'", '[', ']', '%', '\t', '```'];
  it('a cell says what was typed in it', () => {
    const next = random(7);
    const pick = (list) => list[Math.floor(next() * list.length)];
    for (let k = 0; k < 4000; k++) {
      const code = pick([SHOP, '| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |', 'a,b\n1,2\n3,4', 'a;b\n1;2', 'a\tb\n1\t2', 'a\n1\n2', '| | b |\n|1|\n||2|']);
      const typed = Array.from({ length: 1 + Math.floor(next() * 5) }, () => pick(PIECES)).join('').replace(/\t/g, ' ').trim();
      const was = s.parse(code);
      const i = Math.floor(next() * was.rows.length);
      const c = Math.floor(next() * was.width);
      const now = s.parse(s.setCell(code, s.rowAt(was, i), s.colAt(was, c), typed));
      const cells = (sheet) => [...sheet.rows, ...sheet.foot].map((r) => Array.from({ length: sheet.width }, (_, n) => r.cells[n] || ''));
      const want = cells(was);
      // (Dashes alone in a row would be the line over the totals.)
      const alone = want[i].every((text, n) => !text || n === c) && /---/.test(typed) && /^[-\s:]+$/.test(typed);
      want[i][c] = alone ? typed.replace(/-{3,}/g, '—') : typed;
      expect([code, typed, now.width, cells(now)]).toEqual([code, typed, was.width, want]);
      expect(now.head.cells).toEqual(was.head.cells);
      expect(() => s.compute(now)).not.toThrow();
    }
  });
});
