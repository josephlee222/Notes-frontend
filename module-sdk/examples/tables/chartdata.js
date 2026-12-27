// What a chart of a table shows: which columns, over which labels, on which scale. Plain functions of the table (compute()
// of sheet.js), without a page, so chartdata.test.js can test them; chart.js draws the answer. Three settings steer it:
//
//   chart: stacked columns     columns, bars, line, area, pie or dots
//   x: Month                   the column with the labels, or "row numbers"
//   y: Rent, Food              the columns to draw
import { isTotal, letterOf, nameKey, outcomes } from './formula.js';
import { number, round, tidy, writeNumber } from './numbers.js';
import { listOf } from './sheet.js';
import { isMoney, isPlain, NONE, PERCENT, sameUnit } from './units.js';

export const TYPES = ['columns', 'bars', 'line', 'area', 'pie', 'dots'];
const STACKS = ['columns', 'bars', 'area'];
/** What `x` says when there is no column with labels. */
export const ROWS = 'row numbers';
// More colours than this can't be told apart, and more parts of a ring can't be compared.
export const MOST_SERIES = 8;
const MOST_PARTS = 6;

// ---- Settings --------------------------------------------------------------------------------------------------------

const WORDS = {
  columns: /^(columns?|cols?|histogram)$/,
  bars: /^bars?$/,
  line: /^lines?$/,
  area: /^areas?$/,
  pie: /^(pies?|donuts?|doughnuts?|rings?)$/,
  dots: /^(dots?|points?|scatter|scatterplot)$/,
};
/** "Stacked bar chart" -> { type: 'bars', stacked: true }. usual: the type when it names none. */
export function readType(setting, usual = 'columns') {
  const words = nameKey((setting || '').slice(0, 100)).split(/[^a-z]+/);
  let type = words.map((word) => TYPES.find((name) => WORDS[name].test(word))).find(Boolean) || (words.includes('horizontal') ? 'bars' : usual);
  if (type === 'columns' && words.includes('horizontal')) type = 'bars';
  if (type === 'bars' && words.includes('vertical')) type = 'columns';
  return { type, stacked: words.some((word) => /^stack(ed)?$/.test(word)) && STACKS.includes(type) };
}
export const writeType = (type, stacked) => (stacked && STACKS.includes(type) ? `stacked ${type}` : type);

/** What settings call each column: its name, or its letter when it has none of its own. */
function refsOf(grid) {
  const seen = new Set(['', ROWS]);
  return grid.cols.map(({ name }, i) => {
    const key = nameKey(name);
    if (seen.has(key)) return letterOf(i);
    seen.add(key);
    return name;
  });
}
/** The columns a setting names, in its order. */
function named(grid, refs, text) {
  const setting = text.slice(0, 4000);
  const at = (key) => refs.findIndex((ref) => nameKey(ref) === key);
  const byName = listOf(grid.sheet, setting).map((name) => at(nameKey(name)));
  // (Letters of columns without a name.)
  const byLetter = refs.map((ref, i) => (nameKey(ref) !== nameKey(grid.cols[i].name) ? i : -1)).filter((i) => i >= 0 && setting.split(',').some((word) => nameKey(word) === nameKey(refs[i])));
  return [...new Set([...byName, ...byLetter])].filter((i) => i >= 0);
}

// ---- Which columns ---------------------------------------------------------------------------------------------------

const isNumber = (v) => !!v && typeof v === 'object' && !v.unit.date && Number.isFinite(v.n);
// Two temperatures don't add up to one, and neither do two speeds or prices per kilo.
const LEVEL = /^\s?(?:°[cf]?|℃|℉|度|bpm|mph|kph|hpa|dba?|.+\/.+)$/i;
const isDay = (v) => !!v && typeof v === 'object' && !!v.unit.date && Number.isFinite(v.n);

/** What a column has: 'number', 'date' or 'text'. Numbers of which half count something else than the first ("2 cups,
 *  300 g") can't be compared, so they are words. */
