// Tasks: every checklist item ("- [ ] ...") in every note, gathered into one list.
// A due date is written in the item itself as "📅 2026-12-12" (also read: "due:2026-12-12"), so it
// travels with the note, works offline and reads fine in any Markdown app.
import { getNote } from './db';
import { formatDate } from './format';
import { LANGUAGES, language, t } from './i18n';
import { createNote, updateNote } from './notes';

const TASK = /^(\s*)([-*+]|\d+[.)])\s+\[( |x|X)\](\s+|$)(.*)$/;
const DUE = /\s*(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/;

export function parseDue(text) {
  const m = DUE.exec(text);
  return m ? { due: m[1], text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim() } : { due: null, text: text.trim() };
}

// [{ line, raw, indent, done, text, due }] for one note's content.
export function tasksIn(content) {
  const out = [];
  const stack = []; // open parent tasks: { indent, line, text }
  let fence = false;
  (content || '').split('\n').forEach((raw, line) => {
    if (/^\s*(```|~~~)/.test(raw)) fence = !fence;
    if (fence) return;
    const m = TASK.exec(raw);
    if (!m) {
      if (raw.trim() && !/^\s/.test(raw)) stack.length = 0; // a heading or paragraph ends the list
      return;
    }
    const { due, text } = parseDue(m[5]);
    const indent = m[1].replace(/\t/g, '  ').length;
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1] || null;
    stack.push({ indent, line, text });
    if (!text && !due) return;
    out.push({ line, raw, indent, done: m[3] !== ' ', text, due, parentLine: parent?.line ?? null, parentText: parent?.text || null });
  });
  return out;
}

export function collectTasks(notes) {
  const out = [];
  for (const n of notes || []) {
    if (n.deleted || n.encrypted || n.is_template) continue;
    for (const t of tasksIn(n.content)) out.push({ ...t, note: n, key: `${n.id}:${t.line}:${t.raw}` });
  }
  return out;
}

const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayKey = () => localDay(new Date());
export const dayOffset = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localDay(d);
};

// Find the task's line again (the note may have changed since the list was drawn): same line if it
// still matches, otherwise the nearest identical line.
function locate(lines, task) {
  if (lines[task.line] === task.raw) return task.line;
  let best = -1;
  lines.forEach((l, i) => {
    if (l === task.raw && (best < 0 || Math.abs(i - task.line) < Math.abs(best - task.line))) best = i;
  });
  return best;
}

async function editLine(task, fn) {
  const n = await getNote(task.note.id);
  if (!n || n.permission === 'view' || n.encrypted) return null;
  const lines = (n.content || '').split('\n');
  const i = locate(lines, task);
  if (i < 0) return null;
  lines[i] = fn(lines[i]);
  return updateNote(n.id, { content: lines.join('\n') });
}

export function setDone(task, done) {
  return editLine(task, (l) => l.replace(/\[( |x|X)\]/, done ? '[x]' : '[ ]'));
}

export function setDue(task, due) {
  return editLine(task, (l) => {
    const m = TASK.exec(l);
    if (!m) return l;
    const { text } = parseDue(m[5]);
    return `${m[1]}${m[2]} [${m[3]}] ${text}${due ? ` 📅 ${due}` : ''}`;
  });
}

export function renameTask(task, text) {
  return editLine(task, (l) => {
    const m = TASK.exec(l);
    if (!m) return l;
    const { due } = parseDue(m[5]);
    return `${m[1]}${m[2]} [${m[3]}] ${text.replace(/\n/g, ' ').trim()}${due ? ` 📅 ${due}` : ''}`;
  });
}

// The note quick add writes to: yours titled "Tasks" in the app's language, or else in any other language it
// speaks, so changing the language doesn't start a second one.
function tasksNote(notes) {
  const mine = (notes || []).filter((n) => !n.deleted && !n.archived && !n.encrypted && !n.is_template && (!n.permission || n.permission === 'owner'));
  const own = LANGUAGES.find((l) => l.id === language()).tasksNote;
  for (const title of [own, ...LANGUAGES.map((l) => l.tasksNote)]) {
    const note = mine.find((n) => (n.title || '').trim().toLowerCase() === title.toLowerCase());
    if (note) return { title, note };
  }
  return { title: own, note: null };
}
/** The title of the note quick add writes to, as the Tasks page names it. */
export const tasksNoteTitle = (notes) => tasksNote(notes).title;

// Quick add: goes at the end of your "Tasks" note, which is made if it doesn't exist yet.
export async function addTask(text, due, notes) {
  const line = `- [ ] ${text.replace(/\n/g, ' ').trim()}${due ? ` 📅 ${due}` : ''}`;
  const { title, note } = tasksNote(notes);
  if (!note) return createNote({ title, content: `${line}\n` });
  const n = await getNote(note.id);
  const content = (n.content || '').replace(/\s*$/, '');
  return updateNote(n.id, { content: `${content ? `${content}\n` : ''}${line}\n` });
}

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

// A task's text without Markdown marks, for tight spots like calendar cells.
export const plainText = (s) =>
  (s || '')
    .replace(/!?\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?]]/g, (_, a, b) => b || a)
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    // _ inside a word is part of it (snake_case), also in scripts whose letters aren't \w.
    .replace(/(?:(^|\W)\*|(^|[^\p{L}\w])_)(\S.*?)(?:\*|_(?!\p{L}))(?=\W|$)/gu, '$1$2$3');
