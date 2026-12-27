// The Reminders view: which reminders are still to come and when, in time order whatever is pinned, and those that have
// had their turn at the end.
import { useEffect, useMemo, useState } from 'react';
import { msg } from '../../i18n/msg';

const GROUPS = [
  ['today', msg('Today')],
  ['tomorrow', msg('Tomorrow')],
  ['later', msg('Later')],
  ['earlier', msg('Earlier')],
];
const timeOf = (n) => Date.parse(n.reminder_at) || 0;
const startOfDay = (now, days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();

/** Notes with reminders as [{ key, label, notes }], without the empty groups. The soonest first, but in "Earlier" the one
 *  that passed last. */
export function groupReminders(notes, now = new Date()) {
  const [tomorrow, later] = [startOfDay(now, 1), startOfDay(now, 2)];
  const groups = { today: [], tomorrow: [], later: [], earlier: [] };
  for (const n of [...notes].sort((a, b) => timeOf(a) - timeOf(b))) {
    const at = timeOf(n);
    groups[!(at > now) ? 'earlier' : at < tomorrow ? 'today' : at < later ? 'tomorrow' : 'later'].push(n);
  }
  groups.earlier.reverse();
  return GROUPS.map(([key, label]) => ({ key, label, notes: groups[key] })).filter((g) => g.notes.length);
}

/** The same while a page shows them (notes: null when it shows something else): a reminder moves to "Earlier" when its
 *  time comes, and the days move on with `today` (useToday). */
export function useReminderGroups(notes, today) {
  const [rang, setRang] = useState(null);
  const groups = useMemo(() => notes && groupReminders(notes), [notes, today, rang]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = groups?.[0] && groups[0].key !== 'earlier' ? timeOf(groups[0].notes[0]) : null;
  useEffect(() => {
    if (!next) return undefined;
    // (A timer takes at most 24 days, and midnight comes before that.)
    const id = setTimeout(() => setRang(next), Math.min(next - Date.now() + 20, 24 * 864e5));
    return () => clearTimeout(id);
  }, [next, today]);
  return groups;
}
