import { useEffect, useRef, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Typography } from '@mui/material';
import Mic from '@mui/icons-material/Mic';
import Stop from '@mui/icons-material/Stop';
import { formatDate } from '../format';
import { t } from '../i18n';
import { reducedMotion } from '../motion';
import Ask from './Ask';
import { canRecord, createRecorder } from './recorder';
import { useUnsavedWork } from './useUnsavedWork';

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function fileFrom(blob) {
  const ext = (blob.type.includes('mp4') && 'm4a') || (blob.type.includes('ogg') && 'ogg') || 'webm';
  const date = formatDate(new Date(), { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const name = t('Voice note {date}', { date }).replace(/[/:]/g, '-');
  return new File([blob], `${name}.${ext}`, { type: blob.type.split(';')[0] });
}

const HINTS = {
  idle: () => t('Tap the microphone to start'),
  asking: () => t('Allow the microphone if your browser asks'),
  recording: () => t('Recording…'),
};

/** Records a voice note. onSave(file) gets it. */
export default function VoiceDialog({ open, onClose, onSave }) {
  const [state, setState] = useState('idle'); // idle | asking | recording | error
  const [secs, setSecs] = useState(0);
  const [take, setTake] = useState(null); // { blob, url }: the recording that isn't in the note yet
  const [question, setQuestion] = useState(null); // 'close' | 'again'
  const ring = useRef(null);
  const timer = useRef(null);
  const recorder = useRef(null);
  const showLevel = (level) => {
    if (!ring.current) return;
    if (reducedMotion()) ring.current.style.opacity = 0.25 + level / 2;
    else ring.current.style.transform = `scale(${1 + level * 0.8})`;
  };
  useEffect(() => (take ? () => URL.revokeObjectURL(take.url) : undefined), [take]);

  const gone = useRef(true); // the window was left while it recorded: what it has goes in the note
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  });
  const onEnd = (blob) => {
    clearInterval(timer.current);
    if (gone.current) {
      if (blob.size) onSaveRef.current(fileFrom(blob));
      return;
    }
    setState('idle');
    if (blob.size) setTake({ blob, url: URL.createObjectURL(blob) });
    else setQuestion(null); // stopped at once, before there was anything in it
  };
  const start = async () => {
    setQuestion(null);
    setState('asking');
    try {
      if (!canRecord()) throw new Error('No microphone or no recorder in this browser');
      recorder.current ??= createRecorder(showLevel);
      if (!(await recorder.current.start(onEnd))) return;
      setState('recording');
      setSecs(0);
      const t0 = Date.now();
      timer.current = setInterval(() => setSecs((Date.now() - t0) / 1000), 250);
    } catch {
      setState('error');
    }
  };
  const stop = () => recorder.current?.stop();

  const recording = state === 'recording';
  const has = recording || !!take;
  const ready = !!take && !recording && state !== 'asking'; // to be listened to and added
  // Everything as it is the next time it opens.
  const reset = () => {
    setQuestion(null);
    setTake(null);
    setState('idle');
    setSecs(0);
  };
  const finish = () => {
    reset();
    onClose();
  };
  const add = () => {
    const file = fileFrom(take.blob);
    finish();
    onSave(file);
  };
  /** Cancel, Back, Escape, a tap beside the window: the microphone stops, and a recording isn't dropped without asking. */
  const leave = () => {
    if (recording) stop();
    if (has) setQuestion('close');
    else finish();
  };

  useUnsavedWork({
    open,
    asks: has && !question,
    ask: leave,
    keep() {
      gone.current = true;
      recorder.current?.close(); // gives onEnd what it has
      if (take && !recording) onSave(fileFrom(take.blob));
      reset();
    },
  });
  useEffect(() => {
    if (!open) return undefined;
    gone.current = false;
    // The page itself goes. (Not when it is only out of sight: recording goes on with the screen off, where that is possible.)
    window.addEventListener('pagehide', stop);
    return () => window.removeEventListener('pagehide', stop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <Dialog open={open} onClose={leave} fullWidth maxWidth="xs">
        <DialogTitle>{t('Voice note')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }}>
            {state === 'error' && (
              <Typography color="error" align="center">
                {t("Couldn't use the microphone. Check that the app is allowed to use it.")}
              </Typography>
            )}
            {!ready && (
              <Box sx={{ position: 'relative', width: 96, height: 96 }}>
                <Box
                  ref={ring}
                  sx={{ position: 'absolute', inset: 0, borderRadius: '50%', bgcolor: 'primary.main', opacity: 0.25, transition: 'transform 80ms linear' }}
                />
                <IconButton
                  aria-label={recording ? t('Stop recording') : t('Start recording')}
                  onClick={recording ? stop : start}
                  disabled={state === 'asking'}
                  sx={{
                    position: 'absolute',
                    inset: 8,
                    bgcolor: 'accent.main',
                    color: 'accent.contrastText',
                    '&:hover': { bgcolor: 'primary.dark', color: '#fff' },
                    '&.Mui-disabled': { bgcolor: 'accent.main', color: 'accent.contrastText', opacity: 0.6 },
                  }}
                >
                  {recording ? <Stop fontSize="large" /> : <Mic fontSize="large" />}
                </IconButton>
              </Box>
            )}
            <Typography variant="h5" component="p" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {fmtTime(secs)}
            </Typography>
            {!ready && HINTS[state] && (
              <Typography role="status" align="center" color="textSecondary">
                {HINTS[state]()}
              </Typography>
            )}
            {ready && (
              <>
                <audio src={take.url} controls style={{ width: '100%' }} />
                <Button color="inherit" startIcon={<Mic />} onClick={() => setQuestion('again')}>
                  {t('Record again')}
                </Button>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={leave}>
            {t('Cancel')}
          </Button>
          <Button variant="contained" onClick={add} disabled={!ready}>
            {t('Add to note')}
          </Button>
        </DialogActions>
      </Dialog>
      <Ask open={open && question === 'close'} title={t('Keep this recording?')} text={t("It isn't in the note yet.")} onClose={() => setQuestion(null)}>
        <Button color="inherit" onClick={finish}>
          {t('Discard')}
        </Button>
        <Button variant="contained" onClick={add} disabled={!ready}>
          {t('Add to note')}
        </Button>
      </Ask>
      <Ask open={open && question === 'again'} title={t('Record again?')} text={t('The recording you have now is deleted.')} onClose={() => setQuestion(null)}>
        <Button color="inherit" onClick={() => setQuestion(null)}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={start}>
          {t('Record again')}
        </Button>
      </Ask>
    </>
  );
}
