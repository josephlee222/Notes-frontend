// Publish a label as a public, read-only notebook, or change or unpublish one.
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { Api } from '../api';
import { useShell } from './shell';
import { useOnline } from '../hooks';

const slugify = (label) =>
  (label || '')
    .toLowerCase()
    .replace(/\//g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

export default function NotebookDialog({ open, onClose, label, notebook, onChanged }) {
  const { toast } = useShell();
  const online = useOnline();
  const full = useMediaQuery('(max-width:599px)');
  const [nb, setNb] = useState(notebook || null);
  const [form, setForm] = useState({ title: '', description: '', slug: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const lbl = nb?.label || label;
  const leaf = (lbl || '').split('/').pop();

  // Find an existing notebook for this label.
  useEffect(() => {
    if (!open) return;
    setError('');
    const fill = (n) => {
      setNb(n || null);
      setForm({ title: n?.title || leaf, description: n?.description || '', slug: n?.slug || slugify(lbl) });
    };
    if (notebook) return fill(notebook);
    fill(null);
    if (!navigator.onLine) return;
    setLoading(true);
    Api.notebooks()
      .then((r) => fill((r.notebooks || []).find((n) => n.label.toLowerCase() === (label || '').toLowerCase())))
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, label, notebook]);

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'slug' ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') : e.target.value });
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.status === 409 ? 'That web address is taken. Try another.' : e.message);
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
      toast('Notebook published');
    });
  const save = () =>
    run(async () => {
      const n = await Api.updateNotebook(nb.id, body);
      setNb(n.notebook || n);
      onChanged?.();
      toast('Notebook updated');
    });
  const unpublish = () =>
    run(async () => {
      await Api.deleteNotebook(nb.id);
      onChanged?.();
      toast('Notebook unpublished');
      onClose();
    });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(nb.url);
      toast('Link copied');
    } catch {
      toast(nb.url);
    }
  };
  const origin = nb?.url ? nb.url.replace(/\/u\/.*$/, '') : location.origin;
  const changed = nb && (body.title !== nb.title || body.description !== (nb.description || '') || (body.slug && body.slug !== nb.slug));

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={full}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <PublicOutlined sx={{ color: 'primary.main' }} />
        {nb ? 'Public notebook' : 'Publish as a notebook'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {nb
              ? `Anyone with the link can read the notes labelled "${(lbl || '').split('/').join(' › ')}". Archived, locked and trashed notes stay private.`
              : `Publish the notes labelled "${(lbl || '').split('/').join(' › ')}" as a read-only website anyone with the link can read. Archived, locked and trashed notes stay private, and you can unpublish at any time.`}
          </Typography>
          {!online && <Alert severity="info">Connect to the internet to publish or change notebooks.</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
          {nb && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, p: 1, pl: 1.5, borderRadius: '12px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>
              <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 500 }}>
                {nb.url}
              </Typography>
              <Tooltip title="Copy link">
                <IconButton color="inherit" aria-label="Copy link" onClick={copy}>
                  <ContentCopyRounded />
                </IconButton>
              </Tooltip>
              <Tooltip title="Open">
                <IconButton color="inherit" aria-label="Open notebook" href={nb.url} target="_blank" rel="noopener">
                  <OpenInNewRounded />
                </IconButton>
              </Tooltip>
            </Box>
          )}
          <TextField label="Title" value={form.title} onChange={set('title')} disabled={loading} slotProps={{ htmlInput: { maxLength: 120 } }} />
          <TextField label="Description (optional)" value={form.description} onChange={set('description')} multiline minRows={2} disabled={loading} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField
            label="Web address"
            value={form.slug}
            onChange={set('slug')}
            disabled={loading}
            helperText={nb ? 'Changing it breaks links people already have.' : 'Letters, numbers and dashes'}
            slotProps={{
              htmlInput: { maxLength: 60, autoCapitalize: 'none', spellCheck: false },
              input: { startAdornment: <InputAdornment position="start" sx={{ '& p': { maxWidth: { xs: 120, sm: 'none' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }}>{origin.replace(/^https?:\/\//, '')}/u/…/</InputAdornment> },
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {nb && (
          <Button color="error" onClick={unpublish} disabled={busy || !online} sx={{ mr: 'auto' }}>
            Unpublish
          </Button>
        )}
        <Button color="inherit" onClick={onClose}>
          {nb ? 'Done' : 'Cancel'}
        </Button>
        {nb ? (
          changed && (
            <Button variant="contained" onClick={save} disabled={busy || !online}>
              Save
            </Button>
          )
        ) : (
          <Button variant="contained" onClick={publish} disabled={busy || !online || loading}>
            Publish
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
