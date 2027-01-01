/** For a Menu at a button near the right edge: it ends where the button does, so it stays clear of a sideways phone's edge. */
export const atEnd = { anchorOrigin: { vertical: 'bottom', horizontal: 'right' }, transformOrigin: { vertical: 'top', horizontal: 'right' } };

/** Where a Snackbar is on wide screens: at the left, beside the rail when there is one. */
export const besideRail = (rail) => ({ left: { sm: rail ? 'calc(16px + var(--rail-w))' : 'calc(24px + var(--edge-l))' } });

/** For a Dialog with a field: it stays in what an iPhone's keyboard leaves of the screen (keyboardInset.js). */
export const aboveKeyboard = { '& .MuiDialog-container': { height: 'calc(100% - var(--kb-inset, 0px) - var(--kb-top, 0px))', mt: 'var(--kb-top, 0px)' } };

/** How high a Snackbar is: above the + button or the bar under a note, and above a phone's home bar or on-screen keyboard. */
export const aboveBar = (px = 96) => ({ xs: `calc(${px}px + max(env(safe-area-inset-bottom, 0px), var(--kb-inset, 0px)))` });
