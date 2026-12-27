import { useLayoutEffect, useRef } from 'react';
import { afterModals } from '../../backstack';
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
    kept.current = null;
    if (Date.now() - card.at > 3000) return; // lost for some other reason
    const now = notes.findIndex((n) => n.id === card.id);
    const index = now >= 0 ? now : Math.min(card.index, notes.length - 1);
    document.querySelector(`[data-masonry-index="${index}"] .MuiCardActionArea-root`)?.focus();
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
