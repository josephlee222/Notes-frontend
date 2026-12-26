// What a board is, without anything on screen; shared by the page, the side panel, the menu action and the tests.
//
// A board is a label (Work), its columns are the labels under it (Work/Doing) and its cards are the notes with a
// column's label. So a board is made of ordinary notes: they show up everywhere else in the app, and deleting a
// board or a column never deletes a note. Which boards there are and how their columns look is kept with `storage`:
//
//   { id, name, columns: [{ id, name, color?, limit?, done? }] }
//
// done: cards here are finished, so their dates no longer count as overdue. limit: more cards than this is too many.
export const COLORS = ['red', 'orange', 'amber', 'green', 'teal', 'blue', 'purple', 'pink', 'grey'];
export const MAX_NAME = 30; // a label holds 64 characters: the board, a slash and the column
export const MAX_COLUMNS = 20;
export const MAX_BOARDS = 30;
/** The id of the one board there was before version 2; its cards kept their order under another key (store.js). */
export const FIRST = 'board';

const lower = (s) => s.toLowerCase();
export const newId = () => Math.random().toString(36).slice(2, 10);
export const makeBoard = (name, columns, id = newId()) => ({
  id,
  name,
  columns: columns.map((c, i) => ({ id: newId(), name: c, ...(i && i === columns.length - 1 ? { done: true } : {}) })),
});

/** A title and a text from what was typed for a card: the first line is the title. A whole paragraph would be cut off as
 *  one (a title holds 255 characters), so then it only starts like it, and all of it is the text. */
export function splitCard(typed) {
  const [first, ...rest] = typed.trim().split('\n');
  if (first.length <= 200) return { title: first.trim(), content: rest.join('\n').trim() };
  const start = [...first].slice(0, 120).join('');
  return { title: `${start.replace(/\s+\S{0,30}$/, '')}…`, content: typed.trim() };
}

/** A name as it goes in a label: one line, no slashes (they would start another level). */
export const cleanName = (text) => String(text ?? '').replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '-').trim().slice(0, MAX_NAME).trim();

/** What is kept, checked: anything that isn't a board or a column is left out, so a damaged value can't stop the page. */
export function checkBoards(kept) {
  if (!Array.isArray(kept)) return [];
  const ids = new Set();
  const fresh = (x) => x && typeof x.id === 'string' && x.id && !ids.has(x.id) && ids.add(x.id) && !!cleanName(x.name);
  return kept.filter(fresh).map((b) => ({
    id: b.id,
    name: cleanName(b.name),
    columns: (Array.isArray(b.columns) ? b.columns : []).filter(fresh).map((c) => ({
      id: c.id,
      name: cleanName(c.name),
      ...(COLORS.includes(c.color) ? { color: c.color } : {}),
      ...(Number.isInteger(c.limit) && c.limit > 0 ? { limit: c.limit } : {}),
      ...(c.done ? { done: true } : {}),
    })),
  }));
}

export const labelOf = (board, column) => `${board.name}/${column.name}`;
const isUnder = (tag, label) => lower(tag) === lower(label) || lower(tag).startsWith(`${lower(label)}/`);

/** The index of the column a note with these labels is in, or -1. With the labels of two columns, the later one. */
export function columnOf(board, tags) {
  for (let i = board.columns.length - 1; i >= 0; i--) {
    const label = labelOf(board, board.columns[i]);
    if ((tags || []).some((t) => isUnder(t, label))) return i;
  }
  return -1;
}

/** The board a note is on: `first` if it is on that one, else the first it is on, else null. */
export const boardOf = (boards, tags, first) => [first, ...boards].find((b) => b && columnOf(b, tags) >= 0) || null;

const has = (labels, label) => labels.some((x) => lower(x) === lower(label));
const once = (labels) => labels.filter((t, i) => labels.findIndex((x) => lower(x) === lower(t)) === i);
/** The labels of notes that are about these boards' columns, and those of all the columns. (A note may be in another
 *  column by now than this page knows; without that label going too, it would end up in two.) */
const columnLabels = (boards, notes) =>
  once([...notes.flatMap((n) => (n.tags || []).filter((t) => boards.some((b) => columnOf(b, [t]) >= 0))), ...boards.flatMap((b) => b.columns.map((c) => labelOf(b, c)))]);

/** The labels to add and remove (as notes.updateMany takes them) to put notes in a column, or off the board when
 *  `column` is null. Labels that have nothing to do with the board's columns stay. */
export function moveLabels(board, notes, column) {
  const add = column ? [labelOf(board, column)] : [];
  return { add_labels: add, remove_labels: columnLabels([board], notes).filter((t) => !has(add, t)) };
}
/** The labels that put notes back in the columns of these boards they were in: `before` is how they were (all in one
 *  column), `now` how they are. */
