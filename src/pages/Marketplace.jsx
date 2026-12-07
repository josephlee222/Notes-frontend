import { useCallback, useEffect, useState } from 'react';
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
  Tab,
  Tabs,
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
import TopBar from '../components/TopBar';
import Markdown from '../components/Markdown';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { createNote, noteColor } from '../notes';
import { sync } from '../sync';
import { useOnline } from '../hooks';

export const CATEGORIES = ['work', 'personal', 'study', 'planning', 'other'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Marketplace() {
  const { user } = useAuth();
  const { toast } = useShell();
  const online = useOnline();
  const theme = useTheme();
  const full = useMediaQuery('(max-width:600px)');
  const [tab, setTab] = useState('browse');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('popular');
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    setItems(null);
    const req = tab === 'mine' ? Api.myListings() : Api.marketplace({ q, category, sort });
    req
      .then((r) => setItems(r.templates || r.listings || []))
      .catch((e) => setError(e.status === 0 ? 'The marketplace needs an internet connection.' : e.message));
  }, [tab, q, category, sort]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q, online]);

  const install = async (t) => {
    setBusy(true);
    try {
      const r = await Api.install(t.id);
      const serverNote = r?.note || (r?.is_template && r?.id && r.id !== t.id ? r : null);
      if (serverNote) await sync();
      else await createNote({ is_template: true, title: t.title, content: t.content, tags: t.tags || [], color: t.color || null });
      toast(`Added "${t.title}" to your templates`);
      setOpen(null);
      setItems((list) => list?.map((x) => (x.id === t.id ? { ...x, installs: (x.installs || 0) + 1 } : x)));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (t) => {
    try {
      await Api.unpublish(t.id);
      toast('Removed from the marketplace');
      setOpen(null);
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  const report = async (t) => {
    try {
      await Api.report(t.id, 'Inappropriate or spam');
      toast('Thanks, an admin will take a look');
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <TopBar title="Template marketplace" />
      <Box sx={{ p: 2, pb: 6, maxWidth: 960, mx: 'auto' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="browse" label="Browse" />
          <Tab value="mine" label="My published" />
        </Tabs>
        {tab === 'browse' && (
          <Stack spacing={1.5} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder="Search templates"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
            />
            <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5, alignItems: 'center' }}>
              <Chip label="All" color={!category ? 'primary' : 'default'} onClick={() => setCategory('')} />
              {CATEGORIES.map((c) => (
                <Chip key={c} label={cap(c)} color={category === c ? 'primary' : 'default'} onClick={() => setCategory(c)} />
              ))}
              <Box sx={{ flex: 1 }} />
              <ToggleButtonGroup size="small" exclusive value={sort} onChange={(_, v) => v && setSort(v)}>
                <ToggleButton value="popular">Popular</ToggleButton>
                <ToggleButton value="new">New</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        )}
        {tab === 'mine' && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            To publish, open Templates in the side menu and choose Publish on one of your templates.
          </Typography>
        )}
        {error && <Alert severity="warning">{error}</Alert>}
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' } }}>
          {!items && !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={130} sx={{ borderRadius: '16px' }} />)}
          {(items || []).map((t) => (
            <Card key={t.id} sx={t.color ? { bgcolor: noteColor(t.color, theme.palette.mode), borderColor: 'transparent' } : undefined}>
              <CardActionArea onClick={() => setOpen(t)} sx={{ height: '100%', alignItems: 'flex-start' }}>
                <CardContent>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {t.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 40 }}>
                    {t.description || (t.content || '').replace(/\s+/g, ' ').slice(0, 120)}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
                    {t.category && <Chip size="small" label={cap(t.category)} />}
                    {t.hidden && <Chip size="small" color="warning" label="Hidden" />}
                    <Typography variant="caption" color="text.secondary">
                      {t.author_name ? `by ${t.author_name} · ` : ''}
                      {t.installs || 0} install{t.installs === 1 ? '' : 's'}
                    </Typography>
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Box>
        {items && items.length === 0 && (
          <Stack sx={{ alignItems: 'center', mt: 8, color: 'text.secondary' }} spacing={1}>
            <StorefrontOutlined sx={{ fontSize: 64, color: 'primary.main' }} />
            <Typography>{tab === 'mine' ? "You haven't published any templates yet." : 'No templates found.'}</Typography>
          </Stack>
        )}
      </Box>

      <Dialog open={!!open} onClose={() => setOpen(null)} fullWidth maxWidth="sm" fullScreen={full}>
        <DialogTitle>
          {open?.title}
          <Typography variant="body2" color="text.secondary">
            {open?.author_name ? `by ${open.author_name} · ` : ''}
            {open?.installs || 0} installs
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {open?.description && (
            <Typography color="text.secondary" sx={{ mb: 2 }}>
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
              {open.mine ? 'Unpublish' : 'Remove'}
            </Button>
          )}
          {open && !open.mine && (
            <IconButton aria-label="Report template" onClick={() => report(open)} sx={{ mr: 'auto' }}>
              <FlagOutlined />
            </IconButton>
          )}
          <Button color="inherit" onClick={() => setOpen(null)}>
            Close
          </Button>
          <Button variant="contained" startIcon={<DownloadOutlined />} disabled={busy || !online} onClick={() => install(open)}>
            Get template
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
