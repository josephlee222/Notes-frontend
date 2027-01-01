import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Alert, Box, Button, Card, InputAdornment, Skeleton, Stack, TextField, Typography } from '@mui/material';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import SearchIcon from '@mui/icons-material/Search';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import EmptyState from '../../components/EmptyState';
import FilterChip from '../../components/FilterChip';
import LoadMore from '../../components/LoadMore';
import { useShell } from '../../components/shell';
import { dateOnly } from '../../format';
import { msg, t, tn } from '../../i18n';
import { DUR, EASE, transition } from '../../motion';
import { readReport } from '../../templateReports';
import { useLatest } from '../../useLatest';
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

/** One thing: what it is, what people said about it, and what can be done. */
function ThingCard({ item, title, facts, text, look, heading, onHide, onShow, onDismiss, onDelete }) {
  const more = item.report_count - item.reports.length;
  return (
    <Card variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
      <Typography component={heading} variant="subtitle1" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
        {title}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>
        {facts.filter(Boolean).join(' · ')}
      </Typography>
      {text && (
        <Typography variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
          {text}
        </Typography>
      )}
      {item.reports.length > 0 && (
        <Box component="ul" aria-label={t('Reports')} sx={{ listStyle: 'none', p: 1.5, m: 0, mt: 1.5, borderRadius: '12px', bgcolor: 'action.hover' }}>
          {item.reports.map((r) => (
            <Report key={r.user_id} report={r} />
          ))}
          {more > 0 && (
            <Typography component="li" variant="body2" color="textSecondary" sx={{ pt: 0.5 }}>
              {tn(more, 'and {n} more', 'and {n} more')}
            </Typography>
          )}
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0, sm: 1 }, mt: 1, mx: -1, mb: -1, '& .MuiButton-root': { px: 1.25, minWidth: 0, minHeight: 44 } }}>
        <Button {...look}>{t('Look at it')}</Button>
        {item.hidden ? <Button onClick={onShow}>{t('Show again')}</Button> : <Button onClick={onHide}>{t('Hide')}</Button>}
        {!item.hidden && item.report_count > 0 && <Button onClick={onDismiss}>{t('Dismiss')}</Button>}
        <Button color="error" onClick={onDelete} sx={{ ml: 'auto' }}>
          {t('Delete')}
        </Button>
      </Box>
    </Card>
  );
}

const WHICH = { reported: msg('Reported'), hidden: msg('Hidden'), all: msg('All') };
/** Whether something is in the list that is chosen, after it was changed. */
const BELONGS = { reported: (item) => item.report_count > 0 && !item.hidden, hidden: (item) => item.hidden, all: () => true };

/**
 * What people share with everybody, for admins to look after: what was reported, with the reasons, and what to do about each: hide it from everyone, dismiss
 * the reports, or delete it. Hidden ones have a list of their own, to show them again.
 *   title       a heading, where there is more than one list on the page
 *   which       the lists there are, of 'reported', 'hidden' and 'all'
 *   search      what its search field is called; without it there is none
 *   load        ({ which, q, page }) -> { items: [{ id, hidden, report_count, reports }], more }
 *   change      (id, { hidden?, clear_reports? }) -> the item as it is then
 *   remove      (id)
 *   card        (item) -> { title, facts: […], text, look }; look: what the button that shows it gets
 *   words       { offline, hidden, back, removed (toasts), forGood (what deleting means), noneHidden }, and if there is more to say, reported and kept (below "No open reports" and below noneHidden)
 *   onChange()  something was done, so the number of reports may be another one
 */
