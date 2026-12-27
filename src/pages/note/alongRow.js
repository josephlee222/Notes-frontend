const by = { ArrowLeft: (i) => i - 1, ArrowRight: (i) => i + 1, Home: () => 0, End: () => -1 };

/**
 * For onKeyDown on a row of buttons: the arrow keys go from one to the next, round and round. (Left alone, they would move
 * the caret in the text in Safari, and the focus along with it.)
 */
export function alongRow(e) {
  const all = [...e.currentTarget.querySelectorAll('button')].filter((b) => b.offsetWidth);
  const at = all.indexOf(document.activeElement);
  if (at < 0 || !by[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  all.at(by[e.key](at) % all.length).focus();
}
