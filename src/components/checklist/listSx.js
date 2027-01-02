import { alpha } from '@mui/material/styles';
import { DUR, EASE, transition } from '../../motion';
import { flashSx } from '../flashSx';
import { struck } from '../../markdown/listLook';
import { leading, NOTE_FONT, WRITING_SIZE } from '../../noteText';

// With a mouse there is room for less: the handle shows in the margin and the cross at the end, for the row it is on.
const MOUSE = '@media (hover: hover) and (pointer: fine)';
// A row of one line: 44 px, or more with larger text or wider lines. What stands beside the text has this height too, and is
// with that in the middle of its first line.
const LINE = leading('1.5em');
const ROW = `calc(20px + ${LINE})`;
/** The height of the text's lines. What shows where others are in it needs the same (Row.jsx). */
export const TEXT_LINE = leading(1.5);
const { '@keyframes line-flash': flashFrames, ...flash } = flashSx;

// The ring around what the keyboard is on (see focusVisible in look.js), in the round shape that a press shows too.
const ring = { opacity: 1, backgroundColor: 'transparent', outline: '2px solid var(--focus)', outlineOffset: '-2px' };

/**
 * How a checklist looks. In one place for the whole list, with class names in the rows: styling each row's parts by
 * themselves took most of the time of opening a long list.
 * The list is as wide as the page with its margins (20 px a side), which hold the handles.
 */
