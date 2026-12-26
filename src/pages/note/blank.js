// Notes left empty: a new one goes without a trace, one that held something goes to Trash with what it held.

const MARKER = /^\s*([-*+]\s*(\[[ xX]?\])?)?\s*$/;
// The editor writes a space at the end of a line as `&#x20;`: deleting a word can make the Markdown longer. So these
// don't count for how much a note holds. (Asked at every key press: quick in a very long note too.)
const SPACE = '&#x20;';
function sizeOf({ title, content }) {
  let size = title.length + content.length;
  for (let at = content.indexOf(SPACE); at >= 0; at = content.indexOf(SPACE, at + SPACE.length)) size -= SPACE.length;
  return size;
}
/** Nothing in it but the start of a list, as a new checklist has. */
export function isBlank({ title, content }) {
  if (title.trim() || /[^\s*+[\]xX&#20;-]/.test(content)) return false; // the usual answer, without reading the whole text
  return content.replaceAll(SPACE, ' ').split('\n').every((line) => MARKER.test(line));
}

/**
 * What becomes of a note that is left empty: 'gone' when it was made just now and never held anything, 'trash' when it
 * was emptied here. Else it 'stays' as it is: other people have it (or the link to it), or it was emptied in another
 * window or on another device, and someone may be about to write in it there.
 */
export function leftBlank(l, note, isNew) {
  if ((note.permission && note.permission !== 'owner') || note.collaborator_count > 0 || note.share_id) return 'stays';
  if (!l.kept) return isNew ? 'gone' : 'stays';
  return l.typed ? 'trash' : 'stays';
}

/**
 * Remembers in l.kept what the note held, for when it is emptied: its text as it was when something was last added.
 * Called after every change to l, so deleting it bit by bit doesn't count, and neither does a word typed after
 * everything else was deleted.
 */
export function remember(l) {
  const size = sizeOf(l);
  if (size > (l.size || 0) && size * 2 >= (l.keptSize || 0) && !isBlank(l)) {
    l.kept = { title: l.title, content: l.content };
    l.keptSize = size;
  }
  l.size = size;
}
