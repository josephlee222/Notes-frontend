const LONGEST = 5000; // ms

/**
 * Keeps what is typed while one text field goes and another one comes, starting with `text`: letters would be lost, or go
 * to the page, where an N makes a new note. The field that goes can have the focus for a moment still. Returns a
 * function that ends this and gives the text.
 */
export function keepKeys(text = '') {
  const gone = document.activeElement;
  const on = (e) => {
    const at = document.activeElement;
    if (e.ctrlKey || e.metaKey || e.altKey || (at !== document.body && at !== gone)) return;
    if (e.key.length === 1) text += e.key;
    else if (e.key === 'Backspace') text = text.slice(0, -1);
    else {
      if (e.key === 'Escape') stop(); // (they leave instead)
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  const stop = () => {
    window.removeEventListener('keydown', on, true);
    return text;
  };
  window.addEventListener('keydown', on, true);
  setTimeout(stop, LONGEST);
  return stop;
}

// The same while a note opens that is to be written in at once: { id, typed }. Its page takes what was typed.
let onTheWay = null;
export const keepKeysFor = (id, typed = keepKeys()) => (onTheWay = { id, typed });
export const keysFor = (id) => (onTheWay?.id === id ? onTheWay.typed : null);
