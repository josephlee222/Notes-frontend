import { describe, expect, it } from 'vitest';
import { chartOf, dayTicks, endsOf, firstOf, isWhole, placesIn, plotsOf, rangeOf, readType, stackOf, textOf, thin, ticks, totalText, TYPES, writeType } from './chartdata.js';
import { readNumber } from './numbers.js';
import { compute, order, parse, sortOf } from './sheet.js';

const gridOf = (code) => compute(parse(code));
/** The chart of lines of a table, with settings: chart(['a | b', '1 | 2'], 'x: a'). */
const chart = (rows, settings = '', options) => chartOf(gridOf(`${rows.join('\n')}\n\n${settings}`), options);
const labels = ({ points }) => points.map(({ label }) => label);
const values = ({ series }) => series.map((one) => one.values.map((v) => (v ? v.n : null)));
const names = ({ series }) => series.map(({ name }) => name);
const codes = ({ notes }) => notes.map(({ code }) => code);
const day = (text) => readNumber(text).n;

const money = ['Month | Rent | Food | Weight', 'Jan | $1,200 | $340 | 70 kg', 'Feb | $1,200 | $410 | 71 kg', 'Mar | $1,250 | $385 | 69 kg'];

describe('the kind of chart', () => {
  it('reads what people write', () => {
    for (const type of TYPES) expect(readType(type)).toEqual({ type, stacked: false });
    const read = { column: 'columns', 'Bar chart': 'bars', LINES: 'line', 'ｌｉｎｅ': 'line', donut: 'pie', Doughnut: 'pie', scatter: 'dots', 'scatter plot': 'dots', points: 'dots', 'horizontal bars': 'bars', 'horizontal columns': 'bars', 'vertical bars': 'columns' };
    for (const [text, type] of Object.entries(read)) expect(readType(text).type, text).toBe(type);
  });

  it('knows stacked before and after it, where it means something', () => {
    expect(readType('stacked bars')).toEqual({ type: 'bars', stacked: true });
    expect(readType('Area, stacked')).toEqual({ type: 'area', stacked: true });
    expect(readType('stacked')).toEqual({ type: 'columns', stacked: true });
    expect(readType('stacked line')).toEqual({ type: 'line', stacked: false });
    expect(writeType('bars', true)).toBe('stacked bars');
    expect(writeType('pie', true)).toBe('pie');
  });

  it('falls back on the usual one', () => {
    expect(readType('fancy', 'line').type).toBe('line');
    expect(readType(undefined).type).toBe('columns');
    expect(chart(money, '', { type: 'area' }).type).toBe('area');
    expect(chart(money, 'chart: pie', { type: 'area' }).type).toBe('pie');
  });
});

