import { expect, test } from 'vitest';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import { CATALOGUE, KINDS, PLACES, TILES } from '../model/catalogue.js';
import { iconNamed } from './icons.js';

test('every icon in the catalogue is there', () => {
  for (const { icon } of [...CATALOGUE, ...TILES, ...KINDS, ...PLACES]) if (icon !== 'HighlightAltOutlined') expect(iconNamed(icon), icon).not.toBe(HighlightAltOutlined);
});
