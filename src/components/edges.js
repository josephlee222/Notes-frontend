/** For a Menu at a button near the right edge: it ends where the button does, so it stays clear of a sideways phone's edge. */
export const atEnd = { anchorOrigin: { vertical: 'bottom', horizontal: 'right' }, transformOrigin: { vertical: 'top', horizontal: 'right' } };

/** Where a Snackbar is on wide screens: at the left, beside the rail when there is one. */
export const besideRail = (rail) => ({ left: { sm: rail ? 'calc(16px + var(--rail-w))' : 'calc(24px + var(--edge-l))' } });

/** For a Dialog with a field: it stays in what an iPhone's keyboard leaves of the screen (keyboardInset.js). */
export const aboveKeyboard = { '& .MuiDialog-container': { height: 'calc(100% - var(--kb-inset, 0px) - var(--kb-top, 0px))', mt: 'var(--kb-top, 0px)' } };

/** How high a Snackbar is: above the + button or the bar under a note, and above a phone's home bar or on-screen keyboard. */
export const aboveBar = () => ({ xs: 'calc(96px + max(env(safe-area-inset-bottom, 0px), var(--kb-inset, 0px)))' });

/** A ref for the offer of a new version: messages stand above it (Toast.jsx), by --offer-h. (It is higher with large text, and may be
 *  hidden.) */
export function offerRef(el) {
  const root = document.documentElement.style;
  const height = new ResizeObserver(() => root.setProperty('--offer-h', `${el.offsetHeight && el.offsetHeight + 8}px`));
  height.observe(el);
  return () => {
    height.disconnect();
    root.removeProperty('--offer-h');
  };
}

/** In an AppBar with containerType 'inline-size': where its text is so large that there is little room for it. (In rem, so it goes by
 *  what the text is now. With text of the usual size no phone is this narrow.) */
export const TIGHT = '@container (max-width: 19.9rem)';
/** For a button with a few words in it. */
export const tightButton = { [TIGHT]: { fontSize: 'min(0.8125rem, 16px)' } };