function kindOf(grid, col) {
  const { kind, unit } = grid.cols[col];
  if (kind !== 'number') return kind;
  const all = grid.rows.map((row) => row[col].v).filter((v) => isNumber(v) && !isPlain(v.unit));
  return all.length > 1 && all.filter((v) => sameUnit(v.unit, unit)).length * 2 <= all.length ? 'text' : 'number';
}
/** The numbers of a column that only counts on, without a unit and each a different one, or null. */
function counting(grid, col, units = false) {
  const all = grid.rows.filter((row) => !isTotal(row[col].text)).map((row) => row[col].v).filter((v) => v != null && v !== '');
  if (!all.length || !all.every((v) => isNumber(v) && (isPlain(v.unit) || (units && !isMoney(v.unit) && sameUnit(v.unit, all[0].unit))) && Number.isInteger(v.n))) return null;
  const list = all.map((v) => v.n).sort((a, b) => a - b);
  return list.some((n, i) => i && n === list[i - 1]) ? null : list;
}
const isYears = (list) => !!list && list[0] >= 1800 && list.at(-1) <= 2200;
const isSteps = (list) => !!list && list.length > 1 && list.every((n, i) => i < 2 || n - list[i - 1] === list[1] - list[0]);

// Units of the calendar and the clock.
const WHEN = /^\s?(?:[年月日週周時时點点号號代]|年度|年代|月份|[ap]m|a\.m|p\.m)$/i;
const isWhen = ({ after }) => WHEN.test(after);
// (A column that says when something is due. 78点 is a score as well, and 勤務日数 counts days.)
const isMoment = ({ name, unit }) => isWhen(unit) && !/[点點]/.test(unit.after) && !/[数數]/.test(name);
const YEAR = /\b(?:years?|yr|born|released?|founded|built|since|jahr|année|año)\b|年/i;
const areYears = (grid, col) => grid.rows.every((row) => row[col].v == null || (isNumber(row[col].v) && row[col].v.n >= 1800 && row[col].v.n <= 2200));
/** Whether each number of a column is another one. */
function isApart(grid, col) {
  const all = grid.rows.map((row) => row[col].text).filter(Boolean);
  return new Set(all).size === all.length;
}

/** The column with the labels when `x` doesn't say, or -1 for row numbers. taken: the columns `y` asks for. */
function usualX(grid, kinds, type, numbers, taken) {
  const free = numbers.filter((i) => !taken.includes(i));
  if (type === 'dots') {
    const day = kinds.indexOf('date');
    return day >= 0 ? day : numbers.length > 1 && free.length ? free[0] : -1;
  }
  const years = (i) => numbers.length > 1 && free.includes(i) && isYears(counting(grid, i));
  // Years at the very left are labels, too, also when there are words further on ("Year | Sales | Remarks").
  if (years(0)) return 0;
  // The first column says when or which row it is, and counts something else than what comes after it: "1月 | ¥42,300", "8am | 17 °C".
  const names = numbers.length > 1 && free.includes(0) && !isPlain(grid.cols[0].unit) && (isApart(grid, 0) || isWhen(grid.cols[0].unit)) && numbers.some((i) => !sameUnit(grid.cols[i].unit, grid.cols[0].unit));
  if (names && isWhen(grid.cols[0].unit)) return 0;
  const words = kinds.findIndex((kind, i) => kind !== 'number' && grid.rows.some((row) => row[i].text));
  if (words >= 0) return words;
  if (names) return 0;
  const [first] = numbers;
  return numbers.length > 1 && free.includes(first) && (years(first) || isSteps(counting(grid, first))) ? first : -1;
}
/** The columns to draw when `y` doesn't say: every one that counts the same thing as the first. */
function usualY(grid, x, numbers) {
  const all = numbers.filter((i) => i !== x);
  // (Row numbers at the left and years say which row it is; drawn beside the others they would only hide them.)
  const some = all.filter((i) => !(YEAR.test(grid.cols[i].name) && isYears(counting(grid, i))) && !isMoment(grid.cols[i]) && !(i === 0 && counting(grid, i, true)?.[0] === 1 && isSteps(counting(grid, i, true))));
  const list = some.length ? some : all;
  return list.length ? list.filter((i) => sameUnit(grid.cols[i].unit, grid.cols[list[0]].unit)) : numbers;
}

/**
 * Everything the drawing needs. order: the row numbers in the order they show; type: what is drawn when the text doesn't say.
 *   type, stacked, stacks    stacks: whether it could be stacked
 *   columns                  every column of the table: { ref, name, kind, slot }, slot its colour (0-7) when it has numbers
 *   x                        { col, name, own, unit, kind: 'text' | 'number' | 'date' | 'rows', years }; col is -1 for row numbers,
 *                            own: whether the column has a name of its own
 *   usual                    { x, y } the columns when the settings don't say
 *   scaled                   whether points are as far apart as their numbers or days are
 *   points                   [{ label, at, name }]: at is the label's number or day, name what a dot is called
 *   series                   [{ col, ref, name, slot, unit, values }]: a value is { n, places, fixed, text, unit } or null (see textOf)
 *   parts, total             of a pie: [{ label, n, share, slot, value }], where slot is -1 for all the others together
 *   notes                    [{ code, ... }] what the reader has to know about the drawing
 *   empty                    '', 'numbers' (there are none) or 'positive' (none that a pie can show)
 */
