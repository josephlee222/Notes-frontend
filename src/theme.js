import { language, LANGUAGES, t } from './i18n';
import { lookOf } from './look';

export { focus } from './look';

/** The app's theme (look.js), in its language. It is made again when that changes. */
export const buildTheme = (mode, reduced = false) =>
  lookOf({ mode, reduced, writing: LANGUAGES.find((l) => l.id === language()), words: { open: t('Open'), close: t('Close'), clear: t('Clear'), noOptions: t('No options') } });
