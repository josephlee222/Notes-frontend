import { useLayoutEffect, useRef } from 'react';
import { canAnimate } from '../../motion';
import { focusPage } from '../../motion/focus';

/**
 * For lists where the keyboard can act on a card, which then moves or goes away together with the button that was
 * pressed: the focus stays with the card, or goes to the one that is in its place now. (Else the next Tab starts at the
 * top of the page.) notes: the cards in order. Returns keep(id), to call when something is about to happen to a card.
 */
export function useKeepFocus(notes) {
  const kept = useRef(null);
  useLayoutEffect(() => {
    const card = kept.current;
    if (!card || document.activeElement !== document.body) return;
    kept.current = null;
    if (Date.now() - card.at > 3000) return; // lost for some other reason
    const now = notes.findIndex((n) => n.id === card.id);
    const index = now >= 0 ? now : Math.min(card.index, notes.length - 1);
    const place = document.querySelector(`[data-masonry-index="${index}"]`);
    const button = place?.querySelector('.MuiCardActionArea-root');
    if (!button) return focusPage(); // it was the last one
    button.focus({ preventScroll: true });
    // The page goes along to it once it has glided to its new place (a card that was pinned goes to the top).
    Promise.allSettled(place.getAnimations().map((a) => a.finished)).then(() => {
      if (document.activeElement === button) button.scrollIntoView({ block: 'nearest', behavior: canAnimate() ? 'smooth' : 'auto' });
    });
  });
  return (id) => {
    if (!document.activeElement?.matches(':focus-visible')) return; // a mouse or a finger
    kept.current = { id, index: notes.findIndex((n) => n.id === id), at: Date.now() };
  };
}
