import { useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Skeleton, Stack, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import Close from '@mui/icons-material/Close';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import HourglassEmptyRounded from '@mui/icons-material/HourglassEmptyRounded';
import SendOutlined from '@mui/icons-material/SendOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { msg, sentences, serverText, t } from '../i18n';
import { DUR, EASE } from '../motion';
import { useLoad } from '../useReset';
import { hookStatus } from './activity';

const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 14 };
const EVENT_WORDS = { 'note.created': msg('Created', 'event'), 'note.updated': msg('Changed', 'event'), 'note.deleted': msg('Deleted', 'event') };
const fadeIn = {
  '@keyframes hookIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
  animation: `hookIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
};

function Part({ title, children }) {
  return (
    <Box component="section" aria-label={title}>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

/**
 * A custom module's webhook, for the admin who runs the server that receives it: where changes go, whether they
 * arrive, a test message, and the secret that server checks messages with.
 */
export default function ModuleWebhook({ open, onClose, module }) {
  const phone = useMediaQuery('(max-width:599px)');
  const { toast } = useShell();
  const load = () => Api.moduleWebhook(module.id).then((hook) => ({ of: module.id, ...hook }));
  const { data: loaded, error, reload, setData } = useLoad(open && !!module, load, [module?.id]);
  // What was loaded stays while the dialog closes, but never shows under another module's name.
  const data = loaded?.of === module?.id ? loaded : undefined;
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(null); // 'test' | 'secret'
  const [test, setTest] = useState(null); // { ok, error }
  const [renewing, setRenewing] = useState(false);

  const close = () => {
    setShown(false);
    setTest(null);
    onClose();
  };
  const run = async (what, work) => {
    setBusy(what);
    try {
      await work();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShown(true); // no clipboard here: show it, to copy by hand
    }
  };
  const status = data && hookStatus(data);
  const StatusIcon = status?.ok ? CheckCircleOutlineRounded : status?.ok === false ? ErrorOutlineRounded : HourglassEmptyRounded;

  return (
    <Dialog open={open} onClose={close} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="module-webhook-title" slotProps={{ paper: { sx: phone ? {} : { borderRadius: '28px' } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 3, pr: 1.5, pt: phone ? 'calc(12px + env(safe-area-inset-top))' : 2, pb: 1 }}>
        <Typography id="module-webhook-title" variant="h6" component="h2" sx={{ flex: 1, minWidth: 0 }} noWrap>
          {t('{name} webhook', { name: module?.name || '' })}
        </Typography>
        <IconButton aria-label={t('Close')} onClick={close}>
          <Close />
        </IconButton>
      </Box>
      <DialogContent sx={{ pt: 0, px: 3, pb: 3 }} data-testid="module-webhook">
        {error && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={reload}>
                {t('Try again')}
              </Button>
            }
          >
            {error}
          </Alert>
        )}
        {!data && !error && (
          <Stack spacing={2} aria-label={t('Loading')} aria-busy="true">
            <Skeleton variant="rounded" height={64} sx={{ borderRadius: '16px' }} />
            <Skeleton variant="rounded" height={96} sx={{ borderRadius: '8px' }} />
            <Skeleton variant="rounded" height={56} sx={{ borderRadius: '8px' }} />
          </Stack>
        )}
        {data && (
          <Stack spacing={3} sx={fadeIn}>
            <Box role="status" sx={{ display: 'flex', gap: 1.5, p: 2, borderRadius: '16px', bgcolor: 'action.hover' }}>
              <StatusIcon sx={{ color: status.ok ? 'success.main' : status.ok === false ? 'error.main' : 'text.secondary' }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {status.text}
                </Typography>
                {status.note && (
                  <Typography variant="caption" color="textSecondary" component="p">
                    {status.note}
                  </Typography>
                )}
              </Box>
            </Box>
            <Part title={t('Sends to')}>
              <Typography sx={{ ...MONO, overflowWrap: 'anywhere' }}>{data.url}</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
                {data.events.map((e) => (
                  <Chip key={e} size="small" variant="outlined" label={t(EVENT_WORDS[e] || e)} />
                ))}
              </Box>
              <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 1 }}>
                {sentences(
                  t(data.include === 'note' ? 'Each message holds the whole note.' : 'Each message says which note, not what is in it.'),
                  t('Only for people who have {name} on and agreed to this.', { name: module?.name || '' }),
                )}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mt: 1.5 }}>
                <Button
                  variant="outlined"
                  startIcon={busy === 'test' ? <CircularProgress size={18} /> : <SendOutlined />}
                  disabled={!!busy}
                  onClick={() => run('test', async () => (setTest(null), setTest(await Api.testWebhook(module.id))))}
                  sx={{ borderRadius: '99px' }}
                >
                  {t('Send a test')}
                </Button>
                {test && (
                  <Typography role="status" variant="body2" color={test.ok ? 'textPrimary' : 'error'} sx={{ flex: '1 1 160px', overflowWrap: 'anywhere', ...fadeIn }}>
                    {test.ok ? t('Received') : serverText(test.error)}
                  </Typography>
                )}
              </Box>
            </Part>
            <Part title={t('Signing secret')}>
              <TextField
                fullWidth
                size="small"
                value={data.secret}
                type={shown ? 'text' : 'password'}
                autoComplete="off"
                slotProps={{
                  htmlInput: { readOnly: true, 'aria-label': t('Signing secret'), style: MONO },
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title={t(shown ? 'Hide' : 'Show')}>
                          <IconButton size="small" aria-label={t(shown ? 'Hide secret' : 'Show secret')} onClick={() => setShown((s) => !s)}>
                            {shown ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={t(copied ? 'Copied' : 'Copy')}>
                          <IconButton size="small" edge="end" aria-label={t('Copy secret')} onClick={copy}>
                            {copied ? <CheckRounded color="success" /> : <ContentCopyOutlined />}
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 1 }}>
                {t('Put this on the server that receives the messages, so it can tell they come from here. Messages follow the Standard Webhooks format.')}
              </Typography>
              <Button size="small" disabled={!!busy} onClick={() => setRenewing(true)} sx={{ mt: 0.5, ml: -0.5 }}>
                {t('Replace secret')}
              </Button>
            </Part>
          </Stack>
        )}
      </DialogContent>
      <Dialog open={renewing} onClose={() => setRenewing(false)} maxWidth="xs">
        <DialogTitle>{t('Replace the secret?')}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">{t('The old one stops working at once. The receiving server turns messages away until it has the new one; they are tried again for about 9 hours.')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setRenewing(false)}>
            {t('Cancel')}
          </Button>
          <Button
            onClick={() => {
              setRenewing(false);
              run('secret', async () => {
                setData({ of: module.id, ...(await Api.renewWebhookSecret(module.id)) });
                setShown(true);
              });
            }}
          >
            {t('Replace')}
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