describe('which columns', () => {
  it('takes the first words as labels and what counts the same as the first numbers', () => {
    const made = chart(money);
    expect(made.x).toMatchObject({ col: 0, name: 'Month', kind: 'text' });
    expect(names(made)).toEqual(['Rent', 'Food']);
    expect(labels(made)).toEqual(['Jan', 'Feb', 'Mar']);
    expect(values(made)).toEqual([[1200, 1200, 1250], [340, 410, 385]]);
    expect(made.usual).toEqual({ x: 0, y: [1, 2] });
  });

  it('follows the settings, whatever their case, in the order they have', () => {
    expect(names(chart(money, 'y: weight, RENT'))).toEqual(['Weight', 'Rent']);
    expect(names(chart(['A | Rent, all | B', 'x | 1 | 2'], 'y: B, Rent, all'))).toEqual(['B', 'Rent, all']);
    expect(chart(money, 'x: Food\ny: Rent, Food')).toMatchObject({ x: { name: 'Food' }, series: [{ name: 'Rent' }] });
    expect(chart(money, 'x: row numbers').x).toMatchObject({ col: -1, kind: 'rows' });
    expect(labels(chart(money, 'x: row numbers'))).toEqual(['1', '2', '3']);
  });

  it('forgets names that are nowhere, but not a column that has no numbers yet', () => {
    expect(names(chart(money, 'x: Nope\ny: Nope'))).toEqual(['Rent', 'Food']);
    expect(chart([...money, 'Apr | | | '], 'y: Month')).toMatchObject({ series: [], empty: 'numbers' });
  });

  it('takes years and steps as labels when there is nothing else', () => {
    expect(chart(['Year | Sales', '2020 | 5', '2021 | 9']).x).toMatchObject({ col: 0, years: true });
    expect(chart(['Year | Sales | Remarks', '2020 | 5 | good', '2021 | 9 | better']).x.col).toBe(0);
    expect(chart(['Round | Score', '1 | 5', '2 | 9', '3 | 9']).x).toMatchObject({ col: 0, years: false });
    expect(chart(['Width | Height', '14 | 5', '3 | 9', '8 | 9']).x.col).toBe(-1);
    expect(chart(['Score', '1', '2', '3'])).toMatchObject({ x: { col: -1 }, series: [{ name: 'Score' }] });
  });

  it('takes months, hours and other counted things at the left as labels', () => {
    const month = chart(['月 | 収入 | 食費', '1月 | ¥280,000 | ¥42,300', '2月 | ¥281,000 | ¥39,800']);
    expect(month.x).toMatchObject({ name: '月', kind: 'number' });
    expect(labels(month)).toEqual(['1月', '2月']);
    expect(names(month)).toEqual(['収入', '食費']);
    expect(names(chart(['月 | 食費 | メモ', '1月 | ¥42,300 | 旅行', '2月 | ¥39,800 | ']))).toEqual(['食費']);
    expect(chart(['Time | Temperature', '8am | 14 °C', '12pm | 19 °C', '1pm | 22 °C']).x.name).toBe('Time');
    expect(chart(['Distance | Time', '5 km | 24 min', '10 km | 51 min']).x.name).toBe('Distance');
    // But not when the names are further on.
    expect(chart(['Price | Item | Qty', '$3 | Pen | 4', '$5 | Book | 2']).x.name).toBe('Item');
  });

  it('keeps months and hours in the order of the rows, and years on their scale', () => {
    const winter = ['月 | 支出', '11月 | ¥300', '12月 | ¥500', '1月 | ¥400'];
    expect(labels(chart(winter, 'chart: line'))).toEqual(['11月', '12月', '1月']);
    expect(chart(winter, 'chart: line').scaled).toBe(false);
    expect(labels(chart(['年 | 支出', '2023年 | ¥300', '2020年 | ¥500', '2022年 | ¥400'], 'chart: line'))).toEqual(['2020年', '2022年', '2023年']);
    expect(chart(['年 | 支出', '2023年 | ¥300', '2020年 | ¥500'], 'chart: line').x.years).toBe(true);
  });

  it('keeps a second December apart, but adds up the shops of a month', () => {
    expect(labels(chart(['月 | 体重', '12月 | 72.4 kg', '1月 | 72.9 kg', '2月 | 72.1 kg', '12月 | 71.0 kg'], 'chart: line'))).toEqual(['12月', '1月', '2月', '12月']);
    const shops = chart(['店舗 | 月 | 売上', '渋谷店 | 1月 | 100円', '渋谷店 | 2月 | 200円', '新宿店 | 1月 | 300円', '新宿店 | 2月 | 400円'], 'x: 月');
    expect([labels(shops), values(shops)]).toEqual([['1月', '2月'], [[400, 600]]]);
  });

  it('draws no row numbers and years beside the values', () => {
    expect(names(chart(['項目 | 引き落とし日 | 金額', '家賃 | 25日 | 82,000円', '電気 | 10日 | 6,400円']))).toEqual(['金額']);
    expect(names(chart(['順位 | チーム | 勝点', '1位 | 川崎 | 68', '2位 | 横浜 | 64', '3位 | 広島 | 59']))).toEqual(['勝点']);
    // (78点 is a score, and 勤務日数 counts days.)
    expect(names(chart(['名前 | 点数 | 順位', '田中 | 78点 | 2位', '佐藤 | 92点 | 1位']))).toEqual(['点数']);
    expect(names(chart(['名前 | 勤務日数 | 残業', '田中 | 20日 | 12時間', '佐藤 | 18日 | 5時間']))).toEqual(['勤務日数']);
    expect(names(chart(['Film | Year | Rating', 'Heat | 1995 | 8.3', 'Up | 2009 | 8.2']))).toEqual(['Rating']);
    expect(names(chart(['# | Team | Points', '1 | Reds | 40', '2 | Blues | 38', '3 | Greens | 31']))).toEqual(['Points']);
    // But numbers that only look like years, and the only ones there are.
    expect(names(chart(['Day | Calories | Protein', 'Mon | 1850 | 90', 'Tue | 2100 | 110']))).toEqual(['Calories', 'Protein']);
    expect(names(chart(['Film | Year', 'Heat | 1995', 'Up | 2009']))).toEqual(['Year']);
  });

  it('calls columns without a name of their own by their letter', () => {
    const rows = ['A thing | | Price | Price', 'x | 1 | 2 | 3'];
    expect(chart(rows).columns.map(({ ref }) => ref)).toEqual(['A thing', 'B', 'Price', 'D']);
    expect(chart(rows, 'y: B, D').series.map(({ col }) => col)).toEqual([1, 3]);
  });

  it('sees that 1st, 2nd and 3rd are words, and that a day and two days count the same', () => {
    expect(chart(['Place | Points', '1st | 9', '2nd | 7', '3rd | 4', '4th | 1'])).toMatchObject({ x: { col: 0, kind: 'text' }, series: [{ name: 'Points' }] });
    const days = chart(['Trip | Time', 'a | 1 day', 'b | 2 days', 'c | 5 days']);
    expect(values(days)).toEqual([[1, 2, 5]]);
    expect(days.series[0].values.map((v) => textOf(days.series[0], v))).toEqual(['1 day', '2 days', '5 days']);
  });

  it('gives each column a colour that stays when others go', () => {
    const slots = (settings) => chart(money, settings).series.map(({ slot }) => slot);
    expect(slots('')).toEqual([0, 1]);
    expect(slots('y: Food')).toEqual([1]);
    expect(slots('y: Weight, Rent')).toEqual([2, 0]);
  });

  it('draws eight columns at most, each in another colour', () => {
    const rows = [`x | ${'abcdefghij'.split('').join(' | ')}`, 'one | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10'];
    const made = chart(rows);
    expect(names(made).join('')).toBe('abcdefgh');
    expect(made.notes).toEqual([{ code: 'series', n: 8, all: 10 }]);
    expect(chart(rows, 'y: a, i').series.map(({ slot }) => slot)).toEqual([0, 1]);
  });
});

