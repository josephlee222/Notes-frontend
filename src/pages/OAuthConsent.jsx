import { useEffect, useState } from 'react';
import { Alert, Avatar, Box, Button, Divider, List, ListItem, ListItemText, Paper, Skeleton, Stack, Switch, Typography } from '@mui/material';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Api } from '../api';
import { AlwaysIncluded } from '../components/AiSettings';
import { SCOPE_TEXT } from '../components/aiApps';
import { useAuth } from '../AuthContext';
import { msg, t, tx } from '../i18n';

const HINT = {
  'notes:read': msg('Search and read your notes, labels, comments and history'),
  'notes:write': msg('Create notes, edit them, add comments and set reminders. Every edit saves a version you can restore.'),
  'notes:trash': msg('Move notes to the trash. You can restore them for 30 days.'),
  'notes:share': msg('Share notes with people or create public links'),
};

// /oauth/authorize?request=... : an AI app (e.g. Claude) asks to connect to this account.
export default function OAuthConsent() {
  const { user } = useAuth();
  const request = new URLSearchParams(location.search).get('request') || '';
  const [info, setInfo] = useState(null);
  const [apiError, setError] = useState('');
  // Problems known before asking the server: framed by another site, or an incomplete link.
  const pageError =
    window.top !== window.self
      ? t('For your safety this page can’t be shown inside another site. Open it in its own tab.')
      : !request
        ? t('This sign-in link is incomplete. Go back to the app and try connecting again.')
        : '';
  const error = pageError || apiError;
  const [chosen, setChosen] = useState({});
  const [enableAi, setEnableAi] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  useEffect(() => {
    document.title = `${t('Connect an app')} · Cloud Notepad`;
    if (pageError) return;
    Api.oauthRequest(request)
      .then((r) => {
        setInfo(r);
        setChosen(Object.fromEntries(r.scopes.filter((s) => s.requested).map((s) => [s.scope, s.required || s.default])));
      })
      .catch((e) => setError(e.status === 0 ? t('Connecting an app needs an internet connection.') : e.message));
  }, [request, pageError]);

  const answer = async (approve) => {
    setBusy(true);
    setError('');
    try {
      const scopes = Object.entries(chosen).filter(([, on]) => on).map(([s]) => s);
      const r = await Api.oauthConsent({ request, approve, scopes, enable_ai: enableAi });
      setDone(approve ? t('Connected. Returning you to the app…') : t('Cancelled. Returning you to the app…'));
      window.location.replace(r.redirect_url);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const local = info?.redirect_kind !== 'web';
  const host = <b style={local ? undefined : { overflowWrap: 'anywhere' }}>{info?.redirect_host}</b>;
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'center', p: { xs: 0, sm: 3 }, bgcolor: 'background.default' }}>
      <Paper
        variant="outlined"
        sx={{ width: '100%', maxWidth: 480, p: { xs: 2.5, sm: 3.5 }, borderRadius: { xs: 0, sm: '28px' }, border: { xs: 0, sm: 1 }, borderColor: 'divider', display: 'flex', flexDirection: 'column' }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'center', mb: 2.5, mt: { xs: 2, sm: 0 } }}>
          <Avatar sx={{ bgcolor: 'accent.main', color: 'accent.contrastText', width: 48, height: 48 }}>
            <EditNoteRounded />
          </Avatar>
          <Box sx={{ width: 32, borderTop: 2, borderColor: 'divider', borderStyle: 'dashed' }} />
          <Avatar sx={{ bgcolor: 'action.selected', color: 'text.primary', width: 48, height: 48 }}>
            <SmartToyOutlined />
          </Avatar>
        </Stack>

        {!info && !error && (
          <Stack spacing={1} sx={{ alignItems: 'center' }}>
            <Skeleton variant="text" sx={{ width: '70%', fontSize: 24 }} />
            <Skeleton variant="rounded" sx={{ width: '100%', height: 180, mt: 2 }} />
          </Stack>
        )}

        {error && !info && <Alert severity="error">{error}</Alert>}

        {info && (
          <>
            <Typography variant="h5" align="center" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {t('{name} wants to use your notes', { name: info.client_name })}
            </Typography>
            <Typography align="center" color="text.secondary" sx={{ mt: 1 }}>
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
                  ? info.verified_identity && info.client_host && info.client_host !== info.redirect_host
                    ? tx("You'll be sent back to {host} (app published by {publisher}).", { host, publisher: info.client_host })
                    : tx("You'll be sent back to {host}.", { host })
                  : info.redirect_kind === 'loopback'
                    ? tx('This app runs on your own computer (it returns to {host}). Only continue if you just started connecting it, for example from Claude Code.', { host })
                    : tx('This is an app on your device ({host}). Only continue if you just started connecting it.', { host })}
              </Typography>
            </Alert>

            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5, fontWeight: 600 }}>
              {t('It will be able to')}
            </Typography>
            <List disablePadding sx={{ mx: -1 }}>
              {info.scopes
                .filter((s) => s.requested)
                .map((s) => (
                  <ListItem
                    key={s.scope}
                    sx={{ px: 1, alignItems: 'flex-start' }}
                    secondaryAction={
                      s.required ? (
                        <AlwaysIncluded />
                      ) : (
                      <Switch
                        edge="end"
                        checked={!!chosen[s.scope]}
                        disabled={s.required || busy}
                        onChange={(e) => setChosen({ ...chosen, [s.scope]: e.target.checked })}
                        slotProps={{ input: { 'aria-label': t(SCOPE_TEXT[s.scope] || s.label) } }}
                      />
                      )
                    }
                  >
                    <ListItemText primary={t(SCOPE_TEXT[s.scope] || s.label)} secondary={HINT[s.scope] && t(HINT[s.scope])} sx={{ pr: s.required ? 15 : 6 }} />
                  </ListItem>
                ))}
            </List>
            <Box sx={{ display: 'flex', gap: 1.25, mt: 1, color: 'text.secondary' }}>
              <LockOutlined fontSize="small" sx={{ mt: '2px' }} />
              <Typography variant="body2">
                {t("Locked notes stay private: they're encrypted with your PIN or passphrase, so no app can read them. It can't delete notes for good or change your account.")}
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
                <ListItem disablePadding secondaryAction={<Switch edge="end" checked={enableAi} onChange={(e) => setEnableAi(e.target.checked)} slotProps={{ input: { 'aria-label': t('Allow AI apps') } }} />}>
                  <ListItemText primary={t('Allow AI apps')} secondary={t('Turn on access for AI apps you connect. You can turn it off any time in Settings.')} sx={{ pr: 6 }} />
                </ListItem>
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
            <Typography variant="caption" color="text.secondary" align="center" sx={{ mt: 2 }}>
              {t('You can disconnect it any time in Settings › AI apps.')}
            </Typography>
          </>
        )}
      </Paper>
    </Box>
  );
}
