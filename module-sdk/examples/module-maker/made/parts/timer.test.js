// @vitest-environment jsdom
// A timer: what it keeps, what shows, and that it ends once, whatever the page did meanwhile.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clock, readTimer } from './timer.js';
import { makeShow, part } from './testing.js';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {} }));
const sounds = vi.hoisted(() => ({ getReady: vi.fn(), ring: vi.fn() }));
vi.mock('./chime.js', () => sounds);
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-01T08:00:00Z') });
  Object.values(sounds).forEach((fn) => fn.mockClear());
});
const shown = [];
afterEach(() => {
  // (Or they would go on, with the same data.)
  for (const { data, remove } of shown.splice(0)) {
    data.rest = '';
    remove();
  }
  vi.useRealTimers();
});

const setUp = (props = {}, data = { rest: '' }, around) => {
  const it = show({ data, around, parts: [part('timer', 'one', { from: '2', ...props })] });
  const button = (name) => it.el.querySelector(`button[aria-label="${name}"]`);
  shown.push(it);
  return { ...it, button, press: (name) => button(name).click(), time: () => it.el.querySelector('[role=timer]').textContent, does: () => it.view('one').does };
};
const after = (seconds) => vi.advanceTimersByTime(seconds * 1000);
/** The page sleeps: the clock goes on, and no timeout comes. */
const sleep = (seconds) => vi.setSystemTime(Date.now() + seconds * 1000);

describe('what a timer keeps', () => {
  it('is read, and anything else is one that has not begun', () => {
    expect(readTimer('90 2027-01-01T08:00:00.000Z')).toEqual({ begun: true, runs: true, from: 90, since: Date.UTC(2027, 0, 1, 8) });
    expect([readTimer('90'), readTimer('0'), readTimer('12.5')].map(({ begun, runs, from }) => [begun, runs, from])).toEqual([[true, false, 90], [true, false, 0], [true, false, 12.5]]);
    for (const text of ['', null, undefined, 'Momo', '-5', '5 minutes ago', {}]) expect([text, readTimer(text).runs]).toEqual([text, false]);
  });
  it('is shown as a clock does', () => {
    expect([0, 5, 65, 600, 3599, 3600, 3909, 360000].map(clock)).toEqual(['0:00', '0:05', '1:05', '10:00', '59:59', '1:00:00', '1:05:09', '100:00:00']);
  });
});