describe('the points', () => {
  it('leaves out totals and empty rows, and keeps gaps', () => {
    const made = chart(['Month | Rent', 'Jan | 5', 'Feb | ', 'Mar | =1/0', ' | ', '---', 'Total | =sum']);
    expect(labels(made)).toEqual(['Jan', 'Feb', 'Mar']);
    expect(values(made)).toEqual([[5, null, null]]);
  });

  it('leaves out subtotals and what they make together', () => {
    const drawn = (...rows) => labels(chart(['Item | Cost', ...rows], 'chart: pie'));
    expect(drawn('Design | $1,200', 'Hosting | $240', 'Subtotal | $1,440', 'Tax 10% | $144', 'Total | $1,584')).toEqual(['Design', 'Hosting', 'Tax 10%']);
    expect(drawn('a | 1', 'b | 2', 'Subtotal | 3', 'c | 4', 'd | 5', 'Subtotal | 9', 'Total | 12')).toEqual(['a', 'b', 'c', 'd']);
    expect(labels(chart(['Shop | Units | Rating', 'A | 100 | 4.1', 'B | 95 | 4.4', 'Total | 195 | 4.2']))).toEqual(['A', 'B']);
    expect(chart(['Day | Km', '2026-01-01 | 5', '2026-01-02 | 7', 'Total | 12'], 'chart: line').notes.map(({ code }) => code)).toEqual(['total']);
    // (A name with total in it that adds up nothing.)
    expect(labels(chart(['Fund | Fees', 'Equity | 5', 'Total market | 10']))).toEqual(['Equity', 'Total market']);
  });

  it('leaves out a total among the rows, and says so', () => {
    const rows = ['What | Cost', 'Hotel | $420', 'Flight | $310', 'Food | $180'];
    for (const total of ['Total | $910', '**Total** | =sum', '合計： | =sum()']) {
      const made = chart([...rows, total], 'chart: pie');
      expect(made.total.n, total).toBe(910);
      expect(codes(made)).toEqual(['total']);
    }
    // One that is something else stays.
    expect(labels(chart([...rows, 'Total | $1,000']))).toHaveLength(4);
    // Also when the rows are sorted.
    const grid = gridOf([...rows, 'Total | $910'].join('\n'));
    expect(labels(chartOf(grid, { order: [3, 0, 1, 2] }))).toEqual(['Hotel', 'Flight', 'Food']);
  });

  it('keeps to the order of the rows', () => {
    const grid = gridOf('Item | Price\na | 2\nb | 3\nc | 1\n\nsort: Price, down');
    expect(labels(chartOf(grid, { order: order(grid, sortOf(grid.sheet)) }))).toEqual(['b', 'a', 'c']);
  });

  it('adds rows with the same label together, and says so', () => {
    const rows = ['What | Cost', 'Food | $20.50', 'Bus | $3', 'food | $35', ' | $1', ' | $2'];
    for (const type of ['columns', 'bars', 'line', 'area']) {
      const made = chart(rows, `chart: ${type}`);
      expect(labels(made)).toEqual(['Food', 'Bus', '', '']);
      expect(values(made)).toEqual([[55.5, 3, 1, 2]]);
      expect(codes(made)).toEqual(['added']);
      expect(textOf(made.series[0], made.series[0].values[0])).toBe('$55.50');
    }
  });

  it('keeps them apart for percentages and dots', () => {
    const made = chart(['What | Growth', 'a | 10%', 'a | 20%']);
    expect(values(made)).toEqual([[0.1, 0.2]]);
    expect(codes(made)).toEqual([]);
    expect(values(chart(['X | Y', '1 | 5', '1 | 6', '2 | 7'], 'chart: dots'))).toEqual([[5, 6, 7]]);
  });

  it('doesn’t add up temperatures, speeds and prices for each kilo', () => {
    for (const unit of [' °C', ' km/h', '度', ' bpm']) expect(labels(chart(['City | High', `Paris | 21${unit}`, `Paris | 23${unit}`])), unit).toEqual(['Paris', 'Paris']);
    expect(labels(chart(['City | Rain', 'Paris | 21 mm', 'Paris | 23 mm']))).toEqual(['Paris']);
  });

  it('puts days and numbers where they belong for lines, but not for columns', () => {
    const rows = ['Day | Steps', '2026-12-03 | 5', '2026-12-01 | 4', 'soon | 9', '2026-12-10 | 6', '2026-12-01 | 1'];
    const line = chart(rows, 'chart: line');
    expect(line.scaled).toBe(true);
    expect(line.points.map(({ at }) => at)).toEqual(['2026-12-01', '2026-12-03', '2026-12-10'].map(day));
    expect(values(line)).toEqual([[5, 5, 6]]);
    expect(line.notes).toEqual([{ code: 'added' }, { code: 'lost', n: 1, kind: 'date' }]);
    const columns = chart(rows, 'chart: columns');
    expect(columns.scaled).toBe(false);
    expect(labels(columns)).toEqual(['2026-12-03', '2026-12-01', 'soon', '2026-12-10']);
    expect(chart(['Km | Time', '10 | 50', '5 | 24'], 'chart: line\nx: Km').points.map(({ at }) => at)).toEqual([5, 10]);
  });

  it('gives dots numbers or days to go by', () => {
    expect(codes(chart(['City | People', 'Rome | 4', 'Oslo | 2'], 'chart: dots'))).toEqual(['words']);
    const rows = ['Name | Height | Weight', 'Ann | 162 cm | 58 kg', 'Bob | 180 cm | 82 kg'];
    const made = chart(rows, 'chart: dots');
    expect(made).toMatchObject({ x: { name: 'Height' }, series: [{ name: 'Weight' }], scaled: true, notes: [] });
    expect(made.points.map(({ name }) => name)).toEqual(['Ann', 'Bob']);
    expect(chart(rows, 'chart: dots\nx: Name').notes).toEqual([{ code: 'words', name: 'Name', used: 'Height' }]);
    expect(chart(['Name | Height', 'Ann | 162', 'Bob | 180'], 'chart: dots')).toMatchObject({ x: { col: -1 }, points: [{ at: 1 }, { at: 2 }] });
    expect(chart(['Day | Height', '2026-12-01 | 162'], 'chart: dots').x.name).toBe('Day');
  });

  it('leaves out numbers that count something else, and says so', () => {
    const made = chart(['What | Cost', 'a | $5', 'b | $7', 'c | 3 kg', 'd | 4']);
    expect(values(made)).toEqual([[5, 7, null, 4]]);
    expect(made.notes).toEqual([{ code: 'unit', n: 1 }]);
    expect(textOf(made.series[0], made.series[0].values[3])).toBe('$4');
  });

  it('writes results the way their column shows them', () => {
    const made = chart(['What | Cost | Each = Cost / 3', 'a | $1 | ', 'b | $3 | '], 'y: Each');
    expect(made.series[0].values.map((v) => textOf(made.series[0], v))).toEqual(['$0.33', '$1.00']);
  });

  it('says when there is nothing to draw', () => {
    expect(chart(['Item | Price', 'Rice | ']).empty).toBe('numbers');
    expect(chart(['Item | Price']).empty).toBe('numbers');
    expect(chartOf(gridOf('chart: pie')).empty).toBe('numbers');
    expect(chart(['Item | Price', 'Rice | 0']).empty).toBe('');
  });
});

