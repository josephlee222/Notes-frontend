/**
 * Waits for `coming`, the code of a window that was asked for with a press on `el`, and says whether to open it still. Where
 * that takes long the person may have gone on: with another note, a press somewhere else, or a key. Opened then it would lie
 * over the text that is being written, and take the letters.
 */
export async function stayed(el, coming) {
  let here = !!el;
  const gone = (e) => {
    if (e.type === 'keydown' || !el.contains(e.target)) here = false;
  };
  const types = here ? ['keydown', 'pointerdown'] : [];
  types.forEach((type) => window.addEventListener(type, gone, true));
  await coming.catch(() => {}); // (the window says so itself)
  types.forEach((type) => window.removeEventListener(type, gone, true));
  return here && el.isConnected;
}
