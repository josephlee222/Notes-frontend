import { Box, Drawer, IconButton, Stack, Typography, useMediaQuery } from '@mui/material';
import Close from '@mui/icons-material/Close';
import { useBackToClose } from '../backstack';
import { t } from '../i18n';

/**
 * A panel about the open note: beside it on wide screens (`inline`), from the right edge on tablets, a
 * bottom sheet on phones. Used by Comments and by custom modules' side panels.
 *   label   what it is, for screen readers ("Comments"); title: its heading (label by default)
 */
export default function NotePanel({ open, onClose, inline = false, label, title = label, icon = null, children, ...rest }) {
  const phone = useMediaQuery('(max-width:599px)');
  // The side panel isn't a modal, so it registers with the back gesture itself.
  useBackToClose(inline && open, onClose);
  const content = (
    <>
      {phone && <Box sx={{ width: 32, height: 4, borderRadius: '2px', bgcolor: 'text.disabled', mx: 'auto', mt: 1.5, opacity: 0.6 }} />}
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, px: 2.5, pt: phone ? 1 : 'calc(12px + env(safe-area-inset-top))', pb: 1 }}>
        {icon}
        <Typography variant="h6" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {title}
        </Typography>
        <IconButton aria-label={t('Close {name}', { name: label.toLowerCase() })} onClick={onClose} edge="end">
          <Close />
        </IconButton>
      </Stack>
      {children}
    </>
  );
  if (inline)
    return (
      <Box
        component="aside"
        role="complementary"
        aria-label={label}
        className="anim-fade-in"
        sx={{ width: { xs: 340, lg: 380 }, flexShrink: 0, position: 'sticky', top: 0, height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderLeft: 1, borderColor: 'divider' }}
        {...rest}
      >
        {content}
      </Box>
    );
  return (
    <Drawer
      anchor={phone ? 'bottom' : 'right'}
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: phone
            ? { height: '85dvh', borderRadius: '28px 28px 0 0', display: 'flex', flexDirection: 'column' }
            : { width: 400, maxWidth: '100vw', borderRadius: '28px 0 0 28px', display: 'flex', flexDirection: 'column' },
          role: 'dialog',
          'aria-label': label,
        },
      }}
      {...rest}
    >
      {content}
    </Drawer>
  );
}
