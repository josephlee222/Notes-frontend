import { useState } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import ExtensionOffOutlined from '@mui/icons-material/ExtensionOffOutlined';
import TopBar from '../components/TopBar';
import Page from '../components/Page';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { hasCjk } from '../cjk';
import { t } from '../i18n';
import { useEnterClass } from '../motion';
import { moduleManifest, moduleState, reasonText } from './state';
import { useModuleSwitch } from './useModuleSwitch';
import { CustomIcon, customEntry } from './custom/info';

// Shown instead of a module's page when someone opens it (a bookmark, an old link, another device)
// while the module is off. Turning it on here shows the page in place.
export default function ModuleOffPage({ id }) {
  const { user } = useAuth();
  const { toast } = useShell();
  const nav = useNavigate();
  const online = useOnline();
  const turnOn = useModuleSwitch();
  const [busy, setBusy] = useState(false);
  const enter = useEnterClass('anim-rise-in');
  const m = moduleManifest(id);
  const state = moduleState(user, id);
  // A custom module has no manifest here: its name, summary and icon come from the server.
  const custom = customEntry(user, id)?.custom;
  const name = m ? t(m.name) : custom?.name || id;
  const about = custom?.summary;
  const summary = m ? t('{text}.', { text: t(m.summary) }) : about && (/[.。！？!?]$/.test(about) ? about : `${about}${hasCjk(about) ? '。' : '.'}`);
  const Icon = m?.Icon || ExtensionOffOutlined;
  const why = reasonText(state);
  const canTurnOn = !!state && !state.locked;
  const go = async () => {
    setBusy(true);
    try {
      await turnOn(id, true);
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  };
  return (
    <Page header={<TopBar title={name} />}>
      <Box className={enter} sx={{ maxWidth: 420, mx: 'auto', px: 3, pt: 10, textAlign: 'center' }}>
        <Box
          sx={{
            width: 88,
            height: 88,
            mx: 'auto',
            borderRadius: '28px',
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'action.hover',
            color: 'text.secondary',
          }}
        >
          {custom && !m ? <CustomIcon info={custom} fallback={ExtensionOffOutlined} sx={{ fontSize: 44 }} /> : <Icon sx={{ fontSize: 44 }} />}
        </Box>
        <Typography variant="h6" sx={{ mt: 2.5, fontWeight: 600 }}>
          {t('{name} is turned off', { name })}
        </Typography>
        {summary && (
          <Typography color="textSecondary" sx={{ mt: 1 }}>
            {summary}
          </Typography>
        )}
        {why && (
          <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5, fontWeight: 500 }}>
            {why}
          </Typography>
        )}
        <Box sx={{ mt: 3, display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
          {canTurnOn && (
            <Button
              variant="contained"
              disableElevation
              disabled={busy || !online}
              onClick={go}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{ borderRadius: 99, px: 3 }}
            >
              {t('Turn on {name}', { name })}
            </Button>
          )}
          <Button color="inherit" onClick={() => nav('/settings?page=features')} sx={{ borderRadius: 99, px: 2 }}>
            {t('Features')}
          </Button>
        </Box>
        {canTurnOn && !online && (
          <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1.5 }}>
            {t('Connect to the internet to turn it on.')}
          </Typography>
        )}
      </Box>
    </Page>
  );
}
