// The year: a small garden for each month, and what the year was like. A small garden is a few shapes for all its days
// together, so a whole year is drawn in a moment.
import { daysOf, monthOf, monthsOf, weekdayOf, weeksOf } from './days.js';
import { el, ICONS, picture, rise, say } from './dom.js';
import { brightest, weekdays } from './figures.js';
import { plantPicture } from './garden.js';
import { bouquet } from './month.js';
import { MOODS, moodOf } from './moods.js';
import { monthName, monthShort, num, t, tn, together, weekdayName, yearName } from './words.js';

const n = (x) => Math.round(x * 10) / 10;
const dot = (x, y, r) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** Each mood's plant seen from far: how high it is, and its shapes with their colour. x, y is the top of its stem. */
export const SMALL = {
  sunflower: { high: 10, parts: [['#ffb300', (x, y) => dot(x, y, 3.7)], ['#5f3d1f', (x, y) => dot(x, y, 1.6)]] },
  tulip: { high: 8, parts: [['#ee7363', (x, y) => `M${n(x - 2.9)} ${n(y - 3.4)}l1.5 1.4l1.4 -2.1l1.4 2.1l1.5 -1.4c.6 3.600 -.8 5.600 -2.900 5.600s-3.500 -2 -2.900 -5.600`]] },
  daisies: { high: 6, parts: [['#fffdf6', (x, y) => dot(x, y, 2.9)], ['#f5b52e', (x, y) => dot(x, y, 1.1)]] },
  bluebell: { high: 5.5, parts: [['#7f8bdc', (x, y) => `M${n(x)} ${n(y - 2)}c2.600 0 1.900 2.600 3 4.600h-6c1.100 -2 .4 -4.600 3 -4.600`]] },
  mushrooms: { high: 2.6, stem: '#f3e8d8', parts: [['#a05c78', (x, y) => `M${n(x - 3.6)} ${n(y + 0.4)}c0 -5.600 7.200 -5.600 7.200 0z`]] },
};
const [WIDTH, HEIGHT, SKY] = [112, 88, 18];

function smallGarden(month, days, ready, today) {
  const weeks = weeksOf(month);
  const paths = new Map(); // colour -> path; the stems come first
  const add = (colour, d) => paths.set(colour, (paths.get(colour) || '') + d);
  const stems = ['', ''];
  let rest = '';
  const at = (week, weekday) => [8 + weekday * 16, SKY + ((week + 0.8) * (HEIGHT - SKY - 4)) / weeks.length + Math.sin(weekday * 0.9 + week) * 1.2];
  const row = (day) => weeks.findIndex((w) => w.includes(day));
  for (const { day, mood } of days) {
    const [x, y] = at(row(day), weekdayOf(day));
    const { high, stem, parts } = SMALL[moodOf(mood).plant];
    stems[stem ? 1 : 0] += `M${n(x)} ${n(y)}v${-high}`;
    for (const [colour, shape] of parts) add(colour, shape(x, y - high));
  }
  const planted = new Set(days.map((d) => d.day));
  if (ready) for (const day of daysOf(month)) if (!planted.has(day) && day <= today) rest += dot(...at(row(day), weekdayOf(day)), 0.9);
  const hills = [0, 1, 2].map((i) => {
    const y = SKY + i * 23;
    return `<path d="M0 ${y + 3}C28 ${y - 4} 60 ${y + 6} 112 ${y}V${HEIGHT}H0Z" fill="var(--hill-${1 + i * 2})"/>`;
  });
  return picture(
    { width: WIDTH, height: HEIGHT },
    `${hills.join('')}<path d="${rest}" fill="var(--ink)" fill-opacity=".28"/><path d="${stems[0]}" stroke="var(--stem)" stroke-width="1.2" stroke-linecap="round"/><path d="${stems[1]}" stroke="#f3e8d8" stroke-width="2" stroke-linecap="round"/>${[...paths].map(([colour, d]) => `<path d="${d}" fill="${colour}"/>`).join('')}`,
    'small-garden',
  );
}

