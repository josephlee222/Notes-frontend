// The statistics view: how much was studied and remembered, what comes back in the next days, and how well the cards are
// known. figures() works the numbers out (stats.test.js); the rest draws them.
import { streak } from './decks.js';
import { el } from './dom.js';
import { dayOf, dayStart } from './fsrs.js';
import { iconButton, now } from './parts.js';
import { amount, dayName, list, percent, relative, t, tn, weekday } from './words.js';

const HOUR = 3600;
const WEEKS = 53;
const AHEAD = 30;
const RECENT = 30; // days that "remembered" looks at

/** What the days say: { answers, seconds } today, the row of days, the share remembered lately (null without reviews),
 *  the best row, and every day of the last `weeks` weeks as { at, answers, fresh, seconds }, from a Monday on; null for
 *  days to come. */
export function figures(days, at, weeks = WEEKS) {
  const [answers = 0, , , , seconds = 0] = days[dayOf(at)] || [];
  let [known, asked] = [0, 0];
  for (let i = 0; i < RECENT; i++) {
    const [, , right = 0, reviews = 0] = days[dayOf(dayStart(at, -i) + HOUR)] || [];
    known += right;
    asked += reviews;
  }
  const monday = -((new Date(dayStart(at) * 1000).getDay() + 6) % 7);
  const grid = Array.from({ length: weeks * 7 }, (_, i) => {
    const plus = monday - (weeks - 1) * 7 + i;
    if (plus > 0) return null;
    const day = dayStart(at, plus) + HOUR;
    const [a = 0, fresh = 0, , , secs = 0] = days[dayOf(day)] || [];
    return { at: day, answers: a, fresh, seconds: secs };
  });
  let best = 0;
  let run = 0;
  let before = null;
  for (const key of Object.keys(days).sort()) {
    const [y, m, d] = key.split('-').map(Number);
    const day = Date.UTC(y, m - 1, d) / 86400_000;
    run = day - before === 1 ? run + 1 : 1;
    before = day;
    best = Math.max(best, run);
  }
  return { answers, seconds, row: streak(days, at), best, remembered: asked ? known / asked : null, asked, grid };
}

/** A day's shade, 0 to 4, against the other days: a few long days don't make all others pale. */
export function shades(grid) {
  const all = grid.filter((d) => d?.answers).map((d) => d.answers).sort((a, b) => a - b);
  const at = (share) => all[Math.min(all.length - 1, Math.floor(all.length * share))];
  const steps = [at(0.25), at(0.5), at(0.75)];
  return (answers) => (!answers ? 0 : 1 + steps.filter((s, i) => answers > s || (i === 0 && all.length < 4)).length);
}

const duration = (seconds) => (seconds < 3600 ? amount(Math.max(1, Math.round(seconds / 60)), 'minute') : amount(Math.round(seconds / 360) / 10, 'hour'));

