// The lines and pies of a chart (chart.js): what they show of some numbers, and how that is drawn. Each look is drawn by line(node, what) or pie(node, what), which gives { marks }:
// what one can point at, [{ x, words, nodes, spot() }], spot() being where its label belongs.
import { animate, el, num, percent, svg } from 'notes-kit';
import { round } from '../functions.js';

const MANY = 31; // more dots than this would be a line of their own
/** Every how many of so many things have their name below, counted from the last: at most seven names. */
export const everyOf = (many) => Math.max(Math.ceil(many / 7), 1);

/** The numbers that a line goes between: { min, max }, round ones. From 0, or from `low`, unless all of them lie close together. null is none. */
export function scale(values, low = null) {
  const all = values.filter((v) => v != null);
  if (!all.length) return { min: 0, max: 1 };
  let [min, max] = [Math.min(...all), Math.max(...all)];
  if (low != null) min = Math.min(low, min);
  else if (min > 0 && max - min > min / 2) min = 0;
  else if (max < 0 && max - min > -max / 2) max = 0;
  if (min === max) [min, max] = min > 0 ? [0, max] : min < 0 ? [min, 0] : [0, 1];
  const ten = 10 ** Math.floor(Math.log10((max - min) / 2));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * ten).find((n) => (max - min) / n <= 4);
  return { min: round(Math.floor(min / step + 1e-9) * step, 10), max: round(Math.ceil(max / step - 1e-9) * step, 10) };
}

/** How far along (%) one of so many is. */
const along = (i, many) => (many < 2 ? 50 : round((i / (many - 1)) * 100, 3));
/** The line and what is between it and the 0, as paths in a box of 100 by 100, and where each number is: { d, area, at: [{ x, y } or null] }. Where a number is missing there is a gap. */
export function pathsOf(values, { min, max }) {
  const y = (v) => round(100 - ((v - min) / (max - min)) * 100, 3);
  const ground = y(Math.min(Math.max(0, min), max));
  const at = values.map((v, i) => (v == null ? null : { x: along(i, values.length), y: y(v) }));
  let [d, area] = ['', ''];
  let from = null;
  at.forEach((point, i) => {
    if (!point) return void (from = null);
    d += `${from == null ? 'M' : 'L'}${point.x} ${point.y}`;
    if (from == null) from = i;
    if (!at[i + 1]) area += `M${at[from].x} ${ground}${at.slice(from, i + 1).map((one) => `L${one.x} ${one.y}`).join('')}L${point.x} ${ground}Z`;
  });
  return { d, area, at, ground };
}

/** How far a text at x % is moved by itself: to its middle, or so that it stays inside when it is too wide for the edge. */
const aside = (x, text) => `translateX(${-([...text].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0) > 5 ? x : 50)}%)`;
const nameAt = (name, x, isMarked) => el('small', { class: isMarked && 'marked', style: { left: `${x}%`, transform: aside(x, name) } }, name);

/** What stands for a number when it is pointed at, and for who can't see it. */
export const named = (name, value) => (name ? `${name}: ${num(value)}` : num(value));
/** If the number of a dot belongs below it: the line comes down to it, so it would be drawn through the number above. */
export function isLow(at, i) {
  const beside = [at[i - 1], at[i + 1]].filter(Boolean);
  return at[i].y < 76 && beside.length > 0 && beside.every(({ y }) => y < at[i].y - 4);
}
const fade = (node) => animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });

