import { useState } from 'react';
import { Box } from '@mui/material';
import { commas, num, t } from '../../i18n';
import { COLOR_NAMES } from '../../labels';
import ColorSlider from './ColorSlider';
import { colourOf, hueName, HUES, moved, saturations, slidersOf } from './customColor';
import HexField from './HexField';

/** A colour of one's own: two sliders and its code. onChange(hex, done) */
export default function CustomColor({ hex, onChange }) {
  // A code says less than the sliders (grey has no hue), so what they say stays as long as it makes this colour.
  const [sliders, setSliders] = useState(() => slidersOf(hex));
  if (colourOf(sliders) !== hex) setSliders(slidersOf(hex));
  // (Without a change: a slider that is let go, or only touched, leaves the colour exactly as it is.)
  const move = (change, done) => {
    const next = change ? moved(sliders, change) : sliders;
    setSliders(next);
    onChange(colourOf(next), done);
  };
  const hue = Math.round(sliders.hue) % 360;
  const saturation = Math.min(100, Math.round(sliders.saturation * 100));
  return (
    <Box sx={{ px: 'var(--side)', pt: 0.5, pb: 1 }}>
      <ColorSlider label={t('Hue')} value={hue} max={359} text={commas([t(COLOR_NAMES[hueName(hue)]), `${num(hue)}°`])} track={HUES} color={hex} onChange={(v, done) => move(v !== hue && { hue: v }, done)} />
      <ColorSlider label={t('Saturation')} value={saturation} max={100} text={`${num(saturation)}%`} track={saturations(sliders)} color={hex} onChange={(v, done) => move(v !== saturation && { saturation: v / 100 }, done)} />
      <HexField hex={hex} onChange={(code) => onChange(code, true)} />
    </Box>
  );
}