describe('pies', () => {
  it('has the largest parts, and the others together', () => {
    const made = chart(['What | Cost | Other', ...[5, 40, 10, 20, 8, 7, 6, 4].map((n, i) => `${'abcdefgh'[i]} | $${n} | 1`)], 'chart: pie\ny: Cost, Other');
    expect(names(made)).toEqual(['Cost']);
    expect(made.parts.map(({ label, n, slot }) => [label, n, slot])).toEqual([['b', 40, 0], ['d', 20, 1], ['c', 10, 2], ['e', 8, 3], ['f', 7, 4], ['', 15, -1]]);
    expect(made.parts.at(-1).count).toBe(3);
    expect(made.parts.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1);
    expect(textOf(made.series[0], made.total)).toBe('$100');
  });

  it('shows six parts when there are six', () => {
    const made = chart(['What | Cost', ...'abcdef'.split('').map((l) => `${l} | 1`)], 'chart: pie');
    expect(made.parts.map(({ label }) => label).join('')).toBe('abcdef');
  });

  it('can’t show what is below zero', () => {
    const made = chart(['What | Cost', 'a | 5', 'b | -2', 'c | 0'], 'chart: pie');
    expect(made.parts.map(({ label }) => label)).toEqual(['a']);
    expect(made.notes).toEqual([{ code: 'negative', n: 1 }]);
    expect(chart(['What | Cost', 'a | -5'], 'chart: pie').empty).toBe('positive');
  });
});

