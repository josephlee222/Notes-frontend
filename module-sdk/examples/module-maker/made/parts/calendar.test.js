// @vitest-environment jsdom
// A month on the page: its days and their marks, what a press and the keys do, and which month shows.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayIn, daysOf, moveMonth } from './calendar.js';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 0, 14, 12) }));
afterEach(() => vi.useRealTimers());

const setUp = (props, data = { day: '', plans: [] }, around) => {
  const it = show({ data, around, parts: [part('calendar', 'one', props)] });
  const cell = (day) => it.el.querySelector(`[data-day="${day}"]`);
  const press = (label) => [...it.el.querySelectorAll('.month-head button')].find((b) => b.textContent === label || b.getAttribute('aria-label') === label).click();
  const key = (name, more) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }));
  return { ...it, cell, press, key, title: () => it.el.querySelector('h3').textContent, at: () => document.activeElement.dataset.day };
};

describe('the days of a month', () => {
  it('are six weeks from a Monday, with all of the month in them', () => {
    for (let n = 0; n < 36; n++) {
      const first = moveMonth('2026-01-01', n);
      const days = daysOf(first.slice(0, 7));
      const inIt = days.filter((day) => day.startsWith(first.slice(0, 7)));
      expect([days.length, new Date(`${days[0]}T12:00`).getDay(), new Set(days).size, inIt[0], inIt.length]).toEqual([42, 1, 42, first, new Date(first.slice(0, 4), +first.slice(5, 7), 0).getDate()]);
    }
  });
  it('are found in days and moments, and in nothing else', () => {
    expect(['2027-01-17', '2027-02-30', '2027-01-17T09:00:00', new Date(2027, 0, 17, 23, 59).toISOString(), '2027-01-17 or so', '2027', 'Momo', '', 7, null, undefined, {}].map(dayIn)).toEqual(['2027-01-17', '', '2027-01-17', '2027-01-17', '', '', '', '', '', '', '', '']);
  });
  it('are the last ones in a shorter month', () => {
    expect([moveMonth('2027-01-31', 1), moveMonth('2028-01-31', 1), moveMonth('2027-03-31', -1), moveMonth('2027-01-15', -1), moveMonth('2026-12-31', 2)]).toEqual(['2027-02-28', '2028-02-29', '2027-02-28', '2026-12-15', '2027-02-28']);
  });
});

