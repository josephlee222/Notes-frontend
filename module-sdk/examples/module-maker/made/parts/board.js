// A board: the things of a list as cards in columns. They are dragged from one to the other, or moved with the keys and the menu that each has. A card says itself in
// which column it is, in one of its fields; their order is that of the list.
import MORE from 'notes-kit/icons/MoreVert';
import { button, dragging, el, isTyping, keepFocus, num, openMenu, place, reduced, say as tell, sortable, t as own } from 'notes-kit';
import { measure, slide } from 'notes-kit/slide';
import { keepRows, planned, things } from '../rows.js';
import { put, say } from './tools.js';

const GAP = 8; // px between the cards, as in more.css
const MINE = 'button, input, textarea, select, a'; // what is pressed for itself, and not to drag the card that it is on
const isThing = (item) => !!item && typeof item === 'object';
/** What a card keeps of its column: a text, also where the columns are numbers. */
const nameOf = (value) => (value == null ? null : String(value));
/** Puts a thing of a list right before another one of it, or right behind one. */
export function moveThing(list, thing, { before, after }) {
  const beside = before ?? after;
  if (beside === thing || !list.includes(thing) || !list.includes(beside)) return;
  list.splice(list.indexOf(thing), 1);
  list.splice(list.indexOf(beside) + (before ? 0 : 1), 0, thing);
}

