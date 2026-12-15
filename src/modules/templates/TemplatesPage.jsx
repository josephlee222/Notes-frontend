import { useState } from 'react';
import { AppBar, Portal, Tab, Tabs } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import Marketplace from './Marketplace';
import { useModule } from '../useModules';
import Markdown from '../../components/Markdown';
import { Box, Button, Card, CardActionArea, CardActions, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, Fab, MenuItem, Stack, TextField, Typography } from '@mui/material';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { Api } from '../../api';
import { useShell } from '../../components/shell';
import { CATEGORIES } from '../../templateCategories';
import { useTheme } from '@mui/material/styles';
import Add from '@mui/icons-material/Add';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';

import TopBar from '../../components/TopBar';
import { useNotes } from '../../hooks';
import { createNote, noteColor } from '../../notes';
import { noteVtProps, useMotionNav } from '../../motion';
import Page from '../../components/Page';

export default function Templates() {
  const templates = useNotes({ templates: true });
  const [params, setParams] = useSearchParams();
  // The Browse tab and publishing belong to the marketplace module (which needs this one).
  const market = useModule('marketplace');
  const tab = market && params.get('tab') === 'browse' ? 'browse' : 'mine';
  const theme = useTheme();
  const { toast } = useShell();
  const [pub, setPub] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', category: 'other' });
  const publish = async () => {
    try {
      await Api.publish({ ...form, content: pub.content, tags: pub.tags || [], color: pub.color || null });
      toast('Published to the marketplace');
      setPub(null);
    } catch (e) {
      toast(e.status === 0 ? 'Publishing needs an internet connection' : e.message);
    }
  };
  const motionNav = useMotionNav();
  const open = (n) => motionNav.openNote(n);
  return (
    <Page
      header={
        <Box sx={{ position: 'sticky', top: 0, zIndex: 1100 }}>
          <TopBar title="Templates" />
          {market && <AppBar position="static" component="div" sx={{ viewTransitionName: 'none' }}>
            <Tabs value={tab} onChange={(_, v) => setParams(v === 'browse' ? { tab: 'browse' } : {}, { replace: true })} variant="fullWidth" sx={{ maxWidth: 560, mx: 'auto', width: '100%' }}>
              <Tab value="mine" label="Mine" />
              <Tab value="browse" label="Browse" />
            </Tabs>
          </AppBar>}
        </Box>
      }
    >
      {tab === 'browse' ? (
        <Marketplace embedded />
      ) : (
      <>
      <Box sx={{ p: 1.5, pb: 12, maxWidth: 760, mx: 'auto' }}>
        <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 1 }}>
          Templates are starting points for new notes. Start a new note and pick one under the title.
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
                {...noteVtProps(t.id)}
                sx={{ ...(t.color ? { bgcolor: noteColor(t.color, theme.palette.mode), borderColor: 'transparent' } : {}) }}
              >
                <CardActionArea onClick={() => open(t)}>
                  <CardContent>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {t.title || 'Untitled template'}
                    </Typography>
                    <Box
                      aria-hidden
                      sx={{ maxHeight: 110, overflow: 'hidden', fontSize: 13, color: 'text.secondary', pointerEvents: 'none', maskImage: 'linear-gradient(#000 65%, transparent)', '& *': { fontSize: 'inherit !important' }, '& h1, & h2, & h3, & p, & ul': { my: 0.25 } }}
                    >
                      <Markdown imageWidth={320} linkImages={false}>{t.content || ''}</Markdown>
                    </Box>
                  </CardContent>
                </CardActionArea>
                {market && <CardActions sx={{ pt: 0, justifyContent: 'flex-end' }}>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<StorefrontOutlined />}
                    onClick={() => {
                      setForm({ title: t.title || '', description: '', category: 'other' });
                      setPub(t);
                    }}
                  >
                    Publish
                  </Button>
                </CardActions>}
              </Card>
            ))}
        </Stack>
      </Box>
      <Dialog open={!!pub} onClose={() => setPub(null)} fullWidth maxWidth="xs">
        <DialogTitle>Publish to the marketplace</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Everyone using Cloud Notepad will be able to see and copy this template. Your display name is shown as the author.
            </Typography>
            <TextField label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <TextField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} multiline minRows={2} />
            <TextField select label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <MenuItem key={c} value={c} sx={{ textTransform: 'capitalize' }}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setPub(null)}>
            Cancel
          </Button>
          <Button variant="contained" disabled={!form.title.trim()} onClick={publish}>
            Publish
          </Button>
        </DialogActions>
      </Dialog>
      <Portal>
      <Fab
        color="primary"
        aria-label="New template"
        onClick={async (e) => {
          const from = e.currentTarget;
          const n = await createNote({ is_template: true });
          motionNav.openNote(n, { from, state: { isNew: true } });
        }}
        sx={{ position: 'fixed', right: 20, bottom: 'calc(20px + env(safe-area-inset-bottom))', width: 64, height: 64 }}
      >
        <Add fontSize="large" />
      </Fab>
      </Portal>
      </>
      )}
    </Page>
  );
}
