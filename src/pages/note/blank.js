// Notes left empty: a new one goes without a trace, one that held something goes to Trash with what it held.

const MARKER = /^\s*([-*+]\s*(\[[ xX]?\])?)?\s*$/;
// The editor writes a space at the end of a line as `&#x20;`, so Markdown can get longer while its text gets shorter:
// what a note holds is measured without spaces and marks.
const SPACE = /&#x20;/g;
const MARKS = /&#x20;|[\s\\*_~|-]+/g;
const letters = ({ title, content }) => title.length + content.replace(MARKS, '').length;
/** Nothing in it but the start of a list, as a new checklist has. */
export function isBlank({ title, content }) {
  if (title.trim() || /[^\s*+[\]xX&#20;-]/.test(content)) return false; // the usual answer, without reading the whole text
  return content.replace(SPACE, ' ').split('\n').every((line) => MARKER.test(line));
}

/**
 * Remembers in l.kept what the note held, for when it is emptied: its text as it was when something was last added.
 * Called after every change to l, so deleting it bit by bit doesn't count, and neither does a word typed after
 * everything else was deleted.
 */
export function remember(l) {
  const size = letters(l);
  if (size > (l.size || 0) && size * 2 >= (l.keptSize || 0) && !isBlank(l)) {
    l.kept = { title: l.title, content: l.content };
    l.keptSize = size;
  }
  l.size = size;
}
