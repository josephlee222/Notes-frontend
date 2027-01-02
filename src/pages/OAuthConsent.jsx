import { useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Divider, Paper, Skeleton, Stack, Typography } from '@mui/material';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Api } from '../api';
import { shortName } from '../components/aiApps';
import LabelLimit from '../components/LabelLimit';
import { ScopeSwitches, SwitchRow } from '../components/SwitchRow';
import { useLabelLimit } from '../components/useLabelLimit';
import { useAuth } from '../AuthContext';
import { msg, t, tx } from '../i18n';
import { useLoad } from '../useReset';

const HINT = {
  'notes:read': msg('Includes search, labels, comments and version history.'),
  'notes:write': msg('Includes comments and reminders. Every edit saves a version you can restore.'),
  'notes:trash': msg('You can restore them for 30 days.'),
  'notes:share': msg('Includes creating public links.'),
};

// The address as the browser will call it: xn--… for one whose letters only look like the ones of another.
function realHost(host) {
  try {
    return new URL(`https://${host}`).hostname;
  } catch {
    return host;
  }
}

const Part = ({ title, children }) => (
  <Box sx={{ mt: 2.5 }}>
    <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5, fontWeight: 600 }}>
      {title}
    </Typography>
    {children}
  </Box>
);

function Ask({ info, request }) {
  const { user } = useAuth();
  const asked = info.scopes.filter((s) => s.requested);
  const [chosen, setChosen] = useState(() => Object.fromEntries(asked.map((s) => [s.scope, s.required || s.default])));
  const canLimit = info.label_limit !== undefined; // (a server from before this question would let the app see everything)
  const limit = useLabelLimit(info.label_limit);
  const [enableAi, setEnableAi] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const answer = async (approve) => {
    const label_limit = approve && canLimit ? limit.read() : null;
    if (label_limit === undefined) return;
    setBusy(true);
    setError('');
    try {
      const scopes = Object.keys(chosen).filter((s) => chosen[s]);
      const r = await Api.oauthConsent({ request, approve, scopes, label_limit, enable_ai: enableAi });
      setDone(approve ? t('Connected. Returning to the app…') : t('Cancelled. Returning to the app…'));
      window.location.replace(r.redirect_url);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const local = info.redirect_kind !== 'web';
  const back = local ? info.redirect_host : realHost(info.redirect_host);
  const publisher = info.verified_identity && info.client_host && realHost(info.client_host);
  const host = <Box component="b" sx={{ overflowWrap: 'anywhere' }}>{back}</Box>;
  return (
    <>
      <Typography variant="h5" component="h1" align="center" sx={{ fontWeight: 600, overflowWrap: 'anywhere', textWrap: 'balance' }}>
        {tx('{name} wants to access your notes', { name: <bdi title={info.client_name}>{shortName(info.client_name)}</bdi> })}
      </Typography>
      <Typography align="center" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
        {tx('Signed in as {name}', { name: <b>@{user?.username}</b> })}
      </Typography>

      {/* Apps on this device get the same tonal warning as a revealed token, not a solid block. */}
      <Alert
        severity={local ? 'warning' : 'info'}
        icon={local ? <WarningAmberRounded /> : false}
        sx={{ mt: 2.5, borderRadius: '16px', ...(local ? {} : { bgcolor: 'action.hover', color: 'text.primary' }) }}
      >
        <Typography variant="body2" component="span">
          {info.redirect_kind === 'web'
            ? publisher && publisher !== back
              ? tx('Redirects to {host} (app published by {publisher}).', { host, publisher })
              : tx('Redirects to {host}.', { host })
            : info.redirect_kind === 'loopback'
              ? tx('This app runs on your computer ({host}). Continue only if you just started this connection, e.g. from Claude Code.', { host })
              : tx('This app runs on your device ({host}). Continue only if you just started this connection.', { host })}
        </Typography>
      </Alert>

      <Part title={t('Permissions')}>
        <ScopeSwitches scopes={asked.map((s) => s.scope)} chosen={chosen} onChange={setChosen} hints={HINT} disabled={busy} />
      </Part>
      {canLimit && (
        <Part title={t('Note access')}>
          <LabelLimit limit={limit} disabled={busy} />
        </Part>
      )}
      <Box sx={{ display: 'flex', gap: 1.25, mt: 2, color: 'text.secondary' }}>
        <LockOutlined fontSize="small" sx={{ mt: '2px' }} />
        <Typography variant="body2">
          {t("This app can't read locked notes, permanently delete notes or change your account.")}
        </Typography>
      </Box>

      {!info.ai_globally_enabled && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          {t('AI app access is turned off on this server. Ask your admin to turn it on.')}
        </Alert>
      )}
      {!info.ai_enabled && info.ai_globally_enabled && (
        <>
          <Divider sx={{ my: 2 }} />
          <SwitchRow
            title={t('Allow AI apps')}
            hint={t('You can turn this off in Settings.')}
            checked={enableAi}
            onChange={setEnableAi}
            disabled={busy}
          />
        </>
      )}
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {done && <Alert severity="success" sx={{ mt: 2 }}>{done}</Alert>}

      <Box sx={{ flex: 1 }} />
      <Stack direction="row" spacing={1.5} sx={{ mt: 3, justifyContent: 'flex-end' }}>
        <Button color="inherit" onClick={() => answer(false)} disabled={busy}>
          {t('Deny')}
        </Button>
        <Button
          variant="contained"
          onClick={() => answer(true)}
          disabled={busy || !info.ai_globally_enabled || (!info.ai_enabled && !enableAi)}
        >
          {t('Allow')}
        </Button>
      </Stack>
      <Typography variant="caption" color="textSecondary" align="center" sx={{ mt: 2, textWrap: 'balance' }}>
        {t('Disconnect any time in Settings › AI apps.')}
      </Typography>
    </>
  );
}

// /oauth/authorize?request=... : an AI app (e.g. Claude) asks to connect to this account.
export default function OAuthConsent() {
  const request = new URLSearchParams(location.search).get('request') || '';
  // Problems known before asking the server: framed by another site, or an incomplete link.
  const pageError =
    window.top !== window.self
      ? t("For security, this page can't be embedded in another site. Open it in its own tab.")
      : !request
        ? t('Sign-in link incomplete. Connect again from the app.')
        : '';
  const { data: info, error } = useLoad(!pageError, () => Api.oauthRequest(request), [request], {
    onError: (e) => (e.status === 0 ? t('Internet connection required') : e.message),
  });
  useEffect(() => {
    document.title = `${t('Connect app')} - Cloud Notepad`;
  }, []);

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'center', p: { xs: 0, sm: 3 }, bgcolor: 'background.default' }}>
      <Paper
        component="main"
        variant="outlined"
        sx={{ width: '100%', maxWidth: 480, p: { xs: 2.5, sm: 3.5 }, borderRadius: { xs: 0, sm: '28px' }, borderWidth: { xs: 0, sm: 1 }, display: 'flex', flexDirection: 'column' }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'center', mb: 2.5, mt: { xs: 2, sm: 0 } }}>
          <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 48, height: 48 }}>
            <EditNoteRounded />
          </Avatar>
          <Box sx={{ width: 32, borderTop: '2px dashed', borderTopColor: 'divider' }} />
          <Avatar sx={{ bgcolor: 'action.selected', color: 'text.primary', width: 48, height: 48 }}>
            <SmartToyOutlined />
          </Avatar>
        </Stack>
        {pageError || error ? (
          <Alert severity="error">{pageError || error}</Alert>
        ) : info ? (
          <Ask info={info} request={request} />
        ) : (
          <Stack spacing={1} sx={{ alignItems: 'center' }}>
            <Skeleton variant="text" sx={{ width: '70%', fontSize: 24 }} />
            <Skeleton variant="rounded" sx={{ width: '100%', height: 180, mt: 2 }} />
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
