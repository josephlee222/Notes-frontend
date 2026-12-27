import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText } from '@mui/material';
import { t } from '../i18n';

// Bottom sheet with the less frequent insert actions, each with a label.
export default function InsertSheet({ open, onClose, items }) {
  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      disableRestoreFocus
      disableEnforceFocus
      slotProps={{ paper: { 'aria-label': t('Insert'), sx: { borderRadius: '28px 28px 0 0', maxWidth: 640, mx: 'auto', pb: 'env(safe-area-inset-bottom)' } } }}
    >
      <Box sx={{ width: 32, height: 4, borderRadius: 2, bgcolor: 'text.disabled', mx: 'auto', mt: 1.5, mb: 1 }} />
      <List component="div" sx={{ px: 1, pb: 1, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' } }}>
        {items.map((i) => (
          <ListItemButton
            key={i.id}
            disabled={i.disabled}
            onClick={() => {
              i.run();
              onClose();
            }}
            sx={{ minHeight: 56, borderRadius: '16px' }}
          >
            <ListItemIcon sx={{ minWidth: 40, color: 'primary.main' }}>{i.icon}</ListItemIcon>
            <ListItemText primary={i.label} secondary={i.hint} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
