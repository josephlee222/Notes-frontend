// Tasks: every checklist item ("- [ ] ...") in every note, gathered into one list.
// A due date is written in the item itself as "📅 2026-12-12" (also read: "due:2026-12-12"), so it
// travels with the note, works offline and reads fine in any Markdown app.
import { parseDue, putDue } from './due';
import { LANGUAGES, language } from './i18n';
import { isLocked } from './lockedText';
import { createNote, updateNote } from './notes';

export { dayOffset, dueLabel, parseDue, todayKey } from './due';
export { inlinePlain as plainText } from './markdown/plain'; // a task's text without Markdown marks

// An item may stand in a quote ("> - [ ] ..."), as in the editor. The server has the same rules (Notes-backend app/tasks.py).
const TASK = /^(\s*(?:>\s*)*)([-*+]|\d+[.)])\s+\[( |x|X)\](\s+|$)(.*)$/;
const FENCE = /^\s*(?:>\s*)*(```|~~~)/;

// [{ line, raw, indent, done, text, due }] for one note's content.
export function tasksIn(content) {
  const out = [];
  const stack = []; // open parent tasks: { indent, line, text }
  let fence = false;
  let quote = false;
  (content || '').split('\n').forEach((raw, line) => {
    if (FENCE.test(raw)) fence = !fence;
    if (fence) return;
    if (quote !== raw.startsWith('>')) stack.length = 0; // a quote starts or ends
    quote = raw.startsWith('>');
    const m = TASK.exec(raw.trimEnd()); // (a file from Windows has a \r at the end of its lines)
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
    if (n.deleted || isLocked(n) || n.is_template) continue;
    for (const t of tasksIn(n.content)) out.push({ ...t, note: n, key: `${n.id}:${t.line}:${t.raw}` });
  }
  return out;
}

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

function editLine(task, fn) {
  return updateNote(task.note.id, (n) => {
    if (n.permission === 'view' || isLocked(n)) return null;
    const lines = (n.content || '').split('\n');
    const i = locate(lines, task);
    if (i < 0) return null;
    const end = lines[i].endsWith('\r') ? '\r' : '';
    lines[i] = fn(lines[i].slice(0, lines[i].length - end.length)) + end;
    return { content: lines.join('\n') };
  });
}

export function setDone(task, done) {
  return editLine(task, (l) => l.replace(/\[( |x|X)\]/, done ? '[x]' : '[ ]'));
}

export function setDue(task, due) {
  return editLine(task, (l) => {
    const m = TASK.exec(l);
    return m ? `${m[1]}${m[2]} [${m[3]}] ${putDue(m[5], due)}` : l;
  });
}

export function renameTask(task, text) {
  return editLine(task, (l) => {
    const m = TASK.exec(l);
    if (!m) return l;
    const name = text.replace(/\n/g, ' ').trim();
    const due = parseDue(name).due ? null : parseDue(m[5]).due; // (a date in the new name is the new date)
    return `${m[1]}${m[2]} [${m[3]}] ${name}${due ? ` 📅 ${due}` : ''}`;
  });
}

// The note quick add writes to: yours titled "Tasks" in the app's language, or else in any other language it
// speaks, so changing the language doesn't start a second one.
function tasksNote(notes) {
  const mine = (notes || []).filter((n) => !n.deleted && !n.archived && !isLocked(n) && !n.is_template && (!n.permission || n.permission === 'owner'));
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
  return updateNote(note.id, (n) => {
    const content = (n.content || '').replace(/\s*$/, '');
    return { content: `${content ? `${content}\n` : ''}${line}\n` };
  });
}