/** ctx: what app.js gives its views. */
export function createStats(ctx) {
  const { store } = ctx;
  const node = el('div', { class: 'view stats' });
  let drawn = '';

  // ---- The little window that says what is under the pointer ----

  const tip = el('div', { class: 'tip', role: 'status', hidden: true });
  function hint(target, value, label) {
    tip.replaceChildren(el('strong', null, value), el('span', null, label));
    tip.hidden = false;
    const a = target.getBoundingClientRect();
    const own = tip.getBoundingClientRect();
    const top = a.top - own.height - 8;
    Object.assign(tip.style, { left: `${Math.max(8, Math.min(a.left + a.width / 2 - own.width / 2, innerWidth - own.width - 8))}px`, top: `${top < 8 ? a.bottom + 8 : top}px` });
  }
  /** Marks in a chart that say what they are: pointed at, tapped, or gone through with the arrows. */
  function hinted(chart, marks, say) {
    let on = null;
    const show = (mark) => {
      if (mark === on) return;
      on?.classList.remove('on');
      on = mark;
      on?.classList.add('on');
      if (on) hint(on, ...say(Number(on.dataset.i)));
      else tip.hidden = true;
    };
    const under = (e) => show(e.target.closest?.('[data-i]') || null);
    chart.addEventListener('pointermove', under);
    chart.addEventListener('pointerdown', under);
    chart.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && show(null));
    chart.addEventListener('blur', () => show(null));
    chart.tabIndex = 0;
    chart.addEventListener('keydown', (e) => {
      const list_ = marks();
      const i = list_.indexOf(on);
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: Number(chart.dataset.down) || 0, ArrowUp: -(Number(chart.dataset.down) || 0) }[e.key];
      if (e.key === 'Escape' && on) {
        e.stopPropagation();
        return show(null);
      }
      if (!step) return undefined;
      e.preventDefault();
      const next = i < 0 ? list_.length - 1 : Math.max(0, Math.min(list_.length - 1, i + step * (Number(chart.dataset.side) || 1)));
      return show(list_[next]);
    });
  }
  const hide = () => (tip.hidden = true);
  addEventListener('scroll', hide, true);

  /** The same numbers for reading: every chart has them. */
  const table = (heads, rows) =>
    el('details', { class: 'table' }, el('summary', null, t('As a table')), el('div', null, el('table', null, el('thead', null, el('tr', null, heads.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', null, rows.map((r) => el('tr', null, r.map((c, i) => el(i ? 'td' : 'th', { scope: i ? null : 'row' }, c))))))));
  const box = (title, note, ...rest) => el('section', { class: 'chart' }, el('h2', null, title), note && el('p', { class: 'note' }, note), ...rest);

  // ---- The charts ----

  const tile = (label, value, more) => el('li', null, el('span', { class: 'label' }, label), el('strong', null, value), el('span', { class: 'more' }, more || ' '));

  function tiles(f) {
    return el(
      'ul',
      { class: 'tiles' },
      tile(t('Today'), tn(f.answers, '{n} answer', '{n} answers'), f.seconds > 0 && duration(f.seconds)),
      tile(t('In a row'), tn(f.row, '{n} day', '{n} days'), f.best > f.row && t('Longest: {n}', { n: f.best })),
      tile(t('Remembered'), f.remembered == null ? '–' : percent(f.remembered), f.remembered == null ? t('Shown after the first reviews') : t('Last 30 days, aim {share}', { share: percent(store.keep) })),
    );
  }

  /** A square for every day of the last year, a column for every week. */
  function calendar(f) {
    const shade = shades(f.grid);
    const weeks = f.grid.length / 7;
    const months = [];
    for (let w = 0; w < weeks; w++) {
      const first = f.grid[w * 7];
      const name = dayName(first.at, { month: 'short' });
      // (Room for the word: not two months within three weeks.)
      if (w && name === months.at(-1)?.name) continue;
      if (months.length && w - months.at(-1).w < 3) months.pop();
      months.push({ w, name });
    }
    const cells = f.grid.map((d, i) => (d ? el('i', { class: `s${shade(d.answers)}`, 'data-i': String(i) }) : el('b')));
    const grid = el('div', { class: 'grid', role: 'img', 'aria-label': t('Answers on each day of the last year. The arrow keys go through the days.'), 'data-down': '1', 'data-side': '7' }, cells);
    hinted(grid, () => cells.filter((c) => c.dataset.i), (i) => {
      const d = f.grid[i];
      return [tn(d.answers, '{n} answer', '{n} answers'), list([dayName(d.at), d.fresh && t('{n} new', { n: d.fresh }), d.seconds > 0 && duration(d.seconds)])];
    });
    const scroller = el(
      'div',
      { class: 'calendar' },
      el('div', { class: 'months', 'aria-hidden': 'true' }, months.map((m) => el('span', { style: `grid-column:${m.w + 1}` }, m.name))),
      el('div', { class: 'names', 'aria-hidden': 'true' }, [0, 2, 4].map((i) => el('span', { style: `grid-row:${i + 1}` }, weekday(f.grid[i].at)))),
      grid,
    );
    // (The newest weeks are what matters where the year doesn't fit.)
    requestAnimationFrame(() => (scroller.scrollLeft = scroller.scrollWidth));
    const byMonth = new Map();
    for (const d of f.grid) {
      if (!d?.answers) continue;
      const key = dayName(d.at, { month: 'long', year: 'numeric' });
      const m = byMonth.get(key) || [0, 0, 0];
      byMonth.set(key, [m[0] + 1, m[1] + d.answers, m[2] + d.seconds]);
    }
    return box(
      t('Days studied'),
      null,
      scroller,
      el('p', { class: 'scale', 'aria-hidden': 'true' }, t('Less'), [0, 1, 2, 3, 4].map((s) => el('i', { class: `s${s}` })), t('More')),
      table([t('Month'), t('Days'), t('Answers'), t('Time')], [...byMonth].reverse().map(([name, [n, a, s]]) => [name, String(n), String(a), s ? duration(s) : '–'])),
    );
  }

  /** How many cards come back on each of the next days. */
  function coming(at) {
    const days = store.forecast(AHEAD);
    const total = days.reduce((a, b) => a + b, 0);
    if (!total) return null;
    // A round number at the top, so the lines are at round numbers too.
    const most = Math.max(...days);
    const unit = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
    const top = Math.max(2, [1, 2, 4, 6, 8, 10].map((x) => x * unit).find((x) => x >= most));
    const dayAt = (i) => dayStart(at, i) + HOUR;
    const bars = days.map((n, i) => el('div', { class: `bar${i ? '' : ' first'}`, 'data-i': String(i) }, el('i', { style: `height:${(n / top) * 100}%` })));
    const plot = el('div', { class: 'plot', role: 'img', 'aria-label': t('Cards to review on each of the next 30 days. The arrow keys go through the days.') }, bars);
    hinted(plot, () => bars, (i) => [tn(days[i], '{n} card', '{n} cards'), i ? dayName(dayAt(i)) : t('Today, with what is late')]);
    return box(
      t('Coming days'),
      t('{n} cards to review in 30 days', { n: total }),
      el('div', { class: 'columns' }, el('div', { class: 'axis', 'aria-hidden': 'true' }, [top, top / 2, 0].map((n) => el('span', null, String(n)))), el('div', null, plot, el('div', { class: 'ticks', 'aria-hidden': 'true' }, [0, 7, 14, 21, 28].map((i) => el('span', { style: `left:${((i + 0.5) / AHEAD) * 100}%` }, i ? dayName(dayAt(i), { day: 'numeric', month: 'short' }) : t('Today')))))),
      table([t('Day'), t('Cards')], days.map((n, i) => [i ? relative(dayAt(i), at) : t('Today'), String(n)])),
    );
  }

  /** All cards, by how well they are known. */
  function known() {
    const s = store.states();
    const kinds = [
      ['k3', t('Learnt for 3 weeks or more'), s.long],
      ['k2', t('Learnt'), s.learnt],
      ['k1', t('Learning'), s.learning],
      ['k0', t('New'), s.fresh],
    ];
    const total = kinds.reduce((n, k) => n + k[2], 0);
    if (!total) return null;
    return box(
      t('Your cards'),
      list([tn(total, '{n} card', '{n} cards'), s.aside && t('{n} set aside', { n: s.aside })]),
      el('div', { class: 'whole', 'aria-hidden': 'true' }, kinds.filter((k) => k[2]).map(([cls, , n]) => el('i', { class: cls, style: `flex:${n} 0 0` }))),
      el('ul', { class: 'legend' }, kinds.map(([cls, label, n]) => el('li', null, el('i', { class: cls }), el('span', null, label), el('strong', null, String(n)), el('span', { class: 'share' }, percent(n / total))))),
    );
  }

  function draw() {
    const at = now();
    // (Not for nothing: a chart may be scrolled, or have a table open.)
    const is = JSON.stringify([store.days, store.forecast(AHEAD), store.states(), store.keep, dayOf(at), ctx.loaded]);
    if (is === drawn) return;
    drawn = is;
    const open = [...node.querySelectorAll('details')].map((d) => d.open);
    const f = figures(store.days, at);
    const some = Object.keys(store.days).length > 0;
    node.replaceChildren(
      ...[
        el('header', { class: 'head' }, iconButton('back', t('Back'), () => ctx.go({ name: 'home' }, -1), { 'data-key': 'back' }), el('div', { class: 'head-text' }, el('h1', { tabIndex: -1 }, t('Statistics')))),
        !some && ctx.loaded && el('div', { class: 'message' }, el('h2', null, t('Nothing studied yet')), el('p', null, t('What you study shows here from the first card on.'))),
        some && tiles(f),
        some && calendar(f),
        coming(at),
        known(),
        tip,
      ].filter(Boolean),
    );
    tip.hidden = true;
    node.querySelectorAll('details').forEach((d, i) => (d.open = !!open[i]));
  }

  return { node, draw, title: t('Statistics'), leave: () => removeEventListener('scroll', hide, true) };
}
