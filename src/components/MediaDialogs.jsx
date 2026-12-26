import { useEffect, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Slider,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import Mic from '@mui/icons-material/Mic';
import Stop from '@mui/icons-material/Stop';
import Close from '@mui/icons-material/Close';
import Undo from '@mui/icons-material/Undo';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import AutoFixNormal from '@mui/icons-material/AutoFixNormal';
import { formatDate } from '../format';
import { COLOR_NAMES } from '../labels';
import { t } from '../i18n';
import { useResetOn } from '../useReset';

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function pickMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return types.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || '';
}

export function VoiceDialog({ open, onClose, onSave }) {
  const [state, setState] = useState('idle'); // idle | recording | done | error
  const [secs, setSecs] = useState(0);
  const [blob, setBlob] = useState(null);
  const [url, setUrl] = useState(null);
  const [level, setLevel] = useState(0);
  const rec = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);
  const raf = useRef(null);

  const cleanup = () => {
    clearInterval(timer.current);
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };
  // Closing starts over: stop the microphone, free the recording.
  useResetOn([open], () => {
    if (open) return;
    setState('idle');
    setSecs(0);
    setBlob(null);
    setUrl(null);
  });
  useEffect(() => {
    if (!open) cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => (url ? () => URL.revokeObjectURL(url) : undefined), [url]);

  const start = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const r = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const b = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setState('done');
        cleanup();
      };
      r.start(250);
      rec.current = r;
      setSecs(0);
      setState('recording');
      const t0 = Date.now();
      timer.current = setInterval(() => setSecs((Date.now() - t0) / 1000), 250);
      // simple input level meter
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream.current).connect(an);
      const data = new Uint8Array(an.fftSize);
      const tick = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(peak / 128);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setState('error');
    }
  };
  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  const save = () => {
    const ext = (blob.type.includes('mp4') && 'm4a') || (blob.type.includes('ogg') && 'ogg') || 'webm';
    const date = formatDate(new Date(), { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const name = t('Voice note {date}', { date }).replace(/[/:]/g, '-');
    onSave(new File([blob], `${name}.${ext}`, { type: blob.type.split(';')[0] }));
  };

  return (
    <Dialog open={open} onClose={state === 'recording' ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Voice note')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ alignItems: 'center', py: 2 }}>
          {state === 'error' && (
            <Typography color="error" align="center">
              {t("Couldn't use the microphone. Check that the app is allowed to use it.")}
            </Typography>
          )}
          {state !== 'done' && (
            <Box sx={{ position: 'relative', width: 96, height: 96 }}>
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                  opacity: 0.25,
                  transform: `scale(${1 + (state === 'recording' ? level * 0.8 : 0)})`,
                  transition: 'transform 80ms linear',
                }}
              />
              <IconButton
                aria-label={state === 'recording' ? t('Stop recording') : t('Start recording')}
                onClick={state === 'recording' ? stop : start}
                sx={{ position: 'absolute', inset: 8, bgcolor: 'accent.main', color: 'accent.contrastText', '&:hover': { bgcolor: 'primary.dark', color: '#fff' } }}
              >
                {state === 'recording' ? <Stop fontSize="large" /> : <Mic fontSize="large" />}
              </IconButton>
            </Box>
          )}
          <Typography variant="h5" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {fmtTime(secs)}
          </Typography>
          {state === 'idle' && <Typography color="text.secondary">{t('Tap the microphone to start')}</Typography>}
          {state === 'done' && url && <audio src={url} controls style={{ width: '100%' }} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        {state === 'done' && (
          <Button color="inherit" onClick={() => setState('idle')} sx={{ mr: 'auto' }}>
            {t('Record again')}
          </Button>
        )}
        <Button color="inherit" onClick={onClose} disabled={state === 'recording'}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" onClick={save} disabled={state !== 'done'}>
          {t('Add to note')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const PEN_COLORS = ['#212121', '#ffb300', '#e53935', '#1e88e5', '#43a047', '#8e24aa'];

export function DrawingDialog({ open, onClose, onSave }) {
  const canvas = useRef(null);
  const wrap = useRef(null);
  const strokes = useRef([]);
  const current = useRef(null);
  const [color, setColor] = useState(PEN_COLORS[0]);
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [count, setCount] = useState(0);
  useResetOn([open], () => {
    if (open) setCount(0);
  });

  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    for (const s of [...strokes.current, current.current].filter(Boolean)) {
      ctx.strokeStyle = s.eraser ? '#ffffff' : s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (!open) return;
    strokes.current = [];
    const fit = () => {
      const c = canvas.current;
      const w = wrap.current;
      if (!c || !w) return;
      const dpr = window.devicePixelRatio || 1;
      c.width = w.clientWidth * dpr;
      c.height = w.clientHeight * dpr;
      c.style.width = `${w.clientWidth}px`;
      c.style.height = `${w.clientHeight}px`;
      redraw();
    };
    const id = requestAnimationFrame(fit);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  const pos = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e) => {
    canvas.current.setPointerCapture(e.pointerId);
    const pressure = e.pointerType === 'pen' && e.pressure ? 0.5 + e.pressure : 1;
    current.current = { color, size: (eraser ? size * 4 : size) * pressure, eraser, pts: [pos(e)] };
    redraw();
  };
  const move = (e) => {
    if (!current.current) return;
    current.current.pts.push(pos(e));
    redraw();
  };
  const up = () => {
    if (!current.current) return;
    strokes.current.push(current.current);
    current.current = null;
    setCount(strokes.current.length);
  };

  const save = () => canvas.current.toBlob((b) => onSave(new File([b], `${t('Drawing {number}', { number: Date.now() })}.png`, { type: 'image/png' })), 'image/png');

  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <AppBar position="static">
        <Toolbar>
          <IconButton edge="start" color="inherit" onClick={onClose} aria-label={t('Close drawing')}>
            <Close />
          </IconButton>
          <Typography variant="h6" sx={{ flex: 1, ml: 1 }}>
            {t('Drawing')}
          </Typography>
          <IconButton
            color="inherit"
            aria-label={t('Undo stroke')}
            disabled={!count}
            onClick={() => {
              strokes.current.pop();
              setCount(strokes.current.length);
              redraw();
            }}
          >
            <Undo />
          </IconButton>
          <IconButton
            color="inherit"
            aria-label={t('Clear drawing')}
            disabled={!count}
            onClick={() => {
              strokes.current = [];
              setCount(0);
              redraw();
            }}
          >
            <DeleteSweepOutlined />
          </IconButton>
          <Button variant="contained" onClick={save} disabled={!count} sx={{ ml: 1 }}>
            {t('Add')}
          </Button>
        </Toolbar>
      </AppBar>
      <Box ref={wrap} sx={{ flex: 1, position: 'relative', touchAction: 'none', bgcolor: '#fff', overflow: 'hidden' }}>
        <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: 'block', touchAction: 'none' }} />
      </Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1.5, pb: 'calc(12px + env(safe-area-inset-bottom))', borderTop: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
        {PEN_COLORS.map((c) => (
          <Box
            key={c}
            role="button"
            aria-label={t('Pen colour {color}', { color: c })}
            onClick={() => {
              setColor(c);
              setEraser(false);
            }}
            sx={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              bgcolor: c,
              cursor: 'pointer',
              outline: !eraser && color === c ? '3px solid' : 'none',
              outlineColor: 'primary.main',
              outlineOffset: 2,
            }}
          />
        ))}
        <Tooltip title={t('Eraser')}>
          <IconButton aria-label={t('Eraser')} onClick={() => setEraser(!eraser)} color={eraser ? 'primary' : 'default'}>
            <AutoFixNormal />
          </IconButton>
        </Tooltip>
        <Slider value={size} min={1} max={20} onChange={(_, v) => setSize(v)} aria-label={t('Pen size')} sx={{ flex: 1, minWidth: 100, mx: 1 }} />
      </Stack>
    </Dialog>
  );
}

export function ColorDialog({ open, value, onClose, onSave, colors, mode }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Colour')}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, py: 1 }}>
          {[null, ...Object.keys(colors)].map((k) => (
            <Box key={k || 'none'} sx={{ textAlign: 'center' }}>
              <Box
                role="button"
                aria-label={k ? t(COLOR_NAMES[k]) : t('No colour')}
                onClick={() => onSave(k)}
                sx={{
                  width: 48,
                  height: 48,
                  mx: 'auto',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  bgcolor: k ? colors[k][mode === 'dark' ? 'dark' : 'light'] : 'background.paper',
                  border: '2px solid',
                  borderColor: (value || null) === k ? 'primary.main' : 'divider',
                }}
              />
              <Typography variant="caption">{k ? t(COLOR_NAMES[k]) : t('None', { ctx: 'colour' })}</Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          {t('Close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
