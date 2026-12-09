import { useEffect, useRef, useState } from 'react';
import { AppBar, Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, TextField, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import DriveFileRenameOutlineRounded from '@mui/icons-material/DriveFileRenameOutlineRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { alpha } from '@mui/material/styles';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FolderZipOutlined from '@mui/icons-material/FolderZipOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import SlideshowOutlined from '@mui/icons-material/SlideshowOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import { API_BASE } from '../config';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UPLOAD = new RegExp(`^(?:${esc(API_BASE)}|https://notes-api\\.cat2\\.link)/uploads/[0-9a-fA-F-]{36}\\.([a-z0-9]{2,5})$`);
const MEDIA = /^(jpg|jpeg|png|gif|webp|webm|ogg|oga|mp3|m4a|wav|aac|opus)$/;

// A link to a file uploaded to this app that isn't a picture or recording.
export function isAttachment(href, title) {
  const m = UPLOAD.exec(href || '');
  return !!m && (!MEDIA.test(m[1]) || /^attachment\b/.test(title || ''));
}

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Markdown for an uploaded attachment: [📎 name](url "attachment 1.2 MB")
export function attachmentMarkdown(res, file) {
  const name = (res.original_name || file?.name || 'file').replace(/[[\]\n]/g, ' ');
  return `[📎 ${name}](${res.url} "attachment ${formatSize(res.size)}")`;
}

const extOf = (href) => (UPLOAD.exec(href || '') || [])[1] || '';

function iconFor(ext) {
  if (ext === 'pdf') return <PictureAsPdfOutlined />;
  if (/^(zip|rar|7z|gz|tgz|tar|bz2|xz)$/.test(ext)) return <FolderZipOutlined />;
  if (/^(csv|tsv|xls|xlsx|ods|numbers)$/.test(ext)) return <TableChartOutlined />;
  if (/^(ppt|pptx|odp|key)$/.test(ext)) return <SlideshowOutlined />;
  if (/^(doc|docx|odt|rtf|txt|md|pages)$/.test(ext)) return <DescriptionOutlined />;
  return <InsertDriveFileOutlined />;
}

let pdfjs = null;
async function loadPdf(url) {
  if (!pdfjs) {
    const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    pdfjs = lib;
  }
  return pdfjs.getDocument({ url, isEvalSupported: false }).promise;
}

function PdfPage({ pdf, n, width, lazy = false }) {
  const ref = useRef(null);
  const [h, setH] = useState(width * 1.3);
  const [seen, setSeen] = useState(!lazy);
  // In the viewer, pages are drawn only once they come near the screen.
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '800px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    let task;
    let alive = true;
    pdf.getPage(n).then((page) => {
      if (!alive || !ref.current) return;
      const base = page.getViewport({ scale: 1 });
      // Sharp on high-density screens, but keep very large zooms from making huge canvases.
      const scale = Math.min((width / base.width) * Math.min(window.devicePixelRatio || 1, 2), 4000 / base.width);
      const vp = page.getViewport({ scale });
      const c = ref.current;
      c.width = vp.width;
      c.height = vp.height;
      setH((width * base.height) / base.width);
      task = page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp });
      task.promise.catch(() => {});
    });
    return () => {
      alive = false;
      task?.cancel();
    };
  }, [pdf, n, width, seen]);
  return <canvas ref={ref} data-page={n} style={{ width, height: h, display: 'block', background: '#fff' }} aria-label={`Page ${n}`} />;
}

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const clampZoom = (z) => Math.min(3, Math.max(0.5, z));

