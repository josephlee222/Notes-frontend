// A month with marks on its days. A press picks a day, which is kept as the field for a date keeps one: '2027-01-17'.
import NEXT from 'notes-kit/icons/ChevronRight';
import PREVIOUS from 'notes-kit/icons/ChevronLeft';
import { addDays, button, commas, dateOf, dateText, dayOf, el, enter, t as own, tn as ownN, today } from 'notes-kit';
import { keeper, put, say } from './tools.js';

const monthOf = (day) => day.slice(0, 7);
/** How many days after Monday it is. */
const weekday = (day) => (dateOf(day).getDay() + 6) % 7;
/** The day on which something is: of a day, or of a moment such as a note's (there it is the one that it is here). '' when it is neither. */
export function dayIn(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d/.test(value)) return '';
  if (value.length === 10) return dateOf(value) ? value : '';
  const moment = new Date(value);
  return Number.isNaN(+moment) ? '' : dayOf(moment);
}
/** Six weeks with this month, '2027-01', in them: always as many, so that nothing jumps. */
export function daysOf(month) {
  const first = `${month}-01`;
  const from = addDays(first, -weekday(first));
  return Array.from({ length: 42 }, (_, i) => addDays(from, i));
}
/** The same day so many months on: of 31 January it is the last of February. */
export function moveMonth(day, by) {
  const date = dateOf(day);
  const [year, month] = [date.getFullYear(), date.getMonth() + by];
  return dayOf(new Date(year, month, Math.min(date.getDate(), new Date(year, month + 1, 0).getDate()), 12));
}
// (As in the app's own calendar.)
const KEYS = {
  ...{ ArrowLeft: (day) => addDays(day, -1), ArrowRight: (day) => addDays(day, 1), ArrowUp: (day) => addDays(day, -7), ArrowDown: (day) => addDays(day, 7) },
  ...{ Home: (day) => addDays(day, -weekday(day)), End: (day) => addDays(day, 6 - weekday(day)), PageUp: (day) => moveMonth(day, -1), PageDown: (day) => moveMonth(day, 1) },
};
const DOTS = 3; // at most, as more can't be told apart

