// A chart of the numbers in a list: bars, a line or a pie. Here is what they have in common, which numbers show, and how one is pointed at; and how bars are drawn. The others are in plot.js.
import { dateOf, dateText, el, num } from 'notes-kit';
import { addDays, today } from '../functions.js';
import { show } from '../texts.js';
import { fitNames } from './names.js';
import { everyOf, line, named, pie, slicesOf } from './plot.js';
import { numberOf, put, say } from './tools.js';
import { hideTip, showTip } from './tip.js';

const SAMPLE = [4, 6, 5, 7, 3, 6, 5];
const isThing = (v) => !!v && typeof v === 'object';
/** What the number of a thing is, null when it has none. Without a field it is the thing itself. */
const numberIn = (v, field) => ((n) => (Number.isFinite(n) ? n : null))(numberOf(isThing(v) ? v[field] : v, null) ?? NaN);
/** What something is called. (A number may be a year: it stays as it is, without 2,026.) */
const nameOf = (v) => (Number.isFinite(v) ? String(v) : show(v));
/** A name as it stands below a number: a day is written short, 1/17. */
const short = (v) => (dateOf(v) ? dateText(v, { month: 'numeric', day: 'numeric' }) : nameOf(v));
const listIn = (p) => ((list) => (Array.isArray(list) ? list : [list]))(p.value('values', []));

/** The last numbers of the list, for bars and lines: [{ value, name, long }]. long: the name where there is room for it. */
function rowsOf(p) {
  const { labels = 'none', now, field, nameField } = p.props;
  const most = Math.max(Math.round(+p.props.most || 7), 1);
  // (A list that gets its number when the day is over has none for today yet.)
  const things = [...listIn(p), ...(labels === 'weekdays' && now ? [p.value('now', 0)] : [])].slice(-most);
  let rows = things.map((thing) => ({ value: numberIn(thing, field), thing }));
  // (A week has all of its days, also in the first one.)
  if (labels === 'weekdays') rows = [...Array.from({ length: most - rows.length }, () => ({ value: null })), ...rows];
  // (On the canvas: how it looks once there is something in it.)
  if (p.design && !rows.some(({ value }) => value)) rows = Array.from({ length: Math.min(rows.length || 7, most) }, (_, i) => ({ value: SAMPLE[i % 7] }));
  return rows.map(({ value, thing }, i) => {
    const day = labels === 'weekdays' && addDays(today(), i - rows.length + 1);
    const name = day ? dateText(day, { weekday: 'narrow' }) : labels === 'numbers' ? num(i + 1) : labels === 'names' && nameField ? short(thing?.[nameField]) : '';
    return { value, name, long: day ? dateText(day, { weekday: 'short' }) : name };
  });
}
/** What a pie is made of: [{ name, value }]. Without a field each thing counts 1, so that it shows how many there are of each. */
function sharesOf(p) {
  const { field, nameField } = p.props;
  const all = listIn(p).map((one, i) => (isThing(one) ? { name: nameOf(nameField ? one[nameField] : one), value: field ? numberIn(one, field) : 1 } : typeof one === 'number' ? { name: num(i + 1), value: one } : { name: show(one), value: 1 }));
  if (!p.design || all.some(({ value }) => value > 0)) return all;
  return p.samples(p.props.values).map((one, i, { length }) => ({ name: nameOf(nameField && isThing(one) ? one[nameField] : one), value: length - i }));
}
/** Which ones stand out. (Equal ones that are the highest all do.) */
const markedIn = (rows, mark = 'last') => {
  const values = rows.map(({ value }) => value ?? -Infinity);
  const highest = Math.max(...values);
  return mark === 'none' ? [] : mark === 'highest' ? values.flatMap((v, i) => (v === highest ? [i] : [])) : [values.findLastIndex((v) => v > -Infinity)];
};

