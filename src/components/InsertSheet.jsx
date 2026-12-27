import { flushSync } from 'react-dom';
import { List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from '@mui/material';
import Sheet from './Sheet';
import { usePhone } from './usePhone';
import { t } from '../i18n';

const low = '@media (max-height: 500px)'; // a phone held sideways
const narrow = '@media (max-width: 359px)';

/**
 * The less frequent things to insert, each with its name: a menu at the + button, a bottom sheet on phones.
 *   at      { el, from }: the button, and what had the focus when it was pressed
 *   items   { id, label, icon, run, keys, disabled, hint }: keys: its keyboard shortcut; hint: why it is off
 */
export default function InsertSheet({ open, onClose, at, items }) {
  const phone = usePhone();
  // Closed without choosing anything: the focus goes back into the text, or to the button when it wasn't in the text.
  const leave = () => {
    flushSync(onClose);
    (at.from !== document.body && at.from.isConnected ? at.from : at.el).focus({ preventScroll: true });
  };
  // (From the menu the focus goes back first, so that the window an item opens can give it back there too. On a phone that
  // would only make the keyboard jump up and down.)
  const choose = (item) => () => {
    if (!phone) leave();
    item.run();
    if (phone) onClose();
  };
  const focus = { disableRestoreFocus: true, disableEnforceFocus: true }; // (an item may put it into the text)
  if (phone)
    return (
      <Sheet open={open} onClose={leave} {...focus} paper={{ role: 'dialog', 'aria-label': t('Insert'), sx: { pb: 'env(safe-area-inset-bottom)' } }}>
        <List component="div" sx={{ px: 1, pb: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(max(9rem, 40%), 1fr))' }}>
          {items.map((i) => (
            <ListItemButton key={i.id} disabled={i.disabled} onClick={choose(i)} sx={{ minHeight: 56, px: 1, borderRadius: '16px', [narrow]: { '& .MuiListItemIcon-root': { minWidth: '2.125rem' }, '& .MuiListItemText-primary': { fontSize: '0.875rem' } } }}>
              <ListItemIcon sx={{ minWidth: '2.375rem', color: 'primary.main' }}>{i.icon}</ListItemIcon>
              <ListItemText primary={i.label} secondary={i.hint} sx={{ overflowWrap: 'anywhere' }} />
            </ListItemButton>
          ))}
        </List>
      </Sheet>
    );
  return (
    <Menu
      open={open}
      anchorEl={at?.el}
      onClose={leave}
      {...focus}
      anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
      transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      slotProps={{ list: { 'aria-label': t('Insert'), sx: { [low]: { display: 'grid', gridTemplateColumns: '1fr 1fr' } } }, paper: { sx: { minWidth: 240, mt: -0.5 } } }}
    >
      {items.map((i) => (
        <MenuItem key={i.id} disabled={i.disabled} onClick={choose(i)} sx={{ minHeight: 36, '@media (pointer: coarse)': { minHeight: 44 } }}>
          <ListItemIcon>{i.icon}</ListItemIcon>
          <ListItemText>{i.label}</ListItemText>
          <Typography component="span" variant="body2" color="textSecondary" sx={{ pl: 3, ...(!i.disabled && { '@media (hover: none)': { display: 'none' } }) }}>
            {i.disabled ? i.hint : i.keys}
          </Typography>
        </MenuItem>
      ))}
    </Menu>
  );
}
