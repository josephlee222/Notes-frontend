import { Button, Snackbar } from '@mui/material';

/** A short message at the bottom of the screen. msg: { text, action: { label, onClick, stays: ms }, key }, or null. */
export default function Toast({ msg, onClose, anchorOrigin }) {
  return (
    <Snackbar
      key={msg?.key}
      open={!!msg}
      anchorOrigin={anchorOrigin}
      autoHideDuration={msg?.action?.stays || (msg?.action ? 5000 : 3500)}
      onClose={(_, reason) => reason !== 'clickaway' && onClose()}
      message={msg?.text}
      action={
        msg?.action && (
          <Button
            color="primary"
            onClick={() => {
              msg.action.onClick();
              onClose();
            }}
          >
            {msg.action.label}
          </Button>
        )
      }
      sx={{ bottom: { xs: 96 } }}
    />
  );
}