export const board = {
  make(p) {
    const lanes = el('div', { class: 'lanes' });
    const dots = el('div', { class: 'lane-dots', 'aria-hidden': 'true', hidden: true });
    const node = el('div', null, lanes, dots);
    const kept = new Map(); // what a column is called in the data -> lane
    const rows = keepRows(p, () => {
      const inner = el('div', { class: 'column gap-small' });
      const more = button(own('Move'), { icon: MORE, round: true, 'aria-haspopup': 'menu', onclick: () => openFor(more) });
      return { el: el('div', { class: 'ticket', role: 'listitem' }, inner, more), inner, more };
    });
    let shown = []; // the lanes: { value, label, el, title, count, list, nothing, rows }
    let first = true;

    /** The columns: [{ value, label }], each once. Without any, the cards still stand in one. */
    function columns() {
      const { from } = p.props;
      const some = from ? p.value('from', []) : p.props.columns;
      const all = Array.isArray(some) ? some : [];
      const both = (all.length || !p.design || !from ? all : p.samples(from)).map((c) => (isThing(c) ? { value: nameOf(c.id ?? c.title ?? c.name), label: String(c.title ?? c.name ?? '') } : { value: nameOf(c), label: from ? String(c) : p.words(String(c)) }));
      return both.length ? both.filter(({ value }, i) => both.findIndex((c) => c.value === value) === i) : [{ value: null, label: '' }];
    }
    function laneFor({ value }) {
      if (kept.has(value)) return kept.get(value);
      const [title, count, list, nothing] = [el('h3'), el('small'), el('div', { class: 'lane-cards', role: 'list' }), el('p', { class: 'nothing' })];
      const lane = { el: el('section', { class: 'lane' }, el('div', { class: 'pile' }, el('div', { class: 'lane-head' }, title, count), list, nothing)), title, count, list, nothing };
      kept.set(value, lane);
      return lane;
    }
    const rowWith = (within) => shown.flatMap((lane) => lane.rows).find((it) => it.el.contains(within));
    const laneOf = (it) => shown.find((lane) => lane.rows.includes(it));
    const canMove = (it) => !p.design && !p.disabled && !!p.props.field && isThing(it?.at.item) && p.canChange(p.props.items);

    // ---- Moving

    /** before: the card it goes before. Without one it is the last in the column. landed: where it was let go, see sortable(). */
    function move(it, lane, before, landed) {
      const here = laneOf(it);
      const rest = lane.rows.filter((one) => one !== it);
      if (lane === here && before === here.rows[here.rows.indexOf(it) + 1]) return draw(landed, it.el);
      const list = p.value('items', []);
      const { item } = it.at;
      if (lane.value != null) item[p.props.field] = lane.value;
      if (Array.isArray(list)) moveThing(list, item, { before: before?.at.item, after: rest.at(-1)?.at.item });
      draw(landed, it.el);
      tell(lane === here ? own('Place {n} of {all}', { n: lane.rows.indexOf(it) + 1, all: lane.rows.length }) : own('Moved to {column}', { column: lane.label }));
      // (For who moves it with the keys, it stays in view. Once it is there: on its way it is drawn elsewhere.)
      const still = reduced();
      if (it.el.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) setTimeout(() => it.el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' }), still ? 0 : 200);
      return p.happened('moved', item, lane.value, here.value);
    }
    /** One place up or down, or to the column beside it, at the same height. */
    function step(it, [x, y]) {
      const here = laneOf(it);
      const i = here.rows.indexOf(it);
      const lane = shown[shown.indexOf(here) + x];
      if (x && lane) move(it, lane, lane.rows[i]);
      else if (y && here.rows[i + y]) move(it, here, here.rows[y < 0 ? i - 1 : i + 2]);
    }
    function openFor(at) {
      const it = rowWith(at);
      const here = laneOf(it);
      const i = here.rows.indexOf(it);
      openMenu(
        it.more.hidden ? it.el : it.more,
        [
          ...shown.map((lane) => ({ label: lane.label, checked: lane === here, onPick: () => lane !== here && move(it, lane) })),
          { divider: true },
          { label: own('Move up'), disabled: !i, onPick: () => step(it, [0, -1]) },
          { label: own('Move down'), disabled: i === here.rows.length - 1, onPick: () => step(it, [0, 1]) },
        ],
        { label: own('Move'), still: () => it.el.isConnected },
      );
    }
    const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    lanes.addEventListener('keydown', (e) => {
      if (!STEPS[e.key] || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || dragging()) return;
      const it = rowWith(e.target);
      if (!canMove(it)) return;
      e.preventDefault();
      step(it, STEPS[e.key]);
    });
    sortable({
      root: lanes, item: '.ticket', ignore: MINE, list: '.lane-cards', zone: '.lane', gap: GAP, scroller: lanes,
      canDrag: (card) => canMove(rowWith(card)),
      onHold: (card) => canMove(rowWith(card)) && openFor(card),
      onDrop(card, landed) {
        const it = rowWith(card);
        const lane = shown.find(({ list }) => list === landed.list);
        if (!it || !lane) return draw(landed, card);
        return move(it, lane, lane.rows.filter((one) => one !== it)[landed.at], landed);
      },
    });

    // ---- Drawing

    /** landed, card: what was let go just now, and where: from there it goes to its place. */
    function draw(landed, card) {
      const lanesNow = columns().map((column) => Object.assign(laneFor(column), column, { rows: [] }));
      const all = rows.draw(p.design ? planned(p, things(p), 6) : things(p));
      // (On the canvas there is something in each. A card whose column isn't there stands in the first.)
      all.forEach((it, i) => (lanesNow.find(({ value }) => value != null && value === nameOf(it.at.item?.[p.props.field])) || lanesNow[p.design ? i % lanesNow.length : 0]).rows.push(it));
      shown = lanesNow;
      const old = all.filter((it) => it.el.isConnected).map((it) => it.el);
      const isOther = shown.some(({ list, rows: some }) => some.some((it, i) => list.children[i] !== it.el));
      const before = (landed || isOther) && !first && !p.design && !reduced() && measure(old, shown.map(({ list }) => list), landed);
      keepFocus(lanes, () => {
        place(lanes, shown.map((lane) => lane.el));
        rows.put(shown.map((lane) => [lane.list, lane.rows.map((it) => it.el)]));
      });
      const words = p.text('empty');
      const moves = canMove(all[0]);
      for (const { title, label, count, list, nothing, rows: some } of shown) {
        say(title, label);
        say(count, num(some.length));
        say(nothing, words);
        if (list.getAttribute('aria-label') !== label) list.setAttribute('aria-label', label);
        nothing.hidden = !!some.length || !words;
      }
      const planning = p.design && shown.flatMap((lane) => lane.rows)[0];
      for (const it of all) {
        if (p.design) it.el.toggleAttribute('data-copy', it !== planning);
        it.more.hidden = p.props.menu === false || !(moves || p.design);
        it.more.tabIndex = p.design ? -1 : 0;
        // (Without the button the card itself is what the keys move.)
        const alone = moves && it.more.hidden && !p.pressable;
        if (alone !== it.el.hasAttribute('tabindex')) it.el.toggleAttribute('tabindex', alone);
        if (alone) it.el.tabIndex = 0;
      }
      for (const [value, lane] of kept) if (!shown.includes(lane)) kept.delete(value);
      if (before) slide(old, before, { landed: landed && card });
      look();
      first = false;
    }
    /** Under a board that is wider than its room: which of its columns one looks at. */
    function look() {
      const room = lanes.scrollWidth - lanes.clientWidth;
      dots.hidden = room < GAP;
      if (dots.hidden) return;
      const at = Math.round((lanes.scrollLeft / room) * (shown.length - 1));
      place(dots, shown.map((_, i) => dots.children[i] || el('i')));
      [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === at));
    }
    lanes.addEventListener('scroll', look, { passive: true });
    const seen = new ResizeObserver(look);
    seen.observe(lanes);

    return {
      el: node,
      update() {
        put(node, { className: `part board look-${p.props.look || 'side'}` });
        // (What is drawn now would take the card out of the person's hand. It ends with a drawing of its own.)
        if (!lanes.classList.contains('dragging')) draw();
      },
      remove() {
        seen.disconnect();
        rows.clear();
      },
    };
  },
};
