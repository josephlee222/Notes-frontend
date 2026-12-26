import { attachmentMarkdown } from '../components/attachments';
import { useEffect, useRef } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createNote } from '../notes';
import { shrinkPhoto } from '../uploads/shrink';
import { Api } from '../api';
import { useShell } from '../components/shell';
import { useAuth } from '../AuthContext';
import { t } from '../i18n';
import { contentModules } from '../modules/content';

async function readShared(id) {
  const cache = await caches.open('share-target');
  const metaRes = await cache.match(`/share-target/${id}/meta`);
  if (!metaRes) return null;
  const meta = await metaRes.json();
  const files = [];
  for (const f of meta.files) {
    const r = await cache.match(f.key);
    if (r) files.push(new File([await r.blob()], f.name || 'shared', { type: f.type }));
    await cache.delete(f.key);
  }
  await cache.delete(`/share-target/${id}/meta`);
  return { ...meta, files };
}

// Entry point for home screen shortcuts (/new?type=...) and the share sheet (/new?shared=...).
export default function NewNote() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { toast } = useShell();
  const { user } = useAuth();
  const userRef = useRef(user);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const type = params.get('type');
      const sharedId = params.get('shared');
      let init = {};
      let openDialog = null;
      // Voice notes, and shared recordings or PDFs, only while their module is on.
      const on = contentModules(userRef.current);
      if (type === 'checklist') init = { content: '- [ ] ' };
      if (type === 'voice' && on.media) openDialog = 'voice';
      if (sharedId) {
        const s = await readShared(sharedId).catch(() => null);
        if (s) {
          const parts = [];
          let title = s.title || '';
          for (const f of s.files.filter((f) => /^text\/|\.md$|\.txt$/i.test(f.type || f.name))) {
            parts.push(await f.text());
            if (!title) title = f.name.replace(/\.(md|txt)$/i, '');
          }
          if (s.text) parts.push(s.text);
          if (s.url && !(s.text || '').includes(s.url)) parts.push(s.url);
          const media = s.files.filter((f) =>
            f.type === 'application/pdf' ? on.attachments : f.type.startsWith('audio/') ? on.media : f.type.startsWith('image/'),
          );
          for (const f of media) {
            if (!navigator.onLine) {
              toast(t('Shared images need an internet connection to upload'));
              break;
            }
            try {
              const pdf = f.type === 'application/pdf';
              const r = await Api.upload(pdf ? f : await shrinkPhoto(f), pdf ? 'file' : undefined);
              const alt = f.name.replace(/\.[^.]+$/, '');
              parts.push(pdf ? attachmentMarkdown(r, f) : f.type.startsWith('audio/') ? `![🎤 ${alt}](${r.url})` : `![${alt}](${r.url})`);
            } catch (e) {
              toast(t('Upload failed: {error}', { error: e.message }));
            }
          }
          init = { title, content: parts.join('\n\n') };
        }
      }
      const n = await createNote(init);
      nav(`/note/${n.id}`, { replace: true, state: { isNew: true, note: n, openDialog } });
    })();
  }, [params, nav, toast]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mt: 16, gap: 2 }}>
      <CircularProgress />
      <Typography color="text.secondary">{t('Creating note…')}</Typography>
    </Box>
  );
}
