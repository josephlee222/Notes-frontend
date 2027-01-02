const NEXT = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** onKeyDown of a group of radio buttons of our own ([role=radio], one of them with tabIndex 0): the arrow keys go from one to the
 *  next. (They only go there: Enter, space or a tap picks.) columns: they stand in full rows of so many, and up and down go to
 *  the row above and below. */
export const arrowKeys = (columns = 1) => (e) => {
  if (!NEXT[e.key]) return;
  e.preventDefault();
  const all = [...e.currentTarget.querySelectorAll('[role=radio]')];
  const by = NEXT[e.key] * (/Up|Down/.test(e.key) ? columns : 1);
  all[(all.indexOf(document.activeElement) + by + all.length) % all.length].focus();
};
