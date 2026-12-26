// When something in the app fails to draw, React takes everything off the screen that isn't inside one of
// these. They keep the failure to the part it is in and say what can be done: around the whole app and each
// page (App.jsx), the text of a note and its dialogs (Editor.jsx, lazyDialog.jsx), a card in the list
// (NoteCard.jsx) and what is drawn inside a note (BlockBoundary, editor/views).
import { Component } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from '@mui/material';
import CloudOffRounded from '@mui/icons-material/CloudOffRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { useEnterClass } from '../motion';
import { t } from '../i18n';

/**
 *   fallback({ download, retry })  what shows instead. `download`: its code couldn't be fetched (lazyPart.jsx)
 *   resetKey                       a new value draws the part again (another page, another note)
 */
export default class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error) {
    return { error: error || new Error('Nothing was thrown') };
  }

  static getDerivedStateFromProps({ resetKey }, state) {
    return resetKey === state.key ? null : { key: resetKey, error: null };
  }

  componentDidCatch(error) {
    error?.forget?.(); // a failed download is fetched again next time
  }

  retry = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    return error ? this.props.fallback({ download: !!error.download, retry: this.retry }) : this.props.children;
  }
}

const titleOf = (download) => (download ? t("This part couldn't be downloaded") : t("This part couldn't be shown"));

/** What shows in place of a page or a note's text: what went wrong and what to do. `children`: more buttons. */
export function Trouble({ download, retry, children }) {
  const enter = useEnterClass('anim-fade-in');
  const Icon = download ? CloudOffRounded : ErrorOutlineRounded;
  return (
    <Box role="alert" className={enter} sx={{ maxWidth: 420, mx: 'auto', px: 3, py: 8, textAlign: 'center' }}>
      <Icon sx={{ fontSize: 64, color: 'text.disabled' }} />
      <Typography variant="h6" component="h2" sx={{ mt: 2, fontWeight: 600, textWrap: 'balance' }}>
        {titleOf(download)}
      </Typography>
      <Typography color="textSecondary" sx={{ mt: 1 }}>
        {download ? t('Check your internet connection and try again. If the app was just updated, reload the page.') : t("Your notes are safe. Try again, or reload the page if that doesn't help.")}
      </Typography>
      <Box sx={{ mt: 3, display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
        <Button variant="contained" disableElevation onClick={retry} sx={{ borderRadius: 99, px: 3 }}>
          {t('Try again')}
        </Button>
        <Button onClick={() => window.location.reload()} sx={{ borderRadius: 99, px: 2 }}>
          {t('Reload')}
        </Button>
        {children}
      </Box>
    </Box>
  );
}

/** Around a page: the menu beside it and going to another page keep working. `home`: offers the way to the notes. */
export function PageBoundary({ resetKey, home = true, children }) {
  const nav = useNavigate();
  return (
    <ErrorBoundary
      resetKey={resetKey}
      fallback={(trouble) => (
        <Trouble {...trouble}>
          {home && (
            <Button onClick={() => nav('/', { replace: true })} sx={{ borderRadius: 99, px: 2 }}>
              {t('Go to notes')}
            </Button>
          )}
        </Trouble>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}

/**
 * Around dialogs: the page under them stays. Closing the message closes the dialog that failed. `inline`: around
 * a part of the page (a panel beside a note), where the message shows in its place.
 */
export function DialogBoundary({ open = true, onClose, inline, children }) {
  return (
    <ErrorBoundary
      resetKey={open}
      fallback={({ download, retry }) => {
        const close = () => {
          onClose?.();
          retry();
        };
        const closeButton = (
          <Button color="inherit" onClick={close}>
            {t('Close')}
          </Button>
        );
        const trouble = (
          <Trouble download={download} retry={retry}>
            {inline && onClose && closeButton}
          </Trouble>
        );
        if (inline) return trouble;
        return (
          <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
            <DialogContent sx={{ p: 0, '& > [role=alert]': { pt: 5, pb: 2 } }}>{trouble}</DialogContent>
            <DialogActions>{closeButton}</DialogActions>
          </Dialog>
        );
      }}
    >
      {children}
    </ErrorBoundary>
  );
}

/** Around a drawing made from a block's text (a diagram, a module's block): `plain`, the text itself, shows when it fails. */
export function BlockBoundary({ resetKey, plain, children }) {
  return (
    <ErrorBoundary
      resetKey={resetKey}
      fallback={({ download, retry }) => (
        <>
          <Box contentEditable={false} data-own-events="" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, pt: 0.5, color: 'text.secondary', userSelect: 'none' }}>
            <Typography variant="caption">{titleOf(download)}</Typography>
            <Button size="small" onClick={retry} sx={{ minWidth: 0, px: 1, py: 0.25, fontSize: 12, borderRadius: 99 }}>
              {t('Try again')}
            </Button>
          </Box>
          {plain}
        </>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
