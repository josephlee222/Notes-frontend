import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import Add from '@mui/icons-material/Add';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import Palette from '@mui/icons-material/PaletteOutlined';
import KeyboardDoubleArrowLeft from '@mui/icons-material/KeyboardDoubleArrowLeft';
import ADD from 'notes-kit/icons/Add';
import DOUBLE from 'notes-kit/icons/KeyboardDoubleArrowLeft';
import PALETTE from 'notes-kit/icons/PaletteOutlined';
import { expect, it } from 'vitest';
import { outlineFrom } from '../shapes.js';
import { outlineOf } from './outline.js';
import { themeOf } from './theme.js';

it('gives the app bar the outline of an icon of MUI', () => {
  expect(outlineOf(Add)).toBe(ADD);
  expect(outlineOf(createElement(Add))).toBe(ADD);
  expect(outlineOf(Palette)).toBe(PALETTE);
  expect(PALETTE).toContain('a1.5 1.5 0 1 0 3 0'); // (one with circles in it)
  for (const icon of [MoreVert, FileDownloadOutlined]) expect(renderToString(createElement(icon))).toContain(outlineOf(icon));
  // One after another: a path that begins with "m" begins at the corner, not where the one before it ended.
  expect([outlineOf(KeyboardDoubleArrowLeft), DOUBLE]).toEqual([DOUBLE, expect.stringMatching(/^M[^m]+M/)]);
  expect(outlineFrom([{ type: 'path', props: { d: 'm1-2.5.5-1z' } }, { type: 'ellipse', props: { cx: '5', cy: '5', rx: '2', ry: '1' } }, { type: 'path', props: { d: 'M0 0', fillOpacity: '.3' } }])).toBe('M1 -2.5l.5-1zM3 5a2 1 0 1 0 4 0a2 1 0 1 0 -4 0z');
  expect([outlineOf('M0 0h24'), outlineOf(null)]).toEqual(['M0 0h24', null]);
  expect(() => outlineOf(() => createElement('b'))).toThrow('icons-material');
});

it('has the app’s look, in the colours that the app tells', () => {
  const told = { mode: 'dark', colors: { primary: '#aabbcc', onPrimary: '#000000', background: '#101010', textMuted: '#999999' }, motion: { reduced: true } };
  const { palette, transitions } = themeOf(told);
  expect([palette.mode, palette.primary.main, palette.primary.contrastText, palette.background.default, palette.text.secondary]).toEqual(['dark', '#aabbcc', '#000000', '#101010', '#999999']);
  expect(palette.background.paper).toMatch(/^#|rgb/); // (what it doesn't tell is the app's own)
  expect(transitions.create('opacity')).toMatch(/0ms|none|0s/);
  expect(themeOf({ mode: 'light' }).palette.mode).toBe('light');
});
it('joins paths that begin with a relative step', () => {
  const Two = createElement('svg', null, createElement('path', { d: 'M1 1h2z' }), createElement('path', { d: 'm5 6 1-2z' }));
  const Drawn = { type: { render: () => ({ props: { children: Two.props.children } }) } };
  expect(outlineOf(Drawn)).toBe('M1 1h2zM5 6l1-2z');
});
