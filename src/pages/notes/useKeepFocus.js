import { useLayoutEffect, useRef } from 'react';
import { afterModals } from '../../backstack';
import { canAnimate } from '../../motion';
import { focusPage } from '../../motion/focus';
import { useLatest } from '../../useLatest';

/**
 * For lists where the keyboard can act on a card, which then moves or goes away together with the button that was
 * pressed: the focus stays with the card, or goes to the one that is in its place now. (Else the next Tab starts at the
 * top of the page.) notes: the cards in order. Returns keep(id), to call when something is about to happen to a card.
 */
export function useKeepFocus(notes) {
  const kept = useRef(null);
  const settle = () => {
    const card = kept.current;
    if (!card || document.activeElement !== document.body) return;
    const now = notes.findIndex((n) => n.id === card.id);
    const late = Date.now() - card.at > 3000; // lost for some other reason
    // Where it is still there it may go in a moment: what was done with it in the bar takes the bar away first.
    if (late || now < 0) kept.current = null;
    if (late) return;
    const index = now >= 0 ? now : Math.min(card.index, notes.length - 1);
    const place = document.querySelector(`[data-masonry-index="${index}"]`);
    const button = place?.querySelector('.MuiCardActionArea-root');
    if (!button) return focusPage(); // it was the last one
    button.focus({ preventScroll: true });
    // The page goes along to it once it has glided to its new place (a card that was pinned goes to the top).
    Promise.allSettled(place.getAnimations().map((a) => a.finished)).then(() => {
      if (document.activeElement === button) button.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' });
    });
  };
  const latest = useLatest(settle);
  useLayoutEffect(settle);
  return (id) => {
    if (!document.activeElement?.matches(':focus-visible')) return; // a mouse or a finger
    kept.current = { id, index: notes.findIndex((n) => n.id === id), at: Date.now() };
    // The button can go without a change to the list: with the bar over it, or the window that closes (a moment later).
    afterModals(() => setTimeout(() => latest.current(), 100));
  };
}
