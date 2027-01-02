import { useState } from 'react';
import { AppBar, Portal, Tab, Tabs } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import Marketplace from './Marketplace';
import { useModule } from '../useModules';
import Markdown from '../../components/Markdown';
import { Box, Button, Card, CardActionArea, CardActions, CardContent, Fab, Stack, Typography } from '@mui/material';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { useTheme } from '@mui/material/styles';
import Add from '@mui/icons-material/Add';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';

import TopBar from '../../components/TopBar';
import { useNotes } from '../../hooks';
import { createNote, noteColor } from '../../notes';
import { NOTE_FONT } from '../../noteText';
import { noteVtProps, useMotionNav } from '../../motion';
import Page from '../../components/Page';
import EmptyState from '../../components/EmptyState';
import { lazyDialog } from '../../lazyDialog';
import { t } from '../../i18n';

const PublishTemplate = lazyDialog(() => import('../../components/PublishTemplate'));

export default function Templates() {
  const templates = useNotes({ templates: true });
  const [params, setParams] = useSearchParams();
  // The Browse tab and publishing belong to the marketplace module (which needs this one).
  const market = useModule('marketplace');
  const tab = market && params.get('tab') === 'browse' ? 'browse' : 'mine';
  const theme = useTheme();
  // The template that is being published: { open, tpl, n }, a new window each time.
  const [pub, setPub] = useState({ open: false, tpl: null, n: 0 });
  const motionNav = useMotionNav();
  const open = (n) => motionNav.openNote(n);
  return (
    <Page
      header={
        <Box sx={{ position: 'sticky', top: 0, zIndex: 1100 }}>
          <TopBar title={t('Templates')} />
          {market && <AppBar position="static" component="div" sx={{ viewTransitionName: 'none' }}>
            <Tabs value={tab} onChange={(_, v) => setParams(v === 'browse' ? { tab: 'browse' } : {}, { replace: true })} variant="fullWidth" sx={{ maxWidth: 560, mx: 'auto', width: '100%' }}>
              <Tab value="mine" label={t('My templates')} />
              <Tab value="browse" label={t('Browse')} />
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
        <Typography variant="body2" color="textSecondary" sx={{ px: 1, py: 1 }}>
          {t('To use a template, create a note and select one below the title.')}
        </Typography>
        {templates?.length === 0 && (
          <EmptyState icon={DashboardCustomizeOutlined} good title={t('No templates')} text={t("Create one here, or use “Save as template” in a note's menu.")} sx={{ mt: 8 }} />
        )}
        <Stack spacing={1.5}>
          {(templates || [])
            .filter((tpl) => tpl.title || tpl.content)
            .map((tpl) => (
              <Card
                key={tpl.id}
                {...noteVtProps(tpl.id)}
                sx={{ ...(tpl.color ? { bgcolor: noteColor(tpl.color, theme.palette.mode), borderColor: 'transparent' } : {}) }}
              >
                <CardActionArea onClick={() => open(tpl)}>
                  <CardContent>
                    <Typography variant="subtitle1" sx={{ fontFamily: NOTE_FONT, fontWeight: 600, overflowWrap: 'break-word' }}>
                      {tpl.title || t('Untitled template')}
                    </Typography>
                    <Box
                      aria-hidden
                      // (ml and pl: a tick box stands a little to the left of the text, and would be cut off)
                      sx={{ ml: -0.5, pl: 0.5, maxHeight: '6.875rem', overflow: 'hidden', fontSize: '0.8125rem', color: 'text.secondary', pointerEvents: 'none', maskImage: 'linear-gradient(#000 65%, transparent)', '& *': { fontSize: 'inherit !important' }, '& h1, & h2, & h3, & p, & ul': { my: 0.25 } }}
                    >
                      <Markdown imageWidth={320} linkImages={false}>{tpl.content || ''}</Markdown>
                    </Box>
                  </CardContent>
                </CardActionArea>
                {market && <CardActions sx={{ pt: 0, justifyContent: 'flex-end' }}>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<StorefrontOutlined />}
                    onClick={() => setPub((p) => ({ open: true, tpl, n: p.n + 1 }))}
                  >
                    {t('Publish')}
                  </Button>
                </CardActions>}
              </Card>
            ))}
        </Stack>
      </Box>
      {pub.tpl && <PublishTemplate key={pub.n} template={pub.tpl} open={pub.open} onClose={() => setPub((p) => ({ ...p, open: false }))} />}
      <Portal>
      {/* With its words: on computers the rail has a + too, for a new note. */}
      <Fab
        variant="extended"
        color="primary"
        onClick={async (e) => {
          const from = e.currentTarget;
          const n = await createNote({ is_template: true });
          motionNav.openNote(n, { from, state: { isNew: true } });
        }}
        sx={{ position: 'fixed', right: 'calc(20px + var(--edge-r))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }}
      >
        <Add sx={{ mr: 1 }} /> {t('New template')}
      </Fab>
      </Portal>
      </>
      )}
    </Page>
  );
}
