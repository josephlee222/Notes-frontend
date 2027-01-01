// The menu under the name of the open project, in the app bar.
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { ask, goBack, openPage, snack, t, trouble } from 'notes-kit/react';
import { shareItem, shareModule } from '../gallery/sharing.js';
import { index } from '../state/store.js';
import { duplicate, namesNow, remove } from './actions.js';
import { renameProject } from './rename.js';

/** open: what useProject() gives. */
export function projectMenu(open) {
  const { key, project, editor } = open;
  async function rename() {
    const name = await ask({ title: t('Rename this module'), ok: t('Rename'), value: project.name, taken: namesNow() });
    if (name) open.change((p) => renameProject(p, name, { packed: !!index.value[key]?.packed }));
  }
  const copy = () =>
    duplicate(key, editor.project, (made, name) =>
      snack(t('“{name}” was made', { name }), {
        action: {
          label: t('Open'),
          run: () => {
            goBack();
            openPage('project', { id: made });
          },
        },
      }),
    );
  const versions = async () => open.show((await import('./VersionsSheet.jsx')).VersionsSheet);
  const withAi = async () => {
    try {
      const { openChange } = await import('../describe/ChangeSheet.jsx');
      await openChange(open);
    } catch (e) {
      snack(trouble(e, t("That couldn't be fetched. Try again.")));
    }
  };
  async function take() {
    // (What isn't saved yet would be written again after it is gone.)
    await open.flush();
    goBack();
    await remove(key, project.name);
  }
  return [
    { label: t('Rename…'), icon: EditOutlined, onPick: rename },
    { label: t('Icon, colour and details'), icon: PaletteOutlined, onPick: () => open.setView({ tab: 'details' }) },
    { label: t('Duplicate'), icon: ContentCopyOutlined, onPick: copy },
    { label: t('Change it with an AI app…'), icon: AutoAwesomeOutlined, onPick: withAi },
    { label: t('Earlier versions…'), icon: HistoryOutlined, onPick: versions },
    shareItem(() => shareModule(key, open)),
    { divider: true },
    { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: take },
  ];
}