/** what: { rows: [{ value, name, long }], marked, low, nothing, soft }. Gives the plot too, as x is the share of its width. */
export function line(node, { rows, marked, low, nothing, soft }) {
  const values = rows.map((row) => row.value);
  const isEmpty = values.every((v) => v == null);
  const { min, max } = scale(values, low);
  const { d, area, at, ground } = pathsOf(values, { min, max });
  const every = everyOf(rows.length);
  const dots = at.map((point, i) => {
    if (!point) return null;
    const words = num(values[i]);
    return el('i', { class: i === marked ? 'dot marked' : 'dot', style: { left: `${point.x}%`, top: `${point.y}%` } }, i === marked && el('b', { class: isLow(at, i) && 'low', style: { transform: aside(point.x, words) } }, words));
  });
  const plot = el(
    'div',
    { class: `plot${rows.length > MANY ? ' many' : ''}` },
    svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }, svg('path', { d: area, class: 'area' }), ground < 100 && ground > 0 && svg('path', { d: `M0 ${ground}H100`, class: 'ground' }), svg('path', { d: isEmpty ? 'M0 88L25 74L50 82L75 62L100 68' : d, class: isEmpty ? 'stroke none' : 'stroke' })),
    dots,
    isEmpty && el('p', { class: 'nothing' }, nothing),
  );
  if (soft && node.firstChild) fade(plot);
  node.replaceChildren(
    ...(isEmpty ? [] : [el('div', { class: 'scale' }, el('small', null, num(max)), el('small', null, num(min)))]),
    plot,
    ...(rows.some((row) => row.name) ? [el('div', { class: 'names' }, rows.map(({ name }, i) => name && (rows.length - 1 - i) % every === 0 && nameAt(name, along(i, rows.length), i === marked)))] : []),
  );
  return { plot, marks: rows.flatMap(({ value, long }, i) => (at[i] ? [{ x: at[i].x / 100, words: named(long, value), nodes: [dots[i]], spot: () => dots[i].getBoundingClientRect() }] : [])) };
}

const MOST = 5; // as many colours as can be told apart, whoever looks
/** The slices of a pie, [{ name, value, tone }]: what has the same name is one, and what is over becomes `other`. In the order of the list, so each keeps its colour. */
export function slicesOf(rows, other) {
  const sums = new Map();
  for (const { name, value } of rows) if (value > 0) sums.set(name, (sums.get(name) || 0) + value);
  const all = [...sums].map(([name, value], i) => ({ name, value, tone: i < MOST ? i + 1 : 0 }));
  if (all.length <= MOST + 1) return all;
  return [...all.slice(0, MOST), { name: other, value: all.slice(MOST).reduce((n, { value }) => n + value, 0), tone: 0 }];
}

const ROUND = 2 * Math.PI * 38;
const BETWEEN = 1.6; // between two slices
const circle = (more) => svg('circle', { cx: 50, cy: 50, r: 38, ...more });
/** what: { slices, nothing, soft } */
export function pie(node, { slices, nothing, soft }) {
  const total = slices.reduce((n, { value }) => n + value, 0);
  const isFirst = !node.querySelector('.tone-1');
  let from = 0;
  const all = slices.map(({ name, value, tone }, n) => {
    const part = (value / total) * ROUND;
    const length = slices.length > 1 ? Math.max(part - BETWEEN, 0.4) : ROUND;
    // (Counted back from a whole round: older Safaris draw nothing with an offset below 0.)
    const arc = circle({ class: `tone-${tone}`, 'data-n': n, ...(slices.length > 1 && { 'stroke-dasharray': `${length} ${ROUND - length}`, 'stroke-dashoffset': ROUND - from - BETWEEN / 2 }) });
    const turn = ((from + part / 2) / ROUND) * 2 * Math.PI;
    from += part;
    const [sum, share] = [round(value, 2), percent(value / total)];
    const row = el('li', { 'data-n': n }, el('i', { class: `tone-${tone}` }), el('span', { class: 'label' }, name || '–'), el('span', null, num(sum)), el('small', null, share));
    const spot = () => {
      const { left, top, width } = ring.getBoundingClientRect();
      return { left: left + width * (0.5 + 0.38 * Math.sin(turn)), top: top + width * (0.5 - 0.38 * Math.cos(turn)), width: 0 };
    };
    return { arc, length, row, mark: { words: `${named(name, sum)} (${share})`, nodes: [arc, row], spot } };
  });
  const ring = svg('svg', { viewBox: '0 0 100 100' }, all.length ? all.map(({ arc }) => arc) : circle({ class: 'none' }));
  const middle = num(round(total, 2));
  node.replaceChildren(el('div', { class: 'ring-box', style: { '--letters': middle.length } }, ring, all.length ? el('b', null, middle) : el('p', { class: 'nothing' }, nothing)), ...(all.length ? [el('ul', { class: 'legend' }, all.map(({ row }) => row))] : []));
  if (soft && !isFirst) fade(ring);
  else if (soft && all.length > 1) for (const { arc, length } of all) animate(arc, [{ strokeDasharray: `0 ${ROUND}` }, { strokeDasharray: `${length} ${ROUND - length}` }], { duration: 300 });
  return { marks: all.map(({ mark }) => mark) };
}
