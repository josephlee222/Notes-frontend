import { useLayoutEffect, useRef } from 'react';
import { Box, Drawer, IconButton, Stack, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import { useBackToClose } from '../backstack';
import { focusPage } from '../motion/focus';
import Sheet from './Sheet';
import { usePhone } from './usePhone';
import { t } from '../i18n';

/**
 * A panel about the open note: beside it on wide screens (`inline`), from the right edge on tablets, a
 * bottom sheet on phones. Used by Comments and by custom modules' side panels.
 *   label   what it is, for screen readers ("Comments"); title: its heading (label by default)
 */
export default function NotePanel({ open, onClose, inline = false, label, title = label, icon = null, children, ...rest }) {
  const phone = usePhone();
  // The side panel isn't a modal, so it registers with the back gesture itself.
  useBackToClose(inline && open, onClose);
  // Nor does it give the focus back: when it had it (or a field in it had, until Escape), the note gets it.
  const panel = useRef(null);
  useLayoutEffect(() => {
    if (!inline) return;
    const el = panel.current;
    const main = el.closest('[role=main]');
    return () => {
      const on = document.activeElement;
      if (on !== document.body && !el.contains(on)) return;
      requestAnimationFrame(() => main?.isConnected && document.activeElement === document.body && focusPage());
    };
  }, [inline]);
  const content = (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, px: 2.5, pt: phone ? 0 : 'calc(12px + env(safe-area-inset-top))', pb: 1 }}>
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
        ref={panel}
        id="beside-note"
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
  const dialog = { role: 'dialog', 'aria-label': label };
  if (phone)
    return (
      <Sheet open={open} onClose={onClose} paper={{ ...dialog, sx: { height: '85dvh', display: 'flex', flexDirection: 'column' } }} {...rest}>
        {content}
      </Sheet>
    );
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{ paper: { ...dialog, sx: { width: 'calc(400px + var(--edge-r))', maxWidth: '100vw', pr: 'var(--edge-r)', borderRadius: '28px 0 0 28px', display: 'flex', flexDirection: 'column' } } }}
      {...rest}
    >
      {content}
    </Drawer>
  );
}