describe('a timer', () => {
  it('counts down, and writes only when it starts, stands still or is set back', () => {
    const { data, press, time, button, heard } = setUp({ data: 'rest' });
    expect([time(), button('Back to the start').disabled]).toEqual(['2:00', true]);
    press('Start the timer');
    expect(data.rest).toBe('120 2027-01-01T08:00:00.000Z');
    const shown = [1, 1, 8].map((n) => (after(n + 0.01), time()));
    expect([shown, data.rest]).toEqual([['1:59', '1:58', '1:50'], '120 2027-01-01T08:00:00.000Z']);
    press('Pause the timer');
    expect([data.rest, time()]).toEqual(['110', '1:50']);
    after(60);
    expect(time()).toBe('1:50');
    press('Start the timer');
    after(10.01);
    expect([time(), data.rest]).toEqual(['1:40', '110 2027-01-01T08:01:10.030Z']);
    press('Back to the start');
    expect([time(), data.rest, document.activeElement, heard()]).toEqual(['2:00', '', button('Start the timer'), []]);
  });
  it('ends once, and begins again from the top', () => {
    const { data, press, time, told } = setUp({ data: 'rest' });
    press('Start the timer');
    after(119.9);
    expect([time(), told()]).toEqual(['0:01', []]);
    after(5);
    expect([time(), data.rest, told(), sounds.ring.mock.calls.length]).toEqual(['0:00', '0', [['one', 'done']], 1]);
    after(300);
    expect(told().length).toBe(1);
    press('Start the timer');
    expect(time()).toBe('2:00');
  });
  it('is right after the page slept, and ends at once when its time was up meanwhile', () => {
    const { press, time, told } = setUp({ data: 'rest' });
    press('Start the timer');
    sleep(70);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(time()).toBe('0:50');
    sleep(200);
    document.dispatchEvent(new Event('visibilitychange'));
    after(0.01);
    expect([time(), told().length, sounds.ring.mock.calls.length]).toEqual(['0:00', 1, 0]); // (too late to be heard)
  });
  it('goes on from what is kept, and tells of a time that was up while it was closed', () => {
    const { time, told, data } = setUp({ data: 'rest' }, { rest: '120 2027-01-01T07:59:30.000Z' });
    expect([time(), told()]).toEqual(['1:30', []]);
    after(0.01);
    expect(data.rest).toBe('120 2027-01-01T07:59:30.000Z');
    const late = setUp({ data: 'rest' }, { rest: '120 2027-01-01T07:30:00.000Z' });
    expect([late.time(), late.told()]).toEqual(['0:00', []]); // (not while the screen is being drawn)
    after(0.01);
    expect([late.data.rest, late.told(), sounds.ring.mock.calls.length]).toEqual(['0', [['one', 'done']], 0]);
  });
  it('goes on without its screen when it has data, and not without', () => {
    const one = setUp({ data: 'rest' });
    one.press('Start the timer');
    one.remove();
    after(121);
    expect([one.data.rest, one.told()]).toEqual(['0', [['one', 'done']]]);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1); // (what screen readers are told is taken away again)
    vi.runAllTimers();
    const two = setUp();
    two.press('Start the timer');
    two.remove();
    expect(vi.getTimerCount()).toBe(0);
    after(121);
    expect(two.told()).toEqual([]);
  });
  it('goes on for a thing that does not show any more, and not for one that was deleted', () => {
    const it = show({ data: { eggs: [{ id: 'a', time: '' }, { id: 'b', time: '' }] }, parts: [part('list', 'list', { items: 'eggs' }, [part('timer', 'one', { from: '1', data: 'item.time' })])] });
    const [a, b] = it.data.eggs;
    it.el.querySelectorAll('.timer .primary').forEach((button) => button.click());
    it.data.eggs.splice(1, 1);
    it.update();
    after(30);
    it.remove();
    after(31);
    expect([a.time, b.time.slice(0, 3), it.told().length, sounds.ring.mock.calls.length]).toEqual(['0', '60 ', 1, 1]);
  });
  it('can be there twice for the same data, and still ends once', () => {
    const { el, data, told, update } = show({ data: { rest: '' }, parts: [part('timer', 'one', { from: '1', data: 'rest' }), part('timer', 'two', { from: '1', data: 'rest' })] });
    el.querySelector('button').click();
    update();
    after(30.01);
    expect([...el.querySelectorAll('[role=timer]')].map((one) => one.textContent)).toEqual(['0:30', '0:30']);
    after(31);
    update();
    expect([data.rest, told().length, [...el.querySelectorAll('[role=timer]')].map((one) => one.textContent)]).toEqual(['0', 1, ['0:00', '0:00']]);
  });
  it('counts up, without an end', () => {
    const { press, time, data, told } = setUp({ way: 'up', data: 'rest' });
    expect(time()).toBe('0:00');
    press('Start the timer');
    after(3661.01);
    expect(time()).toBe('1:01:01');
    press('Pause the timer');
    expect([data.rest, time(), told(), sounds.getReady.mock.calls.length]).toEqual(['3661', '1:01:01', [], 0]);
  });
  it('does what code tells it, which can read and set its seconds', () => {
    const { does, view, time } = setUp({ buttons: false });
    does().start();
    does().start();
    after(20.01);
    expect([view('one').value, time()]).toEqual([100, '1:40']);
    view('one').value = 30;
    after(10.01);
    expect(view('one').value).toBe(20);
    does().pause();
    does().pause();
    view('one').value = 45;
    after(5);
    expect(time()).toBe('0:45');
    does().reset();
    expect(view('one').value).toBe(120);
  });
  it('takes a sum for its minutes, and never has nothing to count', () => {
    const times = (from, data = { rest: '', pause: 90 }) => setUp({ from }, data).time();
    expect([times('pause / 60'), times('0.5'), times(undefined), times(''), times('nonsense('), times('0'), times('-3')]).toEqual(['1:30', '0:30', '5:00', '5:00', '5:00', '0:01', '0:01']);
  });
  it('can not be pressed when it is locked, and is not ended by who can only look', () => {
    const { world, update, button, data, told, time } = setUp({ data: 'rest' }, { rest: '120 2027-01-01T07:59:00.000Z' }, { canChange: () => false });
    expect(button('Pause the timer').disabled).toBe(true);
    after(90);
    expect([time(), data.rest, told()]).toEqual(['0:00', '120 2027-01-01T07:59:00.000Z', []]);
    world.canChange = () => true;
    update();
    after(0.01);
    expect(told().length).toBe(1);
  });
  it('makes its sound only when it is asked for, and gets ready for it when it is started', () => {
    const loud = setUp();
    loud.press('Start the timer');
    expect(sounds.getReady).toHaveBeenCalledTimes(1);
    const { press, told } = setUp({ sound: false });
    press('Start the timer');
    after(121);
    expect([sounds.getReady.mock.calls.length, sounds.ring.mock.calls.length, told().length]).toEqual([1, 1, 1]); // (the one before rang)
  });
  it('stands at its full time on the canvas', () => {
    const { time, press } = setUp({ data: 'rest' }, { rest: '30 2027-01-01T07:59:50.000Z' }, { design: true });
    press('Start the timer');
    after(10);
    expect([time(), vi.getTimerCount()]).toEqual(['2:00', 0]);
  });
});
