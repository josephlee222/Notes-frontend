/**
 * Whether a key press belongs to an input method (Japanese, Chinese, Korean): Enter picks the word being typed and
 * Escape drops it. Browsers mark such a press as composing; Safari ends the composition just before it, and tells
 * it only by the key code 229.
 */
export const isComposing = (e) => (e.nativeEvent || e).isComposing || e.keyCode === 229;
/** Whether a key press is Enter meant for the app. */
export const isEnter = (e) => e.key === 'Enter' && !isComposing(e);
/** Whether a key press is Escape meant for the app. */
export const isEscape = (e) => e.key === 'Escape' && !isComposing(e);
/** The letter of a shortcut (small). Where the keyboard writes another alphabet, the Latin one that is on the same key. */
export const letterOf = (e) => (e.key > '~' && /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : e.key || '').toLowerCase();
