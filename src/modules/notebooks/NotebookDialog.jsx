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
import { labelKey } from '../../notes';
import { isComposing } from '../../keys';
import { ADDRESS_MAX, addressFor, typedAddress } from './address';

export default function NotebookDialog({ open, onClose, label, notebook, onChanged }) {
  const { toast } = useShell();
  const { user } = useAuth();
  const online = useOnline();
  const full = useMediaQuery('(max-width:599px)');
  const [nb, setNb] = useState(notebook || null);
  const [form, setForm] = useState({ title: '', description: '', slug: '' });
  const [taken, setTaken] = useState([]); // the addresses of this person's notebooks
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
    setForm({ title: n?.title || l.split('/').pop(), description: n?.description || '', slug: n?.slug || '' });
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
      .then(({ notebooks }) => {
        if (!alive) return;
        setTaken(notebooks.map((n) => n.slug));
        fill(notebooks.find((n) => n.label.toLowerCase() === (label || '').toLowerCase()));
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fill only uses label, which is a dependency
  }, [open, label, notebook]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  // (A word still being typed with an input method stays as it is, or it would be taken apart.)
  const setAddress = (text, composing) => setForm({ ...form, slug: composing ? text : typedAddress(text) });
  // Left empty, it stays what it is, or the server picks one.
  const address = form.slug || nb?.slug || addressFor(lbl, taken);
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const body = { title: form.title.trim() || leaf, description: form.description.trim(), slug: typedAddress(form.slug).replace(/-+$/, '') || undefined };
  const publish = () =>
    run(async () => {
      const n = await Api.createNotebook({ label: lbl, ...body });
      fill(n.notebook || n);
      onChanged?.();
      toast(t('Notebook published'));
    });
  const save = () =>
    run(async () => {
      const n = await Api.updateNotebook(nb.id, body);
      fill(n.notebook || n);
      onChanged?.();
      toast(t('Notebook updated'));
    });
  const unpublish = () =>
    run(async () => {
      // Opened for a label, none of its notes stay public: it can have a second notebook, from a label merged into it.
      const all = notebook ? [nb] : (await Api.notebooks()).notebooks.filter((n) => labelKey(n.label) === labelKey(nb.label));
      for (const { id } of all) await Api.deleteNotebook(id);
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
            onChange={(e) => setAddress(e.target.value, isComposing(e))}
            onCompositionEnd={(e) => setAddress(e.target.value)}
            placeholder={address}
            disabled={loading}
            helperText={
              <>
                <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.primary' }} title={shownBase + address}>
                  {shownBase}
                  <b>{address}</b>
                </Box>
                {t(nb ? 'Changing it breaks links people already have.' : 'Letters, numbers and dashes')}
              </>
            }
            slotProps={{ htmlInput: { maxLength: ADDRESS_MAX, autoCapitalize: 'none', spellCheck: false } }}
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
