// What blocks and everything around them look like: the colours of the categories as a theme of Blockly, and the styles of what it draws. The colours of the app come in as
// CSS variables (lookVars), so that this can be told once for light and dark.
import * as Blockly from 'blockly/core';
import { darken, lighten } from '@mui/material/styles';
import { runs, runsPaper, runsText } from '../../ui/runs.js';
import { CATEGORIES } from '../catalogue.js';

/** #rrggbb with so much black in it. */
export function darker(hex, share) {
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}
/** The names of the styles that a block has: that of its category. */
export const styleNow = (dark) => Object.fromEntries(CATEGORIES.map(({ id, color, dark: night }) => [id, dark ? night : color]));

export function themeFor({ dark, font }) {
  const colors = styleNow(dark);
  const blocks = Object.entries({ ...colors, unknown: '#5f6368' }).map(([id, color]) => [id, { colourPrimary: color, colourSecondary: darker(color, 0.24), colourTertiary: darker(color, 0.3), hat: '' }]);
  return Blockly.Theme.defineTheme(`maker-${dark ? 'dark' : 'light'}`, {
    name: `maker-${dark ? 'dark' : 'light'}`,
    base: Blockly.Themes.Zelos,
    blockStyles: Object.fromEntries(blocks),
    categoryStyles: Object.fromEntries(CATEGORIES.map(({ id, color, dot }) => [id, { colour: dark ? dot : color }])),
    componentStyles: { workspaceBackgroundColour: 'var(--b-paper)', toolboxBackgroundColour: 'var(--b-side)', toolboxForegroundColour: 'var(--b-ink)', flyoutBackgroundColour: 'var(--b-drawer)', flyoutForegroundColour: 'var(--b-muted)', flyoutOpacity: 1 },
    fontStyle: { family: font, weight: '600', size: 10.5 },
  });
}

/** The variables, on :root: what people write in stands at the end of the page. */
export function lookVars({ palette, typography, look }) {
  const dark = palette.mode === 'dark';
  const [paper, side] = dark ? [palette.background.default, palette.background.paper] : [palette.background.paper, palette.background.default];
  return {
    '--b-paper': paper,
    '--b-side': side,
    '--b-drawer': dark ? lighten(side, 0.037) : darken(side, 0.04),
    '--b-ink': palette.text.primary,
    '--b-muted': palette.text.secondary,
    '--b-line': palette.divider,
    '--b-dots': dark ? lighten(paper, 0.194) : darken(paper, 0.2235),
    '--b-off': dark ? lighten(paper, 0.1325) : darken(paper, 0.1095), // (switched off)
    '--b-hover': palette.action.hover,
    '--b-on': dark ? 'rgba(255, 255, 255, .1)' : 'rgba(0, 0, 0, .07)',
    '--b-accent': palette.accent?.main || palette.primary.main,
    '--b-soft': palette.primaryContainer.main,
    '--b-on-soft': palette.primaryContainer.contrastText,
    '--b-font': typography.fontFamily,
    '--b-run': runs(palette),
    '--b-ran': runsPaper(palette),
    '--b-on-ran': runsText(palette),
    // (Amber has one of its own: it has to show on blocks that are brown, too.)
    '--b-focus': look?.accent !== 'amber' ? palette.primary.main : dark ? '#ffcf4d' : '#b26a00',
  };
}