export function createYearPage({ store, go, today, openMonth }) {
  let year = today().slice(0, 4);
  let drawn = '';
  const months = el('div', { class: 'months' });
  const below = el('div', { class: 'year-cards' });
  const node = el('div', { class: 'year-page', role: 'group', tabindex: '-1' }, months, below);

  const now = () => today().slice(0, 4);
  const first = () => {
    const [oldest] = store.months;
    return oldest && oldest.slice(0, 4) < now() ? oldest.slice(0, 4) : now();
  };
  function show(next, way = 0) {
    year = next;
    go.read(monthsOf(year));
    draw();
    if (way) rise(node);
  }

  function turn(way) {
    show(String(Number(year) + way), way);
    say(yearName(year));
  }

  function weekCard(days) {
    const week = weekdays(days);
    const best = brightest(week);
    return el(
      'section',
      { class: 'card' },
      el('h2', null, t('Your week')),
      el('p', { class: 'when' }, best == null ? t('What each day of the week is like for you, on average') : t('{day} is usually your brightest day', { day: weekdayName(best, 'long') })),
      el(
        'ul',
        { class: 'bouquet week-days' },
        week.map((w, i) => {
          const mood = w.days ? MOODS[Math.round(w.mean) - 1] : null;
          return el('li', { class: i === best ? 'best' : '' }, el('span', { class: 'pot' }, mood && plantPicture(mood.id, `week ${i}`)), el('span', { 'aria-hidden': 'true' }, weekdayName(i, 'short')), el('span', { class: 'sr' }, together(weekdayName(i, 'long'), mood ? t(mood.name) : t('nothing planted'))));
        }),
      ),
    );
  }

  function draw() {
    const names = monthsOf(year);
    const here = names.map((m) => store.daysIn(m));
    const day = today();
    const is = JSON.stringify([year, day, here.map((d) => d.map((x) => [x.day, x.mood])), names.map(store.ready)]);
    if (is !== drawn) {
      drawn = is;
      const focused = months.contains(document.activeElement) ? document.activeElement.dataset.month : null;
      months.replaceChildren(
        ...names.map((m, i) => {
          const later = m > monthOf(day);
          const count = here[i].length;
          return el(
            'button',
            { class: `small${m === monthOf(day) ? ' now' : ''}`, type: 'button', disabled: later, 'data-month': m, 'aria-label': together(monthName(m), store.ready(m) && tn(count, '{n} day planted', '{n} days planted')), onclick: () => openMonth(m) },
            el('span', { class: 'small-head' }, el('strong', null, monthShort(m)), count > 0 && el('span', null, num(count))),
            smallGarden(m, here[i], store.ready(m), day),
          );
        }),
      );
      if (focused) months.querySelector(`[data-month="${focused}"]`)?.focus({ preventScroll: true });
      const all = here.flat();
      const ready = names.every(store.ready);
      below.replaceChildren(
        ...(!ready
          ? []
          : all.length
            ? [el('section', { class: 'card' }, el('h2', null, yearName(year)), el('p', { class: 'when' }, tn(all.length, '{n} day planted', '{n} days planted')), bouquet(all)), all.length >= 7 && weekCard(all)].filter(Boolean)
            : [el('section', { class: 'card quiet' }, el('h2', null, t('Nothing grows here yet')), el('p', null, t('Every day you plant shows here, a small garden for each month.')))]),
      );
    }
    go.bar();
  }

  return {
    node,
    draw,
    show,
    leave() {},
    bar: () => ({
      title: yearName(year),
      depth: 1,
      actions: [
        { id: 'before', icon: ICONS.before, label: t('Previous year'), stay: true, disabled: year <= first(), onPress: () => turn(-1) },
        { id: 'after', icon: ICONS.after, label: t('Next year'), stay: true, disabled: year >= now(), onPress: () => turn(1) },
      ],
    }),
  };
}