describe('a calendar', () => {
  it('shows this month, today and what is marked', () => {
    const plans = [{ id: 'a', day: '2027-01-17' }, { id: 'b', day: '2027-01-17' }, { id: 'c', day: 'soon' }, { id: 'd' }, { id: 'e', day: '2027-02-03' }, ...[1, 2, 3, 4, 5].map((n) => ({ id: `f${n}`, day: '2027-01-20' }))];
    const { cell, title, el } = setUp({ marks: 'plans', field: 'day' }, { day: '', plans });
    expect([title(), el.querySelectorAll('[role=gridcell]').length, el.querySelector('[aria-current]').dataset.day]).toEqual(['January 2027', 42, '2027-01-14']);
    expect(['2027-01-17', '2027-01-18', '2027-01-20', '2027-02-03'].map((day) => [cell(day).getAttribute('aria-label'), cell(day).querySelectorAll('.marks i').length, cell(day).className])).toEqual([
      ['Sunday, January 17, 2027, 2 marks', 2, 'has'], ['Monday, January 18, 2027', 0, ''], ['Wednesday, January 20, 2027, 5 marks', 3, 'has'], ['Wednesday, February 3, 2027, 1 mark', 1, 'out has'],
    ]);
  });
  it('takes a list of days, too, and follows when it changes', () => {
    const { cell, data, update, el } = setUp({ marks: 'done' }, { done: ['2027-01-02', '2027-01-02T08:00:00', 'x'] });
    expect(el.querySelectorAll('.marks i').length).toBe(2);
    const same = cell('2027-01-05');
    same.focus();
    data.done.push('2027-01-05');
    update();
    expect([cell('2027-01-05') === same, document.activeElement === same, same.querySelectorAll('.marks i').length]).toEqual([true, true, 1]);
  });
  it('picks a day at each press, and goes to the month that it is in', () => {
    const { cell, data, heard, title, at } = setUp({ data: 'day' });
    cell('2027-01-17').focus();
    cell('2027-01-17').click();
    cell('2027-01-17').click();
    expect([data.day, heard(), cell('2027-01-17').getAttribute('aria-selected')]).toEqual(['2027-01-17', ['2027-01-17', '2027-01-17'], 'true']);
    cell('2027-02-02').click();
    expect([data.day, title(), at(), cell('2027-02-02').className]).toEqual(['2027-02-02', 'February 2027', '2027-02-02', '']);
  });
  it('keeps the day itself without data, and shows the month of one that the code picks', () => {
    const { view, cell, title, update } = setUp({});
    cell('2027-01-03').click();
    expect(view('one').value).toBe('2027-01-03');
    view('one').value = '2028-02-29';
    update();
    expect([view('one').value, title(), cell('2028-02-29').getAttribute('aria-selected')]).toEqual(['2028-02-29', 'February 2028', 'true']);
    view('one').value = 'nonsense';
    update();
    expect([view('one').value, title()]).toEqual(['', 'February 2028']);
  });
  it('goes on with its arrows, and back to today', () => {
    const { press, title, at, el } = setUp({ data: 'day' });
    const back = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Today');
    expect(back.style.visibility).toBe('hidden');
    press('Next month');
    press('Next month');
    expect([title(), back.style.visibility, el.querySelector('[tabindex="0"]').dataset.day]).toEqual(['March 2027', '', '2027-03-01']);
    press('Today');
    expect([title(), at()]).toEqual(['January 2027', '2027-01-14']);
    press('Previous month');
    expect(title()).toBe('December 2026');
  });
  it('has one stop for the tab key, and the keys of a calendar', () => {
    const { el, key, at, view, heard, title } = setUp({ data: 'day' }, { day: '2027-01-31' });
    expect([...el.querySelectorAll('[role=gridcell][tabindex="0"]')].map((b) => b.dataset.day)).toEqual(['2027-01-31']);
    view('one').focus();
    const went = ['PageDown', 'PageUp', 'ArrowUp', 'Home', 'End', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].map((name) => (key(name), at()));
    expect(went).toEqual(['2027-02-28', '2027-01-28', '2027-01-21', '2027-01-18', '2027-01-24', '2027-01-25', '2027-02-01', '2027-01-31']);
    key('ArrowRight');
    expect([at(), title(), heard()]).toEqual(['2027-02-01', 'February 2027', []]);
    key('ArrowRight', { altKey: true });
    expect(at()).toBe('2027-02-01');
  });
  it('picks only the days that can be picked, and none when it is locked', () => {
    for (const [props, can] of [[{ days: 'past' }, [true, true, false]], [{ days: 'future' }, [false, true, true]], [{ days: 'all' }, [true, true, true]]]) {
      const { cell, heard } = setUp({ data: 'day', ...props });
      expect(['2027-01-13', '2027-01-14', '2027-01-15'].map((day) => (cell(day).click(), !cell(day).hasAttribute('aria-disabled')))).toEqual(can);
      expect(heard()).toEqual(['2027-01-13', '2027-01-14', '2027-01-15'].filter((_, i) => can[i]));
    }
    const { cell, world, update, heard, press, title } = setUp({ data: 'day' });
    world.set.set('one', { disabled: true });
    update();
    cell('2027-01-17').click();
    press('Next month');
    expect([heard(), title()]).toEqual([[], 'February 2027']);
  });
  it('has some marks on the canvas, when it shows a list, and nothing that can be reached there', () => {
    const marks = (props) => setUp(props, { plans: [], day: '' }, { design: true }).el.querySelectorAll('.marks i').length;
    expect([marks({ marks: 'plans' }), marks({})]).toEqual([7, 0]);
    expect(setUp({}, {}, { design: true }).el.querySelectorAll('[tabindex="0"]').length).toBe(0);
  });
});
