import { useEffect, useRef, useState } from 'react';
import { AppBar, Box, ButtonBase, CircularProgress, Dialog, IconButton, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import PdfPage from './PdfPage';
import { loadPdf, pageRatios } from './pdfDoc';
import usePinchZoom from './usePinchZoom';
import { num, t } from '../../i18n';

const MIN = 0.5;
const MAX = 4;
const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const GAP = 16; // px between pages at 100%; scales with the zoom so the layout stays proportional
const MAX_PAGES = 200;

// Full-screen (phones) or large dialog PDF viewer: pages fit the width at 100%; zoom with
// the buttons, two-finger pinch, double tap, or Ctrl + wheel / trackpad pinch.
export default function PdfViewer({ open, onClose, url, name }) {
  const phone = useMediaQuery('(max-width:599px)');
  const [pdf, setPdf] = useState(null);
  const [ratios, setRatios] = useState(null);
  const [err, setErr] = useState(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const box = useRef(null);
  const inner = useRef(null);

  // A new document (or reopening) starts at page 1, normal zoom, no error.
  const docKey = open ? url : null;
  const [seenDoc, setSeenDoc] = useState(docKey);
  if (seenDoc !== docKey) {
    setSeenDoc(docKey);
    if (docKey) {
      setZoom(1);
      setPage(1);
      setErr(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadPdf(url)
      .then(async (d) => {
        const r = await pageRatios(d, MAX_PAGES);
        if (!alive) return;
        setRatios(r);
        setPdf(d);
      })
      .catch((e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [open, url]);

  // Fit width: the scroll area's width less its padding, at most a comfortable reading width.
  useEffect(() => {
    if (!open || !pdf) return;
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth - 32, 900)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, pdf]);

  const ready = !!pdf && width > 0;
  const { zoomTo } = usePinchZoom({ scroller: box, content: inner, zoom, setZoom, min: MIN, max: MAX, enabled: open && ready });
  const step = (dir) => {
    const next = dir > 0 ? STEPS.find((z) => z > zoom + 0.01) : [...STEPS].reverse().find((z) => z < zoom - 0.01);
    if (next) zoomTo(next);
  };

  // Which page is in view, for the "Page 3 of 12" line.
  const onScroll = () => {
    const el = box.current;
    if (!el || !inner.current) return;
    const line = el.getBoundingClientRect().top + el.clientHeight / 3;
    let n = 1;
    for (const c of inner.current.children) {
      if (c.getBoundingClientRect().top <= line) n = +c.dataset.n;
      else break;
    }
    setPage(n);
  };

  const pageWidth = width * zoom;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      // The dialog is portalled, but React still bubbles its events to the note around the
      // attachment, where a tap means "start editing here" and would unmount the viewer.
      onClick={(e) => e.stopPropagation()}
      fullScreen={phone}
      fullWidth
      maxWidth="lg"
      slotProps={{ paper: { sx: { height: phone ? '100%' : '90vh', overflow: 'hidden', bgcolor: (theme) => (theme.palette.mode === 'dark' ? '#1b1b1b' : '#e4e4e4') } } }}
    >
      <AppBar position="static" elevation={0} color="inherit" sx={{ bgcolor: 'background.paper', zIndex: 1 }}>
        <Toolbar>
          <IconButton edge="start" aria-label={t('Close')} onClick={onClose}>
            <CloseRounded />
          </IconButton>
          <Box sx={{ ml: 1, flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            {pdf && (
              <Typography variant="caption" color="text.secondary" aria-live="polite">
                {t('Page {page} of {total}', { page: num(page), total: num(pdf.numPages) })}
              </Typography>
            )}
          </Box>
          <Tooltip title={t('Open in browser')}>
            <IconButton component="a" href={url} target="_blank" rel="noopener" aria-label={t('Open in browser')}>
              <OpenInNewRounded />
            </IconButton>
          </Tooltip>
          <Tooltip title={t('Download')}>
            <IconButton edge="end" component="a" href={`${url}?download=1`} aria-label={t('Download')}>
              <FileDownloadOutlined />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Box
        ref={box}
        onScroll={onScroll}
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 2,
          // We handle pinch ourselves; the browser keeps one-finger scrolling and its momentum.
          touchAction: 'pan-x pan-y',
          overscrollBehavior: 'contain',
        }}
      >
        {err ? (
          <Typography color="text.secondary" sx={{ mt: 4, textAlign: 'center' }}>
            {navigator.onLine ? t("Couldn't open this PDF.") : t("Couldn't open this PDF while offline.")}
          </Typography>
        ) : !ready ? (
          <Box sx={{ textAlign: 'center' }}>
            <CircularProgress sx={{ mt: 6 }} />
          </Box>
        ) : (
          <>
            {/* Everything in here is proportional to the zoom (page sizes and gaps), so the
                pinch can scale it and then commit without the point under the fingers moving. */}
            <Box ref={inner} sx={{ width: pageWidth, mx: 'auto', display: 'flex', flexDirection: 'column', gap: `${GAP * zoom}px` }}>
              {ratios.map((ratio, i) => (
                <Box key={i} data-n={i + 1} sx={{ boxShadow: 2, borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                  <PdfPage pdf={pdf} n={i + 1} width={pageWidth} ratio={ratio} lazy={i > 1} />
                </Box>
              ))}
            </Box>
            <Box sx={{ height: 72 }} />
          </>
        )}
      </Box>
      {ready && !err && (
        <Box
          role="group"
          aria-label={t('Zoom')}
          sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5, py: 0.25, borderRadius: 99, bgcolor: 'background.paper', boxShadow: 4 }}
        >
          <Tooltip title={t('Zoom out')}>
            <span>
              <IconButton size="small" aria-label={t('Zoom out')} disabled={zoom <= MIN + 0.001} onClick={() => step(-1)}>
                <RemoveRounded />
              </IconButton>
            </span>
          </Tooltip>
          <ButtonBase onClick={() => zoomTo(1)} aria-label={t('Reset zoom')} sx={{ minWidth: 52, height: 32, borderRadius: 2, typography: 'body2', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {Math.round(zoom * 100)}%
          </ButtonBase>
          <Tooltip title={t('Zoom in')}>
            <span>
              <IconButton size="small" aria-label={t('Zoom in')} disabled={zoom >= MAX - 0.001} onClick={() => step(1)}>
                <AddRounded />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      )}
    </Dialog>
  );
}
