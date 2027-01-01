// What the maker draws around the module in the preview: the app, as far as one sees it there. The module runs in a frame inside it (player.js).
import { useEffect, useState } from 'react';
import { Box, Button, ButtonBase, CircularProgress, IconButton, ThemeProvider, Typography } from '@mui/material';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import CodeOffOutlined from '@mui/icons-material/CodeOffOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import HourglassEmptyRounded from '@mui/icons-material/HourglassEmptyRounded';
import { Icon, t } from 'notes-kit/react';
import { NoteStage } from './NoteStage.jsx';
import { StageBar } from './StageBar.jsx';
import { viewOf } from './viewOf.js';

/** of: what usePreview() gives; wide: as on a computer; onGo(fields): to the place in the editor where something is. */
export function Stage({ of: preview, wide = false, onGo, sx }) {
  const { player, place, look, project, stage, lang } = preview;
  const { bar, press, focus, finds } = player;
  const frame = <Frame of={preview} onGo={onGo} />;
  return (
    <ThemeProvider theme={look}>
      <Box
        ref={stage}
        role="region"
        aria-label={t('The module, as people see it')}
        lang={player.run?.lang || (lang === 'x-long' ? project.language : lang)}
        sx={[{ position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0, bgcolor: 'background.default', color: 'text.primary', fontFamily: look.typography.fontFamily, colorScheme: look.palette.mode, '& iframe': { borderRadius: 'inherit' } }, sx].flat()}
      >
        {place === 'page' ? (
          <>
            <StageBar key={player.page} bar={bar} name={player.run?.label || project.name} finds={finds} wide={wide} press={press} focus={focus} />
            {frame}
          </>
        ) : (
          <NoteStage of={preview} wide={wide}>{frame}</NoteStage>
        )}
        <Waiting of={preview} onGo={onGo} />
        <Toast of={preview} />
      </Box>
    </ThemeProvider>
  );
}

/** The element that the frames go into, and what stands in for them when there is nothing to see. */
function Frame({ of: { player, project, place }, onGo }) {
  const { setBox, phase, failed, again, stop, run, waiting } = player;
  const where = failed?.at && viewOf(project, failed.at);
  return (
    <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, position: 'relative', width: 1, height: place === 'block' ? 1 : undefined }}>
      <Box ref={setBox} sx={{ position: 'absolute', inset: 0 }} />
      {phase === 'shown' && place === 'page' && run?.empty && (
        <Typography variant="body2" color="textSecondary" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', p: 4, pointerEvents: 'none' }}>
          {t('This screen is still empty. What you put on it in Layout shows here.')}
        </Typography>
      )}
      {(phase === 'starting' || phase === 'idle') && !waiting && <Spinner />}
      {phase === 'idle' && waiting && (
        <Says icon={CodeOffOutlined} title={t('Waiting for the code to be right')} text={waiting.text} small={place === 'block'} where={waiting.path && viewOf(project, { file: waiting.path, line: waiting.line, column: waiting.column })} {...{ onGo }} />
      )}
      {phase === 'failed' && (
        <Says icon={ErrorOutlineRounded} title={t("It didn't start")} text={failed?.text} small={place === 'block'} {...{ where, onGo }}>
          <Button size="small" color="inherit" onClick={() => again()}>{t('Try again')}</Button>
        </Says>
      )}
      {phase === 'stuck' && (
        <Says over icon={HourglassEmptyRounded} title={t("It doesn't answer any more")} text={t('Something in it takes very long, or goes round and round.')} small={place === 'block'}>
          <Button size="small" color="inherit" onClick={stop}>{t('Stop')}</Button>
          <Button size="small" variant="contained" onClick={() => again()}>{t('Run it again')}</Button>
        </Says>
      )}
      {phase === 'stopped' && (
        <Says icon={BlockOutlined} title={t('Stopped')} small={place === 'block'}>
          <Button size="small" variant="contained" onClick={() => again()}>{t('Run it again')}</Button>
        </Says>
      )}
    </Box>
  );
}

/** (Only when it takes a while.) */
const Spinner = () => (
  <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', '@keyframes late': { from: { opacity: 0 } }, animation: 'late 200ms linear 500ms backwards' }}>
    <CircularProgress size={28} aria-label={t('Loading')} />
  </Box>
);

