import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, IconButton, Modal, Tooltip, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import { isOwnUpload } from '../../media';
import { focus } from '../../theme';
import { useLatest } from '../../useLatest';
import { num, t } from '../../i18n';
import { letterOf } from '../../keys';
import { useDownload } from '../useDownload';
import { fitted } from './geometry';
import { onPage, picturesOf, placeOf } from './pictures';
import { GAP, stageOf } from './stage';
import ShareButton from './ShareButton';
import Slide from './Slide';

const GROUND = 'rgba(22, 22, 22, .72)'; // under the buttons, which are to be seen on a white picture too

/**
 * The pictures of a note, one at a time over the whole screen, beginning with the one at `from` (an element on the page).
 * It takes them from the page itself (pictures.js), grows out of the picture there and goes back into it.
 *
 *   geometry.js  sizes, zoom and ends      stage.js  gestures and movement      Slide.jsx  one picture: its copy, its original
 */
export default function ImageViewer({ open, from, onClose }) {
  // (Another picture may be opened while the last one still flies back.)
  const [{ was, times }, setOpened] = useState({ was: open, times: 0 });
  if (was !== open) setOpened({ was: open, times: times + open });
  // (The class says that it is closed while it still flies back: src/backstack.js.)
  return (
    <Modal open={open} onClose={onClose} hideBackdrop closeAfterTransition disableRestoreFocus className={open ? undefined : 'MuiModal-hidden'} sx={open ? undefined : { pointerEvents: 'none' }}>
      <Viewer key={times} in={open} from={from} onClose={onClose} />
    </Modal>
  );
}

/** Black around the page too, where a browser colours its bars like the page. */
function darkBars() {
  const bars = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m, m.content]);
  for (const [m] of bars) m.content = '#000';
  return () => bars.forEach(([m, was]) => (m.content = was));
}

