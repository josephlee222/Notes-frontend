// A few colours to choose from, as round dots, and any other one.
import { useId } from 'react';
import { Box } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ColorizeOutlined from '@mui/icons-material/ColorizeOutlined';
import { t } from 'notes-kit/react';
import { COLORS } from '../model/project.js';

const NAMES = { '#1a73e8': () => t('Blue'), '#1b7f4b': () => t('Green'), '#c2571a': () => t('Orange'), '#7b4fc9': () => t('Purple'), '#b3386b': () => t('Pink'), '#00838f': () => t('Teal'), '#5f6368': () => t('Grey'), '#9a5b00': () => t('Brown') };
/** What a colour is called, for who can't see it. */
export const colorName = (color) => NAMES[color]?.() ?? color;

const hidden = { position: 'absolute', inset: 0, width: '100%', height: '100%', m: 0, p: 0, border: 0, opacity: 0, cursor: 'pointer' };
const dot = {
  position: 'relative', display: 'grid', placeItems: 'center', height: 40, borderRadius: '50%',
  '& > span': { display: 'grid', placeItems: 'center', width: 'min(30px, 100% - 7px)', aspectRatio: '1', borderRadius: '50%', color: '#fff', transition: 'transform 150ms, box-shadow 150ms' },
  '&:hover > span': { transform: 'scale(1.08)' },
  '& > input:checked + span, & > input[data-on] + span': { boxShadow: '0 0 0 2px var(--ground), 0 0 0 4px var(--ring)' },
  '& > input:focus-visible + span': { outline: '2px solid var(--focus)', outlineOffset: '5px' },
  '@media (prefers-reduced-motion: reduce)': { '& > span': { transition: 'none' } },
};

/** <ColorDots value={color} onChange={setColor} />: '#1a73e8' and so on. While one of one's own is mixed, onChange comes again and again. */
export function ColorDots({ value, onChange, label = t('Colour'), sx }) {
  const group = useId();
  const own = !COLORS.includes(value);
  return (
    <Box role="radiogroup" aria-label={label} sx={[(theme) => ({ display: 'grid', gridTemplateColumns: `repeat(${COLORS.length + 1}, minmax(0, 42px))`, mx: '-5px', '--ground': theme.vars?.palette.background.paper ?? theme.palette.background.paper, '--ring': (theme.vars ?? theme).palette.text.secondary }), sx].flat()}>
      {COLORS.map((color) => (
        <Box component="label" key={color} title={colorName(color)} sx={dot}>
          <Box component="input" type="radio" name={group} aria-label={colorName(color)} checked={color === value} onChange={() => onChange(color)} sx={hidden} />
          <span className="own-colour" style={{ backgroundColor: color }}>{color === value && <CheckRounded sx={{ fontSize: 18 }} />}</span>
        </Box>
      ))}
      <Box component="label" title={t('Another colour')} sx={dot}>
        <Box component="input" type="color" aria-label={t('Another colour')} value={value || COLORS[0]} data-on={own && value ? '' : undefined} onChange={(e) => onChange(e.target.value)} sx={hidden} />
        <Box component="span" className={own && value ? 'own-colour' : undefined} style={own && value ? { backgroundColor: value } : undefined} sx={own && value ? undefined : { border: '1.5px dashed', borderColor: 'text.secondary' }}>
          {own && value ? <CheckRounded sx={{ fontSize: 18 }} /> : <ColorizeOutlined sx={{ fontSize: 16, color: 'text.secondary' }} />}
        </Box>
      </Box>
    </Box>
  );
}
