import { useEffect, useRef, useState } from 'react';
import { AppBar, Box, CircularProgress, Dialog, IconButton, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha } from '@mui/material/styles';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FolderZipOutlined from '@mui/icons-material/FolderZipOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import SlideshowOutlined from '@mui/icons-material/SlideshowOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import CloseRounded from '@mui/icons-material/CloseRounded';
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

function PdfPage({ pdf, n, width }) {
  const ref = useRef(null);
  const [h, setH] = useState(width * 1.3);
  useEffect(() => {
    let task;
    let alive = true;
    pdf.getPage(n).then((page) => {
      if (!alive || !ref.current) return;
      const base = page.getViewport({ scale: 1 });
      const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2);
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
  }, [pdf, n, width]);
  return <canvas ref={ref} style={{ width, height: h, display: 'block', background: '#fff' }} aria-label={`Page ${n}`} />;
}

function PdfViewer({ open, onClose, url, name }) {
  const phone = useMediaQuery('(max-width:599px)');
  const [pdf, setPdf] = useState(null);
  const [err, setErr] = useState(null);
  const [width, setWidth] = useState(0);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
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
  const pages = pdf ? Math.min(pdf.numPages, 200) : 0;
  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth="lg" PaperProps={{ sx: { height: phone ? '100%' : '90vh', bgcolor: (t) => (t.palette.mode === 'dark' ? '#1b1b1b' : '#e9e9e9') } }}>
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
              <Typography variant="caption" color="text.secondary">
                {pdf.numPages} page{pdf.numPages > 1 ? 's' : ''}
              </Typography>
            )}
          </Box>
          <Tooltip title="Download">
            <IconButton component="a" href={`${url}?download=1`} aria-label="Download">
              <FileDownloadOutlined />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Box ref={box} sx={{ flex: 1, overflow: 'auto', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        {err ? (
          <Typography color="text.secondary" sx={{ mt: 4 }}>
            Couldn&apos;t open this PDF{navigator.onLine ? '' : ' while offline'}.
          </Typography>
        ) : !pdf || !width ? (
          <CircularProgress sx={{ mt: 6 }} />
        ) : (
          Array.from({ length: pages }, (_, i) => (
            <Box key={i} sx={{ boxShadow: 2, borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
              <PdfPage pdf={pdf} n={i + 1} width={width} />
            </Box>
          ))
        )}
      </Box>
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
