import { useCallback, useRef, useState } from 'react';
import { Box, Button, IconButton, Slider, Stack, Tooltip } from '@mui/material';
import Undo from '@mui/icons-material/Undo';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import AutoFixNormal from '@mui/icons-material/AutoFixNormal';
import { msg, t } from '../i18n';
import { COLOR_NAMES } from '../labels';
import Ask from './Ask';
import ColorDots from './ColorDots';
import FullScreenDialog from './FullScreenDialog';
import { fit, paint, paintAll, toPng, visible } from './drawing';
import { useUnsavedWork } from './useUnsavedWork';

const PENS = [
  { id: '#212121', name: msg('Black') },
  { id: '#ffb300', name: msg('Yellow') },
  { id: '#e53935', name: COLOR_NAMES.red },
  { id: '#1e88e5', name: COLOR_NAMES.blue },
  { id: '#43a047', name: COLOR_NAMES.green },
  { id: '#8e24aa', name: COLOR_NAMES.purple },
].map((pen) => ({ ...pen, css: pen.id }));
const density = () => window.devicePixelRatio || 1;

/** A sheet to draw on. onSave(file) gets the drawing as a picture. */
export default function DrawingDialog({ open, onClose, onSave }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  // The strokes that are done, already painted: with every move of the pen only the one being drawn is painted over them,
  // so the hundredth stroke is as quick as the first.
  const finished = useRef(null);
  const items = useRef([]); // see drawing.js
  const current = useRef(null); // the stroke being drawn, and the pointer that draws it
  const view = useRef({ width: 1, height: 1, scale: 1 });
  const frame = useRef(0);
  const saving = useRef(false);
  const [color, setColor] = useState(PENS[0].id);
  const [size, setSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [done, setDone] = useState({ steps: 0, strokes: 0 }); // what can be undone, and what is on the paper
  const [asking, setAsking] = useState(false);

  const show = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const ctx = canvas.current?.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(finished.current, 0, 0);
      const scale = view.current.scale * density();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (current.current) paint(ctx, current.current);
    });
  };
  const repaint = () => {
    const { width, height } = view.current;
    view.current.scale = fit(items.current, width, height);
    paintAll(finished.current, items.current, view.current.scale * density());
    show();
  };
  const count = () => setDone({ steps: items.current.length, strokes: visible(items.current).length });

  // The paper fills what room there is. When that changes (the phone is turned), all of the drawing stays in view.
  const measure = () => {
    const c = canvas.current;
    if (!c || !wrap.current) return;
    const { clientWidth: width, clientHeight: height } = wrap.current;
    if (!width || !height) return;
    view.current = { width, height, scale: 1 };
    finished.current ??= document.createElement('canvas');
    for (const sheet of [c, finished.current]) {
      sheet.width = Math.round(width * density());
      sheet.height = Math.round(height * density());
    }
    c.style.width = `${width}px`;
    c.style.height = `${height}px`;
    repaint();
  };
  // (A callback ref: the window's content is there a moment after `open`.)
  const observe = useCallback((el) => {
    wrap.current = el;
    const room = new ResizeObserver(measure);
    room.observe(el);
    return () => {
      room.disconnect();
      wrap.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it works with refs only
  }, []);

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [(e.clientX - r.left) / view.current.scale, (e.clientY - r.top) / view.current.scale];
  };
  const down = (e) => {
    if (current.current || (e.pointerType === 'mouse' && e.button)) return; // a second finger, or a palm
    canvas.current.setPointerCapture(e.pointerId);
    const { width, height, scale } = view.current;
    const pressure = e.pointerType === 'pen' && e.pressure ? 0.5 + e.pressure : 1;
    current.current = { pointer: e.pointerId, color, size: ((eraser ? size * 4 : size) * pressure) / scale, eraser, points: [point(e)], within: [width / scale, height / scale] };
    show();
  };
  const move = (e) => {
    if (current.current?.pointer !== e.pointerId) return;
    // All the places the pointer has been since the last event, not only where it is now: smoother curves.
    const all = e.nativeEvent.getCoalescedEvents?.() || [];
    current.current.points.push(...(all.length ? all : [e]).map(point));
    show();
  };
  const up = (e) => {
    if (current.current?.pointer !== e.pointerId) return;
    items.current.push(current.current);
    paint(finished.current.getContext('2d'), current.current); // (paintAll left it at the scale of the paper)
    current.current = null;
    show();
    count();
  };
  const undo = () => {
    items.current.pop();
    repaint();
    count();
  };
  const clear = () => {
    items.current.push({ clear: true });
    repaint();
    count();
  };

  const png = () => {
    const { width, height } = view.current;
    return toPng(items.current, width, height, density()).then((b) => b && new File([b], `${t('Drawing {number}', { number: Date.now() })}.png`, { type: 'image/png' }));
  };
  const reset = () => {
    items.current = [];
    current.current = null;
    setAsking(false);
    setEraser(false);
    setDone({ steps: 0, strokes: 0 });
  };
  const finish = () => {
    reset();
    onClose();
  };
  const save = async () => {
    if (saving.current) return; // a second tap while the picture is made
    saving.current = true;
    const file = await png().finally(() => (saving.current = false));
    if (!file) return;
    finish();
    onSave(file);
  };
  /** Back, Escape, X: a drawing isn't dropped without asking. */
  const leave = () => (done.strokes ? setAsking(true) : finish());

  useUnsavedWork({
    open,
    asks: done.strokes > 0 && !asking,
    ask: leave,
    keep() {
      if (visible(items.current).length) png().then((file) => file && onSave(file));
      reset();
    },
  });

  const pick = (c) => {
    setColor(c);
    setEraser(false);
  };

  return (
    <>
      <FullScreenDialog
        page
        bare
        open={open}
        onClose={leave}
        title={t('Drawing')}
        tools={
          <>
            <Tooltip title={t('Undo')}>
              <span>
                <IconButton color="inherit" aria-label={t('Undo')} disabled={!done.steps} onClick={undo}>
                  <Undo />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={t('Clear drawing')}>
              <span>
                <IconButton color="inherit" aria-label={t('Clear drawing')} disabled={!done.strokes} onClick={clear}>
                  <DeleteSweepOutlined />
                </IconButton>
              </span>
            </Tooltip>
          </>
        }
        action={{ label: t('Add'), onClick: save, disabled: !done.strokes }}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || !done.steps || current.current) return;
          e.preventDefault();
          undo();
        }}
      >
        <Box ref={observe} sx={{ flex: 1, minHeight: 0, position: 'relative', touchAction: 'none', bgcolor: '#fff', overflow: 'hidden' }}>
          <canvas ref={canvas} role="img" aria-label={t('Drawing')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: 'block', touchAction: 'none', cursor: 'crosshair' }} />
        </Box>
        <Stack direction="row" sx={{ alignItems: 'center', pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))', pl: 'calc(12px + var(--edge-l))', pr: 'calc(12px + var(--edge-r))', borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', columnGap: 0.5 }}>
          <ColorDots label={t('Pen colour')} colors={PENS} value={eraser ? null : color} onPick={pick} />
          <Tooltip title={t('Eraser')}>
            <IconButton aria-label={t('Eraser')} aria-pressed={eraser} onClick={() => setEraser(!eraser)} color={eraser ? 'primary' : 'default'}>
              <AutoFixNormal />
            </IconButton>
          </Tooltip>
          <Slider value={size} min={1} max={20} onChange={(_, v) => setSize(v)} aria-label={t('Pen size')} sx={{ flex: 1, minWidth: 100, maxWidth: 360, mx: 1.5 }} />
        </Stack>
      </FullScreenDialog>
      <Ask open={open && asking} title={t('Discard this drawing?')} text={t("It isn't in the note yet.")} onClose={() => setAsking(false)}>
        <Button color="inherit" onClick={finish}>
          {t('Discard')}
        </Button>
        <Button variant="contained" onClick={() => setAsking(false)}>
          {t('Keep drawing')}
        </Button>
      </Ask>
    </>
  );
}
