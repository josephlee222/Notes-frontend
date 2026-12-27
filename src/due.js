// The due date of a task, written in the item itself as "📅 2026-12-12" (also read: "due:2026-12-12"): finding it in
// the text, and naming it the way people do ("Tomorrow"). Kept apart from tasks.js, because note cards show dates too
// and are there from the start.
import { formatDate } from './format';
import { t } from './i18n';

const DUE = /(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/;

/** { due: "2026-12-12" or null, text: without the date }. The first date in the text is the one that counts. */
export function parseDue(text) {
  const m = DUE.exec(text);
  if (!m) return { due: null, text: text.trim() };
  let [before, after] = [text.slice(0, m.index), text.slice(m.index + m[0].length)];
  const marks = /[*_~`]{1,3}$/.exec(before)?.[0]; // (of a date in bold no marks stay behind)
  if (marks && after.startsWith(marks)) [before, after] = [before.slice(0, -marks.length), after.slice(marks.length)];
  // (the spaces before the date aren't in the pattern: looking for them in a long run of spaces takes minutes)
  return { due: m[1], text: (before.trimEnd() + after).trim() };
}

/** The text of a task with another due date, where its date stands or else at the end; null takes the date out. */
export function putDue(text, due) {
  const was = parseDue(text);
  if (was.due && due) return text.replace(DUE, `📅 ${due}`);
  return due ? `${was.text} 📅 ${due}`.trim() : was.text;
}

const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayKey = () => localDay(new Date());
export const dayOffset = (n, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return localDay(d);
};

const parseDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const WEEKDAY = { weekday: 'long' };
const SHORT_DAY = { weekday: 'short', month: 'short', day: 'numeric' };
const SHORT_DAY_YEAR = { ...SHORT_DAY, year: 'numeric' };
export function dueLabel(due) {
  const today = todayKey();
  if (due === today) return t('Today');
  if (due === dayOffset(1)) return t('Tomorrow');
  if (due === dayOffset(-1)) return t('Yesterday');
  const d = parseDay(due);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const days = Math.round((d - parseDay(today)) / 86400000);
  if (days > 1 && days < 7) return formatDate(d, WEEKDAY);
  return formatDate(d, sameYear ? SHORT_DAY : SHORT_DAY_YEAR);
}
