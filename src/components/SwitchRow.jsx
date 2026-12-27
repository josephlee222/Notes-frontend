import { useId } from 'react';
import { Box, ListItemButton, ListItemIcon, ListItemText, Switch } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { t } from '../i18n';
import { SCOPE_TEXT } from './aiApps';
import { picture } from './picture';

// A permission the app always gets: a tick and words, not a greyed-out switch.
function AlwaysIncluded() {
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, maxWidth: '45%', color: 'text.secondary', fontSize: '0.875rem' }}>
      <CheckRounded fontSize="small" color="primary" />
      {t('Always included')}
    </Box>
  );
}

// Among other text: the row's highlight goes a little beyond the text beside it (also in a Stack, which clears margins).
const AMONG_TEXT = { '&&': { mx: -1.5 }, px: 1.5, py: 0, gap: 2, minHeight: 48, borderRadius: '12px' };

/**
 * A line of text with a switch at its end; a tap anywhere on it switches. The whole row is the one control that the
 * keyboard reaches and a screen reader reads: its title, on or off, then the hint. Without onChange it is always on.
 */
export function SwitchRow({ title, hint, icon, iconSx, checked, onChange, disabled, sx = AMONG_TEXT }) {
  const id = useId();
  const words = (
    <ListItemText
      primary={title}
      secondary={hint}
      slotProps={{ primary: { id: `${id}-title` }, secondary: { id: `${id}-hint`, component: 'span', sx: { display: 'block' } } }}
      sx={{ minWidth: 0 }}
    />
  );
  if (!onChange) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 48 }}>
        {words}
        <AlwaysIncluded />
      </Box>
    );
  }
  return (
    <ListItemButton
      role="switch"
      aria-checked={!!checked}
      aria-labelledby={`${id}-title`}
      aria-describedby={hint ? `${id}-hint` : undefined}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      sx={sx}
    >
      {icon && <ListItemIcon sx={iconSx}>{icon}</ListItemIcon>}
      {words}
      <Switch edge="end" checked={!!checked} disabled={disabled} sx={{ flexShrink: 0 }} {...picture} />
    </ListItemButton>
  );
}

/** What an AI app may do, a switch each. Reading always comes with it. chosen: { scope: on }. */
export function ScopeSwitches({ scopes, chosen, onChange, hints = {}, disabled }) {
  return scopes.map((s) => (
    <SwitchRow
      key={s}
      title={t(SCOPE_TEXT[s])}
      hint={hints[s] && t(hints[s])}
      checked={!!chosen[s]}
      disabled={disabled}
      onChange={s === 'notes:read' ? null : (on) => onChange({ ...chosen, [s]: on })}
    />
  ));
}
