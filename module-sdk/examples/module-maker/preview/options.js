// What there is to set for a preview, as the items of a menu: the small one and the full one have the same.
import { t } from 'notes-kit/react';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import WbSunnyOutlined from '@mui/icons-material/WbSunnyOutlined';
import { canTryOwn } from './ownNotes.js';
import { LONG, languageName } from '../words/languages.js';
import { languagesOf } from './run.js';

export const languageItems = (preview, onPick = (language) => preview.set({ language })) =>
  languagesOf(preview.project).flatMap((language) => [...(language === LONG ? [{ divider: true }] : []), { label: languageName(language), checked: preview.lang === language, onPick: () => onPick(language) }]);

export function otherItems({ project, settings, set, see, pickNotes, store, player }) {
  const notes = (kind, label) => ({ label, checked: settings.notes === kind, onPick: () => pickNotes(kind) });
  const nextDay = () => {
    store.endDay();
    player.again();
  };
  return [
    { heading: t('Notes') },
    notes('many', t('Sample notes')),
    (settings.notes === 'mine' || canTryOwn(project)) && notes('mine', t('Your notes (read-only)')),
    notes('none', t('None')),
    { divider: true },
    { heading: t('Stored data') },
    { label: t('Clear and restart'), icon: RestartAltOutlined, onPick: () => player.again({ fresh: true }) },
    { label: t('Clear on every start'), checked: settings.clean, onPick: () => set({ clean: !settings.clean }) },
    ...(store.hasDay() ? [{ label: t('Skip to next day'), icon: WbSunnyOutlined, onPick: nextDay }] : []),
    { divider: true },
    { label: t('Trace'), checked: settings.steps, onPick: () => see(!settings.steps) },
    ...(settings.tab === 'steps' && store.trace ? [{ label: t('Clear trace'), icon: DeleteSweepOutlined, onPick: store.trace.clear }] : []),
    { heading: t('Console') },
    { label: t('App requests'), checked: settings.calls, onPick: () => set({ calls: !settings.calls }) },
    { label: t('Clear'), icon: DeleteSweepOutlined, disabled: !store.log.rows.length, onPick: store.log.clear },
  ];
}
