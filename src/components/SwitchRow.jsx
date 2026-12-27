import { Box, ListItemText, Switch } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { t } from '../i18n';
import { SCOPE_TEXT } from './aiApps';

// A permission the app always gets: a tick and words, not a greyed-out switch.
function AlwaysIncluded() {
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0, maxWidth: '45%', color: 'text.secondary', fontSize: '0.875rem' }}>
      <CheckRounded fontSize="small" color="primary" />
      {t('Always included')}
    </Box>
  );
}

/** A line of text with a switch at its end; a tap anywhere on it switches. Without onChange it is always on. */
export function SwitchRow({ title, hint, checked, onChange, disabled }) {
  return (
    <Box
      component={onChange ? 'label' : 'div'}
      sx={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 48, py: hint ? 0.75 : 0, cursor: onChange && !disabled ? 'pointer' : 'default' }}
    >
      <ListItemText primary={title} secondary={hint} sx={{ my: 0, minWidth: 0 }} />
      {onChange ? (
        <Switch edge="end" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} slotProps={{ input: { 'aria-label': title } }} />
      ) : (
        <AlwaysIncluded />
      )}
    </Box>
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
