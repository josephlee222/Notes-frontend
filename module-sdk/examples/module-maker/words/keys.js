// The keys of the table, as in a spreadsheet: Enter and Shift+Enter go down and up, Tab to the next field, the arrows out of a field where its words end.

const fields = (root) => [...root.querySelectorAll('textarea[data-language]')];
/** The cursor goes into a field, at the start or the end of what is in it. */
function enter(field, atStart = false) {
  if (!field) return false;
  const at = atStart ? 0 : field.value.length;
  field.focus({ preventScroll: true });
  field.setSelectionRange(at, at);
  field.closest('[data-row]')?.scrollIntoView({ block: 'nearest' });
  return true;
}
/** The field of this language, so many rows further. reach(row) sees to it that the row is there. */
function inRow(root, from, way, reach) {
  const row = +from.closest('[data-row]').dataset.row + way;
  reach(row);
  return root.querySelector(`[data-row="${row}"] textarea[data-language="${from.dataset.language}"]`);
}
const isOneLine = (field) => field.clientHeight < parseFloat(getComputedStyle(field).lineHeight) * 1.5 + 16;

/** onKeyDown of what has the fields in it. */
export function onKeys(e, reach = () => {}) {
  const field = e.target;
  const root = e.currentTarget;
  if (!field.matches('textarea[data-language]')) {
    // (From where a text is used, back to its first field.)
    if (e.key === 'ArrowRight' && field.matches('.where') && enter(field.closest('[data-row]').querySelector('textarea'), true)) e.preventDefault();
    return;
  }
  // (While a Japanese or Chinese word is being put together the keys belong to that.)
  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
  const { key } = e;
  const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
  const { selectionStart: from, selectionEnd: to, value } = field;
  if (key === 'Enter') {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) field.closest('.cell').querySelector('[data-take]')?.click();
    else if (e.altKey) {
      // (A new line, which Enter isn't here.)
      field.setRangeText('\n', from, to, 'end');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    } else enter(inRow(root, field, e.shiftKey ? -1 : 1, reach));
  } else if (key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    reach(+field.closest('[data-row]').dataset.row + (e.shiftKey ? -1 : 1));
    const all = fields(root);
    if (enter(all[all.indexOf(field) + (e.shiftKey ? -1 : 1)])) e.preventDefault();
  } else if (key === 'ArrowLeft' && plain && from === 0 && to === 0) {
    const cell = field.closest('.cell').previousElementSibling;
    if (!cell) return;
    e.preventDefault();
    if (!enter(cell.querySelector('textarea'))) cell.querySelector('.where')?.focus();
  } else if (key === 'ArrowRight' && plain && from === value.length && to === value.length) {
    if (enter(field.closest('.cell').nextElementSibling?.querySelector('textarea'), true)) e.preventDefault();
  } else if ((key === 'ArrowUp' || key === 'ArrowDown') && plain && from === to) {
    const way = key === 'ArrowUp' ? -1 : 1;
    const go = () => enter(inRow(root, field, way, reach));
    if (isOneLine(field)) {
      if (go()) e.preventDefault();
    } else {
      // (Which line of it the cursor is on only the browser knows: when it can't go any further in the field, it stays where it is.)
      setTimeout(() => document.activeElement === field && field.selectionStart === from && field.selectionEnd === to && go());
    }
  }
}
