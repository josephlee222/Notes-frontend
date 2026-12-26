// Publish a label as a public, read-only notebook, or change or unpublish one.
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { Api } from '../../api';
import { useShell } from '../../components/shell';
import { useOnline } from '../../hooks';
import { useAuth } from '../../AuthContext';
import { t } from '../../i18n';

const slugify = (label) =>
  (label || '')
    .toLowerCase()
    .replace(/\//g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

export default function NotebookDialog({ open, onClose, label, notebook, onChanged }) {
  const { toast } = useShell();
  const { user } = useAuth();
  const online = useOnline();
  const full = useMediaQuery('(max-width:599px)');
  const [nb, setNb] = useState(notebook || null);
  const [form, setForm] = useState({ title: '', description: '', slug: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const lbl = nb?.label || label;
  const leaf = (lbl || '').split('/').pop();
  const shownLabel = (lbl || '').split('/').join(' › ');

  // Find an existing notebook for this label.
  const fill = (n) => {
    const l = n?.label || label || '';
    setNb(n || null);
    setForm({ title: n?.title || l.split('/').pop(), description: n?.description || '', slug: n?.slug || slugify(l) });
  };
  // Opening the dialog (or opening it for another label) starts from that label's notebook, if known.
  const [seen, setSeen] = useState({ open: false });
  if (seen.open !== open || (open && (seen.label !== label || seen.notebook !== notebook))) {
    setSeen({ open, label, notebook });
    if (open) {
      setError('');
      fill(notebook);
      setLoading(!notebook && navigator.onLine);
    }
  }
  // Otherwise look it up.
  useEffect(() => {
    if (!open || notebook || !navigator.onLine) return;
    let alive = true;
    Api.notebooks()
      .then((r) => alive && fill((r.notebooks || []).find((n) => n.label.toLowerCase() === (label || '').toLowerCase())))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fill only uses label, which is a dependency
  }, [open, label, notebook]);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'slug' ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') : e.target.value });
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.status === 409 ? t('That web address is taken. Try another.') : e.message);
    } finally {
      setBusy(false);
    }
  };
  const body = { title: form.title.trim() || leaf, description: form.description.trim(), slug: form.slug.replace(/^-+|-+$/g, '') || undefined };
  const publish = () =>
    run(async () => {
      const n = await Api.createNotebook({ label: lbl, ...body });
      setNb(n.notebook || n);
      onChanged?.();
      toast(t('Notebook published'));
    });
  const save = () =>
    run(async () => {
      const n = await Api.updateNotebook(nb.id, body);
      setNb(n.notebook || n);
      onChanged?.();
      toast(t('Notebook updated'));
    });
  const unpublish = () =>
    run(async () => {
      await Api.deleteNotebook(nb.id);
      onChanged?.();
      toast(t('Notebook unpublished'));
      onClose();
    });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      toast(t('Link copied'));
    } catch {
      toast(liveUrl);
    }
  };
  // One source for the address: this site plus /u/<username>/<slug>.
  const base = `${location.origin}/u/${user?.username || nb?.url?.split('/u/')[1]?.split('/')[0] || ''}/`;
  const shownBase = base.replace(/^https?:\/\//, '');
  const liveUrl = nb ? base + nb.slug : '';
  const changed = nb && (body.title !== nb.title || body.description !== (nb.description || '') || (body.slug && body.slug !== nb.slug));

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={full}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <PublicOutlined sx={{ color: 'primary.main' }} />
        {t(nb ? 'Public notebook' : 'Publish as a notebook')}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {nb
              ? t('Anyone with the link can read the notes labelled "{label}". Archived, locked and trashed notes stay private.', { label: shownLabel })
              : t('Publish the notes labelled "{label}" as a read-only website anyone with the link can read. Archived, locked and trashed notes stay private, and you can unpublish at any time.', { label: shownLabel })}
          </Typography>
          {!online && <Alert severity="info">{t('Connect to the internet to publish or change notebooks.')}</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
          {nb && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, p: 1, pl: 1.5, borderRadius: '12px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
              <Typography variant="body2" noWrap title={liveUrl} sx={{ flex: 1, minWidth: 0, fontWeight: 500 }}>
                {liveUrl.replace(/^https?:\/\//, '')}
              </Typography>
              <Tooltip title={t('Copy link')}>
                <IconButton color="inherit" aria-label={t('Copy link')} onClick={copy}>
                  <ContentCopyRounded />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('Open')}>
                <IconButton color="inherit" aria-label={t('Open notebook')} href={liveUrl} target="_blank" rel="noopener">
                  <OpenInNewRounded />
                </IconButton>
              </Tooltip>
            </Box>
          )}
          <TextField label={t('Title')} value={form.title} onChange={set('title')} disabled={loading} slotProps={{ htmlInput: { maxLength: 120 } }} />
          <TextField label={t('Description (optional)')} value={form.description} onChange={set('description')} multiline minRows={2} disabled={loading} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField
            label={t('Web address')}
            value={form.slug}
            onChange={set('slug')}
            disabled={loading}
            helperText={
              <>
                <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.primary' }} title={shownBase + (form.slug || '')}>
                  {shownBase}
                  <b>{form.slug || '…'}</b>
                </Box>
                {t(nb ? 'Changing it breaks links people already have.' : 'Letters, numbers and dashes')}
              </>
            }
            slotProps={{ htmlInput: { maxLength: 60, autoCapitalize: 'none', spellCheck: false } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {nb && (
          <Button color="error" onClick={unpublish} disabled={busy || !online} sx={{ mr: 'auto' }}>
            {t('Unpublish')}
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          {/* With unsaved edits the choice is Cancel or Save; once saved, it's Done. */}
          {t(nb && !changed ? 'Done' : 'Cancel')}
        </Button>
        {nb ? (
          changed && (
            <Button variant="contained" onClick={save} disabled={busy || !online}>
              {t('Save')}
            </Button>
          )
        ) : (
          <Button variant="contained" onClick={publish} disabled={busy || !online || loading}>
            {t('Publish')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