function PdfViewer({ open, onClose, url, name }) {
  const phone = useMediaQuery('(max-width:599px)');
  const [pdf, setPdf] = useState(null);
  const [err, setErr] = useState(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const box = useRef(null);
  const inner = useRef(null);
  const pinch = useRef(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setZoom(1);
    setPage(1);
    loadPdf(url).then((d) => alive && setPdf(d), (e) => alive && setErr(e));
    return () => {
      alive = false;
    };
  }, [open, url]);
  useEffect(() => {
    if (!open) return;
    const measure = () => box.current && setWidth(Math.min(box.current.clientWidth - 32, 900));
    const t = setTimeout(measure, 50);
    window.addEventListener('resize', measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [open]);

  // Zoom around a point on screen (the pinch centre, the pointer, or the middle of the view),
  // keeping what is under it in place.
  const zoomTo = (next, cx, cy) => {
    const el = box.current;
    next = clampZoom(next);
    if (!el || next === zoom) return;
    const r = el.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - r.left;
    const py = (cy ?? r.top + r.height / 2) - r.top;
    const k = next / zoom;
    const sx = (el.scrollLeft + px) * k - px;
    const sy = (el.scrollTop + py) * k - py;
    setZoom(next);
    requestAnimationFrame(() => el.scrollTo(sx, sy));
  };
  const step = (dir) => {
    const i = ZOOMS.findIndex((z) => z >= zoom - 0.001);
    const next = dir > 0 ? ZOOMS.find((z) => z > zoom + 0.001) : [...ZOOMS].reverse().find((z) => z < zoom - 0.001);
    zoomTo(next ?? ZOOMS[i] ?? zoom);
  };

  // Two-finger pinch on phones and tablets, Ctrl + wheel (and trackpad pinch) on computers.
  // While pinching, the pages are scaled with CSS and redrawn once the fingers lift.
  useEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e) => {
      if (e.touches.length === 2) pinch.current = { d: dist(e.touches), k: 1, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
    };
    const onMove = (e) => {
      const p = pinch.current;
      if (!p || e.touches.length !== 2) return;
      e.preventDefault();
      p.k = clampZoom((zoomRef.current * dist(e.touches)) / p.d) / zoomRef.current;
      if (inner.current) {
        inner.current.style.transformOrigin = `${p.cx - inner.current.getBoundingClientRect().left}px ${p.cy - inner.current.getBoundingClientRect().top}px`;
        inner.current.style.transform = `scale(${p.k})`;
      }
    };
    const onEnd = (e) => {
      const p = pinch.current;
      if (!p || e.touches.length) return;
      pinch.current = null;
      if (inner.current) inner.current.style.transform = '';
      zoomToRef.current(zoomRef.current * p.k, p.cx, p.cy);
    };
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomToRef.current(zoomRef.current * Math.exp(-e.deltaY / 200), e.clientX, e.clientY);
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [open, pdf, width]);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const zoomToRef = useRef(zoomTo);
  zoomToRef.current = zoomTo;

  // Which page is in view, for the "Page 3 of 12" line.
  const onScroll = () => {
    const el = box.current;
    if (!el || !inner.current) return;
    const mid = el.getBoundingClientRect().top + el.clientHeight / 3;
    let n = 1;
    for (const c of inner.current.querySelectorAll('canvas[data-page]')) {
      if (c.getBoundingClientRect().top <= mid) n = +c.dataset.page;
      else break;
    }
    setPage(n);
  };

  const pages = pdf ? Math.min(pdf.numPages, 200) : 0;
  const pageWidth = Math.round(width * zoom);
  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth="lg" slotProps={{ paper: { sx: { height: phone ? '100%' : '90vh', bgcolor: (t) => (t.palette.mode === 'dark' ? '#1b1b1b' : '#e4e4e4') } } }}>
      <AppBar position="static" elevation={0} color="inherit" sx={{ bgcolor: 'background.paper' }}>
        <Toolbar>
          <IconButton edge="start" aria-label="Close" onClick={onClose}>
            <CloseRounded />
          </IconButton>
          <Box sx={{ ml: 1, flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            {pdf && (
              <Typography variant="caption" color="text.secondary" aria-live="polite">
                Page {page} of {pdf.numPages}
              </Typography>
            )}
          </Box>
          <Tooltip title="Open in browser">
            <IconButton component="a" href={url} target="_blank" rel="noopener" aria-label="Open in browser">
              <OpenInNewRounded />
            </IconButton>
          </Tooltip>
          <Tooltip title="Download">
            <IconButton edge="end" component="a" href={`${url}?download=1`} aria-label="Download">
              <FileDownloadOutlined />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Box ref={box} onScroll={onScroll} sx={{ flex: 1, overflow: 'auto', p: 2, touchAction: 'pan-x pan-y' }}>
        {err ? (
          <Typography color="text.secondary" sx={{ mt: 4, textAlign: 'center' }}>
            Couldn&apos;t open this PDF{navigator.onLine ? '' : ' while offline'}.
          </Typography>
        ) : !pdf || !width ? (
          <Box sx={{ textAlign: 'center' }}>
            <CircularProgress sx={{ mt: 6 }} />
          </Box>
        ) : (
          <Box ref={inner} sx={{ width: 'max-content', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2, pb: 8 }}>
            {Array.from({ length: pages }, (_, i) => (
              <Box key={i} sx={{ boxShadow: 2, borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
                <PdfPage pdf={pdf} n={i + 1} width={pageWidth} lazy={i > 1} />
              </Box>
            ))}
          </Box>
        )}
      </Box>
      {pdf && !err && (
        <Box
          role="group"
          aria-label="Zoom"
          sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5, py: 0.25, borderRadius: 99, bgcolor: 'background.paper', boxShadow: 4 }}
        >
          <Tooltip title="Zoom out">
            <span>
              <IconButton size="small" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => step(-1)}>
                <RemoveRounded />
              </IconButton>
            </span>
          </Tooltip>
          <ButtonBase onClick={() => zoomTo(1)} aria-label="Reset zoom" sx={{ minWidth: 52, height: 32, borderRadius: 2, typography: 'body2', fontWeight: 600 }}>
            {Math.round(zoom * 100)}%
          </ButtonBase>
          <Tooltip title="Zoom in">
            <span>
              <IconButton size="small" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => step(1)}>
                <AddRounded />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      )}
    </Dialog>
  );
}

