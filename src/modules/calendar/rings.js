// When reminders that repeat ring, and what that is called: loaded once a note repeats (useRings.js).
import { parseRule, timesBetween } from '../../repeat';

export { repeatLabel } from '../../repeatText';

/** All the times that notes with a reminder ring from one moment up to, but not at, another, as [{ n, at }]: the next one,
 *  which it may have been snoozed to, and the rule's own after that. (Not the ones before: they aren't known.) */
export const ringsBetween = (notes, from, to) =>
  notes.flatMap((n) => {
    const next = Date.parse(n.reminder_at);
    const rule = next ? parseRule(n.reminder_repeat) : null;
    const later = rule ? timesBetween(rule, Math.max(next + 1, from), to) : [];
    return (next >= from && next < to ? [next, ...later] : later).map((at) => ({ n, at }));
  });
