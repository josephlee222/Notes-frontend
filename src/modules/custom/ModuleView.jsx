import { useEffect, useState } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import { Api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { useOnline } from '../../hooks';
import { t } from '../../i18n';
import { DUR, EASE, transition, useEnterClass } from '../../motion';
import { useLatest } from '../../useLatest';
import { iconFor, missingConsent } from './info';
import { permissionLong, permissionShort } from './words';
import { useModuleFrame } from './useModuleFrame';

// The parts every place a custom module shows is made of: a message in the middle, the question what it may
// do, and a frame that fills its container. Pages, side panels and menu actions use them; code blocks use
// Consent and have their own frame (ModuleBlock.jsx).

const PERMISSION_ICONS = {
  'notes.read': VisibilityOutlined,
  'notes.write': EditNoteOutlined,
  'labels.read': LabelOutlined,
  storage: StorageOutlined,
  uploads: AddPhotoAlternateOutlined,
  events: NotificationsActiveOutlined,
  webhooks: SendOutlined,
  network: PublicOutlined,
};

/** A module slot that fills its container: offline, asking for permission, or the module's frame. */
export function ModuleView({ module, onCancel, ...rest }) {
  const { id, info } = module;
  const online = useOnline();
  // Once open, a module stays open when the connection drops (its own calls then fail with a message).
  const [opened, setOpened] = useState(false);
  if (!online && !opened)
    return (
      <StateView Icon={CloudOffOutlined} title={t('Connect to the internet to use {name}', { name: info.name })}>
        {t("Modules made outside the app open only while you're online. Your notes are still here.")}
      </StateView>
    );
  // Without an address the server can't show it: its files are missing, after a restore from an old backup say.
  if (!info.base)
    return (
      <StateView Icon={ErrorOutlineRounded} title={t("{name} can't be opened right now", { name: info.name })}>
        {t('The server is missing its files. An admin can install it again in Admin › Features.')}
      </StateView>
    );
  if (missingConsent(info).length) return <Consent id={id} info={info} onCancel={onCancel} />;
  // Another package starts afresh, also one with the same version (each has an address of its own).
  return <ModuleFrame key={info.base} module={module} onReady={() => setOpened(true)} {...rest} />;
}

export function StateView({ Icon, title, children, actions }) {
  const enter = useEnterClass('anim-rise-in');
  return (
    <Box className={enter} sx={{ maxWidth: 440, mx: 'auto', px: 3, pt: { xs: 6, sm: 10 }, pb: 4, textAlign: 'center' }}>
      <Box sx={{ width: 88, height: 88, mx: 'auto', borderRadius: '28px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
        <Icon sx={{ fontSize: 44 }} />
      </Box>
      <Typography variant="h6" sx={{ mt: 2.5, fontWeight: 600 }}>
        {title}
      </Typography>
      {children && (
        <Typography component="div" color="textSecondary" sx={{ mt: 1 }}>
          {children}
        </Typography>
      )}
      {actions && <Box sx={{ mt: 3, display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>{actions}</Box>}
    </Box>
  );
}

/** First open (or an update that asks for more): say what the module wants to do, in plain words. */
export function Consent({ id, info, onCancel, onDone }) {
  const { updateUser } = useAuth();
  const { toast } = useShell();
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false); // updated while the question was on screen
  const missing = missingConsent(info);
  const again = (info.granted || []).length > 0;
  const Icon = iconFor(info, ExtensionOutlined);
  const allow = async () => {
    setBusy(true);
    try {
      const list = await Api.moduleConsent(id, true, missing);
      updateUser((u) => ({ ...u, modules: list }));
      onDone?.();
    } catch (e) {
      if (e.code === 'consent_changed') {
        // Nothing was allowed: ask again, with what the module wants now.
        updateUser((u) => ({ ...u, modules: e.data.modules }));
        setChanged(true);
      } else toast(e.message || t("Couldn't save that. Try again."));
      setBusy(false);
    }
  };
  return (
    <Box sx={{ height: '100%', overflowY: 'auto' }}>
      <StateView
        Icon={Icon}
        title={again || changed ? t('{name} has been updated', { name: info.name }) : t('Allow {name}?', { name: info.name })}
        actions={
          <>
            <Button color="inherit" onClick={onCancel} sx={{ borderRadius: 99, px: 2 }}>
              {t('Not now')}
            </Button>
            <Button
              variant="contained"
              disableElevation
              disabled={busy}
              onClick={allow}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{ borderRadius: 99, px: 3 }}
              data-testid="module-allow"
            >
              {t('Allow')}
            </Button>
          </>
        }
      >
        <span role="status">
          {changed
            ? t('This happened while you were reading. The new version would like to:')
            : again
              ? t('The new version would also like to:')
              : t('{name} was added by your admin. It would like to:', { name: info.name })}
        </span>
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, textAlign: 'left', display: 'grid', gap: 1 }}>
          {missing.map((p, i) => {
            const PIcon = PERMISSION_ICONS[p.split(':')[0]] || ExtensionOutlined;
            return (
              <Box
                component="li"
                key={p}
                sx={{
                  display: 'flex',
                  gap: 2,
                  alignItems: 'flex-start',
                  p: 1.5,
                  pr: 2,
                  borderRadius: '16px',
                  bgcolor: 'action.hover',
                  '@keyframes permIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
                  animation: `permIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} ${80 + i * 40}ms both`,
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                }}
              >
                <PIcon sx={{ mt: 0.25, color: 'text.primary' }} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    {permissionShort(p)}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    {t('{text}.', { text: permissionLong(p) })}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
        <Typography variant="body2" sx={{ mt: 2, color: 'text.primary' }}>
          {t('Allow only modules you trust: one that can read notes could also pass them on.')}
        </Typography>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
          {t('It runs apart from the app and never sees your password. You can take this back in Settings › Features.')}
        </Typography>
      </StateView>
    </Box>
  );
}

/** The module's page in a sandboxed frame that fills its container, fading in once the module is ready. */
function ModuleFrame({ module, onReady, ...host }) {
  const { info } = module;
  const { phase, slow, retry, frameKey, frameRef, frameProps } = useModuleFrame({ module, ...host });
  const ready = phase === 'ready';
  const told = useLatest(onReady);
  useEffect(() => {
    if (ready) told.current?.();
  }, [ready, told]);
  return (
    <>
      <Box
        component="iframe"
        key={frameKey}
        ref={frameRef}
        {...frameProps}
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          bgcolor: 'transparent',
          opacity: ready ? 1 : 0,
          transform: ready ? 'none' : 'translateY(8px)',
          transition: `${transition('opacity', DUR.medium2, EASE.standard)}, ${transition('transform', DUR.medium2, EASE.emphasizedDecelerate)}`,
          visibility: phase === 'failed' ? 'hidden' : 'visible',
          '@media (prefers-reduced-motion: reduce)': { transform: 'none', transition: transition('opacity', DUR.short2, EASE.linear) },
        }}
      />
      {phase === 'loading' && (
        <Box
          aria-live="polite"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            opacity: slow ? 1 : 0,
            transition: transition('opacity', DUR.medium1, EASE.standard),
          }}
        >
          <CircularProgress size={32} aria-label={t('Opening {name}', { name: info.name })} />
        </Box>
      )}
      {phase === 'failed' && (
        <Box sx={{ position: 'absolute', inset: 0, overflowY: 'auto' }}>
          <StateView
            Icon={ErrorOutlineRounded}
            title={t("{name} didn't open", { name: info.name })}
            actions={
              <Button variant="contained" disableElevation onClick={retry} sx={{ borderRadius: 99, px: 3 }}>
                {t('Try again')}
              </Button>
            }
          >
            {t('It may be having trouble, or the connection is slow.')}
          </StateView>
        </Box>
      )}
    </>
  );
}
