// How the words look. One sheet for all of them, on what is around: there may be a thousand fields, and a style of its own for each would cost more than the field.
const PAD = '10px';

// (As maker.css has it for what one writes in: both need the same letters, or the last line is cut.)
const TOUCHED = { '@media (pointer: coarse)': { fontSize: 'max(16px, 1rem)' } };
/** A field that grows with what is in it: the same text stands behind it, unseen, and gives the height. So nothing has to be measured. */
const GROWS = {
  '& .grow': { display: 'grid', minWidth: 0, fontSize: '0.875rem', lineHeight: 1.5, ...TOUCHED },
  '& .grow::after, & .grow > textarea': { gridArea: '1 / 1', font: 'inherit', letterSpacing: 'inherit', padding: `7px ${PAD}`, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'normal', textWrap: 'wrap', minWidth: 0, width: '100%', boxSizing: 'border-box' },
  '& .grow::after': { content: 'attr(data-words) " "', visibility: 'hidden', pointerEvents: 'none' },
  '& .grow > textarea': { resize: 'none', border: 0, margin: 0, outline: 'none', background: 'none', color: 'inherit', overflow: 'hidden', borderRadius: 'inherit', display: 'block' },
  '& .grow > textarea::placeholder': { color: 'inherit', opacity: 1 },
};

const CELL = {
  ...GROWS,
  '& .cell': { position: 'relative', minWidth: 0, borderRadius: '10px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', boxShadow: 'inset 0 0 0 1px transparent', transition: 'background-color 150ms, box-shadow 150ms' },
  '@media (hover: hover)': {
    '& .cell:hover': { boxShadow: (theme) => `inset 0 0 0 1px ${theme.palette.divider}` },
    '& .cell.missing:hover': { boxShadow: (theme) => `inset 0 0 0 1px ${theme.palette.primary.main}` },
  },
  '& .cell.known': { color: 'text.secondary' },
  '& .cell.missing': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
  '& .cell.missing .pencil': { position: 'absolute', left: PAD, top: 9, fontSize: 18, pointerEvents: 'none' },
  '& .cell.missing:not(.on) textarea, & .cell.missing:not(.on) .grow::after': { paddingLeft: '36px' },
  '& .cell.wrong, & .cell.wrong:hover': { boxShadow: (theme) => `inset 0 0 0 1px ${theme.palette.error.main}` },
  '& .cell.on, & .cell.on:hover': { bgcolor: 'background.paper', color: 'text.primary', boxShadow: (theme) => `inset 0 0 0 2px ${theme.palette.primary.main}`, zIndex: 3 },
  '& .cell.on textarea::placeholder': { color: 'text.secondary' },
  '& .cell .mark': { fontSize: 16, m: '10px 8px 0 -4px', color: 'text.secondary' },
  '& .off': { gridColumn: '1 / -1', minWidth: 0, display: 'flex', alignItems: 'center', gap: '2px', flexWrap: 'wrap', p: `0 2px 3px ${PAD}`, mt: '-3px', color: 'error.main', fontSize: '0.75rem', lineHeight: 1.4 },
  // What helps with the field that is worked on lies over what comes after it, so that nothing moves.
  '& .helps': { position: 'absolute', zIndex: 4, top: 'calc(100% + 4px)', left: 0, minWidth: '100%', width: 'max-content', maxWidth: 'max(100%, 320px)', p: '6px', borderRadius: '12px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px', bgcolor: 'background.paper', border: 1, borderColor: 'divider', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)', color: 'text.primary', fontSize: '0.8125rem', animation: 'words-come 150ms ease-out', scrollMarginBottom: '12px' },
  '& .cell:last-child .helps': { left: 'auto', right: 0 },
  '@keyframes words-come': { from: { opacity: 0, transform: 'translateY(-4px)' } },
  '@media (prefers-reduced-motion: reduce)': { '& .helps': { animation: 'none' } },
  '@media (forced-colors: active)': { '& .cell.missing, & .cell.wrong': { outline: '1px solid', outlineOffset: '-1px' }, '& .cell.on': { outline: '2px solid Highlight', outlineOffset: '-2px' } },
};

const WHERE = {
  '& .where': { flex: 'none', maxWidth: '100%', px: 1, py: '3px', borderRadius: '8px', bgcolor: 'action.hover', color: 'text.secondary', fontSize: '0.75rem', lineHeight: 1.5, fontWeight: 500, fontFamily: 'inherit', position: 'relative', transition: 'background-color 150ms, color 150ms' },
  '& .where > span:first-of-type': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  // (Something to press is at least as large as a finger.)
  '& .where::before': { content: '""', position: 'absolute', inset: '-9px -6px' },
  '& .where:hover': { bgcolor: 'action.selected', color: 'text.primary' },
  '& .original': { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', fontSize: '0.875rem', lineHeight: 1.5, fontWeight: 500, minWidth: 0 },
  '& .original i': { fontStyle: 'normal', color: 'text.secondary' },
  '& .one': { display: 'block', fontSize: '0.75rem', fontWeight: 400, color: 'text.secondary' },
};

/** The table. columns: how many languages. */
export const tableStyle = (columns) => ({
  ...CELL,
  ...WHERE,
  '& [role=row]': { display: 'grid', gridTemplateColumns: `minmax(0, 1.35fr) repeat(${columns}, minmax(0, 1fr))`, columnGap: '8px', px: '6px', bgcolor: 'background.paper', borderInline: 1, borderColor: 'divider' },
  '& .head': { position: 'sticky', top: 0, zIndex: 5, bgcolor: 'background.default' },
  '& .head [role=row]': { borderTop: 1, borderBottom: 1, borderColor: 'divider', borderRadius: '16px 16px 0 0' },
  '& .head [role=columnheader]': { p: `12px ${PAD} 11px`, fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  '& .row': { borderBottom: 1, borderColor: 'divider', minHeight: 53, alignItems: 'center', py: '8px', scrollMarginTop: '60px', scrollMarginBottom: '60px' },
  '& .row .cell': { alignSelf: 'center' },
  '& .row.last': { borderRadius: '0 0 16px 16px' },
  '& .from': { display: 'flex', alignItems: 'center', gap: '12px', pl: PAD, pr: '6px', minWidth: 0 },
  '& .from .original': { flex: 1 },
  '& .from .where': { maxWidth: '45%' },
});

/** The cards of a phone. */
export const cardsStyle = {
  ...CELL,
  ...WHERE,
  '& .card': { bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '16px', p: '12px 16px 10px', mb: 1.5, scrollMarginBlock: '72px' },
  '& .from': { display: 'flex', alignItems: 'flex-start', gap: '12px', mb: '4px' },
  '& .from .original': { flex: 1, fontSize: '0.9375rem', fontWeight: 600 },
  '& .from .where': { maxWidth: '45%' },
  // (Its words stand under those of the original until one is on it.)
  '& .cell:not(.missing, .on, .wrong) .grow::after, & .cell:not(.missing, .on, .wrong) textarea': { px: 0 },
  '& .grow': { ...GROWS['& .grow'], fontSize: '0.9375rem', ...TOUCHED },
  '& .cell.missing .grow::after, & .cell.missing textarea': { py: '10px' },
  '& .cell.missing': { ...CELL['& .cell.missing'], mt: '8px' },
  '& .cell.missing .pencil': { ...CELL['& .cell.missing .pencil'], top: 12 },
};
