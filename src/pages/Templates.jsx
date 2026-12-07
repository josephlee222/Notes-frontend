import { Box, Card, CardActionArea, CardContent, Fab, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Add from '@mui/icons-material/Add';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import { useNavigate } from 'react-router-dom';
import TopBar from '../components/TopBar';
import { useNotes } from '../hooks';
import { createNote, noteColor } from '../notes';
import { navTransition } from '../motion';

export default function Templates() {
  const templates = useNotes({ templates: true });
  const nav = useNavigate();
  const theme = useTheme();
  const open = (n) => navTransition('open', () => nav(`/note/${n.id}`, { state: { note: n } }));
  return (
    <>
      <TopBar title="Templates" />
      <Box sx={{ p: 1.5, pb: 12, maxWidth: 760, mx: 'auto' }}>
        <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 1 }}>
          Templates are starting points for new notes. Tap the small button above + on the notes screen to use one.
        </Typography>
        {templates?.length === 0 && (
          <Stack sx={{ alignItems: 'center', mt: 8, color: 'text.secondary' }} spacing={1}>
            <DashboardCustomizeOutlined sx={{ fontSize: 64, color: 'primary.main' }} />
            <Typography>No templates of your own yet</Typography>
            <Typography variant="body2">Create one here, or use "Save as template" in a note's menu.</Typography>
          </Stack>
        )}
        <Stack spacing={1.5}>
          {(templates || [])
            .filter((t) => t.title || t.content)
            .map((t) => (
              <Card
                key={t.id}
                sx={{ viewTransitionName: `note-${t.id}`, viewTransitionClass: 'note', ...(t.color ? { bgcolor: noteColor(t.color, theme.palette.mode), borderColor: 'transparent' } : {}) }}
              >
                <CardActionArea onClick={() => open(t)}>
                  <CardContent>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {t.title || 'Untitled template'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {(t.content || '').replace(/\s+/g, ' ')}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
        </Stack>
      </Box>
      <Fab
        color="primary"
        aria-label="New template"
        onClick={async () => {
          const n = await createNote({ is_template: true });
          navTransition('open', () => nav(`/note/${n.id}`, { state: { isNew: true, note: n } }));
        }}
        sx={{ position: 'fixed', right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))', width: 64, height: 64 }}
      >
        <Add fontSize="large" />
      </Fab>
    </>
  );
}