export function chartOf(grid, { order, type: usual } = {}) {
  const { settings } = grid.sheet;
  const read = readType(settings.chart, usual);
  const { type } = read;
  const notes = [];
  const refs = refsOf(grid);
  const kinds = grid.cols.map((_, i) => kindOf(grid, i));
  const numbers = grid.cols.map((_, i) => i).filter((i) => kinds[i] === 'number');
  const asked = settings.y ? named(grid, refs, settings.y) : [];

  // The labels.
  const plainX = usualX(grid, kinds, type, numbers, asked);
  let x = plainX;
  if (settings.x) {
    const [col = nameKey(settings.x) === ROWS ? -1 : null] = named(grid, refs, settings.x);
    if (col != null && !(type === 'dots' && col >= 0 && kinds[col] === 'text')) x = col;
    else if (col != null) notes.push({ code: 'words', name: grid.cols[col].name, used: grid.cols[x]?.name || '' });
  }
  if (type === 'dots' && x < 0 && !settings.x && kinds.includes('text')) notes.push({ code: 'words', name: grid.cols[kinds.indexOf('text')].name, used: '' });
  const kind = x < 0 ? 'rows' : kinds[x];
  // (Months and hours go round, so "11月, 12月, 1月" stays in the order of the rows. Years don't.)
  const scale = kind === 'date' || (kind === 'number' && (!isWhen(grid.cols[x].unit) || areYears(grid, x)));
  const scaled = type === 'dots' || ((type === 'line' || type === 'area') && scale);

  // The values.
  const plainY = usualY(grid, x, numbers);
  let cols = asked.length ? asked.filter((i) => numbers.includes(i)) : plainY;
  if (cols.length > 1) cols = cols.filter((i) => i !== x);
  if (type === 'pie') cols = cols.slice(0, 1);
  if (cols.length > MOST_SERIES) notes.push({ code: 'series', n: MOST_SERIES, all: cols.length });
  cols = cols.slice(0, MOST_SERIES);
  const slots = slotsOf(numbers, cols);
  const series = cols.map((col) => ({ col, ref: refs[col], name: grid.cols[col].name || refs[col], slot: slots.get(col), unit: grid.cols[col].unit, values: [] }));

  const stacks = STACKS.includes(type) && plotsOf(series, true).length < series.length;
  const points = pointsOf(grid, { kinds, order, type, x, kind, scaled, series, notes });
  const chart = {
    type,
    stacked: read.stacked && stacks,
    stacks,
    columns: grid.cols.map(({ name }, i) => ({ ref: refs[i], name: name || refs[i], kind: kinds[i], slot: slots.get(i) ?? null })),
    x: {
      col: x,
      name: x < 0 ? '' : grid.cols[x].name || refs[x],
      own: x >= 0 && !!grid.cols[x].name,
      unit: x < 0 ? NONE : grid.cols[x].unit,
      kind,
      years: kind === 'number' && (isYears(counting(grid, x)) || (isWhen(grid.cols[x].unit) && areYears(grid, x))),
    },
    usual: { x: plainX, y: plainY },
    scaled,
    points,
    series,
    notes,
    empty: series.some(({ values }) => values.some(Boolean)) ? '' : 'numbers',
  };
  if (chart.stacked && type === 'area' && series.some(({ values }) => values.some((v) => v?.n < 0))) {
    chart.stacked = false;
    notes.push({ code: 'stack' });
  }
  if (type === 'pie' && !chart.empty) Object.assign(chart, partsOf(chart));
  return chart;
}

/** The colour of each column with numbers: its place among them. */
function slotsOf(numbers, drawn) {
  const slots = new Map(numbers.map((col, i) => [col, i % MOST_SERIES]));
  // (From the ninth on they start again; two of the same in one drawing won't do.)
  const used = new Set();
  for (const col of drawn) {
    let slot = slots.get(col);
    while (used.has(slot)) slot = (slot + 1) % MOST_SERIES;
    used.add(slot);
    slots.set(col, slot);
  }
  return slots;
}

