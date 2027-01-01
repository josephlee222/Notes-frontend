// Good, worth a look, or wrong: how a line looks that says so, and its icon.
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';

export const STATE_ICONS = { good: CheckCircleOutlineRounded, warning: WarningAmberRounded, error: ErrorOutlineRounded };
const LOOKS = {
  light: { good: ['#e3f2e8', '#14602f'], warning: ['#fdf0d5', '#7a4a00'], error: ['#fce8e6', '#a50e0e'] },
  dark: { good: ['#1f3a2a', '#8fd4a5'], warning: ['#3d2f12', '#ffc970'], error: ['#442323', '#f6aea9'] },
};
/** For sx: the colour of something of this kind on the ground of the page, and the ground for it. */
export const stateInk = (kind) => ({ palette }) => LOOKS[palette.mode][kind]?.[1] || palette.text.secondary;
export const stateGround = (kind) => ({ palette }) => LOOKS[palette.mode][kind]?.[0];
/** For sx. kind: one of these, or anything else for what isn't known yet. */
export const stateLook = (kind) => ({ palette }) => {
  const [ground, ink] = LOOKS[palette.mode][kind] || [palette.action.hover, palette.text.secondary];
  return { display: 'flex', width: '100%', alignItems: 'center', gap: 1.5, minHeight: 48, px: 2, py: 1, borderRadius: '14px', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.4, bgcolor: ground, color: ink };
};
