import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, CircularProgress, IconButton, Tooltip, Typography, useMediaQuery } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import FullScreenDialog from '../FullScreenDialog';
import { useDownload } from '../useDownload';
import { usePhone } from '../usePhone';
import PdfPage from './PdfPage';
import PdfPassword from './PdfPassword';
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

// Full-screen (phones, also held sideways) or large dialog PDF viewer: pages fit the width at 100%; zoom with
// the buttons, two-finger pinch, double tap, or Ctrl + wheel / trackpad pinch.
export default function PdfViewer({ open, onClose, url, name }) {
  const phone = usePhone();
  const low = useMediaQuery('(max-height: 480px)');
  const page = phone || low;
  const [at, setAt] = useState(null); // { page, total }
  const onDownload = useDownload();
  return (
    <FullScreenDialog
      open={open}
      onClose={onClose}
      page={page}
      bar
      bare
      title={name}
      subtitle={at && <span aria-live="polite">{t('Page {page} of {total}', { page: num(at.page), total: num(at.total) })}</span>}
      tools={
        <>
          <Tooltip title={t('Open in browser')}>
            <IconButton color="inherit" component="a" href={url} target="_blank" rel="noopener" aria-label={t('Open in browser')}>
              <OpenInNewRounded />
            </IconButton>
          </Tooltip>
          <Tooltip title={t('Download')}>
            <IconButton color="inherit" edge="end" component="a" href={`${url}?download=1`} aria-label={t('Download')} onClick={onDownload}>
              <FileDownloadOutlined />
            </IconButton>
          </Tooltip>
        </>
      }
      maxWidth="lg"
      paperSx={{ overflow: 'hidden', bgcolor: 'surface.desk', ...(page ? { '--below': 'env(safe-area-inset-bottom)' } : { height: '90vh', border: ({ palette: { background, surface } }) => (surface.desk === background.default ? `1px solid ${surface.border}` : 0) }) }}
    >
      <Viewer key={url} url={url} name={name} onPage={setAt} />
    </FullScreenDialog>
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

function Viewer({ url, name, onPage }) {
  const { pdf, error, ask } = usePdf(url);
  const [ratios, setRatios] = useState(null);
  const [failed, setFailed] = useState(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const inView = useRef(1); // the same, for the drawing
  const place = useRef(null); // what is at a third of the screen: the page { i }, and how far down it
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
    const ro = new ResizeObserver(([{ contentRect }]) => setSize({ width: Math.min(contentRect.width, 900), height: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ready = !!ratios && size.width > 0;
  const { zoomTo } = usePinchZoom({ scroller: box, content: inner, zoom, setZoom, min: MIN, max: MAX, enabled: ready });
  const step = (dir) => {
    const next = dir > 0 ? STEPS.find((z) => z > zoom + 0.01) : [...STEPS].reverse().find((z) => z < zoom - 0.01);
    if (next) zoomTo(next);
  };

  const total = pdf?.numPages;
  useEffect(() => {
    onPage(total ? { page, total } : null);
  }, [onPage, page, total]);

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
    // (Not while the phone is being turned: this can be heard after the height has changed, and before the pages have.)
    if (el.clientHeight === size.height) {
      const r = pages[lo].getBoundingClientRect();
      place.current = { i: lo, down: (line - r.top) / r.height };
    }
    inView.current = lo + 1;
    setPage(lo + 1);
  };
  // It stays there when the pages get another width: the phone was turned, or the window made smaller.
  useLayoutEffect(() => {
    const el = box.current;
    const r = place.current && inner.current?.firstChild.children[place.current.i].getBoundingClientRect();
    if (r) el.scrollTop += r.top + place.current.down * r.height - (el.getBoundingClientRect().top + el.clientHeight / 3);
  }, [size]);

  const pageWidth = size.width * zoom;
  return (
    <>
      <Box
        ref={scroller}
        role="region"
        aria-label={name}
        tabIndex={0}
        onScroll={onScroll}
        sx={{
          flex: 1,
          overflow: 'auto',
          py: 2,
          pl: 'max(16px, var(--edge-l))',
          pr: 'max(16px, var(--edge-r))',
          // We handle pinch ourselves; the browser keeps one-finger scrolling and its momentum.
          touchAction: 'pan-x pan-y',
          overscrollBehavior: 'contain',
          borderBottomLeftRadius: 'inherit',
          borderBottomRightRadius: 'inherit',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-2px' },
        }}
      >
        {ask ? (
          <PdfPassword ask={ask} />
        ) : err ? (
          <Typography role="alert" color="textSecondary" sx={{ mt: 4, textAlign: 'center' }}>
            {navigator.onLine ? t("Couldn't open PDF") : t("Couldn't open PDF while offline")}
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
            <Box sx={{ height: 'calc(72px + var(--below, 0px))' }} />
          </>
        )}
      </Box>
      {ready && !err && (
        <Box
          role="group"
          aria-label={t('Zoom')}
          onMouseDown={(e) => e.preventDefault()} // the pages keep the focus, and with it Page Down and the arrows
          sx={{ position: 'absolute', bottom: 'calc(16px + var(--below, 0px))', left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5, py: 0.25, borderRadius: 99, bgcolor: 'background.paper', boxShadow: 4 }}
        >
          <Tooltip title={t('Zoom out')}>
            <span>
              <IconButton size="small" aria-label={t('Zoom out')} disabled={zoom <= MIN + 0.001} onClick={() => step(-1)}>
                <RemoveRounded />
              </IconButton>
            </span>
          </Tooltip>
          <ButtonBase onClick={() => zoomTo(1)} aria-label={`${Math.round(zoom * 100)}% · ${t('Reset zoom')}`} sx={{ minWidth: 52, height: 32, borderRadius: 2, typography: 'body2', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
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
