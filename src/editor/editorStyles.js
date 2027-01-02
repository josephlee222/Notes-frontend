import { alpha } from '@mui/material/styles';
import { boxAfterNumber, boxLook, boxPlace, listLook, textAfterNumber, tickedLook } from '../markdown/listLook';
import { headingLook } from '../markdown/headingLook';
import { wideMathSx } from '../markdown/wideMath';
import { leading, NOTE_FONT, WRITING_SIZE } from '../noteText';
import { focus } from '../theme';

// Looks of the WYSIWYG editor's content, matching the note preview (components/Markdown.jsx).
export const editorSx = (t) => {
  const dark = t.palette.mode === 'dark';
  const accent = dark ? t.palette.primary.light : t.palette.primary.dark;
  const wash = (strength) => alpha(t.palette.accent.main, strength);
  const chip = { borderRadius: '8px', px: '6px', mx: '1px', fontSize: '0.88em', whiteSpace: 'nowrap', cursor: 'pointer' };
  return {
    ...wideMathSx,
    '& .wysiwyg': {
      outline: 'none',
      minHeight: '40vh',
      // A tap below the last line goes to the end of the text, also in a note longer than the screen: the editor reaches
      // into the empty space that the page leaves there.
      '&[contenteditable="true"]': { minHeight: 'calc(40vh + 56px)', pb: '56px', mb: '-56px' },
      fontSize: WRITING_SIZE,
      fontFamily: NOTE_FONT,
      lineHeight: leading(1.65),
      wordBreak: 'break-word',
      lineBreak: 'strict', // as everywhere (look.js); browsers have a rule of their own for what can be edited
      caretColor: t.palette.text.primary,
      WebkitTapHighlightColor: 'transparent',
      '& > :first-child': { mt: 0 },
      '& p': { my: 0, minHeight: leading('1.65em') },
      '& p + p, & p + ul, & ul + p, & p + ol, & ol + p': { mt: '0.6em' },
      '& h1, & h2, & h3, & h4, & h5, & h6': { lineHeight: 1.25, mt: '1em', mb: '0.4em', fontWeight: 600 },
      ...headingLook,
      '& h4, & h5, & h6': { fontSize: '1em' },
      '& a': { color: accent },
      ...listLook,
      '& li > p': { my: 0 },
      '& li[data-checked]': { position: 'relative' },
      '& ul > li[data-checked]': { listStyle: 'none' },
      '& li[data-checked] > label': { ...boxPlace, display: 'flex', userSelect: 'none' },
      // The place to tap goes up to the text, and never over the box of the next line: on touch screens, where it is
      // higher than a line, the lines are further apart.
      '& li[data-checked] > label::before': { content: '""', position: 'absolute', inset: '0 -4px 0 -12px' },
      '& li[data-checked] > label > input': { ...boxLook(t), position: 'relative', cursor: 'pointer' },
      '& li[data-checked] > label > input:focus-visible': { outline: `2px solid ${t.palette.primary.main}` },
      '& li[data-checked="true"] > div > p:first-of-type': tickedLook,
      '& ol > li[data-checked] > label': boxAfterNumber,
      '& ol > li[data-checked] > div': textAfterNumber,
      '@media (pointer: coarse)': {
        '& li[data-checked] > label': { mt: '7px' },
        // (40 px high, or as much as there is from one line to the next where those are close together)
        '& li[data-checked] > label::before': { '--over': `max(-8px, 0.75em - ${leading('0.825em')} - 7px)`, top: 'var(--over)', bottom: 'var(--over)' },
        '& li[data-checked] > div > p:first-of-type, & :is(ul, ol):has(> li[data-checked]) > li > p:first-of-type': { py: '7px' },
      },
      '& blockquote': { m: 0, my: '0.6em', pl: 2, borderLeft: `4px solid ${t.palette.primary.main}`, color: 'text.secondary' },
      '& pre': { p: 1.5, my: '0.6em', borderRadius: '8px', overflowX: 'auto', bgcolor: dark ? 'grey.900' : 'grey.200', whiteSpace: 'pre' },
      '& code': { fontFamily: 'ui-monospace, "Roboto Mono", monospace', fontSize: '0.9em' },
      '& :not(pre) > code': { px: 0.5, borderRadius: '4px', bgcolor: dark ? 'grey.800' : 'grey.200' },
      '& hr': { border: 0, borderTop: `1px solid ${t.palette.divider}`, my: 2 },
      '& hr.ProseMirror-selectednode': { borderTopColor: t.palette.primary.main, boxShadow: `0 0 0 1px ${t.palette.primary.main}` },
      '& table': { borderCollapse: 'collapse', width: '100%', my: '0.6em', tableLayout: 'auto' },
      '& .tableWrapper': { overflowX: 'auto' },
      '& th, & td': { border: `1px solid ${t.palette.divider}`, px: 1, py: 0.5, verticalAlign: 'top', minWidth: '3rem' },
      '& th': { fontWeight: 600, bgcolor: dark ? 'grey.900' : 'grey.100' },
      '& th > p, & td > p': { m: 0 },
      '& .selectedCell': { bgcolor: wash(dark ? 0.16 : 0.22) },
      '& img': { maxWidth: '100%', height: 'auto', borderRadius: '8px', verticalAlign: 'bottom' },
      '& img.ProseMirror-selectednode': { outline: `3px solid ${t.palette.primary.main}` },
      '& .md-wiki': { ...chip, px: 0, mx: 0, color: accent, fontWeight: 500, borderBottom: '1px solid currentColor', borderRadius: 0 },
      '& .md-due': { ...chip, border: `1px solid ${t.palette.divider}`, color: 'text.secondary' },
      '& .md-attachment': { ...chip, display: 'inline-block', px: 1, py: '2px', bgcolor: dark ? 'grey.800' : 'grey.100', color: 'text.primary', textDecoration: 'none' },
      '& .md-math': { fontFamily: 'KaTeX_Main, "Times New Roman", serif', fontStyle: 'italic' },
      '& .md-math-block': { textAlign: 'center', fontFamily: 'KaTeX_Main, "Times New Roman", serif', fontStyle: 'italic', my: '0.6em' },
      '& .md-raw': { fontFamily: 'ui-monospace, "Roboto Mono", monospace', fontSize: '0.85em', color: 'text.secondary', bgcolor: 'transparent', border: `1px dashed ${t.palette.divider}`, borderRadius: '6px', px: 1, whiteSpace: 'pre-wrap' },
      '& pre.md-raw': { p: 1 },
      '& .ProseMirror-selectednode:is(.md-wiki, .md-due, .md-attachment, .md-math, .md-raw, .md-math-block)': { outline: `2px solid ${t.palette.primary.main}`, outlineOffset: '1px' },
      '& .md-wiki.wiki-missing': { borderBottomStyle: 'dashed', opacity: 0.8 },
      // Node views (editor/views): pictures, voice notes, files, maths, code and diagrams.
      '& .pic-node': { display: 'inline-block', position: 'relative', maxWidth: '100%', verticalAlign: 'bottom', borderRadius: '8px', my: 0.5, transition: 'box-shadow var(--dur-short4) var(--ease-standard)' },
      '& .pic-node .pic': { borderRadius: '8px' },
      '& .is-selected.pic-node img, &[aria-readonly="true"] .pic-node img': { cursor: 'zoom-in' },
      // Its buttons show while the picture is pointed at, selected (a tap does that) or reached by keyboard. On a picture too
      // small for both, the first is below the other, out of sight.
      '& .pic-menu': { position: 'absolute', top: 4, right: 4, left: 4, height: 48, overflow: 'hidden', display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap-reverse', alignContent: 'flex-end', gap: 0.5, opacity: 0, pointerEvents: 'none', transition: 'opacity var(--dur-short4) var(--ease-standard)' },
      '& .pic-menu button, & .pic-menu button:hover': { bgcolor: 'rgba(0,0,0,.55)', color: '#fff', '--focus': focus('#fff') },
      '& .pic-node:is(.is-selected, :hover, :focus-within) .pic-menu, & .pic-menu:has([aria-expanded=true])': { opacity: 1, '& button': { pointerEvents: 'auto' } },
      '& .is-selected.pic-node, & .is-selected.voice-note, & .is-selected.attachment-node > .attachment, & .is-selected.math-node, & .is-selected.raw-node > pre, & .is-selected.code-node--diagram': { boxShadow: `0 0 0 2px ${t.palette.primary.main}`, borderRadius: '8px' },
      '& .voice-note': { display: 'flex', flexDirection: 'column', gap: 0.5, my: 0.5, p: 1.5, borderRadius: '12px', bgcolor: dark ? 'grey.800' : 'grey.100', maxWidth: 520 },
      '& .voice-note audio': { width: '100%' },
      '& .voice-top': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', m: '-8px -8px -4px 0' },
      '& .voice-label': { fontSize: '0.85em', color: t.palette.text.secondary, minWidth: 0, overflowWrap: 'anywhere' },
      '& .attachment-node': { display: 'block' },
      '& .attachment-node > .attachment': { my: 0.5 },
      // A card that fills its line doesn't need the empty line ProseMirror keeps after an inline node.
      // Voice notes and file cards fill their line: their paragraph is just the card, without the empty
      // lines ProseMirror's caret helpers would add around it.
      // (ProseMirror's own style for the separator is !important.)
      '& p.card-line > img.ProseMirror-separator, & p.card-line > br.ProseMirror-trailingBreak': { display: 'none !important' },
      '& p.card-line > .react-renderer': { display: 'block' },
      '& .due-node': { display: 'inline-block' },
      '& .math-node': { cursor: 'pointer', borderRadius: '4px', transition: 'box-shadow var(--dur-short4) var(--ease-standard), background-color var(--dur-short4) var(--ease-standard)' },
      '& .voice-note, & .attachment-node > .attachment, & .raw-node > pre, & .code-node--diagram, & .code-node--module > .module-block': { transition: 'box-shadow var(--dur-short4) var(--ease-standard)' },
      '& .math-node--block': { display: 'block', my: '0.6em', overflowX: 'auto', overflowY: 'hidden', py: 0.5 },
      '& .math-node:hover': { bgcolor: dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.04)' },
      // A module that is off (src/modules/content.js): formulas show as typed, files and recordings as plain links.
      '& .math-source': { fontFamily: 'inherit', fontStyle: 'normal', whiteSpace: 'pre-wrap' },
      '& .math-source--block': { display: 'block', fontFamily: 'ui-monospace, "Roboto Mono", monospace', fontSize: '0.9em' },
      '& .plain-file-node': { borderRadius: '4px', transition: 'box-shadow var(--dur-short4) var(--ease-standard)' },
      '& .plain-file-node a': { color: accent },
      '& .is-selected.plain-file-node': { boxShadow: `0 0 0 2px ${t.palette.primary.main}` },
      '& .code-node': { position: 'relative' },
      '& .code-lang': { position: 'absolute', top: 4, right: 8, fontSize: '0.75rem', color: 'text.secondary', userSelect: 'none', zIndex: 1 },
      '& .code-node--diagram': { my: '0.6em', pt: 3.5, borderRadius: '8px', border: `1px solid ${t.palette.divider}` },
      '& .code-node--diagram pre': { m: 0, borderRadius: '0 0 8px 8px' },
      '& .is-selected.code-node--module > .module-block': { boxShadow: `0 0 0 2px ${t.palette.primary.main}` },
      '&[contenteditable="true"] .md-raw': { cursor: 'pointer' },
      // Live editing: other people's carets and selections.
      '& .live-caret': { position: 'relative', borderLeft: '2px solid', ml: '-1px', mr: '-1px', pointerEvents: 'none' },
      '& .live-name': {
        position: 'absolute', bottom: '100%', left: -2, px: '5px', borderRadius: '4px 4px 4px 0', fontSize: 11, lineHeight: '16px', fontWeight: 600,
        fontStyle: 'normal', whiteSpace: 'nowrap', color: '#fff', userSelect: 'none', animation: 'live-name-fade 5.2s ease forwards',
      },
      '& .live-caret--sel .live-name': { animation: 'live-name-sel 4s ease forwards' },
      '@keyframes live-name-fade': { '0%, 22%': { opacity: 0 }, '28%, 80%': { opacity: 1 }, '100%': { opacity: 0 } },
      '@keyframes live-name-sel': { '0%, 75%': { opacity: 1 }, '100%': { opacity: 0 } },
      // A note opened at a line (from Tasks or an AI app) washes that line in the accent colour for a moment.
      '& .line-flash': { borderRadius: '4px', animation: 'line-flash 2.6s ease forwards' },
      '@keyframes line-flash': { '0%, 55%': { backgroundColor: wash(0.38) }, '100%': { backgroundColor: wash(0) } },
      '@media (prefers-reduced-motion: reduce)': { '& .live-name': { animation: 'none' }, '& .line-flash': { animation: 'none', backgroundColor: wash(0.3) } },
      '& ::selection': { bgcolor: wash(0.35) },
      '& p.is-editor-empty:first-of-type::before': { content: 'attr(data-placeholder)', color: 'text.disabled', float: 'left', height: 0, pointerEvents: 'none' },
      '& .ProseMirror-gapcursor': { position: 'relative' },
      '& .ProseMirror-gapcursor::after': { content: '""', display: 'block', position: 'absolute', top: -2, width: 20, borderTop: `1px solid ${t.palette.text.primary}`, animation: 'ProseMirror-cursor-blink 1.1s steps(2, start) infinite' },
      '@keyframes ProseMirror-cursor-blink': { to: { visibility: 'hidden' } },
    },
    // ProseMirror's own required styles.
    '& .ProseMirror': { position: 'relative', whiteSpace: 'pre-wrap', wordWrap: 'break-word', fontVariantLigatures: 'none', fontFeatureSettings: '"liga" 0' },
    '& .ProseMirror [draggable][contenteditable=false]': { userSelect: 'text' },
    '& .ProseMirror-hideselection *::selection': { background: 'transparent' },
    '& .ProseMirror-hideselection': { caretColor: 'transparent' },
  };
};