function Viewer({ in: open, from, onClose, onEnter, onExited, ref, ...modal }) {
  const root = useRef(null);
  const track = useRef(null);
  const stage = useRef(null);
  const [{ pictures, start }] = useState(() => picturesOf(from));
  const [at, setAt] = useState(start);
  const [rest, setRest] = useState({}); // { at, zoom }: the picture that stands still, once it does
  const [bare, setBare] = useState(false); // without the bar
  const [sizes, setSizes] = useState(() => pictures.map((p) => p.size));
  const [[W, H], setRoom] = useState([innerWidth, innerHeight]);
  const fit = (i) => sizes[i] && fitted(sizes[i], W, H);
  const page = useLatest({
    count: pictures.length,
    fit,
    onTurn: setAt,
    onRest: (i, zoom) => setRest({ at: i, zoom }),
    onTap: () => setBare((b) => !b),
    onClose,
  });
  const events = useLatest({ onEnter, onExited });

  useLayoutEffect(() => {
    const el = root.current;
    const lights = darkBars();
    const size = new ResizeObserver(() => setRoom([el.clientWidth, el.clientHeight]));
    size.observe(el);
    stage.current = stageOf(el, track.current, start, () => page.current);
    return () => {
      lights();
      size.disconnect();
      stage.current.stop();
    };
  }, [start, page]);

  // The one on the page (in the editor with its buttons) isn't seen while the same picture is here. (Not `visibility`: the
  // focus couldn't go back to its button or link then.)
  const back = useRef(null);
  const settled = rest.at != null;
  const hide = (picture) => {
    back.current?.();
    const img = onPage(picture);
    const el = img?.closest('.pic-node') || img?.parentElement;
    if (!el) return;
    el.style.opacity = 0;
    back.current = () => {
      el.style.opacity = '';
      back.current = null;
    };
  };
  useLayoutEffect(() => {
    if (settled) hide(pictures[at]);
  }, [settled, at, pictures]);
  useLayoutEffect(() => () => back.current?.(), []);

  // It comes and goes.
  const shown = useLatest(pictures[at]);
  useLayoutEffect(() => {
    if (!open) {
      stage.current.leave(placeOf(shown.current), () => back.current?.(), () => root.current && events.current.onExited?.());
      return undefined;
    }
    events.current.onEnter?.();
    // Its first frame has the picture in it, so nothing is seen of the change from the one on the page.
    const img = track.current.querySelector(`[data-i="${start}"] img`);
    let left = false;
    Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 120))]).then(() => {
      if (left) return;
      const place = img.naturalWidth ? placeOf(shown.current) : null;
      hide(shown.current);
      stage.current.enter(place);
    });
    return () => (left = true);
  }, [open, start, shown, events]);
  // The keyboard is on the page again as soon as it goes. (Not in a text or field on a phone: there that would bring it up. The
  // editor does it itself, or the picture that was selected in it would be a caret before it.)
  const was = useRef(null);
  useLayoutEffect(() => {
    was.current = document.activeElement;
    getSelection().removeAllRanges(); // (Safari types where the caret is in the note, whatever has the focus)
  }, []);
  useEffect(() => {
    const el = was.current;
    if (open || ((el.isContentEditable || el.matches('input, textarea')) && matchMedia('(pointer: coarse)').matches)) return;
    if (el.editor) el.editor.view.focus();
    else el.focus({ preventScroll: true });
  }, [open]);

  const now = fit(at);
  useLayoutEffect(() => stage.current.resize(W, H), [W, H, now?.w, now?.h]);

  const many = pictures.length > 1;
  const { src, name } = pictures[at];
  const own = isOwnUpload(src);
  const onDownload = useDownload();
  const onKeyDown = (e) => {
    const { go, zoom, look } = stage.current;
    const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const y = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    // (Chrome would take back what was typed last in the note behind it.)
    if ((e.ctrlKey || e.metaKey) && /^[zy]$/.test(letterOf(e))) e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (y) look(0, y);
    else if (x) {
      if (!look(x, 0)) go(x);
    }
    else if ('+='.includes(e.key)) zoom(1.5);
    else if ('-_'.includes(e.key)) zoom(1 / 1.5);
    else if (e.key === '0') zoom(0);
    else return;
    e.preventDefault();
  };
  const button = { color: 'inherit', onMouseDown: (e) => e.preventDefault() }; // (a click leaves the keys with the picture)
  const parts = { position: 'absolute', zIndex: 1 };
  const hiding = { transition: 'opacity var(--dur-short4)', ...(bare && { opacity: 0, pointerEvents: 'none' }) };
  return (
    <Box
      ref={(el) => {
        root.current = el;
        ref?.(el);
      }}
      role="dialog"
      aria-modal="true"
      aria-label={name || t('Image')}
      onKeyDown={onKeyDown}
      {...modal}
      sx={{
        position: 'absolute',
        inset: 0,
        height: 'var(--app-h)',
        overflow: 'hidden',
        color: '#fff',
        '--focus': focus('#fff'),
        outline: 'none',
        touchAction: 'none',
        userSelect: 'none',
        '&[data-zoomed]': { cursor: 'grab', '&:active': { cursor: 'grabbing' } },
      }}
    >
      <Box data-ground="" sx={{ position: 'absolute', inset: 0, bgcolor: '#000', opacity: 'var(--dark)' }} />
      <Box ref={track} sx={{ position: 'absolute', inset: 0 }}>
        {[at - 1, at, at + 1].map((i) => {
          // The neighbours load once this one stands.
          if (!pictures[i] || (i !== at && !settled)) return null;
          const front = i === rest.at;
          return (
            <Slide
              key={i}
              i={i}
              picture={{ ...pictures[i], size: sizes[i] }}
              left={i * (W + GAP)}
              fit={fit(i)}
              front={i === at}
              sharp={front && { zoom: rest.zoom, dpr: devicePixelRatio }}
              onSize={(n, size) => setSizes((all) => (String(all[n]) === String(size) ? all : all.map((s, k) => (k === n ? size : s))))}
            />
          );
        })}
      </Box>
      {/* (Only once it is dark enough to tell these buttons from those of the page. The Tab key brings them back.) */}
      <Box data-bar="" onFocus={() => setBare(false)} sx={{ opacity: 'calc(var(--dark) * 2 - 1)' }}>
        <Box
          sx={{
            ...parts,
            ...hiding,
            top: 0,
            left: 0,
            right: 0,
            display: 'flex',
            alignItems: 'center',
            minHeight: 64,
            pt: 'env(safe-area-inset-top)',
            pl: 'calc(4px + env(safe-area-inset-left))',
            pr: 'calc(4px + env(safe-area-inset-right))',
            bgcolor: GROUND,
          }}
        >
          <Tooltip title={t('Close')}>
            <IconButton {...button} aria-label={t('Close')} onClick={onClose}>
              <Close />
            </IconButton>
          </Tooltip>
          <Box aria-live="polite" sx={{ flex: 1, minWidth: 0, mx: 1 }}>
            <Typography component="h2" noWrap sx={{ fontWeight: 500, lineHeight: 1.4 }}>
              {name || t('Image')}
            </Typography>
            {many && (
              <Typography variant="body2" noWrap sx={{ color: 'rgba(255,255,255,.8)', fontVariantNumeric: 'tabular-nums' }}>
                {t('{n} of {total}', { n: num(at + 1), total: num(pictures.length) })}
              </Typography>
            )}
          </Box>
          {own ? (
            <>
              <ShareButton key={src} src={src} name={name} {...button} />
              <Tooltip title={t('Download')}>
                <IconButton {...button} component="a" href={`${src}?download=1`} aria-label={t('Download')} onClick={onDownload}>
                  <FileDownloadOutlined />
                </IconButton>
              </Tooltip>
            </>
          ) : (
            <Tooltip title={t('Open in browser')}>
              <IconButton {...button} component="a" href={src} target="_blank" rel="noopener noreferrer" aria-label={t('Open in browser')}>
                <OpenInNewRounded />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        {many &&
          [
            [-1, t('Previous picture'), ChevronLeft],
            [1, t('Next picture'), ChevronRight],
          ].map(([by, label, Icon]) => {
            const none = !pictures[at + by];
            return (
              <IconButton
                key={by}
                {...button}
                aria-label={label}
                aria-disabled={none}
                onClick={() => none || stage.current.go(by)}
                sx={{
                  ...parts,
                  ...hiding,
                  top: 'calc(50% - 24px)',
                  [by < 0 ? 'left' : 'right']: `calc(12px + env(safe-area-inset-${by < 0 ? 'left' : 'right'}))`,
                  bgcolor: GROUND,
                  '&:hover': { bgcolor: 'rgba(60, 60, 60, .8)' },
                  // A finger swipes. (Screen readers still find it there, and so does a keyboard.)
                  '@media (hover: none)': { '&:not(:focus-visible)': { opacity: 0, pointerEvents: 'none' } },
                  // (It still takes the clicks: whoever presses once too often would close it with that.)
                  '&[aria-disabled=true]': { opacity: 0, cursor: 'default' },
                }}
              >
                <Icon />
              </IconButton>
            );
          })}
      </Box>
    </Box>
  );
}
