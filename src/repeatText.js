// What a repeat rule is called: "Every weekday", "Every 2 weeks on Mon and Thu", "Every month on day 31".
import { formatDate } from './format';
import { listOf, t, tn } from './i18n';
import { parseRule } from './repeat';

const MONDAY = Date.UTC(2024, 0, 1);
export const WEEKDAYS = [0, 1, 2, 3, 4];
/** The name of a weekday, 0 is Monday. style: 'short', 'long' or 'narrow'. */
export const dayName = (day, style = 'short') => formatDate(new Date(MONDAY + day * 864e5), { weekday: style, timeZone: 'UTC' });

/** A rule (see parseRule) in words. */
export function ruleLabel({ freq, every, days, start }) {
  const once = every === 1; // ("Every {n} days" is in a language with one form for all counts "every 1 days" too)
  if (freq === 'DAILY') return once ? t('Every day') : tn(every, 'Every day', 'Every {n} days');
  if (freq === 'WEEKLY') {
    if (once && days.join() === WEEKDAYS.join()) return t('Every weekday');
    const on = { days: listOf(days.map((d) => dayName(d, days.length > 1 ? 'short' : 'long'))) };
    return once ? t('Every week on {days}', on) : tn(every, 'Every week on {days}', 'Every {n} weeks on {days}', on);
  }
  if (freq === 'MONTHLY') {
    const on = { day: new Date(start).getUTCDate() };
    return once ? t('Every month on day {day}', on) : tn(every, 'Every month on day {day}', 'Every {n} months on day {day}', on);
  }
  const on = { date: formatDate(new Date(start), { day: 'numeric', month: 'long', timeZone: 'UTC' }) };
  return once ? t('Every year on {date}', on) : tn(every, 'Every year on {date}', 'Every {n} years on {date}', on);
}

/** What a note's reminder_repeat is called, '' when it has none. */
export function repeatLabel(text) {
  const rule = parseRule(text);
  return rule ? ruleLabel(rule) : '';
}
