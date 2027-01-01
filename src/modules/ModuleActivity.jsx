import { useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, IconButton, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import HistoryToggleOffRounded from '@mui/icons-material/HistoryToggleOffRounded';
import { Api } from '../api';
import FullScreenDialog from '../components/FullScreenDialog';
import { usePhone } from '../components/usePhone';
import { aside, msg, num, sentences, t, tn } from '../i18n';
import { DUR, EASE, transition } from '../motion';
import { useLoad } from '../useReset';
import { FILTERS, groupCalls, isProblem, methodWord, outcomeWord, weekSummary, when } from './activity';

const FILTER_WORDS = { all: msg('All'), changes: msg('Changes'), problems: msg('Problems') };
const problemCount = (n) => tn(n, '{n} problem', '{n} problems');

const rowsIn = {
  '@keyframes activityIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
  animation: `activityIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} both`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
};

const ICONS = { labels: LabelOutlined, storage: Inventory2Outlined, uploads: ImageOutlined, packages: ExtensionOutlined, gallery: GroupsOutlined, webhook: SendOutlined };

function Row({ row }) {
  const bad = isProblem(row.outcome, row.method);
  const why = outcomeWord(row.outcome, row.method);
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
        <Typography variant="caption" component="div" color={bad ? 'error' : 'textSecondary'} sx={{ overflowWrap: 'anywhere' }}>
          {why || (row.user ? t('For {name}', { name: row.user }) : t('For a removed account'))}
          {why && (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {' '}
              · {row.user || t('removed account')}
            </Box>
          )}
        </Typography>
      </Box>
      <Typography variant="caption" color="textSecondary" sx={{ pt: '2px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {when(row)}
      </Typography>
    </Box>
  );
}

/** What a custom module did through the app: the last 7 days in numbers and its newest calls, without note titles. */
export default function ModuleActivity({ open, onClose, module }) {
  const phone = usePhone();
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
    <FullScreenDialog
      open={open}
      onClose={onClose}
      title={t('{name} activity', { name: module?.name || '' })}
      tools={
        <Tooltip title={t('Refresh')}>
          <span>
            <IconButton color="inherit" aria-label={t('Refresh')} onClick={reload} disabled={!data && !error}>
              <RefreshRounded />
            </IconButton>
          </span>
        </Tooltip>
      }
      paperSx={phone ? undefined : { height: 720 }}
      data-testid="module-activity"
    >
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
            <Typography variant="body2">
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
                      <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {m.problems > 0 ? aside(num(m.count), problemCount(m.problems)) : num(m.count)}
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
                <Typography variant="caption" color="textSecondary" component="h3" sx={{ fontWeight: 600 }}>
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
          <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 2 }}>
            {sentences(calls.length >= 200 && t('The newest 200 calls.'), t("Calls are kept for {days} days. Note titles and text aren't logged.", { days: num(data.kept_days || 90) }))}
          </Typography>
        </Box>
      )}
    </FullScreenDialog>
  );
}
