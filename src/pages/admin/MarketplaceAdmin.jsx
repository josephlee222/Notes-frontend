import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, Stack, Typography } from '@mui/material';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Api } from '../../api';
import EmptyState from '../../components/EmptyState';
import FilterChip from '../../components/FilterChip';
import LoadMore from '../../components/LoadMore';
import Markdown from '../../components/Markdown';
import { useShell } from '../../components/shell';
import { dateOnly } from '../../format';
import { t, tn } from '../../i18n';
import { readReport } from '../../templateReports';
import { DUR, EASE, transition } from '../../motion';
import { usePagedList } from '../../usePagedList';
import ConfirmDialog from './ConfirmDialog';

/** What one person said about it: the reason, their own words, and when. */
function Report({ report }) {
  const { reason, text } = readReport(report.reason);
  return (
    <Box component="li" sx={{ display: 'flex', gap: 1.25, py: 0.5 }}>
      <FlagOutlined sx={{ fontSize: 18, mt: '1px', color: 'warning.main' }} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box sx={{ display: { sm: 'flex' }, alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {reason}
          </Typography>
          <Typography variant="caption" color="textSecondary" sx={{ whiteSpace: 'nowrap' }}>
            {dateOnly(report.created_at)}
          </Typography>
        </Box>
        {text && (
          <Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {text}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/** One template: what it is, what people said about it, and what can be done. */
function TemplateCard({ tpl, onLook, onHide, onShow, onDismiss, onDelete }) {
  const more = tpl.report_count - tpl.reports.length;
  return (
    <Card variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        {tpl.title}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        {[tpl.author_name && t('by {name}', { name: tpl.author_name }), tn(tpl.installs, '{n} install', '{n} installs'), dateOnly(tpl.created_at)].filter(Boolean).join(' · ')}
      </Typography>
      {tpl.reports.length > 0 && (
        <Box component="ul" aria-label={t('Reports')} sx={{ listStyle: 'none', p: 1.5, m: 0, mt: 1.5, borderRadius: '12px', bgcolor: 'action.hover' }}>
          {tpl.reports.map((r) => (
            <Report key={r.user_id} report={r} />
          ))}
          {more > 0 && (
            <Typography component="li" variant="body2" color="textSecondary" sx={{ pt: 0.5 }}>
              {tn(more, 'and {n} more', 'and {n} more')}
            </Typography>
          )}
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0, sm: 1 }, mt: 1, mx: -1, mb: -1, '& .MuiButton-root': { px: 1.25, minWidth: 0, minHeight: 40 } }}>
        <Button onClick={onLook}>{t('Look at it')}</Button>
        {tpl.hidden ? <Button onClick={onShow}>{t('Show again')}</Button> : <Button onClick={onHide}>{t('Hide')}</Button>}
        {!tpl.hidden && <Button onClick={onDismiss}>{t('Dismiss')}</Button>}
        <Button color="error" onClick={onDelete} sx={{ ml: 'auto' }}>
          {t('Delete')}
        </Button>
      </Box>
    </Card>
  );
}

/**
 * Admin › Marketplace: the templates that people reported, with the reasons, and what to do about each: hide it from
 * everyone, dismiss the reports, or delete it. Hidden ones have a list of their own, to show them again.
 *   onChange()   something was done, so the number of reports may be another one
 */
export default function MarketplaceAdmin({ onChange }) {
  const { toast } = useShell();
  const [hidden, setHidden] = useState(false);
  const [pages, list] = usePagedList(String(hidden), async (page) => {
    const r = await Api.adminTemplates({ reported: !hidden, hidden, page });
    return { items: r.templates, more: page * r.per_page < r.total };
  });
  // The template that is looked at, and the one to be deleted; they stay while their windows close.
  const [look, setLook] = useState({ open: false, tpl: null });
  const [doomed, setDoomed] = useState({ open: false, tpl: null });
  const box = useRef(null);
  const { items, error } = pages;

  // It is dealt with: gone from this list, and the keyboard goes on with the one after it.
  const done = (tpl) => {
    const at = items.findIndex((x) => x.id === tpl.id);
    flushSync(() => list.change((all) => all.filter((x) => x.id !== tpl.id)));
    box.current?.children[at]?.querySelector('button')?.focus({ preventScroll: true });
    onChange();
  };
  const change = async (tpl, body, said, undo) => {
    try {
      await Api.moderateTemplate(tpl.id, body);
      done(tpl);
      toast(said, undo && { label: t('Undo'), onClick: undo });
    } catch (e) {
      toast(e.message);
    }
  };
  const hide = (tpl) =>
    change(tpl, { hidden: true }, t('Hidden from the marketplace'), () =>
      Api.moderateTemplate(tpl.id, { hidden: false }).then(
        () => (list.again(), onChange()),
        (e) => toast(e.message),
      ),
    );

  return (
    <Box sx={{ p: 2, pb: 6, maxWidth: 720, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <FilterChip selected={!hidden} label={t('Reported')} onClick={() => setHidden(false)} />
        <FilterChip selected={hidden} label={t('Hidden')} onClick={() => setHidden(true)} />
      </Stack>
      {!items && error && <Alert severity="warning">{error.status === 0 ? t('The marketplace needs an internet connection.') : error.message}</Alert>}
      <Stack ref={box} spacing={1.5} sx={{ opacity: items && pages.busy === 'new' ? 0.5 : 1, transition: transition('opacity', DUR.short4, EASE.standard, pages.busy === 'new' ? 200 : 0) }}>
        {!items && !error && [0, 1].map((i) => <Skeleton key={i} variant="rounded" height={168} sx={{ borderRadius: '16px' }} />)}
        {(items || []).map((tpl) => (
          <TemplateCard
            key={tpl.id}
            tpl={tpl}
            onLook={() => setLook({ open: true, tpl })}
            onHide={() => hide(tpl)}
            onShow={() => change(tpl, { hidden: false, clear_reports: true }, t('Back in the marketplace'))}
            onDismiss={() => change(tpl, { clear_reports: true }, tn(tpl.report_count, 'Report dismissed', 'Reports dismissed'))}
            onDelete={() => setDoomed({ open: true, tpl })}
          />
        ))}
      </Stack>
      <LoadMore pages={pages} list={list} box={box} />
      {items?.length === 0 &&
        (hidden ? (
          <EmptyState icon={VisibilityOffOutlined} title={t('Nothing is hidden')} text={t('Templates you hide from the marketplace are kept here.')} sx={{ mt: 8 }} />
        ) : (
          <EmptyState good icon={FlagOutlined} title={t('No open reports')} text={t('When someone reports a template in the marketplace, it shows up here.')} sx={{ mt: 8 }} />
        ))}
      <Dialog open={look.open} onClose={() => setLook((l) => ({ ...l, open: false }))} fullWidth maxWidth="sm" aria-labelledby="look-title">
        <DialogTitle id="look-title" sx={{ overflowWrap: 'anywhere' }}>
          {look.tpl?.title}
        </DialogTitle>
        <DialogContent dividers>
          {look.tpl?.description && (
            <Typography color="textSecondary" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
              {look.tpl.description}
            </Typography>
          )}
          <Markdown>{look.tpl?.content || ''}</Markdown>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setLook((l) => ({ ...l, open: false }))}>
            {t('Close')}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={doomed.open}
        onClose={() => setDoomed((d) => ({ ...d, open: false }))}
        title={t('Delete “{title}”?', { title: doomed.tpl?.title || '' })}
        action={t('Delete')}
        color="error"
        run={async () => {
          await Api.deleteTemplate(doomed.tpl.id);
          done(doomed.tpl);
          toast(t('Removed from the marketplace'));
        }}
      >
        <Typography color="textSecondary">{t('It is gone from the marketplace for good. People who added it to their templates keep their copy.')}</Typography>
      </ConfirmDialog>
    </Box>
  );
}
