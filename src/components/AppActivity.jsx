import { useMemo } from 'react';
import { Box, Button, List, ListItem, ListItemText, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Api } from '../api';
import { dateTime } from '../format';
import { useNotes } from '../hooks';
import { t } from '../i18n';
import { useLoad } from '../useReset';
import { activityNotes, activityReason, activityTitle } from './aiActivity';

const took = (ms) => (ms == null ? '' : ` · ${ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`}`);

function Row({ row, byId }) {
  const navigate = useNavigate();
  const only = row.note_ids.length === 1 && byId.get(row.note_ids[0]);
  const names = activityNotes(row, byId);
  return (
    <ListItem sx={{ px: 3, gap: 1 }}>
      <ListItemText
        primary={activityTitle(row)}
        secondary={
          <>
            {[names, activityReason(row)].filter(Boolean).map((line) => (
              <Box key={line} component="span" sx={{ display: 'block', color: 'text.primary' }}>
                {line}
              </Box>
            ))}
            {dateTime(row.created_at) + took(row.duration_ms)}
          </>
        }
        slotProps={{ primary: { sx: { color: row.outcome === 'ok' ? 'text.primary' : 'text.secondary' } }, secondary: { sx: { overflowWrap: 'anywhere' } } }}
      />
      {only && (
        <Button size="small" aria-label={t('Open {name}', { name: names })} onClick={() => navigate(`/note/${only.id}`)} sx={{ flexShrink: 0 }}>
          {t('Open')}
        </Button>
      )}
    </ListItem>
  );
}

/** The last calls of an AI app or access token. */
export default function AppActivity({ grant }) {
  const { data: rows, error } = useLoad(true, () => Api.aiActivity(grant.id).then((r) => r.activity || []), [grant], { keepData: false });
  const notes = useNotes();
  const trash = useNotes({ trash: true });
  const templates = useNotes({ templates: true });
  const byId = useMemo(() => new Map([notes, trash, templates].flatMap((list) => (list || []).map((n) => [n.id, n]))), [notes, trash, templates]);
  if (error) return <Typography variant="body2" color="textSecondary">{error}</Typography>;
  if (!rows) return <Skeleton variant="rounded" height={80} sx={{ mt: 1 }} />;
  if (!rows.length) return <Typography variant="body2" color="textSecondary">{t('Nothing yet.')}</Typography>;
  return (
    <List dense sx={{ mx: -3 }}>
      {rows.map((r) => (
        <Row key={r.id} row={r} byId={byId} />
      ))}
    </List>
  );
}
