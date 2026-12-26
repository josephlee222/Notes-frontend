// How lists look, the same in the editor (editor/editorStyles.js) and where notes are read (components/Markdown.jsx).
//
// A box takes the place of the bullet, or stands after the number. So the text of both kinds of item starts at the same
// place in a list that has both.

const SIZE = 24;
const GAP = 4;
const OPEN = 'M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z';
const TICKED = 'M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z';
const icon = (path, color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${color}'><path d='${path}'/></svg>`)}")`;

/** The checkbox itself, drawn like those of the checklist view. */
export const boxLook = (t) => ({
  appearance: 'none',
  fontSize: 'inherit',
  width: SIZE,
  height: SIZE,
  m: 0,
  borderRadius: '6px',
  background: `${icon(OPEN, t.palette.text.secondary)} center / ${SIZE}px`,
  printColorAdjust: 'exact',
  '&:checked': { backgroundImage: icon(TICKED, t.palette.primary.main) },
});

/** Where it goes in its item, which is position: relative: next to the first line. */
export const boxPlace = { position: 'absolute', left: -(SIZE + GAP), top: `calc(0.825em - ${SIZE / 2}px)` };
/** In a numbered list: after the number, with the text moved on. */
export const boxAfterNumber = { left: 0 };
export const textAfterNumber = { pl: `${SIZE + GAP}px` };

export const listLook = {
  '& ul, & ol': { pl: '1.6em', my: '0.4em' },
  '& li ul, & li ol': { my: 0 },
};
/** The text of a ticked item. (What is done is never late: its own date loses the colour that DueChip gives it.) */
export const tickedLook = { color: 'text.secondary', textDecoration: 'line-through', '& > .due, & > .react-renderer .due': { color: 'inherit !important', borderColor: 'divider !important' } };