/** What is the matter, over the place of the module. over: it is still there under this. */
export function Says({ icon, title, text, where, onGo, over, small, children }) {
  return (
    <Box role="status" sx={{ position: 'absolute', inset: 0, zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: small ? 0.5 : 1, p: small ? 1 : 3, textAlign: 'center', overflowY: 'auto', bgcolor: over ? 'background.default' : undefined, opacity: over ? 0.96 : 1 }}>
      {!small && (
        <Box sx={{ width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary', mb: 1, flex: 'none' }}>
          <Icon of={icon} sx={{ fontSize: 32 }} />
        </Box>
      )}
      <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>{title}</Typography>
      {text && <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 360, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: small ? 2 : 8, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{text}</Typography>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: small ? 0 : 1 }}>
        {where && onGo && <Button size="small" variant="contained" onClick={() => onGo(where)}>{t('Show me where')}</Button>}
        {children}
      </Box>
    </Box>
  );
}

/** While the code isn't right, or the new one didn't start, the last good one goes on under this line. */
function Waiting({ of: { player, project }, onGo }) {
  const { waiting, failed, phase } = player;
  const [closed, setClosed] = useState(null);
  const shows = phase === 'shown' || phase === 'stuck';
  const what = shows ? waiting || failed : null;
  const at = waiting ? { file: waiting.path, line: waiting.line, column: waiting.column } : failed?.at;
  const where = what && at && viewOf(project, at);
  if (!what || closed === what) return null;
  const words = (
    <Box component="span" sx={{ display: 'block', minWidth: 0, textAlign: 'left' }}>
      <Typography variant="body2" component="span" sx={{ display: 'block', fontWeight: 600, fontSize: '0.8125rem' }}>
        {waiting ? t('Waiting for the code to be right') : t("The newest one didn't start")}
      </Typography>
      <Typography variant="caption" color="textSecondary" component="span" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>
        {at && <Box component="span" sx={{ color: where ? 'primary.main' : undefined }}>{at.file}:{at.line}</Box>}
        {at && what.text && ' · '}
        {what.text}
      </Typography>
    </Box>
  );
  return (
    <Box
      role="status"
      sx={{ position: 'absolute', zIndex: 2, left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'center', minHeight: 48, pr: 0.5, borderRadius: '16px', bgcolor: 'background.paper', border: 1, borderColor: 'divider', boxShadow: '0 4px 16px rgba(0, 0, 0, 0.16)', '@keyframes rise': { from: { opacity: 0, transform: 'translateY(8px)' } }, animation: 'rise 200ms', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}
    >
      {where && onGo ? (
        <ButtonBase onClick={() => onGo(where)} sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', pl: 2, pr: 1, py: 1, borderRadius: '16px' }}>{words}</ButtonBase>
      ) : (
        <Box sx={{ flex: 1, minWidth: 0, pl: 2, pr: 1, py: 1 }}>{words}</Box>
      )}
      <IconButton aria-label={t('Close')} onClick={() => setClosed(what)} sx={{ width: 40, height: 40 }}><CloseRounded fontSize="small" /></IconButton>
    </Box>
  );
}

const STAYS = 3500;
/** A message of the app's. (Most of what made modules say is in their own page: toast() of their kit.) */
function Toast({ of: { toast } }) {
  const [gone, setGone] = useState(0);
  const n = toast?.n || 0;
  useEffect(() => {
    const timer = setTimeout(() => setGone(n), STAYS);
    return () => clearTimeout(timer);
  }, [n]);
  return (
    <Box role="status" sx={{ position: 'absolute', zIndex: 3, left: 16, right: 16, bottom: 16, pointerEvents: 'none' }}>
      {n > gone && (
        <Box key={n} sx={{ width: 'fit-content', maxWidth: 1, mx: 'auto', px: 2, py: 1.5, borderRadius: '16px', bgcolor: (th) => (th.palette.mode === 'dark' ? '#efefef' : '#2e2e2e'), color: (th) => (th.palette.mode === 'dark' ? '#1c1c1c' : '#ffffff'), typography: 'body2', overflowWrap: 'anywhere', boxShadow: 3, '@keyframes toast': { from: { opacity: 0, transform: 'translateY(12px)' } }, animation: 'toast 200ms', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
          {toast.text}
        </Box>
      )}
    </Box>
  );
}