describe('scales', () => {
  it('has a plot for each unit', () => {
    const { series } = chart(money, 'y: Rent, Weight, Food');
    expect(plotsOf(series).map((plot) => names(plot))).toEqual([['Rent', 'Food'], ['Weight']]);
  });

  it('gives plain numbers of very different size a plot each, unless they are stacked', () => {
    const rows = ['Year | Visitors | Members', '2023 | 48,000 | 250', '2024 | 61,000 | 610'];
    expect(plotsOf(chart(rows).series).map((plot) => names(plot))).toEqual([['Visitors'], ['Members']]);
    expect(plotsOf(chart(rows).series, true)).toHaveLength(1);
    expect(chart(rows, 'chart: stacked columns').stacked).toBe(true);
    // The same unit is there to be compared.
    expect(plotsOf(chart(['What | Rent | Coffee', 'Jan | $2,850 | $42']).series)).toHaveLength(1);
  });

  it('puts what is above zero on top of each other, and hangs the rest under it', () => {
    const { series, stacked } = chart(['x | a | b | c', '1st | 5 | -2 | 3', '2nd | | 4 | -1'], 'chart: stacked');
    expect(stacked).toBe(true);
    expect(stackOf(series)).toEqual([[[0, 5], null], [[0, -2], [0, 4]], [[5, 8], [0, -1]]]);
    expect(rangeOf(series, { stacked })).toEqual([-2, 8]);
    expect(totalText(series, 0)).toBe('6');
  });

  it('stacks only what can be', () => {
    expect(chart(money, 'chart: stacked columns\ny: Rent')).toMatchObject({ stacked: false, stacks: false });
    expect(chart(money, 'chart: stacked columns\ny: Rent, Weight')).toMatchObject({ stacked: false, stacks: false });
    const below = chart(['x | a | b', 'q | 5 | -2', 'r | 3 | 4'], 'chart: stacked area');
    expect(below).toMatchObject({ stacked: false, stacks: true });
    expect(codes(below)).toEqual(['stack']);
  });

  it('starts at zero, except for lines far away from it', () => {
    const { series } = chart(['Day | Weight', 'a | 70', 'b | 72']);
    expect(rangeOf(series)).toEqual([0, 72]);
    expect(rangeOf(series, { zero: 0.6 })).toEqual([70, 72]);
    expect(rangeOf(chart(['Day | Weight', 'a | 7', 'b | 72']).series, { zero: 0.6 })).toEqual([0, 72]);
    expect(rangeOf(chart(['Day | Weight', 'a | 5', 'b | 5']).series, { zero: 0.6 })).toEqual([0, 5]);
    expect(rangeOf(chart(['Day | Weight', 'a | -70', 'b | -72']).series, { zero: 0.6 })).toEqual([-72, -70]);
    expect(rangeOf([])).toEqual([0, 0]);
  });

  it('has round numbers on its axes', () => {
    expect(ticks(0, 97)).toEqual([0, 25, 50, 75, 100]);
    expect(ticks(0, 1250)).toEqual([0, 500, 1000, 1500]);
    expect(ticks(-600, 620, 4.4)).toEqual([-750, -500, -250, 0, 250, 500, 750]);
    expect(ticks(0, 0.0003, 3)).toEqual([0, 0.0001, 0.0002, 0.0003]);
    expect(ticks(0, 0.12, 3)).toEqual([0, 0.05, 0.1, 0.15]);
    expect(ticks(0, 12_000_000, 3)).toEqual([0, 5_000_000, 10_000_000, 15_000_000]);
    expect(ticks(70, 72, 4)).toEqual([70, 70.5, 71, 71.5, 72]);
    expect(ticks(0, 0)).toEqual([0, 1]);
    expect(ticks(0, 2, 4, 1)).toEqual([0, 1, 2]);
    expect(ticks(0, 9, 4, 1)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('always reaches around what it shows, in a few steps', () => {
    for (let i = 0; i < 2000; i++) {
      const size = 10 ** ((i % 24) - 8);
      const [a, b] = [((i * 7919) % 1000) - (i % 3 ? 0 : 500), ((i * 104729) % 1000) - (i % 5 ? 0 : 500)].map((n) => n * size);
      const [min, max] = [Math.min(a, b), Math.max(a, b)];
      const list = ticks(min, max, 1 + (i % 7));
      expect(list.length).toBeGreaterThan(1);
      expect(list.length).toBeLessThan(12);
      if (min < max) expect(list[0] <= min + size * 1e-6 && list.at(-1) >= max - size * 1e-6, `${min} ${max}: ${list}`).toBe(true);
    }
  });

  it('knows how many decimals a step needs', () => {
    expect([1, 500, 0.5, 2.5, 0.25, 0.0002, 1e-7].map(placesIn)).toEqual([0, 0, 1, 1, 2, 4, 7]);
  });

  it('needs no halves between whole numbers', () => {
    expect(isWhole(chart(['x | n', 'a | 1', 'b | 3']).series)).toBe(true);
    expect(isWhole(chart(['x | n', 'a | 1', 'b | 3.5']).series)).toBe(false);
    expect(isWhole(chart(['x | n', 'a | 100%']).series)).toBe(false);
  });

  it('writes days, weeks, months or years under a time', () => {
    const between = (a, b, most) => {
      const { step, values: list } = dayTicks(day(a), day(b), most);
      return [step, ...list.map((n) => new Date(n * 86400000).toISOString().slice(0, 10))];
    };
    expect(between('2026-12-01', '2026-12-04', 6)).toEqual(['day', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
    expect(between('2026-10-20', '2026-11-16', 6)).toEqual(['day', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16']);
    expect(between('2026-01-01', '2026-06-01', 6)).toEqual(['month', '2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01']);
    expect(between('2025-02-11', '2026-08-01', 6)).toEqual(['month', '2025-04-01', '2025-07-01', '2025-10-01', '2026-01-01', '2026-04-01', '2026-07-01']);
    expect(between('1999-05-01', '2026-08-01', 6)[0]).toBe('year');
    expect(between('2026-01-05', '2026-02-20', 2)).toHaveLength(3);
    for (const n of [0, 1, 5, 40, 90, 500, 4000, 60000]) for (const most of [2, 4, 8]) {
      const { values: list } = dayTicks(20000, 20000 + n, most);
      expect(list.length, `${n} days`).toBeGreaterThan(0);
      expect(list.length, `${n} days`).toBeLessThan(most + 3);
      expect(list.every((at) => at >= 20000 && at <= 20000 + n)).toBe(true);
    }
  });
});

describe('big tables', () => {
  it('thins a line without losing a peak or a gap', () => {
    const list = Array.from({ length: 5000 }, (_, i) => (i === 3210 ? 999 : i === 1234 ? null : i % 7));
    const keep = thin([list], 200);
    expect(keep.length).toBeLessThan(500);
    expect(keep).toContain(3210);
    expect(keep).toContain(1234);
    expect([keep[0], keep.at(-1)]).toEqual([0, 4999]);
    expect(keep.every((n, i) => !i || n > keep[i - 1])).toBe(true);
    expect(thin([[1, 2, 3]], 200)).toEqual([0, 1, 2]);
    expect(thin([], 200)).toEqual([]);
  });

  it('draws the first ones and says so', () => {
    const made = chart(['x | n', ...Array.from({ length: 30 }, (_, i) => `r${i} | ${i}`)]);
    const some = firstOf(made, 10);
    expect(some.points).toHaveLength(10);
    expect(some.series[0].values).toHaveLength(10);
    expect(some.notes).toEqual([{ code: 'first', n: 10, all: 30 }]);
    expect(firstOf(made, 30)).toBe(made);
  });

  it('finds the lowest and the highest', () => {
    const { series } = chart(money);
    expect(endsOf(series).map(({ series: one, i, value }) => [one.name, i, value.n])).toEqual([['Food', 0, 340], ['Rent', 2, 1250]]);
    expect(endsOf([])).toBe(null);
  });

  it('takes no time over long, hostile settings', () => {
    const long = 'a,'.repeat(50_000);
    const start = performance.now();
    chart(['a | b', 'x | 1'], `y: ${long}\nx: ${long}\nchart: ${long}`);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
