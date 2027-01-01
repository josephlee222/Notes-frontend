import { useEffect, useMemo, useState } from 'react';
import { Box, CircularProgress, Dialog, IconButton, Typography, useMediaQuery } from '@mui/material';
import Close from '@mui/icons-material/Close';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { t } from '../../i18n';
import { DUR, EASE, transition, useMotionNav } from '../../motion';
import { useLatest } from '../../useLatest';
import { CustomIcon, missingConsent, noteMenuItems } from './info';
import { Consent } from './ModuleView';
import { SPINNER_DELAY, useModuleFrame } from './useModuleFrame';
import { useNoteHost } from './useNoteHost';

/**
 * Runs a custom module's note menu action (its "note_action" slot) on the open note. The action's page starts
 * out of sight: one that just does its work and closes (ui.close) only shows a small "working" line if it is
 * slow; one that says how tall it is (ui.resize, which the SDK does for pages with something to show) opens
 * in a dialog. onDone runs once it is over.
 */
export default function ModuleAction({ item: key, note, flush, refresh, onDone }) {
  const { user } = useAuth();
  const item = noteMenuItems(user).find((i) => i.key === key);
  const ask = !!item && missingConsent(item.info).length > 0;
  const [asked, setAsked] = useState(ask);
  if (ask && !asked) setAsked(true);
  const [height, setHeight] = useState(null);
  const [slow, setSlow] = useState(false);
  const [closing, setClosing] = useState(false);
  const done = useLatest(onDone);
  const open = !!item && !closing && (asked || height != null);
  // Closing: the dialog plays its exit first; without one it is over at once.
  const wasOpen = useLatest(open);
  const finish = useMemo(() => () => (wasOpen.current ? setClosing(true) : done.current()), [wasOpen, done]);
  const gone = !item;
  useEffect(() => {
    if (gone) done.current();
  }, [gone, done]);
  if (!item) return null;
  return (
    <>
      <Dialog
        open={open}
        keepMounted
        onClose={finish}
        fullWidth
        maxWidth="xs"
        aria-labelledby="module-action-title"
        slotProps={{ paper: { sx: { borderRadius: '28px' }, 'data-testid': 'module-action' }, transition: { onExited: () => closing && done.current() } }}
      >
        {ask ? (
          <Consent id={item.id} info={item.info} onCancel={finish} />
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pl: 3, pr: 1.5, pt: 2, pb: 1 }}>
              <CustomIcon info={item.info} fallback={ExtensionOutlined} sx={{ fontSize: 22 }} />
              <Typography id="module-action-title" variant="h6" component="h2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                {item.label}
              </Typography>
              <IconButton aria-label={t('Close')} onClick={finish}>
                <Close />
              </IconButton>
            </Box>
            <ActionFrame item={item} host={{ note, flush, refresh }} height={height} onHeight={setHeight} onSlow={setSlow} onFinish={finish} open={open} />
          </>
        )}
      </Dialog>
      {slow && !open && !closing && <Working label={item.label} />}
    </>
  );
}

function ActionFrame({ item, host, height, onHeight, onSlow, onFinish, open }) {
  const { toast } = useShell();
  const motionNav = useMotionNav();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const note = useNoteHost(host);
  const finish = useLatest(onFinish);
  const ui = useMemo(
    () => ({
      resize: (asked) => {
        const h = Math.min(Math.max(asked, 48), Math.max(window.innerHeight - 180, 160));
        onHeight(h);
        return h;
      },
      close: () => finish.current(),
      // Going somewhere else ends the action.
      openNote: (id) => {
        finish.current();
        motionNav.openNote(id, { search: window.location.search });
      },
      navigate: (to) => {
        finish.current();
        motionNav.go(to, 'forward');
      },
    }),
    [onHeight, finish, motionNav],
  );
  const { phase, question, frameKey, frameRef, frameProps } = useModuleFrame({ module: item, ui, needsHello: true, ...note });
  // 'ready' only means it said hello: it is still working until it shows something or closes.
  useEffect(() => {
    const spin = setTimeout(() => onSlow(true), SPINNER_DELAY);
    return () => clearTimeout(spin);
  }, [onSlow]);
  useEffect(() => {
    if (phase !== 'failed') return;
    toast(t("{name} didn't answer. Try again.", { name: item.info.name }));
    finish.current();
  }, [phase, toast, item.info.name, finish]);
  const shown = open && height != null;
  useEffect(() => {
    if (shown) frameRef.current?.focus();
  }, [shown, frameRef]);
  return (
    <Box sx={{ position: 'relative', height: height ?? 160, transition: reduced ? 'none' : transition('height', DUR.medium2, EASE.emphasizedDecelerate), overflow: 'hidden' }}>
      <Box component="iframe" key={frameKey} ref={frameRef} {...frameProps} sx={{ width: '100%', height: height ?? 160, bgcolor: 'transparent', opacity: shown ? 1 : 0, transition: transition('opacity', DUR.short4, EASE.standard) }} />
      {!shown && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          <CircularProgress size={28} aria-label={t('Opening {name}', { name: item.label })} />
        </Box>
      )}
      {question}
    </Box>
  );
}

/** A small line at the bottom while an action without a page of its own takes a moment. */
function Working({ label }) {
  return (
    <Box
      role="status"
      sx={{
        position: 'fixed',
        left: '50%',
        bottom: 96,
        zIndex: 'snackbar',
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.25,
        borderRadius: '99px',
        bgcolor: 'text.primary',
        color: 'background.paper',
        boxShadow: 3,
        transform: 'translateX(-50%)',
      }}
      className="anim-fade-in"
    >
      <CircularProgress size={16} color="inherit" />
      <Typography variant="body2">{label}…</Typography>
    </Box>
  );
}
