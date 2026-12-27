import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import EmptyState from '../../components/EmptyState';
import FilterChip from '../../components/FilterChip';
import LoadMore from '../../components/LoadMore';
import TopBar from '../../components/TopBar';
import Markdown from '../../components/Markdown';
import PreviewLines from '../../components/PreviewLines';
import { Api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { createNote, noteColor } from '../../notes';
import { sync } from '../../sync';
import { useOnline } from '../../hooks';
import { CATEGORIES } from '../../templateCategories';
import { DUR, EASE, transition } from '../../motion';
import { usePagedList } from '../../usePagedList';
import { categoryName } from './categories';
import { lazyDialog } from '../../lazyDialog';
import { t, tn } from '../../i18n';

const ReportTemplate = lazyDialog(() => import('../../components/ReportTemplate'));

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Marketplace({ embedded = false }) {
  const { user } = useAuth();
  const { toast } = useShell();
  const online = useOnline();
  const theme = useTheme();
  const full = useMediaQuery('(max-width:600px)');
  const [tab, setTab] = useState('browse');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('popular');
  // The template that is looked at; it stays while its window closes.
  const [look, setLook] = useState({ open: false, tpl: null });
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const grid = useRef(null);
  const { tpl: open } = look;
  const setOpen = (tpl) => setLook((l) => (tpl ? { open: true, tpl } : { ...l, open: false }));

  const load = async (page) => {
    const r = await (tab === 'mine' ? Api.myListings() : Api.marketplace({ q, category, sort, page }));
    return { items: r.templates || r.listings || [], more: r.page * r.per_page < r.total };
  };
  const [pages, list] = usePagedList(JSON.stringify([tab, q, category, sort]), load, q ? 300 : 0);
  const { items } = pages;
  const error = !items && pages.error && (pages.error.status === 0 ? t('The marketplace needs an internet connection.') : pages.error.message);

  const install = async (tpl) => {
    setBusy(true);
    try {
      const r = await Api.install(tpl.id);
      const serverNote = r?.note || (r?.is_template && r?.id && r.id !== tpl.id ? r : null);
      if (serverNote) await sync();
      else await createNote({ is_template: true, title: tpl.title, content: tpl.content, tags: tpl.tags || [], color: tpl.color || null });
      toast(t('Added "{title}" to your templates', { title: tpl.title }));
      setOpen(null);
      list.change((all) => all.map((x) => (x.id === tpl.id ? { ...x, installs: (x.installs || 0) + 1 } : x)));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (tpl) => {
    try {
      await Api.unpublish(tpl.id);
      toast(t('Removed from the marketplace'));
      setOpen(null);
      list.change((all) => all.filter((x) => x.id !== tpl.id));
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      {!embedded && <TopBar title={t('Templates')} />}
      <Box sx={{ p: 2, pb: 6, maxWidth: 960, mx: 'auto' }}>
        {(

          <Stack spacing={1.5} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder={t('Search templates')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
            />
            <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5, alignItems: 'center' }}>
              <FilterChip label={t('All')} selected={tab === 'browse' && !category} onClick={() => { setTab('browse'); setCategory(''); }} />
              {CATEGORIES.map((c) => (
                <FilterChip key={c} label={cap(categoryName(c))} selected={tab === 'browse' && category === c} onClick={() => { setTab('browse'); setCategory(c); }} />
              ))}
              <FilterChip label={t('Published by me')} selected={tab === 'mine'} onClick={() => setTab(tab === 'mine' ? 'browse' : 'mine')} />
              <Box sx={{ flex: 1 }} />
              <ToggleButtonGroup size="small" exclusive value={sort} onChange={(_, v) => v && setSort(v)} sx={{ flexShrink: 0 }}>
                <ToggleButton value="popular">{t('Popular')}</ToggleButton>
                <ToggleButton value="new">{t('New', { ctx: 'sort' })}</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        )}
        {tab === 'mine' && (
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            {t('To publish, go to the Mine tab and choose Publish on one of your templates.')}
          </Typography>
        )}
        {error && <Alert severity="warning">{error}</Alert>}
        <Box
          ref={grid}
          aria-busy={!!pages.busy}
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
            // What was found before stays until the new answer is here, only fainter when that takes a moment.
            opacity: items && pages.busy === 'new' ? 0.5 : 1,
            transition: transition('opacity', DUR.short4, EASE.standard, pages.busy === 'new' ? 300 : 0),
          }}
        >
          {!items && !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={130} sx={{ borderRadius: '16px' }} />)}
          {(items || []).map((tpl) => (
            <Card key={tpl.id} sx={tpl.color ? { bgcolor: noteColor(tpl.color, theme.palette.mode), borderColor: 'transparent' } : undefined}>
              <CardActionArea onClick={() => setOpen(tpl)} sx={{ height: '100%', display: 'flex' }}>
                <CardContent sx={{ flex: 1, minWidth: 0, alignSelf: 'stretch', display: 'flex', flexDirection: 'column' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {tpl.title}
                  </Typography>
                  <Box sx={{ minHeight: 40, mb: 1.5 }}>
                    {tpl.description ? (
                      <Typography variant="body2" color="textSecondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {tpl.description}
                      </Typography>
                    ) : (
                      <PreviewLines md={tpl.content} max={3} short />
                    )}
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ mt: 'auto', alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
                    {tpl.category && <Chip size="small" variant="outlined" label={cap(categoryName(tpl.category))} />}
                    {tpl.hidden && <Chip size="small" variant="outlined" color="warning" label={t('Hidden')} />}
                    <Typography variant="caption" color="textSecondary">
                      {tpl.author_name ? `${t('by {name}', { name: tpl.author_name })} · ` : ''}
                      {tn(tpl.installs || 0, '{n} install', '{n} installs')}
                    </Typography>
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Box>
        <LoadMore pages={pages} list={list} box={grid} />
        {items?.length === 0 && (
          <EmptyState
            good
            icon={StorefrontOutlined}
            title={tab === 'mine' ? t("You haven't published any templates yet") : q || category ? t('No templates match') : t('No shared templates yet')}
            text={
              tab === 'mine'
                ? t('In the Mine tab, choose Publish on one of your templates. Everyone on this server can then use it.')
                : q || category
                  ? t('Try other words or another category.')
                  : t('Templates that people on this server publish appear here. Share one of yours with Publish in the Mine tab.')
            }
            sx={{ mt: 8 }}
          />
        )}
      </Box>

      <Dialog open={look.open} onClose={() => setOpen(null)} fullWidth maxWidth="sm" fullScreen={full}>
        <DialogTitle>
          {open?.title}
          <Typography variant="body2" color="textSecondary">
            {open?.author_name ? `${t('by {name}', { name: open.author_name })} · ` : ''}
            {tn(open?.installs || 0, '{n} install', '{n} installs')}
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {open?.description && (
            <Typography color="textSecondary" sx={{ mb: 2 }}>
              {open.description}
            </Typography>
          )}
          <Box sx={{ p: 2, borderRadius: '12px', bgcolor: open?.color ? noteColor(open.color, theme.palette.mode) : 'action.hover' }}>
            <Markdown>{open?.content || ''}</Markdown>
          </Box>
        </DialogContent>
        <DialogActions>
          {open && (open.mine || user?.is_admin) && (
            <Button color="error" onClick={() => remove(open)} sx={{ mr: 'auto' }}>
              {t(open.mine ? 'Unpublish' : 'Remove')}
            </Button>
          )}
          {open && !open.mine && (
            <IconButton aria-label={t('Report template')} onClick={() => setReporting(true)} sx={{ mr: 'auto' }}>
              <FlagOutlined />
            </IconButton>
          )}
          <Button color="inherit" onClick={() => setOpen(null)}>
            {t('Close')}
          </Button>
          <Button variant="contained" startIcon={<DownloadOutlined />} disabled={busy || !online} onClick={() => install(open)}>
            {t('Get template')}
          </Button>
        </DialogActions>
      </Dialog>
      {open && <ReportTemplate key={open.id} template={open} open={reporting} onClose={() => setReporting(false)} />}
    </>
  );
}
