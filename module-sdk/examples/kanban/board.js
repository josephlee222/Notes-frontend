// What the board's page, side panel and menu action share: the columns, and a note's place on the board, which
// is its label (Board/To do, Board/Doing, Board/Done).
export const PREFIX = 'Board/';
export const COLUMNS = ['To do', 'Doing', 'Done'].map((name) => ({ name, label: PREFIX + name }));

/** The column a label stands for, or -1. */
export const columnOf = (label) => COLUMNS.findIndex((c) => c.label.toLowerCase() === label.toLowerCase());

/** The column a note is in, or -1. A note with two board labels is in the later one. */
export const placeOf = (tags) => Math.max(-1, ...(tags || []).map(columnOf));

/** A note's labels once it is in another column (or, with -1, off the board). */
export const tagsIn = (tags, column) => [
  ...(tags || []).filter((t) => !t.toLowerCase().startsWith(PREFIX.toLowerCase())),
  ...(column < 0 ? [] : [COLUMNS[column].label]),
];

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
