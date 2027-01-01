// What the module said while it ran: console.log, mistakes with the place where they are, and what it asked of the app. The newest is at the bottom, and stays in sight.
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Collapse, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import ExpandMore from '@mui/icons-material/ExpandMore';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { dateText, t, tn } from 'notes-kit/react';
import { useLog } from './store.js';
import { viewOf } from './viewOf.js';

const COLOURS = { error: 'error.main', warn: 'warningText', call: 'text.secondary', note: 'text.secondary', log: 'text.primary' };

/** height: of the list when it is open; fill: as high as there is room. onGo(fields): to the place in the editor. */
export function Messages({ of: { store, project, settings, set }, onGo, height = 'clamp(88px, 19vh, 176px)', fill = false, sx }) {
  const all = useLog(store.log);
  const rows = settings.calls ? all : all.filter((r) => r.level !== 'call');
  const errors = store.log.errors;
  const open = settings.shown;
  const list = useRef(null);
  const end = useRef(true); // whether the newest is in sight
  useLayoutEffect(() => {
    if (end.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [rows, open]);
  return (
    <Box component="section" aria-label={t('Messages')} sx={[{ flex: 'none', borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden', ...(fill && { display: 'flex', flexDirection: 'column', alignSelf: open ? 'stretch' : 'flex-start' }) }, sx].flat()}>
      <Box sx={{ display: 'flex', alignItems: 'center', pr: 0.5, minHeight: 44 }}>
        <ButtonBase aria-expanded={open} onClick={() => set({ shown: !open })} sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1, minHeight: 44, pl: 2, borderRadius: '16px', '&.Mui-focusVisible': { outlineOffset: '-2px' } }}>
          <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>{t('Messages')}</Typography>
          {errors > 0 ? (
            <Box component="span" aria-label={tn(errors, '{n} mistake', '{n} mistakes')} sx={{ minWidth: 20, px: 0.75, borderRadius: '10px', bgcolor: 'error.main', color: 'background.paper', fontSize: '0.75rem', fontWeight: 700, lineHeight: '20px', textAlign: 'center' }}>{errors > 99 ? '99+' : errors}</Box>
          ) : (
            !open && rows.length > 0 && <Typography component="span" variant="caption" color="textSecondary">{rows.length}</Typography>
          )}
          <ExpandMore sx={{ fontSize: 20, color: 'text.secondary', transform: open ? 'none' : 'rotate(180deg)', transition: 'transform 200ms' }} />
        </ButtonBase>
        {open && rows.length > 0 && <Button size="small" onClick={store.log.clear}>{t('Clear')}</Button>}
      </Box>
      <Collapse in={open} timeout={fill ? 0 : 200} sx={fill && open ? { flex: 1, minHeight: 0, '& .MuiCollapse-wrapper, & .MuiCollapse-wrapperInner': { height: 1 } } : undefined}>
        <Box
          ref={list}
          tabIndex={rows.length ? 0 : undefined}
          role="log"
          onScroll={(e) => (end.current = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight < 24)}
          sx={{ height: fill ? 1 : height, overflowY: 'auto', overscrollBehavior: 'contain', pb: 1, '&:focus-visible': { outlineOffset: '-2px' } }}
        >
          {rows.length ? (
            rows.map((row, i) =>
              row.level === 'start' ? (i > 0 && i < rows.length - 1 && <Box key={row.id} role="separator" aria-label={t('It started again')} sx={{ mx: 2, my: 0.75, borderTop: 1, borderColor: 'divider' }} />) : <Row key={row.id} row={row} where={row.at && viewOf(project, row.at)} onGo={onGo} />)
          ) : (
            <Typography variant="body2" color="textSecondary" sx={{ px: 2, pt: 0.5 }}>
              {t("console.log() and mistakes show here, and what it asks of the app. The notes are made up: nothing here goes to yours.")}
            </Typography>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}

const Row = memo(
  function Row({ row: { level, text, more, at, time, times }, where, onGo }) {
    const [open, setOpen] = useState(false);
    const Sign = level === 'error' ? ErrorOutlineRounded : level === 'warn' ? WarningAmberRounded : null;
    const quiet = level === 'call' || level === 'note';
    return (
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, px: 2, py: 0.5, color: COLOURS[level] === 'warningText' ? (th) => (th.palette.mode === 'dark' ? '#ffb74d' : '#8a4b00') : COLOURS[level], ...(level === 'error' && { bgcolor: (th) => (th.palette.mode === 'dark' ? 'rgba(255, 121, 97, 0.08)' : 'rgba(211, 47, 47, 0.05)') }) }}>
        {Sign && <Sign sx={{ fontSize: 16, mt: '2px', flex: 'none' }} />}
        <Box sx={{ flex: 1, minWidth: 0, fontFamily: 'var(--mono)', fontSize: quiet ? '0.75rem' : '0.8125rem', lineHeight: 1.5 }}>
          <Box
            {...(more && { component: 'button', type: 'button', 'aria-expanded': open, onClick: () => setOpen(!open) })}
            sx={{ display: 'block', width: 1, p: 0, border: 0, background: 'none', font: 'inherit', color: 'inherit', textAlign: 'left', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...(more && { cursor: 'pointer', textDecoration: 'underline dotted', textUnderlineOffset: '3px', textDecorationColor: 'currentColor' }), ...(more && open && { textDecoration: 'none' }) }}
          >
            {more && open ? more : text}
          </Box>
          {where && (
            <ButtonBase onClick={() => onGo(where)} sx={{ font: 'inherit', fontSize: '0.75rem', color: 'primary.main', borderRadius: '6px', mx: -0.5, px: 0.5, minHeight: { xs: 32, sm: 22 }, '&:hover': { textDecoration: 'underline' } }}>
              {where.reveal.block ? t('Show the block') : `${at.file}:${at.line}`}
            </ButtonBase>
          )}
        </Box>
        {times > 1 && <Box component="span" aria-label={tn(times, '{n} time', '{n} times')} sx={{ flex: 'none', px: 0.75, borderRadius: '10px', bgcolor: 'action.hover', color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600, lineHeight: '20px' }}>×{times}</Box>}
        <Typography component="time" variant="caption" color="textSecondary" sx={{ flex: 'none', lineHeight: '20px', fontVariantNumeric: 'tabular-nums' }}>{dateText(time, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</Typography>
      </Box>
    );
  },
  // (A list of hundreds: one more in it draws only that one.)
  (a, b) => a.row === b.row && JSON.stringify(a.where) === JSON.stringify(b.where),
);