function PdfThumb({ url, onPages }) {
  const [pdf, setPdf] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadPdf(url).then(
      (d) => {
        if (!alive) return;
        setPdf(d);
        onPages?.(d.numPages);
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [url, onPages]);
  if (failed) return null;
  return (
    <Box component="span" sx={{ display: 'block', height: 180, overflow: 'hidden', bgcolor: (t) => alpha(t.palette.text.primary, 0.06), position: 'relative' }}>
      {pdf ? (
        <Box component="span" sx={{ display: 'flex', justifyContent: 'center', pt: 1.5 }}>
          <Box component="span" sx={{ boxShadow: 1 }}>
            <PdfPage pdf={pdf} n={1} width={240} />
          </Box>
        </Box>
      ) : (
        <CircularProgress size={24} sx={{ position: 'absolute', top: '50%', left: '50%', mt: '-12px', ml: '-12px' }} />
      )}
      <Box component="span" sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: (t) => `linear-gradient(transparent, ${t.palette.background.paper})` }} />
    </Box>
  );
}

// A file in a note: name, type and size, a download button and, for PDFs, a preview of the first page.
export default function Attachment({ href, title, children, compact = false }) {
  const [viewer, setViewer] = useState(false);
  const [pages, setPages] = useState(null);
  const ext = extOf(href);
  const pdf = ext === 'pdf';
  const label = (typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : '') || 'Attachment';
  const name = String(label).replace(/^📎\s*/, '');
  const size = (/^attachment\s+(.+)$/.exec(title || '') || [])[1];
  const meta = [ext.toUpperCase(), pages ? `${pages} page${pages > 1 ? 's' : ''}` : null, size].filter(Boolean).join(' · ');
  const openIt = (e) => {
    if (compact) return; // in note previews, a tap opens the note
    e.preventDefault();
    e.stopPropagation();
    if (pdf) setViewer(true);
    else window.open(`${href}?download=1`, '_blank', 'noopener');
  };
  return (
    <>
    <Box
      component="span"
      className="attachment"
      sx={{
        display: 'block',
        maxWidth: 420,
        my: 1,
        border: 1,
        borderColor: 'divider',
        borderRadius: '12px',
        overflow: 'hidden',
        bgcolor: 'background.paper',
        cursor: compact ? 'inherit' : 'pointer',
        '&:hover': compact ? {} : { borderColor: 'text.secondary' },
      }}
      role={compact ? undefined : 'button'}
      tabIndex={compact ? undefined : 0}
      aria-label={pdf ? `Open ${name}` : `Download ${name}`}
      onClick={openIt}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openIt(e)}
    >
      {pdf && !compact && <PdfThumb url={href} onPages={setPages} />}
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1 }}>
        <Box component="span" sx={{ display: 'flex', color: pdf ? '#d93025' : 'accent.main', '& svg': { fontSize: 28 } }}>
          {iconFor(ext)}
        </Box>
        <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'block' }}>
          <Typography component="span" sx={{ display: 'block', fontWeight: 500, fontSize: 15, lineHeight: 1.4, color: 'text.primary' }} noWrap>
            {name}
          </Typography>
          <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {meta}
          </Typography>
        </Box>
        {pdf && !compact && (
          <Tooltip title="Open">
            <IconButton size="small" aria-label={`Open ${name}`} onClick={openIt}>
              <OpenInFullRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {!compact && (
        <Tooltip title="Download">
          <IconButton size="small" component="a" href={`${href}?download=1`} aria-label={`Download ${name}`} onClick={(e) => e.stopPropagation()}>
            <FileDownloadOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        )}
      </Box>
    </Box>
    {pdf && <PdfViewer open={viewer} onClose={() => setViewer(false)} url={href} name={name} />}
    </>
  );
}

const ATT_LINK = /\[📎 ?([^\]\n]*)\]\((\S+?)(?: "attachment ([^"\n]*)")?\)/g;

// The files linked in a note's Markdown: [{ name, href, size, index, length }].
export function attachmentsIn(content) {
  const out = [];
  ATT_LINK.lastIndex = 0;
  let m;
  while ((m = ATT_LINK.exec(content || ''))) {
    if (isAttachment(m[2], m[3] != null ? `attachment ${m[3]}` : '')) out.push({ name: m[1], href: m[2], size: m[3] || '', index: m.index, length: m[0].length });
  }
  return out;
}