export function restoreLabels(boards, before, now) {
  const add = boards.flatMap((b) => {
    const at = columnOf(b, before[0].tags);
    const all = before[0].tags.filter((t) => columnOf(b, [t]) >= 0 && before.every((n) => has(n.tags, t)));
    return all.length || at < 0 ? all : [labelOf(b, b.columns[at])];
  });
  return { add_labels: add, remove_labels: columnLabels(boards, now).filter((t) => !has(add, t)) };
}
/** A note's labels after such a change. */
export const withLabels = (tags, { add_labels = [], remove_labels = [] }) => {
  const gone = new Set(remove_labels.map(lower));
  const kept = (tags || []).filter((t) => !gone.has(lower(t)));
  return [...kept, ...add_labels.filter((l) => !kept.some((t) => lower(t) === lower(l)))];
};

/** A card's labels that aren't about this board. */
export const otherLabels = (board, tags) => (tags || []).filter((t) => !isUnder(t, board.name));

/** Labels under the board that no column stands for (made elsewhere in the app), with how many notes have them. */
export function strayColumns(board, notes) {
  const found = new Map();
  for (const n of notes) {
    if (columnOf(board, n.tags) >= 0) continue;
    const seen = new Set();
    for (const t of n.tags || []) {
      if (!isUnder(t, board.name) || lower(t) === lower(board.name)) continue;
      const name = t.slice(board.name.length + 1).split('/')[0].trim();
      if (!name || seen.has(lower(name))) continue;
      seen.add(lower(name));
      const was = found.get(lower(name));
      found.set(lower(name), { name: was?.name || name, count: (was?.count || 0) + 1 });
    }
  }
  return [...found.values()];
}

/** Notes as { column id: [ids] }, in the order they were left in. Ones it doesn't know yet go on top, as given. */
export function arrange(board, notes, order) {
  const lists = Object.fromEntries(board.columns.map((c) => [c.id, []]));
  for (const n of notes) {
    const i = columnOf(board, n.tags);
    if (i >= 0) lists[board.columns[i].id].push(n.id);
  }
  // (One ranking for the whole board, so a card moved elsewhere keeps its height among the others.)
  const rank = new Map(Object.values(order || {}).flat().map((id, i) => [id, i]));
  for (const ids of Object.values(lists)) ids.sort((a, b) => (rank.get(a) ?? -1) - (rank.get(b) ?? -1));
  return lists;
}

/** `ids` with `id` put at place `at` among the ones that `shown` lets through (a filter may hide some). */
export function insertAt(ids, id, at, shown = () => true) {
  const rest = ids.filter((x) => x !== id);
  const visible = rest.filter(shown);
  const before = visible[at];
  const i = before != null ? rest.indexOf(before) : at > 0 && visible.length ? rest.indexOf(visible.at(-1)) + 1 : visible.length ? 0 : rest.length;
  return [...rest.slice(0, i), id, ...rest.slice(i)];
}

/** Ids of a column's cards sorted by 'date' (the ones without go last), 'title' or 'new' (newest first). */
export function sorted(ids, cards, by, compare = (a, b) => a.localeCompare(b)) {
  const key = { date: (c) => dateOf(c) || '9999', title: (c) => c.title || '', new: (c) => c.created_at || '' }[by];
  const cmp = by === 'title' ? compare : by === 'new' ? (a, b) => (a < b ? 1 : a > b ? -1 : 0) : (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...ids].sort((a, b) => cmp(key(cards.get(a) || {}), key(cards.get(b) || {})));
}

const pad = (n) => String(n).padStart(2, '0');
export const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** A card's date: its reminder's local day, or the first open checklist item's, whichever comes first. */
export function dateOf(card) {
  const days = [card.reminder_at && dayOf(new Date(card.reminder_at)), card.due].filter(Boolean);
  return days.sort()[0] || null;
}
/** Whether a card is late: its reminder has passed, or an open item's day is over. */
export const isLate = (card, now = new Date()) => (!!card.reminder_at && new Date(card.reminder_at) < now) || (!!card.due && card.due < dayOf(now));

/** Whether a card passes the filter { text, hits, labels, date }. hits: ids the server found for the text (it looks in
 *  whole notes; here only the title and the start are known). */
export function matches(card, board, filter, now = new Date()) {
  const { text, hits, labels, date } = filter;
  const words = lower(text || '').split(/\s+/).filter(Boolean);
  if (words.length && !hits?.has(card.id)) {
    const hay = lower([card.title, card.excerpt, ...otherLabels(board, card.tags)].join('\n'));
    if (!words.every((w) => hay.includes(w))) return false;
  }
  if (labels?.size && !otherLabels(board, card.tags).some((t) => labels.has(lower(t)))) return false;
  if (date && date !== 'none' && board.columns[columnOf(board, card.tags)]?.done) return false; // over and done with
  if (date === 'late' && !isLate(card, now)) return false;
  if (date === 'none' && dateOf(card)) return false;
  if (date === 'week') {
    const week = new Date(now);
    week.setDate(week.getDate() + 7);
    const day = dateOf(card);
    if (!day || day > dayOf(week)) return false;
  }
  return true;
}
