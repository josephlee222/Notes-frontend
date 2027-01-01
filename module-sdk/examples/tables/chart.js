// The chart of a table: its drawing (an SVG of our own), the card that says the numbers at a point, the names of the colours
// and, where the block may be changed, a strip with the kind of chart and its columns. What it shows is worked out in
// chartdata.js. Everything but the drawing stays on the page from one text to the next, so typing in the table or someone
// else's change takes away no focus, no open card and no open strip.
import AREA from 'notes-kit/icons/AreaChart';
import COLUMNS from 'notes-kit/icons/BarChart';
import PIE from 'notes-kit/icons/PieChart';
import LINES from 'notes-kit/icons/ShowChart';
import TUNE from 'notes-kit/icons/Tune';
import { animate, button, el, isEscape, language, leave, place, say, select, svg, t } from 'notes-kit';
import { chartOf, dayTicks, endsOf, firstOf, isWhole, MOST_SERIES, placesIn, plotsOf, rangeOf, ROWS, stackOf, textOf, thin, ticks, totalText, TYPES, writeType } from './chartdata.js';
import { count, tn } from './i18n.js';
import { writeNumber } from './numbers.js';
import { rich } from './rich.js';
import { PERCENT } from './units.js';

const ICONS = {
  columns: COLUMNS,
  bars: 'M4 4h11v4H4zm0 6h16v4H4zm0 6h7v4H4z',
  line: LINES,
  area: AREA,
  pie: PIE,
  dots: 'M7 11.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5m4-8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5m5.6 10.6a3 3 0 1 0 0 6 3 3 0 0 0 0-6m2.9-7.1a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
};

// ---- Words -----------------------------------------------------------------------------------------------------------