export const listSx = (t) => ({
  '&&': { mx: '-20px' }, // (twice, to win over the Stack it stands in)
  containerType: 'inline-size', // a date stands beside the text where there is room
  '--indent': '24px',
  '& .cl-list': { position: 'relative', fontSize: WRITING_SIZE, fontFamily: NOTE_FONT },
  '& .cl-row': {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    minHeight: ROW,
    scrollMargin: '72px', // clear of the bars above and below on phones
    marginLeft: 'calc(var(--level, 0) * var(--indent))',
    // Rows far off the screen cost nothing until they come near. Not in Safari (the one that knows hanging-punctuation):
    // there a row that goes back to `auto`, as when someone else's caret leaves it, sends the caret of the row being typed
    // in to its start, and once in a while a row stays blank.
    '@supports not (hanging-punctuation: first)': { contentVisibility: 'auto', containIntrinsicSize: `auto ${ROW}` },
    [MOUSE]: { pl: '11px', pr: '10px' },
  },
  // (Someone's name stands above their caret, outside the row.)
  '& .cl-shared, & [data-lifted]': { contentVisibility: 'visible' },
  '& .cl-flash': flash,
  '@keyframes line-flash': flashFrames,

  '& button': { font: 'inherit', color: 'inherit', background: 'none', border: 0, margin: 0, padding: 0, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' },
  '& .cl-box svg, & .cl-button svg': { display: 'block', width: '1.5em', height: '1.5em', fill: 'currentColor' },
  '& .cl-button': {
    position: 'relative',
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: ROW,
    color: t.palette.text.secondary,
    userSelect: 'none',
    '&::before': { content: '""', position: 'absolute', width: 36, height: 36, borderRadius: '50%', backgroundColor: 'currentColor', opacity: 0, transition: transition('opacity', DUR.short3, EASE.linear) },
    '&:active::before': { opacity: 0.12 },
    '&:focus-visible': { outline: 'none', '&::before': ring },
    '& svg': { width: 20, height: 20 },
    [MOUSE]: {
      opacity: 0,
      transition: transition('opacity', DUR.short3, EASE.linear),
      '&:hover::before': { opacity: 0.08 },
      '&:focus-visible': { opacity: 1 },
    },
  },
  [MOUSE]: { '& .cl-row:hover > .cl-button, & .cl-row:focus-within > .cl-button, & [data-lifted] > .cl-button': { opacity: 1 } },
  '& .cl-grip': {
    touchAction: 'none',
    WebkitTouchCallout: 'none',
    cursor: 'grab',
    '& svg': { opacity: 0.7 },
    [MOUSE]: { position: 'absolute', left: 0, zIndex: 1, width: 20, '&::before': { width: 20, height: 28, borderRadius: '6px' } },
  },

  '& .cl-box': {
    flex: 'none',
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 'calc(18px + 1.5em)',
    height: ROW,
    color: t.palette.text.secondary,
    '& > *': { gridArea: '1 / 1' },
    '& input': { width: '100%', height: '100%', margin: 0, opacity: 0, zIndex: 1, cursor: 'pointer', '&:disabled': { cursor: 'default' } },
    '&::before': { content: '""', gridArea: '1 / 1', width: 38, height: 38, borderRadius: '50%', backgroundColor: 'currentColor', opacity: 0, transition: transition('opacity', DUR.short3, EASE.linear) },
    '&:hover::before': { [MOUSE]: { opacity: 0.05 } },
    '&:active::before': { opacity: 0.12 },
    '&:has(:focus-visible)::before': ring,
    '&:has(:disabled)': { color: t.palette.text.disabled, '&::before': { opacity: 0 } },
    // The tick grows in as the box fills.
    '& svg:last-of-type': { color: t.palette.primary.main, opacity: 0, transform: 'scale(0.6)', transition: `${transition('opacity', DUR.short2, EASE.linear)}, ${transition('transform', DUR.short4, EASE.emphasizedDecelerate)}` },
    '& input:checked ~ svg:last-of-type': { opacity: 1, transform: 'none' },
    '& input:disabled ~ svg:last-of-type': { color: 'inherit' },
  },

  '& .cl-main': { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', cursor: 'text' },
  '& .cl-words': { flex: 1, minWidth: 0, position: 'relative' },
  // The same whether it is being typed in or not, so that nothing moves when one becomes the other.
  '& .cl-text': {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: ROW,
    margin: 0,
    padding: '10px 0',
    border: 0,
    outline: 0,
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    lineHeight: TEXT_LINE,
    letterSpacing: 'inherit',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    scrollMargin: '72px',
    '&::placeholder': { color: t.palette.text.secondary, opacity: 0.7 },
    '&[data-empty]:empty::before': { content: 'attr(data-empty)', color: t.palette.text.secondary, opacity: 0.7 },
    '& a': { color: t.palette.mode === 'dark' ? t.palette.primary.light : t.palette.primary.dark, cursor: 'pointer' },
    '& code': { lineHeight: 1 }, // (or it makes its line higher)
  },
  // (On the field itself: Firefox doesn't pass the line on to it.)
  '& .cl-done .cl-text': { ...struck, color: t.palette.text.secondary },

  '& .cl-due': {
    flex: 'none',
    alignSelf: 'flex-start',
    height: 40,
    marginTop: '-15px',
    '&:disabled': { cursor: 'inherit' },
    '&:focus-visible': { outlineOffset: '-6px', borderRadius: '12px' },
    '& > span': { mx: 0, backgroundColor: 'transparent' },
  },
  '@container (min-width: 520px)': {
    '& .cl-main': { flexDirection: 'row', gap: '8px' },
    '& .cl-due': { marginTop: `calc(${LINE} / 2 - 10px)` },
  },

  '& .cl-reading .cl-row': { pl: '11px', pr: '20px' },
  '& .cl-reading .cl-main': { cursor: 'auto' },

  '& .cl-add': { minHeight: 44, borderRadius: '22px', color: t.palette.text.secondary, fontWeight: 500, ml: '40px', pl: '9px', '& svg': { fontSize: `calc(1.5 * ${WRITING_SIZE})` }, '& .MuiButton-startIcon': { ml: 0, mr: '9px' }, [MOUSE]: { ml: '11px' } },
  '& .cl-fold': { display: 'flex', alignItems: 'center', gap: '9px', minHeight: 48, ml: '11px', pl: '9px', pr: '16px', borderRadius: '24px', color: t.palette.text.secondary, ...t.typography.body2, fontWeight: 500 },
  '& .cl-said': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },

  // While a row is dragged (see useRowDrag).
  '& [data-flip-off]': { userSelect: 'none', cursor: 'grabbing', '& *': { cursor: 'inherit !important' } },
  '& [data-flip-off] .cl-row': { transition: transition('transform', DUR.short4, EASE.standard), '@media (prefers-reduced-motion: reduce)': { transition: 'none' } },
  '& .cl-row[data-lifted]': { zIndex: 3, transition: 'none', backgroundColor: 'var(--paper)', borderRadius: '12px', boxShadow: t.shadows[4] },
  '& .cl-slot': {
    display: 'none',
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: '12px',
    backgroundColor: alpha(t.palette.primary.main, 0.14),
    transition: transition(['top', 'margin-left'], DUR.short3, EASE.standard),
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  },
  '& [data-flip-off] .cl-slot': { display: 'block' },
});
