import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import Add from '@mui/icons-material/Add';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import Palette from '@mui/icons-material/PaletteOutlined';
import ADD from 'notes-kit/icons/Add';
import PALETTE from 'notes-kit/icons/PaletteOutlined';
import { expect, it } from 'vitest';
import { outlineOf } from './outline.js';
import { themeOf } from './theme.js';

it('gives the app bar the outline of an icon of MUI', () => {
  expect(outlineOf(Add)).toBe(ADD);
  expect(outlineOf(createElement(Add))).toBe(ADD);
  expect(outlineOf(Palette)).toBe(PALETTE);
  expect(PALETTE).toContain('a1.5 1.5 0 1 0 3 0'); // (one with circles in it)
  for (const icon of [MoreVert, FileDownloadOutlined]) expect(renderToString(createElement(icon))).toContain(outlineOf(icon));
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
