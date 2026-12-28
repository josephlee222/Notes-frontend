// Search filters (label, colour, checklist, open tasks, pictures, files, reminder) and matching notes against them.
import { attachmentsIn } from './attachments';

export const NO_FILTERS = { label: null, color: null, checklist: false, todo: false, image: false, files: false, reminder: false };
export const hasFilters = (f) => !!(f.label || f.color || f.checklist || f.todo || f.image || f.files || f.reminder);

const IMG = /!\[[^\]]*]\(([^)\s]+)/g;

/** Whether a note belongs with the reminders. An archived one does only while its reminder is still to come (one that
    repeats always is), because it will ring; archiving a note after that is how people put a reminder away. */
export const inReminders = (n) => !!n.reminder_at && (!n.archived || !!n.reminder_repeat || Date.parse(n.reminder_at) > Date.now());

export function matchesFilters(n, f, hasLabel) {
  if (f.label && !hasLabel(n, f.label)) return false;
  if (f.color && n.color !== f.color) return false;
  if (f.reminder && !n.reminder_at) return false;
  const text = n.locked ? '' : n.content || '';
  if (f.checklist && !/^\s*[-*+]\s+\[[ xX]\]/m.test(text)) return false;
  if (f.todo && !/^\s*[-*+]\s+\[ \]\s*\S/m.test(text)) return false;
  if (f.files && !attachmentsIn(text).length) return false;
  if (f.image) {
    IMG.lastIndex = 0;
    let m;
    let found = false;
    while ((m = IMG.exec(text))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) found = true;
    if (!found) return false;
  }
  return true;
}
