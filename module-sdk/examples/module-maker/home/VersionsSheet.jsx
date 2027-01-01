// How the open project was before: each time that it was packed, and what else was put aside. Shown with show() of useProject(): open.show(VersionsSheet).
import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import DevicesOutlined from '@mui/icons-material/DevicesOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import { dayOf, dayText, Empty, Icon, Load, snack, t, timeText, trouble, useLoad } from 'notes-kit/react';
import { keepVersion, openVersion, versionsOf } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';
import { Sheet, Tag } from '../ui/controls.jsx';

const when = (at) => `${dayText(dayOf(new Date(at)))} ${timeText(at)}`;
/** What it is of (keepVersion in state/store.js, and where it is called: `other …` is from another device, `before …` from here). */
function kindOf({ key, packed }) {
  if (packed) return { icon: Inventory2Outlined, text: t('Packed') };
  return / ?other /.test(key.split(':')[2] || '') ? { icon: DevicesOutlined, text: t('From another device') } : { icon: HistoryOutlined, text: t('Before you opened an earlier one') };
}

export function VersionsSheet({ open, close }) {
  const { key, project, editor, replace, setView } = useProject();
  const versions = useLoad(() => versionsOf(key), [key]);
  const [opening, setOpening] = useState(null);

  async function bring(version) {
    setOpening(version.key);
    try {
      const then = await openVersion(version.key); // (first: to keep the one of now, the oldest may have to go)
      const now = editor.project;
      const same = JSON.stringify(now) === JSON.stringify(then);
      if (!same) {
        await keepVersion(key, now, { packed: false, name: `before ${new Date().toISOString().slice(0, 19)}` });
        setView({ part: null, logic: null, asCode: false });
        replace(then);
      }
      close();
      snack(same ? t('Nothing is different in this version') : t('Version {version} is open again. What you had is among the earlier versions.', { version: version.version }), same ? {} : { undo: () => replace(now) });
    } catch (e) {
      setOpening(null);
      snack(trouble(e, t("That version couldn't be opened. Try again.")));
    }
  }

  return (
    <Sheet open={open} onClose={() => close()} title={t('Earlier versions')} width={520}>
      <Load
        from={versions}
        empty={<Empty icon={HistoryOutlined} title={t('None yet')}>{t('Each time you pack this module, how it is then is kept here. So you can always go back.')}</Empty>}
      >
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
          {t('The last five that were packed are kept. When you open one, what you have now is put aside here, so nothing is lost.')}
        </Typography>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          <Row icon={project.icon?.d} version={project.version} note={t('What is open')}>
            <Tag sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>{t('Now')}</Tag>
          </Row>
          {versions.data?.map((version) => {
            const kind = kindOf(version);
            return (
              <Row key={version.key} icon={kind.icon} version={version.version} note={`${when(version.at)} · ${kind.text}`}>
                <Button variant="outlined" size="small" disabled={!!opening} loading={opening === version.key} onClick={() => bring(version)} aria-label={t('Open version {version} of {when}', { version: version.version, when: when(version.at) })} sx={{ flex: 'none', minHeight: { xs: 40, sm: 32 } }}>
                  {t('Open')}
                </Button>
              </Row>
            );
          })}
        </Box>
      </Load>
    </Sheet>
  );
}

const Row = ({ icon, version, note, children }) => (
  <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.75, py: 1.5, '& + li': { borderTop: 1, borderColor: 'divider' } }}>
    <Box aria-hidden sx={{ flex: 'none', width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary' }}>
      <Icon of={icon || HistoryOutlined} sx={{ fontSize: 20 }} />
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>{version}</Typography>
      <Typography variant="caption" color="textSecondary" component="p" sx={{ overflowWrap: 'anywhere' }}>{note}</Typography>
    </Box>
    {children}
  </Box>
);