const FEW = 14; // no more bars than this have all of their names below
/** what: { rows, marked, top, labels }. (The bars stay, so that they grow.) */
function bars(node, { rows, marked, top, labels }) {
  const values = rows.map(({ value }) => Math.max(value ?? 0, 0));
  const full = Math.max(...values, top, 1e-9);
  const every = rows.length > FEW ? everyOf(rows.length) : 1;
  while (node.children.length > rows.length) node.lastChild.remove();
  while (node.children.length < rows.length) node.append(el('div', { class: 'bar' }, el('span', { class: 'space' }, el('i')), el('small')));
  node.style.setProperty('--bars', rows.length);
  node.classList.toggle('many', every > 1);
  const marks = rows.map(({ name, long }, i) => {
    const bar = node.children[i];
    const fill = bar.firstChild.firstChild;
    bar.classList.toggle('marked', marked.includes(i));
    bar.classList.toggle('zero', !values[i]);
    fill.style.height = `${values[i] ? Math.max((values[i] / full) * 100, 4) : 0}%`;
    say(bar.lastChild, (rows.length - 1 - i) % every ? '' : name);
    bar.lastChild.hidden = labels === 'none';
    bar.lastChild.removeAttribute('style');
    return { x: (i + 0.5) / rows.length, words: named(long, values[i]), nodes: [bar], spot: () => fill.getBoundingClientRect() };
  });
  return { marks, names: every > 1 ? [...node.children].map((bar) => bar.lastChild).filter((name) => name.textContent) : [] };
}

const LOOKS = { bars, line, pie };
export const chart = {
  make(p) {
    const node = el('div', { role: 'img' });
    let look = '';
    let key = ''; // what is drawn
    let drawn = null; // what one of LOOKS gave
    let near = null; // the one of its marks that is pointed at
    let finger = false;

    /** Points at one of them, or at none. */
    function point(mark) {
      if (mark === near) return;
      near?.nodes.forEach((one) => one.classList.remove('near'));
      if (!near !== !mark) for (const [kind, fn] of [['scroll', leave], ['pointerdown', outside]]) document[mark ? 'addEventListener' : 'removeEventListener'](kind, fn, true);
      near = mark;
      node.classList.toggle('picked', !!near);
      if (!near) return void hideTip();
      near.nodes.forEach((one) => one.classList.add('near'));
      showTip(near.words, near.spot());
    }
    const fit = () => drawn && fitNames(node, drawn.names || []);
    const seen = new ResizeObserver(fit);
    seen.observe(node);
    const leave = () => point(null);
    const outside = (e) => !node.contains(e.target) && leave();
    function under(e) {
      const { marks, plot = node } = drawn;
      if (look === 'pie') return marks[e.target.closest?.('[data-n]')?.dataset.n] || null;
      const { left, width } = plot.getBoundingClientRect();
      const x = (e.clientX - left) / width;
      return marks.reduce((best, mark) => (!best || Math.abs(mark.x - x) < Math.abs(best.x - x) ? mark : best), null);
    }
    if (!p.design) {
      node.addEventListener('pointerdown', (e) => (finger = e.pointerType === 'touch'));
      node.addEventListener('pointermove', (e) => e.pointerType !== 'touch' && point(under(e)));
      node.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && leave());
      // (In a card that does something a tap is for that.)
      node.addEventListener('click', (e) => finger && !node.closest('.pressable') && point(under(e) === near ? null : under(e)));
    }

    return {
      el: node,
      update() {
        const { mark, height = 'medium', labels = 'none' } = p.props;
        const next = Object.hasOwn(LOOKS, p.props.look ?? '') ? p.props.look : 'bars';
        const nothing = p.words('Nothing here yet');
        put(node, { className: `part chart look-${next} ${height}` });
        const rows = next === 'pie' ? [] : rowsOf(p);
        const marked = markedIn(rows, mark);
        const what = next === 'pie' ? { slices: slicesOf(sharesOf(p), p.words('Other')) } : { rows, labels, marked: next === 'line' ? marked[0] : marked, top: numberOf(p.value('top'), 0), low: numberOf(p.value('low'), null) };
        const now = JSON.stringify([next, what, nothing]);
        if (now === key) return;
        leave();
        if (next !== look) node.replaceChildren();
        [key, look] = [now, next];
        drawn = LOOKS[look](node, { ...what, nothing, soft: !p.design });
        fit();
        node.setAttribute('aria-label', drawn.marks.map(({ words }) => words).join(', ') || nothing);
      },
      remove() {
        seen.disconnect();
        leave();
      },
    };
  },
};
