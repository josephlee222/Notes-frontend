// How the text of notes is set, with what was chosen in Settings > Appearance: paint.js puts that on the page, and nothing where
// it is as it always was.

/** The font of notes. (Typography and sx's `typography` bring a font with them: this one goes after that.) */
export const NOTE_FONT = 'var(--note-font, inherit)';
/** A height of lines, with the line spacing. */
export const leading = (height) => `calc(${height} * var(--note-leading, 1))`;
/** Where someone writes, and what lies over and under that: as large as all text, but on an iPhone never so small that it
 *  zooms in on the field (look.js). */
export const WRITING_SIZE = 'max(var(--field-min, 0px), 1rem)';
/** The title of a public page: with larger text, no larger than a phone has room for a long word. */
export const PAGE_TITLE = 'min(2.125rem, max(34px, 11vw))';
/** For text that is cut off at its edge with lines lower than 1.4: room for the tail of a "g", which is longer in Patrick Hand
 *  (and in Safari, which knows less about the other fonts) than such a line has below it. It moves nothing. */
export const TAILS = { pb: '4px', mb: '-4px' };
/** The same where only the first lines of a text are shown (line-clamp): just what the chosen font needs, and nothing with Roboto.
 *  In more room, Chrome and Safari show the tops of the next line's letters. */
export const CLAMPED_TAILS = { pb: 'var(--tails, 0px)', mb: 'calc(-1 * var(--tails, 0px))' };
