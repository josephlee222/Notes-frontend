// Something led to another place of the module: who uses the keyboard goes on from there, not from nowhere.

const PLACES = '[data-canvas], [data-scrolls], [data-page], .cm-content, .blocklySvg .blocklyWorkspace';
const fine = () => matchMedia('(pointer: fine)').matches;
let timer = null;

/**
 * Puts the cursor there, unless something has it: what was pressed, or what the place itself has chosen (a field, a block, a line).
 * to: a field to go to first, as a selector. Not on a phone, where the keys would come up.
 */
export function arrive(to, tries = 30) {
  if (timer && !to) return; // (on the way already)
  clearTimeout(timer);
  const look = (left) => {
    timer = null;
    const now = document.activeElement;
    const fading = now?.closest('[role=dialog]');
    if (now && now !== document.body && !fading) return;
    if (!fading) {
      // (While the next page loads, the one before is still there, but hidden: that doesn't take it.)
      const there = (to && fine() && document.querySelector(to)) || [...document.querySelectorAll(PLACES)].find((node) => node.checkVisibility?.() !== false && (fine() || !node.isContentEditable));
      there?.focus({ preventScroll: true });
      if (there && document.activeElement === there) return void (there.matches('textarea') && there.scrollIntoView({ block: 'center' }));
    }
    if (left) timer = setTimeout(look, 100, left - 1);
  };
  timer = setTimeout(look, 100, tries);
}