export const calendar = {
  make(p) {
    const keep = keeper(p, '');
    let month = ''; // the one to show
    let shown = ''; // and the one that does
    let at = ''; // the day in it that the tab key leads to
    let was = ''; // the day that was picked when it was drawn
    let key = '';
    const title = el('h3', { 'aria-live': 'polite' });
    const still = p.design ? { tabindex: -1 } : {};
    const back = button(own('Today'), { class: 'text', ...still, onclick: () => (show(today()), cellOf(at).focus()) });
    const turn = (by) => () => {
      [month, at] = [monthOf(moveMonth(`${month}-01`, by)), ''];
      draw();
    };
    const head = el('div', { class: 'month-head' }, title, back, button(own('Previous month'), { icon: PREVIOUS, round: true, ...still, onclick: turn(-1) }), button(own('Next month'), { icon: NEXT, round: true, ...still, onclick: turn(1) }));
    const names = Array.from({ length: 7 }, () => el('span', { role: 'columnheader' }));
    const cells = Array.from({ length: 42 }, () => el('button', { type: 'button', role: 'gridcell' }, el('span'), el('i', { class: 'marks' })));
    const weeks = el('div', { role: 'rowgroup' }, Array.from({ length: 6 }, (_, i) => el('div', { class: 'week', role: 'row' }, cells.slice(i * 7, i * 7 + 7))));
    const grid = el('div', { role: 'grid' }, el('div', { class: 'week weekdays', role: 'row' }, names), weeks);
    const node = el('div', {}, head, grid);
    const cellOf = (day) => cells.find((cell) => cell.dataset.day === day);
    const may = (day) => ({ past: day <= today(), future: day >= today() })[p.props.days] ?? true;

    function show(day) {
      [month, at] = [monthOf(day), day];
      draw();
    }
    grid.addEventListener('click', (e) => {
      const day = e.target.closest('[data-day]')?.dataset.day;
      if (!day || p.design || p.locked || !may(day)) return;
      // (Also when it is picked already: the code may open that day.)
      keep.set(day);
      show(day);
    });
    grid.addEventListener('focusin', (e) => {
      const { day } = e.target.dataset;
      if (day !== at && monthOf(day) === month) show(day);
    });
    grid.addEventListener('keydown', (e) => {
      const move = KEYS[e.key];
      if (!move || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      grid.classList.add('by-keys');
      show(move(at));
    });
    // (WebKit wouldn't say where the keys are after a press: its :focus-visible stays as it was.)
    grid.addEventListener('pointerdown', () => grid.classList.remove('by-keys'));

    /** How many marks each day has: day -> number. */
    function marksOf() {
      const all = p.value('marks', []);
      const found = new Map();
      for (const one of Array.isArray(all) ? all : [all]) {
        const day = dayIn(one && typeof one === 'object' ? one[p.props.field] : one);
        if (day) found.set(day, (found.get(day) || 0) + 1);
      }
      // (On the canvas: how it looks once there are some.)
      if (p.design && p.props.marks && !found.size) for (const [day, n] of [['03', 1], ['08', 2], ['16', 3], ['22', 1]]) found.set(`${month}-${day}`, n);
      return found;
    }
    function draw() {
      const picked = dayIn(keep.get());
      const now = today();
      // (A day that the code picks shows its month.)
      if (picked && picked !== was) [month, at] = [monthOf(picked), picked];
      was = picked;
      month ||= monthOf(now);
      if (monthOf(at) !== month) at = [picked, now].find((day) => monthOf(day) === month) || `${month}-01`;
      const marks = marksOf();
      const next = JSON.stringify([month, at, picked, now, [...marks], p.locked, p.props.days]);
      if (next === key) return;
      key = next;
      const days = daysOf(month);
      const hadFocus = weeks.contains(document.activeElement);
      say(title, dateText(`${month}-01`, { month: 'long', year: 'numeric' }));
      grid.setAttribute('aria-label', title.textContent);
      back.style.visibility = month === monthOf(now) ? 'hidden' : '';
      names.forEach((name, i) => {
        say(name, dateText(days[i], { weekday: 'narrow' }));
        name.setAttribute('aria-label', dateText(days[i], { weekday: 'long' }));
      });
      cells.forEach((cell, i) => {
        const day = days[i];
        const many = marks.get(day) || 0;
        const [number, dots] = cell.children;
        cell.dataset.day = day;
        cell.className = [monthOf(day) !== month && 'out', many && 'has'].filter(Boolean).join(' ');
        cell.tabIndex = day === at && !p.design ? 0 : -1;
        const states = { 'aria-label': commas(dateText(day, { dateStyle: 'full' }), many && ownN(many, '{n} mark', '{n} marks')), 'aria-selected': String(day === picked), 'aria-current': day === now ? 'date' : null, 'aria-disabled': p.locked || !may(day) ? 'true' : null };
        for (const [name, value] of Object.entries(states)) if (value) cell.setAttribute(name, value); else cell.removeAttribute(name);
        say(number, String(+day.slice(8)));
        while (dots.children.length > Math.min(many, DOTS)) dots.lastChild.remove();
        while (dots.children.length < Math.min(many, DOTS)) dots.append(el('i'));
      });
      if (hadFocus) cellOf(at).focus();
      if (shown && shown !== month) enter(weeks, { way: shown < month ? 1 : -1 });
      shown = month;
    }
    return {
      el: node,
      update() {
        put(node, { className: `part calendar ${p.props.look === 'filled' ? 'filled' : 'dots'}` });
        draw();
      },
      get value() {
        return dayIn(keep.get());
      },
      set value(value) {
        keep.set(dayIn(value));
      },
      focus: () => cellOf(at)?.focus(),
    };
  },
};
