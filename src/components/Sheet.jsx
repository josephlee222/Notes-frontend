import { Box, SwipeableDrawer } from '@mui/material';

/** A bottom sheet for phones. Dragging it down closes it, as its handle says, and so does a tap beside it. */
export default function Sheet({ paper, children, ...rest }) {
  return (
    <SwipeableDrawer
      anchor="bottom"
      disableSwipeToOpen
      disableDiscovery
      onOpen={() => {}}
      ModalProps={{ keepMounted: false }}
      {...rest}
      slotProps={{
        paper: {
          ...paper,
          // (Above an on-screen keyboard where the browser doesn't make room for that, see keyboardInset.js.)
          sx: { borderRadius: '28px 28px 0 0', overscrollBehavior: 'contain', bottom: 'var(--kb-inset, 0px)', maxHeight: 'calc(100% - var(--kb-inset, 0px) - var(--kb-top, 0px) - max(24px, env(safe-area-inset-top)))', ...paper?.sx },
        },
      }}
    >
      <Box sx={{ flexShrink: 0, width: 32, height: 4, borderRadius: '2px', bgcolor: 'text.disabled', mx: 'auto', mt: 1.5, mb: 1 }} />
      {children}
    </SwipeableDrawer>
  );
}