// In the editor, files show as chips under the text, with a menu to open, rename or remove them.
export function AttachmentStrip({ content, onChange, readOnly }) {
  const files = attachmentsIn(content);
  const [menu, setMenu] = useState(null); // { el, file }
  const [rename, setRename] = useState(null); // { file, value }
  if (!files.length) return null;
  const replace = (file, text) => {
    let start = file.index;
    let end = file.index + file.length;
    if (!text) {
      // Remove the whole line when the link was on its own.
      const ls = content.lastIndexOf('\n', start - 1) + 1;
      const le = content.indexOf('\n', end);
      const lineEnd = le < 0 ? content.length : le;
      if (!content.slice(ls, start).trim() && !content.slice(end, lineEnd).trim()) {
        start = ls;
        end = le < 0 ? lineEnd : lineEnd + 1;
      }
    }
    onChange(content.slice(0, start) + text + content.slice(end));
  };
  const md = (f, name) => `[📎 ${name.replace(/[[\]\n]/g, ' ').trim() || 'file'}](${f.href}${f.size ? ` "attachment ${f.size}"` : ''})`;
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="overline" color="text.secondary">
        Files
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
        {files.map((f, i) => {
          const ext = extOf(f.href);
          return (
            <Box
              key={`${f.href}-${i}`}
              component="button"
              type="button"
              onClick={(e) => setMenu({ el: e.currentTarget, file: f })}
              aria-label={`${f.name}, file options`}
              sx={(t) => ({
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                maxWidth: '100%',
                height: 36,
                pl: 1,
                pr: 1.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: '8px',
                bgcolor: 'transparent',
                color: 'text.primary',
                font: 'inherit',
                fontSize: 14,
                cursor: 'pointer',
                '&:hover': { bgcolor: alpha(t.palette.text.primary, 0.05) },
                '& svg': { fontSize: 20, color: ext === 'pdf' ? '#d93025' : 'accent.main' },
              })}
            >
              {iconFor(ext)}
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {f.name}
              </Box>
              {f.size && (
                <Box component="span" sx={{ color: 'text.secondary', fontSize: 12, flexShrink: 0 }}>
                  {f.size}
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          component="a"
          href={menu?.file.href ? `${menu.file.href}${extOf(menu.file.href) === 'pdf' ? '' : '?download=1'}` : undefined}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setMenu(null)}
        >
          <ListItemIcon>
            <OpenInNewRounded />
          </ListItemIcon>
          Open
        </MenuItem>
        {!readOnly && (
          <MenuItem
            onClick={() => {
              setRename({ file: menu.file, value: menu.file.name });
              setMenu(null);
            }}
          >
            <ListItemIcon>
              <DriveFileRenameOutlineRounded />
            </ListItemIcon>
            Rename
          </MenuItem>
        )}
        {!readOnly && (
          <MenuItem
            onClick={() => {
              replace(menu.file, '');
              setMenu(null);
            }}
          >
            <ListItemIcon>
              <DeleteOutlineRounded />
            </ListItemIcon>
            Remove from note
          </MenuItem>
        )}
      </Menu>
      <Dialog open={!!rename} onClose={() => setRename(null)} fullWidth maxWidth="xs">
        <DialogTitle>Rename file</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            variant="filled"
            label="Name"
            value={rename?.value || ''}
            onChange={(e) => setRename((r) => ({ ...r, value: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && rename?.value.trim()) {
                replace(rename.file, md(rename.file, rename.value));
                setRename(null);
              }
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRename(null)}>Cancel</Button>
          <Button
            disabled={!rename?.value.trim()}
            onClick={() => {
              replace(rename.file, md(rename.file, rename.value));
              setRename(null);
            }}
          >
            Rename
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// While a file uploads: where it will go, with progress.
export function UploadProgress({ upload }) {
  if (!upload) return null;
  const pct = Math.round((upload.pct || 0) * 100);
  return (
    <Box role="status" aria-live="polite" sx={{ mt: 2, maxWidth: 420, border: 1, borderColor: 'divider', borderRadius: '12px', px: 1.5, py: 1.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ display: 'flex', color: 'accent.main' }}>{iconFor((upload.name.split('.').pop() || '').toLowerCase())}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
            {upload.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {pct < 100 ? `Uploading ${pct}%` : 'Processing…'}
            {upload.n > 1 ? ` · ${upload.i + 1} of ${upload.n}` : ''}
            {upload.size ? ` · ${formatSize(upload.size)}` : ''}
          </Typography>
        </Box>
      </Box>
      <LinearProgress variant={pct < 100 ? 'determinate' : 'indeterminate'} value={pct} sx={{ mt: 1, borderRadius: 2, '& .MuiLinearProgress-bar': { bgcolor: 'accent.main' }, bgcolor: (t) => alpha(t.palette.text.primary, 0.08) }} />
    </Box>
  );
}
