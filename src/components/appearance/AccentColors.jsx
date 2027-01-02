import { memo, useMemo } from 'react';
import { Box, ButtonBase, Tooltip, useTheme } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { t } from '../../i18n';
import { COLOR_NAMES } from '../../labels';
import { DUR, EASE, transition } from '../../motion';
import { ACCENTS, colorsOf } from '../../palette';
import { arrowKeys } from '../arrowKeys';
import { HUES } from './customColor';

const COLUMNS = 5;
const WHEEL = `conic-gradient(${HUES})`;
const quick = (...what) => transition(what, DUR.short4, EASE.standard);

// The dot, with a ring around it and a tick in it while it is the chosen one.
const dotSx = {
  position: 'relative',
  display: 'grid',
  placeItems: 'center',
  width: 40,
  height: 40,
  borderRadius: '50%',
  '&::after': { content: '""', position: 'absolute', inset: '-5px', borderRadius: '50%', border: '2px solid var(--ring)', opacity: 0, transform: 'scale(0.86)', transition: quick('opacity', 'transform') },
  '& svg': { opacity: 0, transform: 'scale(0.5)', transition: quick('opacity', 'transform') },
  '[aria-checked="true"] > &::after, [aria-checked="true"] > & svg': { opacity: 1, transform: 'none' },
  '@media (hover: hover)': { '[aria-checked="false"]:hover > &::after': { opacity: 0.4 } },
  '@media (prefers-reduced-motion: reduce)': { '&::after, & svg': { transition: 'none' } },
};

const Swatch = memo(function Swatch({ id, name, fill, tick, on, onPick }) {
  return (
    <Tooltip title={name}>
      <ButtonBase role="radio" aria-checked={on} aria-label={name} tabIndex={on ? 0 : -1} onClick={() => onPick(id)} sx={{ width: 56, height: 56, borderRadius: '50%' }}>
        <Box component="span" className="own-colour" sx={dotSx} style={{ background: fill, color: tick }}>
          <CheckRounded />
        </Box>
      </ButtonBase>
    </Tooltip>
  );
});

/** The accent colours as they look in the theme that is on, and one of one's own at the end. value: the id of the chosen one
 *  (accentId() in summary.js), colors: everything it makes. onPick(id) stays the same function. */
export default function AccentColors({ label, value, colors, onPick }) {
  const { mode } = useTheme().palette;
  const dots = useMemo(
    () =>
      Object.keys(ACCENTS).map((id) => {
        const { accent, onAccent } = colorsOf({ mode, accent: id });
        return { id, name: t(COLOR_NAMES[id]), fill: accent, tick: onAccent };
      }),
    [mode],
  );
  const own = { id: 'custom', name: t('Custom colour'), fill: value === 'custom' ? colors.accent : WHEEL, tick: colors.onAccent };
  return (
    <Box role="radiogroup" aria-label={label} onKeyDown={arrowKeys(COLUMNS)} sx={{ display: 'grid', gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`, justifyItems: 'center', rowGap: 0.5, px: 'calc(var(--side) - 8px)' }} style={{ '--ring': colors.primary }}>
      {[...dots, own].map((dot) => (
        <Swatch key={dot.id} {...dot} on={dot.id === value} onPick={onPick} />
      ))}
    </Box>
  );
}
