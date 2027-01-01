// What there is to set for a preview, as the items of a menu: the small one and the full one have the same.
import { t } from 'notes-kit/react';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import WbSunnyOutlined from '@mui/icons-material/WbSunnyOutlined';
import { LONG, languageName } from '../words/languages.js';
import { languagesOf } from './run.js';

export const languageItems = (preview, onPick = (language) => preview.set({ language })) =>
  languagesOf(preview.project).flatMap((language) => [...(language === LONG ? [{ divider: true }] : []), { label: languageName(language), checked: preview.lang === language, onPick: () => onPick(language) }]);

export function otherItems({ settings, set, see, store, player }) {
  const notes = (kind) => {
    if (kind === settings.notes) return;
    set({ notes: kind });
    player.again();
  };
  const nextDay = () => {
    store.endDay();
    player.again();
  };
  return [
    { heading: t('Notes to try it with') },
    { label: t('Made-up notes'), checked: settings.notes === 'many', onPick: () => notes('many') },
    { label: t('No notes at all'), checked: settings.notes === 'none', onPick: () => notes('none') },
    { divider: true },
    { heading: t('What it keeps') },
    { label: t('Start with nothing kept'), icon: RestartAltOutlined, onPick: () => player.again({ fresh: true }) },
    { label: t('Do that at each start'), checked: settings.clean, onPick: () => set({ clean: !settings.clean }) },
    ...(store.hasDay() ? [{ label: t('Go on to the next day'), icon: WbSunnyOutlined, onPick: nextDay }] : []),
    { divider: true },
    { label: t('See it run'), checked: settings.steps, onPick: () => see(!settings.steps) },
    ...(settings.tab === 'steps' && store.trace ? [{ label: t('Clear what ran'), icon: DeleteSweepOutlined, onPick: store.trace.clear }] : []),
    { heading: t('Messages') },
    { label: t('What it asks of the app, too'), checked: settings.calls, onPick: () => set({ calls: !settings.calls }) },
    { label: t('Clear them'), icon: DeleteSweepOutlined, disabled: !store.log.rows.length, onPick: store.log.clear },
  ];
}
