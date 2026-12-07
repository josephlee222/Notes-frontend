import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import RestoreFromTrash from '@mui/icons-material/RestoreFromTrash';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import TopBar from '../components/TopBar';
import { useNotes } from '../hooks';
import { purgeNote, restoreNote } from '../notes';
import { useShell } from '../components/shell';

const DAY = 24 * 3600e3;

export default function Trash() {
  const notes = useNotes({ trash: true });
  const { toast } = useShell();
  const [confirm, setConfirm] = useState(null); // note or 'all'

  const purge = async () => {
    const targets = confirm === 'all' ? notes : [confirm];
    setConfirm(null);
    for (const n of targets) await purgeNote(n.id);
    toast(targets.length > 1 ? 'Trash emptied' : 'Deleted forever');
  };

  return (
    <>
      <TopBar title="Trash">
        {notes?.length > 0 && (
          <Tooltip title="Empty trash">
            <IconButton color="inherit" aria-label="Empty trash" onClick={() => setConfirm('all')}>
              <DeleteSweepOutlined />
            </IconButton>
          </Tooltip>
        )}
      </TopBar>
      <Box sx={{ p: 1.5, pb: 6, maxWidth: 760, mx: 'auto' }}>
        <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 1 }}>
          Notes in trash are deleted forever after 30 days.
        </Typography>
        {notes?.length === 0 && (
          <Stack sx={{ alignItems: 'center', mt: 10, color: 'text.secondary' }} spacing={1}>
            <DeleteSweepOutlined sx={{ fontSize: 64 }} />
            <Typography>Trash is empty</Typography>
          </Stack>
        )}
        <Stack spacing={1.5}>
          {(notes || []).map((n) => {
            const left = n.deleted_at ? Math.max(0, 30 - Math.floor((Date.now() - new Date(n.deleted_at)) / DAY)) : 30;
            return (
              <Card key={n.id}>
                <CardContent sx={{ pb: 0 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {n.title || 'Untitled'}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {n.content}
                  </Typography>
                  <Typography variant="caption" color="text.disabled">
                    {left} day{left === 1 ? '' : 's'} left
                  </Typography>
                </CardContent>
                <CardActions sx={{ justifyContent: 'flex-end' }}>
                  <Button color="inherit" startIcon={<DeleteForeverOutlined />} onClick={() => setConfirm(n)}>
                    Delete forever
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<RestoreFromTrash />}
                    onClick={async () => {
                      await restoreNote(n.id);
                      toast('Note restored');
                    }}
                  >
                    Restore
                  </Button>
                </CardActions>
              </Card>
            );
          })}
        </Stack>
      </Box>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle>{confirm === 'all' ? 'Empty trash?' : 'Delete forever?'}</DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            {confirm === 'all' ? `All ${notes?.length} notes in trash` : 'This note'} will be permanently deleted. This can't be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={purge}>
            Delete forever
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
