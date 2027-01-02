import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Box } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test } from 'vitest';
import { buildTheme } from '../theme';
import { flashSx } from './flashSx';

const draw = (sx, accent) => renderToStaticMarkup(createElement(ThemeProvider, { theme: buildTheme('light', false, { accent }) }, createElement(Box, { sx })));

test('the flash has the accent colour, by itself and as a part of other styles', () => {
  const { '@keyframes line-flash': frames, ...flash } = flashSx;
  for (const sx of [flashSx, { '& .row': flash, '@keyframes line-flash': frames }, (t) => ({ p: 1, color: t.palette.text.primary, ...flashSx })]) {
    expect(draw(sx, 'amber')).toContain('@keyframes line-flash{0%,55%{background-color:rgba(255, 179, 0, 0.38);}100%{background-color:rgba(255, 179, 0, 0);}}');
    expect(draw(sx, '#2b6be4')).toContain('rgba(43, 107, 228, 0.38)');
  }
});
