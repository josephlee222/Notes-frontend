// How the editor looks: in the colours of the app, light and dark.
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags as is } from '@lezer/highlight';
import { alpha } from '@mui/material/styles';
import { runsSoft, runsText } from '../ui/runs.js';

const COLORS = {
  dark: { word: '#c99bf0', text: '#b9dc93', call: '#8ab4f8', number: '#f6996f', comment: '#929292', name: '#ececec', sign: '#b8b8b8', wrong: '#ff7961', careful: '#ffb74d', line: '#8c8c8c' },
  light: { word: '#7a2fb5', text: '#2b6b1b', call: '#1a56c4', number: '#ad400b', comment: '#66696c', name: '#1f1f1f', sign: '#55585b', wrong: '#c62828', careful: '#b26a00', line: '#6e7174' },
};
const STYLES = Object.fromEntries(
  Object.entries(COLORS).map(([mode, c]) => [
    mode,
    HighlightStyle.define(
      [
        { tag: [is.keyword, is.operatorKeyword, is.modifier, is.bool, is.null, is.self, is.atom], color: c.word },
        { tag: [is.string, is.special(is.string), is.regexp, is.character, is.attributeValue], color: c.text },
        { tag: [is.number, is.unit, is.color], color: c.number },
        { tag: [is.function(is.variableName), is.function(is.propertyName), is.function(is.definition(is.variableName))], color: c.call },
        { tag: [is.comment, is.meta], color: c.comment },
        { tag: [is.variableName, is.propertyName, is.definition(is.variableName), is.className], color: c.name },
        { tag: [is.tagName, is.labelName], color: c.call },
        { tag: [is.operator, is.punctuation, is.bracket, is.separator, is.derefOperator], color: c.sign },
      ],
      { themeType: mode },
    ),
  ]),
);
/** For code in other places than the editor (beside the list, in what is explained): the classes of its colours. */
export const styleOf = (mode) => STYLES[mode];