/** The labels with something at them; fills in the values of the series. */
function pointsOf(grid, { kinds, order, type, x, kind, scaled, series, notes }) {
  const called = type === 'dots' ? kinds.findIndex((of, i) => i !== x && of === 'text' && grid.rows.some((row) => row[i].text)) : -1;
  // Rows with the same label belong together, but the sum of percentages says nothing.
  const adds = type !== 'dots' && x >= 0 && !series.some(({ unit }) => unit === PERCENT || LEVEL.test(unit.after));
  const byLabel = new Map();
  let list = [];
  const round = x >= 0 && kind === 'number' && isWhen(grid.cols[x].unit) && !areYears(grid, x) && !kinds.some((of, i) => of === 'text' && grid.rows.some((row) => row[i].text));
  let odd = 0; // cells with another unit than their column
  let lost = 0; // rows with numbers, but nothing to say where they go
  let added = false;
  let totals = 0; // rows that add up the others
  const sums = new Map(); // a cell -> what is above it
  for (const { col } of series) {
    let [all, since] = [0, 0]; // of the rows that are no totals themselves; since the last total
    for (const row of grid.rows) {
      const cell = row[col];
      sums.set(cell, [all, since]);
      if (!isNumber(cell.v)) continue;
      if (row.some(({ text }) => isTotal(text)) && isSum(cell, [all, since])) since = 0;
      else [all, since] = [all + cell.v.n, since + cell.v.n];
    }
  }

  for (const r of order || grid.rows.keys()) {
    const row = grid.rows[r];
    if (!row) continue;
    const cells = series.map(({ col, unit }) => {
      const { v } = row[col];
      if (!isNumber(v)) return null;
      if (isPlain(v.unit) || sameUnit(v.unit, unit)) return row[col];
      odd++;
      return null;
    });
    const some = cells.some(Boolean);
    const label = x < 0 ? '' : row[x];
    const at = x < 0 ? (type === 'dots' ? list.length + 1 : null) : isDay(label.v) || isNumber(label.v) ? label.v.n : null;
    // A total among the rows is no part of them.
    if (some && label && isTotal(label.text) && cells.some((cell) => cell && isSum(cell, sums.get(cell)))) {
      totals++;
      continue;
    }
    if (scaled && x >= 0 && (kind === 'date' ? !isDay(label.v) : !isNumber(label.v))) {
      if (some) lost++;
      continue;
    }
    // (Empty rows, which people leave at the end.)
    if (!some && !label.text) continue;
    const key = adds && label.text ? (scaled ? at : nameKey(label.text)) : null;
    // (A second December, after other months, is another one.)
    const known = key == null || (round && byLabel.get(key) !== list.at(-1)) ? null : byLabel.get(key);
    if (known) {
      cells.forEach((cell, i) => cell && known.cells[i].push(cell));
      added ||= some;
      continue;
    }
    const point = { label: x < 0 ? String(list.length + 1) : label.text, at, cells: cells.map((cell) => (cell ? [cell] : [])) };
    if (called >= 0) point.name = row[called].text;
    if (key != null) byLabel.set(key, point);
    list.push(point);
  }
  if (scaled) list = list.sort((a, b) => a.at - b.at);
  series.forEach((one, i) => (one.values = list.map(({ cells }) => valueOf(cells[i]))));
  if (added) notes.push({ code: 'added' });
  if (lost) notes.push({ code: 'lost', n: lost, kind });
  if (odd) notes.push({ code: 'unit', n: odd });
  if (totals) notes.push({ code: 'total', n: totals });
  return list.map(({ label, at, name }) => ({ label, at, ...(called >= 0 && { name }) }));
}
/** Whether a cell only says what the ones above it come to: =sum, or the same number. */
function isSum({ own, v }, above) {
  return outcomes.has(nameKey((own || '').replace(/^[=＝]|\s*\(\s*\)$/g, ''))) || above.some((sum) => Math.abs(v.n - sum) <= 1e-9 * Math.abs(v.n));
}
/** Cells as one value: their sum. */
function valueOf(cells) {
  if (!cells.length) return null;
  const [first] = cells;
  const values = cells.map(({ v }) => v);
  return {
    n: tidy(values.reduce((sum, v) => sum + v.n, 0)),
    places: values.some((v) => v.places == null) ? null : Math.max(...values.map((v) => v.places)),
    fixed: values.every((v) => v.fixed),
    // (Results already have as many decimals as the others in their column.)
    text: cells.length === 1 && first.formula ? first.text : null,
    unit: cells.length === 1 && !isPlain(first.v.unit) ? first.v.unit : null,
  };
}
/** A value of a series in words. */
export const textOf = ({ unit }, value) => value.text ?? writeNumber({ ...value, unit: value.unit || unit });
/** The sum of what several series have at a point, in words. */
export function totalText(series, i) {
  const values = series.map((one) => one.values[i]).filter(Boolean);
  const places = values.some((v) => v.places == null) ? null : Math.max(0, ...values.map((v) => v.places));
  return writeNumber(number(values.reduce((sum, v) => sum + v.n, 0), { unit: series[0].unit, places, fixed: values.every((v) => v.fixed) }));
}

