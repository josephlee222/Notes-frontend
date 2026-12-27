// The inline Markdown a cell may have: `code`, **bold**, *italic*, ~~struck~~, [link](…) and ![picture](…) as their words.

/** (Not the stars of 10*20*30. \* is only the star.) Groups: code, link, bold, struck, italic, sign. */
const INLINE = /`([^`]+)`|!?\[([^\]]*)\]\([^()\s]*\)|\*\*(?=\S)([^*]+)\*\*|~~([^~]+)~~|(?<![\w*])\*(?=[^\s*])([^*]*[^\s*])\*(?![\w*])|\\([*~`[\]])|<br\s*\/?>/gi;
/** Where they are in a text. (A long one is shown as it is.) */
export const marksIn = (text) => (text.length > 2000 ? [] : text.matchAll(INLINE));
