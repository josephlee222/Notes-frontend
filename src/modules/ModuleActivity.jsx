import { useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogContent, IconButton, Skeleton, Stack, Tooltip, Typography, useMediaQuery } from '@mui/material';
import Close from '@mui/icons-material/Close';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import HistoryToggleOffRounded from '@mui/icons-material/HistoryToggleOffRounded';
import { Api } from '../api';
import { msg, num, t, tn } from '../i18n';
import { DUR, EASE, transition } from '../motion';
import { useLoad } from '../useReset';
import { FILTERS, groupCalls, methodWord, outcomeWord, weekSummary, when } from './activity';

const FILTER_WORDS = { all: msg('All'), changes: msg('Changes'), problems: msg('Problems') };
const problemCount = (n) => tn(n, '{n} problem', '{n} problems');

const rowsIn = {
  '@keyframes activityIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
  animation: `activityIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
};

const ICONS = { labels: LabelOutlined, storage: Inventory2Outlined, webhook: SendOutlined };

function Row({ row }) {
  const bad = row.outcome !== 'ok';
  const Icon = bad ? ErrorOutlineRounded : row.kind === 'write' ? EditNoteOutlined : ICONS[row.method.split('.')[0]] || VisibilityOutlined;
  return (
    <Box component="li" sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', py: 1 }}>
      <Icon fontSize="small" sx={{ mt: '2px', color: bad ? 'error.main' : row.kind === 'write' ? 'text.primary' : 'text.secondary' }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {methodWord(row.method)}
          {row.times > 1 && (
            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
              {' '}
              × {row.times}
            </Box>
          )}
        </Typography>
        <Typography variant="caption" component="div" color={bad ? 'error.main' : 'text.secondary'} sx={{ overflowWrap: 'anywhere' }}>
          {bad ? outcomeWord(row.outcome, row.method) : row.user ? t('For {name}', { name: row.user }) : t('For a removed account')}
          {bad && (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {' '}
              · {row.user || t('removed account')}
            </Box>
          )}
        </Typography>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ pt: '2px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {when(row)}
      </Typography>
    </Box>
  );
}

/** What a custom module did through the app: the last 7 days in numbers and its newest calls, without note titles. */
export default function ModuleActivity({ open, onClose, module }) {
  const phone = useMediaQuery('(max-width:599px)');
  const load = () => Api.moduleAudit(module.id).then((audit) => ({ of: module.id, ...audit }));
  const { data: loaded, error, reload } = useLoad(open && !!module, load, [module?.id]);
  // What was loaded stays while the dialog closes, but never shows under another module's name.
  const data = loaded?.of === module?.id ? loaded : undefined;
  const [filter, setFilter] = useState('all');
  const week = useMemo(() => weekSummary(data?.week), [data]);
  const calls = data?.calls;
  const counts = useMemo(() => Object.fromEntries(Object.entries(FILTERS).map(([k, f]) => [k, (calls || []).filter(f).length])), [calls]);
  // A filter with nothing left (another module, or a reload) falls back to All.
  const shown = counts[filter] ? filter : 'all';
  const days = useMemo(() => groupCalls((calls || []).filter(FILTERS[shown])), [calls, shown]);
  const most = week.methods[0]?.count || 1;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      aria-labelledby="module-activity-title"
      slotProps={{ paper: { sx: phone ? {} : { borderRadius: '28px', height: 'min(720px, calc(100% - 64px))' } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 3, pr: 1.5, pt: phone ? 'calc(12px + env(safe-area-inset-top))' : 2, pb: 1 }}>
        <Typography id="module-activity-title" variant="h6" component="h2" sx={{ flex: 1, minWidth: 0 }} noWrap>
          {t('{name} activity', { name: module?.name || '' })}
        </Typography>
        <Tooltip title={t('Refresh')}>
          <span>
            <IconButton aria-label={t('Refresh')} onClick={reload} disabled={!data && !error}>
              <RefreshRounded />
            </IconButton>
          </span>
        </Tooltip>
        <IconButton aria-label={t('Close')} onClick={onClose}>
          <Close />
        </IconButton>
      </Box>
      <DialogContent sx={{ pt: 0, px: 3, pb: 3 }} data-testid="module-activity">
        {error && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={reload}>
                {t('Try again')}
              </Button>
            }
          >
            {error}
          </Alert>
        )}
        {!data && !error && (
          <Stack spacing={1.5} aria-label={t('Loading')} aria-busy="true">
            <Skeleton variant="rounded" height={104} sx={{ borderRadius: '16px' }} />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rounded" height={40} sx={{ borderRadius: '8px' }} />
            ))}
          </Stack>
        )}
        {data && !calls.length && (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', color: 'text.secondary', pt: 6, gap: 1, ...rowsIn }}>
            <HistoryToggleOffRounded sx={{ fontSize: 48 }} />
            <Typography sx={{ color: 'text.primary', fontWeight: 600 }}>{t('No calls yet')}</Typography>
            <Typography variant="body2">{t('What {name} reads and changes for people is listed here once someone uses it.', { name: module?.name || '' })}</Typography>
          </Stack>
        )}
        {data && calls.length > 0 && (
          <Box sx={rowsIn}>
            <Box component="section" aria-label={t('Last 7 days')} sx={{ p: 2, borderRadius: '16px', bgcolor: 'action.hover' }}>
              <Typography variant="subtitle2">{t('Last 7 days')}</Typography>
              <Typography variant="body2" color="text.secondary">
                {week.total
                  ? [tn(week.total, '{n} call', '{n} calls'), tn(week.writes, '{n} change', '{n} changes'), week.problems ? problemCount(week.problems) : t('no problems')].join(' · ')
                  : t('No calls')}
              </Typography>
              {week.methods.length > 0 && (
                <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1.5, display: 'grid', gap: 1 }}>
                  {week.methods.map((m) => (
                    <Box component="li" key={m.method}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                        <Typography variant="caption">{methodWord(m.method)}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {num(m.count)}
                          {m.problems > 0 && ` (${problemCount(m.problems)})`}
                        </Typography>
                      </Box>
                      <Box sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: 'action.selected', overflow: 'hidden' }} aria-hidden>
                        <Box
                          sx={{
                            height: '100%',
                            borderRadius: 2,
                            bgcolor: 'primary.main',
                            transformOrigin: 'left',
                            transform: `scaleX(${Math.max(m.count / most, 0.01)})`,
                            transition: transition('transform', DUR.medium2, EASE.emphasized),
                          }}
                        />
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
            <Stack direction="row" spacing={1} role="group" aria-label={t('Show', { ctx: 'filter' })} sx={{ mt: 2.5 }}>
              {Object.keys(FILTERS).map((k) => (
                <Chip
                  key={k}
                  label={t(FILTER_WORDS[k])}
                  clickable
                  disabled={!counts[k]}
                  color={shown === k ? 'primary' : 'default'}
                  variant={shown === k ? 'filled' : 'outlined'}
                  aria-pressed={shown === k}
                  onClick={() => setFilter(k)}
                />
              ))}
            </Stack>
            <Box key={shown} sx={{ mt: 1, ...rowsIn }}>
              {days.map((d) => (
                <Box component="section" key={d.ago} aria-label={d.day} sx={{ mt: 1.5 }}>
                  <Typography variant="caption" color="text.secondary" component="h3" sx={{ fontWeight: 600 }}>
                    {d.day}
                  </Typography>
                  <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, '& > li + li': { borderTop: 1, borderColor: 'divider' } }}>
                    {d.rows.map((r) => (
                      <Row key={r.key} row={r} />
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 2 }}>
              {calls.length >= 200 && `${t('The newest 200 calls.')} `}
              {t("Calls are kept for {days} days. Note titles and text aren't logged.", { days: num(data.kept_days || 90) })}
            </Typography>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
