import { Component, useState } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { t, trouble } from '../texts.js';
import { Icon } from './icon.jsx';

/** A page with nothing on it, and what to do about that: <Empty icon={MenuBook} title={t('No recipes yet')} action={<Button …>}>How they get here</Empty> */
export function Empty({ icon, title, action, children }) {
  return (
    <Box sx={{ maxWidth: 440, mx: 'auto', px: 3, pt: { xs: 6, sm: 10 }, pb: 4, textAlign: 'center' }}>
      {icon && (
        <Box sx={{ width: 88, height: 88, mx: 'auto', mb: 2.5, borderRadius: '28px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
          <Icon of={icon} sx={{ fontSize: 44 }} />
        </Box>
      )}
      <Typography variant="h6" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      {children && (
        <Typography component="div" variant="body1" color="textSecondary" sx={{ mt: 1 }}>
          {children}
        </Typography>
      )}
      {action && <Box sx={{ mt: 3, display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>{action}</Box>}
    </Box>
  );
}

/** Something that went wrong, with a button to try again. */
export function Failed({ error, onRetry, title = t("Couldn't load this. Try again.") }) {
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    await onRetry();
    setBusy(false);
  };
  return (
    <Empty
      icon={ErrorOutlineRounded}
      title={trouble(error, title)}
      action={
        onRetry && (
          // (Not disabled meanwhile: it would lose the focus.)
          <Button variant="contained" aria-busy={busy} startIcon={busy && <CircularProgress size={18} color="inherit" />} onClick={() => busy || again()}>
            {t('Try again')}
          </Button>
        )
      }
    />
  );
}

/** A mistake in the module shouldn't leave an empty page. onError: what to do instead of saying so in its place. */
export class Safe extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    const { onError, children } = this.props;
    if (!this.state.error) return children;
    return onError ? null : <Failed error={this.state.error} title={t('Something went wrong')} onRetry={() => this.setState({ error: null })} />;
  }
}

/** (Only when it takes a while, so that what comes at once doesn't flash it.) */
export const Loading = () => (
  <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 160, '@keyframes wait': { from: { opacity: 0 } }, animation: 'wait 200ms linear 400ms backwards' }}>
    <CircularProgress size={32} aria-label={t('Loading')} />
  </Box>
);

const nothing = (from) => [from.notes, from.labels, from.data, from.value].some((list) => Array.isArray(list) && !list.length);

/**
 * What a hook of the kit fetches, once it is there: until then a spinner, and when it failed what went wrong, with a button to try again.
 *   <Load from={recipes} empty={<Empty title={t('No recipes yet')} />}>{({ notes }) => <List>…</List>}</Load>
 * from: what useNotes(), useNote(), useLabels(), useStored() or useLoad() gave, or several in an array; empty: shown instead of an empty list (null for nothing at all).
 */
export function Load({ from, empty, children }) {
  const all = [from].flat();
  // (What is there already stays, also when it can't be had anew.)
  const failed = all.find((one) => one.error && one.loading !== false);
  if (failed) return <Failed error={failed.error} onRetry={() => Promise.all(all.map((one) => one.error && one.reload()))} />;
  if (all.some((one) => one.loading)) return <Loading />;
  if (empty !== undefined && all.some(nothing)) return empty;
  return typeof children === 'function' ? children(...all) : children;
}
