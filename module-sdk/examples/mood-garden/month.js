// The first page: the garden of a month, the card of a day, and what the month was like.
import BEFORE from 'notes-kit/icons/ChevronLeft';
import AFTER from 'notes-kit/icons/ChevronRight';
import YEAR from 'notes-kit/icons/GridViewOutlined';
import TODAY from 'notes-kit/icons/TodayOutlined';
import { commas, el, enter, num, place, reduced, refill, say, snack, t, tn } from 'notes-kit';
import { createDayCard } from './day.js';
import { addMonths, dayName, monthLong, monthName, monthOf, monthsBefore, yearOf } from './days.js';
import { tally } from './figures.js';
import { createGarden, plantPicture } from './garden.js';
import { MOODS, moodOf } from './moods.js';
import { picture } from './picture.js';
import { nextVisitor, visitorsFor, VISITOR_BOX, VISITORS } from './visitors.js';

/** The five plants with how many days each has. */
export function bouquet(days) {
  const counts = tally(days);
  return el(
    'ul',
    { class: 'bouquet' },
    MOODS.map((m) => {
      const n = counts.get(m.id);
      return el('li', { class: n ? '' : 'none' }, el('span', { class: 'pot' }, plantPicture(m.id, 'picker')), el('strong', null, num(n)), el('span', null, t(m.name)));
    }),
  );
}

