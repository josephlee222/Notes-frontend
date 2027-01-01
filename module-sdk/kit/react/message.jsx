import { Button, Snackbar } from '@mui/material';

/** The message of snack(). */
export function Message({ text, action, open, close }) {
  return (
    <Snackbar
      open={open}
      autoHideDuration={action ? 7000 : 4000}
      onClose={(e, why) => why !== 'clickaway' && close()}
      message={text}
      action={
        action && (
          <Button
            size="small"
            // (Whoever still holds down the key from what this undoes didn't press this one.)
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            onClick={() => {
              if (!open) return; // (the second half of a double click)
              close();
              action.run();
            }}
          >
            {action.label}
          </Button>
        )
      }
      sx={{ bottom: { xs: 'calc(max(8px, env(safe-area-inset-bottom)) + var(--fab, 0px))' } }}
      // (say() has told it to screen readers already)
      slotProps={{ content: { role: 'presentation' } }}
    />
  );
}