/** What a cell says, without its Markdown, on one line. */
function words(text) {
  if (!/[`*~[<\s]/.test(text)) return text.slice(0, 200);
  const plain = rich(text.slice(0, 1000)).map((part) => (typeof part === 'string' ? part : part.textContent || ' '));
  return plain.join('').replace(/\s+/g, ' ').trim().slice(0, 200);
}

const formats = new Map();
function format(Kind, options) {
  const key = `${language()} ${JSON.stringify(options)}`;
  if (!formats.has(key)) formats.set(key, new Kind(language(), options));
  return formats.get(key);
}
const DAY = { month: 'short', day: 'numeric' };
const DATED = { ...DAY, year: 'numeric' };
const dayText = (n, options) => format(Intl.DateTimeFormat, { ...options, timeZone: 'UTC' }).format(n * 86400000);
const yearOf = (n) => new Date(n * 86400000).getUTCFullYear();
const listText = (names) => format(Intl.ListFormat, { type: 'conjunction' }).format(names);

/** What the numbers on an axis say: $0, $5,000, $10,000 or, where that gets long, $0, $10K, $20K. */
function axisTexts(values, unit) {
  const by = unit === PERCENT ? 100 : 1;
  const top = Math.max(...values.map(Math.abs)) * by;
  const all = (options) => values.map((n) => `${n < 0 ? '−' : ''}${unit.before}${format(Intl.NumberFormat, options).format(Math.abs(n) * by)}${unit.after}`);
  if (top >= 1e15 || top < 1e-6) return all({ notation: 'scientific', maximumFractionDigits: 2 });
  if (top >= 10_000) {
    // Only when nothing gets lost: 12,000,100 isn't 12M.
    const short = all({ notation: 'compact', maximumFractionDigits: 2 });
    const exact = all({ notation: 'compact', maximumFractionDigits: 9 });
    if (short.every((text, i) => text === exact[i])) return short;
  }
  const places = placesIn((values[1] - values[0]) * by);
  return values.map((n) => writeNumber({ n, unit, places }, n ? (unit.before && places === 1 ? 2 : places) : 0));
}
/** A number where there is little room: $12.3M. */
function shortText(n, unit) {
  const shown = Math.abs(n) * (unit === PERCENT ? 100 : 1);
  const notation = shown && (shown >= 1e15 || shown < 0.001) ? 'scientific' : 'compact';
  return `${n < 0 ? '−' : ''}${unit.before}${format(Intl.NumberFormat, { notation, maximumSignificantDigits: 3 }).format(shown)}${unit.after}`;
}
const share = (n) => writeNumber({ n, unit: PERCENT, places: null }, n < 0.0095 ? 1 : 0);

function kindText({ type, stacked }) {
  if (stacked) return type === 'columns' ? t('Stacked column chart') : type === 'bars' ? t('Stacked bar chart') : t('Stacked area chart');
  return { columns: () => t('Column chart'), bars: () => t('Bar chart'), line: () => t('Line chart'), area: () => t('Area chart'), pie: () => t('Pie chart'), dots: () => t('Dot chart') }[type]();
}
/** "Rent and Food by Month" */
function titleOf({ series, x }) {
  const values = listText(series.map(({ name }) => words(name)));
  return !x.own ? values : t('{values} by {labels}', { values, labels: words(x.name) });
}
/** A point's label for an axis. */
const tickOf = ({ x }, { label, at }, day = DATED) => (x.kind === 'date' && at != null ? dayText(at, day) : words(label));
/** The same for a sentence. */
const labelOf = (chart, point) => (chart.x.col < 0 ? t('No. {n}', { n: point.label }) : tickOf(chart, point) || t('No label'));

function noteText({ code, n, all, name, used, kind }, chart) {
  const labels = words(chart.x.name);
  switch (code) {
    case 'added':
      return t('Rows with the same label are added together.');
    case 'series':
      return t('Only the first {n} of the {all} columns with numbers are drawn.', { n, all: count(all) });
    case 'words':
      return used
        ? t('Dots need numbers or dates to go by, so they go by “{used}” and not by “{name}”.', { used: words(used), name: words(name) })
        : t('Dots need numbers or dates to go by, so they go by the number of the row and not by “{name}”.', { name: words(name) });
    case 'lost':
      return kind === 'date'
        ? tn(n, '{n} row has no date in “{labels}”, so it isn’t drawn.', '{n} rows have no date in “{labels}”, so they aren’t drawn.', { labels })
        : tn(n, '{n} row has no number in “{labels}”, so it isn’t drawn.', '{n} rows have no number in “{labels}”, so they aren’t drawn.', { labels });
    case 'unit':
      return tn(n, '{n} number has another unit than the rest of its column, so it isn’t drawn.', '{n} numbers have another unit than the rest of their column, so they aren’t drawn.');
    case 'total':
      return tn(n, 'The row with the total isn’t drawn.', '{n} rows with totals aren’t drawn.');
    case 'negative':
      return tn(n, '{n} number is below zero, which a pie can’t show.', '{n} numbers are below zero, which a pie can’t show.');
    case 'stack':
      return t('Areas with numbers below zero can’t be stacked.');
    default:
      return t('There is only room for the first {n} of {all}. A line or an area shows them all.', { n: count(n), all: count(all) });
  }
}

// ---- Text that has to fit --------------------------------------------------------------------------------------------

let pen = null;
let face = ''; // the font it measures
let digit = 0; // how wide a digit is
/** Measure in this drawing's font from now on. */
function dip(node) {
  pen ||= document.createElement('canvas').getContext('2d');
  const { fontFamily } = getComputedStyle(node);
  if (digit && fontFamily === face) return;
  face = fontFamily;
  pen.font = `12px ${face}`;
  // Digits are all as wide as each other here, which a canvas knows nothing of.
  const text = svg('text', null, '0000000000');
  node.append(text);
  digit = text.getComputedTextLength() / 10;
  text.remove();
}
const wide = (text) => {
  const others = text.replace(/\d/g, '');
  return pen.measureText(others).width + (text.length - others.length) * digit;
};
/** How much larger than usual someone wants text to be. (A whole drawing grows with it, as far as there is room.) */
const larger = (width) => Math.min(Math.max(parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1, 0.75), Math.max(1, width / 240));
const widest = (texts) => texts.reduce((most, text) => Math.max(most, wide(text)), 0);

/** How many of these letters fit. */
function fitting(letters, width) {
  let [low, high] = [0, letters.length];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (wide(letters.slice(0, middle).join('')) <= width) low = middle;
    else high = middle - 1;
  }
  return low;
}
/** The text, shortened with … when it is too long. */
function fit(text, width) {
  if (wide(text) <= width) return text;
  const letters = Array.from(text);
  return `${letters.slice(0, Math.max(1, fitting(letters, width - wide('…')))).join('').trimEnd()}…`;
}
// Letters that a line may end after or begin with, without a space (Chinese, Japanese), and signs that no line begins or ends with.
const FREE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
const CLOSING = /[、。，．！？：；）」』】〉》ーぁぃぅぇぉっゃゅょァィゥェォッャュョ々・%％)\]]/;
const OPENING = /[（「『【〈《([]/;
/** The text on one line or two. */
function wrap(text, width) {
  if (wide(text) <= width) return [text];
  const letters = Array.from(text);
  let at = Math.max(1, fitting(letters, width));
  const space = letters.slice(0, at + 1).lastIndexOf(' ');
  if (space > 0 && !(FREE.test(letters[at]) && FREE.test(letters[at - 1]) && space < at / 2)) at = space;
  else if (FREE.test(letters[at]) || FREE.test(letters[at - 1])) while (at > 1 && (CLOSING.test(letters[at]) || OPENING.test(letters[at - 1]))) at--;
  else return [fit(text, width)];
  return [letters.slice(0, at).join('').trimEnd(), fit(letters.slice(at).join('').trimStart(), width)];
}

// ---- Parts of a drawing ----------------------------------------------------------------------------------------------

const LINE = 15; // from one line of text to the next
const px = (n) => Math.round(n * 100) / 100;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const colour = (slot) => ({ '--c': slot < 0 ? 'var(--s-other)' : `var(--s${slot + 1})` });
/** Text at a place; y is its middle. */
const label = (x, y, text, { at = 'middle', class: cls = '' } = {}) => svg('text', { x: px(x), y: px(y), dy: '0.35em', 'text-anchor': at, class: cls || null }, text);
const rule = (x1, y1, x2, y2, cls) => svg('line', { x1: px(x1), y1: px(y1), x2: px(x2), y2: px(y2), class: cls });

/** A box as a path, with round corners at one end: where its value is. */
function box(x, y, w, tall, end) {
  const r = Math.min(4, end === 'left' || end === 'right' ? w : tall, (end === 'left' || end === 'right' ? tall : w) / 2);
  const [a, b, c, d] = { top: [r, r, 0, 0], right: [0, r, r, 0], bottom: [0, 0, r, r], left: [r, 0, 0, r], '': [0, 0, 0, 0] }[end].map(px);
  const turn = (by, dx, dy) => (by ? `a${by} ${by} 0 0 1 ${dx * by} ${dy * by}` : '');
  return `M${px(x + a)} ${px(y)}H${px(x + w - b)}${turn(b, 1, 1)}V${px(y + tall - c)}${turn(c, -1, 1)}H${px(x + d)}${turn(d, -1, -1)}V${px(y + a)}${turn(a, 1, -1)}Z`;
}
/** The path of columns or bars that go from one place to another. The outer end of each is round, when it is one. */
function piece(across, thick, from, to, { lying, outer = true, gap = 0 }) {
  const away = to < from ? -1 : 1;
  // (Never too small to see, and a real gap to the one before it.)
  const start = Math.abs(to - from) - gap >= 1 ? from + away * gap : to - away;
  const long = Math.max(Math.abs(to - start), 1.5);
  const at = away < 0 ? start - long : start;
  const end = !outer ? '' : lying ? (away < 0 ? 'left' : 'right') : away < 0 ? 'top' : 'bottom';
  return lying ? box(at, across, long, thick, end) : box(across, at, thick, long, end);
}

/** Labels beside each other: the ones that there is room for. all: [{ x, lines }]; left, right: how far they may go. */
function beside(all, left, right) {
  const out = [];
  let edge = -Infinity;
  for (const one of all) {
    const half = widest(one.lines) / 2;
    const x = Math.max(left + half, Math.min(one.x, right - half));
    if (x - half < edge + 8) continue;
    edge = x + half;
    out.push({ ...one, x });
  }
  return out;
}
/** Labels under points that are `step` apart: on two lines or shortened, and every so many when there are a lot. names: each
 *  one counts, so rather all of them shortened; else some of them in full tell where the others are, as with months. */
function under(texts, at, step, width, { names }) {
  const long = widest(texts.length > 500 ? texts.filter((_, i) => i % 7 === 0) : texts);
  const whole = (list, room) => list.every((text) => !wrap(text, room).at(-1).endsWith('…'));
  let every = 1;
  if (step < 44) every = Math.max(1, Math.ceil((Math.min(long, 84) + 8) / step));
  else if (!names) while (every * step < 110 && !whole(texts.filter((_, i) => i % every === 0), every * step - 8)) every++;
  const room = every * step - 8; // (as far apart as beside() wants them)
  const all = [];
  for (let i = 0; i < texts.length; i += every) if (texts[i]) all.push({ x: at(i), lines: step < 44 ? [fit(texts[i], Math.min(room, 160))] : wrap(texts[i], room) });
  return beside(all, 0, width);
}
/** Labels under an axis of numbers or days between two of them. at: where one goes. */
function along({ x, points, type }, [low, high], at, width) {
  const day = x.kind === 'date';
  const dated = (values, step) =>
    values.map((n, i) => {
      if (step === 'year') return { x: at(n), lines: [dayText(n, { year: 'numeric' })] };
      const year = i && yearOf(n) === yearOf(values[i - 1]) ? [] : [dayText(n, { year: 'numeric' })];
      return { x: at(n), lines: [dayText(n, step === 'month' ? { month: 'short' } : DAY), ...year] };
    });
  const counted = (values) => {
    const texts = x.years ? values.map((n) => `${n}${x.unit.after}`) : axisTexts(values.length > 1 ? values : [0, ...values], x.unit).slice(-values.length);
    return values.map((n, i) => ({ x: at(n), lines: [texts[i]] }));
  };
  // Right at the points, when they are few enough.
  if ((type !== 'dots' && points.length <= 40) || low === high) {
    const values = [...new Set(points.map((point) => point.at))];
    const all = day ? dated(values, 'day') : values.map((n) => ({ x: at(n), lines: [x.years ? `${n}${x.unit.after}` : words(points.find((point) => point.at === n).label)] }));
    if (beside(all, 0, width).length === all.length) return all.length > 1 ? beside(all, 0, width) : all;
  }
  const whole = points.every((point) => Number.isInteger(point.at));
  for (let most = Math.min(8, Math.floor(width / 60)); most > 2; most--) {
    const all = day ? ((found) => dated(found.values, found.step))(dayTicks(low, high, most)) : counted(ticks(low, high, most, whole ? 1 : 0).filter((n) => n >= low && n <= high));
    const shown = beside(all, 0, width);
    if (shown.length === all.length) return shown;
  }
  return beside(day ? dated([low, high], 'day') : counted([low, high]), 0, width);
}

// ---- Drawings --------------------------------------------------------------------------------------------------------
// Each gives { width, height, back, marks: [{ node, from }], front, stops, near(x, y), spot(i), told(i) }: marks grow or fade
// in at first, from: the transform they start with; stops: how many points the arrow keys go to; near: the one at that place,
// or -1; spot: { clear, under, over, pick }, the box the card must not cover (without a size: its middle), what is drawn while
// it is open and the mark it is about; told: what it says.

/** Columns, lines, areas and dots: a plot for every unit, under each other, with the labels at the bottom. */
function upright(chart, width) {
  const { type, stacked, points, series, scaled, x: labels } = chart;
  const columns = type === 'columns';
  const n = points.length;
  const plots = plotsOf(series, stacked);
  const tall = plots.length > 2 ? 120 : plots.length > 1 ? 150 : width < 420 ? 200 : 240;

  // The numbers on the columns themselves, when they are few: with those there is nothing left for an axis to say.
  const caps = columns && n <= 12 && plots.every(({ series: all }) => all.length === 1 || (stacked && !all.some(({ values }) => values.some((v) => v?.n < 0))));
  const capText = ({ series: all }, i) => (all.some((one) => one.values[i]) ? (all.length > 1 ? totalText(all, i) : textOf(all[0], all[0].values[i])) : '');
  const capped = (room) => caps && plots.every((plot) => range(n).every((i) => wide(capText(plot, i)) <= room / n - 4));
  const bare = plots.every(({ series: all }) => all.length === 1) && capped(width);
  for (const plot of plots) {
    const [low, high] = rangeOf(plot.series, { stacked, zero: type === 'line' ? 0.6 : type === 'dots' ? 0.3 : 1 });
    plot.ticks = ticks(low, high, tall / 55, isWhole(plot.series) ? 1 : 0);
    plot.texts = bare ? [] : axisTexts(plot.ticks, plot.unit);
    [plot.low, plot.high] = bare && high > low ? [low, high] : [plot.ticks[0], plot.ticks.at(-1)];
    plot.stack = stacked ? stackOf(plot.series) : null;
  }
  const left = bare ? 0 : Math.ceil(Math.min(widest(plots.flatMap(({ texts }) => texts)), width * 0.35)) + 10;
  const capping = bare || capped(width - left);

  // Where everything is from top to bottom.
  let bottom = 0;
  for (const plot of plots) {
    if (plots.length > 1) plot.title = (bottom += bottom ? 26 : 8);
    plot.top = bottom + (plots.length > 1 ? (capping ? 14 : 20) : 8) + (capping ? 12 : 0);
    plot.foot = plot.top + tall;
    plot.y = (v) => plot.foot - ((v - plot.low) / (plot.high - plot.low)) * tall;
    bottom = plot.foot + (capping && plot.low < 0 ? 16 : 0);
  }

  // The last value of each line, beside its end, unless they are too close to each other.
  const last = (one) => one.values[n - 1];
  const named = (type === 'line' || type === 'area') && !stacked && n > 1 && series.length <= 4 && series.every(last) &&
    plots.every(({ series: all, y }) => all.map((one) => y(last(one).n)).sort((a, b) => a - b).every((at, i, list) => !i || at - list[i - 1] >= LINE));
  const ends = named ? widest(series.map((one) => textOf(one, last(one)))) : 0;
  const ending = ends > 0 && ends < width / 4;
  const right = width - (ending ? Math.ceil(ends) + 10 : columns ? 0 : 5);
  const edge = ending ? right : width; // where the lines across end

  // Where everything is from left to right.
  const low = points[0].at;
  const high = points[n - 1].at;
  const inset = type === 'dots' ? 10 : 0;
  const onScale = (v) => (high > low ? left + inset + ((v - low) / (high - low)) * (right - left - 2 * inset) : (left + right) / 2);
  const step = columns ? (right - left) / n : (right - left) / Math.max(1, n - 1);
  const at = scaled ? (i) => onScale(points[i].at) : columns ? (i) => left + step * (i + 0.5) : n > 1 ? (i) => left + step * i : () => (left + right) / 2;

  const back = [];
  const marks = [];
  const front = [];
  for (const plot of plots) {
    const { y, title, foot, series: all } = plot;
    if (title) front.push(label(0, title, fit(all.map(({ name }) => words(name)).join(', '), width), { at: 'start', class: 'strong' }));
    if (!bare) {
      plot.ticks.forEach((v, i) => {
        if (v || !columns) back.push(rule(left, y(v), edge, y(v), 'grid'));
        back.push(label(left - 8, y(v), fit(plot.texts[i], left - 8), { at: 'end' }));
      });
    }
    if (plot.low <= 0 && plot.high >= 0 && (columns || plot.low < 0)) front.push(rule(left, y(0), edge, y(0), 'base'));
    if (columns) {
      marks.push({ node: uprights(plot, { stacked, n, at, step }), from: 'scaleY(0)', origin: `0 ${px(y(0))}px` });
      if (capping) range(n).forEach((i) => {
        const sum = plot.stack ? Math.max(...plot.stack.map((list) => list[i]?.[1] || 0)) : all[0].values[i]?.n || 0;
        const text = capText(plot, i);
        if (text) front.push(label(at(i), y(sum) + (sum < 0 ? 11 : -10), text, { class: 'value' }));
      });
    } else if (type === 'dots') marks.push({ node: scattered(plot, { at }) });
    else marks.push({ node: drawn(plot, { filled: type === 'area', n, at, most: right - left, ending }) });
    if (ending) for (const one of all) front.push(label(right + 10, y(last(one).n), textOf(one, last(one)), { at: 'start', class: 'value' }));
    bottom = Math.max(bottom, foot);
  }

  // The labels. (Days of one year don't need to say which.)
  const same = labels.kind === 'date' && new Set(points.map((point) => point.at != null && yearOf(point.at))).size === 1;
  const texts = scaled ? along(chart, [low, high], onScale, width) : under(points.map((point) => tickOf(chart, point, same ? DAY : DATED)), at, step, width, { names: columns });
  for (const { x, lines } of texts) lines.forEach((text, i) => back.push(label(x, bottom + 16 + i * LINE, text)));
  let height = bottom + (texts.length ? 9 + LINE * Math.max(...texts.map(({ lines }) => lines.length)) + 2 : 4);
  // What the numbers along the bottom are.
  if (scaled && labels.kind === 'number' && !labels.years && (type === 'dots' || series.length > 1)) {
    back.push(label((left + right) / 2, height + 8, fit(words(labels.name), right - left), { class: 'strong' }));
    height += 18;
  }

  const [top] = plots.map((plot) => plot.top);
  const picture = { width, height, back, marks, front };
  if (type === 'dots') {
    const all = plots.flatMap(({ y, series: list }) => list.flatMap((one) => one.values.flatMap((v, i) => (v ? [{ one, i, x: at(i), y: y(v.n) }] : [])))).sort((a, b) => a.x - b.x || a.y - b.y);
    return {
      ...picture,
      stops: all.length,
      near(x, y) {
        let best = -1;
        let least = 40 ** 2;
        all.forEach((dot, k) => {
          const far = (dot.x - x) ** 2 + (dot.y - y) ** 2;
          if (far < least) [best, least] = [k, far];
        });
        return best;
      },
      spot: (k) => ({ clear: { x: all[k].x - 8, y: all[k].y - 8, w: 16, h: 16 }, over: [svg('circle', { cx: px(all[k].x), cy: px(all[k].y), r: 6.5, class: 'dot', style: colour(all[k].one.slot) })] }),
      told: (k) => {
        const { one, i } = all[k];
        const name = points[i].name && words(points[i].name);
        const where = labelOf(chart, points[i]);
        const row = { slot: one.slot, name: words(one.name), text: textOf(one, one.values[i]) };
        return labels.col < 0 ? { title: name || where, rows: [row] } : { title: name || '', rows: [{ name: words(labels.name), text: where }, row] };
      },
    };
  }
  return {
    ...picture,
    stops: n,
    near(x) {
      if (columns) return Math.max(0, Math.min(n - 1, Math.floor((x - left) / step)));
      let [a, b] = [0, n - 1];
      while (b - a > 1) {
        const middle = (a + b) >> 1;
        if (at(middle) <= x) a = middle;
        else b = middle;
      }
      return x - at(a) < at(b) - x ? a : b;
    },
    spot(i) {
      if (columns) {
        const w = Math.min(step, 160);
        const clear = { x: at(i) - w / 2, y: top, w, h: bottom - top };
        return { clear, under: plots.map((plot) => svg('rect', { x: px(clear.x), y: px(plot.top - 4), width: px(w), height: px(plot.foot - plot.top + 4), rx: Math.min(6, w / 3), class: 'hover' })) };
      }
      const dot = (one, y) => svg('circle', { cx: px(at(i)), cy: px(y), r: 5, class: 'dot', style: colour(one.slot) });
      const dots = plots.flatMap(({ y, stack, series: all }) => all.map((one, k) => one.values[i] && dot(one, y(stack ? stack[k][i][1] : one.values[i].n))));
      return { clear: { x: at(i) - 6, y: top, w: 12, h: bottom - top }, over: [rule(at(i), top - 4, at(i), bottom, 'cross'), ...dots] };
    },
    told: (i) => pointTold(chart, i),
  };
}
/** What a point says: every series' value there. */
function pointTold(chart, i) {
  const { series, stacked } = chart;
  return {
    title: labelOf(chart, chart.points[i]),
    rows: series.map((one) => ({ slot: one.slot, name: words(one.name), text: one.values[i] ? textOf(one, one.values[i]) : null })),
    total: stacked && plotsOf(series, stacked).length === 1 && series.filter((one) => one.values[i]).length > 1 ? totalText(series, i) : null,
  };
}

/** How thick each of k columns or bars is that share this room, and the gap between them. */
function lanes(room, k, most) {
  const each = Math.min(room / k, most + 2);
  const gap = each >= 5 ? 2 : each >= 3 ? 1 : each * 0.2;
  return { thick: each - gap, gap };
}
/** The columns of a plot, one path for each colour. */
function uprights({ series, stack, y }, { n, at, step }) {
  const k = stack ? 1 : series.length;
  const { thick, gap } = lanes(step * 0.78, k, k === 1 && step > 90 ? 32 : 24);
  return svg('g', null, series.map((one, j) => {
    const paths = range(n).map((i) => {
      const value = one.values[i];
      if (!value?.n) return '';
      const x = at(i) - (k * (thick + gap) - gap) / 2 + (stack ? 0 : j * (thick + gap));
      if (!stack) return piece(x, thick, y(0), y(value.n), {});
      const [from, to] = stack[j][i];
      return piece(x, thick, y(from), y(to), { outer: isOuter(stack, j, i), gap: from ? 2 : 0 });
    });
    return svg('path', { d: paths.join(''), class: 'fill', style: colour(one.slot) });
  }));
}
/** Whether nothing lies further out than this part of a stack. */
const isOuter = (stack, j, i) => stack.every((list) => !list[i] || (stack[j][i][1] < 0 ? list[i][1] >= stack[j][i][1] : list[i][1] <= stack[j][i][1]));

/** The lines of a plot, or its areas. */
function drawn({ series, stack, y }, { filled, n, at, most, ending }) {
  const keep = thin(series.map((one, j) => (stack ? stack[j].map((v) => v && v[1]) : one.values.map((v) => v && v.n))), Math.max(100, most));
  const fills = [];
  const lines = [];
  series.forEach((one, j) => {
    const top = (i) => y(stack ? stack[j][i][1] : one.values[i].n);
    const floor = (i) => y(stack ? stack[j][i][0] : 0);
    const runs = [];
    let run = null;
    for (const i of keep) {
      if (!one.values[i]) run = null;
      else if (run) run.push(i);
      else runs.push((run = [i]));
    }
    const path = (list, to) => list.map((i) => `${px(at(i))} ${px(to(i))}`).join('L');
    const long = runs.filter((list) => list.length > 1);
    if (filled) fills.push(svg('path', { d: long.map((list) => `M${path(list, top)}L${path([...list].reverse(), floor)}Z`).join(''), class: stack ? 'wash stacked' : 'wash', style: colour(one.slot) }));
    lines.push(svg('path', { d: long.map((list) => `M${path(list, top)}`).join(''), class: 'line', style: colour(one.slot) }));
    // A point on its own between gaps is no line, and the end has a dot beside its number.
    const dots = runs.filter((list) => list.length === 1).map(([i]) => i);
    if (ending && !dots.includes(n - 1)) dots.push(n - 1);
    lines.push(dots.map((i) => svg('circle', { cx: px(at(i)), cy: px(top(i)), r: 4, class: 'fill', style: colour(one.slot) })));
  });
  return svg('g', null, fills, lines);
}
/** Dots, or a cloud of smaller ones when there are many (one path, so thousands are no trouble). */
function scattered({ series, y }, { at }) {
  const lists = series.map((one) => one.values.flatMap((v, i) => (v ? [[px(at(i)), px(y(v.n))]] : [])));
  const all = lists.flat();
  if (all.length > 400) return svg('g', null, lists.map((list, j) => svg('path', { d: list.map(([x, y0]) => `M${x} ${y0}h0`).join(''), class: 'cloud', style: colour(series[j].slot) })));
  // A ring in the colour of the paper only where dots touch: the note may have a colour of its own.
  const touches = (dot) => all.some((other) => other !== dot && Math.hypot(other[0] - dot[0], other[1] - dot[1]) < 10);
  return svg('g', null, lists.map((list, j) => list.map((dot) => svg('circle', { cx: dot[0], cy: dot[1], r: touches(dot) ? 5 : 4, class: touches(dot) ? 'dot' : 'fill', style: colour(series[j].slot) }))));
}

/** How much of a page one row of bars takes. */
function rowOf(series, stacked) {
  const k = stacked ? 1 : Math.max(...plotsOf(series).map((plot) => plot.series.length));
  return k === 1 ? { thick: 18, tall: 32 } : { thick: k > 3 ? 10 : 12, tall: k * ((k > 3 ? 10 : 12) + 2) + 12 };
}
/**
 * How a plot of bars uses its width: { x, steps, texts, said }. said: the number at the end of each bar, { n, text }, in short
 * or not at all when that leaves too little for the bars. steps and texts: the axis, which bars with their numbers don't need.
 */
function across({ series, unit }, { stacked, left, width, n }) {
  const [low, high] = rangeOf(series, { stacked });
  const all = ticks(low, high, Math.max(2, Math.min(6, (width - left) / 80)), isWhole(series) ? 1 : 0);
  const alone = series.length === 1;
  const sums = range(n).map((i) => (series.some((one) => one.values[i]) ? series.reduce((sum, one) => sum + (one.values[i]?.n || 0), 0) : null));
  const full = (i) => (alone ? textOf(series[0], series[0].values[i]) : totalText(series, i));
  const short = (i) => shortText(sums[i], unit);
  for (const write of [...(alone || (stacked && low >= 0) ? [full, short] : []), null]) {
    const said = sums.map((sum, i) => ({ n: sum, text: write && sum != null ? write(i) : '' }));
    const steps = alone && write ? [] : all;
    const texts = steps.length ? axisTexts(steps, unit) : [];
    const room = (below) => (write ? widest(said.filter((one) => one.n < 0 === below).map(({ text }) => text)) + (below ? 16 : 6) : 0);
    const start = left + (low < 0 ? room(true) : 0);
    const end = width - Math.max(room(false), texts.length ? wide(texts.at(-1)) / 2 : 0);
    if (write && end - start < width * 0.3) continue;
    const [from, to] = steps.length ? [steps[0], steps.at(-1)] : [low, high > low ? high : low + 1];
    return { said, steps, texts, x: (v) => start + ((v - from) / (to - from)) * (end - start) };
  }
  return null;
}
/** Bars: a row for every label, as tall as it needs. */
function lying(chart, width) {
  const { stacked, points, series } = chart;
  const n = points.length;
  const plots = plotsOf(series, stacked);
  const { thick, tall } = rowOf(series, stacked);
  const names = points.map((point) => tickOf(chart, point));
  const left = Math.ceil(Math.min(widest(names), width * 0.35)) + 12;
  const lines = names.map((text) => wrap(text, left - 11));

  const back = [];
  const marks = [];
  const front = [];
  let bottom = 0;
  let here = null; // the plot that the pointer is in
  for (const plot of plots) {
    const { series: all } = plot;
    const { x, steps, texts, said } = across(plot, { stacked, left, width, n });
    const stack = stacked ? stackOf(all) : null;
    if (plots.length > 1) {
      bottom += bottom ? 24 : 8;
      front.push(label(0, bottom, fit(all.map(({ name }) => words(name)).join(', '), width), { at: 'start', class: 'strong' }));
      bottom += 12;
    }
    plot.top = bottom;
    plot.foot = bottom + n * tall;
    const middle = (i) => plot.top + tall * (i + 0.5);
    const furthest = (which, i) => x(which(0, ...all.map((one, j) => (stack ? stack[j][i]?.[1] : one.values[i]?.n) || 0)));
    plot.start = (i) => furthest(Math.min, i);
    plot.end = (i) => furthest(Math.max, i);
    lines.forEach((list, i) => list.forEach((text, k) => back.push(label(left - 10, middle(i) + (k - (list.length - 1) / 2) * 14, text, { at: 'end' }))));
    steps.forEach((v) => v && back.push(rule(x(v), plot.top, x(v), plot.foot, 'grid')));
    front.push(rule(x(0), plot.top, x(0), plot.foot, 'base'));

    const k = stack ? 1 : all.length;
    marks.push({
      from: 'scaleX(0)',
      origin: `${px(x(0))}px 0`,
      node: svg('g', null, all.map((one, j) => {
        const paths = range(n).map((i) => {
          if (!one.values[i]?.n) return '';
          const y = middle(i) - (k * (thick + 2) - 2) / 2 + (stack ? 0 : j * (thick + 2));
          if (!stack) return piece(y, thick, x(0), x(one.values[i].n), { lying: true });
          const [a, b] = stack[j][i];
          return piece(y, thick, x(a), x(b), { lying: true, outer: isOuter(stack, j, i), gap: a ? 2 : 0 });
        });
        return svg('path', { d: paths.join(''), class: 'fill', style: colour(one.slot) });
      })),
    });
    said.forEach(({ n: value, text }, i) => {
      const below = value < 0;
      if (text) front.push(label(below ? plot.start(i) - 6 : plot.end(i) + 6, middle(i), text, { at: below ? 'end' : 'start', class: 'value' }));
    });
    bottom = plot.foot;
    here ||= plot;
    if (steps.length) {
      for (const one of beside(steps.map((v, i) => ({ x: x(v), lines: [texts[i]] })), 0, width)) back.push(label(one.x, bottom + 14, one.lines[0]));
      bottom += 22;
    }
  }
  return {
    width,
    // (The card has to fit in the page, also when there is only one bar with many parts.)
    height: Math.max(bottom + 2, series.length * 19 + (stacked ? 35 : 9)),
    back,
    marks,
    front,
    stops: n,
    near(_, y) {
      here = plots.filter((plot) => y >= plot.top - 12).at(-1) || plots[0];
      return Math.max(0, Math.min(n - 1, Math.floor((y - here.top) / tall)));
    },
    spot: (i) => ({
      clear: { x: here.start(i), y: here.top + i * tall, w: here.end(i) - here.start(i), h: tall },
      under: plots.map((plot) => svg('rect', { x: 0, y: px(plot.top + i * tall), width, height: tall, rx: 6, class: 'hover' })),
    }),
    told: (i) => pointTold(chart, i),
  };
}

const RING = { size: 188, outer: 90, inner: 56 };
/** A pie, as a ring with the total in it. */
function ring(chart) {
  const { size, outer, inner } = RING;
  const { parts, total, series } = chart;
  const [one] = series;
  const centre = size / 2;
  const ends = []; // where each part ends, of a whole turn
  let turn = 0;
  const node = svg('g', null, parts.map((part) => {
    const [a, b] = [turn, (turn += part.share)];
    const angle = (by) => by * 2 * Math.PI - Math.PI / 2;
    const on = (r, way) => `${px(centre + r * Math.cos(way))} ${px(centre + r * Math.sin(way))}`;
    ends.push(b);
    if (parts.length === 1) return svg('circle', { cx: centre, cy: centre, r: (outer + inner) / 2, class: 'whole', 'stroke-width': outer - inner, style: colour(part.slot) });
    // The gap between two parts is as wide outside as inside; a very small part is mostly gap, but never nothing.
    const edge = (r, gap) => [angle(a) + gap / r, angle(b) - gap / r];
    const tiny = (b - a) * 2 * Math.PI * inner < 3;
    const [[o1, o2], [i1, i2]] = [edge(outer, tiny ? 0 : 1), edge(inner, tiny ? 0 : 1)];
    const arc = (r, way, to) => `A${r} ${r} 0 ${b - a > 0.5 ? 1 : 0} ${way} ${on(r, to)}`;
    return svg('path', { d: `M${on(outer, o1)}${arc(outer, 1, o2)}L${on(inner, i2)}${arc(inner, 0, i1)}Z`, class: 'fill part', style: colour(part.slot) });
  }));
  const sum = textOf(one, total);
  const short = wide(sum) * 1.5 <= inner * 2 - 16 ? sum : shortText(total.n, one.unit);
  return {
    width: size,
    height: size,
    back: [],
    marks: [{ node }],
    front: [label(centre, centre - 7, short, { class: 'total' }), label(centre, centre + 13, t('Total'))],
    stops: parts.length,
    near(x, y) {
      const far = Math.hypot(x - centre, y - centre);
      if (far < inner - 6 || far > outer + 6) return -1;
      const at = (Math.atan2(y - centre, x - centre) / (2 * Math.PI) + 1.25) % 1;
      const i = ends.findIndex((b) => at < b);
      return i < 0 ? parts.length - 1 : i;
    },
    // (In the middle, over the total: beside the part it would cover others, or their names.)
    spot: (i) => ({ clear: { x: centre, y: centre }, pick: node.children[i] }),
    told: (i) => ({ title: partName(chart, parts[i]), rows: [{ slot: parts[i].slot, name: share(parts[i].share), text: textOf(one, parts[i].value) }] }),
  };
}
const partName = (chart, part) => (part.slot < 0 ? t('Other ({n})', { n: part.count }) : labelOf(chart, part));

// ---- The element -----------------------------------------------------------------------------------------------------

let ids = 0;
const GROWS = 320; // how long the first drawing takes, in ms

/**
 * chartView({ set }) -> { node, draw(grid, { order, editable, type, aside }) }. set(key, value): change the setting chart, x or y of
 * the block; '' takes it out. aside: buttons to put at the end of its head. See chartOf() for the grid, the order and the type.
 */
export function chartView({ set }) {
  const id = `chart-${++ids}`;
  const title = el('p', { class: 'chart-title' });
  const legend = el('div', { class: 'legend', role: 'group' });
  const tune = button('', { icon: TUNE, round: true, 'aria-expanded': 'false', 'aria-controls': `${id}-setup`, onclick: () => fold(!open) });
  const head = el('div', { class: 'chart-head' });
  const strip = setup({ id: `${id}-setup`, set });
  const drawing = svg('g', { 'aria-hidden': 'true' });
  const surface = svg('svg', { class: 'drawing', role: 'application', tabindex: 0, 'aria-describedby': `${id}-hint` }, drawing);
  const parts = el('ul', { class: 'parts' });
  const card = el('div', { class: 'tip', 'aria-hidden': 'true', hidden: true });
  const body = el('div', { class: 'chart-body' }, surface);
  const nothing = el('p', { class: 'no-chart' });
  const notes = el('div', { class: 'chart-notes' });
  const hint = el('p', { class: 'sr', id: `${id}-hint` });
  const node = el('section', { class: 'chart' }, head, strip.node, body, nothing, notes, hint);

  const hidden = new Set(); // names of columns that are out of the drawing for the moment
  const keys = new Map(); // name -> its button in the legend
  let given = []; // what draw() was called with last
  let said = ''; // what there was to draw then
  let chart = null;
  let shown = null; // the chart as drawn: without what is hidden, and what there is no room for
  let picture = null;
  let width = 0;
  let zoom = 1; // see larger()
  let open = false;
  let begun = 0; // when the first drawing started to grow
  let look = ''; // what kind of drawing it is, and of which columns
  let marks = null; // the group with its columns, lines or dots
  let active = null; // the point that the card is about: { i, name }
  let spoken = false; // and whether a screen reader was told of it
  let layers = [];

  // ---- Drawing

  function draw(grid, { order, editable = false, type, aside = null } = {}) {
    // (The words may still have to come.)
    const now = [grid, order, editable, type, t('Chart'), aside];
    if (now.every((v, i) => v === given[i])) return;
    given = now;
    const next = chartOf(grid, { order, type });
    const key = JSON.stringify([next, ...now.slice(2, -1), !!aside]);
    if (key === said) return;
    said = key;
    chart = next;
    render();
  }

  function render() {
    if (!chart) return;
    const [, , editable] = given;
    const { series, empty } = chart;
    node.setAttribute('aria-label', t('Chart'));
    hint.textContent = t('The arrow keys go from point to point.');
    tune.title = t('Chart settings');
    tune.setAttribute('aria-label', t('Chart settings'));
    strip.node.hidden = !(editable && open);
    if (editable) strip.draw(chart);

    // Colours need names where one plot has two of them; a plot for each has its name over it.
    const colours = !empty && plotsOf(series, chart.stacked).length < series.length;
    const seen = colours ? series.filter(({ ref }) => !hidden.has(ref)) : [];
    const visible = seen.length ? seen : series;
    if (colours) drawLegend(visible);
    else title.textContent = empty ? '' : titleOf(chart);
    place(head, [colours ? legend : title, editable && tune, given.at(-1)]);
    body.hidden = !!empty;
    nothing.hidden = !empty;
    if (empty === 'positive') nothing.textContent = t('A pie needs numbers above zero.');
    else nothing.textContent = editable ? t('Nothing to draw yet. Type some numbers in the table, and they show here.') : t('There are no numbers to draw.');
    width = Math.floor(node.clientWidth);
    if (empty || !width) {
      picture = shown = null;
      hide();
    } else drawPicture(visible);
    const list = (shown || chart).notes.map((note) => noteText(note, chart));
    if (list.join('\n') !== [...notes.children].map((p) => p.textContent).join('\n')) notes.replaceChildren(...list.map((text) => el('p', null, text)));
  }

  function drawPicture(visible) {
    const { type } = chart;
    zoom = larger(width);
    const room = Math.floor(width / zoom);
    dip(surface);
    shown = { ...chart, series: visible };
    const had = picture;
    // Columns and bars that there is room for.
    if (type === 'columns') {
      const least = Math.max(3, chart.stacked ? 3 : Math.max(...plotsOf(visible).map((plot) => plot.series.length)) * 1.5 + 1);
      shown = firstOf(shown, tens((room - 48) / least));
    } else if (type === 'bars') shown = firstOf(shown, tens(1400 / rowOf(visible, chart.stacked).tall / plotsOf(visible, chart.stacked).length));
    picture = type === 'pie' ? ring(shown) : type === 'bars' ? lying(shown, room) : upright(shown, room);

    const [across, down] = [picture.width, Math.ceil(picture.height)];
    surface.setAttribute('width', across * zoom);
    surface.setAttribute('height', down * zoom);
    surface.setAttribute('viewBox', `0 0 ${across} ${down}`);
    surface.setAttribute('aria-label', nameOf(shown));
    layers = [svg('g'), svg('g')];
    // Another kind of chart or other columns: the new marks come while the old ones go, if they were in as large a drawing.
    // (New numbers just show.)
    const looked = look;
    look = [type, shown.stacked, shown.x.col, ...visible.map(({ col }) => col)].join();
    const fades = look !== looked && !growing();
    const old = fades && had?.width === picture.width && had.height === picture.height ? marks : null;
    marks = svg('g', null, picture.marks.map((mark) => mark.node));
    drawing.replaceChildren(...picture.back, layers[0], ...(old ? [old] : []), marks, ...picture.front, layers[1]);
    if (fades) animate(marks, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    if (old) leave(old, { duration: 200 });
    if (type === 'pie') drawParts();
    place(body, [surface, type === 'pie' && parts, card]);
    body.classList.toggle('pie', type === 'pie');
    grow();
    if (active) {
      // The same point as before, if it is still there.
      const same = [active.i, ...range(picture.stops)].find((i) => i < picture.stops && picture.told(i).title === active.name);
      if (same == null) hide();
      else show(same);
    }
  }
  const tens = (n) => Math.max(5, n > 20 ? Math.floor(n / 10) * 10 : Math.floor(n));

  const growing = () => !begun || performance.now() - begun < GROWS;
  /** The first time, columns grow and lines fade in. (A text that comes meanwhile goes on with it.) */
  function grow() {
    if (!growing()) return;
    begun ||= performance.now();
    const at = performance.now() - begun;
    const go = (part, frames) => {
      const { animation } = animate(part, frames, { duration: GROWS });
      if (animation) animation.currentTime = at;
    };
    for (const { node: mark, from, origin } of picture.marks) {
      if (origin) mark.style.transformOrigin = origin;
      go(mark, from ? [{ transform: from }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }]);
    }
    for (const part of picture.front) go(part, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }]);
  }

  /** The names of the colours. A press takes one out of the drawing for the moment, or puts it back. */
  function drawLegend(visible) {
    legend.setAttribute('aria-label', t('Show or hide'));
    for (const ref of keys.keys()) if (!chart.series.some((one) => one.ref === ref)) keys.delete(ref);
    const list = chart.series.map((one) => {
      if (!keys.has(one.ref)) {
        const toggle = () => {
          if (!hidden.delete(one.ref)) hidden.add(one.ref);
          // (Without the last one, all are back.)
          if (chart.series.every(({ ref }) => hidden.has(ref))) hidden.clear();
          render();
        };
        keys.set(one.ref, el('button', { type: 'button', class: 'key', onclick: toggle }, el('i'), el('span')));
      }
      const key = keys.get(one.ref);
      const [mark, name] = key.children;
      mark.className = { line: 'stroke', area: 'stroke', dots: 'round' }[chart.type] || '';
      mark.style.setProperty('--c', `var(--s${one.slot + 1})`);
      name.textContent = key.title = words(one.name);
      key.setAttribute('aria-pressed', String(visible.includes(one)));
      return key;
    });
    place(legend, list);
  }
  /** A pie's parts, with what each is and its share. */
  function drawParts() {
    parts.replaceChildren(...shown.parts.map((part) => el(
      'li',
      null,
      el('i', { style: colour(part.slot) }),
      el('span', { class: 'part-name' }, partName(shown, part)),
      el('span', { class: 'part-value' }, textOf(shown.series[0], part.value)),
      el('span', { class: 'part-share' }, share(part.share)),
    )));
  }

  function nameOf(drawn) {
    const kind = `${kindText(drawn)}: ${titleOf(drawn)}.`;
    if (drawn.type === 'pie') {
      const [first] = drawn.parts;
      return `${kind} ${t('The largest part is {name}, {share}.', { name: partName(drawn, first), share: share(first.share) })}`;
    }
    const ends = endsOf(drawn.series);
    if (!ends) return kind;
    const [low, high] = ends.map(({ series: one, i, value }) => {
      const where = drawn.type === 'dots' && drawn.points[i].name ? words(drawn.points[i].name) : labelOf(drawn, drawn.points[i]);
      return `${textOf(one, value)} (${drawn.series.length > 1 ? `${words(one.name)}, ` : ''}${where})`;
    });
    return `${kind} ${t('Lowest: {low}. Highest: {high}.', { low, high })}`;
  }

  // ---- The card with the numbers at a point

  function show(i, { speak } = {}) {
    if (i < 0 || !picture || i >= picture.stops) return hide();
    const told = picture.told(i);
    const moved = active?.i !== i;
    active = { i, name: told.title };
    const { under: behind = [], over = [], pick, clear } = picture.spot(i);
    layers[0].replaceChildren(...behind.filter(Boolean));
    layers[1].replaceChildren(...over.filter(Boolean));
    drawing.classList.toggle('picked', !!pick);
    drawing.querySelector('.pick')?.classList.remove('pick');
    pick?.classList.add('pick');
    card.replaceChildren(
      ...(told.title ? [el('p', null, told.title)] : []),
      ...told.rows.map((row) => el('div', null, el('i', { style: row.slot == null ? { '--c': 'transparent' } : colour(row.slot) }), el('span', null, row.name), el('b', null, row.text ?? '–'))),
      ...(told.total ? [el('div', { class: 'sum' }, el('span', null, t('Total')), el('b', null, told.total))] : []),
    );
    const fresh = card.hidden;
    card.hidden = false;
    put(clear);
    if (fresh) animate(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 100 });
    if (speak && moved) {
      spoken = true;
      const rows = told.rows.filter((row) => row.text != null).map((row) => `${row.name}: ${row.text}`);
      say([told.title, ...(rows.length ? rows : [t('No number')]), told.total && `${t('Total')}: ${told.total}`].filter(Boolean).join(', '));
    }
    return undefined;
  }
  /** Put the card beside what it is about, inside the page: the frame ends there. */
  function put({ x, y, w = 0, h: tall = 0 }) {
    const frame = body.getBoundingClientRect();
    const own = surface.getBoundingClientRect();
    const page = document.documentElement.getBoundingClientRect();
    const [cw, ch] = [card.offsetWidth, card.offsetHeight];
    [x, y, w, tall] = [x, y, w, tall].map((n) => n * zoom);
    const [left, top] = [own.left - frame.left + x, own.top - frame.top + y];
    const most = frame.width - cw;
    let at = left + w + 8;
    let down = tall > ch ? top + 4 : top + tall / 2 - ch / 2;
    if (at > most) at = left - cw - 8;
    if (!w) at = left - cw / 2;
    // No room at either side: over or under it, or for something tall in the half where it isn't.
    else if (at < 0) {
      const after = left + w / 2 < frame.width / 2;
      at = tall > ch ? (after ? most : 0) : left + w / 2 - cw / 2;
      if (tall <= ch) down = top - ch - 8 > page.top - frame.top ? top - ch - 8 : top + tall + 8;
    }
    down = Math.max(page.top - frame.top + 4, Math.min(down, page.bottom - frame.top - ch - 4));
    card.style.transform = `translate(${Math.round(Math.max(0, Math.min(at, most)))}px, ${Math.round(down)}px)`;
  }
  function hide() {
    if (spoken) say(''); // (what is over isn't to be read any more)
    spoken = false;
    active = null;
    card.hidden = true;
    layers.forEach((layer) => layer.replaceChildren());
    drawing.classList.remove('picked');
  }

  const nearest = (e) => {
    const own = surface.getBoundingClientRect();
    return picture ? picture.near((e.clientX - own.left) / zoom, (e.clientY - own.top) / zoom) : -1;
  };
  // A finger: a tap opens the card, one more closes it, and moving sideways takes it along. (Up and down scrolls the note.)
  let finger = null;
  surface.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') finger = { x: e.clientX, was: active?.i, moved: false };
  });
  surface.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') show(nearest(e));
    else if (finger && (finger.moved ||= Math.abs(e.clientX - finger.x) > 8)) show(nearest(e));
  });
  surface.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && finger && !finger.moved) {
      const i = nearest(e);
      if (i === finger.was) hide();
      else show(i);
    }
    finger = null;
  });
  surface.addEventListener('pointercancel', () => (finger = null));
  surface.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && hide());
  document.addEventListener('pointerdown', (e) => !surface.contains(e.target) && hide());
  surface.addEventListener('focus', () => !active && surface.matches(':focus-visible') && show(0, { speak: true }));
  surface.addEventListener('blur', hide);
  surface.addEventListener('keydown', (e) => {
    if (!picture || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEscape(e)) {
      if (!active) return;
      e.stopPropagation();
      hide();
    } else {
      const end = picture.stops - 1;
      const far = Math.max(1, Math.round(end / 10));
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: far, PageUp: -far, Home: -Infinity, End: Infinity }[e.key];
      if (!by) return;
      show(Math.max(0, Math.min(end, active ? active.i + by : by === 1 || by === -Infinity ? 0 : end)), { speak: true });
    }
    e.preventDefault();
  });

  // ---- Around it

  function fold(to) {
    open = to;
    tune.setAttribute('aria-expanded', String(open));
    strip.node.hidden = !open;
    if (open) animate(strip.node, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 150 });
  }

  // (In the next frame: drawing changes the height, which the page watches as well.)
  new ResizeObserver(() => Math.floor(node.clientWidth) !== width && requestAnimationFrame(render)).observe(node);

  return { node, draw };
}

/** The strip with the chart's settings: the kind of chart, the column with the labels, the ones with the values. */
function setup({ id, set }) {
  let chart = null;
  const pick = (type) => type !== chart.type && set('chart', writeType(type, chart.stacked));
  const kinds = TYPES.map((type) => button('', { icon: ICONS[type], round: true, role: 'radio', onclick: () => pick(type) }));
  const kind = el('div', { class: 'kinds', role: 'radiogroup' }, kinds);
  const stack = button('', { onclick: () => set('chart', writeType(chart.type, !chart.stacked)) });
  const chips = el('div', { class: 'picks', role: 'group' });
  const list = select('', [], '', pickLabels);
  const valuesName = el('span', { class: 'setting-name', 'aria-hidden': 'true' });
  const labelsName = el('span', { class: 'setting-name', 'aria-hidden': 'true' });
  const labels = el('div', { class: 'setting' }, labelsName, list.el);
  const values = el('div', { class: 'setting' }, valuesName, chips);
  const node = el('div', { class: 'setup', id, role: 'group', hidden: true }, el('div', { class: 'setting' }, kind, stack), labels, values);
  const chipOf = new Map(); // a column's name -> its chip
  let listed = ''; // what is in the list of columns

  kind.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const at = kinds.indexOf(document.activeElement);
    if (!by || at < 0) return;
    e.preventDefault();
    const next = (at + by + TYPES.length) % TYPES.length;
    kinds[next].focus();
    pick(TYPES[next]);
  });

  function pickLabels(ref) {
    set('x', chart.columns.findIndex((c) => c.ref === ref) === chart.usual.x ? '' : ref);
  }
  /** Take a column in or out; the last one stays, and a pie has only one. */
  function pickValue(i) {
    const now = chart.series.map(({ col }) => col);
    const had = now.includes(i);
    if (had && now.length < 2) return;
    const next = chart.type === 'pie' ? [i] : had ? now.filter((col) => col !== i) : [...now, i].sort((a, b) => a - b);
    const { y } = chart.usual;
    set('y', next.length === y.length && next.every((col, k) => col === y[k]) ? '' : next.map((col) => chart.columns[col].ref).join(', '));
  }

  function draw(next) {
    chart = next;
    node.setAttribute('aria-label', t('Chart settings'));
    kind.setAttribute('aria-label', t('Kind of chart'));
    TYPES.forEach((type, i) => {
      const on = type === chart.type;
      kinds[i].setAttribute('aria-checked', String(on));
      kinds[i].tabIndex = on ? 0 : -1;
      kinds[i].title = kindText({ type });
      kinds[i].setAttribute('aria-label', kinds[i].title);
    });
    stack.lastChild.textContent = t('Stacked');
    stack.setAttribute('aria-pressed', String(chart.stacked));
    stack.hidden = !chart.stacks;

    const { columns, x } = chart;
    const options = [...columns.filter((c) => chart.type !== 'dots' || c.kind !== 'text').map((c) => ({ value: c.ref, label: words(c.name) })), { value: ROWS, label: t('Row numbers') }];
    const value = x.col < 0 ? ROWS : columns[x.col].ref;
    labelsName.textContent = t('Labels');
    list.input.setAttribute('aria-label', t('Labels'));
    // (Left alone when nothing changed: it may be open.)
    const now = JSON.stringify([value, options]);
    if (now !== listed) list.set(value, options);
    listed = now;

    valuesName.textContent = t('Values');
    chips.setAttribute('aria-label', t('Values'));
    const able = columns.map((c, i) => ({ ...c, i })).filter(({ kind: of, i }) => of === 'number' && (i !== x.col || chart.series.some(({ col }) => col === i)));
    for (const ref of chipOf.keys()) if (!able.some((c) => c.ref === ref)) chipOf.delete(ref);
    place(chips, able.map(({ ref, name, slot, i }) => {
      if (!chipOf.has(ref)) chipOf.set(ref, el('button', { type: 'button', class: 'button text column' }, el('i'), el('span')));
      const chip = chipOf.get(ref);
      chip.onclick = () => pickValue(i);
      chip.firstChild.style.setProperty('--c', `var(--s${slot + 1})`);
      chip.lastChild.textContent = chip.title = words(name);
      const on = chart.series.some(({ col }) => col === i);
      chip.setAttribute('aria-pressed', String(on));
      chip.disabled = !on && chart.type !== 'pie' && chart.series.length >= MOST_SERIES;
      return chip;
    }));
    values.hidden = !able.length;
  }
  return { node, draw };
}