export function createMonthPage({ store, go, today, openYear }) {
  let month = monthOf(today());
  let selected = today();
  let turned = 0; // which way the month that is drawn next comes from
  let arrive = false;

  const garden = createGarden({
    onPick(day) {
      if (selected === day) return void garden.fly();
      selected = day;
      draw();
      say(card.about);
    },
    onTurn: turn,
  });
  const card = createDayCard({
    onMood(day, mood, button) {
      const was = store.get(day);
      if (was?.mood === mood) return void garden.grow(day);
      const before = store.daysIn(month).length;
      const from = button.querySelector('.plant').getBoundingClientRect();
      store.set(day, { mood });
      const after = store.daysIn(month).length;
      const come = visitorsFor(after).slice(visitorsFor(before).length);
      arrive = come.length > 0;
      draw();
      arrive = false;
      garden.grow(day, from).then(() => {
        // (Unless the plant is out again, and the visitor gone.)
        if (come.length && store.get(day) && visitorsFor(store.daysIn(monthOf(day)).length).includes(come[0])) snack(t(come[0].came));
      });
    },
    onWords(day, words, soon) {
      const was = store.get(day);
      if (!was) return;
      if (was.words !== words) store.set(day, { words }, { soon });
    },
    onLeave: () => store.flush(),
    onRemove(day, keys) {
      const back = store.remove(day);
      draw();
      snack(t('Taken out of the garden'), {
        undo() {
          back();
          if (monthOf(day) === month) selected = day;
          draw();
          garden.grow(day);
          if (selected === day) card.focus();
        },
      });
      // (With the keyboard the way there would take longer than it stays.)
      if (keys) document.querySelector('.snack:not([inert]) button').focus();
      else card.focus();
    },
  });
  const memory = el('div', { class: 'memory-place' });
  const below = el('div', { class: 'below' });
  const side = el('div', { class: 'side' });
  const node = el('div', { class: 'month-page', role: 'group', tabindex: '-1' }, garden.node, side);

  const canTurn = (way) => way < 0 || month < monthOf(today());
  /** Go to the next month (1) or the one before (-1). Says whether there is one. */
  function turn(way, { focus = false } = {}) {
    if (!canTurn(way)) return false;
    show(addMonths(month, way), way);
    if (focus) garden.focus();
    return true;
  }
  function show(next, way, day = null) {
    month = next;
    turned = way;
    selected = day || (month === monthOf(today()) ? today() : null);
    go.read([month]);
    draw();
  }

  // As high as the window lets it be with the day's card still in view. Not while the keyboard of a phone takes some of it.
  const beside = matchMedia('(min-width: 840px), (min-width: 600px) and (max-height: 480px)');
  let width = 0;
  function fit() {
    if (card.typing && innerWidth === width) return;
    width = innerWidth;
    const most = beside.matches ? innerHeight - 16 : Math.min(innerHeight - 214, width * 1.5);
    node.style.setProperty('--garden', `${Math.round(Math.min(Math.max(most, 380), 780))}px`);
  }
  addEventListener('resize', fit);
  fit();

  // ---- The cards -------------------------------------------------------------------------------------------------------

  function recall() {
    if (!selected) return null;
    for (const [n, label] of [[12, t('A year ago')], [1, t('A month ago')]]) {
      const day = monthsBefore(selected, n);
      if (!day) continue;
      go.read([monthOf(day)]);
      const entry = store.get(day);
      if (!entry || (n === 1 && !entry.words)) continue;
      return el(
        'button',
        { class: 'card memory', type: 'button', onclick: () => goTo(day) },
        el('span', { class: 'pot' }, plantPicture(entry.mood, day)),
        el('span', { class: 'memory-text' }, el('small', null, commas(label, dayName(day, yearOf(today())))), el('span', null, entry.words || t(moodOf(entry.mood).day))),
      );
    }
    return null;
  }

  function about(days) {
    if (!days.length) {
      return el('section', { class: 'card quiet' }, el('h2', null, t('Nothing grows here yet')), el('p', null, t('Tap a day in the garden to plant something for it.')));
    }
    const here = visitorsFor(days.length);
    const next = nextVisitor(days.length);
    const past = month < monthOf(today());
    const spoken = days.filter((d) => d.words && d.day !== selected).reverse();
    return [
      el('section', { class: 'card' }, el('h2', null, monthLong(month)), el('p', { class: 'when' }, tn(days.length, '{n} day planted', '{n} days planted')), bouquet(days)),
      el(
        'section',
        { class: 'card' },
        el('h2', null, t('Visitors')),
        el('p', { class: 'when' }, next && !past ? tn(next.left, 'Someone new comes after {n} more planted day', 'Someone new comes after {n} more planted days') : next ? t('The more days are planted, the more of them come') : t('Everyone is here')),
        el(
          'ul',
          { class: 'visitors' },
          VISITORS.map((v) => {
            const is = here.includes(v);
            return el('li', { class: is ? '' : 'none' }, picture(VISITOR_BOX, v.drawing, 'animal'), el('span', null, is ? t(v.name) : tn(v.days, '{n} day', '{n} days')));
          }),
        ),
      ),
      spoken.length > 0 &&
        el(
          'section',
          { class: 'card' },
          el('h2', null, t('In your words')),
          el(
            'ul',
            { class: 'spoken' },
            spoken.map((d) =>
              el(
                'li',
                null,
                el('button', { type: 'button', onclick: () => goTo(d.day) }, el('span', { class: 'pot' }, plantPicture(d.mood, d.day)), el('span', { class: 'spoken-text' }, el('small', null, dayName(d.day, yearOf(today()))), el('span', null, d.words))),
              ),
            ),
          ),
        ),
    ];
  }
  /** Show the day of one of the cards. */
  function goTo(day) {
    if (monthOf(day) === month) {
      selected = day;
      draw();
    } else show(monthOf(day), -1, day);
    scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    card.focus();
  }

  // ---- Drawing ---------------------------------------------------------------------------------------------------------

  function draw() {
    const now = today();
    const ready = store.ready(month);
    const days = store.daysIn(month);
    garden.draw({ month, label: monthName(month), today: now, selected, ready, count: days.length, get: store.get }, { way: turned, arrive });
    if (selected) card.draw({ day: selected, today: now, entry: store.get(selected), ready, first: go.loaded && !store.months.length });
    const other = turned;
    turned = 0;
    // (Without the words of the open day: no card says them, and they change with every letter.)
    const said = days.map((d) => (d.day === selected ? { ...d, words: '' } : d));
    const is = JSON.stringify([month, selected, ready, now, said, go.loaded, selected && [store.ready(addMonths(monthOf(selected), -1)), store.ready(addMonths(monthOf(selected), -12))]]);
    refill(memory, is, () => ready && recall());
    refill(below, is, () => ready && about(days));
    place(side, [selected && card.node, memory, below]);
    if (other) enter(side);
    go.bar();
  }

  return {
    node,
    draw,
    get busy() {
      return card.busy;
    },
    get month() {
      return month;
    },
    show,
    /** The day changed at night while this was open. */
    newDay(before) {
      if (selected === before) selected = today();
      if (month === monthOf(before)) month = monthOf(selected || today());
      draw();
    },
    leave() {
      card.node.querySelector('textarea').blur();
    },
    bar() {
      const tell = () => say(monthName(month));
      const now = month !== monthOf(today()) && { id: 'today', icon: TODAY, label: t('Today'), onPress: () => (show(monthOf(today()), 1), tell()) };
      const actions = [
        { id: 'before', icon: BEFORE, label: t('Previous month'), stay: true, onPress: () => turn(-1) && tell() },
        { id: 'after', icon: AFTER, label: t('Next month'), stay: true, disabled: !canTurn(1), onPress: () => turn(1) && tell() },
        { id: 'year', icon: YEAR, label: t('The whole year'), onPress: () => openYear(yearOf(month)) },
      ];
      // It comes and goes, so it is where it moves none of the others; a phone puts the last ones in a menu.
      return { title: monthName(month), depth: 0, actions: innerWidth < 480 ? [...actions, now] : [now, ...actions] };
    },
  };
}
