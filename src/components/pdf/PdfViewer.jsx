import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppBar, Box, ButtonBase, CircularProgress, Dialog, IconButton, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import PdfPage from './PdfPage';
import drawQueue from './drawQueue';
import { pageRatios, usePdf } from './pdfDoc';
import usePinchZoom from './usePinchZoom';
import { num, t } from '../../i18n';

const MIN = 0.5;
const MAX = 4;
const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const GAP = 16; // px between pages at 100%; scales with the zoom so the layout stays proportional
const NEAR = 600; // px above and below the screen in which pages are drawn before they come into view
const PIXELS = 24e6; // for all of the drawn pages together: about 100 MB

// Full-screen (phones) or large dialog PDF viewer: pages fit the width at 100%; zoom with
// the buttons, two-finger pinch, double tap, or Ctrl + wheel / trackpad pinch.
export default function PdfViewer({ open, onClose, url, name }) {
  const phone = useMediaQuery('(max-width:599px)');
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
      <Viewer key={url} url={url} name={name} onClose={onClose} />
    </Dialog>
  );
}

// All pages, each its full size from the start; only those near the screen are drawn, and they give
// their bitmap back when they are far away again. (An observer rather than sums over the scroll
// position: it also sees the pages move while two fingers zoom.)
const Pages = memo(function Pages({ pdf, ratios, width, gap, height, scroller, inView }) {
  const [near, setNear] = useState(() => new Set([1, 2]));
  const list = useRef(null);
  const [queue] = useState(() => drawQueue(() => inView.current));
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        setNear((was) => {
          const now = new Set(was);
          for (const e of es) now[e.isIntersecting ? 'add' : 'delete'](+e.target.dataset.n);
          return now;
        }),
      { root: scroller.current, rootMargin: `${NEAR}px 200px` },
    );
    for (const el of list.current.children) io.observe(el);
    return () => io.disconnect();
  }, [ratios, scroller]);
  // At a high zoom the pages share what there is. (More than the most there can be at this zoom: two fingers are zooming out.)
  const lowest = useMemo(() => Math.min(...ratios), [ratios]);
  const most = Math.ceil((height + 2 * NEAR) / (width * lowest)) + 1;
  const maxPixels = PIXELS / Math.max(most, near.size);
  return (
    <Box ref={list} sx={{ display: 'flex', flexDirection: 'column', '& > div': { boxShadow: 2, borderRadius: '4px', overflow: 'hidden', flexShrink: 0 } }} style={{ gap }}>
      {ratios.map((ratio, i) => (
        <div key={i} data-n={i + 1}>
          <PdfPage pdf={pdf} n={i + 1} width={width} ratio={ratio} draw={near.has(i + 1)} maxPixels={maxPixels} queue={queue} />
        </div>
      ))}
    </Box>
  );
});

function Viewer({ url, name, onClose }) {
  const { pdf, error } = usePdf(url);
  const [ratios, setRatios] = useState(null);
  const [failed, setFailed] = useState(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const inView = useRef(1); // the same, for the drawing
  const box = useRef(null);
  const inner = useRef(null);
  const err = error || failed;

  // The pages get the focus rather than the Close button, so that Page Down and the arrow keys work at once.
  const scroller = useCallback((el) => {
    box.current = el;
    el?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!pdf) return;
    let alive = true;
    pageRatios(pdf).then(
      (r) => alive && setRatios(r),
      (e) => alive && setFailed(e),
    );
    return () => {
      alive = false;
    };
  }, [pdf]);

  // Fit width: the scroll area's width less its padding, at most a comfortable reading width.
  useEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(() => setSize({ width: Math.min(el.clientWidth - 32, 900), height: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ready = !!ratios && size.width > 0;
  const { zoomTo } = usePinchZoom({ scroller: box, content: inner, zoom, setZoom, min: MIN, max: MAX, enabled: ready });
  const step = (dir) => {
    const next = dir > 0 ? STEPS.find((z) => z > zoom + 0.01) : [...STEPS].reverse().find((z) => z < zoom - 0.01);
    if (next) zoomTo(next);
  };

  // Which page is in view, for the "Page 3 of 12" line: the last one that starts above a third of the screen.
  const onScroll = () => {
    const el = box.current;
    const pages = inner.current?.firstChild.children;
    if (!pages) return;
    const line = el.getBoundingClientRect().top + el.clientHeight / 3;
    let [lo, hi] = [0, pages.length - 1];
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (pages[mid].getBoundingClientRect().top <= line) lo = mid;
      else hi = mid - 1;
    }
    inView.current = lo + 1;
    setPage(lo + 1);
  };

  const pageWidth = size.width * zoom;
  return (
    <>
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
        ref={scroller}
        role="region"
        aria-label={name}
        tabIndex={0}
        onScroll={onScroll}
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 2,
          // We handle pinch ourselves; the browser keeps one-finger scrolling and its momentum.
          touchAction: 'pan-x pan-y',
          overscrollBehavior: 'contain',
          borderBottomLeftRadius: 'inherit',
          borderBottomRightRadius: 'inherit',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-2px' },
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
            <Box ref={inner} sx={{ mx: 'auto' }} style={{ width: pageWidth }}>
              <Pages pdf={pdf} ratios={ratios} width={pageWidth} gap={GAP * zoom} height={size.height} scroller={box} inView={inView} />
            </Box>
            <Box sx={{ height: 72 }} />
          </>
        )}
      </Box>
      {ready && !err && (
        <Box
          role="group"
          aria-label={t('Zoom')}
          onMouseDown={(e) => e.preventDefault()} // the pages keep the focus, and with it Page Down and the arrows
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
    </>
  );
}
