import { Box, Button, Checkbox, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { navIcon, navItemsFor, RAIL_DEFAULT, RAIL_FIXED, RAIL_MAX, useRailItems } from './navItems';
import { t } from '../i18n';

/**
 * Pick the rail's destinations. Changes apply at once, so the rail beside the dialog updates as you
 * tick. Items keep the menu's order; whatever isn't picked stays one tap away in the menu.
 */
export default function RailItemsPicker({ user }) {
  const [items, setItems] = useRailItems(user);
  const ids = items.map((i) => i.id);
  const full = ids.length >= RAIL_MAX;
  const isDefault = ids.length === RAIL_DEFAULT.length && RAIL_DEFAULT.every((id) => ids.includes(id));
  const toggle = (id) => setItems(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ px: 1, pb: 1 }}>
        {t('Pick up to {max} for the rail on tablets and computers. Everything else stays in the menu.', { max: RAIL_MAX })}
      </Typography>
      <Typography variant="caption" color={full ? 'primary.main' : 'text.secondary'} sx={{ px: 1, display: 'block', fontWeight: 600, transition: 'color 150ms linear' }} aria-live="polite">
        {t('{count} of {max} on the rail', { count: ids.length, max: RAIL_MAX })}
        {full ? ` · ${t('remove one to add another')}` : ''}
      </Typography>
      <List dense sx={{ mx: -1 }}>
        {navItemsFor(user).map((i) => {
          const on = ids.includes(i.id);
          const fixed = i.id === RAIL_FIXED;
          const disabled = fixed || (!on && full);
          return (
            <ListItemButton key={i.id} onClick={() => toggle(i.id)} disabled={disabled} sx={{ minHeight: 52, borderRadius: '12px', '&.Mui-disabled': { opacity: fixed ? 1 : 0.5 } }}>
              <ListItemIcon sx={{ minWidth: 44, color: on ? 'text.primary' : 'text.secondary' }}>{navIcon(i)}</ListItemIcon>
              <ListItemText primary={t(i.label)} secondary={fixed ? t('Always on the rail') : null} />
              <Checkbox edge="end" checked={on} disabled={disabled} tabIndex={-1} slotProps={{ input: { 'aria-label': t('{name} on the rail', { name: t(i.label) }) } }} />
            </ListItemButton>
          );
        })}
      </List>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', minHeight: 36 }}>
        {!isDefault && (
          <Button size="small" onClick={() => setItems(RAIL_DEFAULT)}>
            {t('Reset to default')}
          </Button>
        )}
      </Box>
    </>
  );
}
