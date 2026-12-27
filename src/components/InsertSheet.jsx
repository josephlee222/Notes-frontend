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
      slotProps={{ paper: { sx: { borderRadius: '28px 28px 0 0', maxWidth: 640, mx: 'auto', pb: 'env(safe-area-inset-bottom)' } } }}
    >
      <Box sx={{ width: 32, height: 4, borderRadius: 2, bgcolor: 'text.disabled', mx: 'auto', mt: 1.5, mb: 1 }} />
      <List sx={{ px: 1, pb: 1, display: 'grid', gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(max(9rem, 40%), 1fr))', sm: 'repeat(auto-fill, minmax(max(9rem, 30%), 1fr))' } }} aria-label={t('Insert')}>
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
            <ListItemIcon sx={{ minWidth: '2.5rem', color: 'primary.main' }}>{i.icon}</ListItemIcon>
            <ListItemText primary={i.label} secondary={i.hint} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
