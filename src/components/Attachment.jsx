import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, CircularProgress, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import PdfPage from './pdf/PdfPage';
import { usePdf } from './pdf/pdfDoc';
import FileButton from './FileButton';
import { extOf, attachmentsIn, nameText } from './attachments';
import FileIcon from './FileIcon';
import { loadPdfViewer, useShell } from './shell';
import { useDownload } from './useDownload';
import { t, tn } from '../i18n';
import { lazyDialog } from '../lazyDialog';

const FileMenu = lazyDialog(() => import('./FileMenu'));

function FirstPage({ url, onPages, onError }) {
  const { pdf, error, ask } = usePdf(url);
  useEffect(() => {
    loadPdfViewer().catch(() => {}); // for a tap on it
  }, []);
  useEffect(() => {
    if (pdf) onPages(tn(pdf.numPages, '{n} page', '{n} pages'));
    if (ask) onPages(t('Password required'));
    if (error) onError();
  }, [pdf, error, ask, onPages, onError]);
  if (!pdf) return <Box component="span" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{ask ? <LockOutlined sx={{ fontSize: 40, color: 'text.secondary' }} /> : <CircularProgress size={24} />}</Box>;
  return (
    <Box component="span" sx={{ display: 'flex', justifyContent: 'center', pt: 1.5 }}>
      <Box component="span" sx={{ boxShadow: 1 }}>
        <PdfPage pdf={pdf} n={1} width={240} />
      </Box>
    </Box>
  );
}

// The top of the first page. The file is read when the card is about to come on screen: a note can hold many, and each
// is a download and a worker of its own.
function PdfThumb({ url, onPages }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  useEffect(() => {
    // (scrollMargin counts inside a page that scrolls by itself; where it isn't known the card is read once it is seen.)
    const io = new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && (setNear(true), io.disconnect()), { rootMargin: '400px', scrollMargin: '400px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  if (failed) return null;
  return (
    <Box ref={ref} component="span" aria-hidden sx={{ display: 'block', height: 180, overflow: 'hidden', bgcolor: (theme) => alpha(theme.palette.text.primary, 0.06), position: 'relative' }}>
      {near && <FirstPage url={url} onPages={onPages} onError={fail} />}
      <Box component="span" sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: (theme) => `linear-gradient(transparent, ${theme.palette.background.paper})` }} />
    </Box>
  );
}

const BUTTON = { width: 40, height: 40, zIndex: 1 };

// A file in a note: name, type and size, a download button and, for PDFs, a preview of the first page. Where the note can
// be changed (onRename and onRemove, see FileMenu) one button has a menu with all of it instead.
export default function Attachment({ href, title, children, compact = false, onRename, onRemove }) {
  // (The viewer is in the shell: turning a phone can build the note anew, beside the list, and it is to stay open then.)
  const { openPdf } = useShell();
  const onDownload = useDownload();
  const [pages, setPages] = useState(null); // in words
  const ext = extOf(href);
  const pdf = ext === 'pdf';
  const label = (typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : '') || t('Attachment');
  const name = String(label).replace(/^📎\s*/, '');
  const size = (/^attachment\s+(.+)$/.exec(title || '') || [])[1];
  const meta = [ext.toUpperCase(), pages, size].filter(Boolean).join(' · ');
  // (Not in note previews: there a tap opens the note.)
  const openIt = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (pdf) return openPdf(href, name);
    onDownload(e);
    if (navigator.onLine) window.open(`${href}?download=1`, '_blank', 'noopener');
  };
  return (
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
        position: 'relative',
        '&:hover': compact ? {} : { borderColor: 'text.secondary' },
      }}
    >
      {pdf && !compact && <PdfThumb key={href} url={href} onPages={setPages} />}
      {/* Over the card, under its own buttons: a button around those would hide them from a screen reader. */}
      {!compact && (
        <Box
          component="span"
          role="button"
          tabIndex={0}
          aria-label={pdf ? t('Open {name}', { name }) : t('Download {name}', { name })}
          onClick={openIt}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openIt(e)}
          sx={{ position: 'absolute', inset: 0, borderRadius: '11px', cursor: 'pointer', '--focus-offset': '-2px' }}
        />
      )}
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1 }}>
        <Box component="span" sx={{ display: 'flex', color: pdf ? '#d93025' : 'accent.main', '& svg': { fontSize: 28 } }}>
          <FileIcon ext={ext} />
        </Box>
        <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'block' }}>
          <Typography component="span" sx={{ display: 'block', fontWeight: 500, fontSize: '0.9375rem', lineHeight: 1.4, color: 'text.primary' }} noWrap>
            {name}
          </Typography>
          <Typography component="span" variant="caption" color="textSecondary" sx={{ display: 'block' }}>
            {meta}
          </Typography>
        </Box>
        {onRemove && <FileButton file={{ name, href }} onOpen={() => openPdf(href, name)} onRename={onRename} onRemove={onRemove} sx={{ mr: -1, zIndex: 1 }} />}
        {pdf && !compact && !onRemove && (
          <Tooltip title={t('Open')}>
            <IconButton sx={BUTTON} aria-label={t('Open {name}', { name })} onClick={openIt}>
              <OpenInFullRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {!compact && !onRemove && (
        <Tooltip title={t('Download')}>
          <IconButton sx={BUTTON} component="a" href={`${href}?download=1`} aria-label={t('Download {name}', { name })} onClick={onDownload}>
            <FileDownloadOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
        )}
      </Box>
    </Box>
  );
}

// In the editor, files show as chips under the text, with a menu to open, rename or remove them.
// onChange(content) gets the text with another name in it, onRemove(name, content) the text without the file.
export function AttachmentStrip({ content, onChange, onRemove, readOnly }) {
  const files = attachmentsIn(content);
  const [menu, setMenu] = useState(null); // { el, file }
  if (!files.length) return null;
  const put = (file, text) => {
    // (Where it is by now: someone else may have written something above it since the menu was opened.)
    const { index, length } = files.find((f) => f.href === file.href && f.index === file.index) || files.find((f) => f.href === file.href) || {};
    if (index == null) return content;
    let start = index;
    let end = index + length;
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
    return content.slice(0, start) + text + content.slice(end);
  };
  const md = (f, name) => `[📎 ${nameText(name)}](${f.href}${f.size ? ` "attachment ${f.size}"` : ''})`;
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="overline" color="textSecondary">
        {t('Files')}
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
              aria-label={t('{name}, file options', { name: f.name })}
              sx={(theme) => ({
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                maxWidth: '100%',
                minHeight: 36,
                pl: 1,
                pr: 1.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: '8px',
                bgcolor: 'transparent',
                color: 'text.primary',
                font: 'inherit',
                fontSize: '0.875rem',
                cursor: 'pointer',
                '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.05) },
                '& svg': { fontSize: 20, color: ext === 'pdf' ? '#d93025' : 'accent.main' },
              })}
            >
              <FileIcon ext={ext} />
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {f.name}
              </Box>
              {f.size && (
                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem', flexShrink: 0 }}>
                  {f.size}
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
      <FileMenu
        open={!!menu?.el}
        anchorEl={menu?.el}
        onClose={() => setMenu((m) => m && { ...m, el: null })}
        file={menu?.file}
        onRename={readOnly ? undefined : (name) => onChange(put(menu.file, md(menu.file, name)))}
        onRemove={readOnly ? undefined : () => onRemove(menu.file.name, put(menu.file, ''))}
      />
    </Box>
  );
}
