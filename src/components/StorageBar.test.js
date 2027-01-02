import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { expect, test } from 'vitest';
import { buildTheme } from '../theme';
import StorageBar from './StorageBar';

const draw = (used, accent, mode = 'light') =>
  renderToStaticMarkup(createElement(ThemeProvider, { theme: buildTheme(mode, false, { accent }) }, createElement(StorageBar, { user: { storage_used: used, storage_quota: 100 } })));
const grey = /\.MuiLinearProgress-bar\{background-color:rgba\((0, 0, 0|255, 255, 255), 0\.\d\);/;

test('red says that storage is nearly full, also where the accent colour is red', () => {
  for (const mode of ['light', 'dark']) {
    for (const accent of ['red', '#e53935']) expect(draw(50, accent, mode), `${accent} ${mode}`).toMatch(grey);
    for (const accent of ['amber', 'orange', 'pink', 'blue', 'grey']) expect(draw(50, accent, mode), `${accent} ${mode}`).not.toMatch(grey);
  }
  expect(draw(50, 'red')).toContain('MuiLinearProgress-colorPrimary');
  expect(draw(95, 'red')).toContain('MuiLinearProgress-colorError');
  expect(draw(95, 'red')).not.toMatch(grey);
});
