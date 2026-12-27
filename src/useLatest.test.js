import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchDay } from './useLatest';

const page = new EventTarget();
let days;
let stop;
const watch = () => {
  const day = new Date();
  stop = watchDay(day, (now) => {
    days.push(now.getDate());
    stop();
  });
};
beforeEach(() => {
  vi.stubGlobal('document', page);
  vi.useFakeTimers({ now: new Date(2026, 11, 26, 20, 0) });
  days = [];
  watch();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('another day', () => {
  it('starts at midnight', () => {
    vi.advanceTimersByTime(3 * 3600e3 + 59 * 60e3);
    expect(days).toEqual([]);
    vi.advanceTimersByTime(62e3);
    expect(days).toEqual([27]);
  });

  it('is noticed when the page is looked at again', () => {
    vi.setSystemTime(new Date(2026, 11, 26, 23, 0));
    page.dispatchEvent(new Event('visibilitychange'));
    expect(days).toEqual([]);
    vi.setSystemTime(new Date(2026, 11, 28, 7, 0)); // (timers stood still while the device slept)
    page.dispatchEvent(new Event('visibilitychange'));
    expect(days).toEqual([28]);
  });

  it('is noticed soon after a sleep with the page in view', () => {
    vi.setSystemTime(new Date(2026, 11, 27, 7, 0));
    vi.advanceTimersByTime(15 * 60e3);
    expect(days).toEqual([27]);
  });

  it('is of no interest any more once nobody watches', () => {
    stop();
    vi.advanceTimersByTime(24 * 3600e3);
    expect(vi.getTimerCount()).toBe(0);
    expect(days).toEqual([]);
  });
});