const PRESS = 'cursor: pointer;';
/** Everything of Blockly that shows. (.maker is on the frame that the editor is in, so that this goes before its own styles.) */
export const STYLES = `
.maker .injectionDiv { --blockly-active-node-color: var(--b-focus); --blockly-active-tree-color: transparent; --blockly-selection-width: 3px; font-family: var(--b-font); overflow: hidden; }
.maker .injectionDiv, .maker .injectionDiv * { -webkit-tap-highlight-color: transparent; }
.maker .blocklySvg { background: var(--b-paper); outline: none; }
.maker .blocklyMainBackground { stroke: none; }
.maker .blocklyText, .maker .blocklyFlyoutLabelText { font: 600 10.5pt var(--b-font); text-autospace: no-autospace; } /* (Blockly measures without the gaps that Chinese has beside digits: 12月30日 would be too wide for its field.) */
.maker .blocklyText { fill: #fff; cursor: inherit; }
.maker .blocklyText.white, .maker .blocklyText.white tspan { fill: #1d1d1f; }
.maker .blocklyText.mono { font-family: var(--mono); font-weight: 500; }
.maker .blocklyText tspan { dominant-baseline: inherit; }
.maker .blocklyText tspan.data { fill: #a33a0c; }
.maker .blocklyText tspan.hint { fill: #6b6b70; font-weight: 500; }
.maker .pill > rect { stroke: none; transition: filter 150ms; }
.maker .pill.white > rect { fill: #fff; }
.maker .pill, .maker .pill > * { ${PRESS} }
.maker .blocklyFlyout .pill, .maker .blocklyFlyout .pill > * { cursor: inherit; }
.maker .blocklyBlockCanvas .pill:not(.white):hover > rect { filter: brightness(.8); }
.maker .blocklyBlockCanvas .pill.white:hover > rect { stroke: rgba(255, 255, 255, .55); stroke-width: 3; }
.maker .pill .arrow { fill: #fff; }
.maker .sign circle { fill: rgba(255, 255, 255, .2); transition: fill 150ms; }
.maker .sign:hover circle { fill: rgba(255, 255, 255, .38); }
.maker .sign path { stroke: #fff; stroke-width: 2; stroke-linecap: round; }
.maker .sign, .maker .sign > * { ${PRESS} }
.maker .blocklyPath { stroke-width: 1; }
.maker .blocklySelected > .blocklyPath.blocklyPathSelected { fill: none; stroke: var(--b-accent); stroke-width: 3; filter: none; pointer-events: none; }
.blocklyKeyboardNavigation .maker .blocklyActiveFocus:is(.blocklyField, .sign) > :is(rect, circle) { stroke: var(--b-focus); stroke-width: 3; }
.maker .blocklyDragging .blocklyPath { fill-opacity: 1; }
.maker .blocklyDragging { filter: drop-shadow(0 6px 10px rgba(0, 0, 0, .28)); }
.maker .blocklyDraggable, .maker .blocklyBlockCanvas .blocklyDraggable { cursor: grab; }
.maker .blocklyDragging, .maker .blocklyDragging .blocklyDraggable { cursor: grabbing; }
.maker .blocklyDraggingDelete, .maker .blocklyToolboxDelete, .maker .blocklyToolboxDelete * { cursor: no-drop; }
.maker .blocklyToolboxGrab { cursor: grabbing; }
.maker .blocklyDraggingDelete { opacity: .5; }
.maker .blocklyInsertionMarker > .blocklyPath { fill: var(--b-ink); fill-opacity: .22; stroke: none; }
.maker .blocklyReplaceable .blocklyPath { fill-opacity: .55; }
.maker .blocklyHighlightedConnectionPath { fill: none; stroke: none; }
.maker .blocklyHighlightedConnectionPathVisible { stroke: var(--b-accent); stroke-width: 4; }
.maker .blocklyDisabledPattern > .blocklyPath { fill: var(--b-off); fill-opacity: 1; stroke-opacity: 1; }
.maker .blocklyDisabledPattern > .blocklyPath:not(.blocklyPathSelected) { stroke: var(--b-line); }
.maker .blocklyDisabledPattern > .blocklyOutlinePath { fill: var(--b-on); }
.maker .blocklyDisabledPattern .blocklyText:not(.white), .maker .blocklyDisabledPattern .pill .arrow { fill: var(--b-muted); }
.maker .blocklyDisabledPattern .pill > rect, .maker .blocklyDisabledPattern .sign circle { fill: var(--b-on); }
.maker .blocklyDisabledPattern .pill > .blocklyText.white, .maker .blocklyDisabledPattern .pill > .blocklyText tspan { fill: var(--b-muted); }
.maker .blocklyDisabledPattern .sign path { stroke: var(--b-muted); }
.maker .blocklyDisabledPattern .blocklyCommentIcon .blocklyIconShape { fill: var(--b-muted); }
.maker .blocklyBlockCanvas > .loose:not(.blocklyDisabledPattern) { opacity: .62; }
.maker .blocklyBlockCanvas > .loose:is(.blocklySelected, .blocklyDragging, :hover) { opacity: 1; }
.maker .blocklyBlockCanvas > .flash, .maker .blocklyBlockCanvas .flash { animation: maker-flash 1.5s ease-out; }
/* (There and gone at once: to fade it takes a third of its frames from WebKit. Under the line of what is selected it is wider, so that both show.) */
.maker .runs > .blocklyPath:not(.blocklyPathSelected) { stroke: var(--b-run); stroke-width: 6; paint-order: stroke; }
.maker .runs.blocklySelected > .blocklyPath:not(.blocklyPathSelected) { stroke-width: 10; }
.maker .ran { pointer-events: none; }
.maker .ran rect { fill: var(--b-ran); }
.maker .ran text { fill: var(--b-on-ran); font: 600 10pt var(--b-font); text-autospace: no-autospace; }
.maker .blocklyDragging .ran { display: none; }
@media (forced-colors: active) { .maker .runs > .blocklyPath:not(.blocklyPathSelected) { stroke: Highlight; } }
@keyframes maker-flash { 0%, 50% { filter: drop-shadow(0 0 3px var(--b-accent)) drop-shadow(0 0 9px var(--b-accent)); } 100% { filter: none; } }

.maker .blocklyToolbox { background: var(--b-side); color: var(--b-ink); z-index: 20; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: none; outline: none; }
.maker .blocklyToolbox::-webkit-scrollbar { display: none; }
.maker .blocklyToolbox[layout='v'] { width: var(--b-width); padding: 64px 8px 12px; border-right: 1px solid var(--b-line); }
.maker .blocklyToolboxCategoryGroup { flex-wrap: nowrap; }
.maker .blocklyToolboxCategoryContainer { outline: none; margin: 0 !important; }
.maker .blocklyToolboxCategoryContainer[hidden] { display: none; }
.maker .blocklyToolbox .blocklyToolboxCategory { display: flex; align-items: center; height: 42px; line-height: 42px; margin: 0; padding: 0 12px 0 10px; border: 0; border-radius: 12px; transition: background-color 150ms; ${PRESS} }
.maker .blocklyToolbox .blocklyToolboxCategory:not(.blocklyToolboxSelected):hover { background: var(--b-hover); }
.maker .blocklyToolbox .blocklyToolboxCategory.blocklyToolboxSelected { background: var(--b-on); }
.maker .blocklyTreeRowContentContainer { display: flex; align-items: center; gap: 12px; min-width: 0; }
.maker .blocklyToolbox .blocklyToolboxCategoryIcon { display: block !important; visibility: visible; flex: none; width: 14px; height: 14px; border-radius: 50%; background: var(--dot); }
@media (forced-colors: active) { .maker .blocklyToolbox .blocklyToolboxCategoryIcon { forced-color-adjust: none; } }
.maker .blocklyToolbox .blocklyToolboxCategoryLabel { padding: 0; font: 600 0.875rem var(--b-font); color: var(--b-ink); overflow: hidden; text-overflow: ellipsis; cursor: inherit; }
.blocklyKeyboardNavigation .maker .blocklyActiveFocus.blocklyToolboxCategoryContainer > .blocklyToolboxCategory { outline: 2px solid var(--b-focus); outline-offset: -2px; }
.maker .blocklyToolbox[layout='h'] { left: 56px !important; width: calc(100% - 56px) !important; padding: 9px 12px 9px 4px; overflow-x: auto; overflow-y: hidden; background: var(--b-side); border-top: 1px solid var(--b-line); }
.maker .blocklyToolbox[layout='h'] .blocklyToolboxCategoryGroup { gap: 8px; }
.maker .blocklyToolbox[layout='h'] .blocklyToolboxCategory { height: 40px; line-height: 40px; padding: 0 15px; border-radius: 20px; background: var(--color) !important; }
.maker .blocklyToolbox[layout='h'] .blocklyToolboxCategory.blocklyToolboxSelected { box-shadow: inset 0 0 0 2.5px rgba(255, 255, 255, .85); }
.maker .blocklyToolbox[layout='h'] .blocklyTreeRowContentContainer { gap: 0; }
.maker .blocklyToolbox[layout='h'] .blocklyToolboxCategoryLabel { color: #fff; white-space: nowrap; }

.maker .blocklyFlyout { z-index: 10; }
.maker .blocklyFlyoutBackground { fill: var(--b-drawer); fill-opacity: 1; stroke: var(--b-line); stroke-width: 1; }
.maker .blocklyFlyoutLabelText { fill: var(--b-muted); font-size: 9.75pt; }
.maker .title .blocklyFlyoutLabelText { font-size: 10.5pt; }
.maker .blocklyFlyoutButton { ${PRESS} outline: none; }
.maker .blocklyFlyoutButtonShadow { display: none; }
.maker .blocklyFlyoutButton .blocklyFlyoutButtonBackground { fill: var(--b-soft); stroke: none; }
.maker .blocklyFlyoutButton:hover .blocklyFlyoutButtonBackground { filter: brightness(.95); }
.maker .blocklyFlyoutButton .blocklyText { fill: var(--b-on-soft); }
.maker .blocklyScrollbarHandle { fill: var(--b-ink); opacity: 0; transition: opacity 200ms; }
.maker.moves .blocklyScrollbarHandle, .maker .blocklyFlyoutScrollbar .blocklyScrollbarHandle { opacity: .2; }
.maker .blocklyScrollbarBackground:hover + .blocklyScrollbarHandle, .maker .blocklyScrollbarHandle:hover { opacity: .38; }
.maker .blocklyScrollbarBackground { fill: none; stroke: none; }
/* (A finger moves what is under it. The bars are not to be seen, and one at the edge would go the other way.) */
@media (pointer: coarse) { .maker .blocklyScrollbarHandle, .maker .blocklyScrollbarBackground { pointer-events: none; } }

.maker .blocklyIconGroup, .maker .blocklyIconGroup:not(:hover) { opacity: 1; ${PRESS} }
.maker .blocklyIconShape { fill: #ffcf4d; stroke: none; } /* (a warning: yellow with any accent) */
.maker .blocklyIconSymbol { fill: #3a2600; stroke: none; }
.maker .blocklyCommentIcon .blocklyIconShape { fill: rgba(255, 255, 255, .9); }
.maker .blocklyBubble .blocklyDraggable { fill: var(--b-side); stroke: var(--b-line); stroke-width: 1; }

.blocklyWidgetDiv { font-family: var(--b-font); }
.blocklyWidgetDiv .blocklyHtmlInput { box-sizing: border-box; width: 100%; height: 100%; margin: 0; padding: 0 8px; border: 0 !important; outline: none; background: #fff; color: #1d1d1f; text-align: center; font-family: var(--b-font); font-weight: 600; }
.blocklyWidgetDiv { box-shadow: 0 0 0 3px var(--b-accent) !important; z-index: 1200; }
.blocklyWidgetDiv .blocklyHtmlInput.mono { font-family: var(--mono); font-weight: 500; }
.blocklyWidgetDiv .blocklyHtmlInput.blocklyInvalidInput { background: #ffe3e0; color: #8c1d18; }
.blocklyWidgetDiv .blocklyInputWarning { display: none; }
.blocklyWidgetDiv .put { position: absolute; top: calc(100% + 8px); left: 0; display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 0; border-radius: 16px; background: var(--b-soft); color: var(--b-on-soft); font: 600 0.8125rem var(--b-font); white-space: nowrap; box-shadow: 0 2px 8px rgba(0, 0, 0, .2); ${PRESS} }
.maker .blocklyToast { right: auto; left: calc(var(--b-width) + 16px); max-width: min(340px, calc(100% - var(--b-width) - 250px)); padding: 12px 16px; border: 0; border-radius: 12px; background: #323232; color: #fff; font: 500 0.8125rem/1.45 var(--b-font); box-shadow: 0 4px 14px rgba(0, 0, 0, .25); z-index: 40; }
.maker .blocklyToast .blocklyToastCloseButton { filter: invert(1); }
.blocklyTooltipDiv { max-width: 280px; padding: 8px 12px; border: 0; border-radius: 10px; background: #323232; color: #fff; font: 500 0.75rem/1.45 var(--b-font); opacity: 1; box-shadow: 0 4px 14px rgba(0, 0, 0, .25); white-space: pre-line; z-index: 1400; }
@media (prefers-reduced-motion: reduce) { .maker .flash { animation: none !important; outline: 3px solid var(--b-accent); } }
`;