export default function Moderation({ title, which: lists, search, load, change, remove, card, words, onChange }) {
  const { toast } = useShell();
  const [which, setWhich] = useState(lists[0]);
  const [q, setQ] = useState('');
  const [pages, list] = usePagedList(JSON.stringify([which, q]), (page) => load({ which, q, page }), q ? 300 : 0);
  const [doomed, setDoomed] = useState({ open: false, item: null }); // what is to be deleted; it stays while the window closes
  const box = useRef(null);
  const chips = useRef(null);
  const next = useRef(null); // where the keyboard goes on when that window has closed
  const chosen = useLatest(which);
  const { items, error } = pages;

  const goOn = (to) => to?.focus({ preventScroll: true });
  // (The window gives the focus back to the button that opened it, which has gone with its card.)
  useEffect(() => {
    if (doomed.open) return;
    goOn(next.current);
    next.current = null;
  }, [doomed.open]);
  // It is dealt with. What isn't of this list any more goes, and the keyboard goes on with the one after it, or with the last one.
  const done = (item, now) => {
    onChange();
    if (now && BELONGS[chosen.current](now)) return list.change((all) => all.map((x) => (x.id === item.id ? now : x)));
    const at = items.findIndex((x) => x.id === item.id);
    flushSync(() => list.change((all) => all.filter((x) => x.id !== item.id)));
    const cards = box.current?.children || [];
    const to = (cards[at] || cards[at - 1] || chips.current)?.querySelector('a, button, [aria-pressed="true"]');
    if (doomed.open) next.current = to;
    else goOn(to);
  };
  const update = async (item, body, said, undo) => {
    try {
      done(item, await change(item.id, body));
      toast(said, undo && { label: t('Undo'), onClick: undo });
    } catch (e) {
      toast(e.message);
      if (e.status === 404) list.again();
    }
  };
  const hide = (item) =>
    update(item, { hidden: true }, words.hidden, () =>
      change(item.id, { hidden: false }).then(
        () => (list.again(), onChange()),
        (e) => toast(e.message),
      ),
    );

  const empty = { sx: { mt: title ? 5 : 8, mb: title ? 2 : 0 } };
  return (
    <Box component="section" aria-label={title}>
      {title && (
        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
          {title}
        </Typography>
      )}
      {search && (
        <TextField
          size="small"
          fullWidth
          type="search"
          placeholder={search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          sx={{ mb: 1.5 }}
          slotProps={{ htmlInput: { 'aria-label': search }, input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
        />
      )}
      <Stack ref={chips} direction="row" spacing={1} sx={{ mb: 2 }}>
        {lists.map((one) => (
          <FilterChip key={one} selected={which === one} label={t(WHICH[one])} onClick={() => setWhich(one)} />
        ))}
      </Stack>
      {!items && error && <Alert severity="warning">{error.status === 0 ? words.offline : error.message}</Alert>}
      <Stack ref={box} spacing={1.5} sx={{ opacity: items && pages.busy === 'new' ? 0.5 : 1, transition: transition('opacity', DUR.short4, EASE.standard, pages.busy === 'new' ? 200 : 0) }}>
        {!items && !error && [0, 1].map((i) => <Skeleton key={i} variant="rounded" height={168} sx={{ borderRadius: '16px' }} />)}
        {(items || []).map((item) => (
          <ThingCard
            key={item.id}
            item={item}
            {...card(item)}
            heading={title ? 'h3' : 'h2'}
            onHide={() => hide(item)}
            onShow={() => update(item, { hidden: false, clear_reports: true }, words.back)}
            onDismiss={() => update(item, { clear_reports: true }, tn(item.report_count, 'Report dismissed', 'Reports dismissed'))}
            onDelete={() => setDoomed({ open: true, item })}
          />
        ))}
      </Stack>
      <LoadMore pages={pages} list={list} box={box} />
      {items?.length === 0 &&
        (q.trim() || which === 'all' ? (
          <EmptyState {...empty} icon={SearchOffRounded} title={t('No matches')} />
        ) : which === 'hidden' ? (
          <EmptyState {...empty} icon={VisibilityOffOutlined} title={words.noneHidden} text={words.kept} />
        ) : (
          <EmptyState {...empty} good icon={FlagOutlined} title={t('No open reports')} text={words.reported} />
        ))}
      <ConfirmDialog
        open={doomed.open}
        onClose={() => setDoomed((d) => ({ ...d, open: false }))}
        title={t('Delete “{title}”?', { title: doomed.item ? card(doomed.item).title : '' })}
        action={t('Delete')}
        color="error"
        onGone={list.again}
        run={async () => {
          await remove(doomed.item.id);
          done(doomed.item);
          toast(words.removed);
        }}
      >
        <Typography color="textSecondary">{words.forGood}</Typography>
      </ConfirmDialog>
    </Box>
  );
}
