import { familiesOf } from './fonts/list';
import { language, LANGUAGES, t } from './i18n';
import { lookOf } from './look';

export { focus } from './look';

/** The app's theme (look.js), in its language. It is made again when that changes. chosen: see appearance.js. */
export const buildTheme = (mode, reduced = false, { accent, tinted, black, font, textSize } = {}) =>
  lookOf({ mode, reduced, accent, tinted, black, font: familiesOf(font, language()), size: textSize, writing: LANGUAGES.find((l) => l.id === language()), words: { open: t('Open'), close: t('Close'), clear: t('Clear'), noOptions: t('No options') } });
