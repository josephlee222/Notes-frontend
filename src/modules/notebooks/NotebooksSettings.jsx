import { useState } from 'react';
import { List, ListItemButton, ListItemIcon, ListItemText, Stack, Typography } from '@mui/material';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import { Api } from '../../api';
import { useLoad } from '../../useReset';
import NotebookDialog from './NotebookDialog';
import { t, tn, tx } from '../../i18n';

// The settings page's rows look like this (same as Settings' Row), kept here so the module stands alone.
function Row({ icon, primary, secondary, onClick }) {
  return (
    <ListItemButton onClick={onClick} sx={{ borderRadius: 0, minHeight: 56, py: 1.25, px: 2 }}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText primary={primary} secondary={secondary} />
    </ListItemButton>
  );
}

/** Settings › Public notebooks: the labels this person published, each opening its notebook dialog. */
export default function PublicNotebooks({ open, user, online }) {
  const [edit, setEdit] = useState(null);
  const loaded = useLoad(open && online, () => Api.notebooks().then((r) => r.notebooks || []), []);
  const list = loaded.data || null;
  const error = open && !online ? t('Connect to the internet to see your notebooks.') : loaded.error;
  const load = loaded.reload;
  const page = `${location.origin}/u/${user?.username}`;
  return (
    <Stack spacing={1.5} sx={{ pt: 1 }}>
      <Typography variant="body2" color="textSecondary">
        {tx('To publish a label, open it from the menu and tap the globe button. Your public page lists every notebook: {link}', {
          link: (
            <a href={page} target="_blank" rel="noopener" style={{ color: 'inherit', overflowWrap: 'anywhere' }}>
              {page.replace(/^https?:\/\//, '')}
            </a>
          ),
        })}
      </Typography>
      {error && <Typography color="textSecondary">{error}</Typography>}
      {list && !list.length && <Typography color="textSecondary">{t("You haven't published any notebooks yet.")}</Typography>}
      {list && list.length > 0 && (
        <List component="div" sx={{ mx: -2 }}>
          {list.map((nb) => (
            <Row
              key={nb.id}
              icon={<MenuBookOutlined />}
              primary={nb.title || nb.label}
              secondary={`${nb.label.split('/').join(' › ')} · ${tn(nb.note_count, '{n} note', '{n} notes')}`}
              onClick={() => setEdit(nb)}
            />
          ))}
        </List>
      )}
      <NotebookDialog open={!!edit} notebook={edit} onClose={() => setEdit(null)} onChanged={load} />
    </Stack>
  );
}

