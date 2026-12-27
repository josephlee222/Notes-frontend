// The rich editor leaves spaces at the end of a line out, as it writes and as it reads. When another editor takes over right
// after a space was typed, it goes along, or the next word would stick to the last one.

const CLOSING = /(?:[*_~`]+|\]\((?:[^()\n]|\([^()\n]*\))*\))*/y; // what ends bold, a link and the like
const afterMarks = (text, at) => {
  CLOSING.lastIndex = at;
  return at + CLOSING.exec(text)[0].length;
};
const spacesOf = (s) => / *$/.exec(s)[0];
const hasText = (before) => !!before.slice(before.lastIndexOf('\n') + 1).trim();
const SIGN = /(?:^|\n)[ \t>]*(?:(?:[-*+]|\d+[.)])(?: \[[ xX]\])?|#{1,6})$/; // an item or a heading

/**
 * From the rich editor: the Markdown with those spaces, and where the caret goes, as [text, at]; null when nothing is
 * missing. `before` is the text block up to the caret, as shown. The spaces go after bold or a link that ends there:
 * "**word **" isn't bold. An empty item gets the space after its sign: "-next" isn't an item.
 */
export function withEndSpaces(text, at, before) {
  const start = text.slice(0, at);
  const missing = hasText(before) ? spacesOf(before).slice(spacesOf(start).length) : !before && SIGN.test(start) && ' ';
  if (!missing) return null;
  const end = afterMarks(text, at);
  return [text.slice(0, end) + missing + text.slice(end), end + missing.length];
}

/** To the rich editor: the spaces before `at` that it left out as it read `text`. `before`: as above, with the caret there. */
export const endSpacesLeftOut = (text, at, before) => (hasText(before) ? spacesOf(text.slice(0, at)).slice(spacesOf(before).length) : '');