/** The parts of a pie, the largest first, and what they come to. */
function partsOf({ points, series: [one], notes }) {
  const all = points.map(({ label, at }, i) => ({ label, at, value: one.values[i] })).filter(({ value }) => value);
  const below = all.filter(({ value }) => value.n < 0).length;
  if (below) notes.push({ code: 'negative', n: below });
  const list = all.filter(({ value }) => value.n > 0).sort((a, b) => b.value.n - a.value.n);
  if (!list.length) return { empty: 'positive', parts: [] };
  const sum = (values) => valueOf(values.map((v) => ({ v })));
  const total = sum(list.map(({ value }) => value));
  const shown = list.length > MOST_PARTS ? list.slice(0, MOST_PARTS - 1) : list;
  const rest = list.slice(shown.length);
  const parts = shown.map((part, slot) => ({ ...part, slot }));
  if (rest.length) parts.push({ label: '', at: null, value: sum(rest.map(({ value }) => value)), slot: -1, count: rest.length });
  return { parts: parts.map((part) => ({ ...part, n: part.value.n, share: part.value.n / total.n })), total };
}

/** The chart with only its first points, when there is no room for more. */
export function firstOf(chart, most) {
  const all = chart.points.length;
  if (all <= most) return chart;
  return {
    ...chart,
    points: chart.points.slice(0, most),
    series: chart.series.map((one) => ({ ...one, values: one.values.slice(0, most) })),
    notes: [...chart.notes, { code: 'first', n: most, all }],
  };
}

// ---- Scales ----------------------------------------------------------------------------------------------------------

/** The series in groups that count the same thing: one plot each, never two scales on one. Numbers without a unit may count
 *  anything: beside thousands of visitors, dozens of members would be a line on the floor, so they get a plot of their own
 *  (but not when they are stacked). */
export function plotsOf(series, stacked = false) {
  const plots = [];
  for (const one of series) {
    const top = one.values.reduce((most, v) => (v ? Math.max(most, Math.abs(v.n)) : most), 0);
    const fits = (plot) => stacked || !isPlain(one.unit) || !top || !plot.top || Math.max(top, plot.top) < Math.min(top, plot.least) * 30;
    const plot = plots.find((other) => sameUnit(other.unit, one.unit) && fits(other));
    if (plot) {
      plot.series.push(one);
      plot.top = Math.max(plot.top, top);
      plot.least = Math.min(plot.least, top || Infinity);
    } else plots.push({ unit: one.unit, top, least: top || Infinity, series: [one] });
  }
  return plots;
}
/** Series on top of each other: for each its values as [from, to]. What is below zero hangs down from it. */
export function stackOf(series) {
  const up = [];
  const down = [];
  return series.map(({ values }) =>
    values.map((v, i) => {
      if (!v) return null;
      const side = v.n < 0 ? down : up;
      const from = side[i] || 0;
      side[i] = tidy(from + v.n);
      return [from, side[i]];
    }),
  );
}
/** The lowest and highest that a plot has to show, from zero, as anything with a length must. zero: below 1 for lines and dots,
 *  which may leave zero out when their lowest is more than this part of the highest: small ups and downs are what they show. */
