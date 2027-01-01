// How a made module looks on the canvas: the styles it will have, in a shadow root so that they and the maker's own stay apart, and the app's colours, light or dark.
import { theme } from 'notes-sdk';
import kit from '../../../kit/kit.css?inline';
import made from '../made/made.css?inline';
import more from '../made/more.css?inline';
import { lookOf } from '../../../../src/look.js';

// What is the page for the module is a <div> here.
const inside = (css) => css.replace(/:root/g, ':host').replace(/(^|[\s,}])(body)(?=[\s,{[])/g, '$1.$2').replace(/(^|[\s,}])(main)(?=[\s,{])/g, '$1.$2').replace(/(^|[\s,}])html(?=[\s,{])/g, '$1.html');

/** What only the canvas shows: what is empty has to be found, what isn't always there is paler, and nothing in it can be pressed. */
const PLANNED = `
  :host { display: block; }
  .body { display: flow-root; cursor: default; user-select: none; -webkit-user-select: none; }
  .body *, .body ::before, .body ::after { cursor: inherit; }
  [data-empty] { min-height: 64px; display: grid; place-content: center; border-radius: 12px; outline: 1.5px dashed var(--notes-divider); outline-offset: -1.5px; }
  [data-empty]::before { content: var(--empty); padding: 8px 12px; color: var(--notes-text-muted); font-size: 0.8125rem; text-align: center; }
  .card[data-empty] { min-height: 88px; }
  .row > [data-empty] { min-width: 96px; }
  .area[data-empty]::before { content: var(--area); }
  .screen[data-empty] { outline: 0; }
  .screen[data-empty]::before { content: none; }
  .heading:empty, .text:empty { min-height: 1.5em; min-width: 48px; border-radius: 6px; background: var(--fill); }
  .divider { overflow: visible; position: relative; }
  [data-away] { opacity: 0.45; }
  [data-copy] { opacity: 0.4; }
  [data-copy]:has([data-empty]) { display: none; }
  .found { cursor: inherit; }
`;
let text = '';
export const styles = () => (text ||= `${inside(kit)}\n${inside(made)}\n${inside(more)}\n${PLANNED}`);

const kebab = (key) => `--notes-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
/** The colours and the rest as CSS variables for a style={…}, as applyTheme() of the SDK sets them for a module. mode: 'light' or 'dark'. */
export function varsOf(mode) {
  const told = theme() || {};
  const { palette: p, typography, shape } = lookOf({ mode });
  const own = {
    ...{ primary: p.primary.main, onPrimary: p.primary.contrastText, accent: p.accent.main, onAccent: p.accent.contrastText, primaryContainer: p.primaryContainer.main, onPrimaryContainer: p.primaryContainer.contrastText },
    ...{ background: p.background.default, surface: p.surface.main, paper: p.background.paper, text: p.text.primary, textMuted: p.text.secondary, divider: p.divider, hover: p.action.hover, error: p.error.main },
  };
  const colors = told.mode === mode ? { ...own, ...told.colors } : own;
  const still = told.motion?.reduced;
  return {
    ...Object.fromEntries(Object.entries(colors).map(([key, value]) => [kebab(key), value])),
    '--notes-font': told.font || typography.fontFamily,
    '--notes-radius': `${told.radius ?? shape.borderRadius}px`,
    '--notes-short': still ? '0ms' : '200ms',
    '--notes-medium': still ? '0ms' : '300ms',
    colorScheme: mode,
  };
}
