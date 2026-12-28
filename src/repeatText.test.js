import { describe, expect, it } from 'vitest';
import { repeatLabel } from './repeatText';
import { quickTimes } from './reminderTimes';

const rule = (what, start = '20261231T090000') => `${what};DTSTART=${start};TZID=Asia/Singapore`;

it.each([
  ['FREQ=DAILY', 'Every day'],
  ['FREQ=DAILY;INTERVAL=3', 'Every 3 days'],
  ['FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'Every weekday'],
  ['FREQ=WEEKLY;BYDAY=TH', 'Every week on Thursday'],
  ['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH', 'Every 2 weeks on Mon and Thu'],
  ['FREQ=MONTHLY', 'Every month on day 31'],
  ['FREQ=MONTHLY;INTERVAL=3', 'Every 3 months on day 31'],
  ['FREQ=YEARLY', 'Every year on 31 December'],
])('%s is called "%s"', (what, label) => expect(repeatLabel(rule(what)).replace('December 31', '31 December')).toBe(label));

it('nothing is called nothing', () => expect([repeatLabel(null), repeatLabel('FREQ=HOURLY')]).toEqual(['', '']));

describe('times offered with one tap', () => {
  const offered = (now) => quickTimes(new Date(now)).map((x) => [x.label, x.at.toString().slice(4, 21)]);
  it('in the morning', () => expect(offered('2026-12-31T10:15')).toEqual([['In 1 hour', 'Dec 31 2026 11:15'], ['This evening', 'Dec 31 2026 18:00'], ['Tomorrow 9 AM', 'Jan 01 2027 09:00']]));
  it('in the evening, in the order they come', () => expect(offered('2026-12-31T18:00').slice(1)).toEqual([['Tomorrow 9 AM', 'Jan 01 2027 09:00'], ['Tomorrow evening', 'Jan 01 2027 18:00']]));
});