export function rangeOf(series, { stacked = false, zero = 1 } = {}) {
  let min = Infinity;
  let max = -Infinity;
  const see = (n) => {
    if (n < min) min = n;
    if (n > max) max = n;
  };
  if (stacked) stackOf(series).forEach((list) => list.forEach((v) => v && see(v[1])));
  else series.forEach(({ values }) => values.forEach((v) => v && see(v.n)));
  if (min > max) return [0, 0];
  const far = min !== max && zero < 1 && (min > 0 ? min > max * zero : max < 0 && max < min * zero);
  return far ? [min, max] : [Math.min(min, 0), Math.max(max, 0)];
}
/** Whether all numbers of these series are whole ones, so an axis needs no 0.5 between them. */
export const isWhole = (series) => series.every(({ unit, values }) => unit !== PERCENT && values.every((v) => !v || Number.isInteger(v.n)));

/** Round numbers from min or a little lower to max or a little higher, about `count` steps. least: the smallest step. */
export function ticks(min, max, count = 4, least = 0) {
  if (!(max > min)) {
    if (min === 0 || !Number.isFinite(min + max)) return [0, 1];
    [min, max] = [Math.min(min, 0), Math.max(min, 0)];
  }
  const rough = Math.max((max - min) / Math.max(count, 1), least);
  const size = 10 ** Math.floor(Math.log10(rough));
  // (Rather a line or two more than half an empty plot.)
  let step = tidy(size * ([1, 2, 2.5, 5].find((by) => size * by >= Math.max(rough * 0.85, least)) || 10));
  if (least && step % least) step = Math.ceil(step / least) * least;
  const out = [];
  const last = Math.ceil(max / step - 1e-9);
  for (let i = Math.floor(min / step + 1e-9); i <= last && out.length < 100; i++) out.push(tidy(i * step) || 0);
  return out;
}
/** How many decimals a step on an axis needs. */
export function placesIn(step) {
  let places = 0;
  while (places < 12 && Math.abs(round(step, places) - step) > Math.abs(step) * 1e-9) places++;
  return places;
}

const dayOf = (y, m = 0) => Date.UTC(y, m, 1) / 86400000;
/** Days between min and max to write under an axis, at most `count` or so: { step: 'day' | 'month' | 'year', values }. */
export function dayTicks(min, max, count = 6) {
  const most = Math.max(2, count);
  const between = (n) => n >= min && n <= max;
  for (const by of [1, 2, 7, 14]) {
    if ((max - min) / by > most) continue;
    // (Weeks start on Mondays; day 4 was one.)
    const from = by < 7 ? Math.ceil(min) : Math.ceil((min - 4) / by) * by + 4;
    const values = [];
    for (let n = from; between(n); n += by) values.push(n);
    if (values.length <= most) return { step: 'day', values };
  }
  const first = new Date(min * 86400000).getUTCFullYear();
  const last = new Date(max * 86400000).getUTCFullYear();
  for (const by of [1, 2, 3, 6]) {
    if ((max - min) / 30.44 / by > most + 1) continue;
    const values = [];
    for (let m = first * 12; m <= last * 12 + 11; m += by) values.push(dayOf(Math.floor(m / 12), m % 12));
    const shown = values.filter(between);
    if (shown.length <= most && shown.length > 1) return { step: 'month', values: shown };
  }
  const years = ticks(first, last, most - 1, 1).map((y) => dayOf(y)).filter(between);
  return years.length > 1 ? { step: 'year', values: years } : { step: 'day', values: min === max ? [min] : [min, max] };
}

/** The points of a line worth drawing when there are more of them than the screen has room for: the lowest and the highest
 *  of every small stretch, so no peak gets lost. */
export function thin(lists, most) {
  const count = lists[0]?.length || 0;
  if (count <= most * 2) return Array.from({ length: count }, (_, i) => i);
  const keep = new Set([0, count - 1]);
  for (let k = 0; k < most; k++) {
    const from = Math.floor((k * count) / most);
    const to = Math.floor(((k + 1) * count) / most);
    for (const list of lists) {
      let low = -1;
      let high = -1;
      for (let i = from; i < to; i++) {
        // (An empty one breaks the line there.)
        if (list[i] == null) keep.add(i);
        else {
          if (low < 0 || list[i] < list[low]) low = i;
          if (high < 0 || list[i] > list[high]) high = i;
        }
      }
      if (low >= 0) keep.add(low).add(high);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

/** The lowest and the highest value: [{ series, i, value }, ...]. */
export function endsOf(series) {
  let low = null;
  let high = null;
  for (const one of series) {
    one.values.forEach((value, i) => {
      if (!value) return;
      if (!low || value.n < low.value.n) low = { series: one, i, value };
      if (!high || value.n > high.value.n) high = { series: one, i, value };
    });
  }
  return low ? [low, high] : null;
}