const wave = (color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="6" height="3"><path d="m0 2.5 l2 -1.5 l1 0 l2 1.5 l1 0" stroke="${color}" fill="none" stroke-width=".9"/></svg>`)}")`;

/** The extensions of the look. theme: the one of MUI; touch: fingers, so bigger (and 16px, or an iPhone goes near on each press). */
export function lookFor(theme, { touch = false } = {}) {
  const { palette, zIndex } = theme;
  const c = COLORS[palette.mode];
  const dark = palette.mode === 'dark';
  const raised = dark ? '#303030' : '#ffffff';
  const chosen = { backgroundColor: palette.primaryContainer.main, color: palette.primaryContainer.contrastText };
  const shadow = dark ? '0 8px 28px rgba(0, 0, 0, 0.5)' : '0 6px 24px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.05)';
  const mono = { fontFamily: 'var(--mono)' };
  const look = EditorView.theme(
    {
      // (Letters in rem: who has them bigger in the browser has them bigger here, too.)
      '&': { height: '100%', backgroundColor: 'transparent', color: c.name, fontSize: touch ? '1rem' : '0.875rem' },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': { ...mono, lineHeight: touch ? '1.625rem' : '1.375rem', fontVariantLigatures: 'none', overscrollBehavior: 'contain' },
      '.cm-content': { padding: '12px 0 40vh', caretColor: palette.primary.main },
      '.cm-line': { padding: '0 16px 0 6px' },
      '&.cm-focused .cm-cursor': { borderLeft: `2px solid ${palette.primary.main}`, marginLeft: '-1px' },
      '.cm-cursor': { borderLeftColor: palette.primary.main },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: alpha(palette.accent.main, dark ? 0.28 : 0.38) },
      '&:not(.cm-focused) > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': { backgroundColor: palette.action.selected },
      '::selection': { backgroundColor: alpha(palette.accent.main, dark ? 0.28 : 0.38) },
      '.cm-gutters': { backgroundColor: 'transparent', color: c.line, border: 'none' },
      '.cm-gutters.cm-gutters-before': { border: 'none' },
      '.cm-lineNumbers .cm-gutterElement': { padding: '0 4px 0 16px', minWidth: touch ? '36px' : '44px', ...(touch && { fontSize: '0.8125rem', padding: '0 4px 0 8px' }) },
      '.cm-activeLineGutter': { backgroundColor: 'transparent', color: palette.text.primary },
      '&.cm-focused .cm-activeLine': { backgroundColor: alpha(dark ? '#fff' : '#000', 0.045) },
      '.cm-activeLine': { backgroundColor: 'transparent' },
      '.cm-foldGutter .cm-gutterElement': { width: '16px', padding: 0, display: 'grid', placeItems: 'center', cursor: 'pointer' },
      '.cm-foldGutter .cm-fold': { display: 'grid', opacity: 0, transition: 'opacity 150ms' },
      '.cm-gutters:hover .cm-fold, .cm-fold.cm-closed': { opacity: 1 },
      '.cm-foldPlaceholder': { backgroundColor: palette.action.hover, border: 'none', color: palette.text.secondary, borderRadius: '6px', padding: '0 8px', margin: '0 4px' },
      '&.cm-focused .cm-matchingBracket': { backgroundColor: alpha(palette.accent.main, 0.25), outline: 'none', borderRadius: '3px' },
      '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', color: c.wrong },
      '.cm-selectionMatch': { backgroundColor: alpha(palette.accent.main, 0.16), borderRadius: '3px' },
      '.cm-searchMatch': { backgroundColor: alpha(palette.accent.main, 0.3), borderRadius: '3px' },
      '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: palette.accent.main, '& *': { color: palette.accent.contrastText } },
      '.cm-placeholder': { color: c.comment, verticalAlign: 'top', whiteSpace: 'pre-wrap', pointerEvents: 'none' },
      '.cm-snippetField': { backgroundColor: alpha(palette.accent.main, 0.14), borderRadius: '3px' },
      '.cm-flash': { animation: 'cm-flash 1600ms ease-out' },
      // (One of each name, so that it goes before the line with the cursor.)
      '&.cm-editor .cm-line.cm-runs': { backgroundColor: runsSoft(palette) },
      '@media (forced-colors: active)': { '.cm-runs': { outline: '1px solid Highlight' } },
      '.cm-ran': { marginLeft: '1.5ch', padding: '0 1ch', borderRadius: '1em', color: runsText(palette), backgroundColor: runsSoft(palette), fontWeight: 600, whiteSpace: 'pre', userSelect: 'none' },
      '@keyframes cm-flash': { from: { backgroundColor: alpha(palette.accent.main, 0.5) }, to: { backgroundColor: 'transparent' } },
      '.cm-panels': { backgroundColor: 'transparent', color: 'inherit', border: 'none', zIndex: 3 },
      '.cm-panels-top': { borderBottom: `1px solid ${palette.divider}` },

      // What is wrong
      '.cm-lintRange': { backgroundPosition: 'left bottom', backgroundRepeat: 'repeat-x', paddingBottom: '2px' },
      '.cm-lintRange-error': { backgroundImage: wave(c.wrong) },
      '.cm-lintRange-warning': { backgroundImage: wave(c.careful) },
      '.cm-lintRange-active': { backgroundColor: alpha(c.careful, 0.18) },
      '.cm-lintPoint:after': { borderBottomColor: c.wrong },

      // What opens over it
      '.cm-tooltip': { zIndex: zIndex.tooltip, backgroundColor: raised, color: palette.text.primary, border: 'none', borderRadius: '14px', boxShadow: shadow, fontFamily: theme.typography.fontFamily, overflow: 'hidden' },
      '.cm-tooltip.cm-tooltip-hover': { maxWidth: 'min(440px, calc(100vw - 24px))' },
      '.cm-tooltip-section:not(:first-child)': { borderTop: `1px solid ${palette.divider}` },
      '.cm-tooltip.cm-tooltip-autocomplete': {
        overflow: 'visible',
        '& > ul': { ...mono, maxHeight: touch ? '228px' : '318px', minWidth: 'min(300px, calc(100vw - 24px))', maxWidth: 'min(480px, calc(100vw - 16px))', padding: '6px', overscrollBehavior: 'contain', scrollPaddingBlock: '6px' },
        '& > ul > li': { display: 'flex', alignItems: 'center', gap: '20px', minHeight: touch ? '42px' : '34px', padding: '4px 12px', borderRadius: '10px', fontSize: '0.875rem', lineHeight: '1.25rem' },
        '& > ul > li[aria-selected]': chosen,
        '& > ul > li[aria-selected] .cm-completionDetail': { color: 'inherit', opacity: 0.85 },
      },
      '.cm-completionLabel': { flex: 'none', maxWidth: '70%', overflow: 'hidden', textOverflow: 'ellipsis' },
      '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: 700 },
      '.cm-completionDetail': { flex: 1, minWidth: 0, margin: 0, textAlign: 'right', fontStyle: 'normal', fontFamily: theme.typography.fontFamily, fontSize: '0.8125rem', color: palette.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      '.cm-tooltip.cm-completionInfo': { padding: 0, width: '340px', maxWidth: '340px', margin: '0 8px', whiteSpace: 'normal', overflow: 'hidden' },

      '.cm-diagnostic': { border: 'none', padding: '10px 14px', fontSize: '0.875rem', lineHeight: '1.25rem', maxWidth: '440px' },
      '.cm-diagnosticText': { display: 'block' },
      '.cm-diagnostic-error .cm-diagnosticText::before, .cm-diagnostic-warning .cm-diagnosticText::before': { content: '""', display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', marginRight: '8px', verticalAlign: '1px' },
      '.cm-diagnostic-error .cm-diagnosticText::before': { backgroundColor: c.wrong },
      '.cm-diagnostic-warning .cm-diagnosticText::before': { backgroundColor: c.careful },
      '.cm-diagnosticAction': { font: 'inherit', fontWeight: 600, fontSize: '0.8125rem', lineHeight: '1.25rem', padding: '5px 12px', margin: '8px 8px 0 0', borderRadius: '10px', cursor: 'pointer', ...chosen, '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '2px' } },

      '.cm-about': { maxWidth: 'min(440px, calc(100vw - 16px))', display: 'flex', flexDirection: 'column', maxHeight: 'min(360px, 46vh)', fontSize: '0.875rem', lineHeight: '1.25rem', '& p': { margin: '4px 0 0', color: palette.text.secondary }, '& code': { ...mono, fontSize: '0.92em', color: palette.text.primary } },
      '.cm-about-body': { padding: '12px 14px', overflowY: 'auto', overscrollBehavior: 'contain', flex: 1, minHeight: 0 },
      '.cm-about-foot': { flex: 'none', padding: '4px 6px', borderTop: `1px solid ${palette.divider}` },
      '.cm-about-head': { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px' },
      '.cm-about-name': { ...mono, fontWeight: 600, fontSize: '0.875rem', overflowWrap: 'anywhere' },
      '.cm-about-tag': { fontSize: '0.75rem', lineHeight: '1.125rem', fontWeight: 500, padding: '1px 8px', borderRadius: '8px', ...chosen },
      '.cm-about dl': { margin: '10px 0 0', display: 'grid', gap: '6px', '& dt': { ...mono, fontSize: '0.8125rem' }, '& dt span': { fontFamily: theme.typography.fontFamily, color: palette.text.secondary, marginLeft: '8px' }, '& dd': { margin: 0, color: palette.text.secondary, fontSize: '0.8125rem', lineHeight: '1.125rem' } },
      '.cm-about-of': { color: palette.text.secondary, fontSize: '0.8125rem' },
      '.cm-about-in': { paddingLeft: '10px', borderLeft: `2px solid ${palette.divider}`, '& + &': { marginTop: '-6px', paddingTop: '6px' } },
      '.cm-about pre': { ...mono, fontSize: '0.78125rem', lineHeight: '1.1875rem', margin: '10px 0 0', padding: '8px 12px', borderRadius: '10px', backgroundColor: alpha(dark ? '#000' : '#000', dark ? 0.22 : 0.045), overflowX: 'auto', whiteSpace: 'pre' },
      '.cm-about button': { font: 'inherit', fontWeight: 600, fontSize: '0.8125rem', color: palette.primary.main, background: 'none', border: 'none', borderRadius: '8px', padding: '7px 8px', margin: 0, cursor: 'pointer', '&:hover': { backgroundColor: palette.action.hover }, '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '-2px' } },
      '.cm-about button.cm-link': { font: 'inherit', fontWeight: 'inherit', fontSize: 'inherit', padding: 0, margin: 0, textDecoration: 'underline' },
    },
    { dark },
  );
  return [look, syntaxHighlighting(STYLES[palette.mode])];
}
