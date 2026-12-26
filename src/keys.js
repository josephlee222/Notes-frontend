/**
 * Whether a key press is Enter meant for the app. With an input method (Japanese, Chinese, Korean) Enter first
 * picks the word being typed: browsers mark that press as composing, and Safari, which ends the composition
 * just before it, only by the key code 229.
 */
export const isEnter = (e) => e.key === 'Enter' && !(e.nativeEvent || e).isComposing && e.keyCode !== 229;
